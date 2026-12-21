// grail.js - the "Holy Grail" visitors book at the far end of the lobby: a marble niche in the
// back wall with a rose window, a lectern holding the big book, a floating golden chalice, god
// rays, candles and drifting sparkles. Pressing E in front of it opens guestbook.js.

import { TILE, rect, line, disc } from './draw.js';
import { drawTextCentered, textWidth } from './font.js';
import { twinkle } from './propkit.js';

export const GRAIL_W = 5; // tiles

const M = { hi: '#f4efe4', mid: '#ddd4c2', lo: '#b8ae98', dk: '#8a806c' };
const G = { hi: '#fff2b0', mid: '#f0b429', lo: '#c48a1a', dk: '#8a5a10' };

const geo = (col) => {
  const x0 = col * TILE, w = GRAIL_W * TILE;
  return { x0, w, mid: x0 + w / 2, ix0: x0 + 8, ix1: x0 + w - 8, top: 18, bot: 64 };
};
// top of the arched opening at column x
const archTop = (g, x) => {
  const half = (g.ix1 - g.ix0) / 2, dx = (x + 0.5 - g.mid) / half;
  return Math.round(g.top + 13 * (1 - Math.sqrt(Math.max(0, 1 - dx * dx))));
};

export function drawChalice(ctx, cx, y) {
  // cup
  rect(ctx, cx - 6, y, 13, 2, G.mid); rect(ctx, cx - 6, y, 13, 1, G.hi);
  rect(ctx, cx - 5, y + 2, 11, 3, G.mid); rect(ctx, cx - 4, y + 5, 9, 2, G.mid); rect(ctx, cx - 2, y + 7, 5, 1, G.lo);
  rect(ctx, cx - 4, y + 2, 1, 4, G.hi); rect(ctx, cx + 3, y + 2, 2, 4, G.lo);
  rect(ctx, cx - 1, y + 3, 3, 2, '#c83a3a'); rect(ctx, cx, y + 3, 1, 1, '#ff9a9a'); // ruby
  // stem + knot + foot
  rect(ctx, cx, y + 8, 1, 3, G.lo); rect(ctx, cx - 1, y + 10, 3, 1, G.mid);
  rect(ctx, cx, y + 11, 1, 2, G.lo);
  rect(ctx, cx - 3, y + 13, 7, 1, G.mid); rect(ctx, cx - 4, y + 14, 9, 1, G.lo);
}

