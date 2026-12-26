/**
 * Simple hooded-hacker pixel art, 40 × 40 cells, matching the contribution-square grid.
 *
 *   0    = background (an empty contribution square)
 *   1..7 = accent ramp from deepest shadow to brightest highlight
 *
 * The figure is deliberately hand-built from a handful of spans and details rather than
 * sampled from a photo: a hooded coder in dark glasses, behind a laptop showing `>_`.
 * Edit the span tables or level tweaks below to restyle it.
 */
export const HACKER_SIZE = 40;

/** Hood top and shoulders: row → [firstCol, lastCol] (inclusive). */
const OUTER = {
  3: [17, 22],
  4: [15, 24],
  5: [14, 25],
  6: [13, 26],
  7: [12, 27],
  8: [11, 28],
  9: [10, 29],
  10: [10, 29],
  11: [9, 30],
  12: [9, 30],
  13: [8, 31],
  14: [8, 31],
  15: [8, 31],
  16: [7, 32],
  17: [7, 32],
  18: [7, 32],
  19: [7, 32],
  20: [7, 32],
  21: [7, 32],
  22: [7, 32],
  23: [7, 32],
  24: [7, 32],
  25: [7, 32],
  26: [7, 32],
  27: [6, 33],
  28: [5, 34],
  29: [4, 35],
  30: [3, 36],
  31: [2, 37],
  32: [2, 37],
  33: [1, 38],
  34: [1, 38],
  35: [1, 38],
  36: [1, 38],
  37: [1, 38],
  38: [1, 38],
  39: [1, 38],
};

/** Dark opening of the hood. */
const CAVITY = {
  8: [16, 23],
  9: [14, 25],
  10: [13, 26],
  11: [13, 26],
  12: [12, 27],
  13: [12, 27],
  14: [12, 27],
  15: [12, 27],
  16: [12, 27],
  17: [12, 27],
  18: [12, 27],
  19: [12, 27],
  20: [12, 27],
  21: [12, 27],
  22: [12, 27],
  23: [12, 27],
  24: [12, 27],
  25: [13, 26],
  26: [14, 25],
  27: [16, 23],
};

/** Lit face inside the hood. */
const FACE = {
  11: [16, 23],
  12: [14, 25],
  13: [14, 25],
  14: [14, 25],
  15: [14, 25],
  16: [14, 25],
  17: [14, 25],
  18: [14, 25],
  19: [14, 25],
  20: [14, 25],
  21: [15, 24],
  22: [15, 24],
  23: [16, 23],
  24: [17, 22],
};

