// tv.js - CRT televisions that play real videos inside the pixel world.
//
// The <video> element is created only when you first press E at a TV (preload="metadata",
// so nothing is downloaded just by entering a room). Every frame the current video frame is
// drawn into the TV's screen rectangle *at the game canvas resolution* - so it is pixelated
// by the camera zoom - with scanlines, rounded CRT corners, a blocky ambient fill behind
// portrait videos and a coloured glow on the floor. Loading / errors show static noise.
//
// Watch mode (E at a TV): camera zooms into the set, E/Space play-pause, <-/-> seek,
// M mute, ESC (or B on touch) steps back and pauses.

import { rect, line, makeCanvas, clamp } from './draw.js';
import { drawText, textWidth, drawBody, bodyWidth } from './font.js';

const OUT = '#1a1018';

// ---------------------------------------------------------------- sprite
let tvCanvas = null;
export const TV_SPRITE = {
  w: 32, h: 40,
  body: { y: 6, h: 24 },
  screen: { x: 4, y: 10, w: 20, h: 15 },
  canvas() { return tvCanvas || (tvCanvas = buildTV()); },
};

function buildTV() {
  const c = makeCanvas(32, 40);
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(1, 38, 30, 2);
  // rabbit-ear antenna
  line(g, 14, 5, 8, 0, '#8c939e'); line(g, 17, 5, 23, 0, '#8c939e');
  rect(g, 7, 0, 2, 1, '#c9ced8'); rect(g, 23, 0, 2, 1, '#c9ced8');
  rect(g, 12, 4, 8, 2, '#24242a'); rect(g, 13, 3, 6, 1, '#3a3a44');
  // wood-veneer body
  rect(g, 0, 6, 32, 24, OUT);
  rect(g, 1, 7, 30, 22, '#6e4524');
  rect(g, 1, 7, 30, 1, '#a8743f');
  for (const y of [12, 17, 23]) { rect(g, 26, y, 5, 1, '#5e3c20'); rect(g, 1, y + 2, 1, 1, '#5e3c20'); }
  rect(g, 1, 28, 30, 1, '#4a2c1a');
  // bezel + dark "off" glass with a reflection
  rect(g, 2, 8, 24, 19, '#24242a');
  rect(g, 3, 9, 22, 17, '#3a3a44');
  rect(g, 4, 10, 20, 15, '#1f2b2a');
  for (const [x, y] of [[4, 10], [23, 10], [4, 24], [23, 24]]) rect(g, x, y, 1, 1, '#3a3a44');
  line(g, 6, 14, 10, 10, '#34504c'); line(g, 7, 14, 11, 10, '#2c423f');
  rect(g, 5, 11, 1, 1, '#4d6a66');
  // control panel: two knobs + speaker grille
  rect(g, 26, 9, 4, 18, '#5e3c20');
  rect(g, 27, 11, 3, 3, '#c9ced8'); rect(g, 28, 12, 1, 1, '#5b606b'); rect(g, 27, 11, 3, 1, '#ffffff');
  rect(g, 27, 15, 3, 3, '#c9ced8'); rect(g, 28, 16, 1, 1, '#5b606b'); rect(g, 27, 15, 3, 1, '#ffffff');
  for (let y = 20; y < 26; y += 2) rect(g, 26, y, 4, 1, '#3a2314');
  // low cabinet
  rect(g, 0, 30, 32, 8, OUT);
  rect(g, 1, 30, 30, 2, '#a8743f');
  rect(g, 1, 32, 30, 5, '#8a5a34');
  rect(g, 15, 32, 1, 5, '#5e3c20');
  rect(g, 12, 34, 2, 1, '#d9a62e'); rect(g, 18, 34, 2, 1, '#d9a62e');
  rect(g, 1, 37, 3, 2, '#3a2314'); rect(g, 28, 37, 3, 2, '#3a2314');
  return c;
}

// ---------------------------------------------------------------- video lifecycle
let mediaBox = null;
function box() {
  if (!mediaBox) {
    mediaBox = document.createElement('div');
    mediaBox.id = 'tv-media';
    mediaBox.setAttribute('aria-hidden', 'true');
    document.body.appendChild(mediaBox);
  }
  return mediaBox;
}

