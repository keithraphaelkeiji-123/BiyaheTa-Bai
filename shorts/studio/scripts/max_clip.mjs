// node scripts/max_clip.mjs <out.mp4> [framesdir]: Max's acting test, 1080x1920, 30 fps
import { build } from "esbuild"; import { createRequire } from "module"; import fs from "fs"; import { spawnSync } from "child_process";
let chromium; try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { ({ chromium } = createRequire("/usr/local/lib/node_modules/")("playwright")); }
const [out, dir] = process.argv.slice(2), js = (await build({ entryPoints: ["src/max_clip.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch(), one = async (k, n) => { const p = await b.newPage(); await p.setContent("<body></body>"); await p.addScriptTag({ content: js }); const N = await p.evaluate(() => window.N); if (!k) console.log(JSON.stringify(await p.evaluate(() => window.report())));
  for (let f = k; f < N; f += n) fs.writeFileSync(`${dir}/${String(f).padStart(4, "0")}.jpg`, Buffer.from((await p.evaluate((f) => window.frame(f), f)).split(",")[1], "base64")); };
await Promise.all([0, 1, 2].map((k) => one(k, 3))); await b.close();
spawnSync("ffmpeg", ["-v", "error", "-y", "-framerate", "30", "-i", `${dir}/%04d.jpg`, "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: "inherit" });
