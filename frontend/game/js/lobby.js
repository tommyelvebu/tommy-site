// lobby.js - the lobby you spawn in, built from data/hub.json: one big double door per subject
// (gym, workshop, study & work, home), torches / banners /
// plants between them, a welcome directory on the left and the Holy Grail visitors book at the
// far right end. All static art is pre-rendered into one canvas.
//
// Cross-section (rows of 16px tiles):
//   row 0      ceiling beam           (solid)
//   rows 1-3   back wall: doors, signs, the grail niche (solid)
//   rows 4-9   walkable floor; row 4 is the "interaction row" in front of the wall
//   row 10     front wall ledge       (solid)

import { drawTextCentered, drawText, textWidth } from './font.js';
import { TILE, rect, rng } from './draw.js';
import { drawTorch } from './decor.js';
import { DOOR_W, doorRect, drawDoor, drawDoorSign, captureLeaves, drawDoorAnim } from './doors.js';
import { GRAIL_W, paintGrailNiche, paintGrailFloor, drawGrailFx } from './grail.js';

export { TILE };
export const ROWS = 11;
export const FLOOR_TOP = 4;
export const FLOOR_BOTTOM = 9;
export const INTERACT_ROW = FLOOR_TOP;

const GAP = 3;        // tiles between doors
const FIRST_DOOR = 10; // column of the first door (the welcome directory sits before it)

// ---------------------------------------------------------------- layout
function layout(doors) {
  const items = [];
  const deco = []; // {type:'torch'|'banner'|'plant', col}
  let col = FIRST_DOOR;
  doors.forEach((d, i) => {
    items.push({ kind: 'door', data: d, col, w: DOOR_W });
    const gapCol = col + DOOR_W + 1;
    // (the last gap gets no torch/banner: the grail brings its own torch right there)
    if (i < doors.length - 1) deco.push({ type: i % 2 ? 'banner' : 'torch', col: gapCol });
    if (i % 2 === 0) deco.push({ type: 'plant', col: gapCol });
    col += DOOR_W + GAP;
  });
  const grailCol = col + 1;
  items.push({ kind: 'grail', data: { id: 'guestbook', title: 'The Holy Grail visitors book' }, col: grailCol, w: GRAIL_W });
  deco.push({ type: 'torch', col: grailCol - 2 }, { type: 'torch', col: grailCol + GRAIL_W + 1 });
  const cols = grailCol + GRAIL_W + 3;
  return { items, deco, cols };
}

// ---------------------------------------------------------------- static art
const C = {
  ceiling: '#1c1726', beam: '#6b4426', beamHi: '#8a5a34', beamLo: '#4a2c1a',
  brick: ['#5b5670', '#57526b', '#625d78', '#534e66'], mortar: '#3f3b52', brickHi: '#757090',
  wains: '#6e4524', wainsHi: '#8a5a34', wainsLo: '#4a2c1a',
  plank: ['#a8743f', '#9e6c3a', '#a3703c'], seam: '#6e4524',
  carpet: '#8e2a2a', carpetLo: '#6e1e22', carpetEdge: '#d9a62e',
  ledge: '#2c2838', ledgeHi: '#4a4560', text: '#f0e6c8',
};

