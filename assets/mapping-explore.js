import { setupInsights } from "./mapping-insights.js";

const { entries, retained, taxonomy, useCases, profiles } =
  JSON.parse(document.getElementById("mapping-data").textContent);
const byId = Object.fromEntries(entries.map(entry => [entry.id, entry]));
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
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
const options = values => values.map(value => option(value)).join("");
const searchable = new Map(all.map(entry => [entry.id, [
  entry.title, entry.geo, entry.summary, entry.type, entry.subtype, entry.year, ...entry.sector,
  ...Object.values(entry.themes ?? {}).flat(), ...(entry.population ?? []),
  ...(entry.drivers ?? []), ...(entry.sections ?? []).flat(), ...(entry.refs ?? []).flat(),
  ...(entry.search ?? [])
].filter(Boolean).join(" ").toLowerCase()]));

let currentPage = 1;
const geographies = distinct(all.map(entry => entry.geo));
$("geo").innerHTML = option("sea", "Southeast Asia — all")
  + group("Southeast Asia", options(geographies.filter(geo => southeastAsia.has(geo))))
  + group("International frameworks and research", options(geographies.filter(geo => international.has(geo))))
  + group("External comparators", options(geographies.filter(geo => !southeastAsia.has(geo) && !international.has(geo))))
  + option("all", "All entries (including external)");

for (const [id, label, values] of [
  ["type", "All entry types", entries.map(entry => entry.type)],
  ["context", "All populations", entries.flatMap(entry => entry.population)],
  ["driver", "All drivers", entries.flatMap(entry => entry.drivers)],
  ["sector", "All public systems", all.flatMap(entry => entry.sector)]
]) {
  $(id).innerHTML = option("", label) + options(distinct(values));
}

$("theme").innerHTML = option("", "All research themes") + Object.entries(taxonomy).map(([name, themes]) => {
  const count = entries.filter(entry => Object.hasOwn(entry.themes, name)).length;
  if (!count) return "";
  const specific = themes.map(theme => {
    const matches = entries.filter(entry => entry.themes[name]?.includes(theme)).length;
    return matches ? option(`theme:${theme}`, `${theme} (${matches})`) : "";
  }).join("");
  return group(name, option(`group:${name}`, `All ${name} themes (${count})`) + specific);
}).join("");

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
  const metadata = [entry.type || "Previously published entry", entry.geo, entry.year]
    .filter(Boolean).join(" · ");
  const themes = Object.values(entry.themes ?? {}).flat();
  return `<article class="item${entry.themes ? "" : " retained-item"}">
    <div class="meta">${esc(metadata)}</div>
    <h3><a href="${entry.path}">${esc(entry.title)}</a></h3>
    <p>${esc(entry.summary)}</p>
    <div class="tags">${themes.map(theme => `<button type="button" class="tag" data-theme="${esc(theme)}">${esc(theme)}</button>`).join("")}</div>
  </article>`;
}

function renderPagination(total, pages) {
  const nav = $("pagination");
  nav.hidden = total === 0;
  if (!total) {
    nav.innerHTML = "";
    return;
  }
  const visible = new Set([1, pages, currentPage - 1, currentPage, currentPage + 1]
    .filter(page => page >= 1 && page <= pages));
  if (pages <= 5) {
    for (let page = 1; page <= pages; page++) visible.add(page);
  }
  const button = (page, label, aria, disabled = false, current = false) =>
    `<button type="button" data-page="${page}" aria-label="${aria}" ${disabled ? "disabled" : ""} ${current ? 'aria-current="page"' : ""}>${label}</button>`;
  const numbers = [...visible].sort((a, b) => a - b).map((page, index, sorted) =>
    (page - sorted[index - 1] > 1 ? '<span class="page-ellipsis" aria-hidden="true">…</span>' : "")
    + button(page, page, `Page ${page}`, false, page === currentPage)).join("");
  nav.innerHTML = `<div class="page-controls">
    ${button(currentPage - 1, "‹", "Previous page", currentPage === 1)}${numbers}
    ${button(currentPage + 1, "›", "Next page", currentPage === pages)}
    </div><span class="page-range" aria-live="polite">Showing ${(currentPage - 1) * pageSize + 1} – ${Math.min(currentPage * pageSize, total)} of ${total}</span>`;
}

function render() {
  const { q, geo, type, context, driver, sector, theme } =
    Object.fromEntries(filterIds.map(id => [id, $(id).value]));
  const scoped = all.filter(entry => inScope(entry, geo));
  const query = q.toLowerCase().trim();
  const matches = scoped.filter(entry =>
    (!query || searchable.get(entry.id).includes(query)) &&
    (!type || entry.type === type) &&
    (!context || entry.population?.includes(context)) &&
    (!driver || entry.drivers?.includes(driver)) &&
    (!sector || entry.sector.includes(sector)) &&
    matchesTheme(entry, theme));
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  currentPage = Math.min(currentPage, pages);
  const scopeLabel = geo === "sea" ? "Southeast Asia" : geo === "all" ? "All coverage" : geo;
  $("count").textContent = `${matches.length} of ${scoped.length} entries · ${scopeLabel}`;
  $("results").innerHTML = matches.length
    ? matches.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(entryCard).join("")
    : "<p>No matching entries. Try clearing a filter or searching for another term.</p>";
  $("retained-note").hidden = !(type || context || driver || theme);
  renderPagination(matches.length, pages);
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
  if (priorControl?.id && priorControl instanceof HTMLSelectElement) $(priorControl.id)?.focus();
  window.scrollTo(0, 0);
});
window.addEventListener("pageshow", readAndRender);
function readAndRender() {
  readFilters();
  render();
  showView();
}
readAndRender();
