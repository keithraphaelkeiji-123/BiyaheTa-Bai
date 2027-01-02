// node scripts/max_sheets.mjs <outdir>: Max's three sheets + all his pieces as see-through PNGs
import { build } from "esbuild"; import { createRequire } from "module"; import fs from "fs"; import path from "path";
let chromium; try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { ({ chromium } = createRequire("/usr/local/lib/node_modules/")("playwright")); }
const out = process.argv[2], js = (await build({ entryPoints: ["src/max_sheets.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
const save = (n, u) => { const f = path.join(out, n + ".png"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(",")[1], "base64")); };
for (const [n, f] of [["max_front_and_34", "turn"], ["max_six_expressions", "faces"], ["max_separate_pieces", "parts"]]) save(n, await p.evaluate((k) => window[k](), f));
for (const [n, u] of Object.entries(await p.evaluate(() => window.pieces()))) save("pieces/" + n, u);
await b.close();
