# Troubleshooting

## The command does not appear in `Ctrl+P`

1. Confirm the plugin files exist:

   ```bash
   ls ~/.config/opencode/plugins/file-attach/
   # tui.tsx  pick.ps1  clipboard.ps1  LICENSE
   ```

   On Windows PowerShell:

   ```powershell
   Get-ChildItem "$HOME\.config\opencode\plugins\file-attach"
   ```

2. Restart OpenCode completely — close the TUI window and reopen it. The TUI plugin and the Windows clipboard helper load at TUI startup; `opencode reload` reloads config but does not respawn the helper in the running TUI.
3. Press `Ctrl+P` and search for `Attach`.
4. If another plugin claims a conflicting keybind for `Alt+A`, use `Ctrl+P` or `/attach` instead. The keybind is `Alt+A`; slash commands are `/attach` and `/file`.

The command is registered with `palette: true` and `suggested: true`. If it still does not appear, OpenCode may have changed how TUI plugin commands are surfaced; include your OpenCode and `@opencode/plugin` versions in an issue.

## `Alt+A` does not open the dialog

- Your terminal or window manager may reserve `Alt+A`. Use `Ctrl+P` or `/attach`.
- Try the `+ attach` button in the prompt.
- Make sure the plugin loaded: search for `Attach` in the command palette.

## The dialog opens behind the terminal

Windows uses a hidden top-most owner window to keep the picker in front. If it still appears behind, focus OpenCode and retry. On Linux, dialog stacking is controlled by your window manager.

## Linux: no native file dialog found

Install one of the supported dialog tools:

```bash
# Debian / Ubuntu
sudo apt install zenity

# Fedora
sudo dnf install zenity

# Arch
sudo pacman -S zenity
```

`kdialog` (KDE) and `yad` are also supported. The plugin tries `zenity`, then `kdialog`, then `yad`.

## "Could not open the system clipboard"

The plugin pastes paths by writing them to the system clipboard, dispatching OpenCode's `prompt.paste`, then restoring your clipboard after 1.8 seconds. If no clipboard writer works, you get this error.

Linux:

```bash
# Wayland
sudo apt install wl-clipboard

# X11
sudo apt install xclip
```

macOS includes `pbcopy`/`pbpaste`. Windows includes PowerShell clipboard cmdlets.

## Ctrl+V does not attach a copied image

The plugin intercepts `Ctrl+V` only while the prompt textarea is focused and only when the clipboard holds an image or copied files.

- **Windows:** a full close and reopen of the TUI is required after installing or updating — `clipboard.ps1` must be present next to `tui.tsx`, and its `Ctrl+V` keyboard hook only starts when the TUI launches. If it still fails, check for a `powershell.exe` child process running `clipboard.ps1`; the helper normally stays alive while OpenCode is open. Text-only clipboards are passed through to the terminal by design.
- **macOS:** copied images usually arrive as `PNGf` or `TIFF`; the plugin converts TIFF with `sips`.
- **Linux:** install `wl-clipboard` (Wayland) or `xclip` (X11). Check `wl-paste --list-types` while the image is copied; `image/png` must be listed.
- **Clipboard holds only text:** the plugin falls through to OpenCode's built-in paste, so text behavior is unchanged.
- If the clipboard changes during the 1.8 s paste window, the plugin restores the original image/file list only when the helper still owns the clipboard.

## Only some selected files became attachment chips

This is expected. Images, PDFs, and videos (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.avif`, `.svg`, `.pdf`, `.mp4`, `.mov`, `.m4v`) are inserted so OpenCode can turn them into attachment chips. Other files are inserted as plain paths, and OpenCode or the active model decides how to read them. `Ctrl+V` with an image in the clipboard writes a temporary PNG and pastes its path through the same attachment pipeline.

## Folder picker inserts a path instead of uploading a folder

Folder mode is intentionally a path insertion. It does not walk directories or attach every file inside. Use Files mode to multi-select specific files.

## `+ attach` button is missing or in the wrong place

The button follows the active prompt textarea. It hides if no prompt textarea can be found. If it is misplaced, include:

- terminal width and height
- OpenCode version
- whether it happens in a new session or after the first message
- a screenshot if possible

`Alt+A`, `Ctrl+P`, and `/attach` do not depend on the button position.

## The picker cancels immediately or does nothing

- Check whether you pressed Escape or closed the dialog.
- On macOS, verify `osascript` is on `PATH`.
- On Windows, verify PowerShell 5.1+ is available by running `powershell.exe -NoProfile -Command "$PSVersionTable.PSVersion"`.
- Check the OpenCode log for the "Attach failed" toast message.

## Reinstall

Windows:

```powershell
.\install.ps1
```

macOS / Linux:

```bash
./install.sh
```

Re-running overwrites the installed plugin copy. It does not change `opencode.json` or other config. Restart OpenCode afterward.

## Complete uninstall

Windows:

```powershell
.\install.ps1 -Uninstall
```

macOS / Linux:

```bash
./install.sh --uninstall
```

Or delete `~/.config/opencode/plugins/file-attach/` manually and restart OpenCode.
