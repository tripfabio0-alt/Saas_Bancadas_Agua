@echo off
chcp 65001 >nul
color 0A
cd /d "%~dp0"

echo ========================================================================
echo   REGISTRAR E INICIAR SAAS AGUA NO PM2 (PORTA 3002)
echo ========================================================================
echo   Pasta atual: %cd%
echo.

if not exist "server.js" (
    color 0C
    echo [ERRO] server.js nao encontrado nesta pasta!
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] Instalando dependencias Node...
    call npm install --omit=dev
)

echo [2/3] Registrando e iniciando 'saas-bancadas-agua' no PM2...
set PORT=3002
call pm2 delete saas-bancadas-agua >nul 2>&1
call pm2 start server.js --name saas-bancadas-agua --node-args="--max-old-space-size=8192"
call pm2 save

echo.
echo [3/3] Status atual no PM2:
call pm2 list
echo.
echo Acesse pelo navegador: http://localhost:3002
pause
