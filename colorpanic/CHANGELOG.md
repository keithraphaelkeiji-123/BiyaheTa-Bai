# COLOR PANIC: changelog

Newest first. Each entry is the full summary of one round of work.

## 2.3: backup codes with optional email, bug hunt, security check (December 16, 2026)
**Game: new Backup screen (Settings → BACKUP)**
- **Your backup code:** your progress becomes one text code, with a **COPY CODE** button.
- **Email it to me (optional):** type your email, and your own email app opens with the code already in it. You press Send yourself.
- **Restore:** paste the code (or the whole email) and tap **RESTORE**. The game shows level, best score, games and trophies, and asks before replacing anything.
- **Translations:** all new text is in Filipino and Cebuano too.

**Why no "log in with email" account:**
- Accounts need a server that stores everyone's email and progress, and that server is what hackers target.
- With codes there is **no server and nothing to steal**:
  - The game never saves or sends your email. It only fills in the "To" box of your own email app, then clears it from the screen.
  - The code holds only game progress and settings (no name, email or phone info).

**Android app:**
- It can now open your email app for "Email it to me". Only `mailto:` links are allowed out, only from the game page, and the address and size are checked again.
- The app still has no internet permission. Version name is now 2.3.

**Bugs found and fixed:**
- **Play time was wrong:** time spent paused, or with the app in the background, counted as play time, so a game left paused overnight added hours. Fixed, and tested with a fake one-hour pause.
- **Untranslated message:** "Saving is not available on this device" was never translated. Fixed.
- **Bug hunt:** a random "monkey" tester tapped 3,500 times over 5 screen sizes, and 900 more times on the new version. No errors, no broken text (NaN/undefined), and no sideways scrolling found.
- **My own mistakes, caught while building:**
  - a missing comma that would have broken all translations
  - two wrong test expectations (a cross-sandbox comparison, and the game count after a restore)

**Security:**
- **Restore codes are treated as untrusted:**
  - 200,000 characters max
  - a checksum catches typos and cut-off codes
  - the code is read as data (never run) and cleaned like a save
  - the challenge-code history is now capped at 100
- **Tested against a fake "booby-trapped" code** (HTML, huge numbers, `__proto__` tricks, extra fields such as an email): everything bad is removed.
- **Email checks:** odd email addresses, including header tricks like `Bcc:`, are rejected and the "To" box stays empty.
- **Tools:** `npm audit` found 0 vulnerabilities, and GitHub build steps stay locked to exact versions.
- **Docs:** `SECURITY.md` and the privacy policy were updated (new "Backup codes and email" section; Surge named as a host).

**Tests:**
- Logic: **46 passed, 0 failed** (5 new backup tests).
- Browser: **54 passed, 0 failed** (3 new tests: back up and restore across two "phones", the email button, play time).
- GitHub build `8c2c251`: **passed** (tests + Android app compiled). GitHub Pages rebuilt: **passed**.

**Web page:**
- `/docs` was rebuilt and copied to the `gh-pages` branch.
- The new version was uploaded to Surge, but **Surge now shows a "403" page** until the account is verified by email.

