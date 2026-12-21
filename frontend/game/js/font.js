// font.js - two bitmap fonts for in-world pixel text.
//
//   SMALL  3x5 caps-only (signs, year plates, board labels, hints).  drawText / drawTextCentered / textWidth
//   BODY   5x7 with lowercase + descenders (clue scrolls, captions, text boxes).  drawBody / bodyWidth / wrapBody
//   SCRIPT BODY sheared into ink handwriting (guest book, clipboard).            drawScript (measure with bodyWidth)
//
// Glyphs are rasterised once per colour into tiny canvases and blitted with drawImage.
// Unknown characters render as '?' (BODY) or blank (SMALL).

// ---------------------------------------------------------------- SMALL (3x5)
// Row-major bits, 5 rows tall: 15 bits = 3 wide, 25 bits = 5 wide (M, W).
const S = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '1000111011101011000110001', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010',
  8: '111101111101111', 9: '111101111001110',
  '-': '000000111000000', '.': '000000000000010', '!': '010010010000010', '?': '110001010000010',
  "'": '010010000000000', ':': '000010000010000', '>': '100010001010100', '<': '001010100010001',
  '/': '001001010100100', '&': '010101010101011', ' ': '000000000000000',
  '=': '000111000111000', '+': '000010111010000', '(': '010100100100010', ')': '010001001001010',
  ',': '000000000010100', '|': '010010010010010', '_': '000000000000111', '%': '101001010100101',
  '#': '101111101111101', '"': '101101000000000', '*': '000101010101000', '[': '110100100100110',
  ']': '011001001001011', '\\': '100100010001001', '@': '010101111100011', '^': '010101000000000', 'Æ': '111110111110111', 'Ø': '011101111101110', 'Å': '010000010101111',
};
export const GLYPH_H = 5;

