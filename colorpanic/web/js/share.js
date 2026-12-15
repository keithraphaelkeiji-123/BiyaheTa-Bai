/* COLOR PANIC: score picture for sharing. Draws a 1080x1350 card on a canvas, then shares it:
   1. inside the Android app: through the phone's share sheet (window.CPShare, added by MainActivity.java)
   2. in a browser that supports sharing files (most phones): navigator.share
   3. otherwise: shows the picture in a panel so it can be long-pressed / saved. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const LOGO = [['C', 'O', 'L', 'O', 'R'], ['P', 'A', 'N', 'I', 'C']];
  const LOGO_COLORS = ['#ff3b5c', '#ffd93b', '#2fe08a', '#22e3f2', '#3d7bff', '#a45cff', '#ff4fd1', '#ff8a2b', '#ffd93b', '#ff3b5c'];
  const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  CP.Share = {
    // r = { score, bestStreak, correct, daily, newBest, key }
    text(r) {
      return (r.daily ? 'I scored ' + r.score + " in today's COLOR PANIC daily challenge!" : 'I scored ' + r.score + ' in COLOR PANIC!') +
        ' Streak ' + r.bestStreak + '. Can you beat me?';
    },
    draw(r) {
      const W = 1080, H = 1350, c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      const bg = g.createRadialGradient(W / 2, 0, 60, W / 2, 200, H);
      bg.addColorStop(0, '#3a1f78'); bg.addColorStop(1, '#07060f');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // faint grid
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2;
      for (let x = 0; x <= W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      // logo
      g.save(); g.translate(W / 2, 250); g.rotate(-0.07);
      g.font = 'italic 900 150px ' + FONT; g.textBaseline = 'middle';
      let k = 0;
      LOGO.forEach((word, row) => {
        const widths = word.map(ch => g.measureText(ch).width), total = widths.reduce((a, b) => a + b, 0);
        let x = -total / 2;
        word.forEach((ch, i) => {
          g.fillStyle = LOGO_COLORS[k++]; g.shadowColor = g.fillStyle; g.shadowBlur = 30;
          g.fillText(ch, x, (row - 0.5) * 135); x += widths[i];
        });
      });
      g.restore(); g.shadowBlur = 0;
      // mode line
      g.textAlign = 'center'; g.fillStyle = '#a59fc7'; g.font = '800 40px ' + FONT;
      g.fillText(r.daily ? 'DAILY CHALLENGE · ' + r.key : r.newBest ? 'NEW PERSONAL BEST!' : 'MY SCORE', W / 2, 500);
      // score
      g.font = 'italic 900 260px ' + FONT; g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(255,255,255,0.35)'; g.shadowBlur = 40;
      g.fillText(String(r.score), W / 2, 740); g.shadowBlur = 0;
      // two stat boxes
      [['BEST STREAK', r.bestStreak], ['CORRECT', r.correct]].forEach(([label, val], i) => {
        const x = 150 + i * 410, y = 820;
        g.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(g, x, y, 370, 170, 36); g.fill();
        g.fillStyle = '#a59fc7'; g.font = '800 34px ' + FONT; g.fillText(label, x + 185, y + 60);
        g.fillStyle = '#ffd93b'; g.font = '900 72px ' + FONT; g.fillText(String(val), x + 185, y + 140);
      });
      // four tiles
      ['#ff3b5c', '#3d7bff', '#2fe08a', '#ffd93b'].forEach((col, i) => {
        const x = 300 + i * 125, y = 1060;
        g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 28; roundRect(g, x, y, 105, 105, 26); g.fill();
      });
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff'; g.font = '800 46px ' + FONT; g.fillText('Can you beat me?', W / 2, 1265);
      return c;
    },
    async share(r) {
      const canvas = this.draw(r), url = canvas.toDataURL('image/png'), text = this.text(r);
      // 1. Android app bridge
      if (root.CPShare && root.CPShare.shareImage) { try { root.CPShare.shareImage(url, text); return 'android'; } catch (e) { /* fall through */ } }
      // 2. Web Share with a file
      try {
        if (root.navigator && navigator.canShare && root.File) {
          const blob = await (await fetch(url)).blob();
          const file = new File([blob], 'color-panic-score.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return 'web'; }
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled'; // the player closed the share sheet
      }
      // 3. show the picture
      this.showPanel(url, text);
      return 'panel';
    },
    showPanel(url, text) {
      const img = document.getElementById('shareImg');
      img.src = url;
      document.getElementById('shareText').textContent = text;
      const a = document.getElementById('shareSave'); a.href = url;
      CP.UI.open('ov-share');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
