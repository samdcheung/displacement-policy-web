import { access, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFile(resolve(root, path), 'utf8');
const write = (path, text) => writeFile(resolve(root, path), text);
const origin = 'https://displacementpolicy.org';
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const publications = JSON.parse(await read('data/publications.json'));
const published = publications.filter(p => p.status === 'published').sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
const analyses = published.filter(p => p.type === 'Analysis');
const briefs = published.filter(p => p.series === 'Governing Displacement').sort((a, b) => b.number - a.number);
const workingPapers = published.filter(p => p.type.startsWith('Working Paper'));
const displayTitle = item => esc(item.title.replace(/\.+$/, ''));
const displayType = item => esc(item.type.replace(/^Policy Brief\b/, 'Policy brief').replace(/^Working Paper\b/, 'Working paper'));
const dateMarkup = item => `<time datetime="${esc(item.publishedDate)}">${esc(item.date)}</time>`;
const publicationLabel = item => `${displayType(item)} · ${dateMarkup(item)}`;
const doiLink = item => item.doi ? `<a class="editorial-link" href="${esc(item.doi)}" target="_blank" rel="noopener noreferrer">DOI</a>` : '';
const shell = await read('publications/governance-by-design.html');
const header = shell.match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
const footer = shell.slice(shell.indexOf('<div id="footer-placeholder">'));
const paragraphs = values => values.map(p => `<p>${esc(p)}</p>`).join('\n');
const indentMarkup = (markup, indent) => markup.split('\n').map(line => line ? indent + line : line).join('\n');

function replaceSection(source, name, content) {
  const section = new RegExp(`^( *)(<!-- ${name}:start -->)[\\s\\S]*?<!-- ${name}:end -->`, 'm');
  if (!section.test(source)) throw new Error(`Missing generated section: ${name}`);
  return source.replace(section, (_, indent, start) => indentMarkup(
    `${start}\n${content.trim()}\n<!-- ${name}:end -->`, indent
  ));
}

function renderLibraryFeature(item) {
  const label = item.type === 'Analysis' ? 'Read analysis' : item.type.startsWith('Policy Brief') ? 'Read the brief' : 'Read publication';
  const dimensions = item.imageWidth && item.imageHeight ? ` width="${esc(item.imageWidth)}" height="${esc(item.imageHeight)}"` : '';
  const art = item.image ? `\n    <img class="editorial-art" src="${esc(item.image)}" alt=""${dimensions} decoding="async">` : '';
  return `<section class="editorial-band" aria-labelledby="featured-publication-title">
  <div class="container ${item.image ? 'editorial-split' : 'editorial-library-section'}">
    <div>
      <p class="editorial-kicker">Latest publication</p>
      <h2 class="editorial-section-title" id="featured-publication-title"><a class="editorial-title-link" href="${esc(item.href)}">${displayTitle(item)}</a></h2>
${item.subtitle ? `      <p class="editorial-deck editorial-publication-subtitle">${esc(item.subtitle)}</p>\n` : ''}      <p class="editorial-meta">${item.series ? `${esc(item.series)} · ` : ''}${publicationLabel(item)}</p>
      <p class="editorial-summary">${esc(item.summary)}</p>
      <div class="editorial-actions">
        <a class="editorial-link editorial-primary-action" href="${esc(item.href)}">${label} <span aria-hidden="true">→</span></a>
${item.doi ? `        ${doiLink(item)}\n` : ''}      </div>
    </div>${art}
  </div>
</section>`;
}

function renderLibraryEntry(item, className = 'editorial-entry') {
  return `<article class="${className}">
  <p class="editorial-kicker">${publicationLabel(item)}</p>
  <h3 class="editorial-item-title"><a class="editorial-title-link" href="${esc(item.href)}">${displayTitle(item)}</a></h3>
  <p class="editorial-summary">${esc(item.subtitle || item.summary)}</p>
${item.doi ? `  ${doiLink(item)}\n` : ''}</article>`;
}

for (const p of analyses) {
  const body = JSON.parse(await read(p.content));
  if (!body.reflections.length || body.reflections.some((r, i) => !r.heading.startsWith(`${i + 1}. `))) throw new Error(`Invalid reflection order: ${p.slug}`);
  await Promise.all([p.pdf, p.image].map(asset => access(resolve(root, asset.slice(1)))));
  const url = origin + p.href;
  const image = origin + p.image;
  const metadata = {
    'og:type': 'article', 'og:title': p.title, 'og:description': p.seoDescription,
    'og:url': url, 'og:site_name': 'Displacement Policy', 'og:image': image,
    'og:image:secure_url': image, 'og:image:type': 'image/png',
    'og:image:width': String(p.imageWidth || 1200), 'og:image:height': String(p.imageHeight || 630), 'og:image:alt': p.imageAlt,
    'article:published_time': `${p.publishedDate}T00:00:00+07:00`
  };
  const schema = { '@context': 'https://schema.org', '@type': 'Article', headline: p.title,
    alternativeHeadline: p.subtitle, articleSection: 'Analysis', datePublished: p.publishedDate,
    description: p.seoDescription, url, image,
    author: { '@type': 'Person', name: p.author, url: origin + '/samuel-cheung' },
    publisher: { '@type': 'Organization', name: 'Displacement Policy', logo: origin + '/assets/brand/dp-logo-primary.svg' },
    encoding: { '@type': 'MediaObject', contentUrl: origin + p.pdf, encodingFormat: 'application/pdf' } };
  await write(`publications/${p.slug}.html`, `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${esc(p.title)} | Displacement Policy</title>
<meta name="description" content="${esc(p.seoDescription)}"/>
<link rel="canonical" href="${url}"/>
${Object.entries(metadata).map(([key, value]) => `<meta property="${key}" content="${esc(value)}"/>`).join('\n')}
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${esc(p.title)}"/>
<meta name="twitter:description" content="${esc(p.seoDescription)}"/>
<meta name="twitter:image" content="${image}"/>
<meta name="twitter:image:alt" content="${esc(p.imageAlt)}"/>
<meta name="citation_title" content="${esc(p.title)}"/>
<meta name="citation_author" content="${esc(p.author)}"/>
<meta name="citation_publication_date" content="${p.publishedDate.replaceAll('-', '/')}"/>
<meta name="citation_pdf_url" content="${origin + p.pdf}"/>
<link href="/assets/brand/dp-favicon.svg" rel="icon" type="image/svg+xml"/>
<link href="/styles.css" rel="stylesheet"/>
<link href="/assets/editorial.css" rel="stylesheet"/>
<script type="application/ld+json">${JSON.stringify(schema, null, 2).replaceAll('<', '\\u003c')}</script>
</head><body class="publications-page publication-detail editorial-site">
<a class="skip-link" href="#main">Skip to content</a>
${header}
<main id="main" tabindex="-1">
<article aria-labelledby="page-title">
<header class="editorial-mast">
  <div class="container">
    <p class="editorial-kicker">Analysis</p>
    <h1 id="page-title" class="editorial-page-title">${esc(p.title)}</h1>
    <p class="editorial-deck editorial-publication-subtitle">${esc(p.subtitle)}</p>
    <div class="editorial-article-byline"><strong><a href="/samuel-cheung">${esc(p.author)}</a></strong><span>${esc(p.authorDesignation)}</span><time datetime="${p.publishedDate}">${esc(p.date)}</time></div>
    <div class="editorial-actions"><a class="editorial-link editorial-primary-action" href="${p.pdf}" download>Download PDF</a></div>
  </div>
</header>
<div class="container editorial-detail-layout">
  <div class="editorial-reading">
    ${paragraphs(body.intro)}
    ${body.reflections.map((r, i) => `<section class="editorial-reflection" aria-labelledby="reflection-${i + 1}"><h2 id="reflection-${i + 1}">${esc(r.heading.replace(/\.+$/, ''))}</h2>${paragraphs(r.paragraphs)}</section>`).join('\n')}
${body.note ? `    <p class="editorial-analysis-note">${esc(body.note)}</p>\n` : ''}  </div>
  <aside class="editorial-detail-aside" aria-label="Publication information">
    <p class="editorial-meta">Displacement Policy</p>
    <a class="editorial-link" href="/publications">Back to Publications</a>
  </aside>
</div></article></main>
${footer}`);
}

let listing = await read('publications.html');
listing = replaceSection(listing, 'library-feature', renderLibraryFeature(published[0]));
listing = replaceSection(listing, 'policy-briefs', `<div class="editorial-grid">
${indentMarkup(briefs.map(item => renderLibraryEntry(item)).join('\n'), '  ')}
</div>`);
listing = replaceSection(listing, 'working-papers', workingPapers.map(item => renderLibraryEntry(item, 'editorial-entry editorial-single')).join('\n'));
const cards = analyses.map(p => `<article class="editorial-entry${analyses.length === 1 ? ' editorial-single' : ''}">
  <p class="editorial-kicker">${dateMarkup(p)}</p>
  <h3 class="editorial-item-title"><a class="editorial-title-link" href="${esc(p.href)}">${displayTitle(p)}</a></h3>
  <p class="editorial-deck editorial-publication-subtitle">${esc(p.subtitle)}</p>
  <p class="editorial-summary">${esc(p.summary)}</p>
  <a class="editorial-link" href="${p.href}">Read analysis <span aria-hidden="true">→</span></a>
</article>`).join('\n');
listing = listing.replace(/<!-- analysis:start -->[\s\S]*?<!-- analysis:end -->/, `<!-- analysis:start -->
<section class="container editorial-library-section" aria-labelledby="analysis-title">
  <h2 id="analysis-title" class="editorial-section-title">Analysis</h2>
  <p class="editorial-summary">Independent analysis and timely reflections connecting displacement governance with wider developments in public policy, development finance and institutional practice.</p>
  ${analyses.length > 1 ? `<div class="editorial-grid">${cards}</div>` : cards}
</section>
<!-- analysis:end -->`);
listing = listing.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, json, close) => {
  const schema = JSON.parse(json);
  schema.hasPart = schema.hasPart.filter(p => !analyses.some(a => origin + a.href === p.url));
  schema.hasPart.unshift(...analyses.map(p => ({ '@type': 'Article', headline: p.title, description: p.summary, url: origin + p.href, articleSection: 'Analysis', author: { '@id': origin + '/samuel-cheung#person' } })));
  return open + JSON.stringify(schema, null, 2) + close;
});
await write('publications.html', listing);
await write('publications/index.html', listing);

