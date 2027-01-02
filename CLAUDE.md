# Project rules

## Ponytail (user, Dec 26 2026: "Use ponytail everytime")
- Work in Ponytail mode (level full) for every coding task: load the `ponytail:ponytail` skill at the start of a session, write the smallest
  complete change, reuse what the studio already has. The plugin is turned on in .claude/settings.json.
- It is about CODE only. It never shortens the video work: every quality rule, check and review below still applies in full.

## Replies (user, Dec 27 2026)
- Keep every reply short. First line = the answer or the next action. No preamble, no recap, no "hope this helps".
- Extra items get one line at the end. State errors plainly: cause, then fix. Go longer only when the user asks to explain.

## Starting in a new session (user, Dec 27 2026: "we will start over again")
- Everything lives on the branch `claude/hello-o3nhs3` (main only has a README): check it out first, then read this file and shorts/scripts/youtube_schedule.md.
- My render and checking helpers are in shorts/studio/scripts/helpers (results go to $OUT, default /tmp/shorts_qa): still2.sh (stills), bstrips.sh + sheets.py
  (every 10th frame), blink.py (blinking pixels), render_booth.sh (template for the full render), shelfcard.py (new shelf card).
- Voice, posting and story checks need the ElevenLabs, Buffer and vidIQ connectors. Buffer: organization 6b2d20741053966a7fc86aba, YouTube channel 6b2d213e01be4a856cde3915.

## Cartoon shorts
- DO YOUR BEST AT EVERYTHING (user, Dec 2026): never hand over a first draft. For scripts: draft, then critique it
  (hook in the first line, a clear route or story, vivid verbs, no list-dumping, a memorable last line, every fact matches
  the source), rewrite, and only then deliver. Same for videos, pages and every other task.
