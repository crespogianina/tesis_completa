@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
if not exist .env (
  echo Falta tesis\.env: corre primero INICIAR.cmd.
  pause
  exit /b 1
)
echo.
echo ESCENARIO B del experimento: 3 corridas de los 100 casos (unos 20-30 minutos cada una).
echo Cada corrida vacia los leads antes de empezar (no toca agentes, propiedades, n8n ni Gmail).
echo Si se corta, volve a ejecutar este archivo: sigue desde donde quedo.
echo.
if not exist experimento mkdir experimento
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Transcript -Path .\experimento\escenario_b.log -Append | Out-Null; & .\scripts\escenario_b_completo.ps1; $c = $LASTEXITCODE; Stop-Transcript | Out-Null; exit $c"
echo.
pause
