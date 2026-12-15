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
        'ov-trophies': 'fillTrophies', 'ov-recap': 'fillRecap'
      }[id];
      if (fill) this[fill]();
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
        box.innerHTML = '<span class="badge ' + a.tier + '">' + a.icon + '</span><div><small>ACHIEVEMENT UNLOCKED</small><b>' + esc(a.name) + '</b><span>+' + CP.Achievements.xp(a) + ' XP</span></div>';
        box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
        setTimeout(() => box.classList.remove('on'), 2400);
      }, 900 + i * 2700));
    },

    // ----- main menu -----
    bindMenu() {
      const tap = (id, fn) => $(id).addEventListener('click', () => { CP.Audio.unlock(); CP.Audio.click(); fn(); });
      tap('btnPlay', () => CP.Game.start('normal'));
      tap('btnModes', () => this.open('ov-modes'));
      tap('btnPower', () => this.open('ov-power'));
      tap('btnTrophies', () => { this.trophyTab = 'ach'; this.open('ov-trophies'); });
      tap('btnLevel', () => { this.trophyTab = 'col'; this.open('ov-trophies'); });
      tap('btnWorlds', () => this.open('ov-worlds'));
      tap('btnMissions', () => this.open('ov-missions'));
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
      tap('btnReset', () => this.confirm('RESET PROGRESS?', 'Scores, statistics, levels, achievements, records, power-ups and unlocked styles will be deleted. Settings are kept.', () => CP.App.resetProgress()));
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
      $('dailyState').textContent = d.daily.rewarded ? 'Done ★' : d.daily.played ? 'Best ' + d.daily.best : 'New today';
      $('dailyDot').classList.toggle('on', !d.daily.played);
      const c = CP.Cosmetics.counts(d.stats);
      $('styleState').textContent = (c.tiles.have + c.particles.have + c.sounds.have) + '/' + (c.tiles.total + c.particles.total + c.sounds.total) + ' unlocked';
      $('styleDot').classList.toggle('on', !!d.styleNew);
      $('worldDot').classList.toggle('on', !!d.worldNew);
      $('trophyDot').classList.toggle('on', !!d.achNew);
      CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
      CP.Weekly.refresh(d.weekly, CP.Weekly.key(), d.stats);
      const md = CP.Missions.doneCount(d.missions), wd = CP.Weekly.doneCount(d.weekly);
      $('missionState').textContent = md + '/3 · 🏆 ' + wd + '/3';
      $('missionDot').classList.toggle('on', d.missions.seen !== d.missions.key || d.weekly.seen !== d.weekly.key);
      const lv = CP.Levels.progress(d.stats.xp);
      $('menuLevel').textContent = 'LV ' + lv.level;
      $('menuXPBar').style.width = Math.round(lv.frac * 100) + '%';
      $('menuXP').textContent = lv.cur + '/' + lv.need + ' XP';
      $('menuPower').textContent = (d.power.freeze || 0) + (d.power.chance || 0) + (d.power.hint || 0);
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
    },
    fillSettings() {
      const s = CP.Storage.data.settings;
      $('setSfx').value = Math.round(s.sfx * 100);
      $('setMusicVol').value = Math.round(s.musicVol * 100);
      for (const [id, key] of SETTING_TOGGLES) { $(id).classList.toggle('on', !!s[key]); $(id).setAttribute('aria-checked', s[key] ? 'true' : 'false'); }
      $('setMusicVol').disabled = !s.music;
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
        html += '<div class="style-group"><h3>' + CP.COSMETIC_LABEL[kind].toUpperCase() + '</h3><div class="style-row">';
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
        if (!CP.Cosmetics.isUnlocked(kind, id, d.stats)) { CP.Audio.click(); this.toast('Locked: ' + CP.COSMETICS[kind].find(x => x.id === id).need); return; }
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
          '<span class="world-txt"><small>' + (it.world ? 'WORLD ' + it.world : 'BONUS WORLD') + '</small><b>' + esc(it.name) + '</b>' +
          '<em>' + (ok ? (sel ? '✓ Selected' : esc(it.desc || 'Tap to travel')) : '🔒 ' + esc(it.need)) + '</em></span></button>';
      }).join('');
      $('worldList').querySelectorAll('.world-card').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.id; CP.Audio.unlock();
        if (!CP.Cosmetics.isUnlocked('theme', id, d.stats)) { CP.Audio.click(); this.toast('Locked: ' + CP.COSMETICS.theme.find(x => x.id === id).need); return; }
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
      $('dailyGoal').textContent = CP.TUNE.dailyTarget + ' correct';
      $('dailyBest').textContent = d.daily.best;
      $('dailyStars').textContent = d.stats.dailyStars + ' ★';
      const today = CP.Daily.key(), streak = CP.Daily.streak(d.days, today);
      $('dailyStreak').textContent = streak + ' day streak' + (streak >= 3 ? ' 🔥' : '');
      $('dailyWeek').innerHTML = CP.Daily.week(today).map(k => {
        const [y, m, dd] = k.split('-').map(Number), day = new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: 'narrow' });
        return '<div class="day' + (d.days.includes(k) ? ' on' : '') + (k === today ? ' today' : '') + '"><span>' + esc(day) + '</span><i>' + (d.days.includes(k) ? '✓' : dd) + '</i></div>';
      }).join('');
      $('dailyStatus').textContent = d.daily.rewarded ? '★ Completed today! Play again to beat your score.' :
        d.daily.played ? 'Not completed yet. Get ' + CP.TUNE.dailyTarget + ' correct for a star.' : 'Same challenges for everyone today. Earn a ★ to unlock styles.';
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
      $('missionTotal').textContent = '· ' + (d.stats.missionStars || 0) + ' ★ · new at midnight';
      const left = CP.Weekly.daysLeft();
      $('weeklyInfo').textContent = '· ' + (d.stats.weeklyTrophies || 0) + ' 🏆 · ' + left + ' day' + (left > 1 ? 's' : '') + ' left';
    },

    // ----- modes -----
    fillModes() {
      const s = CP.Storage.data.stats;
      const best = { normal: s.bestScore, endless: s.bestEndless, rush: s.bestRush, mystery: s.bestMystery };
      const rows = ['normal', 'endless', 'rush', 'mystery', 'code'].map(m => {
        const M = CP.MODES[m];
        return '<button class="mode-card" data-mode="' + m + '"><span class="mode-ico">' + MODE_ICON[m] + '</span><span class="mode-txt"><b>' + M.name + '</b><small>' + esc(M.desc) + '</small></span>' +
          (best[m] != null ? '<span class="mode-best"><small>BEST</small><b>' + (best[m] || 0) + '</b></span>' : '<span class="mode-best">›</span>') + '</button>';
      });
      rows.push('<button class="mode-card" id="btnPractice"><span class="mode-ico">' + MODE_ICON.practice + '</span><span class="mode-txt"><b>PRACTICE</b><small>Train one rule with extra time. Nothing is recorded.</small></span><span class="mode-best">›</span></button>');
      $('modeList').innerHTML = rows.join('');
      $('modeList').querySelectorAll('.mode-card').forEach(b => b.addEventListener('click', () => {
        CP.Audio.unlock(); CP.Audio.click();
        if (b.id === 'btnPractice') { this.open('ov-practice'); return; }
        const m = b.dataset.mode;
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
    enterCode() {
      const parsed = CP.Codes.parse($('codeInput').value);
      if (!parsed) { $('codeError').textContent = 'That code is not valid. Check the 6 letters and numbers (no O, I or L).'; CP.Audio.wrong(); return; }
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
        return '<button class="code-row ' + cmp.result + '" data-code="' + esc(k) + '"><b>' + esc(k) + '</b><span>You ' + esc(e.best) + (e.friend != null ? ' · Friend ' + esc(e.friend) : '') + '</span><em>' +
          ({ win: 'WIN', lose: 'LOSE', tie: 'TIE', none: 'PLAY' })[cmp.result] + '</em></button>';
      }).join('') : '<p class="fine">No codes played yet.</p>';
      $('codeHistory').querySelectorAll('.code-row').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.code; CP.Audio.click(); CP.Game.start('code', { code: k, friend: d.codes[k] ? d.codes[k].friend : null });
      }));
    },

    // ----- power-ups -----
    fillPower() {
      const inv = CP.Storage.data.power;
      $('powerList').innerHTML = CP.POWER_ORDER.map(id => {
        const p = CP.POWERUPS[id];
        return '<div class="power-row"><span class="power-ico">' + p.icon + '</span><div><b>' + p.name + '</b><small>' + esc(p.help) + '</small></div><em>× ' + (inv[id] || 0) + '</em></div>';
      }).join('');
    },

    // ----- trophy room -----
    fillTrophies() {
      const d = CP.Storage.data, tab = this.trophyTab;
      if (tab === 'ach') { d.achNew = false; CP.Storage.save(); }
      $('trophyTabs').querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'); });
      let html = '';
      if (tab === 'ach') {
        html = '<p class="fine">' + d.achievements.length + ' of ' + CP.ACHIEVEMENTS.length + ' unlocked · bronze 50 XP · silver 100 XP · gold 200 XP</p><div class="ach-grid">' +
          CP.ACHIEVEMENTS.map(a => {
            const got = d.achievements.includes(a.id);
            return '<div class="ach' + (got ? ' got' : '') + '"><span class="badge ' + a.tier + '">' + (got ? a.icon : '🔒') + '</span><b>' + esc(a.name) + '</b><small>' + esc(a.desc) + '</small><em>+' + CP.Achievements.xp(a) + ' XP</em></div>';
          }).join('') + '</div>';
      } else if (tab === 'rec') {
        const modes = CP.RECORD_MODES;
        html = '<div class="subtabs">' + modes.map(m => '<button data-rec="' + m + '" class="' + (m === this.recordMode ? 'on' : '') + '">' + (m === 'normal' ? 'CLASSIC' : CP.MODES[m].name.replace('60-SECOND ', '')) + '</button>').join('') + '</div>';
        const list = CP.Records.top(d.scores, this.recordMode);
        html += list.length ? '<ol class="records">' + list.map((e, i) => '<li class="' + (i < 3 ? 'top' + (i + 1) : '') + '"><span>' + (['🥇', '🥈', '🥉'][i] || '#' + (i + 1)) + '</span><b>' + esc(e.s) + '</b><small>' + esc(e.c) + ' correct' + (e.k ? ' · ' + esc(e.k) : '') + '</small></li>').join('') + '</ol>'
          : '<p class="fine">No runs yet in this mode. Play one to set your first record!</p>';
        html += '<p class="fine lb-note">🔒 Personal records on this phone. Online rankings are not available yet: the game is prepared for them, but nothing is uploaded and no account is needed.</p>';
      } else {
        const c = CP.Cosmetics.counts(d.stats), lv = CP.Levels.progress(d.stats.xp);
        const bar = (label, have, total) => '<div class="col-row"><span>' + label + '</span><div class="bar"><i style="width:' + Math.round(have / total * 100) + '%"></i></div><b>' + have + '/' + total + '</b></div>';
        html = '<div class="level-card"><b>LEVEL ' + lv.level + '</b><div class="bar"><i style="width:' + Math.round(lv.frac * 100) + '%"></i></div><small>' + lv.cur + ' / ' + lv.need + ' XP to level ' + (lv.level + 1) + '</small></div>' +
          '<h3 class="sec-title">Collection</h3>' + bar('🌍 Worlds', c.theme.have, c.theme.total) + bar('🟥 Tiles', c.tiles.have, c.tiles.total) + bar('✨ Effects', c.particles.have, c.particles.total) +
          bar('🔊 Sounds', c.sounds.have, c.sounds.total) + bar('🏅 Achievements', d.achievements.length, CP.ACHIEVEMENTS.length) +
          '<h3 class="sec-title">Level rewards</h3><div class="level-rewards">' + CP.COSMETICS.theme.filter(t => t.world).map(t =>
            '<div class="' + (t.ok(d.stats) ? 'got' : '') + '"><span>' + WORLD_ICON[t.id] + '</span><b>' + esc(t.name) + '</b><small>' + (t.n ? 'Level ' + t.n : 'Start') + '</small></div>').join('') + '</div>' +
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
        '<div class="recap-head"><small>' + esc(r.mode === 'normal' ? 'CLASSIC' : CP.MODES[r.mode].name) + '</small><b>' + r.score + '</b><span>points</span></div>' +
        '<div class="stat-cells">' + [
          cell('Accuracy', r.accuracy + '%'), cell('Correct', r.correct), cell('Mistakes', r.misses), cell('Best streak', r.bestStreak),
          cell('Avg answer', r.answered ? r.avg.toFixed(2) + ' s' : '–'), cell('Fastest', r.answered ? r.fastest.toFixed(2) + ' s' : '–'),
          cell('Perfect answers', r.perfects), cell('Bosses beaten', r.bosses), cell('Power-ups used', r.powerUsed), cell('Run time', Math.round(r.seconds) + ' s')
        ].join('') + (r.mode === 'endless' ? cell('Lives lost', r.livesLost) : '') + '</div>' +
        (rules.length ? '<h3 class="sec-title">Special rules solved</h3><div class="chips">' + rules.map(k => '<span>' + esc((CP.MECHANICS[k] || CP.MODS[k]).title) + ' ×' + r.rules[k] + '</span>').join('') + '</div>' : '') +
        (r.ghost ? '<p class="recap-ghost">' + (r.ghost.beaten ? '👻 You beat your ghost (' + r.ghost.score + ')!' : '👻 Your ghost: ' + r.ghost.score + ' · ' + (r.ghost.score - r.score) + ' to beat it') + '</p>' : '') +
        (r.rank ? '<p class="recap-ghost">🏅 #' + r.rank + ' in your records</p>' : '') +
        '<h3 class="sec-title">XP</h3><div class="level-card"><b>+' + r.xp + ' XP' + (r.level > r.levelBefore ? ' · LEVEL UP!' : '') + '</b><div class="bar"><i style="width:' + Math.round(lv.frac * 100) + '%"></i></div><small>Level ' + lv.level + ' · ' + lv.cur + '/' + lv.need + ' XP · run ' + r.xpRun + ' XP + rewards ' + (r.xp - r.xpRun) + ' XP</small></div>';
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
      }).join('') + ['endless', 'rush', 'mystery', 'code'].map(m => '<div><b>' + CP.MODES[m].name + ' <small style="color:var(--dim)">(mode)</small></b><span>' + esc(CP.MODES[m].desc) + '</span></div>').join('');
    }
  };

  const SETTING_TOGGLES = [['setTutorial', 'tutorial'], ['setMusic', 'music'], ['setVibrate', 'vibrate'], ['setSymbols', 'symbols'],
    ['setMotion', 'reducedMotion'], ['setGhost', 'ghost'], ['setLowGfx', 'lowGfx']];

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
