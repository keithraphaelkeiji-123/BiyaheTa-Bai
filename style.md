# style.md: measured numbers from 5 reference Shorts

Measured on 25 December 2026 from the five uploaded clips. Every frame was extracted: **8,824 frames, 294 seconds**.
The clips and their frames are not stored in this public repository, only the numbers. They are a guide for look and pacing;
our stories, characters and shots stay our own.

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 |
|---|---|---|---|---|---|
| Subject | Steel balls nap | Oil on the sea | Fired in Japan | Railroad gaps | Dragon jar |
| Length | 39.1 s | 64.6 s | 60.5 s | 65.2 s | 64.8 s |
| Frames | 1,172 | 1,937 | 1,815 | 1,955 | 1,945 |
| Size | 360×640 | 720×1280 | 720×1280 | 720×1280 | 360×640 |

All line widths are in pixels at our size, **1080×1920**. Light (Y) runs from 0 (black) to 1 (white).

## 1. Targets to copy (the short version)

| What | Number to use |
|---|---|
| Shot length | average **3.8 s**, median **3.1 s**; most between 2.4 and 4.6 s |
| Changes of shot | **about 15 per minute** |
| How shots change | **crossfade of 7 frames (0.25 s)**, normal range 6-9 frames; about 1 hard cut in every 36 changes |
| Head outline | **5 % of the head's width**: 13 px on a 260 px head, 20 px on a 400 px head |
| Scenery outline | **4-6 px**, near-black, thinner than the character outline |
| Caption outline | about **10 px** black |
| Outline colour | near-black with a warm or plum tint, `#1a0813` to `#463135`, never pure `#000000` |
| Head size | **23-33 %** of the frame width in a normal shot, 36-55 % in a close-up |
| Average light | Y **0.41**; day 0.45-0.65, night 0.17-0.35 |
| Contrast (spread of light) | **0.20** |
| Darkest / brightest | **0.09 / 0.88** |
| Saturation | **0.46** |
| Dark corners | corners at **67 %** of the light in the centre |
| Camera speed | median **14 % of the frame width per second** (about 5 px per frame) |
| Push-in / pull-back / neither | **59 % / 29 % / 12 %** of the time |
| Fast moves | **17 per minute**, about 14 frames long, peak 130 % of the frame width per second |

## 2. Shot length

A new shot starts at a crossfade, a cut, or a hidden change of place. A long camera move inside one place counts as one shot.

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 | **All** |
|---|---|---|---|---|---|---|
| Shots | 9 | 15 | 19 | 15 | 20 | **78** |
| Average (s) | 4.34 | 4.30 | 3.18 | 4.34 | 3.24 | **3.77** |
| Median (s) | 4.00 | 3.77 | 2.63 | 3.97 | 2.93 | **3.13** |
| Shortest (s) | 1.80 | 0.90 | 0.90 | 0.77 | 1.27 | **0.77** |
| Longest (s) | 8.20 | 8.57 | 10.90 | 8.20 | 6.93 | **10.90** |
| Changes per minute | 12.3 | 13.0 | 17.9 | 12.9 | 17.6 | **14.9** |

How the 78 lengths are spread:

| Under 1 s | 1-2 s | 2-3 s | 3-4 s | 4-5 s | 5-6 s | 6-8 s | Over 8 s |
|---|---|---|---|---|---|---|---|
| 3 | 8 | 22 | 17 | 13 | 2 | 8 | 5 |

### How the 73 changes are made

| Type | Count | Where |
|---|---|---|
| Crossfade | **68** | all five clips |
| Hard cut | **2** | clip 4 at 44.0 s, clip 5 at 3.1 s |
| Hidden by an object or effect | **3** | clip 1 at 28.7 s (dive into an eye), clip 4 at 3.7 s (train passes) and 64.4 s (explosion) |

| Crossfade length (frames, from 5 % to 95 % mixed) | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 | **All** |
|---|---|---|---|---|---|---|
| Median | 6.0 | 9.5 | 6.7 | 8.6 | 6.0 | **7.4** |

Measured on the 60 clean crossfades (middle half 5.8-8.9 frames, extremes 4-15). They start and end softly (an S-curve), and
both pictures keep moving during the fade.

## 3. Outlines (line weight)

### Character heads

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 | **Average** |
|---|---|---|---|---|---|---|
| Heads measured | 25 | 99 | 24 | 58 | 57 | 263 in total |
| Outline, median (px) | 21.6 | 10.1 | 15.6 | 11.7 | 15.8 | **15.0** |
| Outline, small to big heads (px) | 18.5-34.9 | 6.9-14.2 | 12.2-26.0 | 5.0-22.3 | 9.1-25.6 | |
| **Outline as % of head width** | 8.3 % | 3.5 % | 4.2 % | 5.1 % | 6.1 % | **5.4 %** |
| Outline colour | `#3c282a` | `#1a0813` | `#260f12` | `#32232b` | `#463135` | |
| Head width, median (% of frame) | 27 % | 23 % | 33 % | 23 % | 24 % | **26 %** |
| Head width, big shots (% of frame) | 38 % | 36 % | 55 % | 36 % | 43 % | |

The outline grows and shrinks with the character. Set it as a share of the head, not as a fixed number of pixels.

