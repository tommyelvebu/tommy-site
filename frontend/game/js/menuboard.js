// menuboard.js - a chalk greenboard on the wall showing the live dinner tracker.
//
//   { "type": "menuboard", "x": 30, "y": 1, "w": 4, "name": "Dinner tracker 2026",
//     "fallback": [ { "dish": "Tacos", "count": 9 } ] }
//
// Data comes from GET /api/dinners ([{ count, dish }], the Google Sheet behind the old food page).
// The board shows the top 10 as a chalk menu with tally marks. If the API can't be reached
// (e.g. running locally without the backend) it says "the chef is away" and shows the fallback
// dishes as a sample. Dish names are drawn with the pixel font only - never as HTML.

import { TILE, rect, line, rng, makeCanvas, clamp, easeOut } from './draw.js';
import { drawBody, drawText, drawTextCentered, textWidth, bodyWidth, BODY_LINE } from './font.js';
import { base, wallSetup, fmtLabel, inside } from './propkit.js';
import { getDinners } from './api.js';

export const CH = { white: '#e8eee0', yellow: '#f0d060', pink: '#f4a0a0', blue: '#8fd0f0', faint: '#7fa888' };
export const BOARD = { frameDk: '#2c1a0e', frame: '#6e4524', frameHi: '#a8743f', surf: '#2f5d3a', surf2: '#2a5434', smudge: '#3a6a46' };
const DEFAULT_FALLBACK = [
  { dish: 'Taco Friday (sample)', count: 14 }, { dish: 'Chicken & rice (sample)', count: 11 },
  { dish: 'Big One Pizza (sample)', count: 8 }, { dish: 'Salmon + potatoes (sample)', count: 6 },
  { dish: 'Spaghetti bolognese (sample)', count: 4 },
];

// Tally marks: groups of five (four strokes + a slash). Returns the width used.
function tally(g, x, y, n, maxW, c) {
  let cx = x, drawn = 0;
  while (drawn < n) {
    const k = Math.min(5, n - drawn);
    if (cx + 11 > x + maxW) break;
    for (let i = 0; i < Math.min(4, k); i++) rect(g, cx + i * 2, y + ((i + drawn) % 3 === 0 ? 1 : 0), 1, 7, c);
    if (k === 5) line(g, cx - 1, y + 6, cx + 7, y + 1, c);
    drawn += k;
    cx += 11;
  }
  return { w: cx - x, drawn };
}

// Chalk texture: knock random pixels of the strokes back toward the board colour.
export function chalkify(cv, seed) {
  const g = cv.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, cv.width, cv.height);
  const d = img.data, r = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    if (r() < 0.16) d[i + 3] = 110;
  }
  g.putImageData(img, 0, 0);
}

// Static board surface (frame, green, smudges, tray) at w x h.
export function boardSurface(g, x, y, w, h, seed, ft = 3) {
  const r = rng(seed);
  rect(g, x, y, w, h, BOARD.frameDk);
  rect(g, x + 1, y + 1, w - 2, h - 2, BOARD.frame);
  rect(g, x + 1, y + 1, w - 2, 1, BOARD.frameHi);
  rect(g, x + ft, y + ft, w - 2 * ft, h - 2 * ft, BOARD.surf);
  for (let i = 0; i < (w * h) / 300; i++) rect(g, x + ft + Math.floor(r() * (w - 2 * ft - 12)), y + ft + Math.floor(r() * (h - 2 * ft - 3)), 6 + Math.floor(r() * 10), 2, r() < 0.5 ? BOARD.surf2 : BOARD.smudge);
}

