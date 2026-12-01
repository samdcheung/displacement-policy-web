import { escapeHtml as esc, renderPagination, searchText } from "./mapping-discovery.js";
import { setupInsights } from "./mapping-insights.js";

const { entries, retained, taxonomy, useCases, profiles } =
  JSON.parse(document.getElementById("mapping-data").textContent);
const byId = Object.fromEntries([...entries, ...retained].map(entry => [entry.id, entry]));
const $ = id => document.getElementById(id);
const pageSize = 6;
const filterIds = ["q", "geo", "type", "context", "driver", "sector", "theme"];
const southeastAsia = new Set([
  "ASEAN", "Brunei", "Cambodia", "Indonesia", "Laos", "Malaysia", "Myanmar",
  "Philippines", "Singapore", "Thailand", "Timor-Leste", "Vietnam"
]);
const international = new Set(["Global", "Multi-country"]);
const all = [...entries, ...retained];
const distinct = values => [...new Set(values)].sort();
const option = (value, label = value) => `<option value="${esc(value)}">${esc(label)}</option>`;
const group = (label, options) => `<optgroup label="${esc(label)}">${options}</optgroup>`;
const geoLabel = value => value === "Laos" ? "Lao PDR" : value;
const options = values => values.map(value => option(value, geoLabel(value))).join("");
const searchable = new Map(all.map(entry => [entry.id, searchText([
  entry.title, entry.geo, entry.summary, entry.type, entry.subtype, entry.year, ...entry.sector,
  ...Object.values(entry.themes ?? {}).flat(), ...(entry.population ?? []),
  ...(entry.drivers ?? []), ...(entry.sections ?? []).flat(), ...(entry.refs ?? []).flat(),
  ...(entry.search ?? [])
].filter(Boolean).join(" "))]));

let currentPage = 1;
const geographies = distinct(all.map(entry => entry.geo));
$("geo").innerHTML = option("sea", "Southeast Asia — all")
  + group("Southeast Asia", options(geographies.filter(geo => southeastAsia.has(geo))))
  + group("International frameworks and research", options(geographies.filter(geo => international.has(geo))))
  + group("External comparators", options(geographies.filter(geo => !southeastAsia.has(geo) && !international.has(geo))))
  + option("all", "All entries (including external)");

for (const [id, label, values] of [
  ["type", "All entry types", all.map(entry => entry.type)],
  ["context", "All populations", all.flatMap(entry => entry.population)],
  ["driver", "All drivers", all.flatMap(entry => entry.drivers)],
  ["sector", "All public systems", all.flatMap(entry => entry.sector)]
]) {
  $(id).innerHTML = option("", label) + options(distinct(values.filter(Boolean)));
}

function updateThemeOptions(candidates) {
  const selected = $("theme").value;
  $("theme").innerHTML = option("", "All research themes") + Object.entries(taxonomy).map(([name, themes]) => {
    const available = entries.filter(entry => Object.hasOwn(entry.themes, name));
    if (!available.length) return "";
    const count = candidates.filter(entry => Object.hasOwn(entry.themes ?? {}, name)).length;
    const specific = themes.map(theme => {
      const matches = candidates.filter(entry => entry.themes?.[name]?.includes(theme)).length;
      return available.some(entry => entry.themes[name].includes(theme)) ? option(`theme:${theme}`, `${theme} (${matches})`) : "";
    }).join("");
    return group(name, option(`group:${name}`, `All ${name} themes (${count})`) + specific);
  }).join("");
  $("theme").value = selected;
}
updateThemeOptions(all);

function inScope(entry, scope) {
  if (scope === "all") return true;
  if (scope === "sea") return southeastAsia.has(entry.geo);
  return entry.geo === scope;
}

function matchesTheme(entry, value) {
  if (!value) return true;
  if (!entry.themes) return false;
  if (value.startsWith("group:")) return Object.hasOwn(entry.themes, value.slice(6));
  return Object.values(entry.themes).flat().includes(value.slice(6));
}

function entryCard(entry) {
  const metadata = [entry.type, geoLabel(entry.geo), entry.year]
    .filter(Boolean).join(" · ");
  const selectedTheme = $("theme").value;
  const allThemes = Object.values(entry.themes ?? {}).flat();
  const featured = selectedTheme.startsWith("group:") ? entry.themes?.[selectedTheme.slice(6)] ?? []
    : allThemes.filter(theme => "theme:" + theme === selectedTheme);
  const themes = [...new Set([...featured, ...allThemes])].slice(0, 3);
  return `<article class="item">
    <div class="meta">${esc(metadata)}</div>
    <h3><a href="${entry.path}">${esc(entry.title)}</a></h3>
    <p>${esc(entry.summary)}</p>
    <div class="tags">${themes.map(theme => `<button type="button" class="tag" data-theme="${esc(theme)}">${esc(theme)}</button>`).join("")}</div>
  </article>`;
}

