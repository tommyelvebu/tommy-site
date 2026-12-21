// progressboard.js - a chalk greenboard on the wall: chalk formulas on the left half, a learning
// platform's progress (level, rank, path progress) on the right half. Text only, no logos.
//
//   { "type": "progressboard", "x": 7, "y": 1, "w": 6, "name": "Boot.dev",
//     "level": 63, "status": "Arcanist",
//     "path": { "name": "Back-end developer path", "done": 11, "total": 25 },
//     "courses": [], "link": { "href": "https://www.boot.dev", "label": "boot.dev" } }
//
// w 5-8 tiles; the board uses the wall rows from y down (put it on W tiles, used from the floor
// row below). E zooms into a big chalk board: level badge, rank, the path with a segmented
// progress bar (one cell per course/project) and a checklist of `courses` (only drawn when you
// list some - names are never invented). The menu offers "Open <link>" (new tab) and "Back".
//   up/down choose   E ok   ESC back

import { TILE, rect, makeCanvas, clamp, easeOut } from './draw.js';
import { drawBody, drawText, drawTextCentered, textWidth, bodyWidth } from './font.js';
import { base, wallSetup, fmtLabel, inside, tri, openLink } from './propkit.js';
import { CH, BOARD, chalkify, boardSurface } from './menuboard.js';

const SCRIBBLES = ['E[X] = SUM X P(X)', 'Y = BX + E', 'P(A|B)', 'R2 = 0.97', 'H0: MU = 0', 'O(N LOG N)'];

// wobbly hand-drawn horizontal chalk line
function chalkLine(g, x, y, w, c) { for (let i = 0; i < w; i++) rect(g, x + i, y + (Math.floor(i / 9) % 3 === 1 ? 1 : 0), 1, 1, c); }

// segmented bar: `total` cells, `done` filled. Returns nothing; cells shrink to fit `w`.
function segBar(g, x, y, w, h, done, total, fill, empty) {
  const n = Math.max(1, total);
  const gap = w >= 2 * n - 1 ? 1 : 0; // tiny boards: cells touch instead of overflowing
  const cw = Math.max(1, Math.floor((w - gap * (n - 1)) / n));
  const used = n * cw + gap * (n - 1);
  let cx = x + Math.floor((w - used) / 2);
  rect(g, cx - 2, y - 2, used + 4, h + 4, empty);
  rect(g, cx - 1, y - 1, used + 2, h + 2, BOARD.surf);
  for (let i = 0; i < n; i++, cx += cw + gap) {
    if (i < done) rect(g, cx, y, cw, h, fill);
    else { rect(g, cx, y, cw, 1, empty); rect(g, cx, y + h - 1, cw, 1, empty); }
  }
}

