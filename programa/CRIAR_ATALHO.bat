@echo off
title GadoControl
set "GC_PASTA=%~dp0"
if exist "%GC_PASTA%GadoControl.exe" goto atalho
echo.
echo  Falta um passo: extrair a pasta.
echo.
echo  1. Feche esta janela.
echo  2. Clique no GadoControl.zip com o botao direito.
echo  3. Escolha Extrair Tudo.
echo  4. Abra a pasta nova e clique no CRIAR_ATALHO.
echo.
if /i not "%~1"=="teste" pause
exit /b 1

:atalho
echo.
echo  Criando o atalho na Area de Trabalho...
powershell -NoProfile -Command "$p=$env:GC_PASTA; $s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\GadoControl.lnk'); $s.TargetPath=$p+'GadoControl.exe'; $s.WorkingDirectory=$p; $s.IconLocation=$p+'GadoControl.exe,0'; $s.Save()"
if errorlevel 1 echo  O Windows nao deixou criar o atalho. Da proxima vez, abra esta pasta e clique em GadoControl.exe.
if /i "%~1"=="teste" exit /b 0
echo.
echo  Abrindo o GadoControl...
start "" "%GC_PASTA%GadoControl.exe"
timeout /t 3 >nul
