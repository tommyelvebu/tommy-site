// doors.js - the lobby's big double doors: one style per subject, a hanging name sign above each,
// and the swing-open animation (both leaves swing inward around their hinges).
//
// Styles: iron (gym) · workshop (projects) · academy (study & work) · home (personal)
//         gold (spare: royal gold) · wood / office / steel / grad (generic)

import { TILE, rect, line, disc } from './draw.js';
import { drawTextCentered, textWidth } from './font.js';
import { THEMES, STYLE_THEME } from './themes.js';

export const DOOR_W = 3; // tiles

// Leaf area (both leaves together) inside the 3-tile slot.
export function doorRect(col) {
  return { x: col * TILE + 5, y: 31, w: 38, h: 33 };
}

const S = {
  wood:     { frame: '#4a2c1a', leaf: '#8a5a2e', line: '#6e4524', knob: '#f0b429', trim: '#a8743f' },
  iron:     { frame: '#24242a', leaf: '#5b5f6b', line: '#43464f', knob: '#c9ced8', trim: '#8c939e' },
  workshop: { frame: '#3a2314', leaf: '#9a6a3a', line: '#6e4524', knob: '#c9ced8', trim: '#c98f52' },
  academy:  { frame: '#24182f', leaf: '#3a2a5a', line: '#2b1f44', knob: '#f0b429', trim: '#f0b429' },
  home:     { frame: '#f0e6d0', leaf: '#2f6a4a', line: '#24563a', knob: '#f0b429', trim: '#ffffff' },
  gold:     { frame: '#8a5a10', leaf: '#f0b429', line: '#c48a1a', knob: '#fff2b0', trim: '#fff2b0' },
  office:   { frame: '#1f3b5c', leaf: '#5fa8dc', line: '#3d7fb0', knob: '#e6ecf2', trim: '#cfeaff' },
  steel:    { frame: '#3c4048', leaf: '#8c939e', line: '#6c727c', knob: '#2a2d33', trim: '#c9ced8' },
  grad:     { frame: '#24182f', leaf: '#3a2a5a', line: '#2b1f44', knob: '#f0b429', trim: '#f0b429' },
};
export const doorPalette = (style) => S[style] || S.wood;

// ---------------------------------------------------------------- static door art

