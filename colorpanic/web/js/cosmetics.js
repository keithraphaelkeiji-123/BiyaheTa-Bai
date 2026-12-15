/* COLOR PANIC: cosmetics. Looks only, never a gameplay advantage. Each item unlocks when one statistic reaches a
   number (stat + n), so the game can also show "how close" you are to the next unlock. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // stat: which statistic counts, n: the number needed. Starter items have no stat.
  const item = (id, name, stat, n) => {
    const need = !stat ? 'Starter' : ({
      bestScore: 'Score ' + n + ' in one run', games: 'Play ' + n + ' games', bestStreak: 'Streak of ' + n,
      totalCorrect: n + ' correct answers', dailyStars: 'Earn ' + n + ' daily star' + (n > 1 ? 's' : ''),
      missionStars: 'Earn ' + n + ' mission stars'
    })[stat];
    return { id, name, stat, n, need, ok: s => !stat || (s[stat] || 0) >= n };
  };

  CP.COSMETICS = {
    theme: [
      item('midnight', 'Midnight'),
      item('synthwave', 'Synthwave', 'bestScore', 300),
      item('ocean', 'Deep Ocean', 'games', 10),
      item('sunset', 'Sunset', 'missionStars', 6),
      item('aurora', 'Aurora', 'bestStreak', 15),
      item('void', 'Void', 'dailyStars', 3)
    ],
    tiles: [
      item('neon', 'Neon'),
      item('glass', 'Glass', 'totalCorrect', 100),
      item('bubble', 'Bubble', 'bestScore', 600),
      item('candy', 'Candy', 'missionStars', 15),
      item('outline', 'Outline', 'bestStreak', 25),
      item('pixel', 'Pixel', 'dailyStars', 7)
    ],
    particles: [
      item('sparks', 'Sparks'),
      item('confetti', 'Confetti', 'games', 25),
      item('stars', 'Stars', 'bestScore', 1000),
      item('rings', 'Rings', 'totalCorrect', 500)
    ],
    sounds: [
      item('arcade', 'Arcade'),
      item('chimes', 'Soft Chimes', 'games', 5),
      item('retro', 'Retro 8-bit', 'dailyStars', 1)
    ]
  };
  CP.COSMETIC_LABEL = { theme: 'Background', tiles: 'Tiles', particles: 'Effects', sounds: 'Sounds' };

  CP.Cosmetics = {
    isUnlocked(kind, id, stats) { const it = CP.COSMETICS[kind].find(x => x.id === id); return !!(it && it.ok(stats)); },
    // items that are unlocked now but were not announced yet; marks them as seen
    newlyUnlocked(stats, cos) {
      const out = [];
      for (const kind in CP.COSMETICS) for (const it of CP.COSMETICS[kind]) {
        const key = kind + ':' + it.id;
        if (it.stat && it.ok(stats) && !cos.seen.includes(key)) { cos.seen.push(key); out.push({ kind, name: it.name }); }
      }
      return out;
    },
    // keep a selection only if it is still unlocked (e.g. after a progress reset)
    sanitize(stats, cos) { for (const kind in CP.COSMETICS) if (!this.isUnlocked(kind, cos[kind], stats)) cos[kind] = CP.COSMETICS[kind][0].id; },
    apply(cos, doc) {
      doc = doc || root.document; if (!doc) return;
      doc.body.dataset.theme = cos.theme; doc.body.dataset.tiles = cos.tiles;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
