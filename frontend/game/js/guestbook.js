// guestbook.js - the Holy Grail visitors book (E at the grail niche at the end of the lobby).
//
// READ   The leather book flies up and its cover swings open. Page one is the title page, then
//        the guest book entries (GET /api/guestbook) flow across the pages in ink handwriting,
//        newest first, and the last page invites you to sign.
//          <- / ->  turn pages     E  sign the book     ESC  close
// WRITE  A form on the parchment: NAME and MESSAGE (max 100 words). You type straight into the book: invisible <input>s sit over
//        the fields (textfield.js), the game draws the text + caret. Tab / Enter / up / down move
//        between fields, Enter on SIGN sends, ESC goes back to reading.
// SEND   A quill scratches over the page while POST /api/guestbook runs, then a fanfare and your
//        entry appears on the first page. Errors (validation, offline server) show in the book.
//
// Safety: entries are plain text drawn with the pixel font (never HTML). Client-side limits
// mirror the backend (name <= 100 chars - the form allows 40, message <= 100 words), the send
// button is disabled while sending, and there is a cooldown between signatures.
// If the API is unreachable, sample entries are shown so the book still works locally.

import { rect, line, clamp, easeOut, easeInOut, makeCanvas, rng } from './draw.js';
import { drawBody, drawBodyCentered, drawText, drawTextCentered, textWidth, bodyWidth, wrapBody, drawScript, BODY_LINE } from './font.js';
import { OUT, boxFrame, tri, twinkle, inside } from './propkit.js';
import { getGuestbook, postGuestbook, wordCount, GUESTBOOK_LIMITS } from './api.js';
import { createTextField } from './textfield.js';
import { drawChalice } from './grail.js';

const NAME_MAX = 40;
const MSG_MAX_CHARS = 600;
const COOLDOWN_MS = 60 * 1000;
const COOLDOWN_KEY = 'tommy-hall-gb-last';
const TURN_T = 0.42, OPEN_T = 0.85;

const INK = '#2a1a3a', NAME_INK = '#7a1a10', FAINT = '#8a7a6a', GOLDC = '#c48a1a';
const PAGE = { base: '#f6efdc', edge: '#e2d6b8', shade: '#d8caa8', line: '#e8dcc0' };
const COVER = { dk: '#3a0a0e', mid: '#6e1a1e', hi: '#8e2a2a', gold: '#f0b429', goldDk: '#8a5a10' };

const SAMPLE = [
  { name: 'Sir Lancelot (sample)', message: 'Quested for the grail, found a visitors book instead. Ten out of ten, would quest again.', date: '2026-12-01' },
  { name: 'A wandering adventurer (sample)', message: 'Saw the max cape in the living room. Respect. Also, the gym has a treasure chest?!', date: '2026-11-20' },
  { name: 'Tommy (sample)', message: 'Welcome! These are placeholder entries - the real guest book shows up here when the server is online.', date: '2026-11-02' },
];

// ---------------------------------------------------------------- page layout
// Pages are arrays of draw ops; each page is rendered once into a cached canvas.
function layoutPages(entries, status, pw, ph) {
  const inner = pw - 16;
  const cap = ph - 22; // usable height per page
  const pages = [{ kind: 'title' }];
  if (status === 'loading') { pages.push({ kind: 'loading' }); return pages; }
  let cur = { kind: 'entries', ops: [] }, y = 0;
  const push = (op, h) => {
    if (y + h > cap && cur.ops.length) { pages.push(cur); cur = { kind: 'entries', ops: [] }; y = 0; }
    cur.ops.push({ ...op, y });
    y += h;
  };
  entries.forEach((e, i) => {
    const date = String(e.date || '').slice(0, 10);
    let name = e.name;
    const nameW = inner - (date ? textWidth(date) + 6 : 0);
    while (name.length > 2 && bodyWidth(name) + 3 > nameW) name = name.slice(0, -2) + '.';
    push({ t: 'name', s: name, date }, 11);
    for (const l of wrapBody(e.message || '...', inner - 4)) push({ t: 'msg', s: l }, BODY_LINE);
    if (i < entries.length - 1) push({ t: 'sep' }, 9);
  });
  if (!entries.length) push({ t: 'msg', s: 'No signatures yet. Be the first!' }, BODY_LINE);
  if (cur.ops.length) pages.push(cur);
  pages.push({ kind: 'cta' });
  return pages;
}

