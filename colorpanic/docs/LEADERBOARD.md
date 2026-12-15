# Leaderboard: what exists now and how online rankings can be added later

## Status
- **Working now (offline):** personal records. The top 10 runs per mode (Classic, Endless, Rush, Mystery, Daily) are saved on the phone and shown in **Trophy Room → Records**.
- **Not built:** online rankings. Nothing is uploaded, there are no accounts, and the game says so on the Records screen. Challenge codes let friends compare scores **without** a server (see `web/js/codes.js`).

## How the code is organised
```
game.js  ──submit(scores, mode, entry)──▶  CP.Leaderboard  (web/js/records.js)
                                             ├─ CP.Records.add(...)     always: local top-10 list in the save
                                             └─ provider.submit(...)    every registered online provider (none today)
ui.js    ──CP.Records.top(scores, mode)──▶  Trophy Room → Records
```
- `entry` = `{ s: score, c: correct answers, t: timestamp, k: local date }`
- The game never talks to a server or a storage format directly, only to `CP.Leaderboard`.
- An online provider is any object with `{ name, submit(mode, entry) }`, added with `CP.Leaderboard.register(provider)`. A failing provider can never break the game (calls are wrapped in try/catch).

## Recommended way to go online: Google Play Games Services (PGS) leaderboards
It needs no server of your own and uses the player's Play Games profile.
1. In Play Console → **Play Games Services → Setup**, create a game project and **5 leaderboards** (Classic, Endless, Rush, Mystery, Daily). Note their IDs.
2. Android: add `com.google.android.gms:play-services-games-v2` to `android/app/build.gradle`, sign-in at start-up, and a JavaScript bridge, for example `window.CPGames.submitScore(leaderboardId, score)` and `window.CPGames.showLeaderboard(leaderboardId)` (the same pattern as `CPShare` in `MainActivity.java`: check `trustedPage`, validate the numbers).
3. Web: register a provider:
   ```js
   if (window.CPGames) CP.Leaderboard.register({
     name: 'play-games',
     submit(mode, entry) { const id = LEADERBOARD_IDS[mode]; if (id) window.CPGames.submitScore(id, entry.s); }
   });
   ```
4. Records screen: add a "Global" button that calls `CPGames.showLeaderboard(id)` when `CP.Leaderboard.online()` is true.

## Before going online (checklist)
- **Privacy:** Play Games shows player names. Update `store/privacy-policy.html` and the Play **Data safety** form, and add the INTERNET permission (the app has none today).
- **Cheating:** scores come from the phone and can be faked. PGS has basic tamper limits. For anything with prizes you would need server-side checks; don't add prizes.
- **Fairness:** only submit modes whose scores are comparable (power-ups are already off in Daily and Challenge Codes).
- **Offline first:** keep saving locally first, and submit online when possible.
