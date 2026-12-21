// decor.js - non-interactive room furniture, drawn procedurally.
//
// FLOOR decor (solid tiles, depth-sorted with the player so you can walk behind tall things):
//   P plant   B bookshelf   T table (neighbouring T's join)   c chair   L floor lamp
//   K crates  R dumbbell rack   Q squat rack   = bench   o weight plates   S server rack   I pillar
//   | partition (joins 4 ways)   U kitchen counter (joins)   O stove   F fridge   C sofa (joins)
//   V vase of roses on a little plinth   Y small round table with a lit candle (glows)
// WALL decor (painted onto back-wall tiles):
//   w window  t torch   f banner   m mirror (joins)   k clock   h chalkboard (joins)   s shelf   a painting
//   p poster   b pegboard with tools (joins)   l fairy lights (joins)
//
// buildFloorDecor() returns a sprite { img, ox, oy, glow?, leds? } drawn with its bottom on the tile bottom.
// paintWallDecor() paints straight into the room background and may return animated bits (torch, clock).

import { TILE, rect, line, rng, disc, makeCanvas } from './draw.js';
import { drawTextCentered, textWidth } from './font.js';

const OUT = '#1a1018';

function sprite(w, h) {
  const img = makeCanvas(w, h);
  return { img, g: img.getContext('2d') };
}

// soft contact shadow at the bottom of a sprite
function shadow(g, x, y, w) {
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(x + 1, y, w - 2, 2);
  g.fillRect(x, y + 1, w, 1);
}

// ---------------------------------------------------------------- floor decor

function plant(seed) {
  const { img, g } = sprite(16, 22);
  shadow(g, 3, 19, 10);
  const leaf = '#3e8a3e', hi = '#5fb85a', dk = '#2f6e33';
  // fronds fanning out of the pot
  const fr = [[8, 1], [3, 4], [13, 4], [1, 9], [15, 9], [5, 2], [11, 2]];
  for (const [tx, ty] of fr) { line(g, 7, 13, tx, ty, dk); line(g, 8, 13, tx + (tx > 8 ? 0 : 1), ty + 1, leaf); }
  for (const [tx, ty] of fr) { rect(g, tx - 1, ty, 2, 2, leaf); g.fillStyle = hi; g.fillRect(tx, ty, 1, 1); }
  rect(g, 6, 3, 4, 9, leaf);
  rect(g, 7, 4, 1, 6, hi);
  rect(g, 4, 6, 2, 5, leaf);
  rect(g, 10, 6, 2, 5, leaf);
  // pot
  rect(g, 4, 14, 8, 6, '#b5562c');
  rect(g, 3, 13, 10, 2, '#cf6a38');
  rect(g, 10, 15, 2, 5, '#93451f');
  rect(g, 4, 19, 8, 1, '#7a3a18');
  return { img, ox: 0 };
}

const BOOKS = ['#8e2a2a', '#2f5d8a', '#3e8a3e', '#d9a62e', '#5a3a8a', '#c0c6cf', '#b5562c', '#2a7a6a'];
function books(g, x, y, w, maxH, r) {
  let bx = x;
  while (bx < x + w - 1) {
    const bw = r() < 0.3 ? 3 : 2;
    if (bx + bw > x + w) break;
    const bh = maxH - Math.floor(r() * 3);
    const c = BOOKS[Math.floor(r() * BOOKS.length)];
    if (r() < 0.12 && bx + 4 < x + w) { // a leaning book
      line(g, bx, y + maxH - 1, bx + 3, y + maxH - bh + 1, c);
      line(g, bx + 1, y + maxH - 1, bx + 4, y + maxH - bh + 1, c);
      bx += 5; continue;
    }
    rect(g, bx, y + maxH - bh, bw, bh, c);
    rect(g, bx, y + maxH - bh, bw, 1, 'rgba(255,255,255,0.25)');
    if (bw === 3) rect(g, bx + 1, y + maxH - bh + 2, 1, 1, '#f0e6c8');
    bx += bw;
  }
}

function bookshelf(seed) {
  const { img, g } = sprite(16, 32);
  const r = rng(seed);
  rect(g, 0, 0, 16, 32, '#4a2c1a');
  rect(g, 2, 2, 12, 28, '#2c1a0e');
  rect(g, 0, 0, 16, 2, '#6e4524');
  rect(g, 0, 0, 16, 1, '#8a5a34');
  for (const sy of [10, 19, 28]) { rect(g, 1, sy, 14, 2, '#6e4524'); rect(g, 1, sy, 14, 1, '#8a5a34'); }
  books(g, 2, 3, 12, 7, r);
  books(g, 2, 12, 12, 7, r);
  books(g, 2, 21, 12, 7, r);
  rect(g, 0, 30, 16, 2, '#3a2314');
  return { img, ox: 0 };
}

