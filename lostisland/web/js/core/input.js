// LOST ISLAND: controls. Keyboard + mouse on computers, an on-screen joystick and buttons on phones and tablets.
// The game reads one simple state object each frame.

export function createInput(canvas, settings) {
  const keys = new Set();
  const st = {
    move: { x: 0, y: 0 }, run: false, crouch: false,
    jump: false, interact: false, pause: false, bag: false, rest: false, rotate: false,   // "pressed" flags: true for one frame
    look: { x: 0, y: 0 }, zoom: 1, enabled: false, touch: false, locked: false
  };
  let runToggle = false, crouchToggle = false;

  // ---------- keyboard ----------
  const GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'ControlLeft', 'KeyE', 'KeyF', 'KeyI', 'Tab', 'KeyR', 'KeyQ'];
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (st.enabled && GAME_KEYS.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (!st.enabled) return;
    if (e.code === 'Space') st.jump = true;
    if (e.code === 'KeyE' || e.code === 'KeyF') st.interact = true;
    if (e.code === 'KeyC') crouchToggle = !crouchToggle;
    if (e.code === 'Escape' || e.code === 'KeyP') st.pause = true;
    if (e.code === 'KeyI' || e.code === 'Tab') st.bag = true;
    if (e.code === 'KeyR') st.rest = true;
    if (e.code === 'KeyQ') st.rotate = true;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // ---------- mouse ----------
  canvas.addEventListener('mousedown', () => {
    if (!st.enabled || st.touch) return;
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not allowed here: dragging still works */ }
    }
  });
  let dragging = false, lx = 0, ly = 0;
  canvas.addEventListener('mousedown', e => { dragging = true; lx = e.clientX; ly = e.clientY; });
  addEventListener('mouseup', () => { dragging = false; });
  addEventListener('mousemove', e => {
    if (!st.enabled || st.touch) return;
    if (document.pointerLockElement === canvas) { st.look.x += e.movementX; st.look.y += e.movementY; }
    else if (dragging) { st.look.x += e.clientX - lx; st.look.y += e.clientY - ly; lx = e.clientX; ly = e.clientY; }
  });
  document.addEventListener('pointerlockchange', () => { st.locked = document.pointerLockElement === canvas; if (st.onLockChange) st.onLockChange(st.locked); });
  canvas.addEventListener('wheel', e => { if (st.enabled) { e.preventDefault(); st.zoom *= Math.exp(e.deltaY * 0.001); } }, { passive: false });

  // ---------- touch ----------
  const ui = {
    root: document.getElementById('touch'), stick: document.getElementById('stick'), knob: document.getElementById('knob'),
    jump: document.getElementById('tJump'), rest: document.getElementById('tRest'), run: document.getElementById('tRun'), crouch: document.getElementById('tCrouch'), act: document.getElementById('tAct')
  };
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  st.touch = isTouch;
  let stickId = null, lookId = null, sx = 0, sy = 0, tlx = 0, tly = 0;
  const R = 52;
  canvas.addEventListener('touchstart', e => {
    if (!st.enabled) return;
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.42 && stickId === null) {
        stickId = t.identifier; sx = t.clientX; sy = t.clientY;
        ui.stick.style.left = (sx - 60) + 'px'; ui.stick.style.top = (sy - 60) + 'px'; ui.stick.classList.add('on');
      } else if (lookId === null) { lookId = t.identifier; tlx = t.clientX; tly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        st.move.x = dx / R; st.move.y = -dy / R;
        ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (t.identifier === lookId) {
        const ts = 1.6 * settings.get().touchSens / Math.max(0.1, settings.get().sensitivity);   // touch has its own speed (stage 7)
        st.look.x += (t.clientX - tlx) * ts; st.look.y += (t.clientY - tly) * ts; tlx = t.clientX; tly = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const end = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { stickId = null; st.move.x = st.move.y = 0; ui.knob.style.transform = ''; ui.stick.classList.remove('on'); }
      if (t.identifier === lookId) lookId = null;
    }
  };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
  const btn = (el, fn) => el && el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); fn(); el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 140); }, { passive: false });
  btn(ui.jump, () => { st.jump = true; });
  btn(ui.act, () => { st.interact = true; });
  btn(ui.rest, () => { st.rest = true; });
  btn(ui.run, () => { runToggle = !runToggle; ui.run.classList.toggle('on', runToggle); });
  btn(ui.crouch, () => { crouchToggle = !crouchToggle; ui.crouch.classList.toggle('on', crouchToggle); });

  /** Called once per frame by the game. Returns the state and clears the one-frame flags afterwards via endFrame(). */
  st.read = function () {
    if (stickId === null) {
      const k = c => keys.has(c);
      st.move.x = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
      st.move.y = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    }
    st.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || runToggle;
    st.crouch = crouchToggle || keys.has('ControlLeft');
    const sens = settings.get().sensitivity * 0.0024;
    const inv = settings.get().invertY ? -1 : 1;
    return { move: st.move, run: st.run, crouch: st.crouch, jump: st.jump, interact: st.interact, pause: st.pause, bag: st.bag, rest: st.rest, rotate: st.rotate, lookX: st.look.x * sens, lookY: st.look.y * sens * inv, zoom: st.zoom };
  };
  st.endFrame = function () { st.jump = st.interact = st.pause = st.bag = st.rest = st.rotate = false; st.look.x = st.look.y = 0; st.zoom = 1; };
  st.setEnabled = function (on) {
    st.enabled = on;
    if (ui.root) ui.root.hidden = !(on && isTouch);
    if (!on) { keys.clear(); st.move.x = st.move.y = 0; if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
  };
  /** while placing a building the on-screen bar has its own buttons; the hand button is hidden */
  st.setBuildButtons = function (on) { document.body.classList.toggle('building', on); };
  st.showAct = function (on) { if (ui.act) ui.act.classList.toggle('show', on); };
  return st;
}
