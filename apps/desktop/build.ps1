$ErrorActionPreference = "Stop"

$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    throw "Microsoft .NET Framework csc.exe not found at $csc"
}

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $dist | Out-Null

$launcherExe = Join-Path $dist "CampusCloudDesktop.exe"
$setupExe = Join-Path $dist "CampusCloudDesktopSetup.exe"
$icoFile = Join-Path $root "campuscloud.ico"
$icoArg = if (Test-Path $icoFile) { "/win32icon:$icoFile" } else { "" }

Write-Host "Compiling CampusCloudDesktop.exe..."
& $csc /nologo /target:winexe /optimize+ $icoArg /out:$launcherExe `
    /r:System.Windows.Forms.dll `
    (Join-Path $root "src\CampusCloudLauncher.cs")
if ($LASTEXITCODE -ne 0) { throw "Launcher compilation failed." }

Write-Host "Compiling CampusCloudDesktopSetup.exe..."
& $csc /nologo /target:winexe /optimize+ $icoArg /out:$setupExe `
    /r:System.Windows.Forms.dll `
    /resource:"$launcherExe,CampusCloudDesktop.exe" `
    (Join-Path $root "src\CampusCloudSetup.cs")
if ($LASTEXITCODE -ne 0) { throw "Setup compilation failed." }

$hash = (Get-FileHash -Algorithm SHA256 $setupExe).Hash.ToLower()
$size = (Get-Item $setupExe).Length
Write-Host "Built: $setupExe ($size bytes, sha256=$hash)"

