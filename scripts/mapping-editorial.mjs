import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const regional = new Set([
  "ASEAN", "Brunei", "Cambodia", "Indonesia", "Laos", "Malaysia", "Myanmar",
  "Philippines", "Singapore", "Thailand", "Timor-Leste", "Vietnam"
]);
const stableSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const entryTypes = {
  "Law or regulation": "Laws and policies",
  "Policy or strategy": "Laws and policies",
  "Administrative practice": "Systems and programmes",
  "Public programme": "Systems and programmes",
  "Institutional arrangement": "Systems and programmes",
  "Coordination mechanism": "Systems and programmes",
  "Implementation case": "Cases and interventions"
};

export function sourceAnnotations(reference) {
  return [reference.relevance, reference.applicability].filter(text =>
    text && !/^(?:Supports the mapping|Applies to|Geographic scope:)/i.test(text));
}

export function sourceSystems(reference) {
  const text = reference.applicability ?? "";
  const system = text.match(/Public systems?: ([^.]+)/i)?.[1] ??
    text.match(/^Applies to .*? and the public system ([^.]+)/i)?.[1];
  return system ? system[0].toUpperCase() + system.slice(1) : "";
}

export function publicCountryProfile(profile) {
  return {
    ...profile,
    overview: profile.overview.replace(" that this profile already identifies", ""),
    reformOpportunities: profile.reformOpportunities.map(text =>
      text.replace("pilot portable entitlements", "test portable entitlements"))
  };
}

