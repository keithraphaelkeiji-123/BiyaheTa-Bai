# Project rules

## Ponytail (user, Dec 26 2026: "Use ponytail everytime")
- Work in Ponytail mode (level full) for every coding task: load the `ponytail:ponytail` skill at the start of a session, write the smallest
  complete change, reuse what the studio already has. The plugin is turned on in .claude/settings.json.
- It is about CODE only. It never shortens the video work: every quality rule, check and review below still applies in full.

## Replies (user, Dec 27 2026)
- Keep every reply short. First line = the answer or the next action. No preamble, no recap, no "hope this helps".
- Extra items get one line at the end. State errors plainly: cause, then fix. Go longer only when the user asks to explain.

## Starting in a new session (user, Dec 27 2026: "we will start over again")
- Everything lives on the branch `claude/hello-o3nhs3` (main only has a README): check it out first, then read this file and shorts/scripts/youtube_schedule.md.
- My render and checking helpers are in shorts/studio/scripts/helpers (results go to $OUT, default /tmp/shorts_qa): still2.sh (stills), bstrips.sh + sheets.py
  (every 10th frame), blink.py (blinking pixels), render_booth.sh (template for the full render), shelfcard.py (new shelf card).
- Voice, posting and story checks need the ElevenLabs, Buffer and vidIQ connectors. Buffer: organization 6b2d20741053966a7fc86aba, YouTube channel 6b2d213e01be4a856cde3915.

## Cartoon shorts
- BEFORE ANY VIDEO WORK (script, build, remake, check, render, delivery, shelf): read shorts/VIDEO_RULES.md in full, once per session. Every rule in it is still a must;
  it was only moved out of this file (Jan 2 2027) because this file is loaded into every session and the user wants to save usage. New video lessons go THERE, not here.
- PAUSED: start no new video and no remake until the user asks. Crash at Crush stays parked. The daily posts go on.
- Never repeat a topic: the list is at the end of shorts/VIDEO_RULES.md.
- Save usage: read only the lines you need of a file, never the same file twice, keep command output short, make one contact sheet instead of many single pictures.
- YOUTUBE POSTING (user, Dec 24 2026): post only as YouTube SHORTS, never as a regular video (Buffer: youtube.type "short"). After posting,
  check that youtube.com/shorts/<id> opens without redirecting. DAILY POST (user, Dec 25 2026): post 1 Short EVERY DAY
  at 10:00 pm PHILIPPINE TIME (ALWAYS Philippine time, UTC+8, write dueAt as T22:00:00+08:00; Buffer's own account time zone says Seoul,
  ignore it). TWO A DAY (user, Jan 1 2027: "post ob my youtube channel 2x now"): the 10 pm post stays on Buffer, the second goes out at 11 pm Philippine
  time straight through vidIQ (vidiq_video_upload with the GitHub raw link, draft, the user approves the draft, publish; free, account UC0fLqFXXS0NKRd1crobKwfw),
  because Buffer refuses posts over its daily limit. Schedule each delivered video on the next free night (mode customScheduled, public, made by me and passed the checks);
  Buffer free plan holds 10 scheduled posts. The log is shorts/scripts/youtube_schedule.md: update it with every post.
- REUPLOAD UNDER 1K (user, Jan 1 2027): a Short that is still under 1,000 views 7 days after posting is uploaded again ONCE, in a free slot of the two a day.
  If the second upload stays under 1,000 too, leave it. Keep the first upload (delete nothing without asking). Log it in youtube_schedule.md. This is the one exception to "never repeat a topic".
  Views: the accessibilityText on youtube.com/@kitkeiji/shorts has them for free.

## When the user sends a historical YouTube Shorts script (their own process, follow exactly)
1. Fact-check everything: every date, name, place, number, quote and event, against reliable sources (museums,
   archives, government sites, academic sources, reputable historians). Never assume the script is correct; flag myths,
   exaggerations, misleading statements and unsupported claims.
2. Be strict: don't just agree. Say directly what is wrong; explain what is technically true but misleading. Never
   invent details to make the story more interesting.
3. Preserve the story: keep their style, structure, hook, suspense, pacing and punchline; only rewrite sentences that
   need correction or improvement.
4. Fact-check report: separate Confirmed facts / Incorrect claims / Needs clarification; explain important corrections;
   include links to the sources.
5. YouTube Shorts output: a catchy title and an engaging description with hashtags, each in its own separately
   copyable code block.
6. Final verdict: a score out of 10, whether it is historically reliable and ready to publish; be honest, even if it
   needs a rewrite.
Priority: historical accuracy first, storytelling second. Never sacrifice the truth for entertainment.
