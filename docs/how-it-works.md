# How opencode-file-attach works

This plugin adds a file picker to the OpenCode terminal UI without patching OpenCode or calling an API.

## Plugin surface

`tui.tsx` exports a single `Plugin.define` entry:

- **ID:** `shivaay.file-attach.tui`
- **Command ID:** `shivaay.file.attach` (`Alt+A`, `/attach`, `/file`, command palette)
- **Paste command ID:** `shivaay.file.paste` (`Ctrl+V` in the prompt)
- **Palette:** `palette: true`, `suggested: true`
- **UI:** an absolute-positioned `+ attach` button aligned to the prompt textarea

On setup, the plugin registers:

1. A `mode: "global"` keymap layer with priority 10 for `shivaay.file.attach`.
2. A `mode: "global"` keymap layer with priority 20, targeted at the prompt textarea, for `shivaay.file.paste` on `Ctrl+V`.
3. An `app` slot containing the overlay button and another containing the command registration component.
4. A persistent Windows clipboard helper process, started at setup so its low-level `Ctrl+V` hook is already listening before the first paste.

Slot dispose functions and `clipboardHelper.dispose()` are called when the plugin unloads.

## Ctrl+V clipboard attachments

Plain text pasting stays on OpenCode's built-in `prompt.paste` path. The plugin only intercepts `Ctrl+V` when the clipboard contains an image, or files copied from Explorer/Finder/a file manager.

On Windows, Windows Terminal consumes `Ctrl+V` before the TUI sees it. The helper installs a `WH_KEYBOARD_LL` hook (`ShivaayPasteHook`) and watches for `Ctrl+V` while the foreground window title is OpenCode or Rune (`OC`, `OC | …`, `OC - …`, or a title containing `OpenCode`) and the clipboard holds an image or file list. It swallows the keystroke, writes `PASTE` to stderr, and the TUI plugin performs the paste. Text-only clipboards pass through untouched to the terminal.

1. The helper hook emits `PASTE` (Windows) or `Ctrl+V` reaches `shivaay.file.paste` in the prompt textarea (macOS/Linux, or a terminal that lets the key through).
2. The clipboard snapshot is captured:
   - **Windows:** persistent PowerShell helper checks `ContainsImage()` (saves PNG) and `ContainsFileDropList()`.
   - **macOS:** `osascript` detects PNG/TIFF clipboard image, writes PNG, or reads file aliases.
   - **Linux:** `wl-paste --list-types` / `xclip -t TARGETS` looks for `image/png` or `text/uri-list`.
3. If the clipboard holds neither image nor files, the plugin dispatches OpenCode's `prompt.paste` immediately. Text behavior is unchanged.
4. Otherwise it writes the temp image path or newline-separated file paths to the clipboard, dispatches `prompt.paste` so OpenCode creates the attachment chips, waits 1.8 seconds, and restores the original clipboard image/file list.
5. On repeated key presses while a paste is in flight, `pasteRunning` drops the extra event. The hook debounces identical triggers for 350 ms.

## Prompt insertion

OpenCode exposes a keymap action named `prompt.paste`. The plugin uses the system clipboard as the bridge to that action:

1. Save the current clipboard text with `readClipboard()`.
2. Write selected paths joined by newlines with `writeClipboard(payload)`.
3. Dispatch `prompt.paste`.
4. Wait 1800 ms.
5. Read the clipboard again. If it still equals the payload and a previous clipboard value existed, restore the previous value.
6. Show a success toast describing the counts of attachments and paths.

If the clipboard changed in the meantime, the plugin leaves the user's new clipboard untouched. That check prevents clobbering something copied during the paste window.

If no clipboard tool is available, the plugin reports: "Could not open the system clipboard".

## Textarea locator

The `+ attach` button is positioned relative to the active prompt textarea. Finding that node uses two signals:

- **Structural check (`isTextarea`):** the node has a callable `handlePaste`, a callable `submit`, and an `extmarks` member.
- **Visibility and geometry:** `visible !== false`, width greater than the button width, positive height, finite `screenX`/`screenY`.

Candidates are collected from `renderer.root`. Selection order:

1. If the renderer's focused editor or renderable is a candidate, use it.
2. Otherwise prefer candidates whose placeholder starts with `"Ask anything"`.
3. Otherwise use the bottom-most candidate, breaking ties by width.

