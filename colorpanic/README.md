# COLOR PANIC

A portrait, single-player color-reaction arcade game for Android. Read the instruction, tap the right tile before the bar runs out, and survive as new rules unlock.

**Version 2.0** adds Endless, 60-Second Rush, Mystery and Challenge Code modes, boss rounds, power-ups, player levels and XP, 20 achievements, weekly challenges, the Trophy Room (achievements, records, collection), run recaps, a ghost of your best run, five unlockable worlds with living backgrounds, and a performance pass. Everything works offline.

**Status:** the game is complete and playable in a browser and as an Android app built by GitHub Actions. It has **not** been published on Google Play (that needs your developer account; see `store/RELEASE.md`).

---

## Play it right now (no install)
1. Open `colorpanic/web/index.html` in Chrome, Edge or Firefox (double-click it).
2. Use your mouse as your finger. `Esc` works like the Android back button.

For a phone-like view: press F12 in Chrome, then click the phone icon (device toolbar).

## Get the Android app
Push to GitHub, then go to **Actions → COLOR PANIC → newest run → Artifacts**:
- `color-panic-test-apk` → install `app-debug.apk` on your phone.
- `color-panic-playstore-aab` → the file for Google Play (signed once you add the secrets; see `store/RELEASE.md`).

## Run the tests
Logic tests need only Node.js 18+:
```
cd colorpanic
node tests/logic.test.js
```
Browser tests play the real game in a hidden Chrome:
```
cd colorpanic
npm ci
npx playwright install chromium
node tests/e2e.test.js
```
GitHub Actions runs both on every push (job `test`).

---

## Where every file belongs
```
.github/workflows/colorpanic.yml     cloud build: tests + APK + AAB
colorpanic/
  README.md                          this file
  package.json, package-lock.json    test / tool commands (only Playwright as a dev tool, exact locked version)
  SECURITY.md                        every security protection and why
  CHANGELOG.md                       summary of every update, newest first
  docs/ARCHITECTURE.md               Phase 1: engine comparison, decision, structure
  docs/LEADERBOARD.md                local records now, how to add online rankings later
  web/                               THE GAME (copied into the Android app as assets)
    index.html                       all screens and panels (markup only)
    css/style.css                    dark neon look, tile styles, themes, animations, responsive layout
    js/config.js                     colors + symbols, mechanics and unlock points, tuning numbers
    js/rng.js                        seeded random numbers (daily challenge)
    js/difficulty.js                 round -> tile count, palette, timer, which mechanic
    js/challenge.js                  builds a fair challenge, decides if a tap is correct, instruction text
    js/scoring.js                    points, speed bonus, streak multiplier
    js/storage.js                    the only file that saves (localStorage, versioned, crash-safe)
    js/stats.js                      statistics
    js/daily.js                      daily challenge (local date, same for everyone)
    js/cosmetics.js                  worlds, tiles, effects, sound packs + unlock rules
    js/progress.js                   "next unlock" progress and "so close" messages for game over
    js/missions.js                   goal engine: 3 daily missions + 3 weekly challenges
    js/codes.js                      challenge codes: create, check, read, same 25 challenges, compare scores
    js/powerups.js                   Time Freeze, Second Chance, Hint: limits and the hint rule
    js/levels.js                     XP and player levels
    js/records.js                    personal records (local leaderboard), leaderboard front door, ghosts
    js/achievements.js               20 achievements in 3 tiers
    js/features.js                   feature pacing for new players (what opens when)
    js/i18n.js                       Filipino and Cebuano translations + page translator
    js/audio.js                      synthesized sound effects, 3 sound packs, music loop, vibration
    js/fx.js                         world backgrounds that react to play, particles, automatic quality
    js/share.js                      draws the 1080x1350 score picture and shares it
    js/backup.js                     backup codes: progress as a code, "Email it to me", restore (no account, no server)
    js/ui.js                         screens and every panel (modes, codes, power-ups, worlds, trophy room, recap, ...)
    js/game.js                       the run in every mode: countdown, reveal, timer, taps, power-ups, lives, game over
    js/main.js                       start-up, settings/cosmetics apply, Android hooks
  tests/logic.test.js                41 Node tests for the rules
  tests/e2e.test.js                  51 browser tests (Playwright, served from a local test server)
  android/                           Android Studio / Gradle project (WebView shell)
    app/build.gradle                 package name, versions, signing from secrets
    app/src/main/AndroidManifest.xml portrait, no internet permission
    app/src/main/java/com/colorpanic/game/MainActivity.java   full-screen WebView + pause/back hooks + share sheet
    app/src/main/res/xml/file_paths.xml  where the shared score picture is stored (app cache)
    app/src/main/res/                icons, splash screen, app name
  tools/make-icons.js                draws icons, splash logo, Play icon, feature graphic
  tools/store-screenshots.js         takes the 6 Play Store screenshots from the real game
  tools/bundle.js                    packs the whole game into ONE html file (dist/color-panic-single-file.html)
  tools/build-web.js                 builds the installable, offline web version into /docs (GitHub Pages)
  web/icons/                         home-screen icons for the web version
  store/PUBLISH-WEB.md               how to publish the web version (GitHub Pages or itch.io)
../docs/                             the built web version that is copied to the gh-pages branch for GitHub Pages (do not edit by hand)
  store/LISTING.md                   Play Store texts, category, rating and data-safety answers
  store/privacy-policy.html          privacy policy page to host
  store/RELEASE.md                   step-by-step release instructions
  store/MONETIZATION.md              monetization design (not implemented)
  store/graphics/                    512 icon, 1024x500 feature graphic, 6 screenshots
```