const TABLE_COL = {
  wood: ['#8a5a34', '#a8743f', '#6e4524', '#4a2c1a'],
  white: ['#e6e9ee', '#ffffff', '#b8bcc6', '#6c727c'],
  steel: ['#8c939e', '#b8bcc6', '#5b606b', '#3c4048'],
};
function table(seed, n, theme) {
  const [top, hi, apron, leg] = TABLE_COL[theme.table] || TABLE_COL[theme.frame === 'white' ? 'white' : theme.floor === 'rubber' || theme.floor === 'grate' ? 'steel' : 'wood'];
  const { img, g } = sprite(16, 18);
  const x0 = n.l ? 0 : 1, x1 = n.r ? 16 : 15;
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(x0 + 1, 16, x1 - x0 - 2, 2);
  rect(g, x0, 4, x1 - x0, 6, top);
  rect(g, x0, 4, x1 - x0, 1, hi);
  rect(g, x0, 10, x1 - x0, 3, apron);
  rect(g, x0, 13, x1 - x0, 1, leg);
  if (!n.l) { rect(g, 2, 13, 2, 4, leg); rect(g, 0, 4, 1, 9, leg); }
  if (!n.r) { rect(g, 12, 13, 2, 4, leg); rect(g, 15, 4, 1, 9, leg); }
  return { img, ox: 0, oy: 0, tableTop: 4 };
}

function chair(seed, n, theme) {
  const { img, g } = sprite(16, 18);
  shadow(g, 3, 16, 10);
  const w = '#5e3c20', hi = '#8a5a34', dk = '#2c1a0e';
  const [cush, cushHi] = (theme.c.banner || ['#8e2a2a', '#d9a62e']);
  rect(g, 2, 9, 12, 5, dk);    // seat frame
  rect(g, 3, 9, 10, 3, cush);  // cushion
  rect(g, 3, 9, 10, 1, cushHi);
  rect(g, 3, 14, 2, 3, dk);    // legs
  rect(g, 11, 14, 2, 3, dk);
  rect(g, 3, 0, 2, 10, dk);    // back posts
  rect(g, 11, 0, 2, 10, dk);
  rect(g, 3, 0, 10, 4, w);     // back rest (we see it from behind)
  rect(g, 3, 0, 10, 1, hi);
  rect(g, 4, 1, 8, 1, '#1a1018');
  return { img, ox: 0 };
}

function lamp() {
  const { img, g } = sprite(16, 32);
  shadow(g, 4, 30, 8);
  rect(g, 4, 28, 8, 2, '#3a2a1c');
  rect(g, 5, 27, 6, 1, '#5e3c20');
  rect(g, 7, 9, 2, 19, '#b8862a');
  rect(g, 7, 9, 1, 19, '#f0b429');
  // shade: trapezoid
  for (let i = 0; i < 9; i++) rect(g, 4 - (i >> 2), i, 8 + 2 * (i >> 2), 1, i < 1 ? '#fff6d8' : '#f2e2b0');
  rect(g, 2, 8, 12, 1, '#d9c490');
  rect(g, 4, 9, 8, 1, '#fff2b0');
  return { img, ox: 0, glow: { x: 8, y: 7, r: 14, c: 'rgba(255,210,120,0.06)' } };
}

function crates(seed) {
  const r = rng(seed);
  const { img, g } = sprite(16, 26);
  const box = (x, y, s) => {
    rect(g, x, y, s, s, '#4a2c1a');
    rect(g, x + 1, y + 1, s - 2, s - 2, '#8a5a2e');
    for (let yy = y + 4; yy < y + s - 1; yy += 4) rect(g, x + 1, yy, s - 2, 1, '#6e4524');
    line(g, x + 1, y + 1, x + s - 2, y + s - 2, '#6e4524');
    rect(g, x + 1, y + 1, s - 2, 1, '#a8743f');
  };
  shadow(g, 1, 24, 14);
  box(1, 11, 14);
  if (r() < 0.6) box(3, 1, 10);
  return { img, ox: 0 };
}

function dumbbellRack() {
  const { img, g } = sprite(16, 22);
  shadow(g, 0, 20, 16);
  const fr = '#3c4048', frHi = '#5b606b';
  rect(g, 0, 4, 2, 17, fr); rect(g, 14, 4, 2, 17, fr);
  for (const sy of [7, 15]) { rect(g, 0, sy, 16, 2, fr); rect(g, 0, sy, 16, 1, frHi); }
  const db = (x, y, s) => {
    rect(g, x, y - s, 2, s, OUT); rect(g, x + 5, y - s, 2, s, OUT);
    rect(g, x + 2, y - s / 2 - 1, 3, 1, '#c9ced8');
    rect(g, x, y - s, 2, 1, '#43464f'); rect(g, x + 5, y - s, 2, 1, '#43464f');
  };
  db(1, 7, 4); db(8, 7, 5); db(1, 15, 5); db(8, 15, 6);
  return { img, ox: 0 };
}

