// scroll.js - Old School RuneScape style clue scroll, drawn on the game canvas.
// Two gold rolled-up edges slide apart to unroll a tan parchment, then the text types itself
// out. E / Space / A: finish typing -> next page -> roll up. <- / -> flip pages. ESC / B: close.
// Text comes from the room JSON: "text" (auto-paginated) or "pages": ["...", "..."].

import { rect, clamp, easeOut, rng } from './draw.js';
import { drawBody, bodyWidth, drawText, drawTextCentered, textWidth, wrapBody, BODY_LINE } from './font.js';

const CPS = 42; // typewriter speed (characters per second)

// OSRS palette: gold rollers, tan parchment, near-black ink
const ROLL = { out: '#4e3410', dk: '#8a6420', sh: '#b8862a', base: '#d9a33a', hi: '#f2c862', glint: '#ffe8a0' };
const PAPER = { edge: '#7a5a2a', side: '#ae8d58', mid: '#c4a674', centre: '#d4ba88', speck: '#bfa070' };
const INK = '#1b130a', TITLE = '#5a1a10';

// One rolled edge. x0 = left edge, (w x h) its box. mirror flips the slanted ends.
function roller(ctx, x0, y0, w, h, mirror) {
  const slant = Math.max(3, Math.round(w / 7));
  for (let y = 0; y < h; y++) {
    // ends flare out, the middle pinches in a little (hourglass like the OSRS scroll)
    const endT = Math.max(0, 1 - y / 14), endB = Math.max(0, 1 - (h - 1 - y) / 14);
    const flare = Math.round((endT * endT + endB * endB) * 4);
    const waist = Math.round(Math.sin((y / h) * Math.PI) * 2);
    const xl = x0 + 4 - flare + waist, xr = x0 + w - 5 + flare - waist;
    const span = Math.max(1, xr - xl);
    for (let x = xl; x <= xr; x++) {
      const u = (x - xl) / span;                   // 0..1 across the cylinder (light from the left)
      const inner = mirror ? 1 - u : u;            // 1 = side facing the paper
      const top = Math.round(slant * (1 - inner)); // slanted ends: higher toward the paper
      const bot = h - 1 - Math.round(slant * inner);
      if (y < top || y > bot) continue;
      let c;
      if (x === xl || x === xr || y === top || y === bot) c = ROLL.out;
      else if (y === top + 1 || y === bot - 1) c = ROLL.sh;
      else if (u < 0.1) c = ROLL.dk;
      else if (u < 0.22) c = ROLL.sh;
      else if (u < 0.36) c = ROLL.base;
      else if (u < 0.52) c = ROLL.hi;
      else if (u < 0.76) c = ROLL.base;
      else if (u < 0.9) c = ROLL.sh;
      else c = ROLL.dk;
      ctx.fillStyle = c;
      ctx.fillRect(x, y0 + y, 1, 1);
    }
    // glint streak on the upper half
    if (y > slant + 4 && y < h * 0.45) { ctx.fillStyle = ROLL.glint; ctx.fillRect(Math.round(xl + span * 0.42), y0 + y, 1, 1); }
  }
}

// Parchment between the rollers; edges dip slightly toward the middle like the OSRS scroll.
function parchment(ctx, x0, y0, w, h, seed) {
  const r = rng(seed);
  for (let x = 0; x < w; x++) {
    const v = x / Math.max(1, w - 1);
    const dip = Math.round(Math.sin(v * Math.PI) * 2);
    const top = y0 + dip, bot = y0 + h - 1 - dip;
    const edge = Math.min(v, 1 - v);
    const c = edge < 0.05 ? PAPER.side : edge < 0.16 ? PAPER.mid : PAPER.centre;
    ctx.fillStyle = c;
    ctx.fillRect(x0 + x, top, 1, bot - top + 1);
    ctx.fillStyle = PAPER.edge;
    ctx.fillRect(x0 + x, top, 1, 1);
    ctx.fillRect(x0 + x, bot, 1, 1);
  }
  ctx.fillStyle = PAPER.speck;
  for (let i = 0; i < (w * h) / 90; i++) ctx.fillRect(x0 + 3 + Math.floor(r() * (w - 6)), y0 + 4 + Math.floor(r() * (h - 8)), 1, 1);
}

