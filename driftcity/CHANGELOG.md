# DRIFT CITY changelog (newest first)

## 0.2 — Stage 2: driving feel and the world (day and night, ring road, harbour, skid marks, minimap)

**What changed**

- **Game: day and night.** A full day lasts 24 real minutes (one game hour per real minute). Settings can also hold the time at morning, noon, sunset or night.
  - The sun rises and sets. The sky blends from dawn through blue day and orange sunset to a night sky with stars and the moon.
  - At night, office windows and shop fronts light up, street lamps glow with a pool of light on the road, and the tail lights glow.
  - Your car's headlights light the road ahead.
  - A clock is shown under the view name.
- **Game: a much bigger world.** The wall round downtown is gone:
  - Six link roads lead out across a grass belt with trees to the **ring road**: a 2.26 km six-lane highway loop with four long sweeping curves for fast drifts. It has a concrete barrier, red-and-white chevron boards on the curves and lamp posts.
  - Through a gate in the south is the **harbour**: rows of shipping containers to weave between, four big gantry cranes, two warehouses and an open yard with floodlights. Beyond the quay are the sea and a moored cargo ship.
  - Far hills and a distant skyline give depth.
- **Game: driving feel.**
  - Tyres leave dark skid marks when sliding, braking hard or spinning. Sliding or spinning rear tyres puff smoke.
  - On grass the car grips 45 % less and slows down more, and the wheels throw up dust instead of leaving marks.
  - R now puts the car back on the nearest road anywhere: a ring lane facing the right way, the harbour yard, or a street. It also clears the skid marks.
- **Game: maps.**
  - A round **minimap** that turns with the car.
  - **M** (or 🗺, or MAP in the pause menu) opens the **full map** with place names (Downtown, Drift Lot, Park, Ring Road, Harbour). The game pauses while it is open.
- **Game: faster drawing.**
  - The player car was ~140 separate pieces (every spoke and wheel nut); they are now merged into ~35, with no visible change.
  - The four cranes are merged into three meshes.
  - Tree leaves are lighter.
  - Measured result on Low: ~100 draw calls and ~480 000 triangles, down from ~200 calls and ~590 000 triangles before these fixes.
- **Web page:**
  - New Settings: Time of day, Minimap on/off.
  - On short landscape phones, Settings now uses two columns so BACK is always on screen.
  - The controls help lists M.
- **Docs:** `driftcity/README.md` updated: what Stage 2 adds, new files, honest limits, stage plan.

**Bugs found and fixed**

- Stage 1 already drew the car as ~140 separate pieces (a hidden cost on phones; my Stage 1 test allowed up to 200 draw calls, so I missed it). Fixed by merging; the test limit is now 150.
- First try of the bigger world:
  - The grass covered the sea, so the sea looked green.
  - The tyre smoke was so thick it hid the whole screen.
  - The lamp halos were 464 separate sprites (464 extra draws); they are now one.
  - The light pools floated 17 cm above the road.
  - The ring lamps' arms pointed the wrong way.
- The first version of the ring-road shape code was muddled; it was rewritten and checked point by point (closed loop, exact length, travel direction).
- A circular import between the city and the outskirts would have crashed the game at start. A small `world.js` now joins them instead.
- My test hook for the clock copied the hour once instead of linking to it, so a "night" screenshot showed daytime. Fixed.
- The clock showed 07:02 for 07:03 (rounding). Fixed.

**Tests**

- 33 logic tests pass (24 from Stage 1 + 9 new):
  - the clock and fixed modes
  - smooth sky colours and lamps on at dusk
  - ring geometry
  - grip on roads, ring, harbour and grass
  - the car sliding more and slowing on grass
  - the ring barrier holding the car at 150 km/h
  - R everywhere in the world (300+ spots, always clear and on a road)
  - skid and smoke triggers
  - new settings
