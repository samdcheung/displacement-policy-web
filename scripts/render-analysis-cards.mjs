// Shared Analysis social-cover template, based on the supplied Policy Brief 5 cover.
// Font paths keep rendering identical on Windows and Vercel's Linux builders.
import sharp from 'sharp';
import opentype from 'opentype.js';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const publications = JSON.parse(await readFile(resolve(root, 'data/publications.json'), 'utf8'));
const serif = opentype.parse(await readFile(resolve(root, 'node_modules/@fontsource/libre-caslon-display/files/libre-caslon-display-latin-400-normal.woff')));
const sans = opentype.parse(await readFile(resolve(root, 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff')));
const background = await sharp(resolve(root, 'assets/social/analysis-cover-background.png'))
  .resize(1200, 630, { fit: 'cover' }).png().toBuffer();
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const ink = '#00162f';
function measure(font, text, size) {
  return Array.from(text).reduce((width, char) => width + font.charToGlyph(char).advanceWidth * size / font.unitsPerEm, 0);
}
function lettering(font, text, x, y, size, fill = ink) {
  let paths = '';
  for (const char of text) {
    const glyph = font.charToGlyph(char);
    paths += `<path fill="${fill}" d="${glyph.getPath(x, y, size).toPathData(3)}"/>`;
    x += glyph.advanceWidth * size / font.unitsPerEm;
  }
  return paths;
}
function wrap(text, font, size, maxWidth) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const candidate = (lines.at(-1) + ' ' + word).trim();
    if (measure(font, candidate, size) > maxWidth && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = candidate;
  }
  return lines;
}
for (const p of publications.filter(p => p.type === 'Analysis')) {
  if (p.socialCardSource) {
    const supplied = await readFile(resolve(root, p.socialCardSource));
    const metadata = await sharp(supplied).metadata();
    if (metadata.format !== 'png' || metadata.width !== p.imageWidth || metadata.height !== p.imageHeight) {
      throw new Error(`Supplied social card dimensions or format do not match publication data: ${p.slug}`);
    }
    await writeFile(resolve(root, p.image.slice(1)), supplied);
    console.log(`Copied approved social card unchanged: ${p.image} (${metadata.width} × ${metadata.height})`);
    continue;
  }
  let size = 73;
  let lines = wrap(p.title, serif, size, 810);
  while (lines.length > 3 && size > 50) lines = wrap(p.title, serif, --size, 810);
  if (lines.length > 3) throw new Error(`Title too long for social cover: ${p.slug}`);
  const subtitle = wrap(p.subtitle, sans, 27, 800);
  if (subtitle.length > 2) throw new Error(`Subtitle too long: ${p.slug}`);
  const titleTop = lines.length === 3 ? 307 : 325;
  const titleLeading = size * 0.98;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<title>${escape(p.title)} — Displacement Policy Analysis</title>
<image width="1200" height="630" href="data:image/png;base64,${background.toString('base64')}"/>
${lettering(sans, `ANALYSIS | ${p.date.toUpperCase()}`, 72, 246, 19)}
${lines.map((line, i) => lettering(serif, line, 70, titleTop + i * titleLeading, size)).join('\n')}
${subtitle.map((line, i) => lettering(sans, line, 72, 498 + i * 33, 27)).join('\n')}
<path d="M73 558H152" stroke="#dc8e00" stroke-width="1.4"/>
${lettering(sans, `${p.author} · Displacement Policy`, 72, 599, 21)}
</svg>`;
  const imagePath = resolve(root, p.image.slice(1));
  await writeFile(imagePath.replace(/\.png$/, '.svg'), svg);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(imagePath);
  console.log(`Rendered ${p.image} (1200 × 630)`);
}