// ---------------------------------------------------------------- prop
function makeMenuBoard(def, room) {
  const p = base(def, room, 'menuboard');
  p.title = def.name || 'Dinner tracker';
  p.label = def.label || `Read: ${fmtLabel(p.title)}`;
  p.w = Math.max(3, Math.min(6, def.w | 0 || 4));
  let h = 0;
  while (room.isWallTile(p.x, p.y + h)) h++;
  p.h = Math.max(1, h);
  wallSetup(p);
  p.fallback = (Array.isArray(def.fallback) && def.fallback.length ? def.fallback : DEFAULT_FALLBACK)
    .map((d) => ({ dish: String(d.dish || ''), count: Math.max(0, d.count | 0) })).sort((a, b) => b.count - a.count);
  p.state = 'idle'; // idle -> loading -> live | offline
  p.rows = [];
  const bx = p.x * TILE + 1, by = p.y * TILE + 3, bw = p.w * TILE - 2, bh = Math.min(p.h * TILE - 8, 34);
  p.rect = { x: bx, y: by, w: bw, h: bh };
  p.center = { x: bx + bw / 2, y: by + bh / 2 };
  p.arrowY = by - 9;
  let art = null;

  // small in-world version: "DINNERS" + the top three as tiny chalk rows with tally marks
  function paint() {
    art = makeCanvas(bw, bh + 3);
    const g = art.getContext('2d');
    boardSurface(g, 0, 0, bw, bh, p.seed, 2);
    const ink = makeCanvas(bw, bh);
    const k = ink.getContext('2d');
    drawTextCentered(k, 'DINNERS', bw / 2, 3, CH.yellow);
    rect(k, Math.round(bw / 2 - 13), 9, 26, 1, CH.white);
    const rows = p.state === 'live' ? p.rows : p.state === 'offline' ? p.fallback : [];
    if (rows.length) {
      rows.slice(0, 3).forEach((d, i) => {
        const y = 12 + i * 7;
        let name = d.dish.toUpperCase();
        while (name.length > 1 && 4 + textWidth(name) > Math.round(bw * 0.6) - 3) name = name.slice(0, -1);
        name = name.trimEnd();
        drawText(k, name, 4, y, CH.white);
        tally(k, Math.round(bw * 0.6), y - 1, Math.min(d.count, 10), bw * 0.4 - 4, CH.white);
      });
    } else {
      for (let i = 0; i < 3; i++) { const y = 13 + i * 7; for (let x = 4; x < bw * 0.55; x++) if ((x * 7 + i * 3) % 5 < 3) rect(k, x, y + Math.round(Math.sin(x * 0.7 + i) * 1), 1, 1, CH.faint); }
    }
    chalkify(ink, p.seed);
    g.drawImage(ink, 0, 0);
    rect(g, 2, bh, bw - 4, 2, BOARD.frame); rect(g, 2, bh, bw - 4, 1, BOARD.frameHi); // chalk tray
    rect(g, 6, bh - 1, 4, 1, '#ffffff'); rect(g, 12, bh - 1, 3, 1, CH.yellow);
  }
  paint();

  p.load = () => {
    if (p.state === 'loading' || p.state === 'live') return;
    p.state = 'loading';
    getDinners().then((res) => {
      if (res.ok) { p.state = 'live'; p.rows = res.rows.slice(0, 10); }
      else p.state = 'offline';
      paint();
    });
  };
  // fetch as soon as the room is built so the small board fills in while you walk over
  p.load();

  p.draw = (ctx, t) => {
    ctx.drawImage(art, bx, by);
    // a puff of chalk dust drifting down now and then
    const k = (t * 0.4 + p.seed % 10 / 10) % 1;
    if (k < 0.5) { ctx.fillStyle = 'rgba(232,238,224,0.5)'; ctx.fillRect(Math.round(bx + 8 + Math.sin(t) * 2), Math.round(by + bh + 2 + k * 14), 1, 1); }
  };
  p.createMode = (game) => createMenuMode(game, p);
  return p;
}

