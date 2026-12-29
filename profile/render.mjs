#!/usr/bin/env node
/**
 * Render every profile card in light and dark, then write:
 *   - profile/cards/*.svg      (self-contained animated SVG cards)
 *   - README.md                (GitHub profile README with <picture> light/dark swaps)
 *   - profile/preview.html     (local preview of both schemes at GitHub README width)
 *
 * Data comes from profile/data/github.json. If that file is missing, deterministic
 * sample data is used and every number card is visibly labelled "SAMPLE DATA".
 * Inside GitHub Actions we refuse to render sample data at all, so a failed fetch can
 * never overwrite the real README.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProfileData, prepareView } from './lib/data.mjs';
import { THEMES } from './lib/theme.mjs';
import { esc, formatStamp } from './lib/util.mjs';
import { buildAbout } from './lib/cards/about.mjs';
import { buildStack } from './lib/cards/stack.mjs';
import { buildStats } from './lib/cards/stats.mjs';
import { buildLanguages } from './lib/cards/languages.mjs';
import { buildStreak } from './lib/cards/streak.mjs';
import { buildProjectsHeading, buildProject } from './lib/cards/projects.mjs';
import { buildLinkButton } from './lib/cards/links.mjs';
import { buildFooter } from './lib/cards/footer.mjs';

const PROFILE_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = dirname(PROFILE_DIR);
const CARDS_DIR = join(PROFILE_DIR, 'cards');
const README_PATH = join(ROOT_DIR, 'README.md');
const PREVIEW_PATH = join(PROFILE_DIR, 'preview.html');
const MODES = ['light', 'dark'];
const CARD_URL_PREFIX = 'profile/cards';

const slugify = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';

const config = JSON.parse(readFileSync(join(PROFILE_DIR, 'config.json'), 'utf8'));
const { data, sample } = loadProfileData(PROFILE_DIR);

if (sample && process.env.GITHUB_ACTIONS) {
  throw new Error(
    'profile/data/github.json is missing (or marked as sample) inside GitHub Actions. Refusing to render sample numbers into the real README. Run `npm run fetch` with a valid GITHUB_TOKEN first.',
  );
}

const view = prepareView(data);
view.sample = sample;

// Project + link card names are shared by README, preview and the files on disk.
const projectNames = (config.projects ?? []).map((project, index) => `project-${index + 1}-${slugify(project.repo || project.name)}`);
const linkNames = (config.links ?? []).map((link, index) => `link-${slugify(link.icon || link.label || index)}`);

// The README opens with a plain text intro instead of an artwork card.
const introHeading = String(config.intro?.heading || `Hi, I'm ${config.fullName}`);
const introText = String(config.intro?.text || `${config.role}.`);

/** @type {Record<string, Record<string, {file:string, alt:string, width:number, height:number}>>} */
const meta = {};

mkdirSync(CARDS_DIR, { recursive: true });

for (const mode of MODES) {
  const theme = THEMES[mode];

  const cards = [];
  cards.push(['about', buildAbout(config, view, theme)]);
  cards.push(['stack', buildStack(config, view, theme)]);
  cards.push(['stats', buildStats(config, view, theme)]);
  cards.push(['languages', buildLanguages(config, view, theme)]);
  cards.push(['streak', buildStreak(config, view, theme)]);
  cards.push(['projects-heading', buildProjectsHeading(config, view, theme)]);
  (config.projects ?? []).forEach((project, index) => {
    cards.push([projectNames[index], buildProject(project, index, config, theme)]);
  });
  (config.links ?? []).forEach((link, index) => {
    cards.push([linkNames[index], buildLinkButton(link, index, config, theme)]);
  });
  cards.push(['footer', buildFooter(config, view, theme)]);

  for (const [name, card] of cards) {
    const file = `${name}-${mode}.svg`;
    const svg = await card.render();
    writeFileSync(join(CARDS_DIR, file), svg, 'utf8');
    meta[name] ??= {};
    meta[name][mode] = { file, alt: card.desc || card.title, width: card.width, height: card.height };
  }
}

