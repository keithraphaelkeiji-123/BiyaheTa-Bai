#!/usr/bin/env python3
"""DRIFT CITY: packs the whole game (and the three.js engine) into ONE html file that opens straight from disk.
Usage (repository root):  python3 driftcity/tools/single-file.py [output.html] [--artifact]
--artifact: the copy published as a Claude artifact. The artifact page is already sandboxed by claude.ai and adds its
own helper scripts, so this copy leaves out the page's own security policy (which would block them) and adds a search line.
Needs esbuild (downloaded by npx the first time): it joins the JavaScript modules into one script."""
import base64, json, os, re, subprocess, sys, tempfile
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
args = [a for a in sys.argv[1:] if a != '--artifact']
artifact = '--artifact' in sys.argv
out = args[0] if args else 'drift-city.html'
with tempfile.TemporaryDirectory() as tmp:
    js_path = os.path.join(tmp, 'bundle.js')
    subprocess.run(['npx', '--yes', 'esbuild@0.25.10', os.path.join(W, 'js', 'main.js'), '--bundle', '--format=iife', '--minify',
                    '--target=es2020', '--legal-comments=inline', '--outfile=' + js_path], check=True)
    js = open(js_path).read().replace('</script', '<\\/script')
html = open(os.path.join(W, 'index.html')).read()
css = open(os.path.join(W, 'css', 'style.css')).read()
# one file carries its script and styles inline, so the security policy allows inline code (still no network)
html = html.replace("script-src 'self'; style-src 'self' 'unsafe-inline';", "script-src 'unsafe-inline'; style-src 'unsafe-inline';")
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '\n</style>')
# the photo textures go inside the file too
T = os.path.join(W, 'assets', 'textures')
photos = {f[:-5]: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(T, f), 'rb').read()).decode() for f in sorted(os.listdir(T)) if f.endswith('.webp')}
P = os.path.join(W, 'assets', 'pics')
pics = {f[:-5]: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(P, f), 'rb').read()).decode() for f in sorted(os.listdir(P)) if f.endswith('.webp')}
F = os.path.join(W, 'assets', 'fonts')
html = re.sub(r"url\('\.\./assets/fonts/([\w-]+\.woff2)'\)", lambda m: "url('data:font/woff2;base64," + base64.b64encode(open(os.path.join(F, m[1]), 'rb').read()).decode() + "')", html)
html = html.replace('<script type="module" src="js/main.js"></script>', '<script>window.__DC_PHOTOS = ' + json.dumps(photos) + ';window.__DC_PICS = ' + json.dumps(pics) + ';</script>\n<script>\n' + js + '\n</script>')
if artifact:
    html, n = re.subn(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n', '', html)
    assert n == 1, 'security line changed: update this tool'
    html = html.replace('<title>DRIFT CITY</title>', '<title>DRIFT CITY</title>\n<meta name="claude:search" content="A 3D open-world driving and drifting game played in the browser, in landscape. Drive a rear-wheel-drive sports coupe through a downtown city with realistic car physics, handbrake drifts, a chase camera and a cockpit view.">', 1)
assert 'assets/fonts' not in html, 'the letters are not inside the file'
assert 'js/main.js' not in html and 'css/style.css' not in html, 'page layout changed: update this tool'
open(out, 'w').write(html)
print('wrote', out, os.path.getsize(out) // 1024, 'KB')
