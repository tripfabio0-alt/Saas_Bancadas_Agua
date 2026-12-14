@echo off
color 0A
echo ========================================================
echo        CIRURGIA AVANCADA DE SALVAMENTO DE DADOS
echo ========================================================
echo.
echo Passo 1: Extraindo os dados do banco corrompido...
python dump_data.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERRO] Falha ao extrair dados. O banco esta severamente corrompido!
    pause
    exit /b
)

echo.
echo Passo 2: Recriando o banco de dados limpo e restaurando os dados...
python restore_data.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERRO] Falha ao restaurar dados!
    pause
    exit /b
)

echo.
echo ========================================================
echo CIRURGIA CONCLUIDA COM SUCESSO! SEUS DADOS ESTAO A SALVO!
echo ========================================================
echo.
pause