// Remove stale card files from earlier renders so the folder always matches the README.
const expectedFiles = new Set();
for (const modes of Object.values(meta)) for (const entry of Object.values(modes)) expectedFiles.add(entry.file);
for (const file of readdirSync(CARDS_DIR)) {
  if (file.endsWith('.svg') && !expectedFiles.has(file)) unlinkSync(join(CARDS_DIR, file));
}

/* ------------------------------------------------------------------ */
/* Shared README layout description                                    */
/* ------------------------------------------------------------------ */

const pictureCard = (name, width, href = null) => ({ kind: 'card', name, width, href });
const blocks = [
  pictureCard('about', '100%'),
  pictureCard('stack', '100%'),
  { kind: 'row', items: [pictureCard('stats', '49%'), pictureCard('languages', '49%')] },
  pictureCard('streak', '100%'),
  pictureCard('projects-heading', '100%'),
  ...chunk(
    (config.projects ?? []).map((project, index) => pictureCard(projectNames[index], '49%', project.url)),
    2,
  ).map((items) => ({ kind: 'row', items })),
  {
    kind: 'row',
    items: (config.links ?? []).map((link, index) => pictureCard(linkNames[index], '23%', link.url)),
  },
  pictureCard('footer', '100%'),
];

function chunk(list, size) {
  const groups = [];
  for (let i = 0; i < list.length; i += size) groups.push(list.slice(i, i + size));
  return groups;
}

/* ------------------------------------------------------------------ */
/* README.md                                                           */
/* ------------------------------------------------------------------ */

const missingCards = [];
for (const block of blocks) {
  const items = block.kind === 'row' ? block.items : [block];
  for (const item of items) {
    for (const mode of MODES) {
      if (!meta[item.name]?.[mode]) missingCards.push(`${item.name} (${mode})`);
    }
  }
}
if (missingCards.length) throw new Error(`No rendered card for: ${missingCards.join(', ')}`);

function readmePicture(name, mode, width, indent) {
  const entry = meta[name][mode];
  const pad = ' '.repeat(indent);
  return [
    `<picture>`,
    `${pad}  <source media="(prefers-color-scheme: dark)" srcset="${CARD_URL_PREFIX}/${meta[name].dark.file}">`,
    `${pad}  <source media="(prefers-color-scheme: light)" srcset="${CARD_URL_PREFIX}/${meta[name].light.file}">`,
    `${pad}  <img src="${CARD_URL_PREFIX}/${entry.file}" alt="${esc(entry.alt)}" width="${width}">`,
    `${pad}</picture>`,
  ].join('\n');
}

function readmeItem(item) {
  const picture = readmePicture(item.name, 'light', item.width, item.href ? 4 : 2);
  if (!item.href) return `  ${picture}`;
  return ['  <a href="' + esc(item.href) + '">', `    ${picture}`, '  </a>'].join('\n');
}

const readmeParts = [
  '<!-- Generated by profile/render.mjs. Edit profile/config.json (and profile/lib/*) instead of this file. -->',
  '<!-- Cards swap between light and dark with <picture>; each SVG embeds its own font and loops a 12s build/hold/clear animation. -->',
  `<h1 align="center">${esc(introHeading)}</h1>`,
  `<p align="center">${esc(introText)}</p>`,
];

for (const block of blocks) {
  const items = block.kind === 'row' ? block.items : [block];
  readmeParts.push(['<p align="center">', ...items.map(readmeItem), '</p>'].join('\n'));
}

writeFileSync(README_PATH, `${readmeParts.join('\n\n')}\n`, 'utf8');

/* ------------------------------------------------------------------ */
/* profile/preview.html                                                */
/* ------------------------------------------------------------------ */

const totalCards = Object.values(meta).reduce((sum, modes) => sum + Object.keys(modes).length, 0);
const generatedLabel = formatStamp(data.generatedAt ?? new Date().toISOString());
const sourceLabels = {
  'github-graphql': 'GitHub GraphQL API (workflow token)',
  'public-snapshot': 'public GitHub REST + contributions page snapshot',
  sample: 'sample data (no fetched file yet)',
};
const sourceLabel = sample
  ? sourceLabels.sample
  : sourceLabels[data.source] ?? String(data.source ?? 'GitHub data');