function paper(g, w, h, left, seed) {
  const r = rng(seed);
  rect(g, 0, 0, w, h, PAGE.base);
  for (let i = 0; i < (w * h) / 60; i++) rect(g, Math.floor(r() * w), Math.floor(r() * h), 1, 1, r() < 0.5 ? PAGE.line : '#fbf6e8');
  // shading toward the spine
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(120,90,40,${(0.16 - i * 0.025).toFixed(3)})`;
    g.fillRect(left ? w - 1 - i : i, 0, 1, h);
  }
  rect(g, 0, 0, w, 1, PAGE.edge); rect(g, 0, h - 1, w, 1, PAGE.shade);
}

function flourish(g, cx, y) {
  for (let i = -10; i <= 10; i++) rect(g, cx + i, y + Math.round(Math.sin(i * 0.6) * 1.2), 1, 1, GOLDC);
  rect(g, cx - 1, y - 1, 3, 3, NAME_INK);
}

function renderPage(page, idx, w, h, ctxInfo) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const left = idx % 2 === 0;
  paper(g, w, h, left, 1000 + idx);
  const x0 = 8, y0 = 8;
  if (page.kind === 'title') {
    rect(g, 4, 4, w - 8, h - 8, 'rgba(0,0,0,0)');
    for (const [a, b] of [[4, 4], [w - 6, 4], [4, h - 6], [w - 6, h - 6]]) rect(g, a, b, 2, 2, GOLDC);
    rect(g, 6, 5, w - 12, 1, GOLDC); rect(g, 6, h - 6, w - 12, 1, GOLDC);
    let y = Math.max(10, Math.round(h * 0.1));
    const big = bodyWidth('The Holy Grail', 2) <= w - 16 ? 2 : 1;
    drawBodyCentered(g, 'The Holy Grail', w / 2, y, NAME_INK, big);
    y += big === 2 ? 18 : 11;
    const sub = 'Visitors Book';
    drawScript(g, sub, Math.round(w / 2 - bodyWidth(sub) / 2), y, INK);
    y += 14;
    drawChalice(g, Math.round(w / 2), y);
    y += 20;
    const n = ctxInfo.count;
    const lines = ctxInfo.status === 'loading' ? ['Fetching the latest', 'signatures...']
      : ctxInfo.status === 'offline' ? ['The scribe is away:', 'showing sample entries.']
      : [`${n} brave ${n === 1 ? 'soul has' : 'souls have'}`, 'signed this book.'];
    for (const l of lines) { if (y > h - 24) break; drawBodyCentered(g, l, w / 2, y, ctxInfo.status === 'offline' ? '#8e2a2a' : INK); y += BODY_LINE; }
    const est = textWidth('EST. 2026 - SIGN AT THE BACK') <= w - 12 ? 'EST. 2026 - SIGN AT THE BACK' : 'EST. 2026';
    if (y < h - 18) drawTextCentered(g, est, w / 2, h - 14, FAINT);
  } else if (page.kind === 'loading') {
    drawBodyCentered(g, 'The ink is still', w / 2, h / 2 - 10, FAINT);
    drawBodyCentered(g, 'arriving...', w / 2, h / 2, FAINT);
  } else if (page.kind === 'cta') {
    let y = Math.round(h * 0.16);
    for (const l of wrapBody('Your turn, traveler. Add your name to the legend.', w - 20)) { drawBodyCentered(g, l, w / 2, y, INK); y += BODY_LINE; }
    // a quill in an ink pot
    const qx = Math.round(w / 2), qy = y + 8;
    rect(g, qx - 5, qy + 14, 10, 7, '#24242a'); rect(g, qx - 4, qy + 13, 8, 2, '#3c4048'); rect(g, qx - 3, qy + 15, 2, 2, '#5b606b');
    line(g, qx, qy + 14, qx + 9, qy - 4, '#1a1018');
    for (let i = 0; i < 9; i++) { rect(g, qx + 2 + i, qy + 8 - i * 1.4, 4 - Math.abs(4 - i) / 2, 1, '#fbf7ec'); rect(g, qx + 1 + i, qy + 9 - i * 1.4, 1, 1, '#c9ced8'); }
  } else {
    for (const op of page.ops) {
      const y = y0 + op.y;
      if (op.t === 'name') {
        drawScript(g, op.s, x0, y, NAME_INK);
        if (op.date) drawText(g, op.date, w - 8 - textWidth(op.date), y + 2, FAINT);
      } else if (op.t === 'msg') drawScript(g, op.s, x0 + 3, y, INK);
      else if (op.t === 'sep') flourish(g, Math.round(w / 2), y + 4);
    }
  }
  const pn = String(idx + 1);
  if (page.kind !== 'title') drawText(g, pn, left ? 6 : w - 6 - textWidth(pn), h - 8, FAINT);
  return c;
}

// The closed book's front cover (also used while it swings open).
function renderCover(w, h) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  rect(g, 0, 0, w, h, COVER.dk);
  rect(g, 1, 1, w - 2, h - 2, COVER.mid);
  for (let y = 3; y < h - 3; y += 3) for (let x = 3 + (y % 2); x < w - 3; x += 4) rect(g, x, y, 1, 1, COVER.hi);
  rect(g, 5, 5, w - 10, 1, COVER.gold); rect(g, 5, h - 6, w - 10, 1, COVER.gold);
  rect(g, 5, 5, 1, h - 10, COVER.gold); rect(g, w - 6, 5, 1, h - 10, COVER.gold);
  for (const [a, b] of [[3, 3], [w - 9, 3], [3, h - 9], [w - 9, h - 9]]) { rect(g, a, b, 6, 6, COVER.gold); rect(g, a + 1, b + 1, 4, 4, COVER.goldDk); }
  drawChalice(g, Math.round(w / 2), Math.round(h / 2 - 14));
  drawTextCentered(g, 'VISITORS', w / 2, Math.round(h / 2 + 8), COVER.gold);
  drawTextCentered(g, 'BOOK', w / 2, Math.round(h / 2 + 15), COVER.gold);
  return c;
}

// A page mid-turn: the image squeezed horizontally against the spine (gx), on the 'left' or
// 'right' of it, darkened by `shade`, with a highlight on its lifted outer edge.
function squeeze(ctx, img, gx, y, w, side, shade) {
  w = Math.round(w);
  if (w < 1) return;
  const x = side === 'right' ? gx : gx - w;
  ctx.drawImage(img, 0, 0, img.width, img.height, x, y, w, img.height);
  ctx.fillStyle = `rgba(60,40,20,${shade.toFixed(3)})`;
  ctx.fillRect(x, y, w, img.height);
  rect(ctx, side === 'right' ? x + w - 1 : x, y, 1, img.height, '#fffaf0');
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(side === 'right' ? x + w : x - 2, y + 2, 2, img.height - 2);
}

// ---------------------------------------------------------------- mode
export function createGuestbook(game, item) {
  const { audio, camera } = game;
  let phase = 'opening', pt = 0;
  let status = 'loading', entries = [], version = 0;
  let spread = 0, turn = null; // { dir, k, from }
  let pages = [], pageKey = '';
  const cache = new Map();
  let cover = null, coverKey = '';
  let hits = [];
  let field = 0;                 // 0 name, 1 message, 2 SIGN, 3 CANCEL
  let notice = null;             // { text, kind: 'error' | 'ok' | 'info', t }
  let shake = 0;
  let sendT = 0, sendResult = null, celebrate = 0;
  let geo = null;
  const sparks = [];

  // ---- data
  async function load() {
    status = 'loading'; version++;
    const res = await getGuestbook();
    if (res.ok) { status = 'live'; entries = res.entries; }
    else { status = 'offline'; entries = SAMPLE.slice(); }
    version++;
    game.announce(status === 'live'
      ? `The guest book has ${entries.length} signatures. Use left and right to turn pages, E to sign.`
      : 'The scribe is away: the guest book server could not be reached, showing sample entries. You can still try to sign.');
  }
  load();

  // ---- form fields (invisible inputs over the parchment)
  // keys the text fields handle themselves (stopPropagation: the game must not also see them)
  const onKey = (e) => {
    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey) || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setField(field + 1); }
    else if ((e.key === 'Tab' && e.shiftKey) || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setField(field - 1); }
  };
  const fields = [
    createTextField({ maxLength: NAME_MAX, label: 'Your name', onKey }),
    createTextField({ maxLength: MSG_MAX_CHARS, label: 'Your message, up to 100 words', onKey }),
  ];
  fields[1].el.setAttribute('enterkeyhint', 'done');
  fields.forEach((f, i) => f.el.addEventListener('focus', () => { if (phase === 'write') field = i; }));

  function setField(i) {
    field = clamp(i, 0, 3);
    if (field < 2) fields[field].focus();
    else fields.forEach((f) => f.blur());
    audio.blip();
  }

  camera.focus({ x: item.cx, y: 44 }, 2);
  audio.hum();

  // ---- helpers
  const pageCount = () => pages.length;
  const spreads = () => Math.max(1, Math.ceil(pageCount() / 2));
  function say(text, kind = 'info') { notice = { text, kind, t: 0 }; game.announce(text); }

  function turnTo(s) {
    s = clamp(s, 0, spreads() - 1);
    if (s === spread || turn) return;
    turn = { dir: s > spread ? 1 : -1, k: 0, from: spread, to: s };
    audio.page();
  }

  function startWrite() {
    if (phase !== 'read') return;
    phase = 'write'; notice = null;
    setField(fields[0].value ? 1 : 0);
    game.input.clear();
    game.announce('Sign the book. Your name and a message up to 100 words. Tab or Enter moves on, Escape goes back.');
  }
  function stopWrite() {
    fields.forEach((f) => f.hide());
    phase = 'read';
    game.input.clear();
  }

  function validate() {
    const name = fields[0].value.trim(), message = fields[1].value.trim();
    if (!name) return ['Every legend needs a name.', 0];
    if (name.length > Math.min(NAME_MAX, GUESTBOOK_LIMITS.name)) return ['That name is too long.', 0];
    if (!message) return ['Write a few words first.', 1];
    if (wordCount(message) > GUESTBOOK_LIMITS.words) return [`Too many words (${wordCount(message)}/100).`, 1];
    let last = 0;
    try { last = +localStorage.getItem(COOLDOWN_KEY) || 0; } catch { /* ignore */ }
    const wait = Math.ceil((last + COOLDOWN_MS - Date.now()) / 1000);
    if (wait > 0) return [`The ink is still drying - try again in ${wait}s.`, 2];
    return [null, { name, message }];
  }

  async function send() {
    if (phase !== 'write') return;
    const [err, data] = validate();
    if (err) { say(err, 'error'); audio.error(); shake = 0.35; if (typeof data === 'number' && data < 2) setField(data); return; }
    fields.forEach((f) => f.blur());
    phase = 'sending'; sendT = 0; sendResult = null; notice = null;
    game.announce('Signing...');
    const res = await postGuestbook(data);
    sendResult = { res, data };
  }

  function finishSend() {
    const { res, data } = sendResult;
    sendResult = null;
    if (res.ok) {
      try { localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch { /* ignore */ }
      if (status !== 'live') { status = 'live'; entries = []; }
      entries.unshift({ name: data.name, message: data.message, date: new Date().toISOString().slice(0, 10) });
      version++;
      fields[1].clear();
      fields.forEach((f) => f.hide());
      phase = 'sent'; celebrate = 0;
      audio.fanfare();
      say('Your name is now part of the legend!', 'ok');
      for (let i = 0; i < 40; i++) sparks.push({ x: Math.random(), y: Math.random() * 0.6 + 0.2, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 50, t: 0, life: 0.8 + Math.random() * 0.8 });
      spread = 0;
      // refresh in the background so the book matches the server
      getGuestbook().then((r) => { if (r.ok && r.entries.length) { entries = r.entries; version++; } });
    } else {
      phase = 'write';
      audio.error();
      shake = 0.35;
      if (res.offline) say("The raven couldn't reach the castle (server offline). Try again later.", 'error');
      else if (res.status === 422) say(res.detail || 'The scribe rejected that entry.', 'error');
      else if (res.status === 429) say('Too many signatures right now - try again in a bit.', 'error');
      else say(`Something went wrong (${res.status || 'network'}). Try again later.`, 'error');
      setField(1);
    }
  }

  const mode = {
    name: 'guestbook',
    get phase() { return phase; },
    get status() { return status; },
    get spread() { return spread; },
    get spreadCount() { return spreads(); },
    get entries() { return entries; },
    get field() { return field; },
    get notice() { return notice && notice.text; },
    get typing() { return phase === 'write' && field < 2 && fields[field].focused; },
    fields,
    update(dt) {
      pt += dt;
      if (notice) notice.t += dt;
      if (shake > 0) shake = Math.max(0, shake - dt);
      for (const s of sparks) { s.t += dt; s.vy += 60 * dt; }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t > sparks[i].life) sparks.splice(i, 1);
      if (phase === 'opening' && pt >= OPEN_T) { phase = 'read'; audio.sparkle(); }
      if (phase === 'closing' && pt >= 0.3) { game.closeMode(mode); return; }
      if (turn) { turn.k += dt / TURN_T; if (turn.k >= 1) { spread = turn.to; turn = null; } }
      if (phase === 'sending') {
        sendT += dt;
        if (Math.floor(sendT * 7) !== Math.floor((sendT - dt) * 7)) audio.quill();
        if (sendResult && sendT > 1.3) finishSend();
      }
      if (phase === 'sent') { celebrate += dt; if (celebrate > 2.2) { phase = 'read'; } }
    },
    action() {
      if (phase === 'opening') { pt = OPEN_T; return; }
      if (phase === 'sent') { phase = 'read'; return; }
      if (phase === 'read') { if (!turn) startWrite(); return; }
      if (phase === 'write') {
        if (field === 2) send();
        else if (field === 3) { audio.close(); stopWrite(); }
        else setField(field); // (touch: A focuses the field, which brings up the keyboard)
      }
    },
    dir(d) {
      if (phase === 'read') {
        if (d === 'right') turnTo(spread + 1);
        if (d === 'left') turnTo(spread - 1);
        if (d === 'down' || d === 'up') { /* nothing */ }
      } else if (phase === 'write') {
        if (d === 'up') setField(field === 3 ? 1 : field - 1);
        if (d === 'down') setField(field === 2 ? 2 : field + 1);
        if (field >= 2 && (d === 'left' || d === 'right')) setField(field === 2 ? 3 : 2);
      }
    },
    back() {
      if (phase === 'write') { audio.close(); stopWrite(); return; }
      if (phase === 'sending') return; // let the raven fly
      if (phase === 'closing') return;
      phase = 'closing'; pt = 0;
      fields.forEach((f) => f.hide());
      camera.unfocus();
      audio.close();
    },
    click(x, y) {
      const h = inside(hits, x, y);
      if (h) { h.run(); return true; }
      return phase !== 'closing';
    },
    hover(x, y) { return !!inside(hits, x, y); },
    dispose() { fields.forEach((f) => f.dispose()); },
    draw(ctx, view) { draw(ctx, view); },
  };

  // ---------------------------------------------------------------- drawing
  function computeGeo(W, H) {
    const bw = Math.min(W - 16, 400) & ~1, bh = Math.min(H - 20, 214);
    const bx = Math.round((W - bw) / 2), by = Math.max(3, Math.round((H - 12 - bh) / 2));
    const m = 6; // cover margin
    const pw = Math.floor((bw - 2 * m) / 2), ph = bh - 2 * m - 3;
    return { bw, bh, bx, by, m, pw, ph, gx: bx + m + pw, py: by + m };
  }

  function pageImg(i) {
    const key = `${i}|${geo.pw}x${geo.ph}|${version}|${status}`;
    let c = cache.get(key);
    if (!c) {
      const p = pages[i] || { kind: 'blank', ops: [] };
      c = renderPage(p.kind === 'blank' ? { kind: 'entries', ops: [] } : p, i, geo.pw, geo.ph, { count: entries.length, status });
      cache.set(key, c);
      if (cache.size > 40) cache.delete(cache.keys().next().value);
    }
    return c;
  }

  function draw(ctx, view) {
    hits = [];
    const W = view.w, H = view.h;
    const fadeIn = phase === 'closing' ? 1 - clamp(pt / 0.3, 0, 1) : clamp(pt / 0.25, 0, 1);
    ctx.fillStyle = `rgba(8,6,12,${(0.74 * fadeIn).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    geo = computeGeo(W, H);
    const key = `${geo.pw}x${geo.ph}|${version}|${status}`;
    if (key !== pageKey) { pageKey = key; pages = layoutPages(entries, status, geo.pw, geo.ph); spread = Math.min(spread, spreads() - 1); }
    const { bw, bh, m, pw, gx, bx, by, py } = geo;
    ctx.globalAlpha = fadeIn;
    ctx.save();
    if (shake > 0) ctx.translate(Math.round(Math.sin(pt * 70) * 2), 0); // "no!" wobble on errors

    // opening: the closed book rises, then the cover swings open over to the left
    if (phase === 'opening') {
      const k = clamp(pt / OPEN_T, 0, 1);
      const rise = easeOut(clamp(k / 0.4, 0, 1));
      const dy = Math.round((1 - rise) * 40);
      if (coverKey !== `${pw}x${bh}`) { coverKey = `${pw}x${bh}`; cover = renderCover(pw + m, bh); }
      const ok = clamp((k - 0.4) / 0.6, 0, 1);
      if (ok > 0) drawOpenBook(ctx, bx, by + dy, true);
      const e = easeInOut(ok);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(gx + 4, by + dy + 4, Math.max(0, (pw + m) * (1 - 2 * e)), bh);
      if (e < 0.5) squeeze(ctx, cover, gx, by + dy, (pw + m) * (1 - 2 * e), 'right', 0.3 * e);
      else { // inside of the cover lands on the left
        const w2 = (pw + m) * (2 * e - 1);
        ctx.fillStyle = COVER.mid; ctx.fillRect(gx - w2, by + dy, w2, bh);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }

    drawOpenBook(ctx, bx, by, false);

    // page turn overlay
    if (turn) {
      const k = easeInOut(clamp(turn.k, 0, 1));
      const fromR = pageImg(turn.from * 2 + 1), toL = pageImg(turn.to * 2);
      const fromL = pageImg(turn.from * 2), toR = pageImg(turn.to * 2 + 1);
      if (turn.dir > 0) {
        if (k < 0.5) squeeze(ctx, fromR, gx, py, pw * (1 - 2 * k), 'right', 0.35 * k);
        else squeeze(ctx, toL, gx, py, pw * (2 * k - 1), 'left', 0.35 * (1 - k));
      } else {
        if (k < 0.5) squeeze(ctx, fromL, gx, py, pw * (1 - 2 * k), 'left', 0.35 * k);
        else squeeze(ctx, toR, gx, py, pw * (2 * k - 1), 'right', 0.35 * (1 - k));
      }
    }

    if (phase === 'write' || phase === 'sending') drawForm(ctx);
    else fields.forEach((f) => f.hide());
    ctx.restore();

    // sparkles after a successful signature
    for (const s of sparks) twinkle(ctx, Math.round(bx + s.x * bw + s.vx * s.t), Math.round(by + s.y * bh + s.vy * s.t), 1 - s.t / s.life, '#fff2b0');
    ctx.globalAlpha = 1;

    // bottom bar: page arrows, SIGN button, notices, hints
    if (phase === 'read' || phase === 'sent') {
      const ay = Math.round(by + bh / 2 - 4);
      const sv = turn ? turn.to : spread;
      if (sv > 0) { tri(ctx, bx - 8, ay, 'left', '#f0b429', 5); hits.push({ x: 0, y: by, w: bx + pw / 3, h: bh, run: () => turnTo(spread - 1) }); }
      if (sv < spreads() - 1) { tri(ctx, bx + bw + 4, ay, 'right', '#f0b429', 5); hits.push({ x: bx + bw - pw / 3, y: by, w: W, h: bh, run: () => turnTo(spread + 1) }); }
      // wax seal button
      const label = 'SIGN THE BOOK';
      const sw = textWidth(label) + 18, sx = Math.round(W / 2 - sw / 2), sy = Math.min(H - 20, by + bh - 4);
      rect(ctx, sx, sy, sw, 11, '#4a0e12'); rect(ctx, sx + 1, sy + 1, sw - 2, 9, '#a8262a'); rect(ctx, sx + 1, sy + 1, sw - 2, 1, '#e04040');
      for (const cx2 of [sx + 5, sx + sw - 6]) { rect(ctx, cx2 - 1, sy + 4, 3, 3, '#f0b429'); }
      drawText(ctx, label, sx + 9, sy + 3, '#fff2b0');
      hits.push({ x: sx, y: sy, w: sw, h: 11, run: () => startWrite() });
    }
    drawNotice(ctx, W, bx, by, bw, bh);
    const hint = phase === 'write' || phase === 'sending'
      ? (game.touch ? 'TAP A FIELD TO TYPE  A OK  B BACK' : 'TAB/ENTER NEXT FIELD   ENTER ON SIGN SENDS   ESC BACK')
      : (game.touch ? '< > TURN  A SIGN  B CLOSE' : '< > TURN PAGES   E SIGN   ESC CLOSE');
    drawText(ctx, hint, Math.round(W / 2 - textWidth(hint) / 2), H - 7, '#c9b074');
  }

  // cover + page block + the current spread (or blank parchment when `blank`)
  function drawOpenBook(ctx, bx, by, opening) {
    const { bw, bh, m, pw, ph, gx } = geo;
    const py = by + m;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(bx + 4, by + 4, bw, bh);
    rect(ctx, bx, by, bw, bh, COVER.dk);
    rect(ctx, bx + 1, by + 1, bw - 2, bh - 2, COVER.mid);
    rect(ctx, bx + 1, by + 1, bw - 2, 1, COVER.hi);
    for (const [a, b] of [[bx + 1, by + 1], [bx + bw - 6, by + 1], [bx + 1, by + bh - 6], [bx + bw - 6, by + bh - 6]]) rect(ctx, a, b, 5, 5, COVER.gold);
    // page block edges (stacked sheets) under the pages
    for (let i = 1; i <= 3; i++) { rect(ctx, bx + m - i, py + ph + i - 1, pw + i, 1, i % 2 ? PAGE.shade : PAGE.edge); rect(ctx, gx, py + ph + i - 1, pw + i, 1, i % 2 ? PAGE.shade : PAGE.edge); }
    const writing = phase === 'write' || phase === 'sending';
    const s = turn ? (turn.dir > 0 ? { l: turn.from, r: turn.to } : { l: turn.to, r: turn.from }) : { l: spread, r: spread };
    if (opening) {
      ctx.drawImage(pageImg(0), gx - pw, py);
      ctx.drawImage(pageImg(1), gx, py);
    } else if (writing) {
      ctx.drawImage(formLeft(), gx - pw, py);
      const blank = makeBlank();
      ctx.drawImage(blank, gx, py);
    } else {
      ctx.drawImage(pageImg(s.l * 2), gx - pw, py);
      ctx.drawImage(pageImg(s.r * 2 + 1), gx, py);
    }
    // spine
    rect(ctx, gx - 1, py - 1, 2, ph + 2, '#b8a888');
    ctx.fillStyle = 'rgba(60,40,20,0.25)'; ctx.fillRect(gx - 3, py, 6, ph);
    // ribbon bookmark
    rect(ctx, gx + 3, by + bh - 4, 3, 8, '#c83a3a'); rect(ctx, gx + 3, by + bh + 3, 1, 1, '#8e2a2a'); rect(ctx, gx + 5, by + bh + 3, 1, 1, '#8e2a2a');
  }

  let blankC = null, blankK = '', leftC = null, leftK = '';
  function makeBlank() {
    const k = `${geo.pw}x${geo.ph}`;
    if (blankK !== k) { blankK = k; blankC = makeCanvas(geo.pw, geo.ph); paper(blankC.getContext('2d'), geo.pw, geo.ph, false, 77); }
    return blankC;
  }
  function formLeft() {
    const k = `${geo.pw}x${geo.ph}`;
    if (leftK === k) return leftC;
    leftK = k;
    leftC = makeCanvas(geo.pw, geo.ph);
    const g = leftC.getContext('2d');
    paper(g, geo.pw, geo.ph, true, 78);
    let y = 9;
    drawBodyCentered(g, 'Sign the book', geo.pw / 2, y, NAME_INK); y += 13;
    const tips = ['Name: up to 40 letters.', 'Message: up to 100 words. Be kind, be legendary.', 'Plain words only - the scribe ignores any markup.'];
    for (const t of tips) for (const l of wrapBody(t, geo.pw - 18)) { if (y > geo.ph - 34) break; drawScript(g, l, 9, y, INK); y += BODY_LINE; }
    if (y < geo.ph - 30) drawChalice(g, Math.round(geo.pw / 2), geo.ph - 26);
    return leftC;
  }

  // The form on the right page: labels, field boxes with typed text + caret, word counter, buttons.
  function drawForm(ctx) {
    const { pw, ph, gx, py } = geo;
    const x = gx + 8, w = pw - 16;
    const blink = Math.floor(performance.now() / 450) % 2 === 0;
    const msgLines = clamp(Math.floor((ph - 72) / BODY_LINE), 2, 8);
    let y = py + 9;
    const rects = [];
    const label = (t, on) => { drawText(ctx, t, x, y, on ? NAME_INK : FAINT); y += 7; };
    const box = (h, on) => {
      const r = { x, y, w, h };
      rect(ctx, x, y + h - 1, w, 1, on ? GOLDC : '#c9b890');
      if (on) { ctx.fillStyle = 'rgba(240,180,41,0.12)'; ctx.fillRect(x, y, w, h); }
      y += h + 4;
      return r;
    };
    // name: one line, scrolled so the caret stays visible
    [['NAME', 0]].forEach(([lab, i]) => {
      const on = field === i && phase === 'write';
      label(lab, on);
      const r = box(11, on);
      rects[i] = r;
      const f = fields[i];
      let v = f.value, c = Math.min(f.caret, v.length);
      let start = 0;
      while (start < c && bodyWidth(v.slice(start, c)) > r.w - 6) start++;
      let shown = v.slice(start);
      while (shown.length && bodyWidth(shown) > r.w - 4) shown = shown.slice(0, -1);
      drawScript(ctx, shown, r.x + 1, r.y + 1, INK);
      if (!v && !on) drawBody(ctx, 'Sir Galahad', r.x + 2, r.y + 1, '#cfc2a0');
      if (on && f.focused && blink) rect(ctx, r.x + 2 + bodyWidth(v.slice(start, c)), r.y + 1, 1, 8, INK);
    });
    // message: wrapped, scrolled to the caret line
    y += 3;
    const onM = field === 1 && phase === 'write';
    const words = wordCount(fields[1].value);
    label('MESSAGE', onM);
    const wc = `${words}/100 WORDS`;
    drawText(ctx, wc, x + w - textWidth(wc), y - 7, words > 100 ? '#c83a3a' : FAINT);
    const mr = { x, y, w, h: msgLines * BODY_LINE + 2 };
    rects[1] = mr;
    for (let i = 1; i <= msgLines; i++) rect(ctx, x, y + i * BODY_LINE, w, 1, onM ? '#e0c890' : '#e2d6b8');
    if (onM) { ctx.fillStyle = 'rgba(240,180,41,0.10)'; ctx.fillRect(mr.x, mr.y, mr.w, mr.h); }
    const mv = fields[1].value;
    const lines = wrapBody(mv, w - 6);
    const before = wrapBody(mv.slice(0, fields[1].caret), w - 6);
    const caretLine = Math.max(0, before.length - 1);
    const first = Math.max(0, caretLine - msgLines + 1);
    lines.slice(first, first + msgLines).forEach((l, i) => drawScript(ctx, l, x + 1, y + 1 + i * BODY_LINE, INK));
    if (!mv && !onM) drawBody(ctx, 'Leave your mark...', x + 2, y + 1, '#cfc2a0');
    if (onM && fields[1].focused && blink) rect(ctx, x + 2 + bodyWidth(before[caretLine] || ''), y + 1 + (caretLine - first) * BODY_LINE, 1, 8, INK);
    y += mr.h + 5;
    // buttons
    const sending = phase === 'sending';
    const btns = [['SIGN', 2], ['CANCEL', 3]];
    let bx2 = x;
    btns.forEach(([t, i]) => {
      const bw2 = textWidth(t) + 12, on = field === i;
      const dis = sending;
      rect(ctx, bx2, y, bw2, 10, dis ? '#8a7a6a' : on ? '#a8262a' : '#5e3c20');
      rect(ctx, bx2 + 1, y + 1, bw2 - 2, 1, dis ? '#a89a8a' : on ? '#e04040' : '#8a5a34');
      drawText(ctx, t, bx2 + 6, y + 3, '#fff2b0');
      if (on && !dis) tri(ctx, bx2 - 5, y + 1, 'right', NAME_INK, 4);
      if (!dis) hits.push({ x: bx2, y, w: bw2, h: 10, run: () => { field = i; mode.action(); } });
      bx2 += bw2 + 8;
    });
    // invisible inputs over the boxes (only while editing)
    if (phase === 'write') fields.forEach((f, i) => f.place(rects[i], game));
    else fields.forEach((f) => f.hide());
    // quill writing over the message while sending
    if (sending) {
      const k = (sendT * 0.9) % 1;
      const qx = Math.round(x + 4 + k * (w - 12)), qy = Math.round(mr.y + 2 + ((Math.floor(sendT * 0.9) % msgLines) * BODY_LINE));
      line(ctx, qx, qy + 8, qx + 10, qy - 6, '#1a1018');
      for (let i = 0; i < 8; i++) rect(ctx, qx + 3 + i, qy + 4 - Math.round(i * 1.3), 3, 1, '#fbf7ec');
      rect(ctx, qx, qy + 8, 1, 1, INK);
      for (let i = 0; i < Math.floor(k * (w - 12)); i += 3) rect(ctx, x + 4 + i, qy + 8 + ((i * 7) % 3) - 1, 2, 1, 'rgba(42,26,58,0.5)');
      drawText(ctx, 'SIGNING...', x + w - textWidth('SIGNING...'), y + 2, NAME_INK);
    }
  }

  // Toast near the bottom of the pages: the top edge of the view can sit under the
  // page's key-hint bar, and the lower half of both pages is usually empty.
  function drawNotice(ctx, W, bx, by, bw, bh) {
    if (!notice || notice.t > 6) return;
    const col = notice.kind === 'error' ? '#c83a3a' : notice.kind === 'ok' ? '#3e8a3e' : '#2f5d8a';
    const lines = wrapBody(notice.text, Math.min(W - 30, bw - 20)).slice(0, 2);
    const w = Math.max(...lines.map((l) => bodyWidth(l))) + 16, h = lines.length * BODY_LINE + 8;
    const x = Math.round(W / 2 - w / 2), y = Math.round(by + bh - h - 16);
    boxFrame(ctx, x, y, w, h);
    rect(ctx, x + 3, y + 3, 2, h - 6, col);
    lines.forEach((l, i) => drawBody(ctx, l, x + 9, y + 4 + i * BODY_LINE, OUT));
  }

  return mode;
}
