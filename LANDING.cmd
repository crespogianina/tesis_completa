@echo off
chcp 65001 >nul
cd /d "%~dp0lead-flow-pro"
title MarketFlow - Landing con formulario
rem Reinstala las dependencias si faltan o si cambió package-lock.json (por ejemplo, después de actualizar).
if not exist node_modules\.bin\vite.cmd goto instalar
if not exist node_modules\.mf_lock goto instalar
fc /b package-lock.json node_modules\.mf_lock >nul 2>&1
if errorlevel 1 goto instalar
goto dev
:instalar
echo Instalando dependencias, puede tardar unos minutos...
call npm ci --no-audit --no-fund
if errorlevel 1 goto fallo
copy /Y package-lock.json node_modules\.mf_lock >nul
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
