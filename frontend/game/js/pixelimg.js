// pixelimg.js - photos for rooms: loading, retro pixelation, generated placeholders, certificates.
//
// "Retro" look = smooth downscale to the target pixel size, then a 4x4 ordered (Bayer) dither
// onto a reduced colour palette. The game canvas is then upscaled nearest-neighbour by CSS,
// so every photo pixel becomes a crisp square. Missing / unset photos get a generated
// pixel-art landscape with "PHOTO COMING SOON" so nothing ever breaks.

import { makeCanvas, rng, rect, disc } from './draw.js';
import { drawBodyCentered, bodyWidth, drawTextCentered, textWidth, wrapBody, BODY_LINE } from './font.js';

const photos = new Map();     // src -> { status: 'loading'|'ok'|'missing', img }
const processed = new Map();  // key -> canvas (small LRU)

// Start loading (once) and return the live status entry.
export function getPhoto(src) {
  if (!src) return { status: 'none', img: null };
  let e = photos.get(src);
  if (e) return e;
  e = { status: 'loading', img: null };
  photos.set(src, e);
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { e.status = 'ok'; e.img = img; };
  img.onerror = () => { e.status = 'missing'; };
  img.src = src;
  return e;
}

function remember(key, cv) {
  processed.set(key, cv);
  if (processed.size > 80) processed.delete(processed.keys().next().value);
  return cv;
}

// Smooth multi-step downscale of a source region into a w x h canvas.
function downscale(img, sx, sy, sw, sh, w, h) {
  let cur = img, cx = sx, cy = sy, cw = sw, ch = sh;
  while (cw > w * 2.5 && ch > h * 2.5) {
    const nw = Math.max(w, Math.floor(cw / 2)), nh = Math.max(h, Math.floor(ch / 2));
    const c = makeCanvas(nw, nh);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(cur, cx, cy, cw, ch, 0, 0, nw, nh);
    cur = c; cx = 0; cy = 0; cw = nw; ch = nh;
  }
  const out = makeCanvas(w, h);
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, cx, cy, cw, ch, 0, 0, w, h);
  return out;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// In-place ordered dither + quantise to `levels` steps per channel, with a little contrast/saturation pop.
