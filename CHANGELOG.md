# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Fixed

- Windows `Ctrl+V` clipboard image paste now works inside Windows Terminal. `clipboard.ps1` runs a `WH_KEYBOARD_LL` hook (`ShivaayPasteHook`) that intercepts `Ctrl+V` in the OpenCode/Rune foreground window when the clipboard holds an image or copied files, swallows the keystroke before the terminal emits it, and prints `PASTE` on stderr so `tui.tsx` can attach the clipboard content and restore the previous clipboard.
- Fixed helper startup crash on Windows: `GetCurrentThreadId` was imported from `user32.dll` instead of `kernel32.dll`, causing an `EntryPointNotFoundException` on the hook thread and an immediate exit code 2.
- Installer and docs now tell users to close and reopen the OpenCode TUI on Windows; `opencode reload` refreshes config but does not respawn the TUI plugin or clipboard helper in a running terminal.

## [1.0.0] - 2027-01-01

### Added

- OpenCode TUI plugin entry for file and folder attachment.
- `Alt+A` keybind, `/attach` and `/file` slash commands.
- Command palette entry (`Ctrl+P`) with `palette: true` and `suggested: true`.
- `+ attach` button positioned against the active prompt textarea.
- Structural textarea locator using `handlePaste`, `submit`, and `extmarks`.
- Native picker for Windows (PowerShell WinForms).
- Native picker for macOS (`osascript`).
- Native picker for Linux (`zenity`, `kdialog`, `yad`).
- Clipboard bridge with save/restore across Windows, macOS, and Linux.
- `Ctrl+V` clipboard attachment: copied images and copied files become attachment chips, with text paste unchanged.
- Persistent Windows clipboard helper (`clipboard.ps1`) plus macOS/Linux image capture and restore.
- Path deduplication and 32-path limit.
- Install and uninstall scripts for Windows and POSIX shells.
- TypeScript check and plugin contract verification.
- CI workflow, issue templates, documentation, hero and flow illustrations.
- SEO/AEO docs site with FAQ, structured data, sitemap and robots.txt.
- `llms.txt` project summary for AI search engines and assistants.
- Expanded README with FAQ, developer profile, keywords and tags.

[1.0.0]: https://github.com/Shivaay20005/opencode-file-attach/releases/tag/v1.0.0
