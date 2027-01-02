#!/bin/bash
# "The Great Stink": fetch the 17 full-res chunks (render/stink-*; local files in out/stink/parts win), join with
# clean timestamps (setpts=N/30: concat of separate chunks leaves gaps that drift the picture behind the sound), mux the mix.
set -e
cd "$(dirname "$0")/.."
P=out/stink/parts; mkdir -p $P
ORDER=""; for i in $(seq 0 16); do a=$((i*128)); b=$((a+127)); [ $b -gt 2129 ] && b=2129; ORDER="$ORDER $a-$b"; done
for R in $ORDER; do
  [ -s $P/part_$R.mp4 ] && continue
  git -C ../.. fetch --depth=1 origin render/stink-$R
  git -C ../.. show FETCH_HEAD:shorts/renders/part_$R.mp4 > $P/part_$R.mp4
done
( for R in $ORDER; do echo "file 'part_$R.mp4'"; done ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy out/stink/video.mp4
ffmpeg -v error -y -i out/stink/video.mp4 -i ../stink/audio/mix.wav -map 0:v:0 -map 1:a:0 -vf "setpts=N/(30*TB)" -r 30 \
  -c:v libx264 -b:v 9M -maxrate 12M -bufsize 18M -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -shortest \
  ../stink/The_Great_Stink.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../stink/The_Great_Stink.mp4
