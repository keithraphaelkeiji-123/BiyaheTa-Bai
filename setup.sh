#!/usr/bin/env bash
# One-time setup for the Blender -> Three.js animation workflow.
# Installs: Blender (as the `bpy` Python module, headless) + texture tools + Three.js/Vite + Remotion.
# Needs: Python 3.13, Node 20+, ffmpeg and Playwright+Chromium (for video export).
set -euo pipefail
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade bpy pillow scipy kokoro-onnx soundfile
mkdir -p .models
[ -f .models/kokoro.onnx ] || curl -sL -o .models/kokoro.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
[ -f .models/voices.bin ] || curl -sL -o .models/voices.bin https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
(cd web && npm install --no-audit --no-fund)
(cd remotion && npm install --no-audit --no-fund)
.venv/bin/python blender/textures.py > /dev/null   # procedural textures used by the .blend files
.venv/bin/python -c "import bpy; print('Blender', bpy.app.version_string, 'ready')"
