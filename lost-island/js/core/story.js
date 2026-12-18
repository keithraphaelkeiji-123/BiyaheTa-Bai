// LOST ISLAND: objectives (the guided start) and the journal pages found on the island. No graphics; tested in Node.
export { ITEMS } from './items.js';

export const JOURNAL = {
  'note-captain-1': {
    title: 'Captain\'s log, torn page',
    body: [
      'Day 31 at sea. The compass has been spinning since dawn. Mr. Reyes swears the stars are in the wrong places.',
      'At dusk we saw lights on the island to the south. Not fires. Too steady, too blue. The old chart marks no island here at all.',
      'The crew wants to turn back. I want to know who lit them.',
      'If anyone finds this page: we were not the first to come here. There is a camp inland, past the trees. Look for the markings.'
    ],
    sign: '— Capt. E. Salcedo, the Marisol'
  }
};

/**
 * state: { walked, picked (things picked up in total), notes, ate, drank, leaves, fiber, sticks, crafted: {recipe: n}, built: {type: n}, cooked }
 * Objectives 0-2 are from stage 1 (saves keep their place); 3-5 are new in stage 2.
 */
export const OBJECTIVES = [
  { title: 'Look around', sub: 'Walk a little way along the beach', done: s => s.walked >= 12 },
  { title: 'Gather what washed ashore', sub: s => `Pick up 3 things: coconuts, stones or driftwood (${Math.min(3, s.picked)}/3)`, done: s => s.picked >= 3 },
  { title: 'Search the shipwreck', sub: 'Something on board may have survived the storm', done: s => s.notes >= 1 },
  { title: 'Find something to eat', sub: 'Crack a coconut with a stone, or pick berries. Open your bag to eat.', done: s => s.ate >= 1 },
  { title: 'Find fresh water', sub: 'Seawater only makes you thirstier. Rainwater collects in a lake inland, to the north-west.', done: s => s.drank >= 1 },
  { title: 'Gather supplies', sub: s => `Leaves ${Math.min(5, s.leaves)}/5 · Fiber ${Math.min(3, s.fiber)}/3 · Sticks ${Math.min(2, s.sticks)}/2`, done: s => s.leaves >= 5 && s.fiber >= 3 && s.sticks >= 2 },
  // stage 3: crafting (a stage 2 save that reached "Survive and explore" (6) continues at "Make your first tool")
  { title: 'Make your first tool', sub: 'Open your bag, choose CRAFT and make a stone knife', done: s => (s.crafted.knife || 0) > 0 },
  { title: 'Build a campfire', sub: 'Craft a campfire kit (stones, driftwood, leaves), then PLACE it', done: s => s.built.campfire > 0 },
  { title: 'Catch and cook a fish', sub: 'Craft a fishing rod, fish at the shore, cook the fish on your fire', done: s => s.cooked > 0 },
  { title: 'Build a shelter', sub: 'Craft an axe, chop jungle trees for wood, then craft and PLACE a shelter', done: s => s.built.shelter > 0 },
  { title: 'Explore the island', sub: 'Next update: the jungle, the lake, the mountain, the old camp and the ruins', done: () => false }
];

/** Advances through finished objectives. Returns { index, changed }. */
export function advance(index, state) {
  let i = index, changed = false;
  while (i < OBJECTIVES.length - 1 && OBJECTIVES[i].done(state)) { i++; changed = true; }
  return { index: i, changed };
}
export const objectiveText = (i, state) => {
  const o = OBJECTIVES[Math.max(0, Math.min(OBJECTIVES.length - 1, i))];
  return { title: o.title, sub: typeof o.sub === 'function' ? o.sub(state) : o.sub };
};

/** What the action button says for each thing you can use in the world. */
export const SOURCE = {
  bush: { label: 'Gather leaves', gives: 'leaves', amount: [2, 3], regrow: 240, fx: 'leaves', kneel: false },
  berry: { label: 'Pick berries', gives: 'berries', amount: [3, 5], regrow: 300, fx: 'berry', kneel: false, also: { leaves: 1 } },
  fern: { label: 'Gather plant fiber', gives: 'fiber', amount: [1, 2], regrow: 240, fx: 'fiber', kneel: true },
  palm: { label: 'Knock down a coconut', gives: 'coconut', amount: [1, 1], regrow: 300, fx: 'leaves', kneel: false, needs: 'stick' },
  tree: { label: 'Chop wood', gives: 'wood', amount: [2, 3], regrow: 360, fx: 'chips', kneel: false, needs: 'axe', chop: true }
};
export const ITEM_REGROW = 600;   // seconds of play before a picked-up item lies there again
