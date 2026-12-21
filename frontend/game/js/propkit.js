// propkit.js - shared building blocks for room props (props.js and the themed prop modules).
//
// A prop is a plain object: { kind, def, room, x, y, w, h, solid, wall, baseY, label, center,
// arrowY, draw(ctx, t), drawFx?(ctx, t), update?(dt, t, player), createMode?(game) }.
//   - floor props block their tiles and are used by facing them
//   - wall props (on a W tile) hang on the back wall and are used from the floor row below
//   - createMode(game) returns an overlay mode (see main.js); without it E shows `text`

import { TILE, rect, makeCanvas, strHash } from './draw.js';

export const OUT = '#1a1018';

export function cv(w, h, fn) {
  const c = makeCanvas(w, h);
  fn(c.getContext('2d'));
  return c;
}

export function shadowRect(g, x, y, w) {
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(x + 1, y, w - 2, 2);
  g.fillRect(x, y + 1, w, 1);
}

export const fmtLabel = (s, n = 34) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + '...' : s || '');

export function base(def, room, kind) {
  const x = def.x | 0, y = def.y | 0;
  return {
    kind, def, room, x, y, w: 1, h: 1,
    id: def.id || `${kind}-${x}-${y}`,
    seed: strHash(`${room.id}|${kind}|${x}|${y}`),
    solid: true, wall: false, baseY: (y + 1) * TILE + 0.5,
  };
}

export function wallSetup(p) {
  p.wall = true;
  p.baseY = (p.y + p.h) * TILE - 0.5;
}

// Theme of the zone a prop stands in (rooms can theme zones differently).
export const themeAt = (room, x, y) => (room.themeAt ? room.themeAt(x, y) : room.theme);

export function pedestalSprite(h = 14) {
  return cv(16, h + 4, (g) => {
    shadowRect(g, 2, h + 2, 12);
    rect(g, 1, 0, 14, 3, '#8c879c'); rect(g, 1, 0, 14, 1, '#b8b3c8'); rect(g, 1, 3, 14, 1, '#4a4560');
    rect(g, 3, 4, 10, h - 6, '#757090'); rect(g, 3, 4, 2, h - 6, '#8c879c'); rect(g, 11, 4, 2, h - 6, '#5b5670');
    rect(g, 2, h - 2, 12, 3, '#5b5670'); rect(g, 2, h - 2, 12, 1, '#8c879c');
  });
}

// A floor prop drawn from one sprite whose bottom sits on the bottom of its tile row.
// `sprite` is a canvas; `ox` shifts it horizontally (for sprites wider than the footprint).
export function spriteProp(p, sprite, ox = 0) {
  const top = (p.y + 1) * TILE - sprite.height;
  p.top = top;
  p.arrowY = top - 9;
  p.center = { x: p.x * TILE + (p.w * TILE) / 2, y: top + sprite.height / 2 };
  p.draw = (ctx) => ctx.drawImage(sprite, p.x * TILE + ox, top);
  return p;
}

// Look-text fields shared by every simple prop: name, text, optional link.
export function lookSetup(p, def, fallbackName) {
  p.text = def.text || '';
  p.title = def.name || fallbackName;
  p.link = def.link && def.link.href ? def.link : null;
  p.label = def.label || `${p.link ? 'Read' : 'Look'}: ${fmtLabel(p.title)}`;
  return p;
}

// Tiny 4-point twinkle (used by chests, capes, the grail...).
export function twinkle(ctx, x, y, a, c = '#fff2b0') {
  if (a < 0.2) return;
  rect(ctx, x, y, 1, 1, a > 0.75 ? '#ffffff' : c);
  if (a > 0.6) { rect(ctx, x - 1, y, 3, 1, c); rect(ctx, x, y - 1, 1, 3, c); }
}

// Text box style frame (cream, double dark border) - shared by menus.
export function boxFrame(ctx, x, y, w, h) {
  rect(ctx, x - 1, y - 1, w + 2, h + 2, '#fbf7ec');
  rect(ctx, x, y, w, h, OUT);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#fbf7ec');
  rect(ctx, x + 2, y + 2, w - 4, h - 4, OUT);
  rect(ctx, x + 3, y + 3, w - 6, h - 6, '#fbf7ec');
}

// Pixel triangle pointing left / right / down / up.
export function tri(ctx, x, y, dir, c, s = 4) {
  for (let i = 0; i < s; i++) {
    if (dir === 'right') rect(ctx, x + i, y + i, 1, (s - i) * 2 - 1, c);
    else if (dir === 'left') rect(ctx, x + s - 1 - i, y + i, 1, (s - i) * 2 - 1, c);
    else if (dir === 'up') rect(ctx, x + i, y + s - 1 - i, (s - i) * 2 - 1, 1, c);
    else rect(ctx, x + i, y + i, (s - i) * 2 - 1, 1, c);
  }
}

export function openLink(link) {
  const href = String((link && link.href) || link || '');
  if (!href) return;
  if (/^https?:\/\//.test(href) && !href.startsWith(location.origin)) window.open(href, '_blank', 'noopener');
  else location.href = href;
}

export const inside = (hits, x, y) => hits.find((h) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h);
