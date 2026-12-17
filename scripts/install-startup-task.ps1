# Register CAMPUS CLOUD Core Agent as a Windows user-logon background task
$RootDir = Split-Path -Parent $PSScriptRoot
$PythonW = Join-Path $RootDir ".venv\Scripts\pythonw.exe"
if (-not (Test-Path $PythonW)) {
    $PythonW = Join-Path $RootDir ".venv\Scripts\python.exe"
}

$Action = New-ScheduledTaskAction -Execute $PythonW -Argument "-m core.main" -WorkingDirectory $RootDir
$Trigger = New-ScheduledTaskTrigger -AtLogOn
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Days 0)

Register-ScheduledTask -TaskName "CampusCloudAgent" -Action $Action -Trigger $Trigger -Settings $Settings -Description "Runs the CAMPUS CLOUD local-first Core Agent in the background." -Force | Out-Null
Write-Host "Registered Windows Scheduled Task 'CampusCloudAgent'. It will start automatically on logon."

