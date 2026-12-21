// themes.js - room palettes + tile painters (floor, wall, rug, ceiling).
// Every painter draws one 16x16 tile at pixel (x, y) but derives its pattern from the
// global pixel position, so neighbouring tiles join seamlessly.
//
// A room picks a theme with "theme": "<name>"; without one it uses the theme that
// matches its door style (STYLE_THEME). Any colour can be overridden per room with
// "colors": { "floor": [...], "wall": [...], ... }.

import { TILE, rect, hash2 } from './draw.js';

export const THEMES = {
  // wooden door: cosy study
  study: {
    floor: 'planks', wall: 'wallpaper', base: 'wainscot', rug: 'rug', frame: 'wood',
    defaultWallDecor: 'w', defaultFloorDecor: 'P',
    light: 'rgba(255,170,80,0.05)',
    c: {
      floor: ['#9a6a3a', '#93653a', '#a0703f'], floorLine: '#5e3c20',
      wall: ['#3f5a45', '#476650', '#5a7d60'], wallLine: '#33493a',
      base: ['#6e4524', '#8a5a34', '#4a2c1a'], beam: ['#6b4426', '#8a5a34', '#4a2c1a'],
      rug: ['#7a2a2a', '#d9a62e', '#5e1e22', '#c48a1a'], mat: ['#6e4524', '#8a5a34'], banner: ['#8e2a2a', '#d9a62e'],
    },
  },
  // iron door: gym
  gym: {
    floor: 'rubber', wall: 'blocks', base: 'hazard', rug: 'platform', frame: 'black',
    defaultWallDecor: 'm', defaultFloorDecor: 'R',
    light: 'rgba(120,160,255,0.04)',
    c: {
      floor: ['#2b2d33', '#2f3138', '#4a4d57'], floorLine: '#1d1e22',
      wall: ['#6a6d75', '#646770', '#70737b'], wallLine: '#55585f',
      base: ['#e0b020', '#1d1e22', '#24242a'], beam: ['#3c4048', '#5b606b', '#24242a'],
      rug: ['#b07a40', '#1d1e22', '#a06c38', '#8a5a2e'], mat: ['#1d1e22', '#e0b020'], banner: ['#b3262a', '#e0b020'],
    },
  },
  // glass door: office
  office: {
    floor: 'carpet', wall: 'plaster', base: 'baseboard', rug: 'mat', frame: 'white',
    defaultWallDecor: 'w', defaultFloorDecor: 'P',
    light: 'rgba(200,230,255,0.04)',
    c: {
      floor: ['#5b6b7e', '#56657a', '#66788c'], floorLine: '#4a586a',
      wall: ['#d9dde3', '#d2d7de', '#e6e9ee'], wallLine: '#c0c6cf',
      base: ['#8c939e', '#a9b0ba', '#6c727c'], beam: ['#b8bcc6', '#d6dae0', '#8c939e'],
      rug: ['#2f4f7a', '#5fa8dc', '#27436a', '#5fa8dc'], mat: ['#3c4048', '#5fa8dc'], banner: ['#2f4f7a', '#5fa8dc'],
    },
  },
  // steel door: server room
  server: {
    floor: 'grate', wall: 'steel', base: 'baseboard', rug: 'mat', frame: 'black',
    defaultWallDecor: 'k', defaultFloorDecor: 'S',
    light: 'rgba(80,255,170,0.03)',
    c: {
      floor: ['#5b606b', '#6c727c', '#8c939e'], floorLine: '#3c4048',
      wall: ['#4a4f59', '#454a53', '#8c939e'], wallLine: '#30343b',
      base: ['#30343b', '#5b606b', '#24242a'], beam: ['#3c4048', '#5b606b', '#24242a'],
      rug: ['#26282e', '#e0b020', '#1d1e22', '#e0b020'], mat: ['#26282e', '#e0b020'], banner: ['#26282e', '#5fe07a'],
    },
  },
  // graduation door: lecture hall
  lecture: {
    floor: 'parquet', wall: 'plaster', base: 'wainscot', rug: 'carpet', frame: 'gold',
    defaultWallDecor: 'f', defaultFloorDecor: 'P',
    light: 'rgba(180,140,255,0.04)',
    c: {
      floor: ['#7e5230', '#6e4524', '#8a5a34'], floorLine: '#3a2314',
      wall: ['#4a3a62', '#43355a', '#5a4876'], wallLine: '#3a2d4e',
      base: ['#4a2c1a', '#6e4524', '#2c1a0e'], beam: ['#4a2c1a', '#6e4524', '#2c1a0e'],
      rug: ['#3a2a5a', '#f0b429', '#2b1f44', '#c48a1a'], mat: ['#3a2a5a', '#f0b429'], banner: ['#3a2a5a', '#f0b429'],
    },
  },
  // golden door: trophy hall
  trophy: {
    floor: 'marble', wall: 'damask', base: 'gold', rug: 'carpet', frame: 'gold',
    defaultWallDecor: 't', defaultFloorDecor: 'I',
    light: 'rgba(255,210,120,0.05)',
    c: {
      floor: ['#e8e0cc', '#d6ccb4', '#b8ae98'], floorLine: '#a89e88',
      wall: ['#6e1e22', '#7a2428', '#c48a1a'], wallLine: '#561619',
      base: ['#b8862a', '#f0b429', '#6e4a10'], beam: ['#8a5a10', '#f0b429', '#6e4a10'],
      rug: ['#8e2a2a', '#f0b429', '#6e1e22', '#d9a62e'], mat: ['#8e2a2a', '#f0b429'], banner: ['#8e2a2a', '#f0b429'],
    },
  },
  // dusty storage (the gym's program vault zone)
  storage: {
    floor: 'stone', wall: 'brick', base: 'wainscot', rug: 'rug', frame: 'wood',
    defaultWallDecor: 't', defaultFloorDecor: 'K',
    light: 'rgba(0,0,30,0.08)',
    c: {
      floor: ['#4a4560', '#433e58', '#524c6a'], floorLine: '#2c2838',
      wall: ['#5b5670', '#57526b', '#757090'], wallLine: '#3f3b52',
      base: ['#4a2c1a', '#6e4524', '#2c1a0e'], beam: ['#4a2c1a', '#6e4524', '#2c1a0e'],
      rug: ['#4a3a2a', '#8a5a2e', '#35291d', '#8a5a2e'], mat: ['#4a3a2a', '#8a5a2e'], banner: ['#4a3a2a', '#8a5a2e'],
    },
  },
  // workshop door: projects workshop (vertical wood boards, concrete floor)
  workshop: {
    floor: 'concrete', wall: 'boards', base: 'baseboard', rug: 'mat', frame: 'wood', table: 'wood',
    defaultWallDecor: 's', defaultFloorDecor: 'K',
    light: 'rgba(255,190,110,0.05)',
    c: {
      floor: ['#7a7468', '#726c61', '#8a8476'], floorLine: '#5e594f',
      wall: ['#7a5232', '#6e4a2c', '#8a5e3a'], wallLine: '#4a2c1a',
      base: ['#4a2c1a', '#6e4524', '#2c1a0e'], beam: ['#4a2c1a', '#6e4524', '#2c1a0e'],
      rug: ['#3a3f4a', '#e0b020', '#2c3038', '#e0b020'], mat: ['#3a3f4a', '#e0b020'], banner: ['#2f5d8a', '#e0b020'],
    },
  },
  // home door: cosy house (striped wallpaper, warm planks)
  home: {
    floor: 'planks', wall: 'stripes', base: 'wainscot', rug: 'rug', frame: 'wood',
    defaultWallDecor: 'a', defaultFloorDecor: 'P',
    light: 'rgba(255,180,100,0.06)',
    c: {
      floor: ['#b07a48', '#a87244', '#b8824c'], floorLine: '#6e4524',
      wall: ['#e8d4a8', '#dcc496', '#c9a878'], wallLine: '#b89868',
      base: ['#f0e6d0', '#ffffff', '#b8a888'], beam: ['#8a5a34', '#a8743f', '#5e3c20'],
      rug: ['#2f5d8a', '#e8d8b0', '#244a70', '#d9a62e'], mat: ['#7a2a2a', '#d9a62e'], banner: ['#7a2a2a', '#d9a62e'],
    },
  },
  // the engagement corner of the home room: rose + cream wallpaper, pale planks, heart rug
  romance: {
    floor: 'planks', wall: 'stripes', base: 'wainscot', rug: 'hearts', frame: 'gold',
    defaultWallDecor: 'l', defaultFloorDecor: 'V',
    light: 'rgba(255,140,170,0.07)',
    c: {
      floor: ['#c48c5a', '#bc8454', '#cc9462'], floorLine: '#7e5030',
      wall: ['#f6e4dc', '#ecc8c4', '#d8a8a4'], wallLine: '#c89890',
      base: ['#fbf7ec', '#ffffff', '#c8b8a8'], beam: ['#8a5a34', '#a8743f', '#5e3c20'],
      rug: ['#f4e0d8', '#c8304a', '#e8b8b8', '#e8506a'], mat: ['#c8304a', '#f0b429'], banner: ['#c8304a', '#f0b429'],
    },
  },
  // kitchen zone of the home room (checker tiles, pale blue plaster)
  kitchen: {
    floor: 'marble', wall: 'plaster', base: 'baseboard', rug: 'mat', frame: 'white', table: 'wood',
    defaultWallDecor: 'k', defaultFloorDecor: 'U',
    light: 'rgba(255,240,200,0.04)',
    c: {
      floor: ['#ece4d0', '#a8bccb', '#c8d2d8'], floorLine: '#8a9aa6',
      wall: ['#d4e2e6', '#c6d6dc', '#e6f0f2'], wallLine: '#b0c4ca',
      base: ['#ffffff', '#ffffff', '#a8b4ba'], beam: ['#8a5a34', '#a8743f', '#5e3c20'],
      rug: ['#c83a3a', '#f0e6d0', '#a8262a', '#f0e6d0'], mat: ['#c83a3a', '#f0e6d0'], banner: ['#c83a3a', '#f0e6d0'],
    },
  },
  // gold door: castle hall (spare theme, not used by the default rooms) (grey stone, red + gold carpets)
  castle: {
    floor: 'stone', wall: 'castle', base: 'gold', rug: 'carpet', frame: 'gold',
    defaultWallDecor: 't', defaultFloorDecor: 'I',
    light: 'rgba(255,170,90,0.05)',
    c: {
      floor: ['#6a6578', '#635e70', '#736e82'], floorLine: '#3f3b4c',
      wall: ['#7a7686', '#706c7c', '#8a8696'], wallLine: '#4a4658',
      base: ['#8a5a10', '#d9a62e', '#4a3008'], beam: ['#4a2c1a', '#6e4524', '#2c1a0e'],
      rug: ['#8e2a2a', '#f0b429', '#6e1e22', '#d9a62e'], mat: ['#8e2a2a', '#f0b429'], banner: ['#8e2a2a', '#f0b429'],
    },
  },
};

