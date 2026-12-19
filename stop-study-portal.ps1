$ports = @(5000, 5173)
$pids = @()

foreach ($port in $ports) {
    $listeners = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
    foreach ($listener in $listeners) {
        if ($listener.OwnedProcess -and $listener.OwnedProcess -notin $pids) {
            $pids += [int]$listener.OwnedProcess
        }
    }
}

foreach ($processId in $pids) {
    Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
}

Write-Host "Study Portal servers stopped."
