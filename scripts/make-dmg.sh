#!/usr/bin/env bash
# Builds a UDZO DMG from a built WanWan-chan.app bundle and writes a matching .sha256 file.
# usage: [APP_PATH=...] [DMG_ARCH=universal|aarch64|x86_64] scripts/make-dmg.sh
set -euo pipefail
cd "$(dirname "$0")/.."

B="src-tauri/target/release/bundle"
if [ -n "${APP_PATH:-}" ]; then
  APP="$APP_PATH"
  if [ -n "${DMG_ARCH:-}" ]; then
    ARCH="$DMG_ARCH"
  elif [ "$(uname -m)" = "arm64" ]; then
    ARCH="aarch64"
  else
    ARCH="x86_64"
  fi
elif [ -d "src-tauri/target/universal-apple-darwin/release/bundle/macos/WanWan-chan.app" ]; then
  APP="src-tauri/target/universal-apple-darwin/release/bundle/macos/WanWan-chan.app"
  ARCH="universal"
else
  APP="$B/macos/WanWan-chan.app"
  if [ "$(uname -m)" = "arm64" ]; then
    ARCH="aarch64"
  else
    ARCH="x86_64"
  fi
fi

if [ ! -d "$APP" ]; then
  echo "error: app bundle not found at $APP" >&2
  echo "run 'npm run dmg' or build the .app bundle first." >&2
  exit 1
fi

VER=$(grep -m1 '"version"' src-tauri/tauri.conf.json | sed -E 's/.*: *"([^"]+)".*/\1/')
OUT="$B/dmg/WanWan-chan_${VER}_${ARCH}.dmg"
APP_MB=$(du -sm "$APP" | awk '{print $1}')
SIZE_MB=$((APP_MB + 24))
if [ "$SIZE_MB" -lt 40 ]; then SIZE_MB=40; fi

TMP=$(mktemp -d)
MNT="$TMP/mnt"
mkdir -p "$B/dmg" "$MNT"
rm -f "$OUT" "${OUT}.sha256"
trap 'hdiutil detach "$MNT" -force >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT

hdiutil create -size "${SIZE_MB}m" -fs HFS+ -volname "WanWan-chan" "$TMP/rw.dmg" >/dev/null
hdiutil attach "$TMP/rw.dmg" -mountpoint "$MNT" -nobrowse >/dev/null
ditto "$APP" "$MNT/WanWan-chan.app"
ln -s /Applications "$MNT/Applications"
sync
hdiutil detach "$MNT" >/dev/null
hdiutil convert "$TMP/rw.dmg" -format UDZO -imagekey zlib-level=9 -o "$OUT" >/dev/null

(cd "$(dirname "$OUT")" && shasum -a 256 "$(basename "$OUT")" > "$(basename "$OUT").sha256")
echo "$OUT"