export function ensureVideo(p, muted) {
  const tv = p.tv;
  if (tv.video) return tv.video;
  tv.failed = false;
  const v = document.createElement('video');
  v.preload = 'metadata';
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.muted = !!muted;
  v.addEventListener('error', () => { tv.failed = true; });
  if (p.src) v.src = p.src; else tv.failed = true;
  box().appendChild(v);
  tv.video = v;
  return v;
}

export function playVideo(p, muted) {
  const v = ensureVideo(p, muted);
  if (p.tv.failed) return;
  if (v.ended) v.currentTime = 0;
  v.muted = !!muted;
  const pr = v.play();
  if (pr && pr.catch) pr.catch((err) => {
    // autoplay with sound refused (should not happen after a key press) -> retry muted
    if (err && err.name === 'NotAllowedError' && !v.muted) { v.muted = true; p.tv.forcedMute = true; v.play().catch(() => {}); }
  });
}

// Flip to another channel: drop the current video, show a burst of static, start the next.
export function setChannel(p, i) {
  const n = p.channels.length;
  p.channel = ((i % n) + n) % n;
  const c = p.channels[p.channel];
  p.src = c.src; p.title = c.title; p.caption = c.caption;
  const tv = p.tv;
  const v = tv.video;
  if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* ignore */ } v.remove(); }
  tv.video = null;
  tv.failed = false;
  tv.staticUntil = performance.now() + 450;
}

export function pauseVideo(p) {
  const v = p.tv && p.tv.video;
  if (v && !v.paused) v.pause();
}

// Stop + free the network connection (used when leaving a room).
export function releaseVideo(p) {
  const v = p.tv && p.tv.video;
  if (!v) return;
  try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* ignore */ }
  v.remove();
  p.tv.video = null;
  p.tv.power = 0;
  p.tv.on = false;
}

export function tvState(p) {
  const tv = p.tv;
  if (!tv.on && tv.power <= 0) return 'off';
  if (tv.staticUntil && performance.now() < tv.staticUntil) return 'loading';
  const v = tv.video;
  if (tv.failed || !v || (v.error && v.error.code)) return 'error';
  if (v.readyState < 2) return 'loading';
  if (v.ended) return 'ended';
  if (v.paused) return 'paused';
  return 'playing';
}

// ---------------------------------------------------------------- screen rendering
let noise = null;
function noiseCanvas() {
  if (noise) return noise;
  noise = makeCanvas(96, 96);
  const g = noise.getContext('2d');
  const img = g.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 20 + Math.random() * 60 : 120 + Math.random() * 135;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return noise;
}

function drawNoise(ctx, x, y, w, h) {
  const n = noiseCanvas();
  const ox = (Math.random() * 64) | 0, oy = (Math.random() * 64) | 0;
  for (let yy = 0; yy < h; yy += 32) for (let xx = 0; xx < w; xx += 32) {
    const cw = Math.min(32, w - xx), ch = Math.min(32, h - yy);
    ctx.drawImage(n, ox, oy, cw, ch, x + xx, y + yy, cw, ch);
  }
}

const bufs = new Map();
function buf(name, w, h) {
  let b = bufs.get(name);
  if (!b) { b = makeCanvas(w, h); bufs.set(name, b); }
  if (b.width !== w || b.height !== h) { b.width = w; b.height = h; }
  return b;
}

