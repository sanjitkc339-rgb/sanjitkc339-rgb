import { Card, CYCLE, pct } from '../svg.mjs';
import { cardHeader } from '../chrome.mjs';
import { addDays, clamp, formatDateRange, formatFullDate, formatInt, formatMonthDay, formatStamp, n, toISODate } from '../util.mjs';

const W = 1280;
const H = 332;
const GRID_X = 64;
const GRID_Y = 88;
const GRID_RIGHT = 920;
const RIGHT_X = 952;
const RIGHT_RIGHT = 1248;
const TILE = 12.2;
const PITCH = 16.2;
const GAP = PITCH - TILE;

function pluralDays(count) {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

function rangeForStreak(streak) {
  if (!streak || !streak.length) return '';
  return formatDateRange(streak.start, streak.end);
}

/** Latest day in the calendar with at least one contribution. */
function latestActiveDay(days) {
  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (days[i].count > 0) return days[i];
  }
  return null;
}

export function buildStreak(config, view, theme) {
  const t = theme;
  const { calendar, contribution } = view;
  const current = contribution.currentStreak;
  const longest = contribution.longestStreak;
  const lastActive = latestActiveDay(contribution.days);
  const weeks = Math.max(1, calendar.weeks);

  // Fit 52-53 columns into the left panel; unusual date ranges shrink the pitch instead of overflowing.
  const pitch = Math.min(PITCH, (GRID_RIGHT - GRID_X - TILE) / Math.max(1, weeks - 1));
  const tile = Math.max(8, pitch - (pitch * GAP) / PITCH);
  const radius = Math.max(2.6, tile * 0.3);

  const totalText = formatInt(contribution.total);
  const currentText = pluralDays(current.length);
  const longestText = pluralDays(longest.length);
  const currentRange = current.length ? formatDateRange(current.start, current.end) : lastActive ? `last active ${formatFullDate(lastActive.date)}` : 'no active days yet';
  const longestRange = longest.length ? rangeForStreak(longest) : 'no active days yet';
  const bestText = contribution.bestDay.count
    ? `${formatInt(contribution.bestDay.count)} on ${formatFullDate(contribution.bestDay.date)}`
    : 'none yet';
  const rangeText = contribution.from && contribution.to ? `${contribution.from} to ${contribution.to}` : '';

  const desc =
    `Contribution streak card for the last year. ${totalText} contributions across ${contribution.activeDays} active days. ` +
    `Current streak: ${currentText}${current.length ? ` (${currentRange})` : lastActive ? `, ${currentRange}` : ''}. ` +
    `Longest streak: ${longestText}${longest.length ? ` (${longestRange})` : ''}. Best day: ${bestText}. ` +
    `The full contribution graph fills in, then the longest-streak squares light up one day at a time.${view.sample ? ' Sample data.' : ` Updated ${formatStamp(view.data.generatedAt)}.`}`;

  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${config.fullName} — contribution streak`,
    desc,
  });

  cardHeader(card, {
    label: 'streak',
    command: 'contributions · last 12 months',
    sample: view.sample,
    updated: view.data.generatedAt,
    x: 32,
    y: 40,
    size: 20,
  });

  // Month labels.
  const monthLabels = [];
  for (const month of calendar.months) {
    if (month.col >= weeks) continue;
    const x = GRID_X + month.col * pitch;
    // Skip a label that would overflow the left panel.
    if (x + month.label.length * 7.5 > GRID_RIGHT + 4) continue;
    monthLabels.push(card.text(x, GRID_Y - 16, month.label, { size: 12.5, weight: 500, fill: t.secondary }));
  }
  card.add(monthLabels.join('\n'));

  // Weekday labels (Mon / Wed / Fri).
  const weekdayLabels = [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ].map(({ row, label }) =>
    card.text(GRID_X - 12, GRID_Y + row * pitch + tile * 0.78, label, {
      size: 11.5,
      weight: 500,
      fill: t.secondary,
      anchor: 'end',
    }),
  );
  card.add(weekdayLabels.join('\n'));

  // Empty base grid.
  const empties = [];
  for (let col = 0; col < weeks; col += 1) {
    for (let row = 0; row < 7; row += 1) {
      empties.push(
        `<rect x="${n(GRID_X + col * pitch)}" y="${n(GRID_Y + row * pitch)}" width="${n(tile)}" height="${n(tile)}" rx="${n(radius)}" fill="${t.squares[0]}"/>`,
      );
    }
  }
  card.add(`<g aria-hidden="true">${empties.join('')}</g>`);

  // Filled contribution squares: base state is fully drawn; motion reveals them column by column.
  const fillBuild = card.addBuild('streakFill', 20, {
    start: 0.55,
    ripple: 2.05,
    pop: 0.34,
    clearStart: 10.05,
    clearDur: 0.45,
    fromScale: 0.25,
    peakScale: 1.16,
    clearScale: 0.4,
  });
  const filled = [];
  for (const day of calendar.cells) {
    if (day.col >= weeks) continue;
    if (!day.count) continue;
    const level = clamp(day.level || 2, 1, 4);
    const x = GRID_X + day.col * pitch;
    const y = GRID_Y + day.row * pitch;
    const cls = fillBuild(clamp((day.col * 7 + day.row) / Math.max(1, weeks * 7 - 1), 0, 1));
    filled.push(`<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(tile)}" height="${n(tile)}" rx="${n(radius)}" fill="${t.squares[level]}"/>`);
  }
  card.add(`<g aria-hidden="true">${filled.join('')}</g>`);

  // Longest-streak overlay: lights up one day at a time, after the year graph has built.
  let overlay = [];
  if (longest.length > 0) {
    const startDate = new Date(`${longest.start}T00:00:00Z`);
    const flareBuild = card.addBuild('streakFlare', longest.length, {
      start: 3.05,
      ripple: Math.min(2.9, 0.26 * Math.max(0, longest.length - 1)),
      pop: 0.36,
      clearStart: 10.02,
      clearDur: 0.4,
      fromScale: 0.35,
      peakScale: 1.38,
      clearScale: 0.7,
    });
    for (let i = 0; i < longest.length; i += 1) {
      const date = toISODate(addDays(startDate, i));
      const col = Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${calendar.weekStart}T00:00:00Z`)) / 86_400_000 / 7);
      const row = new Date(`${date}T00:00:00Z`).getUTCDay();
      if (col < 0 || col >= weeks) continue;
      const x = GRID_X + col * pitch;
      const y = GRID_Y + row * pitch;
      const cls = flareBuild(longest.length === 1 ? 0 : i / (longest.length - 1));
      const overlayFill = t.mode === 'dark' ? '#FFE4DF' : t.accent;
      const overlayRing = t.mode === 'dark' ? t.accent : t.text;
      overlay.push(
        `<rect class="${cls}" x="${n(x - 1.2)}" y="${n(y - 1.2)}" width="${n(tile + 2.4)}" height="${n(tile + 2.4)}" rx="${n(radius + 1)}" fill="${overlayFill}" stroke="${overlayRing}" stroke-width="2"/>`,
      );
    }
  }
  card.add(`<g aria-hidden="true">${overlay.join('')}</g>`);

  // Legend under the graph.
  const legendY = GRID_Y + 7 * pitch + 14;
  const legend = [];
  legend.push(card.text(GRID_X, legendY + 10, 'Less', { size: 12.5, weight: 500, fill: t.secondary }));
  let lx = GRID_X + 46;
  for (let level = 0; level <= 4; level += 1) {
    legend.push(`<rect x="${n(lx)}" y="${n(legendY)}" width="12" height="12" rx="3.4" fill="${t.squares[level]}"/>`);
    lx += 17;
  }
  legend.push(card.text(lx + 4, legendY + 10, 'More', { size: 12.5, weight: 500, fill: t.secondary }));
  const rangeRight = GRID_X + (weeks - 1) * pitch + tile;
  legend.push(card.text(rangeRight, legendY + 10, rangeText, { size: 12, weight: 500, fill: t.secondary, anchor: 'end' }));
  card.add(legend.join('\n'));

  // Quiet notes under the legend.
  const noteLineY = legendY + 28;
  card.add(`<line x1="${GRID_X}" y1="${noteLineY}" x2="${n(rangeRight)}" y2="${noteLineY}" stroke="${t.border}" stroke-width="1.4"/>`);
  const noteY = noteLineY + 27;
  card.add(
    card.rich(
      GRID_X,
      noteY,
      [
        { t: formatInt(contribution.activeDays), fill: t.accent, weight: 700 },
        { t: ' active days', fill: t.secondary, weight: 500 },
        { t: '   ·   ', fill: t.faint },
        { t: 'best day: ', fill: t.secondary, weight: 500 },
        { t: bestText, fill: t.text, weight: 600 },
      ],
      { size: 14, weight: 500 },
    ),
  );
  card.add(
    card.rich(
      GRID_X,
      noteY + 24,
      [
        { t: 'longest run  ', fill: t.secondary, weight: 500 },
        { t: longestText, fill: t.accent, weight: 700 },
        { t: longest.length ? `  ${longestRange}` : '', fill: t.secondary, weight: 500 },
        { t: '   ·   ', fill: t.faint },
        { t: 'current run  ', fill: t.secondary, weight: 500 },
        { t: currentText, fill: current.length ? t.text : t.secondary, weight: 700 },
        { t: current.length ? `  ${currentRange}` : '', fill: t.secondary, weight: 500 },
      ],
      { size: 14, weight: 500 },
    ),
  );

  // Vertical divider between graph and stats.
  card.add(`<line x1="938" y1="70" x2="938" y2="${H - 20}" stroke="${t.border}" stroke-width="1.4"/>`);

  // Right stats column: total contributions, current streak, longest streak.
  // Kept 16px clear of the bottom edge so the date range never clips.
  card.add(card.text(RIGHT_X, 70, 'total contributions', { size: 14.5, weight: 500, fill: t.secondary }));
  card.add(card.text(RIGHT_X, 120, totalText, { size: 48, weight: 800, fill: t.text }));
  card.add(`<line x1="${RIGHT_X}" y1="138" x2="${RIGHT_RIGHT}" y2="138" stroke="${t.border}" stroke-width="1.4"/>`);

  card.add(card.text(RIGHT_X, 165, 'current streak', { size: 14.5, weight: 500, fill: t.secondary }));
  card.add(card.text(RIGHT_RIGHT, 198, currentText, { size: 28, weight: 800, fill: current.length ? t.text : t.secondary, anchor: 'end' }));
  card.add(card.text(RIGHT_X, 200, current.length ? '' : '—', { size: 28, weight: 800, fill: t.secondary }));
  card.add(card.text(RIGHT_X, 223, currentRange, { size: 13.5, weight: 500, fill: t.secondary }));

  card.add(card.text(RIGHT_X, 258, 'longest streak', { size: 14.5, weight: 500, fill: t.secondary }));
  card.add(card.text(RIGHT_RIGHT, 291, longestText, { size: 28, weight: 800, fill: longest.length ? t.accent : t.secondary, anchor: 'end' }));
  card.add(card.text(RIGHT_X, 316, longestRange, { size: 13.5, weight: 500, fill: t.secondary }));

  // H must accommodate the bottom line; bump the card height above if a longer date range needs it.
  return card;
}

export const STREAK_HEIGHT = H;
