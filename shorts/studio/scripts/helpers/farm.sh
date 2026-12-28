#!/bin/bash
# farm.sh : renders every line "<video> <Comp> <frames>" of $OUT/farm.txt in order, from the frozen copy in $OUT/<video>/studio. Start it again after a stop:
# finished videos and finished chunks are skipped. freeze first with: farm.sh freeze <video> <Comp> <frames>
S=/home/user/BiyaheTa-Bai/shorts/studio
if [ "$1" = freeze ]; then O=$OUT/$2; rm -rf $O; mkdir -p $O/studio; tar -C $S --exclude=node_modules --exclude=out -cf - . | tar -C $O/studio -xf -; ln -s $S/node_modules $O/studio/node_modules; echo "$2 $3 $4" >> $OUT/farm.txt; exit; fi
i=1; while l=$(sed -n ${i}p $OUT/farm.txt); [ -n "$l" ]; do set -- $l; [ -e $OUT/$1/rendered ] || { $OUT/$1/studio/scripts/helpers/render.sh $1 $2 $3; [ "$(ls $OUT/$1/r/c_*.mp4 | wc -l)" = $((($3+59)/60)) ] && touch $OUT/$1/rendered; }; i=$((i+1)); done
