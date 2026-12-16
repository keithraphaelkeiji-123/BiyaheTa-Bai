/* COLOR PANIC: score cards and sharing. Draws a 1080x1350 card (a good size for social media posts) on a canvas,
   in the colours of the world you play in, then shares it:
   1. inside the Android app: through the phone's share sheet (window.CPShare, added by MainActivity.java)
   2. in a browser that supports sharing files (most phones): navigator.share
   3. otherwise: shows the picture in a panel so it can be long-pressed / saved.
   shareText() does the same for plain text (challenge codes). Nothing is uploaded by the game itself. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const LOGO = [['C', 'O', 'L', 'O', 'R'], ['P', 'A', 'N', 'I', 'C']];
  const LOGO_COLORS = ['#ff3b5c', '#ffd93b', '#2fe08a', '#22e3f2', '#3d7bff', '#a45cff', '#ff4fd1', '#ff8a2b', '#ffd93b', '#ff3b5c'];
  const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  // card colours per world: [top glow, bottom, accent]
  const CARD = {
    midnight: ['#3a1f78', '#07060f', '#ff3b5c'], galaxy: ['#3b2a8a', '#05030f', '#a45cff'], lava: ['#8a2006', '#1a0503', '#ff8a2b'],
    ocean: ['#0a5a8a', '#020c18', '#22e3f2'], digital: ['#056a5e', '#010d10', '#2fe08a'], synthwave: ['#5a0f78', '#12021f', '#ff4fd1'],
    sunset: ['#8a2a3e', '#1a0710', '#ff8a2b'], aurora: ['#0f4a46', '#04110f', '#2fe08a'], void: ['#262626', '#000000', '#ffffff'],
    retro: ['#4a0f60', '#0a0215', '#22e3f2'], minimal: ['#3a1f78', '#07060f', '#3d7bff']
  };

  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  CP.Share = {
    // r = { score, bestStreak, correct, daily, newBest, key, mode, modeName, level, accuracy, code, ghostBeaten }
    text(r) {
      if (r.mode === 'code' && r.code) return CP.Codes.shareText(r.code, r.score);
      const where = r.daily ? CP.t("today's COLOR PANIC daily challenge") : 'COLOR PANIC' + (r.modeName && r.mode !== 'normal' ? ' (' + r.modeName + ')' : '');
      return CP.t('I scored {s} in {where}! Streak {k}. Can you beat me?', { s: r.score, where, k: r.bestStreak });
    },
    draw(r) {
      const W = 1080, H = 1350, c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      const theme = (CP.Storage && CP.Storage.data.cosmetics.theme) || 'midnight', [top, bottom, accent] = CARD[theme] || CARD.midnight;
      const bg = g.createRadialGradient(W / 2, 0, 60, W / 2, 200, H);
      bg.addColorStop(0, top); bg.addColorStop(1, bottom);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // faint grid
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2;
      for (let x = 0; x <= W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      // accent frame
      g.strokeStyle = accent; g.lineWidth = 8; g.shadowColor = accent; g.shadowBlur = 30;
      roundRect(g, 40, 40, W - 80, H - 80, 56); g.stroke(); g.shadowBlur = 0;
      // logo
      g.save(); g.translate(W / 2, 240); g.rotate(-0.07);
      g.font = 'italic 900 140px ' + FONT; g.textBaseline = 'middle';
      let k = 0;
      LOGO.forEach((word, row) => {
        const widths = word.map(ch => g.measureText(ch).width), total = widths.reduce((a, b) => a + b, 0);
        let x = -total / 2;
        word.forEach((ch, i) => {
          g.fillStyle = LOGO_COLORS[k++]; g.shadowColor = g.fillStyle; g.shadowBlur = 30;
          g.fillText(ch, x, (row - 0.5) * 126); x += widths[i];
        });
      });
      g.restore(); g.shadowBlur = 0;
      // mode pill
      g.textAlign = 'center';
      const label = r.daily ? CP.t('DAILY') + ' · ' + r.key : r.mode === 'code' && r.code ? CP.t('CHALLENGE CODE') + ' ' + r.code : (r.modeName || CP.t('CLASSIC'));
      g.font = '800 38px ' + FONT;
      const pw = Math.min(900, g.measureText(label).width + 80);
      g.fillStyle = 'rgba(255,255,255,0.1)'; roundRect(g, (W - pw) / 2, 432, pw, 70, 35); g.fill();
      g.fillStyle = '#ffffff'; g.fillText(label, W / 2, 480);
      // badge line
      const badge = r.newBest ? '🏆 ' + CP.t('NEW PERSONAL BEST') : r.ghostBeaten ? '👻 ' + CP.t('BEAT MY GHOST') : CP.t('MY SCORE');
      g.fillStyle = r.newBest || r.ghostBeaten ? '#ffd93b' : '#cfc9ee'; g.font = '800 40px ' + FONT;
      g.fillText(badge, W / 2, 580);
      // score
      g.font = 'italic 900 250px ' + FONT; g.fillStyle = '#ffffff'; g.shadowColor = accent; g.shadowBlur = 50;
      g.fillText(String(r.score), W / 2, 810); g.shadowBlur = 0;
      // three stat boxes
      [[CP.t('STREAK'), r.bestStreak], [CP.t('CORRECT'), r.correct], [r.accuracy != null ? CP.t('ACCURACY') : CP.t('LEVEL'), r.accuracy != null ? r.accuracy + '%' : (r.level || 1)]].forEach(([lab, val], i) => {
        const bw = 290, x = 90 + i * (bw + 25), y = 880;
        g.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(g, x, y, bw, 170, 34); g.fill();
        g.fillStyle = '#cfc9ee'; g.font = '800 32px ' + FONT; g.fillText(lab, x + bw / 2, y + 58);
        g.fillStyle = '#ffd93b'; g.font = '900 70px ' + FONT; g.fillText(String(val), x + bw / 2, y + 138);
      });
      // level chip + tiles
      g.fillStyle = accent; roundRect(g, 120, 1100, 230, 80, 40); g.fill();
      g.fillStyle = '#0b0718'; g.font = '900 40px ' + FONT; g.fillText(CP.t('LV') + ' ' + (r.level || 1), 235, 1153);
      ['#ff3b5c', '#3d7bff', '#2fe08a', '#ffd93b'].forEach((col, i) => {
        const x = 420 + i * 125, y = 1088;
        g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 24; roundRect(g, x, y, 105, 105, 26); g.fill();
      });
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff'; g.font = '800 46px ' + FONT;
      g.fillText(r.mode === 'code' && r.code ? CP.t('Beat me: code {c}', { c: CP.Codes.format(r.code, r.score) }) : CP.t('Can you beat me?'), W / 2, 1268);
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
    // share plain text (a challenge code). `short` is shown on screen if nothing else works.
    async shareText(text, short) {
      if (root.CPShare && root.CPShare.shareText) { try { root.CPShare.shareText(text); return 'android'; } catch (e) { /* fall through */ } }
      try { if (root.navigator && navigator.share) { await navigator.share({ text }); return 'web'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
      try { if (root.navigator && navigator.clipboard) { await navigator.clipboard.writeText(text); CP.UI.toast(CP.t('Copied! Paste it to your friend: {c}', { c: short }), 3200); return 'copied'; } } catch (e) { /* fall through */ }
      CP.UI.toast(CP.t('Send this code to your friend: {c}', { c: short }), 4500);
      return 'shown';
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
