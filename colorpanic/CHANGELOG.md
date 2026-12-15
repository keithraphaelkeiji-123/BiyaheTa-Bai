# COLOR PANIC: changelog

Newest first. Each entry is the full summary of one round of work.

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
