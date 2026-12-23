# usage: python3 shorts/add_yt.py <key in youtube_meta.json, e.g. togo/X.mp4>: adds the YouTube title/description block to that video's shelf card
import sys, os, re, json, html
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); k = sys.argv[1]
t, d = json.load(open(os.path.join(root, "shorts/scripts/youtube_meta.json")))[k]
key = re.sub(r"[^a-z0-9]+", "-", ("shorts/" + k).lower()).strip("-")
p = os.path.join(root, "shorts/shorts_shelf.html"); s = open(p).read()
a = s.index(f'data-key="{key}"'); e = s.index("  </div>\n</article>", a)
assert 'class="scr yt"' not in s[a:e], "block exists"
b = f'''    <details class="scr yt"><summary>YouTube title &amp; description</summary><div class="yt-body"><p class="yt-l">Title</p><p class="yt-t">{html.escape(t)}</p><button type="button" class="ycopy" data-f="yt-t">Copy title</button><p class="yt-l">Description</p><p class="yt-d">{html.escape(d)}</p><button type="button" class="ycopy" data-f="yt-d">Copy description</button></div></details>\n'''
open(p, "w").write(s[:e] + b + s[e:]); print("added yt block", key)
