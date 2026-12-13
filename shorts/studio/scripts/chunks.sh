#!/bin/bash
# usage: COMP=X bash scripts/chunks.sh <outdir> <end> <chunk> <queue 0|1> [queues=2] [start=0]
# renders the missing chunk files <outdir>/c_<a>-<b>.mp4 (queue k takes every other chunk); skips finished ones, so it resumes
out=$1; total=$2; size=$3; q=$4; nq=${5:-2}; start=${6:-0}
i=0
for ((a=start; a<total; a+=size)); do
  b=$((a+size-1)); [ $b -ge $total ] && b=$((total-1))
  if [ $((i % nq)) -eq $q ] && [ ! -s "$out/c_$a-$b.mp4" ]; then
    node scripts/speed.mjs '{"post":{"shadow":2048,"dpr":0.5}}' 0.5 $a-$b "$out/tmp_$a-$b.mp4" 2 > "$out/log_$a-$b.txt" 2>&1 && mv "$out/tmp_$a-$b.mp4" "$out/c_$a-$b.mp4"
  fi
  i=$((i+1))
done
echo "queue $q done"
