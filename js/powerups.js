/* COLOR PANIC: power-ups. Pure logic, tested in tests/logic.test.js.
   TIME FREEZE  stops the timer for a few seconds.
   SECOND CHANCE  arm it, and your next mistake this run is forgiven (streak still resets).
   HINT  dims some of the wrong tiles (never all of them, so you still have to choose).
   Rules that keep them fair: each power-up can be used at most once per run, you hold at most 5 of each, they are
   earned by playing (boss rounds, level-ups, weekly goals) and they are switched off in Daily and Challenge Code
   runs so those scores stay comparable. The game is fully winnable without them. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;

  CP.POWERUPS = {
    freeze: { name: 'TIME FREEZE', icon: '❄️', help: 'Stops the timer for ' + T.freezeTime + ' seconds.' },
    chance: { name: 'SECOND CHANCE', icon: '🛡️', help: 'Arm it: your next mistake this run is forgiven.' },
    hint: { name: 'HINT', icon: '💡', help: 'Dims some wrong tiles. You still choose.' }
  };
  CP.POWER_ORDER = ['freeze', 'chance', 'hint'];

  CP.Power = {
    // a fresh "used this run" record
    newRun() { return { freeze: false, chance: false, hint: false, armed: false }; },
    allowed(mode) { return !!(CP.MODES[mode] && CP.MODES[mode].power); },
    canUse(inv, used, id, mode) { return this.allowed(mode) && !!CP.POWERUPS[id] && (inv[id] || 0) > 0 && !used[id]; },
    // spend one: returns true when it was used
    use(inv, used, id, mode) {
      if (!this.canUse(inv, used, id, mode)) return false;
      inv[id] -= 1; used[id] = true;
      if (id === 'chance') used.armed = true;
      return true;
    },
    // give one (respecting the cap); returns true if it was added
    grant(inv, id) {
      if (!CP.POWERUPS[id]) return false;
      if ((inv[id] || 0) >= T.powerCap) return false;
      inv[id] = (inv[id] || 0) + 1;
      return true;
    },
    // the power-up you hold the fewest of (so rewards stay varied); ties in the fixed order
    leastHeld(inv) { return CP.POWER_ORDER.slice().sort((a, b) => (inv[a] || 0) - (inv[b] || 0))[0]; },
    // HINT: indexes of tiles to dim. Dims half of the wrong tiles (rounded down) but always leaves at least one
    // wrong tile, so the hint helps without giving the answer away.
    hintTiles(ch, elapsed, rng) {
      const wrong = ch.tiles.map((c, i) => i).filter(i => !CP.Challenge.isCorrect(ch, ch.tiles[i], elapsed || 0));
      const count = Math.min(Math.floor(wrong.length / 2), wrong.length - 1);
      return count > 0 ? CP.shuffle(rng || Math.random, wrong).slice(0, count) : [];
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
