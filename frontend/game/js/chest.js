// chest.js - a treasure chest holding the gym programs.
//
//   { "type": "chest", "x": 30, "y": 7, "name": "The Program Vault", "intro": "...",
//     "programs": [ { "title": "...", "summary": "...", "pages": ["..."], "link": { "href": "...", "label": "Google Sheets" } } ] }
//
// E at the chest: the camera leans in, the lid creaks open with a burst of sparkles and a little
// fanfare, then a pixel menu lets you pick a program. The chosen program is shown on a clipboard
// in handwriting (paged), with a button that opens the real spreadsheet.
//   menu:      up/down choose   E pick   ESC close the chest
//   clipboard: <- -> page       up/down choose button   E ok   ESC back to the menu

import { TILE, rect, line, clamp, easeOut } from './draw.js';
import { drawBody, drawText, textWidth, bodyWidth, wrapBody, drawScript, BODY_LINE } from './font.js';
import { OUT, base, fmtLabel, twinkle, boxFrame, tri, openLink, inside } from './propkit.js';

const WOOD = { dk: '#3a2314', mid: '#8a5a2e', hi: '#a8743f', lo: '#6e4524' };
const GOLD = { dk: '#8a5a10', mid: '#f0b429', hi: '#fff2b0', lo: '#c48a1a' };

