<#
.SYNOPSIS
  Levanta MarketFlow completo (PostgreSQL + n8n) y verifica que funcione de punta a punta.

.DESCRIPTION
  1. Verifica Docker y el archivo .env (crea .env desde .env.example si no existe).
  2. Levanta los contenedores y espera a que PostgreSQL y n8n estén listos.
  3. Aplica las migraciones de db/migrations (idempotentes).
  4. Carga en n8n las credenciales de PostgreSQL, Gemini y Discord a partir del .env,
     con los mismos IDs que usan los workflows (no hay que configurarlas a mano).
  5. Importa los workflows de n8n/workflows, los activa y reinicia n8n.
  6. Registra el entorno (versiones, commit, hash de los workflows) en experimento/entorno.txt.
  7. Corre una prueba de punta a punta: lead nuevo -> IA -> score -> duplicado ->
     panel (WF-6) -> asignación de agente (WF-8), y muestra qué pasó y qué falló.

.PARAMETER Reset
  Borra los volúmenes (base de datos y datos de n8n) y arranca de cero.
  Usarlo antes de cada corrida del experimento.

.PARAMETER SinPrueba
  No corre la prueba de punta a punta.

.PARAMETER SoloPrueba
  No vuelve a cargar las credenciales (recargarlas borraría la autorización de Gmail), pero sí
  importa y publica los workflows del repo, así n8n queda con la última versión.

.PARAMETER LimpiarDatos
  Vacía las tablas de datos del sistema (leads, clientes, eventos, seguimientos, notificaciones,
  errores, sesiones de WhatsApp) sin tocar n8n: se conservan credenciales, Gmail autorizado y
  workflows. Usarlo antes de cada corrida del experimento. Las propiedades del seed se mantienen.

.PARAMETER ConservarPrueba
  No borra el lead de prueba al terminar (por defecto se borra para no ensuciar el experimento).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\levantar.ps1 -Reset
#>
[CmdletBinding()]
param(
  [switch]$Reset,
  [switch]$SinPrueba,
  [switch]$ConservarPrueba,
  [switch]$SoloPrueba,
  [switch]$LimpiarDatos
)

# 'Continue': en Windows PowerShell 5.1, con 'Stop' cualquier línea que docker o psql escriban en
# stderr (por ejemplo un NOTICE) corta el script. Los errores se controlan con $LASTEXITCODE.
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$N8N = 'http://localhost:5679'
$script:Fallas = 0
$script:Avisos = 0
$script:Resultados = New-Object System.Collections.Generic.List[object]

function Paso([string]$m) { Write-Host ''; Write-Host "==> $m" -ForegroundColor Cyan }
function Ok([string]$m) { Write-Host "  [OK]    $m" -ForegroundColor Green; $script:Resultados.Add([pscustomobject]@{ Estado = 'OK'; Detalle = $m }) }
function Falla([string]$m) { Write-Host "  [FALLA] $m" -ForegroundColor Red; $script:Fallas++; $script:Resultados.Add([pscustomobject]@{ Estado = 'FALLA'; Detalle = $m }) }
function Aviso([string]$m) { Write-Host "  [AVISO] $m" -ForegroundColor Yellow; $script:Avisos++; $script:Resultados.Add([pscustomobject]@{ Estado = 'AVISO'; Detalle = $m }) }
function Detener([string]$m) { Write-Host ''; Write-Host "ERROR: $m" -ForegroundColor Red; exit 1 }

function Esperar([scriptblock]$Condicion, [int]$Segundos) {
  $fin = (Get-Date).AddSeconds($Segundos)
  while ((Get-Date) -lt $fin) {
    try { if (& $Condicion) { return $true } } catch { }
    Start-Sleep -Seconds 3
  }
  return $false
}

# Ejecuta SQL en el contenedor de PostgreSQL y devuelve la salida (sin encabezados).
# Las consultas no usan comillas dobles para evitar problemas de escape en Windows PowerShell.
# Espera a que n8n termine las ejecuciones en curso (antes de borrar datos de prueba, para que un aviso
# que todavía se está registrando no choque contra un lead ya borrado).
function EsperarEjecuciones {
  $null = Esperar { (Sql "select count(*) from execution_entity where status in ('running','new')") -eq '0' } 90
}
function Sql([string]$Consulta) {
  $out = & docker exec tesis_postgres psql -U $script:PgUser -d $script:PgDb -X -q -A -t -v ON_ERROR_STOP=1 -c $Consulta 2>&1
  if ($LASTEXITCODE -ne 0) { throw "SQL falló: $out" }
  return (($out | Out-String).Trim())
}

# POST/GET a n8n. Devuelve @{ Status = <int>; Body = <objeto o texto> } sin lanzar excepción por 4xx/5xx.
function Http([string]$Metodo, [string]$Ruta, $Cuerpo, [hashtable]$Cabeceras) {
  $params = @{ Uri = "$N8N$Ruta"; Method = $Metodo; UseBasicParsing = $true; TimeoutSec = 60 }
  if ($Cabeceras) { $params.Headers = $Cabeceras }
  if ($null -ne $Cuerpo) {
    $json = ConvertTo-Json -InputObject $Cuerpo -Depth 5 -Compress
    $params.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
    $params.ContentType = 'application/json; charset=utf-8'
  }
  try {
    $r = Invoke-WebRequest @params -ErrorAction Stop
    $status = [int]$r.StatusCode; $texto = $r.Content
  } catch {
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
      try { $texto = (New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd() } catch { $texto = '' }
    } else { $status = 0; $texto = $_.Exception.Message }
  }
  $body = $texto
  try { $body = $texto | ConvertFrom-Json } catch { }
  return @{ Status = $status; Body = $body }
}

# POST form-urlencoded, como lo manda Twilio. Si se pasa $Token, firma el pedido (X-Twilio-Signature)
# sobre la URL pública (NGROK_URL), igual que Twilio.
function HttpForm([string]$Ruta, [hashtable]$Campos, [string]$Token) {
  $claves = [string[]]@($Campos.Keys)
  [Array]::Sort($claves, [StringComparer]::Ordinal)
  $partes = foreach ($k in $claves) { [uri]::EscapeDataString($k) + '=' + [uri]::EscapeDataString([string]$Campos[$k]) }
  $params = @{ Uri = "$N8N$Ruta"; Method = 'POST'; UseBasicParsing = $true; TimeoutSec = 30
    Body = [System.Text.Encoding]::UTF8.GetBytes(($partes -join '&')); ContentType = 'application/x-www-form-urlencoded; charset=utf-8' }
  if ($Token) {
    $base = ([string]$script:envVars['NGROK_URL']).TrimEnd('/')
    $datos = "$base$Ruta" + (($claves | ForEach-Object { $_ + [string]$Campos[$_] }) -join '')
    $hmac = New-Object System.Security.Cryptography.HMACSHA1 -ArgumentList (, [System.Text.Encoding]::UTF8.GetBytes($Token))
    $params.Headers = @{ 'X-Twilio-Signature' = [Convert]::ToBase64String($hmac.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($datos))) }
  }
  try { $r = Invoke-WebRequest @params -ErrorAction Stop; return @{ Status = [int]$r.StatusCode; Body = $r.Content } }
  catch { if ($_.Exception.Response) { return @{ Status = [int]$_.Exception.Response.StatusCode; Body = '' } } else { return @{ Status = 0; Body = $_.Exception.Message } } }
}

# ---------------------------------------------------------------- 1. Requisitos
Paso 'Verificando Docker y .env'
& docker info *> $null
if ($LASTEXITCODE -ne 0) { Detener 'Docker Desktop no está corriendo. Abrilo, esperá a que diga "Engine running" y volvé a correr el script.' }
& docker compose version *> $null
if ($LASTEXITCODE -ne 0) { Detener 'No se encontró "docker compose". Actualizá Docker Desktop.' }

