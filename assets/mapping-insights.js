import { setupCountries } from "./mapping-countries.js";

const calendarDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric"
});
const calendarMonth = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short", year: "numeric" });
function sourceDate(value) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return calendarDate.format(new Date(value + "T00:00:00Z"));
    if (/^\d{4}-\d{2}$/.test(value)) return calendarMonth.format(new Date(value + "-01T00:00:00Z"));
    return value;
}

export function setupInsights({ useCases, byId, profiles, entries, retained }, $, esc) {
    function sourceLinks(refs) {
        const grouped = new Map();
        for (const r of refs) {
            const prev = grouped.get(r.url);
            if (prev) {
                if (r.locator && !prev.locators.includes(r.locator))
                    prev.locators.push(r.locator);
            }
            else
                grouped.set(r.url, { ...r, locators: r.locator ? [r.locator] : [] });
        }
        return grouped.size ? `<ul class="source-list">${[...grouped.values()].map(r => `<li><a href="${esc(r.url)}">${esc(r.title)}</a>${r.publisher ? ' · ' + esc(r.publisher) : ''}${r.date ? ' · ' + esc(sourceDate(r.date)) : ''}${r.locators.length ? ' — ' + esc(r.locators.join('; ')) : ''}</li>`).join('')}</ul>` : '';
    }
    function sourceNote(refs) {
        return refs.length ? `<details class="country-source-note"><summary>Sources</summary>${sourceLinks(refs)}</details>` : '';
    }
    function comparisonSummary(control, rows, counts) {
        const characteristic = $(control).selectedOptions[0].textContent;
        return `<h3>${esc(characteristic)}</h3>
          <p class="comparison-summary"><strong>${rows.length} countries examined</strong> · Yes ${counts.Yes} · No ${counts.No} · Unknown ${counts.Unknown}</p>`;
    }
    function dataRows(rows) {
        return rows.map(r => `<div class="data-row">
      <h3>${esc(r.label)}</h3>
      <p>${esc(r.text)}</p>${sourceNote(r.refs)}</div>`).join('');
    }
    function heroView(eyebrow, title, desc) {
        return `<div class="mapping-view-head">
      <div class="container">
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h2>${esc(title)}</h2>
      <p>${esc(desc)}</p>
      </div>
      </div>`;
    }
    function pill(s) {
        return `<span class="status ${s === 'Active' || s === 'Yes' ? 'active-state' : s === 'Unknown' || s === 'Not established' ? 'unknown-state' : ''}">${esc(s)}</span>`;
    }
    function relatedLinks(ids) {
        return `<div class="related-inline">${ids.map(id => `<a href="${byId[id].path}">${esc(byId[id].title)}</a>`).join('')}</div>`;
    }
    const countryChoices = ['Philippines', ...profiles.map(profile => profile.country).filter(country => country !== 'Philippines')];
    const externalCountries = new Set(profiles.filter(profile => profile.profileType === 'Comparative case').map(profile => profile.country));
    const systems = [
        { route: 'Thailand-healthcare', country: 'Thailand', system: 'healthcare' },
        { route: 'Philippines-social-protection', country: 'Philippines', system: 'social protection' },
        { route: 'Thailand-employment', country: 'Thailand', system: 'employment' },
        { route: 'Thailand-education', country: 'Thailand', system: 'education' },
        { route: 'Malaysia-healthcare', country: 'Malaysia', system: 'healthcare' },
        { route: 'Singapore-healthcare', country: 'Singapore', system: 'healthcare' },
        { route: 'Bangladesh-social-protection', country: 'Bangladesh', system: 'social protection' },
        ...useCases.systemResearchAdditions
    ];
    const systemCountries = [...new Set(systems.map(snapshot => snapshot.country))];
    let systemFallback;
    let systemChoice;
    let comparisonChoice;
    function selectField(label, id, options) {
        return `<div><label for="${id}">${label}</label>
          <select id="${id}" aria-controls="mapping-research">${options}</select></div>`;
    }
    function option(value, label, current) {
        return `<option value="${esc(value)}"${value === current ? " selected" : ""}>${esc(label)}</option>`;
    }
    function countrySelector(id, values, current) {
        const groups = [
            ['Southeast Asia', values.filter(country => !externalCountries.has(country))],
            ['External comparator', values.filter(country => externalCountries.has(country))]
        ];
        const options = groups.filter(([, countries]) => countries.length).map(([label, countries]) =>
            `<optgroup label="${label}">${countries.map(country => option(country, country, current)).join("")}</optgroup>`
        ).join("");
        return selectField("Country", id, options);
    }
    function systemTitle() {
        return `${systemChoice.country} — ${systemChoice.system}`;
    }
    function systemControlLabel(system) {
        return system[0].toUpperCase() + system.slice(1);
    }
    function systemRows(rows, route) {
        const existing = new Set(rows.map(row => row.label));
        const additions = useCases.systemResearchAmendments.filter(amendment => amendment.route === route)
            .map(amendment => amendment.row).filter(row => !existing.has(row.label));
        return [...rows, ...additions];
    }
    function systemTableRows(rows) {
        return rows.map(row => `<tr><th scope="row">${esc(row.label)}</th><td>${esc(row.text)}
          ${sourceNote(row.refs)}${row.related?.length ? relatedLinks(row.related) : ""}</td></tr>`).join("");
    }
    function renderAdditionalSystem(snapshot) {
        $('mapping-research').innerHTML = heroView("Public systems / " + snapshot.country, systemTitle(), snapshot.description)
          + `<div class="container content">
          <section class="sectionbox"><h2>How the system works</h2>
            <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
              <table class="data-table"><thead><tr><th scope="col">Pathway</th>
                <th scope="col">Access, administration and financing</th></tr></thead>
                <tbody>${systemTableRows(snapshot.rows)}</tbody></table>
            </div>
            <p class="caution">${esc(snapshot.limitations)}</p>
            <h3>Related research</h3>${relatedLinks(snapshot.related)}
          </section></div>`;
    }
    function renderNewSystem() {
        const e = $('mapping-research'), work = systemChoice.system === 'employment', rows = work ? useCases.employment : useCases.education;
        const desc = work ? 'How temporary shelter refugees access employment, and how that connects to ordinary public institutions.' : 'How public schools and complementary learning centres provide education across legal and administrative categories.';
        e.innerHTML = heroView('Public systems / Thailand', systemTitle(), desc) + `<div class="container content"><p class="intro">${work ? 'This snapshot covers the original shelter employment reform and reported developments through October 2026. It does not establish the latest permit rules for every population.' : 'This snapshot covers non-Thai and unregistered children, including the distinct arrangements for shelter residents. It is not a current entitlement guide.'}</p>
      <section class="sectionbox">
      <h2>How the system works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col" style="width:26%">Pathway or function</th><th scope="col">Access, administration and financing</th>
      </tr>
      </thead>
      <tbody>${systemTableRows(systemRows(rows, systemChoice.route))}</tbody>
      </table>
      </div>${relatedLinks(work ? ['thailand-refugee-employment', 'thai-migrant-health', 'asean-consensus-migrant-workers-rights'] : ['thailand-education-access', 'thailand-education-research', 'thailand-refugee-employment'])}</section>
      <section class="sectionbox">
      <h3>Scope and limitations</h3>
      <p>${work ? 'The available evidence does not establish current renewal or geographic rules, take-up, continuity after employer changes, benefit portability or the effects of changes in assistance on non-working households.' : 'Information on enrolment, school progression, public subsidies and household costs is limited. The available sources do not establish continuity of recognized learning across shelters, learning centres and public schools.'}</p><a href="#systems/Thailand-healthcare">Thailand healthcare snapshot</a>
      </section>
      </div>`;
    }
    function renderInsight(mode) {
        const e = $('mapping-research');
        if (mode === 'systems' && systemChoice.rows) {
            renderAdditionalSystem(systemChoice);
            return;
        }
        if (mode === 'compare' && comparisonChoice === 'Migrant healthcare') {
            renderHealthComparison();
            return;
        }
        if (mode === 'systems' && ['Malaysia-healthcare', 'Singapore-healthcare'].includes(systemChoice.route)) {
            renderRegionalHealth();
            return;
        }
        if (mode === 'compare' && comparisonChoice === 'Refugee hosting and social protection') {
            renderRefugeeComparison();
            return;
        }
        if (mode === 'systems' && systemChoice.route === 'Bangladesh-social-protection') {
            renderBangladeshSystem();
            return;
        }
        if (mode === 'systems' && ['Thailand-employment', 'Thailand-education'].includes(systemChoice.route)) {
            renderNewSystem();
            return;
        }
        if (mode === 'systems' && systemChoice.route === 'Philippines-social-protection') {
            e.innerHTML = heroView('Public systems / Philippines', 'Philippines — social protection', 'How ordinary social assistance can respond to displacement-related shocks, and where coverage remains uncertain.') + `<div class="container content"><p class="intro">This snapshot focuses on 4Ps, its eligibility, emergency adaptations and health insurance link. It is not a comprehensive inventory of social protection or a current entitlement guide.</p>
      <section class="sectionbox">
      <h2>How the system works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col">Programme or pathway</th><th scope="col">Access, administration and financing</th>
      </tr>
      </thead>
      <tbody>${useCases.socialProtection.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceNote(r.refs)}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>${relatedLinks(['philippines-4ps', 'philippines-anticipatory-action-review'])}</section>
      <section class="sectionbox">
      <h2>What the arrangements mean for displaced households</h2>
      <p>The programme has ordinary budget authority, a targeting system and discretion to adjust conditions during crises. Actual emergency delivery is reported, but whether newly displaced households receive assistance regardless of earlier enrolment remains unanswered. No displacement-specific coverage percentage can be calculated.</p><a href="#compare">Compare with Indonesia and Vietnam</a>
      </section>
      </div>`;
            ;
        }
        else if (mode === 'systems') {
            e.innerHTML = heroView('Public systems / Thailand', 'Thailand — healthcare', 'How eligibility, service provision and financing vary by population.') + `<div class="container content"><p class="intro">Thailand has a common public provider network but differentiated financing and eligibility pathways. This snapshot combines historical public-system research with developments reported in 2025–2026. It is not a comprehensive or current legal eligibility guide.</p>
      <section class="sectionbox">
      <h2>How coverage works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col" style="width:26%">Population or pathway</th><th scope="col">Access and financing</th>
      </tr>
      </thead>
      <tbody>${systemTableRows(systemRows(useCases.health, systemChoice.route))}</tbody>
      </table>
      </div>${relatedLinks(['thai-migrant-health', 'thailand-universal-coverage-scheme', 'thailand-refugee-camp-border-assistance-architecture'])}</section>
      <section class="sectionbox">
      <h2>From shelter care to public provision</h2>${dataRows([useCases.healthtransition])}<h2>Financing the transition</h2>${dataRows(useCases.healthfin)}<p class="caution">These figures describe reported costs, estimated needs, proposed financing and a signed grant. They do not establish actual budget expenditure.</p>
      </section>
      <section class="sectionbox">
      <h3>Scope and limitations</h3>
      <p>Available evidence on enrolment, service use, treatment costs, portability across employers and provinces, and recurrent financing at receiving facilities is limited. Eligibility for non-working households and asylum seekers is not established.</p><a href="#compare/health">Compare migrant healthcare across Southeast Asia</a>
      </section>
      </div>`;
            ;
        }
        else {
            $('mapping-selection').innerHTML = `${comparisonChooser()}${sectorChooser()}<div>
      <label for="financing-filter">Financing arrangement</label>
      <select id="financing-filter"><option value="all">Disaster recovery or climate adaptation loan / credit</option><option value="recovery">Disaster recovery loan</option><option value="adaptation">Climate adaptation credit</option>
      </select>
      </div>
      <div>
      <label for="comparison-field">Social protection characteristic</label>
      <select id="comparison-field"><option value="formal">Formal emergency adjustment to ordinary assistance</option><option value="delivery">Reported delivery through ordinary assistance after / before a shock</option><option value="idp">Specifically displaced households receiving assistance</option>
      </select>
      </div>`;
            e.innerHTML = heroView('Mapping / Compare', 'Compare countries', 'Explore selected institutional characteristics across countries, with financing information and original references.') + `<div class="container content">
      <p class="intro">Southeast Asia is the primary research area. This comparison covers selected social protection arrangements in the Philippines, Indonesia and Vietnam.</p>
      <section class="sectionbox">
      <p class="caution">Available comparison: disaster recovery or climate adaptation financing and social protection. Historical observations from different years; not a representative or contemporaneous Southeast Asian sample. Co-occurrence does not establish causation. Unknown means not established by the material reviewed, not absent. The comparison counts countries, not documents or projects.</p>
      <div id="compare-result" aria-live="polite">
      </div>
      <button class="btn" id="export-csv">Download comparison CSV</button>

      </section>
      </div>`;
            ['financing-filter', 'comparison-field'].forEach(id => $(id).onchange = compare);
            $('export-csv').onclick = exportCompare;
            wireComparisonChooser();
            wireSector();
            compare();
        }
    }
    function comparisonChooser() {
        const external = comparisonChoice === 'Refugee hosting and social protection';
        return `<div>
      <label for="comparison-choice">Geographic scope</label>
      <select id="comparison-choice"><option value="sea" ${external ? '' : 'selected'}>Southeast Asia</option><option value="external" ${external ? 'selected' : ''}>External comparison — Great Lakes region</option>
      </select>
      </div>`;
    }
    function wireComparisonChooser() {
        $('comparison-choice').onchange = () => { location.hash = $('comparison-choice').value === 'external' ? 'compare/refugee' : 'compare'; };
    }
    function sectorChooser() {
        return `<div>
      <label for="comparison-sector">Public system</label>
      <select id="comparison-sector"><option value="social" ${comparisonChoice === 'Migrant healthcare' ? '' : 'selected'}>Social protection</option><option value="health" ${comparisonChoice === 'Migrant healthcare' ? 'selected' : ''}>Healthcare</option>
      </select>
      </div>`;
    }
    function wireSector() {
        $('comparison-sector').onchange = () => { location.hash = $('comparison-sector').value === 'health' ? 'compare/health' : 'compare'; };
    }
    function renderBangladeshSystem() {
        const e = $('mapping-research');
        e.innerHTML = heroView('External comparator / Bangladesh', 'Bangladesh — social protection', 'How ordinary social assistance, refugee assistance and development operations fit together.') + `<div class="container content"><p class="intro">A selective snapshot, not a current entitlement guide. The national policy description is historical (June 2022); programme approvals and UNHCR priorities are newer.</p>
      <section class="sectionbox">
      <h2>How the system works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col">Programme or pathway</th><th scope="col">Access, administration and financing</th>
      </tr>
      </thead>
      <tbody>${useCases.bangladeshSocialProtection.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceNote(r.refs)}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>${relatedLinks(['bangladesh-iso', 'bangladesh-help', 'bangladesh-registration', 'world-bank-whr'])}</section>
      <section class="sectionbox">
      <h3>Scope and limitations</h3>
      <p>Project-supported services do not establish ordinary entitlements. The available evidence on receipt by refugees, current safety-net rules and public expenditure is limited.</p>
      <p><a href="#countries/Bangladesh">Bangladesh country profile</a>
      </p>
      <p><a href="#compare/refugee">Compare refugee-hosting finance and social protection</a>
      </p>
      </section>
      </div>`;
    }
    function renderRefugeeComparison() {
        const e = $('mapping-research');
        $('mapping-selection').innerHTML = `${comparisonChooser()}<div>
      <label for="refugee-finance">Financing arrangement</label>
      <select id="refugee-finance"><option>IDA refugee-hosting finance</option>
      </select>
      </div>
      <div>
      <label for="refugee-field">Social protection characteristic</label>
      <select id="refugee-field"><option value="eligibility">Refugee eligibility in the named programme</option><option value="participation">Reported refugee participation in the named programme</option>
      </select>
      </div>`;
        e.innerHTML = heroView('Mapping / Compare / External comparator', 'Compare countries', 'Explore selected institutional characteristics across countries, with financing information and original references.') + `<div class="container content">
      <p class="intro">External comparator, not part of Southeast Asia coverage. Burundi, Democratic Republic of the Congo, Rwanda and Uganda form the complete sample of the April 2026 World Bank study; not all recipients of refugee-hosting finance.</p>
      <section class="sectionbox">
      <p class="caution">Programme types differ: DRDIP is a targeted community-development operation, unlike an ordinary national cash transfer. Rwanda’s VUP is distinct from Jya Mbere. The denominator counts countries once; participation is not a coverage rate. Dates vary; this is not a current legal audit or causal test.</p>
      <div id="refugee-result" aria-live="polite">
      </div>
      <button class="btn" id="refugee-export">Download comparison CSV</button>
      ${relatedLinks(['great-lakes-social-protection', 'world-bank-whr', 'burundi-merankabandi'])}</section>
      <section class="sectionbox">
      <h2>Related country context</h2>
      <p>Bangladesh also receives WHR finance. It is not counted in this four-country study because the policy sources and programme scope differ. Explore its separate country and social protection snapshots.</p>
      <p><a href="#countries/Bangladesh">Bangladesh country profile</a> · <a href="#systems/Bangladesh-social-protection">Social protection snapshot</a>
      </p>
      </section>
      </div>`;
        wireComparisonChooser();
        $('refugee-field').onchange = renderRefugeeRows;
        $('refugee-export').onclick = exportRefugee;
        renderRefugeeRows();
    }
    function renderRefugeeRows() {
        const field = $('refugee-field').value, rows = useCases.refugeeComparison, counts = { Yes: 0, No: 0, Unknown: 0 };
        rows.forEach(r => counts[r[field]]++);
        $('refugee-result').innerHTML = comparisonSummary('refugee-field', rows, counts) + `<div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table comp-table">
      <thead>
      <tr><th scope="col">Country</th><th scope="col">Financing arrangement</th><th scope="col">Selected programme</th><th scope="col">Result</th><th scope="col">Explanation and references</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.country)}</td><td>${esc(r.finance)}${sourceNote([r.finance_ref])}</td><td>${esc(r.programme)}</td><td>${pill(r[field])}</td><td>${esc(r.notes)}${sourceNote(r.refs)}<a href="${byId[r.entry].path}">Read the research</a></td>
      </tr>`).join('')}</tbody>
      </table>
      </div>`;
    }
    function exportRefugee() {
        const field = $('refugee-field').value;
        const rows = [['Country', 'Financing arrangement', 'Selected programme', 'Characteristic', 'Result', 'Explanation', 'Financing reference', 'Programme references'], ...useCases.refugeeComparison.map(r => [r.country, r.finance, r.programme, $('refugee-field').selectedOptions[0].textContent, r[field], r.notes, r.finance_ref.url, r.refs.map(x => x.url + ' — ' + x.locator).join(' | ')])];
        const csv = rows.map(row => row.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mapping-refugee-comparison.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    function renderRegionalHealth() {
        const e = $('mapping-research'), my = systemChoice.country === 'Malaysia', c = my ? 'Malaysia' : 'Singapore', rows = my ? useCases.malaysiaHealth : useCases.singaporeHealth;
        const ids = my ? ['malaysia-foreign-worker-health-protection-scheme', 'malaysia-refugee-healthcare'] : ['singapore-migrant-worker-medical-insurance'];
        e.innerHTML = heroView('Public systems / ' + c, systemTitle(), my ? 'Distinguishing public hospital charges, voluntary refugee insurance and employment-linked coverage.' : 'Understanding insurance obligations, employer responsibility and the limits of employment-linked coverage.') + `<div class="container content"><p class="intro">This profile covers selected healthcare pathways described in the cited guidance as of November 2026.</p>
      <section class="sectionbox">
      <h2>How the system works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col">Population or pathway</th><th scope="col">Access, administration and financing</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceNote(r.refs)}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>${relatedLinks(ids)}</section>
      <section class="sectionbox">
      <h2>Significance for displacement governance</h2>
      <p>${my ? 'Reduced public hospital charges, voluntary refugee insurance and compulsory worker insurance serve different populations and allocate costs differently. Documentation and affordability remain central to continuity.' : 'The employment relationship is a route to financing medical care, but it does not establish continuing coverage after a change of legal or employment status.'}</p>
      <p>Actual enrolment, claims, affordability and effective access are not measured in this snapshot.</p><a href="#compare/health">Compare migrant healthcare across Southeast Asia</a>
      </section>
      </div>`;
    }
    function renderHealthComparison() {
        const e = $('mapping-research');
        $('mapping-selection').innerHTML = `${comparisonChooser()}${sectorChooser()}<div>
      <label for="health-finance">Financing arrangement</label>
      <select id="health-finance"><option value="all">All selected insurance arrangements</option><option value="public">Premium-based public scheme</option><option value="dedicated">Dedicated compulsory insurance</option>
      </select>
      </div>
      <div>
      <label for="health-field">Institutional characteristic</label>
      <select id="health-field"><option value="insurance">Documented insurance pathway for hospital care</option><option value="premium">Employer permitted to recover premium from wages</option>
      </select>
      </div>`;
        e.innerHTML = heroView('Mapping / Compare', 'Compare countries', 'Explore selected institutional characteristics across countries, with financing information and original references.') + `<div class="container content">
      <p class="intro">Southeast Asia is the primary research area. This healthcare comparison covers three selected migrant-worker insurance arrangements, not overall healthcare access or refugee entitlements.</p>
      <section class="sectionbox">
      <p class="caution">Population: selected eligible migrant workers. Malaysia and Singapore's named arrangements are not national coverage rates. Thailand's employer premium-recovery rule is not established by the historical MHIS source. No regional census or causal inference.</p>
      <div id="health-result" aria-live="polite">
      </div>
      <button class="btn" id="health-export">Download comparison CSV</button>
      </section>
      </div>`;
        wireComparisonChooser();
        wireSector();
        $('health-finance').onchange = renderHealthRows;
        $('health-field').onchange = renderHealthRows;
        $('health-export').onclick = exportHealth;
        renderHealthRows();
    }
    function healthRows() {
        const f = $('health-finance').value;
        return useCases.healthComparison.filter(r => f === 'all' || r.kind === f);
    }
    function renderHealthRows() {
        const rows = healthRows(), field = $('health-field').value, counts = { Yes: 0, No: 0, Unknown: 0 };
        rows.forEach(r => counts[r[field]]++);
        $('health-result').innerHTML = comparisonSummary('health-field', rows, counts) + `<div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table comp-table">
      <thead>
      <tr><th scope="col">Country</th><th scope="col">Selected insurance arrangement</th><th scope="col">Result</th><th scope="col">Explanation and references</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.country)}<br><a href="#systems/${esc(r.country)}-healthcare">System snapshot</a></td><td>${esc(r.programme)}<br>${esc(r.finance)}</td><td>${pill(r[field])}</td><td>${esc(r.notes)}${sourceNote(r.refs)}<a href="${byId[r.entry].path}">Read the research</a></td>
      </tr>`).join('')}</tbody>
      </table>
      </div>`;
    }
    function exportHealth() {
        const field = $('health-field').value;
        let arr = [['Country', 'Population and programme', 'Financing arrangement', 'Characteristic', 'Result', 'Explanation', 'References'], ...healthRows().map(r => [r.country, r.programme, r.finance, $('health-field').selectedOptions[0].textContent, r[field], r.notes, r.refs.map(x => x.url + ' — ' + x.locator).join(' | ')])];
        let csv = arr.map(row => row.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
        let url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
        let a = document.createElement('a');
        a.href = url;
        a.download = 'mapping-healthcare-comparison.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    function selectedRows() {
        const f = $('financing-filter').value;
        return useCases.comparison.filter(r => f === 'all' || r.finance_kind === f);
    }
    function compare() {
        const field = $('comparison-field').value;
        const rows = selectedRows();
        const counts = { Yes: 0, No: 0, Unknown: 0 };
        rows.forEach(r => counts[r[field]]++);
        $('compare-result').innerHTML = comparisonSummary('comparison-field', rows, counts) + `<div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table comp-table">
      <thead>
      <tr><th scope="col">Country</th><th scope="col">Financing arrangement</th><th scope="col">Result</th><th scope="col">Explanation and references</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.country)}${countryChoices.includes(r.country) ? `<br><a href="#countries/${esc(r.country)}">Country profile</a>` : ''}${r.country === 'Philippines' ? '<br><a href="#systems/Philippines-social-protection">System snapshot</a>' : ''}</td><td>${esc(r.finance)}${sourceNote([r.finance_ref])}</td><td>${pill(r[field])}</td><td>${esc(r.notes)}${sourceNote(r.refs)}${r.entry ? `<a href="${byId[r.entry].path}">Read the research</a>` : ''}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>`;
    }
    function exportCompare() {
        let field = $('comparison-field').value;
        let arr = [['Country', 'Financing arrangement', 'Characteristic', 'Result', 'Explanation', 'Financing reference', 'Social protection references'], ...selectedRows().map(r => [r.country, r.finance, $('comparison-field').selectedOptions[0].textContent, r[field], r.notes, r.finance_ref.url, r.refs.map(x => x.url + ' — ' + x.locator).join(' | ')])];
        let csv = arr.map(row => row.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
        let url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
        let a = document.createElement('a');
        a.href = url;
        a.download = 'mapping-comparison.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    const renderCountry = setupCountries({ useCases, byId, records: [...entries, ...retained], systems },
        { $, esc, heroView, pill, sourceLinks });
    function showInsight(mode, selection) {
        systemChoice = systems.find(snapshot => snapshot.route === selection) ?? systems[0];
        comparisonChoice = selection === 'refugee' ? 'Refugee hosting and social protection'
            : selection === 'health' ? 'Migrant healthcare' : 'Disaster financing and social protection';
        const groupLabel = { countries: 'Country selection', systems: 'Public system selection', compare: 'Comparison filters' }[mode];
        $('insight').innerHTML = `
          <div class="container">
            <div id="mapping-selection" class="controls mapping-view-controls" role="group" aria-label="${groupLabel}"></div>
          </div>
          <div id="mapping-research"></div>`;
        if (mode === 'countries') {
            const country = countryChoices.find(name => encodeURIComponent(name) === selection) ?? countryChoices[0];
            $('mapping-selection').innerHTML = countrySelector('country-choice', countryChoices, country);
            $('country-choice').onchange = event => { location.hash = 'countries/' + encodeURIComponent(event.target.value); };
            renderCountry(profiles.find(profile => profile.country === country));
            return;
        }
        renderInsight(mode);
        if (mode === 'systems') {
            renderSystemControls();
            $('mapping-research').querySelector('.content').insertAdjacentHTML('beforeend',
                `<p><a href="#countries/${encodeURIComponent(systemChoice.country)}">${esc(systemChoice.country)} country profile</a></p>`);
        }
    }
    function renderSystemControls() {
        const available = systems.filter(snapshot => snapshot.country === systemChoice.country);
        const systemOptions = available.map(snapshot =>
            option(snapshot.route, systemControlLabel(snapshot.system), systemChoice.route)).join("");
        $('mapping-selection').innerHTML =
            countrySelector('system-country', systemCountries, systemChoice.country)
            + selectField('Public system', 'system-choice', systemOptions)
            + '<p class="note mapping-selection-status" role="status"></p>';
        if (systemFallback?.route === systemChoice.route) {
            const status = $('mapping-selection').querySelector('[role="status"]');
            const message = systemFallback.message;
            requestAnimationFrame(() => { status.textContent = message; });
        }
        systemFallback = undefined;
        $('system-country').onchange = event => {
            const country = event.target.value;
            const choices = systems.filter(snapshot => snapshot.country === country);
            const match = choices.find(snapshot => snapshot.system === systemChoice.system);
            const next = match ?? choices[0];
            if (!match) {
                systemFallback = {
                    route: next.route,
                    message: `Showing ${systemControlLabel(next.system)} for ${country}. ${systemControlLabel(systemChoice.system)} is unavailable in the Mapping for this country.`
                };
            }
            location.hash = 'systems/' + next.route;
        };
        $('system-choice').onchange = event => { location.hash = 'systems/' + event.target.value; };
    }
    return showInsight;
}
