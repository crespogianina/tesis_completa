<#
.SYNOPSIS
  Deja MarketFlow funcionando para uso real o demostración: levanta PostgreSQL y n8n, actualiza los
  workflows y las credenciales desde .env, y NO corre la prueba automática ni borra datos.

  Los contenedores quedan corriendo en segundo plano (restart: always): siguen activos aunque se cierre
  esta ventana y vuelven solos cuando arranca Docker Desktop. Para apagarlos: DETENER.cmd.
#>
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Base = Split-Path -Parent $Root   # carpeta MarketFlow (donde están PANEL.cmd y LANDING.cmd)

function Ok([string]$m) { Write-Host "  [OK]    $m" -ForegroundColor Green }
function Aviso([string]$m) { Write-Host "  [AVISO] $m" -ForegroundColor Yellow }
function Detener([string]$m) { Write-Host "  [ERROR] $m" -ForegroundColor Red; exit 1 }
function Esperar([scriptblock]$cond, [int]$seg) {
  $fin = (Get-Date).AddSeconds($seg)
  while ((Get-Date) -lt $fin) { try { if (& $cond) { return $true } } catch {} ; Start-Sleep -Seconds 2 }
  return $false
}

$envVars = @{}
foreach ($l in Get-Content '.env' -Encoding UTF8) { if ($l -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") } }

# 1. Docker Desktop
Write-Host ''; Write-Host '==> Docker' -ForegroundColor Cyan
& docker info *> $null
if ($LASTEXITCODE -ne 0) {
  $dd = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  if (Test-Path $dd) { Write-Host '  Abriendo Docker Desktop...'; Start-Process $dd }
  if (-not (Esperar { & docker info *> $null; $LASTEXITCODE -eq 0 } 180)) { Detener 'Docker no está andando. Abrí Docker Desktop, esperá "Engine running" y volvé a ejecutar INICIAR.cmd.' }
}
Ok 'Docker andando'

# 2. ¿Es la primera vez? (sin credencial de Gmail en n8n hay que cargarla; si ya existe, no se toca
#    para no perder la autorización de Google)
& docker compose up -d 2>&1 | Out-Null
$pgUser = $(if ($envVars['POSTGRES_USER']) { $envVars['POSTGRES_USER'] } else { 'n8n' })
$pgDb = $(if ($envVars['POSTGRES_DB']) { $envVars['POSTGRES_DB'] } else { 'n8n' })
$null = Esperar { (& docker inspect -f '{{.State.Health.Status}}' tesis_postgres) -eq 'healthy' } 120
$null = Esperar { (Invoke-WebRequest -UseBasicParsing 'http://localhost:5679/healthz' -TimeoutSec 5).StatusCode -eq 200 } 180
$gmail = (& docker exec tesis_postgres psql -U $pgUser -d $pgDb -X -A -t -c "select count(*) from credentials_entity where id='OM5jzWvjxOWsP1jd'" 2>$null | Out-String).Trim()
# Splatting con hashtable: con un array los switches llegan como texto posicional y levantar.ps1 los rechaza.
$opciones = @{ SinPrueba = $true }
if ($gmail -eq '1') { $opciones['SoloPrueba'] = $true } else { Aviso 'Primera puesta en marcha: se carga también la credencial de Gmail (después hay que autorizarla una vez en n8n).' }

# 2b. Ollama en Windows (LLM_LOCAL=true con OLLAMA_URL=host.docker.internal): si no responde, se abre solo,
#     y se precarga el modelo para que la primera consulta no tenga que esperar a que cargue.
if ($envVars['LLM_LOCAL'] -eq 'true' -and ([string]$envVars['OLLAMA_URL']) -match 'host\.docker\.internal') {
  Write-Host ''; Write-Host '==> Ollama (modelo local)' -ForegroundColor Cyan
  $modelo = $(if ($envVars['OLLAMA_MODELO']) { $envVars['OLLAMA_MODELO'] } else { 'qwen2.5:3b' })
  $responde = { try { (Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3).StatusCode -eq 200 } catch { $false } }
  if (-not (& $responde)) {
    $app = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama app.exe'
    if (Test-Path $app) { Start-Process $app }
    elseif (Get-Command ollama -ErrorAction SilentlyContinue) { Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden }
    if (-not (Esperar $responde 45)) { Aviso 'Ollama no responde: abrí la app de Ollama y volvé a correr INICIAR.cmd.' }
  }
  if (& $responde) {
    Ok 'Ollama andando'
    try {
      $cuerpo = @{ model = $modelo; prompt = ''; keep_alive = '24h' } | ConvertTo-Json
      $null = Invoke-WebRequest -UseBasicParsing -Method Post -Uri 'http://127.0.0.1:11434/api/generate' -Body $cuerpo -ContentType 'application/json' -TimeoutSec 180
      Ok "Modelo $modelo cargado en memoria"
    } catch { Aviso "No se pudo precargar $modelo (¿está descargado? en una terminal: ollama pull $modelo)" }
  }
}

# 3. Configuración (migraciones, administrador, credenciales, workflows) sin prueba ni borrado
Write-Host ''; Write-Host '==> Configurando (sin prueba automática, sin borrar datos)' -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'levantar.ps1') @opciones
if ($LASTEXITCODE -ne 0) { Aviso 'La configuración informó fallas (ver arriba). El sistema puede funcionar igual; si algo no anda, copiale el mensaje a Claude.' }

# 4. ngrok (WhatsApp real): solo si NGROK_URL es un dominio público y ngrok está instalado
$ngrokUrl = ([string]$envVars['NGROK_URL']).TrimEnd('/')
$publico = $ngrokUrl -match '^https?://(?!localhost|127\.)'
if ($publico) {
  Write-Host ''; Write-Host '==> ngrok' -ForegroundColor Cyan
  $activo = $false
  try { $t = Invoke-RestMethod 'http://127.0.0.1:4040/api/tunnels' -TimeoutSec 3; $activo = [bool]($t.tunnels | Where-Object { $_.public_url -like "*$(([uri]$ngrokUrl).Host)*" }) } catch {}
  if ($activo) { Ok "El túnel ya estaba abierto: $ngrokUrl" }
  else {
    # NGROK.cmd verifica la configuración, aplica la política (solo el webhook de WhatsApp) y abre el túnel.
    $ngrokCmd = Join-Path $Base 'NGROK.cmd'
    if (Test-Path $ngrokCmd) {
      Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "`"$ngrokCmd`"" -WorkingDirectory $Base
      if (Esperar { $t = Invoke-RestMethod 'http://127.0.0.1:4040/api/tunnels' -TimeoutSec 3; [bool]$t.tunnels } 40) { Ok "Túnel abierto con NGROK.cmd: $ngrokUrl" }
      else { Aviso 'ngrok no abrió el túnel en 40 s: mirá la ventana de NGROK.cmd (ahí dice qué falta).' }
    } else { Aviso "No encontré NGROK.cmd: abrí el túnel a mano con  ngrok http 5679 --domain=$(([uri]$ngrokUrl).Host)" }
  }
}

# 5. Panel y landing en ventanas aparte
Write-Host ''; Write-Host '==> Panel y landing' -ForegroundColor Cyan
foreach ($app in @(@{ cmd = 'PANEL.cmd'; puerto = 8080 }, @{ cmd = 'LANDING.cmd'; puerto = 8081 })) {
  $ya = $false
  try { $ya = (Invoke-WebRequest -UseBasicParsing "http://localhost:$($app.puerto)/" -TimeoutSec 3).StatusCode -eq 200 } catch {}
  if ($ya) { Ok "$($app.cmd) ya estaba abierto (puerto $($app.puerto))"; continue }
  $ruta = Join-Path $Base $app.cmd
  if (Test-Path $ruta) { Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "`"$ruta`"" -WorkingDirectory $Base; Ok "$($app.cmd) abierto en otra ventana" }
  else { Aviso "No encontré $ruta" }
}
if (Esperar { (Invoke-WebRequest -UseBasicParsing 'http://localhost:8080/' -TimeoutSec 3).StatusCode -eq 200 } 300) { Start-Process 'http://localhost:8080' }
else { Aviso 'El panel todavía no responde (la primera vez instala dependencias): abrí http://localhost:8080 en unos minutos.' }

$admin = $(if ($envVars['PANEL_ADMIN_EMAIL']) { $envVars['PANEL_ADMIN_EMAIL'] } elseif ($envVars['EMAIL_EQUIPO_COMERCIAL']) { $envVars['EMAIL_EQUIPO_COMERCIAL'] } else { 'admin@marketflow.local' })
Write-Host ''
Write-Host '================ MARKETFLOW EN MARCHA ================' -ForegroundColor Cyan
Write-Host "  Panel de gestión : http://localhost:8080   (usuario $admin; contraseña: PANEL_ADMIN_PASSWORD en tesis\.env)"
Write-Host '  Landing          : http://localhost:8081'
Write-Host '  n8n              : http://localhost:5679'
if ($envVars['LLM_LOCAL'] -eq 'true') { Write-Host "  IA               : modelo local Ollama $(if ($envVars['OLLAMA_MODELO']) { $envVars['OLLAMA_MODELO'] } else { 'qwen2.5:3b' }) (gratis, sin límite; la primera respuesta tarda más porque carga el modelo)" }
else { Write-Host '  IA               : Gemini (para usar el modelo local gratis: LLM_LOCAL=true en tesis\.env)' }
if ($publico) { Write-Host "  WhatsApp (Twilio): $ngrokUrl/webhook/leads/whatsapp   (POST, en 'When a message comes in' del sandbox)" }
elseif ($envVars['WA_SIMULACION'] -eq 'true') { Write-Host '  WhatsApp         : modo simulación (WHATSAPP_SIMULADO.cmd)' }
Write-Host ''
Write-Host '  Los datos se conservan. PostgreSQL y n8n siguen corriendo aunque cierres esta ventana.'
Write-Host '  Las ventanas del panel, la landing y ngrok tienen que quedar abiertas mientras los uses.'
Write-Host '  Para apagar todo: DETENER.cmd. NO uses EJECUTAR.cmd: borra la base de datos.'
exit 0