**Not done / can't be checked here:**
- I couldn't try the email button on a real phone. It was tested in a browser with the mail app replaced by a stand-in.
- The Android part compiles only on GitHub (Android tools can't be downloaded here).
- Online accounts were deliberately not built.

**What you need to do:**
- **Tap the verify link in Surge's email** (check Spam too). Until then, color-panic.surge.sh is down.
- Then try Settings → BACKUP on your phone: COPY CODE, EMAIL IT TO ME, and RESTORE.

## 2.2.2: own address with no GitHub in it: color-panic.surge.sh (December 16, 2026)
**What changed (web page):**
- The game is now also at `https://color-panic.surge.sh`, on Surge, a free website host.
- With your OK, a Surge account was created under your Gmail.
- The password was sent to you in a private file. It is **not** in git.
- Checked from here:
  - the page, the offline worker and the install file all load
  - the game opens on the tutorial with no errors
  - the offline worker registers
- The GitHub Pages address and `tinyurl.com/colorpanic` still work. The short link still points to GitHub, because a TinyURL made without an account can't be changed.
- To do all this, your Default cloud environment now allows `surge.surge.sh` and `color-panic.surge.sh` (you approved both).

**Bugs found and fixed:**
- The Surge tool ignored the network proxy at first ("Invalid token"). Fixed by running it with the proxy turned on.
- Surge left a `docs/CNAME` file behind. It was removed: kept on GitHub Pages, it would have tried to use the wrong address. `docs/CNAME` and `docs/.surge/` are now ignored by git.

**Tests:** no game code changed. Logic tests: 41 passed. Live check of the Surge site: passed. GitHub build: see the chat summary.

**Not done / needs you:**
- **Verify the Surge account:** tap the link in the "verify your account" email from Surge, or the site may be taken down.
- **Updates:** the Surge site does not update by itself. Ask me, or use the 3 commands in `store/PUBLISH-WEB.md`.

## 2.2.1: short link "tinyurl.com/colorpanic" (December 16, 2026)
**What changed (web page):** a short link to share without your GitHub username: `https://tinyurl.com/colorpanic`. It forwards to `https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/` (checked: it answers with a redirect to the game). To make it, `tinyurl.com` was allowed in this cloud environment's network (you approved it). `store/PUBLISH-WEB.md` lists it.

**Bugs found and fixed:** none. A Netlify upload was tried first, but you cancelled the token form, so nothing was uploaded there.

**Tests:** no game code changed. Logic tests: 41 passed. Browser tests: unchanged, 51 passed in the last full run. GitHub build: see the chat summary.

**Not done:**
- After the redirect, the browser bar still shows the github.io address with your username. Only your own host (Netlify, itch.io or a paid domain) hides it completely.
- TinyURL links made without an account can't be edited or deleted later.

**What you need to do:** share `https://tinyurl.com/colorpanic` and open it once on your phone to check it.

## 2.2: free web version + Play Store upload key (December 16, 2026)
**Web version (new)**
- The game can now be published as a free **installable web app**:
  - Works on any phone or computer.
  - "Install app" adds it to the home screen.
  - Keeps working **offline** after the first visit.
- New `tools/build-web.js` builds it into the repository's `/docs` folder for **GitHub Pages**. It adds:
  - a web-app manifest
  - home-screen icons (normal + round "maskable")
  - an offline service worker, whose version comes from the files so updates reach players
  - a security policy that allows exactly that and still blocks all network access for the game
- **Settings → Install app** appears when the browser offers installation (translated into Filipino and Cebuano).
- Inside the Android app nothing changes: no service worker is used there.
- New guide `store/PUBLISH-WEB.md` covers GitHub Pages (2 minutes) and itch.io, with a checklist.
- `dist/color-panic-web.zip` is ready for itch.io (not committed).
- Privacy policy: a "Web version" section (still no data collected; GitHub as the host keeps normal server logs).

**Play Store upload key (made for you, as you chose)**
- A 2048-bit RSA upload key (`colorpanic-upload.jks`, alias `colorpanic`, valid about 27 years) was generated **outside the repository** and sent to you with a private file holding its password, the 4 GitHub secret values and the steps.
- It is **not** in git, and it could not be added to GitHub secrets from this session (that API is blocked here), so you paste the 4 secrets yourself.

**Bugs found and fixed:**
- **Web build test:** my first version read the manifest from inside the page, which the security policy blocks (correctly).
- **Update wording:** the guide promised updates "the next time" the game opens; it can take one more opening.

**Tests:**
- Logic: **41 passed, 0 failed.** New: `/docs` must match a fresh build, plus manifest, icon and security checks.
- Browser: **51 tests.** New: the web version installs its offline worker, then the network is switched **off**, the page reloads, and a game is played.
- Browser: full run **51 passed, 0 failed**.
- GitHub build for `d3c35dc`: still running when this entry was written (see the chat summary).

**Not done (needs you):**
- ~~GitHub Pages: switch it on~~ **Done:** the web build was pushed to a `gh-pages` branch, and GitHub switched Pages on by itself (build reported successful). Address: `https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/`. It could not be opened from this session (github.io is blocked here), so check it on your phone.
- `gh-pages` does not update automatically; `store/PUBLISH-WEB.md` has the 3 update commands.
- "Control my phone": not possible from this cloud session; there is no link to any phone.
- **Signing secrets:** add the 4 secrets.
- **Back up the key:** save the key file and password in two places.

## 2.1: friendlier for new players, Filipino and Cebuano (December 15, 2026)
**Game / menus**
- **Features open step by step** so a new player isn't overwhelmed:
  - First game: just PLAY.
  - After 1 game: Daily, Challenges, Style and Trophy Room.
  - After 3 games: Modes (Endless, Rush, Practice) and Power-ups.
  - At level 3: Mystery, Challenge Codes and Worlds.
  - Locked buttons are dimmed with a 🔒 and, when tapped, say what's needed ("Play 2 more games to unlock").
  - A newly opened feature glows and gets a "NEW" banner.
  - Saves with 3+ games and level 3+ keep everything open, with no flood of messages.
- **Clearer labels:**
  - The PLAY button now says "CLASSIC" under it.
  - Every mode card has a short tag: 1 MISTAKE = OVER, 3 LIVES ♥♥♥, 60 SECONDS, HIDDEN RULES, VS A FRIEND, NO PRESSURE.
  - Mode cards show your best score next to the tag, and the Modes screen explains that PLAY = Classic.
- **Languages: English, Filipino and Cebuano** (Settings → Language: Auto / English / Filipino / Cebuano). *Auto* follows the phone's language. It covers every screen, instruction, rule, mode, goal, achievement and message, plus the share card and code messages. Long instructions (e.g. "PINDUTIN ANG DILAW") shrink to fit.
- **Comfort options:**
  - **Larger text.**
  - **Left-handed layout:** the pause button and streak swap sides, and power-ups run in reverse order.
  - A switch to turn off **score pop-ups** (PERFECT +points and streak banners).
- **Version text:** v2.1.

**Docs:** a tick-box **release checklist** at the top of `store/RELEASE.md`; README (2.1 section, file list), store listing (languages, comfort) and store screenshots updated.

**Bugs found and fixed:**
- **Mode cards:** the "best" column squeezed the description into a narrow strip; it now sits next to the tag.
- **"NEW" banner:** it listed every feature when many opened at once and covered the logo; it now says "NEW FEATURES UNLOCKED!" in that case.
- **STYLE card:** the word "unlocked" wasn't translated.
- **Challenge-code share message:** it now starts with the code, so pasting a Filipino or Cebuano message back always finds the right code.

**Tests:**
- Logic: **40 passed, 0 failed.** New: feature pacing, translation, and a **translation coverage** test that fails if any on-screen text has no Filipino or Cebuano.
- Browser: **50 passed, 0 failed.** New: features opening step by step with lock messages, experienced saves keeping everything, switching languages (saved, English restored), Auto following a Filipino phone, and the comfort options.
- Browser: full run **51 passed, 0 failed**.
- GitHub build for `d3c35dc`: still running when this entry was written (see the chat summary).

**Not done:**
- The translations haven't been checked by native speakers (please do, see the release checklist).
- Online leaderboards not built (they need internet access and accounts).
- Real-phone tuning needs your playtest.

**Your part:** play the new APK; have a Filipino and a Cebuano speaker read the texts.

## 2.0: new modes, progression and worlds (December 15, 2026)
Built from three feature requests merged into one plan, so nothing exists twice. A backup of 1.3.1 is in git history (commit `2fc160f`) and in `dist/backup-color-panic-1.3.1.zip` (not committed).

**New game modes** (menu → MODES)
- **ENDLESS:** 3 lives, a mistake costs one, +1 life every 30 correct, and it keeps getting harder after round 60 (the timer may drop to 1.15 s).
- **60-SECOND RUSH:** one shared 60-second clock, no single-round timeout, a mistake costs 3 seconds.
- **MYSTERY** (this also covers the "Chaos mode" request): every round is a hidden mix of rules (e.g. REVERSE + FAKE INK + MOVING), revealed on a flip card just before the timer starts. It starts mild and adds mixed rules and bigger boards as you go. 20,000 generated rounds are tested for fairness.
- **CHALLENGE CODE:** a 6-character code (e.g. `K7QM2X`) gives exactly the same 25 challenges on every phone. Add your score (`K7QM2X-1240`) and your friend sees "You win by …" or "Your friend wins by …". You can create, send, type or paste a code, and there's a history of played codes. It works offline, and it is **not** live multiplayer.
- **BOSS ROUNDS** every 10 correct answers in Classic, Endless and Mystery: a bigger board, mixed rules the player has already met, a red "BOSS ROUND" reveal, double points and a power-up (max 2 per run). The next round is a calm "breather".

**Power-ups** (menu → POWER-UPS, bar under the board)
- **Time Freeze** (timer stops 3 s), **Second Chance** (arm it; the next mistake is forgiven) and **Hint** (dims some wrong tiles, never the right ones, and always leaves a wrong one).
- Each can be used once per run, you hold at most 5 of each, and they're off in Daily and Challenge Code runs. Earned from bosses, level-ups and weekly challenges; new players start with one of each.

**Progress**
- **Player levels and XP:** from correct answers, score, bosses, perfect answers, achievements, missions, weekly goals and daily stars. Every level gives a power-up.
- **20 achievements** (bronze 50 / silver 100 / gold 200 XP) with badges.
- **Weekly challenges:** 3 goals per week next to today's missions (menu card renamed CHALLENGES). Each gives a trophy 🏆, 150 XP and a power-up. Trophies unlock exclusive Gem tiles, Fireworks and the Minimal White world.
- **Trophy Room:** Achievements, Records (top 10 per mode, on this phone) and Collection (level, rewards, items owned).
- **Run recap** after every game: accuracy, average and fastest answer, perfect answers, bosses, power-ups, rules solved, XP.
- **Ghost:** races your best run per mode ("👻 +45" in the HUD); beating it is celebrated and counted. Can be switched off.
- **Expanded statistics** in 5 sections, including play sessions, per-mode bests, challenge completions, achievements, bosses and ghosts.
- **Leaderboard architecture:** `CP.Leaderboard` sends every run to local records now and has a slot for an online provider later (`docs/LEADERBOARD.md`). Nothing online exists, and the app says so.

**Worlds** (menu → 🌍): backgrounds became worlds. They change the background only; tiles, colours and rules stay the same.
- World 1 **Neon City** (skyline), 2 **Galaxy** (twinkling stars, level 3), 3 **Lava** (rising embers, level 6), 4 **Ocean** (light rays and bubbles, level 9), 5 **Digital Dimension** (moving grid and data rain, level 12).
- Bonus worlds: Synthwave, Sunset, Aurora, Void, **Retro Arcade** (8 achievements) and **Minimal White** (1 weekly trophy, a light theme).
- Switching worlds fades smoothly.

**Feel and quality**
- **Dynamic backgrounds:** more energy as your streak grows, a soft pulse on correct answers, a red tint in boss rounds and the last 10 s of Rush, a short flash on mistakes. All faint and behind the board.
- **Animations:** tiles pop in, scores count up, "STREAK x2 / ON FIRE / UNSTOPPABLE" banners, a glowing streak counter, PERFECT +N texts, achievement pop-ups, level-up on game over, panel transitions. All of them are turned off by Reduced motion.
- **Balanced difficulty:**
  - The timer now shrinks along a smooth curve instead of a straight line (gentler late game).
  - Bigger boards get +0.07 s per extra tile, and a newly unlocked rule gets +0.3 s for its first rounds.
  - Combined rules get +0.45 s each.
- **Tutorial:**
  - 4 steps; the new 4th step teaches the timer bar, and running out just restarts it.
  - It only starts by itself for new players (fewer than 3 games), so experienced players are never interrupted.
  - One-time explanation cards for each new mode, boss rounds and power-ups, shown with the timer stopped and dismissed with a tap.
- **Performance:**
  - The background renders at half resolution and about 30 fps, from pre-drawn images.
  - Quality drops automatically if frames get slow; weaker phones start at medium quality.
  - New **Battery saver graphics** setting (still background).
  - Particle limits, and two Android WebView settings for smoother drawing.
- **Share card:** in your world's colours, with the mode, level, accuracy and a "beat my ghost" or "new best" badge. Code runs show the code to beat.
- **Menu:** stays tidy. It has PLAY, MODES and POWER-UPS buttons, a level bar, and icons for stats, trophies, worlds and settings.

**Bugs found and fixed while building**
- **Challenge-code check letter:** it only depended on the last character, so it missed typos. Caught by a test and fixed; every single-character typo is now detected.
- **Pause button blocked:** it couldn't be tapped while a "NEW RULE" or explanation card was showing. The card backdrop now lets taps through.
- **Achievement pop-up blocked buttons:** it covered the top menu buttons. Pop-ups no longer catch taps.
- **Score animation after RETRY:** the previous run's count-up kept running and overwrote the new "0".
- **Hearts in every mode:** the lives display showed in all modes, because CSS overrode `hidden`.
- **Tiles overlapping the power-up bar:** when the instruction grew taller, tiles could overlap the bar. They are now re-placed whenever the board area changes size.
- **PERFECT text clipped:** it was cut off at the screen edge.
- **Menu button wrapping:** "POWER-UPS" wrapped onto two lines on small phones.
- **Lost save data:** saved ghosts and codes were dropped on load (the save merger only kept known keys).
- **Recap times:** the recap showed "–" for very fast answers (0.00 s counted as "no data").

**Tests:**
- Logic: **37 passed, 0 failed**. 16 are new: balance, 20,000 combined-rule challenges, Mystery growth, bosses, codes, sequences, power-ups, levels, records, ghost, achievements, weekly, worlds, stats, the 2.0 save.
- Browser: **45 tests**. The full run gave 44 passed and 1 failed (the recap test, which found the bug above). After the fix that test passes when re-run.
- New browser tests cover Endless lives, the extra life, Rush clock and penalty, Mystery reveals and mixes, bosses, every power-up and their limits, power-ups off in Daily and Code, identical code sequences on two players with score comparison, code typos, XP and achievements and the Trophy Room, the World 2 unlock and persistence, weekly rewards, the ghost, the recap, stats sections, the tutorial not interrupting experienced players, one-time explanation cards, Minimal White readability, automatic graphics quality, about 30 fps, and every new panel fitting on 5 screen sizes.

**Not done / not checked:**
- Not played on a real phone.
- No real low-end device tested; the automatic quality was tested by simulating slow frames.
- Android Gradle plugin still 8.12.0 (Google's server is blocked from my machine).
- Challenge-code scores are honour-system.
- No online leaderboard (architecture only, clearly labelled).

**Your part:** install the new test APK and try the real-phone checklist in the README (items 9–11 are new).


**Updated:** version text v2.0, Android `versionName` 2.0.x, README, SECURITY.md (2.0 section), store listing, store screenshots, new `docs/LEADERBOARD.md`.

## 1.3.1: tutorial stops after it is finished (December 15, 2026)
**Game**
- The tutorial still starts every time the game opens, **until the player finishes all 3 rounds once**. After that it never shows at start again.
- Skipping doesn't count as finishing, so a player who skips sees it again next time and can always skip again.
- The tutorial's end screen now says: "The tutorial won't show again. You can replay it any time in Settings → TUTORIAL."
- Replaying from Settings → TUTORIAL still works and doesn't turn the start tutorial back on.
- Settings → **Tutorial at start** shows whether it's still on. A player can switch it back on there to see it at start again (until they finish it again).
- Removed the "Don't show the tutorial at start" button: finishing the tutorial now does that automatically.

**Bugs found and fixed:** the pause button couldn't be tapped during the 3-2-1 countdown (after every start and resume), because the countdown overlay covered it. Taps now pass through the countdown; tiles still ignore taps until it ends. A test now checks this.

**Tests:** 21 logic + 26 browser (the tutorial test was rewritten to check: skip twice → still returns; finish → off; later launches → off; replay from Settings → stays off; switch on in Settings → returns).

**Not done:** the test APK can't be downloaded from this session (the GitHub file server is blocked here), so it can't be sent as a file. Get it from the GitHub link instead.

**Your part:** download the APK from GitHub (link in chat).

## 1.3: tutorial on every launch + single-file copy (December 15, 2026)
**Game**
- The tutorial (3 guided rounds, no timer) now starts **every time the game opens**, not only the first time.
- New **Skip tutorial ›** button under the board during the tutorial: one tap goes straight to the menu.
- Players choose whether it keeps showing: "Don't show the tutorial at start" on the tutorial's end screen, or Settings → **Tutorial at start** (on by default). Both switch it back on as well.
- Skipping or finishing the tutorial never counts as a game in the statistics.

**Tools / docs**
- New `tools/bundle.js` packs the whole game into one HTML file (`dist/color-panic-single-file.html`, 124 KB). That copy has its own security policy: inline code is allowed because it is one file, and all network access is still blocked. `dist/` is not committed; run the tool to make it.
- Version text is now v1.3; README and this changelog updated.

**Bugs found and fixed:** none new. Tests and tools that load a prepared save now turn the start tutorial off, so they still begin on the menu.

**Tests:** 21 logic + 26 browser, all passing. New browser test: the tutorial comes back on the next launch, Skip goes to the menu, turning it off works, and turning it on in Settings brings it back. The single-file copy was also played (12 correct taps, no errors). GitHub build: see the summary in chat.

**Not done:** not tried on a real phone.

**Your part:** nothing required.

## 1.2: security and updates (December 15, 2026)
**Android app**
- Game loaded from a secure in-app address (`https://appassets.androidplatform.net`, WebViewAssetLoader) instead of `file://`; the WebView's file access is off.
- Only the game page may load; every other address or request is blocked.
- Share bridge accepts only a real PNG (at most 8 MB) and 300 characters of text, and only while the game page is shown.
- Unencrypted traffic refused; pop-ups, location and mixed content off.
- Backups contain only game progress (new backup rules for Android 6–11 and 12+).
- Release build shrunk and obfuscated with R8 (rules keep the two share methods).

**Game page**
- Content-Security-Policy: only the game's own scripts run; injected code and all network connections are blocked.
- Saved data is cleaned on load (numbers clamped, unknown ids, dates and mission types dropped).
- Text from the save is escaped before it is put into the page.

**Build / CI**
- Read-only workflow token; actions pinned to exact commits; `persist-credentials: false`.
- Gradle wrapper validation; `npm ci --ignore-scripts` with a lockfile, plus `npm audit` (0 vulnerabilities).
- Signing key written with private permissions and deleted after every build.
- Dependabot config for actions, npm and Gradle. It only starts working once merged into `main`.

**Updated:** checkout 7.0.1, setup-node 7, setup-java 6, upload-artifact 7, wrapper-validation 6; Node 22 → 24; Playwright 1.63 → 1.66.0; Gradle 8.14.3 → 8.14.9; androidx.core 1.13.1 → 1.16.0; androidx.webkit 1.13.0 added.

**Tests:** 21 logic + 25 browser, all passing. Browser tests now run against a local web server (closer to the app). New: injected HTML can't run and `fetch()` is blocked; a tampered save is cleaned. GitHub build `780513e`: **passed** (tests + Android).

**Not done:** Android Gradle plugin left at 8.12.0 (Google's server is blocked from the build machine I use, so newer versions couldn't be checked; Dependabot will propose it). Not tested on a real phone. Scores from an earlier test APK reset once because of the new address.

**Your part:** keep the upload key safe, use Play App Signing, and turn on two-factor authentication for your Google and GitHub accounts.

## 1.1: replay value (December 15, 2026)
- Game over shows progress to the next unlock and "So close! Only N points from your best."
- 3 daily missions scaled to the player; mission stars; new styles: Sunset background (6 ★), Candy tiles (15 ★).
- Daily streak calendar (this week, "3 day streak 🔥").
- Practice mode for any of the 8 rules (40% more time, no game over, nothing recorded).
- First-launch tutorial: 3 rounds, no timer; replayable from Settings.
- Share a 1080×1350 score picture (Android share sheet / Web Share / long-press).
- **Fixed:** a wrong tile's shake made it jump to the corner; the board shifted when a hint appeared; one browser test depended on luck; the Android build failed once on a server rate limit (CI now caches and retries).
- **Tests:** 21 logic + 23 browser, passing. GitHub builds `b88924f` and `4b5685c` passed.

## 1.0: first complete game (December 14, 2026)
- Core loop, 8 rules (basic, match, reverse, fake ink, double, switch, moving, memory), difficulty curve, streak multiplier.
- Menu, pause, game over, settings, statistics, styles, daily challenge, how to play.
- Synthesized sounds and music, vibration, colorblind symbols, reduced motion.
- Android WebView app, icons, splash, cloud build (APK + AAB), store texts, privacy policy, screenshots, release guide.
- **Fixed:** the board was readable during the resume countdown.
- **Tests:** 16 logic + 17 browser.
