import { editorialPage, explorePage, loadEditorialMapping, mappingNavigation, sourceAnnotations, sourceSystems } from "./mapping-editorial.mjs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const siteUrl = "https://displacementpolicy.org";
const dataDir = resolve(root, "data", "mapping");
const recordsPath = resolve(dataDir, "mapping-records.json");
const referencesPath = resolve(dataDir, "mapping-references.json");
const profilesPath = resolve(dataDir, "mapping-country-profiles.json");
const legacyDiagnosticPath = resolve(root, "data", "archive", "mapping-diagnostic-v1", "mapping-diagnostic.json");

const pageDescription = "A qualitative mapping of governance, institutional responsibility, and fiscal authority across displacement-related sectors in Southeast Asia.";
const heroImage = "/assets/images/southeast-asia-mapping-hero-20260707.png";
const socialImage = `${siteUrl}/assets/images/dp-linkedin-card-202607.png`;

const asArray = (value) => Array.isArray(value) ? value : value ? [value] : [];
const clean = (value) => value !== undefined && value !== null && value !== "";
const byId = (items) => new Map(items.map((item) => [item.id, item]));
const esc = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
}[char]));
const jsonForHtml = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

function sentenceList(items) {
  const values = asArray(items).filter(clean);
  return values.length ? values.join("; ") : "Not specified";
}

function metaTags({ title, description = pageDescription, path, type = "website", canonicalPath = path }) {
  const canonical = `${siteUrl}${canonicalPath}`;
  const url = `${siteUrl}${path}`;
  return `<title>${esc(title)} | Displacement Policy</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index, follow"><link rel="canonical" href="${esc(canonical)}"><meta property="og:title" content="${esc(title)} | Displacement Policy"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${type}"><meta property="og:url" content="${esc(url)}"><meta property="og:site_name" content="Displacement Policy"><meta property="og:image" content="${socialImage}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)} | Displacement Policy"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${socialImage}">`;
}

