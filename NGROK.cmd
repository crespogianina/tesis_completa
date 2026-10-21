@echo off
chcp 65001 >nul
cd /d "%~dp0tesis"
title MarketFlow - Tunel de ngrok para WhatsApp
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\ngrok.ps1
pause
