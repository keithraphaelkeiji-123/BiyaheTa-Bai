# DRIFT CITY changelog (newest first)

## 0.14 — Things to do on every street

**What changed**

- **Game: 9 drift zones** in free roam: street corners, two mountain hairpins, a highway curve and three circles (drift lot, Ferris wheel, summit). Purple arrows on the road show where. Each gives up to three stars and remembers your best. A crash inside loses the zone's points.
- **Game: 6 speed cameras**: cross the yellow line fast, either way, for up to three stars.
- **Game: 20 lucky cats** hidden all over the map. $500 each, and $20,000 more for all of them. A cat shows on the small map when you are close.
- **Game: three daily goals**, new every day (your own date). $1,500 each and a $3,000 bonus for all three, which grows for every day in a row, up to 7 days.
- **Game: near misses in a row** pay more: x2, x3, up to x5, when they come within 6 seconds of each other.
- **Screens:** a new Goals screen (from the title, the pause menu, or a tap on the box at the top right while driving), a score card at the top while you are in a zone, and drift zones and cameras on the map.

**Bugs found and fixed**

- On the full map, coloured dots covered the place names. The names are now on top.
- Found while building this, before release: my first star targets for corners were two to three times too high. A computer driver tried thousands of ways through every corner, and the targets now sit below what the starter car really reached. A camera pole stood inside another object; it was moved.

**Tests**

- 89 logic tests and 43 browser tests pass on this machine. New: every cat can be reached, cameras measure both ways, zone scoring, stars pay once, daily goals and days in a row, broken saves, and the new screens on a phone.
- GitHub build: passed (run 51473493681, all 10 machines).

**Not done or not checked**

- Not tried on a real phone. The sounds were not listened to.
- The computer driver is not a person: some targets may still feel too easy or too hard.
- Daily goals use the date of the phone, so changing the phone's date gives new goals.

## 0.13 — Easier to steer, harder hits

**What changed**

- **Game: smooth steering on phones.** The two arrow buttons are replaced by a thumb slider: touch the left side of the screen and slide. A small slide is a small turn, so you can hold a drift. Settings > Controls also has the old arrows, and tilting the phone.
- **Game: auto gas** (Settings > Controls, off at first): the car accelerates by itself, so you only steer, brake and drift.
- **Game: a first-drive lesson** for new players: gas, turn, slide, bank your points. It pays $1,000 and can be skipped. It shows once.
- **Game: drifts feel better.** The word over your score grows with the drift (DRIFT!, NICE!, GREAT!, AWESOME!, INSANE!, LEGENDARY!), it jumps with a sound when the multiplier goes up, and the view opens a little when you slide or use nitro.
- **Game: crashes feel heavier.** Time slows for a blink in a big crash, and the phone buzzes (can be turned off; iPhones do not let web pages vibrate).
- **Look, Low graphics:** lit windows show small painted rooms with lamps, curtains, shelves, plants and people, instead of flat yellow blocks. Speed streaks at the edges when you go really fast.

**Bugs found and fixed**

- Found while building this, before release: tilt steering would have jumped to the other side when the phone is held upright, and would not have worked on tablets that are sideways by nature. Switching steering quickly could have left tilting on.

**Tests**

- 82 logic tests and 41 browser tests pass on this machine. New: slider, tilt, the lesson, auto gas, and falling back to the slider when tilting is not allowed.
- GitHub build: passed (run 51469767330, all 10 machines).

**Not done or not checked**

- Not tried on a real phone: how the slider and tilting feel, vibration, and speed. Tilting was tested with made-up sensor values.

## 0.12 — The mountain, and a sharp, smooth game on phones

**What changed**

- **Game: a mountain pass** east of the city. Drive through the new gate in the ring road, or fast travel to MOUNTAIN on the map.
  - 1.7 km of two-lane road with hairpins, climbing 118 m through red, orange and gold trees, with guard rails, reflectors and arrow boards.
  - At the summit: a round car park to slide in, a car meet, strings of lanterns, a noodle stall and a big red gate.
