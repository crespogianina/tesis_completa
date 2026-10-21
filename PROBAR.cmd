@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
if not exist .env (
  copy .env.example .env >nul
  echo.
  echo Se creo tesis\.env. Abrilo con el Bloc de notas, completa GEMINI_API_KEY, guardalo y volve a ejecutar este archivo.
  echo.
  notepad .env
  pause
  exit /b 1
)
if not exist experimento mkdir experimento
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Transcript -Path .\experimento\prueba.log -Force | Out-Null; & .\scripts\levantar.ps1 -SoloPrueba; $c = $LASTEXITCODE; Stop-Transcript | Out-Null; exit $c"
echo.
echo Prueba sin reset (mantiene Gmail autorizado). Copia todo lo de arriba (o al menos el RESUMEN) y pegaselo a Claude.
pause
