// main.js - boot: load data, build the lobby, run the loop, scale the canvas.
//
// Scenes: the lobby (lobby.js, from data/hub.json) and the subject rooms (room.js, from
// data/rooms/*.json) share one player, input, camera and UI. scene.js moves you between them.
// While an overlay "mode" is open (text box, photo examine, clue scroll, TV, project board +
// computer, treasure chest, dinner board, guest book...) it receives E / Space / ESC / arrows
// instead of the player, canvas clicks/taps if it has a click(x, y) handler, and - while
// mode.typing is true - the keyboard is left alone so a text field can have it.

import { buildPlayerSprites } from './sprites.js';
import { buildLobby } from './lobby.js';
import { createPlayer } from './player.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { createCamera } from './camera.js';
import { createDirector } from './scene.js';
import { createTextbox } from './textbox.js';
import { createExamine } from './examine.js';
import { createScroll } from './scroll.js';
import { createTVMode, pauseVideo } from './tv.js';
import { drawBoardPlate } from './board.js';
import { setProjects } from './boardprop.js';
import { createGuestbook } from './guestbook.js';
import { openLink } from './propkit.js';
import { rect } from './draw.js';

const DATA = '/game/data/';
const MIN_W = 256, MIN_H = 176;  // smallest internal resolution (hallway is 176px tall)
const MAX_W = 480, MAX_H = 240;  // largest internal resolution before we just scale up

