// LOST ISLAND: the HTML interface on top of the 3D view: menus, settings, HUD, messages, journal reader.

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createUI(store, audio) {
  const panels = ['pause', 'settings', 'credits', 'confirm', 'reader', 'map', 'ending', 'slots', 'help', 'difficulty'];
  let onConfirm = null, settingsBack = null, helpBack = null, readerNav = null, discoverT = 0;

  const ui = {
    $, esc,
    show(id) { $(id).hidden = false; },
    hide(id) { $(id).hidden = true; },
    isOpen(id) { return !$(id).hidden; },
    anyPanel() { return panels.some(p => !$(p).hidden); },
    closePanels() { panels.forEach(p => { $(p).hidden = true; }); },
    loading(frac, text) { $('loadBar').style.width = Math.round(frac * 100) + '%'; if (text) $('loadText').textContent = text; },
    fade(on) { $('fade').classList.toggle('on', on); },

    toast(text, big) {
      const t = document.createElement('div'); t.className = 'toast' + (big ? ' big' : ''); t.textContent = text;
      $('toasts').appendChild(t);
      setTimeout(() => t.remove(), big ? 4100 : 2700);
      while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    },
    objective(title, sub, flash) {
      $('objText').textContent = title; $('objSub').textContent = sub;
      if (flash) { $('objective').classList.add('done'); setTimeout(() => $('objective').classList.remove('done'), 600); }
    },
    /** text: what the action button does now (null hides it) */
    prompt(text, touch) {
      if (!text) { $('prompt').hidden = true; return; }
      $('promptKey').hidden = !!touch;
      $('promptText').textContent = text;
      $('prompt').hidden = false;
    },
    fps(v, on) { $('fps').hidden = !on; if (on) $('fps').textContent = v + ' FPS'; },
    hints(on, touch) {
      $('hint').hidden = !on || touch; $('hintTouch').hidden = !on || !touch;
      $('hint').classList.remove('fade'); $('hintTouch').classList.remove('fade');
      if (on) setTimeout(() => { $('hint').classList.add('fade'); $('hintTouch').classList.add('fade'); }, 14000);
    },

    confirm(title, text, fn) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; onConfirm = fn; ui.show('confirm'); },
    /** shows a journal page; nav = { index, count, go(step) } adds page turning (the JOURNAL button) */
    read(page, nav) {
      $('readerTitle').textContent = page.title;
      $('readerBody').innerHTML = page.body.map(p => '<p>' + esc(p) + '</p>').join('') + '<p class="sig">' + esc(page.sign) + '</p>';
      readerNav = nav || null;
      $('readerNav').hidden = !nav || nav.count < 2;
      if (nav) { $('readerPage').textContent = 'Page ' + (nav.index + 1) + ' of ' + nav.count; $('btnPrevPage').disabled = nav.index === 0; $('btnNextPage').disabled = nav.index === nav.count - 1; }
      $('readerBody').scrollTop = 0;
      ui.show('reader');
    },
    openHelp(back) { helpBack = back; ui.show('help'); },
    /** a place was found: a big title across the screen */
    discover(name) {
      const d = $('discover'); d.querySelector('b').textContent = name;
      d.hidden = false; d.classList.remove('show'); void d.offsetWidth; d.classList.add('show');
      $('toasts').classList.add('below');   // messages move down while the place name shows, so they never overlap it
      clearTimeout(discoverT); discoverT = setTimeout(() => { d.hidden = true; $('toasts').classList.remove('below'); }, 4200);
    },

    // ---------- settings ----------
    openSettings(back) {
      settingsBack = back;
      const s = store.settings.get();
      document.querySelectorAll('#setQuality button').forEach(b => b.classList.toggle('on', b.dataset.v === s.quality));
      $('setSens').value = s.sensitivity; $('setTouch').value = s.touchSens; $('setDist').value = s.cameraDistance; $('setInvert').checked = s.invertY;
      $('setVol').value = s.volume; $('setMusic').value = s.music; $('setFps').checked = s.showFps; $('setHints').checked = s.hints; $('setFx').checked = s.effects; $('setFP').checked = s.view === 'first';
      ui.show('settings');
    }
  };

  // generic button sound
  document.addEventListener('click', e => { if (e.target.closest('button')) audio.click(); });
  $('btnYes').addEventListener('click', () => { const f = onConfirm; onConfirm = null; ui.hide('confirm'); if (f) f(); });
  $('btnNo').addEventListener('click', () => { onConfirm = null; ui.hide('confirm'); });
  $('btnCreditsBack').addEventListener('click', () => ui.hide('credits'));
  $('btnPrevPage').addEventListener('click', () => { if (readerNav) readerNav.go(-1); });
  $('btnNextPage').addEventListener('click', () => { if (readerNav) readerNav.go(1); });
  $('btnSettingsBack').addEventListener('click', () => { ui.hide('settings'); if (settingsBack) settingsBack(); });

  // settings changes apply at once (graphics quality needs a reload: see main.js)
  const set = patch => { const s = store.settings.set(patch); if (ui.onSettings) ui.onSettings(s, patch); };
  $('setSens').addEventListener('input', e => set({ sensitivity: +e.target.value }));
  $('setTouch').addEventListener('input', e => set({ touchSens: +e.target.value }));
  $('btnResetSettings').addEventListener('click', () => ui.confirm('RESET SETTINGS?', 'Graphics, controls and sound go back to how they started. Your saved games are not touched.', () => {
    const before = store.settings.get().quality;
    const s = store.settings.set({ quality: 'auto', sensitivity: 1, touchSens: 1, invertY: false, cameraDistance: 5.5, volume: 0.8, music: 0.5, showFps: false, hints: true, effects: true, view: 'third' });
    if (ui.onSettings) ui.onSettings(s, before !== 'auto' ? { quality: 'auto' } : {});
    ui.openSettings(settingsBack);
  }));
  $('btnHelpBack').addEventListener('click', () => { ui.hide('help'); if (helpBack) helpBack(); });
  $('setDist').addEventListener('input', e => set({ cameraDistance: +e.target.value }));
  $('setInvert').addEventListener('change', e => set({ invertY: e.target.checked }));
  $('setVol').addEventListener('input', e => set({ volume: +e.target.value }));
  $('setMusic').addEventListener('input', e => set({ music: +e.target.value }));
  $('setFps').addEventListener('change', e => set({ showFps: e.target.checked }));
  $('setHints').addEventListener('change', e => set({ hints: e.target.checked }));
  $('setFx').addEventListener('change', e => set({ effects: e.target.checked }));
  $('setFP').addEventListener('change', e => set({ view: e.target.checked ? 'first' : 'third' }));
  $('setQuality').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#setQuality button').forEach(x => x.classList.toggle('on', x === b));
    set({ quality: b.dataset.v });
  });
  $('btnFull').addEventListener('click', () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => ui.toast('Full screen is not available here'));
      else ui.toast('Full screen is not available here');
    } catch (e) { ui.toast('Full screen is not available here'); }
  });
  return ui;
}
