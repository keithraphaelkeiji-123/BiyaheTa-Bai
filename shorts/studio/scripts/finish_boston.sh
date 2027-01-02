#!/bin/bash
# "The Horse Flu and the Great Boston Fire": fetch the 33 full-res chunks of 64 frames (render/boston-*; local files in out/boston/parts win), join with
# clean timestamps (setpts=N/30: concat of separate chunks leaves gaps that drift the picture behind the sound), mux the mix.
set -e
cd "$(dirname "$0")/.."
P=out/boston/parts; mkdir -p $P
ORDER=""; for i in $(seq 0 32); do a=$((i*64)); b=$((a+63)); [ $b -gt 2054 ] && b=2054; ORDER="$ORDER $a-$b"; done
for R in $ORDER; do
  [ -s $P/part_$R.mp4 ] && continue
  git -C ../.. fetch --depth=1 origin render/boston-$R
  git -C ../.. show FETCH_HEAD:shorts/renders/part_$R.mp4 > $P/part_$R.mp4
done
( for R in $ORDER; do echo "file 'part_$R.mp4'"; done ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy out/boston/video.mp4
ffmpeg -v error -y -i out/boston/video.mp4 -i ../boston/audio/mix.wav -map 0:v:0 -map 1:a:0 -vf "setpts=N/(30*TB)" -r 30 \
  -c:v libx264 -b:v 9M -maxrate 12M -bufsize 18M -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -shortest \
  ../boston/Boston_Horse_Flu_Fire.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../boston/Boston_Horse_Flu_Fire.mp4
