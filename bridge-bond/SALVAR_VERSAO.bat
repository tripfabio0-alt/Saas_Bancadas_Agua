@echo off
color 0B
echo ========================================================
echo         SALVANDO NOVA VERSAO DO SISTEMA
echo ========================================================
echo.
echo Registrando todas as melhorias feitas hoje:
echo - Resolucao da quantidade padrao de medidores por pallet
echo - Resolucao da data automatica de importacao na OP
echo - Barra de rolagem no grafico do Dashboard
echo - Ordenacao alfabetica do menu e das bancadas
echo - Ocultacao da legenda de origem na tela de Ensaios
echo.
cd /d "%~dp0"
git add .
git commit -m "Melhorias: Ordenacao do menu lateral, robustez na distribuicao de pallets/OP e ajustes UI/Dashboard"
git push
echo.
echo ========================================================
echo         VERSAO SALVA E ENVIADA COM SUCESSO!
echo ========================================================
pause