// ---------------------------------------------------------------- BODY (5x7 + 2 descender rows)
// '#' = ink. 7 rows (cap height) plus optional rows 8-9 for descenders. Width varies per glyph.
const B = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['....', '....', '.##.', '...#', '.###', '#..#', '.###'],
  b: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '###.'],
  c: ['....', '....', '.###', '#...', '#...', '#...', '.###'],
  d: ['...#', '...#', '.###', '#..#', '#..#', '#..#', '.###'],
  e: ['....', '....', '.##.', '#..#', '####', '#...', '.###'],
  f: ['.##', '#..', '###', '#..', '#..', '#..', '#..'],
  g: ['....', '....', '.###', '#..#', '#..#', '#..#', '.###', '...#', '###.'],
  h: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  j: ['..#', '...', '..#', '..#', '..#', '..#', '..#', '#.#', '.#.'],
  k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  l: ['#.', '#.', '#.', '#.', '#.', '#.', '.#'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  p: ['....', '....', '###.', '#..#', '#..#', '#..#', '###.', '#...', '#...'],
  q: ['....', '....', '.###', '#..#', '#..#', '#..#', '.###', '...#', '...#'],
  r: ['...', '...', '#.#', '##.', '#..', '#..', '#..'],
  s: ['....', '....', '.###', '#...', '.##.', '...#', '###.'],
  t: ['.#.', '.#.', '###', '.#.', '.#.', '.#.', '..#'],
  u: ['....', '....', '#..#', '#..#', '#..#', '#..#', '.###'],
  v: ['.....', '.....', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['....', '....', '#..#', '#..#', '.##.', '#..#', '#..#'],
  y: ['....', '....', '#..#', '#..#', '#..#', '#..#', '.###', '...#', '.##.'],
  z: ['....', '....', '####', '...#', '.##.', '#...', '####'],
  0: ['.##.', '#..#', '#.##', '##.#', '#..#', '#..#', '.##.'],
  1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
  2: ['.##.', '#..#', '...#', '..#.', '.#..', '#...', '####'],
  3: ['###.', '...#', '...#', '.##.', '...#', '...#', '###.'],
  4: ['..#.', '.##.', '#.#.', '#.#.', '####', '..#.', '..#.'],
  5: ['####', '#...', '###.', '...#', '...#', '#..#', '.##.'],
  6: ['.##.', '#...', '#...', '###.', '#..#', '#..#', '.##.'],
  7: ['####', '...#', '..#.', '..#.', '.#..', '.#..', '.#..'],
  8: ['.##.', '#..#', '#..#', '.##.', '#..#', '#..#', '.##.'],
  9: ['.##.', '#..#', '#..#', '.###', '...#', '...#', '.##.'],
  ' ': ['...'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '..', '..', '.#', '.#', '#.'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  '?': ['.##.', '#..#', '...#', '..#.', '.#..', '....', '.#..'],
  "'": ['#', '#'],
  '"': ['#.#', '#.#'],
  ':': ['.', '.', '#', '.', '.', '.', '#'],
  ';': ['..', '..', '.#', '..', '..', '..', '.#', '#.'],
  '-': ['...', '...', '...', '###'],
  '+': ['...', '...', '.#.', '###', '.#.'],
  '=': ['...', '...', '###', '...', '###'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
  ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
  '/': ['...#', '..#.', '..#.', '.#..', '.#..', '#...', '#...'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
  '*': ['...', '#.#', '.#.', '#.#'],
  '<': ['...', '..#', '.#.', '#..', '.#.', '..#'],
  '>': ['...', '#..', '.#.', '..#', '.#.', '#..'],
  '_': ['....', '....', '....', '....', '....', '....', '....', '####'],
  '~': ['....', '....', '....', '.#.#', '#.#.'],
  '|': ['#', '#', '#', '#', '#', '#', '#'],
  '·': ['.', '.', '.', '#'],
  'æ': ['......', '......', '.##.#.', '...#.#', '.#####', '#..#..', '.##.##'],
  'ø': ['.....', '.....', '.###.', '#..##', '#.#.#', '##..#', '.###.'],
  'å': ['.##.', '....', '.##.', '...#', '.###', '#..#', '.###'],
  'Æ': ['.####', '#.#..', '#.#..', '#####', '#.#..', '#.#..', '#.###'],
  'Ø': ['.###.', '#..##', '#.#.#', '#.#.#', '#.#.#', '##..#', '.###.'],
  'Å': ['.###.', '.#.#.', '.###.', '#...#', '#####', '#...#', '#...#'],
  'é': ['..#.', '.#..', '.##.', '#..#', '####', '#...', '.###'],
  'ö': ['#..#', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  'ä': ['#..#', '....', '.##.', '...#', '.###', '#..#', '.###'],
  'ü': ['#..#', '....', '#..#', '#..#', '#..#', '#..#', '.###'],
};
// typographic characters that should render as their plain equivalent
const ALIAS = { '\u2013': '-', '\u2014': '-', '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u2026': '...', '\u00a0': ' ' };
export const BODY_CAP = 7;   // cap height in px
export const BODY_LINE = 10; // line advance incl. descenders + 1px gap

const normalize = (str) => String(str ?? '').replace(/[\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u00a0]/g, (c) => ALIAS[c]);

// ---------------------------------------------------------------- glyph cache
const cache = new Map(); // `${font}|${color}` -> Map(char -> canvas)

function glyphCanvas(font, ch, color) {
  const key = font + '|' + color;
  let m = cache.get(key);
  if (!m) { m = new Map(); cache.set(key, m); }
  let cv = m.get(ch);
  if (cv) return cv;
  let rows;
  if (font === 'small') {
    const bits = S[ch] || S[' '];
    const w = bits.length / GLYPH_H;
    rows = [];
    for (let r = 0; r < GLYPH_H; r++) rows.push(bits.slice(r * w, r * w + w).replace(/1/g, '#'));
  } else {
    rows = B[ch] || B['?'];
  }
  const w = rows[0].length;
  cv = document.createElement('canvas');
  cv.width = w;
  cv.height = Math.max(1, rows.length);
  const g = cv.getContext('2d');
  g.fillStyle = color;
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(x, y, 1, 1); });
  m.set(ch, cv);
  return cv;
}

// ---------------------------------------------------------------- SMALL api (unchanged signatures)
const smallW = (ch) => (S[ch] || S[' ']).length / GLYPH_H;

export function textWidth(str) {
  let w = 0;
  for (const ch of normalize(str).toUpperCase()) w += smallW(ch) + 1;
  return Math.max(0, w - 1);
}

// Draw `str` with its top-left at (x, y) in the given colour.
export function drawText(ctx, str, x, y, color) {
  let cx = Math.round(x);
  y = Math.round(y);
  for (const ch of normalize(str).toUpperCase()) {
    const w = smallW(ch);
    if (ch !== ' ') ctx.drawImage(glyphCanvas('small', S[ch] ? ch : ' ', color), cx, y);
    cx += w + 1;
  }
}

// Centered variant: centre of the text at cx.
export function drawTextCentered(ctx, str, cx, y, color) {
  drawText(ctx, str, Math.round(cx - textWidth(str) / 2), y, color);
}

// ---------------------------------------------------------------- BODY api
const bodyGlyph = (ch) => (B[ch] ? ch : '?');
const bodyW = (ch) => B[bodyGlyph(ch)][0].length;

export function bodyWidth(str, scale = 1) {
  let w = 0;
  for (const ch of normalize(str)) w += bodyW(ch) + 1;
  return Math.max(0, w - 1) * scale;
}

// Draw body text, top-left at (x,y). `scale` (integer) makes chunky headings.
export function drawBody(ctx, str, x, y, color, scale = 1) {
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  let cx = Math.round(x);
  y = Math.round(y);
  for (const ch of normalize(str)) {
    const g = bodyGlyph(ch);
    const w = B[g][0].length;
    if (ch !== ' ') {
      const cv = glyphCanvas('body', g, color);
      ctx.drawImage(cv, cx, y, cv.width * scale, cv.height * scale);
    }
    cx += (w + 1) * scale;
  }
  ctx.imageSmoothingEnabled = smooth;
}

// ---------------------------------------------------------------- SCRIPT (handwriting)
// The BODY font sheared into an italic with a slightly uneven baseline, so it reads like ink
// handwriting (guest book entries, the program clipboard). Same advance widths as BODY, so
// bodyWidth() / wrapBody() measure it too.
const scriptCache = new Map();
function scriptGlyph(ch, color) {
  const key = ch + '|' + color;
  let cv = scriptCache.get(key);
  if (cv) return cv;
  const src = glyphCanvas('body', ch, color);
  cv = document.createElement('canvas');
  cv.width = src.width + 3;
  cv.height = src.height;
  const g = cv.getContext('2d');
  // rows near the top lean right: shift = 2 for rows 0-2, 1 for rows 3-5, 0 below the baseline-ish
  for (let y = 0; y < src.height; y++) g.drawImage(src, 0, y, src.width, 1, y < 3 ? 2 : y < 6 ? 1 : 0, y, src.width, 1);
  scriptCache.set(key, cv);
  return cv;
}

export function drawScript(ctx, str, x, y, color) {
  let cx = Math.round(x);
  y = Math.round(y);
  let i = 0;
  for (const ch of normalize(str)) {
    const g = bodyGlyph(ch);
    if (ch !== ' ') ctx.drawImage(scriptGlyph(g, color), cx, y + ((i * 7 + cx) % 11 === 0 ? 1 : 0));
    cx += B[g][0].length + 1;
    i++;
  }
}

export function drawBodyCentered(ctx, str, cx, y, color, scale = 1) {
  drawBody(ctx, str, Math.round(cx - bodyWidth(str, scale) / 2), y, color, scale);
}

// Word-wrap to a pixel width. Honours '\n'. Very long words are broken.
export function wrapBody(str, maxW, scale = 1) {
  const out = [];
  for (const para of normalize(str).split('\n')) {
    const words = para.split(/ +/);
    let line = '';
    for (let word of words) {
      while (bodyWidth(word, scale) > maxW && word.length > 1) {
        // hard-break an over-long word
        let n = word.length - 1;
        while (n > 1 && bodyWidth(word.slice(0, n), scale) > maxW) n--;
        if (line) { out.push(line); line = ''; }
        out.push(word.slice(0, n));
        word = word.slice(n);
      }
      const test = line ? line + ' ' + word : word;
      if (bodyWidth(test, scale) <= maxW) line = test;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}
