// LOST ISLAND: exploring (stage 4). Discovering places when you walk into them, touching the three carved stones,
// opening the stone door of the ruins, and searching what earlier visitors left behind (the expedition's supply
// crate, Captain Salcedo's sea chest, the idol on the altar). The places themselves are in core/places.js
// (positions, no graphics) and world/places-models.js (3D). Journal pages lying at the places are ordinary
// pick-up items (game.js reads them).
// Stage 6: the idol over the lake's blue ring opens a stairway in the temple floor; below is the chamber with the
// heart of the island; the idol puts the heart to sleep; then the expedition's radio can be repaired and used, a
// signal fire lit on the beach, and a ship comes.
import { PLACES, MARKS, MARK_IDS, LOOT, RUINS_DOOR, canOpenRuins, newlyFound, UNDER, STAIRS, HEART, RING_SPOT, RADIO, RADIO_PARTS, CHAMBER } from './core/places.js';
import { ITEMS } from './core/items.js';
import { add, remove, bagCount } from './core/inventory.js';
import { isNight } from './core/time.js';

const RADIO_CALL = {
  title: 'The radio',
  body: [
    'Static, then a voice, faint and far away: "…vessel Bayanihan, we hear you, say again your position, over."',
    'You give the island\'s position from the expedition\'s old chart. A long silence. "There is no island on our charts there… wait. Wait. We can see it on radar now. It just appeared."',
    '"Castaway, we are turning towards you. We will be off your south beach by morning. Light a fire on the sand so we can find you. Bayanihan out."'
  ],
  sign: '— Make a signal fire kit (bag → CRAFT), PLACE it on a beach and light it'
};
const SHIP_TIME = 45;   // seconds from lighting the signal fire until the ship is in

