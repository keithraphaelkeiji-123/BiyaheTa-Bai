/* COLOR PANIC: colours, symbols, mechanics and tuning numbers. Pure data, no screen code. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // ---- translation: CP.t('Play {n} games', { n: 3 }) ----
  // Text is looked up by its English wording in the dictionaries added by i18n.js (Filipino, Cebuano).
  // Anything without a translation simply stays English, so a missing entry can never break the game.
  CP.lang = 'en';
  CP.DICT = CP.DICT || {};
  CP.t = (text, vars) => {
    let s = text;
    const d = CP.DICT[CP.lang];
    if (d && Object.prototype.hasOwnProperty.call(d, text)) s = d[text];
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return s;
  };

  // Each colour has a name, a neon value and its own symbol (for colourblind players).
  // Order matters: the first 4 are the easy, very different colours; later ones are added as the game gets harder.
  CP.COLORS = [
    { id: 'red', name: 'RED', hex: '#ff3b5c', sym: 'circle' },
    { id: 'blue', name: 'BLUE', hex: '#3d7bff', sym: 'square' },
    { id: 'green', name: 'GREEN', hex: '#2fe08a', sym: 'triangle' },
    { id: 'yellow', name: 'YELLOW', hex: '#ffd93b', sym: 'diamond' },
    { id: 'purple', name: 'PURPLE', hex: '#a45cff', sym: 'star' },
    { id: 'orange', name: 'ORANGE', hex: '#ff8a2b', sym: 'plus' },
    { id: 'pink', name: 'PINK', hex: '#ff4fd1', sym: 'heart' },
    { id: 'cyan', name: 'CYAN', hex: '#22e3f2', sym: 'hexagon' }
  ];
  CP.COLOR = {};
  CP.COLORS.forEach(c => { CP.COLOR[c.id] = c; });

  // SVG paths for the symbols, drawn in a 24x24 box.
  CP.SYMBOLS = {
    circle: '<circle cx="12" cy="12" r="7.5"/>',
    square: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    triangle: '<path d="M12 4 L20.5 19 L3.5 19 Z"/>',
    diamond: '<path d="M12 3 L21 12 L12 21 L3 12 Z"/>',
    star: '<path d="M12 3.2 L14.6 9 L20.8 9.5 L16 13.6 L17.5 19.8 L12 16.5 L6.5 19.8 L8 13.6 L3.2 9.5 L9.4 9 Z"/>',
    plus: '<path d="M9.5 4 H14.5 V9.5 H20 V14.5 H14.5 V20 H9.5 V14.5 H4 V9.5 H9.5 Z"/>',
    heart: '<path d="M12 20 C5 15 3 11.5 3 8.6 C3 6 5 4 7.5 4 C9.4 4 11 5.2 12 6.8 C13 5.2 14.6 4 16.5 4 C19 4 21 6 21 8.6 C21 11.5 19 15 12 20 Z"/>',
    hexagon: '<path d="M12 3 L19.8 7.5 L19.8 16.5 L12 21 L4.2 16.5 L4.2 7.5 Z"/>'
  };
  CP.symbolSVG = (sym, cls) => '<svg class="' + (cls || 'sym') + '" viewBox="0 0 24 24" aria-hidden="true">' + CP.SYMBOLS[sym] + '</svg>';

  // Mechanics, in the order they unlock (round = number of correct answers so far in the run).
  CP.MECHANICS = {
    basic: { at: 0, title: 'TAP THE COLOR', help: 'Tap the tile with the named color.' },
    match: { at: 5, title: 'MATCH', help: 'No words: tap the tile with the color shown.' },
    reverse: { at: 10, title: 'REVERSE', help: 'Tap ANY tile EXCEPT the named color.' },
    fake: { at: 16, title: 'FAKE INK', help: 'Read the WORD, ignore the ink color.' },
    double: { at: 21, title: 'DOUBLE', help: 'Two tiles match. Tap BOTH.' },
    switch: { at: 26, title: 'SWITCH', help: 'Watch out: the target changes mid-round!' },
    moving: { at: 31, title: 'MOVING', help: 'The tiles shuffle. Follow your color.' },
    memory: { at: 37, title: 'MEMORY', help: 'Remember the color. It will hide!' }
  };
  CP.MECH_ORDER = Object.keys(CP.MECHANICS);

  CP.TUNE = {
    startTime: 3.6,        // seconds per challenge at round 0
    timeStep: 0.04,        // seconds less per round
    minTime: 1.35,         // never shorter than this
    extraTime: { double: 1.0, switch: 0.9, memory: 0.5, moving: 0.45, fake: 0.35, reverse: 0.25, match: 0, basic: 0 },
    memoryShow: 1.1,       // seconds the memory color is shown (timer stopped)
    introTime: 1.5,        // seconds the "NEW RULE" card stays (timer stopped)
    switchAt: 0.42,        // fraction of the time after which a SWITCH happens
    moveEvery: 0.95,       // seconds between shuffles in MOVING
    dailyRound: 24,        // the daily challenge uses this fixed difficulty
    dailyLength: 20,       // challenges in the daily challenge
    dailyTarget: 12,       // correct answers needed for the daily reward
    multStep: 5,           // every 5 in a row adds +0.5x
    multMax: 4,
    // --- 2.0 ---
    searchPerTile: 0.07,   // extra seconds per tile above 4 (bigger boards need more looking time)
    learnBonus: 0.3,       // extra seconds for a rule's first rounds after it unlocks
    bossEvery: 10,         // a BOSS round after every 10 correct answers (Classic, Endless, Mystery)
    bossBonus: 0.6,        // extra seconds for a boss round
    endlessLives: 3,       // ENDLESS: lives at the start (and the maximum)
    lifeEvery: 30,         // ENDLESS: +1 life every 30 correct answers
    endlessMinTime: 1.15,  // ENDLESS: after round 60 the timer may shrink to this
    rushTime: 60,          // 60-SECOND RUSH: length of a run
    rushPenalty: 3,        // RUSH: seconds lost for a mistake
    modTime: 0.45,         // extra seconds per combined rule (MYSTERY, bosses)
    revealTime: 1.0,       // MYSTERY: seconds the hidden rule is revealed before the timer starts
    codeLength: 25,        // CHALLENGE CODE: challenges in one code
    freezeTime: 3,         // TIME FREEZE: seconds the timer stops
    powerCap: 5,           // max of each power-up you can hold
    perfectFrac: 0.75      // answers with at least 75% of the time left count as PERFECT
  };

  // Rules that can be ADDED on top of another rule (MYSTERY mode and boss rounds).
  CP.MODS = {
    fake: { title: 'FAKE INK', on: ['basic', 'reverse', 'double', 'switch', 'moving'] },
    moving: { title: 'MOVING', on: ['basic', 'match', 'reverse', 'fake', 'double', 'switch', 'memory'] }
  };

  // Game modes. power: power-ups allowed; boss: boss rounds; ghost: race your best run; lives: mistakes allowed + 1.
  CP.MODES = {
    normal: { name: 'CLASSIC', lives: 1, boss: true, power: true, ghost: true, desc: 'One mistake ends the run. New rules unlock as you score.' },
    endless: { name: 'ENDLESS', lives: 3, boss: true, power: true, ghost: true, desc: '3 lives, no limit. It keeps getting harder. +1 life every 30 correct.' },
    rush: { name: '60-SECOND RUSH', lives: 0, boss: false, power: true, ghost: true, desc: 'Score as much as you can in 60 seconds. A mistake costs 3 seconds.' },
    mystery: { name: 'MYSTERY', lives: 1, boss: true, power: true, ghost: true, desc: 'Every round hides a surprise mix of rules. Revealed when it starts.' },
    code: { name: 'CHALLENGE CODE', lives: 1, boss: false, power: false, ghost: false, desc: 'Same 25 challenges for you and a friend. Compare scores.' },
    daily: { name: 'DAILY', lives: 1, boss: false, power: false, ghost: false },
    practice: { name: 'PRACTICE', lives: 0, boss: false, power: false, ghost: false },
    tutorial: { name: 'TUTORIAL', lives: 0, boss: false, power: false, ghost: false }
  };
})(typeof window !== 'undefined' ? window : globalThis);
