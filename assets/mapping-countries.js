const sections = [
  ["country-governance", "Governance overview"],
  ["country-domestic-finance", "Domestic public finance"],
  ["country-development-finance", "Development finance"],
  ["country-public-systems", "Public systems"],
  ["country-research", "Related research and references"]
];

const documentTypes = [
  ["financing", "Financing and project documents"],
  ["implementation", "Implementation reporting and audits"],
  ["completion", "Completion reports"],
  ["evaluation", "Independent evaluations"]
];

export function setupCountries({ useCases, byId, records, systems }, { $, esc, heroView, pill, sourceLinks }) {
  const finance = {
    Philippines: { domestic: useCases.philippines, projects: useCases.projects,
      subtitle: "Domestic responsibilities and development finance across disaster recovery and conflict displacement.",
      related: ["philippines-disaster-risk-reduction-management-act", "marawi-compensation", "philippines-4ps"] },
    Indonesia: { domestic: [useCases.indonesia[0], useCases.indonesia[3]],
      development: useCases.indonesia.slice(1, 3), projects: useCases.indonesiaProjects,
      subtitle: "National and regional budgets, disaster preparedness and reconstruction financing.",
      related: ["indonesia-disaster-management-law", "indonesia-disaster-risk-finance", "palu-reconstruction"],
      comparison: ["compare", "Compare social protection arrangements"] },
    Vietnam: { domestic: useCases.vietnam, projects: useCases.vietnamProjects,
      subtitle: "Climate resilience, relocation responsibilities and development finance in the Mekong Delta.",
      related: ["vietnam-resolution-120", "mekong-delta-icr", "mekong-delta-ieg", "funding-futures"],
      comparison: ["compare", "Compare disaster-related social protection arrangements"] },
    Bangladesh: { governance: [useCases.bangladesh[0], useCases.bangladesh[3]],
      domestic: [useCases.bangladesh[2]], development: [useCases.bangladesh[1]],
      projects: useCases.bangladeshProjects,
      subtitle: "Humanitarian assistance and development finance for refugee and host communities.",
      related: ["bangladesh-iso", "bangladesh-help", "bangladesh-registration", "gcff"],
      comparison: ["compare/refugee", "Compare refugee-hosting finance and social protection"] }
  };

  const list = items => `<ul>${items.map(item => `<li>${esc(item)}</li>`).join("")}</ul>`;
  const links = items => `<ul>${items.map(item => `<li><a href="${esc(item.path)}">${esc(item.title)}</a></li>`).join("")}</ul>`;
  const label = text => text[0].toUpperCase() + text.slice(1);
  const recordsByPath = new Map(records.map(record => [record.path, record]));
  function appendRows(existing = [], additions = [], key) {
    const rows = new Map(existing.map(row => [row[key], row]));
    for (const row of additions) {
      if (!rows.has(row[key])) rows.set(row[key], row);
    }
    return [...rows.values()];
  }

  function evidenceRows(rows = []) {
    return rows.map(row => `<div class="data-row">
      <h4>${esc(row.label)}</h4><p>${esc(row.text)}</p>
      <details class="country-source-note"><summary>Sources for ${esc(row.label.toLowerCase())}</summary>${sourceLinks(row.refs)}</details>
      ${row.related?.length ? `<div class="related-inline">${row.related.map(id =>
        `<a href="${esc(byId[id].path)}">${esc(byId[id].title)}</a>`).join("")}</div>` : ""}
    </div>`).join("");
  }

  function projectDetails(project) {
    const sources = [...documentTypes, ["other", "Additional sources"]].map(([kind, heading]) => {
      const documents = project.docs.filter(doc => (doc.kind ?? "other") === kind);
      return documents.length ? `<div><h5>${heading}</h5>${sourceLinks(documents)}</div>` : "";
    }).join("");
    const related = (project.related ?? []).map(id => byId[id]);
    return `<li class="project" data-project-status="${esc(project.status)}">
      <details class="portfolio-project">
        <summary class="portfolio-row">
          <span class="portfolio-title">${esc(project.title)}</span>
          <span><span class="sr-only">Institution </span>${esc(project.bank)}</span>
          <span><span class="sr-only">Approved financing </span>${esc(project.amount)}</span>
          <span><span class="sr-only">Status </span>${pill(project.status)}</span>
        </summary>
        <div class="portfolio-project-content">
          <p class="meta">${esc(project.id)} · Approved ${esc(project.approved)} · ${esc(project.closing)}</p>
          <h4>Description</h4><p>${esc(project.purpose)}</p>
          <h4>Governance relevance</h4><p>${esc(project.interpretation)}</p>
          <h4>Financing components and disbursements</h4>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Financing components and disbursements">
            <table class="data-table">
              <thead><tr><th scope="col">Instrument</th><th scope="col">Amount</th><th scope="col">Status, milestone or disbursement</th></tr></thead>
              <tbody>${project.components.map(row =>
                `<tr><th scope="row">${esc(row[0])}</th><td>${esc(row[1])}</td><td>${esc(row[2])}</td></tr>`).join("")}</tbody>
            </table>
          </div>
          <h4>Reporting and evaluation</h4><p>${esc(project.evaluation)}</p>
          <div class="portfolio-sources">${sources}</div>
          ${related.length ? `<h4>Related Mapping research</h4>${links(related)}` : ""}
        </div>
      </details>
    </li>`;
  }

  function projectPortfolio(projects) {
    const statuses = [...new Set(projects.map(project => project.status))];
    return `<h4>Selected projects</h4>
      <p class="note"><strong>Financing methodology.</strong> These are selected operations. Figures and statuses reflect dated sources. Approvals, disbursements, expenditure, borrower contributions and funding requirements describe different measures. Project amounts may cover broader populations and activities. Component amounts should not be added to their project totals, and component status can differ from project status.</p>
      <div class="controls"><div><label for="project-status">Project status</label>
        <select id="project-status" aria-controls="project-list"><option value="">All statuses</option>
          ${statuses.map(status => `<option>${esc(status)}</option>`).join("")}
        </select>
      </div></div>
      <p id="project-count" class="note" role="status"></p>
      <div class="portfolio-row portfolio-head" aria-hidden="true">
        <span>Project</span><span>Institution</span><span>Approved financing</span><span>Status</span>
      </div>
      <ul id="project-list" class="portfolio-list">${projects.map(projectDetails).join("")}</ul>`;
  }

  function renderSection(index, content) {
    const [id, heading] = sections[index];
    return `<section class="sectionbox country-section" id="${id}" tabindex="-1" aria-labelledby="${id}-title">
      <h3 id="${id}-title">${heading}</h3>${content}
    </section>`;
  }

  return function renderCountry(profile) {
    const country = profile.country;
    const geo = country === "Lao PDR" ? "Laos" : country;
    const existing = finance[country] ?? {};
    const extra = useCases.countryResearchAdditions[country] ?? {};
    const countryFinance = { ...existing };
    for (const key of ["governance", "domestic", "development"]) {
      countryFinance[key] = appendRows(existing[key], extra[key], "label");
    }
    countryFinance.projects = appendRows(existing.projects, extra.projects, "id").map(project => {
      const projectLinks = extra.projectLinks?.[project.id];
      return projectLinks ? { ...project, related: [...new Set([...(project.related ?? []), ...projectLinks])] } : project;
    });
    const snapshots = systems.filter(snapshot => snapshot.country === country);
    const research = new Map([
      ...profile.relatedRoutes.map(path => recordsByPath.get(path)),
      ...records.filter(record => record.geo === geo),
      ...[...(existing.related ?? []), ...(extra.related ?? [])].map(id => byId[id])
    ].filter(Boolean).map(record => [record.path, record]));
    const comparison = countryFinance.comparison;
    const title = heroView("Countries", country,
      countryFinance.subtitle ?? "Displacement governance, public systems and financing.");
    const content = [
      `<p>${esc(profile.overview)}</p>
        <details class="country-source-note"><summary>Institutions and governance patterns</summary><div class="country-governance-grid">
          <div><h4>Displacement contexts</h4>${list(profile.mainDisplacementContexts)}</div>
          <div><h4>Institutional architecture</h4>${list(profile.institutionalArchitecture)}</div>
          <div><h4>Governance patterns</h4>${list(profile.mainGovernancePatterns)}</div>
        </div></details>
        ${evidenceRows(countryFinance.governance)}
        <h4>Policy opportunities</h4>
        ${profile.reformOpportunities.map(text => `<p>${esc(text)}</p>`).join("")}`,
      evidenceRows(countryFinance.domestic),
      evidenceRows(countryFinance.development) + (countryFinance.projects.length ? projectPortfolio(countryFinance.projects) : ""),
      `
        <h4>Priority systems identified in this profile</h4>${list(profile.priorityPublicSystems)}
        ${snapshots.length ? links(snapshots.map(snapshot => ({
          path: `#systems/${snapshot.route}`, title: `${label(snapshot.system)} snapshot`
        }))) : ""}`,
      `<h4>Mapping research</h4>${links([...research.values()])}
        ${comparison ? `<p><a href="#${comparison[0]}">${comparison[1]}</a>${country === "Bangladesh" ? " · The comparison examines four Great Lakes countries. Bangladesh provides separate context." : ""}</p>` : ""}
        <details class="country-source-note"><summary>Key references</summary>${links(profile.references)}</details>`
    ];
    $("mapping-research").innerHTML = title + `<div class="container content country-profile">
      <nav class="country-section-nav" aria-label="Country profile sections">
        ${sections.map(([id, heading], index) => content[index] ?
          `<button type="button" data-country-section="${id}">${heading}</button>` : "").join("")}
      </nav>
      ${content.map((section, index) => section ? renderSection(index, section) : "").join("")}
    </div>`;

    $("mapping-research").querySelector(".country-section-nav").addEventListener("click", event => {
      const button = event.target.closest("[data-country-section]");
      if (!button) return;
      const section = $(button.dataset.countrySection);
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: "start" });
    });
    const filter = $("project-status");
    if (filter) {
      const rows = [...$("project-list").children];
      const update = () => {
        let visible = 0;
        for (const row of rows) {
          row.hidden = Boolean(filter.value && row.dataset.projectStatus !== filter.value);
          if (!row.hidden) visible++;
        }
        $("project-count").textContent = `${visible} of ${rows.length} projects`;
      };
      filter.addEventListener("change", update);
      update();
    }
  };
}
