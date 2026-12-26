import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const here = dirname(fileURLToPath(import.meta.url));
const FONT_DIR = join(here, '..', '..', 'node_modules', '@fontsource', 'jetbrains-mono', 'files');
const WEIGHTS = [400, 500, 600, 700, 800];
const cache = new Map();

function normalizeWeight(weight) {
  const w = Number(weight) || 400;
  return WEIGHTS.reduce((best, candidate) => (Math.abs(candidate - w) < Math.abs(best - w) ? candidate : best), 400);
}

/** Collects the characters a card actually uses, per font weight. */
export class FontUsage {
  constructor() {
    this.map = new Map();
  }

  add(text, weight = 400) {
    const w = normalizeWeight(weight);
    if (!this.map.has(w)) this.map.set(w, new Set());
    const set = this.map.get(w);
    for (const ch of String(text)) set.add(ch);
  }

  /** Embed JetBrains Mono subsets for every weight used by the card. */
  async css() {
    const rules = [];
    for (const [weight, chars] of [...this.map.entries()].sort((a, b) => a[0] - b[0])) {
      const text = [...chars].sort().join('');
      if (!text.trim()) continue;
      const key = `${weight}:${text}`;
      let b64 = cache.get(key);
      if (!b64) {
        const source = readFileSync(join(FONT_DIR, `jetbrains-mono-latin-${weight}-normal.woff2`));
        const subset = await subsetFont(source, text, { targetFormat: 'woff2' });
        b64 = Buffer.from(subset).toString('base64');
        cache.set(key, b64);
      }
      rules.push(
        `@font-face{font-family:"JetBrains Mono";font-style:normal;font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format("woff2");}`,
      );
    }
    return rules.join('\n');
  }
}