- **Game: real slopes.** The car rolls downhill, loses speed going up, and tilts with the road. The camera, shadows, skid marks and sparks follow the hill.
- **Game: three new missions:** Midnight Touge (a downhill race for two), Mountain Climb (time trial) and Downhill Slide (drift). That makes 12 missions and 36 stars.
- **Map:** wider, with the mountain on it.
- **Look:** the mountain is drawn in a colourful, illustrated style, and it runs light: about 200,000 triangles a frame on Low.
- **Computer drivers** brake for bends and hills, and steer into long curves instead of running wide.

- **Phones: sharper and much faster** (the user reported: laggy, "like no graphics")
  - Phones now always start on Low, and Low was rebuilt for them: up to 1.75 times finer than before, smooth edges, cheaper surfaces, painted neon glow, and a road you can see at night.
  - Measured on this machine with a phone-sized screen: about 2.3 times as many frames as the Medium level that many phones got before, with a third more pixels.
  - Fewer drawing jobs per frame, less data sent to the graphics chip, a lighter rev counter, and no blurred glass behind menus.
  - Settings > Graphics > Show FPS now also shows the level, the picture size and the graphics chip.

**Bugs found and fixed**

- My mistake in earlier versions: many phones got Medium, which draws the city several times per frame. The game then ran slowly and made the picture blurrier and blurrier to catch up. Now it keeps the picture sharp if blurring does not help, and never goes below the screen's basic sharpness on phones.
- Low graphics used only a third of a phone screen's real sharpness.
- Found while building this, before release: computer drivers scraped the rails in long bends; sparks and spray would have appeared at city level, far below the car; the road's lines were jagged in the hairpins.

**Tests**

- 79 logic tests and 40 browser tests pass on this machine. New: the shape of the road, slopes, rails, clean drives up and down, and the summit.
- GitHub build: passed (run 51466554987), after one failed try: one test still expected no road where the mountain pass now starts, and one read the camera too early.

**Not done / not checked**

- Not tried on a real phone. How the slopes feel was judged with a computer driver.
- No traffic or people on the mountain yet, and no hills inside the city.

## 0.11 — Crash damage, real engine sounds, working mirrors, photo mode, much lighter to run

**What changed**

- **Game: crash damage**
  - Hard hits dent, crumple and scrape the car where it was hit. Headlights can break. A badly damaged engine smokes and loses up to 30 % of its power.
  - Drive over a green ring with a plus sign (six of them, green dots on the map) to repair for free. Missions and the garage also start you with a new car.
  - Settings > Gameplay > Crash damage: dents and power loss, dents only, or off.
- **Game: sound**
  - Each car has its own engine, worked out from its cylinders: an even four, an uneven flat four, two different sixes and a burbling V8.
  - You hear other cars pass by, on the correct side. Crashes ring like sheet metal, with breaking glass in hard ones.
- **Game: cockpit:** the middle mirror and the door mirrors show the road behind you (Medium and High). The dashboard is easier to see.
- **Game: photo mode** in the pause menu: turn round the car, zoom, change the lens, pick a look, and save the picture.
- **Phones and slow computers:** only things that are near or in view are drawn. On Low, a frame went from about 650,000 triangles to about 210,000; on High from about 3.4 to about 1.7 million.
- **Low graphics:** the headlights now light up the road, and streets are less black at night.

**Bugs found and fixed**

- Older weak spot: every tree, lamp and parked car in the whole city was drawn in every frame, even behind you.
- Older bug: the door mirrors showed flat coloured blobs.
- The photo SAVE button did nothing inside the Claude artifact. Now it asks Claude to save the file.
- Found while building this, before release: engine sounds took 0.2 s to make (now 0.02 s), and the repair sign was so bright that it hid the street.

**Tests**

- 75 logic tests and 39 browser tests pass on this machine. New: damage, repair spots, engine sounds, photo mode, mirrors, and a limit on how much is drawn.
- GitHub build of the game: passed (run 51333897142).
- Build: the browser tests now run on 10 GitHub machines at once instead of 3, and an older run stops when a newer version arrives.

**Not done / not checked**

- Not tried on a real phone or graphics card: the lighter drawing is counted in triangles, not measured in frames per second.
- Nobody has listened to the engines on real speakers: loudness, clean loops and pitch are checked in numbers.
- Traffic and rivals do not show dents. Mirrors are not in Low graphics. The roads are still flat.

