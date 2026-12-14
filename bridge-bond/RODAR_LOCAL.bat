@echo off
chcp 65001 >nul
color 0A
echo ========================================================
echo    INICIANDO SAAS BANCADAS AGUA - MODO LOCAL (3002)
echo ========================================================
echo.
echo Este ambiente roda 100%% localmente na porta 3002.
echo Nao interfere no SAAS de Gas (porta 3001).
echo.

cd /d "%~dp0"
set PORT=3002
node --max-old-space-size=8192 server.js
pause
