import { escapeHtml as esc, renderPagination, searchText } from "./mapping-discovery.js";

const references = JSON.parse(document.getElementById("references-data").textContent);
const $ = id => document.getElementById(id);
const search = $("reference-search");
const results = $("reference-results");
const pagination = $("reference-pagination");
const pageSize = 12;
let currentPage = 1;
const indexed = references.map(ref => ({
  ref, text: searchText([ref.title, ...ref.metadata, ...ref.annotations].join(" "))
}));

function render() {
  const terms = searchText(search.value).split(" ").filter(Boolean);
  const matches = indexed.filter(({ text }) => terms.every(term => text.includes(term)));
  $("reference-count").textContent = `${matches.length} of ${references.length} references`;
  results.innerHTML = matches.length ? matches.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    .map(({ ref }) => `<li class="reference-item">
      <h3><a href="${esc(ref.path)}">${esc(ref.title)}</a></h3>
      <p class="reference-item__meta">${esc(ref.metadata.join(" · "))}</p>
      ${ref.annotations.length ? `<p>${esc(ref.annotations[0])}</p>` : ""}
      ${ref.url ? `<a href="${esc(ref.url)}">View original source</a>` : ""}
    </li>`).join("") : "<li>No matching references.</li>";
  renderPagination(pagination, matches.length, currentPage, pageSize);
}

function updateSearch() {
  currentPage = 1;
  render();
}
search.addEventListener("input", updateSearch);
$("reference-reset").addEventListener("click", () => {
  search.value = "";
  updateSearch();
  search.focus();
});
pagination.addEventListener("click", event => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled || Number(button.dataset.page) === currentPage) return;
  currentPage = Number(button.dataset.page);
  render();
  $("reference-results-top").focus();
});
render();
