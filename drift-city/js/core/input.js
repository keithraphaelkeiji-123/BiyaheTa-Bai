// DRIFT CITY: controls. Keyboard (W/S/A/D or arrows, Space handbrake, C camera, R reset, M map, Esc pause),
// on-screen touch buttons (phones and tablets, several fingers at once) and a game controller if one is
// plugged in (right trigger gas, left trigger brake, stick to steer, A/X handbrake, Y camera, Start pause).
export function createInput(onAction) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, hand: false };
  const KEYMAP = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand' };
  const ACTIONS = { KeyC: 'camera', KeyV: 'camera', KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyM: 'map', KeyE: 'use', KeyN: 'song', Enter: 'use' };
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code === 'Enter' && e.target && e.target.tagName === 'BUTTON') return;   // Enter on a button presses it
    if (ACTIONS[e.code] && !e.repeat) { onAction(ACTIONS[e.code]); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
  addEventListener('blur', () => { keys.clear(); for (const k in touch) touch[k] = false; });

  /** wires a touch button: held while a finger is on it */
  function bindHold(el, name) {
    const on = e => { e.preventDefault(); touch[name] = true; el.classList.add('down'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ok */ } };
    const off = e => { e.preventDefault(); touch[name] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function bindTap(el, action) { el.addEventListener('pointerdown', e => { e.preventDefault(); onAction(action); }); }

  let padPrev = {};
  const api = {
    touch, bindHold, bindTap,
    /** the driving input for this frame */
    read() {
      let throttle = (keys.has('gas') || touch.gas) ? 1 : 0;
      let brake = (keys.has('brake') || touch.brake) ? 1 : 0;
      let steer = ((keys.has('left') || touch.left) ? 1 : 0) - ((keys.has('right') || touch.right) ? 1 : 0);
      let handbrake = keys.has('hand') || touch.hand;
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p || !p.connected) continue;
        const ax = p.axes[0] || 0;
        if (Math.abs(ax) > 0.12) steer = -Math.sign(ax) * (Math.abs(ax) - 0.12) / 0.88;
        const rt = p.buttons[7] ? p.buttons[7].value : 0, lt = p.buttons[6] ? p.buttons[6].value : 0;
        throttle = Math.max(throttle, rt); brake = Math.max(brake, lt);
        if ((p.buttons[0] && p.buttons[0].pressed) || (p.buttons[2] && p.buttons[2].pressed)) handbrake = true;
        const now = { cam: p.buttons[3] && p.buttons[3].pressed, pause: p.buttons[9] && p.buttons[9].pressed, reset: p.buttons[8] && p.buttons[8].pressed, use: p.buttons[1] && p.buttons[1].pressed };
        if (now.use && !padPrev.use) onAction('use');
        if (now.cam && !padPrev.cam) onAction('camera');
        if (now.pause && !padPrev.pause) onAction('pause');
        if (now.reset && !padPrev.reset) onAction('reset');
        padPrev = now;
        break;
      }
      return { throttle, brake, steer, handbrake };
    },
    clear() { keys.clear(); for (const k in touch) touch[k] = false; }
  };
  return api;
}
