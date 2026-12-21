// computer.js - a retro beige desktop computer that slides up in front of a project board and
// boots into "notebook.exe", showing the real notebook HTML page.
//
// Everything is pixel art on the game canvas (case, bezel, brand plate, LEDs, BIOS boot text,
// desktop, window chrome, chapter list, status bar) EXCEPT the notebook itself: an <iframe>
// placed exactly over the window's content area (DOM overlay inside #stage, repositioned every
// frame from canvas px -> CSS px) plus a CRT scanline/vignette layer with pointer-events: none,
// so the page still scrolls and clicks.
//
//   <- / ->      previous / next chapter          up / down (held)   scroll
//   E / Space    page down (skips the boot)       F or [ ] button    full screen
//   ESC / B      restore from full screen, else power off -> back to the board
// ESC still works while the iframe has keyboard focus: the page is same-origin, so a keydown
// listener inside it forwards Escape to the game.

import { rect, line, clamp, easeOut } from './draw.js';
import { drawText, textWidth } from './font.js';

const OUT = '#1a1018';
const CASE = { out: '#2a2420', body: '#d8cfb8', hi: '#f0e9d8', lo: '#b3a98f', dk: '#8f866e', recess: '#9c937c' };
const WIN = { face: '#c0c0c0', hi: '#ffffff', lo: '#808080', dk: '#202020', title: ['#0a1a6a', '#183090', '#2448b0', '#3a64c8'], desk: '#2a7a7a', deskDot: '#246c6c' };

const T_RISE = 0.32, T_ON = 0.3, T_BOOT = 2.1, T_WIN = 0.28, T_OFF = 0.42, T_SINK = 0.3;

// Win95-ish bevelled box
function bevel(ctx, x, y, w, h, raised = true, face = WIN.face) {
  rect(ctx, x, y, w, h, raised ? WIN.dk : WIN.hi);
  rect(ctx, x, y, w - 1, h - 1, raised ? WIN.hi : WIN.dk);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, raised ? WIN.lo : WIN.face);
  rect(ctx, x + 1, y + 1, w - 3, h - 3, face);
}

function fit(str, maxW) {
  str = String(str).toUpperCase();
  if (textWidth(str) <= maxW) return str;
  while (str.length > 1 && textWidth(str + '..') > maxW) str = str.slice(0, -1);
  return str.trimEnd() + '..';
}

const pathOf = (src) => { try { return new URL(src, location.href).pathname; } catch { return src; } };

