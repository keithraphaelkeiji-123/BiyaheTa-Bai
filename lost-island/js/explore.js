// LOST ISLAND: exploring (stage 4). Discovering places when you walk into them, touching the three carved stones,
// opening the stone door of the ruins, and searching what earlier visitors left behind (the expedition's supply
// crate, Captain Salcedo's sea chest, the idol on the altar). The places themselves are in core/places.js
// (positions, no graphics) and world/places-models.js (3D). Journal pages lying at the places are ordinary
// pick-up items (game.js reads them).
import { PLACES, MARKS, MARK_IDS, LOOT, RUINS_DOOR, canOpenRuins, newlyFound } from './core/places.js';
import { ITEMS } from './core/items.js';
import { add } from './core/inventory.js';

export function createExplore(env) {
  const { places, colliders, player, ui, audio, fx, island, hero } = env;
  let scanT = 0;

  function load(G) {
    for (const id of MARK_IDS) places.setMark(id, G.marks.includes(id));
    places.setDoor(G.ruinsOpen, true);
    colliders.removeStructures('ruins-door');
    if (!G.ruinsOpen) for (const dx of [-0.6, 0, 0.6]) colliders.add({ x: RUINS_DOOR.x + dx, z: RUINS_DOOR.z, r: 0.5, structure: 'ruins-door' });
    for (const id of Object.keys(LOOT)) places.setLooted(id, G.taken[id] !== undefined, true);
  }

  /** the nearest thing at a place the action button can use, or null */
  function target(G) {
    let best = null, bd = 1e9;
    const consider = (t, x, z, reach) => { const d = Math.hypot(x - player.x, z - player.z); if (d < reach && d < bd) { bd = d; best = { ...t, d }; } };
    for (const id of MARK_IDS) if (!G.marks.includes(id)) consider({ kind: 'place', what: 'mark', id }, MARKS[id].x, MARKS[id].z, 1.9);
    for (const [id, L] of Object.entries(LOOT)) if (G.taken[id] === undefined && (!L.needsOpen || G.ruinsOpen)) consider({ kind: 'place', what: 'loot', id }, L.x, L.z, 1.7);
    if (!G.ruinsOpen) consider({ kind: 'place', what: 'door' }, RUINS_DOOR.x, RUINS_DOOR.z + 0.6, 2.2);
    return best;
  }
  function label(t, G) {
    if (t.what === 'mark') return 'Touch the carved stone (' + MARKS[t.id].name + ')';
    if (t.what === 'loot') return LOOT[t.id].label;
    return canOpenRuins(G.marks) ? 'Push the stone door' : 'Look at the stone door';
  }

  function use(t, G) {
    if (t.what === 'mark') {
      G.marks.push(t.id);
      places.setMark(t.id, true);
      const M = MARKS[t.id];
      fx.emit('sparkle', M.x, island.heightAt(M.x, M.z) + 1.1, M.z); audio.chime();
      ui.toast('The sign of ' + M.name + ' lights up blue (' + G.marks.length + '/3)', true);
      if (canOpenRuins(G.marks)) setTimeout(() => ui.toast('Far to the north, something answers with a low hum…', true), 2600);
      return true;
    }
    if (t.what === 'door') {
      if (!canOpenRuins(G.marks)) {
        const missing = MARK_IDS.filter(id => !G.marks.includes(id)).map(id => MARKS[id].name);
        ui.toast('Three signs are carved in the door. Still dark: ' + missing.join(', ') + '. Find the carved stones that match them.');
        audio.warn();
        return false;
      }
      G.ruinsOpen = true;
      places.setDoor(true);
      colliders.removeStructures('ruins-door');
      audio.rumble(); fx.emit('dust', RUINS_DOOR.x, island.heightAt(RUINS_DOOR.x, RUINS_DOOR.z) + 0.4, RUINS_DOOR.z + 0.5);
      ui.toast('The door sinks slowly into the ground. The ruins are open.', true);
      return true;
    }
    // supplies left behind: everything goes into the bag, or nothing if it does not fit
    const L = LOOT[t.id];
    const trial = { slots: G.inv.slots.map(s => s && { ...s }), equip: { ...G.inv.equip } };   // does all of it fit together?
    const fits = Object.entries(L.gives).every(([k, n]) => add(trial, k, n) === 0);
    if (!fits) { ui.toast('Your bag is too full to take everything. Make some room first.'); audio.warn(); return false; }
    for (const [k, n] of Object.entries(L.gives)) add(G.inv, k, n);
    G.taken[t.id] = -1;
    places.setLooted(t.id, true);
    hero.kneel(0.9); audio.pickup(); fx.emit('sparkle', L.x, island.heightAt(L.x, L.z) + 0.6, L.z);
    ui.toast(L.text + ': ' + Object.entries(L.gives).map(([k, n]) => '+' + n + ' ' + ITEMS[k].name).join(', '), true);
    return true;
  }

  /** every few frames: places you walk into are discovered. Returns the ids found now. */
  function update(dt, G) {
    scanT -= dt;
    if (scanT > 0) return [];
    scanT = 0.4;
    const found = newlyFound(player.x, player.z, G.found);
    for (const id of found) {
      G.found.push(id);
      audio.chime();
      ui.discover(PLACES[id].name);
    }
    return found;
  }

  return { load, target, label, use, update };
}
