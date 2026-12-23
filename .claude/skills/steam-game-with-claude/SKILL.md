---
name: steam-game-with-claude
description: Build a small indie game with Claude and publish it on Steam. Use when the user wants to make a game, prototype a game idea, or ship a game to Steam. Covers tools, the step-by-step build loop, the Steam publishing checklist, and what helps a game sell.
---

# Make a game with Claude and publish it on Steam

## Golden rule
Never build the whole game from one prompt. A full design doc in one go gives broken menus and objects flying around the scene.
Work as the architect: one small task at a time, test it, then move to the next.

## Tools
- Claude Code (Pro works, but long builds hit limits fast; most creators use Max).
- A game engine:
  - Godot (free; scenes and scripts are plain text, so Claude can read and edit them directly; no MCP needed).
  - Unity or Unreal (use an MCP plugin so Claude can drive the editor).
- Blender + Blender MCP for 3D models, rigging and animation.
- Art: this is Claude's weakest area. Use Tripo (image to 3D), an image model for concept art and mockups, or cheap asset packs ($10-20 on the Unity Asset Store).
- $100 for the Steam Direct fee.

## Build loop (follow in order, ask the user before moving to the next step)
1. Research: pick a game the user likes. Research what makes it fun and why it makes money. Keep its core loop, add ONE twist.
2. Detailed prompt: genre, core loop, the feeling the user wants, platform. End with "Do you understand?" and explain the plan back before building anything.
3. Mockups: generate a few screenshots of how the game could look. The user picks one style.
4. Characters and world: build them in separate Blender files (one per character). Tripo makes the model, Claude rigs and animates it.
5. Grey box: test the main mechanic with simple shapes only. If it isn't fun with cubes, it won't be fun with nice art.
6. Juice: screen shake, hit flashes, damage numbers, sounds. Use existing packages instead of reinventing them.
7. Polish: skybox, fill the empty world, a short tutorial level (teach one mechanic per level).
8. Optimize: check triangle counts (bake leaves and grass to textures on planes), and test expensive settings like soft shadows against the frame rate.
9. Refactor: ask for a clean-up pass so the code stays readable.

## What Claude is good and bad at
- Good: code, character controllers, game systems, save systems, menus logic, bug fixing.
- Bad: level design, music, art, and deciding if something is fun.
- Claude can't tell if the game is fun. Real players can. Playtest with real people early and often, and be ready to redesign.

## Publishing on Steam (checklist)
1. Go to partner.steamgames.com and sign in with a Steam account. Accept the distribution agreement. Choose individual or company.
2. Legal name and address, bank details, tax form. The bank account name must match the ID.
3. Identity verification takes 15-30 days, so start it before the game is finished.
4. Pay the $100 Steam Direct fee (recouped after $1,000 adjusted gross revenue).
5. First games: wait 30 days after paying before you can release.
6. Store page: capsule art, trailer, screenshots, short description, tags.
7. The page must be public as "Coming Soon" for at least 2 weeks. That's where wishlists come from, so do it early.
8. AI disclosure (Content Survey): AI used only to help write code doesn't need disclosing. Any AI art, sound or text that players see does. Live-generated AI needs guardrails described.
9. Upload the build. Valve reviews the store page and the build (1-5 days). Then pick a date and release.

## What helps a game sell
- The typical AI-disclosed game with reviews earns about $300; the top 1% of all Steam games take 94% of the revenue. Plan for that.
- Genre: sims and management games sell. Platformers review best but rarely sell. Fishing games are everywhere.
- Use Claude for code and your own or bought art, so no AI disclosure is needed (disclosure alone can cut sales by up to ~53%).
- If you disclose, be honest and specific: "AI-assisted", "reviewed by a human".
- Get the store page up early. About 5,000-7,000 wishlists gets you onto Popular Upcoming. Bring a demo to Steam Next Fest.
- Keep the price low (most AI games sell around $5; players get much harsher above $20).
- Build in public: post progress clips on X. Publishers sometimes reach out and pay per prototype.

## Don'ts
- Don't one-shot the whole game.
- Don't clone someone else's game or IP (AI clones have received cease-and-desist letters).
- Don't hide AI-generated assets players can see.
- Don't skip playtests with real people.
- Don't leave Claude waiting for permission for long tasks; stay nearby or plan approvals.
