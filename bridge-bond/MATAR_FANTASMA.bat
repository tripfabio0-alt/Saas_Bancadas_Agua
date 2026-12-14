@echo off
color 0C
echo ========================================================
echo        ELIMINANDO PROCESSOS FANTASMAS DO NODE.JS
echo ========================================================
echo.
echo Matando todos os processos travados do Node.js e Python...
taskkill /F /IM node.exe
taskkill /F /IM python.exe
taskkill /F /IM py.exe
echo.
echo Pronto! O Node.js soltou o arquivo.
echo Agora voce pode apagar o database.sqlite e rodar o RESTAURAR_APENAS.bat!
echo.
pause
