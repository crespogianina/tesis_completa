<#
.SYNOPSIS
  Las tres corridas del Escenario B (Cap. 3, 3.7), una detrás de otra. Lo llama ESCENARIO_B.cmd.
  Cada corrida empieza con la base vacía (levantar.ps1 -LimpiarDatos: no toca agentes, propiedades,
  n8n ni Gmail). Si una corrida se corta (por ejemplo, el modelo no respondió), volver a ejecutar
  ESCENARIO_B.cmd sigue desde el caso pendiente, sin vaciar la base.
  Al final cancela los seguimientos pendientes, para que WF-4 no les escriba a los clientes ficticios.
#>
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
New-Item -ItemType Directory -Force 'experimento' | Out-Null
# Que Windows no suspenda la PC mientras corre el experimento (se libera solo al cerrar la ventana).
Add-Type -Namespace MF -Name Energia -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
$null = [MF.Energia]::SetThreadExecutionState([uint32]2147483649)   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
foreach ($n in 1, 2, 3) {
  if (Test-Path "experimento/resultados_db_B_r$n.csv") { Write-Host "Corrida $n ya terminada (experimento/resultados_db_B_r$n.csv)." -ForegroundColor Green; continue }
  if (-not (Test-Path "experimento/resultados_B_r$n.csv")) {
    & (Join-Path $PSScriptRoot 'levantar.ps1') -SoloPrueba -LimpiarDatos -SinPrueba
    if ($LASTEXITCODE -ne 0) { Write-Host "El arranque falló antes de la corrida ${n}: revisá el mensaje de arriba." -ForegroundColor Red; exit 1 }
    # levantar.ps1 reescribe entorno.txt en cada arranque: se guarda una copia por corrida como evidencia
    # de la configuración con la que corrió cada una (modelo, emails, commit, huella).
    Copy-Item 'experimento/entorno.txt' "experimento/entorno_B_r$n.txt" -Force
  }
  & (Join-Path $PSScriptRoot 'escenario_b.ps1') -Corrida $n
  if ($LASTEXITCODE -ne 0) { Write-Host "La corrida $n no terminó. Volvé a ejecutar ESCENARIO_B.cmd para seguir." -ForegroundColor Yellow; exit $LASTEXITCODE }
}
$pg = @{}
foreach ($l in Get-Content '.env' -Encoding UTF8) { if ($l -match '^\s*(POSTGRES_USER|POSTGRES_DB)\s*=\s*(.*)$') { $pg[$Matches[1]] = $Matches[2].Trim().Trim('"') } }
& docker exec tesis_postgres psql -U $pg['POSTGRES_USER'] -d $pg['POSTGRES_DB'] -X -q -c "UPDATE seguimientos SET estado = 'cancelado', updated_at = NOW() WHERE estado = 'pendiente'" | Out-Null
Write-Host ''
Write-Host 'ESCENARIO B TERMINADO: las 3 corridas están en tesis/experimento/. Avisale a Claude.' -ForegroundColor Green
exit 0
