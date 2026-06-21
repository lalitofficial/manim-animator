// Shared sound-effects module — procedural Web Audio (no asset files, no licensing): subtle blips
// keyed to the stream events. Imported by BOTH boards (the vanilla board/engine.js and the Svelte
// Studio's frontend/src/lib/board.js) so the cue logic lives in ONE place and can't drift. Mutable
// + persisted (localStorage 'sfxMuted', shared across surfaces); the AudioContext is created on the
// first user gesture so autoplay policies are satisfied. (docs/PLAN-…-liveliness.md, P4.)
export const sfx = (() => {
  let ctx = null;
  let master = null;
  let muted = false;
  try {
    muted = localStorage.getItem('sfxMuted') === '1';
  } catch (_e) {}
  const LEVEL = 0.18; // subtle master level when un-muted

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : LEVEL;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function shape(node, peak, dur, attack) {
    const t0 = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    node.connect(g);
    g.connect(master);
  }

  function tone(freq, dur, type, peak, slideTo) {
    if (muted || !ensure()) return;
    const o = ctx.createOscillator();
    o.type = type;
    const t0 = ctx.currentTime;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    shape(o, peak, dur, 0.005);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  function whoosh(dur, peak, type, from, to) {
    if (muted || !ensure()) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    const t0 = ctx.currentTime;
    filt.frequency.setValueAtTime(from, t0);
    filt.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    src.connect(filt);
    shape(filt, peak, dur, 0.01);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    setMuted(m) {
      muted = m;
      try {
        localStorage.setItem('sfxMuted', m ? '1' : '0');
      } catch (_e) {}
      if (master) master.gain.value = m ? 0 : LEVEL;
    },
    draw() {
      whoosh(0.12, 0.5, 'bandpass', 1700, 2500); // a soft pen scratch as a thing inks in
    },
    pop() {
      tone(420, 0.12, 'sine', 0.5, 840); // a light upward pop for pop/rise entrances
    },
    connect() {
      tone(880, 0.05, 'triangle', 0.3); // a tick when an edge attaches
    },
    clear() {
      whoosh(0.36, 0.6, 'lowpass', 1500, 220); // a descending wipe between scenes
    },
    done() {
      const notes = [523, 659, 784];
      notes.forEach((f, i) => {
        setTimeout(() => tone(f, 0.34, 'sine', 0.45), i * 120); // a gentle 3-note chime
      });
    },
  };
})();