function documentShell({ title, description, path, canonicalPath, body, extraHead = "", current = "mapping" }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${metaTags({ title, description, path, canonicalPath })}<link rel="preconnect" href="https://f.convertkit.com"><link rel="preconnect" href="https://app.kit.com"><link rel="icon" href="/assets/brand/dp-favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css">${mappingStyles()}<link rel="stylesheet" href="/assets/editorial.css"><link rel="stylesheet" href="/assets/mapping-editorial.css">${extraHead}</head><body class="mapping-page editorial-site ${path === "/mapping" ? "mapping-landing" : "mapping-subpage"}"><a class="skip-link" href="#main">Skip to content</a><header class="site-header"><div class="container header-inner"><a class="brand" href="/" aria-label="Displacement Policy home"><img src="/assets/brand/dp-logo-primary.svg" alt="Displacement Policy" width="444" height="156" decoding="async"></a><button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="nav-toggle-line"></span><span class="nav-toggle-line"></span><span class="nav-toggle-line"></span><span class="sr-only">Toggle navigation</span></button><nav class="site-nav" id="site-nav" aria-label="Primary navigation"><a href="/research">Research</a><a href="/mapping"${current === "mapping" ? " aria-current=\"page\"" : ""}>Mapping</a><a href="/perspectives">Perspectives</a><a href="/publications">Publications</a><a href="/about">About</a></nav></div></header><main id="main">${body}</main><div id="footer-placeholder"></div><script>fetch('/footer.html').then(response=>response.text()).then(html=>{document.getElementById('footer-placeholder').innerHTML=html}).catch(()=>{});</script><script src="/script.js"></script></body></html>`;
}

function mappingStyles() {
  return `<style>.mapping-page{--mapping-blue:var(--navy-2,#0d4154);--border-subtle:var(--line,rgba(8,23,35,.14));--surface:var(--white,#fff);--dashboard-surface:rgba(234,220,195,.22);--tag-surface:rgba(13,65,84,.09);--space-1:4px;--space-2:8px;--space-3:12px;--space-4:16px;--space-5:24px;--space-6:32px;--space-7:48px}.mapping-project-hero{position:relative;min-height:380px;display:flex;align-items:center;padding:clamp(46px,7vw,76px) 0;overflow:hidden;background:linear-gradient(90deg,rgba(8,47,63,.96),rgba(8,47,63,.84) 50%,rgba(8,47,63,.45)),url("${heroImage}") center/cover no-repeat;color:var(--white);border-bottom:0}.mapping-project-hero .eyebrow{color:var(--bronze-soft)}.mapping-project-hero h1{max-width:860px;margin-bottom:14px;color:var(--white);font-size:clamp(2.2rem,5vw,3.75rem);line-height:1.02}.mapping-project-hero .subtitle{max-width:820px;color:rgba(255,255,255,.9)}.mapping-shell{max-width:1180px;margin:0 auto;padding:32px 24px 64px}.mapping-control-surface{display:grid;gap:var(--space-3);margin-bottom:var(--space-6);padding:var(--space-5);border:1px solid var(--border-subtle);background:rgba(255,255,255,.74)}.mapping-search input,.mapping-select{width:100%;height:44px;border:1px solid var(--border-subtle);background:#fff;padding:0 var(--space-3);color:var(--ink);font:inherit;font-size:.95rem}.mode-switch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-2)}.mode-switch button{height:44px;border:1px solid var(--border-subtle);background:#fff;color:var(--ink);padding:0 var(--space-4);font:inherit;font-size:.9rem;font-weight:700;cursor:pointer;text-align:left}.mode-switch button.is-active{background:var(--mapping-blue);border-color:var(--mapping-blue);color:#fff}.mapping-filter-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-3)}.mapping-filter-grid label{display:grid;gap:var(--space-2)}.mapping-filter-grid span,.mapping-label{color:var(--blue-grey,var(--muted));font-size:.72rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase}.mapping-section{margin-bottom:var(--space-6)}.mapping-section-title{margin:0 0 var(--space-4);font-family:var(--serif);font-size:1.5rem;line-height:1.2}.mapping-section-intro{max-width:760px;margin:calc(-1 * var(--space-2)) 0 var(--space-5);color:var(--muted);font-size:1rem;line-height:1.55}.mapping-summary,.mapping-country-dashboard{margin-bottom:var(--space-6);padding:var(--space-5);border:1px solid var(--border-subtle);background:var(--dashboard-surface)}.mapping-summary h2,.mapping-country-dashboard h2{margin:0 0 var(--space-2);font-size:clamp(1.55rem,2vw,2rem);line-height:1.12}.mapping-summary p,.mapping-country-dashboard p{max-width:900px;color:var(--muted);font-size:1rem;line-height:1.6}.result-count{margin:var(--space-3) 0 0;color:var(--muted);font-size:.95rem}.mapping-diagnostic-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-4);margin-top:var(--space-5)}.mapping-diagnostic-item{padding:var(--space-5);border:1px solid rgba(8,23,35,.1);background:rgba(255,255,255,.58)}.mapping-diagnostic-item h3,.mapping-country-heading{margin:0 0 var(--space-3);font-family:var(--serif);font-size:1.02rem;line-height:1.25}.mapping-diagnostic-item ul{display:grid;gap:var(--space-2);margin:0;padding-left:18px;color:var(--muted);font-size:.96rem;line-height:1.55}.mapping-country-heading{margin:var(--space-5) 0 var(--space-3)}.mapping-country-heading:first-of-type{margin-top:0}.mapping-record-grid,.mapping-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:start}.mapping-country-group{margin-top:var(--space-5)}.mapping-country-group:first-of-type{margin-top:0}.mapping-record-card{width:100%;min-width:0;padding:20px;border:1px solid var(--border-subtle);background:var(--surface)}.mapping-record-country{margin:0 0 var(--space-2);color:var(--blue-grey,var(--muted));font-size:.78rem;font-weight:700;letter-spacing:.02em;line-height:1.3}.mapping-record-tags{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 var(--space-3)}.mapping-tag{display:inline-flex;align-items:center;max-width:100%;border:1px solid var(--border-subtle);padding:4px 8px;color:var(--muted);background:#fff;font-size:.78rem;font-weight:700;line-height:1.3}.mapping-tag--system{border-color:rgba(13,65,84,.22);background:var(--tag-surface);color:var(--navy-2)}.mapping-tag--instrument{border-color:rgba(8,23,35,.16);background:#fff;color:var(--ink)}.mapping-tag--context{border-color:transparent;background:rgba(184,130,52,.12);color:#6f4a17}.mapping-record-title{margin:0 0 10px;font-family:var(--serif);font-size:1.2rem;line-height:1.3}.mapping-record-title a{color:inherit;text-decoration:none}.mapping-record-title a:hover,.mapping-record-title a:focus{color:var(--navy-2);text-decoration:underline;text-decoration-color:var(--bronze);text-underline-offset:4px}.mapping-record-body{margin:0 0 14px;color:var(--muted);font-size:1rem;line-height:1.6}.mapping-record-body:last-of-type{margin-bottom:var(--space-4)}.mapping-record-link,.text-link{color:var(--navy-2);font-size:.95rem;font-weight:780;text-decoration-color:var(--bronze);text-underline-offset:4px}.reference-panel{margin-bottom:var(--space-6)}.reference-list{margin:0;padding:0;list-style:none}.reference-item{padding:var(--space-4) 0;border-top:1px solid var(--border-subtle)}.reference-item:first-child{border-top:0;padding-top:0}.reference-item strong{display:block;margin-bottom:var(--space-1);font-family:var(--serif);font-size:1.05rem;line-height:1.28}.reference-item p{margin:var(--space-2) 0 0;max-width:900px;color:var(--muted);font-size:.96rem;line-height:1.55}.reference-item__meta{margin:0;color:var(--blue-grey,var(--muted));font-size:.78rem;line-height:1.35}.inline-empty{margin:var(--space-3) 0 var(--space-5);color:var(--muted);font-size:1rem}.clear-filters{border:0;background:transparent;color:var(--navy-2);font:inherit;font-weight:780;padding:0;cursor:pointer;text-decoration:underline;text-decoration-color:var(--bronze);text-underline-offset:4px}.mapping-footer-links{display:flex;flex-wrap:wrap;gap:var(--space-5);margin-top:var(--space-5);font-size:.92rem}@media(max-width:980px){.mapping-filter-grid,.mapping-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.mapping-diagnostic-grid{grid-template-columns:1fr}}@media(max-width:760px){.mapping-record-grid{grid-template-columns:1fr}}@media(max-width:720px){.mapping-project-hero{min-height:315px;padding:44px 0}.mapping-shell{padding:24px 16px 48px}.mapping-control-surface,.mapping-summary,.mapping-country-dashboard{padding:var(--space-4)}.mode-switch,.mapping-filter-grid,.mapping-grid{grid-template-columns:1fr}.mapping-record-card{padding:var(--space-4)}}</style>`;
}
function metaLine(items) {
  return `<p class="mapping-record-country">${esc(items.filter(clean).join(" · "))}</p>`;
}

function libraryHeader(title, intro = "") {
  return `${mappingNavigation()}<header class="detail-head"><div class="container">
    <a data-mapping-return href="/mapping">Back to Mapping</a>
    <h1>${esc(title)}</h1>${intro}
  </div></header>`;
}

function referenceMetadata(reference) {
  return [...new Set([reference.authorInstitution, reference.year, reference.referenceType,
    sentenceList(reference.countryRegion), sourceSystems(reference)].filter(value =>
    value && value !== "Not specified" && value !== "Other"))];
}

function referenceList(references) {
  if (!references.length) return "";
  return `<section class="reference-panel">
    <h2>References and resources</h2>
    <ul class="reference-list">${references.map(ref => `<li class="reference-item">
      <a href="/mapping/references/${esc(ref.slug)}/">${esc(ref.referenceTitle)}</a>
      ${metaLine(referenceMetadata(ref))}
      ${sourceAnnotations(ref).map(note => `<p>${esc(note)}</p>`).join("")}
      ${ref.url ? `<a class="text-link" href="${esc(ref.url)}">View original source</a>` : ""}
    </li>`).join("")}</ul>
  </section>`;
}

function recordPage(record, references) {
  const refs = asArray(record.referenceIds).map(id => references.get(id)).filter(Boolean);
  const body = `<div class="mapping-library">
    ${libraryHeader(record.title, metaLine([sentenceList(record.countryRegion), record.publicSystem,
      sentenceList(record.displacementContext), record.instrumentResponseType]))}
    <article class="container article retained-detail">
      <p>${esc(record.description)}</p>
      <h2>Significance for displacement governance</h2><p>${esc(record.whyItMatters)}</p>
      ${referenceList(refs)}
    </article>
  </div><script type="module" src="/assets/mapping-return.js"></script>`;
  return documentShell({ title: record.title, description: record.description, path: `/mapping/${record.slug}`, body });
}

function referencePage(reference, records, aliasSlug = null) {
  const relatedRecords = asArray(reference.relatedMappingRecordIds).map(id => records.get(id)).filter(Boolean);
  const path = aliasSlug ? `/mapping/${aliasSlug}` : `/mapping/references/${reference.slug}`;
  const canonicalPath = `/mapping/references/${reference.slug}`;
  const notes = sourceAnnotations(reference);
  const body = `<div class="mapping-library">${libraryHeader(reference.referenceTitle, metaLine(referenceMetadata(reference)))}
    <article class="container article retained-detail">
      ${notes.map(note => `<p>${esc(note)}</p>`).join("")}
      ${reference.url ? `<p><a href="${esc(reference.url)}">View original source</a></p>` : ""}
      ${relatedRecords.length ? `<section><h2>Related research</h2>
        <ul class="related">${relatedRecords.map(record => `<li><a href="/mapping/${esc(record.slug)}/">${esc(record.title)}</a></li>`).join("")}</ul>
      </section>` : ""}
      <a href="/mapping/references/">Browse references and instruments</a>
    </article></div>`;
  const description = notes[0] || [reference.referenceTitle, ...referenceMetadata(reference)].join(" · ");
  return documentShell({ title: reference.referenceTitle, description, path, canonicalPath, body });
}

function referencesIndex(references) {
  const library = references.map(reference => ({
    title: reference.referenceTitle,
    path: `/mapping/references/${reference.slug}/`,
    url: reference.url,
    metadata: referenceMetadata(reference),
    annotations: sourceAnnotations(reference)
  }));
  const extraHead = `<script id="references-data" type="application/json">${jsonForHtml(library)}</script>`;
  const description = "Bibliographic sources for the laws, policies, public systems and financing arrangements in the Mapping.";
  const body = `<div class="mapping-library">
    ${libraryHeader("References and instruments", `<p>${description}</p>`)}
    <div class="container retained-detail">
      <label for="reference-search">Search references and instruments</label>
      <input id="reference-search" type="search">
      <div id="reference-results-top" class="resultsbar" tabindex="-1"><h2 id="reference-count" aria-live="polite"></h2>
        <button id="reference-reset" type="button" class="reset">Clear search</button>
      </div>
      <ul id="reference-results" class="reference-list"></ul>
      <nav class="pagination" id="reference-pagination" aria-label="Reference results pages" hidden></nav>
      <noscript><ul>${library.map(item => `<li><a href="${esc(item.path)}">${esc(item.title)}</a></li>`).join("")}</ul></noscript>
    </div>
  </div><script type="module" src="/assets/mapping-references.js"></script>`;
  return documentShell({ title: "References and instruments | Mapping", description, path: "/mapping/references", body, extraHead });
}

function methodologyPage() {
  const description = "Research approach and scope of Displacement Governance Mapping.";
  const body = `<div class="mapping-library">${libraryHeader("Research approach")}
    <article class="container article retained-detail">
      <p>The Mapping examines displacement through the laws, institutions, public systems and financing arrangements that shape governance responses. It brings together legislation, policy frameworks, institutional practices, development finance operations, academic research and evaluations.</p>
      <p>The research considers both formal institutional arrangements and their implementation, with particular attention to eligibility, institutional responsibility, financing and continuity of public provision.</p>
      <p>Country profiles and public-system summaries draw on publicly available sources and provide a qualitative overview of selected governance arrangements. Comparative analysis examines documented institutional characteristics across countries, with results reflecting the scope of the research and the availability of comparable information.</p>
      <p>Financial information distinguishes approved financing, disbursements and actual expenditure. References accompany the research to support further investigation and independent assessment.</p>
      <h2>Interpreting comparisons</h2>
      <p>Denominators count the countries in the selected sample. A Yes or No result reflects documented evidence about the selected characteristic. Unknown means the available material does not establish it. The samples are selective and reporting dates vary.</p>
      <h2>Reading financial information</h2>
      <p>Figures reflect the source and reporting date. Project totals, financing components, borrower contributions and humanitarian requirements describe distinct measures. General development financing can cover activities and people beyond those directly affected by displacement.</p>
    </article></div>`;
  return documentShell({ title: "Research approach | Mapping", description, path: "/mapping/methodology", body });
}


function scoreReference(legacyCase, reference) {
  const haystack = [reference.referenceTitle, reference.citation, reference.relevance, reference.applicability, reference.authorInstitution].filter(clean).join(" ").toLowerCase();
  const titleWords = new Set(String(legacyCase.title || legacyCase.slug || "").toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3));
  const sourceWords = asArray(legacyCase.evidence?.officialSources).concat(asArray(legacyCase.evidence?.secondarySources)).flatMap((source) => String(source.label || "").toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 4));
  let score = 0;
  for (const word of titleWords) if (haystack.includes(word)) score += 3;
  for (const word of sourceWords) if (haystack.includes(word)) score += 1;
  return score;
}