function render() {
  const { q, geo, type, context, driver, sector, theme } =
    Object.fromEntries(filterIds.map(id => [id, $(id).value]));
  const scoped = all.filter(entry => inScope(entry, geo));
  const terms = searchText(q).split(" ").filter(Boolean);
  const available = scoped.filter(entry =>
    terms.every(term => searchable.get(entry.id).includes(term)) &&
    (!type || entry.type === type) &&
    (!context || entry.population?.includes(context)) &&
    (!driver || entry.drivers?.includes(driver)) &&
    (!sector || entry.sector.includes(sector)));
  updateThemeOptions(available);
  const matches = available.filter(entry => matchesTheme(entry, theme));
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  currentPage = Math.min(currentPage, pages);
  const scopeLabel = geo === "sea" ? "Southeast Asia" : geo === "all" ? "All coverage" : geoLabel(geo);
  $("count").textContent = `${matches.length} of ${scoped.length} entries · ${scopeLabel}`;
  $("results").innerHTML = matches.length
    ? matches.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(entryCard).join("")
    : "<p>No matching entries. Try clearing a filter or searching for another term.</p>";
  $("filter-coverage-note").hidden = !(type || context || driver || theme);
  renderPagination($("pagination"), matches.length, currentPage, pageSize);
}

function readFilters() {
  const params = new URLSearchParams(location.search);
  for (const id of filterIds) {
    const fallback = id === "geo" ? "sea" : "";
    const control = $(id);
    control.value = params.get(id) ?? fallback;
    if (control instanceof HTMLSelectElement && control.selectedIndex < 0) control.value = fallback;
  }
  const page = Number(params.get("page"));
  currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function saveFilters() {
  const url = new URL(location.href);
  url.search = "";
  for (const id of filterIds) {
    const value = $(id).value;
    if (value && !(id === "geo" && value === "sea")) url.searchParams.set(id, value);
  }
  if (currentPage > 1) url.searchParams.set("page", currentPage);
  history.replaceState(null, "", url);
}

function updateFilters() {
  currentPage = 1;
  render();
  saveFilters();
}

function focusResults() {
  $("results-top").focus({ preventScroll: true });
  $("results-top").scrollIntoView({ block: "start" });
}

for (const id of filterIds) {
  $(id).addEventListener(id === "q" ? "input" : "change", updateFilters);
}
$("reset").addEventListener("click", () => {
  for (const id of filterIds) $(id).value = id === "geo" ? "sea" : "";
  updateFilters();
});
$("results").addEventListener("click", event => {
  const tag = event.target.closest("button[data-theme]");
  if (!tag) return;
  $("theme").value = `theme:${tag.dataset.theme}`;
  updateFilters();
  focusResults();
});
$("pagination").addEventListener("click", event => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled || Number(button.dataset.page) === currentPage) return;
  currentPage = Number(button.dataset.page);
  render();
  saveFilters();
  focusResults();
});

const showInsight = setupInsights({ useCases, byId, profiles, entries, retained }, $, esc);
function showView() {
  const [route, selection] = location.hash.slice(1).split("/");
  const mode = ["countries", "systems", "compare"].includes(route) ? route : "explore";
  for (const link of document.querySelectorAll("[data-view]")) {
    if (link.dataset.view === mode) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
    link.search = location.search;
  }
  $("overview").hidden = mode !== "explore";
  $("insight").hidden = mode === "explore";
  if (mode !== "explore") showInsight(mode, selection);
  else $("insight").replaceChildren();
}

document.querySelector(".viewnav").addEventListener("click", event => {
  const link = event.target.closest("a[data-view]");
  if (!link) return;
  link.search = location.search;
  if (link.dataset.view === "explore" && event.button === 0 &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    if (location.hash) {
      history.pushState(null, "", link.href);
      showView();
    }
    window.scrollTo(0, 0);
  }
});
window.addEventListener("hashchange", () => {
  const priorControl = document.activeElement;
  showView();
  const nextControl = priorControl instanceof HTMLSelectElement ? $(priorControl.id) : null;
  if (nextControl) nextControl.focus({ preventScroll: true });
  else window.scrollTo(0, 0);
});
window.addEventListener("pageshow", readAndRender);
function readAndRender() {
  readFilters();
  render();
  showView();
}
readAndRender();
