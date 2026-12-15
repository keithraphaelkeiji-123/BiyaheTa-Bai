/* COLOR PANIC: packs the whole game into ONE html file (CSS and every script inlined).
   Handy to send the game to someone, open it with a double-click, or give it to an AI assistant to read.
   Run from the repository root:   node colorpanic/tools/bundle.js
   Output: colorpanic/dist/color-panic-single-file.html   (no packages needed) */
const fs = require('fs');
const path = require('path');

const WEB = path.resolve(__dirname, '../web');
const OUT = path.resolve(__dirname, '../dist/color-panic-single-file.html');

let html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');

// The app's security policy only allows script FILES ('self'). A single file has to inline its scripts,
// so this copy gets its own policy that allows inline code but still blocks all network access.
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'">`);

// inline the stylesheet
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/, (m, href) =>
  '<style>\n' + fs.readFileSync(path.join(WEB, href), 'utf8') + '\n</style>');

// inline every script, in the same order, with a marker comment so readers can find each file
const scripts = [];
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  scripts.push(src);
  const code = fs.readFileSync(path.join(WEB, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '<script>\n/* ===== ' + src + ' ===== */\n' + code + '\n</script>';
});

const header = `<!--
  COLOR PANIC - single-file build (made by colorpanic/tools/bundle.js on ${new Date().toISOString().slice(0, 10)}).
  A portrait color-reaction arcade game: read the instruction, tap the right tile before the timer runs out.
  Open this file in a browser to play. Source files inlined below: css/style.css, ${scripts.join(', ')}.
  The real project keeps them as separate files in colorpanic/web/.
-->
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n' + header));
console.log('wrote', path.relative(process.cwd(), OUT), Math.round(fs.statSync(OUT).size / 1024) + ' KB,', scripts.length, 'scripts inlined');
