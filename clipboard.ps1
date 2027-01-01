$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = $utf8
[Console]::OutputEncoding = $utf8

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