function findPublication(slug) {
  const publication = published.find(item => item.slug === slug);
  if (!publication) throw new Error(`Homepage publication is missing or unpublished: ${slug}`);
  return publication;
}

const readLink = (item, label) => `<a class="editorial-link" href="${esc(item.href)}" aria-labelledby="${esc(item.slug)}-link ${esc(item.slug)}-title"><span id="${esc(item.slug)}-link">${label}</span> <span aria-hidden="true">→</span></a>`;

const featured = findPublication('climate-finance-and-displacement');
const highlights = [
  [findPublication('displacement-and-the-future-of-development-finance'), 'Read analysis'],
  [findPublication('financing-displacement-governance'), 'Read the brief']
];
const perspectives = JSON.parse(await read('data/perspectives.json'))
  .filter(item => item.published !== false && item.status !== 'draft' && item.status !== 'unpublished')
  .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
const earlierEssaySlugs = new Set([
  'when-protection-leadership-is-not-enough',
  'humanitarian-policy-reform-and-displacement-governance',
  'problem-no-one-owns',
]);
const primaryPerspectives = perspectives.filter(item => !earlierEssaySlugs.has(item.slug));
const earlierEssays = perspectives.filter(item => earlierEssaySlugs.has(item.slug));
const homepagePerspectives = primaryPerspectives.filter(item => item.author !== 'Samuel Cheung').slice(0, 3);

