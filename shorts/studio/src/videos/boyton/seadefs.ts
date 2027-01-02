// The sea of every place and the ground of the cove (plain numbers: the camera, the cast and the 3D sets all use them).
import { SeaDef } from "./sea";
export const lerpN = (a: number, b: number, k: number) => a + (b - a) * k, ss = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export const nz = (x: number, z: number) => Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27 - 0.4) * 0.5 + Math.sin(x * 0.73 - z * 0.41) * 0.3 + Math.sin(x * 1.7 + z * 1.3 + 2) * 0.2;
/** height of the ground; the sea lies at z < 0 (level y = 0), the village behind z = 12 */
export const bedC = (x: number, z: number) => { const q = z + 1.1 * Math.sin(x * 0.21) + 0.6 * Math.sin(x * 0.57 + 1), side = ss(13, 30, Math.abs(x + 1) + 2.0 * nz(z * 0.5, x * 0.2)); return (q < 0 ? Math.max(-5, q * 0.17) : q * 0.1) + 0.75 * ss(9.6, 12.4, q) + side * (7.5 + 4 * nz(x * 0.6, z * 0.5)) * ss(-52, -14, z + 6 * nz(x, 3)) + ss(25, 66, z) * 17 + 0.16 * nz(x * 2, z * 2) * ss(6, 14, z); };
export const SEA_OF: Record<string, SeaDef> = { ship: { y: -4.2, amp: 1.1, vx: 5 }, sea: { y: 0, amp: 1.2 }, cove: { y: 0, amp: 0.95, bed: bedC }, channel: { y: 0, amp: 0.9 }, now: { y: -8.5, amp: 1, vx: 6 } };
