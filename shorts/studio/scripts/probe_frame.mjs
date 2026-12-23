// probe: list visible actors/fx (key, position, castShadow) and sun/shadow state for given frames.  node scripts/probe_frame.mjs <video> f1,f2
import path from "node:path"; import { fileURLToPath } from "node:url"; import { build } from "esbuild"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [video, frames] = process.argv.slice(2); const vdir = path.join(root, "src/videos", video);
const entry = `import * as THREE from "three"; import * as W from "./world"; import * as S from "./story";
export async function run(fr) { const kit = await W.loadKit(); const world = new W.World(kit, 512); const scene = new THREE.Scene(); scene.add(world.root);
 const cam = new THREE.PerspectiveCamera(40, 1080/1920, 0.05, 1500); const out = {};
 const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
 for (const f of fr) { const id = S.shotAt(f).id; world.update(id, f, cam, scene); scene.updateMatrixWorld(true); const L = [];
  scene.traverse((m) => { if (m.isMesh && vis(m) && m.castShadow && !m.geometry.boundingSphere?.radius) m.geometry.computeBoundingSphere(); if (m.isMesh && vis(m)) { const c = m.geometry.boundingSphere ? m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld) : null; L.push([m.name || (m.material && m.material.map && m.material.map.name) || m.uuid.slice(0,6), m.castShadow ? "C" : "-", c ? c.toArray().map((x) => x.toFixed(1)).join(",") : "", (m.geometry.boundingSphere?.radius ?? 0).toFixed(1)]); } });
  const sun = scene.getObjectByProperty("isDirectionalLight", true); out[f] = { id, cam: cam.position.toArray().map((x) => x.toFixed(2)), n: L.length, sun: sun ? [sun.position.toArray().map((x)=>x.toFixed(1)), sun.intensity, sun.shadow.camera.right] : null, L: L.map((x) => x.join(" ")) }; }
 return out; }`;
const res = await build({ stdin: { contents: entry, resolveDir: vdir, loader: "js" }, bundle: true, format: "iife", globalName: "P", write: false, platform: "browser", logLevel: "error", loader: { ".json": "json" } });
const browser = await chromium.launch(); const page = await browser.newPage(); page.on("pageerror", (e) => console.log("ERR", e.message));
await page.setContent("<html><body></body></html>"); await page.addScriptTag({ content: res.outputFiles[0].text });
const r = await page.evaluate((fr) => window.P.run(fr), frames.split(",").map(Number)); await browser.close();
const fs = Object.keys(r); for (const f of fs) console.log(f, JSON.stringify({ id: r[f].id, cam: r[f].cam, n: r[f].n, sun: r[f].sun }));
const a = new Set(r[fs[0]].L), b = new Set(r[fs[1]].L);
console.log("only in", fs[0]); for (const x of a) if (!b.has(x)) console.log("  ", x);
console.log("only in", fs[1]); for (const x of b) if (!a.has(x)) console.log("  ", x);
