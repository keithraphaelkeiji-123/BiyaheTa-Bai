// LOST ISLAND: every item the player can carry. One place for names, descriptions, stack sizes and food values.
// No graphics here (icons are drawn in world/icons.js), so it is tested in Node.

export const ITEMS = {
  coconut: {
    name: 'Coconut', stack: 10, kind: 'food', verb: 'Pick up',
    desc: 'Sweet coconut water and white flesh. Hard shell: you need a stone or a stone knife to crack it open.',
    food: { hunger: 14, thirst: 20 }, needs: ['stone', 'knife']
  },
  berries: {
    name: 'Berries', stack: 30, kind: 'food', verb: 'Pick up',
    desc: 'A handful of sweet red berries. A small snack.',
    food: { hunger: 6, thirst: 3 }
  },
  stone: { name: 'Stone', stack: 20, kind: 'material', verb: 'Pick up', desc: 'A hand-sized stone. Cracks coconuts open, and makes tools and campfires.' },
  driftwood: { name: 'Driftwood', stack: 10, kind: 'material', verb: 'Pick up', desc: 'Sea-bleached wood, light and dry. Good for building and fires.' },
  stick: {
    name: 'Long stick', stack: 20, kind: 'tool', verb: 'Pick up', equip: 'tool',
    desc: 'A straight branch. In hand: knock coconuts down from palm trees. Also a handle for tools.'
  },
  leaves: { name: 'Leaves', stack: 40, kind: 'material', verb: 'Gather', desc: 'Big tropical leaves. Good for roofs and bedding.' },
  fiber: { name: 'Plant fiber', stack: 40, kind: 'material', verb: 'Gather', desc: 'Tough strands from ferns. Twisted together they make rope.' },
  // ---- stage 3: crafting ----
  wood: { name: 'Wood', stack: 30, kind: 'material', verb: 'Pick up', desc: 'Split logs from jungle trees. Chop trees with an axe.' },
  knife: { name: 'Stone knife', stack: 1, kind: 'tool', equip: 'tool', desc: 'A sharp flake of stone with a fiber-wrapped grip. In hand: twice the fiber from ferns. Opens coconuts.' },
  axe: { name: 'Wooden axe', stack: 1, kind: 'tool', equip: 'tool', desc: 'A stone head lashed to a stick. In hand: chop jungle trees for wood.' },
  rod: { name: 'Fishing rod', stack: 1, kind: 'tool', equip: 'tool', desc: 'A long stick with a fiber line and a bone hook. In hand: fish from the shore or the lake.' },
  flask: { name: 'Coconut flask (empty)', stack: 5, kind: 'tool', desc: 'An empty coconut shell with a stopper. Fills up when you drink at the lake.' },
  waterflask: { name: 'Coconut flask (water)', stack: 5, kind: 'food', desc: 'Fresh water to drink anywhere.', food: { hunger: 0, thirst: 30 }, after: 'flask' },
  rawfish: { name: 'Raw fish', stack: 10, kind: 'food', desc: 'A fresh catch. Better cooked on a campfire: raw fish can upset your stomach.', food: { hunger: 6, thirst: 2, harm: 6 } },
  cookedfish: { name: 'Cooked fish', stack: 10, kind: 'food', desc: 'Hot, flaky and filling. The best meal on the island.', food: { hunger: 32, thirst: 6 } },
  campfireKit: { name: 'Campfire kit', stack: 3, kind: 'build', builds: 'campfire', desc: 'Stones, driftwood and dry leaves. PLACE it to build a campfire: cook fish and rest by it.' },
  shelterKit: { name: 'Shelter kit', stack: 2, kind: 'build', builds: 'shelter', desc: 'A wooden frame and a leaf roof. PLACE it: rest inside, and wake up here after passing out.' },
  chestKit: { name: 'Chest kit', stack: 3, kind: 'build', builds: 'chest', desc: 'A wooden box with a lid. PLACE it to store 12 more stacks of items.' },
  bedKit: { name: 'Leaf bed kit', stack: 2, kind: 'build', builds: 'bed', desc: 'A soft bed of leaves on a log frame. PLACE it, then sleep: full energy, more health, game saved.' },
  // ---- stage 5: crabs (catch them on the beach) ----
  crab: { name: 'Crab', stack: 10, kind: 'food', desc: 'A beach crab, still snapping. Roast it on a campfire: raw crab is not good for you.', food: { hunger: 5, thirst: 1, harm: 5 } },
  cookedcrab: { name: 'Roast crab', stack: 10, kind: 'food', desc: 'Sweet white crab meat, roasted in its shell.', food: { hunger: 20, thirst: 4 } },
  // ---- stage 4: treasure ----
  coins: { name: 'Old gold coins', stack: 99, kind: 'treasure', desc: 'Spanish-looking gold coins from Captain Salcedo\'s sea chest. Worth a fortune anywhere but here.' },
  idol: { name: 'Blue stone idol', stack: 1, kind: 'treasure', desc: 'A small idol carved from dark stone. Blue light moves slowly inside it, like water.' },
    // ---- stage 6: advanced crafting, radio parts ----
  rope: { name: 'Rope', stack: 20, kind: 'material', desc: 'Plant fiber twisted into strong rope. Needed for advanced tools, the hut and the signal fire.' },
  torch: { name: 'Torch', stack: 1, kind: 'tool', equip: 'tool', desc: 'A burning bundle of leaves on a stick. In hand: lights up the night around you.' },
  spear: { name: 'Fishing spear', stack: 1, kind: 'tool', equip: 'tool', desc: 'A sharp stone point on a long stick. In hand: spear fish in shallow water and catch crabs from further away.' },
  signalKit: { name: 'Signal fire kit', stack: 1, kind: 'build', builds: 'signal', desc: 'A tall stack of wood and green leaves for thick smoke. PLACE it on a beach so ships can see it.' },
  hutKit: { name: 'Hut kit', stack: 1, kind: 'build', builds: 'hut', desc: 'Walls, a door and a thatched roof. PLACE it: a real home. Rest and recover faster than in a shelter, and keep dry.' },
  bigChestKit: { name: 'Large chest kit', stack: 2, kind: 'build', builds: 'bigchest', desc: 'A big iron-bound chest with 24 slots of storage.' },
  antenna: { name: 'Radio antenna', stack: 1, kind: 'part', desc: 'A telescopic radio antenna, a little bent. Part of the expedition\'s radio.' },
  battery: { name: 'Radio battery', stack: 1, kind: 'part', desc: 'A heavy battery wrapped in oilcloth. It still has some charge.' },
  valve: { name: 'Radio valve', stack: 1, kind: 'part', desc: 'A glass radio valve (vacuum tube), unbroken. The radio cannot work without it.' },
  // ---- danger and hunting ----
  rawmeat: { name: 'Raw boar meat', stack: 10, kind: 'food', desc: 'A cut of wild boar. Cook it on a campfire first: raw meat can make you ill.', food: { hunger: 8, thirst: 0, harm: 8 } },
  cookedmeat: { name: 'Roast boar', stack: 10, kind: 'food', desc: 'Juicy roast wild boar. The most filling meal on the island.', food: { hunger: 45, thirst: 2 } },
  hide: { name: 'Boar hide', stack: 10, kind: 'material', desc: 'A tough, bristly hide from a wild boar. Makes a protective vest.' },
  vest: { name: 'Hide vest', stack: 1, kind: 'tool', desc: 'A vest of thick boar hide. Kept in your bag, it softens every bite and charge (a third less harm).' },
  // ---- version 1.7: garden and cooking pot ----
  gardenKit: { name: 'Garden plot kit', stack: 3, kind: 'build', builds: 'garden', desc: 'A raised bed of rich soil in a wooden frame. PLACE it, then plant 2 berries or 1 coconut and wait for the harvest.' },
  potKit: { name: 'Cooking pot kit', stack: 1, kind: 'build', builds: 'pot', desc: 'A clay pot on three sticks over a small fire. PLACE it to cook real meals from what is in your bag.' },
  boarstew: { name: 'Boar and berry stew', stack: 5, kind: 'food', desc: 'Rich, hot and sweet. Fills you right up and heals your wounds.', food: { hunger: 60, thirst: 15, heal: 15 } },
  fishstew: { name: 'Fish and coconut stew', stack: 5, kind: 'food', desc: 'Creamy coconut broth with flaky fish. Food and drink in one bowl.', food: { hunger: 50, thirst: 35, heal: 10 } },
  crabcurry: { name: 'Coconut crab curry', stack: 5, kind: 'food', desc: 'Sweet crab in coconut sauce, a feast.', food: { hunger: 42, thirst: 20, heal: 8 } },
  fruitbowl: { name: 'Island fruit bowl', stack: 5, kind: 'food', desc: 'Coconut and berries, fresh and juicy.', food: { hunger: 22, thirst: 30 } },
  note: { name: 'Journal page', stack: 1, kind: 'story', verb: 'Read', desc: '' }
};

export const isItem = id => Object.prototype.hasOwnProperty.call(ITEMS, id) && id !== 'note';
export const CARRY = Object.keys(ITEMS).filter(isItem);
