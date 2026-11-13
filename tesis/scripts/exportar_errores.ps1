# Exporta workflow_errors (sin el stack) a experimento/workflow_errors.csv, para el análisis de H4.
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$pg = @{}
foreach ($l in Get-Content '.env' -Encoding UTF8) { if ($l -match '^\s*(POSTGRES_USER|POSTGRES_DB)\s*=\s*(.*)$') { $pg[$Matches[1]] = $Matches[2].Trim().Trim('"') } }
$q = 'SELECT id, workflow_name, node_name, left(error_message, 300) AS error_message, created_at FROM workflow_errors ORDER BY id'
$csv = & docker exec tesis_postgres psql -U $pg['POSTGRES_USER'] -d $pg['POSTGRES_DB'] -X -q --csv -c $q 2>&1
[System.IO.File]::WriteAllText((Join-Path $Root 'experimento/workflow_errors.csv'), (($csv | Out-String).TrimEnd() + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Listo: experimento/workflow_errors.csv ($(@($csv).Count - 1) errores)"
