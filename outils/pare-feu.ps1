# Autorise LAIP depuis le Wi-Fi de la maison et Tailscale seulement. A lancer en administrateur.
# -Nom : le nom de la regle. -Silencieux : pour l'installateur, sans attendre une touche.
param([string]$Nom = 'LAIP', [switch]$Silencieux)
$ErrorActionPreference = 'Stop'
try {
  # Le Node livre avec LAIP s'il est la, sinon celui du PC.
  $exe = @('..\..\runtime\node.exe', '..\runtime\node.exe') | ForEach-Object { Join-Path $PSScriptRoot $_ } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $exe) { $exe = (Get-Command node.exe).Source }
  $exe = (Resolve-Path $exe).Path
  # Windows cree des regles de blocage pour ce programme si on ferme son alerte : on les desactive, elles et rien d'autre.
  Get-NetFirewallApplicationFilter | Where-Object { $_.Program -eq $exe } | Get-NetFirewallRule |
    Where-Object { $_.Action -eq 'Block' -and $_.Direction -eq 'Inbound' } | Disable-NetFirewallRule
  Get-NetFirewallRule -DisplayName $Nom -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName $Nom -Direction Inbound -Action Allow -Program $exe -Protocol TCP -LocalPort '7777-7778' -RemoteAddress 'LocalSubnet', '100.64.0.0/10' -Profile Any | Out-Null
  Write-Host 'C est fait : les telephones du Wi-Fi peuvent ouvrir LAIP.' -ForegroundColor Green
} catch { Write-Host ('Echec : ' + $_.Exception.Message) -ForegroundColor Red; if ($Silencieux) { exit 1 } }
if (-not $Silencieux) { Read-Host 'Appuie sur Entree pour fermer' }
