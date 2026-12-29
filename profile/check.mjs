#!/usr/bin/env node
/**
 * Validate the generated profile: README layout, preview page, SVG safety and data honesty.
 * Run after `npm run render`; exits non-zero when something is off.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { loadProfileData, prepareView } from './lib/data.mjs';
import { CYCLE } from './lib/svg.mjs';
import { esc, formatDateRange, formatInt, formatPercent, formatStamp } from './lib/util.mjs';

const PROFILE_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = dirname(PROFILE_DIR);
const CARDS_DIR = join(PROFILE_DIR, 'cards');
const README_PATH = join(ROOT_DIR, 'README.md');
const PREVIEW_PATH = join(PROFILE_DIR, 'preview.html');

const config = JSON.parse(readFileSync(join(PROFILE_DIR, 'config.json'), 'utf8'));
const { data, sample } = loadProfileData(PROFILE_DIR);
const view = prepareView(data);
view.sample = sample;

const errors = [];
const fail = (message) => errors.push(message);

const read = (path) => readFileSync(path, 'utf8');
const slugify = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';

const projectNames = (config.projects ?? []).map((project, index) => `project-${index + 1}-${slugify(project.repo || project.name)}`);
const linkNames = (config.links ?? []).map((link, index) => `link-${slugify(link.icon || link.label || index)}`);
const introHeading = String(config.intro?.heading || `Hi, I'm ${config.fullName}`);
const introText = String(config.intro?.text || `${config.role}. Based in ${config.location}.`);
const baseNames = ['about', 'stack', 'stats', 'languages', 'streak', 'projects-heading', ...projectNames, ...linkNames, 'footer'];
const expectedFiles = baseNames.flatMap((name) => [`${name}-light.svg`, `${name}-dark.svg`]);

/* ------------------------------------------------------------------ */
/* 1. Card files exist and nothing stale is lying around              */
/* ------------------------------------------------------------------ */

if (!existsSync(CARDS_DIR)) {
  fail('profile/cards/ does not exist. Run `npm run render`.');
}
const actualFiles = existsSync(CARDS_DIR) ? readdirSync(CARDS_DIR).filter((file) => file.endsWith('.svg')).sort() : [];
for (const file of expectedFiles) {
  if (!actualFiles.includes(file)) fail(`Missing card file: profile/cards/${file}`);
}
for (const file of actualFiles) {
  if (!expectedFiles.includes(file)) fail(`Stale card file not used by README: profile/cards/${file}`);
}

/* ------------------------------------------------------------------ */
/* 2. Every SVG is safe, self-contained and animated on the 12s clock */
/* ------------------------------------------------------------------ */

const svgText = new Map();
let rasterized = 0;
let totalBytes = 0;

