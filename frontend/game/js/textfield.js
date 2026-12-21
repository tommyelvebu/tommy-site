// textfield.js - type into the canvas: an invisible <input> placed exactly over a field drawn on
// the game canvas. The browser does the hard parts (keyboard layouts, IME, paste, key repeat,
// the mobile on-screen keyboard - tapping the field focuses the real input), the game draws the
// value and a blinking caret itself with the pixel font. Values are only ever read as plain text.
//
//   const f = createTextField({ maxLength: 40, label: 'Your name', onKey })
//   f.value / f.caret / f.focused        f.focus() / f.blur() / f.clear()
//   f.place(rect, game)  -> keep the <input> over a canvas-px rect (call every frame while visible)
//   f.hide()             -> park it off-screen        f.dispose() -> remove it

export function createTextField({ maxLength = 100, inputMode = 'text', label = '', onKey = null } = {}) {
  const stage = document.getElementById('stage') || document.body;
  const el = document.createElement('input');
  el.type = 'text';
  el.className = 'canvas-field';
  el.maxLength = maxLength;
  el.setAttribute('inputmode', inputMode);
  el.setAttribute('aria-label', label);
  el.autocomplete = 'off';
  el.spellcheck = false;
  el.setAttribute('autocapitalize', 'sentences');
  el.setAttribute('enterkeyhint', 'next');
  el.hidden = true;
  stage.appendChild(el);
  if (onKey) el.addEventListener('keydown', (e) => onKey(e));
  let last = '';

  return {
    el,
    get value() { return el.value; },
    set value(v) { el.value = String(v); },
    get caret() { try { return el.selectionStart ?? el.value.length; } catch { return el.value.length; } },
    get focused() { return document.activeElement === el; },
    focus() { el.hidden = false; try { el.focus({ preventScroll: true }); const n = el.value.length; el.setSelectionRange(n, n); } catch { /* ignore */ } },
    blur() { if (document.activeElement === el) el.blur(); },
    clear() { el.value = ''; },
    place(r, game) {
      const s = game.canvas.clientWidth / game.view.w;
      const css = `${Math.round(r.x * s)}|${Math.round(r.y * s)}|${Math.round(r.w * s)}|${Math.round(r.h * s)}`;
      el.hidden = false;
      if (css === last) return;
      last = css;
      const [x, y, w, h] = css.split('|');
      Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    },
    hide() { if (document.activeElement === el) el.blur(); el.hidden = true; last = ''; },
    dispose() { if (document.activeElement === el) el.blur(); el.remove(); },
  };
}