To change the difficulty, edit only `CP.TUNE` and `CP.MECHANICS` in `web/js/config.js`, then run the logic tests.

---

## Phase reports

### Phase 1: technology and architecture ✅
- **Completed:** compared Unity, Godot and native Android; chose **HTML5 + Android WebView shell** (see `docs/ARCHITECTURE.md`). Defined the folder structure and one-job-per-file modules.
- **Remaining:** none.

### Phase 2: core gameplay ✅
- **Completed:** board of tiles, instruction, timer bar, score, pause button. A correct tap gives points, a tile flash, particles, sound and vibration, then the next challenge. A wrong tap or timeout ends the run: the screen shakes, the correct tile is outlined, then the game-over panel shows the final score with RETRY.
- **Remaining:** none.

### Phase 3: difficulty and special mechanics ✅
- **Completed:** the timer shrinks from 3.6 s to 1.35 s; tiles grow 4 → 6 → 9 → 12; the palette grows from 4 to 8 colors. Rules unlock in order: MATCH (5 correct), REVERSE (10), FAKE INK (16), DOUBLE (21), SWITCH (26), MOVING (31), MEMORY (37). Distraction flashes start at 45. A new rule gets a "NEW RULE" card with the timer stopped, and appears more often for its first few rounds. The same special rule never comes 3 times in a row. A fairness check guarantees every challenge has a valid answer (tested on 5,000 generated challenges).
- **Remaining:** none.

### Phase 4: screens and visual design ✅
- **Completed:** splash, main menu (animated logo, big PLAY, best score, DAILY, STYLE, statistics and settings buttons, animated background), gameplay HUD, pause, game over, settings, statistics, style, daily, how-to-play, reset confirmation. Dark neon look with rounded glowing tiles. Fits 320×568 phones up to tablets and desktop (tested).
- **Remaining:** none.

### Phase 5: scoring, statistics, unlocks, daily challenge ✅
- **Completed:** points = (10 + up to 10 speed bonus + rule bonus) × streak multiplier (+0.5× every 5 in a row, max ×4). Statistics: games, best score, average, total correct, best streak, best daily, daily stars, time played. 17 cosmetic items (5 backgrounds, 5 tile styles, 4 effects, 3 sound packs) unlock from statistics and are announced on the game-over screen. Daily challenge: 20 fixed challenges per local date (the same for everyone), today's best, a ★ star once per day for 12 correct, a "new today" dot on the menu.
- **Remaining:** none.

### Phase 6: sound, settings, accessibility ✅
- **Completed:** synthesized sounds (correct notes rise with the streak, wrong, button, countdown, game over, new rule, switch alert, shuffle, unlock, new best), a background music loop that speeds up late in a run, sound effects volume, music on/off plus volume, vibration on/off, colorblind symbols (a unique shape for every color, on tiles and in the instruction), reduced motion (still background, no shaking), large bold text, and a "TAP THE WORD" hint on fake-ink rounds.
- **Remaining:** none.

### Phase 7: testing and debugging ✅
- **Completed:** 16 logic tests and 17 browser tests, all passing. They cover: correct tap, wrong tap, timeout, pause/resume (timer frozen, board hidden), restart, quit, score/streak, best score after reload, daily date change at local midnight, one star per day, settings persistence, symbols visible, locked styles, reset progress, Android back/pause hooks, every mechanic in one long run, and 5 screen sizes with 4/6/9/12 tiles.
- **Bugs found and fixed:** the board was readable during the resume countdown, giving free thinking time (now blurred). The test harness overwrote the save on reload (test-only bug, fixed).
- **Remaining:** testing on a real Android phone (needs you; see the checklist below).

