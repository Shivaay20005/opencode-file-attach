# opencode-file-attach

**Native file picker for the OpenCode terminal.** Press `Alt+A`, `Ctrl+P`, or run `/attach` to pick files, folders, images, videos, PDFs, and apps — or press `Ctrl+V` to paste a clipboard image. Free, open-source, MIT licensed, and fully local.

- Website: https://shivaay20005.github.io/opencode-file-attach/
- Repository: https://github.com/Shivaay20005/opencode-file-attach
- Release: https://github.com/Shivaay20005/opencode-file-attach/releases/tag/v1.0.0
- Author: Priyanshu (Shivaay) — https://github.com/Shivaay20005
- Version: 1.0.0

## What is opencode-file-attach?

opencode-file-attach is a free, open-source plugin for the OpenCode terminal (TUI) that adds a native operating-system file picker to the prompt. Press `Alt+A` to attach files, folders, images, videos, PDFs, or apps, or press `Ctrl+V` to paste a clipboard image. It runs offline on Windows, macOS, and Linux, and supplies local file paths to OpenCode without any telemetry or network calls.

In short: it is the missing attach button for the OpenCode CLI.

## Features

- **Native file picker** — Windows WinForms, macOS `osascript`, Linux `zenity` / `kdialog` / `yad`. Pick Files (multi-select) or a Folder.
- **Images, videos, PDFs, apps** — picked media becomes attachment chips; other files land as clean paths in the prompt.
- **Ctrl+V clipboard paste** — copy a screenshot or files and paste directly in the prompt. Your previous clipboard is restored.
- **Four ways to trigger** — `Alt+A`, `Ctrl+P` command palette, `/attach` and `/file` commands, and a `+ attach` button on the prompt.
- **Structural locator** — finds the prompt textarea by `handlePaste`, `submit`, and `extmarks`, not by placeholder text.
- **Zero footprint** — copies into `~/.config/opencode/plugins/file-attach/`. Up to 32 paths per pick. Offline by design.

## Install

### Windows (PowerShell)

```powershell
git clone https://github.com/Shivaay20005/opencode-file-attach.git
cd opencode-file-attach
.\install.ps1
```

Then close and reopen OpenCode so the TUI plugin and Windows clipboard hook load.

### macOS / Linux

```bash
git clone https://github.com/Shivaay20005/opencode-file-attach.git
cd opencode-file-attach
chmod +x install.sh
./install.sh
```

Then restart OpenCode.

The installer copies `tui.tsx`, `pick.ps1`, `clipboard.ps1`, and `LICENSE` into `~/.config/opencode/plugins/file-attach/`. Nothing else in OpenCode is modified.

Uninstall with `.\install.ps1 -Uninstall` on Windows or `./install.sh --uninstall` on macOS and Linux, then restart OpenCode.

## Shortcuts

| Open attach | How |
|---|---|
| `Alt+A` | Fastest — anywhere in the OpenCode TUI |
| `Ctrl+P` → type `Attach` | Command palette entry (`palette: true`, `suggested: true`) |
| `/attach` or `/file` | Slash command in the prompt |
| `+ attach` button | Click at the bottom-right of the prompt |
| `Ctrl+V` | Paste a clipboard image or copied files as attachment chips |

## Platform support

| Platform | File dialog | Clipboard bridge | Requirements |
|---|---|---|---|
| Windows | PowerShell + WinForms | `clipboard.ps1` — persistent helper with low-level `Ctrl+V` hook for images, copied files, and text | PowerShell 5.1+, built in |
| macOS | `osascript` | `osascript` image capture, `pbpaste` / `pbcopy` | Built in |
| Linux | `zenity`, `kdialog`, or `yad` | `wl-paste` / `wl-copy` or `xclip` / `xsel` | Install one dialog tool + one clipboard tool |

Linux packages:

```bash
# Debian / Ubuntu
sudo apt install zenity wl-clipboard

# Fedora
sudo dnf install zenity wl-clipboard

# Arch
sudo pacman -S zenity wl-clipboard
```

X11 users can install `xclip` instead of `wl-clipboard`.

## What developers attach

- **UI bugs** — copy a screenshot and press `Ctrl+V`. The image lands in the prompt as an attachment chip.
- **Specs** — attach PDFs, Markdown, text, and office files by path.
- **Demos** — attach MP4, MOV, and M4V files as chips for bug recordings and walkthroughs.
- **Code** — insert a folder path or multi-select files from anywhere on your drive.
- **Binaries** — pick any file type. Non-media files are inserted as clean paths.
- **Debugging** — attach log files, CSVs, and JSON dumps directly from the terminal prompt.

