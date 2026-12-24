$ErrorActionPreference = "Stop"
Write-Host "Installing libmpv-2.dll and Rust prerequisites for Windows..."
if (Get-Command winget -ErrorAction SilentlyContinue) {
  winget install --id Rustlang.Rustup -e --source winget
  winget install --id shinchiro.mpv -e --source winget
} else {
  Write-Host "Please install Rustup (https://rustup.rs) and place libmpv-2.dll next to the executable or on PATH."
}
