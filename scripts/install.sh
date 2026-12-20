#!/usr/bin/env bash
# Installs or updates WanWan-chan on macOS from GitHub Releases.
# usage:
#   curl -fsSL https://raw.githubusercontent.com/danielpanda/wanwanchan/main/scripts/install.sh | bash
# env:
#   WANWANCHAN_REPO=danielpanda/wanwanchan  VERSION=latest|vX.Y.Z  INSTALL_DIR=/Applications  NO_LAUNCH=0
set -euo pipefail

if [ "$(uname -s)" != "Darwin" ]; then
  echo "error: WanWan-chan is macOS only." >&2
  exit 1
fi

REPO="${WANWANCHAN_REPO:-danielpanda/wanwanchan}"
VERSION="${VERSION:-latest}"
INSTALL_DIR="${INSTALL_DIR:-/Applications}"
NO_LAUNCH="${NO_LAUNCH:-0}"

if [ "$(uname -m)" = "arm64" ]; then
  HOST_ARCH="aarch64"
else
  HOST_ARCH="x86_64"
fi

if [ "$VERSION" = "latest" ]; then
  API_URL="https://api.github.com/repos/${REPO}/releases/latest"
else
  API_URL="https://api.github.com/repos/${REPO}/releases/tags/${VERSION}"
fi

echo "Fetching release info from ${REPO} (${VERSION})..."
JSON=$(curl -fsSL -H "Accept: application/vnd.github+json" "$API_URL")

TAG=$(echo "$JSON" | grep -m1 '"tag_name"' | sed -E 's/.*"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')
URLS=$(echo "$JSON" | grep '"browser_download_url"' | sed -E 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')

DMG_URL=$(echo "$URLS" | grep -m1 '_universal\.dmg$' || true)
if [ -z "$DMG_URL" ]; then
  DMG_URL=$(echo "$URLS" | grep -m1 "_${HOST_ARCH}\.dmg$" || true)
fi
if [ -z "$DMG_URL" ]; then
  DMG_URL=$(echo "$URLS" | grep -m1 '\.dmg$' || true)
fi
if [ -z "$DMG_URL" ]; then
  echo "error: no .dmg asset found in release ${TAG:-$VERSION} of ${REPO}." >&2
  exit 1
fi

SHA_URL=$(echo "$URLS" | grep -Fx "${DMG_URL}.sha256" || true)

TMP=$(mktemp -d)
MNT="$TMP/mnt"
mkdir -p "$MNT"
trap 'hdiutil detach "$MNT" -force >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT

DMG="$TMP/$(basename "$DMG_URL")"
echo "Downloading $(basename "$DMG_URL")..."
curl -fL --progress-bar "$DMG_URL" -o "$DMG"

if [ -n "$SHA_URL" ]; then
  echo "Verifying SHA256 checksum..."
  EXPECTED=$(curl -fsSL "$SHA_URL" | awk '{print $1}')
  ACTUAL=$(shasum -a 256 "$DMG" | awk '{print $1}')
  if [ "$EXPECTED" != "$ACTUAL" ]; then
    echo "error: checksum mismatch! expected=$EXPECTED actual=$ACTUAL" >&2
    exit 1
  fi
fi

if pgrep -x "WanWan-chan" >/dev/null 2>&1; then
  echo "Closing running WanWan-chan..."
  osascript -e 'tell application "WanWan-chan" to quit' >/dev/null 2>&1 || true
  for _ in 1 2 3 4 5 6; do
    pgrep -x "WanWan-chan" >/dev/null 2>&1 || break
    sleep 0.5
  done
  pkill -x "WanWan-chan" >/dev/null 2>&1 || true
fi

echo "Installing to ${INSTALL_DIR}/WanWan-chan.app..."
hdiutil attach "$DMG" -mountpoint "$MNT" -nobrowse -quiet
rm -rf "${INSTALL_DIR}/WanWan-chan.app"
ditto "$MNT/WanWan-chan.app" "${INSTALL_DIR}/WanWan-chan.app"
xattr -dr com.apple.quarantine "${INSTALL_DIR}/WanWan-chan.app" 2>/dev/null || true
hdiutil detach "$MNT" -quiet

echo "Installed WanWan-chan ${TAG} to ${INSTALL_DIR}/WanWan-chan.app"
if [ "$NO_LAUNCH" != "1" ]; then
  open "${INSTALL_DIR}/WanWan-chan.app"
fi
