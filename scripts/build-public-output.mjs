import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { publicCountryProfile, sourceAnnotations, sourceSystems } from "./mapping-editorial.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const outDir = resolve(root, "public");
const siteOrigin = "https://displacementpolicy.org";
const isProduction = process.env.VERCEL_ENV === "production" || process.env.DP_EXCLUDE_UNPUBLISHED === "1";
const obsoleteSitemapPaths = new Set([
  "/mapping/oecd-social-protection-for-forcibly-displaced",
  "/mapping/adb-safeguards-environmental-social-framework"
]);

const rootFiles = [
  "index.html",
  "samuel-cheung.html",
  "about.html",
  "research.html",
  "perspectives.html",
  "publications.html",
  "mapping.html",
  "footer.html",
  "styles.css",
  "script.js",
  "robots.txt",
  "sitemap.xml"
];

const directories = [
  "assets",
  "images",
  "blogposts",
  "perspectives",
  "publications",
  "research",
  "mapping"
];

function isPublishedPerspective(item) {
  return item?.published !== false && item?.status !== "draft" && item?.status !== "unpublished";
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function fileExists(filePath) {
  try {
    const fileStat = await stat(filePath);
    return fileStat.isFile();
  } catch {
    return false;
  }
}

async function publicRouteExists(routePath) {
  if (routePath === "/") {
    return fileExists(resolve(outDir, "index.html"));
  }

  const cleanPath = routePath.replace(/^\/+/, "");
  return (
    await fileExists(resolve(outDir, `${cleanPath}.html`)) ||
    await fileExists(resolve(outDir, cleanPath, "index.html"))
  );
}

function removeUnpublishedPerspectiveFromHtml(html, item) {
  const slug = escapeRegExp(item.slug);
  const entryPattern = new RegExp(`<(article|li)\\b[^>]*\\bdata-perspective-slug="${slug}"[^>]*>[\\s\\S]*?<\\/\\1>\\s*`, "g");
  let nextHtml = html.replace(entryPattern, "");

  nextHtml = nextHtml.replace(
    /(<script type="application\/json" id="perspectives-data">\s*)([\s\S]*?)(\s*<\/script>)/,
    (match, open, json, close) => {
      const data = JSON.parse(json);
      return `${open}${JSON.stringify(data.filter((entry) => entry.slug !== item.slug), null, 4)}${close}`;
    }
  );

  nextHtml = nextHtml.replace(
    /(<script type="application\/ld\+json">\s*)([\s\S]*?)(\s*<\/script>)/,
    (match, open, json, close) => {
      const data = JSON.parse(json);
      if (Array.isArray(data.hasPart)) {
        data.hasPart = data.hasPart.filter((part) => part.url !== `${siteOrigin}${item.href}`);
      }
      return `${open}${JSON.stringify(data, null, 8)}${close}`;
    }
  );

  return nextHtml;
}

async function removeUnpublishedPerspective(item) {
  await rm(resolve(outDir, "perspectives", `${item.slug}.html`), { force: true });

  for (const indexPath of [
    resolve(outDir, "perspectives.html"),
    resolve(outDir, "perspectives", "index.html")
  ]) {
    if (await fileExists(indexPath)) {
      const html = await readFile(indexPath, "utf8");
      await writeFile(indexPath, removeUnpublishedPerspectiveFromHtml(html, item));
    }
  }
}

async function writeSitemap(perspectives, mappingPaths, redirects) {
  const sitemapPath = resolve(outDir, "sitemap.xml");
  const sitemap = await readFile(sitemapPath, "utf8");
  const locMatches = [...sitemap.matchAll(/<loc>https:\/\/displacementpolicy\.org([^<]*)<\/loc>/g)];
  const sitemapPaths = locMatches.map((match) => match[1]);
  const unpublishedPerspectivePaths = new Set(
    perspectives.filter((item) => !isPublishedPerspective(item)).map((item) => item.href)
  );
  const nextPaths = [];
  const seen = new Set();

  for (const routePath of sitemapPaths) {
    if (
      redirects.has(routePath) ||
      seen.has(routePath) ||
      obsoleteSitemapPaths.has(routePath) ||
      unpublishedPerspectivePaths.has(routePath)
    ) {
      continue;
    }

    if (await publicRouteExists(routePath)) {
      seen.add(routePath);
      nextPaths.push(routePath);
    }
  }

  for (const routePath of mappingPaths) {
    if (!seen.has(routePath) && await publicRouteExists(routePath)) {
      seen.add(routePath);
      nextPaths.push(routePath);
    }
  }

  for (const item of perspectives.filter(isPublishedPerspective)) {
    if (!seen.has(item.href) && await publicRouteExists(item.href)) {
      seen.add(item.href);
      nextPaths.push(item.href);
    }
  }

  const urls = nextPaths
    .map((routePath) => `  <url>\n    <loc>${siteOrigin}${routePath}</loc>\n  </url>`)
    .join("\n");

  await writeFile(
    sitemapPath,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
}

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

for (const file of rootFiles) {
  await cp(resolve(root, file), resolve(outDir, file));
}

for (const directory of directories) {
  await cp(resolve(root, directory), resolve(outDir, directory), { recursive: true });
}

await mkdir(resolve(outDir, "data"), { recursive: true });
// Keep the existing data endpoints while publishing only their public fields.
await mkdir(resolve(outDir, "data", "mapping"), { recursive: true });
const mappingData = resolve(root, "data", "mapping");
for (const file of [
  "mapping-country-profiles.json", "mapping-records.json"
]) {
  const dataset = JSON.parse(await readFile(resolve(mappingData, file), "utf8"));
  delete dataset.meta.version;
  if (dataset.countries) dataset.countries = dataset.countries.map(publicCountryProfile);
  await writeFile(resolve(outDir, "data", "mapping", file), JSON.stringify(dataset, null, 2) + "\n");
}
const referenceData = JSON.parse(await readFile(resolve(mappingData, "mapping-references.json"), "utf8"));
delete referenceData.meta.version;
for (const source of referenceData.references) {
  const annotations = sourceAnnotations(source);
  const systems = sourceSystems(source);
  if (!annotations.includes(source.relevance)) source.relevance = null;
  if (!annotations.includes(source.applicability) && !source.applicability?.startsWith("Geographic scope:")) {
    source.applicability = systems ? "Public system: " + systems : null;
  }
}
await writeFile(resolve(outDir, "data", "mapping", "mapping-references.json"), JSON.stringify(referenceData, null, 2) + "\n");
await cp(resolve(root, "data", "publications.json"), resolve(outDir, "data", "publications.json"));

const perspectives = JSON.parse(await readFile(resolve(root, "data", "perspectives.json"), "utf8"));

if (isProduction) {
  for (const item of perspectives.filter((entry) => !isPublishedPerspective(entry))) {
    await removeUnpublishedPerspective(item);
  }
}

const legacy = JSON.parse(await readFile(resolve(mappingData, "mapping-records.json"), "utf8"));
const editorial = JSON.parse(await readFile(resolve(mappingData, "editorial-entries.json"), "utf8"));
const vercel = JSON.parse(await readFile(resolve(root, "vercel.json"), "utf8"));
const redirects = new Set(vercel.routes.filter(route => route.headers?.Location).map(route => route.src));
const mappingPaths = [
  "/mapping/references", "/mapping/methodology",
  ...[...legacy.records, ...editorial].map(entry => "/mapping/" + entry.slug),
  ...referenceData.references.map(reference => "/mapping/references/" + reference.slug)
];
await writeSitemap(perspectives, mappingPaths, redirects);

console.log("Built Vercel public output directory.");
