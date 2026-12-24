#!/bin/bash
# Installe (ou renouvelle) LAIP AR sur tous les iPhone branchés à ce Mac. Avec un compte Apple gratuit, à refaire tous les 7 jours, sur 3 iPhone au plus.
# Usage : ios/installer.sh          Ne demande ni ne lit aucun mot de passe : c'est Xcode qui est connecté au compte Apple.
set -euo pipefail
cd "$(dirname "$0")"
dire() { printf '\n%s\n' "$*"; }
arret() { dire "✋ $*"; exit 1; }

[ "$(uname)" = Darwin ] || arret "Ce script se lance sur un Mac."
xcodebuild -version >/dev/null 2>&1 || arret "Xcode manque. Installe-le depuis l'App Store, ouvre-le une fois, puis : sudo xcode-select -s /Applications/Xcode.app"
[ "$(xcodebuild -version | sed -n 's/^Xcode \([0-9]*\).*/\1/p')" -ge 16 ] || arret "Il faut Xcode 16 ou plus récent."

# L'équipe Apple et l'identifiant restent sur ce Mac, dans un fichier que git ignore.
if [ ! -f Local.xcconfig ]; then
  equipe=$( { defaults read com.apple.dt.Xcode IDEProvisioningTeamByIdentifier 2>/dev/null || defaults read com.apple.dt.Xcode IDEProvisioningTeams 2>/dev/null || true; } | sed -n 's/.*teamID = "\{0,1\}\([A-Z0-9]\{10\}\).*/\1/p' | sort -u)
  [ -n "$equipe" ] || arret "Aucun compte Apple dans Xcode. Xcode, Réglages, Comptes, bouton +, puis relance ce script."
  [ "$(wc -l <<<"$equipe")" -eq 1 ] || arret "Plusieurs équipes Apple : $(tr '\n' ' ' <<<"$equipe"). Relance avec : echo 'DEVELOPMENT_TEAM = LETIENNE' > ios/Local.xcconfig"
  echo "DEVELOPMENT_TEAM = $equipe" > Local.xcconfig
fi
# Apple veut un identifiant unique au monde. Il ne doit plus changer ensuite : un compte gratuit n'en a que dix par semaine.
grep -q LAIP_ID Local.xcconfig || echo "LAIP_ID = laip.ar.m$(uuidgen | tr -d - | tr '[:upper:]' '[:lower:]' | cut -c1-10)" >> Local.xcconfig

liste=$(mktemp); trap 'rm -f "$liste"' EXIT
xcrun devicectl list devices --json-output "$liste" >/dev/null
iphones=$(xcrun python3 - "$liste" <<'P'
import json, sys
for d in json.load(open(sys.argv[1]))['result']['devices']:
    h, c = d.get('hardwareProperties', {}), d.get('connectionProperties', {})
    if h.get('deviceType') == 'iPhone' and h.get('reality', 'physical') == 'physical' and c.get('pairingState') == 'paired' and c.get('tunnelState') != 'unavailable':
        print(d['identifier'], h['udid'], h.get('marketingName', 'iPhone'), sep='\t')
P
)
[ -n "$iphones" ] || arret "Aucun iPhone prêt. Branche-le par câble, déverrouille-le, touche « Se fier », et allume Réglages, Confidentialité et sécurité, Mode développeur."

rates=0
while IFS=$'\t' read -r id udid modele; do
  dire "📱 $modele : construction…"
  if ! xcodebuild -project LaipAR.xcodeproj -scheme LaipAR -configuration Release -destination "id=$udid" -derivedDataPath construction -allowProvisioningUpdates -allowProvisioningDeviceRegistration build </dev/null > construction.log 2>&1; then
    grep -E "error:|erreur" construction.log | sort -u | head -8; dire "❌ $modele : la construction a échoué, tout est dans ios/construction.log"; rates=1; continue
  fi
  if xcrun devicectl device install app --device "$id" construction/Build/Products/Release-iphoneos/LaipAR.app </dev/null >> construction.log 2>&1; then
    dire "✅ $modele : LAIP AR est installée jusqu'au $(date -v+7d '+%d/%m')."
  else tail -5 construction.log; dire "❌ $modele : l'installation a échoué. Déverrouille l'iPhone et relance."; rates=1; fi
done <<<"$iphones"
dire "Première fois sur un iPhone : Réglages, Général, VPN et gestion de l'appareil, touche le compte Apple, puis « Faire confiance »."
exit $rates
