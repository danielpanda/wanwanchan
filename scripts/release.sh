#!/usr/bin/env bash
# Builds WanWan-chan DMG + .sha256, updates Casks/wanwanchan.rb, and optionally publishes to GitHub Releases.
# usage: scripts/release.sh [--publish] [--draft] [--skip-build] [--universal|--native]
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"

PUBLISH=0
DRAFT=0
SKIP_BUILD=0
BUILD_ARGS=()

for arg in "$@"; do
  case "$arg" in
    --publish) PUBLISH=1 ;;
    --draft) DRAFT=1 ;;
    --skip-build) SKIP_BUILD=1 ;;
    --universal|--native) BUILD_ARGS+=("$arg") ;;
    *)
      echo "error: unknown option '$arg'" >&2
      echo "usage: scripts/release.sh [--publish] [--draft] [--skip-build] [--universal|--native]" >&2
      exit 1
      ;;
  esac
done

node scripts/sync-version.mjs
VER=$(grep -m1 '"version"' src-tauri/tauri.conf.json | sed -E 's/.*: *"([^"]+)".*/\1/')

if [ "$SKIP_BUILD" -eq 0 ]; then
  if [ "${#BUILD_ARGS[@]}" -gt 0 ]; then
    bash scripts/build-dmg.sh "${BUILD_ARGS[@]}"
  else
    bash scripts/build-dmg.sh
  fi
fi

DMG=$(ls -t "src-tauri/target/release/bundle/dmg/WanWan-chan_${VER}_"*.dmg 2>/dev/null | head -1 || true)
if [ -z "$DMG" ] || [ ! -f "$DMG" ]; then
  echo "error: no DMG found for version $VER in src-tauri/target/release/bundle/dmg/" >&2
  exit 1
fi

SHA_FILE="${DMG}.sha256"
if [ ! -f "$SHA_FILE" ]; then
  (cd "$(dirname "$DMG")" && shasum -a 256 "$(basename "$DMG")" > "$(basename "$DMG").sha256")
fi
SHA=$(awk '{print $1}' "$SHA_FILE")
BASE=$(basename "$DMG" .dmg)
ARCH="${BASE#WanWan-chan_${VER}_}"

# Update Casks/wanwanchan.rb in place
if [ -f "Casks/wanwanchan.rb" ]; then
  sed -i '' -E \
    -e "s/^([[:space:]]*version \")[^\"]+(\")/\1${VER}\2/" \
    -e "s/^([[:space:]]*sha256 \")[^\"]+(\")/\1${SHA}\2/" \
    -e "s#(releases/download/v#\\{version\\}/WanWan-chan_#\\{version\\}_)[^.]+(\\.dmg)#\\1${ARCH}\\2#" \
    "Casks/wanwanchan.rb"
fi

echo
echo "Version: $VER ($ARCH)"
echo "DMG:     $DMG"
echo "SHA256:  $SHA"
echo "Cask:    Casks/wanwanchan.rb updated"

if [ "$PUBLISH" -eq 0 ]; then
  echo
  echo "Dry run complete. To publish to GitHub Releases, run: npm run release:github"
  exit 0
fi

if ! command -v gh >/dev/null 2>&1; then
  echo "error: GitHub CLI (gh) is not installed. Run: brew install gh" >&2
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "error: gh is not authenticated. Run: gh auth login" >&2
  exit 1
fi

REMOTE_URL=$(git remote get-url origin 2>/dev/null || echo "")
REPO=$(echo "$REMOTE_URL" | sed -E 's#.*github\.com[:/]([^/]+/[^/.]+)(\.git)?$#\1#')
if [ -z "$REPO" ] || [ "$REPO" = "$REMOTE_URL" ]; then
  REPO="danielpanda/wanwanchan"
fi

TAG="v${VER}"
if gh release view "$TAG" >/dev/null 2>&1; then
  echo "Uploading assets to existing release $TAG ($REPO)..."
  gh release upload "$TAG" "$DMG" "$SHA_FILE" --clobber
else
  echo "Creating release $TAG ($REPO)..."
  CREATE_ARGS=("$TAG" "$DMG" "$SHA_FILE" --title "WanWan-chan ${TAG}" --generate-notes)
  if [ "$DRAFT" -eq 1 ]; then
    CREATE_ARGS+=(--draft)
  fi
  gh release create "${CREATE_ARGS[@]}"
fi

echo
echo "Published $TAG to https://github.com/${REPO}/releases/tag/${TAG}"
echo
echo "Install / update via curl:"
echo "  curl -fsSL https://raw.githubusercontent.com/${REPO}/main/scripts/install.sh | bash"
echo
echo "Install / update via Homebrew:"
echo "  brew tap ${REPO} https://github.com/${REPO}"
echo "  brew install --cask wanwanchan"
echo "  brew upgrade --cask wanwanchan"
echo
echo "Reminder: commit and push the updated Casks/wanwanchan.rb so brew upgrade picks up ${VER}."