function squatRack() {
  const { img, g } = sprite(24, 36);
  shadow(g, 2, 34, 20);
  const fr = '#3c4048', hi = '#5b606b';
  rect(g, 5, 0, 3, 34, fr); rect(g, 16, 0, 3, 34, fr);
  rect(g, 5, 0, 1, 34, hi); rect(g, 16, 0, 1, 34, hi);
  rect(g, 5, 0, 14, 2, fr);
  for (let y = 4; y < 32; y += 3) { g.fillStyle = '#24242a'; g.fillRect(6, y, 1, 1); g.fillRect(17, y, 1, 1); }
  rect(g, 3, 32, 18, 2, fr);
  // barbell on the J-hooks with red + blue plates
  rect(g, 0, 12, 24, 1, '#c9ced8');
  rect(g, 4, 11, 2, 3, '#24242a'); rect(g, 18, 11, 2, 3, '#24242a');
  for (const [x, c] of [[0, '#b3262a'], [2, '#2f5d8a'], [21, '#2f5d8a'], [23, '#b3262a']]) {
    rect(g, x, 6, 1, 13, c);
  }
  rect(g, 1, 8, 1, 9, OUT); rect(g, 22, 8, 1, 9, OUT);
  return { img, ox: -4 };
}

function bench() {
  const { img, g } = sprite(16, 14);
  shadow(g, 1, 12, 14);
  rect(g, 3, 8, 2, 5, '#5b606b'); rect(g, 11, 8, 2, 5, '#5b606b');
  rect(g, 1, 12, 6, 1, '#3c4048'); rect(g, 9, 12, 6, 1, '#3c4048');
  rect(g, 0, 4, 16, 4, '#1d1e22');
  rect(g, 0, 4, 16, 1, '#3a3a44');
  rect(g, 0, 8, 16, 1, '#b3262a');
  return { img, ox: 0 };
}

function plates() {
  const { img, g } = sprite(16, 14);
  shadow(g, 1, 12, 14);
  const cols = [['#b3262a', '#d04040'], ['#2f5d8a', '#4a7ab0'], ['#e0b020', '#f0d060'], ['#3e8a3e', '#5fb85a']];
  cols.forEach(([c, h], i) => {
    const y = 10 - i * 3;
    rect(g, 2, y, 12, 3, c);
    rect(g, 1, y + 1, 14, 1, c);
    rect(g, 3, y, 10, 1, h);
  });
  rect(g, 7, 0, 2, 2, '#c9ced8');
  return { img, ox: 0 };
}

function serverRack(seed) {
  const { img, g } = sprite(16, 32);
  shadow(g, 0, 30, 16);
  rect(g, 0, 0, 16, 31, '#1d1e22');
  rect(g, 1, 1, 14, 29, '#30343b');
  rect(g, 0, 0, 16, 1, '#5b606b');
  const leds = [];
  for (let y = 3; y < 28; y += 4) {
    rect(g, 2, y, 12, 3, '#24242a');
    rect(g, 2, y, 12, 1, '#3c4048');
    for (let x = 6; x < 13; x += 2) rect(g, x, y + 2, 1, 1, '#43464f');
    leds.push({ x: 3, y: y + 1 }, { x: 5, y: y + 1 });
  }
  return { img, ox: 0, leds, seed };
}

function pillar(seed, theme) {
  const [c0, c1, c2] = theme.floor === 'marble' ? ['#e8e0cc', '#d6ccb4', '#b8ae98'] : ['#8c879c', '#757090', '#5b5670'];
  const { img, g } = sprite(16, 40);
  shadow(g, 1, 38, 14);
  rect(g, 0, 0, 16, 4, c1); rect(g, 0, 0, 16, 1, c0); rect(g, 1, 4, 14, 1, c2);
  rect(g, 3, 5, 10, 30, c0);
  for (const x of [5, 8, 11]) rect(g, x, 5, 1, 30, c1);
  rect(g, 12, 5, 1, 30, c2);
  rect(g, 1, 35, 14, 3, c1); rect(g, 1, 35, 14, 1, c0);
  return { img, ox: 0 };
}

