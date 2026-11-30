// Shorts-style captions: white bold rounded sans, black outline, words pop in as spoken.
// lines: [[ [word, time], ... ], ...]
import { easeOutBack, range } from './timeline.js';

export function createCaptions(el, lines) {
  el.innerHTML = lines.map(line =>
    `<div class="cap-line">${line.map(([w]) => `<span class="cap-word">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join(' ')}</div>`).join('');
  const spans = [...el.querySelectorAll('.cap-word')];
  const times = lines.flat().map(([, t]) => t);
  return {
    update(t) {
      spans.forEach((s, i) => {
        const k = range(t, times[i], times[i] + 0.14);
        s.style.display = t < times[i] ? 'none' : 'inline-block';
        s.style.opacity = String(Math.min(1, k * 2.5));
        s.style.transform = `scale(${(0.6 + 0.4 * easeOutBack(k)).toFixed(3)})`;
      });
    },
  };
}
