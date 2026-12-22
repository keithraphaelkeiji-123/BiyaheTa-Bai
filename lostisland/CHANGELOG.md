# LOST ISLAND: changelog

Newest first. Each entry is the full summary of one round of work.

## Version 1.7: garden, cooking pot and first-person hands (December 22, 2026)
**Game: grow your own food**
- New **garden plot kit** (4 wood, 3 fiber, 2 stone; after the axe). PLACE it at your camp.
- **Plant** 2 berries (they grow in about 5 minutes) or 1 coconut (a young palm, about 8 minutes).
- You can watch it grow in stages: a sprout, a young plant, then ripe, with red berries or a palm with coconuts.
- **Water it** with a water flask (the flask comes back empty) or let the **rain** do it: watered crops grow twice as fast for 4 minutes.
- **Harvest** gives more than you planted: 8 berries, or 3 coconuts.
- Crops grow while you sleep too, and they're saved with your game.
- The prompt shows how far along a crop is ("Berries: 45% grown, watered").

**Game: real meals**
- New **cooking pot kit** (4 stone, 2 wood, 1 rope; after the campfire and rope): a clay pot on three sticks over its own small fire.
- It cooks the best meal you have everything for:
  - **Boar and berry stew** (raw boar meat + 3 berries): food +60, water +15, **heals 15**
  - **Fish and coconut stew** (raw fish + coconut + 2 berries): food +50, water +35, heals 10
  - **Coconut crab curry** (crab + coconut): food +42, water +20, heals 8
  - **Island fruit bowl** (coconut + 4 berries): food +22, water +30
- With nothing to cook, it tells you every recipe.
- **2 new island tasks:**
  - **Gardener** (harvest 3 crops): reward, a cooking pot kit
  - **Island chef** (cook 3 meals): reward, 25 coins

**Game: hands in first person**
- Holding a tool in first person, his arm comes up and his hand **grips the tool** in the lower right of the view, as in first-person games:
  - the spear held diagonally, ready to throw
  - the torch upright with its flame in view
  - the axe with its stone head showing
  - the rod angled up
  - the knife and the stick
- Strikes, picking things up, sitting and swimming still play their normal moves. Third person is unchanged.
- HOW TO PLAY mentions the garden and the pot. The title says Version 1.7.

**Bugs found and fixed**
- **The action prompt didn't update while you stood at the same thing.** It only changed when you moved to something else, so "Water the plants" stayed after watering, and the campfire's "Cook fish (2 raw)" count didn't go down. It now refreshes whenever its words change.
- Getting the hands right took several rounds:
  - The first pose showed an open hand waving at you.
  - Then the spear pointed straight away from the camera, so it was invisible.
  - Then the torch was upside down, because that model is built flipped, and the rod floated out of the hand.
  - Each was checked in pictures and fixed. The arm and hand angles were found by a computer search in the real game, not guessed.
