// LOST ISLAND: the map (M key or the map button). A hand-drawn-looking chart of the island, painted once from the
// real heights: sea, beach, jungle, rock and the lake, with the trails. Places appear on it only once you have
// found them; until then the list beside it gives a hint. Your camp and where you stand are marked.
import { HALF, SEA, LAKE } from './core/island.js';
import { PLACES, PLACE_IDS, PATHS, MARKS } from './core/places.js';

const $ = id => document.getElementById(id);

export function createMap(island) {
  const canvas = $('mapCanvas'), g = canvas.getContext('2d'), S = canvas.width;
  let base = null;
  const px = x => (x + HALF) / (HALF * 2) * S, pz = z => (z + HALF) / (HALF * 2) * S;

  // the chart itself, painted on first use (it takes a moment, so not at start-up)
  function paintBase() {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const k = c.getContext('2d'), img = k.createImageData(S, S), step = HALF * 2 / S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = -HALF + (i + 0.5) * step, z = -HALF + (j + 0.5) * step, h = island.heightAt(x, z);
      let r, gg, b;
      if (island.inLake(x, z)) { const d = LAKE.level - h; r = 70 - d * 6; gg = 160 - d * 10; b = 170 - d * 6; }
      else if (h < SEA) { const d = Math.min(1, -h / 14); r = 40 - d * 30; gg = 120 - d * 70; b = 140 - d * 50; }
      else {
        const s = island.surfaceAt(x, z);
        r = s[0] * 222 + s[1] * 96 + s[2] * 140 + s[3] * 128;
        gg = s[0] * 200 + s[1] * 138 + s[2] * 132 + s[3] * 104;
        b = s[0] * 150 + s[1] * 64 + s[2] * 120 + s[3] * 70;
        // light from the north-west so hills stand out
        const sh = (island.heightAt(x - 2, z - 2) - island.heightAt(x + 2, z + 2)) * 0.09;
        const lift = 1 + Math.max(-0.35, Math.min(0.35, sh)) + Math.min(0.25, h / 300);
        r *= lift; gg *= lift; b *= lift;
        // contour lines every 10 m
        if (h > 3 && Math.abs((h % 10) - 5) > 4.6) { r *= 0.8; gg *= 0.8; b *= 0.8; }
      }
      const o = (j * S + i) * 4;
      img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    k.putImageData(img, 0, 0);
    // aged-paper wash
    k.fillStyle = 'rgba(240, 220, 170, 0.12)'; k.fillRect(0, 0, S, S);
    // trails
    k.strokeStyle = 'rgba(92, 56, 24, 0.9)'; k.lineWidth = 2.2; k.setLineDash([6, 4]); k.lineCap = 'round';
    for (const pts of Object.values(PATHS)) { k.beginPath(); pts.forEach(([x, z], i) => (i ? k.lineTo(px(x), pz(z)) : k.moveTo(px(x), pz(z)))); k.stroke(); }
    k.setLineDash([]);
    // compass rose
    k.save(); k.translate(S - 42, S - 46); k.fillStyle = 'rgba(60, 36, 16, 0.85)';
    k.beginPath(); k.moveTo(0, -24); k.lineTo(6, 0); k.lineTo(0, 24); k.lineTo(-6, 0); k.closePath(); k.fill();
    k.font = 'bold 14px Georgia, serif'; k.textAlign = 'center'; k.fillText('N', 0, -28); k.restore();
    return c;
  }

  function marker(x, z, color, size = 7) {
    g.beginPath(); g.arc(px(x), pz(z), size, 0, Math.PI * 2); g.fillStyle = color; g.fill();
    g.lineWidth = 2; g.strokeStyle = 'rgba(30, 18, 6, 0.9)'; g.stroke();
  }
  function text(t, x, y, size = 15) {
    g.font = `italic bold ${size}px Georgia, serif`; g.textAlign = 'center';
    g.lineWidth = 4; g.strokeStyle = 'rgba(250, 236, 200, 0.85)'; g.strokeText(t, x, y);
    g.fillStyle = '#3a2410'; g.fillText(t, x, y);
  }

  /** draws the map for the current game: found places, carved stones, your camp and you */
  function draw(G, player, home, wreck) {
    if (!base) base = paintBase();
    g.drawImage(base, 0, 0);
    text('Shipwreck', px(wreck.x), pz(wreck.z) + 22, 13); marker(wreck.x, wreck.z, '#8a6440', 5);
    for (const id of PLACE_IDS) if (G.found.includes(id)) {
      const p = PLACES[id];
      marker(p.x, p.z, id === 'ruins' ? '#4fd8ff' : '#e8b44a', 7);
      text(p.name.replace(/^The /, ''), px(p.x), pz(p.z) - 13);
    }
    for (const [id, m] of Object.entries(MARKS)) if (G.marks.includes(id)) { g.beginPath(); g.arc(px(m.x), pz(m.z), 4, 0, Math.PI * 2); g.fillStyle = '#4fd8ff'; g.fill(); }
    if (home) { g.fillStyle = '#c0392b'; g.fillRect(px(home.x) - 5, pz(home.z) - 5, 10, 10); g.strokeStyle = '#2a1404'; g.lineWidth = 2; g.strokeRect(px(home.x) - 5, pz(home.z) - 5, 10, 10); }
    if (G.dropped) { marker(G.dropped.x, G.dropped.z, '#f2c14e', 6); text('Your lost bag', px(G.dropped.x), pz(G.dropped.z) - 12); }
    // you: an arrow pointing the way you face
    g.save(); g.translate(px(player.x), pz(player.z)); g.rotate(Math.PI - player.yaw);
    g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath();
    g.fillStyle = '#ff3b2f'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.restore();

    // the list: found places, and hints for the rest
    $('mapList').innerHTML = PLACE_IDS.map(id => {
      const p = PLACES[id], f = G.found.includes(id);
      return `<li class="${f ? '' : 'unknown'}"><b>${f ? p.name : 'Not found yet'}</b>${f ? '' : p.hint}</li>`;
    }).join('') + `<li><i>${G.found.length} of ${PLACE_IDS.length} places found · carved stones ${G.marks.length}/3</i></li>`;
  }
  return { draw };
}
