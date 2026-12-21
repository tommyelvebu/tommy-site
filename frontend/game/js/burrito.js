// burrito.js - the "spinning burrito" prank screen for desks with  "screen": "burrito".
//
// drawSmallBurritoScreen() fills a desk's tiny in-world monitor (a burrito flipping on a bright
// page). createBurritoMode() is the close-up you get with E: the camera leans in, a pixel
// monitor fills the view with a little retro browser (made-up address, no real site's assets)
// where a pixel-art burrito spins forever, and the desk's `text` types out as a caption below.
//   E: finish the caption / close     ESC (B): close

import { rect, makeCanvas, clamp, easeOut } from './draw.js';
import { drawText, textWidth, drawBody, wrapBody, BODY_LINE } from './font.js';
import { twinkle, boxFrame, OUT } from './propkit.js';

const URL = 'http://spinning-burrito.example';

// 40 x 18 pixel burrito: foil-wrapped right end, tortilla with fold lines, filling peeking out left.
let BURRITO = null;
function burritoSprite() {
  if (BURRITO) return BURRITO;
  const c = makeCanvas(40, 18);
  const g = c.getContext('2d');
  // body outline + tortilla
  rect(g, 4, 2, 30, 14, OUT); rect(g, 3, 4, 1, 10, OUT); rect(g, 34, 3, 2, 12, OUT);
  rect(g, 4, 3, 30, 12, '#e8c27a'); rect(g, 4, 3, 30, 2, '#f6dca0'); rect(g, 4, 13, 30, 2, '#c9a05a');
  for (const x of [10, 17, 24]) { rect(g, x, 4, 1, 9, '#d4ad66'); rect(g, x + 1, 5, 1, 1, '#f6dca0'); } // folds
  for (const [x, y] of [[8, 7], [14, 10], [21, 6], [27, 9], [12, 5]]) rect(g, x, y, 1, 1, '#b8884a');   // toasted spots
  // open end: rice, beans, salsa, lettuce
  rect(g, 1, 5, 3, 8, OUT); rect(g, 2, 6, 3, 6, '#fbf7ec');
  rect(g, 2, 7, 1, 1, '#5a2a1a'); rect(g, 3, 9, 1, 1, '#5a2a1a'); rect(g, 2, 10, 1, 1, '#c83a3a'); rect(g, 4, 7, 1, 2, '#5fb85a');
  // foil end
  rect(g, 30, 2, 8, 14, OUT); rect(g, 31, 3, 6, 12, '#c9ced8'); rect(g, 31, 3, 6, 2, '#eef0f4');
  for (const [x, y] of [[32, 6], [34, 9], [33, 12], [35, 5]]) rect(g, x, y, 1, 1, '#8c939e');
  rect(g, 38, 6, 2, 6, OUT); rect(g, 38, 7, 1, 4, '#c9ced8');  // twisted foil tip
  BURRITO = c;
  return c;
}

// Desk monitor (sx, sy = top-left of the 18 x 10 screen): bright page + a burrito flipping.
export function drawSmallBurritoScreen(ctx, sx, sy, t) {
  rect(ctx, sx, sy, 18, 10, '#fff4c2');
  rect(ctx, sx, sy, 18, 2, '#c9ced8'); rect(ctx, sx + 1, sy, 1, 1, '#e8423a'); rect(ctx, sx + 3, sy, 1, 1, '#f0b429');
  const k = Math.cos(t * 4);
  const w = Math.max(1, Math.round(Math.abs(k) * 12));
  const b = burritoSprite();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (k < 0) { ctx.translate(sx + 9 + w / 2, 0); ctx.scale(-1, 1); ctx.drawImage(b, 0, 0, 40, 18, 0, sy + 3, w, 6); }
  else ctx.drawImage(b, 0, 0, 40, 18, sx + 9 - w / 2, sy + 3, w, 6);
  ctx.restore();
}

