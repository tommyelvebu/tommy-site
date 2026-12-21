// audio.js - tiny synthesized sound effects (WebAudio, no files).
// The AudioContext is only created after the first key press / tap (browser autoplay rules),
// and everything is silent while muted. Mute state is remembered in localStorage.

const KEY = 'tommy-hall-muted';

export function createAudio() {
  let ac = null;
  let master = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
  const listeners = new Set();

  function unlock() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.5;
        master.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch { ac = null; }
  }
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('pointerdown', unlock, true);

  const live = () => ac && !muted && ac.state === 'running';

  // one oscillator "blip" with a pitch glide and a quick envelope
  function tone({ type = 'square', f0 = 440, f1 = f0, dur = 0.08, vol = 0.08, delay = 0, filter = 0 }) {
    if (!live()) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      o.connect(f);
      node = f;
    }
    node.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  let noiseBuf = null;
  function noise({ dur = 0.1, vol = 0.05, f0 = 1200, f1 = f0, q = 1, type = 'bandpass', delay = 0 }) {
    if (!live()) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  let stepAlt = 0;
  const sfx = {
    creak() { // door swinging open: wobbly low sawtooth + hinge squeak
      tone({ type: 'sawtooth', f0: 140, f1: 90, dur: 0.38, vol: 0.05, filter: 900 });
      tone({ type: 'triangle', f0: 620, f1: 820, dur: 0.22, vol: 0.025, delay: 0.05 });
    },
    thud() { // door closing
      tone({ type: 'sine', f0: 120, f1: 50, dur: 0.16, vol: 0.18 });
      noise({ dur: 0.08, vol: 0.06, f0: 400, f1: 200, type: 'lowpass' });
    },
    step() {
      stepAlt ^= 1;
      noise({ dur: 0.045, vol: 0.022, f0: stepAlt ? 900 : 700, f1: 300, q: 1.5 });
    },
    jump() { tone({ type: 'square', f0: 280, f1: 560, dur: 0.12, vol: 0.035, filter: 2400 }); },
    blip() { tone({ type: 'square', f0: 880, f1: 880, dur: 0.035, vol: 0.022, filter: 3000 }); },
    type() { tone({ type: 'square', f0: 520 + Math.random() * 120, dur: 0.025, vol: 0.012, filter: 2000 }); },
    open() { tone({ type: 'square', f0: 520, f1: 1040, dur: 0.1, vol: 0.04, filter: 3000 }); },
    close() { tone({ type: 'square', f0: 700, f1: 350, dur: 0.1, vol: 0.035, filter: 3000 }); },
    unroll() { noise({ dur: 0.35, vol: 0.05, f0: 2500, f1: 600, q: 0.8 }); },
    tvOn() {
      tone({ type: 'sine', f0: 15000, f1: 14000, dur: 0.4, vol: 0.006 });
      noise({ dur: 0.18, vol: 0.05, f0: 3000, f1: 1500, q: 0.5 });
    },
    tvOff() { tone({ type: 'sine', f0: 900, f1: 60, dur: 0.18, vol: 0.05 }); },
    marker() { // felt marker / chalk squeak while the board text writes itself
      noise({ dur: 0.04, vol: 0.018, f0: 2600 + Math.random() * 900, f1: 1800, q: 4 });
    },
    beep() { tone({ type: 'square', f0: 988, f1: 988, dur: 0.13, vol: 0.03, filter: 2600 }); }, // PC speaker POST beep
    hdd() { // hard disk seek chatter
      for (let i = 0; i < 3; i++) noise({ dur: 0.025, vol: 0.03, f0: 1500 + Math.random() * 1500, f1: 900, q: 2, delay: i * 0.05 + Math.random() * 0.02 });
    },
    powerOn() {
      tone({ type: 'sine', f0: 60, f1: 120, dur: 0.25, vol: 0.06 });
      noise({ dur: 0.2, vol: 0.03, f0: 3000, f1: 1500, q: 0.5 });
    },
    powerOff() { tone({ type: 'sine', f0: 1200, f1: 50, dur: 0.25, vol: 0.05 }); },
    sparkle() {
      tone({ type: 'triangle', f0: 1320, dur: 0.08, vol: 0.03 });
      tone({ type: 'triangle', f0: 1760, dur: 0.12, vol: 0.03, delay: 0.07 });
    },
    chest() { // heavy lid creak, then a little "treasure!" arpeggio
      tone({ type: 'sawtooth', f0: 110, f1: 70, dur: 0.45, vol: 0.05, filter: 700 });
      noise({ dur: 0.3, vol: 0.03, f0: 700, f1: 300, q: 2 });
      [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.11, vol: 0.03, delay: 0.42 + i * 0.08, filter: 3200 }));
      tone({ type: 'triangle', f0: 2093, dur: 0.3, vol: 0.025, delay: 0.78 });
    },
    lidClose() {
      tone({ type: 'sine', f0: 140, f1: 60, dur: 0.18, vol: 0.14 });
      noise({ dur: 0.1, vol: 0.05, f0: 500, f1: 200, type: 'lowpass' });
    },
    page() { noise({ dur: 0.22, vol: 0.045, f0: 3200, f1: 900, q: 0.7 }); }, // paper page turn
    quill() { // nib scratching on parchment
      for (let i = 0; i < 4; i++) noise({ dur: 0.035, vol: 0.02, f0: 3800 + Math.random() * 1500, f1: 2400, q: 5, delay: i * 0.06 });
    },
    fanfare() { // success: rising major arpeggio with a shimmer
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.12, vol: 0.03, delay: i * 0.09, filter: 3600 }));
      tone({ type: 'triangle', f0: 1568, f1: 1568, dur: 0.5, vol: 0.03, delay: 0.45 });
    },
    error() { tone({ type: 'square', f0: 180, f1: 120, dur: 0.22, vol: 0.04, filter: 1200 }); },
    hum() { tone({ type: 'sine', f0: 220, f1: 330, dur: 0.6, vol: 0.03 }); tone({ type: 'sine', f0: 440, f1: 660, dur: 0.6, vol: 0.015, delay: 0.05 }); }, // holy shimmer
    chalk() { noise({ dur: 0.05, vol: 0.02, f0: 1800 + Math.random() * 900, f1: 1200, q: 3 }); },
  };

  return {
    ...sfx,
    get muted() { return muted; },
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* ignore */ }
      listeners.forEach((fn) => fn(muted));
    },
    toggleMute() { this.setMuted(!muted); },
    onChange(fn) { listeners.add(fn); },
  };
}
