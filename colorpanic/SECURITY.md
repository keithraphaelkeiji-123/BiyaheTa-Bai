# COLOR PANIC: security

COLOR PANIC is an offline game with no accounts, no ads and no servers, so there is very little an attacker could reach. These protections keep it that way. Each one has an automated test or a build check where that is possible.

## Android app (`android/`)
| Protection | Where | Why |
|---|---|---|
| **No INTERNET permission** | `AndroidManifest.xml` | The app cannot send or receive anything over the network. |
| **Game served from `https://appassets.androidplatform.net/assets/` by WebViewAssetLoader** | `MainActivity.java` | Google's recommended way to show bundled web files. File access is switched **off** (`setAllowFileAccess(false)`), so a page can never read files on the phone. |
| **Navigation allowlist** | `MainActivity.java` (`isGameUrl`) | Only the bundled game may load. Any other address is blocked, and any other request gets a 403. |
| **Hardened JavaScript bridge** (`window.CPShare`) | `MainActivity.java` | Answers only while the game page is shown. Accepts only a real PNG (checked signature, at most 8 MB) and at most 300 characters of plain text. Writes only to one fixed file in the app's private cache. Shared through a FileProvider with a temporary read grant, never a public file. |
| **No pop-ups, geolocation or mixed content** | `MainActivity.java` | Settings the game does not need are off. |
| **Cleartext traffic refused** | `usesCleartextTraffic="false"` | Belt and braces, in case network access is ever added. |
| **Backups contain only game progress** | `res/xml/backup_rules.xml`, `data_extraction_rules.xml` | Scores and settings move to a new phone; nothing else is backed up. |
| **Release build shrunk and obfuscated by R8** | `app/build.gradle`, `proguard-rules.pro` | Smaller app, harder to tamper with. Only the two bridge methods are kept by name. |
| **Signing key never in the repository** | `.gitignore` (`*.jks`, `keystore.properties`) and GitHub secrets | The upload key lives only in GitHub secrets and your backup. CI writes it with private file permissions and deletes it after every build. |

## The game page (`web/`)
| Protection | Where | Why |
|---|---|---|
| **Content-Security-Policy** | `index.html` | Only the game's own script files run. Inline scripts and event handlers are blocked, and so are network connections (`connect-src` allows only `data:`/`blob:` for the share picture), plugins, frames and forms. Tested: injected `onerror=` code does not run, and `fetch()` to a website fails. |
| **Save data is cleaned on load** | `storage.js` (`clean`) | A corrupted or hand-edited save is forced back into shape: numbers clamped, unknown ids and mission types dropped, dates checked. Tested with a save full of injected HTML. |
| **Text escaped before it goes into HTML** | `ui.js` (`esc`) | Values that come from the save are escaped, so they can't add HTML to the page. |
| **No third-party code** | whole `web/` folder | No libraries, no CDNs, no analytics. Everything the app runs is in this repository. |

## New in 2.0
| Item | Why it is safe |
|---|---|
| **Challenge codes** | A code is 6 letters/digits with a check character; the input is parsed with a strict pattern and never put into the page as HTML. Codes create challenges locally: nothing is sent anywhere. Scores typed after a code are on the honour system and only affect the comparison text. |
| **Sharing a code** | Uses the phone's share sheet (Android bridge `shareText`, same checks as the picture: only while the game page is shown, 300 characters max) or the clipboard after your tap. |
| **More saved data** (achievements, records, ghosts, codes, power-ups, weekly goals) | Every new field is cleaned on load (`storage.js`): unknown ids dropped, numbers clamped (power-ups 0–5), lists capped (10 records, 600 ghost points, 20 codes). Tested with a tampered save. |
| **Leaderboard** | Local only. The online "provider" slot is empty and the app still has no INTERNET permission (see `docs/LEADERBOARD.md`). |

## New in 2.3: backup codes (`web/js/backup.js`)
| Item | Why it is safe |
|---|---|
| **No accounts, no server** | Logging in with email would need a server holding everyone's emails and progress, which is the thing that gets hacked. Instead progress becomes a code the player keeps. The app still has **no INTERNET permission** and the page's security policy still blocks all network requests. |
| **Email it to me** | The address is only put into a `mailto:` link for the player's own mail app, then cleared from the screen. It is never written to storage (tested). Addresses are checked with a strict pattern; anything odd (line breaks, commas, `<`, header injection such as `Bcc:`) leaves the "To" field empty. The Android app hands `mailto:` links, and only those, to the mail app (`MainActivity.openMail`: only from the game page, 100 000 characters max, address checked again). |
| **Restoring a code** | A pasted code is untrusted: max 200 000 characters, a checksum catches typos and cut-off codes, the JSON is parsed (never run), then cleaned exactly like a save (`Storage.fromObject` → `clean`): unknown fields dropped, numbers clamped, ids checked, lists capped (challenge codes now capped at 100). A forged "booby-trapped" code with HTML, huge numbers and `__proto__` keys is tested. The restore screen shows level, best score, games and trophies and asks before replacing anything. |
| **What the code contains** | Only game progress and settings. No name, email, device or location data. Anyone holding a code can copy that progress, which the screen tells the player. |
| **Checksum is not a lock** | Someone can edit their own code to cheat. That only affects their own phone: there are no online leaderboards. |

## Build pipeline (`.github/`)
| Protection | Why |
|---|---|
| `permissions: contents: read` | The workflow token can't push, comment or change settings. |
| Actions pinned to commit hashes | A moved or hijacked tag can't change what runs. |
| `persist-credentials: false` on checkout | The token isn't left on disk for later steps. |
| Gradle wrapper validation | The build stops if `gradle-wrapper.jar` isn't an official Gradle release. |
| `npm ci --ignore-scripts` + `package-lock.json` + `npm audit` | Test tools are installed at exact, locked versions without running install scripts, and checked for known vulnerabilities. |
| Dependabot (`.github/dependabot.yml`) | Monthly pull requests for new versions of actions, npm tools and Android libraries. |

## Not covered / your part
- **Keep the upload key safe.** Losing it, or someone else getting it, is the biggest real risk for a Play Store app. Enable **Play App Signing** in Play Console (the default for new apps), so Google holds the final signing key and a lost upload key can be reset.
- **Turn on two-factor authentication** for your Google and GitHub accounts.
- Players can always change their own save or their phone's clock. That only affects their own scores, because there are no online leaderboards.

## Reporting a problem
Contact the email address on the Play Store listing.
