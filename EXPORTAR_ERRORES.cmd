@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\exportar_errores.ps1
