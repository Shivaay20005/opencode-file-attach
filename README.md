# opencode-file-attach

**Attach files, folders, images, videos, PDFs, and apps directly inside the OpenCode terminal prompt — with a native file picker.**

[![CI](https://github.com/Shivaay20005/opencode-file-attach/actions/workflows/ci.yml/badge.svg)](https://github.com/Shivaay20005/opencode-file-attach/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Shivaay20005/opencode-file-attach?color=ff7a1a&label=release)](https://github.com/Shivaay20005/opencode-file-attach/releases)
[![Stars](https://img.shields.io/github/stars/Shivaay20005/opencode-file-attach?style=flat&color=eab308)](https://github.com/Shivaay20005/opencode-file-attach/stargazers)
[![MIT License](https://img.shields.io/badge/license-MIT-3b82f6.svg)](LICENSE)
[![OpenCode TUI plugin](https://img.shields.io/badge/OpenCode-TUI%20plugin-ff7a1a.svg)](https://github.com/sst/opencode)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-111.svg)](#platform-support)

![opencode-file-attach — attach files, folders, images, videos, PDFs and apps inside the OpenCode terminal prompt](docs/assets/hero.svg)

**opencode-file-attach** is a free, open-source plugin for [OpenCode](https://github.com/sst/opencode) that adds a native file picker to the terminal prompt. Press **`Alt+A`**, choose **Files** or **Folder**, pick anything from your OS — images, videos, PDFs, screenshots, apps, folders — and the paths land in the prompt without leaving the TUI.

No config editing. No model calls. No background service. One plugin file and two small helper scripts.

**Keywords:** opencode plugin, attach files in OpenCode, OpenCode file picker, OpenCode CLI image paste, terminal file picker, AI coding agent attachments, TUI plugin, TypeScript plugin.

---

## Contents

- [Shortcuts](#shortcuts)
- [What it does](#what-it-does)
- [Install](#install)
- [Use](#use)
- [Platform support](#platform-support)
- [Compatibility](#compatibility)
- [How it works](#how-it-works)
- [FAQ](#faq)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [About the developer](#about-the-developer)
- [Keywords and tags](#keywords-and-tags)
- [License](#license)

---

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

- Opens the **native file dialog** on Windows, macOS, or Linux.
- Lets you pick **Files** (multi-select, all file types) or a **Folder**.
- Inserts picked paths into the active prompt through OpenCode's own paste path.
- **Images, PDFs, videos, and apps** become attachment chips; every other file is inserted as a path.
- **`Ctrl+V`** captures a clipboard image (PNG/bitmap) or copied files, attaches them, and restores the original clipboard afterward. On Windows, a low-level keyboard hook catches the keystroke before the terminal swallows it.
- Restores your previous clipboard after the paste.
- Works entirely offline. Nothing is uploaded, tracked, or sent anywhere — the plugin only supplies local file paths.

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

The installer copies `tui.tsx`, `pick.ps1`, `clipboard.ps1`, and `LICENSE` into:

```
~/.config/opencode/plugins/file-attach/
```

OpenCode is not modified anywhere else.

Then **close and reopen the OpenCode TUI** so the plugin and clipboard helper load. On Windows a full restart matters for `Ctrl+V`: `opencode reload` refreshes configuration but does not respawn the TUI plugin or its clipboard hook in an already-running terminal.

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
| Windows | PowerShell + WinForms | persistent PowerShell helper (`clipboard.ps1`) with a `WH_KEYBOARD_LL` Ctrl+V hook: images, copied files, text via `Get-Clipboard`/`Set-Clipboard` | Windows PowerShell 5.1+ (built in) |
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

Windows Ctrl+V with an image or copied files
        -> clipboard.ps1 WH_KEYBOARD_LL hook sees Ctrl+V in the OpenCode window
        -> swallows the key and writes PASTE to stderr
        -> tui.tsx paste handler snapshots the clipboard, attaches, restores
```

Details, guards, and failure modes: [docs/how-it-works.md](docs/how-it-works.md).

## FAQ

### What is opencode-file-attach?

A plugin for the OpenCode terminal (TUI) that opens your operating system's native file picker and inserts the chosen files, folders, images, videos, PDFs, or apps into the prompt. It's the missing attach button for OpenCode's CLI.

### How do I attach files in the OpenCode terminal?

Install the plugin, then press **`Alt+A`** in the OpenCode TUI, or run the **`/attach`** slash command, or open the command palette (**`Ctrl+P`**) and pick **Attach files or folder**.

### Can I attach images, videos, and PDFs?

Yes. Picked images, PDFs, and videos become attachment chips in the prompt. Apps and other file types are inserted as paths. You can also copy a screenshot and press **`Ctrl+V`** in the prompt.

### How do I paste a clipboard image in OpenCode?

Copy an image or files to your clipboard and press **`Ctrl+V`** in the prompt. The plugin captures the clipboard content, attaches it, and restores your previous clipboard. On Windows, restart OpenCode completely after installing or updating so the clipboard helper and its Ctrl+V hook are running.

### Which platforms are supported?

Windows (PowerShell + WinForms), macOS (`osascript`), and Linux (`zenity` / `kdialog` / `yad`, plus `wl-clipboard` or `xclip`). See [Platform support](#platform-support).

### Is it free? Does it send anything to the cloud?

Free and open source under the MIT license. No telemetry, no network calls, no model calls. The plugin runs local helper scripts and only supplies file paths to OpenCode.

### Will my clipboard be overwritten?

The plugin saves your clipboard before pasting and restores it after the paste if it hasn't changed.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Alt+A` does nothing | Close and reopen the OpenCode TUI; verify `~/.config/opencode/plugins/file-attach/tui.tsx` exists |
| Command missing from `Ctrl+P` | Upgrade to this release, close and reopen OpenCode, search `Attach` |
| `Ctrl+V` image paste does nothing on Windows | Close and reopen the OpenCode TUI completely (`opencode reload` does not respawn the TUI plugin); confirm `clipboard.ps1` sits next to `tui.tsx` and a `powershell.exe ... clipboard.ps1` helper is running |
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

## About the developer

**Priyanshu (Shivaay)** — [@Shivaay20005](https://github.com/Shivaay20005) on GitHub — is a developer who builds open-source tools for AI-assisted coding and terminal workflows. **opencode-file-attach** is one of those builds, made by heart for people who live in the terminal.

| | |
|---|---|
| Developer | Priyanshu (Shivaay) |
| GitHub | [@Shivaay20005](https://github.com/Shivaay20005) |
| Project | [opencode-file-attach](https://github.com/Shivaay20005/opencode-file-attach) |
| Made with | Care, curiosity, and a lot of terminal time |

If this plugin saved you a few seconds every day, star the repo, share it with your team, and open an issue with ideas. More tools for the OpenCode ecosystem are on the way.

## Keywords and tags

`#opencode` `#opencodeplugin` `#opencodecli` `#opencodetui` `#filepicker` `#fileattach` `#imagepaste` `#clipboard` `#cli` `#tui` `#terminal` `#typescript` `#developer-tools` `#aicoding` `#aiagent` `#codingagents` `#vibecoding` `#opensource` `#github` `#windows` `#macos` `#linux` `#nodejs` `#plugins`

## License

MIT © [Priyanshu (Shivaay)](https://github.com/Shivaay20005)
