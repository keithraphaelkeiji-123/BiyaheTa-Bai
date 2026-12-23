// DRIFT CITY: the radio. Three original night-drive tracks, played live by code with the Web Audio API (no
// recordings): drums, a driving bass, warm pads, an arpeggio and a lead that comes and goes. The notes of each
// track are plain data below (songAt is tested in Node); the player writes them a little ahead of time.
const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = s => { const m = s.match(/([A-G]#?)(\d)/); return N[m[1]] + 12 * (Number(m[2]) + 1); };
const ch = s => s.split(' ').map(midi);
export const SONGS = [
  { name: 'Lantern Street', bpm: 102, chords: [['A2', ch('A3 C4 E4 G4')], ['F2', ch('A3 C4 F4 G4')], ['C3', ch('G3 C4 E4 B4')], ['G2', ch('G3 B3 D4 A4')]],
    bass: 'x.xxx.x.x.xxx.xx', arp: [0, 1, 2, 3, 2, 1, 2, 3], lead: 'E5 . . D5 C5 . A4 . . . C5 . D5 . . . E5 . . G5 E5 . D5 . . . . . . . . .', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx' },
  { name: 'Wet Asphalt', bpm: 88, chords: [['D2', ch('F3 A3 C4 E4')], ['A#1', ch('F3 A#3 D4 A4')], ['G2', ch('G3 A#3 D4 F4')], ['A1', ch('G3 A3 C#4 E4')]],
    bass: 'x..x..x...x.x...', arp: [0, 2, 1, 3], lead: 'A4 . . . . . F4 . G4 . . . A4 . C5 . . . . . A4 . G4 . F4 . . . . . . .', kick: 'x......x..x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' },
  { name: 'Redline', bpm: 124, chords: [['E2', ch('E3 G3 B3 D4')], ['C2', ch('E3 G3 C4 D4')], ['D2', ch('F#3 A3 D4 E4')], ['B1', ch('F#3 B3 D4 F#4')]],
    bass: 'xxxxxxxxxxxxxxxx', arp: [0, 1, 3, 2], lead: 'B4 . D5 . E5 . . . G5 . F#5 . E5 . D5 . B4 . . . . . . . A4 . B4 . D5 . . .', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' }
];
export const BARS = 32;   // a song is 32 bars, then the next one plays

/** everything that sounds on one sixteenth note of a song: { kick, snare, hat, bass, arp, lead, pad, end } (notes as MIDI numbers) */
export function songAt(song, step) {
  const bar = Math.floor(step / 16), s = step % 16, [root, chord] = song.chords[Math.floor(bar / 2) % 4 === 3 && bar % 2 ? 3 : bar % 4], on = p => p[s] === 'x';
  const full = bar >= 4 && bar < 30, drums = bar >= 2 && bar % 16 !== 15, lead = song.lead.split(' ')[step % 32];
  return {
    kick: drums && on(song.kick), snare: full && on(song.snare), hat: bar >= 2 && on(song.hat),
    bass: bar >= 1 && on(song.bass) ? midi(root) + (s % 8 === 6 ? 12 : 0) : 0,
    arp: (bar >= 4 || s % 2 === 0) ? chord[song.arp[s % song.arp.length]] + 12 : 0,
    lead: (bar >= 8 && bar < 16) || (bar >= 20 && bar < 30) ? (lead !== '.' ? midi(lead) : 0) : 0,
    pad: s === 0 ? chord : null, end: bar >= BARS
  };
}

/** plays into `out` (an audio node). api: play(), stop(), next(); onSong(name) tells which track starts */
export function createMusic(ctx, out, onSong = () => {}) {
  const hz = m => 440 * 2 ** ((m - 69) / 12), bus = ctx.createGain(), duck = ctx.createGain(); bus.gain.value = 0; const press = ctx.createDynamicsCompressor(), gain = ctx.createGain(); gain.gain.value = 2.1; press.threshold.value = -10; press.ratio.value = 8; press.attack.value = 0.004; press.release.value = 0.16; duck.connect(bus); bus.connect(gain); gain.connect(press); press.connect(out);
  // an echo for the arpeggio and the lead
  const echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain(); back.gain.value = 0.38; wet.gain.value = 0.3; echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(duck);
  const noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  let song = 0, step = 0, at = 0, timer = null, volume = 0.5, low = false;
  function tone(type, f, t, len, vol, cut, to, det = 0) {
    const o = ctx.createOscillator(), l = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(l); l.connect(g); g.connect(duck); if (to) g.connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(t, len, vol, type, f) { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(l); l.connect(g); g.connect(bus); s.start(t); s.stop(t + len); }
  function write(t) {
    const S = SONGS[song], e = songAt(S, step), six = 15 / S.bpm;
    if (e.end) { song = (song + 1) % SONGS.length; step = 0; echo.delayTime.value = 45 / SONGS[song].bpm; onSong(SONGS[song].name); return write(t); }
    if (e.kick) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); g.gain.setValueAtTime(0.75, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.28); duck.gain.setValueAtTime(0.45, t); duck.gain.linearRampToValueAtTime(1, t + 0.2); }
    if (e.snare) { hiss(t, 0.2, 0.32, 'highpass', 1400); tone('triangle', 190, t, 0.12, 0.22, 2000); }
    if (e.hat) hiss(t, 0.05, 0.1, 'highpass', 7000);
    if (e.bass) { tone('sawtooth', hz(e.bass), t, six * 1.5, 0.24, 700); tone('square', hz(e.bass - 12), t, six * 1.5, 0.12, 300); }
    if (e.arp) tone('square', hz(e.arp), t, six * 1.1, 0.035, 2600, echo);
    if (e.lead) for (const d of [-7, 7]) tone('sawtooth', hz(e.lead), t, six * 3.4, 0.055, 3200, echo, d);
    if (e.pad) for (const m of e.pad) for (const d of [-9, 9]) { const o = ctx.createOscillator(), l = ctx.createBiquadFilter(), g = ctx.createGain(), len = six * 16; o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; l.type = 'lowpass'; l.frequency.value = 850; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + len * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.08); o.connect(l); l.connect(g); g.connect(duck); o.start(t); o.stop(t + len * 1.1); }
    step++; at += six;
  }
  const fill = () => { if (at < ctx.currentTime) at = ctx.currentTime + 0.06; while (at < ctx.currentTime + 0.35) write(at); };
  const level = () => bus.gain.setTargetAtTime(timer ? volume * (low ? 0.45 : 1) : 0, ctx.currentTime, 0.15);
  const api = {
    get playing() { return !!timer; }, get song() { return SONGS[song].name; },
    set volume(v) { volume = v; level(); },
    /** quieter while a menu is open */
    set low(v) { if (v !== low) { low = v; level(); } },
    play() { if (timer) return; echo.delayTime.value = 45 / SONGS[song].bpm; timer = setInterval(fill, 90); fill(); level(); onSong(SONGS[song].name); },
    stop() { clearInterval(timer); timer = null; level(); },
    fill,
    next() { song = (song + 1) % SONGS.length; step = 0; if (timer) { echo.delayTime.value = 45 / SONGS[song].bpm; onSong(SONGS[song].name); } }
  };
  return api;
}
