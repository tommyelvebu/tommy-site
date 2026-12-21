// cape.js - the max cape stand (lives in the Personal room; edit data/rooms/personal.json).
//
//   cape  { "type": "cape", "x":, "y":, "variant": "max" | "quest" | "diary",
//           "name": "Max cape", "text": "look text", "facts": ["short line", ...] }
//         On a floor tile: a wooden mannequin wearing the cape on a lit display stand.
//         On a wall tile: the cape hanging from a rod.
//         E opens a close-up examine view (big cape, name, text, facts).
//
// The cape colours come from the player sprite palette (sprites.js), so the cape
// on the stand is exactly the one the player is wearing.

import { TILE, rect, clamp, easeOut } from './draw.js';
import { drawText, textWidth, drawBody, wrapBody, BODY_LINE } from './font.js';
import { cv, base, wallSetup, lookSetup, twinkle, shadowRect } from './propkit.js';
import { buildCapeMannequin } from './sprites.js';

const CAPES = {
  max: {},
  quest: { cape: '#2a4a9a', capeHi: '#3a64c8', capeLining: '#1a2f6a', trim: '#e6e9ee', trimShade: '#b8bcc6' },
  diary: { cape: '#2f7a35', capeHi: '#4fa84f', capeLining: '#1f5a25', trim: '#f0b429', trimShade: '#c48a1a' },
};
const CAPE_NAMES = { max: 'Max cape', quest: 'Quest point cape', diary: 'Achievement diary cape' };

