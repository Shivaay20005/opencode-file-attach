param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("files", "folder")]
  [string]$Mode,
  [Parameter(Mandatory = $true)]
  [string]$OutFile
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$selected = @()
$owner = New-Object System.Windows.Forms.Form
$owner.Text = "OpenCode attach"
$owner.StartPosition = "CenterScreen"
$owner.Size = New-Object System.Drawing.Size(1, 1)
$owner.ShowInTaskbar = $false
$owner.TopMost = $true
$owner.Opacity = 0
$owner.Show()

try {
  if ($Mode -eq "files") {
    $dlg = New-Object System.Windows.Forms.OpenFileDialog
    $dlg.Title = "Attach files to OpenCode"
    $dlg.Multiselect = $true
    $dlg.CheckFileExists = $true
    $dlg.RestoreDirectory = $true
    $dlg.Filter = "All files (*.*)|*.*|Images, PDFs and videos|*.png;*.jpg;*.jpeg;*.gif;*.webp;*.avif;*.svg;*.pdf;*.mp4;*.mov;*.m4v|Documents|*.txt;*.md;*.pdf;*.doc;*.docx;*.xls;*.xlsx;*.csv;*.json;*.xml;*.yaml;*.yml;*.log;*.ps1;*.ts;*.tsx;*.js;*.py|Images|*.png;*.jpg;*.jpeg;*.gif;*.webp;*.avif;*.svg"
    if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
      $selected = @($dlg.FileNames)
    }
  }
  else {
    $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
    $dlg.Description = "Choose a folder to attach to OpenCode"
    $dlg.ShowNewFolderButton = $false
    if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
      $selected = @($dlg.SelectedPath)
    }
  }
}
finally {
  $owner.Close()
  $owner.Dispose()
}

$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($selected.Count -eq 0) {
  [System.IO.File]::WriteAllText($OutFile, "", $utf8)
  exit 3
}
[System.IO.File]::WriteAllLines($OutFile, [string[]]$selected, $utf8)
exit 0
