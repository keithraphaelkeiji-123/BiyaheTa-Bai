/* COLOR PANIC: screens and menus. Shows/hides screens and overlays and fills every panel (settings, statistics,
   style, worlds, daily, challenges, modes, challenge codes, power-ups, trophy room, run recap, how-to).
   It does not contain game rules: it calls CP.Game for that. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const $ = id => document.getElementById(id);
  // escape text before it is put into HTML (all game texts are ours, but values come from the save)
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const calm = () => document.body.classList.contains('calm');

  const LOGO = [['C', 'O', 'L', 'O', 'R'], ['P', 'A', 'N', 'I', 'C']];
  const LOGO_COLORS = ['#ff3b5c', '#ffd93b', '#2fe08a', '#22e3f2', '#3d7bff', '#a45cff', '#ff4fd1', '#ff8a2b', '#ffd93b', '#ff3b5c'];
  const WORLD_BG = {
    midnight: '#160f2e,#07060f', galaxy: '#2a1a66,#05030f', lava: '#6a1606,#1a0503', ocean: '#06406a,#020c18', digital: '#04403a,#010d10',
    synthwave: '#3a0a4f,#12021f', sunset: '#5a1a2e,#1a0710', aurora: '#0b2b2a,#04110f', void: '#111,#000', retro: '#2b0838,#0a0215', minimal: '#ffffff,#e4e6ec'
  };
  const WORLD_ICON = { midnight: '🌃', galaxy: '🌌', lava: '🌋', ocean: '🌊', digital: '💠', synthwave: '🌆', sunset: '🌇', aurora: '🌠', void: '⚫', retro: '👾', minimal: '⚪' };
  const MODE_ICON = { normal: '🎯', endless: '♾️', rush: '⏱️', mystery: '❓', code: '🤝', practice: '🎓' };

  const UI = {
    screen: null,
    stack: [],          // open overlays, top = last
    onConfirm: null,
    toastTimer: null, bannerTimer: null,
    trophyTab: 'ach', recordMode: 'normal',
    myCode: null,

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
      const fill = {
        'ov-stats': 'fillStats', 'ov-style': 'fillStyle', 'ov-daily': 'fillDaily', 'ov-settings': 'fillSettings', 'ov-missions': 'fillMissions',
        'ov-practice': 'fillPractice', 'ov-modes': 'fillModes', 'ov-code': 'fillCode', 'ov-power': 'fillPower', 'ov-worlds': 'fillWorlds',
        'ov-trophies': 'fillTrophies', 'ov-recap': 'fillRecap', 'ov-backup': 'fillBackup'
      }[id];
      if (fill) this[fill]();
      CP.I18N.translate(el);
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
      if (top) { this.close(top); return true; }
      if (this.screen === 'scr-game') { CP.Game.pause(); return true; }
      return false;
    },

    toast(text, ms) {
      const t = $('toast'); t.textContent = text; t.classList.add('on');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => t.classList.remove('on'), ms || 2200);
    },

    // ----- animations -----
    // a short centre banner: streaks, boss, power-ups, lives
    banner(text, kind) {
      const b = $('banner');
      b.textContent = text; b.className = 'banner ' + (kind || '');
      void b.offsetWidth; b.classList.add('on');
      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => b.classList.remove('on'), 950);
    },
    // count a number up (instant with reduced motion)
    countUp(el, from, to, ms) {
      if (el._raf) cancelAnimationFrame(el._raf);
      if (calm() || from === to || !ms) { el.textContent = to; return; }
      const t0 = performance.now();
      const step = t => {
        const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(from + (to - from) * e);
        if (k < 1) el._raf = requestAnimationFrame(step); else el._raf = null;
      };
      el._raf = requestAnimationFrame(step);
    },
    // achievements slide in one after another
    achToast(list) {
      const box = $('achToast');
      list.forEach((a, i) => setTimeout(() => {
        box.innerHTML = '<span class="badge ' + a.tier + '">' + a.icon + '</span><div><small>' + CP.t('ACHIEVEMENT UNLOCKED') + '</small><b>' + esc(CP.t(a.name)) + '</b><span>+' + CP.Achievements.xp(a) + ' XP</span></div>';
        box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
        setTimeout(() => box.classList.remove('on'), 2400);
      }, 900 + i * 2700));
    },

    // ----- main menu -----
    bindMenu() {
      const tap = (id, fn) => $(id).addEventListener('click', () => { CP.Audio.unlock(); CP.Audio.click(); fn(); });
      // a locked feature explains what is needed instead of opening
      const gated = (id, feature, fn) => tap(id, () => {
        if (!CP.Features.has(feature)) { this.toast('🔒 ' + CP.t(CP.FEATURES[feature].name) + ' · ' + CP.Features.need(feature)); return; }
        $(id).classList.remove('fresh');
        fn();
      });
      tap('btnPlay', () => CP.Game.start('normal'));
      gated('btnModes', 'modes', () => this.open('ov-modes'));
      gated('btnPower', 'power', () => this.open('ov-power'));
      gated('btnTrophies', 'trophies', () => { this.trophyTab = 'ach'; this.open('ov-trophies'); });
      gated('btnLevel', 'trophies', () => { this.trophyTab = 'col'; this.open('ov-trophies'); });
      gated('btnWorlds', 'worlds', () => this.open('ov-worlds'));
      gated('btnMissions', 'challenges', () => this.open('ov-missions'));
      tap('btnMissionPlay', () => CP.Game.start('normal'));
      tap('btnReadyPlay', () => CP.Game.start('normal'));
      tap('btnReadyRules', () => { CP.Game.toMenu(); this.open('ov-howto'); });
      tap('btnTutorial', () => CP.Game.start('tutorial'));
      tap('btnSkip', () => CP.Game.toMenu());
      tap('btnShare', () => { if (CP.Game.lastResult) CP.Share.share(CP.Game.lastResult); });
      tap('btnRecap', () => this.open('ov-recap'));
      tap('btnShareCode', () => { const r = CP.Game.lastResult; if (r && r.code) CP.Share.shareText(CP.Codes.shareText(r.code, r.score), CP.Codes.format(r.code, r.score)); });
      tap('btnSettings', () => this.open('ov-settings'));
      tap('btnStats', () => this.open('ov-stats'));
      gated('btnStyle', 'style', () => this.open('ov-style'));
      gated('btnDaily', 'daily', () => this.open('ov-daily'));
      tap('btnDailyPlay', () => { this.close('ov-daily'); CP.Game.start('daily'); });
      tap('btnPause', () => CP.Game.pause());
      tap('btnResume', () => CP.Game.resume());
      tap('btnRestart', () => CP.Game.restart());
      tap('btnPauseSettings', () => this.open('ov-settings'));
      tap('btnQuit', () => CP.Game.toMenu());
      tap('btnRetry', () => CP.Game.restart());
      tap('btnOverMenu', () => CP.Game.toMenu());
      tap('btnHowTo', () => this.open('ov-howto'));
      tap('btnInstall', () => { CP.App.install(); });
      tap('btnHowToGo', () => this.close('ov-howto'));
      tap('btnReset', () => this.confirm(CP.t('RESET PROGRESS?'), CP.t('Scores, statistics, levels, achievements, records, power-ups and unlocked styles will be deleted. Settings are kept.'), () => CP.App.resetProgress()));
      // backup codes (no account, no server; see backup.js)
      tap('btnBackup', () => this.open('ov-backup'));
      tap('btnBackupCopy', () => this.copyBackup());
      tap('btnBackupEmail', () => this.emailBackup());
      tap('btnRestore', () => this.restoreBackup());
      tap('btnConfirmYes', () => { const f = this.onConfirm; this.onConfirm = null; this.close('ov-confirm'); if (f) f(); });
      tap('btnConfirmNo', () => { this.onConfirm = null; this.close('ov-confirm'); });
      // challenge codes
      tap('btnCodeNew', () => { this.newCode(); });
      tap('btnCodeShare', () => { const c = this.currentCode(); CP.Share.shareText(CP.Codes.shareText(c, null), c); });
      tap('btnCodePlay', () => CP.Game.start('code', { code: this.currentCode(), friend: null }));
      tap('btnCodeEnter', () => this.enterCode());
      $('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.enterCode(); } });
      $('trophyTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { CP.Audio.click(); this.trophyTab = b.dataset.tab; this.fillTrophies(); } });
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
      $('dailyState').textContent = d.daily.rewarded ? CP.t('Done ★') : d.daily.played ? CP.t('Best {n}', { n: d.daily.best }) : CP.t('New today');
      $('dailyDot').classList.toggle('on', !d.daily.played);
      const c = CP.Cosmetics.counts(d.stats);
      $('styleState').textContent = CP.t('{n}/{m} unlocked', { n: c.tiles.have + c.particles.have + c.sounds.have, m: c.tiles.total + c.particles.total + c.sounds.total });
      $('styleDot').classList.toggle('on', !!d.styleNew);
      $('worldDot').classList.toggle('on', !!d.worldNew);
      $('trophyDot').classList.toggle('on', !!d.achNew);
      CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
      CP.Weekly.refresh(d.weekly, CP.Weekly.key(), d.stats);
      const md = CP.Missions.doneCount(d.missions), wd = CP.Weekly.doneCount(d.weekly);
      $('missionState').textContent = md + '/3 · 🏆 ' + wd + '/3';
      $('missionDot').classList.toggle('on', d.missions.seen !== d.missions.key || d.weekly.seen !== d.weekly.key);
      const lv = CP.Levels.progress(d.stats.xp);
      $('menuLevel').textContent = CP.t('LV') + ' ' + lv.level;
      $('menuXPBar').style.width = Math.round(lv.frac * 100) + '%';
      $('menuXP').textContent = lv.cur + '/' + lv.need + ' XP';
      $('menuPower').textContent = (d.power.freeze || 0) + (d.power.chance || 0) + (d.power.hint || 0);
      // feature pacing: locked buttons are dimmed with a lock; newly opened ones glow once with a "NEW" message
      const GATES = { btnDaily: 'daily', btnMissions: 'challenges', btnStyle: 'style', btnTrophies: 'trophies', btnLevel: 'trophies', btnModes: 'modes', btnPower: 'power', btnWorlds: 'worlds' };
      for (const id in GATES) $(id).classList.toggle('locked', !CP.Features.has(GATES[id]));
      const fresh = CP.Features.newlyOpen(d);
      if (fresh.length) {
        CP.Storage.save();
        for (const id in GATES) if (fresh.includes(GATES[id])) $(id).classList.add('fresh');
        const names = fresh.filter(f => !['endless', 'rush', 'practice'].includes(f) || !fresh.includes('modes')).map(f => CP.t(CP.FEATURES[f].name));
        const msg = names.length > 3 ? CP.t('NEW FEATURES UNLOCKED!') : CP.t('NEW: {x}!', { x: names.join(' · ') });
        setTimeout(() => { this.banner(msg, 'new'); CP.Audio.reward(); }, 450);
      }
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
      for (const [id, key] of SETTING_TOGGLES) toggle(id, key);
      // language: Auto -> English -> Filipino -> Cebuano -> Auto ...
      $('setLang').addEventListener('click', () => {
        const order = ['auto', 'en', 'fil', 'ceb'], cur = s().lang || 'auto';
        s().lang = order[(order.indexOf(cur) + 1) % order.length];
        CP.Audio.click(); changed(); this.fillSettings(); this.fillHowTo(); this.refreshMenu();
      });
    },
    fillSettings() {
      const s = CP.Storage.data.settings;
      $('setSfx').value = Math.round(s.sfx * 100);
      $('setMusicVol').value = Math.round(s.musicVol * 100);
      for (const [id, key] of SETTING_TOGGLES) { $(id).classList.toggle('on', !!s[key]); $(id).setAttribute('aria-checked', s[key] ? 'true' : 'false'); }
      $('setMusicVol').disabled = !s.music;
      const lang = s.lang || 'auto';
      $('setLang').textContent = CP.t(CP.I18N.LABEL[lang]) + (lang === 'auto' ? ' (' + CP.I18N.LABEL[CP.lang] + ')' : '');
    },

    // ----- statistics -----
    fillStats() {
      const d = CP.Storage.data;
      $('statGrid').innerHTML = CP.Stats.sections(d.stats, { dayStreak: CP.Daily.streak(d.days, CP.Daily.key()) }).map(sec =>
        '<h3 class="sec-title">' + esc(sec.title) + '</h3><div class="stat-cells">' +
        sec.rows.map(([k, v]) => '<div><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('') + '</div>').join('');
    },

    // ----- style (tiles, effects, sounds; backgrounds are WORLDS) -----
    fillStyle() {
      const d = CP.Storage.data, cos = d.cosmetics;
      d.styleNew = false; CP.Storage.save();
      let html = '';
      for (const kind of ['tiles', 'particles', 'sounds']) {
        html += '<div class="style-group"><h3>' + CP.t(CP.COSMETIC_LABEL[kind].toUpperCase()) + '</h3><div class="style-row">';
        for (const it of CP.COSMETICS[kind]) {
          const ok = it.ok(d.stats), sel = cos[kind] === it.id;
          html += '<button class="style-opt' + (sel ? ' sel' : '') + (ok ? '' : ' lock') + '" data-kind="' + kind + '" data-id="' + it.id + '">' +
            preview(kind, it.id, ok) + '<span>' + esc(it.name) + (it.exclusive ? ' 🏆' : '') + '</span><small>' + (ok ? (sel ? 'Selected' : 'Tap to use') : '🔒 ' + esc(it.need)) + '</small></button>';
        }
        html += '</div></div>';
      }
      html += '<button class="btn-sec style-worlds" id="btnStyleWorlds">🌍 BACKGROUNDS ARE NOW WORLDS ›</button>';
      $('styleList').innerHTML = html;
      $('btnStyleWorlds').addEventListener('click', () => { CP.Audio.click(); this.open('ov-worlds'); });
      $('styleList').querySelectorAll('.style-opt').forEach(b => b.addEventListener('click', () => {
        const kind = b.dataset.kind, id = b.dataset.id;
        CP.Audio.unlock();
        if (!CP.Cosmetics.isUnlocked(kind, id, d.stats)) { CP.Audio.click(); this.toast(CP.t('Locked: {x}', { x: CP.COSMETICS[kind].find(x => x.id === id).need })); return; }
        cos[kind] = id; CP.Storage.save(); CP.App.applyCosmetics();
        if (kind === 'sounds') CP.Audio.correct(3); else CP.Audio.click();
        if (kind === 'particles') { const r = b.getBoundingClientRect(); CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, '#ffd93b'); }
        this.fillStyle();
      }));
    },

    // ----- worlds -----
    fillWorlds() {
      const d = CP.Storage.data, cos = d.cosmetics;
      d.worldNew = false; CP.Storage.save();
      const items = CP.COSMETICS.theme.slice().sort((a, b) => (a.world || 99) - (b.world || 99));
      $('worldList').innerHTML = items.map(it => {
        const ok = it.ok(d.stats), sel = cos.theme === it.id;
        return '<button class="world-card' + (sel ? ' sel' : '') + (ok ? '' : ' lock') + '" data-id="' + it.id + '" style="background:linear-gradient(160deg,' + WORLD_BG[it.id] + ')">' +
          '<span class="world-ico">' + (ok ? WORLD_ICON[it.id] : '🔒') + '</span>' +
          '<span class="world-txt"><small>' + (it.world ? CP.t('WORLD {n}', { n: it.world }) : CP.t('BONUS WORLD')) + '</small><b>' + esc(it.name) + '</b>' +
          '<em>' + (ok ? (sel ? CP.t('✓ Selected') : esc(CP.t(it.desc || 'Tap to travel'))) : '🔒 ' + esc(it.need)) + '</em></span></button>';
      }).join('');
      $('worldList').querySelectorAll('.world-card').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.id; CP.Audio.unlock();
        if (!CP.Cosmetics.isUnlocked('theme', id, d.stats)) { CP.Audio.click(); this.toast(CP.t('Locked: {x}', { x: CP.COSMETICS.theme.find(x => x.id === id).need })); return; }
        if (cos.theme === id) return;
        CP.Audio.reward();
        this.travel(() => { cos.theme = id; CP.Storage.save(); CP.App.applyCosmetics(); this.fillWorlds(); });
      }));
    },
    // smooth world change: fade out, switch, fade in
    travel(fn) {
      const f = $('worldFade');
      if (calm()) { fn(); return; }
      f.classList.add('on');
      setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 280);
    },

    // ----- daily -----
    fillDaily() {
      const d = CP.Storage.data; CP.Daily.refresh(d.daily);
      const date = new Date();
      $('dailyDate').textContent = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      $('dailyLen').textContent = CP.TUNE.dailyLength;
      $('dailyGoal').textContent = CP.t('{n} correct', { n: CP.TUNE.dailyTarget });
      $('dailyBest').textContent = d.daily.best;
      $('dailyStars').textContent = d.stats.dailyStars + ' ★';
      const today = CP.Daily.key(), streak = CP.Daily.streak(d.days, today);
      $('dailyStreak').textContent = CP.t('{n} day streak', { n: streak }) + (streak >= 3 ? ' 🔥' : '');
      $('dailyWeek').innerHTML = CP.Daily.week(today).map(k => {
        const [y, m, dd] = k.split('-').map(Number), day = new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: 'narrow' });
        return '<div class="day' + (d.days.includes(k) ? ' on' : '') + (k === today ? ' today' : '') + '"><span>' + esc(day) + '</span><i>' + (d.days.includes(k) ? '✓' : dd) + '</i></div>';
      }).join('');
      $('dailyStatus').textContent = d.daily.rewarded ? CP.t('★ Completed today! Play again to beat your score.') :
        d.daily.played ? CP.t('Not completed yet. Get {n} correct for a star.', { n: CP.TUNE.dailyTarget }) : CP.t('Same challenges for everyone today. Earn a ★ to unlock styles.');
    },

    // ----- challenges: daily missions + weekly -----
    fillMissions() {
      const d = CP.Storage.data;
      CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
      CP.Weekly.refresh(d.weekly, CP.Weekly.key(), d.stats);
      d.missions.seen = d.missions.key; d.weekly.seen = d.weekly.key; CP.Storage.save();
      $('missionDot').classList.remove('on');
      const row = (m, text, star) => {
        const pct = Math.round(Math.min(1, m.prog / m.goal) * 100);
        return '<div class="mission' + (m.done ? ' done' : '') + '"><div class="mission-top"><b>' + esc(text) + '</b><span>' +
          (m.done ? star : esc(m.prog + '/' + m.goal)) + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>';
      };
      $('missionList').innerHTML = d.missions.list.map(m => row(m, CP.Missions.text(m), '★')).join('');
      $('weeklyList').innerHTML = d.weekly.list.map(m => row(m, CP.Weekly.text(m), '🏆')).join('');
      $('missionTotal').textContent = CP.t('· {n} ★ · new at midnight', { n: d.stats.missionStars || 0 });
      const left = CP.Weekly.daysLeft();
      $('weeklyInfo').textContent = CP.t(left > 1 ? '· {n} 🏆 · {d} days left' : '· {n} 🏆 · {d} day left', { n: d.stats.weeklyTrophies || 0, d: left });
    },

    // ----- modes -----
    fillModes() {
      const s = CP.Storage.data.stats;
      const best = { normal: s.bestScore, endless: s.bestEndless, rush: s.bestRush, mystery: s.bestMystery };
      const TAG = { normal: '1 MISTAKE = OVER', endless: '3 LIVES ♥♥♥', rush: '60 SECONDS', mystery: 'HIDDEN RULES', code: 'VS A FRIEND', practice: 'NO PRESSURE' };
      const FEAT = { endless: 'endless', rush: 'rush', mystery: 'mystery', code: 'code', practice: 'practice' };
      const card = (m, id, name, desc) => {
        const locked = FEAT[m] && !CP.Features.has(FEAT[m]);
        return '<button class="mode-card' + (locked ? ' locked' : '') + '" data-mode="' + m + '"' + (id ? ' id="' + id + '"' : '') + '><span class="mode-ico">' + (locked ? '🔒' : MODE_ICON[m]) + '</span>' +
          '<span class="mode-txt"><b>' + esc(CP.t(name)) + '</b><em class="mode-tag">' + esc(CP.t(TAG[m])) + '</em>' +
          (best[m] != null ? '<em class="mode-best">' + CP.t('BEST') + ' ' + (best[m] || 0) + '</em>' : '') +
          '<small>' + esc(locked ? CP.Features.need(FEAT[m]) : CP.t(desc)) + '</small></span></button>';
      };
      const rows = ['normal', 'endless', 'rush', 'mystery', 'code'].map(m => card(m, null, CP.MODES[m].name, CP.MODES[m].desc));
      rows.push(card('practice', 'btnPractice', 'PRACTICE', 'Train one rule with extra time. Nothing is recorded.'));
      $('modeList').innerHTML = rows.join('');
      $('modeList').querySelectorAll('.mode-card').forEach(b => b.addEventListener('click', () => {
        CP.Audio.unlock(); CP.Audio.click();
        const m = b.dataset.mode;
        if (FEAT[m] && !CP.Features.has(FEAT[m])) { this.toast('🔒 ' + CP.Features.need(FEAT[m])); return; }
        if (m === 'practice') { this.open('ov-practice'); return; }
        if (m === 'code') { this.open('ov-code'); return; }
        CP.Game.start(m);
      }));
    },

    // ----- challenge codes -----
    currentCode() {
      const d = CP.Storage.data;
      if (!this.myCode) this.myCode = d.myCode && CP.Codes.valid(d.myCode) ? d.myCode : null;
      if (!this.myCode) this.newCode(true);
      return this.myCode;
    },
    newCode(quiet) {
      this.myCode = CP.Codes.createRandom();
      CP.Storage.data.myCode = this.myCode; CP.Storage.save();
      if (!quiet) this.fillCode();
    },
    // ---------- backup ----------
    openLink(url) { root.location.href = url; },
    fillBackup() {
      $('backupCode').value = CP.Backup.make(CP.Storage.data);
      $('backupEmail').placeholder = CP.t('you@example.com');
      $('restoreInput').placeholder = CP.t('Paste your backup code (or the whole email)');
      $('backupEmailError').textContent = ''; $('restoreError').textContent = '';
    },
    async copyBackup() {
      const box = $('backupCode'), code = box.value;
      let ok = false;
      try { if (navigator.clipboard && root.isSecureContext) { await navigator.clipboard.writeText(code); ok = true; } } catch (e) { /* fall back below */ }
      if (!ok) { try { box.focus(); box.select(); ok = document.execCommand('copy'); } catch (e) { ok = false; } }
      if (!ok) { box.focus(); box.select(); }
      this.toast(ok ? CP.t('Code copied') : CP.t('Code selected: hold it and choose Copy'));
    },
    emailBackup() {
      const email = $('backupEmail').value.trim();
      if (email && !CP.Backup.validEmail(email)) { $('backupEmailError').textContent = CP.t('That email address does not look right.'); CP.Audio.wrong(); return; }
      $('backupEmailError').textContent = '';
      const link = CP.Backup.mailto(email, CP.Backup.make(CP.Storage.data));
      $('backupEmail').value = '';   // not kept, not even on screen
      this.openLink(link);           // opens the phone's own mail app; the game itself sends nothing
    },
    restoreBackup() {
      const res = CP.Backup.read($('restoreInput').value);
      if (!res.ok) {
        $('restoreError').textContent = res.reason === 'empty' ? CP.t('Paste your backup code first.')
          : res.reason === 'damaged' ? CP.t('This code is incomplete or changed. Copy the whole code again.')
          : CP.t('That is not a COLOR PANIC backup code.');
        CP.Audio.wrong(); return;
      }
      $('restoreError').textContent = '';
      const s = CP.Backup.summary(res.data);
      this.confirm(CP.t('RESTORE THIS BACKUP?'),
        CP.t('Level {l} · best score {b} · {g} games · {t} trophies. Your current progress on this phone will be replaced.', { l: s.level, b: s.best, g: s.games, t: s.trophies }),
        () => {
          if (CP.Game.active) CP.Game.toMenu();
          CP.Storage.data = res.data;
          if (!CP.Storage.save()) { this.toast(CP.t('Saving is not available on this device')); return; }
          root.location.reload();
        });
    },
    enterCode() {
      const parsed = CP.Codes.parse($('codeInput').value);
      if (!parsed) { $('codeError').textContent = CP.t('That code is not valid. Check the 6 letters and numbers (no O, I or L).'); CP.Audio.wrong(); return; }
      $('codeError').textContent = '';
      CP.Game.start('code', { code: parsed.code, friend: parsed.score });
    },
    fillCode() {
      const d = CP.Storage.data;
      $('codeShow').textContent = this.currentCode();
      $('codeError').textContent = '';
      const keys = Object.keys(d.codes).sort((a, b) => d.codes[b].at - d.codes[a].at);
      $('codeHistory').innerHTML = keys.length ? keys.map(k => {
        const e = d.codes[k], cmp = CP.Codes.compare(e.best, e.friend);
        return '<button class="code-row ' + cmp.result + '" data-code="' + esc(k) + '"><b>' + esc(k) + '</b><span>' + esc(CP.t('You {a}', { a: e.best })) + (e.friend != null ? ' · ' + esc(CP.t('Friend {b}', { b: e.friend })) : '') + '</span><em>' +
          CP.t(({ win: 'WIN', lose: 'LOSE', tie: 'TIE', none: 'PLAY' })[cmp.result]) + '</em></button>';
      }).join('') : '<p class="fine">' + CP.t('No codes played yet.') + '</p>';
      $('codeHistory').querySelectorAll('.code-row').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.code; CP.Audio.click(); CP.Game.start('code', { code: k, friend: d.codes[k] ? d.codes[k].friend : null });
      }));
    },

    // ----- power-ups -----
    fillPower() {
      const inv = CP.Storage.data.power;
      $('powerList').innerHTML = CP.POWER_ORDER.map(id => {
        const p = CP.POWERUPS[id];
        return '<div class="power-row"><span class="power-ico">' + p.icon + '</span><div><b>' + CP.t(p.name) + '</b><small>' + esc(CP.t(p.help)) + '</small></div><em>× ' + (inv[id] || 0) + '</em></div>';
      }).join('');
    },

    // ----- trophy room -----
    fillTrophies() {
      const d = CP.Storage.data, tab = this.trophyTab;
      if (tab === 'ach') { d.achNew = false; CP.Storage.save(); }
      $('trophyTabs').querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'); });
      let html = '';
      if (tab === 'ach') {
        html = '<p class="fine">' + CP.t('{n} of {m} unlocked · bronze 50 XP · silver 100 XP · gold 200 XP', { n: d.achievements.length, m: CP.ACHIEVEMENTS.length }) + '</p><div class="ach-grid">' +
          CP.ACHIEVEMENTS.map(a => {
            const got = d.achievements.includes(a.id);
            return '<div class="ach' + (got ? ' got' : '') + '"><span class="badge ' + a.tier + '">' + (got ? a.icon : '🔒') + '</span><b>' + esc(CP.t(a.name)) + '</b><small>' + esc(CP.t(a.desc)) + '</small><em>+' + CP.Achievements.xp(a) + ' XP</em></div>';
          }).join('') + '</div>';
      } else if (tab === 'rec') {
        const modes = CP.RECORD_MODES;
        html = '<div class="subtabs">' + modes.map(m => '<button data-rec="' + m + '" class="' + (m === this.recordMode ? 'on' : '') + '">' + CP.t(m === 'normal' ? 'CLASSIC' : CP.MODES[m].name).replace(/^60[- ]\S* /, '') + '</button>').join('') + '</div>';
        const list = CP.Records.top(d.scores, this.recordMode);
        html += list.length ? '<ol class="records">' + list.map((e, i) => '<li class="' + (i < 3 ? 'top' + (i + 1) : '') + '"><span>' + (['🥇', '🥈', '🥉'][i] || '#' + (i + 1)) + '</span><b>' + esc(e.s) + '</b><small>' + esc(CP.t('{n} correct', { n: e.c })) + (e.k ? ' · ' + esc(e.k) : '') + '</small></li>').join('') + '</ol>'
          : '<p class="fine">No runs yet in this mode. Play one to set your first record!</p>';
        html += '<p class="fine lb-note">🔒 Personal records on this phone. Online rankings are not available yet: the game is prepared for them, but nothing is uploaded and no account is needed.</p>';
      } else {
        const c = CP.Cosmetics.counts(d.stats), lv = CP.Levels.progress(d.stats.xp);
        const bar = (label, have, total) => '<div class="col-row"><span>' + label + '</span><div class="bar"><i style="width:' + Math.round(have / total * 100) + '%"></i></div><b>' + have + '/' + total + '</b></div>';
        html = '<div class="level-card"><b>' + CP.t('LEVEL {n}', { n: lv.level }) + '</b><div class="bar"><i style="width:' + Math.round(lv.frac * 100) + '%"></i></div><small>' + CP.t('{cur} / {need} XP to level {n}', { cur: lv.cur, need: lv.need, n: lv.level + 1 }) + '</small></div>' +
          '<h3 class="sec-title">Collection</h3>' + bar('🌍 Worlds', c.theme.have, c.theme.total) + bar('🟥 Tiles', c.tiles.have, c.tiles.total) + bar('✨ Effects', c.particles.have, c.particles.total) +
          bar('🔊 Sounds', c.sounds.have, c.sounds.total) + bar('🏅 Achievements', d.achievements.length, CP.ACHIEVEMENTS.length) +
          '<h3 class="sec-title">Level rewards</h3><div class="level-rewards">' + CP.COSMETICS.theme.filter(t => t.world).map(t =>
            '<div class="' + (t.ok(d.stats) ? 'got' : '') + '"><span>' + WORLD_ICON[t.id] + '</span><b>' + esc(t.name) + '</b><small>' + (t.n ? CP.t('Level {n}', { n: t.n }) : CP.t('Start')) + '</small></div>').join('') + '</div>' +
          '<p class="fine">Every new level also gives a power-up.</p>' +
          '<div class="row2"><button class="btn-sec" id="btnColWorlds">WORLDS</button><button class="btn-sec" id="btnColStyle">STYLE</button></div>';
      }
      $('trophyBody').innerHTML = html;
      $('trophyBody').querySelectorAll('[data-rec]').forEach(b => b.addEventListener('click', () => { CP.Audio.click(); this.recordMode = b.dataset.rec; this.fillTrophies(); }));
      if (tab === 'col') {
        $('btnColWorlds').addEventListener('click', () => { CP.Audio.click(); this.open('ov-worlds'); });
        $('btnColStyle').addEventListener('click', () => { CP.Audio.click(); this.open('ov-style'); });
      }
    },

    // ----- run recap -----
    fillRecap() {
      const r = CP.Game.recap;
      if (!r) { $('recapBody').innerHTML = '<p class="fine">Play a run to see its recap.</p>'; return; }
      const cell = (k, v) => '<div><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>';
      const rules = Object.keys(r.rules).sort((a, b) => r.rules[b] - r.rules[a]);
      const lv = CP.Levels.progress(CP.Storage.data.stats.xp);
      $('recapBody').innerHTML =
        '<div class="recap-head"><small>' + esc(CP.t(r.mode === 'normal' ? 'CLASSIC' : CP.MODES[r.mode].name)) + '</small><b>' + r.score + '</b><span>points</span></div>' +
        '<div class="stat-cells">' + [
          cell('Accuracy', r.accuracy + '%'), cell('Correct', r.correct), cell('Mistakes', r.misses), cell('Best streak', r.bestStreak),
          cell('Avg answer', r.answered ? r.avg.toFixed(2) + ' s' : '–'), cell('Fastest', r.answered ? r.fastest.toFixed(2) + ' s' : '–'),
          cell('Perfect answers', r.perfects), cell('Bosses beaten', r.bosses), cell('Power-ups used', r.powerUsed), cell('Run time', Math.round(r.seconds) + ' s')
        ].join('') + (r.mode === 'endless' ? cell('Lives lost', r.livesLost) : '') + '</div>' +
        (rules.length ? '<h3 class="sec-title">Special rules solved</h3><div class="chips">' + rules.map(k => '<span>' + esc(CP.t((CP.MECHANICS[k] || CP.MODS[k]).title)) + ' ×' + r.rules[k] + '</span>').join('') + '</div>' : '') +
        (r.ghost ? '<p class="recap-ghost">' + (r.ghost.beaten ? '👻 You beat your ghost (' + r.ghost.score + ')!' : '👻 Your ghost: ' + r.ghost.score + ' · ' + (r.ghost.score - r.score) + ' to beat it') + '</p>' : '') +
        (r.rank ? '<p class="recap-ghost">🏅 #' + r.rank + ' in your records</p>' : '') +
        '<h3 class="sec-title">XP</h3><div class="level-card"><b>+' + r.xp + ' XP' + (r.level > r.levelBefore ? ' · LEVEL UP!' : '') + '</b><div class="bar"><i style="width:' + Math.round(lv.frac * 100) + '%"></i></div><small>Level ' + lv.level + ' · ' + lv.cur + '/' + lv.need + ' XP · run ' + r.xpRun + ' XP + rewards ' + (r.xp - r.xpRun) + ' XP</small></div>';
    },

    // ----- practice -----
    fillPractice() {
      $('practiceList').innerHTML = CP.MECH_ORDER.map(id => {
        const m = CP.MECHANICS[id];
        return '<button class="practice-opt" data-mech="' + id + '"><b>' + CP.t(m.title) + '</b><span>' + CP.t(m.help) + '</span></button>';
      }).join('');
      $('practiceList').querySelectorAll('.practice-opt').forEach(b => b.addEventListener('click', () => {
        CP.Audio.unlock(); CP.Audio.click(); CP.Game.start('practice', b.dataset.mech);
      }));
    },

    // ----- how to play -----
    fillHowTo() {
      $('howtoList').innerHTML = CP.MECH_ORDER.map(id => {
        const m = CP.MECHANICS[id];
        return '<div><b>' + CP.t(m.title) + (m.at ? ' <small style="color:var(--dim)">' + CP.t('(after {n} correct)', { n: m.at }) + '</small>' : '') + '</b><span>' + CP.t(m.help) + '</span></div>';
      }).join('') + ['endless', 'rush', 'mystery', 'code'].map(m => '<div><b>' + CP.t(CP.MODES[m].name) + ' <small style="color:var(--dim)">' + CP.t('(mode)') + '</small></b><span>' + esc(CP.t(CP.MODES[m].desc)) + '</span></div>').join('');
    }
  };

  const SETTING_TOGGLES = [['setTutorial', 'tutorial'], ['setMusic', 'music'], ['setVibrate', 'vibrate'], ['setSymbols', 'symbols'],
    ['setMotion', 'reducedMotion'], ['setGhost', 'ghost'], ['setLowGfx', 'lowGfx'], ['setLargeText', 'largeText'], ['setLeftHand', 'leftHand'], ['setPopups', 'popups']];

  function preview(kind, id, ok) {
    if (kind === 'tiles') {
      const st = { neon: 'background:#ff3b5c;border-radius:14px;box-shadow:0 0 12px #ff3b5c', glass: 'background:#ff3b5c55;border:2px solid #ff3b5c;border-radius:14px',
        bubble: 'border-radius:50%;background:radial-gradient(circle at 32% 28%,#fff 0 6%,#ff3b5c 34%,#8a1f32)', outline: 'border:4px solid #ff3b5c;border-radius:14px;box-shadow:0 0 10px #ff3b5c',
        pixel: 'background:#ff3b5c;border-radius:3px;box-shadow:4px 4px 0 rgba(0,0,0,.5)',
        candy: 'border-radius:18px;background:repeating-linear-gradient(135deg,#ff3b5c 0 8px,#ff8fa3 8px 13px)',
        gem: 'border-radius:10px;background:conic-gradient(from 45deg,#ff3b5c,#ff9aae,#b3122f,#ff3b5c);transform:rotate(45deg) scale(.8)' }[id];
      return '<span class="prev" style="' + st + '">' + (ok ? '' : '🔒') + '</span>';
    }
    const ico = { sparks: '✨', confetti: '🎉', stars: '⭐', rings: '⭕', fireworks: '🎆', arcade: '🕹️', chimes: '🔔', retro: '👾' }[id];
    return '<span class="prev" style="background:rgba(255,255,255,.08)">' + (ok ? ico : '🔒') + '</span>';
  }

  CP.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
