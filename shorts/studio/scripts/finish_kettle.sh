#!/bin/bash
# "The Kettle War", Lake quality standard: 2 local chunks at 540x960, joined, lanczos upscale to 1080x1920,
# x264 CRF 18 slow, the mix muxed in.
set -e
cd "$(dirname "$0")/.."
P=out/kettle
( for a in $(seq 0 125 1999); do echo "file 'c_$a-$((a+124)).mp4'"; done ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy $P/video_540.mp4
ffmpeg -v error -y -i $P/video_540.mp4 -i ../kettle/audio/mix.wav -map 0:v:0 -map 1:a:0 \
  -vf "setpts=N/(30*TB),scale=1080:1920:flags=lanczos" -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest ../kettle/The_Kettle_War.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../kettle/The_Kettle_War.mp4
