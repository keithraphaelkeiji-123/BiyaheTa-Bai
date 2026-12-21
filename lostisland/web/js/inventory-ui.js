// LOST ISLAND: the bag screen. Tap a slot to see the item; EAT / EQUIP buttons; drag and drop to move items
// between slots or onto the IN HAND slot (works with mouse and touch through pointer events).
import { ITEMS } from './core/items.js';
import { SLOTS, move, equip, unequip, freeSlots, count } from './core/inventory.js';
import { RECIPES, unlocked, missing, canCraft, recipe } from './core/recipes.js';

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
    if (tab === 'craft') renderCraft();
    if (tab === 'tasks') renderTasks();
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
    $('infoFood').textContent = def.food ? `Food +${def.food.hunger} · Water +${def.food.thirst}` + (def.food.harm ? ` · Health −${def.food.harm}` : '') : '';
    use.hidden = !(def.food || def.builds) || selected === 'tool';
    use.textContent = def.builds ? 'PLACE' : entry.id === 'coconut' ? 'CRACK & EAT' : entry.id === 'waterflask' ? 'DRINK' : 'EAT';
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

  // ---------- CRAFT tab ----------
  let tab = 'bag', pick = 'knife', crafting = null;
  function setTab(t) {
    tab = t;
    $('tabBag').classList.toggle('on', t === 'bag'); $('tabCraft').classList.toggle('on', t === 'craft'); $('tabTasks').classList.toggle('on', t === 'tasks');
    $('bagPane').hidden = t !== 'bag'; $('craftPane').hidden = t !== 'craft'; $('tasksPane').hidden = t !== 'tasks'; $('invTip').hidden = t !== 'bag';
    render();
  }
  function renderCraft() {
    const crafted = actions.crafted(), list = $('craftList');
    list.textContent = '';
    for (const r of RECIPES) {
      const open = unlocked(r, crafted), ready = open && canCraft(inv, r, crafted);
      const d = document.createElement('button');
      d.className = 'recipe' + (ready ? ' ready' : '') + (open ? '' : ' locked') + (pick === r.id ? ' sel' : '');
      d.dataset.recipe = r.id;
      const img = document.createElement('img'); img.src = icons[r.makes] || ''; img.alt = '';
      const sp = document.createElement('span'), b = document.createElement('b'), sm = document.createElement('small');
      b.textContent = ITEMS[r.makes].name;
      sm.textContent = !open ? '🔒 First make: ' + r.after.map(a => ITEMS[recipe(a).makes].name.toLowerCase()).join(', ') : ready ? 'Ready to craft' : 'Missing ' + missing(inv, r).map(m => (m.need - m.have) + ' ' + ITEMS[m.id].name.toLowerCase()).join(', ');
      sp.append(b, sm); d.append(img, sp); list.appendChild(d);
    }
    const r = recipe(pick), open = unlocked(r, crafted);
    $('craftIcon').src = icons[r.makes] || ''; $('craftName').textContent = ITEMS[r.makes].name;
    $('craftDesc').textContent = ITEMS[r.makes].desc;
    const needs = $('craftNeeds'); needs.textContent = '';
    for (const [id, n] of Object.entries(r.needs)) {
      const have = count(inv, id) - (inv.equip.tool === id ? 1 : 0);
      const d = document.createElement('div'); if (have < n) d.className = 'short';
      const img = document.createElement('img'); img.src = icons[id] || ''; img.alt = '';
      d.append(img, document.createTextNode(Math.min(have, n) + '/' + n + ' ' + ITEMS[id].name.toLowerCase()));
      d.title = inv.equip.tool === id ? 'The one in your hand is not used: put it away first' : '';
      needs.appendChild(d);
    }
    const btn = $('btnCraft');
    btn.disabled = !!crafting || !canCraft(inv, r, crafted);
    btn.textContent = crafting ? 'CRAFTING…' : !open ? 'LOCKED' : 'CRAFT (' + r.time + ' s)';
  }
  $('tabBag').addEventListener('click', () => { actions.click(); setTab('bag'); });
  $('tabCraft').addEventListener('click', () => { actions.click(); setTab('craft'); });
  $('tabTasks').addEventListener('click', () => { actions.click(); setTab('tasks'); });
  // ---------- TASKS tab (stage 6): island tasks with progress and rewards ----------
  function renderTasks() {
    const list = $('taskList'); list.textContent = '';
    for (const t of actions.tasks()) {
      const li = document.createElement('li'); if (t.done) li.className = 'done';
      const b = document.createElement('b'); b.textContent = t.name; li.appendChild(b);
      li.appendChild(document.createTextNode(t.desc));
      const bar = document.createElement('div'); bar.className = 'tbar'; const fill = document.createElement('i'); fill.style.width = Math.round(t.have / t.need * 100) + '%'; bar.appendChild(fill); li.appendChild(bar);
      const rw = document.createElement('span'); rw.className = 'rw'; rw.textContent = (t.done ? 'Done · ' : t.have + '/' + t.need + ' · ') + 'Reward: ' + t.reward; li.appendChild(rw);
      list.appendChild(li);
    }
  }
  $('craftList').addEventListener('click', e => { const b = e.target.closest('.recipe'); if (!b) return; pick = b.dataset.recipe; actions.click(); renderCraft(); });
  $('btnCraft').addEventListener('click', () => {
    const r = recipe(pick);
    if (crafting || !canCraft(inv, r, actions.crafted())) return;
    crafting = { r, t0: performance.now() };
    actions.craftStart();
    $('craftBarWrap').hidden = false;
    const tick = () => {
      if (!crafting) return;
      const k = Math.min(1, (performance.now() - crafting.t0) / (crafting.r.time * 1000));
      $('craftBar').style.width = Math.round(k * 100) + '%';
      if (k < 1) { requestAnimationFrame(tick); return; }
      const done = crafting.r; crafting = null; $('craftBarWrap').hidden = true; $('craftBar').style.width = '0%';
      actions.craftDone(done);
      render();
    };
    requestAnimationFrame(tick);
    renderCraft();
  });

  return {
    render,
    setTab,
    get crafting() { return !!crafting; },
    /** a new or loaded game brings its own bag */
    setInventory(i, s) { inv = i; survival = s; selected = -1; },
    open(t) { selected = inv.slots.findIndex(Boolean); if (selected < 0) selected = inv.equip.tool ? 'tool' : -1; setTab(t || tab); $('inv').hidden = false; },
    close() { $('inv').hidden = true; },
    isOpen: () => !$('inv').hidden
  };
}
