// life.mjs <video>: the life meter. How much does every person in every shot really MOVE (0..255, every 4th frame), next to the main character?
// "!" = less than 80 % of him: give that person more to do (rule 42). Works for videos built like ellerton (cast.ts: stage(), people keyed "f|name|..."). About 4 s.
import path from "node:path"; import { fileURLToPath } from "node:url"; import { build } from "esbuild"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), [v = "ellerton", main = "sim"] = process.argv.slice(2);
const src = `import * as THREE from "three"; import { stage } from "./cast"; import { SHOTS, camAt } from "./story"; import { Pen } from "./toon"; import { CW, CH } from "./folk";
const k = 0.09, W = Math.round(CW * k), H = Math.round(CH * k), cv = document.getElementById("c"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true }), out = [], tot = {}, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const s of SHOTS) { const last = {}, sum = {};
  for (let f = s.a; f < s.b; f += 4) for (const p of stage(s.id, f, { pos: new THREE.Vector3(...camAt(s.id, f).pos), right: new THREE.Vector3(1, 0, 0), px: 300 }).places) {
    const n = p.key.split("|")[1]; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.save(); g.setTransform(k, 0, 0, k, 0, 0); p.draw(new Pen(g)); g.restore();
    const d = g.getImageData(0, 0, W, H).data, q = last[n]; if (q) { let a = 0, m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 || q[i + 3] > 40) { m++; a += Math.min(255, Math.abs(d[i] - q[i]) * 0.3 + Math.abs(d[i + 1] - q[i + 1]) * 0.6 + Math.abs(d[i + 2] - q[i + 2]) * 0.1 + Math.abs(d[i + 3] - q[i + 3]) * 0.5); } (sum[n] ??= []).push(a / Math.max(1, m)); } last[n] = d; }
  const av = Object.entries(sum).map(([n, x]) => [n, mean(x)]), m0 = av.find(([n]) => n === MAIN)?.[1] ?? 0; for (const [n, x] of av) (tot[n] ??= []).push(x);
  out.push(s.id + ": " + MAIN + " " + m0.toFixed(0) + " | " + av.filter(([n]) => n !== MAIN).sort((a, b) => a[1] - b[1]).map(([n, x]) => n + " " + x.toFixed(0) + (x < 0.8 * Math.max(m0, 14) ? "!" : "")).join(" ")); }
console.log(out.join("\\n") + "\\nfilm: " + Object.entries(tot).map(([n, x]) => n + " " + mean(x).toFixed(0)).join("  "));`;
const b = await build({ stdin: { contents: src, resolveDir: path.join(root, "src/videos", v), loader: "ts" }, bundle: true, write: false, format: "iife", loader: { ".json": "json" }, define: { MAIN: JSON.stringify(main) }, logLevel: "error" });
const br = await chromium.launch(), pg = await br.newPage(); pg.on("console", (m) => console.log(m.text())); pg.on("pageerror", (e) => console.log("ERR", e.message)); await pg.setContent("<canvas id=c></canvas>"); await pg.addScriptTag({ content: b.outputFiles[0].text }); await br.close();