function drawShell(ctx, cols, r) {
  const W = cols * TILE;
  rect(ctx, 0, 0, W, 16, C.ceiling);
  rect(ctx, 0, 11, W, 5, C.beam);
  rect(ctx, 0, 11, W, 1, C.beamHi);
  rect(ctx, 0, 15, W, 1, C.beamLo);
  for (let x = 0; x < W; x += 48) rect(ctx, x, 2, 4, 9, C.beamLo); // rafters
  // brick wall y 16..56
  rect(ctx, 0, 16, W, 40, C.mortar);
  for (let row = 0; row < 5; row++) {
    const y = 16 + row * 8, off = row % 2 ? 8 : 0;
    for (let x = -off; x < W; x += 16) {
      rect(ctx, x + 1, y + 1, 15, 7, C.brick[Math.floor(r() * C.brick.length)]);
      rect(ctx, x + 1, y + 1, 15, 1, C.brickHi);
    }
  }
  // wainscot y 56..64
  rect(ctx, 0, 56, W, 8, C.wains);
  rect(ctx, 0, 56, W, 1, C.wainsHi);
  rect(ctx, 0, 63, W, 1, C.wainsLo);
  for (let x = 0; x < W; x += 16) rect(ctx, x, 57, 1, 6, C.wainsLo);
  // floor planks y 64..160
  for (let y = 64; y < 160; y += 8) {
    const off = ((y / 8) % 4) * 12;
    rect(ctx, 0, y, W, 8, C.plank[(y / 8) % 3]);
    rect(ctx, 0, y + 7, W, 1, C.seam);
    for (let x = -off; x < W; x += 48) rect(ctx, x, y, 1, 7, C.seam);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 64, W, 3);
  // carpet runner rows 6-7
  rect(ctx, 0, 98, W, 28, C.carpet);
  rect(ctx, 0, 98, W, 2, C.carpetEdge);
  rect(ctx, 0, 124, W, 2, C.carpetEdge);
  rect(ctx, 0, 102, W, 1, C.carpetLo);
  rect(ctx, 0, 121, W, 1, C.carpetLo);
  for (let x = 4; x < W; x += 16) {
    rect(ctx, x + 3, 110, 2, 2, C.carpetEdge);
    rect(ctx, x + 2, 111, 1, 1, C.carpetEdge);
    rect(ctx, x + 5, 111, 1, 1, C.carpetEdge);
  }
  // front ledge row 10 + side walls
  rect(ctx, 0, 160, W, 16, C.ledge);
  rect(ctx, 0, 160, W, 2, C.ledgeHi);
  for (const x of [0, W - TILE]) {
    rect(ctx, x, 0, TILE, ROWS * TILE, C.ledge);
    rect(ctx, x === 0 ? TILE - 2 : x, 0, 2, ROWS * TILE, C.ledgeHi);
  }
}

function drawBanner(ctx, col) {
  const x = col * TILE + 4;
  rect(ctx, x - 1, 20, 10, 2, '#4a2c1a');
  rect(ctx, x, 22, 8, 22, '#8e2a2a');
  rect(ctx, x, 22, 1, 22, '#d9a62e');
  rect(ctx, x + 7, 22, 1, 22, '#d9a62e');
  rect(ctx, x + 3, 29, 2, 6, '#d9a62e');
  rect(ctx, x + 2, 31, 4, 2, '#d9a62e');
  rect(ctx, x, 44, 3, 2, '#8e2a2a');
  rect(ctx, x + 5, 44, 3, 2, '#8e2a2a');
}

function drawTorchBracket(ctx, col) {
  const x = col * TILE + 6;
  rect(ctx, x, 36, 4, 6, '#3a2a1c');
  rect(ctx, x + 1, 42, 2, 4, '#24242a');
  rect(ctx, x - 1, 34, 6, 2, '#24242a');
}

function drawPlant(ctx, col, row) {
  const x = col * TILE, y = row * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x + 3, y + 14, 10, 2);
  rect(ctx, x + 4, y + 9, 8, 6, '#b5562c');
  rect(ctx, x + 3, y + 8, 10, 2, '#cf6a38');
  const leaf = '#3e8a3e', hi = '#5fb85a';
  rect(ctx, x + 6, y + 1, 4, 7, leaf); rect(ctx, x + 3, y + 3, 3, 5, leaf); rect(ctx, x + 10, y + 3, 3, 5, leaf);
  rect(ctx, x + 7, y + 2, 1, 4, hi); rect(ctx, x + 4, y + 4, 1, 2, hi); rect(ctx, x + 11, y + 4, 1, 2, hi);
}

// Welcome directory on the wall at the start: title + one line per door + the guest book.
function drawDirectory(ctx, col, maxRight, title, lines) {
  // Two columns once there are more than four entries, so the board never
  // grows down into the wainscot. Column widths follow the longest label.
  const cols2 = lines.length > 4 ? 2 : 1;
  const perCol = Math.ceil(lines.length / cols2);
  const groups = [lines.slice(0, perCol), lines.slice(perCol)].filter((g) => g.length);
  const widths = groups.map((g) => Math.max(...g.map((t) => textWidth(t))) + 6);
  const inner = Math.max(textWidth(title) + 8, widths.reduce((a, b) => a + b, 0) + (groups.length - 1) * 8);
  const x = col * TILE + 2, w = Math.min(maxRight - x, inner + 10), y = 18, h = 14 + perCol * 7;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 2, y + 2, w, h);
  rect(ctx, x, y, w, h, '#3a2314');
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#8a5a2e');
  rect(ctx, x + 1, y + 1, w - 2, 1, '#a8743f');
  rect(ctx, x + 3, y + 10, w - 6, 1, '#5e3c20');
  drawTextCentered(ctx, title, x + w / 2, y + 3, '#fff2b0');
  let cx = x + 5;
  groups.forEach((g, gi) => {
    g.forEach((t, i) => {
      const ly = y + 13 + i * 7;
      drawText(ctx, '>', cx, ly, '#f0d27a');
      drawText(ctx, t, cx + 6, ly, C.text);
    });
    cx += widths[gi] + 8;
  });
  for (const [sx, sy] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]]) rect(ctx, sx, sy, 1, 1, '#d9a62e');
}

