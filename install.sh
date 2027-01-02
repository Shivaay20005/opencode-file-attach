#!/usr/bin/env bash
# Installs opencode-file-attach into the OpenCode plugin directory.
#
#   ./install.sh                              -> ~/.config/opencode/plugins/file-attach
#   ./install.sh /path/to/plugins/file-attach
#   OPENCODE_CONFIG=/custom ./install.sh
#   ./install.sh --uninstall
#
# Re-running overwrites the installed copy. Your OpenCode config is not touched.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_ROOT="${OPENCODE_CONFIG:-$HOME/.config/opencode}"
DEFAULT_TARGET="$CONFIG_ROOT/plugins/file-attach"

if [[ "${1:-}" == "--uninstall" ]]; then
  TARGET="${2:-$DEFAULT_TARGET}"
  if [[ -d "$TARGET" ]]; then
    rm -rf "$TARGET"
    echo "Removed $TARGET"
    echo "Restart OpenCode to unload the plugin."
  else
    echo "Nothing to remove at $TARGET"
  fi
  exit 0
fi

TARGET="${1:-$DEFAULT_TARGET}"

for file in tui.tsx pick.ps1 clipboard.ps1 LICENSE; do
  if [[ ! -f "$ROOT/$file" ]]; then
    echo "Missing $file next to install.sh. Run this from a clone of the repository." >&2
    exit 1
  fi
done

mkdir -p "$TARGET"
install -m 644 "$ROOT/tui.tsx"        "$TARGET/tui.tsx"
install -m 644 "$ROOT/pick.ps1"       "$TARGET/pick.ps1"
install -m 644 "$ROOT/clipboard.ps1"  "$TARGET/clipboard.ps1"
install -m 644 "$ROOT/LICENSE"        "$TARGET/LICENSE"

echo
echo "opencode-file-attach installed"
echo "  plugin: $TARGET"
echo "  open:   Alt+A, or Ctrl+P -> Attach files or folder, or /attach"
echo "  paste:  Ctrl+V for clipboard images and copied files"
echo "  next:   close and reopen the OpenCode TUI so the plugin loads"
echo "          (opencode reload does not respawn the TUI plugin)"
echo