const dataSummary = sample
  ? 'Sample data — numbers are placeholders and each number card is labelled SAMPLE DATA.'
  : `Real GitHub data: ${Number(data.stats?.contributions ?? view.contribution.total).toLocaleString('en-US')} contributions, ${Number(data.stats?.repos ?? 0)} public repos, ${(config.projects ?? []).length} featured projects. Snapshot ${generatedLabel}.`;

function previewImg(name, mode, widthClass) {
  const entry = meta[name][mode];
  return `<img class="${widthClass}" src="cards/${entry.file}" alt="${esc(entry.alt)}" width="${entry.width}" height="${entry.height}" loading="eager">`;
}

function previewItem(item, mode) {
  if (item.href) {
    return `<a class="card-link ${item.width === '49%' ? 'w-49' : 'w-23'}" href="${esc(item.href)}" target="_blank" rel="noopener noreferrer">${previewImg(item.name, mode, 'fill')}</a>`;
  }
  const widthClass = item.width === '100%' ? 'w-100' : 'w-49';
  return `<picture>${previewImg(item.name, mode, widthClass)}</picture>`;
}

function previewReadme(mode) {
  const intro = [
    `<h1 align="center">${esc(introHeading)}</h1>`,
    `<p class="intro-text" align="center">${esc(introText)}</p>`,
  ].join('\n');
  return [
    intro,
    ...blocks.map((block) => {
      const items = block.kind === 'row' ? block.items : [block];
      return `<p>${items.map((item) => previewItem(item, mode)).join('\n')}</p>`;
    }),
  ].join('\n');
}

const modeLabel = { light: 'Light', dark: 'Dark' };
const panels = MODES.map(
  (mode) => `    <section class="preview-panel" id="preview-${mode}" aria-labelledby="heading-${mode}">
      <div class="panel-head">
        <div class="panel-title"><span class="swatch swatch-${mode}" aria-hidden="true"></span><h2 id="heading-${mode}">${modeLabel[mode]}</h2></div>
        <code>prefers-color-scheme: ${mode}</code>
      </div>
      <div class="github-page ${mode}">
        <div class="readme" data-scheme="${mode}">
${previewReadme(mode)}
        </div>
      </div>
    </section>`,
).join('\n');

const previewHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <title>${esc(config.fullName)} — GitHub README preview</title>
  <style>
    :root { color-scheme: dark; --page: #010409; --panel: #0D1117; --line: #30363D; --ink: #E6EDF3; --muted: #8B949E; --accent: #3FB950; }
    * { box-sizing: border-box; }
    html { background: var(--page); }
    body { margin: 0; background: radial-gradient(1100px 520px at 50% -8%, #12271A 0%, var(--page) 62%); color: var(--ink); font: 15px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; padding: 44px 24px 56px; }
    .shell { width: 960px; max-width: 100%; margin: 0 auto; }
    .eyebrow { margin: 0 0 10px; color: var(--accent); font: 600 12px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: 0.14em; text-transform: uppercase; }
    h1 { margin: 0 0 12px; font-size: 30px; line-height: 1.18; letter-spacing: -0.02em; font-weight: 700; }
    .lede { margin: 0 0 18px; max-width: 760px; color: var(--muted); font-size: 15px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 26px; padding: 0; list-style: none; }
    .chips li { background: var(--panel); border: 1px solid var(--line); border-radius: 999px; padding: 6px 12px; color: var(--ink); font: 500 12px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .chips li.sample { border-color: var(--accent); color: var(--accent); }
    .chips li a { color: var(--accent); text-decoration: none; }
    .chips li a:hover { text-decoration: underline; }
    .preview-panel { margin: 0 0 30px; background: var(--panel); border: 1px solid var(--line); border-radius: 20px; overflow: hidden; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35); }
    .panel-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--line); }
    .panel-title { display: flex; align-items: center; gap: 10px; }
    .panel-title h2 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 0.01em; }
    .panel-head code { color: var(--muted); font: 500 12px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .swatch { width: 14px; height: 14px; border-radius: 4px; display: inline-block; }
    .swatch-light { background: #FFFFFF; border: 1.5px solid #D0D7DE; }
    .swatch-dark { background: #0D1117; border: 1.5px solid #30363D; }
    .github-page { padding: 32px 32px 40px; overflow-x: auto; }
    .github-page.light { background: #FFFFFF; color: #1F2328; }
    .github-page.dark { background: #0D1117; color: #E6EDF3; }
    .readme { width: 896px; margin: 0 auto; font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; }
    .readme h1 { margin: 0 0 8px; padding: 0; border: 0; font-size: 30px; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em; text-align: center; }
    .readme p { margin: 0 0 16px; text-align: center; }
    .readme p.intro-text { margin: 0 0 26px; font-size: 17px; color: inherit; opacity: .82; }
    .readme p:last-child { margin-bottom: 0; }
    .readme picture { display: inline; }
    .readme img { max-width: 100%; height: auto; vertical-align: middle; border-style: none; }
    .readme img.w-100 { width: 100%; }
    .readme img.w-49 { width: 49%; }
    .readme a.card-link { display: inline-block; vertical-align: top; line-height: 0; text-decoration: none; border-radius: 22px; }
    .readme a.w-49 { width: 49%; }
    .readme a.w-23 { width: 23%; }
    .readme a.card-link img { display: block; width: 100%; }
    .readme a.card-link:hover { outline: 2px solid #1A7F37; outline-offset: 4px; }
    .readme a.card-link:focus-visible { outline: 2px solid #1A7F37; outline-offset: 4px; }
    .github-page.dark .readme a.card-link:hover,
    .github-page.dark .readme a.card-link:focus-visible { outline-color: #3FB950; }
    .footnote { margin: 6px 0 0; color: var(--muted); font-size: 12.5px; }
    .footnote code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--ink); }
    @media (max-width: 1020px) { body { padding: 28px 12px 40px; } .github-page { padding: 20px 16px 26px; } }
  </style>
</head>
<body>
  <div class="shell">
    <header>
      <p class="eyebrow">Local preview · GitHub profile README</p>
      <h1>${esc(config.fullName)} — animated contribution cards</h1>
      <p class="lede">Both color schemes rendered at GitHub's README content width (896&nbsp;px). GitHub picks one of these automatically with <code>prefers-color-scheme</code>; the cards also loop a 12&nbsp;s build → hold → clear animation and rest on the finished card when reduced motion is on.</p>
      <ul class="chips">
        <li>README width: 896 px</li>
        <li>${totalCards} SVG cards · ${MODES.length} schemes</li>
        <li>${esc(sourceLabel)}</li>
        <li>Snapshot: ${esc(generatedLabel)}</li>
        ${sample ? '<li class="sample">Sample data — run the fetch first</li>' : ''}
        <li><a href="preview-${MODES[0]}">Jump to light</a> / <a href="preview-${MODES[1]}">dark</a></li>
      </ul>
    </header>
    <main>
${panels}
    </main>
    <p class="footnote">${esc(dataSummary)} Layout mirrors <code>README.md</code> (widths 100% / 49% / 23%, linked project and link cards). Regenerate with <code>npm run render</code>.</p>
  </div>
</body>
</html>
`;

writeFileSync(PREVIEW_PATH, previewHtml, 'utf8');

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

const totalBytes = Object.values(meta)
  .flatMap((modes) => Object.values(modes))
  .reduce((sum, entry) => sum + (existsSync(join(CARDS_DIR, entry.file)) ? readFileSync(join(CARDS_DIR, entry.file)).length : 0), 0);

console.log(
  `[render] ${sample ? 'SAMPLE DATA (no fetched file)' : `real data via ${data.source}`} · wrote ${expectedFiles.size} SVGs (${(totalBytes / 1024).toFixed(0)} KB) to profile/cards/`,
);
console.log(`[render] wrote README.md and profile/preview.html`);
if (sample) {
  console.log('[render] Number cards carry a visible "SAMPLE DATA" label. Run `npm run fetch` (token) or `npm run snapshot` (public) for real numbers.');
}