// ---------------------------------------------------------------- art
// Chest with its bottom edge at (x, bottom), 20 px wide. k = lid openness 0..1.
function drawChest(ctx, x, bottom, k, t) {
  const y = bottom - 12; // top of the body
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x + 1, bottom, 18, 2);
  // open: lid stands up behind the body showing its red lining, gold glow inside
  const lidH = Math.round(6 + 7 * k); // 6 = closed (top visible) .. 13 = standing up
  if (k > 0.05) {
    const ly = y - lidH;
    rect(ctx, x + 1, ly, 18, lidH + 1, OUT);
    rect(ctx, x + 2, ly + 1, 16, lidH - 1, k > 0.5 ? '#6e1e22' : WOOD.lo);
    rect(ctx, x + 2, ly + 1, 16, 1, GOLD.lo);
    if (k > 0.5) for (let yy = ly + 3; yy < y - 1; yy += 3) rect(ctx, x + 3, yy, 14, 1, '#8e2a2a');
    // treasure peeking out: coins + a rolled program
    rect(ctx, x + 2, y - 2, 16, 3, GOLD.mid);
    for (let i = 0; i < 6; i++) rect(ctx, x + 3 + i * 2 + (i % 2), y - 3 + (i % 2), 2, 1, GOLD.hi);
    rect(ctx, x + 12, y - 5, 5, 3, '#efe2bd'); rect(ctx, x + 12, y - 5, 1, 3, '#a8262a');
    const glow = 0.18 + 0.1 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(255,226,140,${(glow * k).toFixed(3)})`;
    ctx.fillRect(x + 2, y - 10, 16, 9);
  } else {
    // closed lid: rounded top with gold bands
    rect(ctx, x + 1, y - 6, 18, 7, OUT);
    rect(ctx, x + 2, y - 5, 16, 5, WOOD.hi);
    rect(ctx, x + 2, y - 5, 16, 1, '#c98f52');
    rect(ctx, x + 2, y - 1, 16, 1, WOOD.lo);
    rect(ctx, x + 4, y - 6, 2, 7, GOLD.mid); rect(ctx, x + 14, y - 6, 2, 7, GOLD.mid);
  }
  // body
  rect(ctx, x + 1, y, 18, 12, OUT);
  rect(ctx, x + 2, y + 1, 16, 10, WOOD.mid);
  rect(ctx, x + 2, y + 5, 16, 1, WOOD.lo);
  rect(ctx, x + 2, y + 1, 16, 1, WOOD.hi);
  rect(ctx, x + 4, y, 2, 12, GOLD.lo); rect(ctx, x + 14, y, 2, 12, GOLD.lo);
  rect(ctx, x + 4, y, 1, 12, GOLD.mid); rect(ctx, x + 14, y, 1, 12, GOLD.mid);
  // lock plate
  rect(ctx, x + 8, y - (k > 0.05 ? 0 : 1), 4, 5, GOLD.mid); rect(ctx, x + 8, y - (k > 0.05 ? 0 : 1), 4, 1, GOLD.hi);
  rect(ctx, x + 9, y + 2, 2, 2, OUT);
}

// Clipboard frame (hardboard + metal clip) with a sheet of lined paper; returns the paper rect.
function clipboard(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 4, y + 4, w, h);
  rect(ctx, x, y, w, h, '#5e3c20');
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#b5804a');
  rect(ctx, x + 1, y + 1, w - 2, 1, '#cf9a60');
  for (let i = 0; i < 12; i++) rect(ctx, x + 4 + ((i * 53) % (w - 8)), y + 3 + ((i * 29) % (h - 6)), 2, 1, '#a8743f');
  const px = x + 7, py = y + 12, pw = w - 14, ph = h - 18;
  rect(ctx, px + 1, py + 1, pw, ph, 'rgba(0,0,0,0.2)');
  rect(ctx, px, py, pw, ph, '#fbf7ec');
  for (let ly = py + 22; ly < py + ph - 3; ly += BODY_LINE) rect(ctx, px + 2, ly, pw - 4, 1, '#d4e2f0');
  rect(ctx, px + 14, py + 1, 1, ph - 2, '#f0b0b0');
  // the clip
  const cx = Math.round(x + w / 2);
  rect(ctx, cx - 18, y + 2, 36, 12, '#6c727c');
  rect(ctx, cx - 17, y + 3, 34, 10, '#b8bcc6'); rect(ctx, cx - 17, y + 3, 34, 1, '#e6e9ee');
  rect(ctx, cx - 7, y - 2, 14, 6, '#6c727c'); rect(ctx, cx - 6, y - 1, 12, 4, '#c9ced8');
  rect(ctx, cx - 2, y, 4, 2, '#3c4048');
  rect(ctx, cx - 15, y + 11, 30, 1, '#8c939e');
  return { x: px, y: py, w: pw, h: ph };
}

// ---------------------------------------------------------------- prop
function makeChest(def, room) {
  const p = base(def, room, 'chest');
  p.title = def.name || 'Treasure chest';
  p.label = def.label || `Open: ${fmtLabel(p.title)}`;
  p.programs = (Array.isArray(def.programs) ? def.programs : []).filter((x) => x && x.title);
  p.lid = 0;          // 0 closed .. 1 open (animated by the mode)
  p.sparks = [];      // world-space sparkle particles
  const bottom = (p.y + 1) * TILE - 2;
  p.arrowY = bottom - 26;
  p.center = { x: p.x * TILE + 8, y: bottom - 8 };
  p.draw = (ctx, t) => {
    drawChest(ctx, p.x * TILE - 2, bottom, p.lid, t);
    if (p.lid < 0.05) twinkle(ctx, p.x * TILE + 8 + Math.round(Math.sin(t * 0.7) * 5), bottom - 16, Math.sin(t * 2.3 + p.seed) * 1.2 - 0.2);
  };
  p.burst = () => {
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const s = 25 + Math.random() * 45;
      p.sparks.push({ x: p.x * TILE + 8, y: bottom - 14, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.7 + Math.random() * 0.7, t: 0 });
    }
  };
  p.update = (dt) => {
    for (const s of p.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 70 * dt; s.vx *= 0.97; }
    p.sparks = p.sparks.filter((s) => s.t < s.life);
  };
  p.drawFx = (ctx, t) => {
    for (const s of p.sparks) twinkle(ctx, Math.round(s.x), Math.round(s.y), 1 - s.t / s.life + 0.2 * Math.sin(t * 20 + s.vx), '#fff2b0');
  };
  p.createMode = (game) => createChestMode(game, p);
  return p;
}

// ---------------------------------------------------------------- mode
const OPEN_T = 0.9, CLOSE_T = 0.35;

function createChestMode(game, p) {
  const { audio, camera } = game;
  const progs = p.programs;
  let phase = 'opening', pt = 0;   // opening -> menu -> sheet -> menu ... -> closing
  let cursor = 0, sel = 0;
  let page = 0, pages = [], layoutKey = '', shown = 0, btn = 0, ticks = 0;
  let toast = null;
  let hits = [];
  let fade = 0; // overlay fade-in 0..1

  camera.focus({ x: p.center.x, y: p.center.y - 6 }, 3);
  audio.chest();
  game.announce(`${p.title}. ${progs.length} programs inside. Up and down to choose, E to pick, Escape to close.`);

  const menuItems = () => [...progs.map((x, i) => ({ id: i, label: x.title })), { id: 'close', label: 'Close the chest' }];
  const prog = () => progs[sel];
  const buttons = () => {
    const b = [];
    if (prog() && prog().link && prog().link.href) b.push({ id: 'open', label: `Open ${prog().link.label || 'sheet'}`, ext: true });
    b.push({ id: 'back', label: 'Back to the chest' });
    return b;
  };
  const pageText = () => (pages[page] || { lines: [] }).lines.join('\n');

  function pick(i) {
    if (i === 'close' || i === undefined) { close(); return; }
    sel = i; page = 0; shown = 0; layoutKey = ''; btn = 0;
    phase = 'sheet';
    audio.unroll();
    const pr = prog();
    game.announce(`${pr.title}. ${pr.summary || ''} ${(pr.pages || []).join(' ')}`);
  }
  function close() {
    if (phase === 'closing') return;
    phase = 'closing'; pt = 0;
    camera.unfocus();
    audio.close();
  }
  function choose(b) {
    if (!b) return;
    if (b.id === 'back') { phase = 'menu'; audio.close(); return; }
    if (b.id === 'open') { openLink(prog().link); audio.open(); toast = { text: 'Opened in a new tab', t: 0 }; }
  }

  const mode = {
    name: 'chest',
    prop: p,
    get phase() { return phase; },
    get cursor() { return cursor; },
    get page() { return page; },
    get pageCount() { return pages.length; },
    update(dt) {
      pt += dt;
      if (toast) { toast.t += dt; if (toast.t > 2.2) toast = null; }
      if (phase === 'opening') {
        const k = clamp((pt - 0.15) / (OPEN_T - 0.35), 0, 1);
        if (p.lid < 0.5 && easeOut(k) >= 0.5) p.burst();
        p.lid = easeOut(k);
        if (pt >= OPEN_T) { phase = 'menu'; audio.sparkle(); }
        return;
      }
      if (phase === 'closing') {
        p.lid = Math.max(0, 1 - pt / CLOSE_T);
        fade = Math.max(0, fade - dt * 6);
        if (pt >= CLOSE_T) { p.lid = 0; audio.lidClose(); game.closeMode(mode); }
        return;
      }
      fade = Math.min(1, fade + dt * 5);
      if (phase === 'sheet') {
        const total = pageText().length;
        if (shown < total) {
          const before = Math.floor(shown);
          shown = Math.min(total, shown + dt * 140);
          if (Math.floor(shown) !== before && ++ticks % 5 === 0) audio.quill();
        }
      }
    },
    action() {
      if (phase === 'opening') { pt = OPEN_T; p.lid = 1; phase = 'menu'; return; }
      if (phase === 'menu') { audio.blip(); pick(menuItems()[cursor].id); return; }
      if (phase === 'sheet') {
        if (shown < pageText().length) { shown = pageText().length; return; }
        choose(buttons()[btn]);
      }
    },
    dir(d) {
      if (phase === 'menu') {
        const n = menuItems().length;
        if (d === 'up') { cursor = (cursor - 1 + n) % n; audio.blip(); }
        if (d === 'down') { cursor = (cursor + 1) % n; audio.blip(); }
      } else if (phase === 'sheet') {
        const b = buttons();
        if (d === 'up') { btn = (btn - 1 + b.length) % b.length; audio.blip(); }
        if (d === 'down') { btn = (btn + 1) % b.length; audio.blip(); }
        if (d === 'right' && page < pages.length - 1) { page++; shown = 0; audio.page(); }
        if (d === 'left' && page > 0) { page--; shown = pageText().length; audio.page(); }
      }
    },
    back() {
      if (phase === 'sheet') { phase = 'menu'; audio.close(); return; }
      close();
    },
    click(x, y) {
      const h = inside(hits, x, y);
      if (h) { h.run(); return true; }
      return false;
    },
    hover(x, y) { return !!inside(hits, x, y); },
    draw(ctx, view) {
      hits = [];
      if (phase === 'opening') return;
      const W = view.w, H = view.h;
      ctx.globalAlpha = fade;
      if (phase === 'sheet') drawSheet(ctx, W, H);
      else drawMenu(ctx, W, H);
      ctx.globalAlpha = 1;
    },
  };

  function drawMenu(ctx, W, H) {
    const items = menuItems();
    cursor = Math.min(cursor, items.length - 1);
    const mw = Math.min(W - 16, 200), rowH = 12;
    const mh = items.length * rowH + 22;
    const mx = Math.round(W / 2 - mw / 2), my = H - mh - 12;
    boxFrame(ctx, mx, my, mw, mh);
    // title tab
    const title = p.title.toUpperCase();
    const tw = textWidth(title) + 10;
    rect(ctx, mx + 8, my - 8, tw, 10, OUT); rect(ctx, mx + 9, my - 7, tw - 2, 8, GOLD.mid);
    drawText(ctx, title, mx + 13, my - 5, OUT);
    drawText(ctx, 'PICK A PROGRAM', mx + 8, my + 6, '#8a7a6a');
    items.forEach((it, i) => {
      const yy = my + 15 + i * rowH;
      const on = i === cursor;
      if (on) { rect(ctx, mx + 4, yy - 2, mw - 8, 11, '#f7e9b8'); if (Math.floor(performance.now() / 300) % 2 === 0) tri(ctx, mx + 6, yy, 'right', OUT, 4); }
      if (it.id !== 'close') { // little rolled-up program icon
        rect(ctx, mx + 13, yy + 1, 7, 5, '#efe2bd'); rect(ctx, mx + 13, yy + 1, 1, 5, GOLD.lo); rect(ctx, mx + 19, yy + 1, 1, 5, GOLD.lo); rect(ctx, mx + 16, yy + 1, 1, 5, '#a8262a');
      }
      let label = it.label;
      while (label.length > 3 && bodyWidth(label) > mw - 34) label = label.slice(0, -2) + '.';
      drawBody(ctx, label, mx + 23, yy, on ? OUT : '#4a3a3a');
      hits.push({ x: mx + 3, y: yy - 2, w: mw - 6, h: rowH, run: () => { cursor = i; audio.blip(); pick(it.id); } });
    });
    // summary of the highlighted program above the menu
    const pr = progs[cursor];
    const intro = pr ? pr.summary : p.def.intro;
    if (intro) {
      const lines = wrapBody(intro, mw - 16).slice(0, 4);
      const bh = lines.length * BODY_LINE + 8;
      const by = my - bh - 12;
      if (by > 2) {
        rect(ctx, mx, by, mw, bh, 'rgba(13,10,18,0.85)');
        rect(ctx, mx, by, mw, 1, GOLD.mid);
        lines.forEach((l, i) => drawBody(ctx, l, mx + 8, by + 4 + i * BODY_LINE, '#f0e6c8'));
      }
    }
    const hint = game.touch ? '^ V CHOOSE  A PICK  B CLOSE' : '^ V CHOOSE   E PICK   ESC CLOSE';
    drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, '#c9b074');
  }

  function drawSheet(ctx, W, H) {
    const pr = prog();
    const cw = Math.min(W - 16, 300), ch = Math.min(H - 14, 210);
    const cx = Math.round(W / 2 - cw / 2), cy = 6;
    const paper = clipboard(ctx, cx, cy, cw, ch);
    const tx = paper.x + 19, tw = paper.w - 25;
    const bts = buttons();
    const btnH = bts.length * 12 + 8;
    const textTop = paper.y + 25, textBot = paper.y + paper.h - btnH - 6;
    // layout: page 0 = summary + intro rules, then any extra pages, all in handwriting
    const key = `${sel}|${tw}|${textBot - textTop}`;
    if (key !== layoutKey) {
      layoutKey = key;
      const cap = Math.max(1, Math.floor((textBot - textTop) / BODY_LINE));
      const src = [pr.summary || '', ...(Array.isArray(pr.pages) ? pr.pages : [])].filter(Boolean);
      pages = [];
      for (const s of src) {
        const lines = wrapBody(String(s), tw - 4);
        for (let i = 0; i < lines.length; i += cap) pages.push({ lines: lines.slice(i, i + cap) });
      }
      if (!pages.length) pages.push({ lines: ['(nothing written here yet)'] });
      page = Math.min(page, pages.length - 1);
    }
    // heading
    let title = pr.title;
    while (title.length > 3 && bodyWidth(title) > tw - 30) title = title.slice(0, -2) + '.';
    drawBody(ctx, title, tx, paper.y + 6, OUT);
    for (let x = 0; x < bodyWidth(title); x++) rect(ctx, tx + x, paper.y + 15 + (Math.floor(x / 7) % 3 === 1 ? 1 : 0), 1, 1, '#c83a3a');
    const pg = `${page + 1}/${pages.length}`;
    drawText(ctx, pg, paper.x + paper.w - textWidth(pg) - 5, paper.y + 7, '#8a7a6a');
    // handwriting, written out
    let left = Math.floor(shown);
    pages[page].lines.forEach((ln, i) => {
      if (left <= 0) return;
      const part = ln.slice(0, left);
      left -= ln.length + 1;
      drawScript(ctx, part, tx, textTop + i * BODY_LINE - 8, '#1f2f6a');
    });
    // page arrows
    const ay = Math.round(paper.y + paper.h / 2);
    if (page > 0) { tri(ctx, cx - 8, ay - 4, 'left', GOLD.mid, 5); hits.push({ x: 0, y: ay - 14, w: cx + 4, h: 30, run: () => mode.dir('left') }); }
    if (page < pages.length - 1) { tri(ctx, cx + cw + 3, ay - 4, 'right', GOLD.mid, 5); hits.push({ x: cx + cw - 4, y: ay - 14, w: W - cx - cw + 4, h: 30, run: () => mode.dir('right') }); }
    // buttons (bottom right of the paper)
    btn = Math.min(btn, bts.length - 1);
    const bw = 116, bx = paper.x + paper.w - bw - 4, by = paper.y + paper.h - btnH - 3;
    boxFrame(ctx, bx, by, bw, btnH);
    bts.forEach((b, i) => {
      const yy = by + 5 + i * 12, on = i === btn;
      if (on) { rect(ctx, bx + 4, yy - 2, bw - 8, 11, '#f7e9b8'); tri(ctx, bx + 6, yy, 'right', OUT, 4); }
      drawBody(ctx, b.label, bx + 14, yy, on ? OUT : '#4a3a3a');
      if (b.ext) { const ax = bx + 14 + bodyWidth(b.label) + 3; rect(ctx, ax + 1, yy, 4, 1, '#4a3a3a'); rect(ctx, ax + 4, yy, 1, 4, '#4a3a3a'); line(ctx, ax, yy + 4, ax + 3, yy + 1, '#4a3a3a'); }
      hits.push({ x: bx + 3, y: yy - 2, w: bw - 6, h: 12, run: () => { btn = i; choose(b); } });
    });
    if (toast) {
      const tw2 = bodyWidth(toast.text) + 14;
      boxFrame(ctx, Math.round(W / 2 - tw2 / 2), cy + 24, tw2, 15);
      drawBody(ctx, toast.text, Math.round(W / 2 - tw2 / 2) + 7, cy + 28, OUT);
    }
    const hint = game.touch ? '< > PAGE  ^ V CHOOSE  A OK  B BACK' : '< > PAGE   ^ V CHOOSE   E OK   ESC BACK';
    drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, '#c9b074');
  }

  return mode;
}

export const CHEST_PROPS = { chest: makeChest };
