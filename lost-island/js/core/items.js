// LOST ISLAND: every item the player can carry. One place for names, descriptions, stack sizes and food values.
// No graphics here (icons are drawn in world/icons.js), so it is tested in Node.

export const ITEMS = {
  coconut: {
    name: 'Coconut', stack: 10, kind: 'food', verb: 'Pick up',
    desc: 'Sweet coconut water and white flesh. Hard shell: you need a stone to crack it open.',
    food: { hunger: 14, thirst: 20 }, needs: 'stone'
  },
  berries: {
    name: 'Berries', stack: 30, kind: 'food', verb: 'Pick up',
    desc: 'A handful of sweet red berries. A small snack.',
    food: { hunger: 6, thirst: 3 }
  },
  stone: { name: 'Stone', stack: 20, kind: 'material', verb: 'Pick up', desc: 'A hand-sized stone. Cracks coconuts open. Later: tools.' },
  driftwood: { name: 'Driftwood', stack: 10, kind: 'material', verb: 'Pick up', desc: 'Sea-bleached wood, light and dry. Good for building and fires.' },
  stick: {
    name: 'Long stick', stack: 20, kind: 'tool', verb: 'Pick up', equip: 'tool',
    desc: 'A straight branch. Equip it to knock coconuts down from palm trees. Later: tools.'
  },
  leaves: { name: 'Leaves', stack: 40, kind: 'material', verb: 'Gather', desc: 'Big tropical leaves. Good for roofs and bedding.' },
  fiber: { name: 'Plant fiber', stack: 40, kind: 'material', verb: 'Gather', desc: 'Tough strands from ferns. Twisted together they make rope.' },
  note: { name: 'Journal page', stack: 1, kind: 'story', verb: 'Read', desc: '' }
};

export const isItem = id => Object.prototype.hasOwnProperty.call(ITEMS, id) && id !== 'note';
export const CARRY = Object.keys(ITEMS).filter(isItem);
