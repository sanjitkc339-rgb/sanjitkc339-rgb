/**
 * Original 5×7 pixel font for the header name. Every glyph is a 7-row × 5-column
 * bitmap; lit cells become rounded squares on the header's contribution grid.
 */
const G = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

export const PIXEL_FONT = G;
export const PIXEL_COLS = 5;
export const PIXEL_ROWS = 7;

/**
 * Place text on a square grid.
 *
 * @param {string} text
 * @param {{x:number, y:number, tile:number, gap:number, maxWidth?:number, margins?:number}} options
 *   x/y is the top-left of the whole grid including a one-cell margin.
 * @returns {{cols:number, rows:number, pitch:number, tile:number, gap:number, x:number, y:number,
 *   width:number, height:number, cells:Array<{col:number,row:number,x:number,y:number}>,
 *   lit:Array<{col:number,row:number,x:number,y:number,shade:number,delay:number,letter:number}>}}
 */
export function layoutPixelName(text, options = {}) {
  const raw = String(text || '').toUpperCase();
  const letters = [...raw].filter((ch) => G[ch] && ch !== ' ');
  const glyphCols = letters.length * PIXEL_COLS + Math.max(0, letters.length - 1);
  const margin = options.margins ?? 1;
  const cols = glyphCols + margin * 2;
  const rows = PIXEL_ROWS + margin * 2;

  let pitch = options.pitch ?? (options.tile ?? 15) + (options.gap ?? 4);
  if (options.maxWidth && cols * pitch - (options.gap ?? 4) > options.maxWidth) {
    pitch = Math.floor((options.maxWidth + (options.gap ?? 4)) / cols);
  }
  pitch = Math.max(8, pitch);
  const gap = options.gap !== undefined && options.maxWidth === undefined ? options.gap : Math.max(2, Math.round(pitch * 0.21));
  const tile = Math.max(5, pitch - gap);
  const x = options.x ?? 0;
  const y = options.y ?? 0;
  const width = cols * pitch - gap;
  const height = rows * pitch - gap;

  const cells = [];
  const lit = [];
  let cursor = margin;
  let shadeIndex = 0;
  letters.forEach((letter, letterIndex) => {
    const glyph = G[letter];
    for (let row = 0; row < PIXEL_ROWS; row += 1) {
      const line = glyph[row];
      for (let col = 0; col < PIXEL_COLS; col += 1) {
        if (line[col] !== '#') continue;
        const gridCol = cursor + col;
        const gridRow = margin + row;
        const cell = {
          col: gridCol,
          row: gridRow,
          x: x + gridCol * pitch,
          y: y + gridRow * pitch,
          tile,
          shade: shadeIndex % 10 === 7 ? 1 : shadeIndex % 10 === 8 ? 2 : 0,
          delay: glyphCols > 1 ? 0.84 * ((gridCol - margin) / (glyphCols - 1)) + 0.16 * (row / (PIXEL_ROWS - 1)) : 0,
          letter: letterIndex,
        };
        lit.push(cell);
        shadeIndex += 1;
      }
    }
    cursor += PIXEL_COLS + 1;
  });

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      cells.push({ col, row, x: x + col * pitch, y: y + row * pitch, tile });
    }
  }

  return { cols, rows, pitch, tile, gap, x, y, width, height, cells, lit, margin };
}
