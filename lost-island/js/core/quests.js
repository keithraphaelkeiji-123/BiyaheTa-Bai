// LOST ISLAND: island tasks (stage 6). Side quests you can do in any order, alongside the story. Each one shows
// how far you are, and gives a reward the moment it is done. No graphics here, so it is tested in Node.
//
// state: { fish, crabs, cooked, pouches, found (place ids), built: { type: n }, day, crafted: { recipe: n } }

export const QUESTS = [
  { id: 'fisher', name: 'Fisher', desc: 'Catch 5 fish (rod or spear)', goal: s => [s.fish, 5], reward: { cookedfish: 3 } },
  { id: 'crabber', name: 'Crab catcher', desc: 'Catch 5 crabs on the beaches', goal: s => [s.crabs, 5], reward: { rope: 3 } },
  { id: 'cook', name: 'Island cook', desc: 'Cook 8 meals on a campfire', goal: s => [s.cooked, 8], reward: { waterflask: 2 } },
  { id: 'home', name: 'Home builder', desc: 'Build a campfire, a shelter or hut, a chest and a bed', goal: s => [['campfire', 'home', 'store', 'bed'].filter(k => k === 'home' ? (s.built.shelter || 0) + (s.built.hut || 0) > 0 : k === 'store' ? (s.built.chest || 0) + (s.built.bigchest || 0) > 0 : (s.built[k] || 0) > 0).length, 4], reward: { wood: 10, rope: 2 } },
  { id: 'explorer', name: 'Explorer', desc: 'Find every place on the island', goal: s => [s.found.length, s.places], reward: { coins: 20 } },
  { id: 'treasure', name: 'Treasure hunter', desc: 'Find the 5 hidden coin pouches (look in remote corners)', goal: s => [s.pouches, 5], reward: { coins: 50 } },
  { id: 'survivor', name: 'Survivor', desc: 'Survive until day 5', goal: s => [Math.min(s.day, 5), 5], reward: { cookedcrab: 2, waterflask: 1 } },
  { id: 'hunter', name: 'Hunter', desc: 'Hunt 3 wild boars with the spear', goal: s => [s.boars || 0, 3], reward: { cookedmeat: 2, rope: 2 } },
  { id: 'gardener', name: 'Gardener', desc: 'Harvest 3 crops from your garden', goal: s => [s.harvests || 0, 3], reward: { potKit: 1 } },
  { id: 'chef', name: 'Island chef', desc: 'Cook 3 meals in the cooking pot', goal: s => [s.meals || 0, 3], reward: { coins: 25 } },
  { id: 'crafter', name: 'Master crafter', desc: 'Craft a torch, a fishing spear and a hut kit', goal: s => [['torch', 'spear', 'hut'].filter(k => (s.crafted[k] || 0) > 0).length, 3], reward: { coins: 15, rope: 2 } }
];

/** [have, need] for a quest (have never above need). */
export function progress(q, state) { const [have, need] = q.goal(state); return [Math.min(have, need), need]; }
/** Quests finished now that were not finished before. */
export const newlyDone = (state, done) => QUESTS.filter(q => !done.includes(q.id) && progress(q, state)[0] >= progress(q, state)[1]);
export const rewardText = q => Object.entries(q.reward).map(([k, n]) => n + ' × ' + k).join(', ');
