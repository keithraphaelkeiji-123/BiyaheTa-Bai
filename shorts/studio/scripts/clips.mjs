// usage: node scripts/clips.mjs '<inputProps json>' scale outdir a-b,c-d,...   (bundles once, renders each range as its own mp4)
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
const [props = "{}", scale = "0.5", outdir = "out/clips", ranges = "0-29", conc = "3"] = process.argv.slice(2);
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const chromiumOptions = { gl: "swangle" };
const inputProps = JSON.parse(props);
fs.mkdirSync(outdir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: process.env.COMP, browserExecutable, chromiumOptions, inputProps });
for (const r of ranges.split(",")) {
  const [a, b] = r.split("-").map(Number), t0 = Date.now();
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: `${outdir}/c${String(a).padStart(4, "0")}.mp4`, scale: Number(scale), browserExecutable, chromiumOptions, inputProps,
    frameRange: [a, b], concurrency: Number(conc), timeoutInMilliseconds: 600000, crf: 18, muted: true });
  console.log("clip", r, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