// ---------------------------------------------------------------- static niche (painted once)
export function paintGrailNiche(ctx, col) {
  const g = geo(col);
  // marble surround
  rect(ctx, g.x0 + 1, g.top - 2, g.w - 2, g.bot - g.top + 2, M.mid);
  rect(ctx, g.x0 + 1, g.top - 2, g.w - 2, 1, M.hi);
  for (let y = g.top; y < g.bot; y += 7) { rect(ctx, g.x0 + 1, y, 6, 1, M.lo); rect(ctx, g.x0 + g.w - 7, y, 6, 1, M.lo); }
  // pillars with gold capitals
  for (const px of [g.x0 + 1, g.x0 + g.w - 7]) {
    rect(ctx, px, g.top - 2, 6, g.bot - g.top + 2, M.hi);
    rect(ctx, px + 1, g.top + 3, 1, g.bot - g.top - 8, M.lo); rect(ctx, px + 4, g.top + 3, 1, g.bot - g.top - 8, M.lo);
    rect(ctx, px - 1, g.top - 2, 8, 3, G.mid); rect(ctx, px - 1, g.top - 2, 8, 1, G.hi);
    rect(ctx, px - 1, g.bot - 4, 8, 4, M.lo); rect(ctx, px - 1, g.bot - 4, 8, 1, M.hi);
  }
  // the dark arched opening with a gradient + gold rim
  const sky = ['#140e26', '#1a1230', '#21173a', '#281c44', '#30224e', '#3a2a5a'];
  for (let x = g.ix0; x < g.ix1; x++) {
    const t0 = archTop(g, x);
    for (let y = t0; y < g.bot; y++) rect(ctx, x, y, 1, 1, sky[Math.min(sky.length - 1, Math.floor(((y - g.top) / (g.bot - g.top)) * sky.length))]);
    rect(ctx, x, t0 - 1, 1, 1, G.mid);
    rect(ctx, x, t0 - 2, 1, 1, G.dk);
  }
  rect(ctx, g.ix0 - 1, archTop(g, g.ix0) - 1, 1, g.bot - archTop(g, g.ix0) + 1, G.mid);
  rect(ctx, g.ix1, archTop(g, g.ix1 - 1) - 1, 1, g.bot - archTop(g, g.ix1 - 1) + 1, G.mid);
  // tiny stars in the dark
  for (let i = 0; i < 14; i++) {
    const sx = g.ix0 + 3 + ((i * 37) % (g.ix1 - g.ix0 - 6)), sy = g.top + 14 + ((i * 23) % 20);
    if (sy > archTop(g, sx) + 2) rect(ctx, sx, sy, 1, 1, i % 3 ? '#5a4a8a' : '#8a7ab8');
  }
  // rose window
  const rx = g.mid, ry = g.top + 8;
  disc(ctx, rx, ry, 6, 6, G.dk);
  disc(ctx, rx, ry, 5, 5, '#2a1a4a');
  const glass = ['#c83a3a', '#2f6ad0', '#3e8a3e', '#f0b429'];
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    line(ctx, rx, ry, Math.round(rx + Math.cos(ang) * 4), Math.round(ry + Math.sin(ang) * 4), glass[a % 4]);
  }
  rect(ctx, rx - 1, ry - 1, 3, 3, G.hi);
  // lectern: top slab, column, base
  const lx = Math.round(g.mid);
  rect(ctx, lx - 11, g.bot - 6, 22, 6, M.lo); rect(ctx, lx - 11, g.bot - 6, 22, 1, M.hi);
  rect(ctx, lx - 5, g.bot - 18, 10, 12, M.mid); rect(ctx, lx - 5, g.bot - 18, 2, 12, M.hi); rect(ctx, lx + 3, g.bot - 18, 2, 12, M.lo);
  rect(ctx, lx - 1, g.bot - 16, 2, 8, G.mid);
  rect(ctx, lx - 13, g.bot - 21, 26, 3, M.hi); rect(ctx, lx - 13, g.bot - 18, 26, 1, M.dk);
  // the big book: red leather cover, cream pages bowing toward the spine, gold corners, ribbon
  const by = g.bot - 28;
  rect(ctx, lx - 15, by + 2, 30, 6, '#6e1a1e'); rect(ctx, lx - 15, by + 7, 30, 1, '#4a0e12');
  for (let i = 0; i < 13; i++) {
    const dip = i > 9 ? 1 : 0;
    rect(ctx, lx - 14 + i, by + dip, 1, 7 - dip, i % 4 === 0 ? '#e8dcc0' : '#f6efdc');
    rect(ctx, lx + 1 + i, by + (i < 3 ? 1 : 0), 1, 7 - (i < 3 ? 1 : 0), i % 4 === 3 ? '#e8dcc0' : '#f6efdc');
  }
  rect(ctx, lx, by, 1, 8, '#c9b890');
  for (let i = 0; i < 3; i++) { rect(ctx, lx - 12, by + 2 + i * 2, 9 - i * 2, 1, '#b8a888'); rect(ctx, lx + 3, by + 2 + i * 2, 9 - (i % 2) * 3, 1, '#b8a888'); }
  for (const [cx, cy] of [[lx - 15, by + 6], [lx + 13, by + 6]]) rect(ctx, cx, cy, 2, 2, G.mid);
  rect(ctx, lx + 6, by + 8, 2, 6, '#c83a3a'); rect(ctx, lx + 6, by + 13, 1, 1, '#8e2a2a');
  // candle sconces on the pillars (flames are animated)
  for (const px of [g.x0 + 4, g.x0 + g.w - 4]) {
    rect(ctx, px - 2, g.top + 24, 4, 2, G.lo); rect(ctx, px - 1, g.top + 26, 2, 2, G.dk);
    rect(ctx, px - 1, g.top + 19, 2, 5, '#f6efdc'); rect(ctx, px - 1, g.top + 19, 1, 5, '#ffffff');
  }
  // gold plaque on the ceiling beam
  const label = 'VISITORS BOOK';
  const pw = textWidth(label) + 12;
  rect(ctx, Math.round(g.mid - pw / 2), 2, pw, 10, G.dk);
  rect(ctx, Math.round(g.mid - pw / 2) + 1, 3, pw - 2, 8, G.mid);
  rect(ctx, Math.round(g.mid - pw / 2) + 1, 3, pw - 2, 1, G.hi);
  drawTextCentered(ctx, label, g.mid, 5, '#4a2c08');
}

