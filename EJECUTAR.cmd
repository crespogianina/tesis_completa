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
echo.
echo ATENCION: EJECUTAR.cmd BORRA TODA LA BASE - leads, agentes, historial - y la autorizacion de Gmail,
echo levanta el sistema de cero y corre la prueba automatica.
echo Para usar el sistema sin borrar nada, usa INICIAR.cmd.
echo.
set /p CONFIRMA=Escribi BORRAR para continuar, cualquier otra cosa cancela: 
if /i not "%CONFIRMA%"=="BORRAR" goto cancelado
if not exist experimento mkdir experimento
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Transcript -Path .\experimento\levantar.log -Force | Out-Null; & .\scripts\levantar.ps1 -Reset; $c = $LASTEXITCODE; Stop-Transcript | Out-Null; exit $c"
echo.
echo Copia todo lo de arriba, o al menos el RESUMEN, y pegaselo a Claude.
pause
exit /b 0
:cancelado
echo Cancelado. No se borro nada.
pause
