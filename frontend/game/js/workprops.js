// workprops.js - work-life props for the Study & Work room (look text on E).
//
//   desk  { "type": "desk", "x":, "y":, "name", "text", "screen": "code" | "dash" | "burrito" }
//         2 tiles wide: a desk with a monitor (live scrolling code, a little dashboard, or the
//         spinning-burrito prank page), keyboard, a steaming mug and a tiny plant. With
//         "burrito", E opens a close-up of the screen (burrito.js) and `text` is the caption.
//   pi    { "type": "pi", "x":, "y":, "name", "text", "link"? }
//         A Raspberry Pi in its red/white case on a side table, LEDs blinking, cable to the wall.
//   workstation { "type": "workstation", "x":, "y":, "name", "text", "bubbles": ["git push", ...] }
//         3 tiles wide x 2 tall (x,y = bottom-left tile): a sit/stand desk (white frame, teak top)
//         with a curved 49" ultrawide, a small Mac desktop, keyboard + mouse, and ghoul Tommy
//         walking in place on a walking pad in front of it (seen from behind). Now and then a
//         little speech bubble pops up (`bubbles`, default: git push / zzz / ...).
//   chessboard { "type": "chessboard", "x":, "y":, "name", "text", "link": {"href", "label"} }
//         A chess board mid-game on a table (place it on a `T` tile). E shows the text and
//         offers to open the link (e.g. a chess.com profile to challenge the owner).
//   officechair { "type": "officechair", "x":, "y":, "name", "text", "turn": "left" | "right" }
//         An empty black office chair, pushed back and slightly turned.

import { TILE, rect, line } from './draw.js';
import { buildGhoulFrames, SPRITE_W, SPRITE_H } from './sprites.js';
import { drawSmallBurritoScreen, createBurritoMode } from './burrito.js';
import { OUT, cv, base, lookSetup, shadowRect, spriteProp } from './propkit.js';
import { drawText, textWidth } from './font.js';

// ---------------------------------------------------------------- desk
function makeDesk(def, room) {
  const p = base(def, room, 'desk');
  lookSetup(p, def, 'Desk');
  p.w = 2;
  const screen = ['dash', 'burrito'].includes(def.screen) ? def.screen : 'code';
  if (screen === 'burrito') { p.label = def.label || `View: ${p.title} screen`; p.createMode = (game) => createBurritoMode(game, p); }
  const spr = cv(32, 30, (g) => {
    shadowRect(g, 1, 28, 30);
    // desk: white top, grey legs + drawer unit
    rect(g, 0, 14, 32, 4, '#e6e9ee'); rect(g, 0, 14, 32, 1, '#ffffff'); rect(g, 0, 17, 32, 1, '#b8bcc6');
    rect(g, 1, 18, 2, 10, '#8c939e'); rect(g, 29, 18, 2, 10, '#8c939e');
    rect(g, 20, 18, 9, 10, '#c9ced8'); rect(g, 20, 22, 9, 1, '#8c939e'); rect(g, 23, 20, 3, 1, '#5b606b'); rect(g, 23, 25, 3, 1, '#5b606b');
    // monitor on a stand
    rect(g, 6, 0, 20, 13, OUT); rect(g, 7, 1, 18, 10, '#101418');
    rect(g, 14, 12, 4, 2, '#3c4048'); rect(g, 12, 13, 8, 1, '#5b606b');
    // keyboard + mouse
    rect(g, 8, 14, 14, 2, '#3c4048'); for (let x = 9; x < 21; x += 2) rect(g, x, 14, 1, 1, '#8c939e');
    rect(g, 24, 14, 2, 2, '#3c4048');
    // mug + tiny plant
    rect(g, 1, 10, 4, 4, '#2f5d8a'); rect(g, 5, 11, 1, 2, '#2f5d8a'); rect(g, 1, 10, 4, 1, '#5fa8dc');
    rect(g, 27, 10, 4, 4, '#b5562c'); rect(g, 28, 6, 2, 4, '#3e8a3e'); rect(g, 27, 7, 1, 2, '#5fb85a'); rect(g, 30, 7, 1, 2, '#5fb85a');
  });
  const top = (p.y + 1) * TILE - spr.height;
  p.arrowY = top - 9;
  p.center = { x: p.x * TILE + 16, y: top + 8 };
  const sx = p.x * TILE + 7, sy = top + 1;
  p.draw = (ctx, t) => {
    ctx.drawImage(spr, p.x * TILE, top);
    // live screen (18 x 10)
    if (screen === 'burrito') drawSmallBurritoScreen(ctx, sx, sy, t);
    else if (screen === 'code') {
      const off = Math.floor(t * 2);
      for (let i = 0; i < 4; i++) {
        const n = (i + off) * 7;
        const ind = (n % 3) * 2, len = 3 + (n * 13) % 9;
        rect(ctx, sx + 1 + ind, sy + 1 + i * 2, Math.min(len, 16 - ind), 1, ['#5fe07a', '#8fd0f0', '#f0d060', '#f4a0a0'][n % 4]);
      }
      if (Math.floor(t * 2.5) % 2) rect(ctx, sx + 2, sy + 9, 2, 1, '#ffffff');
    } else {
      rect(ctx, sx + 1, sy + 1, 7, 8, '#1f2b3a');
      for (let i = 0; i < 4; i++) rect(ctx, sx + 2 + i * 2, sy + 8 - ((i * 3 + Math.floor(t)) % 5) - 1, 1, ((i * 3 + Math.floor(t)) % 5) + 1, '#5fa8dc');
      rect(ctx, sx + 10, sy + 1, 7, 3, '#3e8a3e'); rect(ctx, sx + 10, sy + 5, 7, 4, '#2f5d8a');
    }
    // steam from the mug
    const k = (t * 0.8) % 1;
    ctx.fillStyle = `rgba(255,255,255,${(0.5 * (1 - k)).toFixed(2)})`;
    ctx.fillRect(p.x * TILE + 2 + Math.round(Math.sin(t * 3)), top + 8 - Math.round(k * 6), 1, 2);
  };
  p.drawFx = (ctx) => { // monitor glow on the desk
    ctx.fillStyle = 'rgba(140,200,255,0.08)';
    ctx.fillRect(sx - 2, sy + 12, 22, 4);
  };
  return p;
}

