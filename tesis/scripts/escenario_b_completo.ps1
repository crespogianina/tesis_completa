<#
.SYNOPSIS
  Las tres corridas del Escenario B (Cap. 3, 3.7), una detrás de otra. Lo llama ESCENARIO_B.cmd.
  Cada corrida empieza con la base vacía (levantar.ps1 -LimpiarDatos: no toca agentes, propiedades,
  n8n ni Gmail). Si una corrida se corta (por ejemplo, el modelo no respondió), volver a ejecutar
  ESCENARIO_B.cmd sigue desde el caso pendiente, sin vaciar la base.
  Al final cancela los seguimientos pendientes, para que WF-4 no les escriba a los clientes ficticios.

  Cada modelo guarda sus corridas en su propia carpeta, según .env:
    LLM_LOCAL distinto de true          -> experimento/gemini/
    LLM_LOCAL=true y OLLAMA_MODELO=x:y  -> experimento/x_y/   (por ejemplo, experimento/qwen2.5_7b/)
  Así las corridas de Gemini y las del modelo local no se pisan. Para pasar de un modelo al otro alcanza
  con cambiar .env y volver a ejecutar ESCENARIO_B.cmd.
#>
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$envVars = @{}
foreach ($l in Get-Content '.env' -Encoding UTF8) {
  if ($l -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") }
}
# Mismo criterio que levantar.ps1 para elegir el modelo (y el mismo modelo local por defecto).
if ($envVars['LLM_LOCAL'] -eq 'true') {
  $modelo = $(if ($envVars['OLLAMA_MODELO']) { $envVars['OLLAMA_MODELO'] } else { 'qwen2.5:3b' })
  $nombreCarpeta = $modelo -replace '[^A-Za-z0-9._-]', '_'
} else {
  $modelo = 'gemini'; $nombreCarpeta = 'gemini'
}
$Carpeta = "experimento/$nombreCarpeta"
New-Item -ItemType Directory -Force $Carpeta | Out-Null
Write-Host "Modelo de lenguaje según .env: $modelo. Las corridas se guardan en tesis/$Carpeta/." -ForegroundColor Cyan

# Modelo que tiene cargado n8n, según el último arranque (levantar.ps1 lo anota en entorno.txt).
function ModeloCargado {
  if (-not (Test-Path 'experimento/entorno.txt')) { return '' }
  $linea = Get-Content 'experimento/entorno.txt' -Encoding UTF8 | Where-Object { $_ -match '^\s+WF-2 ' } | Select-Object -First 1
  if ($linea -match 'Ollama (\S+)') { return $Matches[1] }
  if ($linea -match 'gemini') { return 'gemini' }
  return ''
}

# Que Windows no suspenda la PC mientras corre el experimento (se libera solo al cerrar la ventana).
Add-Type -Namespace MF -Name Energia -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
$null = [MF.Energia]::SetThreadExecutionState([uint32]2147483649)   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
foreach ($n in 1, 2, 3) {
  if (Test-Path "$Carpeta/resultados_db_B_r$n.csv") { Write-Host "Corrida $n ya terminada ($Carpeta/resultados_db_B_r$n.csv)." -ForegroundColor Green; continue }
  if (-not (Test-Path "$Carpeta/resultados_B_r$n.csv")) {
    & (Join-Path $PSScriptRoot 'levantar.ps1') -SoloPrueba -LimpiarDatos -SinPrueba
    if ($LASTEXITCODE -ne 0) { Write-Host "El arranque falló antes de la corrida ${n}: revisá el mensaje de arriba." -ForegroundColor Red; exit 1 }
    # levantar.ps1 reescribe entorno.txt en cada arranque: se guarda una copia por corrida como evidencia
    # de la configuración con la que corrió cada una (modelo, emails, commit, huella).
    Copy-Item 'experimento/entorno.txt' "$Carpeta/entorno_B_r$n.txt" -Force
  }
  # Una corrida que se retoma no pasa por levantar.ps1: si mientras tanto se arrancó el sistema con otro
  # modelo, n8n tiene cargado ese otro y la corrida mezclaría modelos. En ese caso no se sigue.
  $cargado = ModeloCargado
  if ($cargado -ne $modelo) {
    Write-Host "n8n tiene cargado el modelo '$cargado', pero .env indica '$modelo'." -ForegroundColor Red
    Write-Host "La corrida $n quedó a medias con '$modelo' y no puede seguir con otro modelo. Borrá $Carpeta/resultados_B_r$n.csv para empezarla de nuevo (desde la base vacía) y volvé a ejecutar ESCENARIO_B.cmd." -ForegroundColor Red
    exit 1
  }
  & (Join-Path $PSScriptRoot 'escenario_b.ps1') -Corrida $n -Carpeta $Carpeta
  if ($LASTEXITCODE -ne 0) { Write-Host "La corrida $n no terminó. Volvé a ejecutar ESCENARIO_B.cmd para seguir." -ForegroundColor Yellow; exit $LASTEXITCODE }
}
& docker exec tesis_postgres psql -U $envVars['POSTGRES_USER'] -d $envVars['POSTGRES_DB'] -X -q -c "UPDATE seguimientos SET estado = 'cancelado', updated_at = NOW() WHERE estado = 'pendiente'" | Out-Null
Write-Host ''
Write-Host "ESCENARIO B TERMINADO ($modelo): las 3 corridas están en tesis/$Carpeta/. Avisale a Claude." -ForegroundColor Green
exit 0