// Door style -> room theme (used when a room has no "theme" and for the light behind an open door).
export const STYLE_THEME = {
  wood: 'study', exit: 'study', iron: 'gym', office: 'office', steel: 'server',
  grad: 'lecture', gold: 'castle', workshop: 'workshop', home: 'home', academy: 'lecture',
};

// Resolve a theme by name or door style, applying optional colour overrides.
export function resolveTheme(name, style, overrides) {
  const base = THEMES[name] || THEMES[STYLE_THEME[style]] || THEMES.study;
  if (!overrides || typeof overrides !== 'object') return base;
  const c = { ...base.c };
  for (const [k, v] of Object.entries(overrides)) if (Array.isArray(v) && Array.isArray(c[k])) c[k] = c[k].map((x, i) => v[i] || x);
  return { ...base, c };
}

export const SHELL = { ceil: '#1c1726', edge: '#2c2838', edgeHi: '#4a4560', void: '#0d0a12' };

// ---------------------------------------------------------------- floors

const px = (ctx, x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };

export function paintFloor(ctx, th, x, y) {
  const c = th.c;
  switch (th.floor) {
    case 'planks':
      for (let yy = y; yy < y + TILE; yy += 8) {
        const band = yy / 8;
        const off = (band % 4) * 12;
        rect(ctx, x, yy, TILE, 8, c.floor[band % 3]);
        rect(ctx, x, yy + 7, TILE, 1, c.floorLine);
        for (let gx = x; gx < x + TILE; gx++) if ((gx + off) % 48 === 0) rect(ctx, gx, yy, 1, 7, c.floorLine);
      }
      break;
    case 'parquet':
      // herringbone-ish 8x8 blocks alternating plank direction
      for (let by = y; by < y + TILE; by += 8) {
        for (let bx = x; bx < x + TILE; bx += 8) {
          const vert = ((bx + by) / 8) % 2 === 0;
          for (let i = 0; i < 2; i++) {
            const col = c.floor[(i + bx / 8 + by / 4) % 3];
            if (vert) rect(ctx, bx + i * 4, by, 4, 8, col);
            else rect(ctx, bx, by + i * 4, 8, 4, col);
          }
          if (vert) rect(ctx, bx + 3, by, 1, 8, c.floorLine);
          else rect(ctx, bx, by + 3, 8, 1, c.floorLine);
          rect(ctx, bx, by + 7, 8, 1, c.floorLine);
        }
      }
      break;
    case 'carpet': {
      const checker = ((x + y) / TILE) % 2 === 0;
      rect(ctx, x, y, TILE, TILE, checker ? c.floor[0] : c.floor[1]);
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++)
        if (hash2(x + xx, y + yy, 3) < 0.07) px(ctx, x + xx, y + yy, c.floor[2]);
      rect(ctx, x, y + 15, TILE, 1, c.floorLine);
      rect(ctx, x + 15, y, 1, TILE, c.floorLine);
      break;
    }
    case 'rubber':
      rect(ctx, x, y, TILE, TILE, ((x / 32 | 0) + (y / 32 | 0)) % 2 ? c.floor[0] : c.floor[1]);
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++)
        if (hash2(x + xx, y + yy, 5) < 0.06) px(ctx, x + xx, y + yy, c.floor[2]);
      if ((x + TILE) % 32 === 0) rect(ctx, x + 15, y, 1, TILE, c.floorLine);
      if ((y + TILE) % 32 === 0) rect(ctx, x, y + 15, TILE, 1, c.floorLine);
      break;
    case 'grate':
      rect(ctx, x, y, TILE, TILE, c.floor[0]);
      for (let yy = 1; yy < TILE - 1; yy++) for (let xx = 1; xx < TILE - 1; xx++) {
        const gx = x + xx, gy = y + yy;
        if ((gx + gy) % 4 === 0 && (gx - gy + 64) % 8 === 0) { px(ctx, gx, gy, c.floor[2]); px(ctx, gx + 1, gy, c.floor[1]); }
      }
      rect(ctx, x, y, TILE, 1, c.floor[1]);
      rect(ctx, x, y + 15, TILE, 1, c.floorLine);
      rect(ctx, x + 15, y, 1, TILE, c.floorLine);
      break;
    case 'marble': {
      const checker = ((x + y) / TILE) % 2 === 0;
      rect(ctx, x, y, TILE, TILE, checker ? c.floor[0] : c.floor[1]);
      // a few diagonal veins
      const v = hash2(x, y, 9);
      if (v < 0.6) for (let i = 0; i < 9; i++) px(ctx, x + 3 + i + (i >> 2), y + 2 + i + ((v * 10) | 0) % 4, c.floor[2]);
      rect(ctx, x, y + 15, TILE, 1, c.floorLine);
      rect(ctx, x + 15, y, 1, TILE, c.floorLine);
      break;
    }
    case 'concrete': // poured slab with expansion joints every 3 tiles + specks
      rect(ctx, x, y, TILE, TILE, c.floor[((x / 48 | 0) + (y / 48 | 0)) % 2]);
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++) {
        const h = hash2(x + xx, y + yy, 11);
        if (h < 0.05) px(ctx, x + xx, y + yy, c.floor[2]);
        else if (h > 0.975) px(ctx, x + xx, y + yy, c.floorLine);
      }
      if ((x + TILE) % 48 === 0) rect(ctx, x + 15, y, 1, TILE, c.floorLine);
      if ((y + TILE) % 48 === 0) rect(ctx, x, y + 15, TILE, 1, c.floorLine);
      break;
    case 'stone':
    default:
      rect(ctx, x, y, TILE, TILE, c.floorLine);
      for (let yy = y; yy < y + TILE; yy += 8) {
        const off = ((yy / 8) % 2) * 8;
        for (let gx = x - 16; gx < x + TILE; gx += 16) {
          const sx = gx + off;
          const x0 = Math.max(x, sx + 1), x1 = Math.min(x + TILE, sx + 16);
          if (x1 > x0) rect(ctx, x0, yy + 1, x1 - x0, 6, c.floor[(hash2(sx, yy, 2) * 3) | 0]);
        }
      }
  }
}