async function legacyAliases(newSlugs, references) {
  try {
    const legacy = JSON.parse(await readFile(legacyDiagnosticPath, "utf8"));
    const aliases = [];
    for (const item of asArray(legacy.cases)) {
      if (!item.slug || newSlugs.has(item.slug)) continue;
      let best = null;
      let bestScore = -1;
      for (const ref of references) {
        const score = scoreReference(item, ref);
        if (score > bestScore) {
          best = ref;
          bestScore = score;
        }
      }
      if (best) aliases.push({ slug: item.slug, reference: best, score: bestScore });
    }
    return aliases;
  } catch {
    return [];
  }
}

async function write(path, html) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, html.replace(/^[ \t]+$/gm, ""), "utf8");
}

async function main() {
  const recordsData = JSON.parse(await readFile(recordsPath, "utf8"));
  const referencesData = JSON.parse(await readFile(referencesPath, "utf8"));
  const profilesData = JSON.parse(await readFile(profilesPath, "utf8"));
  const records = asArray(recordsData.records);
  const references = asArray(referencesData.references);
  const profiles = asArray(profilesData.countries);
  const recordsById = byId(records);
  const referencesById = byId(references);
  const mappingDir = resolve(root, "mapping");

  const aliases = await legacyAliases(new Set(records.map(record => record.slug)), references);
  const editorial = await loadEditorialMapping(dataDir, records, references, aliases, profiles);
  const editorialById = byId(editorial.entries);
  const replaced = new Set(editorial.entries.map(entry => entry.slug));
  const shell = { esc, documentShell, jsonForHtml };

  await rm(mappingDir, { recursive: true, force: true });
  await write(resolve(root, "mapping.html"), explorePage(editorial, shell));
  for (const record of records.filter(record => !replaced.has(record.slug))) {
    await write(resolve(mappingDir, record.slug, "index.html"), recordPage(record, referencesById));
  }
  for (const entry of editorial.entries) {
    const original = records.find(record => record.slug === entry.slug);
    await write(resolve(mappingDir, entry.slug, "index.html"), editorialPage(entry, original, editorialById, referencesById, shell));
  }
  await write(resolve(mappingDir, "references", "index.html"), referencesIndex(references));
  for (const reference of references) await write(resolve(mappingDir, "references", reference.slug, "index.html"), referencePage(reference, recordsById));
  await write(resolve(mappingDir, "methodology", "index.html"), methodologyPage());

  for (const alias of aliases) await write(resolve(mappingDir, alias.slug, "index.html"), referencePage(alias.reference, recordsById, alias.slug));

  const expectedRoutes = [resolve(root, "mapping.html"), resolve(mappingDir, "references", "index.html"), resolve(mappingDir, "methodology", "index.html"), ...new Set([...records, ...editorial.entries].map(record => resolve(mappingDir, record.slug, "index.html"))), ...references.map((reference) => resolve(mappingDir, "references", reference.slug, "index.html")), ...aliases.map((alias) => resolve(mappingDir, alias.slug, "index.html"))];
  const missing = [];
  for (const route of expectedRoutes) {
    try { await readFile(route, "utf8"); } catch { missing.push(route); }
  }
  if (missing.length) throw new Error(`Missing generated mapping routes:\n${missing.join("\n")}`);
  console.log(`Built Mapping with 34 editorial entries, including 14 updates at existing URLs, and ${records.length} records, ${references.length} reference pages, ${profiles.length} country profiles, ${aliases.length} preserved legacy URLs.`);
}

await main();












