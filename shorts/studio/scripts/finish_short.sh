#!/bin/bash
# Generic finish step with a QA gate (CLAUDE.md quality standard + lessons 10-12).
#   scripts/finish_short.sh <video> <chunkdir> <mix.wav> <final.mp4> [helperdir ...]
# <video>     folder name under src/videos (e.g. zanzibar)
# <chunkdir>  local render chunks named c_<a>-<b>.mp4 (speed.mjs output)
# helperdirs  chunks rendered on other machines; a helper chunk is copied in when newer
# Steps: scene audit (fails fast, before any encode) -> chunk coverage/frame counts/staleness ->
# concat -> lanczos 1440x2560 (or 1080x1920 for smaller chunks), x264 CRF 18 slow, AAC 192k with a true-peak limiter (oversampled 4x, about -1.4 dBTP) -> qa_check.
# Only a PASS lands at <final.mp4>; otherwise the encode is kept as <final>_FAILED_QA.mp4, exit 1.
# FORCE_STALE=1 accepts chunks older than the video's source (only when the change can't affect them).
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -ge 4 ] || { sed -n '2,11p' "$0"; exit 2; }
V=$1; C=$2; MIX=$3; OUT=$4; shift 4
SRC=src/videos/$V
[ -d "$SRC" ] || { echo "no $SRC"; exit 2; }
[ -f "$MIX" ] || { echo "no mix $MIX"; exit 2; }
QA=${OUT%.mp4}_qa; mkdir -p "$QA"
fail() { echo "FINISH FAIL: $*"; exit 1; }

echo "== 1/4 scene audit"
if grep -q "^PASS" "$QA/scene_audit.md" 2>/dev/null && [ -z "$(find "$SRC" scripts/scene_audit.mjs -newer "$QA/scene_audit.md" -type f)" ]; then echo "PASS (already audited, nothing changed since)"
else node scripts/scene_audit.mjs "$V" "$QA" | grep -E "^(PASS|FAIL)" || fail "scene audit (see $QA/scene_audit.md)"; fi
N=$(python3 -c "import json;print(json.load(open('$QA/scene_audit.json'))['frames'])")

echo "== 2/4 chunks (0..$((N-1)))"
for H in "$@"; do for f in "$H"/c_*.mp4; do [ -e "$f" ] || continue
  b=$(basename "$f"); if [ ! -e "$C/$b" ] || [ "$f" -nt "$C/$b" ]; then cp -p "$f" "$C/"; echo "  took $b from $H"; fi
done; done
NEWEST=$(find "$SRC" -type f -printf '%T@\n' | sort -n | tail -1)
python3 - "$C" "$N" "$NEWEST" "${FORCE_STALE:-0}" <<'EOF' || fail "chunks"
import sys, os, re, glob, subprocess
c, n, newest, force = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), sys.argv[4] == "1"
ch = {}
for p in glob.glob(os.path.join(c, "c_*.mp4")):
    m = re.fullmatch(r"c_(\d+)-(\d+)\.mp4", os.path.basename(p))
    if m: ch[int(m[1])] = (int(m[2]), p)
at, bad, files = 0, [], []
while at < n:
    if at not in ch: bad.append(f"missing chunk starting at frame {at}"); break
    b, p = ch[at]
    got = int(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries",
        "stream=nb_read_packets", "-of", "csv=p=0", p], capture_output=True, text=True).stdout.strip().strip(",") or 0)
    if got != b - at + 1: bad.append(f"{os.path.basename(p)} has {got} frames, expected {b-at+1}")
    if os.path.getmtime(p) < newest and not force: bad.append(f"{os.path.basename(p)} is older than the latest change in the video source (stale)")
    files.append(os.path.basename(p)); at = b + 1
if at != n and not bad: bad.append(f"chunks end at {at}, video has {n} frames")
for x in bad: print("  " + x)
open(os.path.join(c, "list.txt"), "w").write("".join(f"file '{f}'\n" for f in files))
print(f"  {len(files)} chunks, {n} frames" if not bad else "")
sys.exit(1 if bad else 0)
EOF

echo "== 3/4 encode"
TMP=${OUT%.mp4}_candidate.mp4
# 1440x2560 when the chunks were drawn that big (dpr and scale 1.3333333, the sharper standard since Dec 26 2026), else 1080x1920
CW=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$(ls "$C"/c_*.mp4 | head -1)" | tr -d ,)
if [ "$CW" -ge 1440 ]; then SCL=1440:2560; else SCL=1080:1920; fi; echo "  $SCL (chunks are $CW wide)"
ffmpeg -v error -y -f concat -safe 0 -i "$C/list.txt" -c copy "$QA/video_540.mp4"
ffmpeg -v error -y -i "$QA/video_540.mp4" -i "$MIX" -map 0:v:0 -map 1:a:0 \
  -vf "setpts=N/(30*TB),scale=$SCL:flags=lanczos" -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p \
  -af "aresample=192000,alimiter=limit=${LIM:-0.75}:level=false:attack=2:release=60,aresample=48000" -c:a aac -b:a 192k -shortest "$TMP"
# GitHub refuses files over 100 MB (the raw download link needs the file in git). Busy frames (thousands of
# balloons, confetti) can push CRF 18 past that: then keep CRF 18 but cap the bitrate so it lands near 92 MB.
SZ=$(stat -c %s "$TMP")
if [ "$SZ" -gt 95000000 ]; then
  DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP")
  KB=$(python3 -c "print(int((92e6*8/$DUR - 200e3)/1000))")
  echo "  $((SZ/1000000)) MB is over the GitHub limit: re-encoding at CRF 18 capped at ${KB}k"
  ffmpeg -v error -y -i "$QA/video_540.mp4" -i "$MIX" -map 0:v:0 -map 1:a:0 \
    -vf "setpts=N/(30*TB),scale=$SCL:flags=lanczos" -r 30 -c:v libx264 -crf 18 -maxrate ${KB}k -bufsize $((KB*2))k \
    -preset slow -pix_fmt yuv420p \
    -af "aresample=192000,alimiter=limit=${LIM:-0.75}:level=false:attack=2:release=60,aresample=48000" -c:a aac -b:a 192k -shortest "$TMP"
  echo "  now $(( $(stat -c %s "$TMP")/1000000 )) MB"
fi

echo "== 4/4 video QA"
CH=$(basename "$(ls "$C"/c_0-*.mp4 | head -1)" .mp4); CH=$(( ${CH#c_0-} + 1 )) # the real chunk length, so the seam check looks at real seams
if python3 scripts/qa_check.py "$TMP" "$QA" --audit "$QA/scene_audit.json" --audio "$MIX" --chunk "$CH"; then
  mv -f "$TMP" "$OUT"; rm -f "$QA/video_540.mp4"
  ffprobe -v error -show_entries format=duration,size -of compact "$OUT"
  echo "FINISH PASS: $OUT  (now watch the 6 fps sheets in $QA/sheets before delivering)"
else
  mv -f "$TMP" "${OUT%.mp4}_FAILED_QA.mp4"; fail "video QA (see $QA/report.md)"
fi
