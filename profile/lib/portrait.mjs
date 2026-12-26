import sharp from 'sharp';

export const PORTRAIT_SIZE = 40;
/** The photo is analysed at 8× the mosaic resolution so local contrast can be measured before averaging into tiles. */
const PROC_SIZE = 320;
const CELL = PROC_SIZE / PORTRAIT_SIZE;

/**
 * Head-and-shoulders silhouette used to cut the portrait out of its dark background.
 * Coordinates are normalised to the square crop (x right, y down), tuned to the real photo.
 * The mosaic background stays as empty contribution squares.
 */
export function defaultMask() {
  return {
    head: { cx: 0.52, cy: 0.44, rx: 0.296, ry: 0.388 },
    neck: { cx: 0.515, top: 0.78, bottom: 0.9, half: 0.115 },
    shoulders: { cx: 0.52, top: 0.865, bottom: 1.0, topHalf: 0.115, bottomHalf: 0.515, power: 0.65 },
  };
}

function insideMask(x, y, mask) {
  if (!mask) return true;
  const head = mask.head;
  if (head) {
    const dx = (x - head.cx) / head.rx;
    const dy = (y - head.cy) / head.ry;
    if (dx * dx + dy * dy <= 1) return true;
  }
  const neck = mask.neck;
  if (neck && y >= neck.top && y <= neck.bottom && Math.abs(x - neck.cx) <= neck.half) return true;
  const shoulders = mask.shoulders;
  if (shoulders && y >= shoulders.top && y <= shoulders.bottom) {
    const k = Math.min(1, Math.max(0, (y - shoulders.top) / (shoulders.bottom - shoulders.top)));
    const half = shoulders.topHalf + (shoulders.bottomHalf - shoulders.topHalf) * Math.pow(k, shoulders.power ?? 0.65);
    if (Math.abs(x - shoulders.cx) <= half) return true;
  }
  return false;
}

/** Separable box blur on a square float buffer (edge-clamped). Two passes approximate a Gaussian nicely. */
function boxBlur(src, size, radius) {
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return Float32Array.from(src);
  const tmp = new Float32Array(size * size);
  const out = new Float32Array(size * size);
  const win = r * 2 + 1;
  for (let y = 0; y < size; y += 1) {
    const row = y * size;
    let sum = 0;
    for (let k = -r; k <= r; k += 1) sum += src[row + Math.min(size - 1, Math.max(0, k))];
    for (let x = 0; x < size; x += 1) {
      tmp[row + x] = sum / win;
      sum += src[row + Math.min(size - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < size; x += 1) {
    let sum = 0;
    for (let k = -r; k <= r; k += 1) sum += tmp[Math.min(size - 1, Math.max(0, k)) * size + x];
    for (let y = 0; y < size; y += 1) {
      out[y * size + x] = sum / win;
      sum += tmp[Math.min(size - 1, y + r + 1) * size + x] - tmp[Math.max(0, y - r) * size + x];
    }
  }
  return out;
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));

/**
 * Read the portrait photo into a 40×40 grid of accent levels.
 *
 *  - 0 = outside the silhouette (rendered as an empty contribution square)
 *  - 1..7 = darkest to brightest accent shade from the theme's portrait ramp
 *
 * Pipeline: crop → 320px luminance → high-frequency unsharp mask (keeps eyes, brows and
 * moustache readable after pixelation) → average into 40×40 cells → tile-scale unsharp
 * mask → tone curve → seven levels.
 */
export async function readPortrait(photoPath, options = {}) {
  const size = PORTRAIT_SIZE;
  const meta = await sharp(photoPath).metadata();
  let extract;
  if (options.crop) {
    const { left = 0, top = 0, size: side = 0, width, height } = options.crop;
    const w = Math.min(width ?? side, meta.width - left);
    const h = Math.min(height ?? side, meta.height - top);
    extract = { left, top, width: w, height: h };
  } else {
    const side = Math.min(meta.width, meta.height);
    extract = { left: Math.round((meta.width - side) / 2), top: 0, width: side, height: side };
  }

  const { data, info } = await sharp(photoPath)
    .extract(extract)
    .resize(PROC_SIZE, PROC_SIZE, { fit: 'fill', kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels;
  const luma = new Float32Array(PROC_SIZE * PROC_SIZE);
  for (let i = 0; i < luma.length; i += 1) {
    const r = data[i * channels] / 255;
    const g = data[i * channels + 1] / 255;
    const b = data[i * channels + 2] / 255;
    luma[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const tone = options.tone ?? {};
  const black = (tone.black ?? 7) / 255;
  const white = (tone.white ?? 223) / 255;
  const gamma = tone.gamma ?? 0.94;
  const detailGain = tone.hiDetail ?? 1.6;
  const blurRadius = tone.blurRadius ?? 6;
  const tileDetail = tone.tileDetail ?? 0.85;

  // 1. High-resolution local contrast.
  const localMean = boxBlur(luma, PROC_SIZE, blurRadius);
  const enhanced = new Float32Array(luma.length);
  for (let i = 0; i < luma.length; i += 1) enhanced[i] = clamp01(luma[i] + detailGain * (luma[i] - localMean[i]));

  // 2. Average each 8×8 cell.
  const rawGrid = new Float32Array(size * size);
  for (let gy = 0; gy < size; gy += 1) {
    for (let gx = 0; gx < size; gx += 1) {
      let sum = 0;
      for (let y = 0; y < CELL; y += 1) {
        const row = (gy * CELL + y) * PROC_SIZE + gx * CELL;
        for (let x = 0; x < CELL; x += 1) sum += enhanced[row + x];
      }
      rawGrid[gy * size + gx] = sum / (CELL * CELL);
    }
  }

  // 3. Tile-scale unsharp mask so eyelids, brows, moustache and hairline survive quantization.
  const tileMean = boxBlur(rawGrid, size, 1);
  const tileGrid = new Float32Array(rawGrid.length);
  for (let i = 0; i < rawGrid.length; i += 1) tileGrid[i] = clamp01(rawGrid[i] + tileDetail * (rawGrid[i] - tileMean[i]));

  // 4. Quantize to seven accent levels, applying the silhouette mask at cell centres.
  const useMask = options.mask === undefined ? null : options.mask === 'cameo' ? defaultMask() : options.mask === null || options.mask === false ? null : options.mask;
  const gammaForMode = options.mode === 'dark' ? tone.darkGamma ?? gamma : gamma;
  const span = Math.max(1e-6, white - black);
  const grid = [];
  for (let gy = 0; gy < size; gy += 1) {
    for (let gx = 0; gx < size; gx += 1) {
      const x = (gx + 0.5) / size;
      const y = (gy + 0.5) / size;
      if (useMask && !insideMask(x, y, useMask)) {
        grid.push(0);
        continue;
      }
      const t = Math.pow(clamp01((tileGrid[gy * size + gx] - black) / span), gammaForMode);
      grid.push(Math.min(7, Math.max(1, 1 + Math.floor(t * 7))));
    }
  }
  return grid;
}