// | partition: a low divider wall between zones. Joins with neighbouring | in all 4 directions.
function partition(seed, n, theme) {
  const { img, g } = sprite(16, 26);
  const [face, cap, dk] = theme.c.base;
  const horiz = n.l || n.r, vert = n.u || n.d;
  if (horiz || !vert) {
    const x0 = n.l ? 0 : 3, x1 = n.r ? 16 : 13;
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, 24, x1 - x0, 2);
    rect(g, x0, 8, x1 - x0, 16, face); rect(g, x0, 8, x1 - x0, 1, cap);
    rect(g, x0, 23, x1 - x0, 1, dk);
    rect(g, x0, 5, x1 - x0, 3, cap); rect(g, x0, 5, x1 - x0, 1, '#ffffff22');
    for (let x = x0 + 4; x < x1; x += 8) rect(g, x, 10, 1, 12, dk);
    if (!n.l) rect(g, x0, 5, 1, 19, dk);
    if (!n.r) rect(g, x1 - 1, 5, 1, 19, dk);
  }
  if (vert && !horiz) {
    // seen from above: a narrow cap running up the tile, front face only at the bottom end
    const top = n.u ? 0 : 5;
    rect(g, 5, top, 6, (n.d ? 26 : 13) - top, cap);
    rect(g, 5, top, 1, (n.d ? 26 : 13) - top, '#ffffff22');
    rect(g, 10, top, 1, (n.d ? 26 : 13) - top, dk);
    if (!n.d) { rect(g, 5, 13, 6, 11, face); rect(g, 5, 23, 6, 1, dk); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(4, 24, 8, 2); }
  }
  return { img, ox: 0 };
}

// U kitchen counter: cabinets + worktop, joins left/right; the odd cutting board or jar on top.
function counter(seed, n) {
  const r = rng(seed);
  const { img, g } = sprite(16, 22);
  const x0 = n.l ? 0 : 1, x1 = n.r ? 16 : 15;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, 20, x1 - x0, 2);
  rect(g, x0, 8, x1 - x0, 12, '#e8e0cc');            // cabinet fronts
  rect(g, x0, 19, x1 - x0, 1, '#9a907a');
  rect(g, 8, 9, 1, 10, '#b8ae98');                    // door seam
  rect(g, 6, 12, 1, 2, '#6c727c'); rect(g, 10, 12, 1, 2, '#6c727c'); // handles
  rect(g, x0, 4, x1 - x0, 4, '#8a5a34');              // wooden worktop
  rect(g, x0, 4, x1 - x0, 1, '#c98f52'); rect(g, x0, 7, x1 - x0, 1, '#5e3c20');
  const item = r();
  if (item < 0.3) { rect(g, 3, 1, 8, 3, '#c98f52'); rect(g, 3, 1, 8, 1, '#e0b070'); }            // cutting board
  else if (item < 0.55) { rect(g, 5, -0, 4, 4, '#a8d0e0'); rect(g, 5, 0, 4, 1, '#e8423a'); }   // jar
  else if (item < 0.7) { rect(g, 4, 1, 3, 3, '#f0b429'); rect(g, 8, 2, 3, 2, '#e0682a'); }      // fruit
  return { img, ox: 0 };
}

// O stove + oven with a pot on top.
function stove() {
  const { img, g } = sprite(16, 24);
  shadow(g, 1, 22, 14);
  rect(g, 1, 8, 14, 14, '#e6e9ee'); rect(g, 1, 8, 14, 1, '#ffffff'); rect(g, 1, 21, 14, 1, '#8c939e');
  rect(g, 3, 13, 10, 6, '#24242a'); rect(g, 4, 14, 8, 1, '#5b606b'); rect(g, 5, 15, 6, 3, '#e0682a44'); // oven window
  for (const x of [3, 6, 9, 12]) rect(g, x, 10, 1, 1, '#1a1018');                                       // knobs
  rect(g, 1, 6, 14, 2, '#24242a');                                                                       // hob
  rect(g, 3, 2, 7, 5, '#8c939e'); rect(g, 3, 2, 7, 1, '#c9ced8'); rect(g, 2, 3, 1, 1, '#5b606b'); rect(g, 10, 3, 2, 1, '#5b606b'); // pot
  return { img, ox: 0 };
}

// F tall fridge with magnets.
function fridge(seed) {
  const r = rng(seed);
  const { img, g } = sprite(16, 32);
  shadow(g, 1, 30, 14);
  rect(g, 1, 0, 14, 30, '#d6dae0'); rect(g, 2, 1, 12, 28, '#eef0f4'); rect(g, 1, 0, 14, 1, '#ffffff');
  rect(g, 2, 10, 12, 1, '#b8bcc6');                                  // freezer split
  rect(g, 12, 3, 1, 5, '#8c939e'); rect(g, 12, 13, 1, 8, '#8c939e'); // handles
  for (let i = 0; i < 4; i++) rect(g, 3 + Math.floor(r() * 7), 12 + Math.floor(r() * 14), 2, 2, BOOKS[Math.floor(r() * BOOKS.length)]);
  rect(g, 4, 14, 5, 6, '#fbf7ec'); rect(g, 5, 16, 3, 1, '#8c939e'); rect(g, 5, 18, 2, 1, '#8c939e'); // a note
  return { img, ox: 0 };
}