### Scenery and captions

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 |
|---|---|---|---|---|---|
| Most common thin line (px) | 9.8 † | **4.8** | **3.8** | **5.8** | 9.2 † |
| Middle half of thin lines (px) | 8.6-10.5 † | 4.2-5.5 | 3.8-6.2 | 4.4-6.7 | 8.0-10.6 † |
| Line colour | `#2c0900` | `#190000` | `#04071e` | `#32100e` | `#2b112d` |
| Black edge under the captions, with shadow (px) | – | 9.0 | 10.5 | 10.5 | – |

† Clips 1 and 5 are only 360 pixels wide, so thin lines are blurred and read too thick. Use clips 2, 3 and 4.
Thin lines include drawn details such as plank and brick seams. On the sharp clips the head outline is **2 to 4 times** as thick as the scenery line.

## 4. Colour

### Ten main colours of each clip (share of the whole clip)

| Clip | Colours |
|---|---|
| 1 | `#161012` 26 %, `#381d16` 15 %, `#332d26` 14 %, `#a36f49` 8 %, `#6c5241` 8 %, `#343e67` 7 %, `#6b341f` 7 %, `#e0c1a6` 6 %, `#437382` 4 %, `#8cacc5` 4 % |
| 2 | `#394ed0` 23 %, `#2b1a22` 13 %, `#1f2394` 12 %, `#dc9951` 11 %, `#763f28` 10 %, `#e1e3e3` 9 %, `#3a3767` 8 %, `#899eda` 6 %, `#cc4322` 4 %, `#f4e776` 4 % |
| 3 | `#dfe0e5` 16 %, `#7e96c9` 13 %, `#73af85` 12 %, `#2237b6` 12 %, `#434e9e` 11 %, `#2f2637` 10 %, `#8a7d8c` 8 %, `#abaf50` 8 %, `#d9b29c` 7 %, `#944133` 4 % |
| 4 | `#392639` 16 %, `#732d31` 13 %, `#a57d6b` 11 %, `#ddd0c9` 10 %, `#876173` 10 %, `#c74c2e` 9 %, `#5d80cc` 9 %, `#a1b1d9` 9 %, `#e69a50` 7 %, `#41318c` 5 % |
| 5 | `#382c43` 16 %, `#6d5c62` 14 %, `#a7857d` 12 %, `#eab685` 12 %, `#544f8a` 11 %, `#59312a` 9 %, `#8f7145` 8 %, `#d0cfd7` 7 %, `#b45651` 5 %, `#3957c0` 4 % |

### Which colours carry the picture (share of all colour strength)

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 | **Average** |
|---|---|---|---|---|---|---|
| Orange and brown | 57 % | 24 % | 8 % | 29 % | 38 % | **31 %** |
| Blue | 17 % | 58 % | 58 % | 28 % | 28 % | **38 %** |
| Red | 14 % | 9 % | 6 % | 27 % | 19 % | **15 %** |
| Yellow | 1 % | 4 % | 6 % | 2 % | 3 % | **3 %** |
| Green | 0 % | 0 % | 14 % | 1 % | 1 % | **3 %** |
| Teal | 8 % | 2 % | 3 % | 1 % | 0 % | **3 %** |
| Violet and magenta | 3 % | 3 % | 4 % | 14 % | 11 % | **7 %** |

**Blue against orange and red makes up 84 % of the colour.** Green, yellow and violet are small accents.

### Colours of real things in the clips

| Thing | Colour | Thing | Colour |
|---|---|---|---|
| Day sky (2) | `#1050e8` | Night sky (2) | `#172088` |
| Day sky near the horizon (4) | `#3e83de` | Night sky (5) | `#1749be` |
| Sunset sky (5) | `#cd688d` | Night sea (2) | `#2047d0` |
| Evening sky (5) | `#f8a482` | Moonlit road (5) | `#5f5092` |
| Storm sky (2) | `#22274a` | Office at night (3) | `#172fa9` |
| Wooden deck in sun (2) | `#dba54f` | Wooden floor indoors (2) | `#582413` |
| Ship hull (2) | `#d82714` | Lamp-lit wooden wall (2) | `#ffde9e` |
| Canyon rock (4) | `#f78b49` | Red rock band (4) | `#b20d0e` |
| Green brick wall (3) | `#75b67c` | Sun patch on it (3) | `#ddd244` |
| Office carpet (3) | `#1b48d7` | White office wall (3) | `#f2f6f7` |
| Mustard coat (4) | `#c49526` | Angry face (4) | `#a145d0` |
| Blue shirt (1) | `#3c537d` | X-ray body (1) | `#61a3c9` |
| Sand road (5) | `#be9e75` | Throne (5) | `#b84639` |
| Evening grass (5) | `#626c35` | Hill in shade (5) | `#220821` |

| Faces (median) | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 |
|---|---|---|---|---|---|
| Colour | `#e8c9d0` | `#fffcfb` | `#f6d4bf` | `#fcf8f5` | `#f6dfe4` |

