# Instala o pacote da loja num Windows de verdade, com um certificado de teste, abre pelo menu Iniciar, começa o teste grátis, fecha, abre de novo e desinstala.
# uso: testar_loja.ps1 -Pacote GadoControl.msix -Bin <pasta das ferramentas do Windows> -Fotos <pasta das fotos>
param([Parameter(Mandatory)][string]$Pacote, [Parameter(Mandatory)][string]$Bin, [Parameter(Mandatory)][string]$Fotos)
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$script:certos = 0; $script:errados = 0; $Shell = New-Object -ComObject WScript.Shell; New-Item -ItemType Directory -Force $Fotos | Out-Null; $Fotos = (Resolve-Path $Fotos).Path
function Ok($c, $t) { if ($c) { $script:certos++; Write-Host "  OK    | $t" } else { $script:errados++; Write-Host "  FALHA | $t" } }
function Foto($n) { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save((Join-Path $Fotos "$n.png")); $g.Dispose(); $i.Dispose() }
function Janela { Get-Process GadoControl -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 }
function Tecla($t) { [System.Windows.Forms.SendKeys]::SendWait($t); Start-Sleep -Milliseconds 350 }
function Fechar { $j = Janela; if ($j) { [void]$j.CloseMainWindow(); Start-Sleep 5 }; Get-Process GadoControl -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }

# Certificado só desta máquina, com o nome que a loja deu. O pacote que vai para a loja continua sem assinatura.
$dono = ([xml](Get-Content GadoControl\AppxManifest.xml)).Package.Identity.Publisher
$c = New-SelfSignedCertificate -Type Custom -Subject $dono -KeyUsage DigitalSignature -FriendlyName 'teste' -CertStoreLocation Cert:\CurrentUser\My -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
$senha = ConvertTo-SecureString 'teste' -AsPlainText -Force; [void](Export-PfxCertificate -Cert $c -FilePath teste.pfx -Password $senha); [void](Import-PfxCertificate -FilePath teste.pfx -CertStoreLocation Cert:\LocalMachine\TrustedPeople -Password $senha); [void](Import-PfxCertificate -FilePath teste.pfx -CertStoreLocation Cert:\LocalMachine\Root -Password $senha)
Copy-Item $Pacote teste.msix; & "$Bin\signtool.exe" sign /fd SHA256 /a /f teste.pfx /p teste teste.msix | Select-Object -Last 1; if ($LASTEXITCODE) { throw 'signtool' }
Add-AppxPackage teste.msix; $p = Get-AppxPackage GadoControl.GadoControl; Ok ([bool]$p) "instalou: $($p.PackageFullName)"; Ok ($p.PackageFamilyName -eq 'GadoControl.GadoControl_sk9gfwfm9ge9a') 'a família é a que a loja deu'
$Casa = Join-Path $env:LOCALAPPDATA "Packages\$($p.PackageFamilyName)\LocalCache\Roaming\gadocontrol"; $Docs = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'GadoControl'
function Abrir { Start-Process "shell:AppsFolder\$($p.PackageFamilyName)!GadoControl"; for ($i = 0; $i -lt 80; $i++) { Start-Sleep -Milliseconds 500; if (Janela) { break } }; Start-Sleep 9; $j = Janela; if ($j) { [void]$Shell.AppActivate($j.Id); Start-Sleep 1 }; return $j }

$j = Abrir; Ok ([bool]$j) 'abre pelo menu Iniciar'; if ($j) { Ok ($j.Path -like '*\WindowsApps\*') "roda de dentro da loja: $($j.Path)" }; Foto 'loja_1_entrada'
foreach ($t in 'TESTE NO WINDOWS pode apagar', '{TAB}', 'Sao Paulo', '{TAB}', 'SP', '{TAB}', '@gadocontrol', '{TAB}', '10', '{TAB}') { Tecla $t }; Tecla '{TAB}'; Tecla '{ENTER}'; Start-Sleep 2; Tecla '{ENTER}'
for ($i = 0; $i -lt 60 -and -not (Test-Path (Join-Path $Casa 'license.json')); $i++) { Start-Sleep 1 }; Start-Sleep 6; Foto 'loja_2_depois_do_teste'
Ok (Test-Path (Join-Path $Casa 'license.json')) 'o teste grátis começou, e a licença ficou na pasta do pacote'
Ok (-not (Test-Path (Join-Path $Casa 'versoes'))) 'não guarda versão baixada: quem atualiza é a loja'
Ok ((Get-ChildItem $Docs -Filter 'GadoControl_backup_*.gado' -ErrorAction SilentlyContinue).Count -ge 1) "a cópia do dia foi para Documentos: $Docs"
Fechar; $j = Abrir; Ok ([bool]$j) 'fecha e abre de novo'; Foto 'loja_3_de_novo'; Fechar
if (Test-Path $Casa) { Get-ChildItem $Casa | Select-Object -First 20 | ForEach-Object { "        $($_.Name)" } }
$antes = (Get-ChildItem $Docs -ErrorAction SilentlyContinue).Count; Get-AppxPackage GadoControl.GadoControl | Remove-AppxPackage; Start-Sleep 3
Ok (-not (Get-AppxPackage GadoControl.GadoControl)) 'desinstala'; Ok (-not (Test-Path $Casa)) '  o Windows apaga a pasta do pacote, como esperado'; Ok ((Get-ChildItem $Docs -ErrorAction SilentlyContinue).Count -eq $antes -and $antes -gt 0) '  e a cópia em Documentos continua'
Write-Host "$($script:certos) certos, $($script:errados) errados"; if ($script:errados) { exit 1 }
