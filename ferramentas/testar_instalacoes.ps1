# O instalador nas situações de cliente que mais dão problema: pessoa sem senha de administrador, nome de usuário com espaço e acento,
# Área de Trabalho dentro do OneDrive, dois cliques sem extrair o ZIP, instalação que parou no meio e o antivírus do Windows conferindo os arquivos.
# Roda em três Windows: o 2022 (mesma família do 10), o 2025 (mesma família do 11) e o 11 de verdade.
# uso: testar_instalacoes.ps1 -Zip <Instalar_GadoControl.zip> -Conferir <conferir.sha256> -Fotos <pasta>
param([Parameter(Mandatory)][string]$Zip, [Parameter(Mandatory)][string]$Conferir, [Parameter(Mandatory)][string]$Fotos)
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$script:certos = 0; $script:errados = 0; New-Item -ItemType Directory -Force $Fotos | Out-Null; $Fotos = (Resolve-Path $Fotos).Path; $Zip = (Resolve-Path $Zip).Path
function Ok($c, $t) { if ($c) { $script:certos++; Write-Host "  OK    | $t" } else { $script:errados++; Write-Host "  FALHA | $t" } }
function Diz($t) { Write-Host "        $t" }
function Foto($n) { try { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save((Join-Path $Fotos "$n.png")); $g.Dispose(); $i.Dispose() } catch { Diz "sem foto: $($_.Exception.Message)" } }
function Espera($bloco, $s = 60) { for ($i = 0; $i -lt $s * 2; $i++) { if (& $bloco) { return $true }; Start-Sleep -Milliseconds 500 }; return $false }
function Aberto($pasta) { Get-Process GadoControl -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and (-not $pasta -or $_.Path -like "$pasta*") } | Select-Object -First 1 }
function Parar { $j = Aberto; if ($j) { [void]$j.CloseMainWindow(); Start-Sleep 4 }; Get-Process GadoControl -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
function Atalho($f) { (New-Object -ComObject WScript.Shell).CreateShortcut($f).TargetPath }
function Inteiro($casa) { $ruim = @(); $n = 0; foreach ($l in Get-Content $Conferir) { $h, $f = $l -split '\s+', 2; if ($f -like '*.bat' -or ($f -like 'locales/*' -and $f -notmatch 'locales/(pt-BR|en-US)\.pak')) { continue }; $n++; $q = Join-Path $casa ($f -replace '/', '\'); if (-not (Test-Path -LiteralPath $q) -or (Get-FileHash -LiteralPath $q -Algorithm SHA256).Hash -ne $h) { $ruim += $f } }; if ($ruim) { Diz "faltou ou veio diferente: $($ruim -join ', ')" }; return ($n -gt 15 -and -not $ruim) }

$so = Get-CimInstance Win32_OperatingSystem; Write-Host "$($so.Caption), versão $($so.Version), $($so.OSArchitecture)"; $Casa = Join-Path $env:LOCALAPPDATA 'Programs\GadoControl'

Write-Host '- baixar e extrair como o cliente'
$baixados = Join-Path $env:USERPROFILE 'Downloads'; New-Item -ItemType Directory -Force $baixados | Out-Null; $z = Join-Path $baixados 'Instalar_GadoControl.zip'; Copy-Item $Zip $z -Force
Set-Content -LiteralPath $z -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3`r`nHostUrl=https://github.com/"   # a marca que o navegador põe em arquivo da internet
$pasta = Join-Path $baixados 'Instalar_GadoControl'; New-Item -ItemType Directory -Force $pasta | Out-Null; $exe = Join-Path $pasta 'Instalar GadoControl.exe'
$casca = New-Object -ComObject Shell.Application; $casca.NameSpace($pasta).CopyHere($casca.NameSpace($z).Items(), 0x14)
if (-not (Espera { (Test-Path $exe) -and (Get-Item $exe).Length -gt 50MB } 60)) { Diz 'o Explorador não extraiu sozinho aqui: extraio de outro jeito'; Expand-Archive $z -DestinationPath $pasta -Force; Set-Content -LiteralPath $exe -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3" }
Start-Sleep 2; Ok ((Get-Item $exe).Length -gt 50MB) "o arquivo sai inteiro do ZIP, com $([math]::Round((Get-Item $exe).Length / 1MB)) MB"
Diz "assinatura: $((Get-AuthenticodeSignature $exe).Status); marca da internet no arquivo extraído: $([bool](Get-Item $exe -Stream Zone.Identifier -ErrorAction SilentlyContinue))"

Write-Host '- o antivírus do Windows'
$mp = Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe", "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
if (-not $mp) { Diz 'este Windows de teste não tem o Defender' } else {
  & $mp.FullName -SignatureUpdate 2>&1 | Select-Object -Last 1 | ForEach-Object { Diz "lista de vírus: $_" }
  $r = (& $mp.FullName -Scan -ScanType 3 -File $pasta -DisableRemediation 2>&1 | Out-String).Trim(); $c = $LASTEXITCODE; Diz ($r -replace '\s+', ' ')
  if ($r -match 'found no threats') { Ok $true 'o antivírus não acha nada no instalador' } elseif ($r -match 'Threat') { Ok $false 'o antivírus acusou alguma coisa' } else { Diz "não deu para conferir aqui (saída $c)" } }

Write-Host '- a tela azul do Windows (arquivo da internet, sem assinatura)'
try { Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer' SmartScreenEnabled 'Warn' -ErrorAction Stop } catch { Diz 'não deu para ligar o aviso neste Windows' }
# dois cliques de verdade: quem abre é o Explorador. E a pessoa responde à tela azul, se ela aparecer
function Botao($nomes) {   # aperta um botão da tela azul pelo nome dele, em português ou inglês
  try { Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes; $raiz = [System.Windows.Automation.AutomationElement]::RootElement
    foreach ($n in $nomes) { $c = New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::NameProperty), $n
      foreach ($e in $raiz.FindAll([System.Windows.Automation.TreeScope]::Descendants, $c)) { try { $e.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); return $true } catch { try { $r = $e.Current.BoundingRectangle; [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point ([int]($r.X + $r.Width / 2)), ([int]($r.Y + $r.Height / 2)); Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(int f, int x, int y, int d, int i);' -Name Rato -Namespace W -ErrorAction SilentlyContinue; [W.Rato]::mouse_event(2, 0, 0, 0, 0); [W.Rato]::mouse_event(4, 0, 0, 0, 0); return $true } catch {} } } } } catch { Diz "não deu para procurar o botão: $($_.Exception.Message)" }
  return $false
}
$antes = Get-Date; Start-Process explorer.exe -ArgumentList "`"$exe`""; $abriu = Espera { Aberto $Casa } 25; Foto '1_dois_cliques'
if ($abriu) { Diz "não apareceu a tela azul: instalou e abriu em $([math]::Round(((Get-Date) - $antes).TotalSeconds)) segundos" } else {
  Diz "tela azul: $([bool](Get-Process smartscreen -ErrorAction SilentlyContinue))"; Diz "Mais informações: $(Botao @('More info', 'Mais informações'))"; Start-Sleep 3; Foto '1b_mais_informacoes'; Diz "Executar assim mesmo: $(Botao @('Run anyway', 'Executar assim mesmo'))"; $abriu = Espera { Aberto $Casa } 60; Foto '1c_depois'; Diz "instalou e abriu depois disso: $abriu" }
Parar; Get-Process | Where-Object { $_.ProcessName -match 'smartscreen|Instalar GadoControl' } | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep 2
Unblock-File $exe   # é o que o "Executar assim mesmo" faz

Write-Host '- dois cliques sem extrair o ZIP, e a Área de Trabalho dentro do OneDrive'
$temp = Join-Path $env:TEMP 'Temp1_Instalar_GadoControl.zip'; New-Item -ItemType Directory -Force $temp | Out-Null; Copy-Item $exe $temp
$ch = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders'; $era = (Get-Item $ch).GetValue('Desktop', $null, 'DoNotExpandEnvironmentNames'); $mesa = Join-Path $env:USERPROFILE 'OneDrive\Área de Trabalho'; New-Item -ItemType Directory -Force $mesa | Out-Null
Set-ItemProperty $ch Desktop $mesa -Type ExpandString
$p = Start-Process (Join-Path $temp 'Instalar GadoControl.exe') -ArgumentList '/S' -PassThru -Wait; Ok ($p.ExitCode -eq 0 -and (Inteiro $Casa)) 'instala inteiro'
Ok ((Test-Path (Join-Path $mesa 'GadoControl.lnk')) -and (Atalho (Join-Path $mesa 'GadoControl.lnk')) -eq (Join-Path $Casa 'GadoControl.exe')) 'o atalho vai para a Área de Trabalho do OneDrive'
Start-Process (Join-Path $Casa 'Desinstalar.exe') -ArgumentList '/S' -Wait; [void](Espera { -not (Test-Path (Join-Path $Casa 'GadoControl.exe')) } 40); Ok (-not (Test-Path (Join-Path $mesa 'GadoControl.lnk'))) 'desinstalar tira o atalho de lá'; Set-ItemProperty $ch Desktop $era -Type ExpandString

Write-Host '- a instalação de antes parou no meio (faltou luz)'
New-Item -ItemType Directory -Force (Join-Path $Casa 'resources') | Out-Null; Set-Content (Join-Path $Casa 'resources\app.asar') 'pela metade'; Set-Content (Join-Path $Casa 'ffmpeg.dll') 'pela metade'
$p = Start-Process $exe -ArgumentList '/S' -PassThru -Wait; Ok ($p.ExitCode -eq 0 -and (Inteiro $Casa)) 'instalar de novo conserta'
Start-Process (Join-Path $Casa 'GadoControl.exe') -WorkingDirectory $Casa; Ok (Espera { Aberto $Casa }) 'e o programa abre'; Start-Sleep 8; Foto '2_aberto'; Parar

Write-Host '- outra pessoa do computador, sem senha de administrador, com espaço e acento no nome'
$nome = 'José da Silva'; $senha = ConvertTo-SecureString ('Ga1!' + [guid]::NewGuid().ToString('N')) -AsPlainText -Force
New-LocalUser -Name $nome -Password $senha -AccountNeverExpires -PasswordNeverExpires | Out-Null; Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $nome; $cred = New-Object pscredential("$env:COMPUTERNAME\$nome", $senha); $sid = (Get-LocalUser $nome).SID.Value
$publica = 'C:\Users\Public\Downloads'; Copy-Item $exe $publica -Force; Unblock-File (Join-Path $publica 'Instalar GadoControl.exe')
$p = Start-Process cmd.exe -ArgumentList '/c exit' -Credential $cred -LoadUserProfile -WorkingDirectory $publica -PassThru; $p.WaitForExit()   # a primeira entrada dele: o Windows cria as pastas da conta
$perfil = (Get-CimInstance Win32_UserProfile | Where-Object SID -eq $sid).LocalPath; $local = Join-Path $perfil 'AppData\Local'; $dele = Join-Path $local 'Programs\GadoControl'; New-Item -ItemType Directory -Force (Join-Path $local 'Temp') -ErrorAction SilentlyContinue | Out-Null
# quem entra pela tela do Windows já recebe estas pastas; aqui, o processo nasceria com as do robô
$casaDele = @{ USERNAME = $nome; USERPROFILE = $perfil; HOMEPATH = $perfil.Substring(2); LOCALAPPDATA = $local; APPDATA = (Join-Path $perfil 'AppData\Roaming'); TEMP = (Join-Path $local 'Temp'); TMP = (Join-Path $local 'Temp') }
$p = Start-Process (Join-Path $publica 'Instalar GadoControl.exe') -ArgumentList '/S' -Credential $cred -LoadUserProfile -WorkingDirectory $publica -Environment $casaDele -PassThru; $p.WaitForExit(); Diz "pasta dele: $dele; saída do instalador: $($p.ExitCode)"
Ok (Espera { Test-Path (Join-Path $dele 'Desinstalar.exe') } 90) 'instala sem pedir senha de administrador'; Start-Sleep 3; Ok (Inteiro $dele) 'com todos os arquivos'
$at = Join-Path $perfil 'Desktop\GadoControl.lnk'; $alvo = if (Test-Path $at) { Atalho $at } else { '' }; Diz "atalho dele, lido por outra conta: $alvo"; Ok ($alvo -like '*\AppData\Local\Programs\GadoControl\GadoControl.exe') 'com o atalho na Área de Trabalho dele'   # lido de outra conta, o Windows troca o começo do caminho pelo da conta que lê
Ok (-not (Test-Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\GadoControl")) 'sem mexer no Windows das outras pessoas'
if (Test-Path (Join-Path $dele 'GadoControl.exe')) { Start-Process (Join-Path $dele 'GadoControl.exe') -Credential $cred -LoadUserProfile -WorkingDirectory $dele -Environment $casaDele }; Ok (Espera { Aberto $dele } 90) 'e o programa abre para ele'; Start-Sleep 10; Foto '3_aberto_pelo_jose'
Ok (Test-Path (Join-Path $perfil 'AppData\Roaming\gadocontrol')) 'os dados ficam na conta dele'; Parar
Write-Host "$($script:certos) certos, $($script:errados) errados"; if ($script:errados) { exit 1 }
