@echo off
color 0B
echo ========================================================
echo        CRIANDO RELATORIOS DE INPECAO NQA...
echo ========================================================
echo.
python add_export_routes.py
python patch_inspecao_ui.py
echo.
pause
