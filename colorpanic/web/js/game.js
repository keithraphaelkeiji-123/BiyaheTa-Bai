/* COLOR PANIC: the game itself. A small state machine driven by requestAnimationFrame.
   Phases:  countdown -> (intro) -> (show, memory only) -> play -> gap -> next challenge ...  -> over
   `paused` freezes every clock. Rules (which tap is correct) live in challenge.js, scoring in scoring.js. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const $ = id => document.getElementById(id);
  const T = CP.TUNE;

  // The first-launch tutorial: three hand-made rounds with no timer.
  const TUTORIAL = [
    { ch: { mech: 'basic', target: 'red', tiles: ['blue', 'green', 'red', 'yellow'] }, hint: true,
      coach: 'Tap the tile with the named color. The glowing one!' },
    { ch: { mech: 'reverse', target: 'blue', tiles: ['blue', 'blue', 'yellow', 'blue'] },
      coach: 'Rules change as you score. NOT BLUE means: tap any tile that is not blue.' },
    { ch: { mech: 'fake', target: 'green', ink: 'red', tiles: ['red', 'yellow', 'blue', 'green'] },
      coach: 'Tricky one: read the WORD, not its paint color.' }
  ];

  const G = {
    active: false,      // a run exists (playing, paused or just ended)
    over: false,
    paused: false,
    mode: 'normal',     // 'normal' | 'daily' | 'practice' (no game over) | 'tutorial' (first launch, no timer)
    daily: false,
    dailyList: null, dailyIdx: 0,
    practiceMech: null, tutStep: 0,
    mechs: {},          // special rounds solved this run, for missions: { reverse: 2, ... }
    run: null, history: [], rng: Math.random,
    ch: null, p: null,
    phase: 'idle', clock: 0, elapsed: 0, moveClock: 0, switched: false,
    cd: 0, cdShown: -1,
    tapped: [],         // tile indexes already tapped correctly (DOUBLE)
    slots: [],          // slots[i] = grid cell of tile i (MOVING shuffles this)
    tileEls: [],
    runStart: 0, runSeconds: 0,
    lastT: 0, loopOn: false,

    init() {
      $('board').addEventListener('pointerdown', e => {
        const el = e.target.closest('.tile'); if (!el) return;
        e.preventDefault();
        this.tap(+el.dataset.i);
      });
      $('intro').addEventListener('pointerdown', () => { if (this.phase === 'intro' && !this.paused && this.cd <= 0) this.clock = Math.min(this.clock, 0.15); });
      root.addEventListener('resize', () => this.layout());
    },

    // ---------- run control ----------
    start(mode, mech) {
      if (mode === true) mode = 'daily';
      if (!mode) mode = 'normal';
      CP.UI.closeAll();
      CP.UI.show('scr-game');
      const d = CP.Storage.data;
      this.mode = mode; this.daily = mode === 'daily';
      this.practiceMech = mode === 'practice' ? (mech || 'basic') : null;
      this.tutStep = 0; this.mechs = {};
      const sg = $('scr-game');
      sg.classList.toggle('mode-practice', mode === 'practice'); sg.classList.toggle('mode-tutorial', mode === 'tutorial');
      this.coach('');
      this.run = CP.Scoring.newRun();
      this.history = [];
      this.over = false; this.paused = false; this.active = true;
      this.runStart = performance.now(); this.runSeconds = 0;
      if (this.daily) {
        CP.Daily.refresh(d.daily);
        this.dailyList = CP.Daily.challenges(d.daily.key);
        this.dailyIdx = 0;
      }
      this.updateHud();
      $('board').innerHTML = ''; this.tileEls = [];
      this.setInstr({ main: '', sub: '' });
      $('instrTag').textContent = { daily: 'DAILY CHALLENGE', practice: 'PRACTICE', tutorial: 'TUTORIAL' }[mode] || '';
      $('timerFill').style.transform = 'scaleX(1)'; $('timerFill').classList.remove('low');
      CP.FX.clear(); CP.FX.setDistract(false);
      CP.Audio.setIntensity(0); CP.Audio.startMusic();
      this.phase = 'wait';
      if (mode === 'tutorial') this.cd = 0; else this.beginCountdown();
      this.next();
      this.loop();
    },
    restart() { this.finishIfRunning(); this.start(this.mode, this.practiceMech); },
    toMenu() {
      this.finishIfRunning();
      if (this.mode === 'tutorial') this.finishTutorial();
      this.coach('');
      this.active = false; this.phase = 'idle'; this.paused = false;
      CP.FX.setDistract(false); CP.Audio.setIntensity(0);
      $('countdown').classList.remove('on'); $('intro').classList.remove('on'); $('scr-game').classList.remove('counting');
      CP.UI.closeAll(); CP.UI.show('scr-menu');
    },
    // a run quit from the pause menu still counts in the statistics
    finishIfRunning() { if (this.counts() && this.active && !this.over && this.run && this.run.correct > 0) this.record(); },
    // only normal and daily runs count in statistics, missions and unlocks
    counts() { return this.mode === 'normal' || this.mode === 'daily'; },

    pause() {
      if (!this.active || this.over || this.paused) return;
      this.paused = true;
      $('countdown').classList.remove('on');
      $('scr-game').classList.add('counting'); // board stays hidden while paused: no free thinking time
      CP.FX.setDistract(false);
      CP.UI.open('ov-pause');
    },
    resume() {
      if (!this.paused) return;
      CP.UI.closeAll();
      this.paused = false;
      CP.FX.setDistract(!!(this.p && this.p.distract));
      // a short 3-2-1 so the player is ready again (never resume straight into a running timer)
      if (this.phase === 'play' || this.phase === 'show' || this.cd > 0) this.beginCountdown();
      else $('scr-game').classList.remove('counting');
      this.lastT = performance.now();
    },
    beginCountdown() { this.cd = 3; this.cdShown = -1; },

    // ---------- challenges ----------
    next() {
      const d = CP.Storage.data;
      if (this.mode === 'tutorial') {
        if (this.tutStep >= TUTORIAL.length) { this.tutorialDone(); return; }
        const st = TUTORIAL[this.tutStep++];
        this.ch = Object.assign({ round: 0, time: 99, need: 1 }, st.ch, { tiles: st.ch.tiles.slice() });
        this.p = { distract: false, gap: 350, round: 0 };
        this.history.push(this.ch.mech);
        this.tapped = []; this.elapsed = 0; this.moveClock = 0; this.switched = false;
        this.buildBoard();
        $('instrTag').textContent = 'TUTORIAL ' + this.tutStep + '/' + TUTORIAL.length;
        this.coach(st.coach);
        this.enter('play');
        if (st.hint) this.showHint();
        return;
      }
      if (this.mode === 'practice') {
        // a fixed, slightly relaxed difficulty a few rounds after the rule normally unlocks
        const m = this.practiceMech;
        this.p = CP.Difficulty.params(CP.MECHANICS[m].at + 4, this.rng, this.history, m);
        this.p.time = Math.round(this.p.time * 1.4 * 100) / 100;
        let ch, tries = 0;
        do { ch = CP.Challenge.build(this.p, this.rng); tries++; } while (!CP.Challenge.isFair(ch) && tries < 20);
        this.ch = ch;
        this.coach('');
      } else if (this.daily) {
        if (this.dailyIdx >= this.dailyList.length) { this.end('complete'); return; }
        this.ch = this.dailyList[this.dailyIdx++];
        this.p = { distract: false, gap: CP.Difficulty.gap(T.dailyRound), round: T.dailyRound };
      } else {
        const round = this.run.correct;
        this.p = CP.Difficulty.params(round, this.rng, this.history);
        let ch, tries = 0;
        do { ch = CP.Challenge.build(this.p, this.rng); tries++; } while (!CP.Challenge.isFair(ch) && tries < 20);
        this.ch = ch;
      }
      this.history.push(this.ch.mech);
      this.tapped = []; this.elapsed = 0; this.moveClock = 0; this.switched = false;
      this.buildBoard();
      CP.FX.setDistract(!!this.p.distract && !this.paused);
      CP.Audio.setIntensity(this.run.correct >= 45 ? 2 : this.run.correct >= 21 ? 1 : 0);
      $('timerFill').style.transform = 'scaleX(1)'; $('timerFill').classList.remove('low');
      $('instrTag').textContent = this.daily ? 'DAILY ' + this.dailyIdx + '/' + this.dailyList.length :
        this.mode === 'practice' ? 'PRACTICE · ' + CP.MECHANICS[this.ch.mech].title : (this.ch.mech !== 'basic' ? CP.MECHANICS[this.ch.mech].title : '');

      if (!d.seenMech.includes(this.ch.mech)) {
        d.seenMech.push(this.ch.mech); CP.Storage.save();
        if (this.ch.mech !== 'basic') { this.enter('intro'); return; }
      }
      this.afterIntro();
    },
    afterIntro() { this.enter(this.ch.mech === 'memory' ? 'show' : 'play'); },

    enter(phase) {
      this.phase = phase;
      const ch = this.ch;
      $('intro').classList.toggle('on', phase === 'intro');
      if (phase === 'intro') {
        const m = CP.MECHANICS[ch.mech];
        $('introTitle').textContent = m.title; $('introHelp').textContent = m.help;
        this.clock = T.introTime + 0.6;
        this.setInstr({ main: '', sub: '' });
        this.tileEls.forEach(el => el.classList.add('hidden'));
        if (this.cd <= 0) CP.Audio.newRule();
      } else if (phase === 'show') {
        this.clock = ch.showTime;
        this.setInstr(CP.Challenge.describe(ch, 0, 'show'));
        this.tileEls.forEach(el => el.classList.add('hidden'));
      } else if (phase === 'play') {
        this.tileEls.forEach(el => el.classList.remove('hidden'));
        this.setInstr(CP.Challenge.describe(ch, 0, 'play'));
      } else if (phase === 'gap') {
        this.clock = this.p.gap / 1000;
      }
    },

    // ---------- board ----------
    buildBoard() {
      const b = $('board'); b.innerHTML = '';
      this.tileEls = this.ch.tiles.map((id, i) => {
        const c = CP.COLOR[id], el = document.createElement('button');
        el.className = 'tile'; el.dataset.i = i; el.dataset.color = id;
        el.setAttribute('aria-label', c.name);
        el.style.setProperty('--c', c.hex);
        el.innerHTML = CP.symbolSVG(c.sym);
        b.appendChild(el);
        return el;
      });
      this.slots = this.ch.tiles.map((_, i) => i);
      this.layout(true);
    },
    grid(n) { return n <= 4 ? [2, 2] : n <= 6 ? [2, 3] : n <= 9 ? [3, 3] : [3, 4]; },
    layout(instant) {
      if (!this.tileEls.length) return;
      const wrap = $('boardWrap'), W = wrap.clientWidth, H = wrap.clientHeight;
      const [cols, rows] = this.grid(this.tileEls.length), gap = Math.max(10, Math.min(18, W * 0.035));
      const size = Math.max(40, Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows, 190));
      const ox = (W - (size * cols + gap * (cols - 1))) / 2, oy = Math.max(0, (H - (size * rows + gap * (rows - 1))) / 2);
      this.tileEls.forEach((el, i) => {
        const s = this.slots[i], x = ox + (s % cols) * (size + gap), y = oy + Math.floor(s / cols) * (size + gap);
        if (instant) el.style.transition = 'none';
        el.style.width = size + 'px'; el.style.height = size + 'px';
        el.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        if (instant) { void el.offsetWidth; el.style.transition = ''; }
      });
    },
    shuffleTiles() {
      // move every tile to a new cell where possible (a derangement keeps the shuffle visible)
      const n = this.slots.length, old = this.slots.slice();
      let s, tries = 0;
      do { s = CP.shuffle(Math.random, old); tries++; } while (tries < 10 && s.some((v, i) => v === old[i]));
      this.slots = s; this.layout(false);
      CP.Audio.shuffle();
    },

    // ---------- input ----------
    tap(i) {
      if (!this.active || this.over || this.paused || this.cd > 0 || this.phase !== 'play') return;
      CP.Audio.unlock();
      const ch = this.ch, el = this.tileEls[i], color = ch.tiles[i];
      if (this.tapped.includes(i)) return; // DOUBLE: same tile twice does nothing
      if (!CP.Challenge.isCorrect(ch, color, this.elapsed)) { if (this.counts()) this.fail('wrong', i); else this.softMiss(i); return; }
      el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
      const r = el.getBoundingClientRect();
      CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, CP.COLOR[color].hex, this.run.streak >= 9);
      this.tapped.push(i);
      if (this.tapped.length < ch.need) { el.classList.add('marked'); CP.Audio.click(); CP.Audio.vibrate(12); return; }
      // challenge solved
      const frac = this.mode === 'tutorial' ? 1 : Math.max(0, 1 - this.elapsed / ch.time);
      const pts = CP.Scoring.correct(this.run, frac, ch.mech);
      if (ch.mech !== 'basic') this.mechs[ch.mech] = (this.mechs[ch.mech] || 0) + 1;
      if (this.mode === 'tutorial') { this.tileEls.forEach(t => t.classList.remove('hint')); this.coach('Nice!'); }
      this.floatText('+' + pts, r, CP.COLOR[color].hex);
      CP.Audio.correct(this.run.streak); CP.Audio.vibrate(15);
      if (this.run.streak % T.multStep === 0) { const h = $('hudStreak'); h.classList.remove('hot'); void h.offsetWidth; h.classList.add('hot'); }
      this.updateHud();
      this.enter('gap');
    },

    floatText(text, rect, hex) {
      const wrap = $('scr-game'), f = document.createElement('div');
      f.className = 'float'; f.textContent = text; f.style.setProperty('--c', hex);
      f.style.left = (rect.left + rect.width / 2) + 'px'; f.style.top = (rect.top + rect.height / 2 - 20) + 'px';
      f.style.position = 'fixed';
      wrap.appendChild(f); setTimeout(() => f.remove(), 850);
    },

    fail(reason, tappedIndex) {
      if (this.over) return;
      this.over = true; this.phase = 'over';
      CP.Scoring.miss(this.run);
      const ch = this.ch;
      if (tappedIndex != null) this.tileEls[tappedIndex].classList.add('wrong');
      // show the right answer(s) so the player learns why
      this.tileEls.forEach((el, i) => {
        el.classList.remove('hidden');
        if (!this.tapped.includes(i) && CP.Challenge.isCorrect(ch, ch.tiles[i], this.elapsed)) el.classList.add('answer');
      });
      this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
      CP.Audio.wrong(); CP.Audio.vibrate([60, 40, 120]);
      const s = $('scr-game'); s.classList.remove('shake', 'flash'); void s.offsetWidth; s.classList.add('shake', 'flash');
      CP.FX.setDistract(false); CP.Audio.setIntensity(0);
      setTimeout(() => this.end(reason), 900);
    },

    // ---------- end of a run ----------
    record() {
      const d = CP.Storage.data;
      this.runSeconds = (performance.now() - this.runStart) / 1000;
      const res = CP.Stats.recordRun(d.stats, this.run, this.runSeconds, this.daily);
      let dailyRes = null;
      if (this.daily) { dailyRes = CP.Daily.finish(d.daily, d.stats, this.run); CP.Daily.markPlayed(d.days, d.daily.key); }
      // missions: refresh first in case midnight passed during the run
      CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
      const missions = CP.Missions.update(d.missions, {
        score: this.run.score, bestStreak: this.run.bestStreak, correct: this.run.correct, mechs: this.mechs,
        dailyStar: d.daily.key === CP.Daily.key() && d.daily.rewarded
      });
      d.stats.missionStars = (d.stats.missionStars || 0) + missions.length;
      const unlocks = CP.Cosmetics.newlyUnlocked(d.stats, d.cosmetics);
      if (unlocks.length) d.styleNew = true;
      d.firstRun = false;
      CP.Storage.save();
      this.recorded = true;
      return { newBest: res.newBest, dailyRes, unlocks, missions };
    },
    end(reason) {
      if (!this.active) return;
      this.over = true; this.phase = 'over';
      const out = this.record(), d = CP.Storage.data;
      $('overReason').textContent = reason === 'complete' ? 'DAILY COMPLETE!' : reason === 'time' ? "TIME'S UP" : 'WRONG COLOR';
      $('overReason').style.color = reason === 'complete' ? 'var(--ok)' : '';
      $('overMode').textContent = this.daily ? 'Daily challenge · ' + d.daily.key : '';
      $('overScore').textContent = this.run.score;
      $('overBest').classList.toggle('on', out.newBest);
      $('overCorrect').textContent = this.run.correct;
      $('overStreak').textContent = this.run.bestStreak;
      $('overBestScore').textContent = this.daily ? d.daily.best : d.stats.bestScore;
      $('overBestScore').previousElementSibling.textContent = this.daily ? "Today's best" : 'Best score';
      $('overDaily').textContent = !this.daily ? '' : out.dailyRes.rewarded ? '★ Daily star earned!' :
        d.daily.rewarded ? '★ Already completed today' : (T.dailyTarget - this.run.correct) + ' more correct needed for the daily star';
      $('overUnlocks').textContent = out.unlocks.length ? '🎨 Unlocked: ' + out.unlocks.map(u => u.name).join(', ') : '';
      $('overMissions').textContent = out.missions.map(m => '🎯 Mission done: ' + CP.Missions.text(m) + ' (+1 ★)').join('\n');
      $('overNear').textContent = this.daily || out.newBest ? '' : (CP.Progress.nearBest(this.run.score, d.stats.bestScore) || '');
      const nx = CP.Progress.nextUnlock(d.stats);
      $('overNext').hidden = !nx;
      if (nx) { $('overNextText').textContent = 'Next unlock: ' + nx.name + ' · ' + nx.text; $('overNextBar').style.width = Math.round(nx.frac * 100) + '%'; }
      this.lastResult = { score: this.run.score, bestStreak: this.run.bestStreak, correct: this.run.correct, daily: this.daily, newBest: out.newBest, key: d.daily.key };
      CP.UI.open('ov-over');
      if (out.newBest || (out.dailyRes && out.dailyRes.rewarded)) CP.Audio.best(); else CP.Audio.gameOver();
      if (out.unlocks.length || out.missions.length) setTimeout(() => CP.Audio.reward(), 700);
      if (out.newBest) { const r = $('overScore').getBoundingClientRect(); CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, '#ffd93b', true); }
    },

    // ---------- practice and tutorial: a mistake teaches instead of ending the run ----------
    softMiss(i) {
      const ch = this.ch;
      CP.Scoring.miss(this.run); this.updateHud();
      CP.Audio.wrong(); CP.Audio.vibrate(60);
      if (i != null) { const el = this.tileEls[i]; el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); }
      if (this.mode === 'tutorial') { this.coach('Not that one. Look at the glowing tile!'); this.showHint(); return; }
      // practice: show the answer for a moment, then a new challenge
      this.phase = 'gap'; this.clock = 0.9;
      this.tileEls.forEach((el, k) => { el.classList.remove('hidden'); if (CP.Challenge.isCorrect(ch, ch.tiles[k], this.elapsed)) el.classList.add('answer'); });
      this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
      this.coach(i == null ? "Time's up! The outlined tile was right." : 'The outlined tile was right. Keep practising!');
    },
    showHint() { this.tileEls.forEach((el, k) => el.classList.toggle('hint', CP.Challenge.isCorrect(this.ch, this.ch.tiles[k], 0))); },
    coach(text) {
      const el = $('coach'); if (!el) return;
      if (el.textContent === text) return;
      el.textContent = text;
      this.layout(true); // the board gets a little shorter or taller
    },
    tutorialDone() {
      this.over = true; this.phase = 'over';
      this.finishTutorial();
      this.tutorialCompleted();
      CP.Audio.best();
      CP.UI.open('ov-ready');
    },
    finishTutorial() { const d = CP.Storage.data; if (d.firstRun) { d.firstRun = false; CP.Storage.save(); } },
    // all 3 rounds finished: the tutorial never shows at start again (it can be replayed from Settings)
    tutorialCompleted() { const d = CP.Storage.data; d.settings.tutorial = false; CP.Storage.save(); },

    // ---------- HUD and instruction ----------
    updateHud() {
      const d = CP.Storage.data, r = this.run;
      $('hudScore').textContent = r.score;
      $('hudSub').textContent = this.daily ? 'GOAL ' + Math.min(r.correct, T.dailyTarget) + '/' + T.dailyTarget :
        this.mode === 'practice' ? 'PRACTICE · ' + r.correct + ' RIGHT' : this.mode === 'tutorial' ? 'NO TIMER' : 'BEST ' + Math.max(d.stats.bestScore, r.score);
      $('hudMult').textContent = 'x' + CP.Scoring.multiplier(r.streak);
      $('hudStreakN').textContent = 'STREAK ' + r.streak;
    },
    setInstr(desc) {
      const main = $('instrMain'), sub = $('instrSub'), sw = $('instrSwatch');
      main.className = 'instr-main' + (desc.strike ? ' strike' : '') + (desc.alert ? ' alert' : '');
      main.style.color = desc.ink ? CP.COLOR[desc.ink].hex : '';
      main.style.textShadow = desc.ink ? '0 0 18px ' + CP.COLOR[desc.ink].hex + '88' : '';
      let html = '';
      if (desc.main) {
        html = '<span class="word">' + desc.main + '</span>';
        // colourblind symbol: the symbol of the colour the WORD names (never the misleading ink)
        if (CP.Storage.data.settings.symbols && this.ch) {
          const named = this.ch.mech === 'memory' ? null : CP.Challenge.currentTarget(this.ch, this.elapsed);
          if (named && desc.main !== '?') html += '<span style="color:' + (desc.fake ? '#fff' : CP.COLOR[named].hex) + ';display:inline-flex">' + CP.symbolSVG(CP.COLOR[named].sym) + '</span>';
        }
      }
      main.innerHTML = html;
      sub.textContent = desc.sub || '';
      sub.className = 'instr-sub' + (desc.alert ? ' alert' : '');
      if (desc.swatch) {
        const c = CP.COLOR[desc.swatch];
        sw.style.setProperty('--c', c.hex); sw.innerHTML = CP.Storage.data.settings.symbols ? CP.symbolSVG(c.sym) : '';
        sw.classList.add('on');
      } else sw.classList.remove('on');
    },

    // ---------- main loop ----------
    loop() {
      if (this.loopOn) return;
      this.loopOn = true; this.lastT = performance.now();
      const step = t => {
        if (!this.active) { this.loopOn = false; return; }
        const dt = Math.min(0.1, Math.max(0, (t - this.lastT) / 1000)); this.lastT = t;
        if (!this.paused && !this.over) this.update(dt);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    update(dt) {
      // 3-2-1 countdown freezes everything else
      if (this.cd > 0) {
        this.cd -= dt;
        const n = Math.ceil(this.cd), el = $('countdown');
        if (this.cd > 0) {
          if (n !== this.cdShown) { this.cdShown = n; el.textContent = n; el.classList.add('on'); $('scr-game').classList.add('counting'); CP.Audio.tick(n); }
          return;
        }
        el.classList.remove('on'); $('scr-game').classList.remove('counting'); CP.Audio.tick(0);
        if (this.phase === 'intro') CP.Audio.newRule();
        return;
      }
      const ch = this.ch;
      if (this.phase === 'intro') { this.clock -= dt; if (this.clock <= 0) { $('intro').classList.remove('on'); this.afterIntro(); } return; }
      if (this.phase === 'show') { this.clock -= dt; if (this.clock <= 0) this.enter('play'); return; }
      if (this.phase === 'gap') { this.clock -= dt; if (this.clock <= 0) this.next(); return; }
      if (this.phase !== 'play' || this.mode === 'tutorial') return;

      this.elapsed += dt;
      const frac = Math.max(0, 1 - this.elapsed / ch.time);
      const fill = $('timerFill');
      fill.style.transform = 'scaleX(' + frac.toFixed(4) + ')';
      fill.classList.toggle('low', frac < 0.3);
      if (ch.mech === 'switch' && !this.switched && this.elapsed >= ch.switchAt) {
        this.switched = true;
        this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
        CP.Audio.alert(); CP.Audio.vibrate(25);
      }
      if (ch.mech === 'moving') {
        this.moveClock += dt;
        if (this.moveClock >= ch.moveEvery) { this.moveClock = 0; this.shuffleTiles(); }
      }
      if (this.elapsed >= ch.time) { if (this.counts()) this.fail('time', null); else this.softMiss(null); }
    }
  };

  CP.Game = G;
})(typeof window !== 'undefined' ? window : globalThis);