export function drawDoor(ctx, col, style) {
  const d = doorRect(col);
  const P = doorPalette(style);
  const hw = d.w / 2;
  // stone surround + lintel, then the frame
  rect(ctx, d.x - 5, d.y - 5, d.w + 10, d.h + 5, '#3f3b52');
  rect(ctx, d.x - 5, d.y - 5, d.w + 10, 1, '#757090');
  rect(ctx, d.x - 3, d.y - 3, d.w + 6, d.h + 3, P.frame);
  rect(ctx, d.x - 3, d.y - 3, d.w + 6, 1, 'rgba(255,255,255,0.22)');
  rect(ctx, d.x, d.y, d.w, d.h, P.leaf);
  // each leaf gets a bevel + the seam in the middle
  for (const lx of [d.x, d.x + hw]) {
    rect(ctx, lx, d.y, hw, 1, 'rgba(255,255,255,0.18)');
    rect(ctx, lx, d.y, 1, d.h, 'rgba(255,255,255,0.12)');
    rect(ctx, lx + hw - 1, d.y, 1, d.h, 'rgba(0,0,0,0.25)');
  }
  rect(ctx, d.x + hw - 1, d.y, 2, d.h, P.line);
  const cx = d.x + hw;
  const knobs = (y = d.y + 19) => { rect(ctx, cx - 4, y, 2, 2, P.knob); rect(ctx, cx + 2, y, 2, 2, P.knob); };

  switch (style) {
    case 'iron': {
      for (const lx of [d.x, d.x + hw]) {
        rect(ctx, lx + 2, d.y + 2, hw - 4, d.h - 8, P.line);
        rect(ctx, lx + 3, d.y + 3, hw - 6, d.h - 10, P.leaf);
        for (const [rx, ry] of [[2, 2], [hw - 3, 2], [2, d.h - 7], [hw - 3, d.h - 7]]) rect(ctx, lx + rx, d.y + ry, 1, 1, P.knob);
      }
      // hazard stripes along the bottom
      for (let x = 0; x < d.w; x++) for (let y = 0; y < 4; y++) if ((x + y) % 6 < 3) rect(ctx, d.x + x, d.y + d.h - 4 + y, 1, 1, '#e0b020');
      // barbell across both leaves
      const by = d.y + 10;
      rect(ctx, d.x + 3, by + 3, d.w - 6, 1, '#c9ced8');
      // competition plates: big red, smaller blue, then a collar
      for (const [x, h, c] of [[5, 11, '#c8323a'], [8, 8, '#2f5fb0'], [d.w - 7, 11, '#c8323a'], [d.w - 10, 8, '#2f5fb0']]) {
        rect(ctx, d.x + x, by + 3 - (h >> 1), 2, h + 1, '#1a1018');
        rect(ctx, d.x + x, by + 4 - (h >> 1), 2, h - 1, c);
        rect(ctx, d.x + x, by + 4 - (h >> 1), 1, h - 1, 'rgba(255,255,255,0.25)');
      }
      for (const x of [11, d.w - 12]) rect(ctx, d.x + x, by + 2, 1, 3, '#e0e4ea');
      knobs(d.y + 21);
      break;
    }
    case 'workshop': {
      for (let x = d.x + 4; x < d.x + d.w; x += 5) if (Math.abs(x - cx) > 1) rect(ctx, x, d.y, 1, d.h, P.line);
      for (const y of [d.y + 5, d.y + d.h - 8]) { // iron straps with rivets
        rect(ctx, d.x, y, d.w, 3, '#3c4048'); rect(ctx, d.x, y, d.w, 1, '#5b606b');
        for (let x = d.x + 2; x < d.x + d.w; x += 6) rect(ctx, x, y + 1, 1, 1, '#c9ced8');
      }
      // gear + hammer emblem
      const gy = d.y + 17;
      disc(ctx, cx, gy, 6, 6, '#3c4048');
      for (const [ox, oy] of [[0, -7], [0, 6], [-7, 0], [6, 0], [-5, -5], [4, -5], [-5, 4], [4, 4]]) rect(ctx, cx + ox, gy + oy, 2, 2, '#3c4048');
      disc(ctx, cx, gy, 4, 4, '#8c939e'); disc(ctx, cx, gy, 2, 2, '#3c4048');
      line(ctx, cx - 6, gy + 7, cx + 5, gy - 6, '#c98f52');
      rect(ctx, cx + 3, gy - 8, 5, 3, '#5b606b');
      knobs(d.y + 25);
      break;
    }
    case 'academy':
    case 'grad': {
      for (const lx of [d.x, d.x + hw]) {
        // arched glass pane on top, panel below
        rect(ctx, lx + 3, d.y + 4, hw - 6, 10, '#f0c860');
        rect(ctx, lx + 4, d.y + 3, hw - 8, 1, '#f0c860');
        rect(ctx, lx + 3, d.y + 4, hw - 6, 1, '#fff2b0');
        rect(ctx, lx + Math.floor(hw / 2) - 1, d.y + 3, 1, 11, P.line);
        rect(ctx, lx + 3, d.y + 9, hw - 6, 1, P.line);
        rect(ctx, lx + 3, d.y + 18, hw - 6, d.h - 22, P.line);
        rect(ctx, lx + 4, d.y + 19, hw - 8, d.h - 24, P.leaf);
      }
      // mortarboard over the seam
      const my = d.y + 23;
      for (let i = 0; i < 3; i++) rect(ctx, cx - 6 + i * 2, my + i, 12 - i * 4, 1, '#111');
      for (let i = 0; i < 3; i++) rect(ctx, cx - 4 + i, my - 1 - i, 8 - i * 2, 1, '#111');
      rect(ctx, cx - 3, my + 3, 6, 3, '#111');
      rect(ctx, cx + 4, my, 1, 5, P.trim); rect(ctx, cx + 3, my + 5, 3, 2, P.trim);
      knobs(d.y + 15);
      break;
    }
    case 'home': {
      for (const lx of [d.x, d.x + hw]) {
        // 2x2 window panes on top, raised panel below
        rect(ctx, lx + 3, d.y + 3, hw - 6, 11, P.trim);
        for (const [px, py] of [[4, 4], [Math.floor(hw / 2) + 1, 4], [4, 9], [Math.floor(hw / 2) + 1, 9]]) {
          rect(ctx, lx + px, d.y + py, Math.floor(hw / 2) - 4, 4, '#f6d690');
          rect(ctx, lx + px, d.y + py, 1, 1, '#fff6d8');
        }
        rect(ctx, lx + 3, d.y + 18, hw - 6, d.h - 22, P.line);
        rect(ctx, lx + 4, d.y + 19, hw - 8, d.h - 24, P.leaf);
      }
      // wreath with a red bow, centred on the seam
      const wy = d.y + 22;
      disc(ctx, cx, wy, 6, 6, '#2f7a35');
      disc(ctx, cx, wy, 3, 3, P.line);
      for (const [ox, oy] of [[-4, -3], [3, -4], [5, 2], [-5, 2], [0, 5]]) rect(ctx, cx + ox, wy + oy, 1, 1, '#e8423a');
      rect(ctx, cx - 2, wy - 7, 4, 2, '#c83a3a'); rect(ctx, cx - 1, wy - 5, 1, 3, '#c83a3a'); rect(ctx, cx + 1, wy - 5, 1, 3, '#c83a3a');
      rect(ctx, cx - 4, d.y + d.h - 6, 8, 2, '#d9a62e'); // mail slot
      knobs(d.y + 17);
      break;
    }
    case 'gold': {
      for (const lx of [d.x, d.x + hw]) {
        rect(ctx, lx + 2, d.y + 2, hw - 4, d.h - 4, P.line);
        rect(ctx, lx + 3, d.y + 3, hw - 6, d.h - 6, P.leaf);
        line(ctx, lx + 4, d.y + d.h - 6, lx + 8, d.y + d.h - 10, '#fff2b0');
      }
      // max cape emblem on a dark shield across the seam
      rect(ctx, cx - 6, d.y + 6, 12, 15, '#231b2b');
      rect(ctx, cx - 5, d.y + 21, 10, 2, '#231b2b'); rect(ctx, cx - 3, d.y + 23, 6, 1, '#231b2b');
      rect(ctx, cx - 4, d.y + 8, 8, 12, '#b3262a');
      rect(ctx, cx - 4, d.y + 8, 8, 1, '#dcbd80'); rect(ctx, cx - 4, d.y + 19, 8, 1, '#dcbd80');
      rect(ctx, cx - 1, d.y + 11, 2, 4, '#f0b429'); rect(ctx, cx - 2, d.y + 12, 4, 2, '#f0b429');
      knobs(d.y + 25);
      break;
    }
    case 'office':
      for (const lx of [d.x, d.x + hw]) for (let i = 0; i < 2; i++) line(ctx, lx + 3 + i * 6, d.y + 14, lx + 9 + i * 6, d.y + 6, P.trim);
      rect(ctx, cx - 3, d.y + 14, 1, 8, P.knob); rect(ctx, cx + 2, d.y + 14, 1, 8, P.knob);
      break;
    case 'steel':
      for (let y = d.y + 4; y < d.y + d.h; y += 6) rect(ctx, d.x, y, d.w, 1, P.line);
      rect(ctx, cx - 7, d.y + 6, 14, 6, '#d9a62e'); rect(ctx, cx - 5, d.y + 8, 10, 1, '#6e4a10');
      knobs();
      break;
    default:
      for (let x = d.x + 4; x < d.x + d.w; x += 5) if (Math.abs(x - cx) > 1) rect(ctx, x, d.y, 1, d.h, P.line);
      rect(ctx, d.x, d.y + 8, d.w, 1, P.line);
      rect(ctx, d.x, d.y + 26, d.w, 1, P.line);
      knobs();
  }
  // threshold step
  rect(ctx, d.x - 4, d.y + d.h - 1, d.w + 8, 1, '#2c2838');
}

