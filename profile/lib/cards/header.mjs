import { Card, CYCLE, pct } from '../svg.mjs';
import { layoutPixelName } from '../pixel-font.mjs';
import { clamp, n, seededRandom, fitLines } from '../util.mjs';

const W = 1280;
const H = 420;
const GRID_N = 40;
const MOSAIC_PITCH = 9.3;
const MOSAIC_TILE = 7.8;
const MOSAIC_GAP = MOSAIC_PITCH - MOSAIC_TILE;
const MOSAIC_X = 48;
const MOSAIC_Y = (H - (GRID_N * MOSAIC_PITCH - MOSAIC_GAP)) / 2;

/** 40×40 rounded-square mosaic of the hooded-hacker art. Empty background cells use the lightest square. */
function mosaicMarkup(card, grid, theme) {
  const id = card.id('mosaicGrid');
  const pitch = MOSAIC_PITCH;
  const tile = MOSAIC_TILE;
  const size = GRID_N * pitch - MOSAIC_GAP;
  card.addDef(
    `<pattern id="${id}" width="${n(pitch)}" height="${n(pitch)}" patternUnits="userSpaceOnUse" patternTransform="translate(${n(MOSAIC_X)} ${n(MOSAIC_Y)})">` +
      `<rect width="${n(tile)}" height="${n(tile)}" rx="1.9" fill="${theme.squares[0]}"/>` +
      `</pattern>`,
  );
  const parts = [`<rect x="${n(MOSAIC_X)}" y="${n(MOSAIC_Y)}" width="${n(GRID_N * pitch)}" height="${n(GRID_N * pitch)}" fill="url(#${id})"/>`];
  for (let row = 0; row < GRID_N; row += 1) {
    for (let col = 0; col < GRID_N; col += 1) {
      const level = grid[row * GRID_N + col];
      if (!level) continue;
      const x = MOSAIC_X + col * pitch;
      const y = MOSAIC_Y + row * pitch;
      parts.push(
        `<rect x="${n(x)}" y="${n(y)}" width="${n(tile)}" height="${n(tile)}" rx="1.9" fill="${theme.mosaic[level - 1]}"/>`,
      );
    }
  }
  return `<g aria-hidden="true">${parts.join('')}</g>`;
}

/** The name grid with a random contribution-graph phase and the real pixel name on top. */
function nameGridMarkup(card, name, theme, layout) {
  const { cols, rows, pitch, tile, x, y, width, height, lit } = layout;
  const emptyId = card.id('nameGrid');
  const sweepClip = card.id('nameSweepClip');
  card.addDef(
    `<pattern id="${emptyId}" width="${n(pitch)}" height="${n(pitch)}" patternUnits="userSpaceOnUse" patternTransform="translate(${n(x)} ${n(y)})">` +
      `<rect width="${n(tile)}" height="${n(tile)}" rx="4.2" fill="${theme.squares[0]}"/>` +
      `</pattern>`,
  );
  card.addDef(`<clipPath id="${sweepClip}"><rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}"/></clipPath>`);
  const sweepId = card.id('nameSweep');
  card.addDef(
    `<linearGradient id="${sweepId}" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff4ef" stop-opacity="0.78"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>` +
      `</linearGradient>`,
  );

  const parts = [];
  parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(cols * pitch)}" height="${n(rows * pitch)}" fill="url(#${emptyId})"/>`);

  // Random contribution-graph phase: all cells, deterministic levels, fades away as the name builds.
  const random = seededRandom(0x51a7c0de + cols * 17 + rows * 31);
  const randomCells = [];
  const r = Math.round(4.2);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const roll = random();
      let level = 0;
      if (roll > 0.44) level = roll > 0.9 ? 4 : roll > 0.82 ? 3 : roll > 0.64 ? 2 : 1;
      if (level === 0) continue;
      const cx = x + col * pitch;
      const cy = y + row * pitch;
      randomCells.push(
        `<rect x="${n(cx)}" y="${n(cy)}" width="${n(tile)}" height="${n(tile)}" rx="${r}" fill="${theme.squares[level]}"/>`,
      );
    }
  }
  parts.push(`<g class="hdr-random" opacity="0">${randomCells.join('')}</g>`);

  // Pixel-name layer: base markup is the finished, fully lit name.
  const build = card.addBuild('hdrName', 18, {
    start: 1.15,
    ripple: 1.28,
    pop: 0.42,
    clearStart: 10.05,
    clearDur: 0.5,
    fromScale: 0.28,
    peakScale: 1.08,
    clearScale: 0.45,
  });
  // Lit name tiles: mostly one strong accent so the pixel letters stay crisp, with sparse lighter sparkles.
  const nameCells = lit.map((cell) => {
    const cls = build(clamp(cell.delay, 0, 1));
    const sparkle = (cell.col * 5 + cell.row * 3 + cell.letter * 2) % 13 === 0;
    const fill = sparkle ? theme.accentSoft : theme.accent;
    return `<rect class="${cls}" x="${n(cell.x)}" y="${n(cell.y)}" width="${n(tile)}" height="${n(tile)}" rx="4.2" fill="${fill}"/>`;
  });
  parts.push(`<g aria-hidden="true">${nameCells.join('')}</g>`);

  // A soft band of light sweeps left-to-right after the name is lit.
  const travel = width + 200;
  card.css(
    `@keyframes hdrRandomFade{` +
      `0%,9%{opacity:1}13%{opacity:0}83%{opacity:0}87%{opacity:1}100%{opacity:1}` +
      `}`,
  );
  card.motion(`.hdr-random{animation:hdrRandomFade ${CYCLE}s linear infinite both;}`);
  card.css(
    `@keyframes hdrSweep{` +
      `0%,17.5%{transform:translateX(0);opacity:0}` +
      `20.5%{opacity:0.85}` +
      `30%{opacity:0.7}` +
      `34%,100%{transform:translateX(${n(travel)}px);opacity:0}` +
      `}`,
  );
  card.motion(`.hdr-sweep{animation:hdrSweep ${CYCLE}s linear infinite both;transform:translateX(0);}`);
  parts.push(
    `<g clip-path="url(#${sweepClip})" aria-hidden="true">` +
      `<rect class="hdr-sweep" x="${n(x - 110)}" y="${n(y)}" width="120" height="${n(height)}" fill="url(#${sweepId})" opacity="0"/>` +
      `</g>`,
  );

  return `<g>${parts.join('')}</g>`;
}

