/** @jsxImportSource @opentui/solid */

import { Plugin } from "@opencode/plugin/tui"
import { createSignal, onCleanup, onMount } from "solid-js"
import { spawn } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

type AttachMode = "files" | "folder"

type OverlayPosition = { left: number; top: number; width: number }

type CommandResult = { code: number | null; stdout: string; stderr: string; missing: boolean }

type PickResult =
  | { status: "ok"; paths: string[] }
  | { status: "cancelled" }
  | { status: "empty" }

type ClipboardSnapshot =
  | { kind: "none" }
  | { kind: "image"; path: string; tool?: "wl" | "xclip" }
  | { kind: "files"; paths: string[] }

const MEDIA_EXTENSIONS = /\.(avif|gif|jpe?g|m4v|mov|mp4|pdf|png|svg|webp)$/i
const BUTTON_LABEL = "+ attach"
const BUTTON_WIDTH = BUTTON_LABEL.length
const MAX_PATHS = 32
const MAX_PATH_LENGTH = 4096

function runCommand(command: string, args: string[], input?: string | Buffer): Promise<CommandResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    })
    let stdout = ""
    let stderr = ""
    let settled = false
    const finish = (result: CommandResult) => {
      if (settled) return
      settled = true
      resolve(result)
    }
    child.stdout.on("data", (chunk) => (stdout += String(chunk)))
    child.stderr.on("data", (chunk) => (stderr += String(chunk)))
    child.on("error", (error) => {
      const code = (error as NodeJS.ErrnoException).code
      finish({ code: -1, stdout, stderr: `${stderr}${error.message}`, missing: code === "ENOENT" })
    })
    child.on("close", (code) => finish({ code, stdout, stderr, missing: false }))
    if (input !== undefined) child.stdin.end(input)
    else child.stdin.end()
  })
}

type BufferCommandResult = { code: number | null; stdout: Buffer; stderr: string; missing: boolean }

function runCommandBuffer(command: string, args: string[]): Promise<BufferCommandResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    })
    const chunks: Buffer[] = []
    let stderr = ""
    let settled = false
    const finish = (result: BufferCommandResult) => {
      if (settled) return
      settled = true
      resolve(result)
    }
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk))
    child.stderr.on("data", (chunk) => (stderr += String(chunk)))
    child.on("error", (error) => {
      const code = (error as NodeJS.ErrnoException).code
      finish({ code: -1, stdout: Buffer.concat(chunks), stderr: `${stderr}${error.message}`, missing: code === "ENOENT" })
    })
    child.on("close", (code) => finish({ code, stdout: Buffer.concat(chunks), stderr, missing: false }))
  })
}

function runPowerShell(args: string[], input?: string): Promise<CommandResult> {
  return runCommand(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", ...args],
    input,
  )
}

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function bundledScript(name: string): string {
  const besideModule = join(fileURLToPath(new URL(".", import.meta.url)), name)
  if (existsSync(besideModule)) return besideModule
  return join(homedir(), ".config", "opencode", "plugins", "file-attach", name)
}

function pickerScript(): string {
  return bundledScript("pick.ps1")
}

function clipboardScript(): string {
  return bundledScript("clipboard.ps1")
}

function tempPath(name: string): string {
  const dir = join(tmpdir(), "opencode-file-attach")
  mkdirSync(dir, { recursive: true })
  return join(dir, name)
}

function parsePaths(raw: string): string[] {
  const unique = new Set<string>()
  for (const line of raw.split(/\r?\n/)) {
    const path = line.replace(/\r$/, "")
    if (path.length === 0 || path.length > MAX_PATH_LENGTH) continue
    unique.add(path)
    if (unique.size >= MAX_PATHS) break
  }
  return [...unique]
}

async function readClipboard(): Promise<string | null> {
  if (process.platform === "win32") {
    const command =
      "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); " +
      "try { $t = Get-Clipboard -Raw -ErrorAction Stop; if ($t -is [string]) { [Console]::Out.Write($t) } } catch {}"
    const result = await runPowerShell(["-STA", "-NonInteractive", "-Command", command])
    return result.code === 0 ? result.stdout : null
  }

  if (process.platform === "darwin") {
    const result = await runCommand("pbpaste", [])
    return result.code === 0 ? result.stdout : null
  }

  const readers: Array<[string, string[]]> = [
    ["wl-paste", ["--no-newline"]],
    ["xclip", ["-selection", "clipboard", "-out"]],
    ["xsel", ["--clipboard", "--output"]],
  ]
  for (const [command, args] of readers) {
    const result = await runCommand(command, args)
    if (result.missing) continue
    if (result.code === 0) return result.stdout
  }
  return null
}

