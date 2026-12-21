// props.js - interactive things inside rooms (everything you can press E on).
//
//   photo     framed photo on the wall, an easel, a pedestal or a table   -> examine view
//   diploma   framed certificate on the wall (generated, or a real scan)  -> examine view
//   scroll    OSRS-style clue scroll on a pedestal or table               -> scroll reveal
//   tv        CRT on a cabinet playing a video                            -> watch mode
//   trophy / plaque / bookshelf / sign   short "look" text (sign may carry a link)
// Themed props live in their own modules and are registered below:
//   chest (chest.js) · menuboard (menuboard.js) · board (boardprop.js)
//   cape (cape.js) · couch (couch.js) · progressboard (progressboard.js) · desk / pi (workprops.js)
//
// Each prop knows its footprint tiles (for collision + "what am I facing?"), how to draw
// itself (sprite + live bits like thumbnails, sparkles, the TV picture) and what to do on E.

import { TILE, rect, line, disc } from './draw.js';
import { OUT, cv, shadowRect, fmtLabel, base, wallSetup, themeAt, pedestalSprite, lookSetup, twinkle } from './propkit.js';
import { getPhoto, thumbnail } from './pixelimg.js';
import { buildFloorDecor } from './decor.js';
import { TV_SPRITE, drawTVScreen, drawTVGlow } from './tv.js';
import { CHEST_PROPS } from './chest.js';
import { MENUBOARD_PROPS } from './menuboard.js';
import { BOARD_PROPS } from './boardprop.js';
import { CAPE_PROPS } from './cape.js';
import { COUCH_PROPS } from './couch.js';
import { PROGRESSBOARD_PROPS } from './progressboard.js';
import { WORK_PROPS } from './workprops.js';

export const FRAMES = {
  wood: ['#3a2314', '#8a5a34', '#c98f52', '#5e3c20'],
  gold: ['#6e4a10', '#d9a62e', '#fff2b0', '#a8771a'],
  black: ['#0d0d10', '#2a2a30', '#5a5a66', '#1a1a1e'],
  white: ['#6c727c', '#e6e9ee', '#ffffff', '#b8bcc6'],
};

