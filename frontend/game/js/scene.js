// scene.js - the director: moves the player between the lobby and the subject rooms.
//
// Entering:  doors swing open -> player walks into the doorway -> iris closes on the player
//            -> room is built -> iris opens while the player steps in off the door mat.
// Leaving:   step onto the mat (or E facing it) -> player walks out, iris closes -> lobby
//            with the same door open -> player steps out -> doors swing shut.
// Rooms come from data/rooms/<room>.json (hub door "room" field) or defaultRoomDef().
// Deep links: /game/#<door-id | room | alias> starts inside that room (e.g. #gym, #personal).
// Zones inside a room announce themselves with a small sign (see room.js).

import { rect, easeOut, clamp } from './draw.js';
import { drawBody, bodyWidth, drawText, textWidth } from './font.js';
import { buildRoom, defaultRoomDef } from './room.js';
import { INTERACT_ROW } from './lobby.js';

const POS_KEY = 'tommy-hall-pos-v2';

export function createDirector(game) {
  const roomDefs = new Map();
  const jobs = new Set();
  let iris = null;     // null = no transition, else 0 (closed) .. 1 (open)
  let banner = null;   // { title, sub, t }
  let busy = false;
  let entered = null;  // { item, col } lobby door we came through

  // ---- tiny frame-driven tweens (advanced by tick())
  function tween(dur, fn) {
    return new Promise((resolve) => { fn(0); jobs.add({ t: 0, dur, fn, resolve }); });
  }
  const sleep = (s) => tween(s, () => {});

  async function loadRoomDef(door) {
    if (!door.room) return defaultRoomDef(door);
    if (roomDefs.has(door.room)) return roomDefs.get(door.room);
    try {
      const res = await fetch(`/game/data/rooms/${encodeURIComponent(door.room)}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const def = await res.json();
      def.id = def.id || door.room;
      roomDefs.set(door.room, def);
      return def;
    } catch (err) {
      console.warn(`[rooms] "${door.room}" could not be loaded (${err.message}) - using a generated room instead.`);
      return defaultRoomDef(door);
    }
  }

  function makeRoom(def, door) {
    try { return buildRoom(def, door); } catch (err) {
      console.warn(`[rooms] "${def.id}" is broken (${err.message}) - using a generated room instead.`);
      return buildRoom(defaultRoomDef(door), door);
    }
  }

  function savePos() {
    const { player } = game;
    if (game.scene !== game.hallway) return;
    try { sessionStorage.setItem(POS_KEY, JSON.stringify({ col: player.col, row: player.row, facing: player.facing })); } catch { /* ignore */ }
  }
  window.addEventListener('pagehide', savePos);

  // ---- lobby -> room
  async function enter(item, { instant = false } = {}) {
    if (busy) return;
    busy = true;
    const { player, input, audio, hallway } = game;
    try {
      input.clear();
      const door = item.data;
      const defP = loadRoomDef(door);
      entered = { item, col: player.col };
      savePos();
      if (!instant) {
        player.facing = 'up';
        audio.creak();
        await tween(0.4, (k) => { item.doorK = easeOut(k); });
        await player.script(0, -1, 0.32);
        await tween(0.35, (k) => { iris = 1 - k; });
      } else { iris = 0; item.doorK = 1; }
      const room = makeRoom(await defP, door);
      game.setScene(room);
      item.doorK = 0;
      player.setScene(room, room.door.col, room.door.row, 'up');
      banner = { title: room.title, sub: room.subtitle, t: 0 };
      try { history.replaceState(null, '', '#' + encodeURIComponent(door.id)); } catch { /* ignore */ }
      game.announce(`Entered ${room.title}. ${room.subtitle || ''}`);
      await Promise.all([tween(0.45, (k) => { iris = k; }), player.script(0, -1, 0.3)]);
    } finally {
      iris = null;
      busy = false;
      input.clear();
      if (game.scene === hallway) item.doorK = 0;
    }
  }

  // ---- room -> lobby (player has just stepped onto the door mat, or pressed E facing it)
  async function exit() {
    if (busy || game.scene === game.hallway) return;
    busy = true;
    const { player, input, audio, hallway } = game;
    try {
      game.closeModes();
      input.clear();
      const room = game.scene;
      const onMat = room.isDoor(player.col, player.row);
      await Promise.all([
        tween(0.35, (k) => { iris = 1 - k; }),
        onMat ? player.script(0, 1, 0.3) : player.script(0, 1, 0.25).then(() => player.script(0, 1, 0.25)),
      ]);
      room.dispose();
      game.setScene(hallway);
      const item = entered ? entered.item : null;
      const col = entered ? entered.col : hallway.spawn.col;
      if (item) item.doorK = 1;
      player.setScene(hallway, col, item ? INTERACT_ROW - 1 : hallway.spawn.row, 'down');
      banner = null;
      try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
      game.announce('Back in the lobby.');
      await Promise.all([tween(0.45, (k) => { iris = k; }), item ? player.script(0, 1, 0.3) : Promise.resolve()]);
      iris = null;
      if (item) { // the doors swing shut behind you
        await sleep(0.1);
        await tween(0.26, (k) => { item.doorK = 1 - k * k; });
        audio.thud();
      }
      input.clear();
      savePos();
    } finally {
      iris = null;
      busy = false;
    }
  }

  // Start-up: deep link into a room, or restore the last lobby position.
  const matches = (d, h) => d.id === h || d.room === h || (Array.isArray(d.aliases) && d.aliases.includes(h));
  function findDoor(hash) {
    return game.hallway.interactables.find((i) => i.kind === 'door' && matches(i.data, hash)) || null;
  }
  function boot() {
    const { hallway, player } = game;
    let hash = '';
    try { hash = decodeURIComponent(location.hash.slice(1)); } catch { /* bad escape */ }
    if (hash === 'guestbook') { // straight to the grail
      const g = hallway.interactables.find((i) => i.kind === 'grail');
      if (g) { player.setScene(hallway, g.col + 2, INTERACT_ROW, 'up'); return; }
    }
    if (hash) {
      const item = findDoor(hash);
      if (item) {
        player.setScene(hallway, item.col + 1, INTERACT_ROW, 'up');
        enter(item, { instant: true });
        return;
      }
    }
    try {
      const s = JSON.parse(sessionStorage.getItem(POS_KEY) || 'null');
      if (s && Number.isInteger(s.col) && Number.isInteger(s.row) && !hallway.isSolid(s.col, s.row)) player.setScene(hallway, s.col, s.row, s.facing || 'right');
    } catch { /* ignore */ }
  }

  // ---- per frame
  function tick(dt) {
    for (const j of [...jobs]) {
      j.t += dt;
      const k = Math.min(1, j.t / j.dur);
      j.fn(k);
      if (k >= 1) { jobs.delete(j); j.resolve(); }
    }
    if (banner) { banner.t += dt; if (banner.t > 3.4) banner = null; }
  }

  // Iris wipe: everything outside a circle around the player is black (pixel-stepped).
  function drawIris(ctx, view, cx, cy) {
    if (iris === null) return;
    const maxR = Math.hypot(Math.max(cx, view.w - cx), Math.max(cy, view.h - cy)) + 2;
    const r = Math.round((easeOut(clamp(iris, 0, 1)) * maxR) / 2) * 2;
    ctx.fillStyle = '#0d0a12';
    for (let y = 0; y < view.h; y++) {
      const dy = y + 0.5 - cy;
      if (Math.abs(dy) >= r) { ctx.fillRect(0, y, view.w, 1); continue; }
      const hw = Math.sqrt(r * r - dy * dy);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      if (x0 > 0) ctx.fillRect(0, y, x0, 1);
      if (x1 < view.w) ctx.fillRect(x1, y, view.w - x1, 1);
    }
  }

  // Location banner: a wooden sign that drops in when you enter a room.
  function drawBanner(ctx) {
    if (!banner) return;
    const t = banner.t;
    const k = t < 0.3 ? easeOut(t / 0.3) : t > 3.0 ? 1 - (t - 3.0) / 0.4 : 1;
    const title = banner.title.length > 34 ? banner.title.slice(0, 33) + '.' : banner.title;
    const w = Math.max(bodyWidth(title), banner.sub ? textWidth(banner.sub) : 0) + 16;
    const h = banner.sub ? 24 : 17;
    const x = 6, y = Math.round(-h - 2 + (h + 8) * clamp(k, 0, 1));
    rect(ctx, x + 6, y - 6, 1, 6, '#3a2314'); rect(ctx, x + w - 7, y - 6, 1, 6, '#3a2314');
    rect(ctx, x, y, w, h, '#3a2314');
    rect(ctx, x + 1, y + 1, w - 2, h - 2, '#8a5a2e');
    rect(ctx, x + 1, y + 1, w - 2, 1, '#a8743f');
    rect(ctx, x + 1, y + h - 2, w - 2, 1, '#6e4524');
    drawBody(ctx, title, x + 8, y + 5, '#f0e6c8');
    if (banner.sub) drawText(ctx, banner.sub.toUpperCase(), x + 8, y + 16, '#f0d27a');
  }

  return {
    enter, exit, boot, tick, drawIris, drawBanner,
    get busy() { return busy; },
    get bannerOn() { return !!banner; },
    get transitioning() { return iris !== null; },
  };
}
