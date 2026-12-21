// couch.js - a worn-down black leather couch (the gym's TV lounge), solid furniture you can look at.
//
//   { "type": "couch", "x": 5, "y": 8, "facing": "up", "w": 3, "name": "...", "text": "...",
//     "color": "black" | "brown" | "oxblood", "wear": 0..3 }
//
// facing: which way someone sitting on it would look.
//   up     back view (seen from behind, looking at the wall / TV). w tiles wide (2-5), 1 tall.
//   down   front view (seat and cushions towards the camera).    w tiles wide (2-5), 1 tall.
//   left / right  side view. 1 tile wide, h tiles tall (2-4); x,y is the BOTTOM tile.
// wear: how beaten up it is - cracks, scuffs, a patched seam, a faded armrest, a stain and a
// duct-tape patch get added as wear goes up (default 3). Every couch is solid on its footprint.

import { TILE, rect, rng } from './draw.js';
import { cv, base, lookSetup } from './propkit.js';

const LEATHER = {
  black:   { base: '#1f1c24', hi: '#36323d', lo: '#121016', crack: '#5a5563', faded: '#433d46', seam: '#4a4552' },
  brown:   { base: '#4a2c1a', hi: '#6e4524', lo: '#2e1a10', crack: '#9a7050', faded: '#6a5040', seam: '#8a5a34' },
  oxblood: { base: '#4a1418', hi: '#6e2228', lo: '#2c0a0e', crack: '#9a5058', faded: '#6a3a40', seam: '#8a3a40' },
};
const TAPE = ['#9aa0ad', '#c9ced8', '#6c727c'];

// Little jagged crack: a few 1px steps.
function crack(g, x, y, len, r, c) {
  let cx = x, cy = y;
  for (let i = 0; i < len; i++) { rect(g, cx, cy, 1, 1, c); cx += 1; cy += r() < 0.5 ? 0 : r() < 0.5 ? 1 : -1; }
}
function tape(g, x, y, w, h) {
  rect(g, x, y, w, h, TAPE[0]); rect(g, x, y, w, 1, TAPE[1]); rect(g, x, y + h - 1, w, 1, TAPE[2]);
  for (let i = 2; i < w; i += 3) rect(g, x + i, y + 1, 1, h - 2, TAPE[2]);
}
function stitches(g, x, y, len, vertical, c) {
  for (let i = 0; i < len; i += 2) vertical ? rect(g, x, y + i, 1, 1, c) : rect(g, x + i, y, 1, 1, c);
}

// Back view: big backrest, rolled arms either side, the seat just peeking over, stubby legs.
function backView(W, L, wear, r) {
  return cv(W, 26, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(1, 23, W - 2, 3);
    // arms (lower than the backrest), the left one faded from years of elbows
    for (const [ax, faded] of [[0, wear >= 2], [W - 6, false]]) {
      rect(g, ax, 6, 6, 17, '#0a080c');
      rect(g, ax + 1, 7, 4, 15, faded ? L.faded : L.base);
      rect(g, ax + 1, 7, 4, 2, faded ? L.crack : L.hi);
    }
    // backrest
    rect(g, 4, 0, W - 8, 21, '#0a080c');
    rect(g, 5, 1, W - 10, 19, L.base);
    rect(g, 5, 1, W - 10, 2, L.hi); rect(g, 5, 18, W - 10, 2, L.lo);
    // buttoned panels + vertical seams
    const panels = Math.max(2, Math.round((W - 10) / 14));
    for (let i = 1; i < panels; i++) rect(g, 5 + Math.round(((W - 10) * i) / panels), 3, 1, 15, L.lo);
    for (let i = 0; i < panels; i++) {
      const px = 5 + Math.round(((W - 10) * (i + 0.5)) / panels);
      rect(g, px, 7, 1, 1, L.lo); rect(g, px, 13, 1, 1, L.lo);
    }
    // legs
    for (const lx of [2, W - 4]) rect(g, lx, 22, 2, 2, '#3a2a1a');
    // wear and tear
    for (let i = 0; i < 2 + wear * 2; i++) crack(g, 6 + Math.floor(r() * (W - 16)), 3 + Math.floor(r() * 14), 2 + Math.floor(r() * 4), r, L.crack);
    for (let i = 0; i < wear * 2; i++) rect(g, 6 + Math.floor(r() * (W - 14)), 2 + Math.floor(r() * 16), 2, 1, L.hi); // scuffs
    if (wear >= 1) stitches(g, 6, 10, Math.min(14, W - 14), false, L.seam);                                       // patched seam
    if (wear >= 3) tape(g, W - 18, 4, 7, 4);                                                                      // duct tape
  });
}