- QUALITY STANDARD (user's choice, from "The Lake That Went Down the Drain"): use these exact settings for EVERY video.
  - Render: `node scripts/speed.mjs '{"post":{"shadow":2048,"dpr":0.5}}' 0.5 <range> <out> 2` (540x960 internal, same
    post chain: ink, lens blur, bloom, NEUTRAL tone, grade, MSAA 4, no grain).
  - Finish: concat the chunks, then `-vf "scale=1080:1920:flags=lanczos" -c:v libx264 -crf 18 -preset slow
    -pix_fmt yuv420p -c:a aac -b:a 192k` (30 fps; keep setpts=N/(30*TB) when joining chunks from different machines).
  - HD (user, Dec 25 2026: "make sure its hd good quality"): from now on render at FULL size instead: `node scripts/speed.mjs
    '{"post":{"shadow":2048,"dpr":1}}' 1 <range> <out> 1` (1080x1920 drawn 1:1, about 2.5x slower, visibly sharper outlines). Same post chain
    and finish step. Use the half-size settings above only for test stills and clips.
- Every finished video gets a download button. Add it to the "Cartoon Shorts Shelf" page
  (https://claude.ai/artifact/LRkxDjKC1B2R1CHmr5vtUp, source: shorts/shorts_shelf.html): a card with a thumbnail,
  title, length, size and a "Download MP4" link to the file's GitHub raw URL
  (https://github.com/keithraphaelkeiji-123/BiyaheTa-Bai/raw/<branch>/<path>), newest first. Republish the page to the
  same URL (read it first from another session), then also send the MP4 with SendUserFile (display: attach).
  Each shelf card also carries its narration script (a `<details class="scr">` block with a Copy script button) when
  one exists, so one tick (the circle, saved per user in the page db) crosses off the video and its script together.
  The shelf is the one place for videos + scripts (user asked to mix them, Dec 2026): EVERY card carries its script,
  and the page has a search box (titles + script text) and an "Open all scripts" toggle. Every card ALSO carries a
  YouTube Shorts title + description with hashtags (`<details class="scr yt">`, Copy title / Copy description), kept
  in shorts/scripts/youtube_meta.json; write one for every new video, using only facts from its script.
- Commit each finished MP4 to the working branch so the raw link works.
- NARRATION SCRIPTS PAGE (user reminded me, Dec 2026; do it every time a new script is written): add the script to the
  "Video Scripts" artifact (https://claude.ai/artifact/UmxJN8PPTCjP48RkJBPywA, source: shorts/scripts/scripts.html, the
  `const S = [...]` list, each with its Copy button), save it as shorts/scripts/NN_Title.txt, append it to
  shorts/scripts/ALL_SCRIPTS.txt, republish the page to the same URL and commit. The page shows newest first (user asked).
  (Dec 13 2026: that artifact can no longer be opened, as the scripts moved onto the shelf. Keep scripts.html, the .txt and
  ALL_SCRIPTS.txt up to date; don't create a new scripts artifact unless the user asks for one.)
- CONTINUOUS MODE (user, Dec 2026): keep making videos one after another (1st, 2nd, 3rd, ...) and do not stop until
  the user says stop. After a video is delivered, start the next one right away without asking: pick a new real-history story yourself
  and use Normal Adam (Kokoro am_adam) unless the user says otherwise.
  Never stop; when a usage limit cuts the work off, carry on from where it stopped as soon as the limit resets
  (user, Dec 24 2026).
  PAUSED (again after the runaway bus, Dec 26 2026; first by the user, Dec 25 2026: "Thats last one btw", after The Bank That Came in the Mail): do not start or finish more videos until the user
  asks. Parked: Crash at Crush (rendered, shorts/crush/*_UNCHECKED.mp4, still needs qa_check + the 6 fps review before delivery).
  The Mechanical Turk was asked for and delivered on Dec 25 2026.
  Dec 25 2026, after the Project Pigeon redo: "thats the last one, all we need is to keep uploading every day". No more remakes either; only the
  nightly 10 pm posts go on.
  Dec 26 2026: "Do the next vid last": The Pilot Who Flew the Wrong Way (Corrigan) was that last one. Start nothing new until the user asks.
  RESUMED (user, Dec 26 2026, asked whether to start the next video: "Until the limit"): the pause above is over. Make one video after another, start the next right after
  a delivery, and carry on after a limit resets, until the user says stop. Crash at Crush stays parked.
  PAUSED AGAIN (user, Dec 27 2026: "Thats the last one", said while the first vacuum cleaner was being built and Painless Parker was rendering): finish and deliver those two, then start
  nothing new until the user asks. The nightly 10 pm posts go on.
  Dec 28 2026: "Try making 1 video": The Man Who Skated Into a Mirror (Joseph Merlin) was that one. Still paused: start nothing new until the user asks.
  Dec 28 2026: "start the next video lock in i got max effort": The Man Who Wore a Rock (Simeon Ellerton) was that one. Still paused: start nothing new until the user asks.
  Dec 28 2026: "Can you change the all the vid that i havent posted and rechange them into the bew rule": REDO every old-style video that is not on the channel yet,
  with new characters and backgrounds; "the voice stays the same". Order: erfurt, rain, bank, chicago, batbomb, penguin, then numbers 1-28 of youtube_schedule.md.
  HOW: `node scripts/helpers/restyle.mjs <video>` plugs in the kit (shorts/studio/src/restyle: folk.ts, kit.ts, scenery.ts, talk.ts), then by hand: hands on things (`gl`/`gr`), speaking
  mouths (`say`), richer sets, splashes; run its audio script again (no whooshes on cuts). Look with helpers/shots.sh and strip.sh, one reviewer, two rounds, then helpers/render.sh. Same file path.
  Jan 1 2027: "start the next video with a new main character with good designs": The Inventor Who Hired a Fake Inventor (Garrett Morgan) was that one. Still paused: start nothing new until the user asks.
  CLOTHES FIT THE YEAR: call `modern()` (about 1920 on) or `trousers()` (1820-1920) in cast.ts; without it everybody wears breeches and buckle shoes. Uniforms, ties, medals, lab coats: `look: { tie, belt,
  pockets, medals, badge, long }` on the Outfit. helpers/farm.sh renders a list of frozen videos and can be started again after a stop.
- VISUAL STANDARD for every new short (user's request; keep the same look: flat 2D cartoon cards with ink outlines
  in the painted toon world, same character design, never full 3D characters, no clutter, clarity before effects):
  - Animation: nobody stands still for long; characters act out the narration (walk, point, march, react, use props),
    with readable expressions and body language that change on the beats; consistent proportions throughout.
  - Camera: open each location with a wide establishing shot, push into close-ups on the key moments, and mix tracking
    shots, zoom-ins and varied angles (low, high, over-the-shoulder); no shot that reads as a static illustration.
  - Sets: richer but uncluttered backgrounds, depth (foreground/mid/background layers), lighting and shadows that fit the
    time of day, and life (smoke, birds, flags, weather, dust, lamps) with atmosphere where it fits.
  - Story: every shot shows what the narration says happens; build suspense visually; make the big beats memorable;
    give the first 3 seconds a striking visual hook and end on a memorable final image.
  - Plan each shot by its job: establishing scenes = wide shots; important moments = close-ups; suspenseful
    moments = dramatic lighting (low key, strong contrast, one warm accent, fog/shadow); action scenes = dynamic
    movement (fast tracking, shake, motion lines, characters in motion); emotional moments = expressive faces in
    close-up. No two shots in a row with the same framing.
  - Quality: 1080x1920, no blurry or distorted characters (check close-up DOF and card resolution in stills), smooth
    whip/blend transitions, consistent colours and grade.
- FULL QA PASS ON EVERY VIDEO (user, Dec 2026, in caps): before and during every render, check EVERY shot (a still
  about every second of the video, contact sheets) and fix every issue found: camera inside geometry, things blocking
  the subject, cut-off text/signs, props that read wrong, missing/hidden objects, animals and vehicles (even the
  airplane) that look crude. If something could look better, make it better; don't leave anything hanging.
- LESSONS FROM THE USER'S REFERENCE SHORTS (Dec 2026 comparison; mistakes in my earlier videos, fix them every time):
  1. Too much floating text: my shots carried 2-4 pop-up boards/bursts each ("1919", "BOSTON", "35 MPH", "21 KILLED").
     The references show almost none: the picture tells it and the captions carry the words. Use at most one label in a
     few key shots; prefer text that lives on real objects (a door sign, a can label, a newspaper, a map, a gravestone).
  2. Characters too small and static: mine stood in rows facing the camera in wide shots. References frame characters
     big (head about 1/4 to 1/3 of the frame height), often in face close-ups, and always DOING something with props
     (cooking, steering, pouring, sitting at a desk, reading). Give a recurring main character with a distinct
     silhouette (hat, prop) and stage people in profile, at angles, interacting.
  3. Empty sets: mine had blank walls, bare floors and flat ground. References dress every set (shelves, clocks,
     posters, boxes, rigging, lamps) and frame through foreground objects (door frames, rails) for depth.
  4. Dull interior light: my lamp/night interiors went purple-grey and flat. References use a warm key with cool
     shadows, pools of lamp light, sun shafts/god rays, rim light and saturated colour.
  5. Same eye-level medium framing: references mix low hero angles, high/top-down, over-the-shoulder, POV and macro.
  6. Weak big moments: references go huge on the climax (giant wave, explosion, light rays). Make the key beat a real
     spectacle, and open on a striking action image, not on labels.
  7. Keep: word-by-word captions, ~3 s average shot length, 1080x1920, flat 2D cards in the painted world.
  8. CAPTION SYNC (user, Waka Waka): captions read a bit late. Before rendering, check caption timing against the
     voice waveform (word onsets), and show each word slightly early (about 2-3 frames ahead) rather than late.
  9. FLOOR FLICKER (user, Waka Waka): the floor glitched in some parts (z-fighting: roads, rugs, decals or planes almost
     on top of the ground). Lift overlays clearly (>= 0.03) or use polygonOffset/depthWrite off, and QA in MOVING
     clips (a short low-res video of each moving shot), not only stills, since flicker does not show in stills.
  10. MOTION GLITCHES (user rated The 38-Minute War 7/10, "many glitches"): after every render, review the FINISHED MP4
     at 6 fps (contact sheets of 6 s each, timestamps on) before delivering; stills miss things that move. Found there:
     a scripted move (ships steaming in) also ran during other shots and slid the set past a parked camera; followers
     walking into the lens; props rolling through a crowd; rails/yards floating without supports; splashes or smoke
     spawned inside a hull; a jetty or lamp blocking the frame; half faces at the frame edge. Clamp every timed motion
     to the shots it belongs to, cull cards within ~3 m of the camera, and give each prop a path clear of people.
  11. BUILDING GLITCHES (user, 38-Minute War): buildings shimmered and showed blinking lines. Causes found: boxes without
     bottom faces (veranda floors, roof lips, balconies see-through from below; the ink pass caught their hollow edges),
     facade planes only 0.01 m off the wall (z-fighting with the 0.05 m near plane), and a sun shadow box that followed
     the camera and changed size every frame (shadows crawled). Give raised boxes bottom faces, keep decals >= 0.1 m off
     walls seen from far, fix the shadow box size per shot and snap it to whole shadow texels.
  12. GET IT RIGHT BEFORE THE FULL RENDER (user, Dec 2026: "make sure every time or all the usage goes woosh"). Re-renders
     burn the usage. Before any full render, render a 1 s moving test clip of EVERY shot (start of shot, mid-move) and
     check it at full frame rate as 8-frame strips: flicker, blinking lines, crawling shadows, z-fighting, glitches,
     things in the lens. Fix all of it first, then render once. Never deliver and fix afterwards.
  13. AUTOMATIC QA GATE (built Dec 2026; use it on every video). Before test clips: `node scripts/scene_audit.mjs <video>`
     (camera inside geometry, wall at the lens, cards in the lens, half faces at the edge, z-fighting surfaces; exits 1
     on FAIL). To finish: `scripts/finish_short.sh <video> <chunkdir> <mix.wav> <final.mp4> [helperdirs]`. It runs the
     audit, refuses missing, short or stale chunks (older than the last source edit), encodes with the standard
     settings plus a -1.5 dBFS limiter, then runs `scripts/qa_check.py` (format, frame count, loudness, true peak,
     black/frozen frames, chunk-seam jumps, unplanned pops, motion-compensated shimmer hotspots, 6 fps sheets). Only a
     PASS lands at <final.mp4>; then still look at the sheets and strips. Lesson found by it: giving interior ceilings
     bottom faces made them cast the sun's shadow over the whole room (desaturated interiors). Keep interiors open
     underneath, and re-render every chunk a source edit can touch.
  14. KEEP DOING (user approved Balloonfest '86, Dec 2026): the full gate, the 6 fps review of the finished MP4, and the
     size cap in finish_short.sh (over 95 MB -> CRF 18 with a bitrate cap, so the GitHub raw link works). Fixes still
     owed from that review, do them BEFORE the render next time: treat audit WARNs for faces at the frame edge and
     cut-off signs as must-fix (Balloonfest shipped a banner cropped to "BALLOO" and half faces at the bottom edge);
     no static "weather" shots (its storm-approach shot was a still, blurry cloud bank: give it a character reacting,
     wind, flags, a moving camera); keep captions off faces in close-ups (frame the face above the caption line);
     every character must be doing something with a prop, not just standing and pointing at the camera.
  15. FASTER RENDERS, NO FREEZES (Dec 2026): use `shorts/studio/src/StillCanvas.tsx` in every new video (copy the ShotView in
     Smalls.tsx), never ThreeCanvas: it draws each frame exactly once (checked pixel for pixel against the old one) and
     never leaves a render handle open, which was the cause of frozen frames. About 1 s per frame at the standard settings.
  16. CHECK MANY FRAMES IN ONE PAGE: pass `"frames":[...]` to speed.mjs (the world is built once) instead of single stills.
     Before the render look at 2 frames of every shot, then 8 consecutive frames of every shot with a blink map.
  17. FAR WINDOWS AND THIN TRIMS: 3D window bars 60 m or more away blink (Togo's hospital). Paint them on one plane with their
     outline in the texture; paint shallow trims as a dark strip. Back views need hair on the head and no buttons, or the
     head reads as a blank face. Props held on a cord or rope must touch the hand and whatever they hang from.
  18. BOXES WITH NO DOTS OR DASHES (beaver crates): overlapping or stepped boards make the ink pass sprinkle blinking dots and
     dashed lines. Build a prop seen up close as a shell of single quads: the outer faces share their edges with the painted front,
     the inner faces stop 0.06 m short of it. Check it zoomed in at scale 0.5 over 4 consecutive frames.
  19. FRAMING AND LIGHT LESSONS (Dec 24 2026): signs and faces stay whole for the entire camera move, not just at its start. Two slabs at the
     same height make blinking dots; give doors and pieced wall joints a backing. Fading smoke must fade smoothly to zero. No near-black
     frames, even for a joke. Props must fit the year (a 1973 call needs a corded handset, not the toolkit's mobile). Hats sit on the
     head (check it in a close-up). Audio uses the per-shot `level` rider so no shot goes silent or drowns the voice.
  20. ALWAYS 1% BETTER (user, Dec 25 2026: "Always improve 1% everytime"): every new video must fix or add at least one thing that the
     video before it did not have; name it in the delivery message. Learned from the cartoon kit the user sent that day:
     - Clothes: `shorts/studio/src/tailor.ts` draws lapels, shirt fronts, bow ties, braces, folds and pockets (set `cut`, `shirt`, `tie` on an
       Outfit; see crush/toon.ts). No more plain ovals with four dots. Pick a cut that fits the year.
     - Faces nearly white and always bright: SKIN "#fff1dd", cardshade TINT_K 0.28 and uGain 1.13 (see crush). A grey or tan face = move
       the light, not the grade. Keep different skin tones different.
     - Acting: `shorts/studio/src/acting.ts`. Eyes first, head 2 frames later, a blink hides the change of face, arms last, and
       everything swings a little past its goal (settle, react, alive). Give half a second of nothing before the big face and hold the last one 1 s.
     - Head size: distFor() gives the camera distance (talk about .29 of the picture's width, reaction .40, a face beat .54, two people .22).
     - One clear change per story beat; two neighbouring pictures that look the same mean nothing happens there: shorten it or add acting.
     - No long still holds: the frozen-picture check fails at 0.8 s (Boston's hole in the street), so the camera always creeps or dives.
     The kit itself is licensed to the user only (videos may be sold, the kit may not be shared) and THIS REPO IS PUBLIC: never commit its files,
     code or pictures here. It runs in the cloud with clang, libegl-dev, libopengl-dev, zlib1g-dev and EGL_PLATFORM=surfaceless.
  21. TOON LOOK RULES (user, Dec 25 2026: "Do this on your future videos"). Worked example: shorts/studio/src/videos/speedcam/scene.ts.
     - Lines: THICK on the outside of characters and key props, THIN on the inside (seams, folds, faces), thinnest in the background.
       Outer line = hull() round the prop or a ~15 unit stroke on a card; inner = ~5 units; InkPass with creaseScale 0.6 and grow 1.
     - Colour: pick a small CLOSED colour set (about 8) for each video before building, and use only those plus their shade tones.
     - Light: ONE side for the whole scene, in 2-3 FLAT tones (toon shading: TONE.uFlat = 1; cards get one flat shade shape, no gradients).
     - Ground: everything standing on the ground throws a clear shadow on it, away from that light.
     - Hands: they really grip what they hold, in EVERY picture (fingers closed round the wheel, tool or rope, thumb on the other side).
     - Fit: people fit inside what they sit in; a head never comes above the roof of a car.
  22. MAX AND ACTING (user, Dec 25 2026): Max is drawn in shorts/studio/src/max.ts from SEPARATE pieces (eyebrows, eyes, mouth; keep them separate);
     his six faces: neutral, happy, angry, scared, sad, suspicious. Acting engine + example: src/max_act.ts (`node scripts/max_clip.mjs <out.mp4> <frames dir>`).
     He blinks every 3-4 seconds; the EYES move first, the HEAD follows about 7 frames later (after a small dip the other way), the body last;
     exaggerate everything (squash and stretch, brows, mouth, hair, arms, jumps).
     Keep him ALIVE between the beats (user: "make it move a bit and have some livelihood like looking at the window"): he bops, drums his
     fingers, looks around at things that move (speedcam/act.ts). GRIP: the wrist comes from his body, fingers wrap over the far side of the
     rim, thumb hooked over it, a cuff at the wrist, the wheel big enough to be seen, and no hand over his mouth.
  23. FROM THE MECHANICAL TURK (Dec 25 2026; the first full video with Max and the toon look): copy shorts/studio/src/videos/turk.
     - hands.ts draws sleeves with cuffs and hands that wrap round props (fist, open, point); give every sleeve an elbow that bends low and
       outward so an arm never crosses a face. maxbox.ts is Max acting on a timeline (expressions, looks, blinks, hands).
     - ExtrudeGeometry comes out without front faces in this three build: build gears and plates by hand. Make openings a little smaller than
       their doors, or the camera sees through the gap and draws dashes. Keep flames and lamps from lining up with a head (they read as horns).
     - HD render: 60-frame chunks in 3 queues (dpr 1, scale 1), started 2 s apart.
  24. STRAIGHT ARMS (user, Dec 26 2026: "next time dont make the arms look curved or wiggly"): an arm is two STRAIGHT pieces with one small
     elbow, never one long curve. Use `bent()` / `bentC()` from shorts/studio/src/arms.ts for every arm (already in Max, max_act, speedcam and
     turk). Older video folders still have the curved arms: when copying a toon.ts, copy turk's. The elbow keeps its side during a move
     (no flipping) and hands move in one clean swing, no wobble. Check the arms of every character in the stills before a render.
  25. MORE LIVELIHOOD (user, Dec 26 2026: "bro more livelyhood pls"; asked for twice now, so treat it as a must). For EVERY character in
     EVERY shot, main or background, not only Max:
     - Never a frozen pose: breathing (chest and shoulders), weight shifting from foot to foot, blinks every 3-4 s at different times per person.
     - One small piece of business per shot that fits the story: scratching the head, fixing a hat, tapping a foot, sipping, leaning in, nudging a
       neighbour, wiping sweat. It changes from shot to shot; no loop that repeats the same way.
     - People notice things: eyes, then head, follow whatever moves or talks, and listeners react (nod, gasp, flinch, laugh) a few frames later,
       one after another, never all together.
     - Big moves have a wind-up, an overshoot and a settle; hair, hats, coat tails and props lag behind and catch up.
     - The place lives too: at least two moving things per set (curtain, candle, smoke, bird, cat, passer-by, clock), kept off the main action.
     - Arms stay straight (rule 24): life comes from moving the joints, never from bending the limbs like rubber.
     - Check before the render: watch each shot as a strip of every 5th frame. If any person looks the same in 3 pictures in a row, add acting.
     - SIDE AND BACKGROUND PEOPLE FIRST (user, Dec 26 2026: "you're only making the main character look lively"): everybody else must be AT LEAST as
       lively as Max, better still more. Face changes, glances, a bounce with every weight shift, and a job for every empty hand, each on their own
       clock: `guy()` with `free: "LR"`, `beat()`, `mood()`, `biz()` in videos/busman/cast.ts (copy these). No empty backgrounds: people pass by and react.
  26. FROM WRONG WAY CORRIGAN (Dec 26 2026; straight arms + everybody alive, copy shorts/studio/src/videos/corrigan): `guy()` in cast.ts gives every
     person breathing, weight shifts, drifting looks and two straight arms; `bump()` and `go2()` time one gesture after another; pilot.ts is Max standing, sitting
     and rocking with props in his hands. Look at the whole film as strips of every 10th frame before the render. Flat boards need clamped textures (repeat
     draws a dotted line in the sky). Old render bundles fill the disk: delete /tmp/remotion-webpack-bundle-* older than an hour.
  27. NOTES ON CORRIGAN (user, Dec 26 2026: the video stays as it is, "just learn from it"; do both in the NEXT video):
     - PEOPLE IN VEHICLES: "only the head should stick out, not the body". In the first picture the pilot was a whole little body floating beside the
       plane, as if standing on it. Anyone in a plane, car, train or boat cabin is INSIDE it: only the head (and a short neck) comes out of the window,
       cut off by the window edge, with no chest, jacket or arm hanging in the air outside. Check it from the front, the side and below, at full size,
       and check the FIRST picture of the video hardest.
     - SHARPER PICTURE: "I need more HD quality". 1080x1920 drawn 1:1 is not sharp enough for the user. Before the next render, test 1440x2560 (dpr 1.3333,
       scale 1.3333; the ink widths already scale with the height) against 1080 on a few stills, time it, and use it if it is visibly sharper. Not tried yet.
       finish_short.sh and qa_check.py still force 1080x1920 and must be changed first, and the file must stay under GitHub's 100 MB
       (Corrigan at 1080 was already 109 MB at CRF 18 and had to be squeezed to 93 MB, so solve the file size too).
  28. UP CLOSE, WEAKEST FIRST (tip the user sent from a "How to Make Viral Ricks Clips Shorts" video, Dec 26 2026): "Inspect your frames up close.
     Fix the weakest detail first." Before every render: open at least one FULL-SIZE frame of every shot (not only small contact sheets), zoom into faces,
     hands, window edges, signs and the ground, write down the weakest thing in each, rank them, fix the worst one first, then look again. Repeat until the
     weakest detail left is one a viewer would not notice.
  29. SECOND PAIR OF EYES (tip the user sent from the same video, Dec 26 2026): "Ask a second agent to review this like a picky animation director. Two rounds."
     Before the full render of every video, start ONE agent (this is the user's standing OK for it) with the script, the shot list and sheets of every shot
     (full-size stills + every-10th-frame strips). It lists the weakest things, ranked, with frame numbers. Fix them, re-shoot the stills, then
     send the new sheets to the SAME agent for round two. Check its claims by eye before acting on them; it only reviews, it never edits files.
  30. EVERYBODY ALIVE, HARD RULE (user, Dec 26 2026: "Make that the rule"): in EVERY video, side and background people are AS LIVELY AS OR LIVELIER THAN
     the main character, and the main character is lively too. No render before this passes for every shot:
     - A new face alone does not count. Within a shot every person changes what they DO at least once (handles a prop, steps, turns, nudges, reacts).
     - Cover the main character with a thumb: the shot must still be fun to watch.
     - No frozen poses, no copies in the same pose, no armless crowd shapes near the camera. The rule 29 reviewer must answer this question shot by shot.
  31. FROM THE RUNAWAY BUS (Dec 26 2026; copy shorts/studio/src/videos/busman): both notes of rule 27 are solved there.
     - Heads in windows: the bus has REAL window holes and the person is a head card INSIDE it, so the wall cuts them off by itself.
     - Sharper: render at 1440x2560 (dpr and scale 1.3333333333333333, ALL the decimals or it stops with "height must be an integer"; about 3 s a frame in 3 queues). finish_short.sh and qa_check.py pick the size up by
       themselves and cap the file at 92 MB.
     - Blinking ink dots and dashes come from T-junctions: split neighbouring pieces at the same heights, overlap walls and ceiling by 5 cm, put a backing
       strip 2 cm behind a seam, and merge the body into ONE hull that does not cover the windows.
     - Hands on a wheel: take the rim point from the wheel's own ellipse and draw a body with `noArms`, or a second pair of hands shows behind the wheel.
     - People standing in a queue: check that no pole or second person lines up with a face during the whole camera move.
  32. FROM THE FREE CARTOON SHORTS KIT (user, Dec 26 2026: "STUDY IT ACCURATELY"). Studied in full: its research on 31 Ricks Clips shorts (299.9M views) and
     its camera, animation, character and world notes. The kit's files stay out of this public repo; these are my own notes. "Bus" = my runaway bus video
     measured with the same tools.
     - FOLLOW RICK FIRST (user, Dec 26 2026: "you can follow him first bro"): where this rule and an older rule here disagree, Rick's way wins: length, pace, hook,
       a new framing about every 2 s (not 3), camera, cuts instead of whips, light, sound. Older rules still hold where he says nothing against them
       (1440x2560, straight arms, grip, heads only in windows, rule 30, all checks). Still never his stories, characters or footage, and the facts stay true.
     - STORY FIRST: his hits and flops look, sound and cut the same; the idea and the first sentence decide. Pick a true story of ONE person doing ONE strange
       thing with ONE object, with a hidden reason that fits in 2 sentences and one picture that pays it off. Old inventions and tricks did best (all 9M+ views);
       made-up stories, "what if" and textbook explainers did worst. Never his stories (copies got under 2,000 views).
     - FIRST SENTENCE = THE ACT ("He put a bank in the mail"), about 12 words in the first 3 s, never a question. Do not spend them on "In 1947, a ..."
       (most of my scripts do): the year comes in sentence 2 or 3. Then doubt or laughter, then "You see," and the stakes, worse, turn, reveal at 70-92%.
       The last word is the payoff, 0.5-0.9 s of moving picture, no call to action. First picture: the person in the middle of the act, object big.
     - LENGTH 55-66 s, 200-245 words, about 3.7 words/s (his 48-66 s shorts: 9.9M median; over 66 s: 1.0M, only 3 videos). Bus: 92 s, 3.1 words/s: too long, too slow.
       Get there by cutting words and pauses first, then a slightly faster voice; it must stay clear.
     - TITLE: 4-7 words, "The [thing] That [did something odd]" or "Why [people] [did something odd]".
     - CAMERA: move, land, hold. Ease every move (12+ frames in and out), land 6-12 frames BEFORE the word or gag, then hold with a tiny drift while people act.
       Never fly during a payoff or a reaction. Speeds in picture widths a second: drift 0.02-0.08, normal up to 0.3, fast up to 0.6.
       Bus vs his: fast moments 0.20 vs 0.44, pulling out 10% vs 21% of the time, pushing in 51% vs 44%. So fewer slow creeps in; add pull-outs that show the
       whole place on the big word and then come back. Shot ends: full body 35%, waist up 30%, readable object close-up 16%, face only 3%.
     - NO BLURRED WHIPS between places: 21 of my 46 changes in the bus were smeared, 20% in his. Use a clean cut on an action, one continuous move, a push
       through a window or dark texture (1-2 frames), or something crossing the lens. Short dissolves are fine (27% of his; the kit bans them, its data does not).
       Time passing = one locked shot whose light and clouds change.
     - TALKING MOUTHS (new for me): when the narrator speaks a character's line, that mouth follows the words from captions.json: shut on m, b, p; teeth on f, v;
       wide on a, e, i; round on o, u; a new shape every 2-3 frames; wider when louder; a small nod on each stressed word; closed between lines.
     - ACTING IN FRAMES (at 24 fps, x1.25 for 30): face changes snap in 2-3, blink 4-6, head turn 6-10, arm 8-14, step 12, wind-up 4-16 the other way, head 2 and hat 4 after
       the body. GAG: show it 1 s or more, 6-12 of near stillness, payoff in 4-10, hold the reaction 18-36. Gag props far too big. Feet never slide: steps come from distance.
     - WORLD AND LIGHT are where copies look cheap: 6 or more different places, 2 or more kinds of light, textured ground and walls, a real sky, one hard shadow
       direction, violet-blue shadows. Overall brightness 134-168 and saturation 100-125 of 255 (bus 171 and 116: a touch too bright).
     - SOUND: one quiet, real-sounding hit for each visible action; no whooshes on camera moves (I had them on every whip); one calm music bed far under the voice.
     - Its camera gate is a guide, NOT a pass or fail: run on the kit's own numbers, none of his 31 shorts passes all of it.
  33. SAME EYES FOR EVERYBODY (user, Dec 26 2026: "make the background or side characters have eyes like the main character too"): side and background
     people get Max's eyes: big white balls with an outline, a round pupil that looks at things, lids that slope with the mood, same size against the
     head. No black half circles or lone dots. Copy `eye()` and `faceFront()` from shorts/studio/src/videos/otis/toon.ts into every new video.
  34. FROM THE OTIS ELEVATOR (Dec 26 2026; first video in Rick's way, copy shorts/studio/src/videos/otis):
     - Mouths that follow the words: `maxTalk` in max.ts + `sayAt()` in otisman.ts (letters from captions.json x voice loudness).
     - Look at FULL-SIZE frames (1440x2560) of every place before the full render: small stills hid blinking dots and lines on the warehouse windows. A window or
       sign on a far wall is ONE painted panel, outlines and all, 0.12 m off the wall; never separate glass, lintel and sill boxes.
     - Never use the same picture twice for a repeated action (the axe cut came three times): give each one its own angle and its own face.
     - A camera that pulls back must land with every sign whole. Saturation: grade `sat` about 0.9 keeps it near Rick's range.
     - When the user says the rest is locked, change only what they named.
  35. VOICE (user, Dec 26 2026: "Use adam"): new videos use ElevenLabs "Adam - Dominant, Firm" (voice_id pNInz6obpgDQGcFmaJgB, model eleven_v4) through the
     Elevenlabs MCP connector, instead of Kokoro am_adam. One take (generations_count 1), about 1 credit a letter; free plan = 10,000 credits a month. The run status
     gives exact word times: use those for captions.json and the mouths. Download with `fallback_download_url` (the other host is blocked here). NORMAL SPEED ONLY
     (user, Dec 26 2026: "dont make it the faster mode do the normal mode"): never speed him up. He reads about 2.7 words/s, so write 150-175 words to stay
     inside Rick's 55-66 s (this replaces the word count and pace of rule 32). NO "Voice: ElevenLabs" line in
     descriptions (user, Jan 1 2027). The free plan asks for that credit and has no commercial licence, so a channel that earns money needs a paid plan. When ElevenLabs has too few credits for the whole script, use the free
     Kokoro am_adam voice right away, without asking or waiting for the refill (user, Jan 1 2027); one voice per video, never half and half.
  36. FROM CAYLEY'S COACHMAN (Dec 26 2026; first video with the ElevenLabs Adam voice, copy shorts/studio/src/videos/cayley):
     - Check every story with vidIQ youtube_search (5 credits) BEFORE writing it, and skip stories that already have many Shorts.
     - ElevenLabs sometimes gives no word times: pin the captions to the measured pauses (cayley/voice/align.py). At normal speed Adam reads about 2.5 words/s,
       so about 160 words make 65 s.
     - People in a boat, cart or glider: `rider()` with `cut`, so only the head shows. Trees behind a flying object: work out which ones line up and remove them.
     - Bars and spars near a sail or wall need a gap of 4 cm or more and 12+ segments, or the ink pass draws dots. Thin box rails draw dashes: use flat strips.
     - A strip of every 10th frame can hide a movement that repeats every 10 frames: check one shot at another step too.
  37. FROM ZEGLEN'S SILK VEST (Dec 27 2026; copy shorts/studio/src/videos/zeglen):
     - A sign the neighbouring shot would cut off is shown only in its own shot. Cloth and props are held below the chin. Candle glows stay small.
     - Nobody stands in a gun's line of fire. A crowd needs several different reactions, not one. Side-view walkers keep the same thick limbs.
     - A hand is drawn nearer to the camera than the thing it grips. One room used by many shots: put them in front of different parts of its wall.
  38. FROM THE SNAIL TELEGRAPH (Dec 27 2026; copy shorts/studio/src/videos/snail):
     - Boards and signs are held in front of the arms, with only the fingers over the edges. Props follow the hand's own position.
     - A wall clock that really moves shows time passing. A low close-up of shoes can carry a punchline.
     - Children's hands go wide: their face sits low. People react to a runner only after the runner has passed.
     - Both ends of a wire or rope lie at one depth. A step or cycle phase never goes negative. Whoever hangs needs something to hang from.
  39. FROM PAINLESS PARKER (Dec 27 2026; copy shorts/studio/src/videos/painless):
     - Two different people can speak with mouths that follow the words. A band on stage IS the music: it really plays, louder when the story says so.
     - Horn bells beside a head read as earmuffs: tilt horns up; a slide never crosses an eye. Clocks need hands. A quill looks like a feather, not a knife.
     - "He smiled" needs a real grin. A giant leg or arm runs out of the frame, never ends inside it. A jaw bandage is thin coloured spotted cloth.
     - A tool needs the fist in FRONT of it. A sign used as evidence is held up whole. Flags, notes and confetti stay off faces and signs.
     - Three people = three different reactions. An arm that reaches over another person is its own limb in front. A chair back stands 0.3 m behind the sitter.
  40. FROM BOOTH'S VACUUM CLEANER (Dec 27 2026; copy shorts/studio/src/videos/booth):
     - A mouth stretched to a prop REPLACES the normal mouth: hide the normal one completely, and start the snout line right of the eye.
     - A hose is ONE path with both ends attached or held. It bends visibly over the sill, and hands are drawn over it. An open window needs a raised sash.
     - `alt(i,a,b)` gives every side person two gestures in turn, on their own clock. A pointing finger sits next to the thumb, tilted 15-20 degrees.
     - "About to be crowned" = the crown stops above the head. Seated ladies need knees. People on a flat rug stand 0.16 m higher.
     - Seen from above, hands on a pole move along the line of sight in front of it. Signs stay clear of wheels and people.
     - The last picture needs a full second or more for its gag (he lifts his hat).
     - A raised index finger must sit at the EDGE of the fist with no thumb stub beside it, or it looks like a middle finger. Zoom in on every pointing hand.
     - Look at hands at full size BEFORE the full render: this one cost a second render.
  41. FROM MERLIN'S SKATES (Dec 28 2026; copy shorts/studio/src/videos/merlin):
     - A thing the story hangs on (the two handles) gets its own close-up of it WORKING, with the hand on it, and stays visible above the fist in every
       later shot: `knob()` draws it in front of the sleeve; `on: [left, right]` in guy() locks a hand to a point of the world, whatever the camera does.
     - Music the character plays is the film's music: it stops the moment he does. Whatever he holds never vanishes between two frames: he keeps it,
       throws it or breaks it.
     - A last gag needs 40 frames or more after the hit: the crack goes over the hat, not the eyes, no burst in front of the face, then he looks at us.
     - Max's drawing is 600 units wide: a tool that reaches further is cut off, so draw it as its own card. Hats need 0.3 m of air beside a face.
     - Lamps and pillars throw no shadow on a ballroom floor (it reads as a stain). Raise everybody by the height of a path that lies over the grass.
     - `POSE` in fans() gives the crowd six ways to gasp and four to cheer, each person going from one to the next on their own clock.
  42. USER'S NOTES ON MERLIN (Dec 28 2026: 8.5 out of 10, "next time make everyone more livelier like max, i wanna see the vibe"). The video stays as it is;
     all four are must-pass checks in the NEXT video, before the full render:
     - EVERYBODY HAS MAX'S ENERGY: side and background people get his whole acting, not only arm poses: squash and stretch, jumps, big face changes, head after the
       eyes, hair, wigs and hats that lag behind. In Merlin they mostly swapped arm poses on a stiff body. Put a side person next to Max in a strip of
       every 5th frame: if Max moves more, they are not done.
     - THE TOOL IS THERE AND CAN BE SEEN: whoever writes, ticks, cuts or hits visibly holds the thing that does it. Merlin's chalk was a white stub the colour of his glove
       (it read as a thumb) and his ticks were yellow. A tool sticks out at least one hand length, has another colour than the glove, its tip touches the mark, and the
       mark has the tool's colour. List every action of the script with its tool, and tick each one off in a full-size still.
     - GRIP: ONE hand per hand. Merlin's crutch showed two fists on top of each other (his own fist plus `grab()`): when `grab()` is used, hide the drawn one.
       Fingers close round the thing, the thumb on the other side, and it moves with the hand. Zoom in on every hand that holds something.
     - SHADOWS NEVER FORGOTTEN: every person, animal, chair, table, wheel and crutch throws a clear flat shadow away from the light, INDOORS TOO. In Merlin's workshop
       the boy, the swan's table and the crutch had almost none. Look at the feet and legs of everything in one full-size still per shot.
  43. FROM THE MAN WHO WORE A ROCK (Dec 28 2026; copy shorts/studio/src/videos/ellerton): the answer to rule 42.
     - ONE BODY FOR ALL: folk.ts draws everybody with Max's own rig: squash, hops, head after the eyes, hair and hats that lag. `Look.zest` makes heavy or plain people move bigger.
       A person is a list of [frame, move, {s, e}]; about 33 moves in MV; the whole village bounces on the beat of the music (16 frames).
     - TWO METERS before looking at pictures (4 seconds each): `node scripts/helpers/life.mjs <video>` = how much everybody moves against Max (side people at least as high), and
       `node scripts/helpers/faces.mjs <video>` = how much of every face is free, cut by the frame or under the caption (80 or more).
     - GRIP: `carry()` puts a thing BETWEEN two closed hands; a tool is drawn inside the fist: palm, tool, fingers over it. A tool drawing that moves the pen must save and
       restore it, or a loose fist floats beside him.
     - WHAT IS THERE STAYS THERE: people in a window, a stone on the dog, the one special rock: the next shot still has them, and the special thing exists only once.
     - All people cards share ONE angle, or neighbours cut through each other. Clouds stand BEHIND the hills (`cloud()`), or the hill's outline runs over them like a rope.
       This ink.ts keeps the lines of a fence or desk off a card that is only 4 cm in front of it: copy it. A long wall is one strip. A tree stands behind the ridge of a roof.
       Trees that only peek in at the edge are left out by themselves (`peeks()`).
     - No lamp between the light and a wall: its shadow is a dark blob. A wig from behind needs combed lines, rolls and a black bow, or it is a blank face.
     - Clean cuts, a new angle every 1.4 seconds. Close first, then wide, is a reveal (the house on his head, the pile). Six times the same action = six different ways to do it.
       A crowd that asks one question does it in five different ways, never five times the same shrug.
     - WIND must be seen: thick lines with an outline, dust, bent grass, hair, hats and a mill; whoever flies is tilted, with an open skirt, never upright as in a lift.
     - Keep the punchline secret until the end, make it the biggest picture of the film, and come back in close for the last second.
     - Captions take the newest word and run about 2 frames ahead of the voice.
  44. FROM GARRETT MORGAN'S SAFETY HOOD (Jan 2027; copy shorts/studio/src/videos/morgan; user: "the character is good but the designs need improvement ... make it realistic and make it cool"):
     - REAL LAMPS: shade.ts and cardshade.ts take up to five lamps (`lamp()` in cast.ts): a lantern lights the people, walls and ground near it. Every dark set needs one warm lamp.
     - CLOTH THAT LOOKS LIKE CLOTH: `cloth()` gives pin stripes, tweed, denim and canvas. Key props get rivets, seams, glass with a reflection and brass edges.
     - A ROPE is drawn with `rope(key, A, B)` between two points of the world; it turns to the camera and holds the bucket from every angle. Never place rope cards by hand.
     - One look = one person: nobody may be in two places, or come back from the dead. Write the casting list (who is in which shot) before building.
     - A prop's drawing that moves the pen must save and restore it (a loose fist floated beside the hat). "Down by the floor" = people really lie on the floor (`roll`).
     - A carried man needs his chin on the shoulder, his arms over the chest and a limp face to the end. No anger mark or tears on a hood or a proud man (`bare`).
     - Never stretch a texture over one big box (the marble steps showed a dashed joint): use one flat colour or tiles.
  45. USER'S NOTES ON GARRETT MORGAN (Jan 2 2027: "Good but the designs is not goof like the water and its not 3d next time pls do it. But dont remake it"): the video stays as it is.
     Must-pass in the NEXT video, before the full render:
     - REAL 3D SETS AND PROPS: the world has true depth, never a painted flat plane posing as a place. Walls, doors, machines, rocks, trees and furniture have thickness, bevels,
       round shapes, real shadows and lamp light, and the camera moves past them so the depth shows. (Characters keep their flat cartoon drawing.)
     - REAL 3D WATER: Morgan's lake was a flat plane with a painted texture. Water needs a surface that really moves up and down (waves in the mesh), lighter crests and darker
       troughs, deeper colour further down, sun glints, foam where it touches posts, hulls and shore, splashes, and things that float bob and tilt with the waves.
     - Show a full-size still of every set and of the water FIRST, and ask of each: "does this look 3D?" Anything that reads as a flat picture is rebuilt before the cast goes in.
- MAX WAS ONLY A SAMPLE (user, Jan 1 2027: "it doesnt have to be max as the majn charavter"): every new video gets its OWN main character, drawn to fit the real person (face,
  hair, age, clothes). Max's acting, eyes and rig stay the standard; his look does not. Never write "Max is our stand-in" in a description; honest notes about the facts stay.
- YOUTUBE POSTING (user, Dec 24 2026): post only as YouTube SHORTS, never as a regular video (Buffer: youtube.type "short"). After posting,
  check that youtube.com/shorts/<id> opens without redirecting. DAILY POST (user, Dec 25 2026): post 1 Short EVERY DAY
  at 10:00 pm PHILIPPINE TIME (ALWAYS Philippine time, UTC+8, write dueAt as T22:00:00+08:00; Buffer's own account time zone says Seoul,
  ignore it). TWO A DAY (user, Jan 1 2027: "post ob my youtube channel 2x now"): the 10 pm post stays on Buffer, the second goes out at 11 pm Philippine
  time straight through vidIQ (vidiq_video_upload with the GitHub raw link, draft, the user approves the draft, publish; free, account UC0fLqFXXS0NKRd1crobKwfw),
  because Buffer refuses posts over its daily limit. Schedule each delivered video on the next free night (mode customScheduled, public, made by me and passed the checks);
  Buffer free plan holds 10 scheduled posts. The log is shorts/scripts/youtube_schedule.md: update it with every post.
- REUPLOAD UNDER 1K (user, Jan 1 2027): a Short that is still under 1,000 views 7 days after posting is uploaded again ONCE, in a free slot of the two a day.
  If the second upload stays under 1,000 too, leave it. Keep the first upload (delete nothing without asking). Log it in youtube_schedule.md. This is the one exception to "never repeat a topic".
  Views: the accessibilityText on youtube.com/@kitkeiji/shorts has them for free.
- Never repeat a topic. Done already: the Emu War and the Great Hanoi Rat Hunt (the user made them themselves), plus every title on the
  shelf (The Lake That Went Down the Drain, Strong, The Sweetest Disaster, Twice, Miss Unsinkable, The Bridge That
  Fell for a Song, The Dancing Plague, The Great Stink, Tarrare's Spy Mission, The Pig War, the Boston horse flu fire, the
  Great Moon Hoax, Mike the Headless Chicken, the War of the Bucket, Dagen H, Acoustic Kitty, The Toledo War, Togo, Robert Smalls, the parachuting beavers, the warship disguised as an island, the Eggnog Riot, the Stone of Destiny Christmas heist, the Giant Penguin of Florida, the Berners Street hoax, Andrew Jackson's giant White House cheese, the Great Michigan Pizza Funeral, the Vasa warship, the bat bomb, the Great Stork Derby, the Gävle goat, the Erfurt latrine disaster, the Raising of Chicago, the Straw Hat Riot, the ice aircraft carrier (Project Habakkuk), the rainmaker of San Diego (Charles Hatfield), the bank mailed brick by brick (Vernal, Utah), the Mechanical Turk chess robot, "Wrong Way" Corrigan, the Bronx bus driver who drove to Florida (William Cimillo), Elisha Otis having his elevator rope cut, George Cayley's coachman launched in a glider, Casimir Zeglen's silk bulletproof vest, the snail telegraph (Jacques Benoit), the dentist Painless Parker, Hubert Cecil Booth's vacuum cleaner, Joseph Merlin's roller skates and the Merlin chair, Simeon Ellerton who carried rocks on his head and built his cottage from them, Alfred Ely Beach's secret subway, Garrett Morgan's safety hood). Check
  shorts/shorts_shelf.html too.

## When the user sends a historical YouTube Shorts script (their own process, follow exactly)
1. Fact-check everything: every date, name, place, number, quote and event, against reliable sources (museums,
   archives, government sites, academic sources, reputable historians). Never assume the script is correct; flag myths,
   exaggerations, misleading statements and unsupported claims.
2. Be strict: don't just agree. Say directly what is wrong; explain what is technically true but misleading. Never
   invent details to make the story more interesting.
3. Preserve the story: keep their style, structure, hook, suspense, pacing and punchline; only rewrite sentences that
   need correction or improvement.
4. Fact-check report: separate Confirmed facts / Incorrect claims / Needs clarification; explain important corrections;
   include links to the sources.
5. YouTube Shorts output: a catchy title and an engaging description with hashtags, each in its own separately
   copyable code block.
6. Final verdict: a score out of 10, whether it is historically reliable and ready to publish; be honest, even if it
   needs a rewrite.
Priority: historical accuracy first, storytelling second. Never sacrifice the truth for entertainment.