// ---------------------------------------------------------------- walls

export function paintWall(ctx, th, x, y) {
  const c = th.c;
  switch (th.wall) {
    case 'wallpaper':
      rect(ctx, x, y, TILE, TILE, c.wall[0]);
      for (let gx = x; gx < x + TILE; gx++) if (gx % 8 === 0) rect(ctx, gx, y, 2, TILE, c.wall[1]);
      for (let gy = y; gy < y + TILE; gy++) for (let gx = x; gx < x + TILE; gx++)
        if (gx % 8 === 5 && gy % 8 === 3) { px(ctx, gx, gy, c.wall[2]); px(ctx, gx - 1, gy + 1, c.wall[2]); px(ctx, gx + 1, gy + 1, c.wall[2]); px(ctx, gx, gy + 2, c.wall[2]); }
      break;
    case 'blocks': // cinder blocks 16x8
      rect(ctx, x, y, TILE, TILE, c.wallLine);
      for (let yy = y; yy < y + TILE; yy += 8) {
        const off = ((yy / 8) % 2) * 8;
        for (let gx = x - 16; gx < x + TILE; gx += 16) {
          const sx = gx + off;
          const x0 = Math.max(x, sx + 1), x1 = Math.min(x + TILE, sx + 16);
          if (x1 > x0) rect(ctx, x0, yy + 1, x1 - x0, 7, c.wall[(hash2(sx, yy, 4) * 3) | 0]);
        }
      }
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++)
        if (hash2(x + xx, y + yy, 6) < 0.05) px(ctx, x + xx, y + yy, c.wallLine);
      break;
    case 'plaster':
      rect(ctx, x, y, TILE, TILE, c.wall[0]);
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++) {
        const h = hash2(x + xx, y + yy, 8);
        if (h < 0.05) px(ctx, x + xx, y + yy, c.wall[1]);
        else if (h > 0.97) px(ctx, x + xx, y + yy, c.wall[2]);
      }
      break;
    case 'steel':
      rect(ctx, x, y, TILE, TILE, c.wall[((x / 32 | 0) % 2)]);
      rect(ctx, x, y, TILE, 1, c.wall[2] + '55');
      if ((x + TILE) % 32 === 0) rect(ctx, x + 15, y, 1, TILE, c.wallLine);
      rect(ctx, x, y + 15, TILE, 1, c.wallLine);
      if (x % 32 === 0) { px(ctx, x + 2, y + 2, c.wall[2]); px(ctx, x + 2, y + 12, c.wall[2]); }
      else { px(ctx, x + 12, y + 2, c.wall[2]); px(ctx, x + 12, y + 12, c.wall[2]); }
      break;
    case 'damask':
      rect(ctx, x, y, TILE, TILE, c.wall[0]);
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++) {
        const gx = x + xx, gy = y + yy;
        const dx = Math.abs((gx % 16) - 8), dy = Math.abs((gy % 16) - 8);
        if (dx + dy === 6) px(ctx, gx, gy, c.wall[1]);
        if (dx + dy === 1) px(ctx, gx, gy, c.wall[2]);
      }
      break;
    case 'boards': // vertical planks with nail heads
      for (let gx = x; gx < x + TILE; gx += 8) {
        rect(ctx, gx, y, 8, TILE, c.wall[(hash2(gx, 0, 7) * 3) | 0]);
        rect(ctx, gx, y, 1, TILE, c.wallLine);
        if (y % 32 === 0) { px(ctx, gx + 3, y + 3, c.wallLine); px(ctx, gx + 4, y + 3, c.wallLine); }
      }
      for (let yy = 0; yy < TILE; yy++) for (let xx = 0; xx < TILE; xx++)
        if (hash2(x + xx, y + yy, 12) < 0.03) px(ctx, x + xx, y + yy, c.wallLine);
      break;
    case 'stripes': // cosy striped wallpaper with tiny flowers
      rect(ctx, x, y, TILE, TILE, c.wall[0]);
      for (let gx = x; gx < x + TILE; gx++) if (gx % 12 < 4) rect(ctx, gx, y, 1, TILE, c.wall[1]);
      for (let gy = y; gy < y + TILE; gy++) for (let gx = x; gx < x + TILE; gx++)
        if (gx % 12 === 8 && gy % 12 === 5) { px(ctx, gx, gy, '#c86a5a'); px(ctx, gx - 1, gy + 1, '#7aa860'); px(ctx, gx + 1, gy + 1, '#7aa860'); }
      break;
    case 'castle': // large grey blocks, a little moss
      rect(ctx, x, y, TILE, TILE, c.wallLine);
      for (let yy = y; yy < y + TILE; yy += 8) {
        const off = ((yy / 8) % 2) * 12;
        for (let gx = x - 24; gx < x + TILE; gx += 24) {
          const sx = gx + off;
          const x0 = Math.max(x, sx + 1), x1 = Math.min(x + TILE, sx + 24);
          if (x1 > x0) {
            rect(ctx, x0, yy + 1, x1 - x0, 7, c.wall[(hash2(sx, yy, 13) * 3) | 0]);
            rect(ctx, x0, yy + 1, x1 - x0, 1, '#9a96a6');
          }
        }
      }
      for (let xx = 0; xx < TILE; xx++) if (hash2(x + xx, y, 14) < 0.12) px(ctx, x + xx, y + 15 - ((hash2(x + xx, y, 15) * 3) | 0), '#5a7a4a');
      break;
    case 'brick':
    default:
      rect(ctx, x, y, TILE, TILE, c.wallLine);
      for (let yy = y; yy < y + TILE; yy += 8) {
        const off = ((yy / 8) % 2) * 8;
        for (let gx = x - 16; gx < x + TILE; gx += 16) {
          const sx = gx + off;
          const x0 = Math.max(x, sx + 1), x1 = Math.min(x + TILE, sx + 16);
          if (x1 > x0) {
            rect(ctx, x0, yy + 1, x1 - x0, 7, c.wall[(hash2(sx, yy, 1) * 2) | 0]);
            rect(ctx, x0, yy + 1, x1 - x0, 1, c.wall[2]);
          }
        }
      }
  }
}

