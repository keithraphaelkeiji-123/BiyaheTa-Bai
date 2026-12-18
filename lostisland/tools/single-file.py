#!/usr/bin/env python3
"""LOST ISLAND: packs the whole game (and the three.js engine) into ONE html file that opens straight from disk.
Usage (repository root):  python3 lostisland/tools/single-file.py [output.html]
Needs esbuild (downloaded by npx the first time): it joins the JavaScript modules into one script."""
import os, subprocess, sys, tempfile
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
out = sys.argv[1] if len(sys.argv) > 1 else 'lost-island.html'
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
html = html.replace('<script type="module" src="js/main.js"></script>', '<script>\n' + js + '\n</script>')
assert 'js/main.js' not in html and 'css/style.css' not in html, 'page layout changed: update this tool'
open(out, 'w').write(html)
print('wrote', out, os.path.getsize(out) // 1024, 'KB')
