#!/bin/bash
# "The Man Who Sold the Eiffel Tower", Lake quality standard: 125-frame chunks (local 0-624 in out/eif_r, helpers' in ../eiffel_chunks)
# joined, lanczos upscale to 1080x1920, x264 CRF 18 slow, the mix muxed in.
set -e
cd "$(dirname "$0")/.."
P=out/eif_r
cp -n ../eiffel_chunks/c_*.mp4 $P/ 2>/dev/null || true
( for a in $(seq 0 125 2000); do echo "file 'c_$a-$((a+124)).mp4'"; done; echo "file 'c_2125-2204.mp4'" ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy $P/video_540.mp4
ffmpeg -v error -y -i $P/video_540.mp4 -i ../eiffel/audio/mix.wav -map 0:v:0 -map 1:a:0 \
  -vf "setpts=N/(30*TB),scale=1080:1920:flags=lanczos" -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest ../eiffel/The_Man_Who_Sold_the_Eiffel_Tower.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../eiffel/The_Man_Who_Sold_the_Eiffel_Tower.mp4
