$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$bundledNode = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$wikiNode = if (Test-Path -LiteralPath $bundledNode) { $bundledNode } elseif ($nodeCommand) { $nodeCommand.Source } else { throw 'Install Node.js 22 or newer.' }
Push-Location $repoRoot
try {
  & $wikiNode 'scripts/wiki.mjs' 'preview'
  if ($LASTEXITCODE -ne 0) { throw 'The wiki preview stopped. See the message above.' }
} finally { Pop-Location }