## 0.10 — Races, missions with stars, shop, nitro, and a new look for every screen

Built from the user's picture of all the game's screens, together with a bug hunt.

**What changed**

- **Game: real races**
  - Three races against computer rivals: Downtown Grand Prix (2 laps), Highway Sprint and Crosstown Duel. The rivals drive real cars with the same physics as yours. They brake, go round you and can be bumped. They get no secret speed help.
  - On screen: lap, place, time and best lap.
- **Game: missions and career**
  - The events are now nine missions in four groups: Races, Drift, Time Trial, Checkpoints. Each pays up to three stars.
  - Stars raise your rank from Rookie to Legendary Driver. Each new rank pays a bonus, and the top one has a congratulations screen with fireworks.
- **Game: nitro**, a new part with three levels. Hold Shift (or the flame button). Drifting refills it.
- **Game: customize** has tabs: paint, wheels (four designs), body kit (stock, street, race), spoiler, window tint and neon, with RESET.
- **Game: shop** with cars, upgrades and parts. **Map** with fast travel to five places.
- **Game: every screen has a new design** (dark navy, blue and pink, a new racing font), with real in-game pictures: Play, Missions, Settings, Controls, Pause, Results, Map. The title is now at dusk and shows the back of your car.
- **Game: Play screen** lets you choose Sunny, Rainy, Night or Sunset.
- **Game: settings** gained Ultra graphics, Shadows, Camera distance, Camera shake and RESET.
- **Graphics:** richer sky colours by day and at sunset, and thick tyre smoke.
- **Docs and tools:** `tools/make-pics.cjs` takes the menu pictures inside the game.

**Bugs found and fixed**

- The car stuttered on screens faster than 60 Hz (many phones): some frames did not move it at all.
- Tyre smoke was so thin that you could hardly see it.
- On Medium and High the day sky was washed out and grey.
- Traffic drove straight through your car on the title screen.
- Every colour change left old car pictures in memory.
- A controller could pause the game but not un-pause it.
- Escape did nothing after touching a slider or a switch. Space and the arrow keys did not work in menus. Ctrl+R reset the car instead of reloading the page.
- Opening the map over a result left the map stuck.
- The game kept making sound in the background.
- The 60 FPS limit gave less than 60 on some screens. Auto graphics made phones in battery saver blurry for nothing.
- Restarting in the Drift Lot mission could put you outside the zone.
- MAIN MENU at full speed, then PLAY, started you at full speed. R could put you inside another car.
- Car shadows had hard edges in Safari (iPhone).
- Found by the GitHub build: for a moment at the start of a race, the panel showed the wrong place and the nitro bar was missing.
- A time of 59.996 s read "0:60.00". Selling a car and buying it back kept its neon for free.

**Tests**

- 69 logic tests and 34 browser tests pass on this machine. New: races, places and laps, ranks, nitro, every bug above that can be tested in numbers, fast travel, customizing, and the finale.
- GitHub build: passed (run 51327412475), after two failed tries that found the race panel bug above.

**Not done / not checked**

- From the picture: QUIT (a web page may not close itself), a V-Sync switch and a choice of anti-aliasing (the browser decides), the Skyline name (a real brand), a mountain, and an island-shaped map.
- Not tried on a real phone or a real graphics card. How hard the races feel was judged with a computer driver, not a person.
- The roads are still flat, and cars do not dent.

## 0.9.6 — Real cars, real surfaces, real music

**What changed**

- **Game: all five cars rebuilt**
  - They used to share one body shape. Now each has its own: a sleek fastback (Rondo), a small round-eyed coupe (Kaze), a low wedge (Shiro), a boxy GT (Tsurugi) and a long muscle car (Raiden).
  - Each has its own headlights, grille, tail lights, bumpers, badge and wheel design, and they follow the curves of the body.
  - Flames shoot from the exhausts when you change up hard.
- **Game: photo surfaces:** real photos of asphalt, brick, plaster, concrete, paving and grass (Poly Haven, free to use). They add only about 290 KB. If they can't load, the game paints its own instead.
- **Game: music and sound**
  - A radio with three original songs: Lantern Street, Wet Asphalt and Redline. Press N for the next song; the switch and volume are in Settings > Audio.
  - A turbo whistle, and a crackle and sigh when you change gear.
