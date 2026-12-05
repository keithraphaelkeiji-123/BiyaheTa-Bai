#!/bin/bash
# "Miss Unsinkable": fetch the 16 full-res chunks (render/ship-*; local files in out/ship/parts win), join, mux the mix.
set -e
cd "$(dirname "$0")/.."
P=out/ship/parts; mkdir -p $P
ORDER="0-132 133-265 266-398 399-531 532-665 666-798 799-931 932-1064 1065-1197 1198-1330 1331-1463 1464-1597 1598-1730 1731-1863 1864-1996 1997-2129"
for R in $ORDER; do
  [ -s $P/part_$R.mp4 ] && continue
  git -C ../.. fetch --depth=1 origin render/ship-$R
  git -C ../.. show FETCH_HEAD:shorts/renders/part_$R.mp4 > $P/part_$R.mp4
done
( for R in $ORDER; do echo "file 'part_$R.mp4'"; done ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy out/ship/video.mp4
ffmpeg -v error -y -i out/ship/video.mp4 -i ../unsinkable/audio/mix.wav -map 0:v:0 -map 1:a:0 -vf "setpts=N/(30*TB)" -r 30 \
  -c:v libx264 -b:v 9M -maxrate 12M -bufsize 18M -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -shortest \
  ../unsinkable/Miss_Unsinkable.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../unsinkable/Miss_Unsinkable.mp4
