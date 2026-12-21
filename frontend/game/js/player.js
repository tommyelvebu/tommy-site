// player.js - tile-based movement with smooth stepping between tiles.
// Works in any scene (hallway or room) that offers isSolid(col, row).
// script(dx, dy) moves one tile ignoring collision - used to walk through doorways.

import { TILE } from './draw.js';
import { SPRITE_W, SPRITE_H } from './sprites.js';

const STEP_TIME = 0.2;  // seconds per tile walking
const RUN_TIME = 0.11;  // seconds per tile running (Shift)
const TURN_TIME = 0.08; // a quick tap only turns you, like in Pokemon
const JUMP_TIME = 0.45; // seconds in the air
const JUMP_H = 11;      // peak height in px

export const FACING_VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function createPlayer(world, sprites) {
  const p = {
    col: world.spawn.col, row: world.spawn.row,
    x: world.spawn.col * TILE, y: world.spawn.row * TILE, // pixel pos of the tile's top-left
    facing: 'right',
    moving: false, from: null, to: null, t: 0, dur: STEP_TIME,
    turnTimer: 0, stepParity: 0, bumped: false,
    jumpT: -1, // < 0 = on the ground, otherwise seconds since take-off
    scripted: null, // resolve() of a scripted step in progress
    onStep: null,   // callback(player, scripted) after every completed step
  };

  p.jump = function () { if (p.jumpT < 0) { p.jumpT = 0; return true; } return false; };

  // Move into another scene, standing on (col,row).
  p.setScene = function (scene, col, row, facing) {
    world = scene;
    p.col = col; p.row = row;
    p.x = col * TILE; p.y = row * TILE;
    p.moving = false; p.from = p.to = null; p.t = 0;
    p.turnTimer = 0; p.jumpT = -1;
    if (p.scripted) { const r = p.scripted; p.scripted = null; r(); }
    if (facing) p.facing = facing;
  };

  // One forced step (ignores walls). Resolves when the step is done.
  p.script = function (dx, dy, dur = STEP_TIME * 1.3) {
    return new Promise((resolve) => {
      if (dx || dy) p.facing = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
      p.moving = true;
      p.running = false;
      p.from = [p.col, p.row];
      p.to = [p.col + dx, p.row + dy];
      p.t = 0;
      p.dur = dur;
      p.scripted = resolve;
    });
  };

  p.update = function (dt, vec, running) {
    if (p.jumpT >= 0) { p.jumpT += dt; if (p.jumpT >= JUMP_TIME) p.jumpT = -1; }
    if (p.moving) {
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      p.x = (p.from[0] + (p.to[0] - p.from[0]) * k) * TILE;
      p.y = (p.from[1] + (p.to[1] - p.from[1]) * k) * TILE;
      if (k < 1) return;
      p.moving = false;
      p.col = p.to[0]; p.row = p.to[1];
      p.stepParity ^= 1;
      const scripted = p.scripted;
      p.scripted = null;
      if (p.onStep) p.onStep(p, !!scripted);
      if (scripted) { scripted(); return; }
      // fall through so holding a key continues walking without a 1-frame stall
    }
    if (!vec || (vec[0] === 0 && vec[1] === 0)) { p.turnTimer = 0; return; }
    const [vx, vy] = vec;
    const diagonal = vx !== 0 && vy !== 0;

    // facing: diagonals keep a left/right facing; a plain direction change is a quick turn
    const want = diagonal ? (vx > 0 ? 'right' : 'left')
      : vx !== 0 ? (vx > 0 ? 'right' : 'left')
      : (vy > 0 ? 'down' : 'up');
    if (want !== p.facing) {
      p.facing = want;
      if (!diagonal) { p.turnTimer = TURN_TIME; return; }
    }
    if (p.turnTimer > 0) { p.turnTimer -= dt; return; }

    // try the wanted step; a diagonal may not cut corners, and slides along a wall if blocked
    const free = (dx, dy) => {
      if (world.isSolid(p.col + dx, p.row + dy)) return false;
      if (dx !== 0 && dy !== 0 && (world.isSolid(p.col + dx, p.row) || world.isSolid(p.col, p.row + dy))) return false;
      return true;
    };
    let step = null;
    if (free(vx, vy)) step = [vx, vy];
    else if (diagonal) {
      if (free(vx, 0)) step = [vx, 0];
      else if (free(0, vy)) step = [0, vy];
    }
    if (!step) return; // just face the wall
    p.moving = true;
    p.running = !!running;
    p.from = [p.col, p.row];
    p.to = [p.col + step[0], p.row + step[1]];
    p.t = 0;
    const base = running ? RUN_TIME : STEP_TIME;
    p.dur = (step[0] !== 0 && step[1] !== 0) ? base * 1.41 : base; // same speed on diagonals
  };

  p.draw = function (ctx) {
    // leg pose + cape state (see sprites.js): the cape keeps flapping all step long
    const u = p.jumpT >= 0 ? p.jumpT / JUMP_TIME : -1;
    const run = p.moving && p.running;
    let leg = 'stand', wave = 0;
    if (p.moving) {
      const k = p.t / p.dur;
      if (k < 0.6) leg = p.stepParity ? 'walkB' : 'walkA';
      wave = (run ? 3 : 1) + (k < 0.5 ? 0 : 1);
    }
    let height = 0;
    if (u >= 0) {
      leg = 'air';
      wave = u < 0.5 ? 5 : 6;
      height = Math.round(JUMP_H * 4 * u * (1 - u));
    }
    const img = sprites[p.facing][`${leg}_${wave}`];
    const bob = leg === 'stand' ? 0 : leg === 'air' ? 0 : (run ? -2 : -1);
    const dx = Math.round(p.x + (TILE - SPRITE_W) / 2);
    const dy = Math.round(p.y + TILE - SPRITE_H) + bob - height;
    // shadow stays on the ground and shrinks as you rise
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    const sw = height > 6 ? 6 : 10;
    ctx.fillRect(Math.round(p.x) + 3 + (10 - sw) / 2, Math.round(p.y) + TILE - 3, sw, 3);
    ctx.drawImage(img, dx, dy);
  };

  // Tile the player is "on" for interaction purposes (only when standing still).
  p.standingTile = () => (p.moving || p.jumpT >= 0 ? null : [p.col, p.row]);
  // y used for depth sorting against room furniture
  p.baseY = () => p.y + TILE + 0.75;

  return p;
}
