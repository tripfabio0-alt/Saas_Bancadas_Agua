@echo off
color 0E
echo ========================================================
echo        CORRIGINDO BANCO DE DADOS COPIADO
echo ========================================================
echo.
echo Limpando arquivos temporarios do banco anterior...
if exist "database.sqlite-wal" del /F /Q "database.sqlite-wal"
if exist "database.sqlite-shm" del /F /Q "database.sqlite-shm"
echo.
echo [OK] Arquivos temporarios apagados!
echo.
echo O banco de dados agora pode ser iniciado normalmente.
echo Pode fechar esta janela e abrir o RODAR_LOCAL.bat
echo ========================================================
pause