- **Game: new garage showroom** with a ceiling of glowing hexagons, a floor that mirrors the car, tool cabinets and neon.
- **Docs and tools:** credits for the photos (in the game and in `web/assets/textures/LICENSE.txt`), and `tools/make-textures.py` to make them again.

**Bugs found and fixed**

- Older bug: the wet-road mirror switched hidden effects back on in every frame, so effects that should be off were still drawn.
- The visible body of some cars was shorter than the size used for crashes. Now they match.
- Found while building this, before release: a dark triangle in the cockpit window, and music that was too quiet.

**Tests**

- 61 logic tests and 31 browser tests pass on this machine. New: the songs, the five body shapes, the photos (and starting without them), the radio and the flames.
- GitHub build: passed (run 51307968449).

**Not done / not checked**

- Nobody has listened to the music on real speakers yet. I checked its notes and loudness by measurement only.
- Speed on a real phone or graphics card is still not measured.
- Cars don't show dents yet, and the roads are still flat.

## 0.9.5 — The big graphics update

**What changed**

- **Game: shops and windows have insides (Medium and High)**
  - The blank glowing shopfronts are gone. There are eight real shops: café, ramen bar, record shop, shoe shop, arcade, bookshop, mini-market and florist. You can look in and see shelves, goods and people, and the view shifts as you drive past.
  - Every window above is its own little room with its own light, curtains and furniture. No two buildings light up the same way.
  - Low graphics shows the shop insides as flat pictures.
- **Game: streets full of things:** vending machines, café tables, bus shelters with lit posters, flower boxes, bins, hydrants, manhole covers, and strings of paper lanterns over four streets.
- **Game: light and sky**
  - Street lamps near you really light your car, the road and the people (Medium and High).
  - Soft shadows under every car, so they no longer seem to float.
  - Corners and edges are gently shaded (High).
  - Moving clouds by day and night, and a darker, richer night with blue shadows and warm lights.
- **Game: trees** have real leaves instead of lumpy balls. The road surface has finer stone and worn patches.
- **Game: new title screen:** your car sliding across the lantern street at night.
- **Game: smoother on weak devices:** with Auto graphics, the game draws fewer pixels when it runs slowly.
- **Docs:** README file map updated.

**Bugs found and fixed**

- The road could vanish and show grass at certain camera spots (seen in the test renderer). It was made of two giant triangles; now it is many smaller ones.
- Event markers were a thick pink curtain that hid the street. Now they're a low glow.
- Found while building this, before release: all building styles shared one room size, and the slowest devices were skipped by the new smoothness check.

**Tests**

- 59 logic tests and 29 browser tests pass on this machine. New: street furniture stands clear of lamps and trees, lamp light, lanterns, car shadows, room sizes, automatic smoothness.
- GitHub build: passed (run 51297159992).

**Not done / not checked**

- Speed on a real phone or graphics card is still not measured. High graphics does more work than before.
- Low graphics draws about 720,000 triangles, a little more than 0.9 (610,000 to 630,000).
- All surfaces are still painted in code. Free photo textures (Poly Haven, ambientCG) need those websites allowed first.

## 0.9 — Stages 3, 4, 5 and 6: events, traffic and people, tuning, weather

**What changed**

- **Game: events (Stage 3)**
  - Six events: two time trials, two checkpoint rushes and two drift trials. Start them from EVENTS in the menu, or stop on a glowing marker in the city and press E (or tap START).
  - A 3-2-1 countdown, glowing checkpoint gates, an arrow to the next one, and a result screen with a medal and prize money.
  - Your best result and medal in each event are saved. Repeating a medal pays a quarter.
  - The streets are closed to traffic during an event, so every run is fair.
- **Game: traffic and people (Stage 4)**
  - Coupes, sedans, taxis and vans drive the city and the ring road. They keep to their lane, stop at red lights, give way, turn corners, and hoot if you block them.
  - Crashes are real: both cars are pushed and spun by their weight. A car you hit stops with its hazard lights on.
  - Passing another car very closely at speed is a NEAR MISS: extra drift points, or $50.
  - People walk on the sidewalks and carry umbrellas in the rain. They always jump clear: you can't hit them.
  - Settings > Gameplay > Traffic turns the cars off.
