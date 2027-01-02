#!/bin/bash
# queue.sh <video> <Comp> <frames> <video before it> : freezes the sources now, renders once the video before it is completely rendered
S=/home/user/BiyaheTa-Bai/shorts/studio; O=$OUT/$1/studio; mkdir -p $O; tar -C $S --exclude=node_modules --exclude=out -cf - . | tar -C $O -xf -; ln -s $S/node_modules $O/node_modules
while ! [ -e $OUT/$4/rendered ]; do sleep 20; done; $O/scripts/helpers/render.sh $1 $2 $3 && touch $OUT/$1/rendered
