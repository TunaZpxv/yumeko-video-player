#!/usr/bin/env bash
set -euo pipefail

DEST="public/demo/sf.mp4"
if [[ -f "${HOME}/Downloads/sf.mp4" ]]; then
  cp "${HOME}/Downloads/sf.mp4" "$DEST"
  echo "Copied ~/Downloads/sf.mp4 -> $DEST"
else
  echo "Place your 1080p60 showcase video at $DEST (or pass a path as argument)."
  if [[ "${1:-}" != "" && -f "${1:-}" ]]; then
    cp "$1" "$DEST"
    echo "Copied $1 -> $DEST"
  fi
fi
