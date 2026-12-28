#!/bin/bash
# blinktest.sh <video> <Comp> [share] : 3 frames in a row of every shot; prints "frame, blinking pixels, where" for the bad ones
cd /home/user/BiyaheTa-Bai/shorts/studio; F=$(node -e '
const fs=require("fs"),{buildSync}=require("esbuild"),o=buildSync({entryPoints:[`src/videos/${process.argv[1]}/story.ts`],bundle:true,write:false,format:"cjs",loader:{".json":"json"}}).outputFiles[0].text,m={exports:{}};new Function("module","exports","require",o)(m,m.exports,require);console.log(m.exports.SHOTS.flatMap(s=>{const f=Math.floor(s.a+(s.b-s.a)*+process.argv[2]);return [f,f+1,f+2]}).join(","))' $1 ${3:-0.5})
export OUT=${OUT:-/tmp/shorts_qa}/bl_$1; V=$1 C2=$2 K=0.5 scripts/helpers/still2.sh flick 15 $F; python3 scripts/helpers/blink.py $OUT | awk '$2>40' | sort -k2 -n -r | head -${TOP:-12}
