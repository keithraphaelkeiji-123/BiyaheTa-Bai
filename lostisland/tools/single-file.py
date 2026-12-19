#!/usr/bin/env python3
"""LOST ISLAND: packs the whole game (and the three.js engine) into ONE html file that opens straight from disk.
Usage (repository root):  python3 lostisland/tools/single-file.py [output.html] [--artifact]
--artifact: the copy published as a Claude artifact. The artifact page is already sandboxed by claude.ai and adds its
own helper scripts, so this copy leaves out the page's own security policy (which would block them) and adds a search line.
Needs esbuild (downloaded by npx the first time): it joins the JavaScript modules into one script."""
import os, subprocess, sys, tempfile
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
args = [a for a in sys.argv[1:] if a != '--artifact']
artifact = '--artifact' in sys.argv
out = args[0] if args else 'lost-island.html'
with tempfile.TemporaryDirectory() as tmp:
    js_path = os.path.join(tmp, 'bundle.js')
    subprocess.run(['npx', '--yes', 'esbuild@0.25.10', os.path.join(W, 'js', 'main.js'), '--bundle', '--format=iife', '--minify',
                    '--target=es2020', '--legal-comments=inline', '--outfile=' + js_path], check=True)
    js = open(js_path).read().replace('</script', '<\\/script')
html = open(os.path.join(W, 'index.html')).read()
css = open(os.path.join(W, 'css', 'style.css')).read()
# one file has to carry its script and styles inline, so the security policy allows inline code (still no network)
html = html.replace("script-src 'self'; style-src 'self';", "script-src 'unsafe-inline'; style-src 'unsafe-inline';")
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '\n</style>')
# the realistic castaway model rides inside the page as text (base64), since one file cannot fetch another
import base64
glb = base64.b64encode(open(os.path.join(W, 'assets', 'castaway.glb'), 'rb').read()).decode()
html = html.replace('<script type="module" src="js/main.js"></script>', '<script>window.__LI_CASTAWAY = "' + glb + '";</script>\n<script>\n' + js + '\n</script>')
if artifact:
    import re
    html, n = re.subn(r'<!-- Security:[^>]*-->\n<meta http-equiv="Content-Security-Policy"[^>]*>\n', '', html)
    assert n == 1, 'security line changed: update this tool'
    html = html.replace('<title>Lost Island</title>', '<title>Lost Island</title>\n<meta name="claude:search" content="A 3D survival game played in the browser, in landscape. You wash up on a tropical island as a castaway, gather food and water, craft tools, build a camp with a fire, shelter and bed, and go fishing. Island survival adventure with a third-person 3D character, jungle, beach and lake.">', 1)
assert 'js/main.js' not in html and 'css/style.css' not in html, 'page layout changed: update this tool'
open(out, 'w').write(html)
print('wrote', out, os.path.getsize(out) // 1024, 'KB')
