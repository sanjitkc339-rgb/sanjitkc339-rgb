import { Card, CYCLE, pct } from '../svg.mjs';
import { cardHeader } from '../chrome.mjs';
import { n, clamp, shortHash } from '../util.mjs';

const W = 1280;
const ROW_STEP = 42;
const TOP = 68;

export function buildAbout(config, view, theme) {
  const t = theme;
  const commits = (config.about ?? []).slice(0, 8).map((entry) => ({
    message: String(entry.message || '').trim(),
    date: String(entry.date || '').trim(),
    hash: shortHash(entry.message || ''),
  }));
  const count = Math.max(1, commits.length);
  const bodyTop = TOP + 26;
  const firstY = bodyTop + 20;
  const H = Math.round(firstY + (count - 1) * ROW_STEP + 52);

  const card = new Card({
    width: W,
    height: H,
    theme: t,
    title: `${config.fullName} — about, as a git log`,
    desc: `About card shaped like git log --graph. ${commits
      .map((commit, index) => `${index === 0 ? 'HEAD commit' : 'Commit'}: ${commit.message.replace(/\.$/, '')} (${commit.date}).`)
      .join(' ')}`,
  });

  cardHeader(card, {
    label: 'about',
    command: 'git log --graph --oneline',
    updated: null,
    x: 32,
    y: 40,
  });
  card.add(card.text(W - 32, 40, `${count} commits`, { size: 13, weight: 500, fill: t.secondary, anchor: 'end' }));

  const lastY = firstY + (count - 1) * ROW_STEP;
  const lineX = 56;
  const firstCenter = firstY - 6;
  const lastCenter = lastY - 6;

  // Branch line: base state is fully drawn; motion grows it down as the commits appear.
  const lineTop = firstCenter;
  const lineBottom = lastCenter + 17;
  const lineHeight = lineBottom - lineTop;
  const growStart = 0.55;
  const growEnd = 0.55 + 1.9 + 0.28;
  card.css(
    `@keyframes aboutBranch{` +
      `0%{transform:scaleY(0);opacity:1}` +
      `${pct(growStart)}{transform:scaleY(0);opacity:1}` +
      `${pct(growEnd)}{transform:scaleY(1);opacity:1}` +
      `84%{transform:scaleY(1);opacity:1}` +
      `86.5%{transform:scaleY(1);opacity:0}` +
      `100%{transform:scaleY(1);opacity:0}` +
      `}`,
  );
  card.motion(
    `.about-branch{animation:aboutBranch ${CYCLE}s linear infinite both;transform-box:fill-box;transform-origin:top center;}`,
  );
  card.add(
    `<line class="about-branch" x1="${lineX}" y1="${n(lineTop)}" x2="${lineX}" y2="${n(lineBottom)}" stroke="${t.accent}" stroke-width="3" stroke-linecap="round"/>`,
  );
  // A faint continuation below the last commit hints that the story keeps going.
  card.add(
    `<line x1="${lineX}" y1="${n(lineBottom + 7)}" x2="${lineX}" y2="${n(lineBottom + 15)}" stroke="${t.accent}" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 5"/>`,
  );

  const rowBuild = card.addBuild('aboutRow', count, {
    start: 0.55,
    ripple: 1.9,
    pop: 0.42,
    clearStart: 10.05,
    clearDur: 0.5,
    fromScale: 0.985,
    peakScale: 1.005,
    clearScale: 0.985,
  });

  const rows = commits.map((commit, index) => {
    const y = firstY + index * ROW_STEP;
    const cy = y - 6;
    const cls = rowBuild(clamp(count === 1 ? 0 : index / (count - 1), 0, 1));
    const node =
      index === 0
        ? `<g><circle cx="${lineX}" cy="${n(cy)}" r="7.5" fill="${t.card}" stroke="${t.accent}" stroke-width="3"/>` +
          `<circle cx="${lineX}" cy="${n(cy)}" r="2.8" fill="${t.accent}"/></g>`
        : `<rect x="${lineX - 5.5}" y="${n(cy - 5.5)}" width="11" height="11" rx="2.6" fill="${t.accent}"/>`;
    const text = card.rich(
      84,
      y,
      [
        { t: `${commit.hash}  `, fill: t.secondary, weight: 500 },
        ...(index === 0 ? [{ t: '(HEAD -> main) ', fill: t.accent, weight: 700 }] : []),
        { t: commit.message, fill: t.text, weight: 600 },
      ],
      { size: 17, weight: 600 },
    );
    const date = card.text(W - 32, y, commit.date, { size: 14.5, weight: 500, fill: t.secondary, anchor: 'end' });
    return `<g class="${cls}">${node}${text}${date}</g>`;
  });
  card.add(rows.join('\n'));

  return card;
}