// C sofa facing the viewer, joins left/right into a long couch.
function sofa(seed, n) {
  const { img, g } = sprite(16, 20);
  const fab = '#3a6a8a', hi = '#5a8aaa', lo = '#2a4a66';
  const x0 = n.l ? 0 : 1, x1 = n.r ? 16 : 15;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, 18, x1 - x0, 2);
  rect(g, x0, 2, x1 - x0, 8, lo); rect(g, x0, 2, x1 - x0, 1, hi);     // backrest
  rect(g, x0, 10, x1 - x0, 6, fab); rect(g, x0, 10, x1 - x0, 1, hi);  // seat
  if (!n.r || n.l) rect(g, 8, 10, 1, 6, lo);                          // cushion seam
  rect(g, x0, 16, x1 - x0, 2, lo);
  if (!n.l) { rect(g, 0, 6, 3, 12, fab); rect(g, 0, 6, 3, 1, hi); }   // arms
  if (!n.r) { rect(g, 13, 6, 3, 12, fab); rect(g, 13, 6, 3, 1, hi); }
  if ((seed & 3) === 0) { rect(g, 4, 6, 5, 5, '#d9a62e'); rect(g, 4, 6, 5, 1, '#f0d060'); } // a cushion
  return { img, ox: 0 };
}


// V roses in a glass vase on a little white plinth.
function vase(seed) {
  const r = rng(seed);
  const { img, g } = sprite(16, 28);
  shadow(g, 3, 26, 10);
  rect(g, 4, 16, 8, 10, '#e8dcc8'); rect(g, 4, 16, 8, 1, '#ffffff'); rect(g, 11, 17, 1, 9, '#c9bca4'); // plinth
  rect(g, 3, 15, 10, 2, '#f4ecdc');
  rect(g, 6, 9, 4, 6, '#bfe0e8'); rect(g, 6, 9, 1, 6, '#e6f4f8'); rect(g, 6, 12, 4, 3, '#9cc8a8');   // glass + water
  for (const x of [5, 7, 8, 10]) rect(g, x, 4 + (x % 3), 1, 6, '#3e8a3e');                            // stems
  for (let i = 0; i < 5; i++) {
    const fx = 3 + Math.floor(r() * 9), fy = 1 + Math.floor(r() * 5);
    rect(g, fx, fy, 3, 3, i % 2 ? '#c8304a' : '#e8506a'); rect(g, fx + 1, fy, 1, 1, '#ff9aa8');
  }
  rect(g, 3, 8, 2, 1, '#5fb85a'); rect(g, 11, 7, 2, 1, '#5fb85a');                                    // leaves
  return { img, ox: 0 };
}

// Y little round table with a lit candle in a holder.
function candleTable() {
  const { img, g } = sprite(16, 24);
  shadow(g, 2, 22, 12);
  rect(g, 7, 12, 2, 10, '#6e4524'); rect(g, 4, 21, 8, 1, '#5e3c20');
  rect(g, 1, 9, 14, 3, '#8a5a34'); rect(g, 1, 9, 14, 1, '#c98f52'); rect(g, 2, 12, 12, 1, '#5e3c20');
  rect(g, 6, 7, 4, 2, '#f0b429'); rect(g, 7, 2, 2, 5, '#fbf7ec'); rect(g, 7, 2, 1, 5, '#ffffff');      // holder + candle
  rect(g, 7, 0, 2, 2, '#f0b429'); rect(g, 8, 0, 1, 1, '#fff2b0');                                     // flame
  return { img, ox: 0, glow: { x: 8, y: 1, r: 12, c: 'rgba(255,190,110,0.09)' } };
}

const FLOOR_BUILDERS = { V: vase, Y: candleTable, '|': partition, U: counter, O: stove, F: fridge, C: sofa, P: plant, B: bookshelf, T: table, c: chair, L: lamp, K: crates, R: dumbbellRack, Q: squatRack, '=': bench, o: plates, S: serverRack, I: pillar };
export const FLOOR_DECOR_CHARS = Object.keys(FLOOR_BUILDERS);

export function buildFloorDecor(ch, seed, n, theme) {
  const b = FLOOR_BUILDERS[ch];
  return b ? { oy: 0, ...b(seed, n, theme) } : null;
}

