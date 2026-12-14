/* COLOR PANIC: cosmetics. Looks only, never a gameplay advantage. Each item unlocks from statistics. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  CP.COSMETICS = {
    theme: [
      { id: 'midnight', name: 'Midnight', need: 'Starter', ok: () => true },
      { id: 'synthwave', name: 'Synthwave', need: 'Score 300 in one run', ok: s => s.bestScore >= 300 },
      { id: 'ocean', name: 'Deep Ocean', need: 'Play 10 games', ok: s => s.games >= 10 },
      { id: 'aurora', name: 'Aurora', need: 'Streak of 15', ok: s => s.bestStreak >= 15 },
      { id: 'void', name: 'Void', need: 'Earn 3 daily stars', ok: s => s.dailyStars >= 3 }
    ],
    tiles: [
      { id: 'neon', name: 'Neon', need: 'Starter', ok: () => true },
      { id: 'glass', name: 'Glass', need: '100 correct answers', ok: s => s.totalCorrect >= 100 },
      { id: 'bubble', name: 'Bubble', need: 'Score 600 in one run', ok: s => s.bestScore >= 600 },
      { id: 'outline', name: 'Outline', need: 'Streak of 25', ok: s => s.bestStreak >= 25 },
      { id: 'pixel', name: 'Pixel', need: 'Earn 7 daily stars', ok: s => s.dailyStars >= 7 }
    ],
    particles: [
      { id: 'sparks', name: 'Sparks', need: 'Starter', ok: () => true },
      { id: 'confetti', name: 'Confetti', need: 'Play 25 games', ok: s => s.games >= 25 },
      { id: 'stars', name: 'Stars', need: 'Score 1000 in one run', ok: s => s.bestScore >= 1000 },
      { id: 'rings', name: 'Rings', need: '500 correct answers', ok: s => s.totalCorrect >= 500 }
    ],
    sounds: [
      { id: 'arcade', name: 'Arcade', need: 'Starter', ok: () => true },
      { id: 'chimes', name: 'Soft Chimes', need: 'Play 5 games', ok: s => s.games >= 5 },
      { id: 'retro', name: 'Retro 8-bit', need: 'Earn 1 daily star', ok: s => s.dailyStars >= 1 }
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
        if (it.need !== 'Starter' && it.ok(stats) && !cos.seen.includes(key)) { cos.seen.push(key); out.push({ kind, name: it.name }); }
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
