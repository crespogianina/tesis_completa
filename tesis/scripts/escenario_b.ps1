<#
.SYNOPSIS
  Escenario B (Cap. 3, 3.7): envía los casos del corpus al webhook de WF-1, de a uno, y exporta lo que
  quedó en la base. Es la misma lógica que scripts/run_experiment.py, en PowerShell, para correrlo en
  Windows sin instalar Python (ESCENARIO_B.cmd).

  Cada caso se envía cuando el anterior terminó de procesarse:
    - lead nuevo: hasta que WF-3 programa (u omite) el seguimiento o WF-2 lo deriva a revisión manual;
    - duplicado: cuando WF-1 registra el evento duplicado_detectado;
    - HTTP distinto de 200: no hay nada que esperar.
  Si no termina en -Timeout segundos queda como sin_terminar; si aparece un error en workflow_errors y no
  termina en 20 s, como error_workflow. Si el modelo de lenguaje no respondió (el lead va a revisión manual
  con "Error de Gemini", el texto que usa WF-2 también con el modelo local), no es una decisión del sistema:
  se borra el lead, el caso queda pendiente y la tanda se corta. Repetir el mismo comando sigue desde ahí.

  Salida (UTF-8 sin BOM, mismas columnas que run_experiment.py y resultados_escenario_b.sql):
    <Carpeta>/resultados_B_r<Corrida>.csv      un renglón por caso enviado
    <Carpeta>/resultados_db_B_r<Corrida>.csv   lo que quedó en la base, al terminar los 100 casos
.PARAMETER Carpeta
  Carpeta de salida, relativa a tesis/ (escenario_b_completo.ps1 pasa una por modelo, p. ej. experimento/gemini).
.PARAMETER Corrida
  Número de corrida (1, 2 o 3). Cada corrida empieza con la base vacía (ESCENARIO_B.cmd la vacía).
#>
param(
  [int]$Corrida = 1,
  [string]$Carpeta = 'experimento',
  [int]$Timeout = 300,
  [double]$Pausa = 2
)
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$utf8 = New-Object System.Text.UTF8Encoding($false)

$envVars = @{}
foreach ($linea in Get-Content '.env' -Encoding UTF8) {
  if ($linea -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") }
}
$PgUser = $envVars['POSTGRES_USER']; $PgDb = $envVars['POSTGRES_DB']
$Url = 'http://localhost:5679/webhook/leads/ingest'

# Consulta con límite de tiempo: si docker exec se cuelga (Docker Desktop ocupado, la PC salió de
# suspensión), se mata el proceso y se reintenta, en vez de dejar la corrida trabada.
# La consulta va por la entrada estándar (no como argumento), así las comillas no se pierden.
function Sql([string]$Consulta, [int]$Segundos = 30) {
  for ($intento = 1; $intento -le 3; $intento++) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'docker'
    $psi.Arguments = "exec -i tesis_postgres psql -U $PgUser -d $PgDb -X -q -A -t -F | -v ON_ERROR_STOP=1 -f -"
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.RedirectStandardInput = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8; $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    $bytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($Consulta + ";`n")
    $p.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length); $p.StandardInput.Close()
    $tOut = $p.StandardOutput.ReadToEndAsync(); $tErr = $p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($Segundos * 1000)) {
      try { $p.Kill() } catch { }
      Write-Host "  (la consulta a la base tardó más de $Segundos s; reintento $intento de 3)" -ForegroundColor Yellow
      continue
    }
    $p.WaitForExit()
    if ($p.ExitCode -ne 0) { throw "SQL falló: $($tErr.Result)" }
    $t = $tOut.Result.Trim()
    if ($t) { return , ($t -split '\|') } else { return , @() }
  }
  throw 'La base no responde (docker exec colgado tres veces seguidas).'
}
function Marcas {
  $r = Sql 'SELECT (SELECT COALESCE(MAX(id), 0) FROM leads), (SELECT COALESCE(MAX(id), 0) FROM lead_events), (SELECT COALESCE(MAX(id), 0) FROM workflow_errors)'
  return @([int64]$r[0], [int64]$r[1], [int64]$r[2])
}
function Estado($m) {
  $r = Sql ("SELECT (SELECT MIN(id) FROM leads WHERE id > $($m[0])), " +
    "(SELECT tipo_evento FROM lead_events WHERE id > $($m[1]) AND tipo_evento IN ('seguimiento_programado','seguimiento_omitido','revision_manual_requerida') " +
    "   AND lead_id = (SELECT MIN(id) FROM leads WHERE id > $($m[0])) ORDER BY id LIMIT 1), " +
    "(SELECT MIN(lead_id) FROM lead_events WHERE id > $($m[1]) AND tipo_evento = 'duplicado_detectado'), " +
    "(SELECT COUNT(*) FROM workflow_errors WHERE id > $($m[2]))")
  $lead = $r[0]; $evento = $r[1]; $dup = $r[2]; $errores = [int]$r[3]
  if ($dup -and -not $lead) { return @($dup, 'duplicado', $errores) }
  if ($lead -and $evento -eq 'revision_manual_requerida') {
    $sinIA = (Sql "SELECT COUNT(*) FROM lead_events WHERE lead_id = $lead AND tipo_evento = 'revision_manual_requerida' AND descripcion LIKE '%Error de Gemini%'")[0]
    if ($sinIA -ne '0') { return @($lead, 'sin_gemini', $errores) }
  }
  if ($lead -and $evento) {
    return @($lead, $(if ($evento -eq 'revision_manual_requerida') { 'revision_manual' } else { 'clasificado' }), $errores)
  }
  return @($lead, '', $errores)
}
function Campo($v) {
  $s = [string]$v
  if ($s -match '[",\r\n]') { return '"' + $s.Replace('"', '""') + '"' }
  return $s
}