if (-not (Test-Path '.env')) {
  Copy-Item '.env.example' '.env'
  Detener 'No había .env: se creó uno a partir de .env.example. Completá GEMINI_API_KEY (y la contraseña de Postgres) y volvé a correr.'
}
$envVars = @{}
foreach ($linea in Get-Content '.env') {
  if ($linea -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$') { $envVars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'") }
}
foreach ($k in 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB') {
  if (-not $envVars[$k]) { Detener "Falta $k en .env" }
}
# Modelo de lenguaje: Gemini (por defecto) u Ollama local (LLM_LOCAL=true, gratis y sin límite de pedidos).
$llmLocal = ($envVars['LLM_LOCAL'] -eq 'true')
$ollamaUrl = $(if ($envVars['OLLAMA_URL']) { $envVars['OLLAMA_URL'].TrimEnd('/') } else { 'http://ollama:11434' })
$ollamaModelo = $(if ($envVars['OLLAMA_MODELO']) { $envVars['OLLAMA_MODELO'] } else { 'qwen2.5:3b' })
$ollamaEnDocker = $llmLocal -and ($ollamaUrl -match '^https?://ollama(:|/|$)')
# El contenedor de Ollama solo se levanta con el perfil llm-local (docker compose lo lee de esta variable).
# Nombre del modelo en uso, para los mensajes de la prueba.
$nombreIA = $(if ($llmLocal) { "el modelo local ($ollamaModelo en Ollama)" } else { 'Gemini' })
$pistaIA = $(if ($llmLocal) { '¿Está abierto Ollama y descargado el modelo?' } else { '¿API key, cuota o modelo?' })
if ($ollamaEnDocker) { $env:COMPOSE_PROFILES = 'llm-local' } else { Remove-Item Env:COMPOSE_PROFILES -ErrorAction SilentlyContinue }
if (-not $llmLocal -and -not $envVars['GEMINI_API_KEY']) { Detener 'Falta GEMINI_API_KEY en .env. Sin la key, WF-2 no puede extraer entidades ni calcular el score. (Alternativa gratis: LLM_LOCAL=true, ver .env.example.)' }
if (-not $envVars['PANEL_API_KEY']) {
  # Clave de los webhooks del panel/admin: se genera una vez y queda en .env (no se sube a GitHub).
  $envVars['PANEL_API_KEY'] = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
  Add-Content -Path '.env' -Value "`r`n# Generada por levantar.ps1`r`nPANEL_API_KEY=$($envVars['PANEL_API_KEY'])" -Encoding UTF8
  Write-Host '  PANEL_API_KEY no estaba en .env: se generó una y se guardó.' -ForegroundColor Yellow
}
if (-not $envVars['PANEL_ADMIN_PASSWORD']) {
  # Contraseña inicial del administrador del panel: se genera una vez y queda solo en .env.
  $envVars['PANEL_ADMIN_PASSWORD'] = 'Mf-' + [guid]::NewGuid().ToString('N').Substring(0, 14)
  Add-Content -Path '.env' -Value "PANEL_ADMIN_PASSWORD=$($envVars['PANEL_ADMIN_PASSWORD'])" -Encoding UTF8
  Write-Host '  PANEL_ADMIN_PASSWORD no estaba en .env: se generó una (miralá en tesis\.env).' -ForegroundColor Yellow
}
$script:envVars = $envVars
$script:PgUser = $envVars['POSTGRES_USER']
$script:PgDb = $envVars['POSTGRES_DB']
Ok 'Docker corriendo y .env completo'
if (-not $envVars['N8N_VERSION'] -or $envVars['N8N_VERSION'] -eq 'latest') {
  Aviso 'N8N_VERSION no está fijada en .env (usa "latest"). Fijala antes del experimento para que sea reproducible.'
}

if ($Reset -and ($SoloPrueba -or $LimpiarDatos)) { Detener 'No se puede usar -Reset junto con -SoloPrueba o -LimpiarDatos.' }

# ---------------------------------------------------------------- 2. Contenedores
if ($Reset) {
  Paso 'Reset: borrando contenedores y volúmenes'
  & docker compose down -v
  if ($LASTEXITCODE -ne 0) { Detener 'docker compose down -v falló' }
}
Paso 'Levantando contenedores'
& docker compose up -d --build
if ($LASTEXITCODE -ne 0) { Detener 'docker compose up falló (revisá el mensaje de arriba).' }

$pgOk = Esperar { (& docker inspect -f '{{.State.Health.Status}}' tesis_postgres) -eq 'healthy' } 120
if (-not $pgOk) { & docker logs --tail 30 tesis_postgres; Detener 'PostgreSQL no quedó listo en 2 minutos (log arriba). Si dice "already exists", corré con -Reset.' }
Ok 'PostgreSQL listo'
$tablas = Sql "select count(*) from information_schema.tables where table_schema='public' and table_name in ('customers','leads','lead_interactions','lead_events','seguimientos','notificaciones','workflow_errors','propiedades','wa_sessions')"
if ($tablas -eq '9') { Ok 'Esquema base completo (9 tablas; la tabla agentes la crea la migración)' } else { Falla "El esquema tiene $tablas de 9 tablas. Corré con -Reset para recrear la base." }

$n8nOk = Esperar { (Invoke-WebRequest -UseBasicParsing "$N8N/healthz" -TimeoutSec 5 -ErrorAction Stop).StatusCode -eq 200 } 180
if (-not $n8nOk) { & docker logs --tail 40 tesis_n8n; Detener 'n8n no respondió en 3 minutos (log arriba).' }
Ok 'n8n listo'

if ($LimpiarDatos) {
  Paso 'Vaciando los datos del sistema (n8n y Gmail no se tocan)'
  # No toca agentes (usuarios del panel) ni propiedades.
  Sql 'truncate table leads, customers, lead_interactions, lead_events, seguimientos, notificaciones, workflow_errors, wa_sessions, wa_mensajes restart identity cascade' | Out-Null
  $quedan = Sql 'select (select count(*) from leads) + (select count(*) from customers) + (select count(*) from lead_events)'
  if ($quedan -eq '0') { Ok 'Tablas de datos vacías (IDs reiniciados en 1)' } else { Falla "Quedaron $quedan filas después de vaciar" }
}

# ---------------------------------------------------------------- 3. Migraciones
Paso 'Aplicando migraciones'
foreach ($m in Get-ChildItem 'db/migrations' -Filter '*.sql' -ErrorAction SilentlyContinue | Sort-Object Name) {
  & docker cp $m.FullName "tesis_postgres:/tmp/$($m.Name)" | Out-Null
  $out = & docker exec tesis_postgres psql -U $script:PgUser -d $script:PgDb -X -q -v ON_ERROR_STOP=1 -f "/tmp/$($m.Name)" 2>&1
  if ($LASTEXITCODE -eq 0) { Ok "Migración $($m.Name)" } else { Falla "Migración $($m.Name): $out" }
}

# ---------------------------------------------------------------- 4. Credenciales
# Administrador del panel (tabla agentes). La contraseña es la de .env: si se cambia ahí, se actualiza acá.
$adminEmail = ([string]$(if ($envVars['PANEL_ADMIN_EMAIL']) { $envVars['PANEL_ADMIN_EMAIL'] } elseif ($envVars['EMAIL_EQUIPO_COMERCIAL']) { $envVars['EMAIL_EQUIPO_COMERCIAL'] } else { 'admin@marketflow.local' })).Trim().ToLower()
$pa = $envVars['PANEL_ADMIN_PASSWORD'].Replace("'", "''")
$ae = $adminEmail.Replace("'", "''")
try {
  Sql "insert into agentes (nombre, email, rol, password_hash) values ('Administrador', '$ae', 'admin', crypt('$pa', gen_salt('bf'))) on conflict (email) do update set rol = 'admin', activo = true, password_hash = case when agentes.password_hash is not null and agentes.password_hash = crypt('$pa', agentes.password_hash) then agentes.password_hash else crypt('$pa', gen_salt('bf')) end, updated_at = now()" | Out-Null
  Ok "Administrador del panel: $adminEmail (contraseña: PANEL_ADMIN_PASSWORD en .env)"
} catch { Falla "No se pudo crear el administrador del panel: $_" }

if ($SoloPrueba) {
  Paso 'Cargando credenciales (modo -SoloPrueba: Gmail no se toca, sigue autorizado)'
} else {
  Paso 'Cargando credenciales en n8n (desde .env)'
}
# Los IDs son los que referencian los nodos de los workflows exportados.
$creds = New-Object System.Collections.Generic.List[object]
$creds.Add(@{ id = 'YhzN0n1yayDFJvHa'; name = 'Postgres account'; type = 'postgres'
    data = @{ host = 'postgres'; port = 5432; database = $envVars['POSTGRES_DB']; user = $envVars['POSTGRES_USER']
      password = $envVars['POSTGRES_PASSWORD']; ssl = 'disable' } })
$creds.Add(@{ id = 'g7S7sfTCTQlOoPLK'; name = 'Gemini API'; type = 'googlePalmApi'
    data = @{ host = 'https://generativelanguage.googleapis.com'; apiKey = $(if ($envVars['GEMINI_API_KEY']) { $envVars['GEMINI_API_KEY'] } else { 'sin-configurar' }) } })
# Ollama (modelo local). Se carga siempre; los workflows solo la usan con LLM_LOCAL=true.
$creds.Add(@{ id = 'OllamaLocalMktF1'; name = 'Ollama local'; type = 'ollamaApi'; data = @{ baseUrl = $ollamaUrl } })
if ($envVars['DISCORD_WEBHOOK_URL']) {
  foreach ($id in 'T0C0zIDeUUhvPHTI', 'jzm3fGASPfsZFzjZ') {
    $creds.Add(@{ id = $id; name = "Discord ($id)"; type = 'discordWebhookApi'; data = @{ webhookUri = $envVars['DISCORD_WEBHOOK_URL'] } })
  }
}
# Twilio (WF-WA). Se carga siempre para que el nodo tenga su credencial; sin datos reales, WF-WA
# funciona solo en modo simulación y nunca llega a usarla.
$twilioOk = [bool]($envVars['TWILIO_ACCOUNT_SID'] -and $envVars['TWILIO_AUTH_TOKEN'])
$creds.Add(@{ id = 'TwilioWaBasic001'; name = 'Twilio API'; type = 'httpBasicAuth'
    data = @{ user = $(if ($twilioOk) { $envVars['TWILIO_ACCOUNT_SID'] } else { 'no-configurado' })
      password = $(if ($twilioOk) { $envVars['TWILIO_AUTH_TOKEN'] } else { 'no-configurado' }) } })
if ($envVars['GMAIL_CLIENT_ID'] -and $envVars['GMAIL_CLIENT_SECRET'] -and -not $SoloPrueba) {
  # Mismo ID que usan los nodos de Gmail de WF-4/WF-5. Falta autorizar la cuenta en n8n (una vez).
  $creds.Add(@{ id = 'OM5jzWvjxOWsP1jd'; name = 'Gmail account'; type = 'gmailOAuth2'
      data = @{ clientId = $envVars['GMAIL_CLIENT_ID']; clientSecret = $envVars['GMAIL_CLIENT_SECRET'] } })
}
$tmp = Join-Path $env:TEMP ("marketflow_creds_{0}.json" -f ([guid]::NewGuid().ToString('N')))
try {
  $json = ConvertTo-Json -InputObject $creds.ToArray() -Depth 6
  [System.IO.File]::WriteAllText($tmp, $json, (New-Object System.Text.UTF8Encoding($false)))
  & docker cp $tmp 'tesis_n8n:/tmp/creds.json' | Out-Null
  $out = & docker exec tesis_n8n n8n import:credentials --input=/tmp/creds.json 2>&1
  $codigo = $LASTEXITCODE
} finally {
  Remove-Item $tmp -Force -ErrorAction SilentlyContinue
  & docker exec -u root tesis_n8n rm -f /tmp/creds.json 2>&1 | Out-Null
}
if ($codigo -eq 0) { Ok ("Credenciales cargadas: Postgres, Gemini" + $(if ($envVars['DISCORD_WEBHOOK_URL']) { ', Discord' } else { '' }) + $(if ($twilioOk) { ', Twilio' } else { '' })) }
else { Falla "import:credentials falló: $out" }
if (-not $envVars['DISCORD_WEBHOOK_URL']) { Aviso 'Sin DISCORD_WEBHOOK_URL: los avisos al equipo por Discord no salen (los flujos siguen igual). Los leads sin email quedan solo en el panel.' }
if ($SoloPrueba) { }
elseif ($envVars['GMAIL_CLIENT_ID'] -and $envVars['GMAIL_CLIENT_SECRET']) {
  Aviso "Gmail cargado. Falta autorizarlo UNA vez: $N8N > Credentials > 'Gmail account' > 'Sign in with Google'."
} else {
  Aviso 'Sin GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET en .env: WF-4 y WF-5 no pueden mandar emails.'
}
if (-not $envVars['EMAIL_EQUIPO_COMERCIAL']) { Aviso 'Sin EMAIL_EQUIPO_COMERCIAL en .env: WF-5 no manda los avisos ni el resumen por email (solo Discord).' }
$waSimulacion = ($envVars['WA_SIMULACION'] -eq 'true')
if (-not $twilioOk -and $waSimulacion) { Aviso 'WhatsApp en modo simulación (sin TWILIO_*): el bot conversa y crea leads, pero no envía mensajes reales.' }
elseif (-not $twilioOk) { Aviso 'WhatsApp desactivado: faltan TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN (o WA_SIMULACION=true para probarlo sin Twilio).' }
# Se lee del contenedor y no de .env: es el valor que usan los workflows (WF-2, WF-4, WF-5), y un .env
# editado no llega al contenedor hasta que se recrea. Así entorno.txt registra lo que realmente corrió.
$emailSimulacion = ((& docker exec tesis_n8n printenv EMAIL_SIMULACION 2>$null | Out-String).Trim() -eq 'true')
if ($emailSimulacion -ne ($envVars['EMAIL_SIMULACION'] -eq 'true')) { Aviso 'EMAIL_SIMULACION del contenedor n8n no coincide con .env: se registra el del contenedor, que es el que usan los workflows.' }
if ($emailSimulacion) { Aviso 'Emails en modo simulación (EMAIL_SIMULACION=true): WF-4 y WF-5 no envían emails; el seguimiento se registra igual. Para la demo con clientes reales, ponerlo en false.' }

# ---------------------------------------------------------------- 5. Workflows
if ($llmLocal) {
  Paso "Modelo de lenguaje local: Ollama ($ollamaModelo en $ollamaUrl)"
  if ($ollamaEnDocker) {
    $okOl = Esperar { (& docker exec tesis_ollama ollama list 2>$null) -ne $null -and $LASTEXITCODE -eq 0 } 90
    if (-not $okOl) { Falla 'El contenedor tesis_ollama no responde (docker logs tesis_ollama).' }
    else {
      $lista = ((& docker exec tesis_ollama ollama list 2>&1) | Out-String)
      if ($lista -match [regex]::Escape($ollamaModelo)) { Ok "Modelo $ollamaModelo ya descargado" }
      else {
        Write-Host "  Descargando $ollamaModelo (solo la primera vez; puede tardar varios minutos)..." -ForegroundColor Yellow
        & docker exec tesis_ollama ollama pull $ollamaModelo
        if ($LASTEXITCODE -eq 0) { Ok "Modelo $ollamaModelo descargado" } else { Falla "No se pudo descargar $ollamaModelo (¿internet? ¿nombre del modelo?)" }
      }
    }
  } else {
    # Ollama instalado en Windows: si no responde, se abre la app (igual que INICIAR.cmd).
    if ($ollamaUrl -match 'host\.docker\.internal|localhost|127\.0\.0\.1') {
      $respondeOl = { try { (Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3).StatusCode -eq 200 } catch { $false } }
      if (-not (& $respondeOl)) {
        $appOl = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama app.exe'
        if (Test-Path $appOl) { Start-Process $appOl }
        elseif (Get-Command ollama -ErrorAction SilentlyContinue) { Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden }
        if (Esperar $respondeOl 45) { Ok 'Ollama no estaba abierto: se abrió solo' }
      }
    }
    $leerTags = { (& docker exec tesis_n8n node -e "fetch('$ollamaUrl/api/tags').then(r=>r.text()).then(t=>console.log(t)).catch(e=>{console.error(e.message);process.exit(1)})" 2>$null | Out-String) }
    $okOl = Esperar { (& $leerTags) -match 'models' } 20
    if (-not $okOl) { Falla "n8n no llega a Ollama en $ollamaUrl. ¿Está abierto Ollama en Windows? Probá también OLLAMA_URL=http://ollama:11434 (contenedor incluido)." }
    else {
      $tags = & $leerTags
      if ($tags -match [regex]::Escape($ollamaModelo)) { Ok "Ollama responde y tiene $ollamaModelo" }
      else { Falla "Ollama responde pero no tiene $ollamaModelo. En una terminal de Windows: ollama pull $ollamaModelo" }
    }
  }
}

Paso 'Importando y activando workflows'
$dirImport = '/home/node/.n8n/workflows/'
if ($llmLocal) {
  # Copia de los workflows con los nodos de Gemini reemplazados por Ollama (los archivos del repo no se tocan).
  $tmpLocal = Join-Path $env:TEMP ('marketflow_wf_local_' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmpLocal | Out-Null
  $reemplazados = 0
  foreach ($f in Get-ChildItem 'n8n/workflows' -Filter '*.json') {
    $wf = Get-Content $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($n in $wf.nodes) {
      if ($n.type -eq '@n8n/n8n-nodes-langchain.lmChatGoogleGemini') {
        $temp = 0.1
        if ($n.parameters.options -and $null -ne $n.parameters.options.temperature) { $temp = [double]$n.parameters.options.temperature }
        $n.type = '@n8n/n8n-nodes-langchain.lmChatOllama'
        $n.typeVersion = 1
        $n.parameters = [pscustomobject]@{ model = $ollamaModelo
          options = [pscustomobject]@{ temperature = $temp; format = 'json'; numCtx = 8192; numPredict = 1024; keepAlive = '24h' } }
        $n.credentials = [pscustomobject]@{ ollamaApi = [pscustomobject]@{ id = 'OllamaLocalMktF1'; name = 'Ollama local' } }
        $reemplazados++
      }
    }
    $json = $wf | ConvertTo-Json -Depth 100
    [System.IO.File]::WriteAllText((Join-Path $tmpLocal $f.Name), $json, (New-Object System.Text.UTF8Encoding($false)))
  }
  & docker exec -u root tesis_n8n rm -rf /tmp/wf_local 2>&1 | Out-Null
  & docker cp $tmpLocal 'tesis_n8n:/tmp/wf_local' | Out-Null
  & docker exec -u root tesis_n8n chown -R node /tmp/wf_local 2>&1 | Out-Null
  Remove-Item $tmpLocal -Recurse -Force -ErrorAction SilentlyContinue
  $dirImport = '/tmp/wf_local/'
  Ok "Modelo local: $reemplazados nodos de Gemini reemplazados por Ollama ($ollamaModelo) en WF-2 y WF-WA"
}
$out = & docker exec tesis_n8n n8n import:workflow --separate "--input=$dirImport" 2>&1
if ($LASTEXITCODE -eq 0) { Ok 'Workflows importados' } else { Detener "import:workflow falló: $out" }

# n8n 2.x: los workflows se activan "publicándolos" (publish:workflow, uno por uno).
# update:workflow --active quedó deprecado y no registra los webhooks. En 1.x se usa update:workflow.
$ayuda = (& docker exec tesis_n8n n8n --help 2>&1) | Out-String
if ($ayuda -match 'publish:workflow') {
  $subflujos = @('7zbUYYpe0woZtTr4', '7yCD1Swxv9whQyAq')   # WF-2 y WF-3: solo se llaman desde otros workflows
  foreach ($f in Get-ChildItem 'n8n/workflows' -Filter '*.json' | Sort-Object Name) {
    $wf = Get-Content $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
    $out = & docker exec tesis_n8n n8n publish:workflow "--id=$($wf.id)" 2>&1
    if ($LASTEXITCODE -eq 0) { Ok "Publicado: $($wf.name)" }
    elseif ($subflujos -contains $wf.id) { Aviso "No se pudo publicar $($wf.name) (sub-workflow): $(($out | Out-String).Trim())" }
    else { Falla "No se pudo publicar $($wf.name): $(($out | Out-String).Trim())" }
  }
} else {
  $out = & docker exec tesis_n8n n8n update:workflow --all --active=true 2>&1
  if ($LASTEXITCODE -eq 0) { Ok 'Workflows marcados como activos (n8n 1.x)' }
  else { Falla "No se pudieron activar por CLI ($out). Activalos a mano en $N8N." }
}

& docker restart tesis_n8n | Out-Null
$n8nOk = Esperar { (Invoke-WebRequest -UseBasicParsing "$N8N/healthz" -TimeoutSec 5 -ErrorAction Stop).StatusCode -eq 200 } 180
if (-not $n8nOk) { Detener 'n8n no volvió después del reinicio.' }
# n8n registra los webhooks después de /healthz, de a un workflow por vez; en una compu lenta tarda más de
# medio minuto. Se espera a que todos respondan (cualquier código menos 404/0) antes de probarlos.
$rutasWebhook = @(@('GET', '/webhook/obtener-leads'), @('POST', '/webhook/leads/ingest'), @('POST', '/webhook/auth/login'),
  @('POST', '/webhook/asignar-lead'), @('POST', '/webhook/seguimientos/procesar'),
  @('POST', '/webhook/reportes/resumen-diario'), @('POST', '/webhook/leads/whatsapp'))
$webhooksOk = Esperar { @($rutasWebhook | Where-Object { (Http $_[0] $_[1]).Status -in 0, 404 }).Count -eq 0 } 120
if (-not $webhooksOk) { Aviso 'Algunos webhooks no quedaron registrados en 2 minutos; las pruebas de abajo dicen cuáles.' }

# Webhooks registrados: pedidos inválidos que no crean datos.
$r = Http 'POST' '/webhook/leads/ingest' @{ mensaje = 'x' }
if ($r.Status -eq 400) { Ok 'WF-1 activo (/webhook/leads/ingest responde y valida)' } else { Falla "WF-1 no responde como se espera (HTTP $($r.Status)). ¿Está activo?" }
$claveApi = @{ 'X-API-Key' = $envVars['PANEL_API_KEY'] }
$r = Http 'GET' '/webhook/obtener-leads?limit=1' $null $claveApi
if ($r.Status -eq 200) { Ok 'WF-6 activo (/webhook/obtener-leads)' } else { Falla "WF-6 no responde (HTTP $($r.Status))" }
$r = Http 'POST' '/webhook/asignar-lead' @{} $claveApi
if ($r.Status -eq 400) { Ok 'WF-8 activo (/webhook/asignar-lead valida el body)' } else { Falla "WF-8 no responde como se espera (HTTP $($r.Status))" }
$r = Http 'POST' '/webhook/auth/login' @{}
if ($r.Status -eq 400) { Ok 'WF-7 activo (/webhook/auth/login valida el body)' } else { Falla "WF-7 no responde como se espera (HTTP $($r.Status))" }
$r = Http 'POST' '/webhook/seguimientos/procesar' @{}
if ($r.Status -eq 401) { Ok 'WF-4 "ejecutar ahora" activo y exige X-API-Key (HTTP 401 sin clave)' } else { Falla "WF-4 /webhook/seguimientos/procesar sin clave respondió HTTP $($r.Status) (esperado 401)" }
$r = Http 'POST' '/webhook/reportes/resumen-diario' @{}
if ($r.Status -eq 401) { Ok 'WF-5 "resumen ahora" activo y exige X-API-Key (HTTP 401 sin clave)' } else { Falla "WF-5 /webhook/reportes/resumen-diario sin clave respondió HTTP $($r.Status) (esperado 401)" }
# WF-WA: un pedido sin firma de Twilio tiene que ser rechazado (salvo modo simulación sin token)
$r = HttpForm '/webhook/leads/whatsapp' @{ From = 'whatsapp:+10000000000'; Body = 'prueba sin firma' } $null
if ($twilioOk -or -not $waSimulacion) {
  if ($r.Status -eq 403) { Ok 'WF-WA activo y rechaza pedidos sin firma de Twilio (HTTP 403)' } else { Falla "WF-WA no rechazó un pedido sin firma (HTTP $($r.Status))" }
} else {
  if ($r.Status -eq 200) { Ok 'WF-WA activo en modo simulación (/webhook/leads/whatsapp)' } else { Falla "WF-WA no responde (HTTP $($r.Status))" }
  # Con la espera de 3 s de WF-WA, el bot todavía no contestó: se borra la cola antes de que lo atienda.
  Start-Sleep -Seconds 1; Sql "delete from wa_mensajes where telefono='10000000000'; delete from wa_sessions where telefono='10000000000'" | Out-Null
}

# ---------------------------------------------------------------- 6. Registro del entorno
Paso 'Registrando el entorno en experimento/entorno.txt'
New-Item -ItemType Directory -Force -Path 'experimento' | Out-Null
$n8nVersion = ((& docker exec tesis_n8n n8n --version 2>&1) | Out-String).Trim()
$pgVersion = Sql 'show server_version'
$commit = 'sin git'
if (Get-Command git -ErrorAction SilentlyContinue) {
  # El repositorio puede estar en tesis/ o en una carpeta superior.
  $head = ((& git -C $Root rev-parse --short HEAD 2>&1 | Where-Object { $_ -isnot [System.Management.Automation.ErrorRecord] }) | Out-String).Trim()
  if ($LASTEXITCODE -eq 0 -and $head) {
    $commit = $head
    if (& git -C $Root status --porcelain) { $commit += ' (con cambios sin commitear)' }
  }
}
# Modelo, temperatura y límite de tokens se leen de los workflows (no se escriben a mano, para que el
# registro no pueda contradecir lo que realmente corrió).
$modelos = foreach ($wf in @(@{ Archivo = '7zbUYYpe0woZtTr4.json'; Nombre = 'WF-2' }, @{ Archivo = 'VmpfHSgmz4BU548S.json'; Nombre = 'WF-WA' })) {
  $json = Get-Content (Join-Path $Root "n8n/workflows/$($wf.Archivo)") -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($n in $json.nodes | Where-Object { $_.type -like '*lmChatGoogleGemini*' } | Sort-Object name) {
    if ($llmLocal) {
      '  {0} · {1}: Ollama {2} (local, {3}) | temperatura {4} | formato JSON | numCtx 8192 | numPredict 1024' -f $wf.Nombre, $n.name,
        $ollamaModelo, $ollamaUrl, $n.parameters.options.temperature
    } else {
      '  {0} · {1}: {2} | temperatura {3} | maxOutputTokens {4}' -f $wf.Nombre, $n.name, $n.parameters.modelName,
        $n.parameters.options.temperature, $n.parameters.options.maxOutputTokens
    }
  }
}
# Huella de la versión: un solo SHA-256 sobre los workflows, el esquema y las migraciones. Identifica lo
# que corrió aunque no haya git (Cap. 3, 3.6); con git, sirve para confirmar que el commit no tenía cambios.
$archivosVersion = @(Get-ChildItem 'n8n/workflows' -Filter '*.json') + @(Get-ChildItem 'db' -Recurse -Filter '*.sql') |
  Sort-Object { $_.FullName.Substring($Root.Length) }
$hashes = foreach ($f in $archivosVersion) { (Get-FileHash $f.FullName -Algorithm SHA256).Hash + ' ' + $f.FullName.Substring($Root.Length + 1).Replace('\', '/') }
$sha = [System.Security.Cryptography.SHA256]::Create()
$huella = -join ($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes(($hashes -join "`n"))) | ForEach-Object { $_.ToString('x2') })
$lineas = @(
  "Fecha: $((Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'))",
  "n8n: $n8nVersion (imagen n8nio/n8n:$($envVars['N8N_VERSION']))",
  "PostgreSQL: $pgVersion",
  "Commit: $commit",
  "Huella de la versión (workflows + db, SHA-256): $huella",
  "WhatsApp: $(if ($twilioOk) { 'Twilio' } elseif ($waSimulacion) { 'simulación' } else { 'desactivado' })",
  "Emails: $(if ($emailSimulacion) { 'simulados (EMAIL_SIMULACION=true)' } else { 'reales' })",
  'Modelos de Gemini (leídos de los workflows):'
) + @($modelos) + @('SHA-256 de los workflows:')
foreach ($f in Get-ChildItem 'n8n/workflows' -Filter '*.json' | Sort-Object Name) {
  $lineas += ('  {0}  {1}' -f (Get-FileHash $f.FullName -Algorithm SHA256).Hash.Substring(0, 16), $f.Name)
}
[System.IO.File]::WriteAllLines((Join-Path $Root 'experimento/entorno.txt'), $lineas, (New-Object System.Text.UTF8Encoding($false)))
Ok "Entorno registrado (n8n $n8nVersion, commit $commit, huella $($huella.Substring(0, 16)))"
if ($commit -like 'sin git*') { Aviso 'La carpeta no es un repositorio git: para el experimento (Cap. 3, 3.6) correr desde el clon del repo. Mientras tanto, la huella de entorno.txt identifica la versión.' }

# ---------------------------------------------------------------- 7. Prueba de punta a punta
if (-not $SinPrueba) {
  Paso 'Prueba de punta a punta'
  $inicio = Sql "select to_char(now() at time zone 'UTC','YYYY-MM-DD HH24:MI:SS')"
  $tel = '261' + (Get-Random -Minimum 1000000 -Maximum 9999999)
  $clave = @{ 'X-API-Key' = $envVars['PANEL_API_KEY'] }
  # Si el equipo usa Gmail, el email de prueba va a un alias del mismo buzón (nombre+prueba@gmail.com): no rebota.
  $emailPrueba = "prueba.$tel@example.com"
  if ($envVars['EMAIL_EQUIPO_COMERCIAL'] -match '^([^@+]+)@(gmail\.com)$') { $emailPrueba = "$($Matches[1])+prueba$tel@$($Matches[2])" }
  $lead = @{
    nombre   = 'Prueba Automática'
    telefono = $tel
    email    = $emailPrueba
    mensaje  = "Hola, busco un departamento de 2 ambientes para comprar en Godoy Cruz. Tengo USD 90.000 y lo necesito este mes. Ref $tel"
    canal    = 'prueba_automatica'
  }

  # 7.1 Ingesta (WF-1)
  $r = Http 'POST' '/webhook/leads/ingest' $lead $clave   # con la clave, el límite de envíos no aplica
  if ($r.Status -eq 200) { Ok 'WF-1 recibió el lead (HTTP 200)' } else { Falla "WF-1 respondió HTTP $($r.Status): $($r.Body)" }
  $leadId = ''
  $hayLead = Esperar { $script:leadIdTmp = Sql "select id from leads where telefono_cliente='$tel' order by id limit 1"; [bool]$script:leadIdTmp } 20
  if ($hayLead) { $leadId = $script:leadIdTmp; Ok "Lead guardado en PostgreSQL (id $leadId)" } else { Falla 'El lead no apareció en la tabla leads' }

  if ($leadId) {
    # 7.2 IA + score (WF-2)
    $clasificado = Esperar { $e = Sql "select estado || '|' || coalesce(prioridad,'') from leads where id=$leadId"; ($e -like 'revision_manual|*') -or ($e.Split('|')[1] -ne '') } 240
    $fila = Sql "select estado, coalesce(prioridad,'-'), coalesce(score::text,'-'), coalesce(zona_interes,'-'), coalesce(tipo_operacion,'-'), coalesce(presupuesto,'-'), coalesce(intencion::text,'-'), coalesce(urgencia::text,'-') from leads where id=$leadId"
    $c = $fila.Split('|')
    if (-not $clasificado) { Falla 'WF-2 no clasificó el lead en 4 minutos (revisá la ejecución en n8n y workflow_errors)' }
    elseif ($c[0] -eq 'revision_manual') { Falla "WF-2 mandó el lead a revisión manual: $nombreIA no devolvió una salida válida ($pistaIA)" }
    else {
      Ok ("WF-2 extrajo y puntuó: zona={0}, operación={1}, presupuesto={2}, intención={3}, urgencia={4}" -f $c[3], $c[4], $c[5], $c[6], $c[7])
      Ok ("Score {0} -> prioridad {1} (estado: {2})" -f $c[2], $c[1], $c[0])
      if ($c[3] -notmatch 'Godoy') { Aviso "La zona extraída ('$($c[3])') no es Godoy Cruz: revisar la extracción" }
      if ($c[4] -ne 'compra') { Aviso "El tipo de operación extraído ('$($c[4])') no es compra: revisar la extracción" }
    }
    $seg = Sql "select coalesce(round(extract(epoch from (min(e.created_at) - l.fecha_creacion))::numeric, 1)::text, '') from leads l left join lead_events e on e.lead_id = l.id and e.tipo_evento = 'ia_procesado' where l.id = $leadId group by l.fecha_creacion"
    if ($seg) { Ok "Evento ia_procesado registrado: $seg s desde la recepción (medición de H1)" } else { Falla 'No se registró el evento ia_procesado (lo necesita la medición de H1)' }

    # 7.3 Seguimiento (WF-3)
    $seguimientos = ''
    $haySeg = Esperar { $script:segTmp = Sql "select count(*) from seguimientos where lead_id=$leadId"; $script:segTmp -ne '0' } 30
    if ($haySeg) { Ok "WF-3 programó $script:segTmp seguimiento(s)" } else { Aviso 'WF-3 no programó seguimientos en 30 s (normal si el lead quedó en revisión manual)' }

    # 7.3b Seguimiento enviado (WF-4 Modo A), aviso al equipo (WF-5) y reintento por el disparador (WF-4 Modo B)
    if ($haySeg) {
      $enviado = Esperar { $script:segEst = Sql "select string_agg(estado, ',' order by id) from seguimientos where lead_id=$leadId"; $script:segEst -match 'enviado|notificado_agente' } 90
      if ($enviado) { Ok "WF-4 envió el primer seguimiento (email al cliente): $script:segEst" }
      else {
        $errMail = Sql "select left(error_message, 160) from workflow_errors where node_name='WF4 · Gmail cliente' and created_at >= timestamptz '$inicio+00' order by id desc limit 1"
        if ($errMail) { Falla "WF-4 no pudo mandar el email (¿autorización de Gmail vencida? repetir el paso 4b del LEEME): $errMail" }
        else { Falla "WF-4 no envió el seguimiento en 90 s (estados: $script:segEst)" }
      }
      $estadoLead = Sql "select estado from leads where id=$leadId"
      if ($estadoLead -eq 'en_seguimiento') { Ok 'Lead en estado en_seguimiento (contactado lo marca el agente desde el panel)' } else { Aviso "Estado del lead después del envío: $estadoLead" }
      $notif = Esperar { (Sql "select count(*) from notificaciones where lead_id=$leadId") -ne '0' } 60
      if ($notif) { Ok ('WF-5 registró el aviso al equipo: ' + (Sql "select tipo || ' / ' || canal_notif || ' / ' || estado from notificaciones where lead_id=$leadId order by id limit 1")) }
      else { Falla 'WF-5 no registró el aviso al equipo en la tabla notificaciones' }
      $reint = Sql "select id from seguimientos where lead_id=$leadId and estado='pendiente' order by id limit 1"
      if ($reint) {
        Ok "WF-4 programó el reintento (seguimiento $reint, prioridad alta = 12 h)"
        Sql "update seguimientos set programado_para = now() - interval '1 minute' where id=$reint" | Out-Null
        $r = Http 'POST' '/webhook/seguimientos/procesar' @{} $clave
        if ($r.Status -eq 202) {
          $proc = Esperar { (Sql "select estado from seguimientos where id=$reint") -ne 'pendiente' } 120
          if ($proc) { Ok ("WF-4 (disparador) procesó el reintento vencido: " + (Sql "select estado || ' (intento ' || intento_actual || ')' from seguimientos where id=$reint")) }
          else { Falla 'WF-4 no procesó el reintento vencido en 2 minutos' }
        } else { Falla "WF-4 /webhook/seguimientos/procesar con clave respondió HTTP $($r.Status)" }
      } else { Aviso 'No quedó un reintento pendiente para probar el disparador de WF-4' }
    }

    # 7.4 Duplicado (WF-1, hash v2): mismo teléfono en otro formato, mismo mensaje con otras mayúsculas
    $dup = $lead.Clone(); $dup.telefono = '+54 9 ' + $tel.Substring(0, 3) + ' ' + $tel.Substring(3); $dup.mensaje = $lead.mensaje.ToUpper()
    $r = Http 'POST' '/webhook/leads/ingest' $dup $clave
    Start-Sleep -Seconds 4
    $nLeads = Sql "select count(*) from leads where telefono_cliente='$tel'"
    $nDup = Sql "select count(*) from lead_events where lead_id=$leadId and tipo_evento='duplicado_detectado'"
    if ($r.Status -eq 200 -and $nLeads -eq '1' -and $nDup -eq '1') { Ok 'Duplicado detectado (teléfono con +54 9 y mensaje en mayúsculas): no se creó otro lead y quedó el evento' }
    else { Falla "Duplicado: HTTP $($r.Status), leads con ese teléfono = $nLeads (esperado 1), eventos duplicado_detectado = $nDup (esperado 1)" }

    # 7.5 Panel: acceso, agentes, listado, asignación, estados y notas (WF-6, WF-7, WF-8)
    $r = Http 'GET' '/webhook/obtener-leads?limit=5' $null
    if ($r.Status -eq 401) { Ok 'WF-6 rechaza pedidos sin sesión (HTTP 401): los datos de los clientes no quedan públicos' } else { Falla "WF-6 sin sesión respondió HTTP $($r.Status) (esperado 401)" }
    $r = Http 'POST' '/webhook/auth/login' @{ email = $adminEmail; password = 'incorrecta-' + $tel }
    if ($r.Status -eq 401) { Ok 'Login con contraseña incorrecta rechazado (HTTP 401)' } else { Falla "Login con contraseña incorrecta: HTTP $($r.Status)" }
    $r = Http 'POST' '/webhook/auth/login' @{ email = $adminEmail; password = $envVars['PANEL_ADMIN_PASSWORD'] }
    $tokenAdmin = $(if ($r.Status -eq 200) { $r.Body.token } else { '' })
    if ($tokenAdmin) { Ok "Login del administrador ($adminEmail): sesión emitida, vence $($r.Body.expira)" } else { Falla "Login del administrador falló: HTTP $($r.Status) $($r.Body.error)" }
    $authAdmin = @{ Authorization = "Bearer $tokenAdmin" }

    # Agente de prueba creado desde la API (como en Configuración del panel)
    $passAgente = 'Prueba-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
    $r = Http 'POST' '/webhook/agentes/guardar' @{ nombre = 'Agente de Prueba'; email = "agente.$tel@example.com"; telefono = '2615550000'; rol = 'agente'; activo = $true; password = $passAgente } $authAdmin
    $agenteId = $(if ($r.Status -eq 200) { [string]$r.Body.agente.id } else { '' })
    if ($agenteId) { Ok "WF-7 creó un agente (id $agenteId) desde la API de Configuración" } else { Falla "WF-7 no creó el agente: HTTP $($r.Status) $($r.Body.error)" }
    $r = Http 'GET' '/webhook/obtener-agentes' $null $authAdmin
    if ($r.Status -eq 200 -and ($r.Body.agentes | Where-Object { [string]$_.id -eq $agenteId })) { Ok "WF-7 lista los agentes ($(@($r.Body.agentes).Count) en total)" } else { Falla "WF-7 /obtener-agentes: HTTP $($r.Status)" }
    $r = Http 'POST' '/webhook/auth/login' @{ email = "agente.$tel@example.com"; password = $passAgente }
    $tokenAgente = $(if ($r.Status -eq 200) { $r.Body.token } else { '' })
    if ($tokenAgente -and $r.Body.usuario.rol -eq 'agente') { Ok 'El agente nuevo puede iniciar sesión (rol agente)' } else { Falla "Login del agente nuevo: HTTP $($r.Status)" }
    $authAgente = @{ Authorization = "Bearer $tokenAgente" }
    $r = Http 'POST' '/webhook/agentes/guardar' @{ nombre = 'No debería'; email = "x.$tel@example.com"; rol = 'admin' } $authAgente
    if ($r.Status -eq 403) { Ok 'Un agente no puede crear usuarios (HTTP 403)' } else { Falla "Agente creando usuarios: HTTP $($r.Status) (esperado 403)" }

    # Listado (WF-6) con sesión
    $r = Http 'GET' '/webhook/obtener-leads?limit=100' $null $authAgente
    $enPanel = $null
    if ($r.Status -eq 200 -and $r.Body.leads) { $enPanel = $r.Body.leads | Where-Object { [string]$_.id -eq [string]$leadId } | Select-Object -First 1 }
    if ($enPanel) { Ok "WF-6 devuelve el lead al panel con sesión (prioridad: $($enPanel.prioridad))" } else { Falla "WF-6 no devolvió el lead (HTTP $($r.Status))" }

    # Asignación (WF-8): el agente toma el lead para sí; no puede asignárselo a otro
    if ($agenteId) {
      $r = Http 'POST' '/webhook/asignar-lead' @{ lead_id = $leadId; agente_id = [int]$agenteId } $authAgente
      $agente = Sql "select coalesce(agente_id::text,'') || '|' || coalesce(agente_nombre,'') from leads where id=$leadId"
      if ($r.Status -eq 200 -and $agente -eq "$agenteId|Agente de Prueba") { Ok 'WF-8: el agente tomó el lead (nombre tomado de la tabla agentes)' } else { Falla "Asignación: HTTP $($r.Status), en la base: '$agente'" }
      $idAdmin = Sql "select id from agentes where email=lower('$($adminEmail.Replace("'", "''"))')"
      $r = Http 'POST' '/webhook/asignar-lead' @{ lead_id = $leadId; agente_id = [int]$idAdmin } $authAgente
      if ($r.Status -eq 400) { Ok 'WF-8: un agente no puede asignar leads a otro (solo el administrador)' } else { Falla "Agente asignando a otro: HTTP $($r.Status) (esperado 400)" }
    }

    # Estado comercial + nota (WF-7): cancela los seguimientos automáticos pendientes
    $pendAntes = Sql "select count(*) from seguimientos where lead_id=$leadId and estado='pendiente'"
    $r = Http 'POST' '/webhook/leads/actualizar' @{ lead_id = $leadId; estado = 'contactado'; nota = 'Llamé al cliente, coordinamos visita el sábado.' } $authAgente
    $est = Sql "select estado from leads where id=$leadId"
    $pendDesp = Sql "select count(*) from seguimientos where lead_id=$leadId and estado='pendiente'"
    $nNota = Sql "select count(*) from lead_events where lead_id=$leadId and tipo_evento='nota_agente'"
    if ($r.Status -eq 200 -and $est -eq 'contactado' -and $pendDesp -eq '0' -and $nNota -eq '1') { Ok "WF-7: estado 'contactado' + nota guardados; seguimientos automáticos pendientes cancelados ($pendAntes -> 0)" }
    else { Falla "Actualizar lead: HTTP $($r.Status), estado=$est, pendientes=$pendDesp, notas=$nNota" }
    $r = Http 'POST' '/webhook/leads/actualizar' @{ lead_id = $leadId; estado = 'inventado' } $authAgente
    if ($r.Status -eq 400) { Ok 'WF-7 rechaza estados inválidos (HTTP 400)' } else { Falla "Estado inválido: HTTP $($r.Status)" }
    $r = Http 'GET' "/webhook/leads/detalle?id=$leadId" $null $authAgente
    if ($r.Status -eq 200 -and ($r.Body.eventos | Where-Object { $_.tipo_evento -eq 'nota_agente' })) { Ok "WF-7 devuelve el detalle del lead ($(@($r.Body.eventos).Count) eventos, $(@($r.Body.seguimientos).Count) seguimientos)" } else { Falla "Detalle del lead: HTTP $($r.Status)" }

    # Permisos: el administrador reasigna el lead; el agente ya no puede modificarlo ni volver a tomarlo
    if ($agenteId -and $tokenAgente) {
      $r = Http 'POST' '/webhook/asignar-lead' @{ lead_id = $leadId; agente_id = [int]$idAdmin } $authAdmin
      if ($r.Status -eq 200) { Ok 'WF-8: el administrador reasigna un lead de otro agente' } else { Falla "Reasignación del administrador: HTTP $($r.Status)" }
      $r = Http 'POST' '/webhook/leads/actualizar' @{ lead_id = $leadId; nota = 'No debería poder' } $authAgente
      if ($r.Status -eq 403) { Ok 'WF-7: un agente no puede modificar un lead asignado a otro (HTTP 403)' } else { Falla "Agente modificando lead ajeno: HTTP $($r.Status) (esperado 403)" }
      $r = Http 'POST' '/webhook/asignar-lead' @{ lead_id = $leadId; agente_id = [int]$agenteId } $authAgente
      if ($r.Status -eq 404) { Ok 'WF-8: un agente no puede tomar un lead que ya es de otro' } else { Falla "Agente tomando lead ajeno: HTTP $($r.Status) (esperado 404)" }

      # Bloqueo de login: 5 contraseñas incorrectas -> ni la correcta entra por 15 minutos
      1..5 | ForEach-Object { $null = Http 'POST' '/webhook/auth/login' @{ email = "agente.$tel@example.com"; password = "mal-$_" } }
      $r = Http 'POST' '/webhook/auth/login' @{ email = "agente.$tel@example.com"; password = $passAgente }
      if ($r.Status -eq 401) { Ok 'WF-7: después de 5 contraseñas incorrectas la cuenta queda bloqueada 15 minutos' } else { Falla "Bloqueo de login: con la contraseña correcta respondió HTTP $($r.Status) (esperado 401)" }

      # Token de un agente desactivado: deja de valer en el próximo pedido (sin esperar las 12 h)
      Sql "update agentes set activo = false where id = $agenteId" | Out-Null
      $r = Http 'GET' '/webhook/obtener-leads?limit=1' $null $authAgente
      if ($r.Status -eq 401) { Ok 'WF-6: el token de un agente desactivado deja de valer al instante' } else { Falla "Token de agente desactivado: HTTP $($r.Status) (esperado 401)" }
    }
  }

  # 7.6b Resumen diario a pedido (WF-5 Modo B)
  $r = Http 'POST' '/webhook/reportes/resumen-diario' @{} $clave
  if ($r.Status -eq 202) {
    $res = Esperar { (Sql "select count(*) from notificaciones where tipo='resumen_diario_enviado' and created_at >= timestamptz '$inicio+00'") -ne '0' } 60
    if ($res) { Ok 'WF-5 generó y registró el resumen diario (Discord' + $(if ($envVars['EMAIL_EQUIPO_COMERCIAL']) { ' + email)' } else { ')' }) }
    else { Falla 'WF-5 no registró el resumen diario en 60 s' }
  } else { Falla "WF-5 /webhook/reportes/resumen-diario con clave respondió HTTP $($r.Status)" }

  # 7.6c Seguimientos sin depender de Gemini: lead ya clasificado + seguimientos cargados a mano
  #      (vencido con email, todavía no vencido, y lead sin email) -> "ejecutar ahora" de WF-4.
  $telS = '261' + (Get-Random -Minimum 1000000 -Maximum 9999999)
  $emailS = $emailPrueba.Replace($tel, $telS)
  $leadS = Sql "insert into leads (nombre_cliente, telefono_cliente, email_cliente, canal, mensaje, lead_hash, estado, zona_interes, tipo_operacion, tipo_propiedad, presupuesto, score, prioridad, resumen_ia) values ('Prueba Seguimiento', '$telS', '$emailS', 'prueba_automatica', 'Seguimiento de prueba', md5(random()::text), 'en_seguimiento', 'Godoy Cruz', 'alquiler', 'departamento', 'ARS 400.000', 0.55, 'media', 'Busca alquilar un departamento en Godoy Cruz') returning id"
  $leadSinMail = Sql "insert into leads (nombre_cliente, telefono_cliente, canal, mensaje, lead_hash, estado, zona_interes, tipo_operacion, score, prioridad, resumen_ia) values ('Prueba Sin Email', '549$telS', 'whatsapp', 'Seguimiento de prueba', md5(random()::text), 'en_seguimiento', 'Maipú', 'compra', 0.45, 'media', 'Consulta por WhatsApp sin email') returning id"
  $segVencido = Sql "insert into seguimientos (lead_id, prioridad, delay_horas, accion_agente, asunto_email, cuerpo_email, intentos_max, intento_actual, estado, programado_para) values ($leadS, 'media', 2, 'email_seguimiento', 'Seguimiento de tu consulta', 'Hola', 2, 1, 'pendiente', now() - interval '1 minute') returning id"
  $segFuturo = Sql "insert into seguimientos (lead_id, prioridad, delay_horas, accion_agente, asunto_email, cuerpo_email, intentos_max, intento_actual, estado, programado_para) values ($leadS, 'media', 2, 'email_seguimiento', 'Seguimiento futuro', 'Hola', 3, 3, 'pendiente', now() + interval '2 hours') returning id"
  # (intento 3: el índice uq_seguimientos_abierto admite un solo seguimiento abierto por lead e intento;
  #  el 1 es el vencido y el 2 lo va a programar WF-4 como reintento)
  $segSinMail = Sql "insert into seguimientos (lead_id, prioridad, delay_horas, accion_agente, asunto_email, cuerpo_email, intentos_max, intento_actual, estado, programado_para) values ($leadSinMail, 'media', 2, 'email_seguimiento', 'x', 'x', 2, 1, 'pendiente', now() - interval '1 minute') returning id"
  $r = Http 'POST' '/webhook/seguimientos/procesar' @{} $clave
  if ($r.Status -eq 202) {
    $listo = Esperar { (Sql "select count(*) from seguimientos where id in ($segVencido, $segSinMail) and estado <> 'pendiente'") -eq '2' } 120
    $e1 = Sql "select estado from seguimientos where id=$segVencido"
    $e2 = Sql "select estado from seguimientos where id=$segFuturo"
    $e3 = Sql "select estado from seguimientos where id=$segSinMail"
    $envS = Sql "select (enviado_at is not null)::text from seguimientos where id=$segVencido"
    if ($e1 -in @('enviado', 'notificado_agente', 'completado') -and $envS -eq 'true') { Ok "WF-4 (disparador): seguimiento vencido enviado por email al cliente ($e1)" }
    else {
      $errMail = Sql "select left(error_message, 160) from workflow_errors where workflow_name like 'WF-4%' and created_at >= timestamptz '$inicio+00' order by id desc limit 1"
      Falla "WF-4 no envió el seguimiento vencido (estado $e1). $errMail"
    }
    if ($e2 -eq 'pendiente') { Ok 'WF-4 respeta la hora programada: el seguimiento futuro sigue pendiente' } else { Falla "El seguimiento futuro cambió a '$e2' antes de tiempo" }
    if ($e3 -eq 'cancelado') { Ok 'WF-4: lead sin email -> seguimiento cancelado y aviso por Discord para contactarlo a mano' } else { Falla "Lead sin email: el seguimiento quedó '$e3' (esperado cancelado)" }
    $reintS = Sql "select count(*) from seguimientos where lead_id=$leadS and estado='pendiente' and intento_actual=2"
    if ($reintS -eq '1') { Ok 'WF-4 programó el segundo intento (media = 24 h)' } else { Falla "WF-4 no programó el segundo intento (encontrados: $reintS)" }
    $notifS = Esperar { (Sql "select count(*) from notificaciones where lead_id=$leadS") -ne '0' } 60
    if ($notifS) { Ok ('WF-5 avisó al equipo: ' + (Sql "select tipo || ' / ' || canal_notif || ' / ' || estado || ' / ' || coalesce(destinatario,'-') from notificaciones where lead_id=$leadS order by id limit 1")) }
    else { Falla 'WF-5 no registró el aviso al equipo del seguimiento enviado' }
  } else { Falla "WF-4 /webhook/seguimientos/procesar con clave respondió HTTP $($r.Status)" }
  if (-not $ConservarPrueba) { EsperarEjecuciones; Sql "delete from notificaciones where lead_id in ($leadS, $leadSinMail); delete from leads where id in ($leadS, $leadSinMail)" | Out-Null }

  # 7.7 WhatsApp (WF-WA): conversación completa hasta crear el lead
  if ($twilioOk -or $waSimulacion) {
    $telWa = '549261' + (Get-Random -Minimum 1000000 -Maximum 9999999)
    $token = $(if ($twilioOk) { $envVars['TWILIO_AUTH_TOKEN'] } else { '' })
    $guion = @(
      'Hola! Quería hacer una consulta',
      'Soy Marta Prueba. Busco una casa de 3 dormitorios para comprar en Luján de Cuyo, hasta USD 150.000, la necesito en los próximos 2 meses',
      'Por acá por WhatsApp está bien, no tengo mail',
      'Sí, contáctenme por este WhatsApp',
      'Mi nombre es Marta Prueba y prefiero WhatsApp'
    )
    $leadWa = ''; $turnos = 0; $sinIA = $false
    foreach ($texto in $guion) {
      $turnos++
      $antes = Sql "select coalesce(jsonb_array_length(historial),0) from wa_sessions where telefono='$telWa'"
      if (-not $antes) { $antes = '0' }
      $campos = @{ From = "whatsapp:+$telWa"; To = 'whatsapp:+14155238886'; Body = $texto; ProfileName = 'Marta'
        MessageSid = ('SMprueba{0}{1}' -f $telWa, $turnos); NumMedia = '0' }
      if ($twilioOk) { $campos.AccountSid = $envVars['TWILIO_ACCOUNT_SID'] }
      $r = HttpForm '/webhook/leads/whatsapp' $campos $token
      if ($r.Status -ne 200) { Falla "WF-WA respondió HTTP $($r.Status) al mensaje $turnos"; break }
      # Espera a que el bot responda (historial crece), a que la sesión se cierre y aparezca el lead,
      # o a que Gemini falle (ia_fallos > 0: el mensaje volvió a la cola para reintentarlo más tarde)
      $null = Esperar {
        $script:leadWaTmp = Sql "select id from leads where telefono_cliente like '%$($telWa.Substring(3))' order by id limit 1"
        $h = Sql "select coalesce(jsonb_array_length(historial),0) || '|' || ia_fallos from wa_sessions where telefono='$telWa'"
        $p = "$h".Split('|')
        [bool]$script:leadWaTmp -or ($h -and ([int]$p[0] -gt [int]$antes -or [int]$p[1] -gt 0))
      } 120
      if ($script:leadWaTmp) { $leadWa = $script:leadWaTmp; break }
      $fallasIA = Sql "select coalesce(max(ia_fallos),0) from wa_sessions where telefono='$telWa'"
      if ([int]$fallasIA -gt 0) { $sinIA = $true; break }   # Gemini no está respondiendo: no seguir gastando cuota
    }
    if ($leadWa) {
      $canal = Sql "select canal from leads where id=$leadWa"
      if ($canal -eq 'whatsapp') { Ok "WF-WA: conversación de $turnos mensajes -> lead creado (id $leadWa, canal whatsapp)" }
      else { Falla "WF-WA creó el lead $leadWa pero con canal '$canal' (esperado whatsapp)" }
      # WF-1 guarda el lead antes de que WF-WA lo verifique y cierre la sesión: se espera a que termine.
      $null = Esperar { (Sql "select count(*) from wa_sessions where telefono='$telWa'") -eq '0' } 60
      $quedo = Sql "select count(*) from wa_sessions where telefono='$telWa'"
      if ($quedo -eq '0') { Ok 'WF-WA: la sesión de WhatsApp se cerró al crear el lead' } else { Falla 'WF-WA: la sesión quedó abierta después de crear el lead' }
      $clasWa = Esperar { $e = Sql "select coalesce(prioridad,'') from leads where id=$leadWa"; [bool]$e } 240
      if ($clasWa) { Ok ("WF-WA -> WF-2: lead de WhatsApp clasificado ({0})" -f (Sql "select zona_interes || ' / ' || tipo_operacion || ' / prioridad ' || prioridad from leads where id=$leadWa")) }
      else { Falla 'El lead de WhatsApp no se clasificó en 4 minutos' }
      if (-not $ConservarPrueba) {
        Sql "delete from leads where id=$leadWa; delete from customers where telefono like '%$($telWa.Substring(3))'" | Out-Null
      }
    } elseif ($sinIA) {
      Falla ("WF-WA: $nombreIA no respondió en el mensaje $turnos. El bot avisó al cliente y " +
        "reintenta solo; a la tercera falla crea el lead para revisión manual. $pistaIA")
    } else {
      $hist = Sql "select historial::text from wa_sessions where telefono='$telWa'"
      Falla "WF-WA: después de $turnos mensajes no se creó el lead. Conversación: $hist"
    }
    Sql "delete from wa_sessions where telefono='$telWa'; delete from wa_mensajes where telefono='$telWa'" | Out-Null

    # 7.7b Mensajes seguidos: tres mensajes en ráfaga (uno repetido por Twilio) -> una sola respuesta
    $telR = '549261' + (Get-Random -Minimum 1000000 -Maximum 9999999)
    $rafaga = @(@('SMrafaga1', 'Hola'), @('SMrafaga2', 'quería consultar por un depto'), @('SMrafaga2', 'quería consultar por un depto'), @('SMrafaga3', 'para alquilar en Maipú'))
    foreach ($m in $rafaga) {
      $campos = @{ From = "whatsapp:+$telR"; To = 'whatsapp:+14155238886'; Body = $m[1]; ProfileName = 'Rafaga'
        MessageSid = "$($m[0])$telR"; NumMedia = '0' }
      if ($twilioOk) { $campos.AccountSid = $envVars['TWILIO_ACCOUNT_SID'] }
      $null = HttpForm '/webhook/leads/whatsapp' $campos $token
    }
    $respondio = Esperar { $h = Sql "select coalesce(jsonb_array_length(historial),0) from wa_sessions where telefono='$telR'"; $h -and [int]$h -ge 2 } 120
    Start-Sleep -Seconds 8   # margen por si hubiera una segunda respuesta (no debería)
    $hist = Sql "select coalesce(jsonb_array_length(historial),0) from wa_sessions where telefono='$telR'"
    $msjs = Sql "select count(*) || '|' || count(*) filter (where procesado_at is not null) from wa_mensajes where telefono='$telR'"
    if ($respondio -and $hist -eq '2' -and $msjs -eq '3|3') { Ok 'WF-WA: 3 mensajes seguidos (y uno repetido por Twilio) -> una sola respuesta del bot' }
    else { Falla "WF-WA ráfaga: historial con $hist entradas (esperado 2: cliente + bot), mensajes guardados|atendidos = $msjs (esperado 3|3)" }
    Sql "delete from wa_sessions where telefono='$telR'; delete from wa_mensajes where telefono='$telR'" | Out-Null
  } else { Aviso 'Prueba de WhatsApp omitida (sin Twilio ni WA_SIMULACION=true)' }

  # 7.8 Errores registrados durante la prueba
  $errores = Sql "select workflow_name || ' / ' || node_name || ': ' || left(error_message, 120) from workflow_errors where created_at >= timestamptz '$inicio+00' order by id"
  if ($errores) {
    foreach ($e in $errores -split "`n") {
      if ($e -match 'Discord' -and -not $envVars['DISCORD_WEBHOOK_URL']) { Aviso "workflow_errors: $e (esperado sin DISCORD_WEBHOOK_URL)" } else { Falla "workflow_errors: $e" }
    }
  } else { Ok 'Sin errores en workflow_errors durante la prueba' }

  # 7.9 Limpieza
  if ($leadId -and -not $ConservarPrueba) {
    EsperarEjecuciones
    Sql "delete from notificaciones where lead_id in (select id from leads where telefono_cliente='$tel'); delete from leads where telefono_cliente='$tel'; delete from customers where telefono='$tel'" | Out-Null
    Sql "delete from agentes where email='agente.$tel@example.com'" | Out-Null
    Ok 'Lead y agente de prueba borrados (usar -ConservarPrueba para dejarlos)'
  }
}

# ---------------------------------------------------------------- Resumen
Write-Host ''
Write-Host '================ RESUMEN ================' -ForegroundColor Cyan
$script:Resultados | Format-Table -AutoSize -Wrap | Out-String | Write-Host
Write-Host ("OK: {0}   Avisos: {1}   Fallas: {2}" -f ($script:Resultados | Where-Object Estado -eq 'OK').Count, $script:Avisos, $script:Fallas)
Write-Host "Panel de n8n: $N8N   |   Entorno: experimento/entorno.txt"
if ($script:Fallas -gt 0) { exit 1 } else { exit 0 }