- **Game: tuning and economy (Stage 5)**
  - Five parts with three levels each: engine, tyres, brakes, weight and drift kit. They change the real driving numbers, and the garage bars show it.
  - Under-car neon in six colours, and gloss, metal or matte paint.
  - You can sell a car for half of what you paid for it and its parts.
- **Game: weather (Stage 6)**
  - Clear, rain, storm (with lightning and thunder) and fog. It changes by itself, or you can fix one in Settings > Gameplay > Weather.
  - A wet road grips 15% less, and dries in about two minutes after the rain stops.
- **Game: cockpit rebuilt:** dials you can see through the steering wheel, a slimmer wheel, a proper dashboard with air vents and a radio screen.
- **Docs:** README stages, controls, file map and limits brought up to date.

**Bugs found and fixed**

- Hanging neon signs read backwards from behind (CLUB, HOTEL). Fixed: they now have a proper face on each side.
- Headlights on a wet road washed out the picture in a drift. Fixed.
- Found while building this, before release:
  - Traffic could jam for minutes, because cars waiting in the opposite lane were counted as blocking the way.
  - At low frame rates a fast car could sink into another before the crash was noticed.
  - The first traffic cars were far too detailed for phones.

**Tests**

- 58 logic tests pass. A computer driver drives every checkpoint route with the real physics: at least silver in the free car on a dry road, and a medal in the wet.
- Four simulated minutes of traffic, three times over: no overlaps, no red lights run, nobody off the road, no jams.
- 27 browser tests pass on this machine.
- GitHub build: passed (run 51281332061), after two failed tries: the event countdown appeared one frame late (fixed in the game), and the traffic test waited a fixed time that was too short on a slow machine (fixed in the test).

**Not done / not checked**

- Not tried on a real phone, and the frame rate was not measured on a real graphics card. If it stutters, choose Low graphics or turn Traffic off.
- The drift trial medal scores are my estimate; the computer driver can't drift a whole trial. Tell me if they're too easy or too hard.
- Traffic doesn't use the link roads or the harbour. Cars you hit are pushed and spun but don't show dents (Stage 8).
- Roads are still flat: hills need slope physics.

## 0.5 — Lens rain, tyre spray, live car reflections and a faster GitHub check

**What changed**

- **Game: graphics**
  - **Live reflections on the car (High graphics):** a small camera inside the car takes a picture of the street around it, one side per frame. The paint, glass and rims now mirror the real neon signs, lamps and buildings you drive past, instead of a fixed made-up picture.
  - **Rain on the camera lens:** in the rain, in chase view, drops land on the lens, bend the picture like tiny lenses, slide down and dry up. The cockpit view has none, because you are behind the windscreen. This needs Medium or High graphics.
  - **Tyre spray:** on a wet road the tyres throw up a mist of water behind the car. The faster you go or the more you slide, the more spray you get. At night it glows red from the tail lights.
  - **Neon light streaks:** at night, bright neon and lamps throw thin sideways streaks, like a film camera lens.
  - **Colour split at speed:** at high speed the colours split very slightly at the edges of the screen, on top of the speed blur.
- **Build/CI: the GitHub check is much faster**
  - The slow browser tests now run on 3 GitHub machines at the same time, each doing a third of the tests.
  - The tests draw the game at half resolution. They still check the same things, but software 3D draws a quarter of the pixels, so each frame is much quicker.
  - On GitHub the whole check now takes under 4 minutes. Before, the browser tests alone took 8 to 12 minutes, and the 0.4 run was still going after 15.

**Bugs found and fixed**

- The first lens drops were too many, too big and had dark edges, which made the screen look dirty. They are now fewer, smaller and gentler.
- Drawing the reflection pictures would have redrawn the shadows for every small picture (slow). The shadows are now reused for that frame.

**Tests**

- 43 logic tests pass.
- 22 browser tests pass on GitHub (7 + 8 + 7 on the 3 machines). New: fast tyres on a wet road throw spray, the lens gets drops, and on High graphics the car paint uses the live street picture.
- GitHub build: passed (run 51271808301). The GitHub Pages update also succeeded.

**Not done / not checked**