async function writeClipboard(text: string): Promise<boolean> {
  if (process.platform === "win32") {
    const file = tempPath("clipboard.txt")
    writeFileSync(file, text, "utf8")
    const command =
      `$v = [System.IO.File]::ReadAllText(${psQuote(file)}, (New-Object System.Text.UTF8Encoding($false))); ` +
      "if ([string]::IsNullOrEmpty($v)) { Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Clipboard]::Clear() } " +
      "else { Set-Clipboard -Value $v }"
    const result = await runPowerShell(["-STA", "-NonInteractive", "-Command", command])
    return result.code === 0
  }

  if (process.platform === "darwin") {
    const result = await runCommand("pbcopy", [], text)
    return result.code === 0
  }

  const writers: Array<[string, string[]]> = [
    ["wl-copy", []],
    ["xclip", ["-selection", "clipboard", "-in"]],
    ["xsel", ["--clipboard", "--input"]],
  ]
  for (const [command, args] of writers) {
    const result = await runCommand(command, args, text)
    if (result.missing) continue
    if (result.code === 0) return true
  }
  return false
}

type ClipboardPending = {
  resolve: (line: string) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

class WindowsClipboardHelper {
  private child: ReturnType<typeof spawn> | null = null
  private buffer = ""
  private stderrBuffer = ""
  private pending: ClipboardPending[] = []
  private pasteHandler: (() => void) | undefined

  setPasteHandler(handler: (() => void) | undefined): void {
    this.pasteHandler = handler
  }

  private handlePasteEvent(line: string): void {
    if (line.trim() !== "PASTE") return
    this.pasteHandler?.()
  }

  private settle(line: string): void {
    const entry = this.pending.shift()
    if (!entry) return
    clearTimeout(entry.timer)
    entry.resolve(line)
  }

  private fail(message: string): void {
    this.child = null
    this.buffer = ""
    while (this.pending.length > 0) {
      const entry = this.pending.shift()
      if (!entry) continue
      clearTimeout(entry.timer)
      entry.reject(new Error(message))
    }
  }

  private ensure(): boolean {
    if (this.child) return true
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-STA", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", clipboardScript()],
      { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
    )
    this.child = child
    child.stdout?.on("data", (chunk) => {
      this.buffer += String(chunk)
      let index = this.buffer.indexOf("\n")
      while (index >= 0) {
        const line = this.buffer.slice(0, index).replace(/\r$/, "")
        this.buffer = this.buffer.slice(index + 1)
        this.settle(line)
        index = this.buffer.indexOf("\n")
      }
    })
    child.stderr?.on("data", (chunk) => {
      this.stderrBuffer += String(chunk)
      let index = this.stderrBuffer.indexOf("\n")
      while (index >= 0) {
        const line = this.stderrBuffer.slice(0, index).replace(/\r$/, "")
        this.stderrBuffer = this.stderrBuffer.slice(index + 1)
        this.handlePasteEvent(line)
        index = this.stderrBuffer.indexOf("\n")
      }
    })
    child.on("error", (error) => this.fail(error.message))
    child.on("exit", (code) => {
      if (this.child === child) this.fail(`clipboard helper exited (${code ?? "?"})`)
    })
    return true
  }

  warm(): void {
    this.ensure()
  }

  request(command: string): Promise<string> {
    try {
      if (!this.ensure()) return Promise.reject(new Error("clipboard helper unavailable"))
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)))
    }
    const child = this.child
    if (!child || !child.stdin) return Promise.reject(new Error("clipboard helper unavailable"))
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.pending.findIndex((entry) => entry.timer === timer)
        if (index >= 0) this.pending.splice(index, 1)
        reject(new Error("clipboard helper timed out"))
      }, 8000)
      this.pending.push({ resolve, reject, timer })
      child.stdin?.write(`${command}\n`)
    })
  }

  dispose(): void {
    this.pasteHandler = undefined
    const child = this.child
    this.child = null
    this.fail("clipboard helper disposed")
    if (!child) return
    try {
      child.stdin?.write("quit\n")
    } catch {}
    setTimeout(() => {
      try {
        child.kill()
      } catch {}
    }, 150)
  }
}

