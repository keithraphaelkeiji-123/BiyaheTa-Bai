// LOST ISLAND: the bag. 20 slots, each holding one kind of item up to its stack size, plus equipment slots.
// Plain data and functions (tested in Node); the screen for it is js/inventory-ui.js.
import { ITEMS, isItem } from './items.js';

export const SLOTS = 20;
export const EQUIP_SLOTS = ['tool'];

export function createInventory(saved, size = SLOTS) {
  const inv = { slots: new Array(size).fill(null), equip: { tool: null } };
  if (saved) load(inv, saved);
  return inv;
}

/** Restores from a save, checking every value. */
function load(inv, saved) {
  if (Array.isArray(saved.slots)) saved.slots.slice(0, inv.slots.length).forEach((s, i) => {
    if (s && isItem(s.id) && Number.isFinite(s.n) && s.n >= 1) inv.slots[i] = { id: s.id, n: Math.min(ITEMS[s.id].stack, Math.floor(s.n)) };
  });
  if (saved.equip && isItem(saved.equip.tool) && ITEMS[saved.equip.tool].equip === 'tool') inv.equip.tool = saved.equip.tool;
}

/** How many are in the bag itself (not counting the tool in hand). */
export function bagCount(inv, id) { let n = 0; for (const s of inv.slots) if (s && s.id === id) n += s.n; return n; }

export function count(inv, id) {
  let n = 0;
  for (const s of inv.slots) if (s && s.id === id) n += s.n;
  return n + (inv.equip.tool === id ? 1 : 0);
}

/** Adds items: fills existing stacks first, then empty slots. Returns how many did NOT fit. */
export function add(inv, id, n = 1) {
  if (!isItem(id) || n <= 0) return n;
  const max = ITEMS[id].stack;
  for (const s of inv.slots) { if (n <= 0) break; if (s && s.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
  for (let i = 0; i < inv.slots.length && n > 0; i++) if (!inv.slots[i]) { const k = Math.min(n, max); inv.slots[i] = { id, n: k }; n -= k; }
  return n;
}
export const canAdd = (inv, id, n = 1) => { const copy = { slots: inv.slots.map(s => s && { ...s }), equip: { ...inv.equip } }; return add(copy, id, n) === 0; };

/** Removes items (from the bag, not the equipped tool). Returns true if there were enough. */
export function remove(inv, id, n = 1) {
  let have = 0;
  for (const s of inv.slots) if (s && s.id === id) have += s.n;
  if (have < n) return false;
  for (let i = inv.slots.length - 1; i >= 0 && n > 0; i--) {
    const s = inv.slots[i];
    if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) inv.slots[i] = null; }
  }
  return true;
}

/** Drag and drop between bag slots: merges equal stacks, otherwise swaps. */
export function move(inv, from, to) {
  if (from === to || from < 0 || to < 0 || from >= inv.slots.length || to >= inv.slots.length) return false;
  const a = inv.slots[from], b = inv.slots[to];
  if (!a) return false;
  if (b && b.id === a.id) {
    const max = ITEMS[a.id].stack, k = Math.min(a.n, max - b.n);
    if (k <= 0) { inv.slots[from] = b; inv.slots[to] = a; return true; }
    b.n += k; a.n -= k; if (!a.n) inv.slots[from] = null;
    return true;
  }
  inv.slots[from] = b; inv.slots[to] = a;
  return true;
}

/** Puts one item from a bag slot into its equipment slot (the old one goes back into the bag). */
export function equip(inv, slotIndex) {
  const s = inv.slots[slotIndex];
  if (!s || !ITEMS[s.id].equip) return false;
  const where = ITEMS[s.id].equip, old = inv.equip[where];
  s.n -= 1; if (!s.n) inv.slots[slotIndex] = null;
  inv.equip[where] = s.id;
  if (old && add(inv, old, 1) > 0) { inv.equip[where] = old; add(inv, s.id, 1); return false; }   // bag full: undo
  return true;
}
export function unequip(inv, where = 'tool') {
  const id = inv.equip[where];
  if (!id) return false;
  if (add(inv, id, 1) > 0) return false;   // no room in the bag
  inv.equip[where] = null;
  return true;
}

export const total = inv => inv.slots.reduce((a, s) => a + (s ? s.n : 0), 0);
export const freeSlots = inv => inv.slots.filter(s => !s).length;
/** Moves a whole stack from one container to another (bag <-> chest). Returns how many moved. */
export function transfer(src, index, dst) {
  const s = src.slots[index]; if (!s) return 0;
  const left = add(dst, s.id, s.n), moved = s.n - left;
  s.n = left; if (!s.n) src.slots[index] = null;
  return moved;
}
export const toJSON = inv => ({ slots: inv.slots.map(s => s && { id: s.id, n: s.n }), equip: { ...inv.equip } });
