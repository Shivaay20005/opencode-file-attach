# opencode-file-attach

[![CI](https://github.com/Shivaay20005/opencode-file-attach/actions/workflows/ci.yml/badge.svg)](https://github.com/Shivaay20005/opencode-file-attach/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-3b82f6.svg)](LICENSE)
[![OpenCode TUI plugin](https://img.shields.io/badge/OpenCode-TUI%20plugin-ff7a1a.svg)](https://github.com/sst/opencode)

![opencode-file-attach](docs/assets/hero.svg)

A native file picker for the OpenCode terminal prompt. Press one shortcut, pick files or a folder from your OS, and get their paths into the prompt without leaving the TUI.

## Shortcuts

| Open attach | How |
|---|---|
| **Fastest** | **`Alt+A`** anywhere in the OpenCode TUI |
| **Command palette** | **`Ctrl+P`** → type `Attach` → **Attach files or folder** |
| **Slash command** | `/attach` or `/file` in the prompt |
| **Mouse** | Click **`+ attach`** at the bottom-right of the prompt |
| **Paste clipboard** | **`Ctrl+V`** in the prompt for a clipboard image or copied files |

The command is registered with `palette: true` and `suggested: true`, so it appears in the OpenCode command palette (`Ctrl+P`) and is promoted in discovery.

![Attach flow](docs/assets/flow.svg)

## What it does

- Opens the native file dialog on Windows, macOS, or Linux.
- Lets you pick **Files** (multi-select, all file types) or a **Folder**.
- Inserts picked paths into the active prompt through OpenCode's own paste path.
- Images, PDFs, and videos become attachment chips; every other file is inserted as a path.
- **`Ctrl+V`** captures a clipboard image (PNG/bitmap) or copied files, attaches them, and restores the original clipboard afterward.
- Restores your previous clipboard after the paste.

No config editing, no model calls, no background service. One plugin file and two small helper scripts.

## Install

### Windows (PowerShell)

```powershell
git clone https://github.com/Shivaay20005/opencode-file-attach.git
cd opencode-file-attach
.\install.ps1
```

If PowerShell blocks local scripts:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

### macOS / Linux

```bash
git clone https://github.com/Shivaay20005/opencode-file-attach.git
cd opencode-file-attach
chmod +x install.sh
./install.sh
```

### Custom plugin location

```powershell
# Windows
.\install.ps1 -Target "D:\tools\opencode\plugins\file-attach"
```

```bash
# macOS / Linux
./install.sh "/path/to/opencode/plugins/file-attach"
OPENCODE_CONFIG=/custom/config ./install.sh
```

Uninstall:

```powershell
.\install.ps1 -Uninstall
```

```bash
./install.sh --uninstall
```

Then reload or restart OpenCode:

```bash
opencode reload
```

The installer copies `tui.tsx`, `pick.ps1`, `clipboard.ps1`, and `LICENSE` into:

```
~/.config/opencode/plugins/file-attach/
```

OpenCode is not modified anywhere else.

## Use

1. Press **`Alt+A`**, open **`Ctrl+P`** and choose **Attach files or folder**, type **`/attach`**, or click **`+ attach`**.
2. Choose **Files** or **Folder**.
3. Pick in the native dialog.
4. The paths are pasted into your prompt. Send the message when ready.
5. Or copy an image/files and press **`Ctrl+V`** directly in the prompt. The image becomes an attachment chip and your previous clipboard comes back after paste.

![Flow](docs/assets/flow.svg)

Limits and behavior:

- Up to **32** paths per pick, **4096** characters per path.
- Cancelled dialogs leave the prompt untouched.
- Folder mode inserts the folder path as text.
- File mode accepts any file. OpenCode decides what it can attach or read; the plugin only supplies paths.
- Your old clipboard is restored only if the clipboard still holds the inserted paths after the paste.

## Platform support

| Platform | File dialog | Clipboard bridge + `Ctrl+V` image paste | Requirements |
|---|---|---|---|
| Windows | PowerShell + WinForms | persistent PowerShell helper (`clipboard.ps1`): images, copied files, text via `Get-Clipboard`/`Set-Clipboard` | Windows PowerShell 5.1+ (built in) |
| macOS | `osascript` | `osascript` PNG/TIFF capture + `pbpaste`/`pbcopy` text | Built in |
| Linux | `zenity`, `kdialog`, or `yad` | `wl-paste`/`wl-copy` or `xclip`/`xsel` image capture + text | At least one dialog tool and one clipboard tool |

Linux packages, depending on your distro and display server:

```bash
# Debian / Ubuntu
sudo apt install zenity wl-clipboard

# Fedora
sudo dnf install zenity wl-clipboard

# Arch
sudo pacman -S zenity wl-clipboard
```

X11 users can install `xclip` instead of `wl-clipboard`.

## Compatibility

Built and verified against `@opencode/plugin` **2.2.6** on Windows 11 with Node 24 and OpenCode's TUI.

The plugin discovers the prompt textarea structurally (`handlePaste`, `submit`, `extmarks`) instead of relying on the active-session placeholder, so it keeps working when the placeholder changes after a conversation starts. OpenCode's internal TUI renderer is not a stable public API; if an OpenCode update changes textarea internals, the `+ attach` button may not position until updated. `Alt+A`, `Ctrl+P`, and `/attach` still open the picker.

## How it works

```text
Alt+A / Ctrl+P / /attach / + attach
        -> dialog select: Files or Folder
        -> platform-native picker returns absolute paths
        -> save current clipboard
        -> write paths to clipboard
        -> opencode keymap: prompt.paste
        -> wait 1.8s for paste to consume paths
        -> restore previous clipboard if unchanged
        -> success toast
```

Details, guards, and failure modes: [docs/how-it-works.md](docs/how-it-works.md).

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Alt+A` does nothing | Restart OpenCode or run `opencode reload`; verify `~/.config/opencode/plugins/file-attach/tui.tsx` exists |
| Command missing from `Ctrl+P` | Upgrade to this release, reload OpenCode, search `Attach` |
| No Linux dialog | Install `zenity`, `kdialog`, or `yad` |
| "Could not open the system clipboard" | Install `wl-clipboard`, `xclip`, or `xsel` on Linux |
| `+ attach` button overlaps text | Open an issue with terminal dimensions and OpenCode version; keyboard shortcuts are unaffected |
| Installer says "Missing tui.tsx" | Run the installer from the repository root or pass the correct path |

More: [docs/troubleshooting.md](docs/troubleshooting.md).

## Development

```bash
npm ci
npm run check      # TypeScript typecheck + plugin contract checks
```

`npm run check` verifies the plugin command registration, slash command, shortcut, palette visibility, textarea locator, clipboard preservation, platform branches, and picker-script contract.

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR.

## License

MIT © [Priyanshu Yadav (Shivaay)](https://github.com/Shivaay20005)