export function createScroll(game, prop) {
  const { audio, camera } = game;
  const def = prop.def;
  const align = def.align === 'left' ? 'left' : 'center';
  const title = def.title || '';
  const subtitle = def.subtitle || def.date || '';
  let pages = [];
  let layoutKey = '';
  let page = 0, shown = 0, open = 0, closing = false, ticks = 0;

  // wrap + paginate for the current parchment size
  function layout(innerW, innerH) {
    const key = innerW + 'x' + innerH;
    if (key === layoutKey) return;
    layoutKey = key;
    const head = title ? BODY_LINE + (subtitle ? 8 : 0) + 6 : 0;
    const src = Array.isArray(def.pages) && def.pages.length ? def.pages.map(String) : [String(def.text || '...')];
    pages = [];
    src.forEach((txt) => {
      const lines = wrapBody(txt, innerW); // always at least one line
      let i = 0;
      do {
        const cap = Math.max(1, Math.floor((innerH - (pages.length === 0 ? head : 0)) / BODY_LINE));
        pages.push(lines.slice(i, i + cap));
        i += cap;
      } while (i < lines.length);
    });
    page = Math.min(page, pages.length - 1);
    shown = Math.min(shown, pages[page].join('\n').length);
  }
  const pageText = () => (pages[page] || []).join('\n');

  camera.focus(prop.center, 2);
  audio.unroll();
  game.announce(`${title ? title + '. ' : ''}${Array.isArray(def.pages) ? def.pages.join(' ') : def.text || ''}`);

  const mode = {
    name: 'scroll',
    get page() { return page; },
    get pageCount() { return pages.length; },
    update(dt) {
      if (closing) { open -= dt * 3.5; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 2.2);
      if (open < 1) return;
      const total = pageText().length;
      if (shown < total) {
        const before = Math.floor(shown);
        shown = Math.min(total, shown + dt * CPS);
        if (Math.floor(shown) !== before && ++ticks % 3 === 0) audio.type();
      }
    },
    action() {
      if (closing) return;
      if (open < 1) { open = 1; return; }
      if (shown < pageText().length) { shown = pageText().length; return; }
      if (page < pages.length - 1) { page++; shown = 0; audio.blip(); return; }
      mode.back();
    },
    dir(d) {
      if (closing || open < 1) return;
      if (d === 'right' && page < pages.length - 1) { page++; shown = 0; audio.blip(); }
      if (d === 'left' && page > 0) { page--; shown = pageText().length; audio.blip(); }
    },
    back() {
      if (closing) return;
      closing = true;
      open = Math.min(open, 1);
      camera.unfocus();
      audio.unroll();
    },
    draw(ctx, view) {
      const W = view.w, H = view.h;
      const k = easeOut(clamp(open, 0, 1));
      ctx.fillStyle = `rgba(8,6,12,${(0.62 * clamp(open * 2, 0, 1)).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);

      const SW = Math.min(W - 10, 300), SH = Math.min(H - 20, 172);
      const RW = SW >= 240 ? 34 : 24;
      const paperMaxW = SW - 2 * RW + 12;
      const paperW = Math.max(2, Math.round(paperMaxW * k));
      const cx = Math.round(W / 2), top = Math.round((H - 10 - SH) / 2) + Math.round((1 - clamp(open * 3, 0, 1)) * 10);
      const pTop = top + 12, pH = SH - 24;
      const innerW = paperMaxW - 22, innerH = pH - 22;
      layout(innerW, innerH);

      parchment(ctx, cx - Math.floor(paperW / 2), pTop, paperW, pH, prop.seed);
      roller(ctx, cx - Math.floor(paperW / 2) - RW + 7, top, RW, SH, false);
      roller(ctx, cx + Math.ceil(paperW / 2) - 7, top, RW, SH, true);
      if (k < 0.98) return;

      // text
      const tx0 = cx - Math.floor(innerW / 2);
      let y = pTop + 11;
      if (page === 0 && title) {
        let t = title;
        while (t.length > 3 && bodyWidth(t) > innerW) t = t.slice(0, -2) + '.';
        drawBody(ctx, t, Math.round(cx - bodyWidth(t) / 2), y, TITLE);
        y += BODY_LINE;
        if (subtitle) { drawTextCentered(ctx, String(subtitle).toUpperCase(), cx, y, '#6b4a20'); y += 8; }
        rect(ctx, cx - 24, y + 1, 48, 1, PAPER.edge);
        y += 6;
      }
      let left = Math.floor(shown);
      for (const ln of pages[page] || []) {
        if (left <= 0) break;
        const part = ln.slice(0, left);
        left -= ln.length + 1;
        const lx = align === 'center' ? Math.round(cx - bodyWidth(ln) / 2) : tx0;
        drawBody(ctx, part, lx, y, INK);
        y += BODY_LINE;
      }
      // page counter + blinking "more" arrow
      const done = shown >= pageText().length;
      if (pages.length > 1) drawTextCentered(ctx, `${page + 1}/${pages.length}`, cx, pTop + pH - 9, '#6b4a20');
      if (done && Math.floor(performance.now() / 380) % 2 === 0) {
        const ax = cx + Math.floor(innerW / 2) - 4, ay = pTop + pH - 9;
        rect(ctx, ax, ay, 5, 1, INK); rect(ctx, ax + 1, ay + 1, 3, 1, INK); rect(ctx, ax + 2, ay + 2, 1, 1, INK);
      }
      const last = page === pages.length - 1;
      const hint = game.touch
        ? (last ? 'A CLOSE' : 'A NEXT  B CLOSE')
        : (last ? 'E CLOSE' : 'E NEXT  ESC CLOSE') + (pages.length > 1 ? '  < > PAGE' : '');
      drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), Math.min(H - 7, top + SH + 3), '#c9b074');
    },
  };
  return mode;
}
