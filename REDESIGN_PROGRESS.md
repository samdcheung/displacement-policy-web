# Displacement Policy editorial redesign

## Approved

- The approved homepage and Publications library and detail templates are together at commit `2fea51b` on `redesign/editorial-homepage`. The homepage scope strip is also recoverable at `0d6227a`.
- The approved Perspectives landing page and article templates are together at `7b067f0`. Dates appear on the individual articles.
- The approved Research Agenda landing page is at `2d6a07d`. The Analytical Framework keeps its existing template.

## Mapping

The redesigned website uses the production Mapping layout and explorer. Mapping-specific redesign is deferred to a separate research and development phase. The editorial experiment is recoverable at `6592904`, the separate Mapping UI branch at `4643c6d`, and the private pilot branch at `27ccafb`. The separate branches remain independent of the website redesign.

## Release preview

- [Homepage](http://127.0.0.1:8147/)
- [Research Agenda](http://127.0.0.1:8147/research)
- [Publications](http://127.0.0.1:8147/publications)
- [Perspectives](http://127.0.0.1:8147/perspectives)
- [Governance Mapping](http://127.0.0.1:8147/mapping)
- [About](http://127.0.0.1:8147/about)
- [Samuel Cheung biography](http://127.0.0.1:8147/samuel-cheung)

The production-mode build passed. Browser checks against the built output covered 11 routes at 390, 768 and 1440 px, including Mapping search, browsing modes, reset, evidence links and shared keyboard navigation. The restored Mapping HTML matches the deployed production page byte for byte.

The default branch and production remain at their existing release state. Release preparation takes place on the redesign branch.
