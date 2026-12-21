// board.js - project boards: the wall art, the doodles, and the in-world board view.
//
// In the workshop room each project in data/projects.json hangs on the wall as a whiteboard,
// greenboard (chalk) or corkboard (pinned notes + red string) - the `style` field - placed by a
// "board" prop (boardprop.js). Walking close makes it glow and bounce a "!", standing in front
// of it shows a little name plate.
//
// Board view (E at a board): the camera leans in and the board is redrawn large as pixel art:
// title in the pixel font, a big hand-drawn doodle that sketches itself, the description
// written out like marker/chalk handwriting, tags as sticky notes, "PROJECT 2/4", and a
// Pokemon-style menu: OPEN NOTEBOOK (boots the retro computer, computer.js), GITHUB, BACK.
//   <- / ->  browse projects      up / down  menu      E  ok / skip writing      ESC  back

import { TILE, rect, line, rng, strHash, makeCanvas, clamp, easeOut } from './draw.js';
import { drawText, drawTextCentered, textWidth, drawBody, bodyWidth, wrapBody, BODY_LINE } from './font.js';
import { createComputer } from './computer.js';

export const BOARD_STYLES = ['whiteboard', 'greenboard', 'corkboard'];
export const boardStyle = (p) => {
  const s = (p && (p.style || p.board)) || '';
  return BOARD_STYLES.includes(s) ? s : 'whiteboard';
};

const OUT = '#1a1018';
const PAL = {
  whiteboard: {
    frameDk: '#4a4f5a', frame: '#aab0ba', frameHi: '#e6e9ee', surf: '#eef2f5', surf2: '#dde4ea', glare: '#ffffff',
    ink: '#24357e', title: '#141a44', a: '#d03030', b: '#2a7a3a', c: '#e08a20', faint: '#a9b4d8', tray: '#8c939e', trayHi: '#c9ced8',
  },
  greenboard: {
    frameDk: '#2c1a0e', frame: '#6e4524', frameHi: '#a8743f', surf: '#2f5d3a', surf2: '#2a5434', glare: '#3f7049',
    ink: '#e8eee0', title: '#ffffff', a: '#f0d060', b: '#f4a0a0', c: '#8fd0f0', faint: '#6f9a78', tray: '#5e3c20', trayHi: '#8a5a34',
  },
  corkboard: {
    frameDk: '#2c1a0e', frame: '#7a4e2c', frameHi: '#b5804a', surf: '#b88a50', surf2: '#a67842', glare: '#cfa266',
    ink: '#1f2f6a', title: '#1a1018', a: '#c83a3a', b: '#2a7a3a', c: '#d07a18', faint: '#9aa6c8', tray: '#5e3c20', trayHi: '#8a5a34',
    paper: '#fbf7ec', paperLo: '#e6dcc4', rule: '#bcd2ea', speck: ['#9a6e38', '#cfa266', '#a47640', '#c49458'],
  },
};
const NOTES = [['#f7e27a', '#d4b844'], ['#f6a8c0', '#d07e98'], ['#9fd6f2', '#6fb0d4'], ['#b4e39a', '#84bc6c'], ['#f8c08a', '#d4945c']];

// ---------------------------------------------------------------- doodles

// marker line, optionally 2px thick
function mline(g, x0, y0, x1, y1, c, th = 1) {
  line(g, x0, y0, x1, y1, c);
  if (th > 1) line(g, x0 + 1, y0, x1 + 1, y1, c);
}
function dot(g, x, y, s, c) { rect(g, Math.round(x - (s >> 1)), Math.round(y - (s >> 1)), s, s, c); }
function dashed(g, x0, y0, x1, y1, c) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) if (i % 4 < 2) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
}

