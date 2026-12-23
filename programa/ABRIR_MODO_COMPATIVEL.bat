@echo off
title GadoControl (Modo Compativel)
echo.
echo  Abrindo o GadoControl em modo compativel (video por software).
echo  Use este atalho se o programa nao abrir da forma normal.
echo.
start "" "%~dp0GadoControl.exe" --disable-gpu --disable-gpu-compositing --no-sandbox