// Animated bits of floor decor (server LEDs, lamp glow). x,y = sprite top-left in world px.
export function drawDecorFx(ctx, d, x, y, t) {
  if (d.leds) {
    d.leds.forEach((l, i) => {
      const on = Math.sin(t * (3 + ((i * 7 + d.seed) % 5)) + i * 1.7) > -0.2;
      ctx.fillStyle = on ? (i % 2 ? '#f0b429' : '#5fe07a') : '#24242a';
      ctx.fillRect(x + l.x, y + l.y, 1, 1);
    });
  }
}

// ---------------------------------------------------------------- wall decor
// (x, y) = top-left of the first tile, w = number of joined tiles (for m / h).

function windowDecor(ctx, x, y) {
  const fx = x + 2, fy = y + 1, fw = 12, fh = 13;
  rect(ctx, fx - 1, fy - 1, fw + 2, fh + 2, '#4a2c1a');
  rect(ctx, fx, fy, fw, fh, '#e8e0cc');
  // sky gradient + cloud
  const sky = ['#7cb6e6', '#8fc4ec', '#a6d2f0', '#bfe0f5', '#d4ebf8'];
  for (let i = 0; i < fh - 2; i++) rect(ctx, fx + 1, fy + 1 + i, fw - 2, 1, sky[Math.min(4, i >> 1)]);
  rect(ctx, fx + 3, fy + 4, 4, 1, '#ffffff'); rect(ctx, fx + 2, fy + 5, 6, 1, '#ffffff');
  rect(ctx, fx + 1, fy + fh - 4, fw - 2, 3, '#6aa86a'); // distant hills
  rect(ctx, fx + 5, fy + fh - 5, 4, 1, '#6aa86a');
  rect(ctx, fx + fw / 2, fy, 1, fh, '#e8e0cc');
  rect(ctx, fx, fy + 6, fw, 1, '#e8e0cc');
  rect(ctx, fx - 2, fy + fh, fw + 4, 2, '#8a5a34');
  rect(ctx, fx - 2, fy + fh, fw + 4, 1, '#a8743f');
}

function torchDecor(ctx, x, y) {
  const tx = x + 6;
  rect(ctx, tx, y + 8, 4, 6, '#3a2a1c');
  rect(ctx, tx + 1, y + 14, 2, 3, '#24242a');
  rect(ctx, tx - 1, y + 6, 6, 2, '#24242a');
  return { torch: { x: x + 8, y: y + 6 } };
}

function bannerDecor(ctx, x, y, th) {
  const [c0, c1] = th.c.banner || th.c.rug;
  const bx = x + 4, by = y - 6;
  rect(ctx, bx - 1, by, 10, 2, '#4a2c1a');
  rect(ctx, bx, by + 2, 8, 20, c0);
  rect(ctx, bx, by + 2, 1, 20, c1);
  rect(ctx, bx + 7, by + 2, 1, 20, c1);
  rect(ctx, bx + 3, by + 8, 2, 6, c1);
  rect(ctx, bx + 2, by + 10, 4, 2, c1);
  rect(ctx, bx, by + 22, 3, 2, c0);
  rect(ctx, bx + 5, by + 22, 3, 2, c0);
}

function mirrorDecor(ctx, x, y, w) {
  const mx = x + 1, my = y - 4, mw = w * TILE - 2, mh = 18;
  rect(ctx, mx, my, mw, mh, '#8c939e');
  rect(ctx, mx + 1, my + 1, mw - 2, mh - 2, '#a9bccb');
  rect(ctx, mx + 1, my + 1, mw - 2, 1, '#c9ced8');
  for (let i = 0; i < mw; i += 9) { line(ctx, mx + 2 + i, my + mh - 3, mx + 8 + i, my + 3, '#d8e6ef'); }
  rect(ctx, mx + 1, my + mh - 4, mw - 2, 3, '#93a8b8'); // reflected floor
}

function clockDecor(ctx, x, y) {
  disc(ctx, x + 8, y + 7, 6, 6, '#4a2c1a');
  disc(ctx, x + 8, y + 7, 5, 5, '#f4ecd8');
  for (const [dx, dy] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) rect(ctx, x + 8 + dx, y + 7 + dy, 1, 1, '#4a2c1a');
  return { clock: { x: x + 8, y: y + 7 } };
}