- 15 browser tests pass (10 from Stage 1 + 5 new):
  - night lights, headlights and stars, off again at noon
  - the clock moving
  - minimap drawn; M map opens, pauses and closes, also from the pause menu
  - skid marks appear and R clears them
  - reset onto the ring and driving away
- The draw-call limit for phones is now under 150 (measured ~100).
- The one-file artifact copy was started and driven with no errors.
- GitHub build: see the entry below once checked.

**Not done / could not be checked**

- Not checked on a real phone: speed there is unmeasured (software 3D here is very slow). Sound is not heard, only started.
- Painted glow, not real light: night street light on the road can't light the car body (hundreds of real lights are too slow on a phone). The headlights are real light.
- Moved to a later stage: hills with real slopes need slope physics in the car model.
- No traffic, weather, scoring or garage yet (later stages).
- The live github.io page can't be opened from this environment; only GitHub's own deploy result can be checked.

**What the user needs to do**

- Play it and try:
  - a night drive (Settings > Time of day > Always night)
  - drifting the ring curves
  - weaving through the harbour containers
- Say how it feels, and which stage you want next: drift scoring and events (Stage 3) or traffic (Stage 4).

## 0.1 — Stage 1: the foundation (city, one car, real physics, two cameras)

**What changed**

- **Game: the car's physics.** The car is driven by its own vehicle model, not a general physics box:
  - Each tyre grips more as it is pushed sideways, then slides past the limit.
  - Weight moves forward when braking and backward when accelerating.
  - Rear-wheel drive: too much gas makes the back step out.
  - The handbrake locks the rear wheels.
  - The engine has a torque curve, with six automatic gears.
  - Air drag and rolling resistance.
  - Steering is calmer at high speed, but you can always countersteer as far as the car slides.
  - A drift assist slows a spin past about 30°. It can be switched off in Settings.
- **Measured handling:**
  - 0–100 km/h in about 6.7 s, top speed about 184 km/h.
  - 100→0 braking in about 37 m.
  - About 0.8 g of grip in corners.
- **Game: the city.** A 472 m downtown grid of 6 × 6 blocks:
  - 4-lane roads with real markings (double yellow lines, dashed lanes, stop lines, zebra crossings), and sidewalks with a curb you feel.
  - 85 buildings in 5 styles (glass towers, offices, brick, modern, concrete), tall in the middle and lower at the edges. They have shop fronts and rooftop machinery.
  - An open drift lot with practice circles.
  - A park with a fountain and benches, and a plaza with a steel sculpture.
  - 420 lamp posts, 160 trees, 100 traffic lights that really cycle, and 15 parked cars.
  - Everything is solid, and a concrete wall surrounds the edge. A skyline in the distance gives depth.
- **Game: the sky and light.** A golden late-afternoon sky with a glowing sun, long shadows that follow you, and sky reflections on paint and glass. Glow and colour grading on Medium/High.
- **Game: the car (Rondo S2).** A detailed two-door coupe made in code:
  - a smooth body with real wheel arches, clear-coat red paint and tinted glass
  - headlights, a tail light bar (brighter when braking, white reverse lights), grille, mirrors, door lines and handles
  - a spoiler, exhausts, a diffuser and number plates
  - tyres, ten-spoke rims, brake discs and red callipers; the front wheels steer and all wheels spin
  - the body dips when braking and leans in corners
- **Game: the cockpit.** A dashboard with working speed and rev gauges, a steering wheel that turns with the wheels, seats, a gear lever and a rear-view mirror. Windscreen pillars are inside.
- **Game: cameras.** Press C (or tap 🎥) to switch views:
  - **Chase:** follows on a soft spring, pulls back at speed and swings round to show the drift angle. It moves closer if a building would block the view, and shakes on crashes.
  - **Cockpit:** at the driver's eyes. The head leans with g-forces and looks into corners.
- **Game: controls.**
  - Keyboard: W/S/A/D or arrows, SPACE handbrake, C camera, R reset onto the nearest lane, ESC pause.
  - Touch buttons for phones.
  - A game controller works too.
