import { Card, CYCLE, pct } from '../svg.mjs';
import { cardHeader } from '../chrome.mjs';
import { clamp, formatInt, formatStamp, n } from '../util.mjs';

const W = 630;
const H = 424;
const MARGIN = 28;
const MAX_BLOCKS = 9;
const BLOCK_H = 19;
const BLOCK_GAP = 5;
const BLOCK_W = 64;
const BASELINE = 340;

function towerBlockCount(value, maxValue) {
  if (!value || value <= 0) return 0;
  const scale = Math.max(1, maxValue);
  return clamp(Math.round(MAX_BLOCKS * (Math.log10(1 + value) / Math.log10(1 + scale))), 1, MAX_BLOCKS);
}

function numberSize(text) {
  if (text.length <= 4) return 34;
  if (text.length <= 5) return 28;
  return 23;
}

export function buildStats(config, view, theme) {
  const t = theme;
  const s = view.stats;
  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${config.fullName} — GitHub stats`,
    desc: `Stats card with five towers of stacked blocks. Commits: ${formatInt(s.commits)}. Pull requests: ${formatInt(s.pullRequests)}. Issues: ${formatInt(s.issues)}. Stars: ${formatInt(s.stars)}. Public repositories: ${formatInt(s.repos)}.${
      view.sample ? ' Sample data.' : ` Updated ${formatStamp(view.data.generatedAt)}.`
    }`,
  });

  cardHeader(card, {
    label: 'stats',
    command: 'git shortlog -sn',
    sample: view.sample,
    updated: view.data.generatedAt,
    x: MARGIN,
    y: 40,
    size: 20,
  });

  const towers = [
    { label: 'commits', value: s.commits, hint: 'last 12 mo' },
    { label: 'PRs', value: s.pullRequests, hint: 'last 12 mo' },
    { label: 'issues', value: s.issues, hint: 'last 12 mo' },
    { label: 'stars', value: s.stars, hint: 'public' },
    { label: 'repos', value: s.repos, hint: 'public' },
  ];
  const maxValue = Math.max(1, ...towers.map((tower) => tower.value));
  const colW = (W - MARGIN * 2) / towers.length;

  // 16 shared drop buckets: blocks fall from above into their tower, bottom blocks first.
  const BUCKETS = 16;
  const dropRules = [];
  for (let b = 0; b < BUCKETS; b += 1) {
    const delta = b / (BUCKETS - 1);
    const start = 0.55 + 1.5 * delta;
    const peak = start + 0.3;
    const end = start + 0.48;
    dropRules.push(
      `@keyframes statDrop${b}{` +
        `0%{opacity:0;transform:translateY(-26px) scale(0.86)}` +
        `${pct(start)}{opacity:0;transform:translateY(-26px) scale(0.86)}` +
        `${pct(peak)}{opacity:1;transform:translateY(2px) scale(1.04)}` +
        `${pct(end)}{opacity:1;transform:translateY(0) scale(1)}` +
        `84%{opacity:1;transform:translateY(0) scale(1)}` +
        `88%{opacity:0;transform:translateY(-10px) scale(0.9)}` +
        `100%{opacity:0;transform:translateY(-26px) scale(0.86)}` +
        `}`,
    );
  }
  card.css(dropRules.join('\n'));
  card.motion(
    Array.from({ length: BUCKETS }, (_, b) => `.statDrop${b}{animation:statDrop${b} ${CYCLE}s linear infinite both;transform-box:fill-box;transform-origin:center;}`).join('\n'),
  );
  const dropClass = (delta) => `statDrop${clamp(Math.round(delta * (BUCKETS - 1)), 0, BUCKETS - 1)}`;
  const numberBuild = card.addBuild('statNumber', 1, {
    start: 2.25,
    ripple: 0,
    pop: 0.4,
    clearStart: 10.0,
    clearDur: 0.45,
    fromScale: 0.45,
    peakScale: 1.12,
    clearScale: 0.5,
  });
  const numberClass = numberBuild(0);

  // Baseline.
  card.add(`<line x1="${MARGIN}" y1="${BASELINE + 1}" x2="${W - MARGIN}" y2="${BASELINE + 1}" stroke="${t.border}" stroke-width="1.5"/>`);

  const layers = [];
  towers.forEach((tower, colIndex) => {
    const centerX = MARGIN + (colIndex + 0.5) * colW;
    const blockX = centerX - BLOCK_W / 2;
    const blocks = towerBlockCount(tower.value, maxValue);
    const colWeight = towers.length > 1 ? colIndex / (towers.length - 1) : 0;

    if (blocks === 0) {
      // Honest zero: no fake blocks, just an empty outlined slot.
      const slotY = BASELINE - BLOCK_H;
      layers.push(
        `<rect x="${n(blockX)}" y="${n(slotY)}" width="${BLOCK_W}" height="${BLOCK_H}" rx="5" fill="none" stroke="${t.accent}" stroke-opacity="0.4" stroke-width="1.6" stroke-dasharray="4 4"/>`,
      );
    } else {
      for (let row = 0; row < blocks; row += 1) {
        const y = BASELINE - BLOCK_H - row * (BLOCK_H + BLOCK_GAP);
        const rowWeight = blocks > 1 ? row / (blocks - 1) : 1;
        const delta = clamp(0.58 * colWeight + 0.42 * (rowWeight * (blocks - 1)) / (MAX_BLOCKS - 1), 0, 1);
        // Ribbed green blocks: deeper shades lower down, bright accent at the top.
        let fill = t.accentSoft;
        if (row < blocks - 1) fill = row % 2 === 0 ? t.accentDeep : t.squares[3];
        layers.push(
          `<rect class="${dropClass(delta)}" x="${n(blockX)}" y="${n(y)}" width="${BLOCK_W}" height="${BLOCK_H}" rx="5" fill="${fill}"/>`,
        );
      }
    }

    // Number on top of the tower (above the empty slot for a zero).
    const valueText = formatInt(tower.value);
    const topY = blocks === 0 ? BASELINE - BLOCK_H : BASELINE - blocks * BLOCK_H - (blocks - 1) * BLOCK_GAP;
    const fontSize = numberSize(valueText);
    layers.push(
      `<g class="${numberClass}">${card.text(centerX, topY - 12, valueText, {
        size: fontSize,
        weight: 800,
        fill: blocks === 0 ? t.secondary : t.text,
        anchor: 'middle',
      })}</g>`,
    );

    // Labels stay put so the chart is readable even while blocks rebuild.
    layers.push(card.text(centerX, BASELINE + 28, tower.label, { size: 15, weight: 600, fill: t.secondary, anchor: 'middle' }));
  });
  card.add(layers.join('\n'));

  card.add(
    card.text(
      MARGIN,
      H - 16,
      view.sample
        ? 'sample values · log-scaled towers for layout preview'
        : 'commits, PRs & issues: last 12 months · stars & repos: public totals',
      { size: 11.5, weight: 500, fill: t.secondary },
    ),
  );

  return card;
}
