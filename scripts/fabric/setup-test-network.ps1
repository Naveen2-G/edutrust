param(
  [ValidateSet('Status','Network','Deploy','SeedTestAnchor','WriteEnv','Down')]
  [string]$Mode = 'Status'
)

$ErrorActionPreference = 'Stop'
$gitBash = 'C:\Program Files\Git\bin\bash.exe'
if (-not (Test-Path -LiteralPath $gitBash)) { throw 'Git for Windows bash.exe is required.' }
$scriptPath = (Resolve-Path (Join-Path $PSScriptRoot 'setup-test-network.sh')).Path
$argument = switch ($Mode) {
  'Status' { '--status' }
  'Network' { '--network' }
  'Deploy' { '--deploy' }
  'SeedTestAnchor' { '--seed-test-anchor' }
  'WriteEnv' { '--write-env' }
  'Down' { '--down' }
}
& $gitBash $scriptPath $argument
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
