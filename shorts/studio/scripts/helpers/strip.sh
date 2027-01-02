#!/bin/bash
# strip.sh <video> <Comp> <out> <from> <to> [step] : every step-th frame of a part of the film on one sheet
F=$(seq -s, $4 ${6:-10} $5); cd "$(dirname "$0")"; V=$1 C2=$2 K=${K:-0.25} ./still2.sh $3 ${COLS:-14} $F
