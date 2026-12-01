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
        return grouped.size ? `<ul class="source-list">${[...grouped.values()].map(r => `<li><a href="${esc(r.url)}" >${esc(r.title)}</a>${r.publisher ? ' · ' + esc(r.publisher) : ''}${r.date ? ' · ' + esc(r.date) : ''}${r.locators.length ? ' — ' + esc(r.locators.join('; ')) : ''}</li>`).join('')}</ul>` : '';
    }
    function dataRows(rows) {
        return rows.map(r => `<div class="data-row">
      <h3>${esc(r.label)}</h3>
      <p>${esc(r.text)}</p>${sourceLinks(r.refs)}</div>`).join('');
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
    const countryChoices = ['Philippines', 'Indonesia', 'Vietnam', 'Bangladesh'];
    const systems = [
        { route: 'Thailand-healthcare', country: 'Thailand', system: 'healthcare' },
        { route: 'Philippines-social-protection', country: 'Philippines', system: 'social protection' },
        { route: 'Thailand-employment', country: 'Thailand', system: 'employment' },
        { route: 'Thailand-education', country: 'Thailand', system: 'education' },
        { route: 'Malaysia-healthcare', country: 'Malaysia', system: 'healthcare' },
        { route: 'Singapore-healthcare', country: 'Singapore', system: 'healthcare' },
        { route: 'Bangladesh-social-protection', country: 'Bangladesh', system: 'social protection' }
    ];
    const systemCountries = [...new Set(systems.map(snapshot => snapshot.country))];
    let systemFallback;
    let countryChoice;
    let systemChoice;
    let comparisonChoice;
    function projectList() {
        let f = $('project-status').value;
        let list = countryProjects(countryChoice).filter(p => !f || p.status === f);
        $('project-list').innerHTML = list.map(p => `<article class="project">
      <div class="meta">${esc(p.bank)} · ${esc(p.id)} · Approved ${esc(p.approved)}</div>
      <h3>${esc(p.title)}</h3>
      <p>${pill(p.status)} <strong>${esc(p.amount)}</strong> · ${esc(p.closing)}</p>
      <p>${esc(p.purpose)}</p>
      <p>${esc(p.interpretation)}</p>
      <details>
      <summary>Financing components and milestones</summary>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col">Instrument</th><th scope="col">Amount</th><th scope="col">Status or milestone</th>
      </tr>
      </thead>
      <tbody>${p.components.map(c => `<tr>${c.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      </div>
      </details>
      <div class="data-row"><strong>Evaluations and reports</strong>
      <p>${esc(p.evaluation)}</p>${sourceLinks(p.docs)}${p.related ? relatedLinks(p.related) : ''}</div>
      </article>`).join('') || '<p>No projects in this selected inventory match the status.</p>';
    }
    function selectField(label, id, options) {
        return `<div><label for="${id}">${label}</label>
          <select id="${id}" aria-controls="mapping-research">${options}</select></div>`;
    }
    function option(value, label, current) {
        return `<option value="${esc(value)}"${value === current ? " selected" : ""}>${esc(label)}</option>`;
    }
    function countrySelector(id, values, current) {
        const groups = [
            ['Southeast Asia', values.filter(country => country !== 'Bangladesh')],
            ['External comparator', values.filter(country => country === 'Bangladesh')]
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
    function countryProjects(c) {
        return ({ Philippines: useCases.projects, Indonesia: useCases.indonesiaProjects, Bangladesh: useCases.bangladeshProjects, Vietnam: useCases.vietnamProjects })[c] || [];
    }
    function renderNewCountry() {
        const e = $('mapping-research'), c = countryChoice, bd = c === 'Bangladesh', ps = countryProjects(c);
        const rows = bd ? useCases.bangladesh : useCases.vietnam;
        const ids = bd ? ['bangladesh-iso', 'bangladesh-help', 'bangladesh-registration', 'gcff'] : ['vietnam-resolution-120', 'mekong-delta-icr', 'mekong-delta-ieg', 'funding-futures'];
        const desc = bd ? 'How humanitarian assistance and development finance support refugee and host communities.' : 'How climate resilience, relocation responsibilities and development finance interact in the Mekong Delta.';
        e.innerHTML = heroView((bd ? 'External comparator / ' : 'Countries / ') + c, c + ' — displacement financing', desc) + `<div class="container content"><p class="intro">Selected financing landscape, not a comprehensive national portfolio. Status reflects dated official listings or reports. ${bd ? 'Humanitarian requirements and development finance are different financial concepts.' : 'Adaptation finance and resettlement-related infrastructure are included for their governance relevance, not counted as dedicated displacement expenditure.'}</p>
      <section class="sectionbox">
      <h2>${bd ? 'Humanitarian and domestic responsibilities' : 'Public finance and relocation responsibilities'}</h2>${dataRows(rows)}${relatedLinks(ids)}</section>
      <section class="sectionbox">
      <h2>Development finance portfolio</h2>
      <div class="metrics">
      <div><strong>${ps.length}</strong><small>Selected operations</small>
      </div>${['Active', 'Closed', 'Approved', 'Not established'].filter(s => ps.some(p => p.status === s)).map(s => `<div><strong>${ps.filter(p => p.status === s).length}</strong><small>${esc(s)}</small>
      </div>`).join('')}</div>
      <div class="controls">
      <div>
      <label for="project-status">Project status</label>
      <select id="project-status"><option value="">All selected projects</option>${['Active', 'Closed', 'Approved', 'Not established'].map(s => `<option>${s}</option>`).join('')}</select>
      </div>
      </div>
      <p class="caution">Original approvals, disbursements, cost estimates and borrower contributions are different measures. Do not add components to their project totals.</p>
      <div id="project-list" aria-live="polite">
      </div>
      </section>
      <section class="sectionbox">
      <h2>What remains to investigate</h2>
      <p>${bd ? 'Domestic expenditure and continuing service costs, the official status of HELP, actual disbursements and independent assessments of access for refugees and hosts.' : 'Current portfolio coverage, implementation of resettlement plans, domestic operation and maintenance budgets, and outcomes for relocated and at-risk households.'}</p>${bd ? '<p><a href="#systems/Bangladesh-social-protection">Bangladesh social protection snapshot</a></p><p><a href="#compare/refugee">Compare refugee-hosting finance and social protection</a> (four Great Lakes countries; Bangladesh is separate contextual reading.)</p>' : '<a href="#compare">Compare disaster-related social protection arrangements</a>'}</section>
      </div>`;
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
      <tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceLinks(r.refs)}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>${relatedLinks(work ? ['thailand-refugee-employment', 'thai-migrant-health', 'asean-consensus-migrant-workers-rights'] : ['thailand-education-access', 'thailand-education-research', 'thailand-refugee-employment'])}</section>
      <section class="sectionbox">
      <h2>What remains to investigate</h2>
      <p>${work ? 'Current renewal and geographic rules, take-up by eligible workers, employer changes, benefit portability and the net effect on non-working households as assistance contracts.' : 'Actual enrolment, school progression, public subsidies, household costs and continuity of recognized learning between shelters, learning centres and public schools.'}</p><a href="#systems/Thailand-healthcare">Thailand healthcare snapshot</a>
      </section>
      </div>`;
    }
    function renderInsight(mode) {
        const e = $('mapping-research');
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
        if (mode === 'countries' && ['Bangladesh', 'Vietnam'].includes(countryChoice)) {
            renderNewCountry();
            return;
        }
        if (mode === 'systems' && ['Thailand-employment', 'Thailand-education'].includes(systemChoice.route)) {
            renderNewSystem();
            return;
        }
        if (mode === 'countries' && countryChoice === 'Indonesia') {
            const ps = useCases.indonesiaProjects;
            e.innerHTML = heroView('Countries / Indonesia', 'Indonesia — displacement financing', 'How national and regional budgets, disaster preparedness and reconstruction financing interact.') + `<div class="container content"><p class="intro">Selected financing overview, not a comprehensive national portfolio. The two operations below show different functions: reconstruction and financial preparedness. Status reflects the dated sources, not a live project feed.</p>
      <section class="sectionbox">
      <h2>Domestic public finance</h2>${dataRows(useCases.indonesia)}${relatedLinks(['indonesia-disaster-management-law', 'indonesia-disaster-risk-finance', 'palu-reconstruction'])}</section>
      <section class="sectionbox">
      <h2>Development finance portfolio</h2>
      <div class="metrics">
      <div><strong>${ps.length}</strong><small>Selected operations</small>
      </div>
      <div><strong>${ps.filter(p => p.status === 'Active').length}</strong><small>Listed active</small>
      </div>
      <div><strong>${ps.filter(p => p.status === 'Closed').length}</strong><small>Listed closed</small>
      </div>
      <div><strong>${ps.filter(p => p.status === 'Not established').length}</strong><small>Status not established</small>
      </div>
      </div>
      <div class="controls">
      <div>
      <label for="project-status">Project status</label>
      <select id="project-status"><option value="">All selected projects</option><option>Active</option><option>Closed</option><option>Not established</option>
      </select>
      </div>
      </div>
      <p class="caution">Approved financing is not expenditure. The projects also benefit people not displaced by disasters.</p>
      <div id="project-list" aria-live="polite">
      </div>
      </section>
      <section class="sectionbox">
      <h2>Further research</h2>
      <p>Current status of the risk finance operation, actual national and local expenditure, and recurrent financing after asset handover remain to be established.</p><a href="#compare">Compare social protection arrangements</a>
      </section>
      </div>`;
            ;
        }
        else if (mode === 'countries') {
            e.innerHTML = heroView('Countries / Philippines', 'Philippines — displacement financing', 'How domestic fiscal responsibilities and development finance interact across disaster recovery and conflict displacement.') + `<div class="container content"><p class="intro">This is a selected financing overview, not a national expenditure account or a comprehensive portfolio. Project status is drawn from the available project listings and dated reports.</p>
      <section class="sectionbox">
      <h2>Domestic public finance</h2>${dataRows(useCases.philippines)}${relatedLinks(['philippines-disaster-risk-reduction-management-act', 'marawi-compensation', 'philippines-4ps'])}</section>
      <section class="sectionbox">
      <h2>Development finance portfolio</h2>
      <div class="metrics">
      <div><strong>${useCases.projects.length}</strong><small>Selected operations</small>
      </div>
      <div><strong>${useCases.projects.filter(p => p.status === 'Active').length}</strong><small>Listed active</small>
      </div>
      <div><strong>${useCases.projects.filter(p => p.status === 'Closed').length}</strong><small>Listed closed</small>
      </div>
      <div><strong>${useCases.projects.filter(p => p.status === 'Not established').length}</strong><small>Status not established</small>
      </div>
      </div>
      <div class="controls">
      <div>
      <label for="project-status">Project status</label>
      <select id="project-status"><option value="">All selected projects</option><option>Active</option><option>Closed</option><option>Not established</option>
      </select>
      </div>
      </div>
      <p class="caution">Amounts are financing envelopes, not actual expenditure or displacement-specific spending. Do not add financing components to their project totals. Project-level status can differ from loan or grant status.</p>
      <div id="project-list" aria-live="polite">
      </div>
      </section>
      <section class="sectionbox">
      <h2>What remains to investigate</h2>
      <p>Complete the World Bank, ADB and bilateral project inventory; verify current status and financing data; examine sector budgets and audited expenditures; distinguish project completion reporting from independent evaluations and trace the responsibilities remaining after closure.</p>
      </section>
      </div>`;
            ;
        }
        else if (mode === 'systems' && systemChoice.route === 'Philippines-social-protection') {
            e.innerHTML = heroView('Public systems / Philippines', 'Philippines — social protection', 'How ordinary social assistance can respond to displacement-related shocks, and where coverage remains uncertain.') + `<div class="container content"><p class="intro">This snapshot focuses on 4Ps, its eligibility, emergency adaptations and health insurance link. It is not a comprehensive inventory of social protection or a current entitlement guide.</p>
      <section class="sectionbox">
      <h2>How the system works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col">Programme or pathway</th><th scope="col">Access, administration and financing</th>
      </tr>
      </thead>
      <tbody>${useCases.socialProtection.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceLinks(r.refs)}</td>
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
      <tbody>${useCases.health.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceLinks(r.refs)}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>${relatedLinks(['thai-migrant-health', 'thailand-universal-coverage-scheme', 'thailand-refugee-camp-border-assistance-architecture'])}</section>
      <section class="sectionbox">
      <h2>From shelter care to public provision</h2>${dataRows([useCases.healthtransition])}<h2>Financing the transition</h2>${dataRows(useCases.healthfin)}<p class="caution">These figures represent reported costs, estimated needs, a proposal and a signed grant respectively. They are not comparable totals or verified budget execution.</p>
      </section>
      <section class="sectionbox">
      <h2>What remains to investigate</h2>
      <p>Actual enrolment and service use, eligibility for non-working households and asylum seekers, treatment costs and who pays them, portability across employers and provinces, and the current recurrent financing of receiving facilities.</p><a href="#compare/health">Compare migrant healthcare across Southeast Asia</a>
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
      <div id="compare-result" aria-live="polite">
      </div>
      <button class="btn" id="export-csv">Download comparison CSV</button>
      <p class="caution">Available comparison: disaster recovery or climate adaptation financing and social protection. Historical observations from different years; not a representative or contemporaneous Southeast Asian sample. Co-occurrence does not establish causation. Unknown means not established by the material reviewed, not absent. The comparison counts countries, not documents or projects.</p>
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
      <tbody>${useCases.bangladeshSocialProtection.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceLinks(r.refs)}</td>
      </tr>`).join('')}</tbody>
      </table>
      </div>${relatedLinks(['bangladesh-iso', 'bangladesh-help', 'bangladesh-registration', 'world-bank-whr'])}</section>
      <section class="sectionbox">
      <h2>What remains to investigate</h2>
      <p>Current national safety-net rules, actual receipt by refugees, public expenditure on assistance and the relationship between project-supported services and ordinary entitlements.</p>
      <p><a href="#countries/Bangladesh">Bangladesh financing overview</a>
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
      <div id="refugee-result" aria-live="polite">
      </div>
      <button class="btn" id="refugee-export">Download comparison CSV</button>
      <p class="caution">Programme types differ: DRDIP is a targeted community-development operation, unlike an ordinary national cash transfer. Rwanda’s VUP is distinct from Jya Mbere. The denominator counts countries once; participation is not a coverage rate. Dates vary; this is not a current legal audit or causal test.</p>${relatedLinks(['great-lakes-social-protection', 'world-bank-whr', 'burundi-merankabandi'])}</section>
      <section class="sectionbox">
      <h2>Related country context</h2>
      <p>Bangladesh also receives WHR finance. It is not counted in this four-country study because the policy sources and programme scope differ. Explore its separate country and social protection snapshots.</p>
      <p><a href="#countries/Bangladesh">Bangladesh financing overview</a> · <a href="#systems/Bangladesh-social-protection">Social protection snapshot</a>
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
        $('refugee-result').innerHTML = `<div class="metrics">
      <div><strong>${rows.length}</strong><small>Countries examined</small>
      </div>
      <div><strong>${counts.Yes}</strong><small>Documented yes</small>
      </div>
      <div><strong>${counts.No}</strong><small>Documented no</small>
      </div>
      <div><strong>${counts.Unknown}</strong><small>Not established</small>
      </div>
      </div>
      <p><strong>${counts.Yes} of ${rows.length} selected countries</strong> have documentation supporting the selected characteristic. ${counts.Unknown ? counts.Unknown + ' remains undetermined.' : ''}</p>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table comp-table">
      <thead>
      <tr><th scope="col">Country</th><th scope="col">Financing arrangement</th><th scope="col">Selected programme</th><th scope="col">Result</th><th scope="col">Explanation and references</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.country)}</td><td>${esc(r.finance)}${sourceLinks([r.finance_ref])}</td><td>${esc(r.programme)}</td><td>${pill(r[field])}</td><td>${esc(r.notes)}${sourceLinks(r.refs)}<a href="${byId[r.entry].path}">Read Mapping entry</a></td>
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
        e.innerHTML = heroView('Public systems / ' + c, systemTitle(), my ? 'Distinguishing public hospital charges, voluntary refugee insurance and employment-linked coverage.' : 'Understanding insurance obligations, employer responsibility and the limits of employment-linked coverage.') + `<div class="container content"><p class="intro">Selected pathways documented in the cited guidance, inspected November 2026. Not a comprehensive health-system or individual entitlement guide.</p>
      <section class="sectionbox">
      <h2>How the system works</h2>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table">
      <thead>
      <tr><th scope="col">Population or pathway</th><th scope="col">Access, administration and financing</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td><td>${esc(r.text)}${sourceLinks(r.refs)}</td>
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
        $('health-result').innerHTML = `<div class="metrics">
      <div><strong>${rows.length}</strong><small>Countries examined</small>
      </div>
      <div><strong>${counts.Yes}</strong><small>Documented yes</small>
      </div>
      <div><strong>${counts.No}</strong><small>Documented no</small>
      </div>
      <div><strong>${counts.Unknown}</strong><small>Not established</small>
      </div>
      </div>
      <p><strong>${counts.Yes} of ${rows.length} selected countries</strong> have documentation supporting the selected characteristic. ${counts.Unknown ? counts.Unknown + ' not established.' : ''}</p>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table comp-table">
      <thead>
      <tr><th scope="col">Country</th><th scope="col">Selected insurance arrangement</th><th scope="col">Result</th><th scope="col">Explanation and references</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.country)}<br><a href="#systems/${esc(r.country)}-healthcare">System snapshot</a></td><td>${esc(r.programme)}<br>${esc(r.finance)}</td><td>${pill(r[field])}</td><td>${esc(r.notes)}${sourceLinks(r.refs)}<a href="${byId[r.entry].path}">Read Mapping entry</a></td>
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
        $('compare-result').innerHTML = `<div class="metrics">
      <div><strong>${rows.length}</strong><small>Countries examined</small>
      </div>
      <div><strong>${counts.Yes}</strong><small>Documented yes</small>
      </div>
      <div><strong>${counts.No}</strong><small>Documented no</small>
      </div>
      <div><strong>${counts.Unknown}</strong><small>Not established</small>
      </div>
      </div>
      <p><strong>${counts.Yes} of ${rows.length} selected countries</strong> have documentation supporting the selected characteristic. ${counts.Unknown ? counts.Unknown + (counts.Unknown === 1 ? ' remains undetermined.' : ' remain undetermined.') : ''}</p>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Data table, scroll horizontally if needed">
      <table class="data-table comp-table">
      <thead>
      <tr><th scope="col">Country</th><th scope="col">Financing arrangement</th><th scope="col">Result</th><th scope="col">Explanation and references</th>
      </tr>
      </thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.country)}${countryChoices.includes(r.country) ? `<br><a href="#countries/${esc(r.country)}">Financing overview</a>` : ''}${r.country === 'Philippines' ? '<br><a href="#systems/Philippines-social-protection">System snapshot</a>' : ''}</td><td>${esc(r.finance)}${sourceLinks([r.finance_ref])}</td><td>${pill(r[field])}</td><td>${esc(r.notes)}${sourceLinks(r.refs)}${r.entry ? `<a href="${byId[r.entry].path}">Read Mapping entry</a>` : ''}</td>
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
    function showInsight(mode, selection) {
        countryChoice = countryChoices.includes(selection) ? selection : countryChoices[0];
        systemChoice = systems.find(snapshot => snapshot.route === selection) ?? systems[0];
        comparisonChoice = selection === 'refugee' ? 'Refugee hosting and social protection'
            : selection === 'health' ? 'Migrant healthcare' : 'Disaster financing and social protection';
        const groupLabel = { countries: 'Country selection', systems: 'Public system selection', compare: 'Comparison filters' }[mode];
        $('insight').innerHTML = `
          <div class="container">
            <div id="mapping-selection" class="controls mapping-view-controls" role="group" aria-label="${groupLabel}"></div>
          </div>
          <div id="mapping-research"></div>`;
        renderInsight(mode);
        if (mode === 'countries') {
            $('mapping-selection').innerHTML = countrySelector('country-choice', countryChoices, countryChoice);
            $('country-choice').onchange = event => { location.hash = 'countries/' + event.target.value; };
            $('project-status').onchange = projectList;
            projectList();
            appendCountryProfiles();
        }
        if (mode === 'systems') renderSystemControls();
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
    function appendCountryProfiles() {
        $('mapping-research').querySelector('.content').insertAdjacentHTML('beforeend', `
      <section class="sectionbox">
        <h2>Country and regional governance profiles</h2>
        <div class="controls">
      <div>
      <label for="governance-profile">Country or region</label>
          <select id="governance-profile">
            ${profiles.map(profile => `<option${profile.country === countryChoice ? ' selected' : ''}>${esc(profile.country)}</option>`).join('')}
          </select>
      </div>
      </div>
        <div id="governance-profile-content">
      </div>
      </section>`);
        function renderProfile() {
            const profile = profiles.find(item => item.country === $('governance-profile').value);
            const country = profile.country === 'Lao PDR' ? 'Laos' : profile.country;
            const records = [...entries, ...retained].filter(entry => entry.geo === country);
            const list = items => '<ul>' + items.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul>';
            $('governance-profile-content').innerHTML = `
        <h3>${esc(profile.country)}</h3>
      <p>${esc(profile.overview)}</p>
        <h4>Displacement contexts</h4>${list(profile.mainDisplacementContexts)}
        <h4>Institutional architecture</h4>${list(profile.institutionalArchitecture)}
        <h4>Governance patterns</h4>${list(profile.mainGovernancePatterns)}
        <h4>Reform opportunities</h4>${list(profile.reformOpportunities)}
        <h4>Priority public systems</h4>${list(profile.priorityPublicSystems)}
        <h4>Mapping entries</h4>
      <ul>${records.map(entry => `<li><a href="${entry.path}">${esc(entry.title)}</a></li>`).join('')}</ul>
        <h4>Key references</h4>
      <ul>${profile.references.map(ref => `<li><a href="${ref.path}">${esc(ref.title)}</a></li>`).join('')}</ul>`;
        }
        $('governance-profile').addEventListener('change', renderProfile);
        renderProfile();
    }
    return showInsight;
}
