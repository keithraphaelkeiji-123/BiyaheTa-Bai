# usage: python3 add_card.py <mp4 path rel to repo root> "<Title>" "<blurb>" <script.txt> <thumb second>
# inserts a newest-first card into shorts_shelf.html (thumbnail, length, size, Download MP4, narration script)
import sys, os, subprocess, base64, html, re, json
mp4, title, blurb, scr, ts = sys.argv[1:6]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
full = os.path.join(root, mp4)
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", full]).decode())
size = os.path.getsize(full) / 1e6
tmp = "/tmp/_thumb.jpg"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", ts, "-i", full, "-frames:v", "1", "-vf", "scale=300:-2", "-q:v", "4", tmp], check=True)
b64 = base64.b64encode(open(tmp, "rb").read()).decode()
key = re.sub(r"[^a-z0-9]+", "-", mp4.lower()).strip("-")
paras = [p.strip() for p in open(scr).read().split("\n") if p.strip()]
words = sum(len(p.split()) for p in paras)
body = "".join(f"<p>{html.escape(p)}</p>" for p in paras)
url = f"https://github.com/keithraphaelkeiji-123/BiyaheTa-Bai/raw/claude/hello-o3nhs3/{mp4}"
card = f'''<article class="card" data-key="{key}">
  <div class="thumb"><img src="data:image/jpeg;base64,{b64}" alt="{html.escape(title)} thumbnail"></div>
  <div class="info">
    <h2>{html.escape(title)}</h2>
    <p>{html.escape(blurb)}</p>
    <p class="meta"><span>{int(dur // 60)}:{int(round(dur % 60)):02d}</span><span>1080 × 1920</span><span>{size:.0f} MB</span></p>
    <a class="dl" href="{url}" target="_blank" rel="noopener">Download MP4</a>
    <details class="scr"><summary>Narration script · {words} words</summary><div class="scr-body">{body}</div><button type="button" class="copy">Copy script</button></details>
  </div>
</article>
'''
p = os.path.join(root, "shorts/shorts_shelf.html"); s = open(p).read()
assert f'data-key="{key}"' not in s, "card exists"
i = s.index('<article class="card"'); s = s[:i] + card + s[i:]
open(p, "w").write(s); print("added", key, f"{dur:.1f}s {size:.0f}MB {words} words")
