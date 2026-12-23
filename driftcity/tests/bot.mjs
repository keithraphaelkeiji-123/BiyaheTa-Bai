// A computer driver for the tests: drives an event's route with the real car physics and the real city, using
// only gas, brake and steering (the same driver the race rivals use, core/racers.js, alone on the road). It is
// careful rather than fast, so a medal it can win is a fair medal.
import { startEvent, updateEvent } from '../web/js/core/events.js';
import { createVehicle, updateVehicle, collideCar } from '../web/js/core/vehicle.js';
import { createRacers, driverInput } from '../web/js/core/racers.js';

/** rivals: true to race against them (kind 'race') */
export function driveEvent(ev, spec, w, wet = 1, rivals = false) {
  const race = rivals && ev.rivals ? createRacers(ev, { heightAt: w.heightAt, gripAt: w.gripAt, gradAt: w.gradAt, nearby: w.nearby, wetGrip: wet }) : null;
  const world = { heightAt: w.heightAt, gripAt: w.gripAt, gradAt: w.gradAt, wetGrip: wet, collide: c => { collideCar(c, w.nearby); if (race) race.collide(c); } };
  const c = createVehicle({ ...spec, assist: 1 }, ev.start), run = startEvent(ev); run.phase = 'run';
  let hits = 0, t = 0; const splits = [];
  while (t < 300 && run.phase !== 'done') {
    if (race) race.update(1 / 60, run.elapsed, c);
    updateVehicle(c, driverInput(c, ev, run.next, { wet }), 1 / 60, world);
    if (c.impact > 2) hits++;
    const e = updateEvent(run, c, 1 / 60, 0, 0, race ? race.place(run.next, c.x, c.z) : 1); if (e === 'gate' || e === 'lap') splits.push(Math.round(t * 10) / 10);
    t += 1 / 60;
  }
  return { run, hits, t, splits, race, at: [c.x, c.z] };
}
