// examine.js - "look closer" view for photos and diplomas, drawn inside the game canvas.
// The camera leans in toward the frame on the wall/easel, the room dims, and a big pixel-art
// frame pops up with the photo (retro-pixelated by default, crisp with "sharp": true) and a
// museum-style caption card. <- / -> browse the other photos in the room. E / ESC steps back.

import { rect, clamp, easeOut } from './draw.js';
import { drawBodyCentered, bodyWidth, drawText, drawTextCentered, textWidth, wrapBody, BODY_LINE } from './font.js';
import { pixelPhoto, placeholderPhoto, certificate, photoAspect } from './pixelimg.js';
import { FRAMES } from './props.js';

const FRAME_T = 6; // frame thickness in px
const MAT = 3;     // cream mat between frame and photo

// big bevelled frame with corner studs
function bigFrame(ctx, x, y, w, h, style) {
  const [dk, mid, hi, lo] = FRAMES[style] || FRAMES.wood;
  rect(ctx, x, y, w, h, dk);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, mid);
  rect(ctx, x + 1, y + 1, w - 2, 2, hi);
  rect(ctx, x + 1, y + 1, 2, h - 2, hi);
  rect(ctx, x + 1, y + h - 3, w - 2, 2, lo);
  rect(ctx, x + w - 3, y + 1, 2, h - 2, lo);
  rect(ctx, x + FRAME_T - 1, y + FRAME_T - 1, w - 2 * FRAME_T + 2, h - 2 * FRAME_T + 2, dk);
  for (const [cx, cy] of [[x + 2, y + 2], [x + w - 4, y + 2], [x + 2, y + h - 4], [x + w - 4, y + h - 4]]) rect(ctx, cx, cy, 2, 2, hi);
}