- Live reflections are only on High graphics: they cost one extra small drawing of the city per frame, too much for most phones.
- Seen in the pictures and not fixed yet: hanging neon signs read backwards from behind (CLUB, HOTEL), the headlight streak is too bright in a drift, and the cockpit looks plain.
- No real phone was tested. Speed on High was not measured on a real graphics card; the test machine draws in software.

## 0.4 — Rain, light and atmosphere

**What changed**

- **Game: rain**
  - Rain streaks fall all around you and come at you faster as you drive. There's a soft rain sound.
  - It's on by default; switch it off in Settings > Gameplay > Rain.
- **Game: car lights**
  - Visible headlight beams in the rain at night.
  - A red glow round the tail lights that brightens when you brake.
- **Game: the elevated expressway**
  - A lit motorway on pillars runs across the north of the city and over the ring road, like in the concept picture.
  - It has glowing light strips, lamps underneath, and streams of headlights and tail lights moving along it.
  - It's scenery (not drivable). Its pillars are solid and stand only on grass, never on a road.
- **Game: cockpit**
  - Gloved hands grip the steering wheel and turn with it; the arms follow from the shoulders.
  - The wheel sits a little higher so you can see it.
  - At night a soft dashboard glow lights the cabin.
- **Game: sparks** fly from the car when it hits or scrapes a wall hard.

**Bugs found and fixed**

- A comment placed inside a one-line drawing function broke the car file. Caught by the syntax check before running.
- The headlight beam faded the wrong way (bright far away); it now fades out from the lamp.
- The expressway was only a black shape from the street (its lights were hidden behind its walls). It now has lower walls and outer light strips.
- The cockpit was too dark to see the wheel and hands, and the wheel sat below the view. Both fixed.
- The local test server had stopped after a restart and was started again (test setup only, not a game bug).

**Tests**

- 43 logic tests pass. New: expressway pillars only on grass and clear of the link roads; rain settings.
- 21 browser tests pass. New: rain on by default and the switch turning it off, sparks after a wall hit. GitHub build: passed (run 51270147668, about 17 minutes).

**Not done / could not be checked**

- Not checked on a real phone. Rain adds a little work; switch it off if a phone struggles.
- No sound check: the rain sound wasn't heard, only started.
- Rain doesn't make the roads more slippery yet (that comes with the weather stage).

**What the user needs to do**

- Play it at night in the rain and say what to improve next.

## 0.3.1 — Graphics rebuild: a sharper car and a richer city

**What changed**

- **Game: the car body, rebuilt in code.**
  - Twice as many slices along the car and 14 shape points per slice instead of 12.
  - Real sharp edges (a sill edge, a character line along the doors, a crisp shoulder) while curves stay smooth.
  - Muscular flares over the wheels with a pinched waist, and a bonnet lower than the raised front fenders with a small power dome.
  - A lower roof, and wheels flush with the fenders on bigger rims.
- **Game: car details.**
  - A sculpted front: a framed lower intake, side intakes and a slim upper grille.
  - Slim angled LED headlights wrapping round the corners, with glowing running lights.
  - Bonnet vents, side skirts, panel gaps round the doors, bonnet and boot, and a black window frame.
  - Mirrors sitting on the doors and cleaner wing end plates.
- **Game: glass.** Tinted windows are now solid, dark and glossy from outside (they reflect the neon). From the driver's seat you still see straight out.
- **Game: buildings.**
  - Windows sit back in the walls (light and shade give depth, Medium/High).
  - Balconies with railings on many apartment blocks.
  - Glowing neon outlines along the roof edges and corners of the tall towers.
  - A purple night haze.

**Bugs found and fixed**

- See-through car glass was invisible against the bright street at night, so the car looked like a convertible with no roof. I found it by testing the glass on and off in the browser, and fixed it with solid tinted glass.
- The side mirrors floated outside the narrower waist; they now sit on the doors.
- The parked cars' builder could only read the old body layout; it now reads the new one too.
- The Neon update (0.3) passed its GitHub build (run 51235137586) and its Pages deploy succeeded.

**Tests**

- 41 logic tests pass.
- 20 browser tests pass. GitHub build **passed** (run 51239769046, checked); Pages deploy succeeded.

**Not done / could not be checked**

