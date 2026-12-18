// LOST ISLAND: the island's shape. A height grid made from noise, plus everything the game asks about the
// ground: height and slope at any point, which surface it is (sand, grass, rock, dirt), and where water is.
// No graphics here, so it is tested in Node (tests/logic.test.mjs).
import { simplex, fbm, ridged, smoothstep, lerp, clamp } from './noise.js';

export const WORLD = 512;              // the square world is 512 x 512 metres, centred on (0, 0)
export const HALF = WORLD / 2;
export const RES = 256;                // grid cells per side (2 m each)
export const CELL = WORLD / RES;
export const SEA = 0;                  // ocean surface height
export const LAKE = { x: -72, z: -18, r: 30, level: 8.5 };   // the freshwater lake (explored in stage 4)
export const MOUNTAIN = { x: 72, z: -92 };
export const ISLAND_R = 200;

export function createIsland(seed = 7) {
  const n1 = simplex(seed), n2 = simplex(seed + 1), n3 = simplex(seed + 2), n4 = simplex(seed + 3);

  function rawHeight(x, z) {
    const warp = fbm(n1, x * 0.0055, z * 0.0055, 4);
    const r = Math.hypot(x, z) / ISLAND_R;
    // the south side (where the player starts) gets a wider, gentler beach
    const south = smoothstep(-0.2, 0.9, z / ISLAND_R);
    const edge = r + warp * (0.2 - south * 0.08);
    const land = 1 - smoothstep(0.5, 1.08 + south * 0.18, edge);
    // coast profile: steep under water, a wide gentle beach band, then rising inland
    let h = land < 0.3 ? lerp(-18, -2.2, land / 0.3)
      : land < 0.6 ? lerp(-2.2, 1.7, (land - 0.3) / 0.3)
      : lerp(1.7, 4.2, (land - 0.6) / 0.4);
    const hills = fbm(n2, x * 0.011, z * 0.011, 5);
    h += (hills * 5.5 + 5) * smoothstep(0.55, 1, land) * land;
    // small dunes and ripples on land
    h += fbm(n3, x * 0.05, z * 0.05, 3) * 0.35 * smoothstep(-1, 2, h);
    // the mountain (north-east)
    const md = Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z);
    h += (52 * Math.exp(-((md / 52) ** 2)) * (0.75 + 0.3 * ridged(n4, x * 0.025, z * 0.025, 4)) + 14 * Math.exp(-((md / 105) ** 2))) * smoothstep(0.2, 0.7, land);
    // the lake basin, with a rim so the water stays in
    const k = Math.hypot(x - LAKE.x, z - LAKE.z) / LAKE.r;
    if (k < 1.9) {
      const rim = Math.max(h, LAKE.level + 1.0 + 0.8 * fbm(n2, x * 0.05, z * 0.05, 2));
      h = lerp(h, rim, 1 - smoothstep(1.05, 1.85, k));
      h = lerp(h, LAKE.level - 3.2 + k * k * 2.6, 1 - smoothstep(0.62, 1.04, k));
    }
    return h;
  }

  // ---- the grid (heights at grid corners) ----
  const N = RES + 1;
  const heights = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = rawHeight(-HALF + i * CELL, -HALF + j * CELL);

  const at = (i, j) => heights[clamp(j, 0, RES) * N + clamp(i, 0, RES)];

  /** Ground height at any point, exactly on the drawn triangles (each cell is split along the a-d diagonal). */
  function heightAt(x, z) {
    const fx = clamp((x + HALF) / CELL, 0, RES - 1e-6), fz = clamp((z + HALF) / CELL, 0, RES - 1e-6);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    // triangles (a, c, b) and (b, c, d): split along the b-c diagonal
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  /** Surface normal (unit vector) from the grid. */
  function normalAt(x, z) {
    const e = CELL;
    const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
    const nx = -hx, ny = 2 * e, nz = -hz, l = Math.hypot(nx, ny, nz);
    return [nx / l, ny / l, nz / l];
  }
  /** 0 = flat, 1 = vertical */
  const slopeAt = (x, z) => 1 - normalAt(x, z)[1];

  const inLake = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.3 && heightAt(x, z) < LAKE.level;
  /** Height of the water surface over this point (lake or ocean). */
  const waterLevelAt = (x, z) => (inLake(x, z) ? LAKE.level : SEA);
  const waterDepthAt = (x, z) => waterLevelAt(x, z) - heightAt(x, z);

  /** How much of each surface: [sand, grass, rock, dirt], adding up to 1. */
  function surfaceAt(x, z) {
    const h = heightAt(x, z), slope = slopeAt(x, z);
    const patch = fbm(n3, x * 0.03, z * 0.03, 3);
    const lakeShore = Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.25 ? smoothstep(LAKE.level + 1.4, LAKE.level - 0.3, h) : 0;
    const sb = smoothstep(0.3, 0.8, z / ISLAND_R) * 0.9;   // the south beach is wider
    let sand = Math.max(1 - smoothstep(1.4 + sb, 2.7 + sb, h + patch * 0.7), lakeShore * 0.8);
    let rock = Math.max(smoothstep(0.28, 0.5, slope), smoothstep(34, 48, h + patch * 6));
    let dirt = smoothstep(0.25, 0.55, patch) * 0.75 * (1 - sand);
    let grass = Math.max(0, 1 - sand - rock - dirt);
    rock *= 1 - sand * 0.7;
    const sum = sand + grass + rock + dirt;
    return [sand / sum, grass / sum, rock / sum, dirt / sum];
  }
  /** The main surface name (for footstep sounds and placing plants). */
  function surfaceName(x, z) {
    if (waterDepthAt(x, z) > 0.05) return 'water';
    const s = surfaceAt(x, z), names = ['sand', 'grass', 'rock', 'dirt'];
    let best = 0;
    for (let k = 1; k < 4; k++) if (s[k] > s[best]) best = k;
    return names[best];
  }

  return { seed, rawHeight, heights, N, heightAt, normalAt, slopeAt, waterLevelAt, waterDepthAt, inLake, surfaceAt, surfaceName };
}

/** Walks from the island centre towards the south until the ground is a dry beach: the start point. */
export function findBeach(island, angle = Math.PI / 2, wantHeight = 1.2) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  let last = null;
  for (let d = 60; d < HALF - 4; d += 0.5) {
    const x = dx * d, z = dz * d, h = island.heightAt(x, z);
    if (h < wantHeight) return last || { x, z, h };
    last = { x, z, h };
  }
  return { x: 0, z: 120, h: island.heightAt(0, 120) };
}
