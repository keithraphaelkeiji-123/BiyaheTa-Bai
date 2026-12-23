// usage: COMP=<Comp> node scripts/stills.mjs '<props>' scale <prefix> f,f,... [workers]
// Bundles once and renders many stills with a few long-lived browsers (much faster than one process per still).
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "node:path";
const [props = "{}", scale = "0.5", prefix = "out/s", list = "0", workers = "3"] = process.argv.slice(2);
process.env.SWIFTSHADER_THREADS = process.env.SWIFTSHADER_SUSTAINED_THREADS = process.env.RENDER_THREADS ?? "2"; // see speed.mjs
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const chromiumOptions = { gl: "swangle" }, inputProps = JSON.parse(props), q = list.split(",").map(Number), t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: process.env.COMP, browserExecutable, chromiumOptions, inputProps });
process.on("unhandledRejection", () => {}); process.on("uncaughtException", () => {});
let bad = 0;
await Promise.all(Array.from({ length: Number(workers) }, async () => {
  let br = await openBrowser("chrome", { browserExecutable, chromiumOptions });
  while (q.length) { const f = q.shift(); let ok = false;
    for (let k = 0; k < 3 && !ok; k++) try { await renderStill({ composition, serveUrl, output: `${prefix}${f}.jpg`, frame: f, scale: Number(scale), imageFormat: "jpeg", inputProps, puppeteerInstance: br, chromiumOptions, browserExecutable, timeoutInMilliseconds: 90000, onBrowserLog: process.env.DBG ? (l) => console.log("LOG", ((Date.now() - t0) / 1000).toFixed(1), l.type, String(l.text).slice(0, 300)) : undefined }); ok = true; } catch (e) { console.log("retry", f, String(e.message).slice(0, 160)); br.close({ silent: true }).catch(() => {}); br = await openBrowser("chrome", { browserExecutable, chromiumOptions }); }
    if (!ok) { bad++; console.log("MISSING", f); } }
  await br.close({ silent: true }).catch(() => {});
}));
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s, missing ${bad}`); process.exit(bad ? 1 : 0);