## 5. Light

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 | **Average** |
|---|---|---|---|---|---|---|
| Average light (Y) | 0.23 | 0.38 | 0.57 | 0.45 | 0.40 | **0.41** |
| Range through the clip (5th-95th percentile) | 0.13-0.45 | 0.24-0.62 | 0.27-0.71 | 0.23-0.58 | 0.30-0.64 | |
| Contrast (spread) | 0.20 | 0.25 | 0.19 | 0.20 | 0.17 | **0.20** |
| Darkest 2 % | 0.03 | 0.07 | 0.10 | 0.12 | 0.13 | **0.09** |
| Middle | 0.16 | 0.31 | 0.60 | 0.44 | 0.38 | **0.38** |
| Brightest 2 % | 0.80 | 0.98 | 0.84 | 0.88 | 0.88 | **0.88** |
| Picture darker than 0.1 | 25 % | 10 % | 5 % | 3 % | 2 % | **9 %** |
| Picture brighter than 0.8 | 3 % | 11 % | 15 % | 7 % | 7 % | **9 %** |
| Saturation | 0.44 | 0.60 | 0.40 | 0.48 | 0.39 | **0.46** |
| Corners compared with the centre | 35 % | 64 % | 81 % | 80 % | 73 % | **67 %** |
| Shadow colour (darkest 10 %) | `#0e0c0d` | `#230f23` | `#272348` | `#3c1c2a` | `#33233b` | |
| Highlight colour (brightest 10 %) | `#c7b09b` | `#e4e8e6` | `#dfd0c5` | `#d7c1d0` | `#ddc0b0` | |
| Red minus blue (+ is warm) | +0.08 | −0.01 | −0.13 | +0.10 | +0.12 | **+0.03** |

- Shadows are plum, violet or navy in clips 2-5. Clip 1, in a dark room, is the only one with near-black shadows.
- Highlights are warm in clips 1, 3, 4 and 5, and neutral in clip 2.
- Faces are lit almost flat: the left and right sides differ by only **0-4 %**.
- The corner number includes what is in the picture (clip 1 is one lamp in a dark room), not only an added vignette.

| Same surface, lit and in shade | Lit | Shade | Lit is brighter by |
|---|---|---|---|
| Wooden floor, day (4) | `#91644c` | `#2b293a` | 6.5× |
| White wall under a lamp at night (3) | `#f3daab` | `#414aac` | 8.0× |

In both, the shade turns blue instead of just darker.

## 6. Camera

Speed is how far the picture moves each second, in % of the frame width. **10 % per second = 3.6 px per frame** at 1080 wide.

| | Clip 1 | Clip 2 | Clip 3 | Clip 4 | Clip 5 | **Average** |
|---|---|---|---|---|---|---|
| Median speed (%/s) | 7.6 | 13.2 | 18.7 | 19.5 | 12.2 | **14.2** |
| Fast tenth, from (%/s) | 42.5 | 68.8 | 69.9 | 78.5 | 43.9 | **60.7** |
| Almost frozen (under 1.5 %/s) | 4 % | 1 % | 3 % | 5 % | 13 % | **5 %** |
| Frozen or slow drift (under 7.5 %/s) | 50 % | 33 % | 18 % | 25 % | 38 % | **33 %** |
| Normal move (7.5-60 %/s) | 44 % | 55 % | 67 % | 58 % | 56 % | **56 %** |
| Fast move (60 %/s or more) | 7 % | 13 % | 15 % | 17 % | 6 % | **12 %** |
| Time pushing in | 65 % | 63 % | 67 % | 60 % | 38 % | **59 %** |
| Time pulling back | 21 % | 26 % | 26 % | 25 % | 47 % | **29 %** |
| Median push-in (zoom %/s) | 8.6 | 13.0 | 28.9 | 22.4 | 12.1 | **17.0** |
| Median pull-back (zoom %/s) | 28.4 | 23.5 | 65.2 | 15.8 | 12.6 | **29.1** |
| Median roll (°/s) | 0.5 | 2.0 | 1.1 | 2.5 | 0.5 | **1.3** |
| Fast moves per minute | 9.2 | 13.0 | 21.8 | 27.6 | 13.9 | **17.1** |
| Length of a fast move (frames) | 14 | 17 | 10 | 16 | 11 | **14** |
| Peak of a typical fast move (%/s) | 113 | 128 | 100 | 131 | 180 | **130** |
| Fastest frame measured (%/s) | 128 | 275 | 427 | 414 | 604 | |

Per-clip percentages are of the frames that could be tracked outside crossfades (95-98 % in clips 1, 2, 3 and 5; **76 % in clip 4**).
The untracked frames are mostly the fastest and most blurred, so clip 4's real speeds are higher than shown.

## 7. Every shot, measured

Zoom ×1.70 means things on screen end up about 1.7 times bigger; below ×1 the camera pulls back. The pan is the total picture movement (+ is right and down).
A star (*) means under 70 % of that shot could be tracked, so its camera numbers are rough. Very large zooms (above ×4) are the camera flying through a scene.

### Clip 1: Steel balls nap