// Hanging name sign above a door (two little chains from the ceiling beam).
export function drawDoorSign(ctx, col, text, style) {
  const P = doorPalette(style);
  const label = String(text || '').toUpperCase().slice(0, 14);
  if (!label) return;
  const cx = col * TILE + (DOOR_W * TILE) / 2;
  const w = textWidth(label) + 10, h = 10;
  const x = Math.round(cx - w / 2), y = 16;
  for (const chx of [x + 3, x + w - 4]) { rect(ctx, chx, 14, 1, 3, '#8c939e'); rect(ctx, chx, y + 1, 1, 1, '#c9ced8'); }
  rect(ctx, x, y + 1, w, h, '#1a1018');
  rect(ctx, x + 1, y + 2, w - 2, h - 2, P.frame === '#f0e6d0' ? '#2f6a4a' : P.frame);
  rect(ctx, x + 1, y + 2, w - 2, 1, P.trim);
  rect(ctx, x + 1, y + h - 1, w - 2, 1, 'rgba(0,0,0,0.35)');
  drawTextCentered(ctx, label, cx, y + 4, style === 'gold' ? '#fff2b0' : '#f0e6c8');
}

// Copy each closed leaf out of the painted background so it can be drawn swinging.
export function captureLeaves(canvas, col) {
  const d = doorRect(col);
  const hw = d.w / 2;
  return [0, 1].map((i) => {
    const c = document.createElement('canvas');
    c.width = hw; c.height = d.h;
    c.getContext('2d').drawImage(canvas, d.x + i * hw, d.y, hw, d.h, 0, 0, hw, d.h);
    return c;
  });
}

