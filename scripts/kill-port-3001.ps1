$connections = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue
if (-not $connections) {
  Write-Output "NoProcessOnPort3001"
  exit 0
}

$pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
foreach ($pidToKill in $pids) {
  try {
    Stop-Process -Id $pidToKill -Force -ErrorAction Stop
    Write-Output "KilledPID:$pidToKill"
  } catch {
    Write-Output "FailedPID:$pidToKill"
  }
}

