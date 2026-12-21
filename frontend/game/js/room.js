// room.js - builds a walkable room scene from a room definition (data/rooms/<id>.json).
//
// The layout is an ASCII map, one character per 16px tile (see README.md for the legend):
//   #  outer wall / ceiling (solid)          W  back wall face (solid; wall props hang here)
//   .  floor        ~  rug / carpet / platform        D  exit doorway (bottom wall row)
//   floor decor (solid): P B T c L K R Q = o S I | U O F C V Y   wall decor: w t f m k h s a p b l
//   (space) = nothing (black void, solid)
// Interactive things (photos, scrolls, TVs, chests...) come from the "props" list - see props.js.
//
// Zones: a big room is split into vertical bands ("zones": [{ name, x, w, theme? }]). Each zone
// can use its own theme (floor, wall, rugs, furniture colours), gets a pilaster where the wall
// changes, and shows a little name tag when you walk into it.
// Doors without a room file get defaultRoomDef(): a small room with a clue scroll.

import { TILE, rect, strHash, makeCanvas, easeOut, clamp } from './draw.js';
import { resolveTheme, THEMES, STYLE_THEME, SHELL, paintFloor, paintWall, paintWallBase, paintEdge, paintRug, paintMat } from './themes.js';
import { buildFloorDecor, drawDecorFx, paintWallDecor, wallDecorJoins, FLOOR_DECOR_CHARS, WALL_DECOR_CHARS, drawTorch, drawClockHands } from './decor.js';
import { createProp } from './props.js';
import { releaseVideo, pauseVideo } from './tv.js';
import { drawText, textWidth } from './font.js';

const FLOOR_DECOR = new Set(FLOOR_DECOR_CHARS);
const WALL_DECOR = new Set(WALL_DECOR_CHARS);
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// ---------------------------------------------------------------- default room

export function defaultRoomDef(door) {
  const theme = THEMES[STYLE_THEME[door.style]] || THEMES.study;
  const wd = theme.defaultWallDecor, fd = theme.defaultFloorDecor;
  const props = [
    { type: 'scroll', x: 6, y: 6, title: door.title, subtitle: door.subtitle || '', text: door.blurb || 'Nothing written here yet.' },
    { type: 'plaque', x: 6, y: 2, name: 'Plaque', text: `"${door.title}"${door.subtitle ? ` - ${door.subtitle}.` : ''}` },
  ];
  if (door.link && door.link.href) props.push({ type: 'sign', x: 9, y: 6, name: door.link.label || 'Sign', text: `This way: ${door.link.label || door.link.href}.`, link: door.link });
  return {
    id: door.id,
    title: door.title,
    generated: true,
    map: [
      '#############',
      '#WWWWWWWWWWW#',
      `#W${wd}WWWWWWW${wd}W#`,
      '#WWWWWWWWWWW#',
      `#${fd}.........${fd}#`,
      '#...........#',
      '#....~~~....#',
      '#....~~~....#',
      '#...........#',
      '######D######',
    ],
    props,
  };
}

// ---------------------------------------------------------------- build

