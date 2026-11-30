# Analysis social preview source

The background was created with the built-in imagegen tool by editing the user-supplied `LinkedIn-Preview Brief 5 Financing Displacement Governance.png`. The resulting background is `analysis-cover-background.png`. No CLI or API fallback was used.

## Background edit prompt

Use case: text-localization. Edit target: the attached Displacement Policy publication cover. Create a clean reusable BACKGROUND by removing ONLY all of the publication-specific text below the logo: remove 'GOVERNING DISPLACEMENT • POLICY BRIEF No. 5', the large title 'Financing Displacement Governance', the subtitle 'From fiscal diagnosis to sustainable inclusion', the small lower orange horizontal rule, and the byline 'Samuel Cheung • Displacement Policy'. Reconstruct the cream textured background and any fine curved contour lines behind those text areas. Preserve the existing Displacement Policy logo AND its wordmark in the top left EXACTLY as supplied, including the little orange underline under the wordmark. Preserve the entire decorative background: same cream texture, same large translucent blue/teal/navy hexagons on the right, same fine curving dashed lines and dots, same placements, colors and composition. Do not add ANY new text, object, label or illustration. Keep the same wide aspect ratio and complete frame. This is a clean background template for laying new publication text over later.

## Text rendering

`scripts/render-analysis-cards.mjs` adds the publication's Analysis label/date, exact title/subtitle and author byline. The 1200 × 630 output uses Libre Caslon Display and Inter, converted to SVG paths before rasterization. This avoids system-font substitutions between local and production builds.

The current card is `images/publications/displacement-and-the-future-of-development-finance-social-v2.png`. Its production URL is referenced in the article's initial HTML social metadata. Production and local image SHA-256 hashes match: `c8fb2611be7758870ca65fad207239ac8d9d8d4a371aae54d0c95a8569380c0f`.

## Approved replacement supplied by user

The active Analysis card is now the user-supplied `Displacement and Development Finance.png`, preserved byte for byte as `analysis-approved-card.png` (1731 × 909). The publication record specifies `socialCardSource`, `imageWidth` and `imageHeight`. Builds copy this approved image unchanged and skip generated typography. The active public asset is `/images/publications/displacement-and-the-future-of-development-finance-social-v3.png`; metadata reports its actual dimensions. Earlier background and rendering notes above document the superseded generated version.

## Latest approved replacement

The active card is the user-supplied `Displacement Policy Report Cover.png`, copied unchanged to `analysis-approved-card.png`. Its public URL is `/images/publications/displacement-and-the-future-of-development-finance-social-v4.png`. Image dimensions are 1733 × 907.
