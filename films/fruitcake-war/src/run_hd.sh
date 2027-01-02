#!/bin/bash
# keeps two renderers going until all 1714 frames exist (resumable)
cd "$(dirname "$0")"; P=../../../.venv/bin/python
work(){ while [ $(ls ../out/hd/?????.png 2>/dev/null | wc -l) -lt 1714 ]; do $P render.py ../out/hd 67 8 780 1630 1343-1475 0-1713:16 8-1713:16 4-1713:8 0-1713:1 >> ../out/hd_$1.log 2>&1; sleep 5; done; }
work a & sleep 40; work b & wait
