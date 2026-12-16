/* COLOR PANIC: the game itself. A small state machine driven by requestAnimationFrame.
   Phases:  countdown -> (intro tips) -> (reveal: MYSTERY / BOSS) -> (show: MEMORY) -> play -> gap -> next ... -> over
   `paused` freezes every clock. Rules (which tap is correct) live in challenge.js, scoring in scoring.js.

   Modes (see CP.MODES in config.js):
   normal (CLASSIC)  one mistake ends the run; boss rounds; power-ups; ghost
   endless           3 lives, keeps getting harder, +1 life every 30 correct
   rush              60 seconds total; a mistake costs 3 seconds
   mystery           every round is a hidden mix of rules, revealed when it starts
   code              a fixed 25-challenge sequence from a challenge code (no power-ups)
   daily             today's 20 fixed challenges (no power-ups)
   practice          one rule, mistakes teach (nothing recorded)
   tutorial          4 guided rounds (first launch) */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const $ = id => document.getElementById(id);
  const T = CP.TUNE;

  // The tutorial: three rounds with no timer, then one with a relaxed timer to learn the bar.
  const TUTORIAL = [
    { ch: { mech: 'basic', target: 'red', tiles: ['blue', 'green', 'red', 'yellow'] }, hint: true,
      coach: 'Tap the tile with the named color. The glowing one!' },
    { ch: { mech: 'reverse', target: 'blue', tiles: ['blue', 'blue', 'yellow', 'blue'] },
      coach: 'Rules change as you score. NOT BLUE means: tap any tile that is not blue.' },
    { ch: { mech: 'fake', target: 'green', ink: 'red', tiles: ['red', 'yellow', 'blue', 'green'] },
      coach: 'Tricky one: read the WORD, not its paint color.' },
    { ch: { mech: 'basic', target: 'yellow', tiles: ['green', 'yellow', 'red', 'blue'], time: 6 }, timed: true,
      coach: 'The bar on top is your timer. Tap YELLOW before it runs out!' }
  ];

  // one-time explanations (shown with the timer stopped)
  const TIPS = {
    endless: ['ENDLESS', 'You have 3 lives ♥♥♥. A mistake costs one. +1 life every 30 correct. It never stops getting harder.'],
    rush: ['60-SECOND RUSH', 'Score as much as you can in 60 seconds. No single-round timer, but a mistake costs 3 seconds.'],
    mystery: ['MYSTERY', 'Every round hides a surprise mix of rules. It is revealed just before the timer starts.'],
    code: ['CHALLENGE CODE', 'Everyone with this code gets exactly the same 25 challenges. One mistake ends it. Compare scores!'],
    boss: ['BOSS ROUND', 'Every 10 correct answers: a bigger board and mixed rules. Beat it for double points and a power-up.'],
    power: ['POWER-UPS', '❄️ Freeze stops the timer 3 s · 🛡️ Second Chance forgives one mistake · 💡 Hint dims some wrong tiles. Each once per run.']
  };

  const G = {
    active: false,      // a run exists (playing, paused or just ended)
    over: false,
    paused: false,
    mode: 'normal',
    daily: false,
    list: null, listIdx: 0,          // fixed sequences: daily and challenge codes
    code: null, friendScore: null,
    practiceMech: null, tutStep: 0,
    mechs: {},          // special rounds solved this run, for missions: { reverse: 2, ... }
    run: null, history: [], rng: Math.random,
    ch: null, p: null,
    phase: 'idle', clock: 0, elapsed: 0, moveClock: 0, switched: false, revealed: false,
    cd: 0, cdShown: -1,
    tapped: [],         // tile indexes already tapped correctly (DOUBLE)
    slots: [],          // slots[i] = grid cell of tile i (MOVING shuffles this)
    tileEls: [],
    tips: [],           // explanations waiting to be shown before this round
    lives: 0, rushLeft: 0, freeze: 0,
    used: null,         // power-ups used this run
    runClock: 0, timeline: [], ghost: null, lastGhostText: '',
    lastBossRound: -1, bossRewards: 0,
    shuffleRng: null,
    runStart: 0, runSeconds: 0, pausedAt: 0,
    lastT: 0, loopOn: false,

    init() {
      $('board').addEventListener('pointerdown', e => {
        const el = e.target.closest('.tile'); if (!el) return;
        e.preventDefault();
        this.tap(+el.dataset.i);
      });
      const skip = () => { if ((this.phase === 'intro' || this.phase === 'reveal') && !this.paused && this.cd <= 0) this.clock = Math.min(this.clock, 0.15); };
      $('intro').addEventListener('pointerdown', skip);
      $('reveal').addEventListener('pointerdown', skip);
      $('powerBar').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) this.usePower(b.dataset.p); });
      root.addEventListener('resize', () => this.layout());
      // the board area changes size when the instruction, coach text or power-up bar changes: re-place the tiles
      if (root.ResizeObserver) new ResizeObserver(() => this.layout(true)).observe($('boardWrap'));
    },

    // ---------- run control ----------
    // start(mode, arg): arg = rule id for practice, { code, friend } for a challenge code
    start(mode, arg) {
      if (mode === true) mode = 'daily';
      if (!mode || !CP.MODES[mode]) mode = 'normal';
      CP.UI.closeAll();
      CP.UI.show('scr-game');
      const d = CP.Storage.data, M = CP.MODES[mode];
      this.mode = mode; this.daily = mode === 'daily';
      this.practiceMech = mode === 'practice' ? (arg || 'basic') : null;
      this.code = mode === 'code' ? arg.code : null;
      this.friendScore = mode === 'code' ? (arg.friend != null ? arg.friend : null) : null;
      this.tutStep = 0; this.mechs = {}; this.tips = [];
      const sg = $('scr-game');
      for (const m of Object.keys(CP.MODES)) sg.classList.toggle('mode-' + m, m === mode);
      sg.classList.remove('boss', 'tut-timed', 'rush-low');
      this.coach('');
      this.run = CP.Scoring.newRun();
      Object.assign(this.run, { bosses: 0, perfects: 0, misses: 0, times: [], powerUsed: 0, livesLost: 0 });
      this.history = [];
      this.over = false; this.paused = false; this.active = true;
      this.runStart = performance.now(); this.runSeconds = 0; this.pausedAt = 0;
      this.lives = mode === 'endless' ? T.endlessLives : 0;
      this.rushLeft = mode === 'rush' ? T.rushTime : 0;
      this.freeze = 0; this.used = CP.Power.newRun();
      this.runClock = 0; this.timeline = []; this.lastBossRound = -1; this.bossRewards = 0;
      this.ghost = (M.ghost && d.settings.ghost && d.ghosts[mode]) ? d.ghosts[mode] : null;
      this.lastGhostText = '';
      this.list = null; this.listIdx = 0;
      if (this.daily) { CP.Daily.refresh(d.daily); this.list = CP.Daily.challenges(d.daily.key); }
      if (mode === 'code') this.list = CP.Codes.challenges(this.code);
      // one-time explanations for this mode and for power-ups
      if (TIPS[mode] && !d.seenTips.includes(mode)) this.queueTip(mode);
      if (this.powerOn() && !d.seenTips.includes('power')) this.queueTip('power');
      CP.UI.countUp($('hudScore'), 0, 0, 0);   // also stops a count-up still running from the last run
      $('hudScore').textContent = '0'; $('hudScore').dataset.v = '0';
      this.updateHud(); this.updatePowerBar();
      $('board').innerHTML = ''; this.tileEls = [];
      this.setInstr({ main: '', sub: '' });
      $('instrTag').textContent = { daily: CP.t('DAILY CHALLENGE'), practice: CP.t('PRACTICE'), tutorial: CP.t('TUTORIAL'), code: CP.t('CODE') + ' ' + (this.code || '') }[mode] || CP.t(M.name);
      $('timerFill').style.transform = 'scaleX(1)'; $('timerFill').classList.remove('low', 'frozen');
      CP.FX.clear(); CP.FX.setDistract(false); CP.FX.setMood({ energy: 0, boss: false, danger: false });
      CP.Audio.setIntensity(0); CP.Audio.startMusic();
      this.phase = 'wait';
      if (mode === 'tutorial') this.cd = 0; else this.beginCountdown();
      this.next();
      this.loop();
    },
    restart() { this.finishIfRunning(); this.start(this.mode, this.mode === 'code' ? { code: this.code, friend: this.friendScore } : this.practiceMech); },
    toMenu() {
      this.finishIfRunning();
      if (this.mode === 'tutorial') this.finishTutorial();
      this.coach('');
      this.active = false; this.phase = 'idle'; this.paused = false;
      CP.FX.setDistract(false); CP.FX.setMood({ energy: 0, boss: false, danger: false }); CP.Audio.setIntensity(0);
      $('countdown').classList.remove('on'); $('intro').classList.remove('on'); $('reveal').classList.remove('on');
      $('scr-game').classList.remove('counting', 'boss', 'rush-low');
      CP.UI.closeAll(); CP.UI.show('scr-menu');
    },
    // a run quit from the pause menu still counts in the statistics
    finishIfRunning() { if (this.counts() && this.active && !this.over && this.run && this.run.correct > 0) this.record(); },
    // only real runs count in statistics, missions, achievements and unlocks (not practice or the tutorial)
    counts() { return ['normal', 'daily', 'endless', 'rush', 'mystery', 'code'].includes(this.mode); },

    pause() {
      if (!this.active || this.over || this.paused) return;
      this.paused = true; this.pausedAt = performance.now();
      $('countdown').classList.remove('on');
      $('scr-game').classList.add('counting'); // board stays hidden while paused: no free thinking time
      CP.FX.setDistract(false);
      CP.UI.open('ov-pause');
    },
    resume() {
      if (!this.paused) return;
      CP.UI.closeAll();
      this.paused = false;
      // time spent paused (or with the app in the background) is not play time
      if (this.pausedAt) { this.runStart += performance.now() - this.pausedAt; this.pausedAt = 0; }
      CP.FX.setDistract(!!(this.p && this.p.distract));
      // a short 3-2-1 so the player is ready again (never resume straight into a running timer)
      if (this.phase === 'play' || this.phase === 'show' || this.cd > 0) this.beginCountdown();
      else $('scr-game').classList.remove('counting');
      this.lastT = performance.now();
    },
    beginCountdown() { this.cd = 3; this.cdShown = -1; },
    queueTip(id) { this.tips.push(id); },

    // ---------- challenges ----------
    next() {
      const d = CP.Storage.data, M = CP.MODES[this.mode];
      if (this.mode === 'tutorial') {
        if (this.tutStep >= TUTORIAL.length) { this.tutorialDone(); return; }
        const st = TUTORIAL[this.tutStep++];
        this.ch = Object.assign({ round: 0, time: 99, need: 1 }, st.ch, { tiles: st.ch.tiles.slice() });
        this.ch.timed = !!st.timed;
        this.p = { distract: false, gap: 350, round: 0 };
        this.history.push(this.ch.mech);
        this.resetChallenge();
        this.buildBoard();
        $('scr-game').classList.toggle('tut-timed', !!st.timed);
        $('timerFill').style.transform = 'scaleX(1)'; $('timerFill').classList.remove('low');
        $('instrTag').textContent = CP.t('TUTORIAL') + ' ' + this.tutStep + '/' + TUTORIAL.length;
        this.coach(CP.t(st.coach));
        this.enter('play');
        if (st.hint) this.showHint();
        return;
      }
      const round = this.run.correct;
      if (this.mode === 'practice') {
        // a fixed, slightly relaxed difficulty a few rounds after the rule normally unlocks
        const m = this.practiceMech;
        this.p = CP.Difficulty.params(CP.MECHANICS[m].at + 4, this.rng, this.history, m);
        this.p.time = Math.round(this.p.time * 1.4 * 100) / 100;
        this.ch = this.buildFair(this.p);
        this.coach('');
      } else if (this.list) {
        if (this.listIdx >= this.list.length) { this.end('complete'); return; }
        this.ch = this.list[this.listIdx++];
        this.p = { distract: false, gap: CP.Difficulty.gap(this.daily ? T.dailyRound : 20), round: this.ch.round };
      } else {
        const endless = this.mode === 'endless';
        if (M.boss && CP.Difficulty.isBoss(round) && this.lastBossRound !== round) {
          this.lastBossRound = round;
          this.p = CP.Difficulty.bossParams(this.mode === 'mystery' ? Math.max(round, 40) : round, this.rng, { endless });
        } else if (this.mode === 'mystery') {
          this.p = CP.Difficulty.mysteryParams(round, this.rng, this.history);
        } else {
          const forced = M.boss && CP.Difficulty.isBreather(round) ? 'basic' : null;
          this.p = CP.Difficulty.params(round, this.rng, this.history, forced, { endless });
        }
        this.ch = this.buildFair(this.p);
      }
      const ch = this.ch;
      this.history.push(ch.mech);
      this.resetChallenge();
      this.buildBoard();
      CP.FX.setDistract(!!this.p.distract && !this.paused);
      CP.Audio.setIntensity(round >= 45 ? 2 : round >= 21 ? 1 : 0);
      $('scr-game').classList.toggle('boss', !!ch.boss);
      CP.FX.setMood({ boss: !!ch.boss });
      if (this.mode !== 'rush') { $('timerFill').style.transform = 'scaleX(1)'; $('timerFill').classList.remove('low', 'frozen'); }
      const title = CP.Challenge.title(ch);
      $('instrTag').textContent = this.list ? CP.t(this.daily ? 'DAILY' : 'CODE') + ' ' + this.listIdx + '/' + this.list.length :
        this.mode === 'practice' ? CP.t('PRACTICE') + ' · ' + title : ch.boss ? 'BOSS · ' + title :
        this.mode === 'mystery' ? CP.t('MYSTERY · ROUND {n}', { n: round + 1 }) : (ch.mech !== 'basic' ? title : '');

      if (ch.boss && !d.seenTips.includes('boss')) this.queueTip('boss');
      // a rule seen for the first time gets its "NEW RULE" card (MYSTERY explains every rule in its reveal)
      if (!d.seenMech.includes(ch.mech)) {
        d.seenMech.push(ch.mech); CP.Storage.save();
        if (ch.mech !== 'basic' && this.mode !== 'mystery' && !ch.boss) this.queueTip('mech:' + ch.mech);
      }
      if (this.tips.length) { this.enter('intro'); return; }
      this.afterIntro();
    },
    buildFair(p) {
      let ch, tries = 0;
      do { ch = CP.Challenge.build(p, this.rng); tries++; } while (!CP.Challenge.isFair(ch) && tries < 20);
      return ch;
    },
    resetChallenge() {
      this.tapped = []; this.elapsed = 0; this.moveClock = 0; this.switched = false; this.revealed = false; this.freeze = 0;
      this.shuffleRng = CP.seeded(this.ch.shuffleSeed || 1);
      $('timerFill').classList.remove('frozen');
    },
    // after the tips: MYSTERY and BOSS rounds reveal their rule first, then MEMORY shows its colour, then play
    afterIntro() {
      if (!this.revealed && (this.mode === 'mystery' || this.ch.boss)) { this.enter('reveal'); return; }
      this.enter(this.ch.mech === 'memory' ? 'show' : 'play');
    },

    enter(phase) {
      this.phase = phase;
      const ch = this.ch;
      $('intro').classList.toggle('on', phase === 'intro');
      $('reveal').classList.toggle('on', phase === 'reveal');
      if (phase === 'intro') {
        const id = this.tips[0];
        let title, help;
        if (id.startsWith('mech:')) { const m = CP.MECHANICS[id.slice(5)]; title = CP.t(m.title); help = CP.t(m.help); $('introTag').textContent = CP.t('NEW RULE'); }
        else { [title, help] = TIPS[id].map(x => CP.t(x)); $('introTag').textContent = CP.t(id === 'power' ? 'NEW' : id === 'boss' ? 'WATCH OUT' : 'HOW IT WORKS'); }
        $('introTitle').textContent = title; $('introHelp').textContent = help;
        this.clock = id.startsWith('mech:') ? T.introTime + 0.6 : 3.6;
        this.setInstr({ main: '', sub: '' });
        this.tileEls.forEach(el => el.classList.add('hidden'));
        if (this.cd <= 0) CP.Audio.newRule();
      } else if (phase === 'reveal') {
        this.revealed = true;
        const rules = [ch.mech].concat(ch.mods || []);
        $('revealTag').textContent = CP.t(ch.boss ? 'BOSS ROUND' : 'NEXT RULE');
        $('revealTitle').textContent = CP.Challenge.title(ch);
        const HELP = { fake: 'Read the WORD, not the ink.', moving: 'The tiles shuffle.' };
        $('revealHelp').textContent = rules.map(r => CP.t(HELP[r] || CP.MECHANICS[r].help)).join(' ');
        $('reveal').classList.toggle('boss', !!ch.boss);
        const card = $('revealCard'); card.classList.remove('flip'); void card.offsetWidth; card.classList.add('flip');
        this.clock = T.revealTime + (ch.boss ? 0.5 : 0);
        this.setInstr({ main: '', sub: '' });
        this.tileEls.forEach(el => el.classList.add('hidden'));
        if (this.cd <= 0) { if (ch.boss) CP.Audio.alert(); else CP.Audio.newRule(); }
      } else if (phase === 'show') {
        this.clock = ch.showTime;
        this.setInstr(CP.Challenge.describe(ch, 0, 'show'));
        this.tileEls.forEach(el => el.classList.add('hidden'));
      } else if (phase === 'play') {
        this.tileEls.forEach(el => el.classList.remove('hidden'));
        this.setInstr(CP.Challenge.describe(ch, 0, 'play'));
        this.updatePowerBar();
      } else if (phase === 'gap') {
        this.clock = this.p.gap / 1000;
        this.updatePowerBar();
      }
    },
    // an intro card finished (or was tapped away)
    nextTip() {
      const id = this.tips.shift(), d = CP.Storage.data;
      if (id && !id.startsWith('mech:') && !d.seenTips.includes(id)) { d.seenTips.push(id); CP.Storage.save(); }
      if (this.tips.length) { this.enter('intro'); return; }
      $('intro').classList.remove('on');
      this.afterIntro();
    },

    // ---------- board ----------
    buildBoard() {
      const b = $('board'); b.innerHTML = '';
      const pop = !document.body.classList.contains('calm');
      this.tileEls = this.ch.tiles.map((id, i) => {
        const c = CP.COLOR[id], el = document.createElement('button');
        el.className = 'tile' + (pop ? ' enter' : ''); el.dataset.i = i; el.dataset.color = id;
        el.setAttribute('aria-label', c.name);
        el.style.setProperty('--c', c.hex);
        if (pop) el.style.animationDelay = (i * 18) + 'ms';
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
      // move every tile to a new cell where possible (a derangement keeps the shuffle visible).
      // Uses the challenge's own seeded generator, so codes and the daily shuffle the same way for everyone.
      const old = this.slots.slice();
      let s, tries = 0;
      do { s = CP.shuffle(this.shuffleRng, old); tries++; } while (tries < 10 && s.some((v, i) => v === old[i]));
      this.slots = s; this.layout(false);
      CP.Audio.shuffle();
    },

    // ---------- input ----------
    tap(i) {
      if (!this.active || this.over || this.paused || this.cd > 0 || this.phase !== 'play') return;
      CP.Audio.unlock();
      const ch = this.ch, el = this.tileEls[i], color = ch.tiles[i];
      if (this.tapped.includes(i)) return; // DOUBLE: same tile twice does nothing
      if (!CP.Challenge.isCorrect(ch, color, this.elapsed)) { this.miss(i, 'wrong'); return; }
      el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
      const r = el.getBoundingClientRect();
      CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, CP.COLOR[color].hex, this.run.streak >= 9 || ch.boss);
      this.tapped.push(i);
      if (this.tapped.length < ch.need) { el.classList.add('marked'); CP.Audio.click(); CP.Audio.vibrate(12); return; }
      // ----- challenge solved -----
      const frac = this.mode === 'tutorial' ? 1 : Math.max(0, 1 - this.elapsed / ch.time);
      const pts = CP.Scoring.correct(this.run, frac, ch.mech, { mods: (ch.mods || []).length, boss: ch.boss });
      const perfect = this.counts() && frac >= T.perfectFrac;
      if (perfect) this.run.perfects++;
      this.run.times.push(this.elapsed);
      if (ch.mech !== 'basic') this.mechs[ch.mech] = (this.mechs[ch.mech] || 0) + 1;
      (ch.mods || []).forEach(m => { this.mechs[m] = (this.mechs[m] || 0) + 1; });
      this.timeline.push([this.runClock, this.run.score]);
      if (this.mode === 'tutorial') { this.tileEls.forEach(t => t.classList.remove('hint')); this.coach(CP.t('Nice!')); }
      if (CP.Storage.data.settings.popups) this.floatText((perfect ? CP.t('PERFECT') + ' +' : '+') + pts, r, CP.COLOR[color].hex, perfect);
      CP.Audio.correct(this.run.streak); CP.Audio.vibrate(15);
      CP.FX.pulse(CP.COLOR[color].hex);
      CP.FX.setMood({ energy: Math.min(1, this.run.streak / 25) });
      if (ch.boss) this.bossBeaten();
      if (this.mode === 'endless' && this.run.correct % T.lifeEvery === 0 && this.lives < T.endlessLives) { this.lives++; CP.UI.banner('+1 ♥', 'life'); }
      if (this.run.streak > 0 && this.run.streak % T.multStep === 0) this.streakMilestone();
      this.updateHud();
      this.enter('gap');
    },
    bossBeaten() {
      this.run.bosses++;
      let gift = '';
      if (this.bossRewards < 2) {   // at most 2 power-ups from bosses per run
        const d = CP.Storage.data, id = CP.Power.leastHeld(d.power);
        if (CP.Power.grant(d.power, id)) { this.bossRewards++; gift = ' +1 ' + CP.POWERUPS[id].icon; CP.Storage.save(); }
      }
      CP.UI.banner(CP.t('BOSS BEATEN!') + gift, 'boss');
      $('scr-game').classList.remove('boss'); CP.FX.setMood({ boss: false });
      CP.Audio.reward();
    },
    streakMilestone() {
      const s = this.run.streak, m = CP.Scoring.multiplier(s);
      const h = $('hudStreak'); h.classList.remove('hot'); void h.offsetWidth; h.classList.add('hot');
      if (CP.Storage.data.settings.popups) CP.UI.banner(CP.t(s >= 50 ? 'LEGENDARY' : s >= 25 ? 'UNSTOPPABLE' : s >= 15 ? 'ON FIRE' : 'STREAK') + ' x' + m, 'streak');
      const r = $('hudStreak').getBoundingClientRect();
      CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, '#ffd93b', s >= 15);
    },

    floatText(text, rect, hex, big) {
      const wrap = $('scr-game'), f = document.createElement('div');
      f.className = 'float' + (big ? ' perfect' : ''); f.textContent = text; f.style.setProperty('--c', hex);
      // keep the text on screen even for tiles at the edge
      const half = Math.min(110, text.length * 9);
      f.style.left = Math.max(half, Math.min(root.innerWidth - half, rect.left + rect.width / 2)) + 'px'; f.style.top = (rect.top + rect.height / 2 - 20) + 'px';
      f.style.position = 'fixed';
      wrap.appendChild(f); setTimeout(() => f.remove(), 850);
    },

    // ---------- mistakes ----------
    // one place decides what a mistake costs in each mode
    miss(i, reason) {
      if (this.mode === 'tutorial' || this.mode === 'practice') { this.softMiss(i); return; }
      if (this.used && this.used.armed) { this.used.armed = false; this.recover(i, '🛡️ ' + CP.t('SECOND CHANCE!')); this.updatePowerBar(); return; }
      if (this.mode === 'rush') { this.rushLeft = Math.max(0, this.rushLeft - T.rushPenalty); this.recover(i, '-' + T.rushPenalty + ' s'); return; }
      if (this.mode === 'endless' && this.lives > 1) { this.lives--; this.run.livesLost++; this.recover(i, '-1 ♥'); return; }
      if (this.mode === 'endless') { this.lives = 0; this.run.livesLost++; }
      this.fail(reason === 'time' ? (this.mode === 'endless' ? 'lives' : 'time') : (this.mode === 'endless' ? 'lives' : 'wrong'), i);
    },
    // a mistake that does not end the run: show the answer briefly, reset the streak, carry on
    recover(i, label) {
      const ch = this.ch;
      CP.Scoring.miss(this.run); this.run.misses++;
      if (i != null) { const el = this.tileEls[i]; el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); }
      this.tileEls.forEach((el, k) => { el.classList.remove('hidden', 'dim'); if (!this.tapped.includes(k) && CP.Challenge.isCorrect(ch, ch.tiles[k], this.elapsed)) el.classList.add('answer'); });
      this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
      CP.Audio.wrong(); CP.Audio.vibrate(60); CP.FX.alarm();
      CP.UI.banner(label, 'miss');
      this.updateHud();
      this.phase = 'gap'; this.clock = this.mode === 'rush' ? 0.55 : 0.9;
    },

    fail(reason, tappedIndex) {
      if (this.over) return;
      this.over = true; this.phase = 'over';
      CP.Scoring.miss(this.run); this.run.misses++;
      const ch = this.ch;
      if (tappedIndex != null) this.tileEls[tappedIndex].classList.add('wrong');
      // show the right answer(s) so the player learns why
      this.tileEls.forEach((el, i) => {
        el.classList.remove('hidden', 'dim');
        if (!this.tapped.includes(i) && CP.Challenge.isCorrect(ch, ch.tiles[i], this.elapsed)) el.classList.add('answer');
      });
      this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
      CP.Audio.wrong(); CP.Audio.vibrate([60, 40, 120]); CP.FX.alarm();
      const s = $('scr-game'); s.classList.remove('shake', 'flash'); void s.offsetWidth; s.classList.add('shake', 'flash');
      CP.FX.setDistract(false); CP.Audio.setIntensity(0);
      this.updateHud();
      setTimeout(() => this.end(reason), 900);
    },

    // ---------- power-ups ----------
    usePower(id) {
      if (!this.active || this.over || this.paused || this.cd > 0) return;
      const d = CP.Storage.data;
      // freeze and hint only help during a round; second chance can be armed any time
      if (id !== 'chance' && !(this.phase === 'play' || (id === 'freeze' && this.phase === 'show'))) return;
      if (!this.powerOn() || !CP.Power.use(d.power, this.used, id, this.mode)) return;
      this.run.powerUsed++;
      CP.Storage.save();
      CP.Audio.reward(); CP.Audio.vibrate(20);
      if (id === 'freeze') { this.freeze = T.freezeTime; $('timerFill').classList.add('frozen'); CP.UI.banner('❄️ ' + CP.t('TIME FREEZE'), 'freeze'); }
      if (id === 'chance') CP.UI.banner('🛡️ ' + CP.t('SECOND CHANCE READY'), 'chance');
      if (id === 'hint') {
        CP.Power.hintTiles(this.ch, this.elapsed).forEach(k => this.tileEls[k].classList.add('dim'));
        CP.UI.banner('💡 ' + CP.t('HINT'), 'hint');
      }
      this.updatePowerBar();
    },
    // power-ups need the mode to allow them AND the player to have unlocked them (after 3 games)
    powerOn() { return CP.Power.allowed(this.mode) && CP.Features.has('power'); },
    updatePowerBar() {
      const bar = $('powerBar'), allowed = this.powerOn();
      bar.hidden = !allowed;
      if (!allowed || !this.used) return;
      const inv = CP.Storage.data.power;
      bar.querySelectorAll('[data-p]').forEach(b => {
        const id = b.dataset.p, n = inv[id] || 0, used = this.used[id];
        b.querySelector('b').textContent = n;
        b.disabled = !CP.Power.canUse(inv, this.used, id, this.mode);
        b.classList.toggle('used', !!used);
        b.classList.toggle('armed', id === 'chance' && this.used.armed);
        b.setAttribute('aria-label', CP.POWERUPS[id].name + ': ' + n + ' left' + (used ? ', used this run' : ''));
      });
    },

    // ---------- end of a run ----------
    record() {
      const d = CP.Storage.data, run = this.run, mode = this.mode, today = CP.Daily.key();
      const end = (this.paused && this.pausedAt) ? this.pausedAt : performance.now();   // quit from the pause menu
      this.runSeconds = Math.max(0, (end - this.runStart) / 1000);
      const levelBefore = CP.Levels.level(d.stats.xp);
      const res = CP.Stats.recordRun(d.stats, run, this.runSeconds, mode);
      let dailyRes = null;
      if (this.daily) { dailyRes = CP.Daily.finish(d.daily, d.stats, run); CP.Daily.markPlayed(d.days, d.daily.key); }
      // daily missions and weekly challenges (refresh first in case midnight passed during the run)
      CP.Missions.refresh(d.missions, today, d.stats);
      const missions = CP.Missions.update(d.missions, {
        score: run.score, bestStreak: run.bestStreak, correct: run.correct, mechs: this.mechs,
        dailyStar: d.daily.key === today && d.daily.rewarded
      });
      d.stats.missionStars = (d.stats.missionStars || 0) + missions.length;
      CP.Weekly.refresh(d.weekly, CP.Weekly.key(), d.stats);
      const weekly = CP.Weekly.update(d.weekly, {
        mode, score: run.score, correct: run.correct, bestStreak: run.bestStreak, bosses: run.bosses, newDailyStar: !!(dailyRes && dailyRes.rewarded)
      });
      d.stats.weeklyTrophies = (d.stats.weeklyTrophies || 0) + weekly.length;
      const gifts = [];
      weekly.forEach(() => { const id = CP.Power.leastHeld(d.power); if (CP.Power.grant(d.power, id)) gifts.push(id); });
      // local records (the leaderboard front door) and the ghost of your best run
      const rank = CP.Leaderboard.submit(d.scores, mode, { s: run.score, c: run.correct, t: Date.now(), k: today });
      let ghostBeaten = false;
      if (CP.MODES[mode].ghost) {
        const old = d.ghosts[mode];
        if (CP.Ghost.save(d.ghosts, mode, run.score, this.timeline) && old && d.settings.ghost) { ghostBeaten = true; d.stats.ghostsBeaten = (d.stats.ghostsBeaten || 0) + 1; }
      }
      let codeResult = null;
      if (mode === 'code') {
        const e = CP.Codes.remember(d.codes, this.code, run.score, this.friendScore);
        codeResult = Object.assign(CP.Codes.compare(run.score, e.friend), { best: e.best });
      }
      // XP: the run itself + everything finished
      const xpRun = CP.Levels.runXP(run);
      let xp = xpRun + missions.length * CP.XP.mission + weekly.length * CP.XP.weekly + (dailyRes && dailyRes.rewarded ? CP.XP.dailyStar : 0);
      d.stats.xp += xp;
      d.stats.level = CP.Levels.level(d.stats.xp);
      const achs = CP.Achievements.check(d, { dayStreak: CP.Daily.streak(d.days, today) });
      achs.forEach(a => { xp += CP.Achievements.xp(a); d.stats.xp += CP.Achievements.xp(a); });
      if (achs.length) d.achNew = true;
      d.stats.level = CP.Levels.level(d.stats.xp);
      for (let L = levelBefore + 1; L <= d.stats.level; L++) { const id = CP.Levels.reward(L); if (CP.Power.grant(d.power, id)) gifts.push(id); }
      const unlocks = CP.Cosmetics.newlyUnlocked(d.stats, d.cosmetics);
      if (unlocks.some(u => u.kind !== 'theme')) d.styleNew = true;
      if (unlocks.some(u => u.kind === 'theme')) d.worldNew = true;
      d.firstRun = false;
      CP.Storage.save();
      this.recorded = true;
      const times = run.times;
      this.recap = {
        mode, score: run.score, correct: run.correct, misses: run.misses, bestStreak: run.bestStreak, bosses: run.bosses, perfects: run.perfects,
        powerUsed: run.powerUsed, livesLost: run.livesLost, seconds: this.runSeconds,
        accuracy: run.correct + run.misses ? Math.round(run.correct / (run.correct + run.misses) * 100) : 0,
        avg: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0, fastest: times.length ? Math.min(...times) : 0,
        answered: times.length, rules: Object.assign({}, this.mechs), xp, xpRun, levelBefore, level: d.stats.level, rank,
        ghost: this.ghost ? { score: this.ghost.score, beaten: ghostBeaten } : null
      };
      return { newBest: res.newBest, dailyRes, unlocks, missions, weekly, achs, gifts, xp, levelBefore, rank, ghostBeaten, codeResult };
    },
    end(reason) {
      if (!this.active) return;
      this.over = true; this.phase = 'over';
      $('reveal').classList.remove('on'); $('intro').classList.remove('on');
      $('scr-game').classList.remove('boss', 'rush-low');
      CP.FX.setMood({ energy: 0, boss: false, danger: false });
      const out = this.record(), d = CP.Storage.data, mode = this.mode, M = CP.MODES[mode];
      const bestKey = { normal: 'bestScore', endless: 'bestEndless', rush: 'bestRush', mystery: 'bestMystery' }[mode];
      $('overReason').textContent = CP.t(reason === 'complete' ? (this.daily ? 'DAILY COMPLETE!' : 'CHALLENGE COMPLETE!') :
        reason === 'rush' ? "TIME! RUSH OVER" : reason === 'lives' ? 'OUT OF LIVES' : reason === 'time' ? "TIME'S UP" : 'WRONG COLOR');
      $('overReason').style.color = reason === 'complete' || reason === 'rush' ? 'var(--ok)' : '';
      $('overMode').textContent = this.daily ? CP.t('Daily challenge') + ' · ' + d.daily.key : mode === 'code' ? CP.t('Challenge code') + ' ' + this.code : CP.t(M.name);
      CP.UI.countUp($('overScore'), 0, this.run.score, 700);
      $('overBest').classList.toggle('on', out.newBest);
      $('overCorrect').textContent = this.run.correct;
      $('overStreak').textContent = this.run.bestStreak;
      $('overBestScore').textContent = this.daily ? d.daily.best : mode === 'code' ? out.codeResult.best : d.stats[bestKey];
      $('overBestScore').previousElementSibling.textContent = CP.t(this.daily ? "Today's best" :
        { normal: 'Best score', endless: 'Best endless', rush: 'Best rush', mystery: 'Best mystery', code: 'Best on code' }[mode]);
      $('overDaily').textContent = !this.daily ? '' : out.dailyRes.rewarded ? '★ ' + CP.t('Daily star earned!') :
        d.daily.rewarded ? '★ ' + CP.t('Already completed today') : CP.t('{n} more correct needed for the daily star', { n: T.dailyTarget - this.run.correct });
      $('overUnlocks').textContent = out.unlocks.length ? '🎨 ' + CP.t('Unlocked:') + ' ' + out.unlocks.map(u => u.name).join(', ') : '';
      $('overMissions').textContent = out.missions.map(m => '🎯 ' + CP.t('Mission done:') + ' ' + CP.Missions.text(m) + ' (+1 ★)')
        .concat(out.weekly.map(m => '🏆 ' + CP.t('Weekly done:') + ' ' + CP.Weekly.text(m)))
        .concat(out.achs.map(a => a.icon + ' ' + CP.t('Achievement:') + ' ' + CP.t(a.name))).join('\n');
      $('overCompare').textContent = out.codeResult ? out.codeResult.text : out.ghostBeaten ? '👻 ' + CP.t('You beat your ghost!') :
        (out.rank > 0 && M.ghost ? CP.t('#{n} in your {mode} records', { n: out.rank, mode: CP.t(M.name) }) : '');
      $('overCompare').className = 'over-compare' + (out.codeResult ? ' ' + out.codeResult.result : '');
      $('overNear').textContent = this.daily || out.newBest || mode !== 'normal' ? '' : (CP.Progress.nearBest(this.run.score, d.stats.bestScore) || '');
      // XP and level
      const lv = CP.Levels.progress(d.stats.xp);
      $('overXPText').textContent = '+' + out.xp + ' XP · ' + CP.t('Level {n}', { n: lv.level }) + (lv.level > out.levelBefore ? '  ⬆ ' + CP.t('LEVEL UP!') : '');
      $('overXPBar').style.width = Math.round(lv.frac * 100) + '%';
      $('overXP').classList.toggle('up', lv.level > out.levelBefore);
      $('overGifts').textContent = out.gifts.length ? CP.t('Power-ups earned:') + ' ' + out.gifts.map(id => CP.POWERUPS[id].icon).join(' ') : '';
      const nx = CP.Progress.nextUnlock(d.stats);
      $('overNext').hidden = !nx;
      if (nx) { $('overNextText').textContent = CP.t('Next unlock:') + ' ' + nx.name + ' · ' + nx.text; $('overNextBar').style.width = Math.round(nx.frac * 100) + '%'; }
      $('btnShareCode').hidden = mode !== 'code';
      this.lastResult = {
        score: this.run.score, bestStreak: this.run.bestStreak, correct: this.run.correct, daily: this.daily, newBest: out.newBest, key: d.daily.key,
        mode, modeName: this.daily ? 'DAILY CHALLENGE' : M.name, level: d.stats.level, accuracy: this.recap.accuracy, code: this.code,
        ghostBeaten: out.ghostBeaten
      };
      CP.UI.open('ov-over');
      if (out.newBest || (out.dailyRes && out.dailyRes.rewarded) || out.ghostBeaten) CP.Audio.best(); else CP.Audio.gameOver();
      if (out.unlocks.length || out.missions.length || out.achs.length || out.weekly.length) setTimeout(() => CP.Audio.reward(), 700);
      if (out.achs.length) CP.UI.achToast(out.achs);
      if (out.newBest) { const r = $('overScore').getBoundingClientRect(); CP.FX.burst(r.left + r.width / 2, r.top + r.height / 2, '#ffd93b', true); }
    },

    // ---------- practice and tutorial: a mistake teaches instead of ending the run ----------
    softMiss(i) {
      const ch = this.ch;
      CP.Scoring.miss(this.run); this.updateHud();
      CP.Audio.wrong(); CP.Audio.vibrate(60);
      if (i != null) { const el = this.tileEls[i]; el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); }
      if (this.mode === 'tutorial') {
        if (i == null) { this.elapsed = 0; this.coach(CP.t('Too slow! The bar restarts. Tap YELLOW before it runs out.')); }
        else this.coach(CP.t('Not that one. Look at the glowing tile!'));
        this.showHint(); return;
      }
      // practice: show the answer for a moment, then a new challenge
      this.phase = 'gap'; this.clock = 0.9;
      this.tileEls.forEach((el, k) => { el.classList.remove('hidden'); if (CP.Challenge.isCorrect(ch, ch.tiles[k], this.elapsed)) el.classList.add('answer'); });
      this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
      this.coach(CP.t(i == null ? "Time's up! The outlined tile was right." : 'The outlined tile was right. Keep practising!'));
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
    // all rounds finished: the tutorial never shows at start again (it can be replayed from Settings)
    tutorialCompleted() { const d = CP.Storage.data; d.settings.tutorial = false; CP.Storage.save(); },

    // ---------- HUD and instruction ----------
    updateHud() {
      const d = CP.Storage.data, r = this.run, mode = this.mode;
      const prev = +$('hudScore').dataset.v || 0;
      if (prev !== r.score) { CP.UI.countUp($('hudScore'), prev, r.score, 220); $('hudScore').dataset.v = r.score; }
      const bestKey = { normal: 'bestScore', endless: 'bestEndless', rush: 'bestRush', mystery: 'bestMystery' }[mode];
      $('hudSub').textContent = this.daily ? CP.t('GOAL') + ' ' + Math.min(r.correct, T.dailyTarget) + '/' + T.dailyTarget :
        mode === 'practice' ? CP.t('PRACTICE · {n} RIGHT', { n: r.correct }) : mode === 'tutorial' ? CP.t('NO TIMER') :
        mode === 'code' ? CP.t('CODE') + ' ' + this.code : CP.t('BEST') + ' ' + Math.max(d.stats[bestKey] || 0, r.score);
      $('hudMult').textContent = 'x' + CP.Scoring.multiplier(r.streak);
      $('hudStreakN').textContent = CP.t('STREAK') + ' ' + r.streak;
      $('hudStreak').classList.toggle('fire', r.streak >= 10);
      const lives = $('hudLives');
      lives.hidden = mode !== 'endless';
      if (mode === 'endless') lives.textContent = '♥'.repeat(this.lives) + '♡'.repeat(Math.max(0, T.endlessLives - this.lives));
      this.updateGhost();
    },
    updateGhost() {
      const el = $('hudGhost');
      if (!this.ghost) { el.hidden = true; return; }
      const diff = this.run.score - CP.Ghost.scoreAt(this.ghost, this.runClock);
      const text = '👻 ' + (diff >= 0 ? '+' : '') + diff;
      if (text !== this.lastGhostText) { el.textContent = text; el.className = 'hud-ghost ' + (diff >= 0 ? 'ahead' : 'behind'); this.lastGhostText = text; }
      el.hidden = false;
    },
    setInstr(desc) {
      const main = $('instrMain'), sub = $('instrSub'), sw = $('instrSwatch');
      // translated instructions can be long ("PINDUTIN ANG DILAW"): shrink them so they always fit one or two lines
      const len = (desc.main || '').length;
      main.className = 'instr-main' + (desc.strike ? ' strike' : '') + (desc.alert ? ' alert' : '') + (len > 18 ? ' xlong' : len > 12 ? ' long' : '');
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
      if (this.phase === 'intro') { this.clock -= dt; if (this.clock <= 0) this.nextTip(); return; }
      if (this.phase === 'reveal') { this.clock -= dt; if (this.clock <= 0) { $('reveal').classList.remove('on'); this.afterIntro(); } return; }
      this.runClock += dt;
      if (this.ghost) this.updateGhost();
      // TIME FREEZE: the clocks stand still while it lasts
      if (this.freeze > 0) {
        this.freeze -= dt;
        if (this.freeze <= 0) { this.freeze = 0; $('timerFill').classList.remove('frozen'); }
        if (this.phase === 'play' || this.phase === 'show') return;
      }
      if (this.mode === 'rush') {
        this.rushLeft -= dt;
        const f = Math.max(0, this.rushLeft / T.rushTime), fill = $('timerFill');
        fill.style.transform = 'scaleX(' + f.toFixed(4) + ')';
        fill.classList.toggle('low', this.rushLeft < 10);
        $('scr-game').classList.toggle('rush-low', this.rushLeft < 10);
        CP.FX.setMood({ danger: this.rushLeft < 10 });
        if (this.rushLeft <= 0) { this.rushLeft = 0; this.over = true; this.phase = 'over'; this.end('rush'); return; }
      }
      if (this.phase === 'show') { this.clock -= dt; if (this.clock <= 0) this.enter('play'); return; }
      if (this.phase === 'gap') { this.clock -= dt; if (this.clock <= 0) this.next(); return; }
      if (this.phase !== 'play') return;
      if (this.mode === 'tutorial' && !ch.timed) return;

      this.elapsed += dt;
      if (this.mode !== 'rush') {
        const frac = Math.max(0, 1 - this.elapsed / ch.time);
        const fill = $('timerFill');
        fill.style.transform = 'scaleX(' + frac.toFixed(4) + ')';
        fill.classList.toggle('low', frac < 0.3);
      }
      if (ch.mech === 'switch' && !this.switched && this.elapsed >= ch.switchAt) {
        this.switched = true;
        this.tileEls.forEach(el => el.classList.remove('dim'));   // a hint from before the switch would now mislead
        this.setInstr(CP.Challenge.describe(ch, this.elapsed, 'play'));
        CP.Audio.alert(); CP.Audio.vibrate(25);
      }
      if (ch.moveEvery) {
        this.moveClock += dt;
        if (this.moveClock >= ch.moveEvery) { this.moveClock = 0; this.shuffleTiles(); }
      }
      // in RUSH a single round has no time limit (the 60 seconds are the limit)
      if (this.mode !== 'rush' && this.elapsed >= ch.time) this.miss(null, 'time');
    }
  };

  G.TUTORIAL_LENGTH = TUTORIAL.length;
  CP.Game = G;
})(typeof window !== 'undefined' ? window : globalThis);