for (const file of expectedFiles) {
  const path = join(CARDS_DIR, file);
  if (!existsSync(path)) continue;
  const svg = read(path);
  svgText.set(file, svg);

  const bytes = statSync(path).size;
  totalBytes += bytes;
  const header = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 (\d+) (\d+)" width="(\d+)" height="(\d+)" role="img" aria-labelledby="cardTitle cardDesc">/.exec(svg);
  if (!header || header[1] !== header[3] || header[2] !== header[4]) fail(`${file}: unexpected root <svg> attributes / missing viewBox or ARIA labels.`);
  if (!/<title id="cardTitle">[^<]+<\/title>/.test(svg)) fail(`${file}: missing or empty <title>.`);
  if (!/<desc id="cardDesc">[A-Za-z0-9][^<]+<\/desc>/.test(svg)) fail(`${file}: missing or empty <desc>.`);

  // No scripts, no interaction, no SMIL, no external assets.
  if (/<script[\s>]/i.test(svg)) fail(`${file}: contains a <script> tag.`);
  if (/<foreignObject[\s>]/i.test(svg)) fail(`${file}: contains <foreignObject>.`);
  if (/<(?:animate|animateTransform|animateMotion|set)[\s>]/i.test(svg)) fail(`${file}: contains SMIL animation; use CSS keyframes only.`);
  if (/<a[\s>]/i.test(svg)) fail(`${file}: contains a link; links belong around the SVG in README.`);
  if (/<image[\s>]/i.test(svg)) fail(`${file}: contains <image>; no raster/external images allowed.`);
  if (/\son[a-z]+\s*=\s*["']/i.test(svg)) fail(`${file}: contains an inline event handler.`);
  if (/(?:src|href|srcset)\s*=\s*["'](?:https?:)?\/\//i.test(svg) || /url\(\s*["']?(?:https?:)?\/\//i.test(svg)) {
    fail(`${file}: references an external URL as a resource.`);
  }
  if (/<style[^>]*>[^<]*<\/style>/i.test(svg.replace(/<style><!\[CDATA\[[\s\S]*?\]\]><\/style>/g, '<style><![CDATA[]]></style>'))) {
    fail(`${file}: style block is not CDATA-wrapped.`);
  }
  if (/expression\s*\(|javascript:/i.test(svg)) fail(`${file}: suspicious script-like CSS/URL.`);

  // Embedded subset font (WOFF2) and motion rules.
  const b64Fonts = [...svg.matchAll(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g)].map((m) => m[1]);
  if (!b64Fonts.length) fail(`${file}: no embedded WOFF2 font found.`);
  b64Fonts.forEach((b64, index) => {
    const magic = Buffer.from(b64, 'base64').subarray(0, 4).toString('latin1');
    if (magic !== 'wOF2') fail(`${file}: embedded font #${index + 1} is not a valid WOFF2 payload.`);
  });
  if (!svg.includes('font-family:"JetBrains Mono"')) fail(`${file}: JetBrains Mono @font-face missing.`);
  if (!svg.includes('@font-face{font-family:"JetBrains Mono";font-style:normal;')) fail(`${file}: malformed @font-face rule.`);
  if (!svg.includes('@keyframes ')) fail(`${file}: no @keyframes found.`);
  if (!svg.includes(`${CYCLE}s `) && !svg.includes(`${CYCLE}s;`)) fail(`${file}: animations do not use the ${CYCLE}s cycle.`);
  const keyframeNames = new Set([...svg.matchAll(/@keyframes\s+([A-Za-z0-9_-]+)\{/g)].map((m) => m[1]));
  const animations = [...svg.matchAll(/\.([A-Za-z0-9_-]+)\{animation:([^;}]+)[;}]/g)].map((m) => ({ cls: m[1], animation: m[2].trim() }));
  if (!animations.length) fail(`${file}: no CSS animation declarations found.`);
  for (const { animation } of animations) {
    const parts = animation.split(/\s+/);
    const name = parts[0];
    const duration = parts.find((part) => /^[0-9.]+m?s$/.test(part));
    if (!keyframeNames.has(name)) fail(`${file}: animation references missing @keyframes ${name}.`);
    if (duration !== `${CYCLE}s`) fail(`${file}: animation ${name} runs for ${duration}, expected ${CYCLE}s.`);
    if (!animation.includes('infinite')) fail(`${file}: animation ${name} is not infinite.`);
  }
  if (!/prefers-reduced-motion:\s*reduce\)\{\*\{animation:none !important;\}\}/.test(svg)) fail(`${file}: missing reduced-motion reset.`);
  if (!svg.includes('@media (prefers-reduced-motion: no-preference)')) fail(`${file}: animation rules are not gated behind no-preference.`);

  // XML well-formedness + renderability.
  try {
    const meta = await sharp(Buffer.from(svg)).metadata();
    if (meta.width !== Number(header?.[3]) || meta.height !== Number(header?.[4])) {
      fail(`${file}: sharp read ${meta.width}×${meta.height}, expected ${header?.[3]}×${header?.[4]}.`);
    }
    await sharp(Buffer.from(svg)).png().toBuffer();
    rasterized += 1;
  } catch (error) {
    fail(`${file}: SVG failed to parse/render: ${error.message}`);
  }
}

/* ------------------------------------------------------------------ */
/* 3. Numbers match profile/data/github.json exactly                   */
/* ------------------------------------------------------------------ */

const NUMBER_CARDS = ['stats', 'languages', 'streak'];
for (const name of NUMBER_CARDS) {
  for (const mode of ['light', 'dark']) {
    const file = `${name}-${mode}.svg`;
    const svg = svgText.get(file);
    if (!svg) continue;
    if (sample && !svg.includes('SAMPLE DATA')) fail(`${file}: sample data is in use but the visible "SAMPLE DATA" label is missing.`);
    if (!sample && svg.includes('SAMPLE DATA')) fail(`${file}: real data is in use but the card is labelled SAMPLE DATA.`);
    if (!sample && !svg.includes('updated ')) fail(`${file}: real data card is missing its "updated" timestamp.`);
  }
}

const statsSvg = svgText.get('stats-light.svg') ?? '';
if (statsSvg) {
  const expected = [
    ['commits', view.stats.commits],
    ['pull requests', view.stats.pullRequests],
    ['issues', view.stats.issues],
    ['stars', view.stats.stars],
    ['repos', view.stats.repos],
  ];
  for (const [label, value] of expected) {
    if (!statsSvg.includes(`>${esc(formatInt(value))}</text>`)) fail(`stats-light.svg: ${label} value ${formatInt(value)} not found.`);
  }
  if (!statsSvg.includes(`updated ${esc(formatStamp(data.generatedAt))}`) && !sample) fail('stats-light.svg: timestamp does not match data.generatedAt.');
}

const languagesSvg = svgText.get('languages-light.svg') ?? '';
if (languagesSvg) {
  const units = view.languages.items.reduce((sum, item) => sum + item.units, 0);
  if (view.languages.items.length && units !== 100) fail(`Languages allocation is ${units} squares, expected exactly 100.`);
  for (const item of view.languages.items) {
    if (!languagesSvg.includes(`>${esc(item.name)}</text>`)) fail(`languages-light.svg: legend missing ${item.name}.`);
    if (!languagesSvg.includes(`>${esc(formatPercent(item.percent))}</text>`)) fail(`languages-light.svg: percent ${formatPercent(item.percent)} for ${item.name} not found.`);
  }
}

const streakSvg = svgText.get('streak-light.svg') ?? '';
if (streakSvg) {
  const sum = view.contribution.total;
  if (sum !== view.data.contributions.total) {
    fail(`Contribution total mismatch: data says ${view.data.contributions.total}, daily counts sum to ${sum}.`);
  }
  const totalLabel = formatInt(sum);
  if (!streakSvg.includes(`>${esc(totalLabel)}</text>`)) fail(`streak-light.svg: total contributions ${totalLabel} not found.`);
  const current = view.contribution.currentStreak;
  const longest = view.contribution.longestStreak;
  const plural = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  if (!streakSvg.includes(`>${esc(plural(current.length))}</text>`)) fail(`streak-light.svg: current streak ${plural(current.length)} not found.`);
  if (!streakSvg.includes(`>${esc(plural(longest.length))}</text>`)) fail(`streak-light.svg: longest streak ${plural(longest.length)} not found.`);
  if (longest.length && !streakSvg.includes(esc(formatDateRange(longest.start, longest.end)))) fail('streak-light.svg: longest streak date range not found.');
}

/* ------------------------------------------------------------------ */
/* 4. README.md: every picture, alt, width, link and path             */
/* ------------------------------------------------------------------ */

if (!existsSync(README_PATH)) {
  fail('README.md is missing. Run `npm run render`.');
} else {
  const readme = read(README_PATH).replace(/\r\n/g, '\n');
  const readmeBody = readme.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (/^#\s/m.test(readmeBody)) fail('README.md has an unexpected markdown H1.');
  const introBlock = [`<h1 align="center">${esc(introHeading)}</h1>`, `<p align="center">${esc(introText)}</p>`].join('\n\n');
  if (!readmeBody.startsWith(introBlock)) fail('README.md must open with the plain intro heading and text.');
  if (/profile\/cards\/header-/.test(readme)) fail('README.md still references the removed header card.');

  const pictures = [...readme.matchAll(/<picture>([\s\S]*?)<\/picture>/g)].map((m) => m[1]);
  if (pictures.length !== baseNames.length) fail(`README.md has ${pictures.length} <picture> blocks, expected ${baseNames.length} (one per card).`);

  const referenced = new Set();
  pictures.forEach((block, index) => {
    const label = `README picture #${index + 1}`;
    const dark = /<source media="\(prefers-color-scheme: dark\)" srcset="([^"]+)">/.exec(block);
    const light = /<source media="\(prefers-color-scheme: light\)" srcset="([^"]+)">/.exec(block);
    const img = /<img src="([^"]+)" alt="([^"]*)" width="([^"]+)">/.exec(block);
    if (!dark) fail(`${label}: missing dark <source>.`);
    if (!light) fail(`${label}: missing light <source>.`);
    if (!img) fail(`${label}: missing <img> fallback with alt and width.`);
    if (dark && light && img) {
      if (!dark[1].endsWith('-dark.svg')) fail(`${label}: dark source does not point at a dark card (${dark[1]}).`);
      if (!light[1].endsWith('-light.svg')) fail(`${label}: light source does not point at a light card (${light[1]}).`);
      if (dark[1].replace('-dark.svg', '') !== light[1].replace('-light.svg', '')) fail(`${label}: light/dark sources are different cards.`);
      if (!img[1].endsWith('-light.svg')) fail(`${label}: <img> fallback is not the light card.`);
      if (img[1] !== light[1]) fail(`${label}: fallback src differs from light source.`);
      if (!['100%', '49%', '23%'].includes(img[3])) fail(`${label}: unexpected width ${img[3]}.`);
      if (!img[2].trim() || img[2].trim().length < 20) fail(`${label}: alt text is missing or too short.`);
    }
    for (const src of [dark?.[1], light?.[1], img?.[1]].filter(Boolean)) {
      referenced.add(src);
      if (!/^profile\/cards\/[a-z0-9-]+\.svg$/.test(src)) fail(`${label}: unexpected card path ${src}.`);
      if (!existsSync(join(ROOT_DIR, src))) fail(`${label}: referenced file does not exist: ${src}`);
    }
  });
  for (const file of expectedFiles) {
    if (!referenced.has(`profile/cards/${file}`)) fail(`README.md does not reference profile/cards/${file}.`);
  }

  // Anchor links: every project and link card must be wrapped in the right URL.
  for (const picture of [...readme.matchAll(/<a href="([^"]+)">\s*<picture>/g)].map((m) => m[1])) {
    if (![...(config.projects ?? []), ...(config.links ?? [])].some((item) => item.url === picture)) {
      fail(`README.md links a card to an unknown URL: ${picture}`);
    }
  }
  for (const item of [...(config.projects ?? []), ...(config.links ?? [])]) {
    if (!readme.includes(`<a href="${esc(item.url)}">`)) fail(`README.md is missing the link around "${item.label ?? item.name}" (${item.url}).`);
  }
  const anchorCount = (readme.match(/<a href="/g) ?? []).length;
  if (anchorCount !== (config.projects ?? []).length + (config.links ?? []).length) {
    fail(`README.md has ${anchorCount} linked cards, expected ${(config.projects ?? []).length + (config.links ?? []).length}.`);
  }

  // Layout shape: full-width singles, paired 49% cards, 23% link buttons.
  const widthCounts = { '100%': 0, '49%': 0, '23%': 0 };
  for (const match of readme.matchAll(/<img [^>]*width="([^"]+)"/g)) widthCounts[match[1]] = (widthCounts[match[1]] ?? 0) + 1;
  if (widthCounts['100%'] !== baseNames.length - 2 - projectNames.length - linkNames.length) {
    fail(`README.md has ${widthCounts['100%']} full-width cards, expected ${baseNames.length - 2 - projectNames.length - linkNames.length}.`);
  }
  const pairedCount = projectNames.length + 2; // projects + stats + languages
  if (widthCounts['49%'] !== pairedCount) fail(`README.md has ${widthCounts['49%']} 49% cards, expected ${pairedCount} (stats, languages and ${projectNames.length} projects).`);
  if (widthCounts['23%'] !== linkNames.length) fail(`README.md has ${widthCounts['23%']} 23% link buttons, expected ${linkNames.length}.`);

  if (/profile\/cards\/[a-z0-9-]+\.(?!svg)/.test(readme)) fail('README.md references a non-SVG card file.');
  if (/SAMPLE DATA/.test(readme) && !sample) {
    // Alt text never contains the badge, so this would mean sample copy leaked into real data.
    fail('README.md mentions SAMPLE DATA while real data is loaded.');
  }
}

/* ------------------------------------------------------------------ */
/* 5. Preview page: both schemes and all cards at README width        */
/* ------------------------------------------------------------------ */

if (!existsSync(PREVIEW_PATH)) {
  fail('profile/preview.html is missing. Run `npm run render`.');
} else {
  const preview = read(PREVIEW_PATH);
  if (!preview.includes('width: 896px')) fail('preview.html: README content width (896px) not found.');
  for (const mode of ['light', 'dark']) {
    if (!preview.includes(`data-scheme="${mode}"`)) fail(`preview.html: missing ${mode} readme panel.`);
    for (const file of expectedFiles.filter((f) => f.endsWith(`-${mode}.svg`))) {
      if (!preview.includes(`src="cards/${file}"`)) fail(`preview.html: ${mode} panel does not show ${file}.`);
    }
  }
  if (sample && !preview.includes('Sample data')) fail('preview.html: sample data notice missing.');
  if (!sample && preview.includes('Sample data')) fail('preview.html: sample data notice shown for real data.');
  for (const match of preview.matchAll(/src="(cards\/[^"]+\.svg)"/g)) {
    if (!existsSync(join(PROFILE_DIR, match[1]))) fail(`preview.html references a missing file: ${match[1]}`);
  }
  for (const match of preview.matchAll(/<img [^>]*src="cards\/[^"]+" alt="([^"]*)"/g)) {
    if (!match[1].trim()) fail('preview.html: an <img> is missing alt text.');
  }
  if (!preview.includes(`>${esc(introHeading)}</h1>`) || !preview.includes(`>${esc(introText)}</p>`)) {
    fail('preview.html: plain intro heading/text missing from a scheme panel.');
  }
  if (/cards\/header-/.test(preview)) fail('preview.html still shows the removed header card.');
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

if (errors.length) {
  console.error(`[check] FAILED with ${errors.length} problem${errors.length === 1 ? '' : 's'}:`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exit(1);
}

console.log(
  `[check] OK · ${expectedFiles.length} SVGs parsed and rendered (${(totalBytes / 1024).toFixed(0)} KB) · ${baseNames.length} README pictures · ${
    (config.projects ?? []).length + (config.links ?? []).length
  } linked cards · preview light + dark at 896px`,
);
console.log(
  `[check] data: ${sample ? 'SAMPLE (labelled on stats, languages, streak)' : `real via ${data.source}`} · ${formatInt(view.contribution.total)} contributions across ${view.contribution.activeDays} active days · current streak ${view.contribution.currentStreak.length}, longest ${view.contribution.longestStreak.length} · ${view.languages.items.length} language rows · snapshot ${formatStamp(data.generatedAt)}`,
);
