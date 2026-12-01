import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const regional = new Set([
  "ASEAN", "Brunei", "Cambodia", "Indonesia", "Laos", "Malaysia", "Myanmar",
  "Philippines", "Singapore", "Thailand", "Timor-Leste", "Vietnam"
]);
const stableSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function loadEditorialMapping(dataDir, records, references, aliases, profiles) {
  const [developed, taxonomy, useCases] = await Promise.all(
    ["editorial-entries.json", "taxonomy.json", "use-cases.json"].map(async file =>
      JSON.parse(await readFile(resolve(dataDir, file), "utf8")))
  );
  const legacy = new Map(records.map(record => [record.slug, record]));
  const refs = new Map(references.map(reference => [reference.id, reference]));
  const reserved = new Set(["references", "methodology", ...aliases.map(alias => alias.slug)]);
  const ids = new Set(developed.map(entry => entry.id));
  const slugs = new Set(developed.map(entry => entry.slug));
  const retained = records.filter(record => !slugs.has(record.slug)).map(record => ({
    id: record.id,
    path: `/mapping/${record.slug}/`,
    title: record.title,
    geo: record.countryRegion[0] === "Lao PDR" ? "Laos" : record.countryRegion[0],
    sector: [record.publicSystem],
    summary: record.description,
    search: [record.whyItMatters, ...record.displacementContext, record.instrumentResponseType]
  }));

  const allIds = new Set([...ids, ...retained.map(entry => entry.id)]);
  if (developed.length !== 34 || ids.size !== 34 || slugs.size !== 34 ||
      retained.length !== 19 || allIds.size !== 53) {
    throw new Error("Expected 34 editorial entries, including 14 same-route updates, and 19 retained records.");
  }
  if (developed.filter(entry => regional.has(entry.geo)).length !== 24 ||
      retained.filter(entry => regional.has(entry.geo)).length !== 17) {
    throw new Error("Unexpected Southeast Asia coverage in the editorial or retained entries.");
  }
  for (const entry of developed) {
    if (!stableSlug.test(entry.id) || !stableSlug.test(entry.slug) || reserved.has(entry.slug) ||
        !entry.refs.length || entry.related.some(id => !ids.has(id))) {
      throw new Error(`Invalid editorial entry, reserved route, or related record in ${entry.id}.`);
    }
    for (const [name, themes] of Object.entries(entry.themes)) {
      if (themes.some(theme => !taxonomy[name]?.includes(theme))) {
        throw new Error(`Unrecognised research theme in ${entry.id}.`);
      }
    }
  }

  const entries = developed.map(entry => {
    const original = legacy.get(entry.slug);
    return {
      ...entry,
      path: `/mapping/${entry.slug}/`,
      search: original ? [
        original.title, original.description, original.whyItMatters,
        ...original.referenceIds.map(id => refs.get(id)?.referenceTitle)
      ] : []
    };
  });
  const comparisons = {
    comparison: ["formal", "delivery", "idp"],
    healthComparison: ["insurance", "premium"],
    refugeeComparison: ["eligibility", "participation"]
  };
  for (const [key, fields] of Object.entries(comparisons)) {
    const rows = useCases[key];
    if (rows.length !== (key === "refugeeComparison" ? 4 : 3) ||
        new Set(rows.map(row => row.country)).size !== rows.length ||
        rows.some(row => (row.entry && !ids.has(row.entry)) ||
          fields.some(field => !["Yes", "No", "Unknown"].includes(row[field])))) {
      throw new Error(`Invalid countries, results or source associations in ${key}.`);
    }
  }

  function checkSources(value) {
    if (Array.isArray(value)) {
      for (const item of value) checkSources(item);
    } else if (value && typeof value === "object") {
      if (Object.hasOwn(value, "url")) checkUrl(value.url);
      if (value.related?.some(id => !ids.has(id))) throw new Error("Unresolved project entry.");
      for (const item of Object.values(value)) checkSources(item);
    }
  }
  function checkUrl(url) {
    if (!["https:", "http:"].includes(new URL(url).protocol)) throw new Error(`Invalid source URL ${url}`);
  }
  entries.forEach(entry => entry.refs.forEach(([, url]) => checkUrl(url)));
  checkSources(useCases);
  return {
    entries, retained, taxonomy, useCases,
    profiles: profiles.map(profile => ({
      ...profile,
      references: profile.keyReferenceIds.map(id => {
        const ref = refs.get(id);
        return { path: `/mapping/references/${ref.slug}/`, title: ref.referenceTitle };
      })
    }))
  };
}