async function loadJSON(name) {
  const res = await fetch(DATA + name, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

async function boot() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const hires = $('hires');
  const hctx = hires.getContext('2d');

  const [hub, proj] = await Promise.all([loadJSON('hub.json'), loadJSON('projects.json').catch(() => ({ projects: [] }))]);
  setProjects(proj.projects || []);
  const hallway = buildLobby(hub);
  const player = createPlayer(hallway, buildPlayerSprites());
  const ui = createUI();
  const audio = createAudio();
  const camera = createCamera();
  const view = { w: MIN_W, h: MIN_H };

  let mode = null;      // active overlay mode
  let focus = null;     // thing in front of the player
  let sorted = [];      // scene drawables sorted by depth
  let lastPlate = null; // board whose name plate is showing (for screen reader announcements)

  const game = {
    hallway, scene: hallway, player, ui, audio, camera, view, canvas,
    get touch() { return input.isTouch(); },
    setScene(s) {
      game.closeModes();
      game.scene = s;
      sorted = s.drawables().slice().sort((a, b) => a.baseY - b.baseY);
      camera.reset();
      input.clear();
      ui.hidePrompt();
    },
    openMode(m) { mode = m; input.clear(); ui.hidePrompt(); },
    closeMode(m) { if (mode === m) { if (m.dispose) m.dispose(); mode = null; input.clear(); canvas.style.cursor = ''; } },
    closeModes() {
      if (mode && mode.prop && mode.prop.kind === 'tv') pauseVideo(mode.prop);
      if (mode && mode.dispose) mode.dispose();
      canvas.style.cursor = '';
      mode = null;
      camera.unfocus();
    },
    say(text, opts) { game.openMode(createTextbox(game, text, opts)); },
    announce(text) {
      const sr = $('sr-status');
      sr.textContent = '';
      requestAnimationFrame(() => { sr.textContent = text; });
    },
  };
  const director = createDirector(game);

  // ---- interactions
  function useProp(p) {
    if (p.createMode) { game.openMode(p.createMode(game)); return; }
    switch (p.kind) {
      case 'photo':
      case 'diploma': game.openMode(createExamine(game, p)); break;
      case 'scroll': game.openMode(createScroll(game, p)); audio.sparkle(); break;
      case 'tv': game.openMode(createTVMode(game, p)); break;
      default: {
        const title = p.title || p.def.name || p.kind[0].toUpperCase() + p.kind.slice(1);
        if (p.link) game.say(p.text || p.link.label || '', { title, confirm: { label: `open ${p.link.label || 'link'}`, run: () => openLink(p.link) } });
        else game.say(p.text || '...', { title });
      }
    }
  }

  function interact() {
    if (director.busy) return;
    if (mode) { mode.action(); return; }
    if (!focus) return;
    if (focus.item) {
      const it = focus.item;
      if (it.kind === 'grail') {
        player.facing = 'up';
        game.openMode(createGuestbook(game, it));
      } else director.enter(it);
    } else if (focus.exit) director.exit();
    else if (focus.prop) useProp(focus.prop);
  }

  const input = createInput({
    isBlocked: () => !!(mode && mode.typing), // a text field (guest book) owns the keyboard
    onAction: interact,
    onJump: (source) => {
      if (director.busy) return;
      if (mode) { if (source === 'touch') mode.back(); else mode.action(); return; }
      if (player.jump()) audio.jump();
    },
    onEscape: () => {
      if (mode && !director.busy) mode.back();
    },
    onDir: (d) => { if (mode && mode.dir && !director.busy) mode.dir(d); },
    onMute: () => audio.toggleMute(),
    onKey: (code, repeat) => (mode && mode.key && !director.busy && !repeat ? mode.key(code) : false),
  });
  game.input = input;

  // clicks / taps on the canvas go to the open mode (board menu, computer buttons...)
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * view.w) / r.width, ((e.clientY - r.top) * view.h) / r.height];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!mode || !mode.click || director.busy) return;
    const [x, y] = toCanvas(e);
    if (mode.click(x, y)) e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const over = !!(mode && mode.hover && mode.hover(...toCanvas(e)));
    canvas.style.cursor = over ? 'pointer' : '';
  });

  // footsteps + stepping onto a room's door mat leaves the room
  player.onStep = (p, scripted) => {
    audio.step();
    if (!scripted && game.scene.kind === 'room' && game.scene.isDoor(p.col, p.row)) director.exit();
  };

  // ---- sound toggle (button + M key); videos follow it too
  const soundBtn = $('sound-btn');
  const syncSound = (m) => {
    soundBtn.textContent = `Sound: ${m ? 'off' : 'on'}${input.isTouch() ? '' : ' (M)'}`;
    soundBtn.setAttribute('aria-pressed', String(!m));
    if (game.scene.props) for (const p of game.scene.props) if (p.tv && p.tv.video && !p.tv.forcedMute) p.tv.video.muted = m;
  };
  soundBtn.addEventListener('click', () => { audio.toggleMute(); soundBtn.blur(); });
  audio.onChange(syncSound);
  syncSound(audio.muted);

  // pause any playing TV when the tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.scene.props) for (const p of game.scene.props) if (p.kind === 'tv') pauseVideo(p);
  });

  // ---- integer-scaled, crisp canvas that fills the window (+ a hi-res layer for crisp photos/video)
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const pw = window.innerWidth * dpr, ph = window.innerHeight * dpr;
    const scale = Math.max(1, Math.floor(Math.min(pw / MIN_W, ph / MIN_H)));
    view.w = Math.min(MAX_W, Math.floor(pw / scale));
    view.h = Math.min(MAX_H, Math.floor(ph / scale));
    canvas.width = view.w;
    canvas.height = view.h;
    const cssW = (view.w * scale) / dpr, cssH = (view.h * scale) / dpr;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    hires.width = Math.round(cssW * dpr);
    hires.height = Math.round(cssH * dpr);
    hires.style.width = cssW + 'px';
    hires.style.height = cssH + 'px';
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  resize();

  let hiresUsed = false;
  const toHires = (x, y, w, h) => {
    const s = hires.width / view.w;
    return { x: Math.round(x * s), y: Math.round(y * s), w: Math.round(w * s), h: Math.round(h * s) };
  };
  function drawHires() {
    let drew = false;
    if (mode && mode.hires) {
      hctx.clearRect(0, 0, hires.width, hires.height);
      drew = mode.hires(hctx, toHires);
    }
    if (!drew && hiresUsed) hctx.clearRect(0, 0, hires.width, hires.height);
    hiresUsed = drew;
  }

  function drawArrow(x, y, t) {
    const bob = Math.round(Math.sin(t * 6) * 1.5);
    x = Math.round(x); y = Math.round(y) + bob;
    rect(ctx, x - 3, y, 7, 2, '#fff2b0');
    rect(ctx, x - 2, y + 2, 5, 1, '#fff2b0');
    rect(ctx, x - 1, y + 3, 3, 1, '#fff2b0');
    rect(ctx, x, y + 4, 1, 1, '#fff2b0');
  }

  let last = performance.now();
  let hintHidden = false;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    const scene = game.scene;

    director.tick(dt);
    const locked = director.busy || !!mode;
    player.update(dt, locked ? null : input.vector(), input.running());
    scene.update(dt, t, player, mode && mode.prop);
    if (mode) mode.update(dt);
    camera.update(dt);
    if (!hintHidden && player.moving && !director.busy) {
      hintHidden = true;
      $('hint').classList.add('faded');
    }

    focus = locked ? null : scene.focusFor(player);
    // project boards show an in-world name plate instead of the HTML prompt
    if (focus && !focus.plate) ui.showPrompt(`${focus.label}  -  ${input.isTouch() ? 'tap A' : 'press E'}`);
    else ui.hidePrompt();
    const plate = focus && focus.plate ? focus.plate : null;
    if (plate && plate !== lastPlate) game.announce(`${focus.label}. ${input.isTouch() ? 'Tap A' : 'Press E'} to examine.`);
    lastPlate = plate;

    // ---- world
    const tr = camera.compute(scene, player, view);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0a12';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.setTransform(tr.z, 0, 0, tr.z, tr.tx, tr.ty);
    ctx.drawImage(scene.canvas, 0, 0);
    scene.drawBack(ctx, t);
    // depth-sorted furniture + props, with the player slotted in by feet position
    const py = player.baseY();
    let drawn = false;
    for (const d of sorted) {
      if (!drawn && d.baseY > py) { player.draw(ctx); drawn = true; }
      d.draw(ctx, t);
    }
    if (!drawn) player.draw(ctx);
    scene.drawFx(ctx, t);
    if (focus && focus.arrow && !director.busy) drawArrow(focus.arrow.x, focus.arrow.y, t);
    if (plate && !director.busy) drawBoardPlate(ctx, plate, t, input.isTouch());

    // ---- screen-space overlays
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    director.drawBanner(ctx);
    if (scene.drawHud && !director.bannerOn && !mode) scene.drawHud(ctx, view);
    if (mode) mode.draw(ctx, view);
    const [sx, sy] = camera.toScreen(player.x + 8, player.y + 4);
    director.drawIris(ctx, view, sx, sy);
    drawHires();

    requestAnimationFrame(frame);
  }

  director.boot();
  requestAnimationFrame(frame);
  document.body.classList.add('ready');
  // /game/?debug exposes internals for poking around in the console / automated checks.
  if (new URLSearchParams(location.search).has('debug')) {
    window.__game = {
      game, director, camera, audio, player, ui, world: hallway,
      focus: () => focus, mode: () => mode, scene: () => game.scene,
    };
  }
}

boot().catch((err) => {
  console.error(err);
  const box = document.getElementById('load-error');
  box.hidden = false;
  box.querySelector('code').textContent = String(err.message || err);
});
