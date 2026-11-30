// Shorts renderer entry. Preview: `npm run shorts` (plays in a loop).
// Export: scripts/render-short.mjs drives window.short.renderAt(t) frame by frame.
import '@fontsource/montserrat/700.css';
import { createStage } from './engine.js';
import power from './shots/power.js';

const SHORTS = { power };
const W = 1080, H = 1920;
const params = new URLSearchParams(location.search);
const short = SHORTS[params.get('short') || 'power'];

const frame = document.getElementById('frame');
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  frame.style.transform = `translate(-50%, -50%) scale(${s})`;
}
if (params.has('record')) {
  Object.assign(frame.style, { left: '0', top: '0', transform: 'none' });
} else {
  addEventListener('resize', fit);
  fit();
}

const stage = createStage(document.getElementById('c'), W, H, short.stage);
let update = null;
const ready = (async () => {
  await document.fonts.load('700 92px Montserrat');
  update = await short.setup(stage, { captionsEl: document.getElementById('captions') });
})();

window.short = {
  name: short.name,
  duration: short.duration,
  fps: short.fps,
  ready,
  renderAt(t, frameNo = Math.round(t * short.fps)) {
    update(t);
    stage.render(frameNo);
  },
};

if (!params.has('record')) {
  ready.then(() => {
    const start = performance.now();
    const loop = () => {
      const t = ((performance.now() - start) / 1000) % short.duration;
      window.short.renderAt(t);
      requestAnimationFrame(loop);
    };
    if (params.has('t')) window.short.renderAt(Number(params.get('t')));
    else loop();
  });
}