// Floor in front of the niche: marble steps + a royal runner leading up to it.
export function paintGrailFloor(ctx, col) {
  const g = geo(col);
  rect(ctx, g.x0 + 4, 64, g.w - 8, 3, M.mid); rect(ctx, g.x0 + 4, 64, g.w - 8, 1, M.hi); rect(ctx, g.x0 + 4, 66, g.w - 8, 1, M.lo);
  const x = g.x0 + 20, w = g.w - 40;
  rect(ctx, x, 67, w, 31, '#4a2a6a');
  rect(ctx, x, 67, 2, 31, G.mid); rect(ctx, x + w - 2, 67, 2, 31, G.mid);
  for (let y = 72; y < 96; y += 8) { rect(ctx, x + w / 2 - 1, y, 2, 2, G.mid); rect(ctx, x + w / 2 - 2, y + 1, 4, 1, G.lo); }
}

// ---------------------------------------------------------------- animated light (each frame)
export function drawGrailFx(ctx, it, t) {
  const g = geo(it.col);
  const near = it.near || 0;
  const rx = g.mid, ry = g.top + 8;
  // god rays fanning down from the rose window onto the floor
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.3);
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const spread = (i - 2) * 15 + Math.sin(t * 0.7 + i) * 2;
    const a = (0.05 + 0.04 * pulse + 0.05 * near) * (i === 2 ? 1.3 : 1);
    ctx.fillStyle = `rgba(255,228,150,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(rx - 1, ry);
    ctx.lineTo(rx + 1, ry);
    ctx.lineTo(rx + spread + 7, 100);
    ctx.lineTo(rx + spread - 7, 100);
    ctx.closePath();
    ctx.fill();
  }
  // pool of light on the floor
  ctx.fillStyle = `rgba(255,220,140,${(0.08 + 0.05 * pulse + 0.06 * near).toFixed(3)})`;
  ctx.beginPath(); ctx.ellipse(rx, 86, 34, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // halo + floating chalice above the book
  const bob = Math.round(Math.sin(t * 2) * 1.5);
  const cy = g.top + 16 + bob;
  disc(ctx, rx, cy + 6, 10 + Math.round(pulse), 9, `rgba(255,230,140,${(0.12 + 0.08 * pulse).toFixed(3)})`);
  disc(ctx, rx, cy + 6, 6, 5, `rgba(255,245,200,${(0.12 + 0.1 * pulse).toFixed(3)})`);
  drawChalice(ctx, Math.round(rx), cy);
  // candle flames
  for (const px of [g.x0 + 4, g.x0 + g.w - 4]) {
    const f = Math.sin(t * 13 + px) > 0 ? 1 : 0;
    ctx.fillStyle = 'rgba(255,190,90,0.12)';
    ctx.beginPath(); ctx.arc(px, g.top + 16, 6 + f, 0, Math.PI * 2); ctx.fill();
    rect(ctx, px - 1, g.top + 15 - f, 2, 4 + f, '#f0b429');
    rect(ctx, px, g.top + 14 - f, 1, 2, '#fff2b0');
  }
  // sparkles drifting up through the beams
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.25 + i * 0.37) % 1;
    const sx = Math.round(rx + Math.sin(i * 2.4 + t * 0.6) * (10 + i * 3));
    const sy = Math.round(96 - ph * 78);
    twinkle(ctx, sx, sy, Math.sin(ph * Math.PI) * (0.6 + 0.4 * Math.sin(t * 5 + i)), G.hi);
  }
  // "!" bubble when you walk close (like the project boards used to)
  if (near > 0.5 && !it.front) {
    const b = Math.round(Math.abs(Math.sin(t * 5)) * -3);
    // beside the floating chalice, inside the niche (above it is the VISITORS BOOK plaque)
    const bx = Math.round(rx) + 20, by = g.top + 12 + b;
    rect(ctx, bx, by, 7, 9, '#1a1018'); rect(ctx, bx + 1, by + 1, 5, 7, '#fff2b0');
    rect(ctx, bx + 3, by + 2, 1, 3, '#8a5a10'); rect(ctx, bx + 3, by + 6, 1, 1, '#8a5a10');
  }
}
