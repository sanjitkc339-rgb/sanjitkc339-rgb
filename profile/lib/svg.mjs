import { FontUsage } from './fonts.mjs';
import { esc, n, clamp } from './util.mjs';

/** Every card loops on the same 12-second clock so the whole README can clear and rebuild in rhythm. */
export const CYCLE = 12;

const DEFAULT_BUILD = {
  start: 0.55,
  ripple: 1.8,
  pop: 0.42,
  clearStart: 10.05,
  clearDur: 0.5,
  fromScale: 0.35,
  peakScale: 1.06,
  clearScale: 0.55,
  axis: 'both',
};

const pct = (seconds) => `${n(clamp((seconds / CYCLE) * 100, 0, 100))}%`;

/**
 * A single self-contained SVG card.
 * Base markup is always the finished card; motion is layered on only when
 * prefers-reduced-motion allows it.
 */
export class Card {
  constructor({ width, height, theme, title, desc, radius = 22, frame = true }) {
    this.width = width;
    this.height = height;
    this.theme = theme;
    this.title = title;
    this.desc = desc;
    this.radius = radius;
    this.fonts = new FontUsage();
    this.defs = [];
    this.body = [];
    this.cssRules = [];
    this.motionRules = [];
    this._ids = new Set();
    this._counter = 0;
    if (frame) {
      this.body.push(`<rect x="0" y="0" width="${width}" height="${height}" rx="${radius}" fill="${theme.card}"/>`);
      this.body.push(
        `<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${radius - 0.75}" fill="none" stroke="${theme.border}" stroke-width="1.5"/>`,
      );
    }
  }

  /** Allocate a document-unique id. */
  id(prefix = 'id') {
    let id = `${prefix}${this._counter}`;
    this._counter += 1;
    while (this._ids.has(id)) {
      id = `${prefix}${this._counter}`;
      this._counter += 1;
    }
    this._ids.add(id);
    return id;
  }

  addDef(markup) {
    this.defs.push(markup);
  }

  add(markup) {
    this.body.push(markup);
  }

  css(rules) {
    this.cssRules.push(rules);
  }

  /** Register CSS that only applies when the viewer has not asked for reduced motion. */
  motion(rules) {
    this.motionRules.push(rules);
  }

  register(text, weight = 400) {
    this.fonts.add(text, weight);
  }

  /** A plain text run. Baseline is set with y, as in hand-authored SVG. */
  text(x, y, str, opts = {}) {
    const {
      size = 16,
      weight = 400,
      fill = this.theme.text,
      anchor = 'start',
      opacity,
      spacing,
      cls,
      attrs = '',
      preserve = false,
    } = opts;
    this.register(str, weight);
    const bits = [
      `x="${n(x)}"`,
      `y="${n(y)}"`,
      `font-size="${n(size)}"`,
      `font-weight="${n(weight)}"`,
      `fill="${fill}"`,
    ];
    if (anchor !== 'start') bits.push(`text-anchor="${anchor}"`);
    if (opacity !== undefined) bits.push(`opacity="${n(opacity)}"`);
    if (spacing) bits.push(`letter-spacing="${n(spacing)}"`);
    if (cls) bits.push(`class="${esc(cls)}"`);
    if (preserve) bits.push('xml:space="preserve"');
    if (attrs) bits.push(attrs);
    return `<text ${bits.join(' ')}>${esc(str)}</text>`;
  }

  /**
   * A single line made of differently-styled spans, e.g. hash + "(HEAD -> main)" + message.
   * parts: string | { t, fill?, weight?, opacity? }
   */
  rich(x, y, parts, opts = {}) {
    const { size = 16, weight = 400, fill = this.theme.text, anchor = 'start', opacity, cls, attrs = '', preserve = true } = opts;
    const bits = [
      `x="${n(x)}"`,
      `y="${n(y)}"`,
      `font-size="${n(size)}"`,
      `font-weight="${n(weight)}"`,
      `fill="${fill}"`,
    ];
    if (anchor !== 'start') bits.push(`text-anchor="${anchor}"`);
    if (opacity !== undefined) bits.push(`opacity="${n(opacity)}"`);
    if (cls) bits.push(`class="${esc(cls)}"`);
    if (preserve) bits.push('xml:space="preserve"');
    if (attrs) bits.push(attrs);
    const inner = parts
      .map((part) => {
        const item = typeof part === 'string' ? { t: part } : part;
        const w = item.weight ?? weight;
        this.register(item.t, w);
        const spanBits = [];
        if (item.fill) spanBits.push(`fill="${item.fill}"`);
        if (item.weight) spanBits.push(`font-weight="${n(item.weight)}"`);
        if (item.opacity !== undefined) spanBits.push(`opacity="${n(item.opacity)}"`);
        const open = spanBits.length ? `<tspan ${spanBits.join(' ')}>` : '<tspan>';
        return `${open}${esc(item.t)}</tspan>`;
      })
      .join('');
    return `<text ${bits.join(' ')}>${inner}</text>`;
  }

