@echo off
color 0B
echo ========================================================
echo         ATUALIZANDO O VISUAL DO SISTEMA (FRONTEND)
echo ========================================================
echo.
echo Compilando as ultimas alteracoes de tela...
echo Aguarde, isso pode levar alguns segundos...
echo.
cd /d "%~dp0"
call npm run build
echo.
echo ========================================================
echo         ATUALIZACAO CONCLUIDA COM SUCESSO!
echo ========================================================
echo Pode fechar esta janela e abrir o RODAR_LOCAL.bat normalmente.
pause