| Shot | Time (s) | Length (s) | Zoom | Pan across / up-down (frame widths / heights) | Roll | Median speed (% width/s) | Light Y | Contrast | Saturation | Red−blue | Main colours (share) | Starts with |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0-4.0 | 4.0 | ×0.79 | -0.01 / -0.08 | -1° | 22 | 0.23 | 0.20 | 0.38 | +0.09 | `#231c19` 53%, `#52392a` 25%, `#a57a58` 11%, `#e1c7b7` 7%, `#3d4e76` 4% | opening |
| 2 | 4.0-10.6 | 6.6 | ×1.70 | -0.05 / +0.13 | -3° | 4 | 0.24 | 0.19 | 0.36 | +0.09 | `#241d19` 54%, `#53392b` 24%, `#a07655` 11%, `#e0c6b4` 6%, `#3f5076` 5% | crossfade |
| 3 | 10.6-12.4 | 1.8 | ×1.01 | -0.01 / +0.01 | -0° | 4 | 0.22 | 0.22 | 0.49 | +0.07 | `#160d11` 52%, `#553625` 25%, `#c19c70` 13%, `#335092` 8%, `#bcb7bc` 3% | crossfade |
| 4 | 12.4-20.6 | 8.2 | ×1.59 | +0.08 / +0.20 | +1° | 4 | 0.22 | 0.23 | 0.45 | +0.01 | `#140f11` 44%, `#3a2820` 25%, `#8b664e` 13%, `#5d8dae` 13%, `#d5bcaf` 6% | crossfade |
| 5 | 20.6-23.9 | 3.3 | ×0.50 | -0.01 / -0.04 | -0° | 8 | 0.19 | 0.17 | 0.72 | +0.19 | `#31180f` 27%, `#1b0b07` 23%, `#4d2715` 23%, `#6e4023` 19%, `#e2b484` 8% | crossfade |
| 6 | 23.9-28.7 | 4.8 | ×1.95 | +0.17 / -0.10 | +3° | 30 | 0.30 | 0.18 | 0.53 | -0.17 | `#437b85` 24%, `#14131e` 23%, `#26335e` 21%, `#3e4f61` 16%, `#9bacc1` 16% | crossfade |
| 7 | 28.7-31.5 | 2.8 | ×0.81 | -0.16 / -0.51 | +0° | 38 | 0.45 | 0.17 | 0.60 | +0.36 | `#a46638` 34%, `#884c27` 29%, `#eac79d` 16%, `#5f3621` 12%, `#b58865` 10% | dive through the eye |
| 8 | 31.5-36.4 | 4.9 | ×1.24 | -0.09 / -0.00 | -3° | 5 | 0.16 | 0.13 | 0.57 | +0.13 | `#3d221c` 40%, `#1b1416` 37%, `#7b2425` 10%, `#56497d` 7%, `#947259` 6% | crossfade |
| 9 | 36.4-39.1 | 2.7 | ×0.83 | +0.09 / -0.12 | -1° | 9 | 0.26 | 0.21 | 0.35 | +0.08 | `#1e1917` 43%, `#49352b` 30%, `#926b53` 12%, `#e2c5b3` 8%, `#3c4c72` 7% | crossfade |

### Clip 2: Oil on the sea

| Shot | Time (s) | Length (s) | Zoom | Pan across / up-down (frame widths / heights) | Roll | Median speed (% width/s) | Light Y | Contrast | Saturation | Red−blue | Main colours (share) | Starts with |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0-6.0 | 6.0 | ×12.23 | +0.79 / -0.00 | -1° | 19 | 0.44 | 0.28 | 0.59 | +0.11 | `#2d1921` 30%, `#d1e4e6` 21%, `#d44e20` 19%, `#4d89ed` 16%, `#92633a` 13% | opening |
| 2 | 6.0-12.8 | 6.8 | ×0.68 | -0.66 / +0.46 | -3° | 22 | 0.50 | 0.30 | 0.50 | +0.15 | `#3a2822` 28%, `#d7dee0` 26%, `#ca9940` 23%, `#4f5895` 17%, `#992016` 6% | crossfade |
| 3 | 12.8-16.5 | 3.7 | ×1.13 | +0.07 / -0.01 | -2° | 4 | 0.44 | 0.28 | 0.53 | +0.10 | `#3b447f` 37%, `#cf8839` 21%, `#eee9e7` 18%, `#412724` 16%, `#cf2719` 8% | crossfade |
| 4 | 16.5-18.8 | 2.3 | ×1.10 | -0.07 / -0.09 | +0° | 9 | 0.53 | 0.27 | 0.56 | +0.25 | `#d2923e` 39%, `#cfe1f0` 22%, `#3f1c17` 15%, `#907146` 12%, `#22414b` 12% | crossfade |
| 5 | 18.8-22.8 | 4.0 | ×0.98 | +0.73 / +0.06 | +2° | 13 | 0.39 | 0.26 | 0.54 | +0.08 | `#26253f` 29%, `#714b29` 24%, `#b9d7e8` 22%, `#cb8948` 17%, `#6692d7` 9% | crossfade |
| 6 | 22.8-27.1 | 4.3 | ×3.28 | +0.16 / +0.20 | -4° | 10 | 0.43 | 0.28 | 0.55 | +0.20 | `#372e49` 39%, `#d2a257` 32%, `#952324` 13%, `#cccfe7` 12%, `#4d5cc6` 5% | crossfade |
| 7 | 27.1-29.9 | 2.8 | ×1.13 | -0.04 / -0.03 | +0° | 4 | 0.26 | 0.12 | 0.79 | -0.55 | `#2c3fc6` 42%, `#191e8d` 26%, `#455ed7` 24%, `#472775` 5%, `#899fee` 4% | crossfade |
| 8 | 29.9-30.8 | 0.9 | ×1.16* | +0.00 / +0.00 | -0° | 13 | 0.40 | 0.20 | 0.61 | -0.08 | `#d4846b` 34%, `#3c48d4` 33%, `#643232` 16%, `#21284a` 12%, `#90a5c2` 5% | crossfade |
| 9 | 30.8-36.7 | 5.9 | ×0.27 | +0.59 / +0.21 | +17° | 24 | 0.30 | 0.22 | 0.65 | -0.08 | `#2a3cbf` 38%, `#301827` 29%, `#a05540` 18%, `#726fa8` 8%, `#e3dbe3` 8% | crossfade |
| 10 | 36.7-39.0 | 2.3 | ×2.42 | -0.62 / +0.15 | +4° | 44 | 0.17 | 0.15 | 0.83 | -0.33 | `#140627` 36%, `#3747c7` 36%, `#16197b` 23%, `#6b75b4` 3%, `#d9b0a1` 2% | crossfade |
| 11 | 39.0-42.8 | 3.8 | ×1.26 | -0.11 / +0.10 | -4° | 6 | 0.27 | 0.09 | 0.73 | -0.52 | `#393dc9` 48%, `#3238a9` 18%, `#1c2388` 16%, `#4d5cdc` 15%, `#7396ee` 3% | crossfade |
| 12 | 42.8-50.0 | 7.2 | ×1.02 | -0.51 / -0.16 | +4° | 11 | 0.48 | 0.31 | 0.54 | +0.27 | `#803417` 30%, `#391e1d` 25%, `#e8aa76` 25%, `#f9efd9` 15%, `#816498` 5% | crossfade |
| 13 | 50.0-52.5 | 2.5 | ×3.47 | -0.04 / -0.06 | -0° | 26 | 0.76 | 0.14 | 0.63 | +0.61 | `#ffed5c` 34%, `#f89741` 29%, `#fcfab8` 17%, `#feb251` 17%, `#87502b` 3% | crossfade |
| 14 | 52.5-56.0 | 3.5 | ×0.85 | -0.25 / +0.11 | +12° | 6 | 0.30 | 0.10 | 0.75 | -0.55 | `#3451d4` 44%, `#2d35b5` 34%, `#4e78e7` 10%, `#391f6a` 10%, `#a78fb7` 2% | crossfade |
| 15 | 56.0-64.6 | 8.6 | ×0.40 | +0.46 / +0.20 | -5° | 14 | 0.27 | 0.14 | 0.78 | -0.54 | `#3448cc` 40%, `#171e9b` 31%, `#5d77e4` 14%, `#341e69` 8%, `#b5b7e8` 7% | crossfade |

