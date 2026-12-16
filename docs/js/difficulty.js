/* COLOR PANIC: difficulty progression. Turns a round number into tiles, palette, timer and the rules that may
   appear. Pure logic, tested in tests/logic.test.js.
   Balance (2.0): the timer shrinks smoothly (fast at first, slower later) instead of in a straight line, bigger
   boards get extra looking time, a newly unlocked rule gets a little extra time, and after every BOSS round comes
   a calm "breather" round. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  // rules allowed as the base of a combined (MYSTERY / boss) challenge
  const COMBO_BASES = ['basic', 'match', 'reverse', 'fake', 'double', 'switch', 'moving', 'memory'];

  CP.Difficulty = {
    // number of tiles on the board
    tiles(round) { return round < 14 ? 4 : round < 34 ? 6 : round < 55 ? 9 : 12; },
    // how many different colours can appear (the first ones are the easiest to tell apart)
    paletteSize(round) { return round < 8 ? 4 : round < 20 ? 5 : round < 45 ? 6 : 8; },
    // base seconds for a challenge: a smooth curve from startTime down towards minTime (never below it).
    // ENDLESS keeps going after round 60: the floor slowly drops to endlessMinTime.
    baseTime(round, endless) {
      let floor = T.minTime;
      if (endless && round > 60) floor = Math.max(T.endlessMinTime, T.minTime - (round - 60) * 0.005);
      return floor + (T.startTime - T.minTime) * Math.exp(-round / 30);
    },
    // extra seconds to find a tile on bigger boards
    searchTime(tiles) { return Math.max(0, tiles - 4) * T.searchPerTile; },
    // background distractions start late in the game
    distractions(round) { return round >= 45; },
    // faster transitions between challenges as the game goes on (ms)
    gap(round) { return Math.max(110, 260 - round * 3); },
    unlocked(round) { return CP.MECH_ORDER.filter(id => CP.MECHANICS[id].at <= round); },
    isBoss(round) { return round > 0 && round % T.bossEvery === 0; },
    // the round after a boss is a calm basic round
    isBreather(round) { return round > 1 && round % T.bossEvery === 1; },

    // Choose a mechanic for this round. New mechanics get extra weight for the first rounds after unlocking,
    // the same special mechanic never comes 3 times in a row, and plain rounds stay common so the game breathes.
    chooseMechanic(round, rng, history) {
      const list = this.unlocked(round);
      if (list.length === 1) return 'basic';
      const last2 = (history || []).slice(-2);
      const weights = list.map(id => {
        const m = CP.MECHANICS[id];
        if (id === 'basic') return Math.max(1.2, 4 - list.length * 0.45);
        let w = 1;
        if (round - m.at < 4) w = 3;                       // just unlocked: show it more so the player learns it
        if (last2.length === 2 && last2[0] === id && last2[1] === id) w = 0;
        return w;
      });
      const sum = weights.reduce((a, b) => a + b, 0);
      let r = rng() * sum;
      for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r <= 0 && weights[i] > 0) return list[i]; }
      return 'basic';
    },

    // the exact parameters for one round. opts: { endless, mods: ['fake'|'moving'], boss }
    params(round, rng, history, forced, opts) {
      opts = opts || {};
      const mech = forced || this.chooseMechanic(round, rng, history);
      const mods = (opts.mods || []).filter(m => CP.MODS[m] && CP.MODS[m].on.includes(mech));
      const tiles = opts.tiles || this.tiles(round);
      const m = CP.MECHANICS[mech];
      let time = this.baseTime(round, opts.endless) + (T.extraTime[mech] || 0) + this.searchTime(tiles) + mods.length * T.modTime;
      if (mech !== 'basic' && round - m.at >= 0 && round - m.at < 4) time += T.learnBonus;
      if (opts.boss) time += T.bossBonus;
      return {
        round, mech, mods, tiles, boss: !!opts.boss,
        palette: CP.COLORS.slice(0, opts.palette || this.paletteSize(round)).map(c => c.id),
        time: Math.round(time * 100) / 100,
        distract: this.distractions(round) && !opts.boss,
        gap: this.gap(round)
      };
    },

    // the rules that may be combined with `base`, from a list of allowed mods
    modsFor(base, allowed) { return allowed.filter(m => CP.MODS[m].on.includes(base)); },

    // BOSS round: a bigger board and up to two combined rules, using only rules the player has already met
    bossParams(round, rng, opts) {
      const unlocked = this.unlocked(round);
      const bases = unlocked.filter(id => ['basic', 'match', 'reverse', 'double', 'switch'].includes(id));
      const mech = CP.pick(rng, bases);
      const mods = this.modsFor(mech, ['fake', 'moving'].filter(id => unlocked.includes(id)));
      const nextTier = Math.min(12, this.tiles(round + 20));
      return this.params(round, rng, null, mech, Object.assign({}, opts, {
        boss: true, mods: CP.shuffle(rng, mods).slice(0, 2), tiles: nextTier, palette: Math.min(8, this.paletteSize(round) + 1)
      }));
    },

    // MYSTERY mode: every round is a random mix of rules, revealed when it starts. Starts mild (one rule,
    // small board) and adds combined rules and bigger boards as the run goes on.
    mysteryParams(round, rng, history) {
      const eff = Math.round(round * 1.3);                   // boards and colours grow a bit faster than Classic
      let base;
      do { base = CP.pick(rng, COMBO_BASES); } while ((history || []).slice(-1)[0] === base && rng() < 0.7);
      const maxMods = round < 5 ? (rng() < 0.4 ? 1 : 0) : round < 15 ? 1 : (rng() < 0.5 ? 2 : 1);
      const mods = CP.shuffle(rng, this.modsFor(base, ['fake', 'moving'])).slice(0, maxMods);
      const p = this.params(eff, rng, null, base, { mods, tiles: this.tiles(eff), palette: this.paletteSize(eff) });
      // the rule is a surprise, so it always gets the "just learned" bonus plus a little more
      p.time = Math.round((p.time + 0.35) * 100) / 100;
      p.round = round;
      return p;
    },

    COMBO_BASES
  };
})(typeof window !== 'undefined' ? window : globalThis);
