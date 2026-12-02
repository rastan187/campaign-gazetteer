param([Parameter(ValueFromRemainingArguments = $true)][string[]]$PublishArguments)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$bundledNode = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$siteNode = if (Test-Path -LiteralPath $bundledNode) { $bundledNode } elseif ($nodeCommand) { $nodeCommand.Source } else { throw 'Install Node.js 22 or newer.' }
Push-Location $repoRoot
try {
  & $siteNode 'scripts/publish-site.mjs' @PublishArguments
  if ($LASTEXITCODE -ne 0) { throw 'Publication stopped. Read the error above; your writing files have been preserved.' }
} finally { Pop-Location }
