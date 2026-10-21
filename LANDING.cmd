@echo off
chcp 65001 >nul
cd /d "%~dp0lead-flow-pro"
title MarketFlow - Landing con formulario
if exist node_modules\.bin\vite.cmd goto dev
echo Instalando dependencias (solo la primera vez, puede tardar unos minutos)...
call npm ci --no-audit --no-fund
if errorlevel 1 goto fallo
:dev
echo.
echo ================================================================
echo   Landing con formulario: abri http://localhost:8081 en el navegador
echo   No cierres esta ventana mientras lo uses.
echo ================================================================
echo.
call npm run dev -- --port 8081 --strictPort
pause
exit /b 0
:fallo
echo.
echo No se pudieron instalar las dependencias. Verifica que Node.js este instalado (https://nodejs.org, version LTS) y que haya internet.
pause
exit /b 1
