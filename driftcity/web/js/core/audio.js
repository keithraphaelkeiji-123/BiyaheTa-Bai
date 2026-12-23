// DRIFT CITY: sounds made in code with the Web Audio API (no recordings): an engine whose pitch follows the
// revs and gets louder and brighter with throttle, tyre squeal while sliding, wind at speed and a crunch on
// impacts. Starts after the first tap/key (browsers only allow sound after the player does something).
export function createAudio() {
  let ctx = null, master = null, eng = null, squeal = null, wind = null, rainNode = null, rainOn = 0, enabled = true, volume = 0.8;
  function noiseBuffer(c, secs = 2) {
    const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? volume : 0; master.connect(ctx.destination);
    // engine: two detuned saw waves + a sub square, through a low-pass filter and a little distortion
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'square'; o2.detune.value = 9;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 2.2;
    const shaper = ctx.createWaveShaper(); const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2); } shaper.curve = curve;
    const g = ctx.createGain(); g.gain.value = 0;
    const g3 = ctx.createGain(); g3.gain.value = 0.5;
    o1.connect(filt); o2.connect(filt); o3.connect(g3); g3.connect(filt); filt.connect(shaper); shaper.connect(g); g.connect(master);
    o1.start(); o2.start(); o3.start();
    eng = { o1, o2, o3, filt, g };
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
  }
  function crunch(strength) {
    if (!ctx || !enabled) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, 0.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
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
    start, beep, horn, thunder,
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
      if (paused) { eng.g.gain.setTargetAtTime(0, t, 0.05); squeal.g.gain.setTargetAtTime(0, t, 0.05); wind.g.gain.setTargetAtTime(0, t, 0.05); return; }
      const f = c.rpm / 60 * 2;   // a four-cylinder fires twice per turn
      eng.o1.frequency.setTargetAtTime(f, t, sm); eng.o2.frequency.setTargetAtTime(f, t, sm); eng.o3.frequency.setTargetAtTime(f / 2, t, sm);
      eng.filt.frequency.setTargetAtTime(380 + c.throttle * 1500 + c.rpm * 0.12, t, sm);
      eng.g.gain.setTargetAtTime((0.05 + c.throttle * 0.09) * (inside ? 1.25 : 1), t, sm);
      const slide = Math.max(c.rearSlide * Math.min(1, c.speed / 6), Math.min(1, Math.abs(c.slip) * 2.2) * Math.min(1, c.speed / 8), c.braking > 0.6 && c.speed > 8 ? 0.35 : 0);
      squeal.g.gain.setTargetAtTime(slide > 0.15 ? Math.min(0.22, (slide - 0.15) * 0.3) : 0, t, 0.06);
      squeal.bp.frequency.setTargetAtTime(1100 + Math.min(500, c.speed * 12), t, 0.1);
      wind.g.gain.setTargetAtTime(Math.min(0.12, c.speed * c.speed / 9000) * (inside ? 0.5 : 1), t, 0.2);
      wind.lp.frequency.setTargetAtTime(300 + c.speed * 18, t, 0.2);
      if (c.impact > 2.5 && performance.now() - lastImpact > 250) { lastImpact = performance.now(); crunch(c.impact / 15); }
    }
  };
}
