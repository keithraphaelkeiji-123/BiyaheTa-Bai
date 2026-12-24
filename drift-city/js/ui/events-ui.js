// DRIFT CITY: everything you see and press around events: the prompt at a start marker, the list of events,
// the countdown, the timer and arrow while driving, and the result with your medal. The rules are in
// core/events.js; `game` gives this file the few things it needs from main.js.
import { starsOf, totalStars, rankAt, checkRank, RANKS, MAX_STARS } from '../core/progress.js';
import { createRacers } from '../core/racers.js';
import { EVENTS, EVENT_IDS, MEDALS, eventById, startEvent, updateEvent, recordEvent, timeText, valueText, ordinal } from '../core/events.js';

const ICON = ['🥇', '🥈', '🥉'], KIND = { race: 'Race', time: 'Time trial', rush: 'Checkpoint rush', drift: 'Drift trial' };
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');

export function createEventsUi(game) {
  const { save, writeSave } = game;
  let run = null, near = null, last = '', goT = 0, race = null, tab = 'race', chosen = EVENTS[0].id;
  const api = {
    get run() { return run; },
    /** the rivals of the race being driven (core/racers.js), or null */
    get race() { return race; },
    get near() { return near; },
    begin, quit, use, fillList, setTab,
    /** true once, when the last result brought the top rank */
    takeLegend() { const l = legend; legend = false; return l; },
    /** every driving frame: banked = drift points banked just now, chain = points in the running chain */
    update(car, dt, banked, chain) {
      if (goT > 0) { goT -= dt; if (goT <= 0) $('countdown').classList.add('hidden'); }
      if (!run) { findNear(car); return; }
      if (race && run.phase === 'run') race.update(dt, run.elapsed, car);
      const what = updateEvent(run, car, dt, banked, chain, race ? race.place(run.next, car.x, car.z) : 1);
      if (run.phase === 'countdown') { count(String(Math.max(1, Math.ceil(run.count)))); if (what === 'tick') game.beep(440); }
      if (what === 'go') { count('GO!'); goT = 0.8; game.beep(880); }
      if (what === 'gate') { game.beep(1180); game.flash(run.ev.kind === 'rush' ? `+${run.ev.add} s` : `CHECKPOINT ${run.next}/${run.ev.gates.length}`); }
      if (what === 'lap') { game.beep(1180); game.flash(`LAP ${run.lap}/${run.ev.laps}`); }
      hud(car, chain);
      if (what === 'finish' || what === 'fail') done();
    }
  };
  function count(t) { const el = $('countdown'); if (el.textContent !== t) el.textContent = t; el.classList.remove('hidden'); }
  function findNear(car) {
    let n = null, nd = 6;
    if (car.speed < 8) for (const ev of EVENTS) { const d = Math.hypot(car.x - ev.start.x, car.z - ev.start.z); if (d < nd) { nd = d; n = ev; } }
    if (n === near) return; near = n;
    $('eventPrompt').classList.toggle('hidden', !n);
    if (n) $('eventPrompt').innerHTML = `<b>${n.name}</b><span>${KIND[n.kind]}</span><em>START<i> · E</i></em>`;
  }
  function begin(id) {
    const ev = eventById(id); if (!ev) return;
    run = startEvent(ev); near = null; last = ''; goT = 0;
    $('eventPrompt').classList.add('hidden'); $('eventHud').classList.remove('hidden'); $('challenge').classList.add('hidden');
    $('btnQuitEvent').classList.remove('hidden');
    $('raceHud').classList.toggle('hidden', ev.kind !== 'race');
    race = ev.kind === 'race' ? createRacers(ev, game.world) : null; game.rivals(race);
    game.place(ev.start);
    count(String(run.count)); hud(game.car(), 0);   // the 3, your place and the lap show straight away, not a frame later
  }
  function quit() {
    run = null; goT = 0; if (race) { race = null; game.rivals(null); }
    for (const id of ['raceHud', 'eventHud', 'countdown', 'btnQuitEvent']) $(id).classList.add('hidden');
    $('challenge').classList.remove('hidden');
  }
  /** E, Enter or a tap on the prompt */
  function use() { if (!run && near) begin(near.id); }
  function hud(car, chain) {
    const ev = run.ev;
    const big = ev.kind === 'race' ? ordinal(run.place) : ev.kind === 'time' ? timeText(run.elapsed) : run.left.toFixed(1);
    if (race) { $('rhLap').textContent = `${run.lap}/${ev.laps}`; $('rhPos').textContent = run.place; $('rhOf').textContent = '/' + (ev.rivals.length + 1); $('rhTime').textContent = timeText(run.elapsed); const b = save.events[ev.id] && save.events[ev.id].lap; $('rhBest').textContent = run.bestLap === null && !b ? '--' : timeText(Math.min(run.bestLap ?? Infinity, b || Infinity)); }
    const small = ev.kind === 'race' ? `checkpoint ${run.next}/${ev.gates.length}` : ev.kind === 'drift' ? `${fmt(run.score + chain)} pts · gold ${fmt(ev.medals[0])}` : `${run.next}/${ev.gates.length} · gold ${valueText(ev, ev.medals[0])}`;
    $('evTime').textContent = big; $('evTime').classList.toggle('low', ev.kind !== 'time' && !race && run.left < 6);
    if (small !== last) { last = small; $('evInfo').textContent = small; }
    // the arrow: which way the next checkpoint is, measured from where the car points
    const g = ev.gates[run.next] || (ev.zone && run.outside > 0 ? ev.zone : null);
    $('evArrow').classList.toggle('hidden', !g);
    if (g) { const a = Math.atan2(g.x - car.x, g.z - car.z) - car.yaw; $('evArrow').style.transform = `rotate(${(-a * 57.2958).toFixed(0)}deg)`; }
    $('evWarn').classList.toggle('hidden', !(run.outside > 0));
  }
  let legend = false;
  const starRow = n => '★'.repeat(n) + `<s>${'★'.repeat(3 - n)}</s>`;
  const goals = ev => ev.medals.map((m, k) => m ? `${ICON[k]} ${valueText(ev, m)}` : '').filter(Boolean).join('   ');
  function done() {
    const r = run, ev = r.ev, res = recordEvent(save, r);
    writeSave(save); game.moneyChanged();
    quit(); run = null;
    const rank = checkRank(save); if (rank) { writeSave(save); game.moneyChanged(); }
    const won = r.medal === 0, stars = r.medal < 0 ? 0 : 3 - r.medal;
    $('resTitle').textContent = r.value === null ? r.reason.toUpperCase() : ev.kind === 'race' ? (won ? 'YOU WIN!' : 'RACE RESULTS') : r.medal >= 0 ? MEDALS[r.medal].toUpperCase() + ' MEDAL' : 'NO MEDAL YET';
    $('resName').textContent = `${ev.name} · ${KIND[ev.kind]}`;
    $('resCup').style.setProperty('--cup', ['#f2b91c', '#b9c4d2', '#c0703a'][r.medal] || '#3a426f');
    $('resMedal').className = 'stars'; $('resMedal').innerHTML = starRow(stars);
    const rows = r.value === null ? [] : ev.kind === 'race' ? [['Position', ordinal(r.value)], ['Time', timeText(r.elapsed)], ['Best lap', timeText(r.bestLap)]] : [[{ time: 'Time', rush: 'Time left', drift: 'Score' }[ev.kind], valueText(ev, r.value)], ['Best', valueText(ev, save.events[ev.id].best) + (res.record ? ' NEW' : '')]];
    rows.push(['Reward', '$ ' + fmt(res.coins), 'gold']); if (rank) rows.push([`New rank: ${rank.rank.name}`, '+$ ' + fmt(rank.bonus), 'gold']);
    $('resTable').innerHTML = rows.map(([a, b, c]) => `<tr><td>${a}</td><td class="${c || ''}">${b}</td></tr>`).join('');
    $('resGoals').textContent = goals(ev);
    legend = !!(rank && rank.legend);
    $('btnRetry').onclick = () => { game.closeResult(); begin(ev.id); };
    game.openResult();
    if (r.medal >= 0) { game.goal('star', 1); game.beep(660); setTimeout(() => game.beep(990), 160); }
  }
  /** the missions screen: one tab per kind, the list with your stars, and the chosen mission on the right */
  function setTab(kind) { tab = kind; chosen = EVENTS.find(e => e.kind === kind).id; }
  function fillList(onStart) {
    for (const b of $('missionTabs').children) { b.classList.toggle('on', b.dataset.k === tab); b.onclick = () => { setTab(b.dataset.k); fillList(onStart); }; }
    const box = $('eventList'); box.innerHTML = '';
    for (const ev of EVENTS.filter(e => e.kind === tab)) {
      const s = save.events[ev.id], b = document.createElement('button'); b.className = 'mRow' + (ev.id === chosen ? ' on' : ''); b.dataset.id = ev.id;
      b.innerHTML = `<span>${ev.name}</span><span class="stars">${starRow(starsOf(save, ev.id))}</span><small>${s ? 'Best ' + valueText(ev, s.best) + (s.lap ? ' · lap ' + timeText(s.lap) : '') : 'Not driven yet'}</small>`;
      b.onclick = () => { chosen = ev.id; fillList(onStart); }; box.appendChild(b);
    }
    const ev = eventById(chosen); game.picture($('mPic'), { lot: 'lot', ringrace: 'ring', ring: 'ring', harbour: 'harbour', duel: 'night', zigzag: 'sunset', downtown: 'downtown', midnight: 'drift', touge: 'mountain', climb: 'mountain', slide: 'mountain' }[ev.id] || 'race');
    $('mDesc').textContent = ev.desc; $('mGoals').textContent = goals(ev); $('mPrize').textContent = `First prize $${fmt(ev.prize[0])}`;
    $('missionStart').onclick = () => onStart(ev.id);
    const n = totalStars(save), r = rankAt(n); $('eventCount').textContent = `${RANKS[r].name}  ★ ${n}/${MAX_STARS}` + (RANKS[r + 1] ? ` · next rank at ${RANKS[r + 1].stars}` : '');
  }
  $('eventPrompt').onclick = use;
  return api;
}
