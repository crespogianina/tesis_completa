# Renderiza los diagramas Mermaid (*.mmd) a SVG y PNG para insertarlos en la tesis.
# Usa mermaid-cli con el Chrome o Edge instalado (no descarga Chromium).
# Uso:  powershell -ExecutionPolicy Bypass -File .\docs\diagramas\render.ps1
#       (desde tesis/; requiere Node.js. La primera vez npx descarga mermaid-cli.)
$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
$navegador = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $navegador) { throw 'No se encontro Chrome ni Edge.' }

$config = Join-Path $env:TEMP 'mermaid-puppeteer.json'
# Sin BOM: Set-Content -Encoding utf8 de PowerShell 5.1 lo agrega y mermaid-cli no lo acepta
[IO.File]::WriteAllText($config, (@{ executablePath = $navegador; args = @('--no-sandbox') } | ConvertTo-Json))
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'

Get-ChildItem $dir -Filter *.mmd | ForEach-Object {
  foreach ($ext in 'svg', 'png') {
    $salida = Join-Path $dir ($_.BaseName + '.' + $ext)
    # PNG a escala 3 para que se lea bien impreso; fondo blanco para Word
    $extra = if ($ext -eq 'png') { @('-s', '3') } else { @() }
    npx -y '@mermaid-js/mermaid-cli@11.4.2' -i $_.FullName -o $salida -p $config -b white -t neutral @extra
    if ($LASTEXITCODE -ne 0) { throw "Fallo el renderizado de $($_.Name)" }
  }
  Write-Host "OK  $($_.BaseName)"
}
