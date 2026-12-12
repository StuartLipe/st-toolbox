@echo off
cd /d "%~dp0"
set ELECTRON=C:\Users\Administrator\Documents\st\codigo-fonte\node_modules\electron\dist\electron.exe
if exist "%ELECTRON%" (
  start "" "%ELECTRON%" "%~dp0electron\main.cjs"
) else (
  echo Electron nao encontrado. Rode: npm.cmd install
  pause
)
