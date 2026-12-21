// api.js - the two live data sources the game talks to (FastAPI backend, see backend/app/main.py).
//
//   GET  /api/dinners    -> [{ count, dish }]                 (Google Sheets dinner tracker)
//   GET  /api/guestbook  -> [{ name, message, created_at }]   (newest first)
//   POST /api/guestbook  <- { name, message }                  201 { status: 'ok' } | 422 { detail }
//
// Every call has a timeout and never throws for "the server is not there": callers get
// { ok: false, offline: true } and show an in-world fallback instead. Responses are treated as
// untrusted plain text - the game only ever draws them with the pixel font (never as HTML).

const TIMEOUT = 7000;

// Server-side limits (keep in sync with backend/app/main.py)
export const GUESTBOOK_LIMITS = { name: 100, words: 100 };

async function request(url, opts = {}) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), TIMEOUT) : 0;
  try {
    const res = await fetch(url, { cache: 'no-store', ...opts, signal: ctl ? ctl.signal : undefined });
    let body = null;
    try { body = await res.json(); } catch { /* empty or not JSON */ }
    return { ok: res.ok, status: res.status, body };
  } catch {
    return { ok: false, status: 0, offline: true, body: null };
  } finally {
    clearTimeout(timer);
  }
}

const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, max);

// ---- dinners (cached for the session: the sheet changes once a day at most)
let dinnersP = null;
export function getDinners() {
  if (!dinnersP) {
    dinnersP = request('/api/dinners').then((r) => {
      if (!r.ok || !Array.isArray(r.body)) { dinnersP = null; return { ok: false, offline: !!r.offline, rows: [] }; }
      const rows = r.body
        .map((d) => ({ dish: str(d && d.dish, 60).trim(), count: Math.max(0, Math.floor(Number(d && d.count) || 0)) }))
        .filter((d) => d.dish);
      rows.sort((a, b) => b.count - a.count);
      return { ok: true, rows };
    });
  }
  return dinnersP;
}

// ---- guestbook
export async function getGuestbook() {
  const r = await request('/api/guestbook');
  if (!r.ok || !Array.isArray(r.body)) return { ok: false, offline: !!r.offline, entries: [] };
  const entries = r.body.slice(0, 500).map((e) => ({
    name: str(e && e.name, 100).trim() || 'Anonymous',
    message: str(e && e.message, 2000).trim(),
    date: str(e && e.created_at, 20),
  }));
  return { ok: true, entries };
}

export async function postGuestbook({ name, message }) {
  const r = await request('/api/guestbook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, message }),
  });
  if (r.ok) return { ok: true };
  let detail = '';
  if (r.body && typeof r.body.detail === 'string') detail = r.body.detail;
  else if (r.body && Array.isArray(r.body.detail)) detail = 'The scribe rejected the entry - check the fields.';
  return { ok: false, offline: !!r.offline, status: r.status, detail: str(detail, 140) };
}

export const wordCount = (s) => (String(s).trim() ? String(s).trim().split(/\s+/).length : 0);
