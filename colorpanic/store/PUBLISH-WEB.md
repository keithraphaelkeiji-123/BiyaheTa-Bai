# Publish the free web version

The web version is the same game as the Android app, built into the repository's `/docs` folder by
`node colorpanic/tools/build-web.js`. It works on any phone or computer, can be **installed to the home screen**,
and keeps working **offline** after the first visit. It costs nothing.

## Option A: GitHub Pages (recommended, 2 minutes)
Your repository is public, so GitHub hosts it for free.
1. Open **github.com/keithraphaelkeiji-123/BiyaheTa-Bai** → **Settings** → **Pages** (left menu).
2. Under **Build and deployment**: **Source** = *Deploy from a branch*.
3. **Branch** = `claude/color-panic`, folder = `/docs` → **Save**.
4. Wait 1–2 minutes and refresh the page. GitHub shows the address:
```
https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/
```
5. Open it on your phone. In Chrome: **⋮ menu → Install app** (or *Add to home screen*), or **Settings → Install app** inside the game.

**Updating:** every time the game changes, `/docs` is rebuilt and pushed (a test fails if it is out of date), and GitHub Pages republishes within minutes. Players get the new version within one or two openings of the game (it downloads in the background first).

**Later:** when this branch is merged into `main`, change step 3 to branch `main`, folder `/docs`.

## Option B: itch.io (a games website with its own audience)
1. Create a free account at itch.io → **Upload new project**.
2. **Kind of project:** HTML. Upload `color-panic-web.zip` (the `/docs` folder zipped, with `index.html` at the top).
3. Tick **This file will be played in the browser**. Viewport: 400 × 800, and tick **Mobile friendly** with **Portrait** orientation.
4. Add the texts and screenshots from `store/LISTING.md` and `store/graphics/`, then set **Visibility: Public**.

## Checklist before sharing the link
- [ ] The link opens and you can play a full run on your phone
- [ ] Airplane mode on → the installed app still opens and plays
- [ ] Settings → Language works (Filipino / Cebuano)
- [ ] The privacy page is reachable if you share it (`store/privacy-policy.html`, already accurate for the web version)

## What the web version does NOT have (compared with the Android app)
- No vibration on iPhones (Safari does not support it); Android phones vibrate.
- The share button uses the phone's share sheet where the browser allows it, otherwise it shows the picture to long-press.
- It is not in the Play Store. For that, see `store/RELEASE.md` (the upload key is ready).
