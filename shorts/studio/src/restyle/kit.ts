// The swap kit: puts the people of an old video (bodyFront / bodySide of its toon.ts) into Max's body and acting (folk.ts) without touching
// its story. Before a shot is drawn its whole stage is played once to learn what everybody does and when: which face, a raised hand, a tool
// in it, sitting, falling, walking. From that comes a track for each person, on the same beats as before, so the voice still fits.
// Used by scripts/helpers/restyle.mjs, which plugs it into cast.ts, world.ts and the video's own .tsx.
import * as THREE from "three";
import { Pen } from "../videos/ellerton/toon";
import { act, Acted } from "../max_act";
import { MaxExpr } from "../max";
import { P2, wrap } from "../videos/ellerton/hands";
import { CH, CW, dk, drawFolk, FACE, hatP, hh, Key, Look, lt, OX, OY, SOLE, stateAt, track, Track } from "./folk";

export const SU = 0.00216, K = 1.15; // the old figures are 1.15 times as tall as Max's 710 units
export const BODY = (() => { const g = new THREE.PlaneGeometry(CW * SU, CH * SU); g.translate(0, (OY + SOLE - CH / 2) * SU, 0); return g; })();
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
type Rec = { e: string; mode: string; wave?: number; prop: Any; look: number; ht: number; tilt: number; side: boolean; mirror: boolean; phase: number; stride: number; tool: boolean; noArms: boolean; near?: boolean; own?: boolean; hold?: [number, number, number, number] };
type Who = { i: number; o: Any; okey: string };
type Shot = { a: number; b: number; T: Map<string, { R: (Rec | undefined)[]; T: Track; W: number }>; A: Map<string, Acted[]> };
type Vid = { SHOTS: { id: number; a: number; b: number }[]; camAt: (id: number, f: number) => { pos: number[]; look: number[] }; PROPS: Record<string, Any>; twoHand?: Any; Pen: Any };
const PAD = 10, SHOT = new Map<number, Shot>();
let V: Vid, scan: { id: number; f: number; L: [string, Rec, THREE.Vector3, number, Who][] } | null = null, now = { id: 0, f: 0 }, cnt = new Map<string, number>();

