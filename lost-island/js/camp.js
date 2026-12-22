// LOST ISLAND: your camp. Placing what you craft (see-through preview, rotate, confirm), the buildings themselves
// (campfire with fire and light, shelter, chest, leaf bed) and what they do (cook, rest, store, sleep), plus fishing.
import * as THREE from '../vendor/three.module.js';
import { ITEMS } from './core/items.js';
import { add, remove, bagCount, canAdd, createInventory, toJSON, transfer } from './core/inventory.js';
import { STRUCTURES, canPlace, structureColliders, cleanStructures, baseHeight, storeSize } from './core/structures.js';
import { CROPS, WATERED_FOR, stage, growPlot, seedFor, cleanPlot, mealFor, needsText, MEALS } from './core/garden.js';

const $ = id => document.getElementById(id);

export function createCamp(env) {
  const { scene, island, colliders, models, fx, hero, player, audio, ui, input, light } = env;
  const world = { ...island, colliders };
  let built = [], nextId = 1;
  const views = new Map();      // structure id -> 3D object
  const chests = new Map();     // structure id -> inventory (12 slots)

  // ---------- buildings ----------
  function addStructure(s) {
    built.push(s);
    const obj = models.build[s.type]();
    obj.position.set(s.x, baseHeight(s.type, s.x, s.z, island), s.z); obj.rotation.y = s.rot;
    scene.add(obj); views.set(s.id, obj);
    structureColliders(s).forEach(c => colliders.add(c));
    if (storeSize(s.type)) chests.set(s.id, createInventory(s.store, storeSize(s.type)));
    if (s.type === 'signal') lightSignal(s, !!s.lit);
    if (s.type === 'garden') { s.plot = cleanPlot(s.plot); obj.userData.setStage(s.plot.crop, stage(s.plot)); }
  }
  function clear() {
    for (const obj of views.values()) scene.remove(obj);
    views.clear(); chests.clear(); built = []; colliders.removeStructures();
  }
  function load(list) {
    clear();
    for (const s of cleanStructures(list)) addStructure({ ...s, id: 'b' + nextId++ });
  }
  const toSave = () => built.map(s => ({ type: s.type, x: s.x, z: s.z, rot: s.rot, store: storeSize(s.type) ? toJSON(chests.get(s.id)) : undefined, lit: s.type === 'signal' ? !!s.lit : undefined, plot: s.type === 'garden' ? { ...s.plot } : undefined }));
  /** the signal fire: flames and a tall column of smoke */
  function lightSignal(s, on) {
    s.lit = on; const obj = views.get(s.id); if (!obj) return;
    obj.getObjectByName('flames').visible = on; obj.getObjectByName('smoke').visible = on;
  }
  const count3 = type => built.filter(s => s.type === type).length;

  // ---------- placing ----------
  let placing = null;   // { kit, type, ghost, rot, ok, x, z }
  function startPlace(kit) {
    const type = ITEMS[kit].builds;
    const ghost = models.ghost(type); scene.add(ghost);
    placing = { kit, type, ghost, rot: 0, ok: false, x: 0, z: 0, reason: '' };
    $('buildBar').hidden = false; $('buildName').textContent = STRUCTURES[type].name;
    input.setBuildButtons(true);
    updatePlace();
  }
  function updatePlace() {
    const p = placing, def = STRUCTURES[p.type], dist = def.radius + 2.2;   // far enough ahead to be seen past the castaway
    p.x = player.x + Math.sin(player.yaw) * dist; p.z = player.z + Math.cos(player.yaw) * dist;
    const res = canPlace(p.type, p.x, p.z, world, built);
    p.ok = res.ok; p.reason = res.reason;
    p.ghost.position.set(p.x, baseHeight(p.type, p.x, p.z, island) + 0.02, p.z);
    p.ghost.rotation.y = player.yaw + Math.PI + p.rot;   // faces the player by default
    p.ghost.userData.setOk(p.ok);
    $('buildHint').textContent = p.ok ? 'Looks good here' : p.reason;
    $('buildBar').classList.toggle('bad', !p.ok);
  }
  function endPlace() {
    if (!placing) return;
    scene.remove(placing.ghost); placing = null;
    $('buildBar').hidden = true; input.setBuildButtons(false);
  }
  /** confirm: returns the built type, or null */
  function confirmPlace(G) {
    const p = placing; if (!p) return null;
    if (!p.ok) { ui.toast(p.reason); audio.warn(); return null; }
    if (!remove(G.inv, p.kit, 1)) { endPlace(); return null; }
    const s = { id: 'b' + nextId++, type: p.type, x: p.x, z: p.z, rot: player.yaw + Math.PI + p.rot, store: null };
    addStructure(s);
    fx.emit('dust', s.x, island.heightAt(s.x, s.z) + 0.2, s.z); audio.knock();
    ui.toast(STRUCTURES[s.type].name + ' built!');
    endPlace();
    G.built[s.type] = (G.built[s.type] || 0) + 1;
    if (s.type === 'shelter' || s.type === 'hut' || s.type === 'bed') ui.toast('You will wake up here if you pass out');
    if (s.type === 'signal') ui.toast('Now light it, so ships can see the smoke');
    return s.type;
  }

  // ---------- what is in reach ----------
  function target(G) {
    let best = null, bd = 1e9;
    for (const s of built) {
      const d = Math.hypot(s.x - player.x, s.z - player.z), reach = STRUCTURES[s.type].radius + 1.4;
      if (d < reach && d < bd) { bd = d; best = { kind: 'build', b: s, d }; }
    }
    const f = fishingSpot(G);
    if (f && (!best || f.d < bd)) best = f;
    return best;
  }
  function label(t, G) {
    if (t.kind === 'fish') return 'Fish here';
    const s = t.b;
    if (s.type === 'campfire') { const k = rawToCook(G); return k ? 'Cook ' + COOK[k].what + ' (' + bagCount(G.inv, k) + ' raw)' : 'Sit by the fire'; }
    if (s.type === 'shelter') return 'Rest in the shelter';
    if (s.type === 'hut') return 'Rest in your hut';
    if (s.type === 'chest') return 'Open the chest';
    if (s.type === 'bigchest') return 'Open the large chest';
    if (s.type === 'signal') return s.lit ? 'The signal fire is burning' : 'Light the signal fire';
    if (s.type === 'garden') {
      const p = s.plot, st = stage(p);
      if (!st) { const seed = seedFor(k => bagCount(G.inv, k)); return seed ? 'Plant ' + (seed === 'berry' ? '2 berries' : 'a coconut') : 'Garden plot: plant 2 berries or a coconut'; }
      if (st === 3) return 'Harvest the ' + CROPS[p.crop].name.toLowerCase();
      const pct = Math.round(p.grow / CROPS[p.crop].grow * 100) + '% grown';
      return bagCount(G.inv, 'waterflask') && p.wetUntil <= G.played ? 'Water the plants (' + pct + ')' : CROPS[p.crop].name + ': ' + pct + (p.wetUntil > G.played ? ', watered' : '');
    }
    if (s.type === 'pot') { const m = mealFor(k => bagCount(G.inv, k)); return m ? 'Cook ' + m.name.toLowerCase() : 'Cooking pot: what can I cook?'; }
    return 'Sleep';
  }

  // ---------- using buildings ----------
  let cooking = null, sleeping = false;
  // what the campfire can cook: raw fish, and (stage 5) crabs
  const COOK = { rawfish: { makes: 'cookedfish', what: 'fish', done: 'Cooked fish ready! Eat it from your bag.' }, crab: { makes: 'cookedcrab', what: 'crab', done: 'Roast crab ready! Eat it from your bag.' }, rawmeat: { makes: 'cookedmeat', what: 'boar meat', done: 'Roast boar ready! Eat it from your bag.' } };
  const rawToCook = G => Object.keys(COOK).find(k => bagCount(G.inv, k) > 0) || null;
  function use(t, G, done) {
    const s = t.b;
    if (s.type === 'campfire') {
      const raw = rawToCook(G);
      if (raw) {
        if (!canAdd(G.inv, COOK[raw].makes, 1) && bagCount(G.inv, raw) > 1) { ui.toast('Your bag is full'); return; }
        cooking = { s, t: 2.5, raw }; hero.kneel(2.5); audio.sizzle();
        $('actionBar').hidden = false; $('actionText').textContent = 'Cooking…';
        return;
      }
      G.cozy = s; G.resting = true; ui.toast('The warm fire helps you recover');
    } else if (s.type === 'shelter') {
      G.cozy = s; G.resting = true; ui.toast('Resting in the shelter: you recover faster');
    } else if (s.type === 'hut') {
      G.cozy = s; G.resting = true; ui.toast('Resting in your hut: dry, warm, and you recover fast');
    } else if (s.type === 'chest' || s.type === 'bigchest') {
      openChest(s, G);
    } else if (s.type === 'signal') {
      if (s.lit) { ui.toast(G.story && G.story.called ? 'The smoke rises high. The ship will see it.' : 'The smoke rises high, but nobody knows to look for it yet.'); return; }
      lightSignal(s, true); audio.sizzle(); fx.emit('embers', s.x, island.heightAt(s.x, s.z) + 1, s.z);
      if (G.story) G.story.signalLit = true;
      ui.toast(G.story && G.story.called ? 'The signal fire roars up. Thick smoke rises over the beach: now watch the sea!' : 'The signal fire roars up. But who will see it? Maybe the radio at the old camp still works…', true);
      done();
    } else if (s.type === 'bed') {
      sleep(G, done);
    } else if (s.type === 'garden') {
      const p = s.plot, st = stage(p), view = views.get(s.id);
      if (!st) {
        const seed = seedFor(k => bagCount(G.inv, k));
        if (!seed) { ui.toast('Plant 2 berries (they grow in about 5 minutes) or a coconut (a young palm, about 8 minutes). Water them to grow twice as fast.', true); audio.warn(); return; }
        remove(G.inv, CROPS[seed].seed, CROPS[seed].seeds);
        Object.assign(p, { crop: seed, grow: 0, wetUntil: 0 }); hero.kneel(1);
        audio.rustle(); fx.emit('dust', s.x, island.heightAt(s.x, s.z) + 0.3, s.z);
        ui.toast('Planted ' + (seed === 'berry' ? 'berries' : 'a coconut') + '. Water it with a flask, or let the rain do it.');
      } else if (st === 3) {
        const got = Object.entries(CROPS[p.crop].yield).map(([k, n]) => { add(G.inv, k, n); return n + ' ' + ITEMS[k].name.toLowerCase(); }).join(', ');
        G.stats.harvests = (G.stats.harvests || 0) + 1;
        Object.assign(p, { crop: null, grow: 0, wetUntil: 0 }); hero.kneel(1);
        audio.pickup(); fx.emit('leaves', s.x, island.heightAt(s.x, s.z) + 0.6, s.z);
        ui.toast('Harvest: ' + got + '! Plant again for more.', true);
      } else if (bagCount(G.inv, 'waterflask') && p.wetUntil <= G.played) {
        remove(G.inv, 'waterflask', 1); add(G.inv, 'flask', 1);
        p.wetUntil = G.played + WATERED_FOR; hero.kneel(1.2);
        audio.gulp(); fx.emit('splash', s.x, island.heightAt(s.x, s.z) + 0.4, s.z);
        ui.toast('Watered: it grows twice as fast for a few minutes');
      } else { ui.toast(CROPS[p.crop].name + ' are growing (' + Math.round(p.grow / CROPS[p.crop].grow * 100) + '%). ' + (p.wetUntil > G.played ? 'Already watered.' : 'Fill a coconut flask at the lake to water them.')); return; }
      if (view) view.userData.setStage(p.crop, stage(p));
      done();
    } else if (s.type === 'pot') {
      const m = mealFor(k => bagCount(G.inv, k));
      if (!m) { ui.toast('Meals: ' + MEALS.map(x => x.name + ' (' + needsText(x, k => ITEMS[k].name.toLowerCase()) + ')').join(' · '), true); audio.warn(); return; }
      if (!canAdd(G.inv, m.id, 1)) { ui.toast('Your bag is full'); return; }
      for (const [k, n] of Object.entries(m.needs)) remove(G.inv, k, n);
      cooking = { s, t: m.time, meal: m }; hero.kneel(m.time); audio.sizzle();
      $('actionBar').hidden = false; $('actionText').textContent = 'Cooking ' + m.name.toLowerCase() + '…';
    }
  }
  function sleep(G, done) {
    if (sleeping) return;
    sleeping = true; G.mode = 'sleeping'; input.setEnabled(false);
    $('sleep').hidden = false; audio.click();
    setTimeout(() => {
      const S = G.surv;
      S.energy = 100; S.health = Math.min(100, S.health + 25);
      S.hunger = Math.max(5, S.hunger - 8); S.thirst = Math.max(5, S.thirst - 12);
      G.stats.slept = (G.stats.slept || 0) + 1;
      // time passes: a night's sleep ends at dawn, a daytime nap takes three hours
      const night = G.hour >= 18 || G.hour < 5;
      const from = G.hour;
      if (night) { if (G.hour >= 18) G.day++; G.hour = 6.25; } else { G.hour += 3; if (G.hour >= 24) { G.hour -= 24; G.day++; } }
      // the garden grows overnight too (one game hour is a minute of play)
      const slept = ((G.hour - from + 24) % 24) * 60;
      for (const b of built) if (b.type === 'garden' && b.plot.crop) { growPlot(b.plot, slept, G.played, false); const v = views.get(b.id); if (v) v.userData.setStage(b.plot.crop, stage(b.plot)); }
      $('sleep').hidden = true; sleeping = false; G.mode = 'play'; input.setEnabled(true);
      const saved = done();
      ui.toast((night ? 'Morning. You wake up rested.' : 'You wake up rested.') + (saved ? ' Game saved.' : ''));
    }, 2600);
  }

  // ---------- chest ----------
  let openChestId = null;
  function openChest(s, G) {
    openChestId = s.id; G.mode = 'chest'; input.setEnabled(false);
    $('chest').hidden = false; audio.knock();
    renderChest(G);
  }
  function renderChest(G) {
    const inv = chests.get(openChestId);
    const fill = (el, cont, side) => {
      el.textContent = '';
      cont.slots.forEach((sl, i) => {
        const d = document.createElement('div'); d.className = 'slot'; d.dataset.side = side; d.dataset.slot = i;
        if (sl) {
          const img = document.createElement('img'); img.src = env.icons[sl.id] || ''; img.alt = ''; d.appendChild(img);
          if (sl.n > 1) { const b = document.createElement('b'); b.textContent = sl.n; d.appendChild(b); }
          d.title = ITEMS[sl.id].name; d.setAttribute('aria-label', ITEMS[sl.id].name + ' x' + sl.n);
        }
        el.appendChild(d);
      });
    };
    fill($('chestGrid'), inv, 'chest'); fill($('chestBag'), G.inv, 'bag');
  }
  function chestClick(e, G) {
    const el = e.target.closest('.slot'); if (!el || openChestId === null) return;
    const inv = chests.get(openChestId), i = +el.dataset.slot;
    const [from, to] = el.dataset.side === 'chest' ? [inv, G.inv] : [G.inv, inv];
    if (!from.slots[i]) return;
    const moved = transfer(from, i, to);
    if (!moved) { ui.toast(el.dataset.side === 'chest' ? 'Your bag is full' : 'The chest is full'); audio.warn(); }
    else audio.click();
    renderChest(G); env.onChange();
  }
  function closeChest(G) { if (openChestId === null) return; openChestId = null; $('chest').hidden = true; G.mode = 'play'; input.setEnabled(true); env.onChange(); }

  // ---------- fishing ----------
  let fishing = null;   // { x, z, y, wait, bite, state: 'waiting'|'bite' }
  const bob = models.bobber(); bob.visible = false; scene.add(bob);
  // the fishing line: from the rod tip to the float
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf2f0e0, transparent: true, opacity: 0.85 }));
  line.frustumCulled = false; line.visible = false; scene.add(line);
  const tipPos = new THREE.Vector3();
  function waterAhead(maxD) {
    const fxn = Math.sin(player.yaw), fzn = Math.cos(player.yaw);
    for (let d = 2; d <= maxD; d += 0.5) {
      const x = player.x + fxn * d, z = player.z + fzn * d, lvl = island.waterLevelAt(x, z);
      if (lvl - island.heightAt(x, z) > 0.6) return { x, z, y: lvl, d };
    }
    return null;
  }
  function fishingSpot(G) {
    if (G.inv.equip.tool !== 'rod' || player.mode !== 'ground' || fishing) return null;
    const w = waterAhead(8); if (!w) return null;
    return { kind: 'fish', x: w.x, z: w.z, y: w.y, d: 1.6 };
  }
  function cast(t) {
    fishing = { x: t.x, z: t.z, y: t.y, wait: 3 + Math.random() * 4, state: 'waiting', bite: 0, px: player.x, pz: player.z };
    bob.position.set(t.x, t.y, t.z); bob.visible = true; line.visible = true;
    fx.emit('splash', t.x, t.y, t.z); audio.splash();
    $('actionBar').hidden = false; $('actionText').textContent = 'Waiting for a bite… (move to stop)';
  }
  function stopFishing(msg) {
    fishing = null; bob.visible = false; line.visible = false; $('actionBar').hidden = true; $('actionBar').classList.remove('hot');
    if (msg) ui.toast(msg);
  }
  /** returns true while fishing takes the action button */
  function updateFishing(dt, inp, G, time) {
    if (!fishing) return false;
    const f = fishing;
    bob.position.y = f.y + Math.sin(time * 3) * 0.03 - (f.state === 'bite' ? 0.12 + Math.sin(time * 30) * 0.04 : 0);
    if (hero.toolTip(tipPos)) { const a = lineGeo.attributes.position; a.setXYZ(0, tipPos.x, tipPos.y, tipPos.z); a.setXYZ(1, bob.position.x, bob.position.y + 0.06, bob.position.z); a.needsUpdate = true; }
    if (Math.hypot(player.x - f.px, player.z - f.pz) > 0.6 || G.inv.equip.tool !== 'rod') { stopFishing('You stopped fishing'); return false; }
    if (f.state === 'waiting') {
      f.wait -= dt;
      if (inp.interact) { stopFishing('Too early: the fish swam away'); return true; }
      if (f.wait <= 0) { f.state = 'bite'; f.bite = 1.4; fx.emit('splash', f.x, f.y, f.z); audio.splash(); $('actionText').textContent = 'A bite! PULL NOW (E / ✋)'; $('actionBar').classList.add('hot'); input.showAct(true); }
    } else {
      f.bite -= dt;
      if (inp.interact) {
        $('actionBar').classList.remove('hot');
        if (!canAdd(G.inv, 'rawfish', 1)) { stopFishing('Your bag is full'); return true; }
        add(G.inv, 'rawfish', 1); G.stats.fish = (G.stats.fish || 0) + 1;
        fx.emit('splash', f.x, f.y, f.z); audio.pickup();
        stopFishing('You caught a fish! Cook it on a campfire.');
        env.onChange();
        return true;
      }
      if (f.bite <= 0) { $('actionBar').classList.remove('hot'); stopFishing('It got away. Try again!'); }
    }
    return true;
  }

  // ---------- every frame ----------
  let emberT = 0;
  function update(dt, time, G, inp, cam) {
    if (placing) updatePlace();
    if (cooking) {
      cooking.t -= dt;
      if (Math.random() < dt * 6) fx.emit('steam', cooking.s.x, island.heightAt(cooking.s.x, cooking.s.z) + 0.8, cooking.s.z);
      if (cooking.t <= 0) {
        const raw = cooking.raw, meal = cooking.meal; cooking = null; $('actionBar').hidden = true;
        if (meal) {   // the cooking pot: the ingredients were taken when cooking began
          add(G.inv, meal.id, 1); G.stats.meals = (G.stats.meals || 0) + 1; G.stats.cooked = (G.stats.cooked || 0) + 1;
          audio.pickup(); ui.toast(meal.name + ' is ready! Eat it from your bag.', true); env.onChange();
        } else if (remove(G.inv, raw, 1)) {
          add(G.inv, COOK[raw].makes, 1); G.stats.cooked = (G.stats.cooked || 0) + 1;
          audio.pickup(); ui.toast(COOK[raw].done); env.onChange();
        }
      }
    }
    // gardens grow while you play (twice as fast when watered or in the rain)
    const raining = env.atmos && env.atmos.state.weather.rain > 0.3 && !G.under;
    for (const s of built) if (s.type === 'garden' && s.plot.crop) {
      const before = stage(s.plot); growPlot(s.plot, dt, G.played, raining);
      const now = stage(s.plot);
      if (now !== before) { const v = views.get(s.id); if (v) v.userData.setStage(s.plot.crop, now); if (now === 3) ui.toast('Your ' + CROPS[s.plot.crop].name.toLowerCase() + ' are ripe: harvest them!'); }
    }
    // fire: flicker every campfire, light the nearest one, embers near the camera
    let near = null, nd = 45;
    for (const s of built) if (s.type === 'campfire' || s.type === 'pot' || (s.type === 'signal' && s.lit)) {
      const obj = views.get(s.id); models.animateFire(obj, time);
      const d = Math.hypot(s.x - cam.x, s.z - cam.z);
      if (d < nd) { nd = d; near = s; }
    }
    if (near) {
      light.position.set(near.x, island.heightAt(near.x, near.z) + 0.9, near.z);
      light.intensity = 9 + Math.sin(time * 13) * 1.5 + Math.sin(time * 31) * 0.8;
      emberT -= dt;
      if (emberT <= 0 && nd < 30) { emberT = 0.12; fx.emit('embers', near.x, island.heightAt(near.x, near.z) + 0.5, near.z); }
    } else light.intensity = 0;
    if (G.cozy && Math.hypot(G.cozy.x - player.x, G.cozy.z - player.z) > STRUCTURES[G.cozy.type].radius + 2) G.cozy = null;
  }

  /** where you wake up after passing out: your bed, else your shelter, else null (the beach) */
  function respawn() {
    const b = built.find(s => s.type === 'bed') || built.find(s => s.type === 'hut') || built.find(s => s.type === 'shelter');
    if (!b) return null;
    // stand just in front of it
    const d = STRUCTURES[b.type].radius + 0.9;
    return { x: b.x + Math.sin(b.rot) * d, z: b.z + Math.cos(b.rot) * d, yaw: b.rot + Math.PI };
  }

  return {
    load, clear, toSave, count: count3, get built() { return built; }, get placing() { return placing; },
    startPlace, endPlace, confirmPlace, rotate(a) { if (placing) placing.rot += a; },
    target, label, use, update, updateFishing, cast, stopFishing, get fishing() { return fishing; }, get cooking() { return cooking; },
    openChest, closeChest, chestClick, respawn, chests
  };
}

