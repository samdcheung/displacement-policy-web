# Displacement Policy editorial redesign

## Approved

- The homepage is recoverable from commit `0d6227a`, including the displacement contexts and public systems strip.
- The approved homepage and Publications library and detail templates are together at commit `2fea51b` on `redesign/editorial-homepage`.

## Perspectives preview

The index keeps its existing title and introduction. The six published essays appear in one newest-first grid, with three columns on desktop, two on tablet, and one on mobile. A featured essay would give the newest contribution greater prominence, but the equal grid lets readers compare topics and contributors across two complete desktop rows. The build generates both index URLs from the existing Perspectives catalog.

Article pages share a reading layout with the original contributor details, biographies, article text, notices, metadata, and links. The article header links back to the index. Curated related essays appear after the biography when the suggested contributions are published.

- [Perspectives index](http://127.0.0.1:8147/perspectives)
- [Representative article](http://127.0.0.1:8147/perspectives/stop-funding-the-emergency-start-financing-inclusion)

## Validation

The production build and browser checks passed at five widths from 320 to 1440 px. The homepage, Publications index, and Brief 6 detail rendered pixel-identically to the approved commit at 390, 768, and 1440 px. Content checks verified all six articles, their biographies and metadata, and both Perspectives index routes. An isolated catalog test confirmed that new published essays enter the grid and drafts are excluded from the index and related links.

## Review boundary

Perspectives is awaiting visual approval. Research, Governance Mapping, and About remain outside this review. No merge or production deployment has occurred.
