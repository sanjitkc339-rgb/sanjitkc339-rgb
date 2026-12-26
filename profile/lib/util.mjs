/** Small formatting / escaping helpers shared by every card. */

export const esc = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Compact number for SVG attributes. */
export const n = (value) => {
  const rounded = Math.round(Number(value) * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** JetBrains Mono advance width: every glyph is 0.6em wide. */
export const charWidth = (size) => size * 0.6;

export const formatInt = (value) => Number(value || 0).toLocaleString('en-US');

export const formatDecimal = (value, digits = 1) => {
  const num = Number(value) || 0;
  return num.toFixed(digits).replace(/\.0+$/, (m) => (digits === 0 ? '' : m));
};

export const formatPercent = (value) => `${(Number(value) || 0).toFixed(1)}%`;

export const formatBytes = (bytes) => {
  const b = Number(bytes) || 0;
  if (b >= 1_000_000_000) return `${(b / 1_000_000_000).toFixed(1)} GB`;
  if (b >= 1_000_000) return `${(b / 1_000_000).toFixed(1)} MB`;
  if (b >= 1_000) return `${(b / 1_000).toFixed(1)} KB`;
  return `${Math.round(b)} B`;
};

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Parse YYYY-MM-DD as a UTC calendar date so local time zones never shift a day. */
export const parseDay = (date) => {
  const [y, m, d] = String(date).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const toISODate = (date) => date.toISOString().slice(0, 10);

export const addDays = (date, days) => {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

export const dayDiff = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86_400_000);

/** "Dec 21" */
export const formatMonthDay = (date) => {
  const d = parseDay(date);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

/** "Dec 21, 2026" */
export const formatFullDate = (date) => {
  const d = parseDay(date);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
};

/** "25 Dec 2026" */
export const formatStamp = (iso) => {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const months = MONTHS_SHORT;
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** "Dec 21 – 22, 2026" or "Dec 29, 2025 – Jan 4, 2026" */
export const formatDateRange = (start, end) => {
  if (!start || !end) return '';
  const s = parseDay(start);
  const e = parseDay(end);
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  const sameDay = start === end;
  if (sameDay) return formatFullDate(start);
  if (sameYear) {
    const startMonth = MONTHS_SHORT[s.getUTCMonth()];
    const endMonth = MONTHS_SHORT[e.getUTCMonth()];
    if (startMonth === endMonth) return `${startMonth} ${s.getUTCDate()} – ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
    return `${startMonth} ${s.getUTCDate()} – ${endMonth} ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
  }
  return `${formatFullDate(start)} – ${formatFullDate(end)}`;
};

/** Deterministic 7-character commit hash from a message. */
export const shortHash = (text) => {
  // Small synchronous FNV-1a-based hash expanded to 28 bits. Used only as a decorative git hash.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  const hex = (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 7);
  return hex;
};

/** Deterministic pseudo-random generator (mulberry32). */
export const seededRandom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Word-wrap text to a pixel width for JetBrains Mono. Returns an array of lines.
 * Splits on spaces, and hard-breaks words that are longer than a full line.
 */
export const wrapText = (text, size, maxWidth) => {
  const maxChars = Math.max(1, Math.floor(maxWidth / charWidth(size)));
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (word.length > maxChars) {
      if (line) {
        lines.push(line);
        line = '';
      }
      let rest = word;
      while (rest.length > maxChars) {
        lines.push(rest.slice(0, maxChars));
        rest = rest.slice(maxChars);
      }
      line = rest;
      continue;
    }
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
};

/** Shorten text to maxChars, keeping a trailing ellipsis when it does not fit. */
export const fitText = (text, maxChars) => {
  const value = String(text);
  if (value.length <= maxChars) return value;
  return `${value.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
};

/** Shorten a path from the left so the filename stays visible: "…owner/repo-name". */
export const fitPathStart = (text, maxChars) => {
  const value = String(text);
  if (value.length <= maxChars) return value;
  return `…${value.slice(value.length - Math.max(0, maxChars - 1))}`;
};

/** Linear blend between two #RRGGBB colours (t = 0 → a, t = 1 → b). */
export const lerpHex = (a, b, t) => {
  const mix = clamp(t, 0, 1);
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const channel = (x, y) => Math.round(x + (y - x) * mix).toString(16).padStart(2, '0');
  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`.toUpperCase();
};

/** Truncate wrapped lines to a maximum count, adding an ellipsis to the last kept line. */
export const fitLines = (text, size, maxWidth, maxLines) => {
  const lines = wrapText(text, size, maxWidth);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = `${last.slice(0, Math.max(0, last.length - 1)).trimEnd()}…`;
  return kept;
};