// ---------------------------------------------------------------- animation

// An open (or opening) door: the room beyond with its floor + warm light, both leaves swinging
// inward around their outer hinges (narrower, and shorter at the far edge). doorK 0..1.
export function drawDoorAnim(ctx, it, t) {
  const d = it.door;
  const k = it.doorK;
  const hw = d.w / 2;
  const [L, R] = it.leaves;
  const th = THEMES[it.data.theme] || THEMES[STYLE_THEME[it.data.style]] || THEMES.study;
  rect(ctx, d.x, d.y, d.w, d.h, '#0d0a12');
  // far wall + floor of the room beyond, in perspective
  rect(ctx, d.x + 4, d.y + 5, d.w - 8, d.h - 15, th.c.wall[0]);
  ctx.fillStyle = 'rgba(8,6,12,0.5)';
  ctx.fillRect(d.x + 4, d.y + 5, d.w - 8, d.h - 15);
  rect(ctx, d.x + 4, d.y + d.h - 12, d.w - 8, 2, th.c.base[0]);
  for (let i = 0; i < 10; i++) {
    const inset = Math.max(0, 4 - Math.floor(i / 2.5));
    rect(ctx, d.x + inset, d.y + d.h - 10 + i, d.w - 2 * inset, 1, th.c.floor[(i >> 1) % 3]);
  }
  ctx.fillStyle = `rgba(255,214,150,${(0.24 * k).toFixed(3)})`;
  ctx.fillRect(d.x + 2, d.y + 3, d.w - 4, d.h - 3);
  // the two leaves
  const lw = Math.max(2, Math.round(hw * (1 - 0.84 * k)));
  const shrink = 4 * k;
  for (let i = 0; i < lw; i++) {
    const sx = Math.min(hw - 1, Math.floor((i * hw) / lw));
    const cut = Math.round((shrink * i) / lw);
    ctx.drawImage(L, sx, 0, 1, d.h, d.x + i, d.y + cut, 1, d.h - cut * 2);
    ctx.drawImage(R, hw - 1 - sx, 0, 1, d.h, d.x + d.w - 1 - i, d.y + cut, 1, d.h - cut * 2);
  }
  ctx.fillStyle = `rgba(0,0,0,${(0.45 * k).toFixed(3)})`;
  ctx.fillRect(d.x, d.y, lw, d.h);
  ctx.fillRect(d.x + d.w - lw, d.y, lw, d.h);
  // light spilling out onto the lobby floor
  ctx.fillStyle = `rgba(255,214,150,${(0.12 * k).toFixed(3)})`;
  for (let i = 0; i < 16; i++) ctx.fillRect(d.x - Math.floor(i / 2), d.y + d.h + i, d.w + Math.floor(i / 2) * 2, 1);
}
