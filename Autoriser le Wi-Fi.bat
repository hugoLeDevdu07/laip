@echo off
rem Demande les droits administrateur, puis autorise LAIP dans le pare-feu Windows.
set "LAIP_PS1=%~dp0outils\pare-feu.ps1"
powershell -NoProfile -Command "Start-Process powershell -Verb RunAs -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File \"' + $env:LAIP_PS1 + '\"')"
