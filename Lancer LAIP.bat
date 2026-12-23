@echo off
title LAIP - Local AI Platform
cd /d "%~dp0"
set "PARTY_DONNEES=%LOCALAPPDATA%\LAIP"
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
if exist "%~dp0node_modules\qrcode" goto lancer
where npm >nul 2>nul
if errorlevel 1 (
  echo Ce dossier contient le code de LAIP, sans son moteur.
  echo Pour jouer, telecharge l'application : https://github.com/hugoLeDevdu07/laip/releases/latest
  echo Pour lancer le code, installe Node.js 22.13 ou plus depuis https://nodejs.org puis relance.
  pause
  exit /b 1
)
call npm install --omit=dev
:lancer
"%NODE%" --disable-warning=ExperimentalWarning "%~dp0lanceur.js"
echo.
echo Tu peux fermer cette fenetre.
pause
