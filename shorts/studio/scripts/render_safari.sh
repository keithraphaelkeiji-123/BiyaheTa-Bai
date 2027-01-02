#!/bin/bash
# "Waka Waka 2027": local chunks at the Lake quality standard (540x960 internal, shadow 2048).
cd "$(dirname "$0")/.."
P=out/safari/L; mkdir -p $P
for R in 0-319 320-639 640-959 960-1279 1280-1599 1600-1919 1920-2239 2240-2549; do
  [ -s $P/part_$R.mp4 ] && continue
  COMP=SafariShort node scripts/speed.mjs '{"post":{"shadow":2048,"dpr":0.5}}' 0.5 $R $P/tmp_$R.mp4 2 > $P/log_$R.txt 2>&1 && mv $P/tmp_$R.mp4 $P/part_$R.mp4
done
echo ALLDONE
