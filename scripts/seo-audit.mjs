import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { once } from "node:events";

const origin = "https://displacementpolicy.org";
const [option, remote, ...extra] = process.argv.slice(2);
if ((option && (option !== "--base" || !remote)) || extra.length) {
  throw new Error("Usage: npm run seo:audit [-- --base https://displacementpolicy.org]");
}
const issues = [];
const warnings = [];
const check = (ok, message) => { if (!ok) issues.push(message); };
const json = async path => JSON.parse(await readFile(path, "utf8"));

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
    .map(([, name, double, single, bare]) => [name.toLowerCase(), double ?? single ?? bare]));
}

function parseHtml(html) {
  const scripts = [...html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script\s*>/gi)];
  const schema = scripts.filter(([, tag]) => attributes(tag).type === "application/ld+json")
    .map(([, , body]) => JSON.parse(body));
  const rawHtml = html.replace(/<!--[\s\S]*?-->/g, "").replace(/(<script\b[^>]*>)[\s\S]*?<\/script\s*>/gi, "$1");
  const tags = [...rawHtml.matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)]
    .map(([tag, type]) => [type.toLowerCase(), attributes(tag)]);
  const meta = new Map(tags.filter(([type]) => type === "meta")
    .map(([, attrs]) => [(attrs.name ?? attrs.property)?.toLowerCase(), attrs.content?.trim()]));
  const canonical = tags.filter(([type, attrs]) => type === "link" && attrs.rel === "canonical")
    .map(([, attrs]) => attrs.href);
  const title = rawHtml.match(/<title>([^<]*)<\/title>/i)?.[1].trim();
  const anchors = tags.filter(([type, attrs]) => type === "a" && attrs.href).map(([, attrs]) => attrs.href);
  const assets = tags.flatMap(([type, attrs]) => (
    type === "link" && /\b(stylesheet|icon|preload)\b/.test(attrs.rel ?? "") ? [attrs.href] :
      ["img", "script", "iframe", "source"].includes(type) && attrs.src ? [attrs.src] : []
  ));
  const abstract = /(?:id="abstract"|aria-labelledby="abstract(?:-title)?")/.test(rawHtml);
  const ids = new Set(tags.flatMap(([, attrs]) => attrs.id ? [attrs.id] : []));
  return { meta, canonical, title, anchors, assets, abstract, ids, schema };
}

function pathFromLink(value, from) {
  if (!value) return;
  const url = new URL(value.replace(/&amp;/g, "&"), origin + from);
  return url.origin === origin ? url : undefined;
}

function robotsRules(text, agent) {
  const groups = [];
  let group;
  for (const line of text.split(/\r?\n/)) {
    const [, key, value] = /^\s*([\w-]+)\s*:\s*(.*?)\s*(?:#.*)?$/i.exec(line) ?? [];
    if (!key) continue;
    if (key.toLowerCase() === "user-agent") {
      if (!group || group.rules.length) groups.push(group = { agents: [], rules: [] });
      group.agents.push(value.toLowerCase());
    } else if (group && /^(allow|disallow)$/i.test(key) && value) {
      group.rules.push({ path: value, allow: key.toLowerCase() === "allow" });
    }
  }
  const exact = groups.filter(group => group.agents.includes(agent));
  const matching = exact.length ? exact : groups.filter(group => group.agents.includes("*"));
  return matching.flatMap(group => group.rules)
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
}

function allowed(rules, path) {
  const rule = rules.find(({ path: pattern }) => {
    const anchored = pattern.endsWith("$");
    const escaped = (anchored ? pattern.slice(0, -1) : pattern)
      .split("*").map(part => part.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&")).join(".*");
    return new RegExp("^" + escaped + (anchored ? "$" : "")).test(path);
  });
  return rule?.allow ?? true;
}

const blocked = value => /\b(?:noindex|none)\b/i.test(value ?? "");
const request = (base, path, method = "GET") => fetch(new URL(path, base), {
  method, redirect: "manual", signal: AbortSignal.timeout(15000)
});

async function batch(items, task) {
  // Bound concurrency for both the local build and the production host.
  let cursor = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      try { await task(item); } catch (error) {
        issues.push(String(item) + ": " + error.message);
      }
    }
  }));
}