// Bottom band of a wall tile that meets the floor (wainscot / baseboard / hazard tape).
export function paintWallBase(ctx, th, x, y) {
  const [b0, b1, b2] = th.c.base;
  const by = y + TILE;
  switch (th.base) {
    case 'wainscot':
      rect(ctx, x, by - 10, TILE, 10, b0);
      rect(ctx, x, by - 10, TILE, 1, b1);
      rect(ctx, x, by - 1, TILE, 1, b2);
      for (let gx = x; gx < x + TILE; gx++) if (gx % 16 === 0) rect(ctx, gx, by - 9, 1, 8, b2);
      break;
    case 'hazard':
      rect(ctx, x, by - 5, TILE, 5, b1);
      for (let i = 0; i < 4; i++) for (let gx = x; gx < x + TILE; gx++) if ((gx + i) % 8 < 4) px(ctx, gx, by - 5 + i, b0);
      rect(ctx, x, by - 1, TILE, 1, b2);
      break;
    case 'gold':
      rect(ctx, x, by - 6, TILE, 6, b0);
      rect(ctx, x, by - 6, TILE, 1, b1);
      rect(ctx, x, by - 1, TILE, 1, b2);
      for (let gx = x; gx < x + TILE; gx++) if (gx % 8 === 4) px(ctx, gx, by - 4, b1);
      break;
    case 'baseboard':
    default:
      rect(ctx, x, by - 4, TILE, 4, b0);
      rect(ctx, x, by - 4, TILE, 1, b1);
      rect(ctx, x, by - 1, TILE, 1, b2);
  }
}