export function buildHackerGrid() {
  const N = HACKER_SIZE;
  const grid = new Uint8Array(N * N);
  const set = (row, col, level) => {
    if (row >= 0 && row < N && col >= 0 && col < N) grid[row * N + col] = level;
  };
  const fill = (row, a, b, level) => {
    for (let col = a; col <= b; col += 1) set(row, col, level);
  };

  /* 1. Hood + shoulders silhouette with rim light from the upper-left. */
  for (let row = 3; row <= 39; row += 1) {
    const [a, b] = OUTER[row];
    for (let col = a; col <= b; col += 1) {
      let level = 4;
      const fromLeft = col - a;
      const fromRight = b - col;

      if (row <= 8) {
        // Rounded crown of the hood: highlight on the left, shade on the right.
        level = fromLeft <= 1 ? 6 : fromLeft <= 3 ? 5 : fromRight <= 1 ? 2 : fromRight <= 3 ? 3 : 4;
      } else if (row <= 26) {
        // Sides of the hood.
        level = fromLeft === 0 ? 6 : fromLeft === 1 ? 5 : fromRight === 0 ? 2 : fromRight === 1 ? 3 : 4;
      } else if (row === 27) {
        // Bottom fold where the hood meets the shoulders.
        level = fromLeft <= 1 ? 5 : fromRight <= 1 ? 2 : fromRight <= 2 ? 3 : 4;
      } else {
        // Hoodie shoulders: lit left, shaded right.
        level = fromLeft === 0 ? 5 : fromLeft === 1 ? 4 : fromRight === 0 ? 2 : fromRight === 1 ? 3 : 3;
      }
      set(row, col, level);
    }
  }

  /* 2. Crown glints. */
  fill(3, 19, 20, 7);
  set(3, 18, 6);
  set(4, 16, 7);
  set(5, 14, 6);
  set(6, 13, 6);

  /* 3. Hood opening and inner shadow. */
  for (let row = 8; row <= 27; row += 1) {
    const [a, b] = CAVITY[row];
    fill(row, a, b, 1);
    // A slightly lighter inner wall along the bottom makes the opening feel recessed.
    if (row >= 24) {
      set(row, a, 2);
      set(row, b, 2);
    }
  }
  // Shadow cast by the hood rim on the left and right edges of the opening.
  for (let row = 9; row <= 26; row += 1) {
    const outer = OUTER[row];
    const cavity = CAVITY[row];
    if (!outer || !cavity) continue;
    set(row, cavity[0] - 1, 2);
    set(row, cavity[1] + 1, 2);
  }
  // Keep the outer rim bright above that shadow line.
  for (let row = 9; row <= 23; row += 1) {
    const outer = OUTER[row];
    if (outer) {
      set(row, outer[0], 6);
      set(row, outer[0] + 1, 5);
      set(row, outer[1], 2);
      set(row, outer[1] - 1, 3);
    }
  }

  /* 4. Face: bright oval with soft jaw shading. */
  for (let row = 11; row <= 24; row += 1) {
    const [a, b] = FACE[row];
    for (let col = a; col <= b; col += 1) {
      let level = 6;
      if (row === 24) level = 4;
      else if (row === 23) level = 5;
      else if (col === a || col === b) level = 5;
      set(row, col, level);
    }
  }
  // Brow line just above the glasses.
  fill(14, 14, 25, 5);

  /* 5. Sunglasses: dark lenses with two glints, bridge across the nose. */
  fill(15, 13, 26, 1);
  fill(16, 13, 18, 1);
  fill(16, 21, 26, 1);
  // Lenses are a touch lighter at their outer corners.
  set(16, 14, 2);
  set(16, 25, 2);
  // Glints on the upper-left of each lens.
  set(15, 15, 7);
  set(15, 16, 5);
  set(16, 16, 4);
  set(15, 22, 7);
  set(15, 23, 5);
  set(16, 23, 4);

  /* 6. Nose, small smile and chin. */
  set(17, 19, 5);
  set(17, 20, 5);
  set(18, 20, 4);
  set(19, 19, 5);
  set(19, 20, 4);
  set(20, 16, 3);
  set(20, 23, 3);
  fill(21, 17, 22, 2);
  set(22, 19, 5);
  set(22, 20, 5);

  /* 7. Neck and collar in shadow under the chin. */
  fill(25, 17, 22, 4);
  set(25, 17, 3);
  set(25, 22, 3);
  fill(26, 17, 22, 2);
  fill(27, 17, 22, 2);
  // Hoodie collar and two drawstrings.
  fill(28, 15, 24, 4);
  set(28, 16, 7);
  set(28, 23, 7);
  set(29, 16, 6);
  set(29, 23, 6);

  // Fabric folds on the shoulders.
  const folds = [
    [36, 5, 4], [36, 6, 4],
    [37, 4, 4], [37, 5, 4],
    [38, 3, 4], [38, 4, 4],
    [39, 2, 4], [39, 3, 4],
    [35, 34, 2], [35, 35, 2],
    [36, 33, 2], [36, 34, 2],
    [37, 32, 2], [37, 33, 2],
  ];
  for (const [row, col, level] of folds) set(row, col, level);

  /* 8. Laptop: bright bezel, dark screen and a glowing `>_` prompt. */
  fill(30, 13, 26, 6);
  fill(31, 12, 27, 5);
  for (let row = 32; row <= 36; row += 1) {
    fill(row, 11, 28, 5);
    fill(row, 12, 27, 1);
  }
  fill(37, 10, 29, 5);
  fill(38, 8, 31, 4);
  fill(39, 9, 30, 2);
  // Top edge highlight and inner screen glow.
  set(30, 13, 7);
  set(31, 12, 6);

  // `>` chevron.
  set(32, 14, 7);
  set(32, 15, 7);
  set(33, 16, 7);
  set(33, 17, 7);
  set(34, 18, 7);
  set(34, 19, 7);
  set(35, 16, 7);
  set(35, 17, 7);
  set(36, 14, 7);
  set(36, 15, 7);
  // `_` cursor.
  fill(35, 21, 24, 7);
  fill(36, 21, 24, 7);

  return Array.from(grid);
}
