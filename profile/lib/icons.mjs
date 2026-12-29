import * as simpleIcons from 'simple-icons';
import { TOOL_ICONS } from './theme.mjs';

/** Custom line icons (24×24) for logos simple-icons does not ship. */
const CUSTOM_STROKE = {
  java: `
    <path d="M8.1 15.9h7.8M9.2 18.3h5.6" />
    <path d="M6.6 9.2h10.7v4.5a3.5 3.5 0 0 1-3.5 3.5h-3.7a3.5 3.5 0 0 1-3.5-3.5V9.2Z" />
    <path d="M17.3 10.2h1.2a2.35 2.35 0 0 1 0 4.7h-1.2" />
    <path d="M9.4 6.4c-1-1 .8-1.6 0-2.9M12.7 6.4c-1-1 .8-1.6 0-2.9" />
  `,
  database: `
    <ellipse cx="12" cy="5.6" rx="7" ry="2.8" />
    <path d="M5 5.6v6.2c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8V5.6" />
    <path d="M5 11.8V18c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8v-6.2" />
  `,
  api: `
    <path d="M8.4 7.5 3.6 12l4.8 4.5M15.6 7.5 20.4 12l-4.8 4.5M13.6 5.6l-3.2 12.8" />
  `,
};

export function customIcon(kind, { x = 0, y = 0, size = 24, color = 'currentColor', cutout = 'transparent', inline = true }) {
  const open = `<svg ${inline ? `x="${x}" y="${y}" ` : ''}width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">`;
  let inner = '';
  if (kind === 'portfolio') {
    inner = `
      <rect x="3" y="3" width="8.1" height="8.1" rx="1.9" fill="${color}"/>
      <rect x="12.9" y="3" width="8.1" height="8.1" rx="1.9" fill="${color}" opacity="0.82"/>
      <rect x="3" y="12.9" width="8.1" height="8.1" rx="1.9" fill="${color}" opacity="0.82"/>
      <rect x="12.9" y="12.9" width="8.1" height="8.1" rx="1.9" fill="${color}"/>
    `;
  } else if (kind === 'linkedin') {
    inner = `
      <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="4.4" fill="${color}"/>
      <circle cx="7.55" cy="8.05" r="1.4" fill="${cutout}"/>
      <rect x="6.38" y="10.35" width="2.35" height="7" rx="0.35" fill="${cutout}"/>
      <path d="M10.9 10.35h2.2v1.02c.58-.78 1.5-1.22 2.7-1.22 1.96 0 3.18 1.3 3.18 3.62v3.58h-2.34v-3.32c0-1.08-.5-1.72-1.45-1.72-1 0-1.96.66-1.96 1.98v3.06H10.9v-7Z" fill="${cutout}"/>
    `;
  } else if (kind === 'email') {
    inner = `
      <rect x="2.7" y="5.2" width="18.6" height="13.6" rx="3" stroke="${color}" stroke-width="1.9"/>
      <path d="m4.2 7 7.8 5.9L19.8 7" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  } else if (CUSTOM_STROKE[kind]) {
    inner = `<g stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${CUSTOM_STROKE[kind]}</g>`;
  } else {
    inner = `<circle cx="12" cy="12" r="8" stroke="${color}" stroke-width="1.8"/><circle cx="12" cy="12" r="2.4" fill="${color}"/>`;
  }
  return `${open}${inner}</svg>`;
}

/** Stack tile icon for a tool name from config.json. */
export function toolIcon(name, { x = 0, y = 0, size = 24, color } = {}) {
  const def = TOOL_ICONS[name];
  const fallbackColor = color ?? '#E6EDF3';
  if (!def) {
    return customIcon('generic', { x, y, size, color: fallbackColor });
  }
  const paint = color ?? def.color ?? fallbackColor;
  if (def.custom) return customIcon(def.custom, { x, y, size, color: paint });
  const icon = simpleIcons[def.si];
  if (!icon) return customIcon('generic', { x, y, size, color: paint });
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${paint}" aria-hidden="true"><path d="${icon.path}"/></svg>`;
}

/** Round icon for a link button. */
export function linkIcon(kind, { x = 0, y = 0, size = 24, color, cutout } = {}) {
  if (kind === 'github') return toolIcon('GitHub', { x, y, size, color });
  if (['portfolio', 'linkedin', 'email'].includes(kind)) {
    return customIcon(kind, { x, y, size, color, cutout });
  }
  if (TOOL_ICONS[kind]) return toolIcon(kind, { x, y, size, color });
  return customIcon('generic', { x, y, size, color });
}

/** Draws simple IconsForge-free check mark inside a circle. */
export function checkIcon(cx, cy, r, color, stroke = '#FFFFFF') {
  return `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/><path d="M${cx - r * 0.42} ${cy + r * 0.02}l${r * 0.3} ${r * 0.32} ${r * 0.56}-${r * 0.62}" fill="none" stroke="${stroke}" stroke-width="${Math.max(1.6, r * 0.22)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
