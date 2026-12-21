// LOST ISLAND: danger and hunting. Wild boars in the jungle, snakes at night, sharks in the deep sea, and the three
// difficulty levels. No graphics here, so it is tested in Node.
//
// - Boars wander the jungle. Come too close and one grunts, then charges. Strike it with the spear (action button)
//   as it comes: two hits and it is yours (raw meat and a hide). It hits you if you are too slow, then backs off.
//   A torch in your hand scares them away, and they never come near your camp (fire, shelter or hut).
// - Snakes hide in the jungle at night. One hisses when you come near (a warning), and bites if you walk right up
//   to it: the bite hurts and poisons you for a while. A torch makes them slither off; the spear kills them.
// - Sharks: swim out into deep sea water and a fin starts to circle. Stay out there and it bites. Get back to the
//   shallows and it leaves.
import { rng } from './noise.js';

export const DIFFICULTY = {
  easy: { name: 'Easy', needs: 0.6, hurt: 0.5, notice: 0.7, dropBag: false, desc: 'Hunger and thirst go down slowly. Animals hurt less and notice you later.' },
  normal: { name: 'Normal', needs: 1, hurt: 1, notice: 1, dropBag: false, desc: 'The island as it was meant to be played.' },
  hard: { name: 'Hard', needs: 1.4, hurt: 1.5, notice: 1.25, dropBag: true, desc: 'Faster hunger and thirst, fiercer animals. Pass out and your bag stays where you fell: go back for it.' }
};
export const DIFF_IDS = Object.keys(DIFFICULTY);
export const diff = id => DIFFICULTY[id] || DIFFICULTY.normal;

export const BOAR = { count: 7, notice: 10, alert: 0.9, walk: 0.9, charge: 6.2, chargeFor: 3.2, hit: 1.5, damage: 14, hp: 2, reach: 3.2, cooldown: 4, regrow: 360, safe: 14, home: 22 };
export const SNAKE = { count: 9, warn: 4.5, bite: 1.3, damage: 9, poison: 25, reach: 2.6, regrow: 600 };
export const SHARK = { depth: 2.4, warn: 5, bite: 13, damage: 22, leave: 12 };
export const POISON_RATE = 0.5;   // health per second while poisoned

/** Boars live in the jungle (grass or dirt, inland, not steep), away from the start beach. */
export function boarSpots(island, avoid = [], count = BOAR.count) {
  const r = rng(island.seed * 313 + 17), out = [];
  for (let k = 0; k < 30000 && out.length < count; k++) {
    const a = r() * Math.PI * 2, d = 30 + r() * 120, x = Math.cos(a) * d, z = Math.sin(a) * d, h = island.heightAt(x, z);
    if (h < 3 || h > 28 || island.slopeAt(x, z) > 0.35 || island.waterDepthAt(x, z) > 0) continue;
    const s = island.surfaceName(x, z); if (s !== 'grass' && s !== 'dirt') continue;
    if (avoid.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || 30))) continue;
    if (out.some(b => Math.hypot(b.x - x, b.z - z) < 25)) continue;
    out.push({ id: 'boar-' + out.length, x, z, home: { x, z }, yaw: r() * 6.28, state: 'idle', t: r() * 3, speed: 0, hp: BOAR.hp, dead: false, back: 0, cool: 0 });
  }
  return out;
}
/** Snakes hide in the jungle too (only out at night). */
export function snakeSpots(island, avoid = [], count = SNAKE.count) {
  const r = rng(island.seed * 577 + 3), out = [];
  for (let k = 0; k < 30000 && out.length < count; k++) {
    const a = r() * Math.PI * 2, d = 25 + r() * 130, x = Math.cos(a) * d, z = Math.sin(a) * d, h = island.heightAt(x, z);
    if (h < 2.5 || h > 30 || island.slopeAt(x, z) > 0.4 || island.waterDepthAt(x, z) > 0) continue;
    if (island.surfaceName(x, z) !== 'grass') continue;
    if (avoid.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || 30))) continue;
    if (out.some(b => Math.hypot(b.x - x, b.z - z) < 18)) continue;
    out.push({ id: 'snake-' + out.length, x, z, home: { x, z }, yaw: r() * 6.28, dead: false, back: 0, warned: false, gone: 0 });
  }
  return out;
}

