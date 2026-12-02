param([switch]$ListActions)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$liveUrl = 'https://rastan187.github.io/campaign-gazetteer/'
$actions = [ordered]@{
  '1' = 'Preview site locally (opens a separate window)'
  '2' = 'Publish site notes to the live website'
  '3' = 'Update website map + publish site notes (choose a saved Hex Kit map)'
  '4' = 'Export player map image for Owlbear (opens exporter)'
  '5' = 'Open campaign writing folder'
  '6' = 'Open live website'
  '7' = 'Check publication without going live'
  '8' = 'Read everyday workflow guide'
  '0' = 'Exit'
}
if ($ListActions) { $actions.GetEnumerator() | ForEach-Object { "$($_.Key). $($_.Value)" }; return }

while ($true) {
  Write-Host "`nCAMPAIGN TOOLS" -ForegroundColor Cyan
  Write-Host 'Save your notes/map before previewing or publishing.'
  Write-Host 'The publish checkbox includes a note; it does not send it live.'
  $actions.GetEnumerator() | ForEach-Object { Write-Host "  $($_.Key). $($_.Value)" }
  $choice = Read-Host 'Choose an action'
  if ($choice -eq '0') { break }
  try {
    switch ($choice) {
      '1' {
        if (Get-NetTCPConnection -LocalPort 4175 -State Listen -ErrorAction SilentlyContinue) {
          Write-Host 'A server is already using the preview port. Opening the existing preview.'
        } else {
          # This is an interactive preview console: the owner needs its build logs and stop control.
          Start-Process powershell.exe -ArgumentList @('-NoProfile', '-NoExit', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $PSScriptRoot 'wiki-preview.ps1') + '"')) -WorkingDirectory $repoRoot
          Write-Host 'Wait for the preview window to report ready, then refresh the browser.'
        }
        Start-Process 'http://127.0.0.1:4175/campaign-gazetteer/wiki/'
      }
      '2' { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'publish-site.ps1'); if ($LASTEXITCODE -ne 0) { throw 'Publication stopped. See the error above.' } }
      '3' { & powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'publish-map.ps1'); if ($LASTEXITCODE -ne 0) { throw 'Map publication stopped. See the error above.' } }
      '4' {
        $exporter = 'C:\Campaign Apps\Player Map Exporter\Player Map Exporter.exe'
        if (-not (Test-Path -LiteralPath $exporter)) { $exporter = Join-Path $repoRoot 'outputs/Player Map Exporter/Player Map Exporter.exe' }
        if (-not (Test-Path -LiteralPath $exporter)) { throw 'The map exporter is not installed here. Ask Codex to rebuild the Player Map Exporter.' }
        Start-Process -FilePath $exporter -WorkingDirectory (Split-Path -Parent $exporter)
      }
      '5' {
        $config = Get-Content -LiteralPath (Join-Path $repoRoot '.wiki.local.json') -Raw | ConvertFrom-Json
        $source = if ($config.writingFolder) { $config.writingFolder } else { $config.source }
        if (-not [IO.Path]::IsPathRooted($source)) { $source = Join-Path $repoRoot $source }
        if (-not (Test-Path -LiteralPath $source -PathType Container)) { throw 'The configured writing folder is missing. Ask Codex to reconnect your Obsidian publishing folder.' }
        Invoke-Item -LiteralPath $source
      }
      '6' { Start-Process $liveUrl }
      '7' { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'publish-site.ps1') --check; if ($LASTEXITCODE -ne 0) { throw 'Publication check failed. See the error above.' } }
      '8' { notepad.exe (Join-Path $repoRoot 'docs/everyday-workflow.md') }
      default { Write-Host 'Enter one of the numbers above.' }
    }
  } catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
  }
}
