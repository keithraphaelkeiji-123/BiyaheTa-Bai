// LOST ISLAND: the bag screen. Tap a slot to see the item; EAT / EQUIP buttons; drag and drop to move items
// between slots or onto the IN HAND slot (works with mouse and touch through pointer events).
import { ITEMS } from './core/items.js';
import { SLOTS, move, equip, unequip, freeSlots } from './core/inventory.js';

const $ = id => document.getElementById(id);

export function createInventoryUI(opts) {
  let { inv, survival } = opts;
  const { icons, actions } = opts;
  const grid = $('invGrid'), equipEl = $('equipTool');
  let selected = -1;      // bag slot index, or 'tool'
  const cells = [];
  for (let i = 0; i < SLOTS; i++) {
    const d = document.createElement('div'); d.className = 'slot'; d.dataset.slot = i; d.setAttribute('role', 'button');
    grid.appendChild(d); cells.push(d);
  }

  function paintSlot(el, entry) {
    el.textContent = '';
    if (!entry) { el.removeAttribute('aria-label'); return; }
    const img = document.createElement('img'); img.src = icons[entry.id] || ''; img.alt = ''; img.draggable = false;
    el.appendChild(img);
    if (entry.n > 1) { const b = document.createElement('b'); b.textContent = entry.n; el.appendChild(b); }
    el.setAttribute('aria-label', ITEMS[entry.id].name + (entry.n > 1 ? ' x' + entry.n : ''));
  }

  function render() {
    inv.slots.forEach((s, i) => { paintSlot(cells[i], s); cells[i].classList.toggle('sel', selected === i); });
    paintSlot(equipEl, inv.equip.tool ? { id: inv.equip.tool, n: 1 } : null);
    equipEl.classList.toggle('has', !!inv.equip.tool); equipEl.classList.toggle('sel', selected === 'tool');
    $('invFree').textContent = freeSlots(inv) + ' free slots';
    info();
    stats();
  }
  function info() {
    const entry = selected === 'tool' ? (inv.equip.tool && { id: inv.equip.tool, n: 1 }) : inv.slots[selected];
    const use = $('btnInvUse'), eq = $('btnInvEquip');
    if (!entry) {
      $('infoIcon').src = ''; $('infoName').textContent = 'Your bag';
      $('infoDesc').textContent = 'Tap an item to see what it does.'; $('infoFood').textContent = '';
      use.hidden = eq.hidden = true; return;
    }
    const def = ITEMS[entry.id];
    $('infoIcon').src = icons[entry.id] || ''; $('infoName').textContent = def.name + (entry.n > 1 ? ' ×' + entry.n : '');
    $('infoDesc').textContent = def.desc;
    $('infoFood').textContent = def.food ? `Food +${def.food.hunger} · Water +${def.food.thirst}` : '';
    use.hidden = !def.food || selected === 'tool';
    use.textContent = entry.id === 'coconut' ? 'CRACK & EAT' : 'EAT';
    eq.hidden = !def.equip;
    eq.textContent = selected === 'tool' ? 'PUT AWAY' : 'EQUIP';
  }
  function stats() {
    // the icons are copied from the HUD so there is one set of shapes
    const box = $('invStats'); box.textContent = '';
    for (const k of ['health', 'hunger', 'thirst', 'energy']) {
      const src = document.querySelector('#stats .' + k);
      const d = document.createElement('div'); d.className = k;
      d.appendChild(src.querySelector('svg').cloneNode(true));
      const span = document.createElement('span'), i = document.createElement('i');
      i.style.width = Math.round(survival[k]) + '%'; i.style.background = getComputedStyle(src.querySelector('i')).backgroundImage;
      span.appendChild(i); d.appendChild(span); box.appendChild(d);
    }
  }

  // ---------- buttons ----------
  $('btnInvUse').addEventListener('click', () => { if (typeof selected === 'number' && actions.use(selected)) { if (!inv.slots[selected]) selected = -1; render(); } });
  $('btnInvEquip').addEventListener('click', () => {
    if (selected === 'tool') { if (unequip(inv)) { selected = -1; actions.changed('unequip'); } else actions.message('Your bag is full'); }
    else if (typeof selected === 'number' && equip(inv, selected)) { selected = 'tool'; actions.changed('equip'); }
    render();
  });

  // ---------- tap and drag (pointer events: mouse, touch and pen) ----------
  let drag = null;
  const slotAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('.slot') : null; };
  function down(e) {
    const el = e.target.closest('.slot'); if (!el) return;
    const from = el.dataset.equip ? 'tool' : +el.dataset.slot;
    const entry = from === 'tool' ? inv.equip.tool : inv.slots[from];
    drag = { from, el, x: e.clientX, y: e.clientY, moved: false, ghost: null, has: !!entry, over: null };
    el.setPointerCapture && el.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function moveP(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7 && drag.has) {
      drag.moved = true; drag.el.classList.add('dragging');
      const g = document.createElement('img'); g.id = 'dragGhost'; g.src = drag.el.querySelector('img').src; document.body.appendChild(g); drag.ghost = g;
    }
    if (drag.moved) {
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
      const over = slotAt(e.clientX, e.clientY);
      if (over !== drag.over) { if (drag.over) drag.over.classList.remove('over'); drag.over = over; if (over) over.classList.add('over'); }
    }
  }
  function up(e) {
    if (!drag) return;
    const d = drag; drag = null;
    d.el.classList.remove('dragging'); if (d.ghost) d.ghost.remove(); if (d.over) d.over.classList.remove('over');
    if (!d.moved) { selected = d.from; actions.click(); render(); return; }   // a tap selects
    const target = slotAt(e.clientX, e.clientY);
    if (!target) { render(); return; }
    const to = target.dataset.equip ? 'tool' : +target.dataset.slot;
    if (to === 'tool' && typeof d.from === 'number') {
      if (equip(inv, d.from)) { selected = 'tool'; actions.changed('equip'); }
      else actions.message(ITEMS[inv.slots[d.from].id].equip ? 'Your bag is full' : 'Only tools can go in your hand');
    } else if (d.from === 'tool' && typeof to === 'number') {
      if (unequip(inv)) { selected = -1; actions.changed('unequip'); } else actions.message('Your bag is full');
    } else if (typeof d.from === 'number' && typeof to === 'number') {
      if (move(inv, d.from, to)) { selected = to; actions.changed('move'); }
    }
    render();
  }
  const panel = document.querySelector('.inv-panel');
  panel.addEventListener('pointerdown', down);
  addEventListener('pointermove', moveP);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  return {
    render,
    /** a new or loaded game brings its own bag */
    setInventory(i, s) { inv = i; survival = s; selected = -1; },
    open() { selected = inv.slots.findIndex(Boolean); if (selected < 0) selected = inv.equip.tool ? 'tool' : -1; render(); $('inv').hidden = false; },
    close() { $('inv').hidden = true; },
    isOpen: () => !$('inv').hidden
  };
}