// Ceiling / outer wall tile. `n` tells which neighbours are floor or wall face.
export function paintEdge(ctx, th, x, y, n) {
  rect(ctx, x, y, TILE, TILE, n.wallBelow ? SHELL.ceil : SHELL.edge);
  if (n.wallBelow) {
    // crown beam above a wall face (like the hallway)
    const [b0, b1, b2] = th.c.beam;
    rect(ctx, x, y + 11, TILE, 5, b0);
    rect(ctx, x, y + 11, TILE, 1, b1);
    rect(ctx, x, y + 15, TILE, 1, b2);
    if (x % 48 === 0) rect(ctx, x, y + 2, 4, 9, b2);
    return;
  }
  if (n.floorAbove) rect(ctx, x, y, TILE, 2, SHELL.edgeHi);
  if (n.floorLeft) rect(ctx, x, y, 2, TILE, SHELL.edgeHi);
  if (n.floorRight) rect(ctx, x + TILE - 2, y, 2, TILE, SHELL.edgeHi);
}

// ---------------------------------------------------------------- rugs
// n = { u, d, l, r } true when that neighbour is also rug.
export function paintRug(ctx, th, x, y, n) {
  const [base, edge, lo, motif] = th.c.rug;
  switch (th.rug) {
    case 'platform': // lifting platform: wood centre, black rubber sides
      for (let yy = y; yy < y + TILE; yy += 4) rect(ctx, x, yy, TILE, 4, (yy / 4) % 2 ? base : lo);
      for (let yy = y; yy < y + TILE; yy += 4) rect(ctx, x, yy + 3, TILE, 1, motif);
      if (!n.l) rect(ctx, x, y, 4, TILE, edge);
      if (!n.r) rect(ctx, x + 12, y, 4, TILE, edge);
      if (!n.u) rect(ctx, x, y, TILE, 2, edge);
      if (!n.d) rect(ctx, x, y + 14, TILE, 2, edge);
      break;
    case 'carpet': // runner with gold edges (hallway style)
      rect(ctx, x, y, TILE, TILE, base);
      if (!n.u) { rect(ctx, x, y + 1, TILE, 2, edge); rect(ctx, x, y + 4, TILE, 1, lo); }
      if (!n.d) { rect(ctx, x, y + 13, TILE, 2, edge); rect(ctx, x, y + 11, TILE, 1, lo); }
      if (!n.l) { rect(ctx, x + 1, y, 2, TILE, edge); }
      if (!n.r) { rect(ctx, x + 13, y, 2, TILE, edge); }
      rect(ctx, x + 7, y + 6, 2, 2, motif);
      px(ctx, x + 6, y + 7, motif); px(ctx, x + 9, y + 7, motif);
      break;
    case 'mat':
      rect(ctx, x, y, TILE, TILE, base);
      if (!n.u) rect(ctx, x, y, TILE, 1, edge);
      if (!n.d) rect(ctx, x, y + 15, TILE, 1, edge);
      if (!n.l) rect(ctx, x, y, 1, TILE, edge);
      if (!n.r) rect(ctx, x + 15, y, 1, TILE, edge);
      for (let yy = 2; yy < 14; yy += 3) rect(ctx, x + 2, y + yy, 12, 1, lo);
      break;
    case 'hearts': // cream rug, rose border, a little heart in every tile
      rect(ctx, x, y, TILE, TILE, base);
      if (!n.u) { rect(ctx, x, y, TILE, 2, edge); rect(ctx, x, y + 3, TILE, 1, lo); }
      if (!n.d) { rect(ctx, x, y + 14, TILE, 2, edge); rect(ctx, x, y + 12, TILE, 1, lo); }
      if (!n.l) { rect(ctx, x, y, 2, TILE, edge); rect(ctx, x + 3, y, 1, TILE, lo); }
      if (!n.r) { rect(ctx, x + 14, y, 2, TILE, edge); rect(ctx, x + 12, y, 1, TILE, lo); }
      for (const [dx, dy, w] of [[5, 6, 2], [9, 6, 2], [5, 7, 6], [6, 8, 4], [7, 9, 2]]) rect(ctx, x + dx, y + dy, w, 1, motif);
      break;
    case 'rug':
    default:
      rect(ctx, x, y, TILE, TILE, base);
      // patterned border on the outside edges
      if (!n.u) { rect(ctx, x, y, TILE, 3, edge); rect(ctx, x, y + 3, TILE, 1, lo); }
      if (!n.d) { rect(ctx, x, y + 13, TILE, 3, edge); rect(ctx, x, y + 12, TILE, 1, lo); }
      if (!n.l) { rect(ctx, x, y, 3, TILE, edge); rect(ctx, x + 3, y, 1, TILE, lo); }
      if (!n.r) { rect(ctx, x + 13, y, 3, TILE, edge); rect(ctx, x + 12, y, 1, TILE, lo); }
      // diamond motif in the middle of every tile
      for (let i = 0; i <= 3; i++) {
        px(ctx, x + 8 - i, y + 5 + i, motif); px(ctx, x + 8 + i, y + 5 + i, motif);
        px(ctx, x + 8 - i, y + 11 - i, motif); px(ctx, x + 8 + i, y + 11 - i, motif);
      }
      px(ctx, x + 8, y + 8, edge);
      // fringe on the short ends
      if (!n.l) for (let yy = 1; yy < TILE; yy += 2) px(ctx, x, y + yy, '#e8d8b0');
      if (!n.r) for (let yy = 1; yy < TILE; yy += 2) px(ctx, x + 15, y + yy, '#e8d8b0');
  }
}

// Door mat inside the exit doorway.
export function paintMat(ctx, th, x, y, n) {
  const [m0, m1] = th.c.mat;
  rect(ctx, x, y + 2, TILE, 11, m0);
  rect(ctx, x, y + 2, TILE, 1, m1);
  rect(ctx, x, y + 12, TILE, 1, m1);
  for (let gx = x; gx < x + TILE; gx += 2) rect(ctx, gx, y + 5, 1, 5, m1 + '88');
  if (!n.l) rect(ctx, x, y + 2, 1, 11, m1);
  if (!n.r) rect(ctx, x + 15, y + 2, 1, 11, m1);
}