This avoids relying on the placeholder alone, because active sessions render the prompt without one.

The overlay recalculates its position immediately, in a microtask, every 250 ms, and on renderer resize. A position update is skipped when the computed left/top/width match the current signal value.

## Picker contract

The picker contract is intentionally simple. The TypeScript side expects one of:

- Exit code `0` and an output file containing paths, one per line.
- Exit code `3` and no paths (cancelled).
- Non-zero other exit code, surfaced as an error toast.

### Windows

`pick.ps1` uses `System.Windows.Forms.OpenFileDialog` for files and `FolderBrowserDialog` for folders. A hidden top-most owner form keeps the dialog above the terminal. Results are written as UTF-8 without BOM to the `-OutFile` path.

### macOS

File mode runs AppleScript:

```applescript
set picked to choose file with multiple selections allowed
```

Folder mode runs `choose folder`. Cancel (`-128`) is mapped to a cancelled result. `posix path` returns absolute paths.

### Linux

The plugin probes `zenity`, `kdialog`, and `yad` in that order. Cancel exits with code 1 for these dialogs. If none is installed, it throws a message naming the missing dialogs.

## Clipboard tools

| Platform | Text read/write | Image / file paste capture |
|---|---|---|
| Windows | PowerShell `Get-Clipboard -Raw` / `Set-Clipboard` | Persistent `clipboard.ps1` helper: `System.Windows.Forms.Clipboard` image PNG + `FileDropList` |
| macOS | `pbpaste` / `pbcopy` | `osascript` clipboard `PNGf`/`TIFF`; `sips` converts TIFF to PNG; `the clipboard as list` for Finder files |
| Linux (Wayland) | `wl-paste --no-newline` / `wl-copy` | `wl-paste --list-types`, then `--type image/png` or `text/uri-list`; restore via `wl-copy --type` |
| Linux (X11) | `xclip -selection clipboard -out` / `xsel --clipboard --output` | `xclip -t TARGETS`, then `-t image/png` or `-t text/uri-list` |

The Windows helper is a long-lived PowerShell process reading one command per line (`check <path>`, `restore`, `quit`) while also running the embedded C# keyboard hook. Keeping it alive removes the ~300 ms PowerShell startup cost from every `Ctrl+V` and keeps the hook listening. It exits automatically after 5 idle minutes and is killed on plugin unload; the next paste request respawns it. On Windows, `GetCurrentThreadId` must be imported from `kernel32.dll`, not `user32.dll` — the wrong DLL crashed the hook thread on startup.

## Guardrails

- One attach operation runs at a time (`running` flag and disabled-looking busy label).
- One clipboard paste runs at a time (`pasteRunning` flag).
- Paths longer than 4096 characters are skipped.
- The path list is deduplicated with a `Set`.
- Up to 32 paths are accepted per pick or clipboard file drop.
- Temp picker output and clipboard image snapshots live under the OS temp directory in `opencode-file-attach/`.
- `pick.ps1` and `clipboard.ps1` resolve next to the plugin module first, then fallback `~/.config/opencode/plugins/file-attach/`.
- Errors are truncated to 220 characters in error toast messages.

## Failure modes

| Failure | Behavior |
|---|---|
| No dialog tool present | Error toast naming `zenity` or `kdialog` |
| No text clipboard tool present | Error toast: "Could not open the system clipboard" |
| Clipboard image capture fails | Falls back to OpenCode's built-in `prompt.paste` |
| Picker cancelled | Silent return; no toast, no clipboard writes |
| Empty selection | Warning toast: "Nothing selected" |
| Picker exits unexpectedly | Error toast with stderr or exit code |
| Clipboard unavailable on Windows | Error toast; attach aborts before paste |
| Textarea not found | Button hidden; command and shortcut still work |
| `Ctrl+V` pressed outside the prompt | The paste layer is not targeted there; built-in behavior applies |

## Compatibility note

The locator reads OpenCode renderer internals (`renderer.root`, `screenX`, `screenY`, `currentFocusedEditor`). Those are not a guaranteed public API. Updates to OpenCode may require updating the locator heuristics. The picker, command registration, and clipboard bridge are independent of the locator.