// ---------------- the clothes ----------------
const hsl = (c: string) => { const o = { h: 0, s: 0, l: 0 }; new THREE.Color(c).getHSL(o, THREE.SRGBColorSpace); return o; };
/** old cloth is dull: cleaner and a little lighter; white, grey and black stay what they are */
const vivid = (c: string | undefined | null, k = 1) => { if (!c || !c.startsWith("#")) return c ?? undefined; const o = hsl(c), s = o.s < 0.12 ? o.s : Math.min(0.86, o.s * 1.28 + 0.06), l = o.l > 0.86 ? o.l : Math.min(0.8, o.l * 1.06 + 0.05 * k); return "#" + new THREE.Color().setHSL(o.h, s, l, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace); };
const HATS: Record<string, string | undefined> = { cap: "cap", copcap: "cap", tophat: "top", beaver: "top", jackson: "top", shako: "shako", shako_tall: "shako", beret: "beret", crown: "crown", mitre: "mitre", helm: "helm", turban: "turban", parka: "hood", fedora: "felt", boater: "straw", ladyhat: "straw", bonnet: "bonnet", mobcap: "mob", tricorne: "tri", roll: "roll", hood: "hood" };
const HATC: Record<string, string> = { crown: "#ffc81a", mitre: "#fff6e4", helm: "#c8c0da", top: "#3a3450", shako: "#3a3450", straw: "#f0c860", felt: "#7a4a2c", tri: "#3a3450", mob: "#ffffff", bonnet: "#e8b84a", beret: "#2b3a78", hood: "#7a5a48", cap: "#4f62a8" };
/** films set after about 1900: `modern()` once in cast.ts gives everybody long trousers, plain shoes, jackets with ties or shirts */
let MODERN = false, LONG = false; let YEAR = 1970;
/** 20th century, about 1920 on. Before 1960 the caps are soft flat caps; uniforms always get a stiff cap with a badge */
export const modern = (year = 1970) => { MODERN = true; YEAR = year; };
/** 1820 to about 1920: the same coats and waistcoats, but long trousers and plain shoes instead of breeches and buckles */
export const trousers = () => { LONG = true; };
const LOOKS = new Map<string, Look>();
export const lookOf = (w: Who): Look => {
  const key = `${w.okey}|${w.i}`, got = LOOKS.get(key); if (got) return got;
  const o = w.o, i = w.i, h = (k: number) => hh(i, k), hat = o.hat ? HATS[o.hat] : undefined, lady = !!o.dress && !["mitre", "tophat"].includes(o.hat) && !o.beard && !o.moustache, robe = !!o.dress && !lady, sk = o.skin ? hsl(o.skin).l : 0.9, kid = o.build === "kid", stout = o.build === "stout";
  const hair = vivid(o.hair ?? o.beard ?? o.moustache ?? ["#6e3426", "#c4501f", "#2a1a30", "#d9803c", "#4e3a34"][Math.floor(h(3) * 5)])!, jacket = vivid(o.jacket)!, formal = !!(o.sash || o.epaulets || o.rifle || o.sword || o.sidearm) || ["tophat", "fedora", "shako", "shako_tall", "boater", "tricorne", "copcap", "crown", "beaver", "peruke"].includes(o.hat) || stout;
  const hk = o.hat === "peruke" ? "wig" : o.hat === "vanb" || (o.hat === null && h(8) > 0.7) ? "bald" : lady ? (["part", "long", "braids", "curls"] as const)[kid ? 2 : Math.floor(h(4) * 4)] : o.hat === "long" ? "long" : (["crop", "part", "curls", "crop"] as const)[Math.floor(h(4) * 4)];
  const HB = o.hatBand ?? o.sash ?? o.belt, L: Look = Object.assign({
    k: w.okey, i, zest: 1.15 + 0.35 * h(9), hair, hk, hat: hat as Look["hat"], hc: o.hatC ?? (o.cap && hat !== "mob" ? vivid(o.cap) : HATC[hat ?? ""] ?? "#7a4a2c"), hb: o.hatB ?? (hat === "mitre" ? "#ffc81a" : hat === "hood" ? "#efe2d0" : hat === "mob" ? "#a89fc0" : HB ? vivid(HB) : "#d9352c"),
    skin: sk > 0.735 ? ["#fffaf4", "#fff1dd", "#ffe9d4", "#fffaf4"][Math.floor(h(5) * 4)] : lt(o.skin, 0.12), W: stout ? 1.16 : kid ? 0.86 : 0.92 + 0.14 * h(6), belly: stout ? 20 : h(7) > 0.8 ? 10 : 0,
    cut: lady ? "gown" : robe ? "smock" : formal ? "coat" : o.apron ? "apron" : "vest", c: jacket, c2: vivid(o.buttons ?? (lady ? "#fff3de" : undefined)), shirt: "#fff3de", legs: vivid(o.pants, 1.6), sock: ["#fffaf0", "#fff3de", "#e6dcf0"][Math.floor(h(10) * 3)], shoe: dk(vivid(o.boots)!, 0.35), skirt: lady ? vivid(o.dress) : undefined, apron: lady && h(11) > 0.45 ? "#fff3de" : undefined,
    scarf: robe ? undefined : o.sash ? vivid(o.sash) : !lady && h(12) > 0.55 ? ["#d9352c", "#ffc81a", "#4f62a8", "#3f8f6a"][Math.floor(h(13) * 4)] : undefined, beard: o.beard ? vivid(o.beard) : undefined, mous: o.moustache && !o.beard ? vivid(o.moustache) : undefined, freck: !o.beard && !o.moustache && (kid || h(14) > 0.75), rosy: lady || kid, specs: h(15) > 0.9 && !hat, hs: [1 + 0.1 * (h(16) - 0.4), 1 + 0.12 * (h(17) - 0.5)],
  }, MODERN && !lady && !robe ? { mod: true, cut: o.apron ? "apron" : "jacket", scarf: undefined, tie: formal ? ["#c2402e", "#3a5a8c", "#8a5a34"][Math.floor(h(13) * 3)] : undefined, shoe: dk(vivid(o.boots) ?? "#4a3028", 0.15), c2: "#fff3de" } : MODERN ? { mod: true, apron: undefined, shoe: "#8a3a34" } : LONG ? { mod: !lady } : {}, hat === "cap" ? (o.hat === "copcap" || o.cut === "uniform" || o.epaulets ? { capk: MODERN ? "peak" : "kepi" } : !MODERN || YEAR < 1960 ? { capk: "flat" } : {}) : hat === "helm" && MODERN && !o.cap ? { hc: dk(vivid(o.jacket)!, 0.12), hb: dk(vivid(o.jacket)!, 0.3) } : {}, o.epaulets ? { epau: vivid(o.epaulets) } : {}, o.iron ? { iron: true } : {}, o.cut === "singlet" && o.bib ? { bib: o.bib, mod: false, cut: "jacket", scarf: undefined, tie: undefined, belly: 0, freck: false } : {}, o.look ?? {}) as Look; LOOKS.set(key, L); return L;
};

