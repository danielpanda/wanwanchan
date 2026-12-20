#!/usr/bin/env bash
# Builds WanWan-chan.app (universal or native) and packages it into a DMG + .sha256.
# usage: scripts/build-dmg.sh [--universal|--native]
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"

TARGET_MODE="${DMG_TARGET:-auto}"
for arg in "$@"; do
  case "$arg" in
    --universal) TARGET_MODE="universal" ;;
    --native) TARGET_MODE="native" ;;
    *)
      echo "error: unknown option '$arg' (expected --universal or --native)" >&2
      exit 1
      ;;
  esac
done

INSTALLED=$(rustup target list --installed 2>/dev/null || true)
HAS_ARM=0
HAS_X86=0
echo "$INSTALLED" | grep -qx "aarch64-apple-darwin" && HAS_ARM=1
echo "$INSTALLED" | grep -qx "x86_64-apple-darwin" && HAS_X86=1

if [ "$TARGET_MODE" = "auto" ]; then
  if [ "$HAS_ARM" -eq 1 ] && [ "$HAS_X86" -eq 1 ]; then
    TARGET_MODE="universal"
  else
    TARGET_MODE="native"
    echo "note: x86_64-apple-darwin target not installed; building native arch."
    echo "      to build universal DMGs: rustup target add aarch64-apple-darwin x86_64-apple-darwin"
  fi
fi

if [ "$TARGET_MODE" = "universal" ]; then
  if [ "$HAS_ARM" -ne 1 ] || [ "$HAS_X86" -ne 1 ]; then
    echo "error: universal build requires both Rust targets." >&2
    echo "run: rustup target add aarch64-apple-darwin x86_64-apple-darwin" >&2
    exit 1
  fi
  npm run tauri build -- --target universal-apple-darwin --bundles app
  APP="src-tauri/target/universal-apple-darwin/release/bundle/macos/WanWan-chan.app"
  ARCH="universal"
else
  npm run tauri build -- --bundles app
  APP="src-tauri/target/release/bundle/macos/WanWan-chan.app"
  if [ "$(uname -m)" = "arm64" ]; then
    ARCH="aarch64"
  else
    ARCH="x86_64"
  fi
fi

DMG=$(APP_PATH="$APP" DMG_ARCH="$ARCH" ./scripts/make-dmg.sh)
SHA_FILE="${DMG}.sha256"
SHA=$(awk '{print $1}' "$SHA_FILE")

echo
echo "App:    $APP"
echo "DMG:    $DMG"
echo "SHA256: $SHA"
echo "File:   $SHA_FILE"