function makeProgressBoard(def, room) {
  const p = base(def, room, 'progressboard');
  p.title = def.name || 'Progress';
  p.level = Math.max(0, def.level | 0);
  p.status = String(def.status || '');
  const path = def.path || {};
  p.path = { name: String(path.name || ''), done: Math.max(0, path.done | 0), total: Math.max(1, path.total | 0 || 1) };
  p.path.done = Math.min(p.path.done, p.path.total);
  p.courses = Array.isArray(def.courses) ? def.courses.map((c) => (typeof c === 'string' ? { name: c, done: true } : { name: String(c.name || ''), done: c.done !== false })).filter((c) => c.name) : [];
  const href = def.link && def.link.href ? def.link.href : typeof def.link === 'string' ? def.link : 'https://www.boot.dev';
  p.link = { href, label: (def.link && def.link.label) || href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') };
  p.label = def.label || `Read: ${fmtLabel(p.title)} progress`;
  p.w = Math.max(5, Math.min(8, def.w | 0 || 6));
  let h = 0;
  while (room.isWallTile(p.x, p.y + h)) h++;
  p.h = Math.max(1, h);
  wallSetup(p);

  const bx = p.x * TILE + 1, by = p.y * TILE + 4, bw = p.w * TILE - 2, bh = Math.min(p.h * TILE - 8, 40);
  p.rect = { x: bx, y: by, w: bw, h: bh };
  p.center = { x: bx + bw * 0.75, y: by + bh / 2 };
  p.arrowY = by - 9;
  p.near = 0;
  const pct = Math.round((100 * p.path.done) / p.path.total);

  // small in-world board, pre-rendered once
  const art = makeCanvas(bw, bh + 3);
  {
    const g = art.getContext('2d');
    boardSurface(g, 0, 0, bw, bh, p.seed, 2);
    const ink = makeCanvas(bw, bh);
    const k = ink.getContext('2d');
    const half = Math.floor(bw / 2);
    // left half: the old formulas, whatever fits
    let y = 4;
    for (const s of SCRIBBLES) { if (y > bh - 20) break; if (textWidth(s) <= half - 6) { drawText(k, s, 4, y, CH.white); y += 8; } }
    for (let x = 6; x < half - 6; x++) rect(k, x, bh - 6 - Math.round(5 * Math.exp(-((x - half / 2) ** 2) / 60)), 1, 1, CH.white); // bell curve
    rect(k, 6, bh - 5, half - 12, 1, CH.faint);
    for (let yy = 3; yy < bh - 3; yy += 2) rect(k, half, yy, 1, 1, CH.faint);                                              // divider
    // right half: platform, level, rank, progress
    const rx = half + 3, rw = bw - half - 6, cx = rx + rw / 2;
    const fit = (s) => { let t = s.toUpperCase(); while (t.length > 1 && textWidth(t) > rw) t = t.slice(0, -1); return t; };
    drawTextCentered(k, fit(p.title), cx, 3, CH.yellow);
    const lv = `LVL ${p.level}`;
    if (bodyWidth(lv, 1) <= rw) drawBody(k, lv, Math.round(cx - bodyWidth(lv) / 2), 9, CH.white);
    drawTextCentered(k, fit(p.status), cx, 18, CH.pink);
    segBar(k, rx + 2, 26, rw - 4, 2, p.path.done, p.path.total, CH.blue, CH.faint);
    drawTextCentered(k, `${p.path.done}/${p.path.total}`, cx, 32, CH.white);
    chalkify(ink, p.seed);
    g.drawImage(ink, 0, 0);
    rect(g, 2, bh, bw - 4, 2, BOARD.frame); rect(g, 2, bh, bw - 4, 1, BOARD.frameHi); // chalk tray
    rect(g, bw - 12, bh - 1, 4, 1, '#ffffff'); rect(g, bw - 18, bh - 1, 3, 1, CH.blue);
  }

  p.update = (dt, t, player) => {
    if (!player) return;
    const dx = Math.abs(player.x / TILE + 0.5 - (p.x + p.w / 2));
    const dy = player.y / TILE - (p.y + p.h);
    const want = dx <= p.w / 2 + 1.5 && dy < 2.5 ? 1 : 0;
    p.near += (want - p.near) * Math.min(1, dt * 6);
  };
  p.draw = (ctx, t) => {
    ctx.drawImage(art, bx, by);
    // soft glow over the progress half when you walk up, plus drifting chalk dust
    if (p.near > 0.02) {
      ctx.fillStyle = `rgba(143,208,240,${(0.10 * p.near * (0.8 + 0.2 * Math.sin(t * 3))).toFixed(3)})`;
      ctx.fillRect(bx + Math.floor(bw / 2) + 1, by + 2, Math.ceil(bw / 2) - 3, bh - 4);
    }
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.35 + i * 0.5 + (p.seed % 10) / 10) % 1;
      if (k < 0.6) { ctx.fillStyle = 'rgba(232,238,224,0.55)'; ctx.fillRect(Math.round(bx + bw - 14 - i * 20 + Math.sin(t + i) * 2), Math.round(by + bh + 2 + k * 14), 1, 1); }
    }
  };
  p.createMode = (game) => createProgressMode(game, p, pct);
  return p;
}