// ---------------- the acting ----------------
const HAPPY = "happy", MOOD: Record<string, MaxExpr> = { neutral: "neutral", stern: "suspicious", grin: HAPPY, laugh: HAPPY, whistle: HAPPY, nervous: "scared", shock: "scared", relief: HAPPY, relief_open: HAPPY, dazed: "scared", pained: "scared", smile: HAPPY, smile_closed: HAPPY, lick: HAPPY, sad: "sad", cry: "sad", teary: "sad", soft: HAPPY, softTear: "sad", tired: "sad", sleep: "neutral", proud: HAPPY, yawn: "sad", angry: "angry" };
const POOL: Record<string, string[]> = {
  neutral: ["listen", "beckon", "bop", "nudge", "idle", "hips", "tug", "lean"], stern: ["lean", "stomp", "nudge", "think", "hips", "listen"], happy: ["bop", "nudge", "clap", "beckon", "clasp", "laugh", "dance", "salute"], laugh: ["laugh", "slap", "laugh", "nudge", "clap"],
  proud: ["bow", "salute", "bop", "hips", "beckon", "laugh"], whistle: ["bop", "dance", "bop", "nudge"], nervous: ["ask", "hold", "clasp", "scratch", "hold", "flinch"], shock: ["gasp", "hold", "flinch", "ask", "jaw", "duck"], dazed: ["hold", "lean", "scratch", "jaw"], pained: ["hold", "flinch", "jaw", "duck"], sad: ["shrug", "clasp", "lean", "palm"], cry: ["hold", "shrug", "gasp", "palm"], sleep: ["lean", "yawn", "idle"], asleep: ["idle"], angry: ["stomp", "point", "hips", "nudge", "stomp"], raised: ["wave", "beckon", "point", "cheer", "nudge"], raisedCalm: ["beckon", "listen", "point", "shrug", "nudge"], raisedMad: ["point", "stomp", "beckon", "point"], raisedBad: ["hold", "gasp", "ask", "flinch", "duck"],
};
const poolOf = (r: Rec) => { const m = MOOD[r.e] ?? "neutral"; if (r.wave !== undefined && !r.tool && !r.hold && m !== "sad") return m === "angry" || r.e === "stern" ? "raisedMad" : m === "neutral" ? "raisedCalm" : m === HAPPY ? "raised" : "raisedBad"; if (["laugh", "proud", "whistle", "nervous", "shock", "dazed", "pained", "cry", "stern", "neutral", "angry"].includes(r.e)) return r.e; if (r.e === "sleep") return "asleep"; return r.e === "yawn" || r.e === "tired" ? "sleep" : m === HAPPY ? "happy" : m === "sad" ? "sad" : "nervous"; };
const trackOf = (R: (Rec | undefined)[], i: number, a: number, W: number): Track => {
  const FREE: Record<string, string> = { palm: "shrug", duck: "gasp", flinch: "ask", hush: "lean" }; // close to the camera no arm goes over the face
  const Kq: Key[] = []; let r = R.find(Boolean)!, was = "", next = -1, n = Math.floor(9 * hh(i, 21));
  for (let q = 0; q < R.length; q++) { r = R[q] ?? r; const mode = r.mode === "fall" ? "fall" : "", p = mode || poolOf(r), id = p + "|" + r.e; if (id === was && q < next) continue;
    // a new feeling at once (everybody a few frames apart); after that a new thing to do every 1.1 to 1.9 seconds
    const fresh = id !== was && was !== "", P = POOL[p] ?? ["flail"], m0 = mode ? "flail" : P[n++ % P.length], mv = r.near ? FREE[m0] ?? (m0 === "hold" && r.mode === "sit" ? "ask" : m0) : m0, e = MOOD[r.e] ?? "neutral"; Kq.push([a + q + (fresh ? Math.floor(9 * hh(i + q, 22)) : 0), mv, { e: mv === "laugh" || mv === "dance" ? HAPPY : e, s: hh(i + n, 23) > 0.5 ? 1 : -1 }] as Key); was = id; next = q + 33 + Math.floor(25 * hh(i * 3 + n, 24)); }
  return track(Kq, i, W);
};
const learn = (id: number, stage: (id: number, t: number, cam: Any) => Any): Shot => {
  const s = V.SHOTS[id - 1], a = s.a - PAD, n = s.b - s.a + 2 * PAD, S: Shot = { a, b: a + n, T: new Map(), A: new Map() }; SHOT.set(id, S); const X = new Map<string, { R: (Rec | undefined)[]; who: Who }>();
  for (let q = 0; q < n; q++) { const f = a + q, c = V.camAt(id, f), pos = new THREE.Vector3(...(c.pos as [number, number, number])), dx = c.look[0] - c.pos[0], dz = c.look[2] - c.pos[2], l = Math.hypot(dx, dz) || 1, right = new THREE.Vector3(-dz / l, 0, dx / l);
    scan = { id, f, L: [] }; cnt = new Map(); const st = stage(id, f / 30, { pos, right, sun: new THREE.Vector3(0.5, 0.75, -0.4) }); 
    for (const [k, r, P, sc, who] of scan.L) { if (r.wave !== undefined && !r.side) { const hx = P.x + right.x * 0.4 * sc, hz = P.z + right.z * 0.4 * sc, hy = P.y + 1.28 * sc; for (const g of st.fx) if (!g.soft && !g.flat && g.key !== "drp" && g.w > 0.1 && g.w < 1.9) { const ex = g.x - hx, ez = g.z - hz, along = ex * right.x + ez * right.z, off = Math.abs(-ex * right.z + ez * right.x); if (off < 0.3 && Math.hypot(along, g.y - hy) < 0.16 + 0.55 * Math.max(g.w, g.h) && Math.hypot(g.x - P.x, g.z - P.z) > 0.1) { r.tool = true; break; } } }
      // a card just in front of somebody is a thing he holds: along = right of his middle, up = above his feet, then its width and height
      if (!r.tool && !r.own && !r.noArms && !r.side && (!r.prop || r.prop === "hold" || r.prop === "hug") && r.mode !== "fall") for (const g of st.fx) if (!g.soft && !g.flat && !g.draw.hard && g.w > 0.13 && g.w < 1.0 && g.h < 1.0 && !/^(star|spk|sp|drp|smk|sm|tmb|spl|mt|bub|fly|bulb|q|ex|ang|zz|note|heart)/.test(g.key)) { const ex = g.x - P.x, ez = g.z - P.z, along = ex * right.x + ez * right.z, off = -(ex * dx + ez * dz) / l, up = g.y - P.y; if (off > 0.09 && off < 0.4 && Math.abs(along) < 0.66 * sc && up > 0.42 * sc && up < 1.75 * sc) { r.hold = [along / sc, up / sc, g.w / sc, g.h / sc]; break; } }
      r.near = pos.distanceTo(P) < 14; let x = X.get(k); if (!x) { x = { R: Array(n).fill(undefined), who }; X.set(k, x); } x.R[q] = r; } }
  scan = null; for (const [k, { R, who }] of X) { const some = R.map((r) => !!r?.tool), any = some.filter(Boolean).length > 3; if (any) for (const r of R) if (r && r.wave !== undefined) r.tool = true; const W = lookOf(who).W ?? 1; S.T.set(k, { R, W, T: trackOf(R, who.i, a, W) }); }
  return S;
};
/** plug-in for cast.ts: `export const stage = staged(stage0, {...})` */
export const staged = <S>(stage: (id: number, t: number, cam: Any) => S, v: Vid) => { V = v; return (id: number, t: number, cam: Any): S => {
  if (!SHOT.has(id)) learn(id, stage); now = { id, f: Math.round(t * 30) }; cnt = new Map(); const st = stage(id, t, cam) as Any;
  // fingers over the tool: the tool is a card in front of the body, so its hand comes in front of it
  st.fx.push(...GRIPS); GRIPS = [];
  // animals drawn by the old films (600 x 1000, ground line at 975) keep their own size and stand on the ground, on the bigger card of the new people
  for (const pl of st.places as Any[]) if (pl.key && !String(pl.key).startsWith("R|")) { const k = pl.size[2], d = pl.draw; pl.key = "O|" + pl.key; pl.size = [Math.round(CW * k), Math.round(CH * k), k]; pl.draw = (p: Any) => { p.g.save(); p.g.translate(CW / 2 - 300, OY + SOLE - 975); d(p); p.g.restore(); }; }
  // indoors no sun gets through the roof: every foot shadow gets a flat body shadow beside it, all to the same side
  if (INSIDE.includes((v.SHOTS[id - 1] as Any).set)) { const rx = cam.right.x, rz = cam.right.z, dx = rx * 0.92 + rz * 0.38, dz = rz * 0.92 - rx * 0.38; for (const q of [...st.fx]) if (String(q.key).startsWith("blob|contact")) { const h = 2.5 * q.w, l = h * 0.37; st.fx.push({ key: "blob|flat", cw: 128, ch: 256, draw: flatShadow, x: q.x + dx * l, y: q.y + 0.004, z: q.z + dz * l, w: 1.15 * q.w, h, flat: true, rot: Math.atan2(-dx, -dz) }); } } return st as S; }; };