export function buildRoom(def, door) {
  const id = String(def.id || (door && (door.room || door.id)) || 'room');
  const theme = resolveTheme(def.theme, door && door.style, def.colors);
  let map = Array.isArray(def.map) && def.map.length ? def.map.map(String) : defaultRoomDef(door || { id }).map;
  const cols = Math.max(...map.map((r) => r.length));
  map = map.map((r) => r.padEnd(cols, '#'));
  const rows = map.length;

  // make sure there is a doorway in the bottom row
  if (!map[rows - 1].includes('D')) {
    console.warn(`[room ${id}] no "D" doorway in the bottom map row - adding one in the middle`);
    const m = Math.floor(cols / 2) - 1;
    map[rows - 1] = map[rows - 1].slice(0, m) + 'DD' + map[rows - 1].slice(m + 2);
  }

  // ---- zones: vertical bands of columns, optionally with their own theme
  const zones = (Array.isArray(def.zones) ? def.zones : []).map((z, i) => {
    const x = Math.max(0, z.x | 0), w = Math.max(1, z.w | 0 || cols - x);
    const ov = { ...(def.colors || {}), ...(z.colors || {}) };
    return {
      i, name: String(z.name || ''), x, w,
      y: Number.isFinite(+z.y) ? z.y | 0 : 0, h: Number.isFinite(+z.h) ? z.h | 0 : rows,
      themeName: String(z.theme || def.theme || '') + (z.colors ? JSON.stringify(z.colors) : ''),
      theme: z.theme || z.colors ? resolveTheme(z.theme || def.theme, door && door.style, Object.keys(ov).length ? ov : null) : theme,
      light: z.light || null,
    };
  });
  const zoneAt = (c, r) => zones.find((z) => c >= z.x && c < z.x + z.w && r >= z.y && r < z.y + z.h) || null;
  const colTheme = (c) => { const z = zones.find((zz) => c >= zz.x && c < zz.x + zz.w); return z ? z.theme : theme; };

  const at = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? '#' : map[r][c]);
  const isWall = (c, r) => { const ch = at(c, r); return ch === 'W' || WALL_DECOR.has(ch); };
  const isFloor = (c, r) => { const ch = at(c, r); return ch === '.' || ch === '~' || ch === 'D' || FLOOR_DECOR.has(ch) || !(ch === '#' || ch === ' ' || isWall(c, r)); };
  const isDoor = (c, r) => at(c, r) === 'D';

  const room = {
    kind: 'room', id, def, door, theme, cols, rows, zones,
    width: cols * TILE, height: rows * TILE,
    title: def.title || (door && door.title) || id,
    subtitle: def.subtitle || (door && door.subtitle) || '',
    charAt: at, isWallTile: isWall, isDoor,
    themeAt: (c) => colTheme(c),
    zoneAt,
  };

  // collision
  const solid = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const walkable = isFloor(c, r) && !FLOOR_DECOR.has(at(c, r)); // includes unknown chars
    if (!walkable) solid[r * cols + c] = 1;
  }
  const unknown = new Set();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const ch = at(c, r);
    if (!('#W.~D '.includes(ch) || FLOOR_DECOR.has(ch) || WALL_DECOR.has(ch))) unknown.add(ch);
  }
  if (unknown.size) console.warn(`[room ${id}] unknown map characters ${[...unknown].join(' ')} - treated as floor`);

  // ---- static background (painted once; big rooms stay cheap)
  const canvas = makeCanvas(room.width, room.height);
  const g = canvas.getContext('2d');
  rect(g, 0, 0, room.width, room.height, SHELL.void);
  const doorCols = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const ch = at(c, r), x = c * TILE, y = r * TILE;
    const th = colTheme(c);
    if (ch === ' ') continue;
    if (isWall(c, r)) {
      paintWall(g, th, x, y);
      if (isFloor(c, r + 1)) paintWallBase(g, th, x, y);
    } else if (ch === '#') {
      paintEdge(g, th, x, y, {
        wallBelow: isWall(c, r + 1),
        floorAbove: isFloor(c, r - 1),
        floorLeft: isFloor(c - 1, r) || isWall(c - 1, r),
        floorRight: isFloor(c + 1, r) || isWall(c + 1, r),
      });
    } else {
      paintFloor(g, th, x, y);
      if (ch === '~') paintRug(g, th, x, y, { u: at(c, r - 1) === '~', d: at(c, r + 1) === '~', l: at(c - 1, r) === '~', r: at(c + 1, r) === '~' });
      if (ch === 'D') { paintMat(g, th, x, y, { l: isDoor(c - 1, r), r: isDoor(c + 1, r) }); doorCols.push([c, r]); }
      // soft shadows under the back wall and along the side walls
      g.fillStyle = 'rgba(0,0,0,0.25)';
      if (isWall(c, r - 1) || at(c, r - 1) === '#') g.fillRect(x, y, TILE, 3);
      g.fillStyle = 'rgba(0,0,0,0.15)';
      if (at(c - 1, r) === '#') g.fillRect(x, y, 2, TILE);
      if (at(c + 1, r) === '#') g.fillRect(x + TILE - 2, y, 2, TILE);
    }
  }
  // pilasters where one zone's wall meets another's
  for (let i = 1; i < zones.length; i++) {
    const c = zones[i].x;
    if (zones[i - 1].x + zones[i - 1].w !== c || zones[i].themeName === zones[i - 1].themeName) continue;
    for (let r = 0; r < rows; r++) {
      if (!isWall(c, r) && !isWall(c - 1, r)) continue;
      const [b0, b1, b2] = zones[i].theme.c.beam;
      const x = c * TILE - 3, y = r * TILE;
      rect(g, x, y, 6, TILE, b0); rect(g, x, y, 1, TILE, b1); rect(g, x + 5, y, 1, TILE, b2);
      if (isFloor(c, r + 1)) { rect(g, x - 1, y + TILE - 4, 8, 4, b2); rect(g, x - 1, y + TILE - 4, 8, 1, b1); }
    }
  }
  // doorway jambs + darker threshold leading out
  for (const [c, r] of doorCols) {
    const x = c * TILE, y = r * TILE, th = colTheme(c);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x, y + 13, TILE, 3);
    if (!isDoor(c - 1, r)) { rect(g, x - 3, y - 2, 3, TILE + 2, th.c.base[2]); rect(g, x - 3, y - 2, 1, TILE + 2, th.c.base[1]); }
    if (!isDoor(c + 1, r)) { rect(g, x + TILE, y - 2, 3, TILE + 2, th.c.base[2]); rect(g, x + TILE + 2, y - 2, 1, TILE + 2, th.c.base[1]); }
  }
  // wall decor (runs of m / h / b join into one wide mirror / chalkboard / pegboard)
  const torches = [], clocks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = at(c, r);
      if (!WALL_DECOR.has(ch)) continue;
      let w = 1;
      if (wallDecorJoins(ch)) {
        if (at(c - 1, r) === ch) continue;
        while (at(c + w, r) === ch) w++;
      }
      const res = paintWallDecor(g, ch, c * TILE, r * TILE, w, colTheme(c), strHash(`${id}${c},${r}`));
      if (res && res.torch) torches.push(res.torch);
      if (res && res.clock) clocks.push(res.clock);
      if (res && res.window) {
        // daylight falling on the floor below the window
        let fr = r + 1;
        while (fr < rows && isWall(c, fr)) fr++;
        g.fillStyle = 'rgba(255,250,220,0.07)';
        for (let i = 0; i < 20; i++) g.fillRect(c * TILE + 2 + Math.floor(i / 2), fr * TILE + i, 12, 1);
      }
    }
  }

  // ---- floor decor sprites (depth-sorted with the player)
  const sprites = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const ch = at(c, r);
    if (!FLOOR_DECOR.has(ch)) continue;
    const n = { l: at(c - 1, r) === ch, r: at(c + 1, r) === ch, u: at(c, r - 1) === ch, d: at(c, r + 1) === ch };
    const d = buildFloorDecor(ch, strHash(`${id}|${c}|${r}`), n, colTheme(c));
    if (!d) continue;
    const x = c * TILE + (d.ox || 0), y = (r + 1) * TILE - d.img.height + (d.oy || 0);
    sprites.push({
      baseY: (r + 1) * TILE, d, x, y,
      draw(ctx, t) { ctx.drawImage(d.img, x, y); if (d.leds) drawDecorFx(ctx, d, x, y, t); },
    });
  }

  // ---- props
  const props = [];
  const focusMap = new Map();
  const key = (c, r) => c + ',' + r;
  for (const pd of Array.isArray(def.props) ? def.props : []) {
    let p = null;
    try { p = createProp(pd, room); } catch (err) { console.warn(`[room ${id}] prop "${pd && pd.type}" failed: ${err.message}`); }
    if (!p) continue;
    props.push(p);
    for (let dx = 0; dx < p.w; dx++) {
      if (p.wall) {
        // a wall prop can be used from the floor tile below the wall, facing up
        let r = p.y;
        for (; r < rows && isWall(p.x + dx, r); r++) focusMap.set(key(p.x + dx, r), p);
      } else {
        for (let dy = 0; dy < (p.h || 1); dy++) {
          const c = p.x + dx, r = p.y - dy;
          if (c >= 0 && r >= 0 && c < cols && r < rows) { solid[r * cols + c] = 1; if (!p.passive) focusMap.set(key(c, r), p); }
        }
      }
    }
  }
  const drawables = [...sprites, ...props.map((p) => ({ baseY: p.baseY, draw: p.draw, prop: p }))];

  // ---- door + spawn: the middle doorway tile, player appears on the tile just inside it
  const doors = doorCols.filter(([, r]) => r === Math.max(...doorCols.map(([, rr]) => rr)));
  const door0 = doors[Math.floor((doors.length - 1) / 2)] || [Math.floor(cols / 2), rows - 1];
  room.door = { col: door0[0], row: door0[1] };
  room.spawn = { col: door0[0], row: door0[1] - 1 };
  solid[room.spawn.row * cols + room.spawn.col] = 0;

  // ---- zone tag ("~ PR WALL ~") that drops in when you walk into a new zone
  let zone = zoneAt(room.spawn.col, room.spawn.row);
  let tag = null; // { name, t }

  Object.assign(room, {
    canvas, props, torches, clocks,
    get zone() { return zone; },
    isSolid(c, r) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return true;
      return solid[r * cols + c] === 1;
    },
    // What is the player looking at? (must stand still, facing it)
    focusFor(player) {
      if (player.moving || player.jumpT >= 0) return null;
      const [dx, dy] = DIRS[player.facing] || [0, 0];
      const fc = player.col + dx, fr = player.row + dy;
      const p = focusMap.get(key(fc, fr));
      if (p) {
        if (p.plate) return { label: p.label, prop: p, plate: p, arrow: null };
        return { label: p.label, prop: p, arrow: { x: p.center.x, y: p.arrowY } };
      }
      if (player.facing === 'down' && isDoor(fc, fr)) return { label: 'Back to the lobby', exit: true, arrow: null };
      return null;
    },
    drawables: () => drawables,
    // wall-mounted animated bits (before the sorted pass)
    drawBack(ctx, t) {
      for (const tr of torches) drawTorch(ctx, tr, t);
      for (const ck of clocks) drawClockHands(ctx, ck);
      for (const p of props) if (p.drawBack) p.drawBack(ctx, t);
    },
    // lights on top of everything in the room
    drawFx(ctx, t) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, room.width, room.height);
      ctx.clip(); // keep glows inside the room
      for (const s of sprites) if (s.d.glow) {
        const gl = s.d.glow;
        ctx.fillStyle = gl.c;
        for (const f of [1, 0.6]) {
          ctx.beginPath();
          ctx.arc(s.x + gl.x, s.y + gl.y, gl.r * f + Math.sin(t * 2) * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const p of props) if (p.drawFx) p.drawFx(ctx, t);
      // room tint: per zone if zones are themed, else one wash
      if (zones.length) {
        let covered = 0;
        for (const z of zones) {
          const l = z.light || (z.theme === theme ? def.light : null) || z.theme.light;
          if (l) { ctx.fillStyle = l; ctx.fillRect(z.x * TILE, 0, z.w * TILE, room.height); }
          covered += z.w;
        }
        if (covered < cols && theme.light) { // columns outside every zone
          ctx.fillStyle = def.light || theme.light;
          for (let c = 0; c < cols; c++) if (!zones.some((z) => c >= z.x && c < z.x + z.w)) ctx.fillRect(c * TILE, 0, TILE, room.height);
        }
      } else if (theme.light) { ctx.fillStyle = def.light || theme.light; ctx.fillRect(0, 0, room.width, room.height); }
      ctx.restore();
    },
    update(dt, t, player, activeProp) {
      for (const p of props) {
        if (p.update) p.update(dt, t, player, activeProp);
        if (p.kind !== 'tv') continue;
        const tv = p.tv;
        if (p !== activeProp && tv.on) {
          // walked away from a paused TV: switch it off
          const far = Math.abs(player.col - (p.x + 0.5)) + Math.abs(player.row - p.y) > 4.5;
          if (far) { tv.on = false; pauseVideo(p); }
        }
        if (!tv.on && tv.power > 0) tv.power = Math.max(0, tv.power - dt * 4);
      }
      // zone change -> name tag
      const z = zoneAt(player.col, player.row);
      if (z && z !== zone) {
        zone = z;
        if (z.name) { tag = { name: z.name.toUpperCase(), t: 0 }; if (room.onZone) room.onZone(z); }
      } else if (z) zone = z;
      if (tag) { tag.t += dt; if (tag.t > 2.6) tag = null; }
    },
    // screen-space overlay: the zone name tag (top centre)
    drawHud(ctx, view) {
      if (!tag) return;
      const k = tag.t < 0.25 ? easeOut(tag.t / 0.25) : tag.t > 2.2 ? 1 - (tag.t - 2.2) / 0.4 : 1;
      const text = `- ${tag.name} -`;
      const w = textWidth(text) + 12, h = 11;
      // bottom-left: the top edge of the view can sit under the page's key hint bar
      const x = 6, y = Math.round(view.h - (h + 5) * clamp(k, 0, 1));
      rect(ctx, x, y, w, h, '#1a1018');
      rect(ctx, x + 1, y + 1, w - 2, h - 2, '#2a2236');
      rect(ctx, x + 1, y + 1, w - 2, 1, '#f0b429');
      drawText(ctx, text, x + 6, y + 4, '#f0e6c8');
    },
    dispose() {
      for (const p of props) {
        if (p.kind === 'tv') releaseVideo(p);
        if (p.dispose) p.dispose();
      }
    },
  });
  return room;
}
