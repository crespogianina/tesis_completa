@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
echo Apagando PostgreSQL, n8n y el modelo local - los datos se conservan...
docker compose --profile llm-local stop
echo Cerrando el panel, la landing y ngrok...
taskkill /fi "WINDOWTITLE eq MarketFlow - Panel*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq MarketFlow - Landing*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq MarketFlow - ngrok*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq MarketFlow - Tunel*" /t /f >nul 2>&1
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'marketflow-admin-hub|lead-flow-pro' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
echo.
echo Listo. Para volver a encenderlo: INICIAR.cmd
timeout /t 5 >nul