// ---------------------------------------------------------------- Raspberry Pi
function makePi(def, room) {
  const p = base(def, room, 'pi');
  lookSetup(p, def, 'Raspberry Pi');
  const spr = cv(16, 22, (g) => {
    shadowRect(g, 2, 20, 12);
    // little side table
    rect(g, 1, 10, 14, 3, '#8a5a34'); rect(g, 1, 10, 14, 1, '#c98f52');
    rect(g, 2, 13, 2, 7, '#5e3c20'); rect(g, 12, 13, 2, 7, '#5e3c20');
    // official red / white case with the lid's raspberry
    rect(g, 3, 4, 10, 6, OUT); rect(g, 4, 5, 8, 4, '#e6e9ee'); rect(g, 4, 5, 8, 1, '#ffffff');
    rect(g, 4, 8, 8, 1, '#c83a3a');
    rect(g, 7, 5, 2, 2, '#c83a3a'); rect(g, 7, 4, 2, 1, '#3e8a3e');
    // ethernet (yellow) + power (black) cables dropping off the back
    line(g, 12, 6, 15, 9, '#f0b429'); rect(g, 15, 9, 1, 11, '#f0b429');
    line(g, 3, 7, 0, 10, '#24242a'); rect(g, 0, 10, 1, 10, '#24242a');
    // "nginx" sticker
    rect(g, 4, 11, 4, 1, '#3e8a3e');
  });
  const top = (p.y + 1) * TILE - spr.height;
  p.arrowY = top - 6;
  p.center = { x: p.x * TILE + 8, y: top + 7 };
  p.draw = (ctx, t) => {
    ctx.drawImage(spr, p.x * TILE, top);
    rect(ctx, p.x * TILE + 4, top + 9, 1, 1, '#ff3a3a');                                             // power LED
    rect(ctx, p.x * TILE + 6, top + 9, 1, 1, Math.sin(t * 17) * Math.sin(t * 5.3) > 0 ? '#5fe07a' : '#1f4a2a'); // activity
  };
  p.drawFx = (ctx, t) => {
    const a = 0.05 + 0.03 * Math.sin(t * 3);
    ctx.fillStyle = `rgba(95,224,122,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(p.x * TILE + 8, top + 7, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  };
  return p;
}


// ---------------------------------------------------------------- walking-pad workstation
const TEAK = { top: '#b5713a', hi: '#d08e52', edge: '#8a5228', grain: '#a4652f' };
const WHITE = { leg: '#eef0f4', shade: '#c4c9d2' };

function makeWorkstation(def, room) {
  const p = base(def, room, 'workstation');
  lookSetup(p, def, 'Walking-pad workstation');
  if (!def.text) p.passive = true; // no text = just scenery: solid, but no 'press E'
  p.w = 3; p.h = 2;
  const W = 48, H = 56;
  // curved ultrawide: the two ends bulge towards you (taller), the middle sits back
  const bend = (x) => Math.round(((x - 22) / 19) ** 2 * 1.6);
  const MON = { x0: 3, x1: 41, y0: 5, y1: 15 };
  const desk = cv(W, H, (g) => {
    // legs (white frame) first, desk top over them
    for (const lx of [5, 41]) {
      rect(g, lx, 24, 2, 13, WHITE.leg); rect(g, lx + 1, 24, 1, 13, WHITE.shade);
      rect(g, lx - 3, 37, 8, 2, WHITE.leg); rect(g, lx - 3, 38, 8, 1, WHITE.shade);
    }
    rect(g, 6, 25, 36, 2, WHITE.shade);                                   // cross beam / motor housing
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(2, 38, 44, 2);           // feet shadow
    // teak top
    rect(g, 1, 20, 46, 3, TEAK.top); rect(g, 1, 20, 46, 1, TEAK.hi); rect(g, 1, 23, 46, 1, TEAK.edge);
    for (const [gx, gw] of [[4, 9], [17, 6], [28, 11], [40, 5]]) rect(g, gx, 21, gw, 1, TEAK.grain);
    rect(g, 36, 24, 5, 2, '#24242a'); rect(g, 37, 24, 1, 1, '#ffffff'); rect(g, 39, 24, 1, 1, '#ffffff'); // up/down buttons
    // monitor stand
    rect(g, 20, 15, 4, 5, '#24242a'); rect(g, 15, 19, 14, 1, '#3c4048');
    // curved ultrawide: black frame column by column
    for (let x = MON.x0; x <= MON.x1; x++) {
      const b = bend(x);
      rect(g, x, MON.y0 - b, 1, MON.y1 - MON.y0 + 2 * b + 1, '#0b0b0f');
    }
    // Mac desktop: compact silver box with a front LED
    rect(g, 40, 14, 7, 6, '#9aa0ad'); rect(g, 40, 14, 7, 1, '#e6e9ee'); rect(g, 41, 15, 5, 4, '#c9ced8');
    rect(g, 41, 18, 1, 1, '#5fe07a'); for (let x = 43; x < 46; x++) rect(g, x, 18, 1, 1, x % 2 ? '#9aa0ad' : '#b8bcc6');
    // keyboard + mouse
    rect(g, 13, 19, 16, 2, '#3c4048'); for (let x = 14; x < 28; x += 2) rect(g, x, 19, 1, 1, '#6c727c');
    rect(g, 31, 19, 3, 2, '#2a2d33'); rect(g, 32, 19, 1, 1, '#5b606b');
    // mug
    rect(g, 3, 16, 3, 4, '#e6e9ee'); rect(g, 6, 17, 1, 2, '#e6e9ee');
  });
  const pad = cv(28, 12, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(1, 9, 26, 3);
    rect(g, 0, 1, 28, 9, '#1a1a1f'); rect(g, 1, 2, 26, 7, '#2a2d33');
    rect(g, 0, 0, 28, 2, '#5b606b'); rect(g, 12, 0, 4, 1, '#101418'); rect(g, 13, 0, 2, 1, '#5fe07a'); // console + speed LED
  });
  const frames = buildGhoulFrames();
  const bottom = (p.y + 1) * TILE, top = bottom - H, x0 = p.x * TILE;
  const bubbles = Array.isArray(def.bubbles) && def.bubbles.length ? def.bubbles.map(String) : ['git push', 'zzz', 'braaains', 'step 9,412', 'LGTM'];
  p.arrowY = top - 6;
  p.center = { x: x0 + 24, y: top + 20 };
  p.draw = (ctx, t) => {
    ctx.drawImage(desk, x0, top);
    // ultrawide screen: scrolling code on the left, a dashboard on the right
    for (let x = MON.x0 + 1; x < MON.x1; x++) {
      const b = bend(x);
      rect(ctx, x0 + x, top + MON.y0 - b + 1, 1, MON.y1 - MON.y0 + 2 * b - 1, x < 27 ? '#0f1a14' : '#101824');
    }
    const off = Math.floor(t * 2.5);
    for (let i = 0; i < 4; i++) {
      const n = (i + off) * 7, ind = (n % 3) * 2, len = 4 + (n * 13) % 12;
      rect(ctx, x0 + 6 + ind, top + 7 + i * 2, Math.min(len, 19 - ind), 1, ['#5fe07a', '#8fd0f0', '#f0d060', '#9fb59a'][n % 4]);
    }
    for (let i = 0; i < 6; i++) { const hgt = 1 + ((i * 5 + Math.floor(t * 1.5)) % 6); rect(ctx, x0 + 28 + i * 2, top + 14 - hgt, 1, hgt, '#5fa8dc'); }
    rect(ctx, x0 + 28, top + 6, 11, 1, '#3e8a3e'); rect(ctx, x0 + 28, top + 6, 3 + Math.floor((t * 2) % 8), 1, '#5fe07a');
    // walking pad with a moving belt
    const px = x0 + 10, py = bottom - 13;
    ctx.drawImage(pad, px, py);
    const belt = Math.floor(t * 14) % 4;
    for (let y = py + 2 + belt; y < py + 9; y += 4) rect(ctx, px + 2, y, 24, 1, '#3c4048');
    // ghoul, walking in place (4-frame cycle) with a little bob
    const f = Math.floor(t * 6) % 4;
    const bob = f === 1 || f === 3 ? 0 : -1;
    ctx.globalAlpha = 0.5; // see-through ghost: the pad and desk show through him
    ctx.drawImage(frames[f], px + 14 - SPRITE_W / 2, py + 9 - SPRITE_H + bob);
    ctx.globalAlpha = 1;
  };
  p.drawFx = (ctx, t) => {
    // green monitor glow spilling onto the desk and the floor
    const a = 0.06 + 0.02 * Math.sin(t * 2.3);
    ctx.fillStyle = `rgba(95,224,122,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(x0 + 24, top + 30, 20, 6, 0, 0, Math.PI * 2); ctx.fill(); // on the desk front
    ctx.beginPath(); ctx.ellipse(x0 + 24, top + 52, 18, 4, 0, 0, Math.PI * 2); ctx.fill(); // and the floor
    // a faint wisp drifting off his head
    const k = (t * 0.5) % 1;
    ctx.fillStyle = `rgba(200,255,210,${(0.35 * (1 - k)).toFixed(3)})`;
    ctx.fillRect(Math.round(x0 + 24 + Math.sin(t * 2) * 3), Math.round(top + 18 - k * 14), 1, 2);
    // speech bubble now and then (shown 2.5s out of every 8s)
    const cyc = t % 8;
    if (cyc < 2.5) {
      const msg = bubbles[Math.floor(t / 8) % bubbles.length];
      const tw = textWidth(msg.toUpperCase()) + 6, bx = Math.round(x0 + 30), by = Math.round(top + 2 - Math.min(1, cyc * 4) * 3);
      ctx.fillStyle = '#fbf7ec'; ctx.fillRect(bx, by, tw, 9);
      ctx.fillStyle = '#1a1018'; ctx.fillRect(bx, by + 9, tw, 1); ctx.fillRect(bx - 1, by, 1, 9); ctx.fillRect(bx + tw, by, 1, 9); ctx.fillRect(bx, by - 1, tw, 1);
      ctx.fillStyle = '#fbf7ec'; ctx.fillRect(bx + 2, by + 9, 2, 2);
      drawText(ctx, msg.toUpperCase(), bx + 3, by + 2, '#1a1018');
    }
  };
  return p;
}

// ---------------------------------------------------------------- office chair
function makeOfficeChair(def, room) {
  const p = base(def, room, 'officechair');
  lookSetup(p, def, 'Office chair');
  const flip = def.turn === 'left';
  const spr = cv(16, 26, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(2, 23, 12, 3);
    // five-star base on casters, gas lift
    rect(g, 7, 17, 2, 5, '#5b606b');
    rect(g, 2, 21, 12, 1, '#24242a'); rect(g, 7, 20, 2, 3, '#24242a');
    for (const x of [1, 6, 10, 14]) rect(g, x, 22, 2, 2, '#101014');
    // seat (turned: drawn a bit skewed) + backrest seen from the back-side
    rect(g, 2, 14, 12, 4, '#101014'); rect(g, 3, 14, 10, 1, '#2a2a32');
    rect(g, 4, 1, 9, 13, '#101014'); rect(g, 5, 2, 7, 11, '#1e1e26'); rect(g, 5, 2, 7, 1, '#34343e');
    rect(g, 8, 4, 1, 8, '#101014');                                       // seam
    rect(g, 1, 11, 2, 4, '#24242a'); rect(g, 13, 11, 2, 4, '#24242a');   // arm rests
    rect(g, 1, 10, 3, 1, '#34343e'); rect(g, 12, 10, 3, 1, '#34343e');
  });
  const img = flip ? cv(16, 26, (g) => { g.translate(16, 0); g.scale(-1, 1); g.drawImage(spr, 0, 0); }) : spr;
  return spriteProp(p, img);
}

