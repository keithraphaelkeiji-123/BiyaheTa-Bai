// DRIFT CITY: sounds made in code with the Web Audio API (no recordings): each car's own engine (engine-sound.js),
// the engine of cars passing by, tyre squeal while sliding, wind at speed and a crunch on
// impacts. Starts after the first tap/key (browsers only allow sound after the player does something).
import { createMusic } from './music.js';
import { engineLoop, blend, ANCHORS } from './engine-sound.js';

export function createAudio(onSong) {
  let engId = '', other = null;
  let ctx = null, master = null, eng = null, squeal = null, wind = null, rainNode = null, music = null, musicOn = true, musicVol = 0.5, turbo = null, rainOn = 0, enabled = true, volume = 0.8;
  function noiseBuffer(c, secs = 2) {
    const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? volume : 0; master.connect(ctx.destination);
    // engine: six loops (three engine speeds, on and off the gas), blended and pitched every frame
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.5; const g = ctx.createGain(); g.gain.value = 0; filt.connect(g); g.connect(master);
    eng = { filt, g, loops: [] };
    // the engine of whichever other car is nearest
    const os = ctx.createBufferSource(); os.buffer = loopBuffer('tsurugi', 3400, 1); os.loop = true; const og = ctx.createGain(); og.gain.value = 0; const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    os.connect(og); if (pan) { og.connect(pan); pan.connect(master); } else og.connect(master); os.start(); other = { src: os, g: og, pan };
    // tyres: band-passed noise
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(ctx); n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 6;
    const sg = ctx.createGain(); sg.gain.value = 0;
    n.connect(bp); bp.connect(sg); sg.connect(master); n.start();
    squeal = { bp, g: sg };
    // wind
    const wn = ctx.createBufferSource(); wn.buffer = noiseBuffer(ctx); wn.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const wg = ctx.createGain(); wg.gain.value = 0;
    wn.connect(lp); lp.connect(wg); wg.connect(master); wn.start();
    wind = { lp, g: wg };
    // rain: soft high hiss
    const rn = ctx.createBufferSource(); rn.buffer = noiseBuffer(ctx); rn.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const rg = ctx.createGain(); rg.gain.value = 0;
    rn.connect(hp); hp.connect(rg); rg.connect(master); rn.start();
    rainNode = rg;
    music = createMusic(ctx, master, onSong); music.volume = musicVol; if (musicOn) music.play();
    // turbo: a thin whistle that rises with the revs under full gas
    const tn = ctx.createBufferSource(); tn.buffer = noiseBuffer(ctx); tn.loop = true; const tb = ctx.createBiquadFilter(); tb.type = 'bandpass'; tb.Q.value = 14; const tg = ctx.createGain(); tg.gain.value = 0; tn.connect(tb); tb.connect(tg); tg.connect(master); tn.start(); turbo = { b: tb, g: tg, boost: 0 };
  }
  function loopBuffer(id, rpm, load) { const d = engineLoop(id, rpm, load, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); return b; }
  /** fits the engine of another car */
  function setEngine(id) {
    engId = id; for (const l of eng.loops) { l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); l.src.stop(ctx.currentTime + 0.2); }
    eng.loops = ANCHORS.flatMap((rpm, k) => [1, 0].map(load => { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = loopBuffer(id, rpm, load); src.loop = true; g.gain.value = 0; src.connect(g); g.connect(eng.filt); src.start(); return { src, g, k, load, rpm }; }));
  }
  /** changing up under full gas: a crackle from the exhaust and the sigh of the turbo letting go */
  function shift(strength) {
    if (!ctx || !enabled) return;
    const t = ctx.currentTime;
    for (const d of [0, 0.07, 0.11]) { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuffer(ctx, 0.1); l.type = 'lowpass'; l.frequency.value = 1700; g.gain.setValueAtTime(0.42 * strength * (d ? 0.5 : 1), t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.07); s.connect(l); l.connect(g); g.connect(master); s.start(t + d); }
    const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuffer(ctx, 0.5); l.type = 'bandpass'; l.Q.value = 2.5; l.frequency.setValueAtTime(4200, t); l.frequency.exponentialRampToValueAtTime(1300, t + 0.3); g.gain.setValueAtTime(0.13 * strength, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); s.connect(l); l.connect(g); g.connect(master); s.start(); if (turbo) turbo.boost = 0;
  }
  function crunch(strength) {
    if (!ctx || !enabled) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, 0.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    if (strength > 0.25) for (const [hz, v, len] of [[187, 0.3, 0.4], [313, 0.22, 0.34], [521, 0.16, 0.3], [877, 0.1, 0.22], [1430, 0.07, 0.16]]) {   // sheet metal ringing
      const o = ctx.createOscillator(), m = ctx.createGain(), t0 = ctx.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(hz * (0.92 + Math.random() * 0.16), t0); o.frequency.exponentialRampToValueAtTime(hz * 0.8, t0 + len);
      m.gain.setValueAtTime(v * Math.min(1, strength), t0); m.gain.exponentialRampToValueAtTime(0.0001, t0 + len); o.connect(m); m.connect(master); o.start(); o.stop(t0 + len + 0.02);
    }
    if (strength > 0.75) for (let k = 0; k < 9; k++) {   // glass
      const o = ctx.createOscillator(), m = ctx.createGain(), t0 = ctx.currentTime + 0.05 + Math.random() * 0.45; o.frequency.value = 2600 + Math.random() * 4200; m.gain.setValueAtTime(0.0001, t0); m.gain.linearRampToValueAtTime(0.05, t0 + 0.002); m.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09); o.connect(m); m.connect(master); o.start(t0); o.stop(t0 + 0.12);
    }
    const g = ctx.createGain(); const t = ctx.currentTime;
    g.gain.setValueAtTime(Math.min(1, strength) * 0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    s.connect(lp); lp.connect(g); g.connect(master); s.start(); s.stop(t + 0.5);
  }
  let lastImpact = 0;
  /** a short clean tone (countdown, checkpoints, medals) */
  function beep(freq, len = 0.16) {
    if (!ctx || !enabled) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(master); o.start(); o.stop(t + len + 0.02);
  }
  /** another driver's horn: two notes together, quieter further away */
  function horn(dist) {
    if (!ctx || !enabled) return;
    const v = 0.12 / (1 + dist / 12), t = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); g.connect(master);
    for (const f of [392, 494]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; o.connect(lp); lp.connect(g); o.start(); o.stop(t + 0.42); }
  }
  /** thunder: a long low rumble that rolls away */
  function thunder() {
    if (!ctx || !enabled) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, 4); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    const g = ctx.createGain(), t = ctx.currentTime; lp.frequency.setValueAtTime(420, t); lp.frequency.exponentialRampToValueAtTime(70, t + 3.4);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.08); g.gain.setValueAtTime(0.35, t + 0.5); g.gain.linearRampToValueAtTime(0.5, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
    s.connect(lp); lp.connect(g); g.connect(master); s.start(); s.stop(t + 4);
  }
  return {
    start, beep, shift,
    get engine() { return engId; },
    /** the engine of the nearest other car: o = { d: metres away, side: -1 left .. 1 right, v: its speed, closing: m/s towards you } or null */
    pass(o) {
      if (!other) return; const t = ctx.currentTime;
      if (!o || !enabled) { other.g.gain.setTargetAtTime(0, t, 0.15); return; }
      other.g.gain.setTargetAtTime(0.16 / (1 + (o.d / 7) ** 2), t, 0.08); other.src.playbackRate.setTargetAtTime((0.45 + o.v * 0.026) * 340 / (340 - Math.max(-60, Math.min(60, o.closing))), t, 0.06);
      if (other.pan) other.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, o.side)), t, 0.06);
    },
    /** the page went to the background (or came back): all sound stops, the music too */
    set away(v) { if (ctx) { if (v) ctx.suspend(); else ctx.resume(); } },
    get state() { return ctx ? ctx.state : 'off'; },
    get music() { return music; },
    set musicOn(v) { musicOn = !!v; if (music) { if (musicOn) music.play(); else music.stop(); } },
    set musicVolume(v) { musicVol = v; if (music) music.volume = v; },
    nextSong() { if (music && musicOn) music.next(); }, horn, thunder,
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; if (master) master.gain.value = enabled ? volume : 0; },
    set volume(v) { volume = v; if (master && enabled) master.gain.value = volume; },
    /** how hard it rains, 0..1 */
    set rain(v) { rainOn = Number(v) || 0; },
    /** call every frame with the car state; inside = cockpit view (engine louder, wind quieter) */
    update(c, paused, inside) {
      if (!ctx) return;
      const t = ctx.currentTime, sm = 0.05;
      if (rainNode) rainNode.gain.setTargetAtTime(rainOn * (inside ? 0.09 : 0.065), t, 0.3);
      if (music) music.low = paused;
      if (turbo) { const red = c.spec.engine.redline, want = paused ? 0 : c.boosting ? 2.6 : c.throttle * Math.max(0, c.rpm / red - 0.35); turbo.boost += (want - turbo.boost) * 0.08; turbo.g.gain.setTargetAtTime(turbo.boost * 0.075, t, 0.05); turbo.b.frequency.setTargetAtTime(2200 + turbo.boost * 5200, t, 0.05); }
      if (paused) { eng.g.gain.setTargetAtTime(0, t, 0.05); other.g.gain.setTargetAtTime(0, t, 0.05); squeal.g.gain.setTargetAtTime(0, t, 0.05); wind.g.gain.setTargetAtTime(0, t, 0.05); return; }
      if (c.spec.id !== engId) setEngine(c.spec.id);
      const mix = blend(c.rpm), on = Math.min(1, c.throttle * 1.15), rough = 1 + (1 - (c.power ?? 1)) * (Math.random() - 0.5) * 0.35;   // (a damaged engine runs unevenly)
      for (const l of eng.loops) { l.src.playbackRate.setTargetAtTime(c.rpm / l.rpm * rough, t, 0.025); l.g.gain.setTargetAtTime(mix[l.k] * (l.load ? Math.sqrt(on) : Math.sqrt(1 - on) * 0.75), t, 0.04); }
      eng.filt.frequency.setTargetAtTime((inside ? 1500 : 3200) + c.throttle * 3800 + c.rpm * 0.3, t, sm);
      eng.g.gain.setTargetAtTime((0.42 + c.throttle * 0.45) * (inside ? 1.15 : 1), t, sm);
      const slide = Math.max(c.rearSlide * Math.min(1, c.speed / 6), Math.min(1, Math.abs(c.slip) * 2.2) * Math.min(1, c.speed / 8), c.braking > 0.6 && c.speed > 8 ? 0.35 : 0);
      squeal.g.gain.setTargetAtTime(slide > 0.15 ? Math.min(0.22, (slide - 0.15) * 0.3) : 0, t, 0.06);
      squeal.bp.frequency.setTargetAtTime(1100 + Math.min(500, c.speed * 12), t, 0.1);
      wind.g.gain.setTargetAtTime(Math.min(0.12, c.speed * c.speed / 9000) * (inside ? 0.5 : 1), t, 0.2);
      wind.lp.frequency.setTargetAtTime(300 + c.speed * 18, t, 0.2);
      if (c.impact > 2.5 && performance.now() - lastImpact > 250) { lastImpact = performance.now(); crunch(c.impact / 15); }
    }
  };
}