// "photo-1.jpg" -> /game/media/<room>/photo-1.jpg ; absolute paths and URLs are used as-is.
export function resolveSrc(src, roomId) {
  if (!src || typeof src !== 'string') return '';
  if (/^(https?:)?\//.test(src)) return src;
  return `/game/media/${roomId}/${src.replace(/^\.?\//, '')}`;
}

// Bevelled pixel frame (outer dark line, light top-left, dark bottom-right).
export function drawFrame(g, x, y, w, h, style, t = 2) {
  const [dk, mid, hi, lo] = FRAMES[style] || FRAMES.wood;
  rect(g, x, y, w, h, dk);
  rect(g, x + 1, y + 1, w - 2, h - 2, mid);
  if (t >= 2) {
    rect(g, x + 1, y + 1, w - 2, 1, hi);
    rect(g, x + 1, y + 1, 1, h - 2, hi);
    rect(g, x + 1, y + h - 2, w - 2, 1, lo);
    rect(g, x + w - 2, y + 1, 1, h - 2, lo);
  }
}

// ---------------------------------------------------------------- sprites

function easelSprite() {
  return cv(16, 30, (g) => {
    shadowRect(g, 2, 28, 12);
    const w = '#6e4524', hi = '#8a5a34';
    line(g, 4, 12, 1, 28, w); line(g, 5, 12, 2, 28, hi);     // front legs
    line(g, 11, 12, 14, 28, w); line(g, 10, 12, 13, 28, hi);
    rect(g, 7, 12, 2, 13, '#4a2c1a');                         // back leg
    rect(g, 2, 13, 12, 2, w); rect(g, 2, 13, 12, 1, hi);       // ledge holding the frame
    rect(g, 7, 0, 2, 2, '#4a2c1a');                           // top clamp
  });
}

// OSRS clue scroll tiers: the wax seal + glow colour. ("tier": "easy" | ... | "master")
export const CLUE_TIERS = {
  beginner: ['#8a6a4a', '#b08a60', '255,226,170'],
  easy: ['#2f7a35', '#4fa84f', '150,255,150'],
  medium: ['#1f7f86', '#3ab0b8', '140,240,255'],
  hard: ['#6a2a96', '#9a50c8', '210,150,255'],
  elite: ['#b8860b', '#f0c419', '255,230,110'],
  master: ['#a8262a', '#e04040', '255,140,120'],
};

function scrollRollSprite(tier) {
  const [seal, sealHi] = CLUE_TIERS[tier] || ['#a8262a', '#c83a3a'];
  return cv(14, 8, (g) => {
    rect(g, 2, 2, 10, 5, OUT);
    rect(g, 2, 3, 10, 3, '#e8d8a8'); rect(g, 2, 5, 10, 1, '#c9ab7a');
    rect(g, 0, 1, 3, 7, OUT); rect(g, 11, 1, 3, 7, OUT);
    rect(g, 1, 2, 1, 5, '#d9a62e'); rect(g, 12, 2, 1, 5, '#d9a62e');
    rect(g, 1, 2, 1, 1, '#fff2b0'); rect(g, 12, 2, 1, 1, '#fff2b0');
    rect(g, 6, 2, 2, 5, seal); rect(g, 6, 2, 1, 5, sealHi);
  });
}

// Love-themed trophy (variant "love"): a red heart on a gold stem with a little diamond ring.
function loveTrophySprite() {
  return cv(16, 26, (g) => {
    shadowRect(g, 2, 24, 12);
    rect(g, 2, 16, 12, 9, '#4a2c1a'); rect(g, 2, 16, 12, 1, '#6e4524');
    rect(g, 5, 19, 6, 3, '#d9a62e'); rect(g, 6, 20, 4, 1, '#6e4a10');
    const gd = '#f0b429', gs = '#b8862a';
    rect(g, 5, 13, 6, 3, gs); rect(g, 7, 11, 2, 2, gd);
    // heart (10 wide)
    const heart = ['.XXX..XXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.', '..XXXXXX..', '...XXXX...', '....XX....'];
    heart.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') rect(g, 3 + x, 3 + y, 1, 1, x > 6 ? '#a8203a' : '#e8425a'); }));
    rect(g, 4, 4, 2, 1, '#ff9aa8'); rect(g, 4, 5, 1, 1, '#ff9aa8'); rect(g, 8, 4, 1, 1, '#ff9aa8');
    // little diamond ring on the stem
    rect(g, 6, 12, 4, 1, gd); rect(g, 7, 10, 2, 1, '#bfeaff'); rect(g, 7, 10, 1, 1, '#ffffff');
  });
}

function trophySprite() {
  return cv(16, 26, (g) => {
    shadowRect(g, 2, 24, 12);
    rect(g, 2, 16, 12, 9, '#4a2c1a'); rect(g, 2, 16, 12, 1, '#6e4524');
    rect(g, 5, 19, 6, 3, '#d9a62e'); rect(g, 6, 20, 4, 1, '#6e4a10');
    const gd = '#f0b429', gl = '#fff2b0', gs = '#b8862a';
    rect(g, 5, 13, 6, 3, gs); rect(g, 7, 10, 2, 3, gd);
    rect(g, 3, 2, 10, 2, gd); rect(g, 4, 4, 8, 4, gd); rect(g, 5, 8, 6, 2, gd);
    rect(g, 1, 3, 2, 1, gd); rect(g, 1, 3, 1, 4, gd); rect(g, 2, 7, 2, 1, gd);
    rect(g, 13, 3, 2, 1, gd); rect(g, 14, 3, 1, 4, gd); rect(g, 12, 7, 2, 1, gd);
    rect(g, 5, 3, 1, 4, gl); rect(g, 10, 4, 1, 4, gs);
  });
}

function signSprite() {
  return cv(16, 26, (g) => {
    shadowRect(g, 4, 24, 8);
    rect(g, 7, 8, 2, 17, '#6e4524'); rect(g, 7, 8, 1, 17, '#8a5a34');
    rect(g, 1, 1, 14, 9, '#4a2c1a'); rect(g, 2, 2, 12, 7, '#a8743f'); rect(g, 2, 2, 12, 1, '#c98f52');
    rect(g, 4, 5, 6, 1, '#4a2c1a'); rect(g, 9, 4, 1, 3, '#4a2c1a'); rect(g, 10, 5, 1, 1, '#4a2c1a');
  });
}

// ---------------------------------------------------------------- prop types

// Photo frame thumbnail size for a given footprint
function photoGeom(p) {
  if (p.wall) {
    const fw = p.w * TILE - 2, fh = p.h * TILE - 4;
    return { fx: p.x * TILE + 1, fy: p.y * TILE + 2, fw, fh };
  }
  if (p.mount === 'table') return { fx: p.x * TILE + 3, fy: p.y * TILE - 6, fw: 10, fh: 9 };
  if (p.mount === 'pedestal') return { fx: p.x * TILE + 1, fy: p.y * TILE - 10, fw: 14, fh: 12 };
  return { fx: p.x * TILE + 1, fy: (p.y + 1) * TILE - 30 + 1, fw: 14, fh: 12 }; // easel
}

function makePhoto(def, room, kind) {
  const p = base(def, room, kind);
  p.src = resolveSrc(def.src, room.id);
  p.entry = getPhoto(p.src);
  p.caption = def.caption || '';
  p.date = def.date || '';
  p.sharp = !!def.sharp;
  p.frame = FRAMES[def.frame] ? def.frame : (kind === 'diploma' ? 'gold' : themeAt(room, p.x, p.y).frame);
  const onWall = room.isWallTile(p.x, p.y);
  p.mount = onWall ? 'wall' : (def.mount || (room.charAt(p.x, p.y) === 'T' ? 'table' : 'easel'));
  if (onWall) {
    p.w = Math.max(1, Math.min(4, def.w | 0 || (kind === 'diploma' ? 1 : 1)));
    p.h = Math.max(1, Math.min(3, def.h | 0 || 1));
    wallSetup(p);
  }
  p.examinable = true;
  p.label = def.label || (kind === 'diploma' ? 'Look: Diploma' : (p.caption ? `Look: ${fmtLabel(p.caption)}` : 'Look at the photo'));
  const g = photoGeom(p);
  p.arrowY = g.fy - 9;
  p.center = { x: g.fx + g.fw / 2, y: g.fy + g.fh / 2 };
  if (p.mount === 'easel') p.sprite = easelSprite();
  if (p.mount === 'pedestal') p.sprite = pedestalSprite(10);
  p.draw = (ctx) => {
    if (p.sprite) ctx.drawImage(p.sprite, p.x * TILE, (p.y + 1) * TILE - p.sprite.height);
    if (p.mount === 'table') { // little stand behind the frame
      rect(ctx, g.fx + 6, g.fy + 4, 2, g.fh - 1, '#3a2314');
    }
    drawFrame(ctx, g.fx, g.fy, g.fw, g.fh, p.frame);
    const ix = g.fx + 2, iy = g.fy + 2, iw = g.fw - 4, ih = g.fh - 4;
    if (kind === 'diploma' && !p.src) {
      rect(ctx, ix, iy, iw, ih, '#efe2bd');
      for (let i = 1; i < ih - 2; i += 2) rect(ctx, ix + 2, iy + i, Math.max(1, iw - 4 - (i % 3)), 1, '#b8a070');
      rect(ctx, ix + iw - 3, iy + ih - 3, 2, 2, '#a8262a');
    } else {
      ctx.drawImage(thumbnail(p.entry, p.src, iw, ih, p.seed), ix, iy);
    }
    // glass glint
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(ix, iy, 1, Math.min(3, ih));
  };
  return p;
}

function makeScroll(def, room) {
  const p = base(def, room, 'scroll');
  p.onTable = room.charAt(p.x, p.y) === 'T';
  p.tier = CLUE_TIERS[def.tier] ? def.tier : '';
  p.title = def.title || (p.tier ? `Clue scroll (${p.tier})` : 'Clue scroll');
  p.label = def.label || `Read: ${fmtLabel(p.title)}`;
  p.roll = scrollRollSprite(p.tier);
  const glow = p.tier ? CLUE_TIERS[p.tier][2] : '255,226,140';
  p.ped = p.onTable ? null : pedestalSprite(14);
  const topY = p.onTable ? p.y * TILE - 2 : (p.y + 1) * TILE - 18 - 6;
  p.arrowY = topY - 12;
  p.center = { x: p.x * TILE + 8, y: topY + 4 };
  p.draw = (ctx, t) => {
    if (p.ped) ctx.drawImage(p.ped, p.x * TILE, (p.y + 1) * TILE - p.ped.height);
    // pulsing magical glow behind the scroll
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + p.seed);
    disc(ctx, p.x * TILE + 8, topY + 4, 8 + Math.round(pulse), 5, `rgba(${glow},${(0.10 + pulse * 0.10).toFixed(3)})`);
    ctx.drawImage(p.roll, p.x * TILE + 1, topY);
    // twinkling sparkles orbiting it
    for (let i = 0; i < 3; i++) {
      const ph = t * 1.3 + i * 2.1 + (p.seed % 7);
      const a = Math.sin(ph * 2.3);
      if (a < 0.2) continue;
      const sx = Math.round(p.x * TILE + 8 + Math.cos(ph) * 9);
      const sy = Math.round(topY - 2 + Math.sin(ph * 1.7) * 5);
      const c = a > 0.75 ? '#ffffff' : '#fff2b0';
      rect(ctx, sx, sy, 1, 1, c);
      if (a > 0.6) { rect(ctx, sx - 1, sy, 3, 1, c); rect(ctx, sx, sy - 1, 1, 3, c); }
    }
  };
  return p;
}

