// input.js - keyboard + on-screen touch controls.
// Directions are kept as a stack so the most recently pressed one wins (Pokemon feel).
// Besides held directions for walking, fresh presses are reported via onDir() so overlay
// modes (photo browser, scroll pages, TV seek) can react to single taps.

const KEY_DIR = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const ACTION_KEYS = new Set(['KeyE', 'Enter']);
const JUMP_KEYS = new Set(['Space']);

export function createInput({ isBlocked, onAction, onJump, onEscape, onDir = () => {}, onMute = () => {}, onKey = () => {} }) {
  const held = []; // direction stack
  let run = false;
  let touch = false;

  const press = (dir) => { if (!held.includes(dir)) held.push(dir); };
  const release = (dir) => { const i = held.indexOf(dir); if (i >= 0) held.splice(i, 1); };

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
    if (e.key === 'Escape') { onEscape(); return; }
    if (e.key === 'Shift') run = true;
    if (isBlocked()) return; // a focused text field (guest book) handles its own keys; touch buttons still work
    const dir = KEY_DIR[e.code];
    if (dir) {
      press(dir);
      e.preventDefault();
      if (!e.repeat) onDir(dir);
      return;
    }
    if (JUMP_KEYS.has(e.code)) {
      e.preventDefault();
      if (!e.repeat) onJump('key');
      return;
    }
    if (ACTION_KEYS.has(e.code)) {
      e.preventDefault();
      if (!e.repeat) onAction('key');
      return;
    }
    if (e.code === 'KeyM' && !e.repeat) { onMute(); return; }
    if (onKey(e.code, e.repeat)) e.preventDefault(); // extra keys for overlay modes (F, PageUp/Down...)
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') run = false;
    const dir = KEY_DIR[e.code];
    if (dir) release(dir);
  });
  // Losing focus (alt-tab, opening a link) must not leave a key "stuck".
  window.addEventListener('blur', () => { held.length = 0; run = false; });

  // ---- touch d-pad
  const pad = document.getElementById('touch-controls');
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const showPad = () => { touch = true; if (pad) pad.classList.add('visible'); };
  if (coarse) showPad();
  window.addEventListener('touchstart', showPad, { once: true, passive: true });

  if (pad) {
    pad.querySelectorAll('[data-dir]').forEach((btn) => {
      const dir = btn.dataset.dir;
      const up = (e) => { e.preventDefault(); release(dir); btn.classList.remove('pressed'); };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        press(dir);
        onDir(dir);
        btn.classList.add('pressed');
      });
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });
    const jmp = pad.querySelector('[data-jump]');
    if (jmp) jmp.addEventListener('pointerdown', (e) => { e.preventDefault(); onJump('touch'); });
    const act = pad.querySelector('[data-action]');
    if (act) act.addEventListener('pointerdown', (e) => { e.preventDefault(); onAction('touch'); });
  }

  return {
    // [dx, dy] each -1/0/1; on each axis the most recently pressed key wins, so diagonals work
    vector: () => {
      let dx = 0, dy = 0;
      for (const d of held) {
        if (d === 'left') dx = -1;
        else if (d === 'right') dx = 1;
        else if (d === 'up') dy = -1;
        else if (d === 'down') dy = 1;
      }
      return [dx, dy];
    },
    running: () => run,
    clear: () => {
      held.length = 0;
      if (pad) pad.querySelectorAll('.pressed').forEach((b) => b.classList.remove('pressed'));
    },
    isTouch: () => touch,
  };
}