let GRIPS: Any[] = [];
const INSIDE = ["rooms", "hall", "lab", "office", "room", "court", "shop", "museum", "gallery", "cafe", "throne", "police", "firehouse", "stable", "palace"], flatShadow = (p: Any) => { const g = p.g; g.fillStyle = "#ffffff"; g.fillRect(0, 0, 128, 256); g.fillStyle = "#a08a9c"; g.beginPath(); g.ellipse(64, 60, 40, 42, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(64, 148, 42, 62, 0, 0, 7); g.fill(); g.fillRect(36, 180, 22, 66); g.fillRect(70, 180, 22, 66); };

const glance = (i: number, f: number): P2 => { const k = Math.floor(f / 38 + hh(i, 31)), h = hh(i * 7 + k, 32); return h < 0.3 ? [0, 0] : [(hh(i + k, 33) - 0.5) * 1.5, (hh(i + k, 34) - 0.6) * 0.7]; };
const STEPS = [0.2, 0.3, 0.45, 0.7, 1, 1.4, 2, 2.6];
/** plug-in for person(): one person at (x, y, z), the same arguments as before */
export const swap = (cam: Any, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: Any, so: Any, scale = 1): Any => {
  // the old films say where a hand should be with `reach` (old card units): that becomes gl / gr
  if (fo.reach?.length && !fo.gl && !fo.gr && !view.side) { const p = (fo.reach as P2[]).slice(0, 2).map(([a, b]): P2 => { const u = (a - 300) * SU * scale, v = (975 - b) * SU * scale, k = Math.min(1, 1.0 / (Math.hypot(u, v - 1.05) || 1)); return [u * k, 1.05 + (v - 1.05) * k]; }).sort((a, b) => a[0] - b[0]); fo = { ...fo, ...(p.length > 1 ? { gl: p[0], gr: p[1] } : p[0][0] < 0 ? { gl: p[0] } : { gr: p[0] }) }; }
  const k0 = String(who.i), n = cnt.get(k0) ?? 0, key = `${k0}#${n}`; cnt.set(k0, n + 1); const s = view.side ? so : fo;
  const rec: Rec = { e: s.expr ?? "neutral", mode: s.mode ?? (view.side ? "march" : "march"), wave: view.side ? undefined : s.wave, prop: s.prop ?? null, look: s.look ?? 0, ht: s.headTilt ?? 0, tilt: s.tilt ?? 0, side: view.side, mirror: view.mirror, phase: s.phase ?? 0, stride: s.stride ?? 1, tool: false, noArms: !!s.noArms, own: !!(fo.gl || fo.gr || so.gl || so.gr) };
  if (scan) { scan.L.push([key, rec, new THREE.Vector3(x, y, z), scale, who]); return { key: "", draw: () => 0, x, y, z, size: [2, 2, 1] }; }
  const S = SHOT.get(now.id)!, tr = S.T.get(key) ?? { R: [rec], W: 1, T: track([[now.f, "idle"]], who.i) }, f = now.f, w = lookOf(who), i = who.i + 100 * n; let A = S.A.get(key);
  if (!A) { const B: number[] = []; for (let b = Math.round(8 + 80 * hh(i, 7)); b < S.b - S.a + 30; b += Math.round(88 + 26 * hh(i, b))) B.push(b); let last = rec; const R = tr.R; A = act(S.b - S.a + 30, (q) => { last = R[Math.max(0, q)] ?? last; const g = glance(i, q + S.a); return [Math.max(-1, Math.min(1, last.look * 0.9 + g[0] * (last.look ? 0.35 : 1))), g[1]]; }, B); S.A.set(key, A); }
  const a = A[Math.max(0, Math.min(A.length - 1, f - S.a))], st = stateAt(tr.T, f, i, w, a), seen = tr.R[f - S.a] ?? rec, tool = seen.tool, X = (v: number) => 300 + (v - 300) * (1 + ((w.W ?? 1) - 1) * 0.85); let dy = 0;
  st.tilt = (st.tilt ?? 0) + (rec.ht * Math.PI) / 300; st.lean = (st.lean ?? 0) + rec.tilt * 3; if (rec.noArms) st.noArms = true; if (who.o.back) st.back = true;
  const free = (sd: 1 | -1) => { if (sd > 0) { st.hR = false; } else st.hL = false; };
  const grab = (h: P2, d: number, it?: Any, pose: Any = "fist") => { st.R = h; st.rp = pose; st.rd = d; free(1); if (it) st.hr = it; if (st.front) { st.front = false; st.L = [X(222), 596]; st.ld = 0.5; st.lp = "fist"; } };
  if (["stroll", "march"].includes(rec.mode)) { st.walk = rec.phase; st.up = 0; st.fl = st.fr = undefined; if (rec.side) { st.dir = rec.mirror ? -1 : 1; st.stride = 88 * Math.max(0.25, rec.stride); } const q = Math.sin(rec.phase * Math.PI * 2); if (!st.hL) { st.L = [X(218) + 40 * q * (st.dir ?? 0.2), 560 - 20 * q]; st.lp = "fist"; st.ld = undefined; } if (!st.hR) { st.R = [X(382) - 40 * q * (st.dir ?? 0.2), 560 + 20 * q]; st.rp = "fist"; st.rd = undefined; } }
  else if (rec.side) { st.dir = rec.mirror ? -1 : 1; if (rec.mode === "push") { const q = rec.mirror ? -1 : 1, p = 0.5 + 0.5 * Math.sin(rec.phase * Math.PI * 2); st.L = [300 + q * (120 + 26 * p), 470]; st.R = [300 + q * (130 + 26 * p), 500]; st.lp = st.rp = "open"; st.ld = st.rd = q > 0 ? 0 : Math.PI; st.walk = rec.phase; st.stride = 60; st.lean = (st.lean ?? 0) + q * 40; free(1); free(-1); }
    if (rec.mode === "kick") { const q = rec.mirror ? -1 : 1, v = s.pose ?? 0, a = Math.abs(v); st.up = 0; st.walk = undefined; st.fr = [-34 * q, 0]; st.fl = [36 + 175 * v * q, -30 - 46 * a]; st.lean = (st.lean ?? 0) - 34 * v * q; st.L = [X(150) - 30 * v, 440 + 26 * v]; st.R = [X(452) - 30 * v, 440 - 26 * v]; st.lp = st.rp = "open"; st.ld = Math.PI; st.rd = 0; free(1); free(-1); } }
  if (rec.mode === "sit") { st.feetUp = true; dy = 178; st.dip = Math.min(st.dip ?? 0, 10); st.up = (st.up ?? 0) * 0.3; }
  if (rec.wave !== undefined && tool) { st.up = 0; st.dip = Math.min(24, st.dip ?? 0); grab([461, 385 - st.dip], -1.2, undefined, "none"); }
  // hands that hold a thing of the set: gl / gr = metres right of and above the feet
  let H = view.side ? { ...fo, ...so } : fo;
  if (seen.hold && !H.gl && !H.gr) { const [ax, up, w0, h0] = seen.hold; H = w0 > 0.42 && Math.abs(ax) < 0.24 ? { ...H, gl: [ax - w0 / 2 + 0.03, up - 0.05], gr: [ax + w0 / 2 - 0.03, up - 0.05] } : { ...H, [ax < 0 ? "gl" : "gr"]: [ax, up - (h0 > 1.4 * w0 ? 0.1 : 0.3) * h0] }; }
  const uP = SU * K * scale * (who.o.build === "kid" ? 0.78 : 1), toP = ([a, b]: P2): P2 => [300 + a / uP, SOLE - dy - b / uP - (st.dip ?? 0) + (st.up ?? 0)];
  if (H.gr || H.gl) { const gsc = scale * K * (who.o.build === "kid" ? 0.78 : 1), gm = 120 * SU * gsc, gx = cam.pos.x - x, gz = cam.pos.z - z; void gx; void gz; for (const [q, sd] of [[H.gr, 1], [H.gl, -1]] as const) if (q && H.over !== false) GRIPS.push({ key: `grip${sd}${w.skin}`, cw: 120, ch: 120, draw: (p: Any) => wrap(new Pen(p.g), 60, 60, sd, 1, w.skin ?? "#fffaf4"), ...(() => { const T = [x + cam.right.x * q[0], y + q[1], z + cam.right.z * q[0]], D = [cam.pos.x - T[0], cam.pos.y - T[1], cam.pos.z - T[2]], u = 0.36 / Math.max(1, Math.hypot(...D)); return { x: T[0] + D[0] * u, y: T[1] + D[1] * u, z: T[2] + D[2] * u, w: gm * (1 - u), h: gm * (1 - u) }; })() }); /* on the line of sight, so close to the camera it still sits on the arm */ st.up = 0; st.dip = Math.min(14, st.dip ?? 0); st.front = false; if (H.gr) { st.R = toP(H.gr); st.rp = (H.over === false ? "fist" : "none") as Any; st.rd = Math.PI; free(1); } if (H.gl) { st.L = toP(H.gl); st.lp = (H.over === false ? "fist" : "none") as Any; st.ld = 0; free(-1); } if (!H.gl && (st.hL || (st.L?.[1] ?? 600) < 470)) { free(-1); st.L = [X(222), 596]; st.ld = 0.5; st.lp = "fist"; } if (!H.gr && (st.hR || (st.R?.[1] ?? 600) < 470)) { free(1); st.R = [X(378), 596]; st.rd = Math.PI - 0.5; st.rp = "fist"; } }
  if (rec.e === "sleep") { st.a = { eye: [0, 0], head: [0, 0], lean: 0, blink: 1 }; st.up = 0; st.dip = 0; st.lean = 0; st.L = [X(214), 600]; st.R = [X(386), 600]; st.say = [0.12 + 0.12 * Math.sin(f / 14 + i), 0.15, false]; }
  if (H.say) st.say = H.say(f);
  // "hold" with nothing in front of him used to be two fists on the tummy: then he simply acts
  const pn = rec.prop === "hold" || (rec.prop === "hug" && (seen.hold || H.gl || H.gr)) ? null : rec.prop, u = 2.36 / K, draw = (nm: string) => (p: Pen) => V.PROPS[nm]?.(new V.Pen(p.g), 0, 0, u, 236 / K, 222 / K, -40);
  if (pn && !tool) {
    if (Array.isArray(pn)) { const k = pn[1], ang = ((-22 + 62 * k) * Math.PI) / 180; grab([X(440) + 34 * k, 340 + 180 * k], ang, { d: (p: Pen) => { p.stroke([[0, 34], [0, -150]], 28, "#1e1226"); p.stroke([[0, 34], [0, -150]], 14, "#c98a5c"); if (pn[0] === "pick") p.poly([[-92, -112], [-20, -158], [20, -158], [92, -112], [20, -132], [-20, -132]], "#c8c0da", 11); else p.poly([[-34, -176], [52, -176], [52, -124], [-34, -124]], "#c8c0da", 11); }, a: ang }); }
    else if (pn === "point") grab([X(500), 440], -0.1, undefined, "point"); else if (pn === "salute") { st.R = [412, 262]; st.hR = true; st.rp = "open"; st.rd = -2.7; }
    else if (pn === "hug") { st.L = [268, 520]; st.R = [336, 548]; st.lp = st.rp = "open"; st.ld = 0; st.rd = Math.PI; st.front = true; free(1); free(-1); }
    else if (["basket", "photo", "hold"].includes(pn)) { const j = 6 * Math.sin(f / 9 + i), l: P2 = [254, 566 + j], r: P2 = [346, 566 + j]; st.L = l; st.R = r; st.ld = 0; st.rd = Math.PI; st.front = true; free(1); free(-1); if (pn !== "hold" && V.twoHand) st.carry = (p: Pen) => V.twoHand(new V.Pen(p.g), pn, l, r, u, 236 / K, 222 / K); }
    else if (pn === "bag") grab([X(400), 610], 1.57, { d: draw("bag") }); else if (pn === "shako" || pn === "icecream" || pn === "rod") grab([X(372), 500], -0.9, pn === "shako" ? undefined : { d: (p: Pen) => (pn === "rod" ? p.stroke([[0, 40], [200, -330]], 13, "#7a4a2a") : (p.poly([[-20, -24], [20, -24], [0, 26]], "#e0a35a", 9), p.ell(0, -44, 28, 26, "#ffc2d6", 10))) });
    else { const up = ["phoneUp", "mirrorUp", "coinUp", "paperUp", "wrenchUp", "brushUp", "gavelUp", "chalk", "sack"].includes(pn), j = 9 * Math.sin(f / 8 + i); grab(up ? [X(436) + j, 372 - 0.6 * j] : pn === "cane" ? [X(424), 560] : [X(400) + 0.5 * j, 500 + j], up ? -1.2 : -0.7, V.PROPS[pn] ? { d: draw(pn), a: 0.04 * Math.sin(f / 8 + i) } : undefined); }
  }
  if (who.o.rifle && !st.hr && rec.mode !== "sit" && rec.mode !== "fall") grab([X(428), 560], -1.4, { d: (p: Pen) => { p.stroke([[0, 250], [4, -330]], 30, "#1e1226"); p.stroke([[0, 250], [2, -40]], 17, "#a4532c"); p.stroke([[2, -40], [4, -330]], 11, "#c8c0da"); }, a: 0.05 });
  const sc = scale * K * (who.o.build === "kid" ? 0.78 : 1), d = cam.pos.distanceTo(new THREE.Vector3(x, y + 1.2, z)), need = (SU * sc * 2560) / (0.75 * Math.max(0.6, d)), k = Math.min(2.6, STEPS.find((q) => q >= need * 0.86) ?? 2.6);
  if (rec.wave !== undefined && tool) { const c = 60, m = SU * sc, hx = (461 - 300) * m, hy = (SOLE - 385) * m, ex = cam.pos.x - x, ez = cam.pos.z - z, l = Math.hypot(ex, ez) || 1; GRIPS.push({ key: `grip${w.skin}`, cw: 2 * c, ch: 2 * c, draw: (p: Any) => wrap(new Pen(p.g), c, c, 1, 1, w.skin ?? "#fffaf4"), x: x + cam.right.x * hx + (ex / l) * 0.17, y: y + hy, z: z + cam.right.z * hx + (ez / l) * 0.17, w: 2 * c * m, h: 2 * c * m }); }
  return { key: `R|${who.okey}|${key}|${now.id}|${f}`, x, y: y - dy * SU * sc, z, scale: sc, mirror: false, tierKey: "", size: [Math.round(CW * k), Math.round(CH * k), k], draw: (p: Any) => { const q = new Pen(p.g); p.g.save(); p.g.translate(OX, OY); drawFolk(q, f, w, st); p.g.restore(); if (s.shade > 0) { const g = p.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(FACE.x - FACE.r * 1.5, FACE.y - FACE.r * 0.78, FACE.r * 3, FACE.r * 1.12); g.clip(); g.fillStyle = `rgba(18,12,44,${Math.min(0.8, s.shade * 1.3)})`; g.beginPath(); g.ellipse(FACE.x, FACE.y - FACE.r * 0.1, FACE.r * 1.16, FACE.r * 1.1, 0, 0, 7); g.fill(); g.restore(); } } };
};

/** a cartoon puff with an outline instead of the old see-through smoke; a = how much of it is left (0..1). A drop-in for smokeDraw() */
export const puffDraw = (seed: number, a: number, c = "200,196,190") => { const [r, g, b] = c.split(",").map((v) => Math.min(255, Math.round(Number(v) * 1.02 + 14))), hex = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""), m = Math.min(1, a * 1.35) ** 0.6;
  const d = (q: Any) => { const p = new Pen(q.g), B: [number, number, number][] = [[-88, 18, 60], [-14, -26, 78], [76, 6, 66], [2, 40, 74]]; for (const pass of [0, 1]) for (const [x, y, r0] of B) { const R = (r0 + 8 * Math.sin(seed * 2.3 + x)) * m; if (R > 8) p.ell(200 + x * m, 150 + y * m, R + (pass ? 0 : 9), R * 0.84 + (pass ? 0 : 9), pass ? hex : "#1e1226", 0); } if (m > 0.4) p.arc(200 - 14 * m, 150 - 26 * m, 42 * m, 32 * m, 200, 320, 7, dk(hex, 0.25)); };
  return Object.assign(d, { hard: true }) as (p: Any) => void; };