function renderPerspectiveEntry(item) {
  const author = item.author === 'Samuel Cheung'
    ? `<a href="/samuel-cheung">${esc(item.author)}</a>`
    : esc(item.author);
  const portrait = item.authorPortrait
    ? `\n    <img class="perspective-contributor-portrait" src="${esc(item.authorPortrait)}" alt="" width="72" height="72" loading="lazy" decoding="async">`
    : '';
  return `<article class="editorial-entry" data-perspective-slug="${esc(item.slug)}">
  <div class="perspective-contributor">${portrait}
    <p class="editorial-byline"><strong>${author}</strong><span>${esc(item.affiliation)}</span></p>
  </div>
  <p class="editorial-kicker">${esc(item.category)}</p>
  <h2 class="editorial-item-title"><a class="editorial-title-link" href="${esc(item.href)}">${displayTitle(item)}</a></h2>
  <p class="editorial-summary">${esc(item.standfirst)}</p>
</article>`;
}

let perspectiveIndex = replaceSection(await read('perspectives.html'), 'perspective-essays', `<div class="editorial-grid">
${indentMarkup(primaryPerspectives.map(renderPerspectiveEntry).join('\n'), '  ')}
</div>`);
const earlierLinks = earlierEssays.map(item => `    <li data-perspective-slug="${esc(item.slug)}"><a class="editorial-link" href="${esc(item.href)}">${displayTitle(item)}</a></li>`).join('\n');
perspectiveIndex = replaceSection(perspectiveIndex, 'earlier-essays', earlierLinks ? `<section class="container perspectives-earlier" aria-labelledby="earlier-essays-title">
  <h2 id="earlier-essays-title" class="editorial-item-title">Earlier essays</h2>
  <ul role="list">
${earlierLinks}
  </ul>
</section>` : '');
await write('perspectives.html', perspectiveIndex);
await write('perspectives/index.html', perspectiveIndex);