### Clip 3: Fired in Japan

| Shot | Time (s) | Length (s) | Zoom | Pan across / up-down (frame widths / heights) | Roll | Median speed (% width/s) | Light Y | Contrast | Saturation | Red−blue | Main colours (share) | Starts with |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0-2.5 | 2.5 | ×1.31 | -0.03 / +0.19 | -2° | 14 | 0.37 | 0.17 | 0.62 | -0.26 | `#383a46` 28%, `#4c6ee9` 26%, `#303f8f` 21%, `#cc7e58` 14%, `#9d93c1` 12% | opening |
| 2 | 2.5-4.6 | 2.1 | ×0.89 | -0.06 / +0.28 | -2° | 16 | 0.33 | 0.22 | 0.57 | +0.19 | `#904028` 30%, `#5e2b23` 28%, `#2e2c3c` 26%, `#eed5b6` 11%, `#a599ad` 6% | crossfade |
| 3 | 4.6-9.4 | 4.8 | ×2.57 | +0.28 / -0.04 | +3° | 35 | 0.69 | 0.25 | 0.28 | -0.13 | `#e5e4e7` 39%, `#8ba2c8` 25%, `#96be7f` 17%, `#2250d9` 10%, `#3e354b` 9% | crossfade |
| 4 | 9.4-13.8 | 4.4 | ×0.20 | -0.17 / -0.67 | +4° | 15 | 0.60 | 0.17 | 0.40 | +0.00 | `#79b580` 45%, `#6d85b4` 18%, `#d5ca4c` 17%, `#bfc1c9` 11%, `#472b31` 9% | crossfade |
| 5 | 13.8-16.2 | 2.4 | ×1.29 | -0.01 / -0.10 | -0° | 9 | 0.57 | 0.24 | 0.38 | -0.17 | `#cfd5e2` 29%, `#758ebe` 24%, `#74aa78` 22%, `#532333` 15%, `#1642d7` 11% | crossfade |
| 6 | 16.2-17.5 | 1.3 | ×1.15* | -0.00 / +0.01 | -0° | 6 | 0.57 | 0.20 | 0.30 | -0.09 | `#78b47c` 35%, `#bab8c0` 30%, `#7590ba` 17%, `#2c2635` 14%, `#1948da` 4% | crossfade |
| 7 | 17.5-19.2 | 1.7 | ×2.56 | -0.00 / -0.03 | +1° | 38 | 0.60 | 0.14 | 0.33 | -0.13 | `#728fbf` 43%, `#bcbfc6` 22%, `#71b07d` 20%, `#d0c176` 9%, `#2d2c44` 5% | crossfade |
| 8 | 19.2-20.1 | 0.9 | ×1.05* | +0.00 / +0.00 | +0° | 9 | 0.58 | 0.25 | 0.32 | -0.03 | `#88bc84` 40%, `#343448` 27%, `#e0dfe4` 16%, `#5d7ebc` 13%, `#ddcf4d` 5% | crossfade |
| 9 | 20.1-21.4 | 1.3 | ×1.14* | +0.00 / +0.00 | -8° | 9 | 0.59 | 0.16 | 0.38 | -0.14 | `#6d90ca` 40%, `#a2b0c3` 21%, `#dbc481` 15%, `#68b17d` 15%, `#3b3546` 10% | crossfade |
| 10 | 21.4-25.7 | 4.3 | ×11.52 | -0.26 / +0.08 | -8° | 17 | 0.66 | 0.30 | 0.31 | -0.17 | `#eeeff0` 52%, `#3050db` 18%, `#423643` 14%, `#8ca1ce` 12%, `#d27e4a` 3% | crossfade |
| 11 | 25.7-28.7 | 3.0 | ×0.16 | +0.49 / +0.05 | +8° | 18 | 0.65 | 0.30 | 0.33 | -0.18 | `#e9eaec` 48%, `#1c4fdd` 20%, `#ad4d40` 13%, `#453842` 11%, `#91a9d1` 9% | crossfade |
| 12 | 28.7-33.4 | 4.7 | ×1.05 | -0.70 / -0.03 | -2° | 16 | 0.60 | 0.24 | 0.40 | +0.10 | `#e6c6b5` 40%, `#92a34b` 32%, `#a47e7e` 12%, `#1331a5` 9%, `#2b1c2d` 8% | crossfade |
| 13 | 33.4-36.5 | 3.1 | ×0.80 | +0.12 / -0.07 | +3° | 27 | 0.54 | 0.15 | 0.45 | +0.22 | `#8fa550` 45%, `#847483` 25%, `#c88f7b` 13%, `#dbae31` 10%, `#351e1f` 7% | crossfade |
| 14 | 36.5-39.6 | 3.1 | ×0.48 | +0.07 / -0.01 | -1° | 16 | 0.26 | 0.15 | 0.78 | -0.45 | `#141e6a` 36%, `#4a4d9e` 24%, `#252ead` 24%, `#3a8ce5` 13%, `#cd9d8a` 3% | crossfade |
| 15 | 39.6-42.6 | 3.0 | ×2.37 | -0.11 / -0.01 | -0° | 9 | 0.52 | 0.17 | 0.35 | -0.04 | `#6f9185` 27%, `#99af72` 21%, `#c59f9a` 19%, `#676eba` 18%, `#352437` 15% | crossfade |
| 16 | 42.6-45.2 | 2.6 | ×1.12* | -0.38 / -0.05 | -8° | 10 | 0.58 | 0.15 | 0.44 | -0.29 | `#5eac95` 35%, `#9cb5e0` 29%, `#597ec7` 28%, `#333151` 6%, `#2b4bea` 1% | crossfade |
| 17 | 45.2-47.6 | 2.4 | ×1.62 | +0.06 / -0.00 | +7° | 15 | 0.46 | 0.18 | 0.48 | -0.26 | `#599f8b` 25%, `#587dc8` 22%, `#384f91` 20%, `#9fb3d4` 18%, `#2f2c44` 15% | crossfade |
| 18 | 47.6-49.6 | 2.0 | ×1.71* | -0.03 / -0.00 | +2° | 24 | 0.76 | 0.23 | 0.23 | -0.16 | `#d5dce7` 71%, `#3c61dd` 13%, `#4a4857` 8%, `#59bca0` 7%, `#edb926` 2% | crossfade |
| 19 | 49.6-60.5 | 10.9 | ×4.33 | +0.12 / +0.20 | +13° | 26 | 0.35 | 0.23 | 0.55 | -0.24 | `#1b269e` 30%, `#5a5aab` 20%, `#d2a891` 18%, `#947fa1` 18%, `#281b2f` 14% | crossfade |

