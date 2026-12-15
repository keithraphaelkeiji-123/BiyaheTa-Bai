# Release guide: from this repository to Google Play

Nothing has been published yet. These are the steps **you** take; each one says where it happens.

## Checklist (tick as you go)
- [ ] Play the newest test APK on your phone for 10 minutes and note anything that feels off (README → real-phone checklist)
- [ ] Ask a Filipino speaker and a Cebuano speaker to read the translations (Settings → Language) and send fixes for `web/js/i18n.js`
- [ ] Pay the US $25 Google Play developer fee and turn on 2-step verification for that Google account (section 0)
- [ ] Create the upload key and back it up in two places (section 2)
- [ ] Add the 4 GitHub secrets and check the next build is signed (section 3)
- [ ] Check the package name `com.colorpanic.game` is free, or change it before the first upload (section 4)
- [ ] Host the privacy policy and copy its URL (section 5)
- [ ] Create the app, fill the store listing from `store/LISTING.md`, upload the icon, feature graphic and screenshots (section 6)
- [ ] Fill App content: privacy URL, ads = No, content rating, target audience, data safety = no data collected (section 6)
- [ ] Start a closed test with 12+ testers and keep them for 14 days (section 6)
- [ ] Fix anything testers report, then release to Production (section 6)

## 0. Costs and accounts
- A **Google Play developer account** costs a **one-time US $25** fee: https://play.google.com/console/signup
- New **personal** developer accounts must run a **closed test with at least 12 testers for 14 days** before they can publish to Production. Plan for this: ask friends/family to join (they need a Google account and an Android phone).
- Free alternatives while you wait: upload the APK to **itch.io**, or host the `web/` folder as a website (GitHub Pages, itch.io HTML5).

## 1. Get the app files (no Android Studio needed)
Every push that changes `colorpanic/` runs the **COLOR PANIC** workflow on GitHub Actions:
1. GitHub → your repository → **Actions** → **COLOR PANIC** → the newest run.
2. When it is green, scroll to **Artifacts**:
   - `color-panic-test-apk` → a zip with `app-debug.apk`. Install this on your phone to test (allow "install unknown apps").
   - `color-panic-playstore-aab` → `app-release.aab`, the file Google Play wants.
3. The `test` job runs all automated tests (logic + browser). A red ✗ there means a test failed: open the log to see which.

## 2. Create your upload key (once, keep it safe forever)
Google Play needs every upload signed with the same key. Run this on your computer (Java is required; Android Studio includes it):
```
keytool -genkeypair -v -keystore colorpanic-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias colorpanic
```
It asks for a password and your name. **Back up `colorpanic-upload.jks` and the password** (e.g. a password manager + a USB stick). Never commit it to Git (`.gitignore` already blocks `*.jks`).

Turn it into text for GitHub:
- macOS / Linux:
```
base64 -i colorpanic-upload.jks | tr -d '\n' > keystore.txt
```
- Windows PowerShell:
```
[Convert]::ToBase64String([IO.File]::ReadAllBytes("colorpanic-upload.jks")) | Out-File keystore.txt -NoNewline
```

## 3. Add the secrets to GitHub
GitHub → repository → **Settings → Secrets and variables → Actions → New repository secret**. Add four:

| Name | Value |
|---|---|
| `CP_KEYSTORE_BASE64` | the whole content of `keystore.txt` |
| `CP_KEYSTORE_PASSWORD` | the keystore password |
| `CP_KEY_ALIAS` | `colorpanic` |
| `CP_KEY_PASSWORD` | the key password (same as keystore password if you pressed Enter) |

Then **Actions → COLOR PANIC → Run workflow**. The new `.aab` is now signed. (Without the secrets the workflow still builds, but the `.aab` is unsigned and Play will reject it.)

## 4. Choose the package name (before the first upload!)
The package name `com.colorpanic.game` is set in `colorpanic/android/app/build.gradle` (`applicationId`). It can **never change** after the first upload. If Play Console says it is taken, change it to something like `com.yourname.colorpanic`, push, and use the new build.

## 5. Host the privacy policy
Play requires a public privacy-policy URL. Easiest free option:
1. Create a new public GitHub repository, e.g. `colorpanic-privacy`.
2. Upload `colorpanic/store/privacy-policy.html` renamed to `index.html` (first replace `[your contact email]`).
3. Repository **Settings → Pages → Deploy from branch → main**. The URL looks like `https://<your-user>.github.io/colorpanic-privacy/`.

## 6. Create the app in Play Console
1. **Create app** → name `Color Panic: Tap Fast`, language, **Game**, **Free**, accept the declarations.
2. **Store listing**: copy texts from `store/LISTING.md`. Upload graphics from `store/graphics/`:
   - App icon: `play-icon-512.png` (512×512)
   - Feature graphic: `feature-graphic-1024x500.png`
   - Phone screenshots: the six `screenshot-*.png` files (1080×1920). Play requires 2–8; all six are fine.
3. **App content**: privacy policy URL, ads = **No**, content rating questionnaire, target audience, data safety = **no data collected** (see `LISTING.md`).
4. **Testing → Closed testing** → create a track → upload `app-release.aab` → add testers' emails → start the test. Keep 12+ testers opted in for 14 days.
5. Afterwards: **Production → Create release** → upload the newest `.aab` → **Review release** → **Start rollout**. Google reviews it (usually hours to a few days).

## 7. Updating the game later
Dependabot opens pull requests for newer library and tool versions about once a month. Merge one when its checks are green.

Change files in `colorpanic/web/`, push. The workflow gives each build a higher `versionCode` automatically (it uses the run number). Upload the new `.aab` as a new release.

## Screenshot and graphic requirements (Google Play, for reference)
| Asset | Requirement | Our file |
|---|---|---|
| App icon | 512×512 PNG, 32-bit, ≤ 1 MB | `play-icon-512.png` |
| Feature graphic | 1024×500 JPG or 24-bit PNG (no transparency) | `feature-graphic-1024x500.png` |
| Phone screenshots | 2–8 images, JPG or 24-bit PNG, each side 320–3840 px, long side ≤ 2× short side | `screenshot-1…6` (1080×1920) |
| Tablet screenshots | optional (only needed to be featured on tablets) | not made |

To remake the graphics after changing the look:
```
cd colorpanic
npm ci
npx playwright install chromium
node tools/make-icons.js
node tools/store-screenshots.js
```