function makeCape(def, room) {
  const p = base(def, room, 'cape');
  const variant = CAPES[def.variant] ? def.variant : 'max';
  lookSetup(p, def, CAPE_NAMES[variant]);
  p.label = def.label || `Examine: ${p.title}`;
  p.facts = Array.isArray(def.facts) ? def.facts.map(String).slice(0, 4) : [];
  const cols = { cape: '#b3262a', capeHi: '#d03c38', capeLining: '#8c1b1f', trim: '#dcbd80', ...CAPES[variant] };
  const man = buildCapeMannequin(CAPES[variant]);
  p.createMode = (game) => createCapeMode(game, p, man);

  if (room.isWallTile(p.x, p.y)) {
    // hanging cape: rod + cloth, gently swaying hem
    wallSetup(p);
    const x0 = p.x * TILE, y0 = p.y * TILE;
    p.arrowY = y0 - 6;
    p.center = { x: x0 + 8, y: y0 + 10 };
    p.draw = (ctx, t) => {
      rect(ctx, x0 + 1, y0 + 1, 14, 2, '#5e3c20'); rect(ctx, x0, y0 + 1, 1, 2, '#f0b429'); rect(ctx, x0 + 15, y0 + 1, 1, 2, '#f0b429');
      const sway = Math.round(Math.sin(t * 1.5 + p.seed) * 0.8);
      for (let y = 0; y < 15; y++) {
        const half = 4 + (y >> 2);
        const off = y > 9 ? sway : 0;
        rect(ctx, x0 + 8 - half + off, y0 + 3 + y, half * 2, 1, y % 5 === 4 ? cols.capeLining : cols.cape);
        rect(ctx, x0 + 8 - half + off, y0 + 3 + y, 1, 1, cols.trim);
        rect(ctx, x0 + 7 + half + off, y0 + 3 + y, 1, 1, cols.trim);
      }
      rect(ctx, x0 + 4 + sway, y0 + 17, 9, 1, cols.trim);
      rect(ctx, x0 + 6, y0 + 7, 4, 3, cols.trim); rect(ctx, x0 + 7, y0 + 8, 2, 1, cols.capeHi); // emblem
      twinkle(ctx, x0 + 3 + ((t * 3 | 0) % 10), y0 + 6 + ((t * 7 | 0) % 9), Math.sin(t * 3 + p.seed) * 1.2 - 0.3);
    };
    return p;
  }

  // mannequin on a round display stand with a spotlight from above
  const stand = cv(24, 10, (g) => {
    shadowRect(g, 1, 8, 22);
    rect(g, 2, 3, 20, 5, '#4a2c1a'); rect(g, 1, 2, 22, 2, '#8a5a34'); rect(g, 1, 2, 22, 1, '#c98f52');
    rect(g, 9, 4, 6, 3, '#d9a62e'); rect(g, 10, 5, 4, 1, '#6e4a10');
    rect(g, 11, 0, 2, 3, '#5e3c20');
  });
  const bottom = (p.y + 1) * TILE;
  const mx = p.x * TILE - 2, my = bottom - 8 - man.height + 2;
  p.arrowY = my - 9;
  p.center = { x: p.x * TILE + 8, y: my + 14 };
  p.draw = (ctx, t) => {
    ctx.drawImage(stand, p.x * TILE - 4, bottom - 10);
    ctx.drawImage(man, mx, my + Math.round(Math.sin(t * 1.2) * 0.4));
    for (let i = 0; i < 3; i++) twinkle(ctx, Math.round(mx + 4 + ((i * 7 + t * 4) % 12)), Math.round(my + 10 + ((i * 5 + t * 6) % 14)), Math.sin(t * 2.6 + i * 2 + p.seed) * 1.3 - 0.3);
  };
  p.drawFx = (ctx, t) => {
    const a = 0.07 + 0.02 * Math.sin(t * 2);
    ctx.fillStyle = `rgba(255,236,170,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(p.x * TILE + 5, my - 30); ctx.lineTo(p.x * TILE + 11, my - 30);
    ctx.lineTo(p.x * TILE + 22, bottom + 2); ctx.lineTo(p.x * TILE - 6, bottom + 2);
    ctx.closePath(); ctx.fill();
  };
  return p;
}

// Close-up: the cape blown up 3x in a lit display case, text on the right.
// E / ESC / A / B / click closes it.
function createCapeMode(game, p, man) {
  const { audio, camera } = game;
  let open = 0, closing = false;
  camera.focus(p.center, 2.5);
  audio.open();
  game.announce(`${p.title}. ${p.text} ${p.facts.join('. ')}`);
  const mode = {
    name: 'cape', prop: p,
    update(dt) {
      if (closing) { open -= dt * 6; if (open <= 0) game.closeMode(mode); return; }
      open = Math.min(1, open + dt * 4);
    },
    action() { mode.back(); },
    back() { if (!closing) { closing = true; camera.unfocus(); audio.close(); } },
    dir() {},
    click() { mode.back(); return true; },
    draw(ctx, view, t = performance.now() / 1000) {
      const W = view.w, H = view.h, k = easeOut(clamp(open, 0, 1));
      ctx.fillStyle = `rgba(8,6,12,${(0.72 * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
      if (k < 0.02) return;
      ctx.globalAlpha = k;
      const S = 3;
      const cw = man.width * S, ch = man.height * S;
      const textW = Math.min(150, W - cw - 50);
      const lines = wrapBody(p.text, textW);
      const pw = cw + textW + 34, ph = Math.max(ch + 20, 34 + lines.length * BODY_LINE + p.facts.length * 8);
      const px = Math.round(W / 2 - pw / 2), py = Math.round((H - 10 - ph) / 2 + (1 - k) * 16);
      // dark wood display case + velvet backing
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(px + 4, py + 4, pw, ph);
      rect(ctx, px, py, pw, ph, '#1a1018');
      rect(ctx, px + 1, py + 1, pw - 2, ph - 2, '#4a2c1a'); rect(ctx, px + 1, py + 1, pw - 2, 1, '#8a5a34');
      const vx = px + 6, vy = py + 6, vw = cw + 12, vh = ph - 12;
      rect(ctx, vx, vy, vw, vh, '#2a1630');
      // spotlight cone
      ctx.fillStyle = 'rgba(255,236,170,0.12)';
      ctx.beginPath(); ctx.moveTo(vx + vw / 2 - 6, vy); ctx.lineTo(vx + vw / 2 + 6, vy);
      ctx.lineTo(vx + vw, vy + vh); ctx.lineTo(vx, vy + vh); ctx.closePath(); ctx.fill();
      ctx.imageSmoothingEnabled = false;
      const bob = Math.round(Math.sin(t * 1.4) * 1);
      ctx.drawImage(man, vx + 6, vy + vh - ch - 2 + bob, cw, ch);
      for (let i = 0; i < 6; i++) twinkle(ctx, Math.round(vx + 8 + ((i * 13 + t * 9) % (vw - 16))), Math.round(vy + 8 + ((i * 17 + t * 7) % (vh - 16))), Math.sin(t * 2.4 + i * 1.7) * 1.4 - 0.2);
      // text column
      const tx = vx + vw + 8;
      let ty = py + 8;
      drawText(ctx, p.title.toUpperCase(), tx, ty, '#f0b429');
      rect(ctx, tx, ty + 7, Math.min(textW, textWidth(p.title.toUpperCase()) + 6), 1, '#8a5a10');
      ty += 12;
      for (const l of lines) { drawBody(ctx, l, tx, ty, '#f0e6c8'); ty += BODY_LINE; }
      ty += 3;
      for (const f of p.facts) {
        let s = f;
        while (s.length > 1 && textWidth('* ' + s) > textW) s = s.slice(0, -1);
        drawText(ctx, '* ' + s, tx, ty, '#c9b074'); ty += 8;
      }
      ctx.globalAlpha = 1;
      const hint = game.touch ? 'A/B CLOSE' : 'E/ESC CLOSE';
      drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, '#c9b074');
    },
  };
  return mode;
}

export const CAPE_PROPS = { cape: makeCape };
