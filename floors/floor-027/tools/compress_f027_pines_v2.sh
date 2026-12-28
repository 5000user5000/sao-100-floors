#!/usr/bin/env bash
# Compress the raw Blender pine exports: MASK cutout, WebP textures, tangents, meshopt.
# Usage: compress_f027_pines_v2.sh <raw_dir> <out_dir>
set -euo pipefail
RAW=${1:-/tmp/f27pines/raw}
OUT=${2:-$(dirname "$0")/../../../docs/demos/floor-027/models/batch2}
HERE=$(dirname "$0")
TMP=$(mktemp -d)
for n in tree_foliage_v1 tree_pine_broad tree_pine_windswept; do
  for suffix in "" "_low"; do
    src="$RAW/$n$suffix.glb"
    cp "$src" "$TMP/a.glb"
    python3 "$HERE/set_pine_mask.py" "$TMP/a.glb"
    if [ -n "$suffix" ]; then
      gltf-transform resize "$TMP/a.glb" "$TMP/b.glb" --width 256 --height 256 >/dev/null
      q=80
    else
      cp "$TMP/a.glb" "$TMP/b.glb"
      q=72
    fi
    gltf-transform webp "$TMP/b.glb" "$TMP/c.glb" --quality $q --effort 100 >/dev/null
    gltf-transform tangents "$TMP/c.glb" "$TMP/d.glb" >/dev/null
    gltf-transform meshopt "$TMP/d.glb" "$OUT/$n$suffix.glb" --level high >/dev/null
    python3 "$HERE/set_pine_mask.py" "$OUT/$n$suffix.glb"
    ls -l "$OUT/$n$suffix.glb"
  done
done
rm -rf "$TMP"
