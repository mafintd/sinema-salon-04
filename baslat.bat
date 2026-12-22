@echo off
title KADIFE SINEMA - SALON 04
echo.
echo  =============================================
echo     KADIFE SINEMA - SALON 04 Baslatiliyor...
echo  =============================================
echo.
echo  Tarayicida aciliyor: http://localhost:8080
echo  Kapatmak icin bu pencereyi kapatabilirsin.
echo.
start "" http://localhost:8080
python -m http.server 8080 --directory "%~dp0"
pause
