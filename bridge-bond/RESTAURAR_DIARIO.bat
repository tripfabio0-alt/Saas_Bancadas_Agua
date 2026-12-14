@echo off
color 0E
cd /d "%~dp0"

echo ========================================================
echo        RESTAURAR BACKUP DIARIO - SAAS LABORATORIO
echo ========================================================
echo.
python restaurar_backup_menu.py
echo.
pause
