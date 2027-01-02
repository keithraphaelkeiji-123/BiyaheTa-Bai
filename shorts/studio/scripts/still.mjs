// usage: ENTRY=src/dev_X.tsx COMP=X node scripts/still.mjs '<inputProps json>' <scale> <frame> <out.png>  -> one lossless still
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [props = "{}", scale = "1", frame = "0", out = "still.png"] = process.argv.slice(2);
process.env.SWIFTSHADER_THREADS = process.env.SWIFTSHADER_SUSTAINED_THREADS = process.env.RENDER_THREADS ?? "4";
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const chromiumOptions = { gl: "swangle" }, inputProps = JSON.parse(props), t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.ENTRY), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: process.env.COMP, browserExecutable, chromiumOptions, inputProps });
await renderStill({ composition, serveUrl, output: out, imageFormat: "png", scale: Number(scale), frame: Number(frame), browserExecutable, chromiumOptions, inputProps, timeoutInMilliseconds: 600000 });
console.log("done", ((Date.now() - t0) / 1000).toFixed(1) + "s");
