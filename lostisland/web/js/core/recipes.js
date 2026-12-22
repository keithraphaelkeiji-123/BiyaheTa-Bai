// LOST ISLAND: crafting recipes. What each costs, how long it takes, and what has to be made first.
// Plain data and functions (tested in Node). The screen is the CRAFT tab of the bag (inventory-ui.js).
import { ITEMS } from './items.js';
import { bagCount, remove, add, canAdd } from './inventory.js';

/**
 * needs: items used up. after: recipe ids that must have been crafted at least once (unlocks).
 * time: seconds of crafting. Kits (build: true) are placed in the world afterwards.
 */
export const RECIPES = [
  { id: 'knife', makes: 'knife', needs: { stone: 2, fiber: 1 }, time: 2, after: [], tip: 'Your first tool' },
  { id: 'campfire', makes: 'campfireKit', needs: { stone: 5, driftwood: 2, leaves: 2 }, time: 3, after: [] },
  { id: 'rod', makes: 'rod', needs: { stick: 2, fiber: 3 }, time: 2.5, after: ['knife'] },
  { id: 'axe', makes: 'axe', needs: { stick: 1, stone: 2, fiber: 2 }, time: 3, after: ['knife'] },
  { id: 'flask', makes: 'flask', needs: { coconut: 1, fiber: 1 }, time: 2, after: ['knife'] },
  { id: 'shelter', makes: 'shelterKit', needs: { wood: 8, leaves: 10, fiber: 4 }, time: 5, after: ['axe'] },
  { id: 'chest', makes: 'chestKit', needs: { wood: 6, fiber: 2 }, time: 4, after: ['axe'] },
  { id: 'bed', makes: 'bedKit', needs: { leaves: 8, fiber: 4, wood: 3 }, time: 3, after: ['shelter'] },
  // ---- stage 6: advanced crafting and base upgrades ----
  { id: 'rope', makes: 'rope', needs: { fiber: 3 }, time: 2, after: ['knife'], tip: 'Unlocks advanced crafting' },
  { id: 'torch', makes: 'torch', needs: { stick: 1, fiber: 1, leaves: 2 }, time: 2, after: ['rope'] },
  { id: 'spear', makes: 'spear', needs: { stick: 1, stone: 1, rope: 1 }, time: 3, after: ['rope'] },
  { id: 'hut', makes: 'hutKit', needs: { wood: 14, leaves: 12, rope: 3 }, time: 6, after: ['shelter', 'rope'], tip: 'Base upgrade' },
  { id: 'bigchest', makes: 'bigChestKit', needs: { wood: 8, rope: 1, stone: 2 }, time: 4, after: ['chest', 'rope'], tip: 'Base upgrade' },
  { id: 'garden', makes: 'gardenKit', needs: { wood: 4, fiber: 3, stone: 2 }, time: 4, after: ['axe'], tip: 'Grow food' },
  { id: 'pot', makes: 'potKit', needs: { stone: 4, wood: 2, rope: 1 }, time: 4, after: ['campfire', 'rope'], tip: 'Real meals' },
  { id: 'vest', makes: 'vest', needs: { hide: 3, rope: 2 }, time: 4, after: ['spear'], tip: 'Protection' },
  { id: 'signal', makes: 'signalKit', needs: { wood: 8, leaves: 6, rope: 2 }, time: 4, after: ['rope'] }
];
export const recipe = id => RECIPES.find(r => r.id === id);

/** Unlocked when every recipe in `after` has been crafted once. */
export const unlocked = (r, crafted) => r.after.every(a => (crafted[a] || 0) > 0);

/** What is missing: [{ id, need, have }] (empty = can craft). Only the bag counts: the tool in hand is not used up. */
export function missing(inv, r) {
  return Object.entries(r.needs).map(([id, need]) => ({ id, need, have: bagCount(inv, id) })).filter(m => m.have < m.need);
}
export function canCraft(inv, r, crafted) {
  return unlocked(r, crafted) && missing(inv, r).length === 0 && canAddAfterUse(inv, r);
}
/** The made item must fit in the bag after the ingredients are used up. */
function canAddAfterUse(inv, r) {
  const copy = { slots: inv.slots.map(s => s && { ...s }), equip: { ...inv.equip } };
  for (const [id, n] of Object.entries(r.needs)) remove(copy, id, n);
  return canAdd(copy, r.makes, 1);
}
/** Uses the ingredients and adds the result. Returns false (and changes nothing) if it is not possible. */
export function craft(inv, r, crafted) {
  if (!canCraft(inv, r, crafted)) return false;
  for (const [id, n] of Object.entries(r.needs)) remove(inv, id, n);
  add(inv, r.makes, 1);
  crafted[r.id] = (crafted[r.id] || 0) + 1;
  return true;
}
export const needsText = r => Object.entries(r.needs).map(([id, n]) => n + ' ' + ITEMS[id].name.toLowerCase()).join(', ');