$casos = Import-Csv 'corpus/corpus.csv' -Encoding UTF8
$null = Marcas   # falla acá, antes de enviar nada, si la base no responde

# Todas las corridas usan la misma configuración de emails (Cap. 3, 3.7): simulación, porque los emails
# del corpus son ficticios. Con envío real, los errores de Gmail entran en workflow_errors y cambian H4.
# Se lee del contenedor (lo que usan los workflows), no de .env, que no llega al contenedor hasta recrearlo.
$emailSim = (& docker exec tesis_n8n printenv EMAIL_SIMULACION 2>$null | Out-String).Trim().ToLower()
if ($emailSim -ne 'true') {
  Write-Host "El contenedor n8n tiene EMAIL_SIMULACION='$emailSim'. Las corridas del experimento van con EMAIL_SIMULACION=true." -ForegroundColor Red
  Write-Host 'Poné EMAIL_SIMULACION=true en .env y volvé a ejecutar ESCENARIO_B.cmd (levantar.ps1 recrea el contenedor con ese valor).' -ForegroundColor Red
  exit 1
}
New-Item -ItemType Directory -Force $Carpeta | Out-Null
$salida = Join-Path $Root "$Carpeta/resultados_B_r$Corrida.csv"
$campos = 'id', 'categoria', 'enviado_utc', 'http_status', 'latencia_ms', 'respuesta', 'lead_id', 'resultado', 'espera_seg', 'errores_workflow'
$hechos = @{}
if ((Test-Path $salida) -and (Get-Item $salida).Length -gt 0) {
  foreach ($r in (Import-Csv $salida -Encoding UTF8)) { $hechos[$r.id] = $true }
} else {
  [System.IO.File]::WriteAllText($salida, ($campos -join ',') + "`r`n", $utf8)
}
$pendientes = @($casos | Where-Object { -not $hechos.ContainsKey($_.id) })

# Si la corrida anterior se cortó a mitad de un caso, su lead quedó en la base sin registrarse en el CSV.
# Se borra: si no, al reenviar ese caso WF-1 lo tomaría como duplicado de sí mismo.
if ($hechos.Count -gt 0) {
  $ultimo = 0
  foreach ($r in (Import-Csv $salida -Encoding UTF8)) { if ($r.lead_id -and [int64]$r.lead_id -gt $ultimo) { $ultimo = [int64]$r.lead_id } }
  $huerfanos = (Sql "SELECT COUNT(*) FROM leads WHERE id > $ultimo")[0]
  if ($huerfanos -ne '0') {
    Sql "DELETE FROM leads WHERE id > $ultimo RETURNING id" | Out-Null
    Write-Host "Se borraron $huerfanos lead(s) de un caso interrumpido (id > $ultimo); ese caso se vuelve a enviar." -ForegroundColor Yellow
  }
}
Write-Host "Corrida $Corrida - $($hechos.Count) casos ya registrados; esta tanda: $($pendientes.Count) pendientes" -ForegroundColor Cyan

