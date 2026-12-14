@echo off
color 0E
echo ========================================================
echo        PROTOCOLO DE EMERGENCIA: RECUPERACAO PROFUNDA
echo ========================================================
echo.
echo Iniciando leitura profunda para resgatar a conferencia de pallets...
python hard_recover.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERRO] O Python falhou na execucao.
    pause
    exit /b
)

echo.
echo ========================================================
echo DUMP CONCLUIDO! O banco foi reconstruido com sucesso.
echo Copiando o banco salvo para o lugar do banco principal...
echo ========================================================
echo.
copy /Y database_recuperado.sqlite database.sqlite
echo.
echo Feito! Agora voce pode abrir o RODAR_LOCAL.bat
pause