// average colour of the picture, sampled a few times a second, tints the floor glow
function sampleGlow(p, v, now) {
  if (now - (p.tv.sampled || 0) < 250) return;
  p.tv.sampled = now;
  try {
    const s = buf('sample', 1, 1);
    const g = s.getContext('2d', { willReadFrequently: true });
    g.drawImage(v, 0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    p.tv.glow = [d[0], d[1], d[2]];
  } catch { /* ignore */ }
}

// Draw the video picture into a canvas-space rect (sw x sh real canvas pixels).
function renderPicture(v, sw, sh, scan) {
  const b = buf('pic', sw, sh);
  const g = b.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  const vw = v.videoWidth || 4, vh = v.videoHeight || 3;
  // blocky ambient fill (for portrait phone videos on a 4:3 screen)
  const tiny = buf('tiny', 6, 5);
  tiny.getContext('2d').drawImage(v, 0, 0, 6, 5);
  g.imageSmoothingEnabled = false;
  g.drawImage(tiny, 0, 0, sw, sh);
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(0, 0, sw, sh);
  // the picture itself, letterboxed to fit
  g.imageSmoothingEnabled = true;
  const s = Math.min(sw / vw, sh / vh);
  const dw = Math.round(vw * s), dh = Math.round(vh * s);
  g.drawImage(v, Math.round((sw - dw) / 2), Math.round((sh - dh) / 2), dw, dh);
  if (scan) {
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 1; y < sh; y += 2) g.fillRect(0, y, sw, 1);
  }
  return b;
}

// Rounded CRT corners: mask with the bezel colour, radius grows with zoom.
function crtCorners(ctx, x, y, w, h, r, c) {
  ctx.fillStyle = c;
  for (let i = 0; i < r; i++) {
    const cut = Math.round(r - Math.sqrt(r * r - (r - i - 0.5) * (r - i - 0.5)));
    if (cut <= 0) continue;
    ctx.fillRect(x, y + i, cut, 1); ctx.fillRect(x + w - cut, y + i, cut, 1);
    ctx.fillRect(x, y + h - 1 - i, cut, 1); ctx.fillRect(x + w - cut, y + h - 1 - i, cut, 1);
  }
}

// Called from the prop's draw (world transform active).
export function drawTVScreen(ctx, p, t) {
  const tv = p.tv;
  // power LED
  rect(ctx, p.x * 16 + 28, p.top + 27, 1, 1, tv.on ? '#5fe07a' : '#6e1e22');
  if (tv.power <= 0) return;
  const m = ctx.getTransform();
  const sx = Math.round(m.a * p.screen.x + m.e), sy = Math.round(m.d * p.screen.y + m.f);
  const sw = Math.max(1, Math.round(p.screen.w * m.a)), sh = Math.max(1, Math.round(p.screen.h * m.d));
  const zoom = m.a;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const state = tvState(p);
  const v = tv.video;
  if (state === 'playing' || state === 'paused' || state === 'ended') {
    if (tv.hires) { rect(ctx, sx, sy, sw, sh, '#000'); }
    else ctx.drawImage(renderPicture(v, sw, sh, sh >= 24), sx, sy);
    sampleGlow(p, v, performance.now());
  } else {
    drawNoise(ctx, sx, sy, sw, sh);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = sy + 1; y < sy + sh; y += 2) ctx.fillRect(sx, y, sw, 1);
    if (sw >= 40) {
      const msg = state === 'error' ? 'NO SIGNAL' : 'TUNING...';
      const tw = textWidth(msg);
      const bx = Math.round(sx + sw / 2 - tw / 2 - 3), by = Math.round(sy + sh / 2 - 5);
      rect(ctx, bx, by, tw + 6, 9, '#0d0a12');
      drawText(ctx, msg, bx + 3, by + 2, state === 'error' ? '#ff6a5a' : '#f0e6c8');
    }
    p.tv.glow = [150, 150, 160];
  }
  // power on/off: classic CRT line expanding from the middle
  if (tv.power < 1) {
    const k = clamp(tv.power, 0, 1);
    const hh = Math.max(1, Math.round(sh * Math.max(0, (k - 0.25) / 0.75)));
    const ww = Math.round(sw * Math.min(1, k * 4));
    ctx.fillStyle = '#1f2b2a';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = k < 0.3 ? '#ffffff' : 'rgba(230,240,255,0.85)';
    ctx.fillRect(Math.round(sx + (sw - ww) / 2), Math.round(sy + (sh - hh) / 2), ww, hh);
  }
  // subtle glass glare + rounded corners
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(sx, sy, sw, Math.max(1, Math.round(sh / 3)));
  crtCorners(ctx, sx, sy, sw, sh, Math.max(1, Math.round(zoom * 1.2)), '#3a3a44');
  // pause / ended badges on the picture
  if (tv.power >= 1 && sw >= 40 && (state === 'paused' || state === 'ended')) {
    const s = Math.max(1, Math.floor(sh / 40));
    const bx = sx + 4 * s, by = sy + 4 * s;
    if (state === 'paused') { rect(ctx, bx, by, 2 * s, 7 * s, '#f0e6c8'); rect(ctx, bx + 4 * s, by, 2 * s, 7 * s, '#f0e6c8'); }
    else drawText(ctx, 'REPLAY: E', bx, by, '#f0e6c8');
  }
  ctx.restore();
}