export function buildHeader(config, view, theme, hackerGrid) {
  const t = theme;
  const card = new Card({
    width: W,
    height: H,
    theme: t,
    radius: 24,
    title: `${config.fullName} — ${config.role}`,
    desc: `Header card. A 40 by 40 contribution-square mosaic of a hooded hacker in dark glasses behind a laptop showing a terminal prompt on the left. On the right, the name ${config.name} is spelled in a 5 by 7 pixel font on a contribution grid that starts as a random graph and lights up square by square, then loops. ${config.role}. Based in ${config.location}.`,
  });

  // Subtle warm glow behind the hacker mosaic and the name; kept faint so empty tiles remain visible.
  const glowId = card.id('headerGlow');
  const glow2Id = card.id('headerGlow2');
  card.addDef(
    `<radialGradient id="${glowId}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${t.accent}" stop-opacity="${t.mode === 'dark' ? '0.12' : '0.08'}"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>`,
  );
  card.addDef(
    `<radialGradient id="${glow2Id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${t.accent}" stop-opacity="${t.mode === 'dark' ? '0.1' : '0.06'}"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>`,
  );
  card.add(`<ellipse cx="238" cy="214" rx="250" ry="210" fill="url(#${glowId})"/>`);
  card.add(`<ellipse cx="860" cy="210" rx="390" ry="230" fill="url(#${glow2Id})"/>`);

  // Hooded-hacker mosaic (static, always present).
  card.add(mosaicMarkup(card, hackerGrid, t));

  // Name grid on the right.
  const nameLayout = layoutPixelName(config.name, { x: 500, y: 46, tile: 16, gap: 4, maxWidth: 750, margins: 1 });
  card.add(nameGridMarkup(card, config.name, t, nameLayout));

  // Role + location block underneath.
  const roleSize = 22;
  const roleLines = fitLines(config.role, roleSize, 748, 2);
  const roleY = Math.max(272, nameLayout.y + nameLayout.height + 62);
  card.add(
    card.rich(nameLayout.x, roleY, [roleLines[0]], { size: roleSize, weight: 700, fill: t.text }),
  );
  let locationY = roleY + 40;
  if (roleLines.length > 1) {
    card.add(card.text(nameLayout.x, roleY + 29, roleLines[1], { size: roleSize, weight: 700, fill: t.text }));
    locationY = roleY + 67;
  }
  card.add(
    `<g><rect x="${n(nameLayout.x)}" y="${n(locationY - 11)}" width="10" height="10" rx="2" fill="${t.accent}"/>` +
      card.text(nameLayout.x + 19, locationY, config.location, { size: 18, weight: 500, fill: t.secondary }) +
      `</g>`,
  );

  // A small, quiet handle line anchored to the bottom-left of the name block, echoing a profile header.
  const handleLine = card.rich(
    nameLayout.x,
    378,
    [
      { t: 'github.com/', fill: t.faint },
      { t: config.username, fill: t.secondary, weight: 500 },
    ],
    { size: 15, weight: 400 },
  );
  card.add(handleLine);

  return card;
}
