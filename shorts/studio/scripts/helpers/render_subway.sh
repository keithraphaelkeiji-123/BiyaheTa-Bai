#!/bin/bash
# Subway under Broadway: full render at 1440x2560, 60-frame chunks, 3 queues. Restart-safe: finished chunks are skipped.
O=${OUT:-/tmp/shorts_qa}/subway; mkdir -p $O/r; cd /home/user/BiyaheTa-Bai/shorts/studio; export ENTRY=src/dev_subway.tsx COMP=SubwayShort
N=1924
q() { sleep $((2*$1)); for ((a=$1*60; a<N; a+=180)); do b=$((a+59)); [ $b -gt $((N-1)) ] && b=$((N-1)); f=$O/r/c_$a-$b.mp4; [ -e $f ] && continue
  for t in 1 2 3; do node scripts/speed.mjs '{"post":{"shadow":2048,"dpr":1.3333333333333333}}' 1.3333333333333333 $a-$b $O/r/tmp_$a.mp4 1 > $O/r/log_$a.txt 2>&1 && mv $O/r/tmp_$a.mp4 $f && break; sleep 5; done; [ -e $f ] || echo "FAILED $a"; done; }
q 0 & q 1 & q 2 & wait; echo "chunks: $(ls $O/r/c_*.mp4 | wc -l) of 33"