export function createBurritoMode(game, p) {
  const { audio, camera } = game;
  let open = 0, closing = false, shown = 0, lastBlip = 0;
  const caption = p.text || 'This is my favorite thing to do when coworkers don\u2019t close their laptops.';
  // low-res buffer the burrito is rotated into, then scaled up with nearest-neighbour
  const buf = makeCanvas(56, 56);
  const bg = buf.getContext('2d');
  camera.focus(p.center, 3);
  audio.open();
  game.announce(`${p.title}: a browser with a spinning burrito. ${caption}`);

  const mode = {
    name: 'burrito',
    prop: p,
    get shown() { return shown; },
    update(dt) {
      if (closing) { open -= dt * 6; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 4);
      if (open >= 1 && shown < caption.length) {
        shown = Math.min(caption.length, shown + dt * 38);
        if (Math.floor(shown) - lastBlip >= 3) { lastBlip = Math.floor(shown); audio.blip(); }
      }
    },
    action() { if (shown < caption.length) { shown = caption.length; return; } mode.back(); },
    back() { if (!closing) { closing = true; camera.unfocus(); audio.close(); } },
    dir() {},
    click() { mode.action(); return true; },
    draw(ctx, view) {
      const t = performance.now() / 1000;
      const W = view.w, H = view.h, k = easeOut(clamp(open, 0, 1));
      ctx.fillStyle = `rgba(8,6,12,${(0.72 * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
      if (k < 0.02) return;
      ctx.globalAlpha = k;
      // monitor
      const capLines = wrapBody(caption, Math.min(W - 40, 300));
      const capH = capLines.length * BODY_LINE + 10;
      const mw = Math.min(W - 24, 330), mh = Math.min(H - capH - 26, 190);
      const mx = Math.round((W - mw) / 2), my = 4 + Math.round((1 - k) * 16);
      rect(ctx, mx - 3, my - 3, mw + 6, mh + 10, '#1a1a1f'); rect(ctx, mx - 3, my - 3, mw + 6, 1, '#3c4048');
      rect(ctx, mx + mw / 2 - 2, my + mh + 4, 4, 1, '#5b606b');                       // power LED strip
      // browser chrome
      rect(ctx, mx, my, mw, 16, '#c9ced8'); rect(ctx, mx, my + 15, mw, 1, '#8c939e');
      ['#e8423a', '#f0b429', '#5fb85a'].forEach((c, i) => rect(ctx, mx + 4 + i * 6, my + 3, 4, 4, c));
      rect(ctx, mx + 24, my + 2, Math.min(mw - 30, textWidth(URL) + 10), 9, '#ffffff');
      drawText(ctx, URL, mx + 29, my + 4, '#3c4048');
      // page: plain bright background that slowly cycles through a few happy colours
      const cols = ['#fff4c2', '#c9f0ff', '#ffd6e8', '#d8ffc9'];
      const pc = cols[Math.floor(t / 2.5) % cols.length];
      const px = mx, py = my + 16, pw = mw, ph = mh - 16;
      rect(ctx, px, py, pw, ph, pc);
      // the burrito: rotate into the low-res buffer, then blow it up (chunky pixels)
      bg.clearRect(0, 0, 56, 56);
      bg.save();
      bg.imageSmoothingEnabled = false;
      bg.translate(28, 28);
      bg.rotate(t * 2.6);
      bg.drawImage(burritoSprite(), -20, -9);
      bg.restore();
      const S = Math.max(1, Math.floor(Math.min(pw, ph - 10) / 56));
      const shake = Math.sin(t * 31) > 0.85 ? 1 : 0;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, Math.round(px + pw / 2 - 28 * S) + shake, Math.round(py + ph / 2 - 28 * S), 56 * S, 56 * S);
      for (let i = 0; i < 6; i++) {
        const a = t * 1.3 + i * 1.05;
        twinkle(ctx, Math.round(px + pw / 2 + Math.cos(a) * (32 * S)), Math.round(py + ph / 2 + Math.sin(a) * (24 * S)), Math.sin(t * 4 + i * 2) * 1.3, '#f0b429');
      }
      const counter = `YOU HAVE BEEN SPINNING FOR ${Math.floor(t % 100000)} S`;
      if (textWidth(counter) < pw - 8) drawText(ctx, counter, Math.round(px + pw / 2 - textWidth(counter) / 2), py + ph - 8, '#8c939e');
      // caption box with the typewriter line
      const cw = Math.min(W - 24, 316), cx = Math.round((W - cw) / 2), cy = my + mh + 12;
      boxFrame(ctx, cx, cy, cw, capH);
      let left = Math.floor(shown);
      capLines.forEach((l, i) => {
        if (left <= 0) return;
        drawBody(ctx, l.slice(0, left), cx + 7, cy + 5 + i * BODY_LINE, OUT);
        left -= l.length + 1;
      });
      ctx.globalAlpha = 1;
      const hint = game.touch ? 'A / B BACK' : 'E / ESC BACK';
      drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, '#c9b074');
    },
  };
  return mode;
}
