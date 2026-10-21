<#
.SYNOPSIS
  Abre el túnel de ngrok para el WhatsApp real (Twilio -> n8n) con el dominio fijo de NGROK_URL
  y la política ngrok-policy.yml (desde internet solo se llega a POST /webhook/leads/whatsapp).

.DESCRIPTION
  Antes de abrir el túnel verifica:
  1. Que ngrok esté instalado (si no, explica cómo instalarlo).
  2. Que NGROK_URL en .env sea el dominio fijo (https://...ngrok-free.app/), no localhost.
  3. El authtoken: si NGROK_AUTHTOKEN está en .env, lo configura en ngrok.
  4. Que n8n esté corriendo con WEBHOOK_URL = NGROK_URL. Si no coinciden, la firma de Twilio no
     valida y todos los mensajes dan 403: hay que correr PROBAR.cmd para recrear el contenedor.
  5. Que WhatsApp no esté en modo simulación y que estén los datos de Twilio.
  Después muestra la URL que va en el sandbox de Twilio y deja el túnel abierto.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\ngrok.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

function Detener([string]$m) { Write-Host ''; Write-Host "ERROR: $m" -ForegroundColor Red; exit 1 }
function Aviso([string]$m) { Write-Host "  [AVISO] $m" -ForegroundColor Yellow }
function Ok([string]$m) { Write-Host "  [OK]    $m" -ForegroundColor Green }

if (-not (Test-Path '.env')) { Detener 'No existe tesis\.env. Corré EJECUTAR.cmd primero.' }
$envVars = @{}
foreach ($linea in Get-Content '.env' -Encoding UTF8) {
  if ($linea -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") }
}

# 1. ngrok instalado
$ngrok = Get-Command ngrok -ErrorAction SilentlyContinue
if (-not $ngrok) {
  Detener ("ngrok no está instalado. Instalalo con:`n    winget install ngrok.ngrok`n" +
    'o descargalo de https://ngrok.com/download, cerrá esta ventana y volvé a abrir NGROK.cmd.')
}
Ok "ngrok instalado: $(((& ngrok version) | Out-String).Trim())"

# 2. Dominio fijo
$url = ([string]$envVars['NGROK_URL']).Trim()
$m = [regex]::Match($url, '^https://([a-z0-9.-]+)/?$')
if (-not $m.Success -or $url -match 'localhost') {
  Detener ("NGROK_URL en .env tiene que ser el dominio fijo de ngrok, por ejemplo https://algo-1234.ngrok-free.app/ " +
    "(ver documentos\Guia_Twilio_ngrok.md, paso 2.3). Hoy dice: '$url'")
}
$dominio = $m.Groups[1].Value
$base = "https://$dominio/"
Ok "Dominio fijo: $dominio"

# 3. Authtoken
if ($envVars['NGROK_AUTHTOKEN']) {
  & ngrok config add-authtoken $envVars['NGROK_AUTHTOKEN'] *> $null
  if ($LASTEXITCODE -eq 0) { Ok 'Authtoken de ngrok configurado (NGROK_AUTHTOKEN)' } else { Aviso 'No se pudo configurar NGROK_AUTHTOKEN; se usa el que ngrok ya tenga guardado.' }
} else {
  Aviso 'Sin NGROK_AUTHTOKEN en .env: se usa el authtoken que ngrok ya tenga guardado (ngrok config add-authtoken ...).'
}

# 4. n8n corriendo con la misma URL pública
$webhookN8n = ((& docker exec tesis_n8n printenv WEBHOOK_URL 2>$null) | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or -not $webhookN8n) {
  Detener 'n8n no está corriendo. Abrí Docker Desktop y corré PROBAR.cmd primero.'
}
if ($webhookN8n.TrimEnd('/') -ne $base.TrimEnd('/')) {
  Detener ("n8n arrancó con WEBHOOK_URL='$webhookN8n' pero NGROK_URL='$url'. Con URLs distintas la firma de Twilio " +
    'no valida y todo da 403. Corré PROBAR.cmd (recrea el contenedor con la URL nueva) y volvé a abrir NGROK.cmd.')
}
Ok 'n8n usa la misma URL pública (la firma de Twilio va a validar)'

# 5. Twilio
if ($envVars['WA_SIMULACION'] -eq 'true') { Aviso 'WA_SIMULACION=true: con Twilio configurado igual se valida la firma, pero conviene ponerlo en false.' }
if (-not ($envVars['TWILIO_ACCOUNT_SID'] -and $envVars['TWILIO_AUTH_TOKEN'])) {
  Aviso 'Faltan TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN en .env: el webhook va a rechazar los mensajes.'
}

Write-Host ''
Write-Host '================================================================' -ForegroundColor Cyan
Write-Host '  En el sandbox de Twilio (Messaging > Try it out > Send a WhatsApp message,' -ForegroundColor Cyan
Write-Host '  pestaña Sandbox settings), en "When a message comes in" poné:' -ForegroundColor Cyan
Write-Host "      $($base)webhook/leads/whatsapp      método POST" -ForegroundColor White
Write-Host '  Desde internet solo se puede llegar a esa ruta (ngrok-policy.yml).' -ForegroundColor Cyan
Write-Host '  No cierres esta ventana mientras uses WhatsApp.' -ForegroundColor Cyan
Write-Host '================================================================' -ForegroundColor Cyan
Write-Host ''

& ngrok http 5679 "--domain=$dominio" "--traffic-policy-file=$(Join-Path $Root 'ngrok-policy.yml')"
if ($LASTEXITCODE -ne 0) {
  Detener ('ngrok terminó con error (mensaje arriba). Si dice que no conoce --traffic-policy-file, actualizalo: ' +
    'ngrok update. Si dice que el dominio no es tuyo, revisá NGROK_URL y el authtoken.')
}
