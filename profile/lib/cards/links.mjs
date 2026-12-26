import { Card } from '../svg.mjs';
import { linkIcon } from '../icons.mjs';
import { fitText, n } from '../util.mjs';

const W = 292;
const H = 88;

/** Short, readable hint under the link label (derived from the URL, never invented numbers). */
function hintFor(link, config) {
  if (link.hint) return fitText(link.hint, 24);
  const icon = link.icon;
  const url = String(link.url || '');
  if (icon === 'github') return fitText(`@${config.username}`, 24);
  if (url.startsWith('mailto:')) return fitText(url.slice(7), 24);
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (icon === 'linkedin') {
      const match = /\/in\/([^/]+)/.exec(parsed.pathname);
      return fitText(match ? `in/${match[1]}` : host, 24);
    }
    return fitText(host + (parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : ''), 24);
  } catch {
    return fitText(url.replace(/^mailto:/, ''), 24);
  }
}

/**
 * Compact logo button card (Portfolio, GitHub, LinkedIn, Email). Each button is its own SVG
 * so the README can wrap it in its own link. `index` staggers the tile pop across the row.
 */
export function buildLinkButton(link, index, config, theme) {
  const t = theme;
  const label = String(link.label || 'Link');
  const hint = hintFor(link, config);
  const start = 0.5 + index * 0.4;

  const card = new Card({
    width: W,
    height: H,
    theme: t,
    radius: 20,
    title: `${label} — ${config.fullName}`,
    desc: `Link button with the ${label} logo that opens ${link.url}.`,
  });

  const tilePop = card.addBuild('linkTile', 1, {
    start,
    ripple: 0,
    pop: 0.44,
    clearStart: 10.05,
    clearDur: 0.45,
    fromScale: 0.25,
    peakScale: 1.12,
    clearScale: 0.35,
  });
  const textFade = card.addFade('linkText', 2, {
    start: start + 0.14,
    ripple: 0.14,
    fadeDur: 0.36,
    rise: 6,
    clearStart: 10.05,
    clearDur: 0.4,
  });
  const arrowFade = card.addFade('linkArrow', 1, {
    start: start + 0.3,
    ripple: 0,
    fadeDur: 0.36,
    rise: 0,
    clearStart: 10.05,
    clearDur: 0.4,
  });

  const tile = { x: 18, y: 19, size: 50, radius: 15 };
  const iconSize = 28;
  card.add(
    `<g class="${tilePop(0)}">` +
      `<rect x="${tile.x}" y="${tile.y}" width="${tile.size}" height="${tile.size}" rx="${tile.radius}" fill="${t.accent}"/>` +
      linkIcon(link.icon, {
        x: tile.x + (tile.size - iconSize) / 2,
        y: tile.y + (tile.size - iconSize) / 2,
        size: iconSize,
        color: t.onAccent,
        cutout: t.accent,
      }) +
      `</g>`,
  );

  card.add(
    `<g class="${textFade(0)}">${card.text(82, 42, label, { size: 19, weight: 700, fill: t.text })}</g>`,
  );
  card.add(
    `<g class="${textFade(1)}">${card.text(82, 62, hint, { size: 11.5, weight: 500, fill: t.secondary })}</g>`,
  );

  card.add(
    `<g class="${arrowFade(0)}">` +
      `<path d="M257 ${n(H / 2)}h14M264.5 ${n(H / 2 - 6.5)}l6.5 6.5-6.5 6.5" fill="none" stroke="${t.secondary}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `</g>`,
  );

  return card;
}

export const LINK_CARD_SIZE = { width: W, height: H };
