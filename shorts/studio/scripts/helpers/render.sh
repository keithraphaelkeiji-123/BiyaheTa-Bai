#!/bin/bash
# render.sh <video> <Comp> <frames> : full render at 1440x2560, 60-frame chunks, 3 queues, into $OUT/<video>. Restart-safe: finished chunks are skipped.
V=$1; O=${OUT:-/tmp/shorts_qa}/$V; mkdir -p $O/r; S=/home/user/BiyaheTa-Bai/shorts/studio
# a frozen copy: the sources may be edited while this renders
[ -d $O/studio ] || { mkdir -p $O/studio; tar -C $S --exclude=node_modules --exclude=out -cf - . | tar -C $O/studio -xf -; ln -s $S/node_modules $O/studio/node_modules; }; cd $O/studio; export ENTRY=src/dev_$V.tsx COMP=$2; N=$3
q() { sleep $((2*$1)); for ((a=$1*60; a<N; a+=180)); do b=$((a+59)); [ $b -gt $((N-1)) ] && b=$((N-1)); f=$O/r/c_$a-$b.mp4; [ -e $f ] && continue
  for t in 1 2 3; do node scripts/speed.mjs '{"post":{"shadow":2048,"dpr":1.3333333333333333}}' 1.3333333333333333 $a-$b $O/r/tmp_$a.mp4 1 > $O/r/log_$a.txt 2>&1 && mv $O/r/tmp_$a.mp4 $f && break; sleep 5; done; [ -e $f ] || echo "FAILED $a"; done; }
q 0 & q 1 & q 2 & wait; echo "$V chunks: $(ls $O/r/c_*.mp4 | wc -l) of $(((N+59)/60))"