function chalkboardDecor(ctx, x, y, w, th, r) {
  const bx = x + 1, by = y - 5, bw = w * TILE - 2, bh = 22;
  rect(ctx, bx, by, bw, bh, '#6e4524');
  rect(ctx, bx + 2, by + 2, bw - 4, bh - 4, '#2f5d3a');
  rect(ctx, bx + 2, by + bh - 1, bw - 4, 2, '#8a5a34');
  rect(ctx, bx + 8, by + bh - 2, 4, 1, '#ffffff');
  // chalk scribbles: formulas + a little curve
  const notes = ['E[X] = SUM X P(X)', 'Y = BX + E', 'P(A|B)', 'R2 = 0.97', 'H0: MU = 0'];
  const chalk = '#e8eee0';
  let tx = bx + 5;
  const ty = by + 4;
  // only write a note where it fits inside the green (half-width slots on row 2)
  const note = (t, cx, row, room) => { if (textWidth(t) <= room) drawTextCentered(ctx, t, cx, ty + row * 7, chalk); };
  if (bw > 40) note(textWidth(notes[0]) <= bw - 8 ? notes[0] : notes[3], bx + bw / 2, 0, bw - 8);
  if (bw > 60) {
    note(notes[1], bx + bw * 0.25, 1, bw / 2 - 6);
    note(notes[2], bx + bw * 0.75, 1, bw / 2 - 6);
  } else note(notes[2], bx + bw / 2, 1, bw - 8);
  if (bw <= 40) line(ctx, tx, by + bh - 5, tx + 8, by + 8, chalk);
  else if (bw > 90) {
    // a little bell curve in the corner
    const cx = bx + bw - 16, base = by + bh - 4;
    rect(ctx, cx - 9, base, 19, 1, chalk);
    for (let i = -8; i <= 8; i++) ctx.fillRect(cx + i, base - 1 - Math.round(5 * Math.exp(-(i * i) / 12)), 1, 1);
  }
}

function shelfDecor(ctx, x, y, th, r) {
  rect(ctx, x + 1, y + 10, 14, 2, '#6e4524');
  rect(ctx, x + 1, y + 10, 14, 1, '#8a5a34');
  rect(ctx, x + 3, y + 12, 1, 2, '#4a2c1a'); rect(ctx, x + 12, y + 12, 1, 2, '#4a2c1a');
  let bx = x + 2;
  for (let i = 0; i < 3; i++) {
    const c = BOOKS[Math.floor(r() * BOOKS.length)];
    const h = 5 + Math.floor(r() * 3);
    rect(ctx, bx, y + 10 - h, 2, h, c);
    bx += 2;
  }
  // tiny cup
  rect(ctx, x + 10, y + 5, 4, 3, '#f0b429');
  rect(ctx, x + 11, y + 8, 2, 1, '#c48a1a');
  rect(ctx, x + 10, y + 9, 4, 1, '#c48a1a');
}

function paintingDecor(ctx, x, y, r) {
  const fx = x + 1, fy = y + 1, fw = 14, fh = 11;
  rect(ctx, fx, fy, fw, fh, '#b8862a');
  rect(ctx, fx, fy, fw, 1, '#f0b429');
  rect(ctx, fx + 2, fy + 2, fw - 4, fh - 4, '#8fc4ec');
  rect(ctx, fx + 2, fy + 6, fw - 4, 3, '#4a7a4a');
  rect(ctx, fx + 5, fy + 4, 3, 2, '#5b5670');
  rect(ctx, fx + 4, fy + 5, 5, 1, '#5b5670');
  rect(ctx, fx + 9, fy + 3, 2, 2, '#f0d060');
}

// p: a poster (motivational / retro), colour picked from the seed
// Words stay at two/three glyphs so they fit the 14px sheet.
const POSTERS = [['#b3262a', 'PR'], ['#2f5d8a', 'AI'], ['#3e8a3e', '99'], ['#e0b020', 'GG'], ['#5a3a8a', 'XP']];
function posterDecor(ctx, x, y, r) {
  const [c, word] = POSTERS[Math.floor(r() * POSTERS.length)];
  const fx = x + 1, fy = y - 1, fw = 14, fh = 16;
  rect(ctx, fx + 1, fy + 1, fw, fh, 'rgba(0,0,0,0.25)');
  rect(ctx, fx, fy, fw, fh, '#fbf7ec');
  rect(ctx, fx + 1, fy + 1, fw - 2, 8, c);
  disc(ctx, fx + 7, fy + 5, 2, 2, '#fbf7ec');
  drawTextCentered(ctx, word, fx + fw / 2, fy + 10, OUT);
  rect(ctx, fx + 6, fy, 2, 1, '#c83a3a');
}

