# Project rules

## Cartoon shorts
- QUALITY STANDARD (user's choice, from "The Lake That Went Down the Drain"): use these exact settings for EVERY video.
  - Render: `node scripts/speed.mjs '{"post":{"shadow":2048,"dpr":0.5}}' 0.5 <range> <out> 2` (540x960 internal, same
    post chain: ink, lens blur, bloom, NEUTRAL tone, grade, MSAA 4, no grain).
  - Finish: concat the chunks, then `-vf "scale=1080:1920:flags=lanczos" -c:v libx264 -crf 18 -preset slow
    -pix_fmt yuv420p -c:a aac -b:a 192k` (30 fps; keep setpts=N/(30*TB) when joining chunks from different machines).
  - Do not switch back to full-res (scale 1) / shadow 4096 / fixed 9M bitrate renders unless the user asks.
- Every finished video gets a download button. Add it to the "Cartoon Shorts Shelf" page
  (https://claude.ai/artifact/LRkxDjKC1B2R1CHmr5vtUp, source: shorts/shorts_shelf.html): a card with a thumbnail,
  title, length, size and a "Download MP4" link to the file's GitHub raw URL
  (https://github.com/keithraphaelkeiji-123/BiyaheTa-Bai/raw/<branch>/<path>), newest first. Republish the page to the
  same URL (read it first from another session), then also send the MP4 with SendUserFile (display: attach).
- Commit each finished MP4 to the working branch so the raw link works.
- After a video is delivered, start the next one right away without asking: pick a new real-history story yourself
  and use Normal Adam (Kokoro am_adam) unless the user says otherwise.
- Never repeat a topic. Done already: the Emu War and the Great Hanoi Rat Hunt (the user made them themselves), plus every title on the
  shelf (The Lake That Went Down the Drain, Strong, The Sweetest Disaster, Twice, Miss Unsinkable, The Bridge That
  Fell for a Song, The Dancing Plague, The Great Stink, Tarrare's Spy Mission). Check shorts/shorts_shelf.html too.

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
