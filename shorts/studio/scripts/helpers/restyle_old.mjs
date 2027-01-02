// restyle_old.mjs <video> : after restyle.mjs, the small differences of the films made before December 24 (run once)
import fs from "fs";
const v = process.argv[2], d = `src/videos/${v}/`, R = (f) => fs.readFileSync(d + f, "utf8"), W = (f, s) => fs.writeFileSync(d + f, s);
let c = R("cast.ts");
if (c.includes("camAt: TT.camAt") && !/import \* as TT/.test(c)) c = c.replace(/(import [^\n]*restyle\/kit";)/, '$1\nimport * as TT from "./story";');
c = c.replace(/(const walker = \([^\n]*?rate = 1\.6, mode: "march" \| "stroll" = "(?:march|stroll)")\)/, "$1, fo: Partial<FrontOpts> = {})");
W("cast.ts", c);
let w = R("world.ts"); const at = w.indexOf("    // toon light: flat tones from one side"), head = w.slice(0, at), add = [];
if (at > 0) { const fn = head.slice(head.lastIndexOf("SHOTS[id - 1]"));
  if (!/\binside = /.test(fn)) add.push("    const inside = false;"); if (!/\bnightOut = /.test(fn)) add.push(`    const nightOut = !inside && (s.light as string) === "night";`); if (!/\bstorm = /.test(fn)) add.push("    const storm = 0;"); }
if (add.length) W("world.ts", head + add.join("\n") + "\n" + w.slice(at));
const t = fs.readdirSync(d).find((f) => f.endsWith(".tsx")); let x = R(t), y = x.replace(/\.find\(\(x\) => t >= x\.a - 0\.0\d+ && t < x\.b \+ 0\.\d+\);/, ".filter((x) => t >= x.a - 0.09 && t < x.b + 0.08).pop();"); if (x !== y) W(t, y);
console.log(v, "added", add.length, "captions", x !== y || /\.pop\(\)/.test(y));
