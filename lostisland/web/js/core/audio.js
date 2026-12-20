// LOST ISLAND: sound, all made in code with the Web Audio API (original, no audio files needed).
// Ambience: ocean surf (louder near the coast), wind (stronger up high), birds in the trees.
// Effects: footsteps that depend on the ground, jump, landing, splashes, picking things up, menu clicks.
export function createAudio() {
  let ctx = null, master = null, ocean = null, wind = null, windFilter = null, noiseBuf = null, birdTimer = 3, volume = 0.8, started = false;

  function makeNoise(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    // fade the loop point so it does not click
    const f = Math.min(2000, len >> 3);
    for (let i = 0; i < f; i++) { const t = i / f; d[i] *= t; d[len - 1 - i] *= t; }
    return buf;
  }
  function loop(buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; return s; }

  function start() {
    if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); started = true;
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    noiseBuf = makeNoise(2, false);
    // ocean: brown noise, low-passed, with a slow swell in volume (waves rolling in)
    const surf = loop(makeNoise(6, true)), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    ocean = ctx.createGain(); ocean.gain.value = 0;
    const swell = ctx.createGain(); swell.gain.value = 0.6;
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.11; lfoG.gain.value = 0.4;
    lfo.connect(lfoG); lfoG.connect(swell.gain);
    surf.connect(lp); lp.connect(swell); swell.connect(ocean); ocean.connect(master);
    surf.start(); lfo.start();
    // wind: band-passed noise with a wandering pitch
    const wn = loop(makeNoise(5, false)); windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 500; windFilter.Q.value = 0.7;
    wind = ctx.createGain(); wind.gain.value = 0;
    wn.connect(windFilter); windFilter.connect(wind); wind.connect(master); wn.start();
  }

  function burst({ freq = 800, type = 'lowpass', q = 0.8, dur = 0.08, gain = 0.3, sweep = 0, pan = 0 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    s.connect(f); f.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(freq, dur, gain, type = 'sine', when = 0, slide = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function bird(pan) {
    if (!ctx) return;
    const base = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * (0.09 + Math.random() * 0.06), o = ctx.createOscillator(), g = ctx.createGain();
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), t); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), t + 0.07);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
      o.start(t); o.stop(t + 0.1);
    }
  }

  const STEP = {
    sand: { freq: 900, type: 'lowpass', dur: 0.11, gain: 0.22 },
    grass: { freq: 2600, type: 'bandpass', q: 0.6, dur: 0.07, gain: 0.18 },
    dirt: { freq: 700, type: 'lowpass', dur: 0.07, gain: 0.25 },
    rock: { freq: 3200, type: 'highpass', dur: 0.04, gain: 0.2 },
    water: { freq: 1400, type: 'lowpass', dur: 0.18, gain: 0.26, sweep: 0.4 }
  };

  return {
    start,
    setVolume(v) { volume = v; if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    /** coast: 0..1 how close the ocean is; height: metres above sea; inland: 0..1 trees around */
    ambience(dt, { coast, height, inland }) {
      if (!ctx) return;
      const t = ctx.currentTime;
      ocean.gain.setTargetAtTime(0.06 + coast * 0.34, t, 0.5);
      wind.gain.setTargetAtTime(0.025 + Math.min(1, Math.max(0, height) / 60) * 0.12, t, 0.8);
      windFilter.frequency.setTargetAtTime(380 + Math.sin(t * 0.13) * 140 + Math.sin(t * 0.37) * 80, t, 0.5);
      birdTimer -= dt;
      if (birdTimer <= 0) { bird(Math.random() * 1.6 - 0.8); birdTimer = (2.5 + Math.random() * 6) * (1.4 - inland * 0.8); }
    },
    step(surface) { const s = STEP[surface] || STEP.sand; burst({ ...s, freq: s.freq * (0.85 + Math.random() * 0.3), pan: (Math.random() - 0.5) * 0.2 }); },
    jump() { burst({ freq: 600, type: 'bandpass', dur: 0.12, gain: 0.12, sweep: 2 }); },
    land(hard) { burst({ freq: 320, type: 'lowpass', dur: 0.16, gain: 0.25 + hard * 0.25 }); },
    splash() { burst({ freq: 2200, type: 'lowpass', dur: 0.45, gain: 0.35, sweep: 0.25 }); burst({ freq: 700, type: 'bandpass', dur: 0.3, gain: 0.2 }); },
    swimStroke() { burst({ freq: 1600, type: 'lowpass', dur: 0.3, gain: 0.14, sweep: 0.35 }); },
    pickup() { tone(660, 0.18, 0.12, 'sine'); tone(990, 0.26, 0.1, 'sine', 0.08); burst({ freq: 1800, type: 'bandpass', dur: 0.06, gain: 0.08 }); },
    page() { burst({ freq: 3500, type: 'highpass', dur: 0.18, gain: 0.08, sweep: 0.6 }); tone(392, 0.6, 0.06, 'triangle', 0.05); tone(523, 0.8, 0.05, 'triangle', 0.25); },
    click() { tone(880, 0.05, 0.05, 'triangle'); },
    rustle() { for (let i = 0; i < 4; i++) setTimeout(() => burst({ freq: 3000 + Math.random() * 1500, type: 'bandpass', q: 0.5, dur: 0.12, gain: 0.12, pan: (Math.random() - 0.5) * 0.4 }), i * 70); },
    crack() { burst({ freq: 1200, type: 'bandpass', q: 2, dur: 0.07, gain: 0.35 }); setTimeout(() => burst({ freq: 500, type: 'lowpass', dur: 0.12, gain: 0.25 }), 90); },
    eat() { for (let i = 0; i < 3; i++) setTimeout(() => burst({ freq: 1800 + Math.random() * 800, type: 'bandpass', q: 1.2, dur: 0.06, gain: 0.16 }), i * 140); },
    gulp() { for (let i = 0; i < 3; i++) setTimeout(() => { tone(220 + i * 30, 0.12, 0.08, 'sine', 0, 0.6); burst({ freq: 900, type: 'lowpass', dur: 0.1, gain: 0.1 }); }, i * 260); },
    knock() { tone(140, 0.18, 0.2, 'triangle', 0, 0.7); burst({ freq: 700, type: 'bandpass', q: 3, dur: 0.08, gain: 0.25 }); setTimeout(() => burst({ freq: 300, type: 'lowpass', dur: 0.2, gain: 0.3 }), 420); },
    hurt() { burst({ freq: 260, type: 'lowpass', dur: 0.25, gain: 0.4 }); tone(180, 0.25, 0.08, 'sawtooth', 0, 0.6); },
    sizzle() { for (let i = 0; i < 10; i++) setTimeout(() => burst({ freq: 5000 + Math.random() * 3000, type: 'highpass', dur: 0.2, gain: 0.05 }), i * 230); },
    craft() { for (let i = 0; i < 3; i++) setTimeout(() => burst({ freq: 900 + i * 300, type: 'bandpass', q: 2, dur: 0.06, gain: 0.2 }), i * 180); },
    // stage 4: discovering a place, a carved stone waking up (soft rising notes); the ruins door grinding open
    chime() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.9, 0.05, 'sine', i * 0.12)); tone(262, 1.6, 0.04, 'triangle', 0); },
    rumble() { for (let i = 0; i < 14; i++) setTimeout(() => burst({ freq: 90 + Math.random() * 60, type: 'lowpass', dur: 0.4, gain: 0.35 }), i * 180); tone(55, 2.6, 0.12, 'sawtooth', 0, 0.8); },
    warn() { tone(520, 0.12, 0.06, 'triangle'); tone(390, 0.2, 0.06, 'triangle', 0.12); },
    get running() { return !!ctx && ctx.state === 'running'; }
  };
}
