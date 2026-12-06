# Registers (or removes) the daily 6:00 PM IST job matcher task.
#
#   powershell -ExecutionPolicy Bypass -File .\schedule.ps1
#   powershell -ExecutionPolicy Bypass -File .\schedule.ps1 -Remove
#
# Run PowerShell as Administrator if the task must run while you are signed out.

param(
  [switch]$Remove,
  [string]$TaskName = "JobMatcher-Daily",
  [string]$RunAt = "18:00"
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$batch = Join-Path $here "run.bat"

if ($Remove) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Removed scheduled task '$TaskName'."
  exit 0
}

if (-not (Test-Path $batch)) {
  throw "run.bat not found at $batch"
}

$action = New-ScheduledTaskAction -Execute $batch -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -Daily -At $RunAt
$settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -WakeToRun `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description "Daily SAP support job fetch (LinkedIn + Apify web search), resume match scoring, Excel update and Telegram delivery" `
  -Force | Out-Null

Write-Host "Registered '$TaskName' to run daily at $RunAt (PC local time)."
Write-Host "Test it now:  Start-ScheduledTask -TaskName '$TaskName'"
Write-Host "Remove it:    powershell -ExecutionPolicy Bypass -File .\schedule.ps1 -Remove"

