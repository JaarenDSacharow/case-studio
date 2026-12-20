$ErrorActionPreference = 'Stop'
$worker = Join-Path $PSScriptRoot 'worker.cjs'
$running = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like "*$worker*" }
if ($running) { Write-Output "Case Studio worker already running $($running.ProcessId)"; return }
$node = (Get-Command node.exe).Source
& $node $worker --check
if ($LASTEXITCODE -ne 0) { throw "Worker preflight failed" }
$process = Start-Process -FilePath $node -ArgumentList ('"' + $worker + '"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput "$PSScriptRoot/worker.log" -RedirectStandardError "$PSScriptRoot/worker-error.log"
Write-Output "Started Case Studio worker $($process.Id)"
