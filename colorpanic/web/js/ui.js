/* COLOR PANIC: screens and menus. Shows/hides screens and overlays, fills the settings, statistics, style,
   daily and how-to panels. It does not contain game rules: it calls CP.Game for that. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const $ = id => document.getElementById(id);
  // escape text before it is put into HTML (all game texts are ours, but values come from the save)
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const LOGO = [['C', 'O', 'L', 'O', 'R'], ['P', 'A', 'N', 'I', 'C']];
  const LOGO_COLORS = ['#ff3b5c', '#ffd93b', '#2fe08a', '#22e3f2', '#3d7bff', '#a45cff', '#ff4fd1', '#ff8a2b', '#ffd93b', '#ff3b5c'];

  const UI = {
    screen: null,
    stack: [],          // open overlays, top = last
    onConfirm: null,
    toastTimer: null,

    init() {
      this.drawLogos();
      this.bindMenu();
      this.bindSettings();
      this.bindOverlays();
      this.fillHowTo();
    },

    drawLogos() {
      document.querySelectorAll('.logo').forEach(el => {
        let k = 0;
        el.innerHTML = LOGO.map(word => '<div class="w">' + word.map(ch => {
          const c = LOGO_COLORS[k % LOGO_COLORS.length], d = (k++ * 0.12).toFixed(2);
          return '<span style="color:' + c + ';animation-delay:' + d + 's">' + ch + '</span>';
        }).join('') + '</div>').join('');
      });
    },

    // ----- screens -----
    show(id) {
      document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
      this.screen = id;
      if (id === 'scr-menu') this.refreshMenu();
    },
    open(id) {
      const el = $(id); if (!el) return;
      if (id === 'ov-stats') this.fillStats();
      if (id === 'ov-style') this.fillStyle();
      if (id === 'ov-daily') this.fillDaily();
      if (id === 'ov-settings') this.fillSettings();
      if (id === 'ov-missions') this.fillMissions();
      if (id === 'ov-practice') this.fillPractice();
      el.classList.add('on');
      this.stack = this.stack.filter(x => x !== id); this.stack.push(id);
    },
    close(id) {
      id = id || this.stack[this.stack.length - 1]; if (!id) return;
      $(id).classList.remove('on');
      this.stack = this.stack.filter(x => x !== id);
      if (this.screen === 'scr-menu') this.refreshMenu();
    },
    closeAll() { this.stack.slice().forEach(id => $(id).classList.remove('on')); this.stack = []; },
    top() { return this.stack[this.stack.length - 1] || null; },

    // Android back button: close the top overlay, else pause the game, else leave the app (return false)
    back() {
      const top = this.top();
      if (top === 'ov-over' || top === 'ov-ready') { CP.Game.toMenu(); return true; }
      if (top === 'ov-pause') { CP.Game.resume(); return true; }
      if (top === 'ov-confirm') { this.close(top); return true; }
      if (top) { this.close(top); return true; }
      if (this.screen === 'scr-game') { CP.Game.pause(); return true; }
      return false;
    },

    toast(text, ms) {
      const t = $('toast'); t.textContent = text; t.classList.add('on');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => t.classList.remove('on'), ms || 2200);
    },

    // ----- main menu -----
    bindMenu() {
      const tap = (id, fn) => $(id).addEventListener('click', () => { CP.Audio.unlock(); CP.Audio.click(); fn(); });
      tap('btnPlay', () => CP.Game.start('normal'));
      tap('btnPractice', () => this.open('ov-practice'));
      tap('btnMissions', () => this.open('ov-missions'));
      tap('btnMissionPlay', () => CP.Game.start('normal'));
      tap('btnReadyPlay', () => CP.Game.start('normal'));
      tap('btnReadyRules', () => { CP.Game.toMenu(); this.open('ov-howto'); });
      tap('btnTutorial', () => CP.Game.start('tutorial'));
      tap('btnSkip', () => CP.Game.toMenu());
      tap('btnReadyOff', () => {
        const s = CP.Storage.data.settings; s.tutorial = !s.tutorial; CP.Storage.save();
        $('btnReadyOff').textContent = s.tutorial ? "Don't show the tutorial at start" : 'Show the tutorial at start again';
        this.toast(s.tutorial ? 'The tutorial will show at start' : 'Tutorial off. Turn it on again in Settings.');
      });
      tap('btnShare', () => { if (CP.Game.lastResult) CP.Share.share(CP.Game.lastResult); });
      tap('btnSettings', () => this.open('ov-settings'));
      tap('btnStats', () => this.open('ov-stats'));
      tap('btnStyle', () => this.open('ov-style'));
      tap('btnDaily', () => this.open('ov-daily'));
      tap('btnDailyPlay', () => { this.close('ov-daily'); CP.Game.start('daily'); });
      tap('btnPause', () => CP.Game.pause());
      tap('btnResume', () => CP.Game.resume());
      tap('btnRestart', () => CP.Game.restart());
      tap('btnPauseSettings', () => this.open('ov-settings'));
      tap('btnQuit', () => CP.Game.toMenu());
      tap('btnRetry', () => CP.Game.restart());
      tap('btnOverMenu', () => CP.Game.toMenu());
      tap('btnHowTo', () => this.open('ov-howto'));
      tap('btnHowToGo', () => this.close('ov-howto'));
      tap('btnReset', () => this.confirm('RESET PROGRESS?', 'Scores, statistics, daily stars and unlocked styles will be deleted. Settings are kept.', () => CP.App.resetProgress()));
      tap('btnConfirmYes', () => { const f = this.onConfirm; this.onConfirm = null; this.close('ov-confirm'); if (f) f(); });
      tap('btnConfirmNo', () => { this.onConfirm = null; this.close('ov-confirm'); });
    },
    bindOverlays() {
      document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
        CP.Audio.click(); this.close(b.closest('.overlay').id);
      }));
    },
    confirm(title, text, fn) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; this.onConfirm = fn; this.open('ov-confirm'); },

    refreshMenu() {
      const d = CP.Storage.data;
      CP.Daily.refresh(d.daily);
      $('menuBest').textContent = d.stats.bestScore;
      $('dailyState').textContent = d.daily.rewarded ? 'Done ★' : d.daily.played ? 'Best ' + d.daily.best : 'New today';
      $('dailyDot').classList.toggle('on', !d.daily.played);
      let n = 0, total = 0;
      for (const kind in CP.COSMETICS) for (const it of CP.COSMETICS[kind]) { total++; if (it.ok(d.stats)) n++; }
      $('styleState').textContent = n + '/' + total + ' unlocked';
      $('styleDot').classList.toggle('on', !!d.styleNew);
      CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
      const md = CP.Missions.doneCount(d.missions);
      $('missionState').textContent = md === 3 ? 'All done ★' : md + '/3 done';
      $('missionDot').classList.toggle('on', d.missions.seen !== d.missions.key);
    },

    // ----- settings -----
    bindSettings() {
      const s = () => CP.Storage.data.settings;
      const changed = () => { CP.App.applySettings(); CP.Storage.save(); };
      $('setSfx').addEventListener('input', e => { s().sfx = e.target.value / 100; changed(); });
      $('setSfx').addEventListener('change', () => CP.Audio.click());
      $('setMusicVol').addEventListener('input', e => { s().musicVol = e.target.value / 100; changed(); });
      const toggle = (id, key) => $(id).addEventListener('click', () => {
        CP.Audio.unlock(); s()[key] = !s()[key]; this.fillSettings(); changed(); CP.Audio.click();
        if (key === 'vibrate' && s().vibrate) CP.Audio.vibrate(40);
      });
      toggle('setTutorial', 'tutorial');
      toggle('setMusic', 'music'); toggle('setVibrate', 'vibrate'); toggle('setSymbols', 'symbols'); toggle('setMotion', 'reducedMotion');
    },
    fillSettings() {
      const s = CP.Storage.data.settings;
      $('setSfx').value = Math.round(s.sfx * 100);
      $('setMusicVol').value = Math.round(s.musicVol * 100);
      for (const [id, key] of [['setTutorial', 'tutorial'], ['setMusic', 'music'], ['setVibrate', 'vibrate'], ['setSymbols', 'symbols'], ['setMotion', 'reducedMotion']]) {
        $(id).classList.toggle('on', !!s[key]); $(id).setAttribute('aria-checked', s[key] ? 'true' : 'false');
      }
      $('setMusicVol').disabled = !s.music;
    },

    // ----- statistics -----
    fillStats() {
      const d = CP.Storage.data;
      $('statGrid').innerHTML = CP.Stats.rows(d.stats, CP.Daily.streak(d.days, CP.Daily.key()))
        .map(([k, v]) => '<div><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('');
    },

    // ----- style (cosmetics) -----
    fillStyle() {
      const d = CP.Storage.data, cos = d.cosmetics;
      d.styleNew = false; CP.Storage.save();
      let html = '';
      for (const kind in CP.COSMETICS) {
        html += '<div class="style-group"><h3>' + CP.COSMETIC_LABEL[kind].toUpperCase() + '</h3><div class="style-row">';
        for (const it of CP.COSMETICS[kind]) {
          const ok = it.ok(d.stats), sel = cos[kind] === it.id;
          html += '<button class="style-opt' + (sel ? ' sel' : '') + (ok ? '' : ' lock') + '" data-kind="' + kind + '" data-id="' + it.id + '">' +
            preview(kind, it.id, ok) + '<span>' + it.name + '</span><small>' + (ok ? (sel ? 'Selected' : 'Tap to use') : '🔒 ' + it.need) + '</small></button>';
        }
        html += '</div></div>';
      }
      $('styleList').innerHTML = html;
      $('styleList').querySelectorAll('.style-opt').forEach(b => b.addEventListener('click', () => {
        const kind = b.dataset.kind, id = b.dataset.id;
        CP.Audio.unlock();
        if (!CP.Cosmetics.isUnlocked(kind, id, d.stats)) { CP.Audio.click(); this.toast('Locked: ' + CP.COSMETICS[kind].find(x => x.id === id).need); return; }
        cos[kind] = id; CP.Storage.save(); CP.App.applyCosmetics();
        if (kind === 'sounds') CP.Audio.correct(3); else CP.Audio.click();
        if (kind === 'particles') { const r = b.getBoundingClientRect(); CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, '#ffd93b'); }
        this.fillStyle();
      }));
    },

    // ----- daily -----
    fillDaily() {
      const d = CP.Storage.data; CP.Daily.refresh(d.daily);
      const date = new Date();
      $('dailyDate').textContent = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      $('dailyLen').textContent = CP.TUNE.dailyLength;
      $('dailyGoal').textContent = CP.TUNE.dailyTarget + ' correct';
      $('dailyBest').textContent = d.daily.best;
      $('dailyStars').textContent = d.stats.dailyStars + ' ★';
      const today = CP.Daily.key(), streak = CP.Daily.streak(d.days, today);
      $('dailyStreak').textContent = streak + ' day streak' + (streak >= 3 ? ' 🔥' : '');
      $('dailyWeek').innerHTML = CP.Daily.week(today).map(k => {
        const [y, m, dd] = k.split('-').map(Number), day = new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: 'narrow' });
        return '<div class="day' + (d.days.includes(k) ? ' on' : '') + (k === today ? ' today' : '') + '"><span>' + day + '</span><i>' + (d.days.includes(k) ? '✓' : dd) + '</i></div>';
      }).join('');
      $('dailyStatus').textContent = d.daily.rewarded ? '★ Completed today! Play again to beat your score.' :
        d.daily.played ? 'Not completed yet. Get ' + CP.TUNE.dailyTarget + ' correct for a star.' : 'Same challenges for everyone today. Earn a ★ to unlock styles.';
    },

    // ----- missions -----
    fillMissions() {
      const d = CP.Storage.data;
      CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
      d.missions.seen = d.missions.key; CP.Storage.save();
      $('missionDot').classList.remove('on');
      $('missionList').innerHTML = d.missions.list.map(m => {
        const pct = Math.round(Math.min(1, m.prog / m.goal) * 100);
        return '<div class="mission' + (m.done ? ' done' : '') + '"><div class="mission-top"><b>' + esc(CP.Missions.text(m)) + '</b><span>' +
          (m.done ? '★' : esc(m.prog + '/' + m.goal)) + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>';
      }).join('');
      $('missionTotal').textContent = 'Mission stars: ' + (d.stats.missionStars || 0) + ' ★ · new missions at midnight';
    },

    // ----- practice -----
    fillPractice() {
      $('practiceList').innerHTML = CP.MECH_ORDER.map(id => {
        const m = CP.MECHANICS[id];
        return '<button class="practice-opt" data-mech="' + id + '"><b>' + m.title + '</b><span>' + m.help + '</span></button>';
      }).join('');
      $('practiceList').querySelectorAll('.practice-opt').forEach(b => b.addEventListener('click', () => {
        CP.Audio.unlock(); CP.Audio.click(); CP.Game.start('practice', b.dataset.mech);
      }));
    },

    // ----- how to play -----
    fillHowTo() {
      $('howtoList').innerHTML = CP.MECH_ORDER.map(id => {
        const m = CP.MECHANICS[id];
        return '<div><b>' + m.title + (m.at ? ' <small style="color:var(--dim)">(after ' + m.at + ' correct)</small>' : '') + '</b><span>' + m.help + '</span></div>';
      }).join('');
    }
  };

  function preview(kind, id, ok) {
    if (kind === 'theme') {
      const map = { midnight: '#160f2e,#07060f', synthwave: '#3a0a4f,#12021f', ocean: '#06304a,#020c18', aurora: '#0b2b2a,#04110f', sunset: '#5a1a2e,#1a0710', void: '#111,#000' };
      return '<span class="prev" style="background:linear-gradient(160deg,' + map[id] + ');border:1px solid var(--line)">' + (ok ? '' : '🔒') + '</span>';
    }
    if (kind === 'tiles') {
      const st = { neon: 'background:#ff3b5c;border-radius:14px;box-shadow:0 0 12px #ff3b5c', glass: 'background:#ff3b5c55;border:2px solid #ff3b5c;border-radius:14px',
        bubble: 'border-radius:50%;background:radial-gradient(circle at 32% 28%,#fff 0 6%,#ff3b5c 34%,#8a1f32)', outline: 'border:4px solid #ff3b5c;border-radius:14px;box-shadow:0 0 10px #ff3b5c',
        pixel: 'background:#ff3b5c;border-radius:3px;box-shadow:4px 4px 0 rgba(0,0,0,.5)',
        candy: 'border-radius:18px;background:repeating-linear-gradient(135deg,#ff3b5c 0 8px,#ff8fa3 8px 13px)' }[id];
      return '<span class="prev" style="' + st + '">' + (ok ? '' : '🔒') + '</span>';
    }
    const ico = { sparks: '✨', confetti: '🎉', stars: '⭐', rings: '⭕', arcade: '🕹️', chimes: '🔔', retro: '👾' }[id];
    return '<span class="prev" style="background:rgba(255,255,255,.08)">' + (ok ? ico : '🔒') + '</span>';
  }

  CP.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