async function audit(base) {
  const [sitemapResponse, robotsResponse, config, legacy, developed, referenceData, publications, perspectives] = await Promise.all([
    request(base, "/sitemap.xml"), request(base, "/robots.txt"), json("vercel.json"),
    json("data/mapping/mapping-records.json"), json("data/mapping/editorial-entries.json"),
    json("data/mapping/mapping-references.json"), json("data/publications.json"), json("data/perspectives.json")
  ]);
  check(sitemapResponse.status === 200, "sitemap.xml must return HTTP 200");
  check(robotsResponse.status === 200, "robots.txt must return HTTP 200");
  const sitemap = [...(await sitemapResponse.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  const robots = await robotsResponse.text();
  check(robots.split(/\r?\n/).some(line => line.trim() === "Sitemap: " + origin + "/sitemap.xml"), "robots.txt lacks the canonical sitemap location");
  const rules = robotsRules(robots, "googlebot");
  const urls = new Set(sitemap);
  check(urls.size > 0 && urls.size === sitemap.length, "sitemap.xml is empty or contains duplicate URLs");
  const paths = new Set([...urls].filter(url => url.startsWith(origin + "/")).map(url => url.slice(origin.length)));
  check(paths.size === urls.size, "Sitemap contains URLs outside the canonical HTTPS origin");
  const published = publications.filter(item => item.status === "published");
  const publishedPerspectives = perspectives.filter(item => item.published !== false && !["draft", "unpublished"].includes(item.status));
  const mappingPaths = new Set([...legacy.records, ...developed].map(entry => "/mapping/" + entry.slug));
  const required = [
    "/", "/publications", "/perspectives", "/research", "/research/framework", "/mapping", "/mapping/methodology", "/mapping/references",
    ...published.map(item => item.href), ...publishedPerspectives.map(item => item.href),
    ...mappingPaths, ...referenceData.references.map(ref => "/mapping/references/" + ref.slug)
  ];
  for (const path of required) check(paths.has(path), "Missing sitemap URL " + path);
  const pages = new Map();
  const titles = new Map();
  await batch([...paths], async path => {
    check(path === "/" || (!path.endsWith("/") && !path.endsWith(".html") && !/[?#]/.test(path)), "Noncanonical sitemap path " + path);
    check(allowed(rules, path), "robots.txt blocks " + path);
    const response = await request(base, path);
    check(response.status === 200, path + " returned HTTP " + response.status);
    check(!blocked(response.headers.get("x-robots-tag")), "X-Robots-Tag prevents indexing " + path);
    if (response.status !== 200) { await response.body?.cancel(); return; }
    check(response.headers.get("content-type")?.includes("text/html"), path + " does not return HTML");
    const page = parseHtml(await response.text());
    pages.set(path, page);
    check(page.canonical.length === 1 && page.canonical[0] === origin + path, "Canonical mismatch on " + path + " → " + page.canonical);
    check(Boolean(page.title && page.meta.get("description")), "Missing title or description on " + path);
    check(!blocked(page.meta.get("robots")) && !blocked(page.meta.get("googlebot")), "Meta robots prevents indexing " + path);
    if (page.meta.has("og:url")) check(page.meta.get("og:url") === origin + path, "og:url mismatch on " + path);
    if (titles.has(page.title)) warnings.push("Shared title: " + titles.get(page.title) + " and " + path);
    else titles.set(page.title, path);
  });

  const edges = new Map();
  const resources = new Map();
  function addResource(url, from) {
    if (url && !pages.has(url.pathname)) resources.set(url.pathname, resources.get(url.pathname) ?? from);
  }
  for (const [path, page] of pages) {
    const links = new Set();
    for (const href of page.anchors) {
      const url = pathFromLink(href, path);
      if (!url) continue;
      const destination = pages.get(url.pathname);
      if (destination) links.add(url.pathname);
      else addResource(url, path);
      // Mapping views use fragments as application routes.
      if (destination && url.hash && url.pathname !== "/mapping" && !url.hash.startsWith("#:~:text=")) {
        const id = decodeURIComponent(url.hash.slice(1));
        if (!destination.ids.has(id)) warnings.push("Missing fragment " + url.pathname + url.hash + " from " + path);
      }
    }
    edges.set(path, links);
    for (const asset of page.assets) addResource(pathFromLink(asset, path), path);
  }
  const reachable = new Set();
  const pending = ["/"];
  while (pending.length) {
    const path = pending.pop();
    if (reachable.has(path)) continue;
    reachable.add(path);
    for (const target of edges.get(path) ?? []) pending.push(target);
  }
  for (const path of required) check(reachable.has(path), "No crawlable HTML path from the homepage to " + path);

  for (const item of published) {
    const page = pages.get(item.href);
    if (!page) continue;
    for (const name of ["citation_title", "citation_author", "citation_publication_date", "citation_pdf_url"]) {
      check(Boolean(page.meta.get(name)), item.href + " is missing " + name);
    }
    const citationDate = page.meta.get("citation_publication_date")?.replaceAll("/", "-");
    check([item.publishedDate, item.publishedDate.slice(0, 7)].includes(citationDate), "Citation date disagrees with the publication registry on " + item.href);
    if (item.doi) {
      check(page.meta.get("citation_doi") === new URL(item.doi).pathname.slice(1), "Citation DOI mismatch on " + item.href);
      check(page.anchors.includes(item.doi), "No visible DOI link on " + item.href);
      if (!page.abstract) warnings.push("Check visible abstract for Google Scholar on " + item.href);
    }
    const article = page.schema.find(schema => ["Article", "ScholarlyArticle"].includes(schema["@type"]));
    check(article?.url === origin + item.href && article?.datePublished === citationDate && article?.author?.name,
      "Missing or inconsistent Article structured data on " + item.href);
    if (item.doi) check(article?.identifier?.value === page.meta.get("citation_doi"), "DOI missing from structured data on " + item.href);
    const pdf = page.meta.get("citation_pdf_url");
    const pdfUrl = pathFromLink(pdf, item.href);
    check(Boolean(pdfUrl && pdfUrl.pathname.endsWith(".pdf")), "citation_pdf_url must point to an on-site PDF on " + item.href);
    if (pdfUrl) {
      check(!item.pdf || item.pdf === pdfUrl.pathname, "PDF URL disagrees with the publication registry on " + item.href);
      check(article?.encoding?.contentUrl === pdf, "PDF URL differs from the structured data on " + item.href);
      check(page.anchors.some(href => pathFromLink(href, item.href)?.pathname === pdfUrl.pathname), "No visible PDF link on " + item.href);
      addResource(pdfUrl, item.href);
    }
  }

  await batch([...resources.keys()], async path => {
    const response = await request(base, path, "HEAD");
    check(response.status === 200, "Internal link or asset " + path + " from " + resources.get(path) + " returned HTTP " + response.status +
      (response.headers.has("location") ? " → " + response.headers.get("location") : ""));
    if (path.endsWith(".pdf")) {
      check(response.headers.get("content-type")?.includes("application/pdf"), "PDF content type missing on " + path);
      check(allowed(rules, path) && !blocked(response.headers.get("x-robots-tag")), "PDF blocked from indexing on " + path);
    } else if (response.headers.get("content-type")?.includes("text/html") && !path.endsWith(".html")) {
      check(paths.has(path), "Linked HTML page absent from sitemap: " + path);
    }
  });

  const redirects = config.routes.filter(route => route.headers?.Location);
  for (const route of redirects) check(!paths.has(route.src), "Redirect present in sitemap " + route.src);
  const aliases = await json("scripts/mapping-reference-aliases.json");
  for (const [alias, target] of Object.entries(aliases)) {
    const destination = alias === "indonesia-dtks-siks-ng" ? "/mapping/indonesia-dtsen" : "/mapping/references/" + target;
    check(redirects.some(route => route.src === "/mapping/" + alias && route.headers.Location === destination), "Missing documented redirect /mapping/" + alias);
  }
  await batch(redirects.map(route => route.src), async path => {
    const route = redirects.find(candidate => candidate.src === path);
    const first = await request(base, path);
    const location = first.headers.get("location");
    await first.body?.cancel();
    check([301, 308].includes(first.status) && Boolean(location), path + " must return a permanent redirect");
    if (!location) return;
    const normalized = value => new URL(value, base).pathname.replace(/\/$/, "");
    const expected = normalized(route.headers.Location);
    let target = new URL(location, base);
    let count = 1;
    // Production applies its trailing-slash rule before handling slash-form aliases.
    while (target.origin === base && normalized(target) !== expected && count < 4) {
      const response = await request(base, target.href);
      const next = response.headers.get("location");
      await response.body?.cancel();
      if (![301, 308].includes(response.status) || !next) break;
      target = new URL(next, target);
      count++;
    }
    check(target.origin === base && normalized(target) === expected && pages.has(expected), path + " does not resolve to " + expected);
  });
  const missing = await request(base, "/__seo-audit-intentionally-missing__");
  check(missing.status === 404, "Unknown URLs must return HTTP 404");
  await missing.body?.cancel();
  console.log("SEO audit: " + paths.size + " sitemap pages, " + mappingPaths.size + " Mapping entries, " + published.length +
    " publications, " + publishedPerspectives.length + " Perspectives, " + resources.size + " linked resources and " + redirects.length + " redirects.");
}

let server;
try {
  let base = remote && new URL(remote).origin;
  if (!base) {
    await readFile("public/sitemap.xml").catch(() => { throw new Error("Run npm run build before auditing the local site."); });
    server = spawn(process.execPath, ["scripts/dev-server.mjs", "--public"], {
      env: { ...process.env, PORT: "0" }, stdio: ["ignore", "pipe", "inherit"]
    });
    const lines = createInterface({ input: server.stdout });
    const [ready] = await Promise.race([
      once(lines, "line"),
      once(server, "exit").then(() => { throw new Error("Local preview exited before starting"); })
    ]);
    base = new URL(ready.trim().split(" ").at(-1)).origin;
  }
  await audit(base);
} finally {
  server?.kill();
}

for (const warning of [...new Set(warnings)].sort()) console.warn("WARNING " + warning);
for (const issue of [...new Set(issues)].sort()) console.error("ERROR " + issue);
if (issues.length) process.exitCode = 1;
else console.log("PASS SEO audit.");