// A sketch of what the project is about, scaled to any box. `big` adds detail + thicker strokes.
// type: scatter | tree | network | curve | bars
export function drawDoodle(g, type, x, y, w, h, pal, seed, big = false) {
  const r = rng(seed);
  const th = big ? 2 : 1;
  const axes = () => {
    rect(g, x, y, th, h, pal.ink);
    rect(g, x, y + h - th, w, th, pal.ink);
    if (big) { // arrow heads
      rect(g, x - 1, y + 1, 1, 2, pal.ink); rect(g, x + th, y + 1, 1, 2, pal.ink);
      rect(g, x + w - 3, y + h - th - 1, 2, 1, pal.ink); rect(g, x + w - 3, y + h, 2, 1, pal.ink);
    }
  };
  switch (type) {
    case 'scatter': {
      const ox = big ? x + 5 : x, oy = y, ow = big ? w - 8 : w, oh = big ? h - 6 : h;
      if (big) axes();
      const cl = [[0.2, 0.32, pal.a], [0.52, 0.72, pal.b], [0.82, 0.3, pal.c]];
      const n = big ? 18 : 7, ps = big ? 2 : 1;
      for (const [cx, cy, c] of cl) {
        const px = ox + cx * ow, py = oy + cy * oh;
        for (let i = 0; i < n; i++) {
          const a = r() * Math.PI * 2, d = Math.sqrt(r());
          const qx = clamp(px + Math.cos(a) * d * ow * 0.13, ox + 1, ox + ow - 2);
          const qy = clamp(py + Math.sin(a) * d * oh * 0.18, oy + 1, oy + oh - 2);
          dot(g, qx, qy, ps, c);
        }
        if (big) {
          // centroid "x" and a loose ring around the cluster
          mline(g, px - 3, py - 3, px + 3, py + 3, pal.ink); mline(g, px - 3, py + 3, px + 3, py - 3, pal.ink);
          g.fillStyle = pal.faint;
          for (let k = 0; k < 40; k++) if (k % 3) g.fillRect(Math.round(px + Math.cos((k / 40) * 6.283) * ow * 0.17), Math.round(py + Math.sin((k / 40) * 6.283) * oh * 0.24), 1, 1);
        }
      }
      break;
    }
    case 'tree': {
      const L = big ? 3 : 2;
      const pos = (l, i) => [x + (w * (i + 0.5)) / 2 ** l, y + 2 + (l * (h - 6)) / L];
      for (let l = 0; l < L; l++)
        for (let i = 0; i < 2 ** l; i++) {
          const [px, py] = pos(l, i);
          for (const j of [2 * i, 2 * i + 1]) { const [cx, cy] = pos(l + 1, j); mline(g, px, py, cx, cy, pal.ink, th); }
        }
      for (let l = 0; l < L; l++)
        for (let i = 0; i < 2 ** l; i++) {
          const [px, py] = pos(l, i);
          if (big) { rect(g, Math.round(px) - 4, Math.round(py) - 2, 9, 5, pal.ink); rect(g, Math.round(px) - 3, Math.round(py) - 1, 7, 3, pal.surf || '#fff'); }
        }
      for (let i = 0; i < 2 ** L; i++) {
        const [px, py] = pos(L, i);
        const c = big ? (r() < 0.5 ? pal.a : pal.b) : '#f0a040';
        if (big) rect(g, Math.round(px) - 2, Math.round(py) - 1, 5, 4, c);
        else rect(g, Math.round(px) - 1, Math.round(py), 3, 2, c);
      }
      break;
    }
    case 'network': {
      const layers = big ? [3, 5, 4, 1] : [2, 3, 1];
      const xs = layers.map((_, l) => x + 3 + ((w - 7) * l) / (layers.length - 1));
      const ys = (n) => Array.from({ length: n }, (_, i) => y + 2 + ((h - 5) * (i + 0.5)) / n);
      for (let l = 0; l < layers.length - 1; l++)
        for (const y0 of ys(layers[l])) for (const y1 of ys(layers[l + 1])) line(g, xs[l], y0, xs[l + 1], y1, pal.faint);
      layers.forEach((n, l) => ys(n).forEach((yy) => {
        const c = l === 0 ? pal.b : l === layers.length - 1 ? pal.a : pal.ink;
        if (big) { rect(g, Math.round(xs[l]) - 2, Math.round(yy) - 3, 5, 6, c); rect(g, Math.round(xs[l]) - 3, Math.round(yy) - 2, 7, 4, c); }
        else rect(g, Math.round(xs[l]) - 1, Math.round(yy) - 1, 3, 3, pal.a);
      }));
      break;
    }
    case 'curve': {
      axes();
      const P = (u, v) => [x + 2 + u * (w - 5), y + 1 + v * (h - 4)];
      const seg = (a, b, c, t = th) => { const [x0, y0] = P(...a), [x1, y1] = P(...b); mline(g, x0, y0, x1, y1, c, t); };
      if (big) {
        // consumer surplus: dithered triangle between demand and the price line
        g.fillStyle = pal.faint;
        const [, ey] = P(0.5, 0.48);
        for (let yy = Math.round(P(0, 0.1)[1]) + 1; yy < ey; yy++)
          for (let xx = Math.round(x + 3); xx < x + 3 + ((yy - P(0, 0.1)[1]) / (ey - P(0, 0.1)[1])) * (P(0.5, 0)[0] - x - 3); xx++)
            if ((xx + yy) % 3 === 0) g.fillRect(xx, yy, 1, 1);
        seg([0.08, 0.86], [0.92, 0.12], pal.a);          // supply
        seg([0.02, 0.62], [0.78, 0.0], pal.a, 1);        // shifted supply (shock), thin
        seg([0.08, 0.1], [0.92, 0.86], pal.c);           // demand
        const [ex, ey2] = P(0.5, 0.48);
        dashed(g, x + 2, ey2, ex, ey2, pal.ink);
        dashed(g, ex, ey2, ex, y + h - 2, pal.ink);
        rect(g, Math.round(ex) - 2, Math.round(ey2) - 2, 5, 5, pal.ink);
        drawText(g, 'S', P(0.93, 0.05)[0] - 2, P(0, 0.05)[1], pal.a);
        drawText(g, "S'", P(0.8, 0)[0], P(0, 0)[1], pal.a);
        drawText(g, 'D', P(0.93, 0.8)[0] - 2, P(0, 0.72)[1], pal.c);
      } else {
        seg([0.06, 0.08], [0.94, 0.86], '#f0d060');
        seg([0.06, 0.86], [0.94, 0.1], '#f08080');
      }
      break;
    }
    default: { // bars
      axes();
      const n = big ? 7 : 5;
      const bw = Math.max(2, Math.floor((w - 4) / n) - (big ? 3 : 3));
      const tops = [];
      for (let i = 0; i < n; i++) {
        const bh = Math.round(3 + r() * (h - (big ? 10 : 6)));
        const bx = x + 3 + i * Math.floor((w - 4) / n);
        rect(g, bx, y + h - th - bh, bw, bh, [pal.a, pal.b, pal.c, pal.ink][i % 4]);
        tops.push([bx + bw / 2, y + h - th - bh - 2]);
      }
      if (big) for (let i = 0; i < tops.length - 1; i++) dashed(g, ...tops[i], ...tops[i + 1], pal.ink);
    }
  }
}

// ---------------------------------------------------------------- wall art

// Board geometry inside its wall slot (3 tiles wide). y0 = top of the board in world px.
export function boardRect(col, wTiles = 3, y0 = 21) {
  return { x: col * TILE + 2, y: y0, w: wTiles * TILE - 4, h: 31 };
}

