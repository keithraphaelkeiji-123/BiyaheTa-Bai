/* COLOR PANIC: builds one challenge and judges taps. Pure logic, fully tested in tests/logic.test.js.
   A challenge = which colour sits on each tile, what the target is, and the rule that decides a correct tap. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  // Fill n tiles: `required` colours with exact counts, the rest from `others` (spread as evenly as possible).
  function board(n, required, others, rng) {
    const tiles = [];
    for (const id in required) for (let i = 0; i < required[id]; i++) tiles.push(id);
    const pool = CP.shuffle(rng, others);
    let k = 0;
    while (tiles.length < n) { tiles.push(pool[k % pool.length]); k++; }
    return CP.shuffle(rng, tiles);
  }

  CP.Challenge = {
    build(p, rng) {
      const pal = p.palette, n = p.tiles;
      const target = CP.pick(rng, pal);
      const others = pal.filter(c => c !== target);
      const ch = { mech: p.mech, round: p.round, time: p.time, target, need: 1, tiles: null };
      switch (p.mech) {
        case 'reverse': {
          // some tiles are the forbidden colour, at least one is safe
          const bad = Math.max(1, Math.min(n - 1, Math.round(n / 2) + CP.randInt(rng, 2) - 1));
          ch.tiles = board(n, { [target]: bad }, others, rng);
          break;
        }
        case 'double':
          ch.need = 2;
          ch.tiles = board(n, { [target]: 2 }, others, rng);
          break;
        case 'switch': {
          const t2 = CP.pick(rng, others);
          ch.target2 = t2;
          ch.switchAt = p.time * T.switchAt;
          ch.tiles = board(n, { [target]: 1, [t2]: 1 }, others.filter(c => c !== t2), rng);
          break;
        }
        case 'fake': {
          ch.tiles = board(n, { [target]: 1 }, others, rng);
          // the ink is a colour that is on the board but is NOT the answer: a trap, never a contradiction
          ch.ink = CP.pick(rng, ch.tiles.filter(c => c !== target));
          break;
        }
        case 'moving':
          ch.moveEvery = T.moveEvery;
          ch.tiles = board(n, { [target]: 1 }, others, rng);
          break;
        case 'memory':
          ch.showTime = T.memoryShow;
          ch.tiles = board(n, { [target]: 1 }, others, rng);
          break;
        default: // basic, match
          ch.tiles = board(n, { [target]: 1 }, others, rng);
      }
      // ---- combined rules (MYSTERY mode, boss rounds) ----
      ch.mods = (p.mods || []).filter(m => CP.MODS[m] && CP.MODS[m].on.includes(p.mech));
      if (ch.mods.includes('moving')) ch.moveEvery = T.moveEvery;
      if (ch.mods.includes('fake')) {
        // the word is painted in a colour that is on the board but is never an answer to the word
        const avoid = [target, ch.target2];
        ch.ink = CP.pick(rng, ch.tiles.filter(c => !avoid.includes(c)));
      }
      ch.boss = !!p.boss;
      // MOVING shuffles use their own seeded generator, so a challenge plays the same for everyone (codes, daily)
      ch.shuffleSeed = Math.floor(rng() * 4294967296);
      return ch;
    },

    // a readable name for the rule(s), e.g. "REVERSE + FAKE INK + MOVING"
    title(ch) { return [CP.t(CP.MECHANICS[ch.mech].title)].concat((ch.mods || []).map(m => CP.t(CP.MODS[m].title))).join(' + '); },

    // the colour that counts as the target at `elapsed` seconds into the round
    currentTarget(ch, elapsed) { return ch.mech === 'switch' && elapsed >= ch.switchAt ? ch.target2 : ch.target; },

    isCorrect(ch, colorId, elapsed) {
      if (ch.mech === 'reverse') return colorId !== ch.target;
      return colorId === this.currentTarget(ch, elapsed);
    },

    // how many tiles on the board are correct right now (used by tests and the fairness check)
    correctCount(ch, elapsed) { return ch.tiles.filter(c => this.isCorrect(ch, c, elapsed || 0)).length; },

    // Fairness check: used by the game before showing a challenge (and in tests)
    isFair(ch) {
      if (!ch.tiles || ch.tiles.length < 2) return false;
      const cnt = this.correctCount(ch, 0);
      if (ch.mech === 'reverse') return cnt >= 1 && cnt < ch.tiles.length;
      if (ch.mech === 'double') return cnt === 2;
      if (ch.mech === 'switch') return cnt === 1 && this.correctCount(ch, ch.switchAt) === 1 && ch.target !== ch.target2;
      if (ch.ink !== undefined && !(ch.tiles.includes(ch.ink) && ch.ink !== ch.target && ch.ink !== ch.target2)) return false;
      if (ch.mech === 'fake') return cnt === 1;
      return cnt === 1;
    },

    // Instruction text for the screen: { main, sub, ink (colour id for the main text), swatch (colour id) }
    describe(ch, elapsed, phase) {
      const d = this.describeBase(ch, elapsed, phase), mods = ch.mods || [];
      if (mods.includes('fake') && ch.mech !== 'fake' && d.main && d.main !== '?') {
        d.ink = ch.ink; d.fake = true; d.sub = CP.t('READ THE WORD') + (d.sub ? ' · ' + d.sub : '');
      }
      if (mods.includes('moving') && ch.mech !== 'moving') d.sub = (d.sub ? d.sub + ' · ' : '') + CP.t('FOLLOW IT!');
      return d;
    },
    describeBase(ch, elapsed, phase) {
      const cur = this.currentTarget(ch, elapsed || 0), c = CP.t(CP.COLOR[cur].name), t = CP.t;
      switch (ch.mech) {
        case 'match': return { main: '', sub: t('TAP THIS COLOR'), swatch: cur };
        case 'reverse': return { main: t('NOT {c}', { c }), sub: t('TAP ANY OTHER COLOR'), ink: cur, strike: true };
        case 'fake': return { main: c, sub: t('TAP THE WORD, NOT THE INK'), ink: ch.ink, fake: true };
        case 'double': return { main: t('BOTH {c}', { c }), sub: t('TAP 2 TILES'), ink: cur };
        case 'switch': return elapsed >= ch.switchAt ? { main: t('TAP {c}', { c }), sub: t('SWITCHED!'), ink: cur, alert: true } : { main: t('TAP {c}', { c }), sub: t('WAIT FOR IT...'), ink: cur };
        case 'moving': return { main: t('TAP {c}', { c }), sub: t('FOLLOW IT!'), ink: cur };
        case 'memory': return phase === 'show' ? { main: '', sub: t('REMEMBER THIS COLOR'), swatch: cur } : { main: '?', sub: t('TAP THE COLOR YOU SAW') };
        default: return { main: t('TAP {c}', { c }), sub: '', ink: cur };
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
