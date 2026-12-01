#!/bin/bash
# "The War of the Bucket", Lake quality standard: 8 chunks rendered at 540x960 (render/bucketL-*; local files in out/bucket/L win),
# joined with clean timestamps, lanczos upscale to 1080x1920, x264 CRF 18 slow, the mix muxed in.
set -e
cd "$(dirname "$0")/.."
P=out/bucket/L; mkdir -p $P
ORDER="0-255 256-511 512-767 768-1023 1024-1279 1280-1407 1408-1535 1536-1663 1664-1791 1792-1949"
for R in $ORDER; do
  [ -s $P/part_$R.mp4 ] && continue
  B=render/bucketL-$R; git ls-remote --exit-code origin refs/heads/render/bucketM-$R >/dev/null && B=render/bucketM-$R
  git -C ../.. fetch --depth=1 origin $B
  git -C ../.. show FETCH_HEAD:shorts/renders/part_$R.mp4 > $P/part_$R.mp4
done
( for R in $ORDER; do echo "file 'part_$R.mp4'"; done ) > $P/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $P/list.txt -c copy out/bucket/video_540.mp4
ffmpeg -v error -y -i out/bucket/video_540.mp4 -i ../bucket/audio/mix.wav -map 0:v:0 -map 1:a:0 \
  -vf "setpts=N/(30*TB),scale=1080:1920:flags=lanczos" -r 30 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest ../bucket/The_War_of_the_Bucket.mp4
ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames -of compact ../bucket/The_War_of_the_Bucket.mp4