export async function loadEditorialMapping(dataDir, records, references, aliases, profiles) {
  const [developed, taxonomy, useCases] = await Promise.all(
    ["editorial-entries.json", "taxonomy.json", "use-cases.json"].map(async file =>
      JSON.parse(await readFile(resolve(dataDir, file), "utf8")))
  );
  const legacy = new Map(records.map(record => [record.slug, record]));
  const recordsById = new Map(records.map(record => [record.id, record]));
  const refs = new Map(references.map(reference => [reference.id, reference]));
  const reserved = new Set(["references", "methodology", ...aliases.map(alias => alias.slug)]);
  const ids = new Set(developed.map(entry => entry.id));
  const slugs = new Set(developed.map(entry => entry.slug));
  const retained = records.filter(record => !slugs.has(record.slug)).map(record => ({
    id: record.id,
    path: `/mapping/${record.slug}/`,
    title: record.title,
    geo: record.countryRegion[0] === "Lao PDR" ? "Laos" : record.countryRegion[0],
    type: entryTypes[record.instrumentResponseType],
    population: [
      ...(record.displacementContext.includes("Internal displacement") ? ["Internally displaced persons"] : []),
      ...(record.displacementContext.includes("Refugee hosting") ? ["Refugees and asylum seekers"] : []),
      ...(record.displacementContext.includes("Statelessness") ? ["Stateless persons"] : []),
      ...(record.displacementContext.includes("Development-induced displacement") ? ["Project-affected populations"] : []),
      ...(/migrant worker|overseas filipinos|fund migrant coverage/i.test(record.title) ? ["Migrants and migrant workers"] : [])
    ],
    drivers: record.displacementContext.includes("Climate and disaster displacement") ? ["Disasters and environmental hazards"] : [],
    sector: [record.publicSystem],
    summary: record.description,
    search: [record.whyItMatters, ...record.displacementContext, record.instrumentResponseType,
      ...record.referenceIds.map(id => refs.get(id)?.referenceTitle)]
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
      ...publicCountryProfile(profile),
      relatedRoutes: profile.relatedMappingRecordIds.map(id => `/mapping/${recordsById.get(id).slug}/`),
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
        <p id="filter-coverage-note" class="note" hidden>Classification filters show research with documented matches. Other material may still be relevant.</p>
        <div class="grid" id="results"></div>
        <nav id="pagination" class="pagination" aria-label="Mapping results pages" hidden></nav>
        <noscript>
          <p>Enable JavaScript to use the Mapping filters and comparison views.</p>
          <h2>Mapping entries</h2><ul>${catalog}</ul>
        </noscript>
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
  if ((regional.has(entry.geo) && entry.geo !== "ASEAN") || ["Bangladesh", "Colombia"].includes(entry.geo)) {
    const country = entry.geo === "Laos" ? "Lao PDR" : entry.geo;
    links.push([`countries/${encodeURIComponent(country)}`, `${country} country profile`]);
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

export function editorialPage(entry, original, entriesById, refsById, { esc, documentShell }) {
  const preserveDtsen = entry.slug === "indonesia-dtsen";
  const heading = preserveDtsen ? original.title : entry.title;
  const description = preserveDtsen ? original.description : entry.summary;
  const related = entry.related.map(id => entriesById.get(id));
  const metadata = [
    ["Entry type", entry.subtype], ["Date or period", entry.year],
    ["Population", entry.population.join(", ")], ["Displacement driver", entry.drivers.join(", ")],
    ["Mobility pathway", entry.pathways.join(", ")], ["Public system", entry.sector.join(", ")]
  ];
  const narrative = entry.sections.map(([title, text], index) => {
    const context = index === 0 ? original?.description
      : title === "Significance for displacement governance" ? original?.whyItMatters : "";
    const label = preserveDtsen && index === 0 ? "DTSEN, DTKS and SIKS-NG" : title;
    const contextParagraph = context && !text.includes(context) ? `<p>${esc(context)}</p>` : "";
    return `<section><h2>${esc(label)}</h2>${contextParagraph}<p>${citationText(text, entry.refs, esc)}</p></section>`;
  }).join("");
  const legacyRefs = (original?.referenceIds ?? []).map(id => refsById.get(id));
  const usedReferences = new Set();
  const referenceHref = ref => `/mapping/references/${esc(ref.slug)}/`;
  const bibliography = entry.refs.map(([cite, url, locator], index) => {
    const matched = legacyRefs.filter(ref => ref.url === url && !usedReferences.has(ref.id));
    matched.forEach(ref => usedReferences.add(ref.id));
    const relatedSources = matched.map(ref => `<small><a href="${referenceHref(ref)}">${esc(ref.referenceTitle)}</a></small>`).join("");
    return `<li class="ref" id="reference-${index + 1}"><a href="${esc(url)}">${esc(cite)}</a>
      <small>${esc(locator)}</small>${relatedSources}</li>`;
  }).join("") + legacyRefs.filter(ref => !usedReferences.has(ref.id)).map(ref =>
    `<li class="ref"><a href="${referenceHref(ref)}">${esc(ref.referenceTitle)}</a>
      <small>${esc([ref.authorInstitution, ref.year, ref.referenceType].filter(Boolean).join(" · "))}</small>
      ${sourceAnnotations(ref).map(note => `<small>${esc(note)}</small>`).join("")}
      ${ref.url ? `<small><a href="${esc(ref.url)}">View original source</a></small>` : ""}</li>`).join("");
  const body = `<div class="mapping-library">
    ${mappingNavigation()}
    <header class="detail-head"><div class="container">
      <a data-mapping-return href="/mapping">Back to mapping</a>
      <p class="eyebrow">${esc(entry.type)} · ${esc(entry.geo)}</p>
      <h1>${esc(heading)}</h1><p>${esc(entry.summary)}</p>
    </div></header>
    <div class="container bodygrid">
      <article class="article">
        ${narrative}
        <h2 id="references">References and resources</h2><ol class="bibliography">${bibliography}</ol>
        ${related.length ? `<h2>Related research</h2><ul class="related">${related.map(item =>
          `<li><a href="${item.path}">${esc(item.title)}</a><small>${esc(item.type)} · ${esc(item.geo)}</small></li>`).join("")}</ul>` : ""}
      </article>
      <aside class="sidebar">
        <h2>At a glance</h2><dl>${metadata.filter(([, value]) => value).map(([label, value]) =>
          `<dt>${label}</dt><dd>${esc(value)}</dd>`).join("")}</dl>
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
