@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\simular_whatsapp.ps1
pause
