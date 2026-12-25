# O instalador, do jeito que o cliente usa, num Windows de verdade: instala com o programa aberto, troca por cima, abre, e desinstala sem perder os dados.
# uso: testar_instalador.ps1 -Instalador <Instalar GadoControl.exe> -Portatil <pasta GadoControl> -Conferir <conferir.sha256> -Fotos <pasta>
param([Parameter(Mandatory)][string]$Instalador, [Parameter(Mandatory)][string]$Portatil, [Parameter(Mandatory)][string]$Conferir, [Parameter(Mandatory)][string]$Fotos)
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$script:certos = 0; $script:errados = 0; New-Item -ItemType Directory -Force $Fotos | Out-Null; $Fotos = (Resolve-Path $Fotos).Path
$Casa = Join-Path $env:LOCALAPPDATA 'Programs\GadoControl'; $Dados = Join-Path $env:APPDATA 'gadocontrol'; $Mesa = Join-Path ([Environment]::GetFolderPath('Desktop')) 'GadoControl.lnk'; $Menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'GadoControl'; $Reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\GadoControl'
function Ok($c, $t) { if ($c) { $script:certos++; Write-Host "  OK    | $t" } else { $script:errados++; Write-Host "  FALHA | $t" } }
function Foto($n) { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save((Join-Path $Fotos "instalar_$n.png")); $g.Dispose(); $i.Dispose() }
function Aberto($pasta) { Get-Process GadoControl -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and (-not $pasta -or $_.Path -like "$pasta*") } | Select-Object -First 1 }
function Espera($bloco, $s = 60) { for ($i = 0; $i -lt $s * 2; $i++) { if (& $bloco) { return $true }; Start-Sleep -Milliseconds 500 }; return $false }
function Parar { $j = Aberto; if ($j) { [void]$j.CloseMainWindow(); Start-Sleep 4 }; Get-Process GadoControl -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
function Atalho($f) { (New-Object -ComObject WScript.Shell).CreateShortcut($f).TargetPath }

Parar; $dadosAntes = Test-Path (Join-Path $Dados 'license.json')
Start-Process (Join-Path $Portatil 'GadoControl.exe') -WorkingDirectory $Portatil; Ok (Espera { Aberto $Portatil }) 'o programa de antes (portátil) está aberto'; Start-Sleep 6
# com a janela aberta, dois cliques no instalador
$t = Get-Date; Start-Process $Instalador; Start-Sleep 3; Foto '1_instalando'
Ok (Espera { Aberto $Casa } 180) 'o instalador fecha o de antes, instala e abre sozinho'; Write-Host ("        levou {0:n0} segundos" -f ((Get-Date) - $t).TotalSeconds); Start-Sleep 9; Foto '2_abriu'
Ok (-not (Aberto $Portatil)) 'o de antes fechou'
$falta = @(); $n = 0; foreach ($l in Get-Content $Conferir) { $h, $f = $l -split '\s+', 2; if ($f -like '*.bat' -or ($f -like 'locales/*' -and $f -notmatch 'locales/(pt-BR|en-US)\.pak')) { continue }; $n++; $q = Join-Path $Casa ($f -replace '/', '\'); if (-not (Test-Path $q) -or (Get-FileHash $q -Algorithm SHA256).Hash -ne $h) { $falta += $f } }
Ok ($falta.Count -eq 0 -and $n -gt 15) "os $n arquivos instalados são iguais aos testados antes de publicar $($falta -join ', ')"
Ok ((Test-Path $Mesa) -and (Atalho $Mesa) -eq (Join-Path $Casa 'GadoControl.exe')) 'atalho na Área de Trabalho, apontando para o instalado'
Ok ((Get-ChildItem $Menu -Filter *.lnk).Count -ge 5) 'atalhos no menu Iniciar'
Ok ((Get-ItemProperty $Reg).DisplayName -eq 'GadoControl') "aparece em Aplicativos instalados, versão $((Get-ItemProperty $Reg).DisplayVersion)"
Ok (-not $dadosAntes -or (Test-Path (Join-Path $Dados 'license.json'))) 'os dados de antes continuam'
# de novo, por cima, sem perguntar nada
Set-Content (Join-Path $Casa 'velho.txt') 'arquivo de uma versão antiga'; $p = Start-Process $Instalador -ArgumentList '/S' -PassThru -Wait; Ok ($p.ExitCode -eq 0) 'instalar por cima, com o programa aberto'
Ok (-not (Test-Path (Join-Path $Casa 'velho.txt'))) 'o que era da versão antiga sai'; Ok (Test-Path (Join-Path $Casa 'resources\app.asar')) 'e o programa está inteiro'
Start-Process $Mesa; Ok (Espera { Aberto $Casa }) 'abre pelo atalho da Área de Trabalho'; Start-Sleep 7; Foto '3_pelo_atalho'
# desinstalar
Start-Process (Join-Path $Casa 'Desinstalar.exe') -ArgumentList '/S' -Wait; Ok (Espera { -not (Test-Path (Join-Path $Casa 'GadoControl.exe')) } 40) 'desinstalar tira o programa'; Start-Sleep 3
Ok (-not (Test-Path $Mesa) -and -not (Test-Path $Menu) -and -not (Test-Path $Reg)) 'e os atalhos'; Ok (-not $dadosAntes -or (Test-Path (Join-Path $Dados 'license.json'))) 'os dados da fazenda ficam'
Write-Host "$($script:certos) certos, $($script:errados) errados"; if ($script:errados) { exit 1 }