## How it works

1. **Pick** — `Alt+A`, `/attach`, `Ctrl+P`, or the `+ attach` button opens your OS file dialog.
2. **Insert** — selected paths are written to the clipboard and dispatched through OpenCode's own `prompt.paste` action, so OpenCode's attachment pipeline handles them.
3. **Restore** — after 1.8 seconds the previous clipboard returns, unless you changed it in the meantime. Cancelled dialogs leave the prompt untouched.

Limits and behavior:

- Up to 32 paths per pick and 4096 characters per path.
- Folder mode inserts the folder path as text.
- Images, PDFs, videos, and apps become attachment chips; other files are inserted as paths.
- The previous clipboard is restored only if it still holds the inserted payload after the paste.

Full architecture guide: https://shivaay20005.github.io/opencode-file-attach/how-it-works.html

## FAQ

### What is opencode-file-attach?

A plugin for the OpenCode terminal (TUI) that opens your operating system's native file picker and inserts the chosen files, folders, images, videos, PDFs, or apps into the prompt. It is the missing attach button for OpenCode's CLI.

### How do I attach files in the OpenCode terminal?

Install the plugin, then press `Alt+A` in the OpenCode TUI, run the `/attach` slash command, or open the command palette with `Ctrl+P` and choose "Attach files or folder".

### Can I attach images, videos, and PDFs?

Yes. Picked images, PDFs, and videos become attachment chips in the prompt. Apps and other file types are inserted as paths. You can also copy a screenshot and press `Ctrl+V` in the prompt.

### How do I paste a clipboard image in OpenCode?

Copy an image or files to your clipboard and press `Ctrl+V` in the prompt. The plugin captures the clipboard content, attaches it, and restores your previous clipboard afterward.

### Which platforms are supported?

Windows (PowerShell + WinForms), macOS (`osascript`), and Linux (`zenity` / `kdialog` / `yad`, plus `wl-clipboard` or `xclip`).

### Is opencode-file-attach free and private?

Yes. It is MIT licensed and runs locally. No telemetry, no network calls, no model calls. The plugin only supplies local file paths to OpenCode.

### Which OpenCode version does it support?

Built and verified against `@opencode/plugin` 2.2.6. The plugin finds the prompt textarea structurally, so it survives placeholder changes after a conversation starts.

### How do I install opencode-file-attach?

Clone the repository, run `.\install.ps1` on Windows PowerShell or `./install.sh` on macOS and Linux, then close and reopen OpenCode. On Windows the clipboard helper and its `Ctrl+V` hook start when the TUI launches, so a full restart is required. The installer copies `tui.tsx`, `pick.ps1`, and `clipboard.ps1` into `~/.config/opencode/plugins/file-attach/`.

### Why isn't the + attach button visible?

The button follows the active prompt textarea and hides if it cannot find one. `Alt+A`, `Ctrl+P`, and `/attach` still work regardless of the button.

More fixes: https://shivaay20005.github.io/opencode-file-attach/troubleshooting.html

## About the developer

Priyanshu (Shivaay) builds open-source tools for AI-assisted coding and terminal workflows. Creator of opencode-file-attach — made by heart for people who live in the terminal.

- GitHub: https://github.com/Shivaay20005
- Repository: https://github.com/Shivaay20005/opencode-file-attach
- Release v1.0.0: https://github.com/Shivaay20005/opencode-file-attach/releases/tag/v1.0.0

## Links

- Website: https://shivaay20005.github.io/opencode-file-attach/
- How it works: https://shivaay20005.github.io/opencode-file-attach/how-it-works.html
- Troubleshooting: https://shivaay20005.github.io/opencode-file-attach/troubleshooting.html
- LLM summary: https://shivaay20005.github.io/opencode-file-attach/llms.txt
- README: https://github.com/Shivaay20005/opencode-file-attach#readme
- Contributing: https://github.com/Shivaay20005/opencode-file-attach/blob/main/CONTRIBUTING.md
- Changelog: https://github.com/Shivaay20005/opencode-file-attach/blob/main/CHANGELOG.md
- License: MIT © Priyanshu (Shivaay)
