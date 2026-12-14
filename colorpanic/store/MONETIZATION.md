# Monetization plan (design only, nothing is implemented)

Version 1.0 contains **no ads and no purchases**. This is deliberate: a new game first needs players and good reviews. This document is a plan for later. Every rule here exists to make sure money never makes the game worse.

## Hard rules
1. **Never interrupt gameplay.** No ad may appear during a run, during the countdown, on the pause screen, or while a "new rule" card is shown.
2. **No forced video ads after every game over.** At most one interstitial every 4th game over, never in the first 3 games of a session, and never within 2 minutes of the previous one.
3. **Nothing that affects the score is for sale.** Styles are cosmetic only. There is no "buy extra time" or "buy a continue".
4. **The daily challenge stays free**, including its star rewards.
5. Ads must be skippable or short (≤ 5 s before skip).

## Options, in order of recommendation
| Option | What the player sees | Where it goes in the code |
|---|---|---|
| **A. "Remove ads / Supporter" one-time purchase** (about $1.99) | A button in Settings. Buying removes all ads forever and adds a "Supporter" gold tile style. | Android: Google Play Billing in `MainActivity.java`, exposed to the game as `window.CPBilling`; `ui.js` shows the button. |
| **B. Optional rewarded video** | On the game-over screen: "Watch a video to unlock the next style 1 game sooner". Always optional, never a continue. | Android: AdMob rewarded ad in `MainActivity.java`; `game.js` `end()` shows the offer. |
| **C. Light interstitial** | A full-screen ad on the game-over screen, following the hard rules above. | Android: AdMob interstitial, triggered from `game.js` `end()` after a counter check. |
| **D. Style packs** | Extra theme + tile + sound bundles for $0.99 each. | Same billing bridge as A; new entries in `cosmetics.js` with `ok: () => owned(...)`. |

## What would have to change before adding any of this
- Add the `INTERNET` permission (ads need it) and the AdMob / Billing libraries to `android/app/build.gradle`.
- Update `store/privacy-policy.html` and the Play **Data safety** form: ad SDKs collect device identifiers.
- Choose the AdMob setting for "Teen and older" content and turn off personalized ads if you target children.
- Test that `window.cpPause()` still pauses the game whenever an ad activity opens.