- My first cooking-pot logic test expected the wrong answer (it said fish stew couldn't be cooked when it could). I fixed the test.

**Tests**
- Logic tests: 56, up from 54. New: the garden (growing, watering, rain, seeds, harvest, cleaning saves) and the cooking pot (which meal, healing, the tasks).
- Browser tests: 48, up from 45. New:
  - plant, water, ripen, save and harvest
  - cook a fish stew and eat it
  - in first person the hand shows at the lower right with the spear, and the grip resets in third person
- Results: 56 logic tests and 48 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- Only the right hand shows. The left hand stays at his side.
- When striking with the spear or axe in first person, the normal swing plays, not a special first-person strike.
- I couldn't check on a real phone.

**What you need to do**
- Nothing. Craft a garden plot after the axe, and a cooking pot after the campfire and rope.

## Version 1.6.2: crosshair for first person (December 22, 2026)
**Game: a crosshair in first person**
- A small white dot in the middle of the screen shows where you're looking.
- When something you can use is in your sights, it turns into a **gold ring**, and the action prompt appears ("Pick up coconut"). This works for items, plants, trees, crabs, boars, snakes, buildings, places and your lost bag.
- **What you aim at now matters in first person:**
  - Things more than about 34° to the side of where you look can't be used, so you no longer pick up something behind you.
  - Of the things in your sights, the one closest to the middle wins.
  - Right beside or inside a building (like the hut), you don't need to aim exactly.
- **Third person is unchanged:** no crosshair, the nearest thing as before.

**Bugs found and fixed**
- In first person, the game picked up whatever was nearest, even behind your back. The aim rule above fixes it.

**Tests**
- Logic tests: 54, all pass.
- Browser tests: 45, up from 44. The new one checks:
  - In third person there's no crosshair and the nearest item is used whichever way you face.
  - In first person, facing away gives no target and a white dot.
  - Turning toward the stone makes it the target and turns the crosshair gold.
- Results: 54 logic tests and 45 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- If by "cursor" you meant the mouse pointer instead (on a computer it's hidden while you look around), tell me. Press Esc to get the pointer back for the menus.
- I couldn't try it on a real phone.

**What you need to do**
- Nothing. Switch to first person (V or the eye button) to see the crosshair.

## Version 1.6.1: first-person fixes and a bug hunt (December 22, 2026)
**Game: the first-person glitch you found**
- **Looking down showed the inside of his neck.** Only his head was hidden, so the neck stayed right in front of the camera. Now:
  - The neck is hidden too, while the camera stays at eye height.
  - The view leans forward slightly as you look down.
  - Looking straight down, you see your hands, feet, shorts and the tropical shirt, and no neck.

**Bugs found and fixed in the bug hunt** (I played through first person: the hut, the jetty, the chamber, building, the torch at night, passing out, bag and map, switching views fast)
- **His shadow had no head in first person.** An invisible stand-in head now casts the head's shadow.
- **In the chamber under the ruins, the first-person camera was stuck at the ceiling,** about 6 m up. It still tried to stay above the sea, far overhead. It now stays at his eyes underground.
- **After passing out and waking up, he stayed bent and low** (an older bug, in third person too). The "fall down" animation holds its last frame, lying on the ground. The code meant to fade it out skipped animations that had already finished, so the lying pose stayed mixed into his body. He now stands fully upright again.
- **Health at exactly zero could heal back instead of him passing out,** if he was well fed and had no recent injury. In normal play an injury always comes first, so this was unlikely, but it's now impossible: zero health always means passing out.
- **Messages printed on top of the place name.** "Task done: Explorer…" covered "The Heart of the Island". While a place name shows, messages now move below it, and long messages wrap instead of running off the screen. Big messages are a little smaller on phones.

**Build/CI**
- The GitHub build's time limit went from 40 to 55 minutes. The browser tests now take about 32 minutes there.

**Tests**
- Logic tests: 54, up from 53. The new one checks that zero health always means passing out.
- Browser tests: 44, up from 42. New:
  - The first-person test also checks that the neck is hidden and the camera stays at eye height when looking down.
  - Eye height in the chamber, and standing fully upright after passing out.
  - On a phone, messages never cover the place name.
- Results: 54 logic tests and 44 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- There are still no separate first-person arms: you see his real body.
- I couldn't try it on a real phone.

**What you need to do**
- Nothing.

## Version 1.6: first-person view (December 22, 2026)
You asked whether first person would be better. My advice was to add it as a switch and keep third person: in third person you see the castaway and the splash, while first person feels more "you are there". So now you can have both.

**Game: first or third person, any time**
- **Switch** with the **V** key, the new **eye button** at the top right (under the map button; it lights up gold in first person), or Settings → **First-person view**. Your choice is saved.
- **Third person stays the default.**
- **In first person:**
  - The camera sits at his eyes and bobs gently as he walks.
  - His head is hidden so you don't see the inside of it. Look down and you see his chest and legs.
  - He always turns to face where you look, and you can look further up and down than in third person.
  - The tool in his hand shows in view (for example the spear).
  - **Swimming:** your eyes stay just above the waves, so you see the water right in front of your face.
  - **After a big splash, water drops land on the screen** and run down as they fade.
- His head still shows on the title and ending screens, and the camera stays inside the chamber walls underground.
- HOW TO PLAY now lists V and the eye button. The title says Version 1.6.

**Bugs found and fixed while building it**
- His head would have vanished on the title screen if you left the game in first person. It now only hides while you're playing.
- The first eye position was too far in front of his face: looking down showed only sand, as if you were a floating camera. It's now closer, so you see his body.
- **My first GitHub build of 1.6 failed** (41 of 42 browser tests passed). My new test checked that his head shows on the title screen at the very moment the title appeared, before the game had drawn a single frame there. On GitHub's faster computer that was too early. The game itself was fine. The test now waits for the next frame.

**Tests**
- Logic tests: 53, all pass.
- Browser tests: 42, up from 40. The 2 new ones check:
  - V switches to his eyes and back, his head hides, he faces where you look, and the choice is kept after the menu (with his head showing on the title).
  - On a phone, the eye button fits and doesn't cover any touch buttons.
- Results: 53 logic tests and 42 browser tests, all pass on this computer. The GitHub build failed once (see above); after the test fix, it passed (checked: 53 and 42 passed).

**Not done or not checked**
- **No separate first-person arms.** You see his real body, so with empty hands at his sides you won't see your arms when looking straight ahead. Big first-person games draw special arms in front of the camera. I can add that later.
- Motion sickness and comfort on a real phone couldn't be checked here.

**What you need to do**
- Nothing. Press V or tap the eye button to try it.

## Version 1.5: a realistic splash, like in big open-world games (December 22, 2026)
You asked for the splash to look like GTA 5 or 6 when he touches the water. Version 1.4 only had small drops and flat rings. A real splash has several layers, and the game now draws all of them:

**Game: the new splash**
- **The water surface itself moves.** Where he lands, it dips into a crater, springs back, and a swell runs outwards. Fine rings race across the water and catch the sunlight.
- **Churned white foam** on the water where he hit it, breaking up into patches as it fades over a few seconds.
- **A crown of water:** a thin sheet thrown up around him that tears into streaks at the top and falls back.
- **Streaking droplets:** fast drops are drawn stretched along their path, like real drops caught on camera, and vanish when they fall back into the sea.
- **A puff of mist** over the splash.
- The harder he hits the water, the bigger it all is: a run, or a jump from the jetty.
- **The same real ripples now come from:**
  - every step through the shallows (with spray kicked forward)
  - every arm stroke while swimming (with a spray of drops)
  - the wake behind him
  - gentle rings while he treads water
- Footprints and drips from version 1.4 stay.

**Bugs found and fixed**
- **The swim camera collapsed to under a metre from his head** (an older bug). Its "stay above the water" check started too low and pulled it all the way in, which is why swimming always looked like a close-up of his hair. It now stays at its normal distance, so you can see him swim and see the splash.
- While building the splash:
  - my first version was far too big: foam covered half the screen and the water crown was huge
  - from the play camera, the crown looked like a smooth glass dome
  - it is now scaled to real size, torn into streaks, and fades when the camera is inside it

**Tests**
- Logic tests: 53, all pass.
- Browser tests: 40, all pass. The water test now also checks that the splash really moves the water.
- Results: 53 logic tests and 40 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- I could only watch it at about 1 frame per second in the test browser. On a real phone it plays smoothly, at full speed. I couldn't check the speed on a real phone. The water shader does a little more work near a splash.
- Other things don't splash yet: animals, the fishing float, items thrown into the water.

**What you need to do**
- Nothing. Run into the sea or jump off the jetty and watch the splash.

## Version 1.4: water and sand effects (December 22, 2026)
The tropical shirt stays, as you asked.

**Game: real water effects around the castaway** (on every graphics level)
- **Into deep water:** when he runs, walks or jumps in, a big splash of spray flies up, and rings of ripples spread out over the waves. The harder he hits the water (a jump from the jetty or a run), the bigger the splash and the louder the sound.
- **Wading through the shallows:** every step kicks up spray and leaves a ripple, and small ripples circle his legs. Running splashes more. Standing still, gentle rings come and go.
- **Swimming:** ripples trail behind him like a wake, and each arm stroke throws a little splash, left and right in turn. Treading water makes slow rings.
- **Coming out wet:** drops keep falling from him until he dries (about a minute).
- **Footprints in the sand:** left and right prints follow him along the beach. They fade after about 45 seconds, and in the wet sand by the water they're darker and get washed away sooner.
- The ripples sit exactly on the moving waves, because the game now works out the wave height at any spot.

**Bugs found and fixed while building it**
- The first splash particles looked like **big white fuzzy balls**, not water. The drops are now small and more numerous, and the fuzzy foam balls are gone (the ripple rings do that job).
- **Half the footprints could never show:** left feet were made by mirroring the right foot, which turned them upside down so they didn't draw. They're now drawn from both sides, and darker so they show on bright sand.
- The ripple rings looked too perfect, like a target. Their edges now wobble slightly.

**Tests**
- Logic tests: 53, all pass.
- Browser tests: 40, up from 39. The new one walks him off the beach into the sea and checks:
  - footprints appear on the sand
  - a big splash and ripple rings when he reaches deep water
  - ripples keep trailing while he swims
- Results: 53 logic tests and 40 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- I could only watch the effects at about 1 frame per second in the test browser. At a real phone's frame rate they'll look smoother and more frequent. I couldn't check that, or the speed, on a real phone.
- Splashes don't happen yet for other things: animals, the fishing line or thrown items.

**What you need to do**
- Nothing. Run into the sea, jump off the jetty, and walk along the beach to see your footprints.

## Version 1.3: a better-looking castaway (December 21, 2026)
**Game: a new look for the castaway**
- He was rebuilt with the same character tool as before (ara3d, free MakeHuman data), from the same character file, so his body, size and animations stay the same. New:
  - **Stubble.** He has been stranded for days.
  - **A light sun tan**, dark brown eyes and a slightly more defined face.
  - **A colourful tropical-print shirt** (teal with yellow flowers) instead of the plain beige one. It stands out from the sand and the jungle, while the blue-grey shorts stay.
- I also tried a torn, dirty shirt (it looked blotchy) and a short beard (it made the model 30 MB, far too big for phones). Neither was used.

**Game: better light on him**
- **Tree shadows now fall on him.** Before, he stayed fully lit under the trees, which made him look pasted in. (Medium and High.)
- **Clothes** have a soft fabric sheen, and his **eyes** a small wet glint.
- **A thin warm rim of light** outlines him, so he stands out from the background like a game character.
- **Sky reflections** (Medium and High): a small picture of the current sky, refreshed every 12 seconds, gently lights his eyes, hair and clothes.
- **He gets wet:** after swimming or in the rain, his skin, hair and clothes look darker and shinier. They dry in about a minute.
- Low graphics keeps simpler materials, for speed.

**Bugs found and fixed while building it**
- My first try made him **too bright and washed out**: the sky picture lit him a second time, on top of the sky light.
- My second try made his **skin pale and greyish-blue and his eyes look blank white**. I compared every step side by side and removed what didn't clearly look better: skin keeps its original finish, and the eye glint is now small.
- The new model was at first **missing the sitting animation** used when you rest. I spotted it before it went in, and it's included.

**Tests**
- Logic tests: 53, all pass. They check that the new model has its skeleton, every animation the game plays and its licence.
- Browser tests: 39, up from 38. The new one checks:
  - On Medium his materials are upgraded and he gets the sky picture.
  - Swimming makes him fully wet, and on land he starts to dry.
- Results: 53 logic tests and 39 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- **Speed on real phones:** I couldn't measure it here. The new model is about the same size as before (8.4 MB, was 8.0 MB). Sky reflections and shadows on him cost a little extra on Medium and High.
- **His face is still a generated MakeHuman face.** Close up, it can't match the hand-made faces of big studio games.

**What you need to do**
- Nothing. If you prefer the torn shirt, a different shirt colour or a beard, tell me and I'll change it.

## Version 1.2: cinematic graphics (December 21, 2026)
You asked for graphics like Genshin Impact and GTA 6. To be honest: those games were made by huge teams for consoles and gaming PCs, and a browser game that also has to run on phones can't fully match them. What I added is the biggest step in that direction: the "camera stage" that big games use to make a picture look like film.

**Game: the camera stage** (Medium and High graphics)
- The world is now drawn into an HDR picture first (brighter than white is allowed), then finished like a film camera would:
  - **Glow (bloom):** the sun, its glitter on the sea, fires, the torch, fireflies and the blue lights now glow softly.
  - **Sun rays** stream towards you when you look at the sun (High only).
  - **Colour grading that follows the time of day:** brighter tropical colours by day, warm gold light at sunrise and sunset, a cool blue at night.
  - Filmic tone mapping (the same ACES look as before), **soft darker corners**, and on High a **fine film grain** that also hides colour bands in the sky.
  - On High, edges are smoothed 4× inside the camera stage.
- **Settings → "Camera effects"** turns it all off (for slower phones). On by default.
- **Low graphics** is unchanged, so weak phones keep their speed.
- The title says Version 1.2.

**Bugs found and fixed while building it**
- My first colour grading crushed the shadows to pure black: the insides of bushes and the jungle shade at night. The shadows now keep their detail.
- The first version made the morning sun's glare on the sea too strong, washing out the middle of the screen. The rays and glow are now toned down.

**Tests**
- Logic tests: 53, up from 52, all pass. The new one checks the quality levels, the setting and that all five camera steps exist.
- Browser tests: 38, up from 37, all pass. The new one checks:
  - Medium draws through the camera stage, with no errors and a real picture.
  - The Settings switch turns it off and the game still draws.
- Results: 53 logic tests and 38 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- **Speed on real phones:** the camera stage costs extra work on Medium. I couldn't measure it here, because the test browser has no graphics card. If your phone gets slow, turn off "Camera effects" or choose Low.
- On High with "Camera effects" off, edges are not smoothed. The smoothing now lives inside the camera stage.
- Things that would take the look further (better water reflections, detailed ground, character close-ups) are not done.

**What you need to do**
- Try it on your phone. Tell me if it's smooth, and whether you like the look or want it brighter, warmer or less glowy.

## Version 1.1: danger, hunting and difficulty (December 21, 2026)
**Game: dangerous animals**
- **Wild boars** (7) roam the jungle.
  - Come within about 10 m and one grunts and scrapes the ground (your warning), then charges. If it reaches you it slams into you, knocks you back, and then backs off.
  - **Hunting:** hold the fishing spear and press the action button (E, or the hand button on phones) as it comes: "Strike the boar". Two hits and you get **2 raw boar meat and a boar hide**.
  - **A torch** in your hand makes boars back away.
  - Boars come back about 6 minutes later.
- **Snakes** (9) hide in the jungle grass, **only at night**. They are black with yellow bands, like the Philippine mangrove snake.
  - Walk near one and it hisses (your warning). Step right up to it and it bites.
  - A bite hurts and **poisons** you: your health slowly drops for about 25 seconds, and the health bar turns green.
  - A torch makes snakes slither away, and the spear can kill them ("Kill the snake").
- **Sharks:** swim out into deep sea water and after a few seconds a fin appears and circles closer. Stay out there and the shark bites. Get back to the shallows and it leaves.
- **Your camp is safe:** no animal comes within about 14 m of a campfire, shelter or hut. The start beach and the shipwreck have no boars or snakes, so the first minutes are calm.
- Animals don't follow you while you swim, and there are none in the chamber under the ruins.

**Game: hunting rewards**
- **Roast boar:** cook raw boar meat on a campfire. It's now the most filling food in the game (food +45). Raw meat hurts your stomach, like raw fish.
- **Hide vest** (new recipe: 3 boar hide and 2 rope, after the spear). Keep it in your bag and every bite and charge does a third less harm.
- **New island task "Hunter":** hunt 3 wild boars. Reward: 2 roast boar and 2 rope.
- The RESCUED screen now also shows "Wild boars hunted" and your difficulty.

**Game: difficulty (chosen at NEW GAME)**
- **Easy:** hunger and thirst go down at 60% speed. Animals do half the harm and notice you later.
- **Normal:** as before.
- **Hard:** hunger and thirst go down 40% faster. Animals do 50% more harm and notice you sooner.
  - **Pass out and your bag stays where you fell.** Go back and pick it up ("Pick up your lost bag"). It shows on the map.
  - If you were swimming, it washes up by the start beach. If you were underground, it's at the top of the stairs.
  - The tool in your hand is kept.
- The difficulty is saved with each game, and the LOAD GAME list shows it.
- Saved games from before this update play on Normal.
- HOW TO PLAY has a new "Danger" paragraph. The title says Version 1.1.

**Sounds:** a boar's grunt and squeal, a snake's hiss, and a warning sound for the shark.

**Bugs found and fixed while building it**
- The first snakes were too thin to see at night (7 cm wide). They're now thicker and banded black and yellow, so they show up in the torchlight.
- The shark fin was too small to notice. It's now 1.7 times bigger.
- Choosing NEW GAME in a used slot used to delete the old game straight away. Now it is only replaced once you pick a difficulty, so BACK keeps it safe.

**Tests**
- Logic tests: 52, up from 47, all pass. The 5 new ones check:
  - boars: where they live, the grunt-charge-hit order, the torch, the camp and swimming keeping you safe, two spear hits, coming back
  - snakes: only at night, hiss before bite, the torch
  - the shark: circles, bites, leaves, never in the shallows
  - difficulty: needs speed, harm, poison wearing off, the hide vest, the Hunter task
- Browser tests: 2 new ones.
  - Hard: a real boar charge, killing a boar with the spear, a snake bite with poison, the torch, a shark bite, and passing out with the bag left behind and picked up again.
  - Easy: less harm and slower needs. Also cooking boar meat at a campfire, and an old save playing on Normal.
  - The phone test now also checks that the difficulty screen fits. All the older tests now pick a difficulty when they start a new game.
- Results: 52 logic tests and 37 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- Real phones: I couldn't measure speed or try the touch controls against a charging boar here. The test browser runs at about 1 frame per second.
- The other ideas (farming and cooking, Filipino language, game websites, an Android app) aren't started yet.

**What you need to do**
- Nothing. Try Hard if you want a real fight, and tell me if the boars feel too strong or too weak.

## Stage 7: polish, version 1.0 (December 21, 2026)
**Game: menus and saving**
- **Main menu** finished:
  - **CONTINUE** now shows which save it opens (for example "Slot 1 · Day 4 · Build a shelter") and always picks your most recent save.
  - **NEW GAME** lets you choose one of **3 save slots**. Replacing a slot that already has a game asks first. With no saves at all it starts straight away.
  - **LOAD GAME** lists the 3 slots with the day, objective, places found and time played. Empty slots can't be loaded.
  - **HOW TO PLAY**: a one-page guide (controls for computer and phone, staying alive, making and building, exploring). It's also in the pause menu.
  - The title footer now says "Version 1.0 · Saves on this device only".
- Your old save is kept: it becomes slot 1.

**Game: settings**
- New **Touch look speed** slider (for dragging to look on phones and tablets), separate from the mouse.
- "Look sensitivity" is renamed **Mouse look speed**.
- New **Reset to defaults** button (asks first).

**Game: speed (optimisation)**
- Plants (palms, jungle trees, bushes, berries, ferns, grass) are now drawn in 80 m patches. Patches behind you or far away are skipped.
  - Low graphics draws plants up to 150 m, medium 220 m, high 320 m.
  - Measured in the test browser: **about half the triangles** at every quality level. For example, medium went from about 1.66 million to 0.72–1.12 million.
  - The number of draw calls went up a little (one per patch). It's a fair trade on phones, but real phone speed could not be measured here.

**Bugs found and fixed**
- **A damaged save put you in the middle of the island** (inside the mountain). A save with a missing or broken position, or a spot out at sea, now starts you on the beach, keeping your bag and progress.
- **Saving could fail without telling you** (phone storage full or blocked). The game now shows a warning once.
- **Stair moves could leak into the next game.** If you went to the main menu during the half-second fade on the hidden stairway, the move still happened in the next game, and the screen could stay black. Fixed.
- During the work: a first try with 48 m plant patches doubled the draw calls, so 80 m patches are used instead.
- Checked with no problem found:
  - saving in the chamber
  - switching graphics during play
  - resizing the window
  - spamming keys in menus
  - damaged settings
  - wiping storage during play

**Tests**
- Logic tests: 47 (was 46), all pass. The new one checks the 3 save slots (old save = slot 1, the newest save is picked, deleting a slot, slot numbers kept in range) and the touch look speed limits.
- Browser tests: 2 new ones.
  - The slots, CONTINUE, LOAD, HOW TO PLAY and the new settings.
  - The title menu, slots and guide fit an 844×390 phone screen.
  - The old "new game replaces the save" test now goes through the slot choice.
- Results: 47 logic tests and 35 browser tests, all pass on this computer. The GitHub build for this work passed (checked).

**Not done or not checked**
- Real frame rate on phones can't be measured here (the test browser draws 3D in software at about 1 frame per second).
- Saves stay on one device: there is no cloud saving.

**What you need to do**
- Nothing. Play it from the artifact link or the GitHub Pages address.

## Stage 6: progression, the story's ending (December 20, 2026)
**Game: the story has an ending**
- **The blue ring.**
  - At night, carry the blue idol to the end of the lake jetty and hold it up over the glowing ring.
  - The idol blazes, and far away a stone slab grinds aside: a **hidden stairway** opens in the temple floor.
  - By day the water just stays calm.
- **The heart of the island.** The stairway leads deep underground to a stone chamber.
  - Inside are pillars, glowing blue veins in the walls, and a huge crystal floating in a stone ring, pulsing with blue light.
  - Dr. Cruz's last journal page explains everything: the heart sends out the lights, and while it sings, compasses spin, radios die and ships sail past without seeing the island.
  - **Set the idol into the socket:** the humming fades, the heart sleeps, and the blue lights are gone for good.
- **Repairing the radio.** The expedition's broken radio at the old camp needs three parts and 2 rope:
  - an **antenna** stuck in the summit cairn
  - a **battery** in the hidden cave
  - a **valve** in Tomás's backpack, down in the chamber
- **Calling for help.** With the heart asleep, the radio reaches the ship *Bayanihan*. While the heart still sings, you only hear static.
- **The signal fire.** Craft a signal fire kit, PLACE it on a beach (it must stand on sand) and light it. Flames and a tall column of smoke rise.
- **The rescue.** The ship sails in from the south and anchors off the beach. Then comes the **RESCUED** screen with your story in numbers:
  - days on the island, places found, journal pages and tasks done
  - fish and crabs caught, meals cooked, and times you passed out
  - **KEEP PLAYING** continues in free play; MAIN MENU goes back to the title.
- **7 new objectives** lead the way. Saves that reached "Find out what the lights are" continue there.
- If you save down in the chamber, you continue at the top of the stairs.

**Game: island tasks (quests)** (bag → **TASKS** tab)
- 8 side tasks, each with a progress bar and a reward that goes straight into your bag:
  - **Fisher** (5 fish): 3 cooked fish
  - **Crab catcher** (5 crabs): 3 rope
  - **Island cook** (8 meals): 2 water flasks
  - **Home builder** (campfire, shelter or hut, chest, bed): 10 wood, 2 rope
  - **Explorer** (all 6 places): 20 gold coins
  - **Treasure hunter** (5 hidden coin pouches): 50 gold coins
  - **Survivor** (reach day 5): food and water
  - **Master crafter** (torch, spear and hut kit): coins and rope
- **5 coin pouches** are hidden in remote corners of the coast, away from the trails.

**Game: more crafting and base upgrades** (14 recipes now, up from 8)
- **Rope** (3 fiber) unlocks advanced crafting.
- **Torch:** held in your hand, it lights up the night around you with a flickering warm glow.
- **Fishing spear:** spear fish in shallow water, and catch crabs from further away.
- **Signal fire kit:** for the rescue (see above).
- **Hut** (base upgrade): a log cabin with a doorway, a thatched roof, a plank floor and a little table. You can walk in. Resting there is the best way to recover, and you wake up there after passing out.
- **Large chest** (base upgrade): iron-bound, 24 slots.

**Build/CI**
- The GitHub build's time limit went from 25 to 40 minutes (see Tests).

**Bugs found and fixed while building it**
- **Loading a game crashed:** a leftover call to a function that didn't exist (the play-through test caught it).
- **Closing screens crashed:** the TASKS tab was listed as a separate screen. The play-through test caught this too.
- **Camera underground:** when you arrived, it jumped outside the chamber. It now stays inside the walls.
- **The chamber was too dark.** The campfire light now becomes the heart's blue glow underground, so phones don't draw an extra light.
- **The sleeping heart turned pink.** It now fades to a dim grey-blue.
- The title screen now says "Stage 6 preview".

**Tests**
- Logic tests: 46, up from 42, and all pass. The new tests check that:
  - the story chain runs in order
  - the chamber is deep under solid rock, and the ring spot, the radio and the coin pouches are where they should be
  - tasks show progress, finish once, and give real items
  - the hut has a doorway and a closed back wall, the large chest holds 24, and the signal fire must stand on a beach
- Browser tests: 33, up from 31, and all pass. The new ones play the whole ending (ring by day and night, chamber, heart, valve, saving underground, antenna, battery, radio, signal fire, ship, RESCUED, keep playing) and, on a phone, the TASKS tab, the 24-slot chest and the torch.
- **GitHub build:** the first try was **cancelled**. All the tests passed, but the whole run took longer than the build's 25-minute limit, because the ending test waited 45 seconds of game time for the ship in a slow software-3D browser. Fixed:
  - the test now fast-forwards the ship's voyage (a test-only shortcut; the game is unchanged)
  - the build's limit is raised to 40 minutes, since the test list keeps growing
  - after the fix: **passed** (checked on GitHub, about 20 minutes). Updated on GitHub Pages and in the Claude artifact.

**Not done / not checked**
- **The ship and the rowing boat:** you don't actually board the ship. The ending is the RESCUED screen with the ship at anchor, then free play.
- **The hut:** it is a new building to place, not an upgrade of a shelter you already built. Your old shelter stays.
- **Phone speed:** not measured on a real phone.
- **Stage 7 (polish)** is next: a final speed pass and bug hunt.

## Stage 5: immersion (December 20, 2026)
**Game: day and night**
- **The clock:** a whole day lasts **24 real minutes** (one game hour per minute).
  - A new game starts at 8 in the morning.
  - A small clock under the compass shows the time, the day number and the weather.
  - The time is saved.
- **Day:** bright tropical sunlight. **Evening:** an orange-pink sunset with long shadows. **Dawn:** soft pink light.
- **Night (not just a dark filter):**
  - a deep blue sky with twinkling **stars** and a faint Milky Way
  - the **moon** with its own light and shadows, and the water darkening under it
  - **fireflies** in the jungle
  - the campfire glowing much brighter
- **The blue lights from the story now appear, only at night:**
  - a glowing blue ring on the lake (as the cook's note on the jetty says)
  - blue sparks rising over the secret ruins
- **Sleeping in the bed** at night now wakes you at dawn. A daytime nap passes three hours.

**Game: weather**
- **Sunny, cloudy, rain and storms** follow each other in spells of a few hours, blending smoothly over about a minute.
  - Every first morning is sunny.
  - A storm always clears through rain or clouds.
- **Rain:** falling rain all around you, grey skies, mist, and the sound of rain.
- **Storms:** darker skies, lightning flashes that light up the clouds and the island, thunder a few seconds later, strong wind in the trees, and louder surf.
- **Rain fills empty coconut flasks** in your bag, one every 40 seconds of rain.

**Game: wildlife**
- **Crabs** on the beaches.
  - They scuttle sideways and dash away when you come close, then freeze for a moment. That's your chance to grab one.
  - Raw crab upsets your stomach. **Roast it on a campfire** ("Cook crab") for a filling meal.
  - Caught crabs come back after a while.
- **Seagulls** circle over the coast and the shipwreck by day, flapping and gliding, but not in storms.
- **Fish** swim in schools in the lake and in the shallows by the start beach.
- **Butterflies** flutter over the bushes on fine days.
- **Fireflies** glow in the jungle at night.

**Game: sound and music** (all made in code, no audio files)
- **Calm background music,** made up as it plays: soft chords and slow notes in a warm key by day and a darker key at night. It plays quietly under storms.
- **New sounds:**
  - birds in the trees and gulls by the sea by day
  - crickets and frogs at night
  - rain and thunder
  - a crackling campfire when you're near one
  - wind that rises in storms
- **Settings:** a new **Music** slider (it is saved).
- The sound and music now start with your first tap, so the title screen has music too.

**Game: animation**
- **Resting** (R, or by the fire) is now **sitting on the ground** with your knees up. It used to be a squat.
  - It uses a seated motion-capture clip, then lifts the knees and lowers the body onto the ground in code.

**Bugs found and fixed while building it**
- Rain and storms were too bright and white at first. They're now properly grey and dark.
- The jungle at night was too dark to play. The moon and the sky light are now stronger, and fireflies are bigger.
- Crabs could never be caught, because they ran every time you got close. They now freeze after a dash.
- The glowing ring in the lake was hidden under the water surface. It now lies on the surface.
- The title screen still said "Stage 3 preview". It now says "Stage 5 preview".

**Tests**
- Logic tests: 42, up from 39, and all pass. The new tests check that:
  - a day is 24 minutes, the sun is up by day and the moon at night, and the sun rises in the east
  - the weather is the same for everyone, never jumps suddenly, starts sunny, and includes rain and storms
  - crabs live on sand, run away, then freeze, and never walk into deep water
- Browser tests: 31, up from 29, and all pass. The new ones check the clock on screen and in the save, night time, rain filling a flask, catching a crab, and the Music setting.
- GitHub build: passed (checked on GitHub). Updated on GitHub Pages and in the Claude artifact.

**Not done / not checked**
- **Hearing the music and sounds:** the test computer has no speakers. I checked that they run without errors, not how they sound.
- **Phone speed:** not measured on a real phone. Rain and animals add a little work. Graphics: Low draws less rain.
- **Animals:** there are no animals in the jungle besides the birds you hear (no pigs or monkeys). The brief asked for small harmless animals, and crabs, fish, birds and butterflies cover that.

## Full screen on the first tap (December 20, 2026)
**Game**
- When you open the game (the website, the single file or a game site), your **first tap, click or key press** switches it to **full screen**, with no browser bars. This works from the loading screen on.
- On phones it also turns the screen sideways (landscape) where the browser allows it.
- It happens only once. If you leave full screen (Esc, or the browser's own button), the game doesn't force it back on a computer. Settings → FULL SCREEN turns it on again. (On phones, starting or continuing a game asks for full screen again, as before.)
- Why a tap is needed: browsers don't let any page go full screen by itself. It always has to follow a tap or click.

**Bugs found and fixed:** none.

**Tests**
- Logic tests: 39, all pass.
- Browser tests: 29, up from 28, and all pass. The new one checks that the first click goes full screen, and that it is not forced back after you leave it.
- GitHub build: passed (checked on GitHub). Updated on GitHub Pages and in the Claude artifact.

**Not done / not checked**
- **iPhone:** Safari has no full screen for web pages (only for videos), so nothing changes there. The game still asks you to turn the phone sideways.
- **The Claude artifact:** Claude's page may not allow full screen from inside its frame. If so, the tap does nothing there, and nothing breaks. The GitHub Pages link and the single file go full screen.

## Stage 4: world expansion (December 20, 2026)
**Game: new places to explore** (all made in code, on the real terrain)
- **Jungle trails:** worn dirt paths from your beach camp to every place.
  - Trees, bushes and big rocks are cleared off them.
  - Red cloth markers line the jungle trails, and stone cairns mark the way up the mountain.
  - The trails were planned over the real slopes, so they are never too steep to walk.
- **The Abandoned Camp:** a 1974 survey expedition's camp in a jungle clearing.
  - A torn tent and a collapsed tent, a cold fire ring with a cooking pot, and crates.
  - A folding table with a broken radio and a lantern, a knocked-over chair and a washing line.
  - A **supply crate** you can search once: fiber, sticks, wood and a flask.
- **The Old Jetty:** wooden planks you can **really walk on**, out over the lake.
  - A half-sunk rowboat is tied to the end.
  - You can fish and drink from the end of the jetty, and fall off the side into the water.
- **The Summit:** a flat lookout 66 m up the mountain, with a stone cairn and a red flag.
  - The trail climbs round the east side. The very top is a rock spike you can't stand on.
- **The Hidden Cave:** a rock shelter on the mountain's western slope, off the trail, with a bedroll and bottles.
  - **Captain Salcedo's sea chest:** 24 old gold coins, cooked fish and a flask of water.
- **The Secret Ruins:** far to the north, past the lake.
  - A ring of standing stones and a stone temple with pillars and steps.
  - Inside: a mural of three signs, and an altar with a glowing **blue idol**.
  - The temple door is **sealed**. It shows three dark signs: a wave, an eye and a star.
- **Three carved stones:**
  - The wave stands at the camp, the eye at the jetty, the star at the summit.
  - Touching one makes its sign glow blue, and the matching sign on the ruins door lights up.
  - When all three glow, the door **sinks into the ground** with a rumble, and you can walk in.
- **Discovering places:** walking into a place shows a big "DISCOVERED" title, plays a chime, and saves the game.
- **The map** (M key or the new map button):
  - A chart of the island painted from its real heights: sea, beach, jungle, rock, contour lines and the lake.
  - The trails, the shipwreck, places you've found, the carved stones you've touched, your camp, and a red arrow for you.
  - Places not found yet get a hint.
- **Story:** five new journal pages.
  - The expedition leader's diary, the cook's note on the jetty, a note at the summit, Captain Salcedo's last page, and the expedition's final entry at the altar.
  - The **JOURNAL** in the pause menu now turns pages (‹ ›) through every page you've found.
- **7 new objectives:** follow the trail, read the diary, find the jetty, climb the mountain, touch the three stones, open the ruins, and "find out what the lights are" (next update).
  - Saves that reached "Explore the island" continue at the first of these.
- **New treasure items:** old gold coins and the blue stone idol, with their own bag icons.
- **Camera:** inside the temple and the cave, the camera moves in close, so it never ends up inside a wall.

**Bugs found and fixed while building it**
- **The summit trail was too steep at the end.** The highest point is a needle of rock. A new test caught it. The summit is now the flat lookout, and the trail goes round the east side.
- **The berry bush that teaches gathering at the start was cleared by a trail.** The nearest standing bush now takes over.
- **The action hint didn't change between two stones, crates or the door.** At the eye stone it still said "the wave". It now updates. The browser test caught this.
- **Searched crates and chests weren't remembered after loading a game,** so they could be looted again. They are now saved properly. The browser test caught this.
- **Tents showed as flat panels** (my rotation maths was wrong). They're now built directly from their corner points.
- **No old saved game is broken:** every plant keeps its ID, and cleared plants are hidden, not removed.

**Tests**
- Logic tests: 39, up from 35, and all pass. The new tests check that:
  - every trail is walkable and every place is on dry land
  - nothing blocks a trail, and plant IDs stay the same
  - the jetty is walkable out over deep water (the movement code really walks along it)
  - discovering, the three-stone rule and saving all work
- Browser tests: 28, up from 25, and all pass. The new ones play through the old camp, the ruins (locked door, three stones, open door, idol, saved after closing and reopening the game) and, on a phone, the jetty and the map.
- GitHub build: passed (checked on GitHub). Updated on GitHub Pages and in the Claude artifact.

**Not done / not checked**
- **Floors:** the temple and the cave follow the ground. There are no upper floors, stairs or underground tunnels (the island is one height map).
- **The blue lights** in the story are not shown yet. Night time comes in stage 5.
- **Phone speed** with the new places has not been measured on a real phone.

## Better-looking castaway (December 20, 2026)
**Game: the castaway's looks fixed**
- I compared five versions side by side in daylight, then rebuilt him with the best parts:
  - **Shirt:** a clean, short-sleeved tropical shirt with a collar and buttons. It replaces the torn shirt, whose heavy waffle texture looked like a knitted sweater.
  - **Shorts:** plain faded-blue shorts. They replace the cargo shorts, whose side flaps stuck out and whose white lining showed at the hems.
  - **Face:** clean-shaven. The stubble looked like a patch of dirt on the chin and jaw.
  - **Hair:** a natural short cut ("short01") with a soft hairline. It replaces the helmet-like hair with a jagged edge.
- Same body, skeleton and motion-capture animations as before. The file is 7.8 MB.

**Bugs found and fixed**
- All of the above were mistakes in the previous version (December 19): side flaps, white bands at the hems, dirty-looking stubble, helmet hair and the waffle-textured shirt.

**Tests**
- Logic tests: 35, all pass.
- Browser tests: 25, all pass.
- GitHub build: passed (checked on GitHub). Updated on GitHub Pages and in the Claude artifact.

**Not done / not checked**
- Speed on a real phone has still not been measured.
- Sitting by the fire is still a squat (there is no sit-on-the-ground motion-capture clip).

## A realistic 3D castaway (December 19, 2026)
**Game: the castaway is now a real 3D human model**
- **What it is:** a realistic man about 1.74 m tall, made with **Ara 3D Gen**, a free character maker.
  - Body, face, eyes, teeth, hair and clothes come from **MakeHuman** (CC0: free for any use, including selling the game).
  - A full professional skeleton of 69 bones, with every finger.
  - Skin with real textures, a stubbly face, short dark hair, a torn white shirt, khaki shorts and bare feet.
- **Real motion-capture animations**, recorded from real people (CMU Graphics Lab Motion Capture Database), instead of movements worked out in code:
  - standing, walking, running, crouching, jumping and landing
  - swimming (front crawl) and treading water, with the head kept above the water
  - picking things up and drinking, swinging the axe, getting hit, collapsing when passing out, and sleeping in the bed
  - walking and running speeds match the feet to the ground, so the feet don't slide
- **Tools still sit in his right hand** (knife, axe, rod), and the fishing line still comes from the rod tip.
- **Backup:** if the model file can't load, the game uses the castaway built in code, so the game always starts.
- **Credits screen:** names Ara 3D Gen, MakeHuman and the CMU motion capture, as their terms ask.

**Web page / build**
- The model file (`web/assets/castaway.glb`, 7.1 MB) loads with the game. The single-file version and the Claude artifact carry it inside the page, so they are about 10 MB.
- The game's security rule now lets the browser unpack the model's pictures in memory (`blob:`). Nothing comes from the internet.
- `web/assets/CASTAWAY-LICENSE.txt` holds the licences and the exact command and settings used to make the model, so it can be made again.

**Bugs found and fixed while doing this**
- The first version came out as a woman, because the starting preset was female. Fixed: male body, athletic build.
- A big beard made the file 31.6 MB. Switched to stubble, and the file is 7.1 MB.
- He disappeared under the water while swimming, because the swim clip already floats low. The body is now moved so his head stays just above the water.
- The shirt's cloth texture looked bumpy up close. Softened.
- The browser test that blocks internet downloads counted the in-memory pictures as downloads. It now allows `blob:` addresses but still fails on any real outside request.
- For phone speed, the 34 unused face-expression shapes are dropped when the model loads.

**Tests**
- Logic tests: 35, up from 34, and all pass. The new test checks that the model file has its skeleton, every animation the game plays and its licence file.
- Browser tests: 25, all pass with the new castaway.
- GitHub build: passed (checked on GitHub). Updated on GitHub Pages and in the Claude artifact.
- Also checked: the single file opened from disk and the artifact copy in a locked-down frame both show the new castaway, with no errors.

**Not done / not checked**
- **Speed on a real phone has not been measured.** The model has about 47,000 triangles. If it feels slow, choose Graphics: Low.
- **Sitting by the fire** is a crouch (squat), because the motion-capture library has no sitting-on-the-ground clip.
- It's a realistic game character, but not GTA 6: that game uses scanned actors and hand-made film-quality detail.

## Bug hunt (December 18, 2026)
**Game: bugs found and fixed**
- **The game could fail to start in a locked-down page.** Private windows and sandboxed pages, such as the Claude artifact, can refuse access to saved games. The old check for saved games could then throw an error before the title screen. Now the game starts, and simply can't save.
- **"Saved" when nothing was saved.** The pause screen said "Saved on this device", and waking up from the bed said "Game saved", even when saving had failed. Both now tell the truth. The pause screen says the page can't save and that progress is lost when you close it.
- **A stuck building preview after passing out.** If you passed out (hunger, thirst or a fall) while placing a building, the see-through preview stayed on screen after you woke up. Passing out now cancels the preview (the kit stays in your bag), and also cancels a half-done action and resting.

**How the bugs were found**
- I read the game-rules code.
- I played the artifact copy inside a locked-down frame, the way Claude shows it. It starts and plays.
- I ran three "chaos" playtests, two on a computer and one as a phone. Each gave the castaway a full set of materials, kits and tools, then made 160 random moves (keys, buttons, mouse). No crashes, no broken numbers, nobody fell through the ground. One run reloaded the page because it picked a new graphics quality, which reloads on purpose.

**Tests**
- Logic tests: 34, up from 33, and all pass. The new test checks that blocked storage never stops the game, and that saving then reports failure.
- Browser tests: 25, all pass.
- GitHub build: passed (checked on GitHub). Updated on GitHub Pages and in the Claude artifact.

**Not done**
- The castaway's looks. The user is still not happy with them. The next step is a professionally made, free-licensed 3D character model. This session's network blocks the free 3D model websites, so the user has to allow them first.

## The game is now also a Claude artifact (December 18, 2026)
**Web page**
- LOST ISLAND is now playable as a Claude artifact: https://claude.ai/artifact/7uyxMH7dVvqy87BtFYvydd
- It is the same single-file game, with the new castaway.
- From now on, every update also updates this artifact, keeping the same link.

**Build**
- `tools/single-file.py --artifact` makes the artifact copy. Claude's artifact page is already sandboxed and adds its own helper scripts, so this copy leaves out the game's own security rule (which would block those scripts), and adds a short description used for search.
- The normal single file and the GitHub Pages version still have the full security rule.

**Bugs found and fixed:** none.

**Tests:** the game code did not change. 33 logic tests and 25 browser tests passed in the previous round, and the GitHub build passed.

**Not checked:** I could not open the artifact page myself, so I have not seen it running there.

**What the user needs to do:** open the link and check that the game starts. The artifact is private: other people can only open it after you share it from its Share menu.

 a smooth 3D character (December 18, 2026)
**Game: the castaway, rebuilt from scratch**
- **One smooth body instead of separate blocks.**
  - Before, the castaway was made of separate shapes (spheres and tubes) stuck together.
  - Now it is a single smooth 3D surface that bends at the joints, the way characters in 3D games do.
  - Shoulders flow into the arms, the neck flows into the head, and there are muscles on the arms, chest and legs.
- **A real skeleton:** 17 bones (hips, spine, chest, neck, head, and on each side a shoulder, elbow, hand, hip, knee and ankle).
  - Every point of the skin follows up to 4 bones, so elbows and knees bend smoothly instead of showing seams.
- **A real face:**
  - eyes with white, iris, pupil and upper and lower eyelids
  - eyebrows, nose with nostrils, cheeks, lips, ears, jaw and chin, and light stubble
- **Hair:** a separate shell of short dark hair with a slight messy texture.
- **Clothes are part of the body:**
  - a torn white shirt and rolled-up brown shorts, with ragged edges and patches
  - bare arms, legs and feet
- **Skin lighting:** a soft glow at the edges (a cheap trick that looks like light passing through skin), so it no longer looks like plastic.
- **Animations kept and improved:**
  - walk, run, crouch, jump, swim, gather, chop, kneel, hurt, holding tools
  - **sitting** by the fire or on the ground is now a real sit on the ground with knees up (it used to look like sitting on an invisible chair)
- **Detail follows the graphics setting:** low, medium or high (cell size 1.7 cm, 1.45 cm or 1.25 cm). High is about 35,000 triangles for the body plus about 13,000 for the hair.
- **The body is built when the game loads**, with a "Shaping the castaway…" step on the loading bar. It takes about 1.5 s on a PC and longer on a phone. No downloads are needed.

**Bugs found and fixed while building it**
- The neck was long and thin and the shoulders were too low. Fixed by moving the bones and adding shoulder muscles.
- The hands were melting into the hips and stretched like rubber when the arms moved.
  - Cause: the gap between the hand and the hip was smaller than the detail grid.
  - Fixed by building the body with the arms slightly out (an "A-pose") and only letting each part follow its own bones.
- The hands were cut off, because the arms reached outside the building box. Fixed by widening the box.
- The eyes looked "googly". Fixed with smaller eyes set deeper, plus eyelids.
- The nose was too red and the stubble looked muddy. Fixed by toning the colours down.
- The hair looked like a helmet. Fixed with a softer, less shiny texture.

**Tests**
- Logic tests: 33, up from 32, and they pass.
  - New test: every skin point's bone weights add up to 1, it uses at most 4 bones, and the head, hands and feet are where they should be.
- Browser tests: 25, all pass on this computer with the new body.
- GitHub build: passed (checked on GitHub). The new version is live on GitHub Pages.

**Not done / not checked**
- It is **not** GTA 6 quality. GTA 6 uses film-quality scanned actors and huge downloads that a phone browser cannot run. This is a clean, stylised 3D game character that runs on phones.
- Speed on real phones has not been measured, only on a PC and in the test robot. If loading feels slow, set Graphics to Low.

## Stage 3: crafting and your camp (December 18, 2026)
**Game: crafting** (bag → **CRAFT** tab)
- **8 recipes**, as in the brief:
  - **Tools:** stone knife, wooden axe, fishing rod, coconut flask (the water container).
  - **Building kits:** campfire, shelter, storage chest, leaf bed.
- **Each recipe shows:** its icon, description, ingredients with "have/need" counts (missing ones in red), and a crafting time (2–5 s) with a progress bar.
- **Unlocks:**
  - The knife and campfire are open from the start.
  - The knife unlocks the rod, axe and flask.
  - The axe unlocks the shelter and chest.
  - The shelter unlocks the bed.
  - Locked recipes say what to make first.
- **Only bag items are used up**, never the tool in your hand.

**Game: tools in hand** (bag → EQUIP), visible in the castaway's hand
- **Stone knife:** double fiber from ferns, and opens coconuts like a stone.
- **Wooden axe:** chop jungle trees for **wood**, a new material, with an axe swing, wood chips and knocks. Trees can be chopped again after about 6 minutes.
- **Fishing rod:** "Fish here" at the shore or the lake.
  - You cast, and a red float bobs on a fishing line.
  - When it dips, "A bite! PULL NOW", and you have 1.4 s to press.
  - Pulling too early loses the fish, and so does pulling too late.
- **Coconut flask:** empty flasks fill up when you drink at the lake. Drink from the bag anywhere, and you get the empty flask back.

**Game: building your camp**
- **Placing a kit:** PLACE (from the bag) shows a see-through preview ahead of you.
  - **Green** means it fits. **Red** gives the reason: too close to the water, too steep, something in the way, or too close to another building.
  - Rotate with **Q** / ⟳, place with **E** / PLACE, cancel with **Esc** / ✕ (the kit stays in your bag).
- **Campfire:**
  - Flickering flames, embers, and a warm light on the ground.
  - "Cook fish" turns raw fish into **cooked fish** (the best meal: food +32), with steam and sizzling.
  - "Sit by the fire" lets you recover faster.
- **Shelter:** a lean-to with a leaf roof that you can walk into. Resting inside heals and restores energy faster, and you wake up there after passing out.
- **Storage chest:** 12 slots. Tap a stack to move it between the chest and your bag. Its contents are saved.
- **Leaf bed:** sleep to get full energy and +25 health (you get a bit hungrier and thirstier), and the game is saved. You wake up at your bed after passing out.
- **Buildings:** they block walking (except the shelter's opening), are saved, and stand on the lowest point of their footprint so they never float.
- **New food:** raw fish (small, and hurts a little: cook it!) and cooked fish.

**Game: other**
- **New objectives after "Gather supplies":**
  1. make your first tool
  2. build a campfire
  3. catch and cook a fish
  4. build a shelter
  5. "Explore the island" (next update)
  Stage 2 saves continue here.
- **New icons**, all drawn in code: wood, knife, axe, rod, both flasks, raw and cooked fish, and the four kits.
- **New sounds:** crafting, sizzling.
- **Sideways phones:** the CRAFT tab, the building bar and the chest screen all fit an 844 × 390 screen. The ✋ and REST buttons hide while building.

**Bugs found and fixed while building**
- **Recipe names were unreadable** (dark text on dark buttons).
- **The building preview was hidden** behind the castaway. It now appears further ahead.
- **Too strict on slopes:** buildings were refused on gentle 14° slopes, and only half the land allowed a shelter (now about three quarters).
- **Fishing rod:** it pointed straight up with no line. It is now angled forward, with a line from the tip to the float.
- **Axe head** was too small and dark to see.
- **Crafting with the tool in hand:** a recipe could have counted the stick in your hand and then failed half-way. Recipes now only count the bag.
- **Collision for new buildings:** a new building was only registered in one grid cell, so you could clip its edge. Buildings are now registered properly and removed when a new game starts.
- **Found by the first GitHub build:** pressing Q (rotate) and E (place) in the same frame (easy on a slow phone) dropped the E, so nothing was built. Both are handled now.
- **My test mistakes:** a resting test ran long enough for both sides to reach full energy, and my playtest scripts searched too short a distance for fishing water and pointed the camera the wrong way.

**Tests**
- **Logic: 32 passed, 0 failed** (9 new):
  - all 8 recipes and their unlock path
  - crafting uses exact ingredients, refuses when short, never uses the tool in hand, and copes with a full bag
  - chest transfers
  - placement rules (water, cliff, tree trunk, next to your campfire, standing on the lowest point)
  - collisions, including walking into the shelter, and removal
  - save cleaning for buildings and recipes
  - fish and flask food
  - resting by a fire or in a shelter
  - chop-able trees
- **Browser: 25 passed, 0 failed** (7 new):
  - the CRAFT tab, locks and the progress bar
  - placing (refused in water, rotate, build, blocks walking, kept after reload)
  - fishing too early and on the bite, then cooking
  - chopping with and without an axe
  - the chest (kept after reload), the bed, and waking at the bed
  - a stage 2 save continuing
  - crafting and building on a sideways phone
- **GitHub build `79d755c`: passed** (after the fix above). The website and the single file were updated.

**Not done / honest limits**
- **Base building piece by piece** (floors, walls, roofs) and **taking buildings down** are not built yet.
- **Tools don't wear out** and there is no "drop item" button.
- **Firewood:** the fire burns forever. Firewood and nights come with day/night (stage 5).
- **Balance:** the recipe costs and timings are first guesses, not tested by real players.

## Stage 2: survival (December 18, 2026)
**Game: survival needs**
- **Four bars at the top of the screen:**
  - **Health:** goes down only when you get hurt.
  - **Hunger:** empties in about 30 minutes.
  - **Thirst:** empties in about 20 minutes. Running makes you hungrier and thirstier faster.
  - **Energy:** running, fast swimming and jumping use it. Sitting down (**R** / REST) gets it back fastest.
- **Warnings and damage:** a bar that drops below 20 % blinks, and a message warns you at 30 % and 10 %.
  - At zero hunger or thirst, health drops slowly.
  - A long fall hurts, with a red screen flash and an "ouch".
  - Swimming with no energy hurts too.
- **Passing out:** if health reaches zero, you wake up on the start beach with your bag and half-full needs. Nothing is lost.
- **Running when tired:** below 8 energy you can't run, and a message tells you to rest.

**Game: food, water and gathering**
- **Coconuts:** give food and water, but you need a stone in your bag to crack them (a coconut and a stone lie next to the start).
- **Berries:** grow on berry bushes (red berries on about a third of the inland bushes, with one bush right at the start).
- **Fresh water:** at the lake inland, north-west of the beach. Stand at the shore and press E (+25 thirst per drink).
  - **Seawater:** tasting it makes you thirstier, a lesson rather than a trap.
  - **Compass:** a new compass at the top shows N/E/S/W and marks the lake while that is your objective. An arrow shows which way to turn when it is behind you.
- **Gathering** (each with particles, sound and an animation):
  - leaves from bushes (the bush shrinks)
  - berries and leaves from berry bushes (the berries disappear)
  - plant fiber from ferns (kneeling down)
  - long sticks under jungle trees
  - coconuts knocked down from palms, with a stick in your hand
- **Regrowing:** everything gathered grows back after 4–10 minutes of play, so the island never runs out.

**Game: the bag (inventory)**
- **Slots:** 20, with icons drawn in code, item names and descriptions.
- **Stacks:** with counts (stones 20, berries 30, leaves and fiber 40…).
- **IN HAND equipment slot:** for tools (the long stick).
- **EAT / CRACK & EAT and EQUIP / PUT AWAY buttons**, plus your four needs inside the bag.
- **Drag and drop** to move or merge stacks, or to put a tool in your hand. It works with a mouse and with touch.
- **Opening it:** **I** or **Tab** on a computer, the 🎒 button on phones (it shows how many things you carry). The game pauses while it is open.
- **Full bag:** a "Your bag is full" message, and nothing is lost.

**Game: other**
- **New castaway poses:** sitting to rest, kneeling to drink or gather, flinching when hurt.
- **New objectives after the shipwreck:** find something to eat, then find fresh water, then gather supplies (5 leaves, 3 fiber, 2 sticks).
- **New sounds** (made in code): rustling leaves, cracking a coconut, eating, gulping water, knocking on a palm, getting hurt, warning beeps.
- **Stage 1 saves keep working:** the found-items counter goes into the bag, and the objective and picked items are kept.
- **Phones sideways:** the bars, compass, bag button, new REST button and the whole bag screen fit an 844 × 390 screen.

**Bugs found and fixed while building**
- **Compass marker** disappeared when the lake was behind you (found by a test). It now shows an arrow towards the lake.
- **That arrow** was first placed in the faded edge of the compass, where it was invisible.
- **Random sequence:** placing the new berry bushes and sticks would have shifted every coconut and stone, breaking stage 1 saves. They now use their own random sequence, and the old items did not move (checked).
- **Leftovers I wrote:** an unused helper in the bag code and the old found-items counter were removed.
- **Found by the first GitHub build (slower machine):**
  - *Journal page:* reading it did not complete "Search the shipwreck" or show the JOURNAL button straight away; both waited for your next action or screen refresh. Fixed, and a test now checks it.
  - *"Resting…" label:* it appeared only at the next screen refresh. It now shows at once.
  - *My test mistake:* one test checked the compass before the next frame was drawn.

**Tests**
- **Logic: 23 passed, 0 failed** (10 new):
  - item definitions
  - bag stacking, full bag, moves, merges, equip rules, bad saved items refused
  - need rates and running
  - energy and resting
  - falls, starving, passing out, healing
  - eating, drinking, single warnings
  - gathering places near the start
  - save cleaning and stage 1 saves
  - the lake really lies north-west
- **Browser: 18 passed, 0 failed** (8 new):
  - the HUD and needs going down
  - eating, including the stone rule
  - drinking at the lake, and seawater
  - berries, fiber, and a palm with and without a stick, using real mouse drag-and-drop
  - regrowing, resting, passing out
  - a stage 1 save continuing
  - the bag on a sideways phone
- **GitHub build `7c162a4`: passed** (after the fixes above). The website and the single file were updated.

**Not done / honest limits**
- **Uses for materials:** sticks, stones, leaves, fiber and driftwood are only used for objectives and coconuts until crafting (stage 3).
- **Equipment:** only one slot (IN HAND), because the only tool so far is the long stick.
- **No dropping items:** there is no "drop" button yet. A full bag simply refuses new items.
- **Balance:** the numbers are first guesses, not tested by real players.

## Always landscape (December 18, 2026)
**What changed**
- **Game (phones and tablets):** Lost Island is now always played sideways.
  - **Android Chrome:** pressing NEW GAME, CONTINUE or RESUME switches to full screen and locks the screen sideways.
  - **Where locking isn't allowed** (iPhone, in-app viewers): holding the phone upright shows a "TURN YOUR PHONE SIDEWAYS" screen with a turning-phone animation, and a running game pauses.
- **Layout for short, wide screens (phones sideways):**
  - the title menu uses two columns
  - the objective box, labels, hints and touch buttons are smaller and placed so nothing overlaps
- **Computers:** unchanged, and they never see the rotate screen.
- **Docs:** README section "Screen orientation". `CLAUDE.md` notes that every new screen must work sideways.

**Bugs found and fixed:** a leftover CSS rule I wrote while making the layout (it did nothing) was removed.

**Tests**
- Logic: **13 passed, 0 failed.**
- Browser: **10 passed, 0 failed.** The phone test now plays sideways (844 × 390): the title fits on screen, the joystick walks and the ✋ button picks up. A new test checks that the rotate screen appears on a phone held upright and never on a computer.
- GitHub build `d483f4b`: **passed**. Website updated (GitHub Pages build `fe6b35f` passed), and the single file was rebuilt and sent.

**Not checked:** the real full-screen lock on an actual phone. Test browsers cannot rotate a real screen, so only the rotate screen and the layout were tested.

**What you need to do:** open the game on your phone and turn it sideways.

## Single-file version (December 18, 2026)
- **What changed:**
  - New `lostisland/tools/single-file.py` packs the whole game and the 3D engine into one HTML file (about 670 KB) that opens straight from the phone or PC, with no website needed.
  - The file was sent in chat.
- **Checked:** opened from a plain file in a test browser. It reaches the title, starts a new game, shows no errors and makes no internet requests.
- **Tests:** no game code changed (13 logic and 9 browser tests passed last run).
- **Not checked:** how the file opens inside the Claude app on your phone. Some file viewers cannot run 3D games, in which case open it in Chrome or use the website link.

## Stage 1 published (December 18, 2026)
- **What changed (web page):**
  - Lost Island is online at `https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/lost-island/` (GitHub Pages, published with `lostisland/tools/publish-pages.sh`).
  - COLOR PANIC stays at the site root, unchanged.
- **Checked:** GitHub's site build `96c3a05` passed, and the branch holds both games.
- **Not checked:** the address could not be opened from this session (github.io is blocked here).
- **What you need to do:** open the link on a phone or PC and play.

## Stage 1: playable foundation (December 18, 2026)
**Technology**
- **three.js 0.187** (a free 3D engine for browsers). One link runs on phones, PCs and game websites.
- **Bundled engine:** three.js is bundled with the game (about 770 KB), so the game works offline and never contacts other servers. A security policy enforces that.
- **No build step:** plain JavaScript modules, split into small files by job (see README).

**Game: the island**
- **The island:** 512 × 512 m, the same for every player (seeded), with deep sea at the edges.
- **Landscape:**
  - a wide sandy south beach with a shallow lagoon
  - grassy hills and jungle
  - a 65 m rocky mountain in the north-east
  - a freshwater lake basin in the west (with water; its content comes in stage 4)
- **Ground:** sand, grass, rock and dirt blend per pixel. Sand looks wet and darker at the waterline, and rock follows cliffs without stretching.
- **Ocean:** rolling waves, small ripples, sky reflections, sun glitter, clear turquoise shallows where the sand shows through, and white foam lines rolling onto the beach.
- **Sky:** blue gradient, sun glow, drifting clouds, fog towards the horizon, and sunlight with soft shadows.
- **Plants and things on the ground:**
  - about 300 palms (3 shapes, curved trunks, drooping fronds, coconuts)
  - about 500 jungle trees
  - about 1,000 bushes and ferns
  - up to 17,000 grass tufts, swaying in the wind
  - rocks with moss, pebbles and shells
- **The shipwreck:** a broken hull on its side, ribs showing through missing planks, a fallen mast with a torn sail, crates and a barrel.

**Game: the castaway**
- **Body:** a jointed body (shirt, shorts, hair, face) animated in code: idle breathing, walk, run, crouch, jump, fall, landing, front-crawl swimming, and reaching down to pick things up.
- **Movement:** smooth acceleration and turning, running, crouching, jumping with gravity, cliffs that cannot be climbed, bumping into trees, rocks and the wreck, swimming at the surface in deep water, and a sea current at the edge of the world.
- **Camera:** third person, smooth, never goes into the ground or water. Mouse-wheel zoom and a camera distance setting.

**Game: playing**
- **Picking things up:** coconuts, stones and driftwood ("E" / ✋ button). There's a counter at the top right; it becomes the real inventory in stage 2.
- **Story:** the first story clue, a torn page of the captain's log at the wreck, opens in a paper-style reader and stays readable from the pause menu.
- **Guided start:** objectives take new players from "Look around" to "Gather 3 things" to "Search the shipwreck".
- **Sound (all made in code):** ocean surf that is louder at the coast, wind that is stronger up high, birds, footsteps that sound different on sand, grass, dirt and rock, splashes, swim strokes, jump and landing, pick-up chimes and menu clicks.

**Menus and settings**
- **Title screen:** a slow camera flight over the beach and wreck, with CONTINUE (only when a save exists), NEW GAME (asks before replacing a save), SETTINGS and CREDITS.
- **Pause menu:** RESUME, JOURNAL, SETTINGS, SAVE GAME, MAIN MENU.
- **Settings:** graphics quality (Auto/Low/Medium/High; changing it saves and reloads), camera sensitivity, camera distance, invert look, volume, FPS counter, control hints, full screen.
- **Saving:** on this device only. Autosaves every 20 s, on pause and when the tab is hidden. A damaged save is cleaned, never trusted.
- **Phones:** a joystick on the left, looking around on the right, and buttons for jump, run, crouch and pick up.

**Bugs found and fixed while building**
- **Swimming:** the castaway floated completely under water, so the camera saw only blue. They now swim at the surface.
- **Sideways movement** was reversed (left and right swapped).
- **Fallen coconuts** could land in the sea, where they could not be picked up. They now land only on dry ground (found by a test).
- **Leaves** looked almost black from above. Both sides of a leaf are now lit, like thin real leaves.
- **Character:** gaps showed at the knees, and the arms hung stiffly.
- **Shipwreck:** too deep in the sand, so it read as bare ribs. It now sits higher with fewer missing planks.
- **Colours:** grass tufts were too dark, and the sky was too grey.
- **Engine updates:** two outdated engine features (a soft-shadow type and the old clock) were replaced with their current versions.
- **Phone layout:** the "Pick up" label covered the character's legs, and the controls hint ran under the RUN button.
- **My own test mistakes:** a cliff test looked for a steeper slope than the island has, and a test name described the wrong behaviour.
- **First GitHub build failed (6 of 9 browser tests), fixed:**
  - *Timing race:* a test read the "pick up" label one frame too early. A stone lies right next to the start point, so the label still said "Pick up stone". The tests now wait until the game itself offers the intended item.
  - *Leftover windows:* after a failed test, its browser window was never closed. It kept drawing 3D in the background and starved every later test on GitHub's small machine. Windows now always close, and time limits are longer.
  - *Second build:* the swimming test checked after 2 seconds, but GitHub's machine draws only a frame or two per second, so the swimmer was still rising. The test now waits until the swimmer reaches the surface.

**Tests**
- **Logic: 13 passed, 0 failed:**
  - same island every time
  - beach, mountain and lake exist
  - the ground matches the drawn mesh
  - the start point and every item can be reached (including next to the wreck)
  - walking, running, strafing, trees blocking, jumping and landing, crouching
  - swimming and returning to the beach
  - cliffs that cannot be climbed, the sea current
  - collision grid, settings and save cleaning, quality levels, objectives
- **Browser: 9 passed, 0 failed:**
  - the title loads with no errors and **nothing is fetched from the internet**
  - new game and keyboard walking
  - picking up 3 items and the objective progress
  - the journal page and reader
  - pause, save, reload and CONTINUE, NEW GAME after playing
  - a damaged save
  - swimming
  - settings kept and the quality restart prompt
  - the phone layout with joystick and ✋ button
- **GitHub build `5e646ae`: passed** (logic + browser tests), after two fixes to the tests described above.

**Not done / honest limits**
- **Stages 2–7** are not built yet (survival needs, inventory, crafting, building, the other areas' content, day/night, weather, wildlife, music, quests).
- **Character model:** made in code, not a professionally modelled character.
- **Speed:** not measured on a real phone or PC. The test computer has no graphics card and runs at about 1 frame per second. On the High level a frame is about 1.8 million triangles, which is fine for PCs; phones get Low/Medium automatically.
