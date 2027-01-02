// one frame of the acting test: wall, his flat shadow on the wall (light from the right), Max, the flies
import { Pen } from "./videos/crush/toon"; import { drawFlies, drawMaxAct, N, report } from "./max_act";
const mk = () => { const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; return c; }, out = mk(), lay = mk(), sh = mk(), W = window as unknown as Record<string, unknown>;
W.N = N; W.report = report;
W.frame = (f: number) => { const g = out.getContext("2d")!, l = lay.getContext("2d")!, s = sh.getContext("2d")!;
  const punch = (f >= 250 && f < 262 ? 0.14 * Math.exp(-(f - 250) / 5) : 0) + (f >= 345 && f < 404 ? 0.1 * Math.min(1, (f - 345) / 5) : 0), z = 2.14 * (1 + punch) + 0.0003 * f, q = f >= 250 && f < 260 ? 16 * Math.exp(-(f - 250) / 3) * (f % 2 ? 1 : -1) : f >= 404 && f < 412 ? 12 * Math.exp(-(f - 404) / 3) * (f % 2 ? 1 : -1) : 0;
  l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, 1080, 1920); l.setTransform(z, 0, 0, z, 540 - 300 * z, 850 - 310 * z + q); drawMaxAct(new Pen(l), f); drawFlies(new Pen(l), f);
  s.globalCompositeOperation = "source-over"; s.clearRect(0, 0, 1080, 1920); s.drawImage(lay, -92, 58); s.globalCompositeOperation = "source-in"; s.fillStyle = "#1f62b8"; s.fillRect(0, 0, 1080, 1920);
  g.fillStyle = "#2f86ea"; g.fillRect(0, 0, 1080, 1920); g.drawImage(sh, 0, 0); g.drawImage(lay, 0, 0); return out.toDataURL("image/jpeg", 0.96); };
