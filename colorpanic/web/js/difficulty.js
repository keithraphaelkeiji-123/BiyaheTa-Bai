/* COLOR PANIC: difficulty progression. Turns a round number into tiles, palette, timer and the mechanics
   that may appear. Pure logic. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  CP.Difficulty = {
    // number of tiles on the board
    tiles(round) { return round < 14 ? 4 : round < 34 ? 6 : round < 55 ? 9 : 12; },
    // how many different colours can appear (the first ones are the easiest to tell apart)
    paletteSize(round) { return round < 8 ? 4 : round < 20 ? 5 : round < 45 ? 6 : 8; },
    // base seconds for a challenge
    baseTime(round) { return Math.max(T.minTime, T.startTime - round * T.timeStep); },
    // background distractions start late in the game
    distractions(round) { return round >= 45; },
    // faster transitions between challenges as the game goes on (ms)
    gap(round) { return Math.max(110, 260 - round * 3); },
    unlocked(round) { return CP.MECH_ORDER.filter(id => CP.MECHANICS[id].at <= round); },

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

    // the exact parameters for one round
    params(round, rng, history, forced) {
      const mech = forced || this.chooseMechanic(round, rng, history);
      return {
        round,
        mech,
        tiles: this.tiles(round),
        palette: CP.COLORS.slice(0, this.paletteSize(round)).map(c => c.id),
        time: this.baseTime(round) + (T.extraTime[mech] || 0),
        distract: this.distractions(round),
        gap: this.gap(round)
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
