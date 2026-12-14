@echo off
color 4F
echo ========================================================
echo        LIMPANDO O MONSTRO DO BANCO DE DADOS...
echo ========================================================
echo.
echo Por favor, certifique-se de que a tela RODAR_LOCAL.bat 
echo esta FECHADA antes de continuar!
echo.
pause
echo.
echo Executando limpeza profunda. ISSO PODE DEMORAR ALGUNS MINUTOS!
echo Nao feche essa tela ate aparecer "Limpeza concluida".
echo.
cd /d "%~dp0"
node limpar_monstro.cjs
echo.
pause
