/* COLOR PANIC: start-up. Loads the save, applies settings and styles, shows the splash, then the menu.
   Also the hooks the Android app calls: window.cpPause() when the app goes to the background,
   window.cpResume() when it comes back, and window.cpBack() for the back button (returns true if handled). */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  CP.App = {
    applySettings() {
      const s = CP.Storage.data.settings;
      document.body.classList.toggle('symbols', !!s.symbols);
      document.body.classList.toggle('calm', !!s.reducedMotion);
      document.body.classList.toggle('big-text', !!s.largeText);
      document.body.classList.toggle('left-hand', !!s.leftHand);
      if (CP.I18N.resolve(s.lang) !== CP.lang || !this.langDone) { CP.I18N.set(s.lang); this.langDone = true; }
      CP.FX.setCalm(s.reducedMotion);
      CP.FX.setLowGfx(s.lowGfx);
      CP.Audio.configure(s, CP.Storage.data.cosmetics.sounds);
      if (CP.Game.active && !CP.Game.over && CP.Game.ch) CP.Game.setInstr(CP.Challenge.describe(CP.Game.ch, CP.Game.elapsed, CP.Game.phase === 'show' ? 'show' : 'play'));
    },
    applyCosmetics() {
      const d = CP.Storage.data;
      CP.Cosmetics.sanitize(d.stats, d.cosmetics);
      CP.Cosmetics.apply(d.cosmetics);
      CP.FX.setTheme(d.cosmetics.theme);
      CP.FX.setStyle(d.cosmetics.particles);
      CP.Audio.setPack(d.cosmetics.sounds);
    },
    resetProgress() {
      const keepSettings = CP.Storage.data.settings;
      const d = CP.Storage.reset();
      d.settings = keepSettings; CP.Storage.save();
      this.applyCosmetics(); this.applySettings();
      CP.UI.refreshMenu();
      CP.UI.myCode = null;
      CP.UI.toast(CP.t('Progress reset'));
    }
  };

  function boot() {
    const d = CP.Storage.load();
    CP.Daily.refresh(d.daily);
    CP.Missions.refresh(d.missions, CP.Daily.key(), d.stats);
    CP.Weekly.refresh(d.weekly, CP.Weekly.key(), d.stats);
    d.stats.sessions += 1;   // one play session per app start
    CP.Features.grandfather(d);   // experienced players keep every feature open
    // achievements reached before this version (or by stats alone) are granted quietly at start-up, with their XP
    CP.Achievements.check(d, { dayStreak: CP.Daily.streak(d.days, CP.Daily.key()) }).forEach(a => { d.stats.xp += CP.Achievements.xp(a); d.achNew = true; });
    d.stats.level = CP.Levels.level(d.stats.xp);
    // items unlocked by older stats should not all pop up as "new" after an update
    CP.Cosmetics.newlyUnlocked(d.stats, d.cosmetics);
    CP.Storage.save();

    CP.FX.init();
    CP.UI.init();
    CP.Game.init();
    CP.App.applyCosmetics();
    CP.App.applySettings();
    CP.UI.show('scr-menu');

    // first tap anywhere unlocks audio (browser rule) and starts the menu music
    const first = () => { CP.Audio.unlock(); CP.Audio.startMusic(); document.removeEventListener('pointerdown', first, true); };
    document.addEventListener('pointerdown', first, true);

    const splash = document.getElementById('splash');
    setTimeout(() => {
      splash.classList.add('out');
      // The guided tutorial (no timer, SKIP button) starts at launch only for NEW players: until they finish it once,
      // and never once they have played 3 games (experienced players are not interrupted). Skipping does not count
      // as finishing. It can always be replayed from Settings -> TUTORIAL.
      setTimeout(() => { splash.remove(); if (d.settings.tutorial && d.stats.games < 3) CP.Game.start('tutorial'); }, 500);
    }, 900);

    if (!CP.Storage.available) setTimeout(() => CP.UI.toast(CP.t('Saving is not available on this device')), 1600);
  }

  // ----- web version: offline support and "Install app" -----
  // Only the published web build links a manifest (see tools/build-web.js). Inside the Android app the files are
  // already on the phone, so no service worker is used there.
  let installEvent = null;
  if (root.document && document.querySelector('link[rel="manifest"]') && 'serviceWorker' in navigator && root.isSecureContext && location.hostname !== 'appassets.androidplatform.net') {
    root.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ }); });
  }
  root.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); installEvent = e;
    const row = document.getElementById('installRow'); if (row) row.hidden = false;
  });
  root.addEventListener('appinstalled', () => { installEvent = null; const row = document.getElementById('installRow'); if (row) row.hidden = true; CP.UI.toast(CP.t('Installed! Find COLOR PANIC on your home screen.')); });
  CP.App.install = async () => {
    if (!installEvent) return false;
    installEvent.prompt();
    try { await installEvent.userChoice; } catch (e) { /* the player closed it */ }
    installEvent = null;
    return true;
  };

  // ----- background / foreground -----
  function goBackground() { CP.Game.pause(); CP.Audio.suspend(); CP.FX.setHidden(true); }
  function goForeground() { CP.Audio.resume(); CP.FX.setHidden(false); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) goBackground(); else goForeground(); });
  root.addEventListener('blur', () => CP.Game.pause());
  root.cpPause = goBackground;
  root.cpResume = goForeground;
  root.cpBack = () => CP.UI.back();
  // desktop browsers: Escape works like the Android back button
  root.addEventListener('keydown', e => { if (e.key === 'Escape') CP.UI.back(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