$cabeceras = @{}
if ($envVars['PANEL_API_KEY']) { $cabeceras['X-API-Key'] = $envVars['PANEL_API_KEY'] }
$i = 0; $cortada = $false
foreach ($c in $pendientes) {
  $i++
  $body = [ordered]@{ nombre = [string]$c.nombre; email = [string]$c.email; telefono = [string]$c.telefono; mensaje = [string]$c.mensaje
    canal = $(if ($c.canal) { [string]$c.canal } else { 'web' }) }
  $json = ConvertTo-Json -InputObject $body -Compress
  $m = Marcas
  $t0 = Get-Date; $ts = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  try {
    $r = Invoke-WebRequest -Uri $Url -Method Post -UseBasicParsing -TimeoutSec 60 -Headers $cabeceras `
      -Body ($utf8.GetBytes($json)) -ContentType 'application/json; charset=utf-8' -ErrorAction Stop
    $status = [int]$r.StatusCode; $resp = [string]$r.Content
  } catch {
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
      try { $resp = (New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd() } catch { $resp = '' }
    } else { $status = 0; $resp = $_.Exception.Message }
  }
  $latencia = [int]((Get-Date) - $t0).TotalMilliseconds

  $lead = ''; $resultado = $(if ($status -ne 200) { 'rechazado' } else { '' }); $errores = 0; $tError = $null
  while ($status -eq 200) {
    $e = Estado $m; $lead = $e[0]; $resultado = $e[1]; $errores = $e[2]
    if ($resultado -or ((Get-Date) - $t0).TotalSeconds -gt $Timeout) { break }
    if ($errores -and -not $tError) { $tError = Get-Date }
    if ($tError -and ((Get-Date) - $tError).TotalSeconds -gt 20) { $resultado = 'error_workflow'; break }
    Start-Sleep -Seconds 1
  }
  if ($resultado -eq 'sin_gemini') {
    Sql "DELETE FROM leads WHERE id = $lead RETURNING id" | Out-Null
    Write-Host "[$i/$($pendientes.Count)] caso $($c.id): el modelo de lenguaje no respondió. Se borró el lead $lead y el caso queda pendiente." -ForegroundColor Yellow
    Write-Host 'Fin de la tanda: repetí ESCENARIO_B.cmd con la misma corrida para seguir desde este caso.' -ForegroundColor Yellow
    $cortada = $true; break
  }
  if (-not $resultado) { $resultado = 'sin_terminar' }
  $espera = [math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
  $respCorta = $(if ($resp.Length -gt 300) { $resp.Substring(0, 300) } else { $resp })
  $fila = @($c.id, $c.categoria, $ts, $status, $latencia, $respCorta, $lead, $resultado,
    $espera.ToString([System.Globalization.CultureInfo]::InvariantCulture), $errores) | ForEach-Object { Campo $_ }
  [System.IO.File]::AppendAllText($salida, ($fila -join ',') + "`r`n", $utf8)
  $color = $(if ($resultado -in 'clasificado', 'duplicado') { 'Green' } else { 'Yellow' })
  Write-Host ("[$i/$($pendientes.Count)] caso $($c.id) -> HTTP $status, $resultado" + $(if ($lead) { " (lead $lead)" } else { '' }) + ", $espera s" +
    $(if ($errores) { ", $errores error(es) en workflow_errors" } else { '' })) -ForegroundColor $color
  if ($i -lt $pendientes.Count) { Start-Sleep -Milliseconds ([int]($Pausa * 1000)) }
}

$registrados = @(Import-Csv $salida -Encoding UTF8).Count
if ($cortada -or $registrados -lt $casos.Count) {
  Write-Host "Corrida $Corrida incompleta: $registrados de $($casos.Count) casos." -ForegroundColor Yellow
  exit 2
}

# Todos los casos registrados: esperar a que n8n termine lo que quedó en curso y exportar la base.
$fin = (Get-Date).AddSeconds(120)
while ((Get-Date) -lt $fin -and ((Sql "SELECT COUNT(*) FROM execution_entity WHERE status IN ('running','new')")[0] -ne '0')) { Start-Sleep -Seconds 3 }
$db = Join-Path $Root "$Carpeta/resultados_db_B_r$Corrida.csv"
& docker cp 'scripts/resultados_escenario_b.sql' 'tesis_postgres:/tmp/resultados_escenario_b.sql' | Out-Null
$csv = & docker exec tesis_postgres psql -U $PgUser -d $PgDb -X -q --csv -f /tmp/resultados_escenario_b.sql 2>&1
if ($LASTEXITCODE -ne 0) { Write-Host "No se pudo exportar la base: $csv" -ForegroundColor Red; exit 1 }
[System.IO.File]::WriteAllText($db, (($csv | Out-String).TrimEnd() + "`r`n"), $utf8)
$cuenta = @{}
foreach ($r in (Import-Csv $salida -Encoding UTF8)) { $cuenta[$r.resultado] = 1 + [int]$cuenta[$r.resultado] }
Write-Host ''
Write-Host "Corrida $Corrida completa: $(($cuenta.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join ', ')" -ForegroundColor Green
Write-Host "Archivos: $Carpeta/resultados_B_r$Corrida.csv y $Carpeta/resultados_db_B_r$Corrida.csv" -ForegroundColor Green
exit 0
