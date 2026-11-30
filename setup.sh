#!/usr/bin/env bash
# One-time setup for the Blender -> Three.js animation workflow.
# Installs: Blender (as the `bpy` Python module, headless) + Three.js/Vite.
# Needs: Python 3.13, Node 20+, ffmpeg (for video export), Playwright+Chromium (for video export).
set -euo pipefail
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade bpy
(cd web && npm install --no-audit --no-fund)
.venv/bin/python -c "import bpy; print('Blender', bpy.app.version_string, 'ready')"
