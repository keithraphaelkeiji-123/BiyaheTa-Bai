// LOST ISLAND: the places to discover (stage 4) and the jungle paths between them. No graphics here, so it is
// tested in Node. The island is the same for every player (seed 7), so the places and paths are fixed points that
// were chosen on the real terrain: flat ground for the camp and the ruins, the real lake shore for the jetty, the
// highest point for the summit. The paths follow the gentlest slopes (worked out once with a path search).

// x, z in metres; r = how close you must come to discover it
export const PLACES = {
  camp: { name: 'The Abandoned Camp', x: -62, z: 41, r: 13, hint: 'Old tents in a jungle clearing, west of the beach path' },
  lake: { name: 'The Old Jetty', x: -68, z: 5.7, r: 10, hint: 'A wooden jetty on the south shore of the lake' },
  summit: { name: 'The Summit', x: 85, z: -87.5, r: 9, hint: 'The lookout at the top of the mountain, north-east' },
  cave: { name: 'The Hidden Cave', x: 27, z: -44, r: 7, hint: 'A cave in the mountain\'s western slope' },
  ruins: { name: 'The Secret Ruins', x: -27, z: -130, r: 18, hint: 'Ancient stones far to the north, past the lake' }
};
export const PLACE_IDS = Object.keys(PLACES);

// The trails, as corner points [x, z]. 'beach' starts at the castaway's first camp on the south beach.
export const PATHS = {
  beach: [[-16, 155], [-19, 119], [-34, 95], [-34, 89], [-58, 59], [-61, 41]],
  lake: [[-61, 41], [-61, 17], [-67, 5]],
  ruins: [[-67, 5], [-55, 8], [-40, -7], [-40, -106], [-37, -118], [-28, -130]],
  mountain: [[-14.5, 155], [26, 110], [32, 98], [32, 84.5], [39.5, 74], [41, 35], [62, 2], [83, -19], [98, -43], [101, -65.5], [96.5, -70], [96.5, -82], [84.5, -88]]
};
export const PATH_WIDTH = 1.7;   // half-width of the worn dirt, metres

/** Distance from (x, z) to the nearest path (metres). */
export function pathDistance(x, z) {
  let best = Infinity;
  for (const pts of Object.values(PATHS)) for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
/** 0..1: how worn the path is here (1 in the middle of a trail). */
export function pathWeight(x, z) {
  const d = pathDistance(x, z);
  return d >= PATH_WIDTH + 1 ? 0 : d <= PATH_WIDTH - 0.6 ? 1 : 1 - (d - (PATH_WIDTH - 0.6)) / 1.6;
}

/** Points along a path every `step` metres (for trail markers). */
export function along(pts, step) {
  const out = [];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
    for (let d = carry; d < len; d += step) out.push({ x: ax + (bx - ax) * d / len, z: az + (bz - az) * d / len, dir: Math.atan2(bx - ax, bz - az) });
    carry = (carry - len) % step; if (carry < 0) carry += step;
  }
  return out;
}

// Ground that is cleared of trees, bushes and big rocks (around buildings and on the trails), radius in metres
export const CLEARINGS = [
  { x: PLACES.camp.x, z: PLACES.camp.z, r: 12 },
  { x: -66, z: 9, r: 5 },                       // the jetty's landing
  { x: PLACES.summit.x, z: PLACES.summit.z, r: 6 },
  { x: PLACES.cave.x, z: PLACES.cave.z, r: 7 },
  { x: PLACES.ruins.x, z: PLACES.ruins.z, r: 17 }
];
export const isCleared = (x, z, extra = 0) => pathDistance(x, z) < PATH_WIDTH + 0.6 + extra || CLEARINGS.some(c => Math.hypot(x - c.x, z - c.z) < c.r + extra);

// ---- the three carved stones and the ruins door ----
// Each marked stone stands at a place; touching all three wakes the symbols on the ruins door.
export const MARKS = {
  camp: { x: -55.5, z: 45.5, symbol: 'wave', name: 'the wave' },
  lake: { x: -63.5, z: 10.5, symbol: 'eye', name: 'the eye' },
  summit: { x: 82.5, z: -85.8, symbol: 'star', name: 'the star' }
};
export const MARK_IDS = Object.keys(MARKS);
// the temple: a stone hall north of the clearing, its door in the south wall, facing the path
export const TEMPLE = { x: -27, z: -137.5, w: 8, d: 9 };   // centre, width (x) and depth (z) in metres
export const RUINS_DOOR = { x: TEMPLE.x, z: TEMPLE.z + TEMPLE.d / 2 };
export const canOpenRuins = marks => MARK_IDS.every(id => marks.includes(id));

// ---- supplies left behind (opened once) ----
export const LOOT = {
  'crate-camp': { x: -66.5, z: 46, label: 'Search the supply crate', gives: { fiber: 6, stick: 3, wood: 4, flask: 1 }, text: 'An old expedition crate: rope fiber, sticks, wood and a flask' },
  'chest-cave': { x: 27.35, z: -45.9, label: 'Open the sea chest', gives: { coins: 24, cookedfish: 2, waterflask: 1 }, text: 'A sailor\'s sea chest: old gold coins and supplies' },
  'altar-ruins': { x: -27, z: -140.6, label: 'Take the blue idol', gives: { idol: 1 }, text: 'A small stone idol. Blue light moves inside it', needsOpen: true }
};

// ---- journal pages found at the places (journal text is in story.js) ----
export const PAGES = {
  'note-camp-2': { x: -60, z: 38, place: 'camp' },
  'note-lake-3': { x: -66.2, z: 12.5, place: 'lake' },
  'note-summit-4': { x: 86.8, z: -86.2, place: 'summit' },
  'note-cave-5': { x: 28.9, z: -44.4, place: 'cave' },
  'note-ruins-6': { x: -25.3, z: -140.2, place: 'ruins', inside: true }
};

// ---- the jetty on the lake: planks you can walk on, out over the water ----
// It starts on the south shore and runs toward the lake's centre. dir = unit vector along it.
export const JETTY = (() => {
  const x0 = -67.7, z0 = 7.7, cx = -72, cz = -18, l = Math.hypot(cx - x0, cz - z0);
  return { x0, z0, dx: (cx - x0) / l, dz: (cz - z0) / l, len: 12.5, half: 0.95, top: 9.15 };
})();
/** Height of the jetty's planks at (x, z), or -Infinity when not on it. */
export function deckAt(x, z) {
  const J = JETTY, rx = x - J.x0, rz = z - J.z0;
  const along = rx * J.dx + rz * J.dz, side = -rx * J.dz + rz * J.dx;
  return along >= -0.4 && along <= J.len && Math.abs(side) <= J.half ? J.top : -Infinity;
}
// the cave: a rock shelter whose opening faces down the slope (south-west)
export const CAVE = { x: PLACES.cave.x, z: PLACES.cave.z, yaw: -Math.PI / 4, r: 4.2 };

/** Inside the temple or the cave the camera must stay close (it would end up inside the walls): the largest
 * camera distance allowed here, or Infinity outside. */
export function interiorAt(x, z) {
  if (Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 + 0.3 && Math.abs(z - TEMPLE.z) < TEMPLE.d / 2 + 0.3) return 2.3;
  if (Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.r + 0.4) return 2.4;
  return Infinity;
}

/** Places you are close enough to discover that are not found yet. */
export function newlyFound(x, z, found) {
  const out = [];
  for (const id of PLACE_IDS) { const p = PLACES[id]; if (!found.includes(id) && Math.hypot(x - p.x, z - p.z) < p.r) out.push(id); }
  return out;
}
