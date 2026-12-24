#!/usr/bin/env bash
set -euo pipefail

OS="$(uname -s)"
echo "Setting up libmpv & Rust toolchain for $OS..."

if [[ "$OS" == "Darwin" ]]; then
  if ! command -v brew >/dev/null 2>&1; then
    echo "Homebrew is required on macOS: https://brew.sh"
    exit 1
  fi
  brew install mpv rust pkgconf
elif [[ "$OS" == "Linux" ]]; then
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update
    sudo apt-get install -y libmpv-dev mpv libwebkit2gtk-4.1-dev libgtk-3-dev pkg-config
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y mpv-libs-devel webkit2gtk4.1-devel gtk3-devel pkgconf-pkg-config
  elif command -v pacman >/dev/null 2>&1; then
    sudo pacman -S --needed mpv webkit2gtk-4.1 gtk3 pkgconf
  fi
fi

echo "Done! Run 'npm run tauri dev' to launch Yumeko Video Player V2.0."
