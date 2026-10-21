<#
.SYNOPSIS
  Chat de WhatsApp simulado: conversar con el bot de MarketFlow (WF-WA) desde la terminal,
  sin Twilio ni ngrok. Requiere WA_SIMULACION=true en .env y el sistema levantado.
  Cada mensaje se envía al webhook igual que lo haría Twilio; la respuesta del bot se lee
  de la base (en simulación no se envía por WhatsApp). Al completar los datos, el bot crea
  el lead y se muestra cómo lo clasificó la IA.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\simular_whatsapp.ps1
#>
[CmdletBinding()]
param([string]$Telefono)

$ErrorActionPreference = 'Continue'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$N8N = 'http://localhost:5679'

$envVars = @{}
foreach ($linea in Get-Content '.env' -Encoding UTF8) {
  if ($linea -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") }
}
function Sql([string]$q) {
  $out = & docker exec tesis_postgres psql -U $envVars['POSTGRES_USER'] -d $envVars['POSTGRES_DB'] -X -q -A -t -c $q 2>&1
  if ($LASTEXITCODE -ne 0) { throw "SQL: $out" }
  return (($out | Out-String).Trim())
}

if ($envVars['TWILIO_AUTH_TOKEN'] -or $envVars['WA_SIMULACION'] -ne 'true') {
  Write-Host 'Este simulador necesita WA_SIMULACION=true y TWILIO_AUTH_TOKEN vacío en tesis\.env.' -ForegroundColor Red
  Write-Host 'Cambialo, corré PROBAR.cmd (o docker compose up -d) y volvé a abrirlo.' -ForegroundColor Red
  exit 1
}
try { $null = Invoke-WebRequest -UseBasicParsing "$N8N/healthz" -TimeoutSec 5 } catch {
  Write-Host 'n8n no responde en http://localhost:5679. Abrí Docker Desktop y corré PROBAR.cmd primero.' -ForegroundColor Red; exit 1
}

if (-not $Telefono) { $Telefono = '549261' + (Get-Random -Minimum 1000000 -Maximum 9999999) }
$tel = $Telefono -replace '\D', ''
$sufijo = $tel.Substring([Math]::Max(0, $tel.Length - 10))

Write-Host ''
Write-Host '=============== WhatsApp simulado — MarketFlow ===============' -ForegroundColor Green
Write-Host "Tu número simulado: +$tel"
Write-Host 'Escribí como si fueras un cliente. "salir" para terminar, "nuevo" para empezar otra conversación.'
Write-Host '==============================================================' -ForegroundColor Green

$n = 0
while ($true) {
  Write-Host ''
  $texto = Read-Host 'Vos'
  if ($null -eq $texto) { break }
  $texto = $texto.Trim()
  if (-not $texto) { continue }
  if ($texto -eq 'salir') { break }
  if ($texto -eq 'nuevo') {
    $tel = '549261' + (Get-Random -Minimum 1000000 -Maximum 9999999); $sufijo = $tel.Substring($tel.Length - 10)
    Write-Host "Nueva conversación con el número +$tel" -ForegroundColor Yellow; continue
  }
  $n++
  $antes = Sql "select coalesce(jsonb_array_length(historial),0) from wa_sessions where telefono='$tel'"
  if (-not $antes) { $antes = '0' }
  $leadsAntes = Sql "select count(*) from leads where telefono_cliente like '%$sufijo'"

  $campos = [ordered]@{ From = "whatsapp:+$tel"; To = 'whatsapp:+14155238886'; Body = $texto; ProfileName = 'Cliente demo'; NumMedia = '0'; MessageSid = "SMsim$tel$n" }
  $cuerpo = ($campos.Keys | ForEach-Object { [uri]::EscapeDataString($_) + '=' + [uri]::EscapeDataString([string]$campos[$_]) }) -join '&'
  try {
    $null = Invoke-WebRequest -UseBasicParsing -Method POST -Uri "$N8N/webhook/leads/whatsapp" -TimeoutSec 30 `
      -Body ([System.Text.Encoding]::UTF8.GetBytes($cuerpo)) -ContentType 'application/x-www-form-urlencoded; charset=utf-8'
  } catch { Write-Host "No se pudo enviar el mensaje: $($_.Exception.Message)" -ForegroundColor Red; continue }

  Write-Host '  (escribiendo...)' -ForegroundColor DarkGray
  $fin = (Get-Date).AddSeconds(150); $respuesta = $null; $leadNuevo = $null
  while ((Get-Date) -lt $fin) {
    Start-Sleep -Seconds 2
    $leadsAhora = Sql "select count(*) from leads where telefono_cliente like '%$sufijo'"
    if ([int]$leadsAhora -gt [int]$leadsAntes) { $leadNuevo = Sql "select max(id) from leads where telefono_cliente like '%$sufijo'" }
    $len = Sql "select coalesce(jsonb_array_length(historial),0) from wa_sessions where telefono='$tel'"
    if ($len -and [int]$len -gt [int]$antes) { $respuesta = Sql "select historial->>(jsonb_array_length(historial)-1) from wa_sessions where telefono='$tel'"; break }
    if ($leadNuevo) { break }
  }
  if ($respuesta) { Write-Host ('Bot: ' + ($respuesta -replace '^Bot:\s*', '')) -ForegroundColor Cyan }
  elseif (-not $leadNuevo) { Write-Host 'Bot: (sin respuesta en 2 minutos: revisá las ejecuciones en http://localhost:5679)' -ForegroundColor Red }

  if ($leadNuevo) {
    Write-Host ''
    Write-Host "  >> Conversación completa: se creó el lead #$leadNuevo (canal whatsapp). Clasificando con IA..." -ForegroundColor Green
    $fin = (Get-Date).AddSeconds(240)
    while ((Get-Date) -lt $fin) {
      Start-Sleep -Seconds 3
      $f = Sql "select estado || '|' || coalesce(prioridad,'') from leads where id=$leadNuevo"
      if ($f -like 'revision_manual|*' -or $f.Split('|')[1]) { break }
    }
    $fila = Sql "select coalesce(nombre_cliente,'-') || '|' || coalesce(zona_interes,'-') || '|' || coalesce(tipo_operacion,'-') || '|' || coalesce(tipo_propiedad,'-') || '|' || coalesce(presupuesto,'-') || '|' || coalesce(score::text,'-') || '|' || coalesce(prioridad,'-') || '|' || estado from leads where id=$leadNuevo"
    $c = $fila.Split('|')
    Write-Host ("  Nombre: {0} | Zona: {1} | Operación: {2} | Propiedad: {3} | Presupuesto: {4}" -f $c[0], $c[1], $c[2], $c[3], $c[4]) -ForegroundColor Green
    Write-Host ("  Score: {0} -> prioridad {1} (estado: {2})" -f $c[5], $c[6], $c[7]) -ForegroundColor Green
    if ($c[7] -eq 'revision_manual') { Write-Host '  Gemini no respondió (¿cuota agotada?): el lead quedó para revisión manual y se avisó por Discord.' -ForegroundColor Yellow }
    Write-Host '  Escribí "nuevo" para probar otra conversación o "salir".' -ForegroundColor Yellow
    $tel = '549261' + (Get-Random -Minimum 1000000 -Maximum 9999999); $sufijo = $tel.Substring($tel.Length - 10)
  }
}
Write-Host 'Chau.'
