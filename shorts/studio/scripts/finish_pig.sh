#!/bin/bash
# "The Pig War": fetch the 32 full-res chunks of 64 frames (render/pig-*; local files in out/pig/parts win), join with
# clean timestamps (setpts=N/30: concat of separate chunks leaves gaps that drift the picture behind the sound), mux the mix.
set -e
cd "$(dirname "$0")/.."
P=out/pig/parts; mkdir -p $P
ORDER=""; for i in $(seq 0 31); do a=$((i*64)); b=$((a+63)); [ $b -gt 2009 ] && b=2009; ORDER="$ORDER $a-$b"; done
for R in $ORDER; do
  [ -s $P/part_$R.mp4 ] && continue
  git -C ../.. fetch --depth=1 origin render/pig-$R
  git -C ../.. show FETCH_HEAD:shorts/renders/part_$R.mp4 > $P/part_$R.mp4
done
( for R in $ORDER; do echo "file 'part_$R.mp4'"; done ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy out/pig/video.mp4
ffmpeg -v error -y -i out/pig/video.mp4 -i ../pig/audio/mix.wav -map 0:v:0 -map 1:a:0 -vf "setpts=N/(30*TB)" -r 30 \
  -c:v libx264 -b:v 9M -maxrate 12M -bufsize 18M -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -shortest \
  ../pig/The_Pig_War.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../pig/The_Pig_War.mp4
