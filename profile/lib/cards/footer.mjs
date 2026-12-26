import { Card } from '../svg.mjs';
import { checkIcon } from '../icons.mjs';
import { charWidth, lerpHex, n } from '../util.mjs';

const W = 1280;
const H = 124;
const BAR_N = 56;
const BAR_TILE = 16;
const BAR_GAP = 5.5;
const BAR_Y = 72;
const BAR_RX = 4.6;
const BUCKETS = 28;

/** Full-width terminal footer: `$ git push origin main`, a square progress bar, then "Everything up-to-date". */
export function buildFooter(config, view, theme) {
  const t = theme;
  const statusText = 'Everything up-to-date';
  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${config.fullName} — footer`,
    desc: 'Footer card styled like a terminal. The command git push origin main sits above a progress bar made of 56 rounded squares that fills left to right. When the bar is complete, a check mark appears next to the text Everything up-to-date. The cycle then clears and rebuilds.',
  });

  // Prompt line.
  const promptFade = card.addFade('footerPrompt', 1, {
    start: 0.3,
    ripple: 0,
    fadeDur: 0.34,
    rise: 6,
    clearStart: 10.55,
    clearDur: 0.42,
  });
  card.add(
    card.rich(
      40,
      47,
      [
        { t: '$', fill: t.accent, weight: 800 },
        { t: ' git push origin main', fill: t.text, weight: 700 },
      ],
      { size: 20, weight: 700, cls: promptFade(0) },
    ),
  );

  // "Everything up-to-date" with a check mark, shown once the bar has filled.
  const statusFade = card.addFade('footerDone', 2, {
    start: 4.22,
    ripple: 0.12,
    fadeDur: 0.38,
    rise: 5,
    clearStart: 9.95,
    clearDur: 0.4,
  });
  const statusSize = 17;
  const statusW = statusText.length * charWidth(statusSize);
  const statusRight = W - 40;
  const checkR = 11;
  const checkCx = statusRight - statusW - 14 - checkR;
  const checkCy = 41;
  card.add(`<g class="${statusFade(0)}">${checkIcon(checkCx, checkCy, checkR, t.accent, t.onAccent)}</g>`);
  card.add(
    `<g class="${statusFade(1)}">${card.text(statusRight, 47, statusText, {
      size: statusSize,
      weight: 700,
      fill: t.accent,
      anchor: 'end',
    })}</g>`,
  );

  // Progress bar: 56 squares, filled in final colours; motion pops them in left to right.
  const barWidth = BAR_N * BAR_TILE + (BAR_N - 1) * BAR_GAP;
  const barX = (W - barWidth) / 2;
  const build = card.addBuild('footerBar', BUCKETS, {
    start: 0.62,
    ripple: 3.25,
    pop: 0.32,
    clearStart: 10.05,
    clearDur: 0.45,
    fromScale: 0.35,
    peakScale: 1.12,
    clearScale: 0.4,
  });
  const squares = [];
  for (let i = 0; i < BAR_N; i += 1) {
    const x = barX + i * (BAR_TILE + BAR_GAP);
    const color = lerpHex(t.accentDeep, t.accent, BAR_N === 1 ? 1 : i / (BAR_N - 1));
    const bucket = Math.floor((i / BAR_N) * BUCKETS);
    squares.push(
      `<rect class="${build(bucket)}" x="${n(x)}" y="${BAR_Y}" width="${BAR_TILE}" height="${BAR_TILE}" rx="${BAR_RX}" fill="${color}"/>`,
    );
  }
  card.add(`<g aria-hidden="true">${squares.join('')}</g>`);

  return card;
}
