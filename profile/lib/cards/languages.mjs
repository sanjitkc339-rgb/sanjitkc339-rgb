import { Card } from '../svg.mjs';
import { cardHeader } from '../chrome.mjs';
import { formatBytes, formatInt, formatPercent, formatStamp, n } from '../util.mjs';

const W = 630;
const H = 424;
const GRID_X = 32;
const GRID_Y = 78;
const PITCH = 29.8;
const TILE = 24.5;

export function buildLanguages(config, view, theme) {
  const t = theme;
  const lang = view.languages;
  const legend = lang.items.map((item) => `${item.name} ${formatPercent(item.percent)}`).join(', ');
  const desc = `Languages card: a 10 by 10 grid where every square is 1% of code bytes, filled in square by square. ${
    lang.items.length ? `${legend}.` : 'No language data.'
  } Total ${formatBytes(lang.totalBytes)} across public repository languages.${view.sample ? ' Sample data.' : ` Updated ${formatStamp(view.data.generatedAt)}.`}`;

  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${config.fullName} — languages`,
    desc,
  });

  cardHeader(card, {
    label: 'languages',
    command: 'cloc --json',
    sample: view.sample,
    updated: view.data.generatedAt,
    x: 28,
    y: 40,
    size: 20,
  });

  // Empty 10×10 base grid (always visible, so the finished grid never loses its frame).
  const empties = [];
  for (let i = 0; i < 100; i += 1) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    empties.push(
      `<rect x="${n(GRID_X + col * PITCH)}" y="${n(GRID_Y + row * PITCH)}" width="${TILE}" height="${TILE}" rx="5" fill="${t.squares[0]}"/>`,
    );
  }
  card.add(`<g aria-hidden="true">${empties.join('')}</g>`);

  // Filled squares: 1 square = 1% of bytes. Base markup is fully filled; motion reveals it in order.
  const build = card.addBuild('langFill', 20, {
    start: 0.55,
    ripple: 2.0,
    pop: 0.36,
    clearStart: 10.05,
    clearDur: 0.45,
    fromScale: 0.25,
    peakScale: 1.12,
    clearScale: 0.4,
  });
  const filled = [];
  for (let i = 0; i < 100; i += 1) {
    const colorIndex = lang.squares[i];
    if (colorIndex === null || colorIndex === undefined) continue;
    const col = i % 10;
    const row = Math.floor(i / 10);
    const fill = t.languages[colorIndex] ?? t.languages[0];
    const cls = build(i / 99);
    filled.push(
      `<rect class="${cls}" x="${n(GRID_X + col * PITCH)}" y="${n(GRID_Y + row * PITCH)}" width="${TILE}" height="${TILE}" rx="5" fill="${fill}"/>`,
    );
  }
  card.add(`<g aria-hidden="true">${filled.join('')}</g>`);

  // Legend: top five languages + Other, with swatch, name, percent and byte count.
  const LX = GRID_X + 10 * PITCH + 22;
  const RX = W - 28;
  const ROW_H = 43.5;
  const legendRows = [];
  if (lang.items.length === 0) {
    legendRows.push(card.text(LX, 112, 'No language bytes found', { size: 16, weight: 600, fill: t.secondary }));
  }
  lang.items.slice(0, 6).forEach((item, index) => {
    const top = 82 + index * ROW_H;
    const color = t.languages[item.colorIndex] ?? t.languages[0];
    legendRows.push(
      `<rect x="${n(LX)}" y="${n(top + 4)}" width="14" height="14" rx="4" fill="${color}"/>` +
        card.text(LX + 24, top + 16, item.name, { size: 16.5, weight: 600, fill: t.text }) +
        card.text(RX, top + 16, formatPercent(item.percent), { size: 16.5, weight: 700, fill: t.text, anchor: 'end' }) +
        card.text(LX + 24, top + 32, `${formatBytes(item.bytes)} · ${formatInt(item.units)} sq`, {
          size: 11.5,
          weight: 500,
          fill: t.secondary,
        }),
    );
  });
  card.add(legendRows.join('\n'));

  card.add(
    card.text(
      GRID_X,
      H - 16,
      view.sample ? 'sample values · 1 square = 1% of code bytes' : '1 square = 1% of code bytes · public repos · GitHub languages API',
      { size: 11.5, weight: 500, fill: t.secondary },
    ),
  );

  return card;
}
