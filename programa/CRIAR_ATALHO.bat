@echo off
title Criar atalho do GadoControl
echo. & echo  Criando atalho... & echo.
set "GC_PASTA=%~dp0"
powershell -NoProfile -Command "$p=$env:GC_PASTA; $s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\GadoControl.lnk'); $s.TargetPath=$p+'GadoControl.exe'; $s.WorkingDirectory=$p; $s.IconLocation=$p+'GadoControl.exe,0'; $s.Save()"
echo  Pronto! & echo. & pause