export function createExamine(game, startProp) {
  const { audio, camera } = game;
  const list = game.scene.props.filter((p) => p.examinable);
  let idx = Math.max(0, list.indexOf(startProp));
  let open = 0, closing = false, slide = 0, slideDir = 0;
  let lastRect = null;
  const prop = () => list[idx];

  function focusCam() { camera.focus(prop().center, 2); }
  function announce() {
    const p = prop();
    game.announce(`${p.kind === 'diploma' ? (p.def.title || 'Diploma') : (p.caption || 'Photo')}${p.date ? ', ' + p.date : ''}. ${list.length > 1 ? 'Left and right arrows for more photos.' : ''}`);
  }
  focusCam();
  announce();
  audio.open();

  // the picture for the current prop at exactly w x h (or null when drawn on the hi-res layer)
  function picture(p, w, h) {
    if (p.kind === 'diploma' && !p.src) return certificate(w, h, { heading: p.def.heading, title: p.def.title, name: p.def.name, text: p.def.text, details: p.def.details, date: p.def.date || p.date }, p.seed);
    const e = p.entry;
    if (e.status === 'ok') return p.sharp ? null : pixelPhoto(e, p.src, w, h, 'contain');
    const file = p.def.src ? p.src.replace('/game/', '') : `media/${p.room.id}/`;
    const hint = e.status === 'loading' ? 'loading...' : p.def.src ? `missing: ${file}` : `add a file in ${file}`;
    return placeholderPhoto(w, h, p.seed % 4, e.status === 'loading' ? 'LOADING...' : 'PHOTO COMING SOON', hint);
  }

  const mode = {
    name: 'examine',
    get prop() { return prop(); },
    update(dt) {
      if (closing) { open -= dt * 6; if (open <= 0) game.closeMode(mode); }
      else open = Math.min(1, open + dt * 4.5);
      if (slide > 0) slide = Math.max(0, slide - dt * 6);
    },
    action() { mode.back(); },
    back() {
      if (closing) return;
      closing = true;
      camera.unfocus();
      audio.close();
    },
    dir(d) {
      if (closing || list.length < 2 || (d !== 'left' && d !== 'right')) return;
      idx = (idx + (d === 'right' ? 1 : -1) + list.length) % list.length;
      slide = 1; slideDir = d === 'right' ? 1 : -1;
      focusCam();
      announce();
      audio.blip();
    },
    draw(ctx, view) {
      const p = prop();
      const W = view.w, H = view.h;
      const k = easeOut(clamp(open, 0, 1));
      // dim the room
      ctx.fillStyle = `rgba(8,6,12,${(0.72 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      if (k <= 0.02) { lastRect = null; return; }

      // caption lines decide how much room the photo gets
      const capText = p.kind === 'diploma' ? (p.caption || p.def.title || '') : p.caption;
      const capW = Math.min(W - 40, 240);
      const capLines = capText ? wrapBody(capText, capW - 12).slice(0, 2) : [];
      const capH = capLines.length ? capLines.length * BODY_LINE + (p.date ? 9 : 0) + 8 : (p.date ? 14 : 0);
      const hintH = 10;
      const maxW = W - 2 * (FRAME_T + MAT) - 16;
      const maxH = H - 2 * (FRAME_T + MAT) - capH - hintH - 14;
      const aspect = p.kind === 'diploma' && !p.src ? 4 / 3 : photoAspect(p.entry);
      let pw = Math.min(maxW, Math.round(maxH * aspect));
      let ph = Math.round(pw / aspect);
      if (ph > maxH) { ph = maxH; pw = Math.round(ph * aspect); }
      pw = Math.max(16, pw); ph = Math.max(12, ph);
      const fw = pw + 2 * (FRAME_T + MAT), fh = ph + 2 * (FRAME_T + MAT);
      const blockH = fh + (capH ? capH + 4 : 0);
      let fx = Math.round((W - fw) / 2) + Math.round(slide * slideDir * 24);
      let fy = Math.round((H - hintH - blockH) / 2) + Math.round((1 - k) * 24);

      ctx.globalAlpha = k;
      // drop shadow, frame, mat, photo
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(fx + 4, fy + 4, fw, fh);
      bigFrame(ctx, fx, fy, fw, fh, p.frame);
      rect(ctx, fx + FRAME_T, fy + FRAME_T, fw - 2 * FRAME_T, fh - 2 * FRAME_T, '#efe6cf');
      rect(ctx, fx + FRAME_T, fy + FRAME_T, fw - 2 * FRAME_T, 1, '#d8ccb0');
      const px = fx + FRAME_T + MAT, py = fy + FRAME_T + MAT;
      const pic = picture(p, pw, ph);
      if (pic) ctx.drawImage(pic, px, py);
      else rect(ctx, px, py, pw, ph, '#000');
      lastRect = !pic && k >= 1 && slide === 0 ? { x: px, y: py, w: pw, h: ph } : null;

      // museum label
      if (capH) {
        const cw = Math.min(capW, Math.max(60, ...capLines.map((l) => bodyWidth(l) + 14), p.date ? textWidth(String(p.date)) + 14 : 0));
        const cx = Math.round((W - cw) / 2) + Math.round(slide * slideDir * 24), cy = fy + fh + 4;
        rect(ctx, cx, cy, cw, capH, '#1a1018');
        rect(ctx, cx + 1, cy + 1, cw - 2, capH - 2, '#fbf7ec');
        capLines.forEach((l, i) => drawBodyCentered(ctx, l, cx + cw / 2, cy + 4 + i * BODY_LINE, '#1a1018'));
        if (p.date) drawTextCentered(ctx, String(p.date), cx + cw / 2, cy + capH - 8, '#8a6a4a');
      }
      ctx.globalAlpha = 1;

      // controls hint
      const more = list.length > 1 ? `  < > MORE (${idx + 1}/${list.length})` : '';
      const hint = (game.touch ? 'A/B BACK' : 'E/ESC BACK') + more;
      const hw = textWidth(hint);
      drawText(ctx, hint, Math.round(W / 2 - hw / 2), H - 8, `rgba(201,176,116,${k.toFixed(2)})`);
    },
    // crisp photo for "sharp": true
    hires(h, toCss) {
      const p = prop();
      if (!lastRect || !p.sharp || p.entry.status !== 'ok') return false;
      const r = toCss(lastRect.x, lastRect.y, lastRect.w, lastRect.h);
      h.imageSmoothingEnabled = true;
      h.imageSmoothingQuality = 'high';
      h.drawImage(p.entry.img, r.x, r.y, r.w, r.h);
      return true;
    },
  };
  return mode;
}