function pin(g, x, y, c = '#c83a3a') {
  rect(g, x, y, 2, 2, c);
  rect(g, x, y, 1, 1, '#ffb0a0');
  rect(g, x + 1, y + 2, 1, 1, 'rgba(0,0,0,0.35)');
}

function stickyNote(g, x, y, w, h, [c, lo]) {
  rect(g, x + 1, y + 1, w, h, 'rgba(0,0,0,0.25)');
  rect(g, x, y, w, h, c);
  rect(g, x, y + h - 1, w, 1, lo);
  rect(g, x + w - 2, y + h - 2, 2, 2, lo); // curled corner
}

// Static art for one board (painted once into a canvas).
export function paintHallBoard(g, col, p, index, wTiles = 3, y0 = 21) {
  const { x, y, w, h } = boardRect(col, wTiles, y0);
  const style = boardStyle(p);
  const P = PAL[style];
  const r = rng(strHash(p.id || p.title || String(index)));
  const label = String(p.label || p.title || '').toUpperCase().slice(0, 10);

  // drop shadow on the bricks + frame
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.fillRect(x + 2, y + 2, w, h + (style === 'corkboard' ? 0 : 2));
  rect(g, x, y, w, h, P.frameDk);
  rect(g, x + 1, y + 1, w - 2, h - 2, P.frame);
  rect(g, x + 1, y + 1, w - 2, 1, P.frameHi);
  rect(g, x + 1, y + 1, 1, h - 2, P.frameHi);
  rect(g, x + 2, y + 2, w - 4, h - 4, P.surf);
  const sx = x + 2, sy = y + 2, sw = w - 4, sh = h - 4;

  if (style === 'corkboard') {
    for (let i = 0; i < 70; i++) rect(g, sx + Math.floor(r() * sw), sy + Math.floor(r() * sh), 1, 1, P.speck[i % 4]);
    // title card
    const cw = Math.min(sw - 4, textWidth(label) + 6);
    const cx = Math.round(x + w / 2 - cw / 2);
    rect(g, cx + 1, sy + 2, cw, 8, 'rgba(0,0,0,0.25)');
    rect(g, cx, sy + 1, cw, 8, P.paper);
    rect(g, cx, sy + 8, cw, 1, P.paperLo);
    drawTextCentered(g, label, x + w / 2, sy + 3, P.title);
    // doodle "polaroid"
    const px = sx + 2, py = sy + 11;
    rect(g, px + 1, py + 1, 20, 14, 'rgba(0,0,0,0.25)');
    rect(g, px, py, 20, 14, P.paper);
    rect(g, px + 2, py + 2, 16, 9, '#f4efe0');
    drawDoodle(g, p.doodle, px + 3, py + 3, 14, 7, P, strHash(p.id || ''), false);
    // two notes with scribbles
    stickyNote(g, sx + 24, sy + 11, 9, 7, NOTES[0]);
    stickyNote(g, sx + 28, sy + 19, 10, 6, NOTES[1]);
    for (const [nx, ny, nw] of [[sx + 25, sy + 13, 6], [sx + 25, sy + 15, 4], [sx + 29, sy + 21, 7]]) rect(g, nx, ny, nw, 1, 'rgba(26,16,24,0.45)');
    // red string between the pins
    const pins = [[px + 10, py], [sx + 28, sy + 11], [sx + 33, sy + 19]];
    line(g, pins[0][0], pins[0][1] + 1, pins[1][0], pins[1][1] + 1, '#d84040');
    line(g, pins[1][0], pins[1][1] + 1, pins[2][0], pins[2][1] + 1, '#d84040');
    pin(g, Math.round(x + w / 2) - 1, sy, '#c83a3a');
    for (const [qx, qy] of pins) pin(g, qx - 1, qy - 1, '#2f6ad0');
    return;
  }

  if (style === 'whiteboard') {
    // ghost marks of old erased writing + glare streaks
    for (let i = 0; i < 4; i++) rect(g, sx + 3 + Math.floor(r() * (sw - 12)), sy + 10 + Math.floor(r() * (sh - 12)), 4 + Math.floor(r() * 6), 1, P.surf2);
    line(g, sx + sw - 10, sy + sh - 1, sx + sw - 2, sy + 6, P.glare);
    line(g, sx + sw - 7, sy + sh - 1, sx + sw - 1, sy + 10, P.glare);
  } else {
    // chalk dust smudges
    for (let i = 0; i < 5; i++) rect(g, sx + Math.floor(r() * (sw - 8)), sy + Math.floor(r() * (sh - 3)), 5 + Math.floor(r() * 5), 2, P.surf2);
    for (let i = 0; i < 3; i++) rect(g, sx + Math.floor(r() * (sw - 8)), sy + Math.floor(r() * (sh - 3)), 6, 1, P.glare);
  }
  drawTextCentered(g, label, x + w / 2, sy + 2, P.title);
  const tw = textWidth(label);
  rect(g, Math.round(x + w / 2 - tw / 2), sy + 8, tw, 1, P.a); // underline
  drawDoodle(g, p.doodle, x + 5, sy + 11, w - 10, sh - 13, P, strHash(p.id || ''), false);

  // tray: markers + eraser (whiteboard) / chalk + felt eraser (greenboard)
  rect(g, x + 3, y + h, w - 6, 2, P.tray);
  rect(g, x + 3, y + h, w - 6, 1, P.trayHi);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(x + 4, y + h + 2, w - 8, 1);
  if (style === 'whiteboard') {
    for (const [mx, c] of [[x + 6, '#d03030'], [x + 12, '#24357e'], [x + 18, '#1a1018']]) {
      rect(g, mx, y + h - 1, 4, 1, '#e8e8e8'); rect(g, mx + 4, y + h - 1, 1, 1, c);
    }
    rect(g, x + w - 13, y + h - 2, 7, 2, '#3a3a44'); rect(g, x + w - 13, y + h - 2, 7, 1, '#c9a060');
  } else {
    rect(g, x + 7, y + h - 1, 4, 1, '#ffffff'); rect(g, x + 13, y + h - 1, 3, 1, '#f0d060'); rect(g, x + 18, y + h - 1, 2, 1, '#f4a0a0');
    rect(g, x + w - 13, y + h - 2, 7, 2, '#2a2236'); rect(g, x + w - 13, y + h - 2, 7, 1, '#8a5a34');
  }
  // a sticky note stuck to the top-right corner
  stickyNote(g, x + w - 7, y - 3, 7, 6, NOTES[index % NOTES.length]);
  rect(g, x + w - 6, y - 1, 4, 1, 'rgba(26,16,24,0.4)');
  rect(g, x + w - 6, y + 1, 3, 1, 'rgba(26,16,24,0.4)');
}

