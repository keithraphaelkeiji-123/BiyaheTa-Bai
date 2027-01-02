// Scene audit: checks a short's 3D scene from its own code, before anything is rendered (seconds, not hours).
// Usage: node scripts/scene_audit.mjs <video> [outdir] [--step N]
//   <video> = folder under src/videos (e.g. zanzibar). Writes <outdir>/scene_audit.json + .md; exit 1 on any FAIL.
// It poses the real World for every frame (no rendering) in headless Chromium and checks:
//   FAIL camera-inside      camera inside closed geometry (most rays out of it hit back faces first)
//   FAIL wall-at-lens       a surface closer than 0.25 m straight ahead (cut by the near plane / fills the lens)
//   FAIL card-in-lens       a character card closer than 0.8 m and on screen
//   FAIL z-fight            two same-facing surfaces whose gap is under 2 depth-buffer steps at a distance where a
//                           shot sees them (24-bit depth, near 0.05: about 0.01 m at 50 m, 0.04 m at 100 m)
//   WARN coplanar           two same-facing surfaces exactly in one plane (often hidden or stable; check the strip)
//   WARN face-at-edge       a character's head cut by the left/right frame edge for >= 0.5 s
//   WARN foreground-card    a big card much closer than the focus point (blocks the subject)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // the globally installed Playwright (CommonJS)

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = process.argv.slice(2);
const step = Number((args.find((a) => a.startsWith("--step=")) ?? "--step=1").split("=")[1]);
const [video, outArg] = args.filter((a) => !a.startsWith("--"));
if (!video) { console.error("usage: node scripts/scene_audit.mjs <video> [outdir] [--step=N]"); process.exit(2); }
const vdir = path.join(root, "src/videos", video);
const out = path.resolve(outArg ?? path.join(root, "out/qa", video));
fs.mkdirSync(out, { recursive: true });

