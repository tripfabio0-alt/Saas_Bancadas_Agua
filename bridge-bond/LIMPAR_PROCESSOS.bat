@echo off
echo ==============================================
echo Encerrando processos travados (Python / Chrome)
echo ==============================================
taskkill /F /IM python.exe /T 2>NUL
taskkill /F /IM chromedriver.exe /T 2>NUL
echo.
echo Processos encerrados com sucesso!
echo Por favor, feche a tela preta do servidor (RODAR_LOCAL)
echo e abra ela novamente para reiniciar o sistema.
pause
