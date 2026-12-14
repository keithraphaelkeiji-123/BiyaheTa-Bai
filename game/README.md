# Biyahe' ta Bai Travel and Tours (jeepney game)

An original, offline, one-thumb arcade game: drive a jeepney through Cebu, pick up passengers, drop them
at LUGAR LANG stops, grab gas, and honk tricycles and carabaos out of the way.

```
game/
  web/index.html     the whole game (HTML5 canvas, no internet needed); open it in a browser to play
  android/           Android app that runs the game full screen (package com.biyahetabai.game)
  store/             Play Store icon, feature graphic, screenshots, listing text, privacy policy
.github/workflows/android.yml   builds the APK and the Play Store bundle on GitHub
```

## 1. Try it on your phone
1. On GitHub, open the **Actions** tab, then the latest **Build Android game** run.
2. Download **biyaheta-bai-test-apk**, unzip it, and open the `.apk` on your Android phone
   (allow "install unknown apps" when asked).

## 2. Your upload key
A ready-made key was generated for you in Dec 2026 (biyaheta-bai-upload-key.zip, sent in the chat, not stored
in this repo). Its README says which 4 GitHub secrets to add. To make your own instead:
Google Play needs every upload signed with the same key. On any computer with Java:

```
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 upload.jks > upload.jks.b64        # macOS: base64 -i upload.jks -o upload.jks.b64
```

Back up `upload.jks` and its password somewhere safe. **Never commit it to the repo.**

In the GitHub repo: **Settings > Secrets and variables > Actions > New repository secret**, add:

| Secret | Value |
|---|---|
| `BAI_KEYSTORE_BASE64` | contents of `upload.jks.b64` |
| `BAI_KEYSTORE_PASSWORD` | the keystore password |
| `BAI_KEY_ALIAS` | `upload` |
| `BAI_KEY_PASSWORD` | the key password (same as the keystore password if you pressed Enter) |

Then run the workflow again (Actions > Build Android game > Run workflow). The
**biyaheta-bai-playstore-aab** download is now a signed `.aab` ready for Google Play.

## 3. Publish on Google Play
1. Create a Google Play developer account at https://play.google.com/console (one-time US$25 fee,
   ID verification).
2. **Create app**: name "Biyahe' ta Bai Travel & Tours" (Google Play allows 30 characters, so "&" replaces "and"), Game, Free.
3. Fill in the store listing from `store/LISTING.md` and upload the graphics in `store/`.
4. Complete the forms (Data safety, Content rating, Target audience, Ads); answers are in `store/LISTING.md`.
5. Upload the `.aab` to **Testing > Closed testing** first. New personal developer accounts must run a
   closed test with at least 12 testers for 14 days before Google lets them publish to Production.
6. Then promote the release to **Production** and submit for review.

Each GitHub build has a higher version code automatically, so you can upload a new build any time.

## Two apps
The project builds two apps from the same code (Gradle product flavors in `android/app/build.gradle`):
- **runner** (`com.biyahetabai.game`): the driving game, `web/index.html`. No postcards while driving.
- **cards** (`com.biyahetabai.cards`): *Biyahe' ta Bai: History Cards*, `web/cards.html`: collection, quiz, memory
  match and timeline with the 38 landmark cards. Store text: `store/LISTING_CARDS.md`.
CI uploads a test APK and a Play bundle for each. One developer account publishes both.

## 3D view
The game draws its world with Three.js r149 (`web/lib/three.min.js`, MIT licence in `web/lib/THREE_LICENSE.txt`),
bundled so the app still works offline. `web/r3d.js` turns the game's road positions into a 3D scene with a camera
behind the jeepney. `web/lm3d.js` builds a 3D model of every landmark (38 postcards); the same models are used
for the turning postcards, the album, the quiz and the landmarks beside the road. Settings > View switches to the Classic top-down view; slow phones switch to Low graphics
and then to Classic on their own.

## For teachers
`teacher/worksheet_en.pdf`, `worksheet_fil.pdf` and `worksheet_ceb.pdf` are printable history worksheets with
every postcard fact by level, a 28-question "What year?" quiz and an answer key. Regenerate them after
changing `web/levels.js` with `node tools/gen_worksheets.js` (then print each page to PDF).

## Play Console forms
`store/PLAY_CONSOLE.md` has the answers for content rating, data safety, ads and target audience.

## Feedback button (optional)
The Settings screen has a "Send feedback" button that stays hidden until you set an address. Open
`web/index.html`, find `const FEEDBACK_EMAIL = '';` and put your support email between the quotes.
On the phone it opens the email app with the device and language filled in. Use an address you are happy
to show publicly (Play shows your developer email anyway).

## Changing the package name
`com.biyahetabai.game` is set in `android/app/build.gradle` (`applicationId`). Change it before your first
upload if you want your own (e.g. `com.yourname.biyaheta`); it can never change after publishing.

## Building locally (optional)
Open `game/android` in Android Studio and press Run, or run `./gradlew assembleDebug` with the Android SDK
installed.