export function createExplore(env) {
  const { places, colliders, player, ui, audio, fx, island, hero, rig } = env;
  let scanT = 0, shipT = 0;
  const floorY = (x, z, under) => (under ? CHAMBER.floor : island.heightAt(x, z));

  // ---- going down to the chamber, and back up ----
  function chamberWalls(on) {
    colliders.removeStructures('chamber');
    if (!on) return;
    const { x, z, w, d } = CHAMBER;
    for (let t = -w / 2; t <= w / 2 + 1e-6; t += 0.8) { colliders.add({ x: x + t, z: z - d / 2, r: 0.45, structure: 'chamber' }); colliders.add({ x: x + t, z: z + d / 2, r: 0.45, structure: 'chamber' }); }
    for (let t = -d / 2; t <= d / 2 + 1e-6; t += 0.8) { colliders.add({ x: x - w / 2, z: z + t, r: 0.45, structure: 'chamber' }); colliders.add({ x: x + w / 2, z: z + t, r: 0.45, structure: 'chamber' }); }
    colliders.add({ x: HEART.x, z: HEART.z, r: 1.7, structure: 'chamber' });
    for (const dx of [-0.7, 0.7]) colliders.add({ x: STAIRS.bottom.x + dx, z: z + d / 2 - 0.7, r: 0.6, structure: 'chamber' });   // the steps
  }
  function setUnder(G, on, where) {
    UNDER.on = on; G.under = on;
    chamberWalls(on);
    if (where) player.place(where.x, where.z, where.yaw);
    if (rig) { rig.yaw = player.yaw; rig.first = true; }
  }

  let era = 0;   // goes up at every new game or load, so a stair move still waiting in its fade cannot reach the next game
  const later = (fn, ms) => { const e = era; setTimeout(() => { if (e === era) fn(); }, ms); };
  function load(G) {
    era++; ui.fade(false);
    for (const id of MARK_IDS) places.setMark(id, G.marks.includes(id));
    places.setDoor(G.ruinsOpen, true);
    colliders.removeStructures('ruins-door');
    if (!G.ruinsOpen) for (const dx of [-0.6, 0, 0.6]) colliders.add({ x: RUINS_DOOR.x + dx, z: RUINS_DOOR.z, r: 0.5, structure: 'ruins-door' });
    for (const id of Object.keys(LOOT)) places.setLooted(id, G.taken[id] !== undefined, true);
    places.setStairs(G.story.ringSeen, true);
    places.setHeart(G.story.beaconOff, true);
    places.setShip(G.story.rescued ? 1 : 0);
    shipT = G.story.rescued ? SHIP_TIME : 0;
    setUnder(G, false);
  }

  /** the nearest thing at a place the action button can use, or null */
  let aimCost = null;   // first person: things off to the side of the crosshair cost more (set by game.js)
  function target(G) {
    let best = null, bd = 1e9;
    const consider = (t, x, z, reach) => { const d = Math.hypot(x - player.x, z - player.z) + (aimCost ? aimCost(x, z) : 0); if (d < reach + (aimCost ? aimCost(x, z) : 0) && d < bd) { bd = d; best = { ...t, d, at: { x, z } }; } };
    for (const id of MARK_IDS) if (!G.marks.includes(id)) consider({ kind: 'place', what: 'mark', id }, MARKS[id].x, MARKS[id].z, 1.9);
    for (const [id, L] of Object.entries(LOOT)) if (G.taken[id] === undefined && (!L.needsOpen || G.ruinsOpen) && !!L.under === UNDER.on) consider({ kind: 'place', what: 'loot', id }, L.x, L.z, 1.7);
    if (UNDER.on) {
      consider({ kind: 'place', what: 'up' }, STAIRS.bottom.x, STAIRS.bottom.z, 1.8);
      if (!G.story.beaconOff) consider({ kind: 'place', what: 'socket' }, HEART.socket.x, HEART.socket.z, 1.9);
      return best;
    }
    if (!G.ruinsOpen) consider({ kind: 'place', what: 'door' }, RUINS_DOOR.x, RUINS_DOOR.z + 0.6, 2.2);
    if (!G.story.ringSeen && bagCount(G.inv, 'idol') > 0) consider({ kind: 'place', what: 'ring' }, RING_SPOT.x, RING_SPOT.z, 2.2);
    if (G.story.ringSeen) consider({ kind: 'place', what: 'down' }, STAIRS.top.x, STAIRS.top.z, 1.6);
    consider({ kind: 'place', what: 'radio' }, RADIO.x, RADIO.z, 1.8);
    return best;
  }
  function label(t, G) {
    if (t.what === 'mark') return 'Touch the carved stone (' + MARKS[t.id].name + ')';
    if (t.what === 'loot') return LOOT[t.id].label;
    if (t.what === 'ring') return isNight(G.hour) ? 'Hold up the blue idol' : 'Look out over the water';
    if (t.what === 'down') return 'Go down the hidden stairway';
    if (t.what === 'up') return 'Climb back up the stairs';
    if (t.what === 'socket') return bagCount(G.inv, 'idol') ? 'Set the idol into the heart' : 'Look at the stone socket';
    if (t.what === 'radio') return !G.story.radioFixed ? 'Repair the radio' : !G.story.called ? 'Call for help on the radio' : 'Use the radio';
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
    if (t.what === 'ring') {
      if (!isNight(G.hour)) { ui.toast('The water is calm and clear. The cook\'s note said the ring only glows at night.'); return false; }
      G.story.ringSeen = true;
      places.setStairs(true);
      audio.chime(); setTimeout(() => audio.rumble(), 1500);
      fx.emit('sparkle', RING_SPOT.x, island.heightAt(RING_SPOT.x, RING_SPOT.z) + 1.6, RING_SPOT.z);
      ui.toast('The idol blazes blue, and the ring in the water answers. Far to the north, stone grinds on stone…', true);
      return true;
    }
    if (t.what === 'down') {
      ui.fade(true);
      later(() => { setUnder(G, true, { x: STAIRS.bottom.x, z: STAIRS.bottom.z - 1.2, yaw: Math.PI }); ui.fade(false); ui.toast('You climb down, step after step, deep under the ruins…', true); }, 450);
      return true;
    }
    if (t.what === 'up') {
      ui.fade(true);
      later(() => { setUnder(G, false, { x: STAIRS.top.x + 1.4, z: STAIRS.top.z, yaw: 0 }); ui.fade(false); }, 450);
      return true;
    }
    if (t.what === 'socket') {
      if (!remove(G.inv, 'idol', 1)) { ui.toast('A stone socket, shaped like a small figure. Something belongs here.'); audio.warn(); return false; }
      G.story.beaconOff = true;
      places.setHeart(true);
      audio.rumble(); setTimeout(() => audio.chime(), 2200);
      ui.toast('The idol slides into place. The humming fades… the blue light dies. The heart of the island sleeps.', true);
      return true;
    }
    if (t.what === 'radio') {
      if (!G.story.radioFixed) {
        const missing = RADIO_PARTS.filter(p => bagCount(G.inv, p) < 1).map(p => ITEMS[p].name.toLowerCase());
        if (bagCount(G.inv, 'rope') < 2) missing.push((2 - bagCount(G.inv, 'rope')) + ' rope');
        if (missing.length) { ui.toast('The radio is broken. You need: ' + missing.join(', ')); audio.warn(); return false; }
        for (const p of RADIO_PARTS) remove(G.inv, p, 1);
        remove(G.inv, 'rope', 2);
        G.story.radioFixed = true; audio.craft();
        ui.toast('You fit the antenna, the battery and the valve, and tie it all down with rope. The radio hums to life.', true);
        return true;
      }
      if (!G.story.called) {
        if (!G.story.beaconOff) { ui.toast('Only a loud whine on every channel. Something on the island is drowning out the signal.'); audio.warn(); return false; }
        G.story.called = true;
        G.mode = 'reading'; env.input.setEnabled(false); ui.read(RADIO_CALL); audio.page();
        return true;
      }
      ui.toast(G.story.rescued ? 'Only the sea answers now.' : 'The ship is on its way. Light a signal fire on a beach so they can find you.');
      return false;
    }
    // supplies left behind: everything goes into the bag, or nothing if it does not fit
    const L = LOOT[t.id];
    const trial = { slots: G.inv.slots.map(s => s && { ...s }), equip: { ...G.inv.equip } };   // does all of it fit together?
    const fits = Object.entries(L.gives).every(([k, n]) => add(trial, k, n) === 0);
    if (!fits) { ui.toast('Your bag is too full to take everything. Make some room first.'); audio.warn(); return false; }
    for (const [k, n] of Object.entries(L.gives)) add(G.inv, k, n);
    G.taken[t.id] = -1;
    if (L.pouch) G.stats.pouches = (G.stats.pouches || 0) + 1;
    places.setLooted(t.id, true);
    hero.kneel(0.9); audio.pickup(); fx.emit('sparkle', L.x, floorY(L.x, L.z, L.under) + 0.6, L.z);
    ui.toast(L.text + ': ' + Object.entries(L.gives).map(([k, n]) => '+' + n + ' ' + ITEMS[k].name).join(', '), true);
    return true;
  }

  /** every few frames: places you walk into are discovered. Returns the ids found now. */
  function update(dt, G) {
    // the ship: after the call, once the signal fire burns, it sails in from the south
    if (G.story.called && G.story.signalLit && !G.story.rescued) {
      shipT += dt; places.setShip(Math.min(1, shipT / SHIP_TIME));
      if (shipT >= SHIP_TIME) { G.story.rescued = true; env.onRescued && env.onRescued(); }
    }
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

  /** tests only: jump the ship's voyage forward to `seconds` */
  const fastForwardShip = seconds => { shipT = Math.max(shipT, seconds); };
  return { load, target, label, use, update, setUnder, fastForwardShip, setAim(f) { aimCost = f; } };
}