export function mappingNavigation(current = "") {
  return `<nav class="viewnav" aria-label="Mapping views"><div class="container">
    ${[["explore", "Explore"], ["countries", "Countries"], ["systems", "Public systems"], ["compare", "Compare"]]
      .map(([view, label]) => `<a href="/mapping${view === "explore" ? "" : `#${view}`}"
        data-view="${view}"${view === current ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
  </div></nav>`;
}

export function explorePage(data, { esc, documentShell, jsonForHtml }) {
  const subtitle = "Exploring the institutions, public systems and financing arrangements that govern displacement across Southeast Asia.";
  const select = (id, label) => `<div><label for="${id}">${label}</label><select id="${id}"></select></div>`;
  const catalog = [...data.entries, ...data.retained]
    .map(entry => `<li><a href="${entry.path}">${esc(entry.title)}</a></li>`).join("");
  const body = `<div class="mapping-library">
    <section class="mapping-project-hero mapping-shared-masthead" aria-labelledby="mapping-title">
      <div class="container mapping-hero-column">
        <h1 id="mapping-title">Displacement Governance Mapping</h1><p class="subtitle">${subtitle}</p>
      </div>
    </section>
    ${mappingNavigation("explore")}
    <div id="overview">
      <div class="container mapping-browse">
        <section class="filters" aria-label="Search and filter entries">
          <div class="fields">
            <div class="search"><label for="q">Search the Mapping</label>
              <input id="q" type="search" placeholder="Search titles, themes, institutions and references">
            </div>
            ${select("type", "Entry type")}${select("geo", "Country or region")}${select("context", "Population")}
            ${select("driver", "Displacement driver")}${select("sector", "Public system")}${select("theme", "Research themes")}
          </div>
          <p class="note">Explore the <a href="/research/framework">Displacement Policy analytical framework</a> behind these themes.</p>
        </section>
        <div class="resultsbar" id="results-top" tabindex="-1"><h2 id="count" aria-live="polite">Research entries</h2>
          <button type="button" id="reset" class="reset">Clear filters</button>
        </div>
        <p id="retained-note" class="note" hidden>Previously published entries without these classifications appear when the entry type, population, driver and theme filters are clear.</p>
        <div class="grid" id="results"></div>
        <nav id="pagination" class="pagination" aria-label="Mapping results pages" hidden></nav>
        <noscript><p>Enable JavaScript to use the Mapping filters and comparison views.</p></noscript>
        <section class="sectionbox" aria-labelledby="about-mapping-title">
          <h2 id="about-mapping-title">About the Mapping</h2>
          <p>The Mapping focuses on Southeast Asia, drawing on international frameworks and experiences from other regions to support comparative analysis. Geographic and thematic coverage will expand in subsequent phases of the research programme.</p>
          <p>We welcome feedback, suggestions for additional coverage and opportunities for research collaboration at <a href="mailto:info@displacementpolicy.org">info@displacementpolicy.org</a>.</p>
        </section>
      </div>
    </div>
    <div id="insight" class="insight" hidden></div>
    <div class="container mapping-resource-links">
      <a href="/mapping/references/">References and instruments</a>
      <a href="/mapping/methodology/">Methodology</a>
      <details><summary>Browse all entry titles</summary><ul>${catalog}</ul></details>
    </div>
  </div><script type="module" src="/assets/mapping-explore.js"></script>`;
  return documentShell({
    title: "Displacement Governance Mapping | Mapping", description: subtitle, path: "/mapping", body,
    extraHead: `<script id="mapping-data" type="application/json">${jsonForHtml(data)}</script>`
  });
}

function citationText(text, references, esc) {
  return esc(text).replace(/\[(\d+(?:(?:,\s*|[–-])\d+)*)([^\]]*)\]/g, (match, ids, note) => {
    const numbers = ids.split(/,\s*/).flatMap(id => {
      const [first, last = first] = id.split(/[–-]/).map(Number);
      if (first < 1 || last < first || last > references.length) {
        throw new Error(`Unresolved inline citation ${match}`);
      }
      return Array.from({ length: last - first + 1 }, (_, index) => first + index);
    });
    return `[${numbers.map(number => `<a href="#reference-${number}" aria-label="Reference ${number}">${number}</a>`).join(", ")}${note}]`;
  });
}

function entryViews(entry, esc) {
  const links = [];
  if (["world-bank-whr", "great-lakes-social-protection", "burundi-merankabandi"].includes(entry.id) || entry.geo === "Bangladesh") {
    links.push(["compare/refugee", "Refugee-hosting comparison"]);
  }
  if (["Philippines", "Indonesia", "Bangladesh", "Vietnam"].includes(entry.geo)) {
    links.push([`countries/${entry.geo}`, `${entry.geo} financing overview`]);
  }
  if (["Malaysia", "Singapore", "Thailand"].includes(entry.geo) && entry.sector.includes("Health")) {
    links.push([`systems/${entry.geo}-healthcare`, `${entry.geo} healthcare snapshot`], ["compare/health", "Compare migrant healthcare"]);
  }
  for (const sector of ["Employment", "Education"]) {
    if (entry.geo === "Thailand" && entry.sector.includes(sector)) {
      links.push([`systems/Thailand-${sector.toLowerCase()}`, `Thailand ${sector.toLowerCase()} snapshot`]);
    }
  }
  if (["Philippines", "Bangladesh"].includes(entry.geo) && entry.sector.includes("Social protection")) {
    links.push([`systems/${entry.geo}-social-protection`, `${entry.geo} social protection snapshot`]);
  }
  return links.length ? `<h2>Explore further</h2><ul>${links.map(([href, label]) =>
    `<li><a href="/mapping#${href}">${esc(label)}</a></li>`).join("")}</ul>` : "";
}

export function editorialPage(entry, original, entriesById, refsById, { esc, documentShell, referenceList }) {
  const preserveDtsen = entry.slug === "indonesia-dtsen";
  const heading = preserveDtsen ? original.title : entry.title;
  const description = preserveDtsen ? original.description : entry.summary;
  const related = entry.related.map(id => entriesById.get(id));
  const metadata = [
    ["Country or region", entry.geo], ["Entry type", entry.subtype], ["Date or period", entry.year],
    ["Population", entry.population.join(", ")], ["Displacement driver", entry.drivers.join(", ")],
    ["Mobility pathway", entry.pathways.join(", ")], ["Public system", entry.sector.join(", ")]
  ];
  const originalReferences = original
    ? referenceList(original.referenceIds.map(id => refsById.get(id)), "References from the original entry", Infinity)
    : "";
  const originalText = original ? `<section class="original-record"><h2>${preserveDtsen ? "DTSEN, DTKS and SIKS-NG" : "Original record"}</h2>
    ${preserveDtsen ? "" : `<h3>${esc(original.title)}</h3>`}
    <p>${esc(original.description)}</p><p><strong>Why it matters.</strong> ${esc(original.whyItMatters)}</p></section>` : "";
  const narrative = entry.sections.map(([title, text]) =>
    `<section><h2>${esc(title)}</h2><p>${citationText(text, entry.refs, esc)}</p></section>`).join("");
  const bibliography = entry.refs.map(([cite, url, locator], index) =>
    `<li class="ref" id="reference-${index + 1}"><a href="${esc(url)}">${esc(cite)}</a>
      <small>${esc(locator)}</small></li>`).join("");
  const body = `<div class="mapping-library">
    ${mappingNavigation()}
    <header class="detail-head"><div class="container">
      <a data-mapping-return href="/mapping">Back to mapping</a>
      <p class="eyebrow">${esc(entry.type)} · ${esc(entry.geo)}</p>
      <h1>${esc(heading)}</h1><p>${esc(entry.summary)}</p>
    </div></header>
    <div class="container bodygrid">
      <article class="article">
        ${preserveDtsen ? originalText : ""}${narrative}${preserveDtsen ? "" : originalText}
        <h2 id="references">References and resources</h2><ol class="bibliography">${bibliography}</ol>
        ${originalReferences}
        ${related.length ? `<h2>Related entries</h2><ul class="related">${related.map(item =>
          `<li><a href="${item.path}">${esc(item.title)}</a><small>${esc(item.type)} · ${esc(item.geo)}</small></li>`).join("")}</ul>` : ""}
      </article>
      <aside class="sidebar">
        <h2>At a glance</h2><dl>${metadata.map(([label, value]) =>
          `<dt>${label}</dt><dd>${esc(value || "Not specified")}</dd>`).join("")}</dl>
        <ul><li><a href="${esc(entry.refs[0][1])}">Primary reference</a></li><li><a href="#references">All references</a></li></ul>
        ${entryViews(entry, esc)}
        <h2>Research themes</h2>
        ${Object.entries(entry.themes).map(([group, themes]) => `<p class="theme-group"><strong>${esc(group)}</strong></p>
          <ul class="tags">${themes.map(theme => `<li><a class="tag" href="/mapping?theme=${encodeURIComponent(`theme:${theme}`)}${regional.has(entry.geo) ? "" : `&amp;geo=${encodeURIComponent(entry.geo)}`}">${esc(theme)}</a></li>`).join("")}</ul>`).join("")}
      </aside>
    </div>
  </div><script type="module" src="/assets/mapping-return.js"></script>`;
  return documentShell({
    title: heading,
    description,
    path: entry.path.slice(0, -1),
    body: body.replace(/^[ \t]+$/gm, "")
  });
}
