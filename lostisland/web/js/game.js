// LOST ISLAND: the rules of play. Owns the game state (bag, needs, what was taken from the world, objectives),
// saving and loading, what the action button does, eating and drinking, resting, damage and passing out,
// crafting (recipes.js) and tools in hand. Buildings, cooking, the chest, sleeping and fishing are in camp.js.
// main.js builds the world and calls update() every frame while playing.
import { ITEMS } from './core/items.js';
import { createInventory, add, remove, count, bagCount, canAdd, total, toJSON } from './core/inventory.js';
import { diff, animalDamage, BOAR, SNAKE, SHARK } from './core/danger.js';
import { craft } from './core/recipes.js';
import { createSurvival, AFTER_COLLAPSE } from './core/survival.js';
import { JOURNAL, SOURCE, ITEM_REGROW, advance, objectiveText } from './core/story.js';
import { LAKE, SEA } from './core/island.js';
import { createInventoryUI } from './inventory-ui.js';
import { createCamp } from './camp.js';
import { createExplore } from './explore.js';
import { LOOT, UNDER, STAIRS, PLACE_IDS } from './core/places.js';
import { QUESTS, newlyDone, progress } from './core/quests.js';
import { advanceClock, START_HOUR, isNight } from './core/time.js';
import { createMap } from './map-ui.js';

const $ = id => document.getElementById(id);

const DROP_SLOTS = 40;   // a bag left behind on Hard (big enough to hold two bags' worth)
const freshStory = () => ({ ringSeen: false, beaconOff: false, radioFixed: false, called: false, signalLit: false, rescued: false, endSeen: false });