// Live bits on top of a board: a glow + bouncing "!" when you walk close, plus
// a glare sweep (whiteboard), chalk dust (greenboard) or glinting pins (corkboard).
export function drawHallBoardFx(ctx, it, t) {
  const b = boardRect(it.col, it.w, it.boardY);
  const style = boardStyle(it.data);
  const near = it.near || 0;
  if (near > 0.01) {
    const a = (0.25 + 0.2 * Math.sin(t * 4)) * near;
    ctx.fillStyle = `rgba(255,226,140,${a.toFixed(3)})`;
    ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, 1); ctx.fillRect(b.x - 1, b.y + b.h, b.w + 2, 1);
    ctx.fillRect(b.x - 1, b.y, 1, b.h); ctx.fillRect(b.x + b.w, b.y, 1, b.h);
  }
  if (style === 'whiteboard') {
    const ph = ((t * 0.45 + it.col * 0.13) % 2.2);
    if (ph < 1) {
      const gx = Math.round(b.x + 2 + ph * (b.w + 12) - 10);
      ctx.save();
      ctx.beginPath(); ctx.rect(b.x + 2, b.y + 2, b.w - 4, b.h - 4); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < b.h; i++) ctx.fillRect(gx + Math.floor(i / 2), b.y + b.h - i, 2, 1);
      ctx.restore();
    }
  } else if (style === 'greenboard') {
    ctx.fillStyle = 'rgba(232,238,224,0.6)';
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.35 + i * 0.33 + it.col * 0.07) % 1;
      ctx.fillRect(Math.round(b.x + 8 + i * 5 + Math.sin(t * 2 + i) * 1.5), Math.round(b.y + b.h + 1 + k * 10), 1, 1);
    }
  } else if (Math.sin(t * 2.1 + it.col) > 0.94) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(b.x + b.w / 2) - 1, b.y + 2, 1, 1);
  }
  // "!" bubble while near but not yet standing in front
  if (near > 0.5 && !it.front) {
    const bob = Math.round(Math.abs(Math.sin(t * 5)) * -3);
    const bx = Math.round(b.x + b.w / 2) - 3, by = b.y - 12 + bob;
    rect(ctx, bx, by, 7, 9, OUT);
    rect(ctx, bx + 1, by + 1, 5, 7, '#fbf7ec');
    rect(ctx, bx + 3, by + 2, 1, 3, '#d03030');
    rect(ctx, bx + 3, by + 6, 1, 1, '#d03030');
    rect(ctx, bx + 2, by + 9, 3, 1, OUT);
    rect(ctx, bx + 3, by + 10, 1, 1, OUT);
  }
}

// Name plate above the board you stand in front of (same look as the text box).
export function drawBoardPlate(ctx, it, t, touch) {
  const b = boardRect(it.col, it.w, it.boardY);
  const name = String(it.data.label || it.data.title || '').toUpperCase();
  const key = touch ? 'A' : 'E';
  const w = Math.max(30, textWidth(name) + 22), h = 12;
  const x = Math.round(b.x + b.w / 2 - w / 2), y = b.y - 17 + Math.round(Math.sin(t * 4) * 1);
  rect(ctx, x - 1, y - 1, w + 2, h + 2, '#fbf7ec');
  rect(ctx, x, y, w, h, OUT);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#fbf7ec');
  rect(ctx, x + 2, y + 2, w - 4, h - 4, OUT);
  rect(ctx, x + 3, y + 3, w - 6, h - 6, '#fbf7ec');
  drawText(ctx, name, x + 5, y + 4, OUT);
  // key cap
  const kx = x + w - 12, ky = y + 3;
  rect(ctx, kx, ky, 7, 6, '#f0b429');
  rect(ctx, kx, ky + 5, 7, 1, '#a8771a');
  drawText(ctx, key, kx + 2, ky, OUT);
  // little pointer down to the board
  rect(ctx, x + Math.floor(w / 2) - 2, y + h + 1, 5, 1, '#fbf7ec');
  rect(ctx, x + Math.floor(w / 2) - 1, y + h + 2, 3, 1, '#fbf7ec');
  rect(ctx, x + Math.floor(w / 2), y + h + 3, 1, 1, '#fbf7ec');
}

// ---------------------------------------------------------------- board view

const CPS = 62; // marker writing speed (characters per second)
const doodleCache = new Map();
function bigDoodle(p, style, w, h) {
  const key = `${p.id}|${style}|${w}x${h}`;
  let c = doodleCache.get(key);
  if (!c) {
    c = makeCanvas(w, h);
    const P = PAL[style];
    drawDoodle(c.getContext('2d'), p.doodle, 3, 3, w - 6, h - 6, style === 'corkboard' ? { ...P, surf: '#fdfbf4' } : P, strHash(p.id || ''), true);
    doodleCache.set(key, c);
    if (doodleCache.size > 24) doodleCache.delete(doodleCache.keys().next().value);
  }
  return c;
}