// ---------------------------------------------------------------- big chalk board (examine)
function createProgressMode(game, p, pct) {
  const { audio, camera } = game;
  let open = 0, closing = false, reveal = 0, cursor = 0, toast = null;
  let cache = null, cacheKey = '', hits = [];
  const items = [{ id: 'open', label: `Open ${p.link.label}`, ext: true }, { id: 'back', label: 'Back' }];
  camera.focus(p.center, 2);
  audio.open();
  game.announce(`${p.title}. Level ${p.level}, ${p.status}. ${p.path.name}: ${p.path.done} of ${p.path.total} courses and projects done, ${pct} percent.${p.courses.length ? ' Courses: ' + p.courses.map((c) => c.name).join(', ') + '.' : ''}`);

  function content(w, h) {
    const key = `${w}x${h}`;
    if (key === cacheKey) return cache;
    cacheKey = key;
    const cv = makeCanvas(w, h);
    const g = cv.getContext('2d');
    const big = w >= 300 ? 2 : 1;
    // header
    const head = p.title.toUpperCase();
    drawBody(g, head, Math.round(w / 2 - bodyWidth(head, big) / 2), 3, CH.yellow, big);
    let y = big === 2 ? 20 : 13;
    chalkLine(g, 8, y, w - 16, CH.white);
    y += 7;
    // level badge (chalk circle) + rank on the left
    const r = 24, bcx = 10 + r, bcy = y + r + 2;
    for (let a = 0; a < 64; a++) { const t = (a / 64) * Math.PI * 2; rect(g, Math.round(bcx + Math.cos(t) * r), Math.round(bcy + Math.sin(t) * r), 1, 1, CH.white); }
    for (let a = 0; a < 48; a++) { const t = (a / 48) * Math.PI * 2; rect(g, Math.round(bcx + Math.cos(t) * (r - 3)), Math.round(bcy + Math.sin(t) * (r - 3)), 1, 1, CH.faint); }
    drawTextCentered(g, 'LEVEL', bcx, bcy - 13, CH.faint);
    const lv = String(p.level);
    drawBody(g, lv, Math.round(bcx - bodyWidth(lv, 2) / 2), bcy - 6, CH.white, 2);
    drawTextCentered(g, 'RANK', bcx, bcy + r + 7, CH.faint);
    let st = p.status.toUpperCase();
    while (st.length > 1 && bodyWidth(st) > 2 * r + 16) st = st.slice(0, -1);
    drawBody(g, st, Math.round(bcx - bodyWidth(st) / 2), bcy + r + 15, CH.pink);
    // path + segmented bar on the right
    const rx = bcx + r + 16, rw = w - rx - 8;
    let ry = y + 2;
    drawText(g, 'PATH', rx, ry, CH.faint); ry += 8;
    let pn = p.path.name;
    while (pn.length > 1 && bodyWidth(pn) > rw) pn = pn.slice(0, -2) + '.';
    drawBody(g, pn, rx, ry, CH.white); ry += 14;
    segBar(g, rx + 2, ry, rw - 4, 7, p.path.done, p.path.total, CH.blue, CH.faint); ry += 13;
    const frac = `${p.path.done}/${p.path.total} (${pct}%)`;
    drawBody(g, frac, rx, ry, CH.yellow);
    const left = p.path.total - p.path.done;
    const togo = left ? `${left} TO GO` : 'PATH COMPLETE!';
    drawText(g, togo, rx + rw - textWidth(togo), ry + 2, CH.faint);
    ry += 14;
    // checklist (only real names from the room JSON)
    if (p.courses.length) {
      drawText(g, 'COURSES', rx, ry, CH.faint); ry += 9;
      const colW = Math.floor(rw / 2);
      const rows = Math.max(1, Math.floor((h - ry - 2) / 10));
      p.courses.slice(0, rows * 2).forEach((c, i) => {
        const cx = rx + Math.floor(i / rows) * colW, cy = ry + (i % rows) * 10;
        rect(g, cx, cy + 1, 6, 6, CH.white); rect(g, cx + 1, cy + 2, 4, 4, BOARD.surf);
        if (c.done) { rect(g, cx + 1, cy + 4, 1, 1, CH.yellow); rect(g, cx + 2, cy + 5, 1, 1, CH.yellow); rect(g, cx + 3, cy + 2, 1, 3, CH.yellow); rect(g, cx + 4, cy + 1, 1, 2, CH.yellow); }
        let n = c.name;
        while (n.length > 1 && textWidth(n.toUpperCase()) > colW - 12) n = n.slice(0, -1);
        drawText(g, n.toUpperCase(), cx + 9, cy + 1, c.done ? CH.white : CH.faint);
      });
    }
    chalkify(cv, p.seed + 3);
    cache = cv;
    return cv;
  }

  function choose(i) {
    const it = items[i];
    if (!it) return;
    if (it.id === 'back') { mode.back(); return; }
    openLink(p.link);
    audio.open();
    toast = { text: 'Opened in a new tab', t: 0 };
  }

  const mode = {
    name: 'progressboard',
    prop: p,
    get cursor() { return cursor; },
    get toast() { return toast && toast.text; },
    update(dt) {
      if (closing) { open -= dt * 6; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 4.5);
      if (open >= 1 && reveal < 1) { const before = reveal; reveal = Math.min(1, reveal + dt * 1.6); if (before === 0) audio.chalk(); }
      if (toast) { toast.t += dt; if (toast.t > 2) toast = null; }
    },
    action() { if (reveal < 1) { reveal = 1; return; } choose(cursor); },
    back() { if (!closing) { closing = true; camera.unfocus(); audio.close(); } },
    dir(d) {
      if (d === 'up' || d === 'left') { if (cursor > 0) { cursor--; audio.blip(); } }
      if (d === 'down' || d === 'right') { if (cursor < items.length - 1) { cursor++; audio.blip(); } }
    },
    click(x, y) { const h = inside(hits, x, y); if (h) { h.run(); return true; } return false; },
    hover(x, y) { return !!inside(hits, x, y); },
    draw(ctx, view) {
      hits = [];
      const W = view.w, H = view.h;
      const k = easeOut(clamp(open, 0, 1));
      ctx.fillStyle = `rgba(8,6,12,${(0.7 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      if (k < 0.02) return;
      ctx.globalAlpha = k;
      const bw = Math.min(W - 20, 380), bh = Math.min(H - 18, 200);
      const bx = Math.round((W - bw) / 2), by = 4 + Math.round((1 - k) * 24);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(bx + 4, by + 4, bw, bh);
      boardSurface(ctx, bx, by, bw, bh, p.seed, 5);
      rect(ctx, bx + 5, by + bh - 6, bw - 10, 2, BOARD.frame); rect(ctx, bx + 5, by + bh - 6, bw - 10, 1, BOARD.frameHi);
      const iw = bw - 14, ih = bh - 16, ix = bx + 7, iy = by + 6;
      // chalk it in left to right
      const c = content(iw, ih);
      const cut = Math.round(iw * easeOut(reveal));
      if (cut > 0) ctx.drawImage(c, 0, 0, cut, ih, ix, iy, cut, ih);
      // menu (bottom right, on the board)
      if (reveal >= 1) {
        const mw = Math.max(...items.map((m) => bodyWidth(m.label))) + 24, mh = items.length * 12 + 6;
        const mx = bx + bw - mw - 10, my = by + bh - mh - 10;
        rect(ctx, mx, my, mw, mh, CH.white); rect(ctx, mx + 1, my + 1, mw - 2, mh - 2, '#24482d');
        items.forEach((m, i) => {
          const ly = my + 4 + i * 12, on = i === cursor;
          if (on) { rect(ctx, mx + 2, ly - 1, mw - 4, 11, '#3a6a46'); tri(ctx, mx + 5, ly + 1, 'right', CH.yellow, 4); }
          drawBody(ctx, m.label, mx + 12, ly, on ? CH.yellow : CH.white);
          if (m.ext) { const ax = mx + 12 + bodyWidth(m.label) + 3; rect(ctx, ax + 1, ly, 4, 1, CH.white); rect(ctx, ax + 4, ly, 1, 4, CH.white); rect(ctx, ax + 1, ly + 3, 1, 1, CH.white); rect(ctx, ax + 2, ly + 2, 1, 1, CH.white); rect(ctx, ax + 3, ly + 1, 1, 1, CH.white); }
          hits.push({ x: mx, y: ly - 1, w: mw, h: 12, run: () => { cursor = i; choose(i); } });
        });
        if (toast) drawText(ctx, toast.text.toUpperCase(), mx + mw - textWidth(toast.text.toUpperCase()), my - 9, CH.yellow);
      }
      ctx.globalAlpha = 1;
      const hint = game.touch ? 'D-PAD CHOOSE   A OK   B BACK' : 'UP/DOWN CHOOSE   E OK   ESC BACK';
      drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, `rgba(201,176,116,${k.toFixed(2)})`);
    },
  };
  return mode;
}

export const PROGRESSBOARD_PROPS = { progressboard: makeProgressBoard };
