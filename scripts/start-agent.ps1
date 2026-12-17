# CAMPUS CLOUD — Start Core Agent (Windows 11)
param(
    [switch]$OpenBrowser,
    [string]$DataDir = ""
)

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

if ($DataDir -ne "") {
    $env:CAMPUSCLOUD_DATA_DIR = $DataDir
}

$Existing = Get-NetTCPConnection -LocalPort 4310 -State Listen -ErrorAction SilentlyContinue
if ($Existing) {
    Write-Host "CAMPUS CLOUD Core Agent is already running on http://127.0.0.1:4310"
} else {
    $Python = Join-Path $RootDir ".venv\Scripts\python.exe"
    if (-not (Test-Path $Python)) {
        Write-Error "Python virtual environment not found at $Python"
        exit 1
    }
    if ($OpenBrowser) {
        Start-Process "http://127.0.0.1:4310"
    }
    & $Python -m core.main
}

