@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
if not exist .env (
  copy .env.example .env >nul
  echo Se creo tesis\.env. Completa los datos, guardalo y volve a ejecutar INICIAR.cmd.
  notepad .env
  pause
  exit /b 1
)
if not exist experimento mkdir experimento
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Transcript -Path .\experimento\iniciar.log -Force | Out-Null; & .\scripts\iniciar.ps1; Stop-Transcript | Out-Null"
echo.
echo Podes cerrar esta ventana: el sistema sigue funcionando.
pause
