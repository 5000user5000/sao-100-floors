#!/usr/bin/env bash
# Rebuild all floor-027 PBR models from scratch (reproducible).
# Usage: bash docs/demos/floor-027/scripts/build_all.sh [raw_dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
RAW="${1:-/tmp/f27raw}"
MODELS="$HERE/../models"
python3 "$HERE/extract_embedded_glb.py" --out /tmp/f27orig || echo "extract skipped"
blender -b --factory-startup -P "$HERE/build_f027_models.py" -- --out "$RAW" --tex-size 512
blender -b --factory-startup -P "$HERE/build_f027_landmarks.py" -- --out "$RAW" --tex-size 512
python3 "$HERE/compress_f027_models.py" --raw "$RAW" --out "$MODELS"
python3 "$HERE/verify_f027_models.py" "$MODELS"
python3 "$HERE/make_f027_manifest.py" --models "$MODELS"
