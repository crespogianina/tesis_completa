<#
.SYNOPSIS
  Prueba Twilio sin n8n: muestra a qué cuenta pertenecen las credenciales del .env y manda un WhatsApp
  de prueba desde el sandbox. Sirve para saber si un error de envío es de la cuenta o del workflow.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\probar_twilio.ps1 -Para +5492615551234
  (el número tiene que haberse unido al sandbox con "join <código>" en las últimas 72 h)
#>
param([Parameter(Mandatory = $true)][string]$Para)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Root = Split-Path -Parent $PSScriptRoot
$envVars = @{}
foreach ($l in Get-Content (Join-Path $Root '.env') -Encoding UTF8) {
  if ($l -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") }
}
$sid = $envVars['TWILIO_ACCOUNT_SID']; $tok = $envVars['TWILIO_AUTH_TOKEN']
$desde = ($envVars['TWILIO_WHATSAPP_NUMBER'] -replace '^whatsapp:', '')
if (-not $desde) { $desde = '+14155238886' }
if (-not $sid -or -not $tok) { Write-Host 'Faltan TWILIO_ACCOUNT_SID o TWILIO_AUTH_TOKEN en .env' -ForegroundColor Red; exit 1 }
$auth = @{ Authorization = 'Basic ' + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("$sid`:$tok")) }

Write-Host "1) Cuenta de las credenciales del .env"
try {
  $cta = Invoke-RestMethod -Uri "https://api.twilio.com/2010-04-01/Accounts/$sid.json" -Headers $auth
  Write-Host ("   OK: '{0}' ({1}), tipo {2}, estado {3}" -f $cta.friendly_name, $sid, $cta.type, $cta.status) -ForegroundColor Green
} catch {
  Write-Host "   FALLA: el SID y el token no corresponden a la misma cuenta, o el token cambió. $($_.ErrorDetails.Message)" -ForegroundColor Red; exit 1
}

$para = '+' + ($Para -replace '\D', '')
Write-Host "2) Enviando WhatsApp de prueba: whatsapp:$desde -> whatsapp:$para"
try {
  $r = Invoke-RestMethod -Method Post -Uri "https://api.twilio.com/2010-04-01/Accounts/$sid/Messages.json" -Headers $auth `
    -Body @{ From = "whatsapp:$desde"; To = "whatsapp:$para"; Body = 'Prueba de MarketFlow desde el sandbox ✅' }
  Write-Host "   OK: mensaje aceptado (sid $($r.sid), estado $($r.status)). Si no llega, mirá Monitor > Logs > Messaging en la consola de Twilio." -ForegroundColor Green
} catch {
  Write-Host "   FALLA: $($_.ErrorDetails.Message)" -ForegroundColor Red
  Write-Host '   Si es 572002 o 63007: estas credenciales son de una cuenta distinta a la del sandbox al que se unió el celular.' -ForegroundColor Yellow
  Write-Host '   Entrá a la consola de Twilio con la cuenta cuyo SID figura arriba > Messaging > Try it out > Send a WhatsApp message:' -ForegroundColor Yellow
  Write-Host '   el código "join ..." que aparece ahí es el que tiene que mandar el celular. Si es otro, el celular se unió al sandbox de otra cuenta.' -ForegroundColor Yellow
}