function retroize(cv, levels = 7) {
  const g = cv.getContext('2d', { willReadFrequently: true });
  let data;
  try { data = g.getImageData(0, 0, cv.width, cv.height); } catch { return cv; } // tainted (cross-origin)
  const d = data.data, W = cv.width;
  const step = 255 / (levels - 1);
  for (let i = 0; i < d.length; i += 4) {
    const p = i >> 2, x = p % W, y = (p / W) | 0;
    const thr = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * step;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const l = (r + gg + b) / 3;
    for (let k = 0; k < 3; k++) {
      let v = d[i + k];
      v = l + (v - l) * 1.15;        // saturation
      v = (v - 128) * 1.06 + 128;    // contrast
      v = Math.round((v + thr) / step) * step;
      d[i + k] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  g.putImageData(data, 0, 0);
  return cv;
}

// Pixelated photo sized exactly w x h. fit 'cover' crops, 'contain' expects w/h to match the aspect.
export function pixelPhoto(entry, src, w, h, fit = 'cover') {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = `p|${src}|${w}x${h}|${fit}`;
  if (processed.has(key)) return processed.get(key);
  const img = entry.img;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  let sx = 0, sy = 0, sw = iw, sh = ih;
  if (fit === 'cover') {
    const s = Math.max(w / iw, h / ih);
    sw = w / s; sh = h / s; sx = (iw - sw) / 2; sy = (ih - sh) / 2;
  }
  const cv = downscale(img, sx, sy, sw, sh, w, h);
  return remember(key, retroize(cv, w * h < 400 ? 6 : 8));
}

// ---------------------------------------------------------------- placeholders

const SKIES = [
  ['#2a2f5a', '#4a3a7a', '#8a4a7a', '#d9705a', '#f0a050'], // sunset
  ['#3a7ac0', '#5a9ad8', '#7cb6e6', '#a6d2f0', '#d4ebf8'], // day
  ['#10142a', '#1c2448', '#2a3466', '#3a4a80', '#5a6aa0'], // night
  ['#5a3a6a', '#8a5a8a', '#c07a8a', '#e8a88a', '#f6d0a0'], // dawn
];

function landscape(g, w, h, seed) {
  const r = rng(seed);
  const sky = SKIES[seed % SKIES.length];
  const horizon = Math.round(h * 0.62);
  // dithered sky bands
  for (let y = 0; y < horizon; y++) {
    const f = (y / horizon) * (sky.length - 1);
    const i = Math.floor(f), frac = f - i;
    for (let x = 0; x < w; x++) {
      const thr = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      g.fillStyle = sky[Math.min(sky.length - 1, i + (frac > thr ? 1 : 0))];
      g.fillRect(x, y, 1, 1);
    }
  }
  // sun / moon
  const night = seed % SKIES.length === 2;
  const sr = Math.max(2, Math.round(h * 0.09));
  disc(g, Math.round(w * (0.2 + r() * 0.6)), Math.round(horizon * 0.45), sr, sr, night ? '#e8eef8' : '#fff2b0');
  if (night) for (let i = 0; i < w * h / 120; i++) { g.fillStyle = '#ffffff'; g.fillRect((r() * w) | 0, (r() * horizon * 0.8) | 0, 1, 1); }
  // two mountain ridges: sums of seeded sine waves, far ridge taller + lighter, with snow caps
  const ridges = [[0.34, night ? '#1a1a34' : '#6a5a8a', '#e8e0f0'], [0.2, night ? '#10101e' : '#3a2a4a', null]];
  ridges.forEach(([amp, col, snow]) => {
    const waves = [0, 1, 2].map(() => ({ f: (1 + r() * 3) * Math.PI * 2 / w, p: r() * 6.28, a: 0.4 + r() * 0.6 }));
    const norm = waves.reduce((s, wv) => s + wv.a, 0);
    let peak = horizon;
    const ys = [];
    for (let x = 0; x < w; x++) {
      const v = waves.reduce((s, wv) => s + wv.a * Math.sin(x * wv.f + wv.p), 0) / norm; // -1..1
      const y = Math.round(horizon - h * amp * (0.55 + 0.45 * v));
      ys.push(y); peak = Math.min(peak, y);
      g.fillStyle = col;
      g.fillRect(x, y, 1, horizon - y + 1);
    }
    if (snow && !night) ys.forEach((y, x) => { if (y < peak + h * 0.06) { g.fillStyle = snow; g.fillRect(x, y, 1, Math.max(1, Math.round(h * 0.02))); } });
  });
  // ground + lake glint
  rect(g, 0, horizon, w, h - horizon, night ? '#0c1a14' : '#2f5d3a');
  for (let x = 0; x < w; x++) if (r() < 0.3) { g.fillStyle = night ? '#16281e' : '#3e7a4a'; g.fillRect(x, horizon + ((r() * (h - horizon)) | 0), 1, 1); }
}

// Generated placeholder art. `hint` (e.g. the expected file path) is printed small underneath.
export function placeholderPhoto(w, h, seed, title = 'PHOTO COMING SOON', hint = '') {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = `ph|${w}x${h}|${seed}|${title}|${hint}`;
  if (processed.has(key)) return processed.get(key);
  const cv = makeCanvas(w, h);
  const g = cv.getContext('2d');
  landscape(g, w, h, seed);
  if (w >= 60 && h >= 40) {
    const lines = wrapBody(title, w - 16);
    const bh = lines.length * BODY_LINE + 8 + (hint ? 8 : 0);
    const by = Math.round(h / 2 - bh / 2);
    g.fillStyle = 'rgba(13,10,18,0.72)';
    g.fillRect(0, by, w, bh);
    rect(g, 0, by, w, 1, '#f0b429');
    rect(g, 0, by + bh - 1, w, 1, '#f0b429');
    lines.forEach((l, i) => drawBodyCentered(g, l, w / 2, by + 5 + i * BODY_LINE, '#f0e6c8'));
    if (hint) {
      let s = hint.toUpperCase();
      while (s.length > 4 && textWidth(s) > w - 8) s = '...' + s.slice(4);
      drawTextCentered(g, s, w / 2, by + bh - 9, '#c9b074');
    }
  }
  return remember(key, cv);
}

// ---------------------------------------------------------------- certificate (diploma)

// A generated parchment certificate: { heading, title, name, text, details: [lines], date }.
export function certificate(w, h, info, seed = 3) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const key = `cert|${w}x${h}|${JSON.stringify(info)}`;
  if (processed.has(key)) return processed.get(key);
  const cv = makeCanvas(w, h);
  const g = cv.getContext('2d');
  const r = rng(seed);
  // parchment with speckles + darker edges
  rect(g, 0, 0, w, h, '#efe2bd');
  for (let i = 0; i < w * h / 18; i++) { g.fillStyle = r() < 0.5 ? '#e6d6ac' : '#f6ecd0'; g.fillRect((r() * w) | 0, (r() * h) | 0, 1, 1); }
  rect(g, 0, 0, w, 2, '#d8c494'); rect(g, 0, h - 2, w, 2, '#d8c494');
  rect(g, 0, 0, 2, h, '#d8c494'); rect(g, w - 2, 0, 2, h, '#d8c494');
  // ornamental double border
  rect(g, 4, 4, w - 8, 1, '#8a6a2a'); rect(g, 4, h - 5, w - 8, 1, '#8a6a2a');
  rect(g, 4, 4, 1, h - 8, '#8a6a2a'); rect(g, w - 5, 4, 1, h - 8, '#8a6a2a');
  rect(g, 6, 6, w - 12, 1, '#b8862a'); rect(g, 6, h - 7, w - 12, 1, '#b8862a');
  rect(g, 6, 6, 1, h - 12, '#b8862a'); rect(g, w - 7, 6, 1, h - 12, '#b8862a');
  for (const [cx, cy] of [[6, 6], [w - 7, 6], [6, h - 7], [w - 7, h - 7]]) rect(g, cx - 1, cy - 1, 3, 3, '#8a6a2a');

  const ink = '#2a1a08', red = '#6b1a10';
  let y = 12;
  const big = w >= 150 ? 2 : 1;
  const heading = info.heading || 'University';
  if (bodyWidth(heading, big) < w - 20) { drawBodyCentered(g, heading, w / 2, y, red, big); y += 9 * big + 4; }
  else { drawBodyCentered(g, heading, w / 2, y, red); y += 12; }
  const lines = [];
  if (info.text) lines.push(...wrapBody(info.text, w - 24));
  if (info.name) lines.push('', info.name);
  if (info.title) lines.push(...wrapBody(info.title, w - 24));
  if (info.details && info.details.length) { lines.push(''); for (const d of info.details) lines.push(...wrapBody(String(d), w - 24)); }
  for (const l of lines) {
    if (y > h - 26) break;
    drawBodyCentered(g, l, w / 2, y, l === info.name ? red : ink);
    y += BODY_LINE;
  }
  // seal + signature + date
  const sy = h - 18;
  disc(g, w - 26, sy, 7, 7, '#a8262a');
  disc(g, w - 26, sy, 5, 5, '#c83a3a');
  rect(g, w - 29, sy + 6, 2, 6, '#a8262a'); rect(g, w - 24, sy + 6, 2, 6, '#a8262a');
  for (let i = 0; i < 26; i++) { g.fillStyle = ink; g.fillRect(14 + i, sy + Math.round(Math.sin(i * 0.9) * 2), 1, 1); }
  rect(g, 12, sy + 4, 34, 1, '#8a6a2a');
  if (info.date) drawTextCentered(g, String(info.date).toUpperCase(), w / 2, sy + 1, ink);
  return remember(key, cv);
}

// Tiny thumbnail for the in-room frame. Falls back to a mini landscape.
export function thumbnail(entry, src, w, h, seed) {
  if (entry && entry.status === 'ok') return pixelPhoto(entry, src, w, h, 'cover');
  return placeholderPhoto(w, h, seed, '', '');
}

// Aspect ratio (w/h) of a loaded photo, or a default.
export function photoAspect(entry, fallback = 4 / 3) {
  return entry && entry.status === 'ok' && entry.img.naturalHeight ? entry.img.naturalWidth / entry.img.naturalHeight : fallback;
}
