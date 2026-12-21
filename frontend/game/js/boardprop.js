// boardprop.js - a project board hanging on a room's back wall (the workshop).
//
//   { "type": "board", "x": 3, "y": 1, "project": "kmeans" }
//
// "project" is an id from data/projects.json (loaded once at boot, see main.js). You can also
// inline the project fields (title, style, doodle, tags, description, github, notebooks) in the
// prop itself. The board is 3 tiles wide (w 3-5) and uses the wall rows below y. Standing in
// front of it shows a name plate; E opens the board view + notebook computer (board.js).

import { TILE, makeCanvas } from './draw.js';
import { base, wallSetup, fmtLabel } from './propkit.js';
import { paintHallBoard, drawHallBoardFx, createBoardMode } from './board.js';

let PROJECTS = [];
export function setProjects(list) { PROJECTS = Array.isArray(list) ? list : []; }

function makeBoard(def, room) {
  const p = base(def, room, 'board');
  const fromFile = def.project ? PROJECTS.find((x) => x.id === def.project) : null;
  if (def.project && !fromFile) console.warn(`[room ${room.id}] board: no project "${def.project}" in projects.json`);
  const data = { ...(fromFile || {}), ...def };
  delete data.type; delete data.x; delete data.y;
  data.id = data.id || def.project || p.id;
  data.title = data.title || 'Untitled project';
  p.data = data;
  p.w = Math.max(3, Math.min(5, def.w | 0 || 3));
  // how many wall rows sit below y (the board hangs across them)
  let h = 0;
  while (room.isWallTile(p.x, p.y + h)) h++;
  p.h = Math.max(1, h);
  wallSetup(p);
  p.col = p.x;
  p.boardY = p.y * TILE + 5;
  p.cx = p.x * TILE + (p.w * TILE) / 2;
  p.center = { x: p.cx, y: p.boardY + 16 };
  p.arrowY = p.boardY - 10;
  p.stand = { col: p.x + 1, row: p.y + p.h };
  p.label = def.label || `Examine board: ${fmtLabel(data.title)}`;
  p.plate = true; // room.focusFor shows the in-world name plate instead of the arrow
  p.near = 0;
  p.front = false;

  // pre-render the static board art (with a little margin for the sticky note + shadow)
  const ox = p.x * TILE, oy = p.boardY - 6;
  const art = makeCanvas(p.w * TILE + 4, 31 + 12);
  const g = art.getContext('2d');
  g.translate(-ox, -oy);
  paintHallBoard(g, p.x, data, Math.max(0, PROJECTS.indexOf(fromFile)) + p.x, p.w, p.boardY);

  p.draw = (ctx) => ctx.drawImage(art, ox, oy);
  p.drawFx = (ctx, t) => drawHallBoardFx(ctx, p, t);
  p.update = (dt, t, player) => {
    const dx = Math.abs(player.x / TILE + 0.5 - (p.x + p.w / 2));
    const close = dx <= p.w / 2 + 2 && player.row <= p.stand.row + 2;
    p.near = Math.max(0, Math.min(1, p.near + (close ? dt : -dt) * 4));
    p.front = player.row === p.stand.row && player.col >= p.x && player.col < p.x + p.w;
  };
  p.createMode = (game) => { game.player.facing = 'up'; return createBoardMode(game, p); };
  return p;
}

export const BOARD_PROPS = { board: makeBoard };
