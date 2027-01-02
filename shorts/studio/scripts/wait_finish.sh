#!/bin/bash
# usage: wait_finish.sh <prefix> "<ranges>" <finish script> <video dir> <folder> <mp4> <thumb s>
P=$1; RS=$2; FIN=$3; V=$4; D=$5; M=$6; TS=$7
cd /home/user/BiyaheTa-Bai/shorts/studio
for i in $(seq 1 118); do n=0; t=0; for R in $RS; do t=$((t+1)); git ls-remote --exit-code origin refs/heads/render/$P-$R >/dev/null 2>&1 && n=$((n+1)); done; echo "$P $n/$t"; [ $n -eq $t ] && break; sleep 60; done
[ $n -eq $t ] && bash scripts/$FIN && bash scripts/deliver_prep.sh $V $D $M $TS
