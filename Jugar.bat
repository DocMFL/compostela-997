@echo off
chcp 65001 >nul
title Compostela 997
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Hace falta Node.js para jugar. Instalalo desde https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules call npm install
echo Abriendo el juego en el navegador. No cierres esta ventana mientras juegas.
call npm start
pause
