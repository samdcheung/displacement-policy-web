const link = document.querySelector("[data-mapping-return]");
if (link && document.referrer) {
  const previous = new URL(document.referrer);
  if (previous.origin === location.origin && ["/mapping", "/mapping/", "/mapping.html"].includes(previous.pathname)) {
    link.href = "/mapping" + previous.search + "#results-top";
  }
}
