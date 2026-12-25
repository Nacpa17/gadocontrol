; Instalador do GadoControl (7.3): um arquivo, dois cliques. Instala só para a pessoa que está usando o Windows (não pede senha de administrador),
; põe o atalho na Área de Trabalho e abre. Rodar de novo troca a versão. Os dados da fazenda ficam em outra pasta (%APPDATA%\gadocontrol) e nunca são mexidos aqui.
;   makensis -DVERSAO=7.3.0 -DPASTA=<pasta GadoControl montada> -DICONE=<icon.ico> -DSAIDA=<Instalar GadoControl.exe> instalador.nsi
Unicode true
ManifestDPIAware true
ManifestSupportedOS all
SetCompressor /SOLID lzma
SetCompressorDictSize 64
RequestExecutionLevel user
!include "LogicLib.nsh"
!include "WinVer.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"

Name "GadoControl"
Caption "GadoControl ${VERSAO}"
OutFile "${SAIDA}"
Icon "${ICONE}"
UninstallIcon "${ICONE}"
InstallDir "$LOCALAPPDATA\Programs\GadoControl"
!define COMPATIVEL "--disable-gpu --disable-gpu-compositing --no-sandbox"   ; o mesmo do ABRIR_MODO_COMPATIVEL.bat
BrandingText " "
XPStyle on
AllowSkipFiles off
CRCCheck on
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true

LoadLanguageFile "${NSISDIR}\Contrib\Language files\PortugueseBR.nlf"
VIProductVersion "${VERSAO}.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "GadoControl"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador do GadoControl"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "CompanyName" "GadoControl"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "LegalCopyright" "GadoControl"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "${VERSAO}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductVersion" "${VERSAO}"
!define REMOVER "Software\Microsoft\Windows\CurrentVersion\Uninstall\GadoControl"

Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
UninstallText "O programa sai deste computador. Os dados da fazenda continuam aqui: se você instalar de novo, eles voltam."

; O programa está aberto? Fecha como quem clica no X, e espera ele gravar. Se não fechar, pede para a pessoa.
!macro FECHAR un
Function ${un}FecharPrograma
  StrCpy $R1 0
  ${Do}
    nsExec::ExecToStack `cmd /c tasklist /FI "IMAGENAME eq GadoControl.exe" /NH | find /I "GadoControl.exe"`
    Pop $R0
    Pop $R2
    ${If} $R0 != 0
      ${ExitDo}
    ${EndIf}
    ${If} $R1 = 0
      DetailPrint "Fechando o GadoControl..."
      nsExec::Exec `taskkill /IM GadoControl.exe`
      Pop $R0
    ${EndIf}
    Sleep 500
    IntOp $R1 $R1 + 1
    ${If} $R1 > 30
      ${If} ${Silent}
        nsExec::Exec `taskkill /F /IM GadoControl.exe`
        Pop $R0
        Sleep 1000
        ${ExitDo}
      ${EndIf}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "O GadoControl está aberto. Feche o programa e clique em Repetir." IDRETRY +2
      Abort
      StrCpy $R1 0
    ${EndIf}
  ${Loop}
  Sleep 400
FunctionEnd
!macroend
!insertmacro FECHAR ""
!insertmacro FECHAR "un."