### Phase 8: Android and Google Play preparation ✅ (publishing itself is yours)
- **Completed:** Android project (package `com.colorpanic.game`, portrait, full screen, offline, no internet permission, back button, pause when the app goes to the background, recovers if the WebView crashes). Adaptive icon, Android 12+ splash and older-Android splash. Cloud build of APK + AAB with optional signing. Store texts, privacy policy, data-safety answers, 512 icon, feature graphic, 6 screenshots, release guide, monetization plan.
- **Remaining (your steps):** pay the $25 Play Console fee, create the upload key and GitHub secrets, host the privacy policy, run the 14-day closed test with 12 testers, then submit.

---

### Update 1.1: replay value ✅
- **Next unlock on game over:** a progress bar toward the closest locked style ("Synthwave · Score 300 in one run (60 to go)"), plus "So close! Only 23 points from your best." when a run nearly beat the best.
- **Daily missions:** 3 goals per day (e.g. "Reach a streak of 10 in one run", "Solve 3 REVERSE rounds"), the same for everyone on a date but scaled to your records. Each gives a mission star ★. Two new styles unlock from mission stars: the **Sunset** background (6 ★) and **Candy** tiles (15 ★).
- **Daily streak calendar:** the daily panel shows this week with ✓ on days you played, and your streak ("3 day streak 🔥"). Missing today doesn't break it until the day is over.
- **Practice mode:** "Practice a rule" under PLAY. Train any of the 8 rules with 40% more time. Mistakes show the answer and continue, and nothing is recorded.
- **Tutorial:** the first launch starts 3 guided rounds with no timer (tap a color, NOT a color, fake ink) instead of a text list. You can replay it from Settings → TUTORIAL.
- **Share:** a 1080×1350 score picture. The Android app uses the phone's share sheet; browsers use Web Share, or show the picture to long-press.
- **Bugs fixed:** a wrong tile's shake animation made it jump to the top-left corner for 0.4 s (it now shakes in place); the board no longer shifts when a practice hint appears. Both have regression tests.

### Update 1.2: security and updates ✅
- **Android:** the game is now served from a secure in-app https address (WebViewAssetLoader) with file access off. Only the game page may load, the share bridge checks its input, unencrypted traffic is refused, backups contain only game progress, and the release build is shrunk by R8.
- **Game page:** a Content-Security-Policy blocks injected scripts and all network access; saved data is cleaned on load and escaped before display.
- **Build:** least-privilege token, actions pinned to exact commits, Gradle wrapper check, locked and audited test tools, the signing key deleted after each build, and Dependabot for future updates.
- **Updated:** GitHub Actions (checkout 7, setup-node 7, setup-java 6, upload-artifact 7), Node 24 in CI, Playwright 1.66.0, Gradle 8.14.9, androidx.core 1.16.0; added androidx.webkit 1.13.0.
- **Tests:** 2 new security tests (blocked injection and network; a tampered save). Details are in `SECURITY.md`.

### Update 1.3: tutorial on every launch ✅
- The 3-round tutorial starts every time the game opens (with a **Skip tutorial** button) until the player finishes it once; after that it never shows at start again (1.3.1).
- Settings → **Tutorial at start** shows whether it is on and can switch it back on; Settings → TUTORIAL replays it any time.
- New tool `tools/bundle.js` makes a single-file copy of the game to share or play with a double-click.

### Update 2.0: new modes and progression ✅
See `CHANGELOG.md` (2.0) for the full list. In short:
- **Modes** (menu → MODES): Classic, Endless (3 lives), 60-Second Rush, Mystery (hidden mixes of rules), Challenge Code, Practice.
- **Boss rounds** every 10 correct answers. **Power-ups**: Time Freeze, Second Chance, Hint (once each per run).
- **Progress:** XP and levels, 20 achievements, weekly challenges next to daily missions, Trophy Room, run recap, ghost.
- **Worlds:** Neon City, Galaxy, Lava, Ocean, Digital Dimension (by level) + 6 bonus worlds.
- **Quality:** smoother difficulty, animations, smarter tutorial, expanded statistics, automatic graphics quality.

