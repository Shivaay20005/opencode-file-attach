$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = $utf8
[Console]::OutputEncoding = $utf8

$hookSource = @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class ShivaayPasteHook {
    private delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)]
    private struct KBDLLHOOKSTRUCT {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public UIntPtr dwExtraInfo;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int x; public int y; }
    [StructLayout(LayoutKind.Sequential)]
    private struct MSG {
        public IntPtr hwnd;
        public uint message;
        public UIntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
        public uint lPrivate;
    }
    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);
    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);
    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
    [DllImport("user32.dll")]
    private static extern bool IsClipboardFormatAvailable(uint format);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern uint RegisterClipboardFormat(string name);
    [DllImport("kernel32.dll")]
    private static extern IntPtr GetModuleHandle(string lpModuleName);
    [DllImport("user32.dll")]
    private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
    [DllImport("user32.dll")]
    private static extern bool PeekMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);
    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")]
    private static extern bool PostThreadMessage(uint idThread, uint msg, IntPtr wParam, IntPtr lParam);

    private const int WH_KEYBOARD_LL = 13;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const uint WM_QUIT = 0x0012;
    private const int VK_CONTROL = 0x11;
    private const int VK_MENU = 0x12;
    private const int VK_V = 0x56;
    private const uint CF_HDROP = 15;
    private const uint CF_BITMAP = 2;
    private const uint CF_DIB = 8;
    private const uint CF_DIBV5 = 17;

    private static LowLevelKeyboardProc proc = HookCallback;
    private static IntPtr hook = IntPtr.Zero;
    private static uint threadId = 0;
    private static readonly object outputLock = new object();
    private static int lastTick = 0;
    private static readonly uint CF_PNG = RegisterClipboardFormat("PNG");

    public static void Start() {
        Thread thread = new Thread(Run);
        thread.IsBackground = true;
        thread.Start();
    }

    public static void Stop() {
        if (threadId != 0) PostThreadMessage(threadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
    }

    private static void Run() {
        threadId = GetCurrentThreadId();
        MSG msg;
        PeekMessage(out msg, IntPtr.Zero, 0, 0, 0);
        hook = SetWindowsHookEx(WH_KEYBOARD_LL, proc, GetModuleHandle(null), 0);
        if (hook == IntPtr.Zero) return;
        while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) {}
        if (hook != IntPtr.Zero) { UnhookWindowsHookEx(hook); hook = IntPtr.Zero; }
    }

    private static bool IsOpenCodeWindow() {
        IntPtr hwnd = GetForegroundWindow();
        if (hwnd == IntPtr.Zero) return false;
        StringBuilder sb = new StringBuilder(512);
        GetWindowText(hwnd, sb, sb.Capacity);
        string title = sb.ToString().Trim();
        if (title.Length == 0) return false;
        if (title.Equals("OC", StringComparison.OrdinalIgnoreCase)) return true;
        if (title.StartsWith("OC |", StringComparison.OrdinalIgnoreCase)) return true;
        if (title.StartsWith("OC -", StringComparison.OrdinalIgnoreCase)) return true;
        if (title.IndexOf("OpenCode", StringComparison.OrdinalIgnoreCase) >= 0) return true;
        if (title.Equals("Rune", StringComparison.OrdinalIgnoreCase)) return true;
        if (title.StartsWith("Rune |", StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    private static bool HasImageOrFiles() {
        if (IsClipboardFormatAvailable(CF_HDROP)) return true;
        if (IsClipboardFormatAvailable(CF_BITMAP)) return true;
        if (IsClipboardFormatAvailable(CF_DIB)) return true;
        if (IsClipboardFormatAvailable(CF_DIBV5)) return true;
        return CF_PNG != 0 && IsClipboardFormatAvailable(CF_PNG);
    }

    private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam) {
        if (nCode >= 0 && (wParam == (IntPtr)WM_KEYDOWN || wParam == (IntPtr)WM_SYSKEYDOWN)) {
            KBDLLHOOKSTRUCT info = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
            if (info.vkCode == VK_V) {
                bool ctrl = (GetAsyncKeyState(VK_CONTROL) & 0x8000) != 0;
                bool alt = (GetAsyncKeyState(VK_MENU) & 0x8000) != 0;
                if (ctrl && !alt && IsOpenCodeWindow() && HasImageOrFiles()) {
                    int now = Environment.TickCount;
                    if (unchecked(now - lastTick) < 350) return (IntPtr)1;
                    lastTick = now;
                    lock (outputLock) {
                        Console.Error.WriteLine("PASTE");
                        Console.Error.Flush();
                    }
                    return (IntPtr)1;
                }
            }
        }
        return CallNextHookEx(hook, nCode, wParam, lParam);
    }
}
'@

try {
  Add-Type -TypeDefinition $hookSource -Language CSharp
  [ShivaayPasteHook]::Start()
}
catch {
}

$script:mode = "none"
$script:imagePath = $null
$script:files = @()

function Send-Line([string]$value) {
  [Console]::Out.WriteLine($value)
  [Console]::Out.Flush()
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $line = $line.Trim()
  if ($line.Length -eq 0) { continue }

  try {
    if ($line -eq "quit") {
      break
    }
    elseif ($line -eq "restore") {
      if ($script:mode -eq "image" -and $script:imagePath -and (Test-Path -LiteralPath $script:imagePath)) {
        $image = [System.Drawing.Image]::FromFile($script:imagePath)
        try {
          [System.Windows.Forms.Clipboard]::SetImage($image)
        }
        finally {
          $image.Dispose()
        }
      }
      elseif ($script:mode -eq "files" -and $script:files.Count -gt 0) {
        $list = New-Object System.Collections.Specialized.StringCollection
        foreach ($file in $script:files) { [void]$list.Add($file) }
        [System.Windows.Forms.Clipboard]::SetFileDropList($list)
      }
      $script:mode = "none"
      $script:imagePath = $null
      $script:files = @()
      Send-Line "OK"
    }
    elseif ($line.StartsWith("check ")) {
      $outFile = $line.Substring(6)
      $script:mode = "none"
      $script:imagePath = $null
      $script:files = @()

      if ([System.Windows.Forms.Clipboard]::ContainsImage()) {
        $image = [System.Windows.Forms.Clipboard]::GetImage()
        try {
          $image.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
        }
        finally {
          $image.Dispose()
        }
        $script:mode = "image"
        $script:imagePath = $outFile
        Send-Line "IMAGE"
      }
      elseif ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) {
        $paths = @()
        foreach ($path in [System.Windows.Forms.Clipboard]::GetFileDropList()) {
          if ($path) { $paths += [string]$path }
        }
        if ($paths.Count -gt 0) {
          $script:mode = "files"
          $script:files = $paths
          $encoded = [Convert]::ToBase64String($utf8.GetBytes(($paths -join "`n")))
          Send-Line "FILES $encoded"
        }
        else {
          Send-Line "NONE"
        }
      }
      else {
        Send-Line "NONE"
      }
    }
    else {
      Send-Line "ERR unknown command"
    }
  }
  catch {
    $message = $_.Exception.Message -replace "`r?`n", " "
    Send-Line "ERR $message"
  }
}
