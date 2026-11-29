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
const shell = await read('publications/governance-by-design.html');
const header = shell.match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
const footer = shell.slice(shell.indexOf('<div id="footer-placeholder">'));
const paragraphs = values => values.map(p => `<p>${esc(p)}</p>`).join('\n');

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
<meta name="citation_author" content="Cheung, Samuel"/>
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
const cards = analyses.map(p => `<article class="editorial-entry${analyses.length === 1 ? ' editorial-single' : ''}">
  <p class="editorial-kicker">Analysis · <time datetime="${p.publishedDate}">${esc(p.date)}</time></p>
  <h3 class="editorial-item-title"><a class="editorial-title-link" href="${p.href}">${esc(p.title.replace(/\.+$/, ''))}</a></h3>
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

const displayTitle = item => esc(item.title.replace(/\.+$/, ''));
const publicationLabel = item => `${esc(item.type)} · <time datetime="${esc(item.publishedDate)}">${esc(item.date)}</time>`;
const readLink = (item, label) => `<a class="editorial-link" href="${esc(item.href)}" aria-labelledby="${esc(item.slug)}-link ${esc(item.slug)}-title"><span id="${esc(item.slug)}-link">${label}</span> <span aria-hidden="true">→</span></a>`;

const featured = findPublication('climate-finance-and-displacement');
const highlights = [
  [findPublication('displacement-and-the-future-of-development-finance'), 'Read analysis'],
  [findPublication('financing-displacement-governance'), 'Read the brief']
];
const perspectives = JSON.parse(await read('data/perspectives.json'))
  .filter(item => item.published !== false && item.status !== 'draft' && item.status !== 'unpublished')
  .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
  .slice(0, 3);

let home = await read('index.html');
function replaceHomeSection(name, content) {
  const section = new RegExp(`^( +)(<!-- ${name}:start -->)[\\s\\S]*?<!-- ${name}:end -->`, 'm');
  if (!section.test(home)) throw new Error(`Missing homepage markers: ${name}`);
  home = home.replace(section, (_, indent, start) => [
    indent + start,
    ...content.trim().split('\n'),
    `<!-- ${name}:end -->`
  ].join(`\n${indent}`));
}

replaceHomeSection('featured-publication', `
<article class="editorial-feature">
  <img class="editorial-feature-art" src="${esc(featured.image)}" alt="" width="${featured.imageWidth}" height="${featured.imageHeight}" decoding="async" fetchpriority="high">
  <div>
    <p class="editorial-kicker">${publicationLabel(featured)}</p>
    <h2 id="${esc(featured.slug)}-title">${displayTitle(featured)}</h2>
    <p class="editorial-subtitle">${esc(featured.subtitle)}</p>
    ${readLink(featured, 'Read the brief')}
  </div>
</article>`);

replaceHomeSection('research-highlights', highlights.map(([item, label]) => `<article class="editorial-article">
  <p class="editorial-kicker">${publicationLabel(item)}</p>
  <h3 id="${esc(item.slug)}-title">${displayTitle(item)}</h3>
  <p class="editorial-summary">${esc(item.summary)}</p>
  ${readLink(item, label)}
</article>`).join('\n'));

replaceHomeSection('latest-perspectives', perspectives.map(item => `<article class="editorial-article">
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
