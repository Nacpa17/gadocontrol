# Abre o GadoControl.exe do pacote num Windows de verdade, com o teclado, do jeito que o cliente faz:
# começa o teste grátis, fecha, abre de novo e confere que não pede nada. Tira foto da tela em cada passo.
# uso: testar_no_windows.ps1 -Pasta <pasta GadoControl> -Fotos <pasta das fotos>
param([Parameter(Mandatory)][string]$Pasta, [Parameter(Mandatory)][string]$Fotos)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$script:certos = 0; $script:errados = 0
$Dados = Join-Path $env:APPDATA 'gadocontrol'; $Shell = New-Object -ComObject WScript.Shell
New-Item -ItemType Directory -Force $Fotos | Out-Null; $Fotos = (Resolve-Path $Fotos).Path

function Ok($c, $t) { if ($c) { $script:certos++; Write-Host "  OK    | $t" } else { $script:errados++; Write-Host "  FALHA | $t" } }
function Foto($n) {
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save((Join-Path $Fotos "$n.png")); $g.Dispose(); $i.Dispose()
}
function Janela { Get-Process GadoControl -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 }
function Abrir {
  Start-Process (Join-Path $Pasta 'GadoControl.exe') -WorkingDirectory $Pasta
  for ($i = 0; $i -lt 60; $i++) { Start-Sleep -Milliseconds 500; if (Janela) { break } }
  Start-Sleep 9; $j = Janela; if ($j) { [void]$Shell.AppActivate($j.Id); Start-Sleep 1 }; return $j
}
function Fechar { $j = Janela; if ($j) { [void]$j.CloseMainWindow(); Start-Sleep 4 }; Get-Process GadoControl -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
function Tecla($t) { [System.Windows.Forms.SendKeys]::SendWait($t); Start-Sleep -Milliseconds 350 }

$j = Abrir; Ok ([bool]$j) 'o programa abre e mostra a janela'; Foto '1_entrada'
foreach ($t in 'TESTE NO WINDOWS pode apagar', '{TAB}', 'Sao Paulo', '{TAB}', 'SP', '{TAB}', '@gadocontrol', '{TAB}', '10', '{TAB}') { Tecla $t }
Foto '2_preenchido'; Tecla '{TAB}'; Tecla '{ENTER}'; Start-Sleep 2; Foto '2b_seguir'; Tecla '{ENTER}'
$lic = Join-Path $Dados 'license.json'
for ($i = 0; $i -lt 60 -and -not (Test-Path $lic); $i++) { Start-Sleep 1 }
Start-Sleep 5; Foto '3_depois_do_teste'
Ok (Test-Path $lic) 'o teste começou pela internet, com o servidor de verdade'
if (Test-Path $lic) {
  $texto = (Get-Content $lic -Raw | ConvertFrom-Json).licenca.Split('.')[1].Replace('-', '+').Replace('_', '/'); while ($texto.Length % 4) { $texto += '=' }
  $d = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($texto)) | ConvertFrom-Json
  Ok ($d.t -eq 'T' -and $d.l -eq 300) "teste grátis, até $($d.l) animais"
  $dias = ([datetime]$d.a - (Get-Date).ToUniversalTime().AddHours(-3).Date).Days; Ok ($dias -ge 1 -and $dias -le 30) "faltam $dias dias"   # as máquinas do robô são gêmeas: o servidor reconhece o teste que uma delas já começou
}
Fechar
$antes = (Get-Item $lic -ErrorAction SilentlyContinue).Length
$j = Abrir; Ok ([bool]$j) 'abre de novo'; Start-Sleep 3; Foto '4_de_novo'
Ok ((Get-Item $lic -ErrorAction SilentlyContinue).Length -ge $antes -and $antes -gt 0) 'a licença continua gravada'
Ok (Test-Path (Join-Path $Dados 'gadocontrol-data.json')) 'os dados ficam fora da pasta do programa'
Fechar
Write-Host "$($script:certos) certos, $($script:errados) errados"; if ($script:errados) { exit 1 }