// Coloured light spilling onto the floor in front of a running TV.
export function drawTVGlow(ctx, p, t) {
  const tv = p.tv;
  if (tv.power <= 0) return;
  const [r, g, b] = tv.glow;
  const fl = 0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 7);
  const a = 0.13 * tv.power * fl;
  const cx = p.x * 16 + 14, cy = (p.y + 1) * 16 + 7;
  ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
  for (let i = 0; i < 3; i++) {
    const rx = 26 - i * 7, ry = 9 - i * 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- watch mode

const fmtTime = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '-:--');

export function createTVMode(game, p) {
  const { audio, camera } = game;
  const tv = p.tv;
  let closing = false;
  let lastState = '';

  // stop every other TV in the room: only the one you stand at may play
  for (const o of game.scene.props) if (o !== p && o.kind === 'tv') pauseVideo(o);

  const wasOn = tv.on;
  tv.on = true;
  if (!wasOn) { tv.power = 0; audio.tvOn(); }
  const fitZoom = () => Math.max(2, Math.floor(Math.min((game.view.w - 8) / 34, (game.view.h - 24) / 26)));
  const focus = () => {
    const z = fitZoom();
    camera.focus({ x: p.center.x, y: p.center.y + 8 / z }, z);
  };
  focus();
  playVideo(p, audio.muted);
  game.announce(`${p.title}. ${p.caption || ''} Press E to play or pause, Escape to step back.`);

  const mode = {
    name: 'tv',
    prop: p,
    update(dt) {
      if (tv.power < 1) tv.power = Math.min(1, tv.power + dt * 3.2);
      if (!closing) focus();
      const st = tvState(p);
      if (st !== lastState) { lastState = st; }
      tv.hires = !closing && p.sharp && camera.k > 0.98 && (st === 'playing' || st === 'paused' || st === 'ended');
    },
    action() {
      const v = tv.video;
      if (!v || tv.failed) { audio.blip(); return; }
      if (v.paused || v.ended) { playVideo(p, audio.muted); audio.blip(); }
      else { v.pause(); audio.blip(); }
    },
    dir(d) {
      if ((d === 'up' || d === 'down') && p.channels.length > 1) {
        setChannel(p, p.channel + (d === 'up' ? 1 : -1));
        audio.blip();
        // after the static burst, start the new video
        setTimeout(() => { if (!closing && tv.on) playVideo(p, audio.muted); }, 450);
        game.announce(`Channel ${p.channel + 1} of ${p.channels.length}: ${p.title}`);
        return;
      }
      const v = tv.video;
      if (!v || !Number.isFinite(v.duration)) return;
      if (d === 'left') v.currentTime = Math.max(0, v.currentTime - 3);
      if (d === 'right') v.currentTime = Math.min(v.duration - 0.05, v.currentTime + 3);
      audio.blip();
    },
    back() {
      if (closing) return;
      closing = true;
      tv.hires = false;
      pauseVideo(p);
      camera.unfocus();
      audio.close();
      game.closeMode(mode);
    },
    // overlay UI drawn in canvas space
    draw(ctx, view) {
      const k = camera.k;
      if (k < 0.6 || closing) return;
      const st = tvState(p);
      const v = tv.video;
      const W = view.w, H = view.h;
      const barH = 15;
      const y = H - barH;
      ctx.globalAlpha = Math.min(1, (k - 0.6) / 0.3);
      rect(ctx, 0, y, W, barH, 'rgba(13,10,18,0.88)');
      rect(ctx, 0, y, W, 1, '#f0b429');
      // progress
      const dur = v && Number.isFinite(v.duration) ? v.duration : 0;
      const cur = v ? v.currentTime : 0;
      if (dur > 0) rect(ctx, 0, y, Math.round(W * clamp(cur / dur, 0, 1)), 1, '#fff2b0');
      // play / pause icon
      const ix = 5, iy = y + 4;
      if (st === 'playing') { rect(ctx, ix, iy, 2, 7, '#f0e6c8'); rect(ctx, ix + 4, iy, 2, 7, '#f0e6c8'); }
      else for (let i = 0; i < 4; i++) rect(ctx, ix + i, iy + i, 1, 7 - i * 2, '#f0e6c8');
      // title + time
      const time = `${fmtTime(cur)} / ${fmtTime(dur)}`;
      const right = W - textWidth(time) - 22;
      const multi = p.channels.length > 1;
      let title = (multi ? `CH ${p.channel + 1}/${p.channels.length}  ` : '') + p.title;
      while (title.length > 3 && bodyWidth(title) > right - 18) title = title.slice(0, -2).trimEnd() + '.';
      drawBody(ctx, title, 15, y + 4, '#f0e6c8');
      drawText(ctx, time, right, y + 6, '#c9b074');
      // speaker icon (crossed out when muted)
      const sx = W - 15, sy = y + 4;
      rect(ctx, sx, sy + 2, 2, 3, '#f0e6c8'); rect(ctx, sx + 2, sy + 1, 1, 5, '#f0e6c8'); rect(ctx, sx + 3, sy, 1, 7, '#f0e6c8');
      if (audio.muted || (v && v.muted)) { line(ctx, sx + 5, sy + 1, sx + 9, sy + 5, '#ff6a5a'); line(ctx, sx + 9, sy + 1, sx + 5, sy + 5, '#ff6a5a'); }
      else { rect(ctx, sx + 5, sy + 2, 1, 3, '#f0e6c8'); rect(ctx, sx + 7, sy + 1, 1, 5, '#f0e6c8'); }
      // caption + controls hint at the top
      const multi2 = p.channels.length > 1;
      const hint = game.touch
        ? (multi2 ? 'A PLAY  ^ v CHANNEL  < > SEEK  B BACK' : 'A PLAY/PAUSE  < > SEEK  B BACK')
        : (multi2 ? 'E PLAY  UP/DOWN CHANNEL  < > SEEK  ESC BACK' : 'E PLAY/PAUSE  < > SEEK  M SOUND  ESC BACK');
      const hw = textWidth(hint) + 6;
      rect(ctx, Math.round(W / 2 - hw / 2), 2, hw, 9, 'rgba(13,10,18,0.75)');
      drawText(ctx, hint, Math.round(W / 2 - hw / 2) + 3, 4, '#c9b074');
      if (p.caption) {
        const cw = bodyWidth(p.caption);
        if (cw < W - 10) {
          rect(ctx, Math.round(W / 2 - cw / 2) - 4, y - 13, cw + 8, 12, 'rgba(13,10,18,0.75)');
          drawBody(ctx, p.caption, Math.round(W / 2 - cw / 2), y - 11, '#f0e6c8');
        }
      }
      ctx.globalAlpha = 1;
    },
    // crisp video on the hi-res layer (only for "sharp": true TVs)
    hires(h, toCss) {
      if (!tv.hires || !tv.video) return false;
      const t = camera.transform();
      const v = tv.video;
      const r = toCss(t.z * p.screen.x + t.tx, t.z * p.screen.y + t.ty, t.z * p.screen.w, t.z * p.screen.h);
      const s = Math.min(r.w / (v.videoWidth || 4), r.h / (v.videoHeight || 3));
      const dw = (v.videoWidth || 4) * s, dh = (v.videoHeight || 3) * s;
      h.fillStyle = '#000';
      h.fillRect(r.x, r.y, r.w, r.h);
      h.drawImage(v, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
      return true;
    },
  };
  return mode;
}
