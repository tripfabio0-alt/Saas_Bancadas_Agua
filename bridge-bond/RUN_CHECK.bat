@echo off
cd /d "%~dp0"
node check_op_schema.js > schema_out.txt