const near = (list, x, z, d) => list.some(p => Math.hypot(p.x - x, p.z - z) < d);

/**
 * Moves one boar. ctx = { player: {x, z, mode}, torch, safe: [{x, z}], dt, island, d: DIFFICULTY entry, random }.
 * Returns an event: 'grunt' (noticed you), 'hit' (it hit you), 'flee' or null.
 */
export function updateBoar(b, ctx) {
  const { player, dt, island, d = DIFFICULTY.normal, random = Math.random } = ctx;
  if (b.dead) return null;
  const dx = player.x - b.x, dz = player.z - b.z, dist = Math.hypot(dx, dz);
  const toPlayer = Math.atan2(dx, dz);
  const playerSafe = player.mode !== 'ground' || near(ctx.safe || [], player.x, player.z, BOAR.safe);
  let ev = null;
  b.cool = Math.max(0, b.cool - dt);
  b.t -= dt;
  if (b.state === 'idle' || b.state === 'walk') {
    if (dist < BOAR.notice * d.notice && b.cool <= 0 && !playerSafe) {
      if (ctx.torch) { b.state = 'flee'; b.t = 2.5; b.dir = toPlayer + Math.PI; ev = 'flee'; }
      else { b.state = 'alert'; b.t = BOAR.alert; b.dir = toPlayer; ev = 'grunt'; }
    } else if (b.t <= 0) {
      if (b.state === 'idle') { b.state = 'walk'; b.t = 1.5 + random() * 3; b.dir = random() * Math.PI * 2; }
      else { b.state = 'idle'; b.t = 2 + random() * 4; }
    }
    if (b.state === 'walk' && Math.hypot(b.x - b.home.x, b.z - b.home.z) > BOAR.home) b.dir = Math.atan2(b.home.x - b.x, b.home.z - b.z);
  } else if (b.state === 'alert') {
    b.dir = toPlayer;   // facing you, scraping the ground
    if (ctx.torch || playerSafe) { b.state = 'flee'; b.t = 2; b.dir = toPlayer + Math.PI; ev = 'flee'; }
    else if (b.t <= 0) { b.state = 'charge'; b.t = BOAR.chargeFor; }
  } else if (b.state === 'charge') {
    // it locks on, turning only a little: you can sidestep it
    let turn = toPlayer - b.dir; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    b.dir += Math.max(-1, Math.min(1, turn)) * dt * 1.6;
    if (dist < BOAR.hit) { ev = 'hit'; b.state = 'flee'; b.t = 2.5; b.dir = toPlayer + Math.PI; b.cool = BOAR.cooldown; }
    else if (b.t <= 0 || playerSafe || ctx.torch) { b.state = 'idle'; b.t = 1.5; b.cool = BOAR.cooldown; }
  } else if (b.state === 'flee') {
    if (b.t <= 0) { b.state = 'idle'; b.t = 2; }
  }
  const target = b.state === 'charge' ? BOAR.charge * (0.85 + 0.15 * d.notice) : b.state === 'flee' ? 4.5 : b.state === 'walk' ? BOAR.walk : 0;
  b.speed += (target - b.speed) * Math.min(1, dt * (b.state === 'charge' ? 4 : 6));
  if (b.speed > 0.01) {
    const nx = b.x + Math.sin(b.dir) * b.speed * dt, nz = b.z + Math.cos(b.dir) * b.speed * dt;
    const h = island.heightAt(nx, nz);
    // boars stay on land, out of water and off the beach, and never into a camp
    if (h > 2 && island.waterDepthAt(nx, nz) <= 0 && !near(ctx.safe || [], nx, nz, BOAR.safe - 3)) { b.x = nx; b.z = nz; }
    else if (b.state === 'charge') { b.state = 'idle'; b.t = 1.5; b.cool = BOAR.cooldown; }
    else b.dir += Math.PI * (0.5 + random());
  }
  let turn = b.dir - b.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  b.yaw += turn * Math.min(1, dt * (b.state === 'charge' ? 4 : 5));
  return ev;
}
/** A spear strike on a boar. Returns 'hurt' or 'dead'. */
export function hitBoar(b, player) {
  b.hp -= 1;
  if (b.hp <= 0) { b.dead = true; b.state = 'dead'; b.speed = 0; return 'dead'; }
  b.state = 'flee'; b.t = 3; b.dir = Math.atan2(b.x - player.x, b.z - player.z); b.cool = BOAR.cooldown * 1.5;
  return 'hurt';
}
/** Boars and snakes come back after a while (played = seconds of play). */
export function respawnAnimals(list, played, hp) {
  for (const a of list) if (a.dead && played >= a.back) { Object.assign(a, { dead: false, x: a.home.x, z: a.home.z, state: 'idle', t: 2, speed: 0, warned: false, cool: 0 }); if (hp) a.hp = hp; }
}

