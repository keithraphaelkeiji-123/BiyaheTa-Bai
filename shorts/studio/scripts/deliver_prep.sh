#!/bin/bash
# usage: deliver_prep.sh <video-dir-name in src/videos> <shorts folder> <mp4 name> <thumb second>
# limiter remux from audio/mix.wav, shots.json from story.ts, QA sheet, thumb.jpg (+ 300x533 copy in /tmp/thumb_<folder>.jpg)
set -e
V=$1; D=/home/user/BiyaheTa-Bai/shorts/$2; M=$3; TS=$4
cd $D
python3 - "$V" <<'P'
import re, json, sys
s = open(f"/home/user/BiyaheTa-Bai/shorts/studio/src/videos/{sys.argv[1]}/story.ts").read()
tot = int(re.search(r"export const TOTAL = (\d+)", s).group(1))
sh = [{"id": int(i), "a": int(a), "b": (tot if b == "TOTAL" else int(b))} for i, a, b in re.findall(r"\{ id: (\d+), a: (\d+), b: (\w+)", s)]
m = re.search(r"XFADE[^=]*= \{([^}]*)\}", s)
if m: xf = dict((int(k), int(v)) for k, v in re.findall(r"(\d+): (\d+)", m.group(1)))
else:
    n = int(re.search(r"XFADE.*?\[s\.id, (\d+)\]", s).group(1)); xf = {d["id"]: n for d in sh[1:]}
x = [[d["a"] - xf[d["id"]] // 2, d["a"] + xf[d["id"]] // 2] for d in sh if d["id"] in xf]
json.dump({"shots": sh, "xfade": x}, open("shots.json", "w"))
print(len(sh), "shots, total", tot)
P
ffmpeg -v error -y -i "$M" -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -af "alimiter=limit=0.6:attack=1:release=60:level=false" -c:a aac -b:a 192k -shortest -movflags +faststart /tmp/lim.mp4 && mv /tmp/lim.mp4 "$M"
python3 /home/user/BiyaheTa-Bai/shorts/studio/scripts/short_qa.py "$M" /tmp/qa_$2 shots.json | tail -15
ffmpeg -v error -y -ss $TS -i "$M" -frames:v 1 -q:v 3 thumb.jpg
ffmpeg -v error -y -i thumb.jpg -vf scale=300:533 -q:v 5 /tmp/thumb_$2.jpg
ls -la "$M" thumb.jpg; ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$M"
