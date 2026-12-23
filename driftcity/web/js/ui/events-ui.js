// DRIFT CITY: everything you see and press around events: the prompt at a start marker, the list of events,
// the countdown, the timer and arrow while driving, and the result with your medal. The rules are in
// core/events.js; `game` gives this file the few things it needs from main.js.
import { EVENTS, EVENT_IDS, MEDALS, eventById, startEvent, updateEvent, recordEvent, timeText, valueText } from '../core/events.js';

const ICON = ['🥇', '🥈', '🥉'], KIND = { time: 'Time trial', rush: 'Checkpoint rush', drift: 'Drift trial' };
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');

export function createEventsUi(game) {
  const { save, writeSave } = game;
  let run = null, near = null, last = '', goT = 0;
  const api = {
    get run() { return run; },
    get near() { return near; },
    begin, quit, use, fillList,
    /** every driving frame: banked = drift points banked just now, chain = points in the running chain */
    update(car, dt, banked, chain) {
      if (goT > 0) { goT -= dt; if (goT <= 0) $('countdown').classList.add('hidden'); }
      if (!run) { findNear(car); return; }
      const what = updateEvent(run, car, dt, banked, chain);
      if (run.phase === 'countdown') { count(String(Math.max(1, Math.ceil(run.count)))); if (what === 'tick') game.beep(440); }
      if (what === 'go') { count('GO!'); goT = 0.8; game.beep(880); }
      if (what === 'gate') { game.beep(1180); game.flash(run.ev.kind === 'rush' ? `+${run.ev.add} s` : `CHECKPOINT ${run.next}/${run.ev.gates.length}`); }
      hud(car, chain);
      if (what === 'finish' || what === 'fail') done();
    }
  };
  function count(t) { const el = $('countdown'); if (el.textContent !== t) el.textContent = t; el.classList.remove('hidden'); }
  function findNear(car) {
    let n = null;
    if (car.speed < 8) for (const ev of EVENTS) if (Math.hypot(car.x - ev.start.x, car.z - ev.start.z) < 6) n = ev;
    if (n === near) return; near = n;
    $('eventPrompt').classList.toggle('hidden', !n);
    if (n) $('eventPrompt').innerHTML = `<b>${n.name}</b><span>${KIND[n.kind]}</span><em>START<i> · E</i></em>`;
  }
  function begin(id) {
    const ev = eventById(id); if (!ev) return;
    run = startEvent(ev); near = null; last = ''; goT = 0;
    $('eventPrompt').classList.add('hidden'); $('eventHud').classList.remove('hidden'); $('challenge').classList.add('hidden');
    $('btnQuitEvent').classList.remove('hidden');
    game.place(ev.start);
    count(String(run.count));   // the 3 shows straight away, not a frame later
  }
  function quit() {
    run = null; goT = 0;
    for (const id of ['eventHud', 'countdown', 'btnQuitEvent']) $(id).classList.add('hidden');
    $('challenge').classList.remove('hidden');
  }
  /** E, Enter or a tap on the prompt */
  function use() { if (!run && near) begin(near.id); }
  function hud(car, chain) {
    const ev = run.ev;
    const big = ev.kind === 'time' ? timeText(run.elapsed) : run.left.toFixed(1);
    const small = ev.kind === 'drift' ? `${fmt(run.score + chain)} pts · gold ${fmt(ev.medals[0])}` : `${run.next}/${ev.gates.length} · gold ${valueText(ev, ev.medals[0])}`;
    $('evTime').textContent = big; $('evTime').classList.toggle('low', ev.kind !== 'time' && run.left < 6);
    if (small !== last) { last = small; $('evInfo').textContent = small; }
    // the arrow: which way the next checkpoint is, measured from where the car points
    const g = ev.gates[run.next] || (ev.zone && run.outside > 0 ? ev.zone : null);
    $('evArrow').classList.toggle('hidden', !g);
    if (g) { const a = Math.atan2(g.x - car.x, g.z - car.z) - car.yaw; $('evArrow').style.transform = `rotate(${(-a * 57.2958).toFixed(0)}deg)`; }
    $('evWarn').classList.toggle('hidden', !(run.outside > 0));
  }
  function done() {
    const r = run, ev = r.ev, res = recordEvent(save, r);
    writeSave(save); game.moneyChanged();
    quit(); run = null;
    $('resMedal').textContent = r.medal >= 0 ? ICON[r.medal] : r.value === null ? '✖' : '🏁';
    $('resTitle').textContent = r.medal >= 0 ? MEDALS[r.medal].toUpperCase() + ' MEDAL' : r.value === null ? r.reason.toUpperCase() : 'NO MEDAL YET';
    $('resName').textContent = ev.name;
    $('resValue').textContent = r.value === null ? '' : valueText(ev, r.value) + (res.record ? '  ·  NEW BEST' : '');
    $('resGoals').textContent = ev.medals.map((m, k) => `${ICON[k]} ${valueText(ev, m)}`).join('   ');
    $('resCoins').textContent = res.coins ? `+$${fmt(res.coins)}` : '';
    $('btnRetry').onclick = () => { game.closeResult(); begin(ev.id); };
    game.openResult();
    if (r.medal >= 0) { game.beep(660); setTimeout(() => game.beep(990), 160); }
  }
  /** the list of all events, with your medals and best results */
  function fillList(onStart) {
    const box = $('eventList'); box.innerHTML = '';
    for (const ev of EVENTS) {
      const s = save.events[ev.id], el = document.createElement('div'); el.className = 'evCard ' + ev.kind;
      el.innerHTML = `<div class="evTop"><b>${ev.name}</b><span class="evMedal">${s && s.medal >= 0 ? ICON[s.medal] : '○'}</span></div><small>${KIND[ev.kind]} · best ${valueText(ev, s ? s.best : null)}</small><p>${ev.desc}</p><small>${ev.medals.map((m, k) => `${ICON[k]} ${valueText(ev, m)}`).join('  ')}</small>`;
      const b = document.createElement('button'); b.textContent = `START  ·  $${fmt(ev.prize[0])}`; b.dataset.id = ev.id; b.onclick = () => onStart(ev.id);
      el.appendChild(b); box.appendChild(el);
    }
    const golds = EVENT_IDS.filter(id => save.events[id] && save.events[id].medal === 0).length;
    $('eventCount').textContent = `${golds} of ${EVENTS.length} gold`;
  }
  $('eventPrompt').onclick = use;
  return api;
}