// ---------------------------------------------------------------- big chalk menu (examine)
function createMenuMode(game, p) {
  const { audio, camera } = game;
  let open = 0, closing = false, reveal = 0, lastRow = -1;
  let cache = null, cacheKey = '';
  let hits = [];
  p.load();
  camera.focus(p.center, 2);
  audio.open();

  const rows = () => (p.state === 'live' ? p.rows : p.state === 'offline' ? p.fallback.slice(0, 10) : []);
  const announce = () => {
    const r = rows();
    if (p.state === 'live') game.announce(`${p.title}. ${r.map((d, i) => `${i + 1}. ${d.dish}, ${d.count} times`).join('. ')}`);
    else if (p.state === 'offline') game.announce(`${p.title}. The chef is away - the live tracker could not be reached. Showing a sample menu.`);
  };
  let announcedState = '';

  // the whole chalk content rendered once per (state, size)
  function content(w, h) {
    const key = `${p.state}|${w}x${h}|${rows().length}`;
    if (key === cacheKey) return cache;
    cacheKey = key;
    const cv = makeCanvas(w, h);
    const g = cv.getContext('2d');
    const r = rows();
    const big = w >= 300 ? 2 : 1;
    const head = p.state === 'offline' ? 'THE CHEF IS AWAY' : String(p.title).toUpperCase();
    let y = 4;
    if (bodyWidth(head, big) <= w - 10) { drawBody(g, head, Math.round(w / 2 - bodyWidth(head, big) / 2), y, CH.yellow, big); y += big === 2 ? 17 : 10; }
    else { drawBody(g, head, Math.round(w / 2 - bodyWidth(head) / 2), y, CH.yellow); y += 10; }
    const sub = p.state === 'live' ? 'TIMES EATEN THIS YEAR - LIVE FROM THE SPREADSHEET'
      : p.state === 'offline' ? 'THE TRACKER IS OFFLINE - HERE IS A SAMPLE MENU' : '';
    if (sub) { let s = sub; while (textWidth(s) > w - 8) s = s.slice(0, -1); drawTextCentered(g, s, w / 2, y, CH.faint); }
    y += 8;
    // wobbly chalk rule
    for (let x = 8; x < w - 8; x++) rect(g, x, y + (Math.floor(x / 11) % 3 === 1 ? 1 : 0), 1, 1, CH.white);
    y += 5;
    const rowsTop = y;
    const rowH = clamp(Math.floor((h - rowsTop - 4) / Math.max(1, Math.min(10, r.length))), 9, 13);
    const fit = Math.min(r.length, Math.floor((h - rowsTop - 2) / rowH));
    const nameW = Math.round(w * 0.46), tallyX = 22 + nameW + 4, countX = w - 8;
    const colors = [CH.white, CH.pink, CH.blue, CH.yellow];
    r.slice(0, fit).forEach((d, i) => {
      const yy = rowsTop + i * rowH;
      drawText(g, `${i + 1}.`, 6, yy + 2, CH.faint);
      let name = d.dish;
      while (name.length > 1 && bodyWidth(name) > nameW) name = name.slice(0, -2) + '.';
      drawBody(g, name, 20, yy, i === 0 ? CH.yellow : CH.white);
      const room = countX - 14 - tallyX;
      const t = tally(g, tallyX, yy, d.count, room, colors[i % colors.length]);
      if (t.drawn < d.count) drawText(g, `+${d.count - t.drawn}`, tallyX + t.w, yy + 2, CH.faint);
      const cs = String(d.count);
      drawText(g, cs, countX - textWidth(cs), yy + 2, CH.yellow);
    });
    if (fit < r.length) drawTextCentered(g, `+${r.length - fit} MORE`, w / 2, h - 7, CH.faint);
    // doodle: fork + knife in the corner
    if (w > 220) {
      const fx = w - 18, fy = 6;
      rect(g, fx, fy, 1, 12, CH.white); for (const dx of [-2, 0, 2]) rect(g, fx + dx, fy, 1, 4, CH.white); rect(g, fx - 2, fy + 4, 5, 1, CH.white);
      rect(g, fx + 6, fy, 2, 6, CH.white); rect(g, fx + 6, fy + 6, 1, 6, CH.white);
    }
    chalkify(cv, p.seed + 1);
    cache = { cv, rowsTop, rowH, fit };
    return cache;
  }

  const mode = {
    name: 'menuboard',
    prop: p,
    get state() { return p.state; },
    update(dt) {
      if (closing) { open -= dt * 6; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 4.5);
      if (open >= 1 && p.state !== 'loading' && p.state !== 'idle') {
        reveal = Math.min(12, reveal + dt * 4);
        const row = Math.floor(reveal);
        if (row !== lastRow) { lastRow = row; if (row <= rows().length) audio.chalk(); }
      }
      if (p.state !== announcedState && (p.state === 'live' || p.state === 'offline')) { announcedState = p.state; announce(); }
    },
    action() { if (reveal < 11) { reveal = 12; return; } mode.back(); },
    back() { if (!closing) { closing = true; camera.unfocus(); audio.close(); } },
    dir() {},
    click(x, y) { const h = inside(hits, x, y); if (h) { h.run(); return true; } return false; },
    draw(ctx, view) {
      hits = [];
      const W = view.w, H = view.h;
      const k = easeOut(clamp(open, 0, 1));
      ctx.fillStyle = `rgba(8,6,12,${(0.7 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      if (k < 0.02) return;
      ctx.globalAlpha = k;
      const bw = Math.min(W - 20, 380), bh = Math.min(H - 18, 210);
      const bx = Math.round((W - bw) / 2), by = 4 + Math.round((1 - k) * 24);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(bx + 4, by + 4, bw, bh);
      boardSurface(ctx, bx, by, bw, bh, p.seed, 5);
      rect(ctx, bx + 5, by + bh - 6, bw - 10, 2, BOARD.frame); rect(ctx, bx + 5, by + bh - 6, bw - 10, 1, BOARD.frameHi);
      rect(ctx, bx + 14, by + bh - 7, 6, 1, '#ffffff'); rect(ctx, bx + 24, by + bh - 7, 4, 1, CH.yellow); rect(ctx, bx + 32, by + bh - 7, 3, 1, CH.pink);
      const iw = bw - 14, ih = bh - 16, ix = bx + 7, iy = by + 6;
      if (p.state === 'loading' || p.state === 'idle') {
        const msg = 'SHARPENING THE CHALK' + '.'.repeat(1 + (Math.floor(performance.now() / 300) % 3));
        drawText(ctx, msg, Math.round(W / 2 - textWidth('SHARPENING THE CHALK...') / 2), Math.round(by + bh / 2 - 3), CH.white);
      } else {
        const c = content(iw, ih);
        // header always, rows appear one by one as if chalked in
        const shownRows = Math.max(0, reveal - 1);
        const full = Math.floor(shownRows);
        const yCut = c.rowsTop + full * c.rowH;
        ctx.drawImage(c.cv, 0, 0, iw, Math.min(ih, yCut), ix, iy, iw, Math.min(ih, yCut));
        if (full < c.fit) {
          const part = Math.round(iw * (shownRows - full));
          if (part > 0) ctx.drawImage(c.cv, 0, yCut, part, c.rowH, ix, iy + yCut, part, c.rowH);
        } else if (yCut < ih) ctx.drawImage(c.cv, 0, yCut, iw, ih - yCut, ix, iy + yCut, iw, ih - yCut);
      }
      ctx.globalAlpha = 1;
      hits.push({ x: bx, y: by, w: bw, h: bh, run: () => mode.action() });
      const hint = game.touch ? 'A / B BACK' : 'E / ESC BACK';
      drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, `rgba(201,176,116,${k.toFixed(2)})`);
    },
  };
  return mode;
}

export const MENUBOARD_PROPS = { menuboard: makeMenuBoard };
