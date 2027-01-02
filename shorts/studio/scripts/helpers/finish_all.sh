#!/bin/bash
# finish_all.sh <out dir> : next to farm.sh; as soon as a video of $OUT/farm.txt is rendered it is finished, checked and put on sheets (fin.sh). Can be started again.
S=/home/user/BiyaheTa-Bai/shorts/studio; F=$1
while read v c n; do [ -e $F/$v.done ] && continue; while ! [ -e $OUT/$v/rendered ]; do sleep 20; done; nice -n 5 $S/scripts/helpers/fin.sh $v $OUT/$v $F > $F/$v.fin 2>&1; touch $F/$v.done; echo "$v finished: $(grep -m1 -E 'PASS|FAIL' $F/$v.fin)"; [ -n "$ONE" ] && exit; done < $OUT/farm.txt