/**
 * One snake. ctx = { player: {x, z, mode, crouching}, torch, night (bool), safe, dt }.
 * Returns 'hiss' (warning), 'bite', 'flee' or null.
 */
export function updateSnake(s, ctx) {
  if (s.dead) return null;
  s.gone = Math.max(0, s.gone - ctx.dt);
  if (!ctx.night || s.gone > 0) return null;
  const { player } = ctx, dist = Math.hypot(player.x - s.x, player.z - s.z);
  if (dist > SNAKE.warn) { if (dist > SNAKE.warn + 3) s.warned = false; return null; }
  if (player.mode !== 'ground' || near(ctx.safe || [], s.x, s.z, BOAR.safe)) return null;
  s.yaw = Math.atan2(player.x - s.x, player.z - s.z);
  if (ctx.torch) { s.gone = 30; return 'flee'; }   // it slithers away from the flame and is gone for a while
  if (dist < SNAKE.bite) { s.gone = 20; s.warned = false; return 'bite'; }
  if (!s.warned) { s.warned = true; return 'hiss'; }
  return null;
}
export const snakeOut = (s, night) => !s.dead && night && s.gone <= 0;

/**
 * The shark. sh = { t, state }. ctx = { player: {x, z, mode}, depth (sea depth where you are, 0 on land or in the
 * lake), dt }. Returns 'fin' (first sight), 'bite', 'gone' or null.
 */
export function createShark() { return { t: 0, state: 'away', a: 0, r: 16, after: 0 }; }
export function updateShark(sh, ctx) {
  const deep = ctx.player.mode === 'swim' && ctx.depth > SHARK.depth;
  sh.after = Math.max(0, sh.after - ctx.dt);
  sh.a += ctx.dt * 0.8;
  if (!deep || sh.after > 0) {
    sh.t = Math.max(0, sh.t - ctx.dt * 2);
    if (sh.state !== 'away' && sh.t <= 0) { sh.state = 'away'; return 'gone'; }
    sh.r = Math.min(20, sh.r + ctx.dt * 2);
    return null;
  }
  sh.t += ctx.dt;
  sh.r = Math.max(2.5, 16 - (sh.t - SHARK.warn) * 1.4);   // circles closer and closer
  if (sh.state === 'away' && sh.t >= SHARK.warn) { sh.state = 'circling'; sh.r = 16; return 'fin'; }
  if (sh.state === 'circling' && sh.t >= SHARK.bite) { sh.state = 'circling'; sh.t = SHARK.warn; sh.after = SHARK.leave; return 'bite'; }
  return null;
}

/** Damage from an animal after difficulty and the hide vest (in the bag: a third less). */
export const animalDamage = (base, d, vest) => Math.round(base * d.hurt * (vest ? 0.65 : 1));
