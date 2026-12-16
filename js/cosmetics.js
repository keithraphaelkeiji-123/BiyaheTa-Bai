/* COLOR PANIC: cosmetics. Looks only, never a gameplay advantage. Each item unlocks when one statistic reaches a
   number (stat + n), so the game can also show "how close" you are to the next unlock.
   WORLDS (the "theme" list) replace the old backgrounds: World 1-5 unlock by player level, the others are bonus
   worlds with their own goals. Every world keeps the same tiles, colours and rules: only the background changes. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  // unlock requirements, in the player's language (see CP.t)
  const NEED = {
    bestScore: n => CP.t('Score {n} in one run', { n }), games: n => CP.t('Play {n} games', { n }), bestStreak: n => CP.t('Streak of {n}', { n }),
    totalCorrect: n => CP.t('{n} correct answers', { n }), dailyStars: n => CP.t(n > 1 ? 'Earn {n} daily stars' : 'Earn {n} daily star', { n }),
    missionStars: n => CP.t('Earn {n} mission stars', { n }), level: n => CP.t('Reach level {n}', { n }),
    achievements: n => CP.t('Unlock {n} achievements', { n }), weeklyTrophies: n => CP.t(n > 1 ? 'Earn {n} weekly trophies' : 'Earn {n} weekly trophy', { n })
  };
  // stat + n: the unlock rule. extra: { world: 1-5, desc }. `need` is worked out when shown, so it follows the language.
  const item = (id, name, stat, n, extra) => Object.assign({
    id, name, stat, n, get need() { return stat ? NEED[stat](n) : CP.t('Starter'); }, ok: s => !stat || (s[stat] || 0) >= n
  }, extra || {});

  CP.COSMETICS = {
    theme: [
      item('midnight', 'Neon City', null, 0, { world: 1, desc: 'The original night-city glow.' }),
      item('galaxy', 'Galaxy', 'level', 3, { world: 2, desc: 'Drifting stars and nebulas.' }),
      item('lava', 'Lava', 'level', 6, { world: 3, desc: 'Warm magma light and rising embers.' }),
      item('ocean', 'Ocean', 'level', 9, { world: 4, desc: 'Deep blue water, light rays and bubbles.' }),
      item('digital', 'Digital Dimension', 'level', 12, { world: 5, desc: 'A glowing grid in cyberspace.' }),
      item('synthwave', 'Synthwave', 'bestScore', 300),
      item('sunset', 'Sunset', 'missionStars', 6),
      item('aurora', 'Aurora', 'bestStreak', 15),
      item('void', 'Void', 'dailyStars', 3),
      item('retro', 'Retro Arcade', 'achievements', 8),
      item('minimal', 'Minimal White', 'weeklyTrophies', 1)
    ],
    tiles: [
      item('neon', 'Neon'),
      item('glass', 'Glass', 'totalCorrect', 100),
      item('bubble', 'Bubble', 'bestScore', 600),
      item('candy', 'Candy', 'missionStars', 15),
      item('outline', 'Outline', 'bestStreak', 25),
      item('pixel', 'Pixel', 'dailyStars', 7),
      item('gem', 'Gem', 'weeklyTrophies', 3, { exclusive: true })
    ],
    particles: [
      item('sparks', 'Sparks'),
      item('confetti', 'Confetti', 'games', 25),
      item('stars', 'Stars', 'bestScore', 1000),
      item('rings', 'Rings', 'totalCorrect', 500),
      item('fireworks', 'Fireworks', 'weeklyTrophies', 6, { exclusive: true })
    ],
    sounds: [
      item('arcade', 'Arcade'),
      item('chimes', 'Soft Chimes', 'games', 5),
      item('retro', 'Retro 8-bit', 'dailyStars', 1)
    ]
  };
  CP.COSMETIC_LABEL = { theme: 'Worlds', tiles: 'Tiles', particles: 'Effects', sounds: 'Sounds' };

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
    counts(stats) {
      const out = {};
      for (const kind in CP.COSMETICS) out[kind] = { have: CP.COSMETICS[kind].filter(it => it.ok(stats)).length, total: CP.COSMETICS[kind].length };
      return out;
    },
    apply(cos, doc) {
      doc = doc || root.document; if (!doc) return;
      doc.body.dataset.theme = cos.theme; doc.body.dataset.tiles = cos.tiles;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