  /**
   * Generate build → hold → clear keyframes for N ripple buckets.
   * Returns a class picker: pick(0..1 or bucket index) → class name.
   */
  addBuild(prefix, count, timing = {}) {
    const t = { ...DEFAULT_BUILD, ...timing };
    const clearEnd = Math.min(t.clearStart + t.clearDur, CYCLE - 0.15);
    const safeCount = Math.max(1, count);
    const classes = [];
    const rules = [];
    for (let b = 0; b < safeCount; b += 1) {
      const delta = safeCount === 1 ? 0 : b / (safeCount - 1);
      const s = t.start + t.ripple * delta;
      const e = Math.max(s + 0.06, Math.min(s + t.pop, t.clearStart - 0.06));
      const m = s + (e - s) * 0.72;
      const name = `${prefix}${b}`;
      const scale = (value) => {
        if (t.axis === 'x') return `scaleX(${n(value)})`;
        if (t.axis === 'y') return `scaleY(${n(value)})`;
        return `scale(${n(value)})`;
      };
      const transform = (value) => (t.transform ? `transform:${t.transform} ${scale(value)};` : `transform:${scale(value)};`);
      const stops = [];
      stops.push(`0%{opacity:0;${transform(t.fromScale)}}`);
      if (s > 0.001) stops.push(`${pct(s)}{opacity:0;${transform(t.fromScale)}}`);
      stops.push(`${pct(m)}{opacity:1;${transform(t.peakScale)}}`);
      stops.push(`${pct(e)}{opacity:1;transform:none;}`);
      stops.push(`${pct(t.clearStart)}{opacity:1;transform:none;}`);
      stops.push(`${pct(clearEnd)}{opacity:0;${transform(t.clearScale)}}`);
      stops.push(`100%{opacity:0;${transform(t.fromScale)}}`);
      rules.push(`@keyframes ${name}{${stops.join('')}}`);
      classes.push(`.${name}{animation:${name} ${CYCLE}s linear infinite both;transform-box:fill-box;transform-origin:center;}`);
    }
    this.css(rules.join('\n'));
    this.motion(classes.join('\n'));
    const pick = (delta = 0) => {
      if (typeof delta === 'number' && delta > 1) {
        return `${prefix}${clamp(Math.round(delta), 0, safeCount - 1)}`;
      }
      return `${prefix}${clamp(Math.round((delta || 0) * (safeCount - 1)), 0, safeCount - 1)}`;
    };
    pick.raw = (bucket) => `${prefix}${clamp(bucket, 0, safeCount - 1)}`;
    pick.count = safeCount;
    return pick;
  }

  /**
   * Generate fade-in / fade-out keyframes for content reveals (text lines, tags, status lines).
   * Same build → hold → clear clock as addBuild, but with opacity and a small vertical slide.
   */
  addFade(prefix, count, timing = {}) {
    const t = {
      start: 0.55,
      ripple: 1.6,
      fadeDur: 0.42,
      rise: 9,
      clearStart: 10.05,
      clearDur: 0.42,
      ...timing,
    };
    const clearEnd = Math.min(t.clearStart + t.clearDur, CYCLE - 0.15);
    const safeCount = Math.max(1, count);
    const classes = [];
    const rules = [];
    for (let b = 0; b < safeCount; b += 1) {
      const delta = safeCount === 1 ? 0 : b / (safeCount - 1);
      const s = t.start + t.ripple * delta;
      const e = Math.max(s + 0.06, Math.min(s + t.fadeDur, t.clearStart - 0.05));
      const name = `${prefix}${b}`;
      const stops = [
        `0%{opacity:0;transform:translateY(${n(t.rise)}px);}`,
        ...(s > 0.001 ? [`${pct(s)}{opacity:0;transform:translateY(${n(t.rise)}px);}`] : []),
        `${pct(e)}{opacity:1;transform:translateY(0);}`,
        `${pct(t.clearStart)}{opacity:1;transform:translateY(0);}`,
        `${pct(clearEnd)}{opacity:0;transform:translateY(${n(-t.rise * 0.45)}px);}`,
        `100%{opacity:0;transform:translateY(${n(-t.rise * 0.45)}px);}`,
      ];
      rules.push(`@keyframes ${name}{${stops.join('')}}`);
      classes.push(`.${name}{animation:${name} ${CYCLE}s linear infinite both;}`);
    }
    this.css(rules.join('\n'));
    this.motion(classes.join('\n'));
    const pick = (delta = 0) => {
      if (typeof delta === 'number' && delta > 1) {
        return `${prefix}${clamp(Math.round(delta), 0, safeCount - 1)}`;
      }
      return `${prefix}${clamp(Math.round((delta || 0) * (safeCount - 1)), 0, safeCount - 1)}`;
    };
    pick.count = safeCount;
    return pick;
  }

  /** Build the final SVG document, embedding only the JetBrains Mono glyphs the card uses. */
  async render() {
    const fontCss = await this.fonts.css();
    const style = [
      fontCss,
      `text{font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;font-variant-ligatures:none;font-kerning:none;}`,
      this.cssRules.join('\n'),
      this.motionRules.length
        ? `@media (prefers-reduced-motion: no-preference){\n${this.motionRules.join('\n')}\n}`
        : '',
      '@media (prefers-reduced-motion: reduce){*{animation:none !important;}}',
    ]
      .filter(Boolean)
      .join('\n');
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" width="${this.width}" height="${this.height}" role="img" aria-labelledby="cardTitle cardDesc">`,
      `<title id="cardTitle">${esc(this.title)}</title>`,
      `<desc id="cardDesc">${esc(this.desc)}</desc>`,
      this.defs.length ? `<defs>\n${this.defs.join('\n')}\n</defs>` : '',
      `<style><![CDATA[\n${style}\n]]></style>`,
      this.body.join('\n'),
      '</svg>',
      '',
    ]
      .filter((line) => line !== '')
      .join('\n');
  }
}

export { pct };
