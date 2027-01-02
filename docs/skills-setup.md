# Setting up the two video skills

The skill files come from other creators, so they are not in this public repository. Get the zips from the user again on a fresh container.

## blocky-3d-story-video
- Unzip the `.skill` file into `.claude/skills/`, copy its `template/` to `blocky-studio/`, and copy `extra-sounds/*.wav` into `blocky-studio/sfx/`.
- In `blocky-studio/`: `npm install`, `python3 -m venv .venv`, `.venv/bin/python -m pip install -r requirements.txt`. Use `.venv/bin/python`, not `.venv/Scripts/python`.
- Without a graphics card use `--gl=swangle --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`.
- `align.py` downloads a speech model: set `HF_HUB_DISABLE_XET=1`, and allow `huggingface.co` and `us.aws.cdn.hf.co`.

## aura-reel
- Unzip into `.claude/skills/aura-reel/` and copy `engine/` to `reel/engine/`.
- Without a graphics card, `gpuArgs` in `reel/engine/tools.mjs` must return `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --no-sandbox`. Set `SHELL_EXE` to the browser path above, then run `node setup.mjs`.
- The song is copyrighted: never commit it.

Both follow `docs/quality-control.md`.