function makeTV(def, room) {
  const p = base(def, room, 'tv');
  p.w = 2;
  // one video (src/title/caption) or several "channels" you flip through with up/down
  const chans = (def.channels && def.channels.length ? def.channels : [def]).map((c) => ({
    src: resolveSrc(c.src, room.id), title: c.title || def.title || 'TV', caption: c.caption || '',
  }));
  p.channels = chans;
  p.channel = 0;
  p.src = chans[0].src;
  p.title = chans[0].title;
  p.caption = chans[0].caption;
  p.sharp = !!def.sharp;
  p.label = def.label || (chans.length > 1 ? 'Watch videos' : `Watch: ${fmtLabel(p.title)}`);
  const top = (p.y + 1) * TILE - TV_SPRITE.h;
  p.top = top;
  p.screen = { x: p.x * TILE + TV_SPRITE.screen.x, y: top + TV_SPRITE.screen.y, w: TV_SPRITE.screen.w, h: TV_SPRITE.screen.h };
  p.body = { x: p.x * TILE, y: top + TV_SPRITE.body.y, w: TV_SPRITE.w, h: TV_SPRITE.body.h };
  p.center = { x: p.body.x + p.body.w / 2, y: p.body.y + p.body.h / 2 };
  p.arrowY = top - 8;
  p.tv = { state: 'off', power: 0, video: null, glow: [120, 160, 255], t: 0 };
  p.draw = (ctx, t) => {
    ctx.drawImage(TV_SPRITE.canvas(), p.x * TILE, top);
    drawTVScreen(ctx, p, t);
  };
  p.drawFx = (ctx, t) => drawTVGlow(ctx, p, t);
  return p;
}

