[CmdletBinding()]
param(
  [string]$MapPath,
  [string]$AssetRoot = "E:\books\RPG\Hex Kit\HPS Cartography Kit",
  [switch]$NoPush
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$mapOutput = "content/region1-player-map.json"
$tileOutput = "public/map-tiles"

function Select-HexKitMap {
  Add-Type -AssemblyName System.Windows.Forms
  $dialog = New-Object System.Windows.Forms.OpenFileDialog
  $dialog.Title = "Choose the Hex Kit map to publish"
  $dialog.Filter = "Hex Kit maps (*.map)|*.map|All files (*.*)|*.*"
  $dialog.InitialDirectory = "E:\books\RPG\Hex Kit"
  $dialog.CheckFileExists = $true
  $dialog.Multiselect = $false

  try {
    if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
      return $dialog.FileName
    }
    return $null
  }
  finally {
    $dialog.Dispose()
  }
}

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments
  )

  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "'$Command $($Arguments -join ' ')' failed with exit code $LASTEXITCODE."
  }
}

try {
  if ([string]::IsNullOrWhiteSpace($MapPath)) {
    $MapPath = Select-HexKitMap
    if ([string]::IsNullOrWhiteSpace($MapPath)) {
      Write-Host "No map selected. Nothing was published."
      exit 0
    }
  }

  if (-not (Test-Path -LiteralPath $MapPath -PathType Leaf)) {
    throw "Hex Kit map not found: $MapPath"
  }
  if (-not (Test-Path -LiteralPath $AssetRoot -PathType Container)) {
    throw "Cartography asset folder not found: $AssetRoot"
  }

  $bundledNode = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
  $node = if (Test-Path -LiteralPath $bundledNode) { $bundledNode } else { (Get-Command node -ErrorAction Stop).Source }

  Push-Location $repoRoot
  try {
    Write-Host "Preparing: $([System.IO.Path]::GetFileName($MapPath))" -ForegroundColor Cyan
    Invoke-Checked $node @("scripts/build-hex-map.mjs", $MapPath, $AssetRoot)
    Invoke-Checked $node @("scripts/check-player-map.mjs", $MapPath)

    if ($NoPush) {
      Write-Host "Dry run complete. Nothing was committed or published." -ForegroundColor Green
      return
    }

    Write-Host 'Publishing the map and all opted-in site notes...' -ForegroundColor Cyan
    Invoke-Checked $node @('scripts/publish-site.mjs', '--include', $mapOutput, '--include', $tileOutput, '--message', 'Update player map and campaign notes')
  }
  finally {
    Pop-Location
  }
}
catch {
  Write-Host ""
  Write-Host "Map publishing stopped: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
