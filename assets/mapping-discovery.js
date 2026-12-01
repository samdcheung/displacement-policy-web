export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

export const searchText = text => text.toLowerCase().normalize("NFD")
  .replace(/\p{Mark}+/gu, "").replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();

export function renderPagination(nav, total, currentPage, pageSize) {
  const pages = Math.ceil(total / pageSize);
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
