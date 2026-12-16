/* COLOR PANIC: feature pacing. A brand-new player sees a simple menu (PLAY) and features open up as they play,
   each with a small "NEW" moment, so the first minute is never overwhelming.
     after 1 game:  Daily, Challenges, Style, Trophy Room
     after 3 games: Modes (Endless, Rush, Practice) and Power-ups
     at level 3:    Mystery, Challenge Codes, Worlds
   Statistics and Settings are always open. Players who already played a lot (or saves from before 2.1 with
   3+ games) are never locked out of anything. Pure logic, tested in tests/logic.test.js. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // rule: { games } or { level }; name: shown in the "NEW" message and on locked buttons
  CP.FEATURES = {
    daily: { games: 1, name: 'DAILY' },
    challenges: { games: 1, name: 'CHALLENGES' },
    style: { games: 1, name: 'STYLE' },
    trophies: { games: 1, name: 'TROPHY ROOM' },
    modes: { games: 3, name: 'MODES' },
    endless: { games: 3, name: 'ENDLESS' },
    rush: { games: 3, name: '60-SECOND RUSH' },
    practice: { games: 3, name: 'PRACTICE' },
    power: { games: 3, name: 'POWER-UPS' },
    mystery: { level: 3, name: 'MYSTERY' },
    code: { level: 3, name: 'CHALLENGE CODE' },
    worlds: { level: 3, name: 'WORLDS' }
  };

  CP.Features = {
    // is this feature open for this save? (defaults to the current save)
    has(id, d) {
      d = d || (CP.Storage && CP.Storage.data);
      const f = CP.FEATURES[id];
      if (!f || !d) return true;
      if (d.allUnlocked) return true;
      if (f.games) return (d.stats.games || 0) >= f.games;
      if (f.level) return (d.stats.level || 1) >= f.level;
      return true;
    },
    // what the player still has to do, e.g. "Play 2 more games" / "Reach level 3"
    need(id, d) {
      d = d || CP.Storage.data;
      const f = CP.FEATURES[id];
      if (!f || this.has(id, d)) return '';
      if (f.games) { const left = f.games - (d.stats.games || 0); return CP.t(left > 1 ? 'Play {n} more games to unlock' : 'Play {n} more game to unlock', { n: left }); }
      return CP.t('Reach level {n} to unlock', { n: f.level });
    },
    // features that are open now but were not announced yet (marks them as announced)
    newlyOpen(d) {
      d = d || CP.Storage.data;
      const out = [];
      for (const id in CP.FEATURES) if (this.has(id, d) && !d.featuresSeen.includes(id)) { d.featuresSeen.push(id); out.push(id); }
      return out;
    },
    // a save that is already "experienced" never gets features taken away when this version arrives
    grandfather(d) {
      if (!d.allUnlocked && (d.stats.games || 0) >= 3 && (d.stats.level || 1) >= 3) d.allUnlocked = true;
      if (d.allUnlocked) for (const id in CP.FEATURES) if (!d.featuresSeen.includes(id)) d.featuresSeen.push(id);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