// ---------------------------------------------------------------- public
export function buildLobby(hub) {
  const doors = (Array.isArray(hub.doors) ? hub.doors : []).filter((d) => d && d.id);
  const L = layout(doors);
  const cols = L.cols;
  const width = cols * TILE, height = ROWS * TILE;

  const solid = new Uint8Array(cols * ROWS);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < cols; c++)
      if (r < FLOOR_TOP || r > FLOOR_BOTTOM || c === 0 || c === cols - 1) solid[r * cols + c] = 1;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawShell(ctx, cols, rng(1337));

  const torches = [];
  for (const d of L.deco) {
    if (d.type === 'torch') { drawTorchBracket(ctx, d.col); torches.push({ x: d.col * TILE + 8, y: 34 }); }
    else if (d.type === 'banner') drawBanner(ctx, d.col);
    else if (d.type === 'plant') { drawPlant(ctx, d.col, FLOOR_BOTTOM); solid[FLOOR_BOTTOM * cols + d.col] = 1; }
  }
  drawPlant(ctx, 1, FLOOR_TOP); solid[FLOOR_TOP * cols + 1] = 1;

  const dirLines = doors.map((d) => String(d.sign || d.title).toUpperCase().slice(0, 16));
  dirLines.push('GUEST BOOK');
  drawDirectory(ctx, 2, L.items.length ? L.items[0].col * TILE - 2 : 9 * TILE, String(hub.title || "TOMMY'S HALL").toUpperCase(), dirLines);

  const interactables = L.items.map((it) => {
    let door = null, leaves = null;
    if (it.kind === 'door') {
      drawDoor(ctx, it.col, it.data.style);
      drawDoorSign(ctx, it.col, it.data.sign || it.data.title, it.data.style);
      door = doorRect(it.col);
      leaves = captureLeaves(canvas, it.col);
    } else {
      paintGrailNiche(ctx, it.col);
      paintGrailFloor(ctx, it.col);
    }
    return {
      kind: it.kind, data: it.data, col: it.col, w: it.w,
      cx: it.col * TILE + (it.w * TILE) / 2,
      door, leaves,
      doorK: 0,   // 0 = closed .. 1 = fully open
      near: 0,    // grail: 0..1 extra glow while the player is close
      front: false,
    };
  });

  const lobby = {
    kind: 'hallway',
    cols, rows: ROWS, width, height, canvas, torches, interactables,
    spawn: { col: 4, row: 6 },
    isSolid(c, r) {
      if (c < 0 || r < 0 || c >= cols || r >= ROWS) return true;
      return solid[r * cols + c] === 1;
    },
    // The interactable whose wall slot is directly above this floor tile, if any.
    interactableAt(c, r) {
      if (r !== INTERACT_ROW) return null;
      return interactables.find((i) => c >= i.col && c < i.col + i.w) || null;
    },
    focusFor(player) {
      const tile = player.standingTile();
      const it = tile ? lobby.interactableAt(tile[0], tile[1]) : null;
      if (!it) return null;
      if (it.kind === 'grail') return { label: 'Read & sign the Holy Grail visitors book', item: it, arrow: null };
      const d = it.data;
      return { label: `${d.title}${d.subtitle ? ' - ' + d.subtitle : ''}`, item: it, arrow: { x: it.cx, y: 6 } };
    },
    drawables: () => [],
    drawBack(g, t) {
      for (const tr of torches) drawTorch(g, tr, t);
      for (const it of interactables) {
        if (it.door && it.doorK > 0) drawDoorAnim(g, it, t);
        else if (it.kind === 'grail') drawGrailFx(g, it, t);
      }
    },
    drawFx() {},
    update(dt, t, player) {
      for (const it of interactables) {
        if (it.kind !== 'grail' || !player) continue;
        const dx = Math.abs(player.x / TILE + 0.5 - (it.col + it.w / 2));
        const close = dx <= it.w / 2 + 3;
        it.near = Math.max(0, Math.min(1, it.near + (close ? dt : -dt) * 3));
        it.front = player.row === INTERACT_ROW && player.col >= it.col && player.col < it.col + it.w;
      }
    },
  };
  return lobby;
}
