param(
  [string]$Target = "",
  [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$configRoot = if ($env:OPENCODE_CONFIG) { $env:OPENCODE_CONFIG } else { Join-Path $env:USERPROFILE ".config\opencode" }
if (-not $Target) {
  $Target = Join-Path $configRoot "plugins\file-attach"
}

if ($Uninstall) {
  if (Test-Path -LiteralPath $Target) {
    Remove-Item -LiteralPath $Target -Recurse -Force
    Write-Host "Removed $Target"
    Write-Host "Restart OpenCode to unload the plugin."
  }
  else {
    Write-Host "Nothing to remove at $Target"
  }
  exit 0
}

foreach ($file in @("tui.tsx", "pick.ps1", "clipboard.ps1", "LICENSE")) {
  $path = Join-Path $source $file
  if (-not (Test-Path -LiteralPath $path)) {
    throw "Missing $file next to install.ps1. Run the script from the cloned repository."
  }
}

New-Item -ItemType Directory -Force -Path $Target | Out-Null
foreach ($file in @("tui.tsx", "pick.ps1", "clipboard.ps1", "LICENSE")) {
  Copy-Item -LiteralPath (Join-Path $source $file) -Destination (Join-Path $Target $file) -Force
}

Write-Host ""
Write-Host "opencode-file-attach installed"
Write-Host "  plugin: $Target"
Write-Host "  open:   Alt+A, or Ctrl+P -> Attach files or folder, or /attach"
Write-Host "  paste:  Ctrl+V for clipboard images and copied files (Windows hook included)"
Write-Host "  next:   close and reopen the OpenCode TUI so the plugin and clipboard helper load"
Write-Host "          (opencode reload does not respawn the TUI plugin on Windows)"
Write-Host ""
