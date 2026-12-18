// LOST ISLAND: objectives (the guided start) and the journal pages found on the island. No graphics; tested in Node.

export const ITEMS = {
  coconut: { name: 'Coconut', icon: '🥥', verb: 'Pick up' },
  stone: { name: 'Stone', icon: '🪨', verb: 'Pick up' },
  driftwood: { name: 'Driftwood', icon: '🪵', verb: 'Pick up' },
  note: { name: 'Journal page', icon: '📜', verb: 'Read' }
};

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

export const OBJECTIVES = [
  { title: 'Look around', sub: 'Walk a little way along the beach', done: s => s.walked >= 12 },
  { title: 'Gather what washed ashore', sub: s => `Pick up 3 things: coconuts, stones or driftwood (${Math.min(3, s.picked)}/3)`, done: s => s.picked >= 3 },
  { title: 'Search the shipwreck', sub: 'Something on board may have survived the storm', done: s => s.notes >= 1 },
  { title: 'Explore the island', sub: 'Next update: hunger, thirst, crafting and building', done: () => false }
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