const entry = `
import * as THREE from "three";
import * as W from "./world";
import * as S from "./story";
const NEAR = 0.05, BITS = 2 ** 24;
const depthStep = (d, near) => (d * d) / (near * BITS); // near: what the video itself sets on the camera
export async function run(o) {
  const kit = await (W.loadKit ? W.loadKit() : Promise.resolve({}));
  const world = new W.World(kit, 512);
  const scene = new THREE.Scene(); scene.add(world.root);
  const cam = new THREE.PerspectiveCamera(40, 1080 / 1920, NEAR, 1500);
  const N = S.OUT_FRAMES ?? S.TOTAL, SH = S.SHOTS;
  const layers = (f) => (S.layersAt ? S.layersAt(f) : [{ id: S.shotAt(f).id, alpha: 1 }]);
  const issues = [];
  const actorSet = new Set(), skip = new Set();
  const isVis = (o3) => { for (let p = o3; p; p = p.parent) if (!p.visible) return false; return true; };
  // every material double-sided for the audit, so rays can tell inside (back face) from outside
  scene.traverse((m) => { if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { if (x.userData.sheet === undefined) x.userData.sheet = x.side === THREE.DoubleSide; x.side = THREE.DoubleSide; }); });
  const pose = (id, f) => { const focus = world.update(id, f, cam, scene); scene.updateMatrixWorld(true); return focus; };
  // ---------- per frame: cards and camera ----------
  const ray = new THREE.Raycaster(); ray.near = 0; ray.far = 3;
  const faceSpan = new Map();
  const v = new THREE.Vector3(), nW = new THREE.Vector3();
  const flushFace = (key, end) => { const s = faceSpan.get(key); if (s && s.n >= 15) issues.push({ sev: "WARN", type: "face-at-edge", shot: s.shot, frames: [s.a, end], detail: "card " + s.card + " head cut by the " + s.side + " edge" }); faceSpan.delete(key); };
  let solids = null, solidsShot = -1;
  for (let f = o.from; f < Math.min(N, o.to); f += o.step) {
    const seenF = new Set();
    for (const l of layers(f)) {
      if (l.alpha < 0.3) continue;
      const focus = pose(l.id, f), shot = l.id;
      const fd = cam.position.distanceTo(focus);
      const actors = (world.actors ?? []).filter((a) => a.mesh && isVis(a.mesh));
      actors.forEach((a) => actorSet.add(a.mesh));
      for (const e of [...(world.fxs ?? []), ...(world.clouds ?? [])]) actorSet.add(e.mesh ?? e);
      const seen = new Set();
      for (const a of actors) {
        const m = a.mesh; m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox, card = a.r?.key ?? "?";
        const c = new THREE.Vector3(); bb.getCenter(c); m.localToWorld(c);
        const d = c.distanceTo(cam.position);
        const P = (x, y) => { v.set(x, y, 0); m.localToWorld(v); const vv = v.clone().applyMatrix4(cam.matrixWorldInverse); const behind = vv.z > 0; v.project(cam); return { x: v.x, y: v.y, behind }; };
        const yH = bb.min.y + (bb.max.y - bb.min.y) * 0.62;
        const pts = [P(bb.min.x, bb.min.y), P(bb.max.x, bb.min.y), P(bb.min.x, bb.max.y), P(bb.max.x, bb.max.y)];
        if (pts.every((p) => p.behind)) continue;
        const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
        const onScreen = Math.max(...xs) > -1 && Math.min(...xs) < 1 && Math.max(...ys) > -1 && Math.min(...ys) < 1;
        if (!onScreen) continue;
        if (d < 0.8) issues.push({ sev: "FAIL", type: "card-in-lens", shot, frames: [f, f], detail: card + " at " + d.toFixed(2) + " m" });
        const hgt = Math.max(...ys) - Math.min(...ys);
        if (hgt > 1.2 && d < 0.5 * fd) issues.push({ sev: "WARN", type: "foreground-card", shot, frames: [f, f], detail: card + " at " + d.toFixed(1) + " m, focus " + fd.toFixed(1) + " m" });
        // the head sits in the middle of the card (arms and props fill the sides), so test the centre 56 % of its width
        const cx = (bb.min.x + bb.max.x) / 2, hw = (bb.max.x - bb.min.x) * 0.28;
        const hp = [P(cx - hw, yH), P(cx + hw, yH), P(cx - hw, bb.max.y), P(cx + hw, bb.max.y)];
        const hx = hp.map((p) => p.x), hy = hp.map((p) => p.y);
        const x0 = Math.min(...hx), x1 = Math.max(...hx), y0 = Math.min(...hy), y1 = Math.max(...hy);
        const side = x0 < -1 && x1 > -1 ? "left" : x0 < 1 && x1 > 1 ? "right" : null;
        if (side && y1 > -1 && y0 < 1 && y1 - y0 > 0.08 && !hp.some((p) => p.behind)) {
          const key = shot + ":" + card + ":" + side; seen.add(key);
          const s = faceSpan.get(key); if (s) s.n += o.step; else faceSpan.set(key, { a: f, n: o.step, shot, card, side });
        }
      }
      for (const k of seen) seenF.add(k);
      // camera checks every 3rd frame: rays against the set (no cards, effects, sky)
      if (f % (3 * o.step) === 0) {
        if (solidsShot !== shot) {
          solids = []; solidsShot = shot;
          world.root.traverse((m) => { if (m.isMesh && isVis(m) && !actorSet.has(m) && !(m.material && m.material.isShaderMaterial) && m.geometry?.attributes?.position && !m.isSprite) solids.push(m); });
          solids = solids.filter((m) => { m.geometry.computeBoundingSphere(); return m.geometry.boundingSphere.radius < 400; });
        }
        const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
        const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
        const dirs = [fwd, fwd.clone().negate(), right, right.clone().negate(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0)];
        let back = 0, ahead = Infinity, what = "";
        const label = (h) => { const mt = Array.isArray(h.object.material) ? h.object.material[h.face.materialIndex ?? 0] : h.object.material; return (h.object.name || h.object.geometry.type.replace("Geometry", "")) + "#" + (mt?.color ? mt.color.getHexString() : "") + " at [" + h.point.toArray().map((x) => x.toFixed(1)) + "]"; };
        dirs.forEach((dir, i) => {
          ray.set(cam.position, dir); ray.far = i === 0 ? 3 : 60;
          const hit = ray.intersectObjects(solids, false).find((h) => h.object.visible && h.face);
          if (!hit) return;
          nW.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
          // a thin double-sided sheet (tent cloth) has no inside: its back only counts when it is within 1 m of the lens
          const hm = Array.isArray(hit.object.material) ? hit.object.material[hit.face.materialIndex ?? 0] : hit.object.material;
          if (nW.dot(dir) > 0.05 && !(hm?.userData.sheet && hit.distance > 1)) { back++; if (!what) what = label(hit); }
          if (i === 0) { ahead = hit.distance; if (hit.distance < 0.25) what = label(hit); }
        });
        if (back >= 4) issues.push({ sev: "FAIL", type: "camera-inside", shot, frames: [f, f], detail: back + "/6 rays hit back faces, inside " + what + ", camera [" + cam.position.toArray().map((x) => x.toFixed(2)) + "]" });
        if (ahead < 0.25) issues.push({ sev: "FAIL", type: "wall-at-lens", shot, frames: [f, f], detail: "surface " + ahead.toFixed(2) + " m ahead: " + what });
      }
    }
    for (const k of [...faceSpan.keys()]) if (!seenF.has(k)) flushFace(k, f - o.step);
  }
  for (const k of [...faceSpan.keys()]) flushFace(k, Math.min(N, o.to) - 1);
  // ---------- per shot: z-fighting (only what that shot really shows: sets hide far zones, vehicles come and go) ----------
  const bySet = new Map();
  for (const s of SH) { if (s.a < o.from || s.a >= o.to) continue; const k = "shot" + s.id; if (!bySet.has(k)) bySet.set(k, []); bySet.get(k).push(s); }
  let tris = 0;
  for (const [setName, shots] of bySet) {
    const s0 = shots[0]; pose(s0.id, Math.floor((s0.a + s0.b) / 2));
    const T = [];
    world.root.traverse((m) => {
      if (!m.isMesh || !isVis(m) || actorSet.has(m) || m.isSprite || (m.material && m.material.isShaderMaterial)) return;
      const g = m.geometry, pos = g.attributes?.position; if (!pos) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const idx = g.index, groups = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
      const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
      for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0]; if (!mat || mat.visible === false) continue;
        const po = mat.polygonOffset && (mat.polygonOffsetFactor || mat.polygonOffsetUnits);
        const dw = mat.depthWrite === false || mat.transparent;
        for (let i = gr.start; i + 2 < gr.start + gr.count; i += 3) {
          const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
          A.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld); B.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld); C.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
          e1.subVectors(B, A); e2.subVectors(C, A); const n = new THREE.Vector3().crossVectors(e1, e2); const ar = n.length() / 2;
          if (ar < 0.004) continue; n.normalize();
          T.push({ a: A.clone(), b: B.clone(), c: C.clone(), n, d: n.dot(A), src: m.uuid + ":" + (gr.materialIndex ?? 0), name: (m.name || m.parent?.name || m.geometry.type.replace("Geometry", "")) + "#" + (mat.color ? mat.color.getHexString() : "") + (mat.map ? "+tex" : ""), po, dw });
        }
      }
    });
    tris += T.length;
    for (const t of T) { t.mx = (t.a.x + t.b.x + t.c.x) / 3; t.my = (t.a.y + t.b.y + t.c.y) / 3; t.mz = (t.a.z + t.b.z + t.c.z) / 3; t.R = Math.sqrt(Math.max(...[t.a, t.b, t.c].map((q) => (q.x - t.mx) ** 2 + (q.y - t.my) ** 2 + (q.z - t.mz) ** 2))); }
    const key = (t, dd) => Math.round(t.n.x * 40) + "," + Math.round(t.n.y * 40) + "," + Math.round(t.n.z * 40) + "," + (Math.floor(t.d / 0.06) + dd);
    const H = new Map();
    T.forEach((t, i) => { const k = key(t, 0); if (!H.has(k)) H.set(k, []); H.get(k).push(i); });
    const cams = [];
    for (const s of shots) for (let f = s.a; f < s.b; f += 10) { pose(s.id, f); cams.push({ pos: cam.position.clone(), m: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), shot: s.id, f }); }
    const fr = new THREE.Frustum();
    const found = new Map();
    T.forEach((t, i) => {
      for (const dd of [-1, 0, 1]) {
        for (const j of H.get(key(t, dd)) ?? []) {
          if (j <= i) continue; const u = T[j];
          { const dx = t.mx - u.mx, dy = t.my - u.my, dz = t.mz - u.mz, R = t.R + u.R + 0.1; if (dx * dx + dy * dy + dz * dz > R * R) continue; } // too far apart to overlap (dense flat terrain ran out of memory without this)
          const self = u.src === t.src; if (t.n.dot(u.n) < 0.9995 || t.po || u.po || t.dw || u.dw) continue;
          if (Math.abs(t.d - u.d) > 0.5) continue;
          // overlap in the plane: clip triangle u against triangle t (both projected onto t's plane basis)
          const ax = Math.abs(t.n.x) > 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
          const e1 = new THREE.Vector3().crossVectors(t.n, ax).normalize(), e2 = new THREE.Vector3().crossVectors(t.n, e1);
          const to2 = (p) => [p.dot(e1), p.dot(e2)];
          let poly = [u.a, u.b, u.c].map(to2); const tri = [t.a, t.b, t.c].map(to2);
          const sgn = Math.sign((tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]));
          for (let k = 0; k < 3 && poly.length; k++) {
            const p = tri[k], q = tri[(k + 1) % 3]; const side = (r) => sgn * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
            const np = [];
            for (let z = 0; z < poly.length; z++) {
              const r = poly[z], s2 = poly[(z + 1) % poly.length], sr = side(r), ss = side(s2);
              if (sr >= 0) np.push(r);
              if ((sr >= 0) !== (ss >= 0)) { const k2 = sr / (sr - ss); np.push([r[0] + (s2[0] - r[0]) * k2, r[1] + (s2[1] - r[1]) * k2]); }
            }
            poly = np;
          }
          let area = 0; for (let z = 0; z < poly.length; z++) { const p = poly[z], q = poly[(z + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
          area = Math.abs(area) / 2; if (area < 0.003) continue;
          const cen = new THREE.Vector3(); poly.forEach((p) => cen.addScaledVector(e1, p[0] / poly.length).addScaledVector(e2, p[1] / poly.length)); cen.addScaledVector(t.n, t.d);
          const gap = Math.abs(u.n.dot(cen) - u.d); if (gap > 0.06 || (self && (area < 0.15 || gap > 0.004))) continue; // same colour, same mesh: no colour fight, but the ink pass sprinkles blinking dots along it (eggnog capitol steps)
          // measured at the overlap, not at the origin
          let worst = null;
          for (const c of cams) {
            fr.setFromProjectionMatrix(c.m); if (!fr.containsPoint(cen)) continue;
            const toCam = c.pos.clone().sub(cen); if (toCam.dot(t.n) <= 0) continue; // seen from behind: neither face shows
            const D = toCam.length(), need = 2 * depthStep(D, cam.near), ratio = gap / need;
            if (!worst || ratio < worst.ratio) worst = { ratio, D, shot: c.shot, f: c.f };
          }
          if (!worst || worst.ratio >= 1) continue;
          const k3 = [t.src, u.src].sort().join("|") + "@" + worst.shot + (self ? "s" + cen.toArray().map((x) => Math.round(x / 2)).join() : "");
          const prev = found.get(k3);
          if (!prev || worst.ratio < prev.ratio) found.set(k3, { ...worst, self, gap, area: (prev?.area ?? 0) + area, at: cen.toArray().map((x) => +x.toFixed(2)), names: [t.name, u.name], dbg: o.debug ? [t, u].map((q) => "n" + q.n.toArray().map((x) => x.toFixed(2)) + " " + [q.a, q.b, q.c].map((p) => p.toArray().map((x) => x.toFixed(2)).join(",")).join(" | ")).join(" ;; ") : "" });
          else prev.area += area;
        }
      }
    });
    for (const z of found.values()) issues.push({ sev: z.self || z.gap < 1e-4 ? "WARN" : "FAIL", type: z.self ? "same-plane-overlap" : z.gap < 1e-4 ? "coplanar" : "z-fight", shot: z.shot, frames: [z.f, z.f], detail: "gap " + z.gap.toFixed(3) + " m seen from " + z.D.toFixed(0) + " m (needs >= " + (2 * depthStep(z.D, cam.near)).toFixed(3) + " m), " + z.area.toFixed(2) + " m2 at [" + z.at + "] " + z.names.join(" vs ") + (z.dbg ? " DBG " + z.dbg : "") });
  }
  const xf = S.XFADE ?? {};
  return { video: o.video, frames: N, shots: SH.length, shotList: SH.map((s) => ({ id: s.id, a: s.a, b: s.b, xfade: xf[s.id] ?? 0 })), flash: S.FLASH_AT ?? -100, triangles: tris, issues };
}
`;
const res = await build({ stdin: { contents: entry, resolveDir: vdir, loader: "js" }, bundle: true, format: "iife", globalName: "AUDIT", write: false, platform: "browser", logLevel: "error", loader: { ".json": "json", ".png": "dataurl", ".jpg": "dataurl" } });
const code = res.outputFiles[0].text;
const errs = [], t0 = Date.now(), from = +(process.env.FROM ?? 0), to = +(process.env.TO ?? 1e9);
const audit = async (from, to) => {
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ content: code });
  const r = await page.evaluate((o) => window.AUDIT.run(o), { step, video, from, to, debug: !!process.env.AUDIT_DEBUG });
  await browser.close(); return r;
};
// three parts at the same time, cut at shot starts so no span is split
const rep = await audit(0, 0), last = Math.min(to, rep.frames), third = (last - from) / 3;
const cut = (x) => { const a = rep.shotList.map((q) => q.a).reduce((p, q) => (Math.abs(q - x) < Math.abs(p - x) ? q : p)); return Math.min(last, Math.max(from, a - (a % (3 * step)))); };
const ends = [from, cut(from + third), cut(from + 2 * third), last];
const parts = await Promise.all([0, 1, 2].map((k) => audit(ends[k], ends[k + 1])));
rep.issues = parts.flatMap((r) => r.issues); rep.triangles = parts.reduce((n, r) => n + r.triangles, 0);
if (errs.length) console.error("page errors:", errs.slice(0, 3));
// merge consecutive identical issues into spans
const merged = [];
for (const i of rep.issues.sort((a, b) => a.type.localeCompare(b.type) || a.shot - b.shot || a.frames[0] - b.frames[0])) {
  const p = merged[merged.length - 1];
  if (p && p.type === i.type && p.shot === i.shot && i.type !== "z-fight" && i.type !== "coplanar" && i.type !== "same-plane-overlap" && i.frames[0] - p.frames[1] <= 3 * step + 1) { p.frames[1] = i.frames[1]; p.n++; }
  else merged.push({ ...i, frames: [...i.frames], n: 1 });
}
rep.issues = merged;
const fails = merged.filter((i) => i.sev === "FAIL"), warns = merged.filter((i) => i.sev === "WARN");
rep.verdict = fails.length ? "FAIL" : "PASS";
fs.writeFileSync(path.join(out, "scene_audit.json"), JSON.stringify(rep, null, 1));
const lines = [`# Scene audit: ${video}`, `${rep.verdict}: ${fails.length} fail, ${warns.length} warn (${rep.frames} frames, ${rep.shots} shots, ${rep.triangles} triangles, ${((Date.now() - t0) / 1000).toFixed(0)} s)`, ""];
for (const i of merged) lines.push(`- ${i.sev} ${i.type} shot ${i.shot} f${i.frames[0]}-${i.frames[1]}: ${i.detail}`);
fs.writeFileSync(path.join(out, "scene_audit.md"), lines.join("\n") + "\n");
console.log(lines.slice(0, 60).join("\n"));
process.exit(fails.length ? 1 : 0);