// b: pegboard with tools (joins side by side)
function pegboardDecor(ctx, x, y, w, r) {
  const bx = x + 1, by = y - 3, bw = w * TILE - 2, bh = 18;
  rect(ctx, bx, by, bw, bh, '#5e3c20');
  rect(ctx, bx + 1, by + 1, bw - 2, bh - 2, '#c9a070');
  for (let yy = by + 3; yy < by + bh - 1; yy += 3) for (let xx = bx + 3; xx < bx + bw - 1; xx += 3) rect(ctx, xx, yy, 1, 1, '#8a6a44');
  let tx = bx + 3;
  while (tx < bx + bw - 7) {
    const k = Math.floor(r() * 4);
    if (k === 0) { rect(ctx, tx + 1, by + 3, 1, 10, '#6e4524'); rect(ctx, tx, by + 3, 4, 3, '#5b606b'); }            // hammer
    else if (k === 1) { rect(ctx, tx + 1, by + 5, 1, 9, '#8c939e'); rect(ctx, tx, by + 3, 3, 2, '#8c939e'); rect(ctx, tx + 1, by + 3, 1, 1, '#c9a070'); } // wrench
    else if (k === 2) { rect(ctx, tx, by + 3, 3, 4, '#d03030'); rect(ctx, tx + 1, by + 7, 1, 6, '#c9ced8'); }      // screwdriver
    else { line(ctx, tx, by + 12, tx + 3, by + 4, '#8c939e'); rect(ctx, tx + 2, by + 3, 3, 2, '#e0b020'); }         // saw-ish
    tx += 6;
  }
}

const WALL_JOIN = new Set(['m', 'h', 'b', 'l']);

// l: string of fairy lights sagging between nails (joins side by side into one long string)
function fairyLightsDecor(ctx, x, y, w) {
  const x0 = x + 1, x1 = x + w * TILE - 1, y0 = y + 2;
  const cols = ['#ffd27a', '#ff9aa8', '#fff2b0', '#bfeaff'];
  let i = 0;
  for (let xx = x0; xx < x1; xx++) {
    const k = (xx - x0) / Math.max(1, x1 - x0);
    const sag = Math.round(Math.sin(k * Math.PI * Math.max(1, w / 2)) ** 2 * 4);
    ctx.fillStyle = '#3a3028'; ctx.fillRect(xx, y0 + sag, 1, 1);
    if ((xx - x0) % 5 === 2) {
      const c = cols[i++ % cols.length];
      ctx.fillStyle = 'rgba(255,220,160,0.18)'; ctx.fillRect(xx - 1, y0 + sag, 3, 4);
      ctx.fillStyle = c; ctx.fillRect(xx, y0 + sag + 1, 1, 2);
    }
  }
  ctx.fillStyle = '#5e3c20'; ctx.fillRect(x0, y0 - 1, 1, 2); ctx.fillRect(x1 - 1, y0 - 1, 1, 2);
}

export const WALL_DECOR_CHARS = ['w', 't', 'f', 'm', 'k', 'h', 's', 'a', 'p', 'b', 'l'];
export const wallDecorJoins = (ch) => WALL_JOIN.has(ch);

export function paintWallDecor(ctx, ch, x, y, w, th, seed) {
  const r = rng(seed);
  switch (ch) {
    case 'w': windowDecor(ctx, x, y); return { window: { x, y } };
    case 't': return torchDecor(ctx, x, y);
    case 'f': bannerDecor(ctx, x, y, th); return null;
    case 'm': mirrorDecor(ctx, x, y, w); return null;
    case 'k': return clockDecor(ctx, x, y);
    case 'h': chalkboardDecor(ctx, x, y, w, th, r); return null;
    case 's': shelfDecor(ctx, x, y, th, r); return null;
    case 'a': paintingDecor(ctx, x, y, r); return null;
    case 'p': posterDecor(ctx, x, y, r); return null;
    case 'b': pegboardDecor(ctx, x, y, w, r); return null;
    case 'l': fairyLightsDecor(ctx, x, y, w); return null;
    default: return null;
  }
}

// Animated wall bits: torches flicker (same look as the hallway), clocks show the real time.
export function drawTorch(ctx, tr, t) {
  const f = Math.sin(t * 12 + tr.x) > 0 ? 1 : 0;
  ctx.fillStyle = 'rgba(255,190,90,0.10)';
  ctx.beginPath();
  ctx.arc(tr.x, tr.y - 2, 10 + f, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, tr.x - 2, tr.y - 4 - f, 4, 4 + f, '#e0682a');
  rect(ctx, tr.x - 1, tr.y - 6 - f, 2, 4, '#f0b429');
  rect(ctx, tr.x - 1, tr.y - 2, 2, 2, '#fff2b0');
}

export function drawClockHands(ctx, ck) {
  const now = new Date();
  const h = ((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2;
  const m = now.getMinutes() / 60 * Math.PI * 2;
  line(ctx, ck.x, ck.y, ck.x + Math.round(Math.sin(m) * 4), ck.y - Math.round(Math.cos(m) * 4), '#1a1018');
  line(ctx, ck.x, ck.y, ck.x + Math.round(Math.sin(h) * 2.5), ck.y - Math.round(Math.cos(h) * 2.5), '#8e2a2a');
}
