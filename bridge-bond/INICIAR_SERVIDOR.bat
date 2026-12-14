@echo off
chcp 65001 >nul
color 0A
cd /d "%~dp0"

echo ========================================================================
echo   SAAS LABORATORIO DE AGUA - SERVIDOR NODE (PORTA 3002)
echo ========================================================================
echo.
echo   Pasta do Aplicativo: %cd%
echo   Porta de Acesso    : http://localhost:3002
echo.

if not exist "node_modules" (
    echo [1/2] Primeira execucao detectada: instalando dependencias Node...
    call npm install --omit=dev
    if %ERRORLEVEL% neq 0 (
        color 0C
        echo [ERRO] Falha ao instalar node_modules.
        pause
        exit /b %ERRORLEVEL%
    )
)

echo [2/2] Iniciando servidor Node.js na porta 3002...
set PORT=3002
node --max-old-space-size=8192 server.js
pause
