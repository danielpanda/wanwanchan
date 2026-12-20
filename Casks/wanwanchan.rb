# Homebrew Cask for WanWan-chan.
#
# Install:
#   brew tap danielpanda/wanwanchan https://github.com/danielpanda/wanwanchan
#   brew install --cask wanwanchan
#
# Upgrade:
#   brew update
#   brew upgrade --cask wanwanchan
cask "wanwanchan" do
  version "0.4.0"
  sha256 "REPLACE_WITH_SHA256_OF_DMG"

  url "https://github.com/danielpanda/wanwanchan/releases/download/v#{version}/WanWan-chan_#{version}_universal.dmg"
  name "WanWan-chan"
  desc "Lightweight pixel pet for the macOS desktop"
  homepage "https://github.com/danielpanda/wanwanchan"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: ">= :big_sur"

  app "WanWan-chan.app"

  caveats <<~EOS
    WanWan-chan is ad-hoc signed (not notarized). If Gatekeeper blocks launching, run:
      xattr -dr com.apple.quarantine /Applications/WanWan-chan.app
  EOS

  zap trash: [
    "~/Library/Application Support/com.wanwanchan.app",
    "~/Library/LaunchAgents/WanWan-chan.plist",
    "~/Library/WebKit/com.wanwanchan.app",
    "~/Library/Caches/com.wanwanchan.app",
  ]
end