async function captureMacClipboard(imageFile: string): Promise<ClipboardSnapshot> {
  const info = await runCommand("osascript", ["-e", "clipboard info"])
  if (info.code !== 0) return { kind: "none" }

  if (/PNGf|PNG/i.test(info.stdout)) {
    const script = [
      "on run argv",
      "set outPath to item 1 of argv",
      "set pngData to the clipboard as «class PNGf»",
      "set fileRef to open for access POSIX file outPath with write permission",
      "set eof of fileRef to 0",
      "write pngData to fileRef",
      "close access fileRef",
      "end run",
    ].join("\n")
    const saved = await runCommand("osascript", ["-e", script, imageFile])
    if (saved.code === 0 && existsSync(imageFile)) return { kind: "image", path: imageFile }
  }

  if (/TIFF/i.test(info.stdout)) {
    const tiffFile = imageFile.replace(/\.png$/, ".tiff")
    const script = [
      "on run argv",
      "set outPath to item 1 of argv",
      "set imageData to the clipboard as «class TIFF»",
      "set fileRef to open for access POSIX file outPath with write permission",
      "set eof of fileRef to 0",
      "write imageData to fileRef",
      "close access fileRef",
      "end run",
    ].join("\n")
    const saved = await runCommand("osascript", ["-e", script, tiffFile])
    if (saved.code === 0 && existsSync(tiffFile)) {
      const converted = await runCommand("sips", ["-s", "format", "png", tiffFile, "--out", imageFile])
      if (converted.code === 0 && existsSync(imageFile)) return { kind: "image", path: imageFile }
    }
  }

  return { kind: "none" }
}

async function captureLinuxClipboard(imageFile: string): Promise<ClipboardSnapshot> {
  const waylandTypes = await runCommand("wl-paste", ["--list-types"])
  if (waylandTypes.code === 0) {
    const types = waylandTypes.stdout.split(/\r?\n/).map((value) => value.trim())
    if (types.includes("image/png")) {
      const image = await runCommandBuffer("wl-paste", ["--type", "image/png"])
      if (image.code === 0 && image.stdout.length > 0) {
        writeFileSync(imageFile, image.stdout)
        return { kind: "image", path: imageFile, tool: "wl" }
      }
    }
    return { kind: "none" }
  }

  const xclipTargets = await runCommand("xclip", ["-selection", "clipboard", "-t", "TARGETS", "-o"])
  if (xclipTargets.code === 0) {
    const types = xclipTargets.stdout.split(/\r?\n/).map((value) => value.trim())
    if (types.includes("image/png")) {
      const image = await runCommandBuffer("xclip", ["-selection", "clipboard", "-t", "image/png", "-o"])
      if (image.code === 0 && image.stdout.length > 0) {
        writeFileSync(imageFile, image.stdout)
        return { kind: "image", path: imageFile, tool: "xclip" }
      }
    }
  }

  return { kind: "none" }
}

async function restoreMacClipboard(snapshot: ClipboardSnapshot): Promise<void> {
  if (snapshot.kind !== "image") return
  const script = [
    "on run argv",
    "set pngData to (read (POSIX file (item 1 of argv)) as «class PNGf»)",
    "set the clipboard to pngData",
    "end run",
  ].join("\n")
  await runCommand("osascript", ["-e", script, snapshot.path])
}

