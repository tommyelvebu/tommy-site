// textbox.js - Pokemon-style text box drawn on the game canvas.
// Used for "look" props (trophies, plaques, signs) and link confirmations.
// E / Space / A: finish typing -> next page -> close.  ESC / B: close.

import { rect } from './draw.js';
import { drawBody, drawText, wrapBody, textWidth, bodyWidth, BODY_LINE } from './font.js';

const LINES = 3;
const CPS = 55; // typewriter characters per second

export function createTextbox(game, text, { title = '', confirm = null } = {}) {
  const { audio } = game;
  let pages = [];
  let layoutKey = '';
  let page = 0, shown = 0, open = 0, closing = false, typedSound = 0;

  const boxW = () => Math.min(game.view.w - 12, 300);
  function layout(innerW = boxW() - 16) {
    const key = innerW + '|' + text;
    if (key === layoutKey) return;
    layoutKey = key;
    const lines = wrapBody(text, innerW);
    if (confirm) lines.push(game.touch ? `A: ${confirm.label}   B: stay` : `E: ${confirm.label}   ESC: stay`);
    pages = [];
    for (let i = 0; i < lines.length; i += LINES) pages.push(lines.slice(i, i + LINES));
    if (!pages.length) pages.push(['']);
    page = Math.min(page, pages.length - 1);
  }
  const pageText = () => { layout(); return pages[page].join('\n'); };
  game.announce((title ? title + '. ' : '') + text);
  audio.open();

  const mode = {
    name: 'textbox',
    update(dt) {
      if (closing) { open -= dt * 8; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 8);
      const total = pageText().length;
      if (shown < total) {
        const before = Math.floor(shown);
        shown = Math.min(total, shown + dt * CPS);
        if (Math.floor(shown) !== before && ++typedSound % 3 === 0) audio.type();
      }
    },
    action() {
      if (closing) return;
      const total = pageText().length;
      if (shown < total) { shown = total; return; }
      if (page < pages.length - 1) { page++; shown = 0; audio.blip(); return; }
      if (confirm) { closing = true; audio.blip(); confirm.run(); return; }
      mode.back();
    },
    back() { if (!closing) { closing = true; audio.close(); } },
    dir() {},
    draw(ctx, view) {
      const w = boxW();
      layout();
      const h = LINES * BODY_LINE + 12;
      const x = Math.round((view.w - w) / 2);
      const y = Math.round(view.h - h - 6 + (1 - open) * (h + 10));
      // box: cream with a double dark border
      rect(ctx, x - 1, y - 1, w + 2, h + 2, '#fbf7ec');
      rect(ctx, x, y, w, h, '#1a1018');
      rect(ctx, x + 1, y + 1, w - 2, h - 2, '#fbf7ec');
      rect(ctx, x + 2, y + 2, w - 4, h - 4, '#1a1018');
      rect(ctx, x + 3, y + 3, w - 6, h - 6, '#fbf7ec');
      if (title) {
        const tw = Math.min(w - 20, bodyWidth(title) + 10);
        rect(ctx, x + 8, y - 9, tw, 11, '#1a1018');
        rect(ctx, x + 9, y - 8, tw - 2, 9, '#f0b429');
        let t = title;
        while (t.length > 3 && bodyWidth(t) > tw - 8) t = t.slice(0, -2) + '.';
        drawBody(ctx, t, x + 13, y - 7, '#1a1018');
      }
      // typed text
      let left = Math.floor(shown);
      pages[page].forEach((ln, i) => {
        if (left <= 0) return;
        const part = ln.slice(0, left);
        left -= ln.length + 1;
        drawBody(ctx, part, x + 8, y + 7 + i * BODY_LINE, '#1a1018');
      });
      // "more" arrow when the page is complete
      if (shown >= pageText().length && Math.floor(performance.now() / 350) % 2 === 0) {
        const ax = x + w - 12, ay = y + h - 9;
        rect(ctx, ax, ay, 5, 1, '#1a1018'); rect(ctx, ax + 1, ay + 1, 3, 1, '#1a1018'); rect(ctx, ax + 2, ay + 2, 1, 1, '#1a1018');
      }
      if (pages.length > 1) {
        const s = `${page + 1}/${pages.length}`;
        drawText(ctx, s, x + w - 8 - textWidth(s) - 8, y + h - 9, '#8a7a6a');
      }
    },
  };
  return mode;
}