// ---------------------------------------------------------------- chess board
// Seen from above at an angle: 8x8 squares drawn 2px wide x 1px tall, tiny pieces standing on them.
function makeChessboard(def, room) {
  const p = base(def, room, 'chessboard');
  lookSetup(p, def, 'Chess board');
  p.label = def.label || 'Challenge me to chess';
  const LIGHT = '#eeeed2', DARK = '#769656'; // chess.com-style green board
  const W = 16, H = 14;
  const spr = cv(W, H, (g) => {
    const y0 = 4; // board face starts below the standing pieces' heads
    // thickness / frame
    rect(g, 0, y0 + 8, W, 2, '#4a2c1a'); rect(g, 0, y0 + 8, W, 1, '#6e4524');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) rect(g, c * 2, y0 + r, 2, 1, (r + c) % 2 ? DARK : LIGHT);
    rect(g, 0, y0 - 1, W, 1, '#6e4524');
    // pieces: back rank row 0 (black), pawns row 1; white pawns row 6, back rank row 7
    const back = [2, 1, 1, 3, 4, 1, 1, 2]; // rook, knight, bishop, queen, king... heights vary
    for (let c = 0; c < 8; c++) {
      for (const [row, col, outline, tall] of [[0, '#25252b', '#0d0d10', back[c]], [7, '#fdfdfd', '#6c727c', back[c]]]) {
        const h = tall > 2 ? 3 : 2;
        const by = y0 + row; // piece base row
        rect(g, c * 2, by - h + 1, 2, h, col);
        rect(g, c * 2, by - h + 1, 1, h, outline === '#6c727c' ? '#d8dce4' : '#3a3a44');
        if (tall === 4) rect(g, c * 2, by - h, 1, 1, col); // king's cross
      }
      for (const [row, col] of [[1, '#25252b'], [6, '#fdfdfd']]) rect(g, c * 2, y0 + row, 2, 1, col);
    }
    // a few captured / advanced pieces for a "game in progress" look
    rect(g, 6, y0 + 3, 2, 1, '#fdfdfd'); rect(g, 6, y0 + 6, 2, 1, LIGHT);
    rect(g, 10, y0 + 4, 2, 1, '#25252b'); rect(g, 10, y0 + 1, 2, 1, DARK);
    shadowRect(g, 0, H - 1, W);
  });
  const top = (p.y + 1) * TILE - H - 6; // sits on the tabletop
  p.top = top;
  p.arrowY = top - 8;
  p.center = { x: p.x * TILE + 8, y: top + H / 2 };
  p.draw = (ctx, t) => {
    ctx.drawImage(spr, p.x * TILE, top);
    // little glint across the board now and then
    const k = (t * 0.4 + p.seed % 5) % 1;
    if (k < 0.2) rect(ctx, p.x * TILE + Math.round(k * 5 * 14), top + 6, 1, 1, '#ffffff');
  };
  return p;
}

export const WORK_PROPS = { desk: makeDesk, pi: makePi, workstation: makeWorkstation, officechair: makeOfficeChair, chessboard: makeChessboard };