async function restoreLinuxClipboard(snapshot: ClipboardSnapshot): Promise<void> {
  if (snapshot.kind !== "image") return
  const image = readFileSync(snapshot.path)
  if (snapshot.tool === "xclip") {
    await runCommand("xclip", ["-selection", "clipboard", "-t", "image/png", "-i"], image)
    return
  }
  await runCommand("wl-copy", ["--type", "image/png"], image)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function describeSelection(mode: AttachMode, paths: string[]): string {
  if (mode === "folder") return "Folder path added to the prompt"
  const media = paths.filter((path) => MEDIA_EXTENSIONS.test(path)).length
  const other = paths.length - media
  const parts: string[] = []
  if (media > 0) parts.push(`${media} attachment${media === 1 ? "" : "s"}`)
  if (other > 0) parts.push(`${other} path${other === 1 ? "" : "s"}`)
  return `Added ${parts.join(" + ")} to the prompt`
}

async function pickWindows(mode: AttachMode): Promise<PickResult> {
  const outFile = tempPath(`picks-${Date.now()}.txt`)
  const result = await runPowerShell([
    "-STA",
    "-File",
    pickerScript(),
    "-Mode",
    mode,
    "-OutFile",
    outFile,
  ])
  if (result.code === 3) return { status: "cancelled" }
  if (result.code !== 0) {
    throw new Error(result.stderr.trim() || `picker exited with code ${result.code}`)
  }
  if (!existsSync(outFile)) return { status: "empty" }
  const paths = parsePaths(readFileSync(outFile, "utf8"))
  return paths.length === 0 ? { status: "empty" } : { status: "ok", paths }
}

async function pickMac(mode: AttachMode): Promise<PickResult> {
  const script =
    mode === "files"
      ? [
          "set picked to choose file with multiple selections allowed",
          'set output to ""',
          "repeat with itemPath in picked",
          "set output to output & (POSIX path of itemPath) & linefeed",
          "end repeat",
          "return output",
        ].join("\n")
      : "return (POSIX path of (choose folder)) & linefeed"
  const result = await runCommand("osascript", ["-e", script])
  if (result.code === 0) {
    const paths = parsePaths(result.stdout)
    return paths.length === 0 ? { status: "empty" } : { status: "ok", paths }
  }
  if (/\(-128\)|user cancel/i.test(result.stderr)) return { status: "cancelled" }
  if (result.missing) throw new Error("osascript not found")
  throw new Error(result.stderr.trim() || `osascript exited with code ${result.code}`)
}

async function pickLinux(mode: AttachMode): Promise<PickResult> {
  const attempts: Array<{ command: string; args: string[] }> = [
    {
      command: "zenity",
      args:
        mode === "files"
          ? ["--file-selection", "--multiple", "--separator=\n", "--title=Attach files to OpenCode"]
          : ["--file-selection", "--directory", "--title=Attach a folder to OpenCode"],
    },
    {
      command: "kdialog",
      args:
        mode === "files"
          ? [
              "--title",
              "Attach files to OpenCode",
              "--getopenfilename",
              "--multiple",
              "--separate-output",
              homedir(),
              "*",
            ]
          : ["--title", "Attach a folder to OpenCode", "--getexistingdirectory", homedir()],
    },
    {
      command: "yad",
      args:
        mode === "files"
          ? ["--file-selection", "--multiple", "--separator=\n", "--title=Attach files to OpenCode"]
          : ["--file-selection", "--directory", "--title=Attach a folder to OpenCode"],
    },
  ]

  let found = false
  let lastError = ""
  for (const attempt of attempts) {
    const result = await runCommand(attempt.command, attempt.args)
    if (result.missing) continue
    found = true
    if (result.code === 0) {
      const paths = parsePaths(result.stdout)
      return paths.length === 0 ? { status: "empty" } : { status: "ok", paths }
    }
    if (result.code === 1) return { status: "cancelled" }
    lastError = result.stderr.trim() || `${attempt.command} exited with code ${result.code}`
  }
  if (!found) {
    throw new Error("No native file dialog found. Install zenity or kdialog.")
  }
  throw new Error(lastError || "File dialog failed")
}

async function pickPaths(mode: AttachMode): Promise<PickResult> {
  if (process.platform === "win32") return pickWindows(mode)
  if (process.platform === "darwin") return pickMac(mode)
  return pickLinux(mode)
}

function isTextarea(node: any): boolean {
  return (
    typeof node?.handlePaste === "function" &&
    typeof node?.submit === "function" &&
    "extmarks" in node
  )
}

function findPromptTextarea(renderer: any): any | null {
  const root = renderer?.root
  if (!root) return null
  const seen = new Set<any>()
  const candidates: any[] = []
  const visit = (node: any) => {
    if (!node || seen.has(node) || node.isDestroyed) return
    seen.add(node)
    if (node.visible === false) return
    const width = typeof node.width === "number" ? node.width : 0
    const height = typeof node.height === "number" ? node.height : 0
    if (
      isTextarea(node) &&
      width > BUTTON_WIDTH &&
      height > 0 &&
      Number.isFinite(node.screenX) &&
      Number.isFinite(node.screenY)
    ) {
      candidates.push(node)
    }
    const children = node.getChildren?.()
    if (!children) return
    for (const child of children) visit(child)
  }
  visit(root)
  if (candidates.length === 0) return null

  const focused = renderer.currentFocusedEditor ?? renderer.currentFocusedRenderable
  if (focused) {
    for (const match of candidates) {
      if (match === focused) return match
    }
  }

  // Active sessions render the prompt without a placeholder, so the
  // bottom-most textarea is the reliable fallback when focus is elsewhere.
  const placeholderMatches = candidates.filter(
    (node) => typeof node.placeholder === "string" && node.placeholder.startsWith("Ask anything"),
  )
  const pool = placeholderMatches.length > 0 ? placeholderMatches : candidates
  return pool.sort((a, b) => b.screenY - a.screenY || b.width - a.width)[0]
}

export default Plugin.define({
  id: "shivaay.file-attach.tui",
  setup(ctx) {
    const [busy, setBusy] = createSignal(false)
    const [hovered, setHovered] = createSignal(false)
    const [position, setPosition] = createSignal<OverlayPosition | null>(null)
    const renderer = (ctx as any).renderer
    const clipboardHelper = process.platform === "win32" ? new WindowsClipboardHelper() : null
    let running = false
    let pasteRunning = false

    clipboardHelper?.warm()
    clipboardHelper?.setPasteHandler(() => {
      const target = findPromptTextarea(renderer)
      if (!target) return
      const focused = (renderer as any)?.currentFocusedEditor ?? (renderer as any)?.currentFocusedRenderable
      if (focused && focused !== target) return
      void pasteFromClipboard()
    })

    async function captureClipboard(): Promise<ClipboardSnapshot> {
      const imageFile = tempPath(`clip-${Date.now()}-${Math.random().toString(16).slice(2)}.png`)
      try {
        if (clipboardHelper) {
          const line = await clipboardHelper.request(`check ${imageFile}`)
          if (line === "IMAGE") return { kind: "image", path: imageFile }
          if (line.startsWith("FILES ")) {
            const decoded = Buffer.from(line.slice(6), "base64").toString("utf8")
            const paths = parsePaths(decoded)
            if (paths.length > 0) return { kind: "files", paths }
          }
          return { kind: "none" }
        }
        if (process.platform === "darwin") return await captureMacClipboard(imageFile)
        return await captureLinuxClipboard(imageFile)
      } catch {
        return { kind: "none" }
      }
    }

    async function restoreClipboard(snapshot: ClipboardSnapshot): Promise<void> {
      if (snapshot.kind === "none") return
      try {
        if (clipboardHelper) {
          await clipboardHelper.request("restore")
          return
        }
        if (process.platform === "darwin") {
          await restoreMacClipboard(snapshot)
          return
        }
        await restoreLinuxClipboard(snapshot)
      } catch {}
    }

    async function pasteFromClipboard(): Promise<void> {
      if (pasteRunning) return
      pasteRunning = true
      let snapshot: ClipboardSnapshot = { kind: "none" }
      let replaced = false
      try {
        snapshot = await captureClipboard()
        if (snapshot.kind === "none") {
          ctx.keymap.dispatch("prompt.paste")
          return
        }

        const payload = snapshot.kind === "files" ? snapshot.paths.join("\n") : snapshot.path
        const wrote = await writeClipboard(payload)
        if (!wrote) throw new Error("Could not open the system clipboard")
        replaced = true

        ctx.keymap.dispatch("prompt.paste")
        await delay(1800)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        ctx.ui.toast.show({
          title: "Paste failed",
          message: message.slice(0, 220) || "Unknown error",
          variant: "error",
        })
      } finally {
        if (replaced) await restoreClipboard(snapshot)
        pasteRunning = false
      }
    }

    async function openPicker(mode: AttachMode): Promise<void> {
      const picked = await pickPaths(mode)
      if (picked.status === "cancelled") return
      if (picked.status === "empty") {
        ctx.ui.toast.show({ title: "Attach", message: "Nothing selected", variant: "warning" })
        return
      }

      const payload = picked.paths.join("\n")
      const previous = await readClipboard()
      const wrote = await writeClipboard(payload)
      if (!wrote) throw new Error("Could not open the system clipboard")

      ctx.keymap.dispatch("prompt.paste")
      await delay(1800)

      const current = await readClipboard()
      if (current === payload && previous !== null) {
        await writeClipboard(previous)
      }

      ctx.ui.toast.show({
        title: "Attach",
        message: describeSelection(mode, picked.paths),
        variant: "success",
      })
    }

    async function attach(): Promise<void> {
      if (running) return
      running = true
      setBusy(true)
      try {
        const mode = await ctx.ui.dialog.select<AttachMode>({
          title: "Attach to prompt",
          options: [
            {
              title: "Files - docs, images, any file",
              value: "files",
              description: "Pick one or many files. Images, PDFs and videos become attachment chips.",
            },
            {
              title: "Folder",
              value: "folder",
              description: "Insert the folder path into the prompt.",
            },
          ],
        })
        if (!mode) return
        await openPicker(mode)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        ctx.ui.toast.show({
          title: "Attach failed",
          message: message.slice(0, 220) || "Unknown error",
          variant: "error",
        })
      } finally {
        running = false
        setBusy(false)
      }
    }

    const PromptAttach = () => {
      let box: any = null
      let timer: ReturnType<typeof setInterval> | undefined

      const updatePosition = () => {
        if (!box) return
        const target = findPromptTextarea(renderer)
        if (!target) {
          if (position() !== null) setPosition(null)
          return
        }
        if (
          typeof target.screenX !== "number" ||
          typeof target.screenY !== "number" ||
          typeof target.width !== "number" ||
          !Number.isFinite(target.screenX) ||
          !Number.isFinite(target.screenY) ||
          target.width <= BUTTON_WIDTH
        ) {
          return
        }
        const parent = box.parent ?? renderer?.root
        const parentX = typeof parent?.screenX === "number" ? parent.screenX : 0
        const parentY = typeof parent?.screenY === "number" ? parent.screenY : 0
        const left = Math.round(target.screenX + target.width - BUTTON_WIDTH - parentX)
        const top = Math.round(target.screenY - parentY)
        if (!Number.isFinite(left) || !Number.isFinite(top)) return
        const current = position()
        if (current && current.left === left && current.top === top && current.width === BUTTON_WIDTH) return
        setPosition({ left, top, width: BUTTON_WIDTH })
      }

      onMount(() => {
        updatePosition()
        queueMicrotask(updatePosition)
        timer = setInterval(updatePosition, 250)
        renderer?.on?.("resize", updatePosition)
      })

      onCleanup(() => {
        if (timer) clearInterval(timer)
        renderer?.off?.("resize", updatePosition)
      })

      return (
        <box
          ref={(r: any) => {
            box = r
            queueMicrotask(updatePosition)
          }}
          visible={position() !== null}
          position="absolute"
          left={position()?.left ?? 0}
          top={position()?.top ?? 0}
          width={BUTTON_WIDTH}
          height={1}
          zIndex={10}
          onMouseDown={(event: any) => {
            event?.stopPropagation?.()
            void attach()
          }}
          onMouseOver={() => setHovered(true)}
          onMouseOut={() => setHovered(false)}
        >
          <text
            onMouseDown={(event: any) => {
              event?.stopPropagation?.()
              void attach()
            }}
            onMouseOver={() => setHovered(true)}
            onMouseOut={() => setHovered(false)}
          >
            <span style={{ fg: busy() ? ctx.theme.text.muted : hovered() ? ctx.theme.text.base : ctx.theme.text.muted }}>
              {busy() ? "picking " : BUTTON_LABEL}
            </span>
          </text>
        </box>
      )
    }

    const Commands = () => {
      ctx.keymap.layer(() => ({
        mode: "global",
        priority: 10,
        commands: [
          {
            id: "shivaay.file.attach",
            title: "Attach files or folder",
            description: "Pick files, images, PDFs or a folder and insert them into the prompt",
            group: "Shivaay",
            bind: "alt+a",
            palette: true,
            suggested: true,
            slash: { name: "attach", aliases: ["file"] },
            run: () => attach(),
          },
        ],
      }))
      ctx.keymap.layer(() => ({
        mode: "global",
        priority: 20,
        target: () => findPromptTextarea(renderer),
        commands: [
          {
            id: "shivaay.file.paste",
            title: "Paste clipboard image or files",
            description: "Paste an image or copied files from the clipboard into the prompt",
            group: "Shivaay",
            bind: "ctrl+v",
            run: (_input, event) => {
              event?.preventDefault?.()
              event?.stopPropagation?.()
              void pasteFromClipboard()
            },
          },
        ],
      }))
      return null
    }

    const disposeOverlay = ctx.ui.slot({
      append: "app",
      render: () => <PromptAttach />,
    })
    const disposeCommands = ctx.ui.slot({
      append: "app",
      render: () => <Commands />,
    })

    return () => {
      if (typeof disposeOverlay === "function") disposeOverlay()
      if (typeof disposeCommands === "function") disposeCommands()
      clipboardHelper?.dispose()
    }
  },
})
