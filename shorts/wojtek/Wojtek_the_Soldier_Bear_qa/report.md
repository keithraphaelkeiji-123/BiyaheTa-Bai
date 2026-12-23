# QA: woj_cand.mp4
**FAIL** (2 fail, 8 warn)

- file woj_cand.mp4: 1080x1920 h264 yuv420p 30/1 fps, 2130 frames, 71.000 s, 60.0 MB
- loudness -14.1 LUFS, range 2.6 LU, true peak +1.9 dBTP
- shimmer per shot (repeat-blink cells per frame): 1:8, 2:0, 3:3, 4:11, 5:8, 6:6, 7:2, 8:0, 9:2, 10:1, 11:13, 12:51, 13:7, 14:5, 15:0, 16:10, 17:1, 18:1, 19:8, 20:1, 21:1, 22:1, 23:15, 24:26, 25:1, 26:1, 27:10

- FAIL true peak +1.9 dBTP: clipping (limit before the AAC encode)
- FAIL jump on render-chunk seam at frame 1000 (0:33.33): stale, missing or misaligned chunk
- WARN shimmer hotspot at frame 30 (0:01.00), 84 cells, around x=546 y=1344 (see strips/)
- WARN shimmer hotspot at frame 228 (0:07.60), 66 cells, around x=456 y=1092 (see strips/)
- WARN shimmer hotspot at frame 823 (0:27.43), 158 cells, around x=534 y=852 (see strips/)
- WARN shimmer hotspot at frame 844 (0:28.13), 95 cells, around x=660 y=1308 (see strips/)
- WARN shimmer hotspot at frame 871 (0:29.03), 56 cells, around x=750 y=1236 (see strips/)
- WARN shimmer hotspot at frame 1739 (0:57.97), 53 cells, around x=348 y=1008 (see strips/)
- WARN shimmer hotspot at frame 1782 (0:59.40), 48 cells, around x=402 y=1296 (see strips/)
- WARN shimmer hotspot at frame 1812 (1:00.40), 54 cells, around x=732 y=1332 (see strips/)

Review: every strip in strips/ and every sheet in sheets/ (6 fps) before delivery.