- It's still a car made in code. It looks much better, but not like a studio 3D model.
- Not checked on a real phone: the balconies and outlines add a little drawing work.

**What the user needs to do**

- Look at the new pictures and play it. Say what still looks worst, and that's what gets fixed next.

## 0.3 — The Neon update (made to look and play like the user's concept picture)

**What changed**

- **Game: the look**
  - The city at night is a neon city: glowing signs over the shops, tall blade signs, big DRIFT CITY billboards on the towers.
  - Cherry trees in pink blossom, a Ferris wheel in the harbour with chasing rainbow lights, and purple night skies.
  - **Wet mirror roads** (Medium/High): the streets really reflect the neon, the lamps, lit windows and your car, with long wet streaks and puddles.
  - Car paint reflects the neon at night.
  - Speed blur at high speed.
- **Game: cars**
  - Five original cars, each with its own handling, price and look:
    | Car | Price |
    |---|---|
    | Rondo S2 | free |
    | Kaze 86 | $35,000 |
    | Shiro RS | $75,000 |
    | Tsurugi R4 | $140,000 |
    | Raiden V8 | $250,000 |
  - Lower, sleeker roofs, wheels flush with the fenders, bigger rims.
  - Big GT wings and twin round tail lights on some cars.
- **Game: drift score and money**
  - Sliding earns points from angle × speed. Linking slides raises the multiplier up to ×5.
  - When the chain ends the points are banked and you earn $1 per 10 points. Crashing loses the chain.
  - The **Drift Challenge**: bank one chain over the target (25,000 first) for a cash prize; the next target is bigger.
- **Game: garage and customize**
  - A showroom with a turntable, ‹ › arrows, pictures of each car, real stat bars, and BUY (only with enough money) or SELECT.
  - CUSTOMIZE: 12 paints, 6 rim colours, GT wing / lip / none.
  - Money, cars, colours, best drift and challenge level are saved in the browser.
- **Web page: new screens**
  - Title screen: brush DRIFT CITY logo; PLAY, GARAGE, CUSTOMIZE, SETTINGS, CREDITS; the slogan "DRIVE. DRIFT. EXPLORE. DOMINATE."
  - HUD: round minimap, money and pause, Drift Challenge panel, yellow "DRIFT! +points ×2" pop-up, round rev gauge with speed and gear.
  - Touch: round arrow buttons, a (!) handbrake and pedal-shaped gas and brake.
  - Tabbed Settings: Graphics (quality, resolution scale, effects, FPS limit, show FPS), Controls, Audio, Gameplay.
  - How to drift, Credits, and Main menu from pause.
- **Docs:** README updated.

**Bugs found and fixed**

- The garage kept a reflection map that gets thrown away when the sky changes; it now always uses the current one.
- The lower roof would have pushed the cockpit pillars and mirror through it; they were lowered.
- Car windows reflected so brightly the car looked roofless; the glass is darker now.
- The first wet-road streaks looked stepped; they are smoother now.
- A test still expected the old default time of day; the default is now night.
- The Stage 2 GitHub build passed (run 51230743443).

**Tests**

- 41 logic tests pass. New ones: every car drives properly and can hold a drift, stats, drift scoring and crashes, a real physics drift earning points, the challenge levels, buying and save repair.
- 20 browser tests pass. New ones: title menu and credits, a real drift banking money that is saved, the garage (buying, the price check, selecting, customizing paint), the main-menu button, wet roads on Medium.
- The one-file artifact copy was started and driven with no errors.
- GitHub build **passed** (run 51235137586, checked).

**Not done / could not be checked**

- Not checked on a real phone: speed there is unmeasured. The wet roads draw the scene a second time, so on a slow phone choose Low (painted streaks) or lower the resolution scale.
- Not done yet:
  - hands on the steering wheel in the cockpit
  - an elevated highway like in the picture
  - rain falling
- Not done on purpose:
  - the car in the picture is a real brand (Nissan Skyline), so the cars here are original designs in that style
  - no QUIT button (a web page can't close itself)
- It won't match the concept picture exactly: that is a painted image, not a game screenshot.

**What the user needs to do**

- Play it on your phone and say:
  - whether it runs smoothly
  - how the wet roads look
  - which car you want to buy first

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
