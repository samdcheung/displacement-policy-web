# Analysis publications

Analysis is a publication type in `data/publications.json`, separate from Perspectives and the numbered Governing Displacement briefs.

To add an Analysis publication, add a published record with the same fields as the October 2026 entry, a final PDF under `assets/publications/`, and a content JSON under `data/analysis/`. Content consists of introductory paragraphs, numbered reflection headings with paragraph arrays, and an optional closing editorial note. Preserve approved wording. Set `publishedDate` to the publishing date and `date` to the visible month/year.

`npm run build` generates the Analysis detail pages, category cards, latest three homepage publications, sitemap entries and permanent 1200 × 630 PNG/SVG social cards. It then builds the existing Vercel public output. The shared article template is `scripts/build-analysis-pages.mjs`; its scoped styling is `assets/analysis.css`. The reusable social design is `scripts/render-analysis-cards.mjs`. `npm run cards:analysis` can regenerate social images separately. Run `npm install` first on a fresh checkout; Sharp is the image renderer. The supplied Brief 5 cover was edited with the built-in imagegen tool to remove brief-specific copy while retaining the logo and decorative background; the clean template is `assets/social/analysis-cover-background.png`. The renderer overlays each publication’s Analysis label/date, title, subtitle and byline using Libre Caslon Display and Inter, converted to vector paths for consistent cross-platform output.

The October 2026 article's HTML text was extracted using paragraph boundaries from the adjacent v4 Word source and compared against the user-supplied final PDF: the complete body matches after ignoring PDF layout whitespace. The downloadable PDF is an unchanged copy (SHA-256 `43fec4e926fed7e47280ecceb6458f44e3acf52d0d96dceee9dbb64908e6a947`).

## Verification, 17 October 2026

- Existing full build and mapping validation passed. The project defines no lint or test commands.
- Desktop and 390px mobile visual checks completed for Publications and the article; all eight reflections appear in order and mobile content fits the viewport.
- Article wording checked against the final source; existing Policy Briefs and Working Papers section markup remains unchanged.
- Initial generated HTML includes canonical, article Open Graph, Twitter, citation and structured metadata with the dedicated social image.
- Local article, listing, PDF and PNG return HTTP 200; PDF and PNG have the correct MIME types. The PNG is 1200 × 630 and was visually inspected, including its reduced listing-card rendering.
- Production deployment completed on 17 October 2026 after Vercel reauthentication. Deployment `dpl_BtaZCKDCLcnYnMiJKH6TrKr5x15j` is READY and aliased to displacementpolicy.org. The public listing, article, PDF and PNG return HTTP 200 with the correct content types; initial article metadata and all eight reflection headings were verified. The production-generated social card was visually inspected. LinkedIn Post Inspector remains an optional external check.

## Production URLs

- Article: https://displacementpolicy.org/publications/displacement-and-the-future-of-development-finance
- PDF: https://displacementpolicy.org/assets/publications/displacement-and-the-future-of-development-finance.pdf
- Social image: https://displacementpolicy.org/images/publications/displacement-and-the-future-of-development-finance-social-v4.png

## Revision, 18 October 2026

Replaced the PDF with the newly supplied version and regenerated the HTML from the matching v4 Word paragraphs. The complete body matches the revised PDF after ignoring layout whitespace; all eight numbered reflections and the supplied closing note are preserved.

## Further revision, 18 October 2026

Replaced the PDF again with the latest supplied version and updated every HTML paragraph and heading from its matching Word source. The revised PDF has no closing editorial note; the template now omits that optional element. All eight reflections remain in order.

The active social card is now the final user-supplied image, preserved unchanged at 1731 × 909. Records with `socialCardSource` bypass template rendering; metadata uses their explicit image dimensions.
