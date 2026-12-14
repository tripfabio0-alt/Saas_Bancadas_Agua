@echo off
chcp 65001 >nul
color 0B
cd /d "%~dp0"

echo ========================================================
echo      COMPILANDO TELA - SAAS BANCADAS AGUA (LOCAL)
echo ========================================================
echo.
echo Compilando as modificacoes no React...
echo.

call npm run build

echo.
echo ========================================================
if %ERRORLEVEL% equ 0 (
    echo [OK] SUCESSO! A tela foi atualizada.
    echo Va no navegador e aperte F5 no http://localhost:3002.
) else (
    color 0C
    echo [ERRO] Falha ao compilar.
)
echo ========================================================
echo.
pause