function makeLook(def, room, kind) {
  const p = base(def, room, kind);
  const names = { trophy: 'Trophy', plaque: 'Plaque', bookshelf: 'Bookshelf', sign: 'Sign' };
  lookSetup(p, def, names[kind]);
  if (kind === 'plaque' || room.isWallTile(p.x, p.y)) {
    wallSetup(p);
    p.arrowY = p.y * TILE - 6;
    p.center = { x: p.x * TILE + 8, y: p.y * TILE + 8 };
    p.draw = (ctx) => {
      const x = p.x * TILE + 1, y = p.y * TILE + 3;
      rect(ctx, x, y, 14, 10, '#4a2c1a'); rect(ctx, x + 1, y + 1, 12, 8, '#8a5a34');
      rect(ctx, x + 2, y + 2, 10, 6, '#d9a62e'); rect(ctx, x + 2, y + 2, 10, 1, '#fff2b0');
      rect(ctx, x + 4, y + 4, 6, 1, '#6e4a10'); rect(ctx, x + 3, y + 6, 8, 1, '#6e4a10');
    };
    return p;
  }
  let spr;
  if (kind === 'trophy') spr = def.variant === 'love' ? loveTrophySprite() : trophySprite();
  // "display": "pedestal" puts a trophy on a white marble plinth with a spotlight (a room's centrepiece)
  const onPedestal = kind === 'trophy' && def.display === 'pedestal';
  if (onPedestal) {
    const t0 = spr;
    spr = cv(16, t0.height + 12, (g) => {
      shadowRect(g, 1, t0.height + 10, 14);
      rect(g, 1, t0.height - 1, 14, 3, '#f4ecdc'); rect(g, 1, t0.height - 1, 14, 1, '#ffffff'); rect(g, 1, t0.height + 1, 14, 1, '#d9a62e');
      rect(g, 3, t0.height + 2, 10, 7, '#e8dcc8'); rect(g, 3, t0.height + 2, 2, 7, '#fbf7ec'); rect(g, 11, t0.height + 2, 2, 7, '#c9bca4');
      rect(g, 2, t0.height + 9, 12, 2, '#f4ecdc'); rect(g, 2, t0.height + 9, 12, 1, '#d9a62e');
      g.drawImage(t0, 0, 0, 16, t0.height - 2, 0, 0, 16, t0.height - 2);   // trophy minus its shadow
    });
  }
  else if (kind === 'sign') spr = signSprite();
  else spr = buildFloorDecor('B', p.seed, {}, themeAt(room, p.x, p.y)).img;
  p.arrowY = (p.y + 1) * TILE - spr.height - 9;
  p.center = { x: p.x * TILE + 8, y: (p.y + 1) * TILE - spr.height / 2 };
  p.draw = (ctx, t) => {
    ctx.drawImage(spr, p.x * TILE, (p.y + 1) * TILE - spr.height);
    if (kind === 'trophy' && Math.sin(t * 2 + p.seed) > 0.92) rect(ctx, p.x * TILE + 5, (p.y + 1) * TILE - spr.height + 3, 1, 1, '#ffffff');
    if (kind === 'trophy' && def.variant === 'love') { // tiny hearts float up now and then
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.35 + i * 0.5 + (p.seed % 5) * 0.1) % 1;
        const hx = Math.round(p.x * TILE + 8 + Math.sin(k * 6 + i * 3) * 5), hy = Math.round((p.y + 1) * TILE - spr.height - 2 - k * 12);
        const a = (1 - k).toFixed(2), c = `rgba(255,120,150,${a})`;
        ctx.fillStyle = c; ctx.fillRect(hx, hy, 1, 1); ctx.fillRect(hx + 2, hy, 1, 1); ctx.fillRect(hx, hy + 1, 3, 1); ctx.fillRect(hx + 1, hy + 2, 1, 1);
      }
    }
  };
  if (onPedestal) {
    const top = (p.y + 1) * TILE - spr.height;
    p.drawFx = (ctx, t) => {
      const cx = p.x * TILE + 8;
      // soft spotlight from the ceiling + a slow warm glow around the heart
      const a = 0.08 + 0.03 * Math.sin(t * 1.6);
      ctx.fillStyle = `rgba(255,214,200,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(cx - 4, 0); ctx.lineTo(cx + 4, 0); ctx.lineTo(cx + 16, top + spr.height); ctx.lineTo(cx - 16, top + spr.height); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,120,150,${(0.10 + 0.05 * Math.sin(t * 1.6)).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(cx, top + 8, 11 + Math.sin(t * 1.6), 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i++) twinkle(ctx, Math.round(cx + Math.cos(t * 0.9 + i * 1.6) * 10), Math.round(top + 8 + Math.sin(t * 0.9 + i * 1.6) * 9), Math.sin(t * 3 + i * 2) * 1.2 - 0.2, '#fff2b0');
    };
  }
  return p;
}

const FACTORIES = {
  ...CHEST_PROPS, ...MENUBOARD_PROPS, ...BOARD_PROPS, ...CAPE_PROPS, ...COUCH_PROPS, ...PROGRESSBOARD_PROPS, ...WORK_PROPS,
  photo: (d, r) => makePhoto(d, r, 'photo'),
  diploma: (d, r) => makePhoto(d, r, 'diploma'),
  scroll: makeScroll,
  tv: makeTV,
  trophy: (d, r) => makeLook(d, r, 'trophy'),
  plaque: (d, r) => makeLook(d, r, 'plaque'),
  bookshelf: (d, r) => makeLook(d, r, 'bookshelf'),
  sign: (d, r) => makeLook(d, r, 'sign'),
};
export const PROP_TYPES = Object.keys(FACTORIES);

export function createProp(def, room) {
  const f = FACTORIES[def && def.type];
  if (!f) { console.warn(`[room ${room.id}] unknown prop type "${def && def.type}" - skipped`); return null; }
  if (!Number.isFinite(+def.x) || !Number.isFinite(+def.y)) { console.warn(`[room ${room.id}] prop "${def.type}" needs x and y`); return null; }
  return f(def, room);
}