export function createGame(env) {
  const { island, data, props, veg, fx, hero, player, audio, ui, store, input, icons, models } = env;
  const items = new Map(data.items.map(i => [i.id, i]));
  const sources = new Map(data.sources.map(s => [s.id, s]));
  const L = data.landmarks;

  const G = {
    mode: 'title', taken: {}, notes: new Set(), objective: 0, walked: 0, played: 0,
    stats: { picked: 0, ate: 0, drank: 0, collapses: 0 },
    inv: createInventory(), surv: createSurvival(), crafted: {}, built: {}, cozy: null, held: null,
    saveTimer: 0, regrowTimer: 0, hudTimer: 0, near: null, pending: null, edgeTimer: 0, swimTimer: 0, resting: false, hintTimer: {},
    found: [], marks: [], ruinsOpen: false, hour: START_HOUR, day: 1, rainT: 0,
    story: freshStory(), quests: [], under: false, questT: 0, difficulty: 'normal', dropped: null, dangerHint: {}
  };
  let invUI = null;
  const camp = createCamp({ ...env, colliders: env.colliders, onChange: () => { hud(); checkObjective(); if (invUI && G.mode === 'bag') invUI.render(); } });
  const explore = createExplore({ ...env, onRescued: () => { checkObjective(); saveNow(); if (env.onRescued) env.onRescued(G); } });
  const map = createMap(island);

  // ---------- objectives ----------
  const objState = () => ({
    walked: G.walked, picked: G.stats.picked, notes: G.notes.size, ate: G.stats.ate, drank: G.stats.drank,
    leaves: count(G.inv, 'leaves'), fiber: count(G.inv, 'fiber'), sticks: count(G.inv, 'stick'),
    crafted: G.crafted, built: builtCounts(), cooked: G.stats.cooked || 0,
    found: G.found, noteIds: [...G.notes], marks: G.marks.length, ruinsOpen: G.ruinsOpen,
    ...G.story, rope: bagCount(G.inv, 'rope'),
    parts: { antenna: G.story.radioFixed || bagCount(G.inv, 'antenna') > 0, battery: G.story.radioFixed || bagCount(G.inv, 'battery') > 0, valve: G.story.radioFixed || bagCount(G.inv, 'valve') > 0 }
  });
  const builtCounts = () => { const o = {}; for (const t of ['campfire', 'shelter', 'chest', 'bed', 'hut', 'bigchest', 'signal']) o[t] = camp.count(t); return o; };
  // island tasks (stage 6): checked every second, rewards go straight into the bag
  const questState = () => ({ harvests: G.stats.harvests || 0, meals: G.stats.meals || 0, boars: G.stats.boars || 0, fish: G.stats.fish || 0, crabs: G.stats.crabs || 0, cooked: G.stats.cooked || 0, pouches: G.stats.pouches || 0, found: G.found, places: PLACE_IDS.length, built: builtCounts(), day: G.day, crafted: G.crafted });
  function checkQuests() {
    for (const q of newlyDone(questState(), G.quests)) {
      G.quests.push(q.id);
      for (const [k, n] of Object.entries(q.reward)) add(G.inv, k, n);   // anything that does not fit is lost: rewards are small
      audio.chime(); bagPop();
      ui.toast('Task done: ' + q.name + '! Reward: ' + Object.entries(q.reward).map(([k, n]) => n + ' ' + ITEMS[k].name).join(', '), true);
    }
  }
  function showObjective(flash) { const o = objectiveText(G.objective, objState()); ui.objective(o.title, o.sub, flash); }
  function checkObjective() {
    const r = advance(G.objective, objState());
    if (r.changed) { G.objective = r.index; showObjective(true); ui.toast('New objective: ' + objectiveText(G.objective, objState()).title); }
    else showObjective(false);
  }

  // ---------- HUD ----------
  function hud(force) {
    const s = G.surv;
    for (const k of ['health', 'hunger', 'thirst', 'energy']) {
      const v = s[k], bar = $('bar' + k[0].toUpperCase() + k.slice(1));
      bar.style.width = v.toFixed(1) + '%';
      bar.parentElement.parentElement.classList.toggle('low', v < 20);
    }
    $('hurt').classList.toggle('low', s.health < 25);
    $('bagCount').textContent = total(G.inv);
    $('btnJournal').hidden = G.notes.size === 0;
    $('restInfo').hidden = !G.resting;
    if (G.held !== G.inv.equip.tool) { G.held = G.inv.equip.tool; hero.toolId = G.held; hero.hold(G.held ? models.tool(G.held) : null); }
    if (force) showObjective(false);
  }
  function bagPop() { const b = $('btnBag'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }

  // ---------- saving ----------
  function snapshot() {
    return { x: player.x, z: player.z, yaw: player.yaw, notes: [...G.notes], taken: G.taken, stats: G.stats, inv: toJSON(G.inv), surv: G.surv.toJSON(), objective: G.objective, played: G.played, crafted: G.crafted, built: camp.toSave(),
      found: G.found, marks: G.marks, ruinsOpen: G.ruinsOpen, hour: G.hour, day: G.day, story: G.story, quests: G.quests, difficulty: G.difficulty, dropped: G.dropped && { x: G.dropped.x, z: G.dropped.z, inv: toJSON(G.dropped.inv) },
      // saved deep in the chamber: you continue at the top of the stairs
      ...(UNDER.on ? { x: STAIRS.top.x + 1.4, z: STAIRS.top.z } : {}) };
  }
  let warned = false;   // tell the player once if the device refuses to save (storage full or blocked)
  const saveNow = () => { const ok = store.saveGame(snapshot()); if (!ok && !warned) { warned = true; ui.toast('This device could not save your game: its storage may be full or blocked', true); } if (ok) warned = false; return ok; };

  // ---------- the world: things taken and growing back ----------
  function applyTaken(id, isTaken) {
    if (items.has(id)) { if (isTaken) props.hideItem(id); else props.showItem(id); return; }
    const s = sources.get(id);
    if (s && s.kind !== 'palm') veg.setHarvested(s.kind === 'berry' ? 'berry' : s.kind, s.index, isTaken);
    if (s && s.kind === 'berry') veg.setHarvested('bush', s.index, isTaken);
  }
  function take(id, regrowSeconds) { G.taken[id] = regrowSeconds < 0 ? -1 : G.played + regrowSeconds; applyTaken(id, true); }
  const isTaken = id => G.taken[id] !== undefined;
  function regrow() {
    for (const id of Object.keys(G.taken)) {
      const t = G.taken[id];
      if (t >= 0 && G.played >= t) { delete G.taken[id]; applyTaken(id, false); }
    }
  }

  // ---------- start / continue ----------
  function start(save, difficulty = 'normal') {
    // reset the world from any earlier game in this session
    for (const id of Object.keys(G.taken)) applyTaken(id, false);
    Object.assign(G, { taken: {}, notes: new Set(), objective: 0, walked: 0, played: 0, stats: { picked: 0, ate: 0, drank: 0, collapses: 0 }, resting: false, pending: null, near: null, crafted: {}, cozy: null, held: undefined, found: [], marks: [], ruinsOpen: false, hour: START_HOUR, day: 1, rainT: 0, story: freshStory(), quests: [], under: false, questT: 0, difficulty: save ? save.difficulty || 'normal' : difficulty, dropped: null, dangerHint: {} });
    if (env.danger) env.danger.reset();
    camp.endPlace(); camp.stopFishing(); camp.clear();
    G.inv = createInventory(save && save.inv);
    G.surv = createSurvival(save && save.surv, diff(G.difficulty).needs);
    if (save && save.dropped) G.dropped = { x: save.dropped.x, z: save.dropped.z, inv: createInventory(save.dropped.inv, DROP_SLOTS) };
    if (env.danger) env.danger.setDropped(G.dropped);
    if (save) {
      G.played = save.played; G.objective = save.objective; G.stats = { ...save.stats }; G.crafted = { ...save.crafted };
      G.found = [...(save.found || [])]; G.marks = [...(save.marks || [])]; G.ruinsOpen = !!save.ruinsOpen;
      G.hour = save.hour ?? START_HOUR; G.day = save.day ?? 1;
      G.story = { ...freshStory(), ...(save.story || {}) }; G.quests = [...(save.quests || [])];
      camp.load(save.built);
      for (const id of save.notes) if (JOURNAL[id]) G.notes.add(id);
      for (const [id, t] of Object.entries(save.taken)) {
        if (items.has(id) || sources.has(id)) { G.taken[id] = t; applyTaken(id, true); }
        else if (LOOT[id]) G.taken[id] = -1;   // crates and chests already searched (stage 4)
      }
      // a stage 1 save: picked items become "taken", the found-items counter goes into the bag
      if (!save.inv) {
        for (const id of save.picked) if (items.has(id) && !isTaken(id)) take(id, id.startsWith('note-') ? -1 : ITEM_REGROW);
        for (const [k, n] of Object.entries(save.counts)) if (n) add(G.inv, k, n);
        G.stats.picked = Math.max(G.stats.picked, save.picked.filter(id => !id.startsWith('note-')).length);
      }
      for (const id of G.notes) if (!isTaken(id)) take(id, -1);
      // a damaged save, or a spot out in the sea: start again on the beach (the bag and progress are kept)
      const lost = save.x === null || save.z === null || (!island.inLake(save.x, save.z) && island.heightAt(save.x, save.z) < SEA - 0.3);
      if (lost) player.place(L.spawn.x, L.spawn.z, L.spawn.yaw); else player.place(save.x, save.z, save.yaw);
      G.walked = 99;
    } else player.place(L.spawn.x, L.spawn.z, L.spawn.yaw);
    explore.load(G);
    if (!invUI) invUI = createInventoryUI({ inv: G.inv, icons, survival: G.surv, actions: invActions });
    else invUI.setInventory(G.inv, G.surv);
    hud(true);
    G.mode = 'play';
    saveNow();
  }

  // ---------- the action button: what is in reach ----------
  function freshWaterNear() {
    // standing at (or in) the lake, with water just ahead
    if (Math.hypot(player.x - LAKE.x, player.z - LAKE.z) > LAKE.r * 1.5) return null;
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    for (const d of [0, 0.8, 1.5]) {
      const x = player.x + fx * d, z = player.z + fz * d;
      if (island.inLake(x, z) && LAKE.level - island.heightAt(x, z) > 0.05) return { kind: 'water', x, z, y: LAKE.level, d: 1 };
    }
    return null;
  }
  function seaWaterNear() {
    if (G.surv.thirst > 70) return null;
    const depth = SEA - island.heightAt(player.x, player.z);
    return !island.inLake(player.x, player.z) && depth > 0.05 && depth < 1 ? { kind: 'sea', x: player.x, z: player.z, y: SEA, d: 1.2 } : null;
  }
  // first person (1.6.2): what you aim at with the crosshair wins. Things more than about 34 degrees to the side of
  // where you look cannot be used; the closer to the middle, the better. Third person: the nearest thing, as before.
  const AIM = 0.6;
  function aimCost(x, z) {
    if (!env.rig || env.rig.view !== 'first') return 0;
    let a = Math.atan2(x - player.x, z - player.z) - env.rig.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
    return Math.abs(a) > AIM ? Infinity : Math.abs(a) * 1.6;
  }
  explore.setAim(aimCost);
  function findTarget() {
    let best = null, bd = 1e9;
    for (const it of data.items) {
      if (isTaken(it.id)) continue;
      const d = Math.hypot(it.x - player.x, it.z - player.z), reach = it.type === 'note' ? 2.4 : 1.9, k = d + aimCost(it.x, it.z);
      if (d < reach && k < bd) { bd = k; best = { kind: 'item', it, d }; }
    }
    // gatherable plants: a quick box check first (there are over a thousand of them)
    for (const s of data.sources) {
      if (Math.abs(s.x - player.x) > 3 || Math.abs(s.z - player.z) > 3 || isTaken(s.id)) continue;
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      const k = d + 0.3 + aimCost(s.x, s.z);
      if (d < s.reach && k < bd) { bd = k; best = { kind: 'source', s, d }; }
    }
    const w = freshWaterNear() || seaWaterNear();
    if (w && (!best || w.d < bd)) { best = w; bd = w.d; }
    const c = camp.target(G);
    if (c && c.b) { const k = c.d + (c.d < 1.6 ? 0 : aimCost(c.b.x, c.b.z));   // right beside or inside a building: no need to aim
      if (k < bd) { best = c; bd = k; } } else if (c && (!best || c.d < bd)) { best = c; bd = c.d; }
    const e = explore.target(G);
    if (e && (!best || e.d < bd)) { best = e; bd = e.d; }
    // a crab within reach (stage 5)
    const spear = G.inv.equip.tool === 'spear';
    const cr = env.wildlife && env.wildlife.nearestCrab(player.x, player.z, spear ? 3 : undefined);
    if (cr && cr.d + aimCost(cr.c.x, cr.c.z) < bd) { best = { kind: 'crab', c: cr.c, d: cr.d }; bd = cr.d + aimCost(cr.c.x, cr.c.z); }
    // with the spear in hand: fish in the shallows just ahead (stage 6)
    if (spear && !best) {
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      for (const d of [1, 1.6, 2.2]) { const x = player.x + fx * d, z = player.z + fz * d, dep = island.waterDepthAt(x, z); if (dep > 0.25 && dep < 1.6) { best = { kind: 'spearfish', x, z, y: island.waterLevelAt(x, z), d }; break; } }
    }
    // danger: with the spear, a boar or a snake in reach comes first (it matters most)
    const dz = env.danger;
    if (dz && spear) {
      const bo = dz.nearestBoar(player.x, player.z);
      if (bo && aimCost(bo.b.x, bo.b.z) < Infinity) return { kind: 'boar', b: bo.b, d: bo.d };
      const sn = dz.nearestSnake(player.x, player.z, isNight(G.hour));
      if (sn && aimCost(sn.s.x, sn.s.z) < Infinity) return { kind: 'snake', s: sn.s, d: sn.d };
    }
    // the bag you left where you passed out (hard)
    if (G.dropped) { const d = Math.hypot(G.dropped.x - player.x, G.dropped.z - player.z), k = d + aimCost(G.dropped.x, G.dropped.z); if (d < 2 && k < bd) best = { kind: 'dropped', d }; }
    return best;
  }
  const label = t => t.kind === 'item' ? ITEMS[t.it.type].verb + ' ' + ITEMS[t.it.type].name.toLowerCase()
    : t.kind === 'source' ? SOURCE[t.s.kind].label + (SOURCE[t.s.kind].needs && G.inv.equip.tool !== SOURCE[t.s.kind].needs ? ' (needs ' + (SOURCE[t.s.kind].needs === 'axe' ? 'an axe' : 'a stick') + ' in hand)' : '')
    : t.kind === 'water' ? (bagCount(G.inv, 'flask') ? 'Drink and fill your flasks' : 'Drink fresh water')
    : t.kind === 'sea' ? 'Taste the seawater' : t.kind === 'place' ? explore.label(t, G) : t.kind === 'crab' ? (G.inv.equip.tool === 'spear' ? 'Spear the crab' : 'Catch the crab') : t.kind === 'spearfish' ? 'Spear a fish' : t.kind === 'boar' ? 'Strike the boar' : t.kind === 'snake' ? 'Kill the snake' : t.kind === 'dropped' ? 'Pick up your lost bag' : camp.label(t, G);
  // same thing as last frame? (places: the same stone / door / crate, so the hint updates when you walk from one to the next)
  const key = t => t.it || t.s || t.b || t.c || (t.kind === 'place' ? t.what + ':' + (t.id || '') : t.kind);   // spearfish: one target kind
  const sameTarget = (a, b) => (!a && !b) || (a && b && a.kind === b.kind && key(a) === key(b));

  function act(t) {
    if (t.kind === 'item') {
      const it = t.it;
      if (it.type === 'note') {
        take(it.id, -1); G.notes.add(it.id); audio.page(); G.mode = 'reading'; input.setEnabled(false); ui.read(JOURNAL[it.id]);
        checkObjective(); hud(); saveNow();   // the shipwreck objective is done, and the JOURNAL button appears at once
        return;
      }
      if (!canAdd(G.inv, it.type)) { ui.toast('Your bag is full'); audio.warn(); return; }
      add(G.inv, it.type, 1); take(it.id, ITEM_REGROW); G.stats.picked++;
      audio.pickup(); fx.emit('sparkle', it.x, it.y + 0.2, it.z); ui.toast('+1 ' + ITEMS[it.type].name); bagPop();
    } else if (t.kind === 'source') {
      const s = t.s, def = SOURCE[s.kind];
      if (def.needs && G.inv.equip.tool !== def.needs) {
        const name = ITEMS[def.needs].name.toLowerCase();
        ui.toast(count(G.inv, def.needs) ? 'Put the ' + name + ' in your hand first (bag → tap it → EQUIP)'
          : def.needs === 'axe' ? 'You need an axe to chop trees. Craft one: bag → CRAFT' : 'You need a long stick to reach the coconuts. Look under the jungle trees.');
        audio.warn(); return;
      }
      let n = def.amount[0] + Math.floor(Math.random() * (def.amount[1] - def.amount[0] + 1));
      if (s.kind === 'fern' && G.inv.equip.tool === 'knife') n *= 2;   // the stone knife cuts more fiber
      if (!canAdd(G.inv, def.gives, n)) { ui.toast('Your bag is full'); audio.warn(); return; }
      add(G.inv, def.gives, n);
      const extra = def.also ? Object.entries(def.also).map(([k, v]) => add(G.inv, k, v) === 0 ? ' · +' + v + ' ' + ITEMS[k].name : '').join('') : '';
      take(s.id, def.regrow);
      const fy = s.kind === 'palm' ? s.y + 7 : s.kind === 'tree' ? s.y + 1.2 : s.y + 0.8;
      fx.emit(def.fx, s.x, fy, s.z);
      if (s.kind === 'palm') { audio.knock(); fx.emit('dust', player.x, player.y, player.z); } else if (s.kind === 'tree') audio.knock(); else audio.rustle();
      ui.toast('+' + n + ' ' + ITEMS[def.gives].name + extra); bagPop();
    } else if (t.kind === 'water') {
      G.surv.drink(); G.stats.drank++;
      audio.gulp(); fx.emit('splash', t.x, t.y + 0.1, t.z);
      const empty = bagCount(G.inv, 'flask');
      if (empty) { remove(G.inv, 'flask', empty); add(G.inv, 'waterflask', empty); }
      ui.toast((G.surv.thirst >= 99 ? 'Fresh water. You are no longer thirsty.' : 'Fresh water! Thirst +25') + (empty ? ' · ' + empty + ' flask' + (empty > 1 ? 's' : '') + ' filled' : ''));
    } else if (t.kind === 'fish') {
      camp.cast(t); return;
    } else if (t.kind === 'build') {
      camp.use(t, G, () => { checkObjective(); hud(true); return saveNow(); }); hud(); return;
    } else if (t.kind === 'crab') {
      // the crab may have run off while you bent down
      if (t.c.caught || Math.hypot(t.c.x - player.x, t.c.z - player.z) > (G.inv.equip.tool === 'spear' ? 3.6 : 2.3)) { ui.toast('Too slow! The crab got away'); audio.splash(); return; }
      if (!canAdd(G.inv, 'crab')) { ui.toast('Your bag is full'); audio.warn(); return; }
      env.wildlife.catchCrab(t.c, G.played); add(G.inv, 'crab', 1); G.stats.crabs = (G.stats.crabs || 0) + 1;
      audio.pickup(); ui.toast('+1 Crab: roast it on a campfire'); bagPop();
    } else if (t.kind === 'spearfish') {
      fx.emit('splash', t.x, t.y + 0.05, t.z); audio.splash();
      if (Math.random() < 0.4) {
        if (!canAdd(G.inv, 'rawfish')) { ui.toast('Your bag is full'); return; }
        add(G.inv, 'rawfish', 1); G.stats.fish = (G.stats.fish || 0) + 1; audio.pickup(); ui.toast('+1 Raw fish, speared!'); bagPop();
      } else ui.toast('Missed! The fish dart away. Try again.');
    } else if (t.kind === 'boar') {
      const b = t.b;
      if (b.dead || Math.hypot(b.x - player.x, b.z - player.z) > BOAR.reach + 0.8) { ui.toast('Missed! Wait for it to come closer'); audio.warn(); return; }
      const r = env.danger.hitBoar(b, player, G.played);
      audio.squeal(); fx.emit('dust', b.x, island.heightAt(b.x, b.z) + 0.5, b.z);
      if (r === 'hurt') ui.toast('Hit! The boar runs off squealing. One more strike…');
      else {
        G.stats.boars = (G.stats.boars || 0) + 1;
        const lost = add(G.inv, 'rawmeat', 2) + add(G.inv, 'hide', 1);
        ui.toast('You hunted a wild boar! +2 Raw boar meat, +1 Boar hide' + (lost ? ' (your bag is full: some was left behind)' : '') + '. Roast the meat on a campfire.', true); bagPop();
      }
    } else if (t.kind === 'snake') {
      env.danger.killSnake(t.s, G.played); G.stats.snakes = (G.stats.snakes || 0) + 1;
      audio.knock(); ui.toast('The snake is dead. The jungle is a little safer tonight.');
    } else if (t.kind === 'dropped') {
      const d = G.dropped; let left = 0;
      d.inv.slots.forEach((sl, i) => { if (!sl) return; const r = add(G.inv, sl.id, sl.n); d.inv.slots[i] = r ? { id: sl.id, n: r } : null; left += r; });
      if (!left) { G.dropped = null; env.danger.setDropped(null); }
      audio.pickup(); bagPop(); ui.toast(left ? 'Your bag is full: some things are still in the lost bag' : 'You got your things back!');
    } else if (t.kind === 'place') {
      if (!explore.use(t, G)) return;
    } else if (t.kind === 'sea') {
      G.surv.thirst = Math.max(0, G.surv.thirst - 4);
      audio.warn(); fx.emit('splash', t.x, t.y + 0.1, t.z);
      ui.toast('Salty! Seawater only makes you thirstier.');
    }
    checkObjective(); hud(); saveNow();
  }

  // ---------- the bag ----------
  const invActions = {
    click: () => audio.click(),
    message: m => ui.toast(m),
    changed: why => { if (why === 'equip') ui.toast(ITEMS[G.inv.equip.tool].name + ' in hand'); hud(); checkObjective(); },
    crafted: () => G.crafted,
    tasks: () => QUESTS.map(q => { const [have, need] = progress(q, questState()); return { name: q.name, desc: q.desc, have, need, done: G.quests.includes(q.id), reward: Object.entries(q.reward).map(([k, n]) => n + ' ' + ITEMS[k].name.toLowerCase()).join(', ') }; }),
    craftStart: () => audio.craft(),
    craftDone(r) {
      if (!craft(G.inv, r, G.crafted)) { ui.toast('Could not craft: something is missing'); return; }
      audio.pickup(); ui.toast('Crafted: ' + ITEMS[r.makes].name + (ITEMS[r.makes].builds ? ' (PLACE it from your bag)' : ITEMS[r.makes].equip ? ' (EQUIP it to use it)' : ''));
      hud(); checkObjective(); saveNow();
    },
    use(index) {
      const slot = G.inv.slots[index]; if (!slot) return false;
      const def = ITEMS[slot.id];
      if (def.builds) { closeBag(); camp.startPlace(slot.id); G.mode = 'build'; input.setEnabled(true); return true; }
      if (!def.food) return false;
      if (def.needs && !def.needs.some(n => count(G.inv, n))) { ui.toast('Too hard to open: you need a stone or a stone knife'); audio.warn(); return false; }
      remove(G.inv, slot.id, 1);
      if (def.after) add(G.inv, def.after, 1);   // a drunk flask comes back empty
      G.surv.eat(slot.id);
      if (def.food.hunger > 0) G.stats.ate++; else G.stats.drank++;
      if (def.needs) audio.crack();
      if (slot.id === 'waterflask') audio.gulp(); else audio.eat();
      ui.toast(def.name + ': food +' + def.food.hunger + ', water +' + def.food.thirst + (def.food.harm ? ' · your stomach hurts (cook fish first!)' : ''));
      if (def.food.harm) flashHurt();
      hud(); checkObjective(); saveNow();
      return true;
    }
  };
  function openMap() {
    if (G.mode !== 'play') return;
    G.mode = 'map'; input.setEnabled(false); ui.prompt(null); G.near = null;
    map.draw(G, player, camp.respawn(), L.wreck); ui.show('map');
  }
  function closeMap() { if (G.mode !== 'map') return; ui.hide('map'); G.mode = 'play'; input.setEnabled(true); }
  function openBag() { if (G.mode !== 'play') return; G.mode = 'bag'; input.setEnabled(false); invUI.open(); }
  function closeBag() { if (G.mode !== 'bag' || invUI.crafting) return; invUI.close(); G.mode = 'play'; input.setEnabled(true); hud(true); }

  // ---------- passing out ----------
  function collapse() {
    // passing out also drops a building preview, a half-done action and resting
    camp.endPlace(); G.pending = null; G.resting = false;
    G.mode = 'collapsed'; input.setEnabled(false); G.stats.collapses++;
    ui.closePanels(); $('collapse').hidden = false; audio.hurt();
    // hard: your bag stays where you fell (washed up on the beach if you were swimming, at the stairs if underground)
    const dropping = diff(G.difficulty).dropBag && G.inv.slots.some(Boolean);
    if (dropping) {
      const at = player.mode === 'swim' ? { x: L.spawn.x + 2, z: L.spawn.z } : UNDER.on ? { x: STAIRS.top.x + 2, z: STAIRS.top.z } : { x: player.x, z: player.z };
      const inv = G.dropped ? G.dropped.inv : createInventory(null, DROP_SLOTS);
      G.inv.slots.forEach((sl, i) => { if (sl) { add(inv, sl.id, sl.n); G.inv.slots[i] = null; } });
      G.dropped = { x: at.x, z: at.z, inv }; env.danger && env.danger.setDropped(G.dropped);
    }
    setTimeout(() => {
      G.surv.reset(AFTER_COLLAPSE);
      camp.stopFishing();
      const home = camp.respawn() || L.spawn;   // your bed or shelter, else the beach
      player.place(home.x, home.z, home.yaw);
      env.rig.yaw = player.yaw; env.rig.first = true;
      $('collapse').hidden = true; G.mode = 'play'; input.setEnabled(true); hud(true); saveNow();
    }, 3200);
    $('collapseWhere').textContent = (camp.respawn() ? 'You wake up at your camp. ' : 'You wake up on the beach. ') + (dropping ? 'Your bag is lost where you fell: go back for it (it shows on the map).' : 'Your bag is still with you.');
  }
  const WARN = {
    hunger: { 30: 'You are getting hungry', 10: 'You are starving! Eat something (open your bag)' },
    thirst: { 30: 'You are thirsty', 10: 'You are parched! Find fresh water' },
    energy: { 30: 'You are tired. Walk, or sit down to rest', 10: 'Exhausted! Sit down to rest' }
  };

  // ---------- every frame while playing ----------
  function update(dt, inp, rig, time) {
    if (G.mode === 'build') {
      if (inp.pause) { camp.endPlace(); G.mode = 'play'; ui.toast('Building cancelled: the kit is still in your bag'); }
      else {
        // rotate and place can both arrive in the same frame on a slow device: do both, in that order
        if (inp.rotate) camp.rotate(Math.PI / 4);
        if (inp.interact && camp.confirmPlace(G)) { G.mode = 'play'; checkObjective(); hud(true); saveNow(); }
      }
      inp = { ...inp, interact: false, rest: false, bag: false };
    }
    if (inp.bag && G.mode === 'play') { openBag(); return; }
    // rest: sit down (R / REST); moving or jumping stands up again
    const moving = Math.hypot(inp.move.x, inp.move.y) > 0.2;
    if (inp.rest && player.mode === 'ground' && player.grounded) { G.resting = !G.resting; if (G.resting) ui.toast('Resting… energy comes back faster'); hud(); }
    if (G.resting && (moving || inp.jump || player.mode !== 'ground')) { G.resting = false; hud(); }

    const canRun = G.surv.canRun();
    const before = { x: player.x, z: player.z };
    player.update(dt, { x: G.resting ? 0 : inp.move.x, y: G.resting ? 0 : inp.move.y, run: inp.run && canRun, crouch: inp.crouch, jump: inp.jump && !G.resting }, rig.yaw);
    G.walked += Math.hypot(player.x - before.x, player.z - before.z);
    G.played += dt;
    ({ hour: G.hour, day: G.day } = advanceClock(G.hour, G.day, dt));
    let jumped = false;
    for (const ev of player.events) {
      if (ev === 'step') audio.step(island.surfaceName(player.x, player.z));
      else if (ev === 'jump') { audio.jump(); jumped = true; }
      else if (ev === 'land') {
        const v = player.landSpeed || 0;
        audio.land(Math.min(1, v / 14)); hero.landed(Math.min(1, v / 12));
        if (v > 9) fx.emit('dust', player.x, player.y, player.z);
        if (G.surv.fall(v) > 0) { hero.hurt(); flashHurt(); audio.hurt(); ui.toast('Ouch! That was a long fall'); }
      } else if (ev === 'splash') audio.splash();   // the splash itself is drawn by world/water-fx.js
      else if (ev === 'edge' && G.edgeTimer <= 0) { ui.toast('A strong current pulls you back to the island'); G.edgeTimer = 4; }
    }
    G.edgeTimer -= dt;
    if (player.mode === 'swim' && player.speed > 0.5) { G.swimTimer -= dt; if (G.swimTimer <= 0) { audio.swimStroke(); G.swimTimer = 0.95; } }
    if (inp.run && !canRun && moving && player.mode === 'ground') hint('norun', 'Too tired to run. Rest to get energy back', 12);

    // needs
    G.surv.update(dt, { running: inp.run && canRun && player.mode === 'ground', moving: player.speed > 0.5, swimming: player.mode === 'swim', swimFast: inp.run, resting: G.resting, cozy: G.resting && !!G.cozy, jumped });
    camp.update(dt, time, G, inp, env.camera.position);
    if (G.mode !== 'play' && G.mode !== 'build') return;   // sleeping, chest open...
    for (const e of G.surv.events) {
      if (e.type === 'warn') { ui.toast(WARN[e.need][e.level]); audio.warn(); }
      else if (e.type === 'hurt' && e.cause === 'needs') flashHurt();
      else if (e.type === 'collapse') { collapse(); return; }
    }

    // fishing takes over the action button while the line is out
    if (camp.updateFishing(dt, inp, G, time)) { if (G.near) { G.near = null; ui.prompt(null); } inp = { ...inp, interact: false }; }
    // the action button
    let target = null;
    if (!G.pending && player.mode !== 'swim' && !G.resting && G.mode === 'play' && !camp.fishing && !camp.cooking) target = findTarget();
    // the prompt also refreshes when its words change at the same spot (the garden growing, fish left to cook; fixed in 1.7)
    const words = target ? label(target) : null;
    if (!sameTarget(target, G.near) || words !== G.nearWords) { G.near = target; G.nearWords = words; ui.prompt(words, input.touch); input.showAct(!!target); }
    if (inp.interact && target) {
      const low = target.kind === 'water' || target.kind === 'sea' || (target.kind === 'source' && SOURCE[target.s.kind].kneel);
      const chop = target.kind === 'source' && SOURCE[target.s.kind].chop && G.inv.equip.tool === 'axe';
      if (target.kind === 'boar' || target.kind === 'snake') hero.chop(0.6);
      else if (chop) { hero.chop(1.3); audio.knock(); } else if (low) hero.kneel(target.kind === 'water' ? 1.4 : 0.9); else if (target.kind !== 'build' && target.kind !== 'fish') hero.reach();
      G.pending = { t: target, wait: chop ? 1.25 : low ? 0.55 : target.kind === 'build' || target.kind === 'fish' ? 0.05 : target.kind === 'crab' || target.kind === 'boar' || target.kind === 'snake' ? 0.12 : target.kind === 'spearfish' ? 0.45 : 0.32 };
      ui.prompt(null); input.showAct(false); G.near = null;
    }
    if (G.pending) { G.pending.wait -= dt; if (G.pending.wait <= 0) { const t = G.pending.t; G.pending = null; act(t); } }

    updateDanger(dt, time);
    if (G.mode !== 'play') return;   // the animals can knock you out
    if (explore.update(dt, G).length) { checkObjective(); saveNow(); }
    // rain fills empty coconut flasks: one every 40 seconds of real rain
    const w = env.atmos && env.atmos.state.weather;
    if (w && w.rain > 0.4 && bagCount(G.inv, 'flask') > 0) {
      G.rainT += dt;
      if (G.rainT > 40) { G.rainT = 0; remove(G.inv, 'flask', 1); add(G.inv, 'waterflask', 1); ui.toast('The rain filled a coconut flask'); bagPop(); hud(); }
    }
    G.questT += dt; if (G.questT > 1) { G.questT = 0; checkQuests(); }
    if (G.objective === 0) checkObjective();
    G.regrowTimer += dt; if (G.regrowTimer > 1) { G.regrowTimer = 0; regrow(); }
    G.hudTimer += dt; if (G.hudTimer > 0.2) { G.hudTimer = 0; hud(); }
    G.saveTimer += dt; if (G.saveTimer > 20) { G.saveTimer = 0; saveNow(); }
  }
  // ---------- danger: boars, snakes, the shark ----------
  function updateDanger(dt, time) {
    const dz = env.danger; if (!dz) return;
    const torch = G.inv.equip.tool === 'torch', night = isNight(G.hour), d = diff(G.difficulty);
    const safe = camp.built.filter(b => b.type === 'campfire' || b.type === 'hut' || b.type === 'shelter');
    const evs = dz.update(dt, time, { player, torch, night, safe, played: G.played, d, under: UNDER.on, active: G.mode === 'play' });
    const vest = bagCount(G.inv, 'vest') > 0;
    const hurt = (base, why) => {
      G.surv.damage(animalDamage(base, d, vest), why); G.stats.bites = (G.stats.bites || 0) + 1;
      hero.hurt(); flashHurt(); audio.hurt(); G.resting = false;
    };
    for (const e of evs) {
      if (e.who === 'boar' && e.what === 'grunt') {
        audio.grunt();
        hint('boar', G.inv.equip.tool === 'spear' ? 'A wild boar is about to charge! Strike it with the spear (E) as it comes' : 'A wild boar is about to charge! Run, or hold a spear or a torch', 25);
      } else if (e.who === 'boar' && e.what === 'hit') {
        hurt(BOAR.damage, 'boar'); audio.grunt();
        // knocked back, away from the boar
        const a = Math.atan2(player.x - e.b.x, player.z - e.b.z); player.vx = Math.sin(a) * 7; player.vz = Math.cos(a) * 7;
        ui.toast('The boar slams into you! ' + (vest ? '(the hide vest took some of it)' : ''));
      } else if (e.who === 'boar' && e.what === 'flee') hint('boarflee', 'The boar backs away from you', 30);
      else if (e.who === 'snake' && e.what === 'hiss') { audio.hiss(); hint('hiss', 'Something hisses in the grass… a snake! Step back (a torch scares snakes)', 20); }
      else if (e.who === 'snake' && e.what === 'bite') {
        hurt(SNAKE.damage, 'snake'); audio.hiss();
        G.surv.poison = Math.max(G.surv.poison, SNAKE.poison * d.hurt);
        ui.toast('Snake bite! You are poisoned: your health drops for a while. Carry a torch at night.', true);
      } else if (e.who === 'snake' && e.what === 'flee') hint('snakeflee', 'A snake slithers away from your torch', 30);
      else if (e.who === 'shark' && e.what === 'fin') { audio.danger(); ui.toast('A shark fin! Swim back to the shallows, fast!', true); }
      else if (e.who === 'shark' && e.what === 'bite') { hurt(SHARK.damage, 'shark'); audio.splash(); fx.emit('splash', player.x, player.y + 0.3, player.z); ui.toast('The shark bites! Get out of the deep water!', true); }
      else if (e.who === 'shark' && e.what === 'gone') hint('sharkgone', 'The fin sinks out of sight', 20);
    }
    for (const e of G.surv.events) if (e.type === 'cured') ui.toast('The poison has worn off');
    $('barHealth').parentElement.parentElement.classList.toggle('poison', G.surv.poison > 0);
    if (G.surv.health <= 0 && G.mode === 'play') collapse();
  }
  function hint(key, text, every) { const t = performance.now() / 1000; if ((G.hintTimer[key] || -1e9) + every < t) { G.hintTimer[key] = t; ui.toast(text); } }
  function flashHurt() { const h = $('hurt'); h.classList.add('flash'); setTimeout(() => h.classList.remove('flash'), 120); }

  // bag button and closing keys
  $('btnBag').addEventListener('click', () => openBag());
  $('btnMap').addEventListener('click', () => openMap());
  $('btnMapClose').addEventListener('click', () => closeMap());
  $('btnInvClose').addEventListener('click', () => closeBag());
  addEventListener('keydown', e => {
    if (G.mode === 'bag' && ['KeyI', 'Tab', 'Escape'].includes(e.code)) { e.preventDefault(); closeBag(); }
    else if (G.mode === 'map' && ['KeyM', 'Escape'].includes(e.code)) { e.preventDefault(); closeMap(); }
    else if (G.mode === 'play' && e.code === 'KeyM' && !e.repeat) { e.preventDefault(); openMap(); }
    else if (G.mode === 'chest' && ['Escape', 'KeyE', 'KeyI'].includes(e.code)) { e.preventDefault(); camp.closeChest(G); hud(true); }
  });
  // building bar buttons (touch and mouse)
  $('btnBuildRot').addEventListener('click', () => camp.rotate(Math.PI / 4));
  $('btnBuildOk').addEventListener('click', () => { if (G.mode === 'build' && camp.confirmPlace(G)) { G.mode = 'play'; checkObjective(); hud(true); saveNow(); } });
  $('btnBuildCancel').addEventListener('click', () => { if (G.mode === 'build') { camp.endPlace(); G.mode = 'play'; ui.toast('Building cancelled: the kit is still in your bag'); } });
  // chest
  $('chest').addEventListener('click', e => { if (e.target.closest('.slot')) camp.chestClick(e, G); });
  $('btnChestClose').addEventListener('click', () => { camp.closeChest(G); hud(true); saveNow(); });

  /** hours since this game began (the weather follows it) */
  const gameHours = () => (G.day - 1) * 24 + G.hour - START_HOUR;
  return { G, diff: () => diff(G.difficulty), gameHours, questState, checkQuests, questCount: QUESTS.length, isNight: () => isNight(G.hour), start, update, saveNow, hud, openBag, closeBag, openMap, closeMap, objState, act, findTarget, camp, explore };
}
