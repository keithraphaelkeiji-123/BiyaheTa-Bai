// restyle.mjs <video>: plugs the swap kit (src/restyle) into an old video, once: new people, new lines, flat light, shadows for all, clean cuts.
// Story, timing, sets and voice stay. Prints every step it could NOT do (then fix that one by hand).
import fs from "node:fs"; import { execSync } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
const v = process.argv[2], root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/videos"), D = path.join(root, v), N = path.join(root, "ellerton"), rd = (f) => fs.readFileSync(path.join(D, f), "utf8");
if (rd("cast.ts").includes("restyle/kit")) { console.log("already done"); process.exit(1); }
const edit = (f, L) => { let s = rd(f); for (const [name, a, b] of L) { const t = s.replace(a, b); if (t === s) console.log(`  NOT DONE ${f}: ${name}`); s = t; } fs.writeFileSync(path.join(D, f), s); };
// the old videos all have the same copy of these; a different one is kept
const same = (f) => { const o = rd(f), e = execSync(`git show d518138:./erfurt/${f}`, { cwd: root, encoding: "utf8" }); if (o === e) fs.copyFileSync(path.join(N, f), path.join(D, f)); else console.log(`  OWN VERSION kept: ${f}`); };
for (const f of ["ink.ts", "cardshade.ts", "shade.ts", "lights.ts", "grade.ts", "build.ts"]) same(f);
edit("toon.ts", [["props", "const PROP_DRAW:", "export const PROP_DRAW:"], ["hold things of the set", "export type FrontOpts = {", "export type FrontOpts = {\n  /** left / right hand holds a thing of the set: metres right of and above the feet */\n  gl?: P2; gr?: P2; over?: boolean;\n  /** his mouth at frame f: he speaks the narrator's words */\n  say?: (f: number) => [number, number, boolean] | null;"], ["two hands", "const drawTwoHand =", "export const drawTwoHand ="]]);
edit("cast.ts", [
  ["import", /import \{ NOINK \} from "\.\/ink";/, 'import { NOINK } from "./ink";\nimport { BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";\nimport { PROP_DRAW, drawTwoHand } from "./toon";'],
  ["body size", /const BODY = \(\(\) => \{[^\n]*\n/, "const BODY = KBODY;\n"],
  ["person", /(const person = [^\n]*=> \{\n)/, "$1  if (KBODY) return swap(cam, who, x, y, z, view, fo, so, scale);\n"],
  ["puffs", /const smokeDraw = \(seed[^\n]*\n(  [^\n]*\n)*\};\n/, "const smokeDraw = puffDraw;\n"],
  ["puffs hide lines", "w, h: hh, ...extra });", "w, h: hh, ...extra, ...((draw as { hard?: boolean }).hard ? { soft: false } : {}) });"],
  ["walkers hold things too", "{ side: true, mirror: v.mirror }, {}, {", "{ side: true, mirror: v.mirror }, fo, {"],
  ["stage", "export const stage = (", "const stage0 = ("],
  ["fx shadow", "this.mesh = new THREE.Mesh(CARD, this.mat);", "this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.customDepthMaterial = this.dmat;"],
  ["fx depth", "blob: THREE.MeshBasicMaterial; r: Req | null = null;", "blob: THREE.MeshBasicMaterial; r: Req | null = null;\n  dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });"],
  ["fx bind", "this.mat.map = t; this.soft.map = t;", "this.mat.map = t; this.soft.map = t; this.dmat.map = t;"],
  ["no soft day tail", 'if (LNAME === "day") {', 'if (LNAME === ("off" as string)) {'],
]);
fs.appendFileSync(path.join(D, "cast.ts"), "export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });\n");
edit("world.ts", [
  ["flat light", /(\n\s*const dm = this\.disc\.material)/, `
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }$1`],
  ["brighter nights", "TONE.uLitCol.value.set(0.62, 0.6, 0.78); TONE.uShadeCol.value.set(0.11, 0.12, 0.24); TONE.uShadeLift.value.set(0.02, 0.03, 0.06);", "TONE.uLitCol.value.set(0.86, 0.84, 1.02); TONE.uShadeCol.value.set(0.24, 0.25, 0.44); TONE.uShadeLift.value.set(0.03, 0.04, 0.08);"],
  ["people shadows", "a.mesh.castShadow = L.actorShadow;", "a.mesh.castShadow = true;"],
  ["thing shadows", "e2.use(!!p.soft);", 'e2.use(!!p.soft); e2.mesh.castShadow = !p.soft && !p.flat && p.w > 0.2 && p.z > cam.position.z - 40;'],
  ["one angle", "p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z)", "p.yaw ?? yawAll"],
  ["one angle value", "let ai = 0;", "const vd = cam.getWorldDirection(V(0, 0, 0)), yawAll = Math.atan2(-vd.x, -vd.z); let ai = 0;"],
]);
const X = fs.readdirSync(D).find((f) => f.endsWith(".tsx"));
edit(X, [
  ["lines", "new InkPass(scene, camera as THREE.PerspectiveCamera)", 'new InkPass(scene, camera as THREE.PerspectiveCamera, { color: "#1e1226", widthNear: 4.2, widthFar: 2.6, creaseScale: 0.6, grow: 1 })'],
  ["captions", ".find((x) => t >= x.a - 0.09 && t < x.b + 0.08);", ".filter((x) => t >= x.a - 0.09 && t < x.b + 0.08).pop();"],
  ["no whip blur", /<AbsoluteFill style=\{\{ filter: whipAmount[^\n]*\}\}>/, "<AbsoluteFill>"], ["unused", ", whipAmount }", " }"],
]);
edit("story.ts", [["no whip pans", /export const WHIP: number\[\] = [^\n]*\n/, "export const WHIP: number[] = [];\n"], ["clean cuts", "export const layersAt = (f: number): { id: number; alpha: number }[] => {", "export const layersAt = (f: number): { id: number; alpha: number }[] => {\n  if (FPS) return [{ id: shotAt(f).id, alpha: 1 }]; // clean cuts, no double pictures"]]);
const au = path.join(root, "../../..", v, "audio", v + "_audio.py"); // no whooshes on cuts: run this script again to get the new mix.wav
if (fs.existsSync(au)) { const s = fs.readFileSync(au, "utf8"), t = s.replace(/^_w = \[int[^\n]*$/m, "_w = []  # clean cuts: no whooshes"); if (t === s) console.log("  NOT DONE audio whooshes"); fs.writeFileSync(au, t); } else console.log("  no audio script", au);
console.log("restyled", v);
