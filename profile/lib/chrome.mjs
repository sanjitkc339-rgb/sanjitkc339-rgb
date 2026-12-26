import { formatStamp, charWidth } from './util.mjs';

/** Right-aligned "SAMPLE DATA" pill used only when no real fetch is available. */
export function sampleBadge(card, rightX, baseline) {
  const theme = card.theme;
  const text = 'SAMPLE DATA';
  const fontSize = 11;
  const textW = text.length * charWidth(fontSize);
  const width = textW + 34;
  const height = 24;
  const x = rightX - width;
  const y = baseline - 14;
  card.add(
    `<g><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="12" fill="${theme.surface}" stroke="${theme.accent}" stroke-opacity="0.55" stroke-width="1.2"/><rect x="${x + 10}" y="${y + 9}" width="6" height="6" rx="1" fill="${theme.accent}"/>${card.text(
      x + 22,
      y + 16,
      text,
      { size: fontSize, weight: 700, fill: theme.accent },
    )}</g>`,
  );
}

/**
 * Shared card heading: accent square, bold label, shell-style command, and a
 * right-hand timestamp or sample-data badge.
 */
export function cardHeader(card, { label, command = '', sample = false, updated = null, x = 32, y = 40, size = 20, rightInset = 32 }) {
  const theme = card.theme;
  const labelW = label.length * charWidth(size);
  const parts = [];
  parts.push(`<rect x="${x}" y="${y - 10}" width="9" height="9" rx="1.5" fill="${theme.accent}"/>`);
  parts.push(card.text(x + 17, y, label, { size, weight: 700, fill: theme.text }));
  if (command) {
    parts.push(card.text(x + 17 + labelW + 14, y, command, { size: 14, weight: 500, fill: theme.secondary }));
  }
  card.add(`<g>${parts.join('')}</g>`);
  const rightX = card.width - rightInset;
  if (sample) {
    sampleBadge(card, rightX, y);
  } else if (updated) {
    card.add(card.text(rightX, y, `updated ${formatStamp(updated)}`, { size: 13, weight: 500, fill: theme.secondary, anchor: 'end' }));
  }
}