// Front view: backrest, two/three seat cushions facing the camera, arms, front rail.
function frontView(W, L, wear, r) {
  return cv(W, 24, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(1, 21, W - 2, 3);
    rect(g, 3, 0, W - 6, 13, '#0a080c'); rect(g, 4, 1, W - 8, 11, L.lo); rect(g, 4, 1, W - 8, 1, L.hi); // backrest
    const n = Math.max(2, Math.round((W - 12) / 14));
    const cw = (W - 12) / n;
    for (let i = 0; i < n; i++) {
      const x0 = 6 + Math.round(i * cw), x1 = 6 + Math.round((i + 1) * cw) - 1;
      rect(g, x0, 10, x1 - x0, 8, '#0a080c'); rect(g, x0, 10, x1 - x0, 7, L.base); rect(g, x0, 10, x1 - x0, 1, L.hi);
      if (wear >= 2 && i === 0) rect(g, x0 + 2, 12, x1 - x0 - 4, 3, L.lo); // the sagging one everyone sits in
    }
    for (const [ax, faded] of [[0, wear >= 2], [W - 6, false]]) {
      rect(g, ax, 5, 6, 16, '#0a080c'); rect(g, ax + 1, 6, 4, 14, faded ? L.faded : L.base); rect(g, ax + 1, 6, 4, 2, faded ? L.crack : L.hi);
    }
    rect(g, 4, 17, W - 8, 3, L.lo);
    for (const lx of [2, W - 4]) rect(g, lx, 20, 2, 2, '#3a2a1a');
    for (let i = 0; i < 2 + wear * 2; i++) crack(g, 7 + Math.floor(r() * (W - 16)), 2 + Math.floor(r() * 14), 2 + Math.floor(r() * 3), r, L.crack);
    if (wear >= 1) stitches(g, 8, 6, Math.min(12, W - 16), false, L.seam);
    if (wear >= 2) { g.fillStyle = 'rgba(90,70,50,0.45)'; g.fillRect(W - 16, 12, 5, 3); }    // mystery stain
    if (wear >= 3) tape(g, 8, 12, 6, 4);
  });
}

// Side view (facing right; mirrored for left): backrest strip along one side, seat, rolled arms at both ends.
function sideView(H, L, wear, r, faceLeft) {
  const c = cv(16, H + 8, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(1, H + 5, 14, 3);
    rect(g, 0, 2, 16, H + 3, '#0a080c');
    rect(g, 1, 3, 6, H + 1, L.base); rect(g, 1, 3, 1, H + 1, L.hi);             // backrest (left side)
    rect(g, 7, 7, 8, H - 6, L.base); rect(g, 7, 7, 8, 1, L.hi);                 // seat
    const n = Math.max(1, Math.round((H - 6) / 14));
    for (let i = 1; i < n; i++) rect(g, 7, 7 + Math.round(((H - 6) * i) / n), 8, 1, L.lo);
    for (const [ay, faded] of [[2, wear >= 2], [H - 1, false]]) {               // arms at both ends
      rect(g, 1, ay + 1, 14, 5, faded ? L.faded : L.base); rect(g, 1, ay + 1, 14, 1, faded ? L.crack : L.hi); rect(g, 1, ay + 5, 14, 1, L.lo);
    }
    for (const ly of [H + 4]) { rect(g, 1, ly, 2, 2, '#3a2a1a'); rect(g, 13, ly, 2, 2, '#3a2a1a'); }
    for (let i = 0; i < 2 + wear * 2; i++) crack(g, 2 + Math.floor(r() * 10), 8 + Math.floor(r() * (H - 10)), 2 + Math.floor(r() * 3), r, L.crack);
    if (wear >= 1) stitches(g, 4, 9, H - 12, true, L.seam);
    if (wear >= 3) tape(g, 8, Math.round(H / 2), 6, 4);
  });
  if (!faceLeft) return c;
  return cv(c.width, c.height, (g) => { g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); });
}

function makeCouch(def, room) {
  const p = base(def, room, 'couch');
  lookSetup(p, def, 'Leather couch');
  const L = LEATHER[def.color] || LEATHER.black;
  const wear = Math.max(0, Math.min(3, def.wear == null ? 3 : def.wear | 0));
  const facing = ['up', 'down', 'left', 'right'].includes(def.facing) ? def.facing : 'down';
  const r = rng(p.seed);
  let spr;
  if (facing === 'up' || facing === 'down') {
    p.w = Math.max(2, Math.min(5, def.w | 0 || 3));
    spr = facing === 'up' ? backView(p.w * TILE, L, wear, r) : frontView(p.w * TILE, L, wear, r);
  } else {
    p.h = Math.max(2, Math.min(4, def.h | 0 || 2));
    spr = sideView(p.h * TILE - 8, L, wear, r, facing === 'left');
  }
  const top = (p.y + 1) * TILE - spr.height;
  p.arrowY = top - 9;
  p.center = { x: p.x * TILE + (p.w * TILE) / 2, y: top + spr.height / 2 };
  p.draw = (ctx) => ctx.drawImage(spr, p.x * TILE, top);
  return p;
}

export const COUCH_PROPS = { couch: makeCouch };
