#!/bin/bash
# shots.sh <video> <Comp> <out> [share 0..1] : one still of every shot (at that share of the shot) on one sheet
cd /home/user/BiyaheTa-Bai/shorts/studio; F=$(node -e '
const fs=require("fs"),{buildSync}=require("esbuild"),o=buildSync({entryPoints:[`src/videos/${process.argv[1]}/story.ts`],bundle:true,write:false,format:"cjs",loader:{".json":"json"}}).outputFiles[0].text,m={exports:{}};new Function("module","exports","require",o)(m,m.exports,require);console.log(m.exports.SHOTS.map(s=>Math.floor(s.a+(s.b-s.a)*+process.argv[2])).join(","))' $1 ${4:-0.62})
V=$1 C2=$2 K=${K:-0.4} scripts/helpers/still2.sh $3 ${COLS:-9} $F
