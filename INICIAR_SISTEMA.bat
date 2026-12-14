@echo off
chcp 65001 >nul
color 0B
cd /d "%~dp0"
echo ========================================================
echo      INICIANDO SAAS BANCADAS AGUA (LOCAL - PORTA 3002)
echo ========================================================
echo.
echo [1/3] Atualizando o Visual do Sistema (Frontend)...
cd bridge-bond
call npm run build
if %ERRORLEVEL% neq 0 (
    color 0C
    echo [ERRO] Falha ao compilar o Frontend.
    pause
    exit /b %ERRORLEVEL%
)
cd ..
echo.

echo [2/3] Iniciando o Servidor Node.js (SAAS Agua - Porta 3002)...
start "Servidor SaaS Agua (3002)" cmd /k "cd /d %~dp0bridge-bond && color 0A && set PORT=3002 && node --max-old-space-size=8192 server.js"

timeout /t 3 /nobreak >nul

echo [3/3] Abrindo o navegador em http://localhost:3002 ...
start msedge http://localhost:3002

echo.
echo ========================================================
echo Tudo pronto! Deixe a janela verde aberta ou minimizada.
echo ========================================================
exit
