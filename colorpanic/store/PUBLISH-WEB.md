# Publish the free web version

The web version is the same game as the Android app, built into the repository's `/docs` folder by
`node colorpanic/tools/build-web.js`. It works on any phone or computer, can be **installed to the home screen**,
and keeps working **offline** after the first visit. It costs nothing.

## Main address: Surge (live, no GitHub in the name)
```
https://color-panic.surge.sh
```
Published on December 16, 2026 with a free Surge account under your Gmail. The password is in the private file
`color-panic-surge-LOGIN.txt` that was sent to you (it is **not** in the repository). Surge asked for the account to be
verified by email; tap the link in that email, or the site may be taken down.

**Updating Surge** (on a PC with Node.js):
```
npm install -g surge
node colorpanic/tools/build-web.js
surge ./docs color-panic.surge.sh
```
Surge leaves a `docs/CNAME` file and a `docs/.surge/` folder behind; both are ignored by git.

## Option A: GitHub Pages (already switched on, backup address)
The game is live at:
```
https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/
```
**Short link to share (no username in it):**
```
https://tinyurl.com/colorpanic
```
It forwards to the address above. Made on TinyURL without an account, so it cannot be edited later; if the address ever changes, make a new short link.

How it was done: the built `/docs` folder was pushed to a branch called **`gh-pages`**. GitHub turns Pages on
automatically for that branch name, so no settings click was needed (GitHub reported the build as successful on
December 16, 2026).

Open it on your phone. In Chrome: **⋮ menu → Install app** (or *Add to home screen*), or **Settings → Install app** inside the game.

**If the link ever shows "404":** Settings → Pages → *Deploy from a branch* → Branch `gh-pages`, folder `/ (root)` → Save.

**Updating:** the `gh-pages` branch does **not** update by itself. After a change, rebuild `/docs`, commit, then copy it to `gh-pages`:
```
node colorpanic/tools/build-web.js
git add docs && git commit -m "Rebuild web version"
git push origin "$(git subtree split --prefix docs HEAD):refs/heads/gh-pages"
```
GitHub republishes within minutes. Players get the new version within one or two openings of the game (it downloads in the background first).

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
