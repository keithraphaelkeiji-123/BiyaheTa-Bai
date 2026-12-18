// LOST ISLAND: the HTML interface on top of the 3D view: menus, settings, HUD, messages, journal reader.
import { ITEMS } from './core/story.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createUI(store, audio) {
  const panels = ['pause', 'settings', 'credits', 'confirm', 'reader'];
  let onConfirm = null, settingsBack = null;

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
    found(counts, popType) {
      const box = $('found'); box.textContent = '';
      for (const k of ['coconut', 'stone', 'driftwood']) {
        if (!counts[k]) continue;
        const d = document.createElement('div'); d.textContent = ITEMS[k].icon + ' ' + counts[k]; d.title = ITEMS[k].name;
        if (k === popType) d.className = 'pop';
        box.appendChild(d);
      }
    },
    prompt(item, touch) {
      if (!item) { $('prompt').hidden = true; return; }
      $('promptKey').hidden = !!touch;
      $('promptText').textContent = ITEMS[item.type].verb + ' ' + ITEMS[item.type].name.toLowerCase();
      $('prompt').hidden = false;
    },
    fps(v, on) { $('fps').hidden = !on; if (on) $('fps').textContent = v + ' FPS'; },
    hints(on, touch) {
      $('hint').hidden = !on || touch; $('hintTouch').hidden = !on || !touch;
      $('hint').classList.remove('fade'); $('hintTouch').classList.remove('fade');
      if (on) setTimeout(() => { $('hint').classList.add('fade'); $('hintTouch').classList.add('fade'); }, 14000);
    },

    confirm(title, text, fn) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; onConfirm = fn; ui.show('confirm'); },
    read(page) {
      $('readerTitle').textContent = page.title;
      $('readerBody').innerHTML = page.body.map(p => '<p>' + esc(p) + '</p>').join('') + '<p class="sig">' + esc(page.sign) + '</p>';
      ui.show('reader');
    },

    // ---------- settings ----------
    openSettings(back) {
      settingsBack = back;
      const s = store.settings.get();
      document.querySelectorAll('#setQuality button').forEach(b => b.classList.toggle('on', b.dataset.v === s.quality));
      $('setSens').value = s.sensitivity; $('setDist').value = s.cameraDistance; $('setInvert').checked = s.invertY;
      $('setVol').value = s.volume; $('setFps').checked = s.showFps; $('setHints').checked = s.hints;
      ui.show('settings');
    }
  };

  // generic button sound
  document.addEventListener('click', e => { if (e.target.closest('button')) audio.click(); });
  $('btnYes').addEventListener('click', () => { const f = onConfirm; onConfirm = null; ui.hide('confirm'); if (f) f(); });
  $('btnNo').addEventListener('click', () => { onConfirm = null; ui.hide('confirm'); });
  $('btnCreditsBack').addEventListener('click', () => ui.hide('credits'));
  $('btnSettingsBack').addEventListener('click', () => { ui.hide('settings'); if (settingsBack) settingsBack(); });

  // settings changes apply at once (graphics quality needs a reload: see main.js)
  const set = patch => { const s = store.settings.set(patch); if (ui.onSettings) ui.onSettings(s, patch); };
  $('setSens').addEventListener('input', e => set({ sensitivity: +e.target.value }));
  $('setDist').addEventListener('input', e => set({ cameraDistance: +e.target.value }));
  $('setInvert').addEventListener('change', e => set({ invertY: e.target.checked }));
  $('setVol').addEventListener('input', e => set({ volume: +e.target.value }));
  $('setFps').addEventListener('change', e => set({ showFps: e.target.checked }));
  $('setHints').addEventListener('change', e => set({ hints: e.target.checked }));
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
