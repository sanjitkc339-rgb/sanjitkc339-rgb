import { Card } from '../svg.mjs';
import { cardHeader } from '../chrome.mjs';
import { toolIcon } from '../icons.mjs';
import { n } from '../util.mjs';

const W = 1280;
const COLS = 8;
const MARGIN = 32;
const GAP = 14;
const TILE_H = 108;
const TOP = 66;

export function buildStack(config, view, theme) {
  const t = theme;
  const tools = (config.stack ?? []).slice(0, 16);
  const rows = Math.max(1, Math.ceil(tools.length / COLS));
  const H = TOP + rows * TILE_H + (rows - 1) * GAP + 28;
  const tileW = (W - MARGIN * 2 - (COLS - 1) * GAP) / COLS;

  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${config.fullName} — technology stack`,
    desc: `Stack card with ${tools.length} tools as square tiles that flip in one by one: ${tools.join(', ')}.`,
  });

  cardHeader(card, { label: 'stack', command: 'ls ~/stack', x: MARGIN, y: 40 });
  card.add(card.text(W - MARGIN, 40, `${tools.length} tools`, { size: 13, weight: 500, fill: t.secondary, anchor: 'end' }));

  const build = card.addBuild('stackFlip', Math.max(1, tools.length), {
    start: 0.55,
    ripple: 1.75,
    pop: 0.5,
    clearStart: 10.05,
    clearDur: 0.5,
    fromScale: 0.04,
    peakScale: 1.045,
    clearScale: 0.08,
    axis: 'x',
  });

  const tiles = tools.map((tool, index) => {
    const row = Math.floor(index / COLS);
    const col = index % COLS;
    const x = MARGIN + col * (tileW + GAP);
    const y = TOP + row * (TILE_H + GAP);
    const iconBox = 56;
    const iconSize = 34;
    const iconX = x + (tileW - iconBox) / 2;
    const iconY = y + 13;
    const centerX = x + tileW / 2;
    const cls = build(tools.length === 1 ? 0 : index / (tools.length - 1));
    return (
      `<g class="${cls}">` +
      `<rect x="${n(x)}" y="${n(y)}" width="${n(tileW)}" height="${TILE_H}" rx="16" fill="${t.surface}" stroke="${t.border}" stroke-width="1.5"/>` +
      `<rect x="${n(iconX)}" y="${n(iconY)}" width="${iconBox}" height="${iconBox}" rx="14" fill="${t.iconTile}"/>` +
      toolIcon(tool, { x: iconX + (iconBox - iconSize) / 2, y: iconY + (iconBox - iconSize) / 2, size: iconSize }) +
      card.text(centerX, y + 94, tool, { size: 15, weight: 600, fill: t.text, anchor: 'middle' }) +
      `</g>`
    );
  });

  card.add(tiles.join('\n'));
  return card;
}
