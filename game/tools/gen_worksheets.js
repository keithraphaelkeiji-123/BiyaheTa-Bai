global.window = {}; require(require('path').join(__dirname, '../web/levels.js'));
const D = window.LEVEL_DATA, fs = require('fs');
const L = { en: { t: "Biyahe' ta Bai: Philippine history worksheet", s: 'Facts from the 38 landmark postcards in the game, level by level. Part 2 is a fill-in-the-year quiz; the answer key is on the last page.', lv: 'Level', q: 'Part 2: What year?', qi: 'Fill in the missing year.', k: 'Answer key', n: 'Name', d: 'Date' },
  fil: { t: "Biyahe' ta Bai: Worksheet sa kasaysayan ng Pilipinas", s: 'Mga katotohanan mula sa 38 postcard ng mga palatandaan sa laro, bawat level. Ang Bahagi 2 ay quiz sa taon; nasa huling pahina ang susi sa pagwawasto.', lv: 'Level', q: 'Bahagi 2: Anong taon?', qi: 'Isulat ang nawawalang taon.', k: 'Susi sa pagwawasto', n: 'Pangalan', d: 'Petsa' },
  ceb: { t: "Biyahe' ta Bai: Worksheet sa kasaysayan sa Pilipinas", s: 'Mga kamatuoran gikan sa 38 ka postcard sa mga landmark sa dula, matag level. Ang Bahin 2 usa ka quiz sa tuig; anaa sa kataposang panid ang yawe sa tubag.', lv: 'Level', q: 'Bahin 2: Unsang tuiga?', qi: 'Isulat ang nawala nga tuig.', k: 'Yawe sa tubag', n: 'Ngalan', d: 'Petsa' } };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const l in L) {
  const T = L[l]; let h = `<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(T.t)}</title><style>
body{font:15px/1.5 Georgia,serif;color:#1b1430;max-width:760px;margin:24px auto;padding:0 16px;background:#fff}h1{font:900 26px system-ui,sans-serif;margin:0 0 4px}h2{font:800 18px system-ui,sans-serif;border-bottom:3px solid #ffd23f;padding-bottom:2px;margin-top:22px}
.meta{display:flex;gap:24px;margin:14px 0}.meta span{flex:1;border-bottom:1px solid #999}.card{margin:8px 0;break-inside:avoid}.card b{font-family:system-ui,sans-serif}ol li{margin:10px 0;break-inside:avoid}.blank{display:inline-block;min-width:70px;border-bottom:2px solid #1b1430}
.key{break-before:page}@media print{body{margin:0}a{color:inherit}}</style></head><body><h1>${esc(T.t)}</h1><p>${esc(T.s)}</p><div class="meta"><span>${T.n}:</span><span>${T.d}:</span></div>`;
  D.levels.forEach((lv, i) => { h += `<h2>${T.lv} ${i + 1}: ${esc(lv.name)}</h2>`; for (const it of lv.items) h += `<div class="card"><b>${esc(D.cards[it.c].title)}</b><br>${esc(D.facts[l][it.c])}</div>`; });
  h += `<h2 class="key0">${esc(T.q)}</h2><p>${esc(T.qi)}</p><ol>`; const keys = [];
  for (const id in D.quizYear) { const y = String(D.quizYear[id]); h += `<li><b>${esc(D.cards[id].title)}:</b> ${esc(D.facts[l][id]).split(y).join('<span class="blank"></span>')}</li>`; keys.push(`${esc(D.cards[id].title)}: ${y}`); }
  h += `</ol><div class="key"><h2>${esc(T.k)}</h2><ol>${keys.map(k => '<li>' + k + '</li>').join('')}</ol></div></body></html>`;
  fs.writeFileSync(require('path').join(__dirname, '../teacher', `worksheet_${l}.html`), h);
}
console.log(Object.keys(D.quizYear).length, 'quiz items');