Function .onInit
  System::Call 'kernel32::CreateMutexW(p 0, i 1, w "InstalarGadoControl") p .r1 ?e'
  Pop $R0
  ${If} $R0 <> 0
    Abort   ; já há um instalador aberto (dois cliques a mais)
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "O GadoControl precisa do Windows 10 ou mais novo.$\n$\nNeste computador, use pelo celular: nacpa17.github.io/gadocontrol" /SD IDOK
    Abort
  ${EndIf}
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "O GadoControl precisa do Windows de 64 bits.$\n$\nUse pelo celular: nacpa17.github.io/gadocontrol" /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section
  SetShellVarContext current
  Call FecharPrograma
  DetailPrint "Instalando o GadoControl ${VERSAO}..."
  SetOutPath "$INSTDIR"
  ${If} ${FileExists} "$INSTDIR\GadoControl.exe"   ; troca de versão: sai o que era do programa
    RMDir /r "$INSTDIR\resources"
    RMDir /r "$INSTDIR\locales"
    Delete "$INSTDIR\*.*"
  ${EndIf}
  File /r /x "*.bat" /x "locales" "${PASTA}/*.*"
  SetOutPath "$INSTDIR\locales"   ; o motor traz 55 línguas (47 MB). Aqui bastam o português e o inglês, que ele exige
  File "${PASTA}/locales/pt-BR.pak"
  File "${PASTA}/locales/en-US.pak"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"

  CreateShortCut "$DESKTOP\GadoControl.lnk" "$INSTDIR\GadoControl.exe" "" "$INSTDIR\GadoControl.exe" 0 SW_SHOWNORMAL "" "Gestão de gado"
  CreateDirectory "$SMPROGRAMS\GadoControl"
  CreateShortCut "$SMPROGRAMS\GadoControl\GadoControl.lnk" "$INSTDIR\GadoControl.exe" "" "$INSTDIR\GadoControl.exe" 0
  CreateShortCut "$SMPROGRAMS\GadoControl\GadoControl (a tela ficou preta).lnk" "$INSTDIR\GadoControl.exe" "${COMPATIVEL}" "$INSTDIR\GadoControl.exe" 0
  CreateShortCut "$SMPROGRAMS\GadoControl\Comece aqui.lnk" "$INSTDIR\COMECE_AQUI.pdf"
  CreateShortCut "$SMPROGRAMS\GadoControl\Manual do telefone.lnk" "$INSTDIR\MANUAL_DO_TELEFONE.pdf"
  CreateShortCut "$SMPROGRAMS\GadoControl\Desinstalar.lnk" "$INSTDIR\Desinstalar.exe"

  WriteRegStr HKCU "${REMOVER}" "DisplayName" "GadoControl"
  WriteRegStr HKCU "${REMOVER}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${REMOVER}" "Publisher" "GadoControl"
  WriteRegStr HKCU "${REMOVER}" "DisplayIcon" "$INSTDIR\GadoControl.exe"
  WriteRegStr HKCU "${REMOVER}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REMOVER}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKCU "${REMOVER}" "QuietUninstallString" '"$INSTDIR\Desinstalar.exe" /S'
  WriteRegStr HKCU "${REMOVER}" "URLInfoAbout" "https://nacpa17.github.io/gadocontrol/"
  WriteRegDWORD HKCU "${REMOVER}" "NoModify" 1
  WriteRegDWORD HKCU "${REMOVER}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${REMOVER}" "EstimatedSize" "$0"
SectionEnd

Function .onInstSuccess
  ${IfNot} ${Silent}
    SetOutPath "$INSTDIR"
    ClearErrors
    Exec '"$INSTDIR\GadoControl.exe"'
    ${If} ${Errors}   ; instalou, mas alguma proteção não deixou abrir: a pessoa precisa saber o que fazer
      MessageBox MB_OK|MB_ICONEXCLAMATION "O programa foi instalado, mas o Windows não deixou abrir.$\n$\nTente pelo atalho GadoControl, na Área de Trabalho. Se não abrir, chame @gadocontrol no Instagram: a gente resolve com você."
    ${EndIf}
  ${EndIf}
FunctionEnd

Function .onInstFailed
  MessageBox MB_OK|MB_ICONEXCLAMATION "Não deu para instalar neste computador.$\n$\nFeche outros programas e tente de novo. Se continuar, chame @gadocontrol no Instagram: a gente resolve com você." /SD IDOK
FunctionEnd

Section "Uninstall"
  SetShellVarContext current
  Call un.FecharPrograma
  Delete "$DESKTOP\GadoControl.lnk"
  RMDir /r "$SMPROGRAMS\GadoControl"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.*"
  SetOutPath "$TEMP"
  RMDir "$INSTDIR"
  RMDir /r "$APPDATA\gadocontrol\versoes"   ; só as versões baixadas do programa. O rebanho, as fotos e os backups ficam.
  DeleteRegKey HKCU "${REMOVER}"
SectionEnd
