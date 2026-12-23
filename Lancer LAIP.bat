@echo off
title LAIP - Local AI Platform
cd /d "%~dp0"
set "PARTY_DONNEES=%LOCALAPPDATA%\LAIP"
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
if exist "%~dp0node_modules\qrcode" goto lancer
where npm >nul 2>nul
if errorlevel 1 (
  echo Installe Node.js 22.13 ou plus depuis https://nodejs.org puis relance.
  pause
  exit /b 1
)
call npm install --omit=dev
:lancer
"%NODE%" --disable-warning=ExperimentalWarning "%~dp0server.js" --ouvrir
echo.
echo LAIP s'est arrete.
pause