export function createComputer(game, project, info = {}) {
  const { audio, input } = game;
  const nbs = (project.notebooks || []).filter((n) => n && n.src);
  let ch = 0;
  let phase = 'rise', pt = 0;          // rise -> on -> boot -> win -> ready -> off -> sink -> done
  let loaded = false;
  let maxed = false;
  let hits = [];
  let beeped = false, hddAt = 0;
  let scrollPct = 0;
  let disposed = false;
  let lastPlace = { wrap: '', crt: '' };

  // ---- DOM: iframe in a wrapper + CRT overlay, both inside #stage over the canvas
  const stage = document.getElementById('stage');
  const wrap = document.createElement('div');
  wrap.className = 'pc-frame loading';
  const frame = document.createElement('iframe');
  frame.title = `${project.title} - notebook`;
  frame.setAttribute('tabindex', '0');
  const restoreBtn = document.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = 'pc-restore';
  restoreBtn.textContent = 'RESTORE (ESC)';
  restoreBtn.hidden = true;
  restoreBtn.addEventListener('click', () => setMax(false));
  wrap.append(frame, restoreBtn);
  const crt = document.createElement('div');
  crt.className = 'pc-crt';
  crt.hidden = true;
  stage.append(wrap, crt);

  // ESC from inside the notebook page -> the game's normal Escape path
  const forwardKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    }
  };
  // (hook the document, not contentWindow: the WindowProxy stays the same across navigations)
  let hooked = null;
  function onLoad() {
    if (disposed) return;
    loaded = true;
    try {
      const doc = frame.contentDocument;
      if (doc && doc !== hooked) { hooked = doc; doc.addEventListener('keydown', forwardKey, true); }
    } catch { /* cross-origin page: use the close button instead */ }
  }
  frame.addEventListener('load', onLoad);

  function load(i) {
    if (!nbs.length) return;
    const src = nbs[i].src;
    const samePage = frame.src && pathOf(frame.src) === pathOf(src);
    if (!samePage) { loaded = false; wrap.classList.add('loading'); }
    frame.src = src;
  }
  if (nbs.length) load(0);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

  function win() { try { return frame.contentWindow; } catch { return null; } }
  function scrollBy(dy) {
    const w = win();
    try { if (w) w.scrollBy(0, dy); } catch { /* ignore */ }
  }
  function pageH() { const w = win(); try { return w ? w.innerHeight : 300; } catch { return 300; } }

  function setMax(on) {
    maxed = !!on;
    wrap.classList.toggle('max', maxed);
    restoreBtn.hidden = !maxed;
    lastPlace.wrap = '';
    audio.blip();
  }

  function chapter(step) {
    if (nbs.length < 2) return;
    const n = clamp(ch + step, 0, nbs.length - 1);
    if (n === ch) { audio.blip(); return; }
    ch = n;
    load(ch);
    audio.hdd();
    game.announce(`Chapter ${ch + 1} of ${nbs.length}: ${nbs[ch].label || ''}`);
  }

  function powerOff() {
    if (phase === 'off' || phase === 'sink' || phase === 'done') return;
    if (maxed) setMax(false);
    // hand keyboard focus back to the game
    if (document.activeElement === frame) frame.blur();
    try { window.focus(); } catch { /* ignore */ }
    input.clear();
    phase = 'off'; pt = 0;
    audio.powerOff();
    game.announce('Computer off. Back at the board.');
  }

  function skipBoot() {
    if (phase === 'rise' || phase === 'on' || phase === 'boot') { phase = 'win'; pt = 0; audio.blip(); }
  }

  game.announce(`Booting notebook dot exe: ${project.title}. ${nbs.length > 1 ? 'Left and right arrows change chapter. ' : ''}Escape powers off.`);

  // ---- geometry (canvas px), recomputed per frame
  function geom(W, H) {
    let k = 1;
    if (phase === 'rise') k = easeOut(clamp(pt / T_RISE, 0, 1));
    if (phase === 'sink' || phase === 'done') k = 1 - clamp(pt / T_SINK, 0, 1) ** 2;
    const cw = Math.min(W - 6, 470), chh = Math.min(H - 10, 232);
    const cx = Math.round((W - cw) / 2), cy = 2 + Math.round((1 - k) * (H + 12));
    const s = { x: cx + 9, y: cy + 8, w: cw - 18, h: chh - 24 };
    const task = { x: s.x, y: s.y + s.h - 9, w: s.w, h: 9 };
    const wn = { x: s.x + 4, y: s.y + 4, w: s.w - 8, h: s.h - 9 - 7 };
    const tb = { x: wn.x + 3, y: wn.y + 3, w: wn.w - 6, h: 10 };
    const sbw = nbs.length > 1 && wn.w >= 320 ? Math.min(92, Math.round(wn.w * 0.25)) : 0;
    const side = { x: wn.x + 3, y: tb.y + tb.h + 2, w: sbw, h: wn.h - 6 - tb.h - 2 - 10 };
    const content = { x: wn.x + 3 + (sbw ? sbw + 2 : 0), y: tb.y + tb.h + 2, w: wn.w - 6 - (sbw ? sbw + 2 : 0), h: side.h };
    const status = { x: wn.x + 3, y: content.y + content.h + 2, w: wn.w - 6, h: 8 };
    return { k, case: { x: cx, y: cy, w: cw, h: chh }, s, task, wn, tb, side, content, status };
  }

  // ---- drawing
  function drawCase(ctx, G, W, H) {
    const c = G.case;
    // desk + keyboard peeking in at the bottom
    const deskY = c.y + c.h - 4;
    if (deskY < H) {
      rect(ctx, 0, deskY, W, H - deskY, '#5e3c20');
      rect(ctx, 0, deskY, W, 1, '#8a5a34');
      const kw = Math.min(c.w - 40, 260), kx = Math.round(W / 2 - kw / 2), ky = c.y + c.h + 2;
      if (ky < H) {
        rect(ctx, kx, ky, kw, H - ky + 2, OUT);
        rect(ctx, kx + 1, ky + 1, kw - 2, H - ky, CASE.body);
        for (let x = kx + 4; x < kx + kw - 6; x += 6) rect(ctx, x, ky + 3, 4, 2, CASE.lo);
      }
    }
    // stand
    rect(ctx, Math.round(c.x + c.w / 2 - 20), c.y + c.h - 3, 40, 4, CASE.lo);
    // shell
    rect(ctx, c.x, c.y, c.w, c.h, CASE.out);
    rect(ctx, c.x + 1, c.y + 1, c.w - 2, c.h - 2, CASE.body);
    rect(ctx, c.x + 1, c.y + 1, c.w - 2, 1, CASE.hi);
    rect(ctx, c.x + 1, c.y + 1, 1, c.h - 2, CASE.hi);
    rect(ctx, c.x + c.w - 2, c.y + 1, 1, c.h - 2, CASE.dk);
    rect(ctx, c.x + 1, c.y + c.h - 2, c.w - 2, 1, CASE.dk);
    // recessed bezel around the glass
    const s = G.s;
    rect(ctx, s.x - 3, s.y - 3, s.w + 6, s.h + 6, CASE.recess);
    rect(ctx, s.x - 3, s.y - 3, s.w + 6, 1, CASE.dk);
    rect(ctx, s.x - 3, s.y - 3, 1, s.h + 6, CASE.dk);
    rect(ctx, s.x - 3, s.y + s.h + 2, s.w + 6, 1, CASE.hi);
    rect(ctx, s.x + s.w + 2, s.y - 3, 1, s.h + 6, CASE.hi);
    rect(ctx, s.x - 1, s.y - 1, s.w + 2, s.h + 2, '#141414');
    // bottom bezel: brand plate, vents, power button + LEDs
    const by = s.y + s.h + 5;
    const plate = 'TOMMY 486DX';
    const pw = textWidth(plate) + 16;
    rect(ctx, c.x + 12, by, pw, 7, '#8c939e');
    rect(ctx, c.x + 12, by, pw, 1, '#d0d4dc');
    ['#e04040', '#f0b429', '#40b040', '#4080e0'].forEach((col, i) => rect(ctx, c.x + 14, by + 2 + i, 6, 1, col));
    drawText(ctx, plate, c.x + 22, by + 1, '#1a1a1e');
    for (let i = 0; i < 6; i++) rect(ctx, Math.round(c.x + c.w / 2 - 18 + i * 6), by + 2, 4, 1, CASE.dk);
    const on = phase !== 'rise' && phase !== 'sink' && phase !== 'done' && !(phase === 'off' && pt > T_OFF * 0.5);
    const px = c.x + c.w - 22;
    rect(ctx, px, by, 9, 7, CASE.dk);
    rect(ctx, px + 1, by + 1, 7, 5, CASE.hi);
    rect(ctx, px + 2, by + 2, 5, 3, CASE.body);
    rect(ctx, px - 6, by + 2, 3, 2, on ? '#5fe07a' : '#3a4a3a');
    const busy = (phase === 'boot' || (!loaded && phase === 'ready')) && Math.random() < 0.5;
    rect(ctx, px - 11, by + 2, 3, 2, busy ? '#f0b429' : '#5a4a2a');
    hits.push({ x: px - 1, y: by - 1, w: 11, h: 9, run: powerOff });
  }

  function glass(ctx, s) {
    rect(ctx, s.x, s.y, s.w, s.h, '#101418');
    line(ctx, s.x + 8, s.y + 30, s.x + 30, s.y + 8, '#1c2228');
    line(ctx, s.x + 12, s.y + 30, s.x + 34, s.y + 8, '#181e24');
  }

  function drawBoot(ctx, s) {
    rect(ctx, s.x, s.y, s.w, s.h, '#000000');
    const t = pt;
    const id = String(project.id || 'project').toUpperCase();
    const lines = [
      [0.0, 'TOMMYSOFT BIOS V1.98   (C) 1998 ELVEBU MEGATRENDS', '#f0e6c8'],
      [0.25, 'CPU: DATA-486DX2 @ 66 MHZ', '#c0c0c0'],
      [0.45, `MEMORY TEST: ${Math.min(640, Math.round(clamp((t - 0.45) / 0.45, 0, 1) * 640))}K${t > 0.9 ? ' OK' : ''}`, '#c0c0c0'],
      [1.0, `DETECTING NOTEBOOKS ... ${nbs.length} FOUND`, '#c0c0c0'],
      [1.25, `C:\\> NOTEBOOK.EXE ${id}.IPYNB`, '#f0e6c8'],
    ];
    let y = s.y + 5;
    for (const [at, txt, col] of lines) {
      if (t < at) break;
      const typed = at === 1.25 ? txt.slice(0, Math.floor((t - at) * 40) + 6) : txt;
      drawText(ctx, fit(typed, s.w - 10), s.x + 5, y, col);
      y += 8;
    }
    // energy-star-ish logo top right
    if (s.w > 200) {
      const lx = s.x + s.w - 33, ly = s.y + 5;
      rect(ctx, lx, ly, 28, 12, '#1a3a1a');
      drawText(ctx, 'TOMMY', lx + 3, ly + 2, '#5fe07a');
      rect(ctx, lx + 3, ly + 8, Math.round(22 * clamp(t / 1.2, 0, 1)), 2, '#5fe07a');
    }
    if (t > 1.6) {
      const bw = Math.min(140, s.w - 20), bx = s.x + 5, byy = y + 3;
      drawText(ctx, 'LOADING', bx, byy, '#f0b429');
      rect(ctx, bx + 32, byy, bw - 32, 5, '#303030');
      const k = clamp((t - 1.6) / 0.45, 0, 1);
      for (let i = 0; i < Math.floor(((bw - 34) * k) / 3); i++) rect(ctx, bx + 33 + i * 3, byy + 1, 2, 3, '#f0b429');
    }
    if (Math.floor(performance.now() / 280) % 2 === 0) rect(ctx, s.x + 5, y + (t > 1.6 ? 12 : 0) + 4, 4, 1, '#c0c0c0');
    drawText(ctx, game.touch ? 'TAP OR A: SKIP' : 'E: SKIP', s.x + s.w - textWidth(game.touch ? 'TAP OR A: SKIP' : 'E: SKIP') - 4, s.y + s.h - 8, '#606060');
  }

  function drawDesktop(ctx, G, winK) {
    const { s, task, wn, tb, side, content, status } = G;
    rect(ctx, s.x, s.y, s.w, s.h, WIN.desk);
    ctx.fillStyle = WIN.deskDot;
    for (let y = s.y + 1; y < s.y + s.h; y += 4) for (let x = s.x + ((y >> 2) % 2) * 2; x < s.x + s.w; x += 4) ctx.fillRect(x, y, 1, 1);
    // taskbar
    rect(ctx, task.x, task.y, task.w, task.h, WIN.face);
    rect(ctx, task.x, task.y, task.w, 1, WIN.hi);
    bevel(ctx, task.x + 2, task.y + 1, 26, 7);
    drawText(ctx, 'START', task.x + 5, task.y + 2, OUT);
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    bevel(ctx, task.x + task.w - textWidth(clock) - 8, task.y + 1, textWidth(clock) + 6, 7, false);
    drawText(ctx, clock, task.x + task.w - textWidth(clock) - 5, task.y + 2, OUT);
    if (winK > 0.99) {
      bevel(ctx, task.x + 31, task.y + 1, Math.min(90, task.w - 80), 7, false);
      drawText(ctx, fit('NOTEBOOK.EXE', Math.min(90, task.w - 80) - 6), task.x + 34, task.y + 2, OUT);
    }

    if (winK < 1) { // window "zooms" open from the middle as an outline
      const k = easeOut(winK);
      const cx = wn.x + wn.w / 2, cy = wn.y + wn.h / 2;
      const w = Math.max(4, Math.round(wn.w * k)), h = Math.max(4, Math.round(wn.h * k));
      const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
      return;
    }

    // window
    bevel(ctx, wn.x, wn.y, wn.w, wn.h);
    // title bar: banded blue gradient
    const bands = WIN.title.length;
    for (let i = 0; i < bands; i++) rect(ctx, tb.x + Math.round((tb.w * i) / bands), tb.y, Math.ceil(tb.w / bands), tb.h, WIN.title[i]);
    // tiny notebook icon
    rect(ctx, tb.x + 2, tb.y + 2, 6, 7, '#ffffff'); rect(ctx, tb.x + 2, tb.y + 2, 1, 7, '#f0b429');
    rect(ctx, tb.x + 4, tb.y + 4, 3, 1, '#808080'); rect(ctx, tb.x + 4, tb.y + 6, 3, 1, '#808080');
    const btnW = 9;
    const title = `NOTEBOOK.EXE - ${project.title}`;
    drawText(ctx, fit(title, tb.w - 12 - btnW * 3 - 8), tb.x + 11, tb.y + 3, '#ffffff');
    const bx3 = tb.x + tb.w - btnW - 1, bx2 = bx3 - btnW - 2, bx1 = bx2 - btnW;
    for (const bx of [bx1, bx2, bx3]) bevel(ctx, bx, tb.y + 1, btnW, 8);
    rect(ctx, bx1 + 2, tb.y + 6, 4, 1, OUT);                                                          // _
    rect(ctx, bx2 + 2, tb.y + 3, 5, 4, OUT); rect(ctx, bx2 + 3, tb.y + 4, 3, 2, WIN.face); rect(ctx, bx2 + 2, tb.y + 3, 5, 1, OUT); // []
    line(ctx, bx3 + 2, tb.y + 3, bx3 + 5, tb.y + 6, OUT); line(ctx, bx3 + 5, tb.y + 3, bx3 + 2, tb.y + 6, OUT);           // x
    hits.push({ x: bx1, y: tb.y, w: btnW, h: 10, run: powerOff });
    hits.push({ x: bx2, y: tb.y, w: btnW, h: 10, run: () => setMax(!maxed) });
    hits.push({ x: bx3, y: tb.y, w: btnW, h: 10, run: powerOff });

    // chapter list
    if (side.w) {
      bevel(ctx, side.x, side.y, side.w, side.h, false, '#ffffff');
      drawText(ctx, 'CHAPTERS', side.x + 3, side.y + 3, '#808080');
      nbs.forEach((nb, i) => {
        const y = side.y + 11 + i * 9;
        if (y + 8 > side.y + side.h) return;
        const sel = i === ch;
        if (sel) rect(ctx, side.x + 2, y - 1, side.w - 4, 8, WIN.title[0]);
        // page icon
        rect(ctx, side.x + 4, y, 4, 5, sel ? '#ffffff' : '#f0e6c8'); rect(ctx, side.x + 4, y, 4, 1, '#f0b429');
        drawText(ctx, fit(nb.label || `PART ${i + 1}`, side.w - 15), side.x + 11, y, sel ? '#ffffff' : OUT);
        hits.push({ x: side.x + 1, y: y - 1, w: side.w - 2, h: 9, run: () => { if (i !== ch) chapter(i - ch); } });
      });
    }

    // content well (the iframe sits on top once loaded)
    rect(ctx, content.x - 1, content.y - 1, content.w + 2, content.h + 2, WIN.lo);
    rect(ctx, content.x, content.y, content.w, content.h, '#ffffff');
    if (!loaded || maxed) {
      const msg = maxed ? 'FULL SCREEN - ESC TO RESTORE' : 'LOADING' + '.'.repeat(1 + (Math.floor(performance.now() / 300) % 3));
      drawText(ctx, msg, Math.round(content.x + content.w / 2 - textWidth(msg) / 2), Math.round(content.y + content.h / 2 - 2), '#808080');
      if (!maxed) { // hourglass
        const hx = Math.round(content.x + content.w / 2 - 2), hy = Math.round(content.y + content.h / 2 - 14);
        rect(ctx, hx, hy, 5, 1, OUT); rect(ctx, hx, hy + 8, 5, 1, OUT);
        rect(ctx, hx + 1, hy + 1, 3, 2, '#f0b429'); rect(ctx, hx + 2, hy + 3, 1, 3, '#f0b429'); rect(ctx, hx + 1, hy + 6, 3, 2, '#f0b429');
      }
    }

    // status bar
    bevel(ctx, status.x, status.y, status.w, status.h, false);
    const left = nbs.length ? fit(`${nbs.length > 1 ? `CH ${ch + 1}/${nbs.length}  ` : ''}${nbs[ch].label || ''}`, status.w - 60) : 'NO NOTEBOOK';
    drawText(ctx, left, status.x + 3, status.y + 2, OUT);
    const right = loaded ? `${Math.round(scrollPct * 100)}%` : 'READING..';
    drawText(ctx, right, status.x + status.w - textWidth(right) - 4, status.y + 2, OUT);
  }

  // CRT power on: a bright line opens up from the middle. Power off: collapse to a dot.
  function drawPower(ctx, s, k, off) {
    rect(ctx, s.x, s.y, s.w, s.h, '#101418');
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    if (!off) {
      const hh = Math.max(1, Math.round(s.h * clamp((k - 0.35) / 0.65, 0, 1)));
      const ww = Math.round(s.w * clamp(k * 3, 0, 1));
      rect(ctx, Math.round(cx - ww / 2), Math.round(cy - hh / 2), ww, hh, k < 0.4 ? '#ffffff' : '#d8e8f0');
    } else {
      const hh = Math.max(1, Math.round(s.h * (1 - clamp(k / 0.35, 0, 1))));
      const ww = Math.max(2, Math.round(s.w * (1 - clamp((k - 0.35) / 0.4, 0, 1))));
      if (k < 0.9) rect(ctx, Math.round(cx - ww / 2), Math.round(cy - hh / 2), ww, hh, hh > 2 ? '#d8e8f0' : '#ffffff');
      else rect(ctx, Math.round(cx) - 1, Math.round(cy) - 1, 2, 2, `rgba(255,255,255,${(1 - (k - 0.9) / 0.1).toFixed(2)})`);
    }
  }

  // DOM placement: canvas px -> CSS px inside #stage
  function place(el, key, r, s) {
    const css = `${Math.round(r.x * s)}|${Math.round(r.y * s)}|${Math.round(r.w * s)}|${Math.round(r.h * s)}`;
    if (lastPlace[key] === css) return;
    lastPlace[key] = css;
    const [x, y, w, h] = css.split('|');
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px';
  }

  const api = {
    get done() { return phase === 'done'; },
    get phase() { return phase; },
    get chapter() { return ch; },
    get loaded() { return loaded; },
    get maxed() { return maxed; },
    get frame() { return frame; },
    update(dt) {
      pt += dt;
      const next = (p) => { phase = p; pt = 0; };
      if (phase === 'rise' && pt >= T_RISE) { next('on'); audio.powerOn(); }
      else if (phase === 'on' && pt >= T_ON) next('boot');
      else if (phase === 'boot') {
        if (!beeped && pt > 0.15) { beeped = true; audio.beep(); }
        if (pt > hddAt) { hddAt = pt + 0.35 + Math.random() * 0.3; audio.hdd(); }
        if (pt >= T_BOOT) next('win');
      } else if (phase === 'win' && pt >= T_WIN) { next('ready'); audio.open(); }
      else if (phase === 'off' && pt >= T_OFF) next('sink');
      else if (phase === 'sink' && pt >= T_SINK) next('done');

      // fallback: show the page even if "load" never fires
      if (!loaded && phase === 'ready' && pt > 6) loaded = true;
      const ready = phase === 'ready' && loaded;
      wrap.classList.toggle('loading', !ready);
      crt.hidden = !(phase === 'boot' || phase === 'win' || phase === 'ready' || phase === 'on' || phase === 'off');

      if (ready) {
        const vy = input.vector()[1];
        if (vy && !maxed) scrollBy(vy * dt * 560);
        try {
          const w = win(), de = w.document.documentElement;
          const max = de.scrollHeight - w.innerHeight;
          scrollPct = max > 0 ? clamp(w.scrollY / max, 0, 1) : 1;
        } catch { /* ignore */ }
      }
    },
    draw(ctx, view) {
      const W = view.w, H = view.h;
      hits = [];
      const G = geom(W, H);
      ctx.fillStyle = `rgba(8,6,12,${(0.8 * G.k).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      drawCase(ctx, G, W, H);
      const s = G.s;
      if (phase === 'rise' || phase === 'sink' || phase === 'done') glass(ctx, s);
      else if (phase === 'on') drawPower(ctx, s, pt / T_ON, false);
      else if (phase === 'boot') { drawBoot(ctx, s); hits.push({ x: s.x, y: s.y, w: s.w, h: s.h, run: skipBoot }); }
      else if (phase === 'win') drawDesktop(ctx, G, pt / T_WIN);
      else if (phase === 'ready') drawDesktop(ctx, G, 1);
      else if (phase === 'off') drawPower(ctx, s, pt / T_OFF, true);
      // rounded glass corners
      for (const [x, y] of [[s.x, s.y], [s.x + s.w - 2, s.y], [s.x, s.y + s.h - 2], [s.x + s.w - 2, s.y + s.h - 2]]) rect(ctx, x, y, 2, 2, '#141414');
      if (phase === 'ready') {
        const hint = game.touch ? '< > CHAPTER   A PAGE DOWN   B POWER OFF' : '< > CHAPTER   ^ V SCROLL   E PAGE   F FULL   ESC OFF';
        const hw = textWidth(hint) + 8;
        rect(ctx, Math.round(W / 2 - hw / 2), H - 8, hw, 8, 'rgba(13,10,18,0.85)');
        drawText(ctx, hint, Math.round(W / 2 - hw / 2) + 4, H - 6, '#c9b074');
      }

      // DOM overlays
      const sc = game.canvas.clientWidth / W;
      stage.style.setProperty('--px', `${sc}px`);
      if (!maxed) place(wrap, 'wrap', G.content, sc);
      place(crt, 'crt', s, sc);
    },
    action() {
      if (phase === 'rise' || phase === 'on' || phase === 'boot') { skipBoot(); return; }
      if (phase === 'ready') scrollBy(Math.round(pageH() * 0.85));
    },
    dir(d) {
      if (phase !== 'ready') return;
      if (d === 'left') chapter(-1);
      else if (d === 'right') chapter(1);
    },
    key(code) {
      if (phase !== 'ready') return false;
      if (code === 'KeyF') { setMax(!maxed); return true; }
      if (code === 'PageDown') { scrollBy(Math.round(pageH() * 0.85)); return true; }
      if (code === 'PageUp') { scrollBy(-Math.round(pageH() * 0.85)); return true; }
      if (code === 'Home') { scrollBy(-1e7); return true; }
      if (code === 'End') { scrollBy(1e7); return true; }
      return false;
    },
    back() {
      if (maxed) { setMax(false); return; }
      powerOff();
    },
    click(x, y) {
      for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) { h.run(); return true; }
      return true; // the computer covers the board: swallow other clicks
    },
    hover(x, y) { return hits.some((h) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h); },
    dispose() {
      if (disposed) return;
      disposed = true;
      frame.removeEventListener('load', onLoad);
      try { if (hooked) hooked.removeEventListener('keydown', forwardKey, true); } catch { /* ignore */ }
      if (document.activeElement === frame) frame.blur();
      try { frame.src = 'about:blank'; } catch { /* ignore */ }
      wrap.remove();
      crt.remove();
      stage.style.removeProperty('--px');
    },
  };
  return api;
}
