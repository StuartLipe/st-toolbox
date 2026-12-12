@echo off
title STUR Toolbox - Launcher
echo.
echo  ======================================
echo    STUR Toolbox - baixando e abrindo
echo  ======================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/StuartLipe/st-toolbox/main/get.ps1 | iex"
if errorlevel 1 (
  echo.
  echo  Falhou ao baixar pelo GitHub.
  echo  Se voce ja tem o STUR-Toolbox.exe nesta pasta, abrindo local...
  if exist "%~dp0STUR-Toolbox.exe" start "" "%~dp0STUR-Toolbox.exe"
)
pause