### Update 2.1: friendlier for new players, Filipino and Cebuano ✅
- **Features open step by step:** first just PLAY; after 1 game Daily, Challenges, Style and Trophy Room; after 3 games Modes and Power-ups; at level 3 Mystery, Challenge Codes and Worlds. Locked buttons say what's needed, and each newly opened feature glows with a "NEW" message. Experienced saves keep everything open.
- **Clearer labels:** PLAY says "CLASSIC"; every mode card has a tag (1 MISTAKE = OVER, 3 LIVES ♥♥♥, 60 SECONDS, HIDDEN RULES, VS A FRIEND, NO PRESSURE) and shows your best; the Modes screen explains that PLAY = Classic.
- **Languages:** English, Filipino and Cebuano (Settings → Language; *Auto* follows the phone). Long instructions shrink to fit.
- **Comfort:** Larger text, Left-handed layout, and a switch for score pop-ups.
- **Release checklist** at the top of `store/RELEASE.md`.

## Publish the free web version
See `store/PUBLISH-WEB.md`. Main address: https://color-panic.surge.sh . Backup on GitHub Pages at https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/ (served from the `gh-pages` branch, a copy of `/docs`).
The web build lives in the repository's `/docs` folder; rebuild it after changing the game:
```
node colorpanic/tools/build-web.js
```

## Build the Android APK yourself (optional)
The GitHub workflow does this for you. To build on your own computer you need Android Studio (it includes the Android SDK and Java 17):
1. Android Studio → **Open** → choose the `colorpanic/android` folder. Wait for "Gradle sync" to finish.
2. **Build → Build App Bundle(s) / APK(s) → Build APK(s)**. The file appears in `colorpanic/android/app/build/outputs/apk/debug/`.
3. Or from a terminal:
```
cd colorpanic/android
./gradlew assembleDebug
```
On Windows use `gradlew.bat assembleDebug`. For the signed Play Store bundle, see `store/RELEASE.md`.

## Make a single file of the game (to share or to show an AI assistant)
```
node colorpanic/tools/bundle.js
```
This writes `colorpanic/dist/color-panic-single-file.html`. It needs no packages.

## Known limitations (honest list)
- The Android Gradle plugin stays at 8.12.0: Google's library server is blocked from my machine, so I couldn't check which newer version is safe to use. Dependabot will open a pull request for it on GitHub.
- Because the app now loads from a new secure address, scores saved by an earlier test APK on your phone start fresh once. Nobody else has the app yet, so nobody else is affected.
- I could not build the APK on this machine (the Android SDK download is blocked here), so the Android build is verified only by GitHub Actions. Check that the `android` job is green.
- I have not run it on a physical phone. Please try the checklist below.
- Sound is generated in code. The tests check that it runs without errors, but nobody has judged how it sounds on a phone speaker yet. Music only starts after your first tap (a browser/Android rule).
- The daily challenge uses the phone's clock, so changing the clock lets someone replay a day. This is acceptable for an offline game with no online leaderboard.
- Quitting a run with 0 correct answers is not counted as a game.
- Sharing on Android has not been tried on a real phone yet. Try it: game over → SHARE should open the share sheet with the picture.
- Challenge-code scores are on the honour system: a friend could type any number after the code. There is no server to check them.
- Online leaderboards are not built (the Records screen says so). `docs/LEADERBOARD.md` explains how to add them.
- Boss rounds come every 10 correct answers instead of "every 50 points": with this scoring, 50 points is only 2–3 answers. Change `bossEvery` in `web/js/config.js` if you want a different rhythm.
- Automatic graphics quality was tested by simulating slow frames, not on a real low-end phone.
- The Filipino and Cebuano translations were written without a native-speaker review. Please have them checked before release (Settings → Language to see them).

## Real-phone checklist
1. Install `app-debug.apk`. The icon and splash look right.
2. Play to at least 40 correct answers. All 7 rules appear, each with a NEW RULE card.
3. Press the home button mid-run, return: the game is paused, with no sound in the background.
4. Back button: in game it pauses; on the pause screen it resumes; on the menu it closes the app.
5. Turn on colorblind symbols and reduced motion, restart the app: both are still on.
6. Turn the phone sideways: the game stays portrait.
7. Airplane mode: everything still works.
8. Game over → SHARE: the phone's share sheet opens with the score picture.
9. MODES → CHALLENGE CODE → SEND CODE: the share sheet opens with the code. Enter it on a second phone: the same challenges appear.
10. Play Classic to 10 correct: a BOSS ROUND card appears, and beating it gives a power-up.
11. Use each power-up once in a run; the buttons grey out afterwards.