- **Game: HUD and sound.**
  - HUD: speed, gear, rev bar, and a DRIFT angle readout while sliding.
  - Engine sound that follows the revs, tyre squeal, wind and crash sounds, all made in code.
- **Web page: menus.** A title screen with the car on show, a pause menu, Settings, and a Controls page with drift tips.
  - Settings: graphics level, camera effects, drift assist, sound, volume, start view. They are saved in the browser.
  - Always landscape on phones, with full screen when allowed; otherwise a "turn your phone sideways" screen.
- **Web page: publishing.**
  - Online at https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/drift-city/ (COLOR PANIC and LOST ISLAND stay where they were).
  - New Claude artifact: https://claude.ai/artifact/Pkvb2U62CaHAGuvDY44bmZ
- **Build/CI:**
  - New GitHub workflow `driftcity.yml` that runs both test sets.
  - `driftcity/tools/single-file.py` makes a one-file copy.
  - The Pages script now also publishes DRIFT CITY.
- **Docs:**
  - `driftcity/README.md`: how it is built, the files, how to run it, controls, limits, and the plan for stages 2–9.
  - A DRIFT CITY section in `CLAUDE.md`.

**Bugs found and fixed while building it**

- The car body was built inside-out, so it looked black and the cockpit showed the outside paint. The safety check that should catch this looked at the underside instead of the roof. Both are fixed.
- The wheel-well liners were turned the wrong way and stuck out through the fenders.
- The tail lights sat hidden inside the body.
- The rear diffuser hung below the bumper.
- The mirrors looked like red balls.
- An early physics version spun out of every handbrake turn and lost speed in slides, so drifts could not be held. Fixed with:
  - countersteer room in the steering
  - grippier rear tyres for normal corners
  - wheelspin that trades side grip for push
  - no gear change mid-slide
  - the drift assist
- Holding S at a stop reversed instantly. It now waits a moment, so braking to a stop does not jump backwards.
- At speed the handbrake barely turned the car. The wheels may now turn further while it is held.
- The whole scene was too dark, and the cockpit was too dark and cramped.
- The windscreen tinted the view from inside; the glass is now clear from inside.
- Changing the graphics used a pop-up box that the artifact page blocks. It now shows a RELOAD NOW button.
- A shadow setting removed in three.js 0.187 printed a warning; the current one is used now.
- My mistake in the first GitHub workflow file: a colon in a step name broke the file, so the first build failed before running. Fixed; the next build passed.

**Tests**

- 24 logic tests pass. They drive the car in numbers: acceleration, top speed, braking, reverse, steering direction, grip in corners, power oversteer, holding a drift for 4 s, ending it, spinning when overdone, wall crashes at 60 and 200 km/h without passing through, posts, curbs, suspension, huge frames, the city plan, reset spots, settings.
- 10 browser tests pass. They drive the real game in a hidden Chrome:
  - it loads with no errors and nothing from the internet, in under 200 draw calls
  - W/S, A/D, the handbrake, the camera switch and pause/resume/reset all work
  - crashing into a building
  - a phone in landscape with touch buttons, where every menu fits
  - settings are saved
  - Medium and High graphics start
- The one-file artifact copy was also started and driven with no errors.
- GitHub build: **passed** (run 51224800666, logic + browser tests, checked).

**Not done / could not be checked**

- Not on a real phone: tested only in software 3D on a server, which is very slow. Real phone speed is not measured yet.
- Not heard: the sound cannot be heard here, only checked that it starts without errors.
- Planned for later stages, on purpose (Stage 1 is the milestone the user set):
  - no traffic or pedestrians yet
  - no day/night or weather
  - one car only
  - no garage, money, events or saving of progress
  - no visible damage
- The car and city are made in code. They are detailed for a browser game but not at the level of a big studio game.

**What the user needs to do**

- Play it (link above, or the artifact) and say how the driving feels:
  - too grippy or too slidey
  - the steering speed
  - the drift assist on or off
- That feedback tunes the physics before Stage 2.