### Clip 4: Railroad gaps

| Shot | Time (s) | Length (s) | Zoom | Pan across / up-down (frame widths / heights) | Roll | Median speed (% width/s) | Light Y | Contrast | Saturation | Red−blue | Main colours (share) | Starts with |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0-3.7 | 3.7 | ×1.76* | +0.07 / +0.03 | +1° | 16 | 0.31 | 0.19 | 0.49 | +0.09 | `#8f6b6f` 25%, `#6f1d2e` 25%, `#3a263e` 23%, `#d56136` 16%, `#9aaed4` 11% | opening |
| 2 | 3.7-11.7 | 8.0 | ×15.18* | +0.81 / +0.03 | +17° | 34 | 0.40 | 0.18 | 0.58 | -0.28 | `#48305d` 27%, `#5d85cf` 21%, `#222e94` 20%, `#a5b0d3` 19%, `#c77c5d` 13% | hidden behind the passing train |
| 3 | 11.7-13.6 | 1.9 | ×1.00 | +0.09 / +0.02 | +3° | 9 | 0.39 | 0.17 | 0.63 | +0.03 | `#952b50` 25%, `#5885d3` 24%, `#a38070` 20%, `#d1534c` 18%, `#362a9a` 13% | crossfade |
| 4 | 13.6-21.8 | 8.2 | ×1.41 | +1.53 / -0.05 | +54° | 37 | 0.51 | 0.24 | 0.33 | -0.04 | `#bbc4e3` 30%, `#422839` 22%, `#876469` 20%, `#d16835` 15%, `#6362a7` 13% | crossfade |
| 5 | 21.8-26.2 | 4.4 | ×1.04* | -0.02 / +0.00 | +3° | 23 | 0.42 | 0.20 | 0.46 | -0.08 | `#402a38` 30%, `#517dcd` 23%, `#97b4dd` 17%, `#9d574b` 16%, `#a47489` 15% | crossfade |
| 6 | 26.2-28.6 | 2.4 | ×2.30* | -0.01 / +0.01 | +1° | 10 | 0.21 | 0.16 | 0.72 | +0.17 | `#1f1e43` 34%, `#521d25` 30%, `#b12f24` 25%, `#6f613e` 6%, `#bebad1` 5% | crossfade |
| 7 | 28.6-31.2 | 2.6 | ×1.92* | -0.08 / +0.03 | -1° | 31 | 0.23 | 0.17 | 0.57 | +0.16 | `#62241f` 54%, `#412432` 27%, `#414948` 10%, `#5471c1` 5%, `#e1d6d3` 5% | crossfade |
| 8 | 31.2-36.0 | 4.8 | ×0.87 | +1.23 / -0.01 | -6° | 28 | 0.45 | 0.22 | 0.38 | +0.14 | `#9b6e54` 42%, `#573639` 32%, `#eee0cf` 11%, `#9d95ac` 9%, `#6078bd` 6% | crossfade |
| 9 | 36.0-44.0 | 8.0 | ×1.05 | -0.02 / +0.01 | -14° | 7 | 0.48 | 0.21 | 0.59 | +0.37 | `#e4863e` 32%, `#bba18f` 30%, `#9c2f1e` 19%, `#523435` 16%, `#964bc4` 2% | crossfade |
| 10 | 44.0-48.0 | 4.0 | ×0.66 | +0.09 / +0.10 | +13° | 6 | 0.51 | 0.23 | 0.46 | +0.29 | `#a6877d` 26%, `#b93720` 23%, `#e4944b` 21%, `#4d373c` 16%, `#e4dfda` 14% | **hard cut** |
| 11 | 48.0-54.4 | 6.4 | ×4.31* | -0.44 / +0.12 | +6° | 36 | 0.39 | 0.21 | 0.46 | -0.08 | `#332238` 34%, `#6a8dd7` 22%, `#8a4443` 18%, `#c1b9cd` 13%, `#98648a` 13% | crossfade |
| 12 | 54.4-59.4 | 5.0 | ×1.25 | +0.45 / -0.04 | +28° | 11 | 0.54 | 0.22 | 0.46 | +0.19 | `#c8b1a8` 35%, `#6a4046` 22%, `#c64d2d` 16%, `#e89e60` 15%, `#778ed0` 13% | crossfade |
| 13 | 59.4-63.0 | 3.6 | ×1.65* | -0.13 / +0.03 | -7° | 16 | 0.50 | 0.26 | 0.39 | +0.20 | `#633740` 31%, `#d7cac9` 25%, `#d7a88e` 18%, `#c04b4a` 16%, `#85217d` 10% | crossfade |
| 14 | 63.0-64.4 | 1.4 | ×1.00* | -0.07 / -0.35 | -0° | 69 | 0.67 | 0.21 | 0.24 | +0.12 | `#8f5d7b` 35%, `#e9ddd7` 21%, `#cabec7` 19%, `#eed3a7` 18%, `#ab7d55` 7% | crossfade |
| 15 | 64.4-65.2 | 0.8 | ×0.55* | +0.03 / -0.06 | -2° | 52 | 0.54 | 0.16 | 0.43 | +0.17 | `#a65d52` 35%, `#9599d8` 26%, `#ddb8b1` 18%, `#df965b` 14%, `#5d464b` 7% | hidden by the explosion |