// Pixel triangle pointing left/right/down
function tri(ctx, x, y, dir, c, s = 4) {
  for (let i = 0; i < s; i++) {
    if (dir === 'right') rect(ctx, x + i, y + i, 1, (s - i) * 2 - 1, c);
    else if (dir === 'left') rect(ctx, x + s - 1 - i, y + i, 1, (s - i) * 2 - 1, c);
    else rect(ctx, x + i, y + i, (s - i) * 2 - 1, 1, c);
  }
}

// Text box style frame (cream, double dark border)
function boxFrame(ctx, x, y, w, h) {
  rect(ctx, x - 1, y - 1, w + 2, h + 2, '#fbf7ec');
  rect(ctx, x, y, w, h, OUT);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#fbf7ec');
  rect(ctx, x + 2, y + 2, w - 4, h - 4, OUT);
  rect(ctx, x + 3, y + 3, w - 6, h - 6, '#fbf7ec');
}

function openLink(href) {
  href = String(href || '');
  if (!href) return;
  if (/^https?:\/\//.test(href) && !href.startsWith(location.origin)) window.open(href, '_blank', 'noopener');
  else window.open(href, '_blank');
}

// startItem: a board prop (boardprop.js) in the current room; <- / -> browse every board there.
export function createBoardMode(game, startItem) {
  const { audio, camera, input } = game;
  const scene = game.scene;
  const items = (scene.props || []).filter((i) => i.kind === 'board');
  let idx = Math.max(0, items.indexOf(startItem));
  const startIdx = idx;
  let open = 0, closing = false, slide = 0, slideDir = 0;
  let reveal = 0;                 // doodle sketch progress 0..1
  let shown = 0, ticks = 0, page = 0;
  let pages = [['']], layoutKey = '';
  let cursor = 0;
  let toast = null;               // { text, t }
  let pc = null;                  // the retro computer (computer.js) while it is up
  let hits = [];                  // click/tap regions from the last draw
  const item = () => items[idx];
  const proj = () => item().data;

  function menu() {
    const d = proj();
    const m = [];
    if (Array.isArray(d.notebooks) && d.notebooks.length) m.push({ id: 'nb', label: 'Open notebook' });
    if (d.github) m.push({ id: 'gh', label: 'GitHub', ext: true });
    m.push({ id: 'back', label: 'Back' });
    return m;
  }
  function focusCam() { camera.focus({ x: item().cx, y: item().boardY + 16 }, 2); }
  function announce() {
    const d = proj();
    const m = menu().map((x) => x.label).join(', ');
    game.announce(`Project ${idx + 1} of ${items.length}: ${d.title}. ${d.description || ''} ${(d.tags || []).join(', ')}. Menu: ${m}. Left and right arrows browse projects.`);
  }
  function reset() { reveal = 0; shown = 0; page = 0; layoutKey = ''; cursor = 0; toast = null; }

  focusCam();
  announce();
  audio.open();

  const pageText = () => (pages[page] || []).join('\n');
  const typingDone = () => shown >= pageText().length;

  function browse(step) {
    if (items.length < 2) return;
    idx = (idx + step + items.length) % items.length;
    slide = 1; slideDir = step;
    reset();
    focusCam();
    announce();
    audio.blip();
  }

  function select(it) {
    if (!it) return;
    if (it.id === 'back') { mode.back(); return; }
    if (it.id === 'gh') {
      openLink(proj().github);
      audio.open();
      toast = { text: 'Opened GitHub in a new tab', t: 0 };
      return;
    }
    if (it.id === 'nb') {
      audio.open();
      input.clear();
      pc = createComputer(game, proj(), { index: items.indexOf(item()), total: items.length });
    }
  }

  const mode = {
    name: 'board',
    get item() { return item(); },
    get computer() { return pc; },
    get menu() { return menu().map((m) => m.id); },
    get cursor() { return cursor; },
    get index() { return idx; },
    update(dt) {
      if (pc) {
        pc.update(dt);
        if (pc.done) { pc.dispose(); pc = null; input.clear(); announce(); }
        return;
      }
      if (closing) { open -= dt * 6; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 4.5);
      if (slide > 0) slide = Math.max(0, slide - dt * 6);
      if (toast) { toast.t += dt; if (toast.t > 2.2) toast = null; }
      if (open < 1) return;
      reveal = Math.min(1, reveal + dt * 1.4);
      const total = pageText().length;
      if (shown < total) {
        const before = Math.floor(shown);
        shown = Math.min(total, shown + dt * CPS);
        if (Math.floor(shown) !== before && ++ticks % 4 === 0) audio.marker();
      }
    },
    action() {
      if (pc) { pc.action(); return; }
      if (closing) return;
      if (open < 1) { open = 1; return; }
      if (!typingDone()) { shown = pageText().length; reveal = 1; return; }
      if (page < pages.length - 1) { page++; shown = 0; audio.blip(); return; }
      select(menu()[cursor]);
    },
    dir(d) {
      if (pc) { pc.dir(d); return; }
      if (closing) return;
      const m = menu();
      if (d === 'up') { cursor = (cursor - 1 + m.length) % m.length; audio.blip(); }
      else if (d === 'down') { cursor = (cursor + 1) % m.length; audio.blip(); }
      else if (d === 'left') browse(-1);
      else if (d === 'right') browse(1);
    },
    key(code) { return pc && pc.key ? pc.key(code) : false; },
    back() {
      if (pc) { pc.back(); return; }
      if (closing) return;
      closing = true;
      // browsed to another board: step in front of it so the camera settles there
      const st = item().stand;
      if (idx !== startIdx && st && !scene.isSolid(st.col, st.row)) game.player.setScene(scene, st.col, st.row, 'up');
      camera.unfocus();
      audio.close();
    },
    click(x, y) {
      if (pc) return pc.click(x, y);
      if (closing) return false;
      for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) { h.run(); return true; }
      return false;
    },
    hover(x, y) {
      if (pc) return pc.hover(x, y);
      return hits.some((h) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h);
    },
    dispose() { if (pc) { pc.dispose(); pc = null; } },

    draw(ctx, view) {
      const W = view.w, H = view.h;
      const k = easeOut(clamp(open, 0, 1));
      hits = [];
      ctx.fillStyle = `rgba(8,6,12,${(0.7 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      if (k > 0.02) drawBigBoard(ctx, W, H, k);
      if (pc) pc.draw(ctx, view);
    },
  };

  function drawBigBoard(ctx, W, H, k) {
    const d = proj();
    const style = boardStyle(d);
    const P = PAL[style];
    const cork = style === 'corkboard';
    const bw = Math.min(W - 22, 380), bh = Math.min(H - 16, 200);
    const bx = Math.round((W - bw) / 2) + Math.round(slide * slideDir * 28);
    const by = 3 + Math.round((1 - k) * 30);
    ctx.globalAlpha = k;

    // shadow, frame, surface
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx + 4, by + 4, bw, bh);
    rect(ctx, bx, by, bw, bh, P.frameDk);
    rect(ctx, bx + 1, by + 1, bw - 2, bh - 2, P.frame);
    rect(ctx, bx + 1, by + 1, bw - 2, 2, P.frameHi);
    rect(ctx, bx + 1, by + 1, 2, bh - 2, P.frameHi);
    rect(ctx, bx + bw - 3, by + 1, 2, bh - 2, P.frameDk);
    const FT = 5;
    const sx = bx + FT, sy = by + FT, sw = bw - 2 * FT, sh = bh - 2 * FT - (cork ? 0 : 3);
    rect(ctx, sx, sy, sw, sh, P.surf);
    const r = rng(strHash(d.id || d.title || ''));
    if (cork) for (let i = 0; i < (sw * sh) / 14; i++) rect(ctx, sx + Math.floor(r() * sw), sy + Math.floor(r() * sh), 1, 1, P.speck[i % 4]);
    else if (style === 'whiteboard') {
      for (let i = 0; i < 6; i++) rect(ctx, sx + 8 + Math.floor(r() * (sw - 30)), sy + 10 + Math.floor(r() * (sh - 20)), 8 + Math.floor(r() * 14), 1, P.surf2);
      line(ctx, sx + sw - 40, sy + sh - 1, sx + sw - 8, sy + 14, P.glare);
      line(ctx, sx + sw - 33, sy + sh - 1, sx + sw - 4, sy + 26, P.glare);
    } else {
      for (let i = 0; i < 10; i++) rect(ctx, sx + Math.floor(r() * (sw - 20)), sy + Math.floor(r() * (sh - 4)), 10 + Math.floor(r() * 16), 2, P.surf2);
    }
    if (!cork) { // tray along the bottom with markers / chalk + eraser
      const ty = by + bh - FT - 3;
      rect(ctx, sx, ty, sw, 3, P.tray); rect(ctx, sx, ty, sw, 1, P.trayHi);
      const sticks = style === 'whiteboard' ? ['#d03030', '#24357e', '#2a7a3a', '#1a1018'] : ['#ffffff', '#f0d060', '#f4a0a0'];
      sticks.forEach((c, i) => {
        const mx = sx + 10 + i * 12;
        if (style === 'whiteboard') { rect(ctx, mx, ty - 2, 8, 2, '#e8e8e8'); rect(ctx, mx + 8, ty - 2, 2, 2, c); }
        else rect(ctx, mx, ty - 1, 6, 1, c);
      });
      rect(ctx, sx + sw - 26, ty - 3, 14, 3, style === 'whiteboard' ? '#3a3a44' : '#2a2236');
      rect(ctx, sx + sw - 26, ty - 3, 14, 1, style === 'whiteboard' ? '#c9a060' : '#8a5a34');
    }

    const pad = 7;
    const ix = sx + pad, iy = sy + pad - 1, iw = sw - 2 * pad, ih = sh - 2 * pad;
    const ink = P.ink;

    // ---- header: "PROJECT 2/4" + notebook count (top right), title (left)
    const counter = `PROJECT ${idx + 1}/${items.length}`;
    const nbN = (d.notebooks || []).length;
    const nbText = nbN ? `${nbN} NOTEBOOK${nbN === 1 ? '' : 'S'}` : '';
    const rightW = Math.max(textWidth(counter), textWidth(nbText)) + 4;
    if (cork) {
      stickyNote(ctx, ix + iw - rightW - 4, iy - 2, rightW + 6, nbText ? 17 : 10, NOTES[idx % NOTES.length]);
      pin(ctx, ix + iw - rightW / 2 - 2, iy - 2);
    }
    drawText(ctx, counter, ix + iw - rightW + (cork ? -1 : 2), iy + 1, cork ? OUT : P.faint);
    if (nbText) drawText(ctx, nbText, ix + iw - rightW + (cork ? -1 : 2), iy + 8, cork ? OUT : P.faint);
    const titleW = iw - rightW - 10;
    let scale = 2;
    let tl = wrapBody(d.title || '', titleW / 2);
    if (tl.length > 2 || ih < 140) { scale = 1; tl = wrapBody(d.title || '', titleW).slice(0, 2); }
    const lineH = scale === 2 ? 18 : BODY_LINE;
    const headH = tl.length * lineH + 5;
    if (cork) {
      const cw = Math.min(titleW + 6, Math.max(...tl.map((l) => bodyWidth(l, scale))) + 12);
      rect(ctx, ix - 2, iy - 2, cw + 2, headH + 2, 'rgba(0,0,0,0.25)');
      rect(ctx, ix - 4, iy - 4, cw, headH + 1, P.paper);
      rect(ctx, ix - 4, iy + headH - 4, cw, 1, P.paperLo);
      pin(ctx, ix + Math.round(cw / 2) - 4, iy - 3);
    }
    tl.forEach((l, i) => drawBody(ctx, l, ix + (cork ? 2 : 0), iy + i * lineH, P.title, scale));
    // marker underline with a wobble
    const ulw = Math.min(titleW, Math.max(...tl.map((l) => bodyWidth(l, scale))));
    if (!cork) for (let x = 0; x < ulw; x++) rect(ctx, ix + x, iy + headH - 3 + (Math.floor(x / 9) % 3 === 1 ? 1 : 0), 1, 1, P.a);

    // ---- menu (Pokemon-style box, bottom right)
    const m = menu();
    cursor = Math.min(cursor, m.length - 1);
    const menuW = 92, menuH = m.length * 12 + 10;
    const mx = ix + iw - menuW + 2, my = sy + sh - menuH - 3;

    // ---- tags as sticky notes (bottom left)
    const tags = Array.isArray(d.tags) ? d.tags.map((s) => String(s).toUpperCase()) : [];
    const tagMaxX = mx - 6;
    const rows = [[]];
    let tx = 0;
    for (const t of tags) {
      const tw = textWidth(t) + 7;
      if (tx + tw > tagMaxX - ix && rows[rows.length - 1].length) { if (rows.length === 2) break; rows.push([]); tx = 0; }
      rows[rows.length - 1].push([t, tx, tw]);
      tx += tw + 3;
    }
    const tagsH = tags.length ? rows.length * 11 + 2 : 0;
    const tagsY = sy + sh - 4 - tagsH;

    // ---- doodle (left) + description (right), between header and tags
    const cTop = iy + headH + 3;
    const cBot = Math.min(tagsY, my) - 4;
    const avail = Math.max(20, cBot - cTop);
    const dw = Math.round(clamp(iw * 0.36, 60, 130));
    const dh = Math.max(20, Math.min(avail, Math.round(dw * 0.72)));
    const dxp = ix, dyp = cTop + Math.max(0, Math.floor((avail - dh) / 2));
    const img = bigDoodle(d, style, dw, dh);
    if (cork) { // graph-paper card
      rect(ctx, dxp + 2, dyp + 2, dw, dh, 'rgba(0,0,0,0.25)');
      rect(ctx, dxp, dyp, dw, dh, '#fdfbf4');
      ctx.fillStyle = '#dbe6f2';
      for (let gx = 4; gx < dw; gx += 6) ctx.fillRect(dxp + gx, dyp + 1, 1, dh - 2);
      for (let gy = 4; gy < dh; gy += 6) ctx.fillRect(dxp + 1, dyp + gy, dw - 2, 1);
      pin(ctx, dxp + Math.round(dw / 2), dyp - 1, '#2f6ad0');
    }
    const rw = Math.round(img.width * clamp(reveal, 0, 1));
    if (rw > 0) ctx.drawImage(img, 0, 0, rw, img.height, dxp, dyp, rw, img.height);
    if (reveal > 0 && reveal < 1 && !cork) { // the marker tip drawing it
      const px = dxp + rw, py = dyp + img.height / 2 + Math.sin(reveal * 40) * img.height * 0.3;
      rect(ctx, Math.round(px), Math.round(py) - 1, 2, 2, P.a);
    }

    // description, written out
    const descX = dxp + dw + 10;
    const descRight = ix + iw;
    const descW = descRight - descX;
    let noteX = descX, noteY = cTop, noteW = descW, noteH = cBot - cTop;
    if (cork) { noteX += 2; noteY += 2; noteW -= 6; noteH -= 2; }
    const textW = noteW - (cork ? 12 : 2);
    const cap = Math.max(1, Math.floor((noteH - (cork ? 8 : 2)) / BODY_LINE));
    const key = `${d.id}|${textW}|${cap}`;
    if (key !== layoutKey) {
      layoutKey = key;
      const lines = wrapBody(String(d.description || ''), textW);
      pages = [];
      for (let i = 0; i < lines.length; i += cap) pages.push(lines.slice(i, i + cap));
      if (!pages.length) pages.push(['']);
      page = Math.min(page, pages.length - 1);
    }
    if (cork) { // lined paper note
      rect(ctx, noteX + 2, noteY + 2, noteW, noteH, 'rgba(0,0,0,0.25)');
      rect(ctx, noteX, noteY, noteW, noteH, P.paper);
      for (let ly = noteY + 13; ly < noteY + noteH - 2; ly += BODY_LINE) rect(ctx, noteX + 2, ly, noteW - 4, 1, P.rule);
      rect(ctx, noteX + 8, noteY + 1, 1, noteH - 2, '#f0b0b0');
      pin(ctx, noteX + Math.round(noteW / 2), noteY - 1);
    }
    const tx0 = cork ? noteX + 11 : noteX;
    let left = Math.floor(shown);
    (pages[page] || []).forEach((ln, i) => {
      if (left <= 0) return;
      const part = ln.slice(0, left);
      left -= ln.length + 1;
      const jitter = 0;
      drawBody(ctx, part, tx0 + jitter, noteY + (cork ? 5 : 1) + i * BODY_LINE, ink);
      if (left <= 0 && !typingDone() && !cork) rect(ctx, tx0 + jitter + bodyWidth(part) + 1, noteY + i * BODY_LINE + 2, 2, 5, P.a); // pen tip
    });
    // a little "contents" checklist under the description, when there is room
    const used = (pages[page] || []).length * BODY_LINE + (cork ? 8 : 4);
    const nbs = d.notebooks || [];
    const listTop = noteY + used + 6;
    const listRows = Math.floor((noteY + noteH - 4 - listTop - 9) / 8);
    if (pages.length === 1 && typingDone() && nbs.length && listRows >= Math.min(2, nbs.length)) {
      const lx = tx0;
      drawText(ctx, 'CONTENTS', lx, listTop, cork ? '#8a7a6a' : P.faint);
      nbs.slice(0, listRows).forEach((nb, i) => {
        const yy = listTop + 9 + i * 8;
        rect(ctx, lx, yy, 5, 5, ink); rect(ctx, lx + 1, yy + 1, 3, 3, cork ? P.paper : P.surf);
        rect(ctx, lx + 1, yy + 2, 1, 1, P.b); rect(ctx, lx + 2, yy + 3, 1, 1, P.b); rect(ctx, lx + 3, yy + 1, 1, 2, P.b); rect(ctx, lx + 4, yy, 1, 1, P.b);
        let label = String(nb.label || `Part ${i + 1}`).toUpperCase();
        while (label.length > 2 && textWidth(label) > noteW - 14 - (cork ? 11 : 0)) label = label.slice(0, -1);
        drawText(ctx, label, lx + 8, yy, ink);
      });
      if (nbs.length > listRows) drawText(ctx, `+${nbs.length - listRows} MORE`, lx + 8, listTop + 9 + listRows * 8, cork ? '#8a7a6a' : P.faint);
    }
    if (pages.length > 1 && typingDone()) {
      const s = `${page + 1}/${pages.length}`;
      const px = noteX + noteW - textWidth(s) - 10, py = noteY + noteH - 7;
      drawText(ctx, s, px, py, cork ? '#8a7a6a' : P.faint);
      if (page < pages.length - 1 && Math.floor(performance.now() / 350) % 2 === 0) tri(ctx, px + textWidth(s) + 2, py + 1, 'down', ink, 3);
    }

    // tags
    rows.forEach((row, ri) => row.forEach(([t, ox, tw], i) => {
      const nx = ix + ox, ny = tagsY + ri * 11 + ((i + ri) % 2);
      stickyNote(ctx, nx, ny, tw, 9, NOTES[(i + ri * 2 + idx) % NOTES.length]);
      drawText(ctx, t, nx + 3, ny + 2, OUT);
    }));

    // menu
    boxFrame(ctx, mx, my, menuW, menuH);
    m.forEach((it, i) => {
      const yy = my + 6 + i * 12;
      const sel = i === cursor;
      if (sel) {
        rect(ctx, mx + 4, yy - 2, menuW - 8, 11, '#f7e9b8');
        if (Math.floor(performance.now() / 300) % 2 === 0 || !typingDone()) tri(ctx, mx + 6, yy, 'right', OUT, 4);
      }
      drawBody(ctx, it.label, mx + 14, yy, sel ? OUT : '#4a3a3a');
      if (it.ext) { // little "opens elsewhere" arrow
        const ax = mx + 14 + bodyWidth(it.label) + 3;
        rect(ctx, ax + 1, yy, 4, 1, '#4a3a3a'); rect(ctx, ax + 4, yy, 1, 4, '#4a3a3a');
        line(ctx, ax, yy + 4, ax + 3, yy + 1, '#4a3a3a');
      }
      hits.push({ x: mx + 3, y: yy - 2, w: menuW - 6, h: 12, run: () => { if (cursor !== i) { cursor = i; audio.blip(); } select(it); } });
    });

    // browse arrows on the sides
    if (items.length > 1) {
      const bob = Math.round(Math.sin(performance.now() / 220) * 1.5);
      const ay = Math.round(by + bh / 2 - 4);
      tri(ctx, bx - 8 - bob, ay, 'left', '#f0b429', 5);
      tri(ctx, bx + bw + 4 + bob, ay, 'right', '#f0b429', 5);
      hits.push({ x: 0, y: ay - 10, w: bx + 2, h: 30, run: () => browse(-1) });
      hits.push({ x: bx + bw - 2, y: ay - 10, w: W - bx - bw + 2, h: 30, run: () => browse(1) });
    }
    // tapping the board itself finishes the writing
    hits.push({ x: bx, y: by, w: bw, h: bh, run: () => { if (!typingDone()) { shown = pageText().length; reveal = 1; } else if (page < pages.length - 1) { page++; shown = 0; } } });

    // toast ("Opened GitHub in a new tab")
    if (toast) {
      const a = toast.t < 1.8 ? 1 : 1 - (toast.t - 1.8) / 0.4;
      ctx.globalAlpha = k * clamp(a, 0, 1);
      const tw = bodyWidth(toast.text) + 14;
      boxFrame(ctx, Math.round(W / 2 - tw / 2), by + 10, tw, 15);
      drawBody(ctx, toast.text, Math.round(W / 2 - tw / 2) + 7, by + 14, OUT);
    }
    ctx.globalAlpha = 1;

    // controls hint
    if (!pc) {
      const hint = game.touch ? '< > PROJECTS  A OK  B BACK' : '< > PROJECTS   ^ V CHOOSE   E OK   ESC BACK';
      drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, `rgba(201,176,116,${k.toFixed(2)})`);
    }
  }

  return mode;
}