/** a hat on its own, 460 x 390, for a card 460 * SU * K = 1.14 m wide */
export const hatCard = (o: Any) => (q: Any) => { const p = new Pen(q.g); q.g.save(); q.g.translate(-70, 55); hatP(p, lookOf({ i: o.hatI ?? 0, o, okey: "hat" + o.hat + o.cap + (o.hatI ?? "") }), 0, 1, 0, true); q.g.restore(); };
/** a fist round something the camera sees from close by (a quill on a desk): 120 x 120, card 120 * SU * K = 0.3 m wide */
export const fistCard = (side = 1, skin = "#fffaf4") => (q: Any) => wrap(new Pen(q.g), 60, 60, side, 1, skin);
/** a splash of something thick: a rounded sheet with fat drops flying off; u = 0..1. 600 x 420, waterline at the bottom */
export const splashCard = (u: number, c = "#76521f", c2 = "#9a7438") => (q: Any) => { const p = new Pen(q.g), k = Math.sin(Math.min(1, u) * Math.PI), S: P2[] = []; for (let i = 0; i <= 72; i++) { const a = -1.57 + (i / 72) * 3.14, r = (1 + 0.13 * Math.cos(a * 7 + 0.6)) * (1 - 0.22 * Math.sin(a * 1.3 + 0.4)); S.push([300 + 190 * r * Math.sin(a), 404 - 150 * k * r * Math.cos(a)]); } p.poly(S, c, 11); p.poly(S.map(([x, y]) => [300 + (x - 330) * 0.45, 404 + (y - 404) * 0.62] as P2), c2, 0);
  for (let i = 0; i < 7; i++) { const a = -1.15 + i * 0.383, r = (190 + 60 * Math.sin(i * 2.3)) * (0.5 + 0.8 * u), x = 300 + r * 1.25 * Math.sin(a), y = 400 - r * 1.25 * Math.cos(a) * (1.5 - 1.1 * u), z = (20 + 9 * Math.cos(i * 1.9)) * (1 - 0.5 * u); if (y < 390) { p.ell(x, y, z, z * 1.15, c, 10); p.ell(x - z * 0.25, y - z * 0.3, z * 0.3, z * 0.26, c2, 0); } } };
