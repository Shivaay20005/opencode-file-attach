# Contributing

Thanks for helping improve `opencode-file-attach`.

## Before opening an issue

- Search existing issues.
- Confirm you are on the latest release.
- Include OS, OpenCode version, `@opencode/plugin` version, and the shortcut you used.
- If the bug is visual, include terminal dimensions and a screenshot when possible.

## Development setup

```bash
git clone https://github.com/Shivaay20005/opencode-file-attach.git
cd opencode-file-attach
npm ci
npm run check
```

`npm run check` runs:

1. `tsc --noEmit` against `tui.tsx`
2. `node scripts/verify.mjs` contract checks

## Testing against OpenCode

1. Copy `tui.tsx`, `pick.ps1`, and `LICENSE` into `~/.config/opencode/plugins/file-attach/`.
   Or run `./install.ps1` / `./install.sh`.
2. Close and reopen the OpenCode TUI (on Windows, a full restart is required for the clipboard helper and `Ctrl+V` hook).
3. Test all four entry points:
   - `Alt+A`
   - `Ctrl+P` → `Attach files or folder`
   - `/attach` and `/file`
   - clicking `+ attach`
4. Test:
   - multi-file selection
   - single file
   - folder selection
   - cancel dialog
   - clipboard preservation (copy something, attach, confirm it is back after ~2 seconds)
   - paste into a session after at least one message (no placeholder)

## Pull requests

- Keep the plugin small. One entry file, one platform picker script, no build step.
- Match the existing TypeScript style: no semicolons, double quotes, 2-space indent, LF.
- Do not add dependencies unless they are required for the plugin to run.
- Add or update checks in `scripts/verify.mjs` when changing the command
  contract, textarea locator, picker protocol, or platform branches.
- Update `README.md`, `docs/how-it-works.md`, or `docs/troubleshooting.md` when
  behavior, shortcuts, installation, or requirements change.
- Run `npm run check` before requesting review.

## Commit messages

Use imperative, concise messages, for example:

```text
Add Linux clipboard fallback
Fix textarea locator after session start
Document Ctrl+P command discovery
```

## License

By contributing, you agree that your contributions are licensed under the MIT License.