const perspectivesBySlug = new Map(perspectives.map(item => [item.slug, item]));
for (const item of perspectives.filter(item => item.related)) {
  const related = item.related.map(slug => perspectivesBySlug.get(slug)).filter(Boolean);
  const links = related.map(entry => `    <li><a class="editorial-link" href="${esc(entry.href)}">${displayTitle(entry)}</a></li>`).join('\n');
  const section = related.length ? `<section class="editorial-related perspective-related" aria-labelledby="related-perspectives-title">
  <h2 id="related-perspectives-title">Related perspectives</h2>
  <ul>
${links}
  </ul>
</section>` : '';
  const path = `${item.href.slice(1)}.html`;
  await write(path, replaceSection(await read(path), 'related-perspectives', section));
}

let home = await read('index.html');
home = replaceSection(home, 'featured-publication', `
<article class="editorial-feature">
  <img class="editorial-feature-art" src="${esc(featured.image)}" alt="" width="${featured.imageWidth}" height="${featured.imageHeight}" decoding="async" fetchpriority="high">
  <div>
    <p class="editorial-kicker">${publicationLabel(featured)}</p>
    <h2 id="${esc(featured.slug)}-title">${displayTitle(featured)}</h2>
    <p class="editorial-subtitle">${esc(featured.subtitle)}</p>
    ${readLink(featured, 'Read the brief')}
  </div>
</article>`);

home = replaceSection(home, 'research-highlights', highlights.map(([item, label]) => `<article class="editorial-article">
  <p class="editorial-kicker">${publicationLabel(item)}</p>
  <h3 id="${esc(item.slug)}-title">${displayTitle(item)}</h3>
  <p class="editorial-summary">${esc(item.summary)}</p>
  ${readLink(item, label)}
</article>`).join('\n'));

home = replaceSection(home, 'latest-perspectives', homepagePerspectives.map(item => `<article class="editorial-article">
  <p class="editorial-byline"><strong>${esc(item.author)}</strong><span>${esc(item.affiliation)}</span></p>
  <h3 id="${esc(item.slug)}-title">${displayTitle(item)}</h3>
  <p class="editorial-summary">${esc(item.standfirst)}</p>
  ${readLink(item, 'Read perspective')}
</article>`).join('\n'));

await write('index.html', home);
let sitemap = await read('sitemap.xml');
for (const p of analyses) if (!sitemap.includes(`<loc>${origin + p.href}</loc>`)) sitemap = sitemap.replace('</urlset>', `  <url><loc>${origin + p.href}</loc></url>\n</urlset>`);
await write('sitemap.xml', sitemap);
console.log(`Built ${analyses.length} Analysis publication(s) and publication discovery.`);
