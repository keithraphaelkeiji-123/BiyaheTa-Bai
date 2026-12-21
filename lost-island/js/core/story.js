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
  },
  // ---- stage 4: the pages left by those who came before ----
  'note-camp-2': {
    title: 'Expedition diary, day 12',
    body: [
      'The radio died the night the blue lights came back. Tomás says it was the storm. There was no storm.',
      'We have found three stones in the forest, each carved with one sign: a wave, an eye and a star. Tomás copied them. They match the drawings on the old door we saw from the mountain.',
      'One stone stands here, by our tents. The second is by the lake. The third, on the summit. Touch the sign and it hums.',
      'We are going north to the door tomorrow. If we are not back, burn nothing here. Someone may need it.'
    ],
    sign: '— Dr. Amihan Cruz, Pacific Survey Expedition, 1974'
  },
  'note-lake-3': {
    title: 'A page nailed to the jetty',
    body: [
      'Built this jetty with Tomás to fish. The water is the clearest I have ever seen, and the coldest.',
      'At night something glows at the bottom, out past the end of the planks. A blue circle. It goes out when you shine a torch on it.',
      'The carved stone here has the eye on it. The fish will not swim near it.'
    ],
    sign: '— R. Dizon, expedition cook'
  },
  'note-summit-4': {
    title: 'Scratched on a flat stone',
    body: [
      'From up here you can see the whole island. Not a boat, not a light, not a single sail in any direction.',
      'To the north, past the lake, there are straight lines in the trees. Nature does not make straight lines. Walls.',
      'The star stone is here at the top. Its sign is still warm.'
    ],
    sign: '— T. M.'
  },
  'note-cave-5': {
    title: 'Captain Salcedo, last page',
    body: [
      'We dragged the sea chest up here before the Marisol broke apart. The crew have gone inland after the lights.',
      'I stay with the chest. My leg will not carry me further. There is water in the rocks and the cave keeps the rain off.',
      'Whoever reads this: the gold is yours. It is worth nothing here. Go and see what the lights are. Then tell me.'
    ],
    sign: '— Capt. E. Salcedo'
  },
  'note-heart-7': {
    title: 'Dr. Cruz, the last page',
    body: [
      'We found it. The lights come from this chamber: a stone heart, humming, older than anything I know.',
      'It sends out a signal, and it calls the blue light. While it sings, no compass works, no radio reaches the world, and ships sail past without seeing the island at all. It is hiding.',
      'The idol fits the socket in front of it. Tomás thinks it is a key that puts the heart to sleep. If it sleeps, the island can be found again.',
      'We are going to try. If you are reading this, and the heart still sings: finish what we started. Then call home. Tomás\'s radio valve is in his pack, by the wall.'
    ],
    sign: '— A. Cruz'
  },
  'note-ruins-6': {
    title: 'Carved on the altar, with a translation pinned beside it',
    body: [
      'The translation is in Dr. Cruz\'s hand: "Those who come from the sea, the island keeps. It moves through the water as the moon moves through the sky."',
      'Below it, in pencil, hurried: The idol is the key. The lights are not on the island. They are under it. We are going down.',
      'The rest of the page is torn away.'
    ],
    sign: '— Pacific Survey Expedition, last entry'
  }
};

/**
 * state: { walked, picked (things picked up in total), notes, noteIds, ate, drank, leaves, fiber, sticks, crafted: {recipe: n}, built: {type: n},
 *   cooked, found: [place ids], marks: number of carved stones touched, ruinsOpen }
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
  // stage 4: exploring (a stage 3 save that reached "Explore the island" (10) continues here)
  { title: 'Follow the jungle path', sub: 'A worn trail leads inland from your beach. Follow it to whoever made it', done: s => s.found.includes('camp') },
  { title: 'Read the expedition diary', sub: 'Search the abandoned camp: tents, a supply crate and a diary page', done: s => s.noteIds.includes('note-camp-2') },
  { title: 'Find the old jetty', sub: 'Take the path north from the camp to the lake', done: s => s.found.includes('lake') },
  { title: 'Climb the mountain', sub: 'Stone markers show the way up, round the east side. A cave hides on the mountain\'s western slope', done: s => s.found.includes('summit') },
  { title: 'Touch the three carved stones', sub: s => `The wave (camp), the eye (jetty), the star (summit): ${s.marks}/3`, done: s => s.marks >= 3 },
  { title: 'Open the secret ruins', sub: 'Follow the faint trail north of the lake to the stone door', done: s => s.ruinsOpen },
  // stage 6: what lies beneath, and the way home (a stage 5 save at "Find out what the lights are" (16) continues here)
  { title: 'Find out what the lights are', sub: 'At night, carry the blue idol to the end of the jetty, over the glowing ring', done: s => s.ringSeen },
  { title: 'Go down beneath the ruins', sub: 'A stairway has opened in the temple floor', done: s => s.found.includes('heart') },
  { title: 'Silence the heart of the island', sub: 'Set the idol into the glowing heart', done: s => s.beaconOff },
  { title: 'Repair the expedition radio', sub: s => `At the old camp. Antenna (summit) ${s.parts.antenna ? '✓' : '✗'} · Battery (cave) ${s.parts.battery ? '✓' : '✗'} · Valve (beneath the ruins) ${s.parts.valve ? '✓' : '✗'} · Rope ${Math.min(2, s.rope)}/2`, done: s => s.radioFixed },
  { title: 'Call for help', sub: 'Use the radio at the old camp', done: s => s.called },
  { title: 'Light a signal fire on the beach', sub: 'Craft a signal fire kit (bag → CRAFT), PLACE it on a beach and light it', done: s => s.signalLit },
  { title: 'Wait for the ship', sub: 'Watch the sea to the south…', done: s => s.rescued },
  { title: 'Free play', sub: 'You were rescued! Stay as long as you like: finish the island tasks (bag → TASKS)', done: () => false }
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
