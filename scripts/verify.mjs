import { readFileSync, existsSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..")
const failures = []

function read(name) {
  const path = join(root, name)
  if (!existsSync(path)) {
    failures.push(`missing file: ${name}`)
    return ""
  }
  return readFileSync(path, "utf8")
}

function expect(name, pattern, label) {
  const source = read(name)
  if (!pattern.test(source)) {
    failures.push(`${name}: ${label}`)
  }
}

function reject(name, pattern, label) {
  const source = read(name)
  if (pattern.test(source)) {
    failures.push(`${name}: ${label}`)
  }
}

expect("tui.tsx", /Plugin\.define\(/, "must export a Plugin.define entry")
expect("tui.tsx", /id:\s*"shivaay\.file-attach\.tui"/, "plugin id changed")
expect("tui.tsx", /slash:\s*\{\s*name:\s*"attach"/, "slash command /attach missing")
expect("tui.tsx", /bind:\s*"alt\+a"/, "alt+a keybind missing")
expect("tui.tsx", /bind:\s*"ctrl\+v"/, "ctrl+v clipboard paste keybind missing")
expect("tui.tsx", /shivaay\.file\.paste/, "clipboard paste command id missing")
expect("tui.tsx", /pasteFromClipboard\(\)/, "clipboard paste handler missing")
expect("tui.tsx", /WindowsClipboardHelper/, "Windows clipboard helper missing")
expect("tui.tsx", /clipboard\.ps1/, "clipboard helper script reference missing")
expect("tui.tsx", /prompt\.paste/, "programmatic prompt.paste dispatch missing")
expect("tui.tsx", /palette:\s*true/, "command must be listed in the command palette (Ctrl+P)")
expect("tui.tsx", /suggested:\s*true/, "command should be promoted in palette discovery")
expect("tui.tsx", /function isTextarea/, "structural textarea locator missing")
expect("tui.tsx", /handlePaste/, "textarea detection must not rely on placeholder")
expect("tui.tsx", /\bextmarks\b/, "textarea detection needs the extmarks check")
expect("tui.tsx", /prompt\.paste/, "must dispatch the native prompt paste")
expect("tui.tsx", /pickerScript\(\)/, "must resolve the picker relative to the plugin")
reject("tui.tsx", /C:\\\\Users\\\\shiva/i, "hardcoded author machine path found")
expect("tui.tsx", /process\.platform === "win32"/, "Windows picker branch missing")
expect("tui.tsx", /process\.platform === "darwin"/, "macOS picker branch missing")
expect("tui.tsx", /readClipboard\(\)/, "clipboard preservation missing")
expect("tui.tsx", /writeClipboard\(previous\)/, "clipboard restore missing")
expect("tui.tsx", /MAX_PATHS = 32/, "selection limit changed")

expect("pick.ps1", /\[string\]\$Mode/, "picker must accept -Mode")
expect("pick.ps1", /\[string\]\$OutFile/, "picker must accept -OutFile")
expect("pick.ps1", /OpenFileDialog/, "file picker dialog missing")
expect("pick.ps1", /FolderBrowserDialog/, "folder picker dialog missing")
expect("pick.ps1", /exit 3/, "cancel exit code must stay 3")
expect("clipboard.ps1", /ContainsImage/, "clipboard script must detect images")
expect("clipboard.ps1", /ContainsFileDropList/, "clipboard script must detect copied files")
expect("clipboard.ps1", /SetImage/, "clipboard script must restore images")
expect("clipboard.ps1", /SetFileDropList/, "clipboard script must restore file lists")
expect("install.ps1", /clipboard\.ps1/, "Windows installer must ship clipboard.ps1")
expect("install.sh", /clipboard\.ps1/, "Unix installer must ship clipboard.ps1")
expect("package.json", /"opencode-file-attach"/, "package name mismatch")
expect("README.md", /Shivaay20005/, "author link missing from README")
expect("README.md", /Alt\+A/, "shortcut missing from README")
expect("README.md", /Ctrl\+P/, "command palette instructions missing from README")
expect("install.ps1", /opencode reload/, "installer should point to reload")
expect("install.sh", /opencode reload/, "installer should point to reload")

if (failures.length > 0) {
  console.error("verify failed:")
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log("verify passed: plugin contract, locator and picker script checks are green")