### Clip 5: Dragon jar

| Shot | Time (s) | Length (s) | Zoom | Pan across / up-down (frame widths / heights) | Roll | Median speed (% width/s) | Light Y | Contrast | Saturation | Red−blue | Main colours (share) | Starts with |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0-3.1 | 3.1 | ×0.78 | -0.51 / +0.15 | -1° | 5 | 0.47 | 0.19 | 0.31 | +0.16 | `#88828b` 28%, `#543b40` 27%, `#89654d` 26%, `#e6ca72` 9%, `#d3bda4` 9% | opening |
| 2 | 3.1-7.5 | 4.4 | ×1.18 | -0.11 / +0.19 | -3° | 7 | 0.35 | 0.19 | 0.28 | +0.08 | `#81757b` 28%, `#4f3030` 24%, `#393556` 21%, `#934b3d` 18%, `#e3d7c4` 8% | **hard cut** |
| 3 | 7.5-13.5 | 6.0 | ×1.23 | +0.54 / -0.37 | +5° | 25 | 0.31 | 0.17 | 0.35 | +0.08 | `#473d48` 38%, `#281f32` 21%, `#7a695c` 20%, `#77452c` 11%, `#c3a979` 10% | crossfade |
| 4 | 13.5-17.9 | 4.4 | ×1.01 | -0.02 / -0.03 | +1° | 33 | 0.63 | 0.23 | 0.21 | -0.03 | `#d7dfe8` 27%, `#b8aaa9` 24%, `#766267` 22%, `#9fc6ef` 15%, `#6e3244` 13% | crossfade |
| 5 | 17.9-20.5 | 2.6 | ×1.67 | -0.01 / -0.13 | +0° | 4 | 0.39 | 0.19 | 0.29 | +0.02 | `#544550` 35%, `#8e838b` 26%, `#2c2d4f` 20%, `#845543` 11%, `#ddcaaa` 7% | crossfade |
| 6 | 20.5-22.5 | 2.0 | ×0.46* | -0.10 / +0.13 | -0° | 19 | 0.33 | 0.20 | 0.55 | +0.23 | `#5b3026` 31%, `#3d2a42` 28%, `#a54241` 17%, `#a26f41` 16%, `#e6cac6` 8% | crossfade |
| 7 | 22.5-24.1 | 1.6 | ×0.91* | +0.07 / +0.00 | +0° | 8 | 0.37 | 0.20 | 0.36 | +0.14 | `#3f2e3a` 35%, `#664f4b` 25%, `#a7886d` 16%, `#874e34` 15%, `#ebd2a4` 9% | crossfade |
| 8 | 24.1-26.9 | 2.8 | ×1.28 | +0.04 / +0.02 | -0° | 3 | 0.30 | 0.19 | 0.55 | +0.20 | `#4b231d` 32%, `#835e41` 24%, `#302a42` 19%, `#a64437` 17%, `#d0c5aa` 8% | crossfade |
| 9 | 26.9-29.7 | 2.8 | ×0.97 | -0.02 / -0.05 | -0° | 8 | 0.60 | 0.17 | 0.31 | +0.17 | `#cbbcaf` 38%, `#b39363` 34%, `#726261` 18%, `#a9433c` 6%, `#6e99cb` 4% | crossfade |
| 10 | 29.7-31.8 | 2.1 | ×0.92 | -0.02 / +0.20 | +3° | 22 | 0.51 | 0.32 | 0.50 | +0.25 | `#2e1029` 28%, `#ea8285` 24%, `#fcb796` 22%, `#ffe9b8` 15%, `#7c3b46` 11% | crossfade |
| 11 | 31.8-33.1 | 1.3 | ×1.06* | +0.00 / -0.01 | +0° | 5 | 0.49 | 0.17 | 0.49 | +0.31 | `#7c5d37` 32%, `#c6726c` 24%, `#d98f61` 22%, `#724b58` 14%, `#fdd7b0` 8% | crossfade |
| 12 | 33.1-37.2 | 4.1 | ×0.31 | +0.18 / -0.20 | -2° | 18 | 0.31 | 0.15 | 0.60 | -0.32 | `#3b58c4` 32%, `#4b4c95` 27%, `#283567` 26%, `#4c3547` 8%, `#c7afc8` 7% | crossfade |
| 13 | 37.2-40.5 | 3.3 | ×0.78 | -0.13 / -0.03 | -1° | 9 | 0.34 | 0.13 | 0.40 | -0.10 | `#3d3860` 35%, `#644553` 26%, `#6f699a` 26%, `#4763cc` 7%, `#bb867c` 6% | crossfade |
| 14 | 40.5-43.6 | 3.1 | ×1.62 | +0.15 / +0.08 | -1° | 3 | 0.36 | 0.13 | 0.55 | -0.28 | `#7f6aa5` 35%, `#41447e` 29%, `#325cc8` 24%, `#492340` 8%, `#c4a19d` 4% | crossfade |
| 15 | 43.6-46.0 | 2.4 | ×0.96 | +0.00 / -0.00 | +0° | 1 | 0.35 | 0.14 | 0.52 | -0.23 | `#413f7a` 36%, `#716aaa` 33%, `#2545ad` 16%, `#5a3749` 9%, `#cb9ba1` 6% | crossfade |
| 16 | 46.0-48.7 | 2.7 | ×1.68 | +0.05 / +0.32 | -0° | 17 | 0.63 | 0.18 | 0.41 | +0.29 | `#edb486` 42%, `#faddac` 19%, `#8e884d` 16%, `#b8826b` 14%, `#6e5452` 9% | crossfade |
| 17 | 48.7-55.6 | 6.9 | ×1.29 | -0.20 / -0.01 | -59° | 19 | 0.43 | 0.16 | 0.35 | +0.14 | `#463f4b` 33%, `#775f57` 27%, `#a27b60` 26%, `#db994d` 8%, `#e5c397` 6% | crossfade |
| 18 | 55.6-58.3 | 2.7 | ×0.61 | -0.04 / -0.29 | -1° | 15 | 0.48 | 0.15 | 0.40 | +0.24 | `#9a7165` 56%, `#5d3c38` 15%, `#eac898` 11%, `#bb783a` 11%, `#616f3c` 7% | crossfade |
| 19 | 58.3-61.7 | 3.4 | ×0.35 | -1.58 / -0.87 | +0° | 32 | 0.55 | 0.14 | 0.40 | +0.26 | `#f3b488` 37%, `#6f7941` 18%, `#c89396` 17%, `#a97b59` 15%, `#694f4c` 12% | crossfade |
| 20 | 61.7-64.8 | 3.1 | ×0.81 | +0.00 / -0.19 | +0° | 8 | 0.52 | 0.24 | 0.46 | +0.20 | `#e19b8b` 40%, `#522864` 22%, `#84656a` 15%, `#f9d3af` 14%, `#bb5159` 10% | crossfade |

## 8. How it was measured, and how exact it is

- **Shots:** a script compared pictures 14 frames apart to propose changes; I then checked them by eye on a sheet of every 6th
  frame, and frame by frame at the unclear ones. Start times are good to about ±3 frames. Another person might split a long camera flight into
  more shots.
- **Crossfades:** the mix between the two pictures was calculated for each frame.
- **Head outlines:** up to 90 lines were drawn outward from each head, and the dark band was measured at half of its depth. Every 10th frame
  was used. Heads were checked by eye, and clocks and notes picked up by mistake were removed. Accuracy is about ±1.5 px on clips 2-4 and ±3 px on 1 and 5.
- **Colour and light:** every 3rd frame, without the caption area. The listed colours are the video's colours after compression, not the original paint values.
- **Camera:** up to 500 points were followed from each frame to the next. Big moving characters can add a little to the camera numbers.
- **Not measured:** real lamp positions, lens settings and the software used. These can't be read from the finished video.
