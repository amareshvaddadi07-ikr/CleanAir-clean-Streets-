$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (!$ScriptDir) { $ScriptDir = Get-Location }

# Path to local node folder
$LocalNodeDir = Join-Path $ScriptDir ".node"

if (!(Test-Path (Join-Path $LocalNodeDir "node.exe"))) {
    Write-Error "Local node.exe not found under $LocalNodeDir. Please run the setup first."
    exit 1
}

# Add local node folder to PATH (temporarily for this script execution session)
$env:Path = "$LocalNodeDir;" + $env:Path

# Execute the remaining arguments
if ($args.Count -gt 0) {
    $command = $args[0]
    $commandArgs = $args[1..($args.Count-1)]
    & $command $commandArgs
} else {
    Write-Host "Local Node.js environment active. PATH modified temporarily."
    Write-Host "Running 'node -v' as default action:"
    node -v
}
