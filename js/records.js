/* COLOR PANIC: personal records (local leaderboard) and ghosts. Pure logic, tested in tests/logic.test.js.

   RECORDS: the top 10 runs per mode, kept on this phone.
   LEADERBOARD ARCHITECTURE: the game talks to CP.Leaderboard, never to a storage format or a server directly.
   Today the only provider is the local one. A future online provider (for example Google Play Games leaderboards
   via an Android bridge) only has to implement { name, submit(mode, entry) } and be registered with
   CP.Leaderboard.register(provider). Nothing online exists yet and the game never claims it does.
   See docs/LEADERBOARD.md.

   GHOST: the timeline of your best run per mode ([seconds, score] after each correct answer). During a run the
   game shows how far ahead or behind that ghost you are at the same moment. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const TOP = 10, GHOST_POINTS = 600;

  CP.RECORD_MODES = ['normal', 'endless', 'rush', 'mystery', 'daily'];

  CP.Records = {
    // add a run; returns its rank (1 = best) or 0 when it did not make the top 10
    add(scores, mode, entry) {
      if (!CP.RECORD_MODES.includes(mode) || !(entry.s > 0)) return 0;
      const list = scores[mode] || (scores[mode] = []);
      list.push(entry);
      list.sort((a, b) => b.s - a.s || a.t - b.t);
      const rank = list.indexOf(entry) + 1;
      list.length = Math.min(list.length, TOP);
      return rank <= TOP ? rank : 0;
    },
    top(scores, mode) { return (scores[mode] || []).slice(0, TOP); }
  };

  // ---- leaderboard front door (local now, online later) ----
  const providers = [];
  CP.Leaderboard = {
    register(p) { if (p && typeof p.submit === 'function') providers.push(p); },
    providers() { return providers.map(p => p.name); },
    online() { return providers.length > 0; },
    // always saves locally; forwards to registered online providers (none yet)
    submit(scores, mode, entry) {
      const rank = CP.Records.add(scores, mode, entry);
      providers.forEach(p => { try { p.submit(mode, entry); } catch (e) { /* an online provider must never break the game */ } });
      return rank;
    }
  };

  CP.Ghost = {
    // score of the ghost at `t` seconds into its run
    scoreAt(ghost, t) {
      if (!ghost || !ghost.pts) return 0;
      let s = 0;
      for (const [pt, ps] of ghost.pts) { if (pt > t) break; s = ps; }
      return s;
    },
    // keep a new ghost when the run beat the old one; returns true if replaced
    save(ghosts, mode, score, pts) {
      const old = ghosts[mode];
      if (old && old.score >= score) return false;
      let p = pts;
      if (p.length > GHOST_POINTS) { const step = p.length / GHOST_POINTS; p = Array.from({ length: GHOST_POINTS }, (_, i) => pts[Math.floor(i * step)]); p[p.length - 1] = pts[pts.length - 1]; }
      ghosts[mode] = { score, pts: p.map(([t, s]) => [Math.round(t * 10) / 10, s]) };
      return true;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
