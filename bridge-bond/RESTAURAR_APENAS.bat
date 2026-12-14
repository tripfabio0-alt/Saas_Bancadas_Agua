@echo off
color 0A
echo ========================================================
echo        PASSO FINAL: INJETAR OS DADOS NO BANCO NOVO
echo ========================================================
echo.
python restore_data.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERRO] Falha ao restaurar dados! O arquivo database.sqlite ainda esta bloqueado.
    pause
    exit /b
)
echo.
pause
