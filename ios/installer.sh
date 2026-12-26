#!/bin/bash
# Installe (ou renouvelle) LAIP AR sur tous les iPhone branchés à ce Mac. Avec un compte Apple gratuit, à refaire tous les 7 jours, sur 3 iPhone au plus.
# Usage : ios/installer.sh          Ne demande ni ne lit aucun mot de passe : c'est Xcode qui est connecté au compte Apple.
set -euo pipefail
cd "$(dirname "$0")"
dire() { printf '\n%s\n' "$*"; }
arret() { dire "✋ $*"; exit 1; }

[ "$(uname)" = Darwin ] || arret "Ce script se lance sur un Mac."
# Xcode est là, mais les outils en ligne de commande pointent ailleurs : on le vise pour ce script seulement.
if ! xcodebuild -version >/dev/null 2>&1 && [ -d /Applications/Xcode.app ]; then export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer; fi
xcodebuild -version >/dev/null 2>&1 || arret "Xcode manque. Installe-le depuis l'App Store, ouvre-le une fois, puis : sudo xcode-select -s /Applications/Xcode.app"
[ "$(xcodebuild -version | sed -n 's/^Xcode \([0-9]*\).*/\1/p')" -ge 16 ] || arret "Il faut Xcode 16 ou plus récent."

# L'équipe Apple et l'identifiant restent sur ce Mac, dans un fichier que git ignore.
if [ ! -f Local.xcconfig ]; then
  # Seulement les équipes gratuites, personnelles : jamais celle d'un employeur sans le demander.
  equipe=$(defaults export com.apple.dt.Xcode - | xcrun python3 -c '
import plistlib, sys
d, l = plistlib.loads(sys.stdin.buffer.read()), {}
for cle in ("IDEProvisioningTeamByIdentifier", "IDEProvisioningTeams"):
    for v in (d.get(cle) or {}).values():
        for e in v if isinstance(v, list) else [v]:
            if isinstance(e, dict) and e.get("isFreeProvisioningTeam") and e.get("teamID"): l[e["teamID"]] = 1
print("\n".join(l))')
  [ -n "$equipe" ] || arret "Aucun compte Apple gratuit dans Xcode. Xcode, Réglages, Comptes, bouton +, puis relance ce script. Pour une équipe payante : echo 'DEVELOPMENT_TEAM = LETIENNE' > ios/Local.xcconfig"
  if [ "$(wc -l <<<"$equipe")" -gt 1 ]; then dire "Plusieurs comptes gratuits, j'essaie le premier. Pour changer : efface ios/Local.xcconfig et écris DEVELOPMENT_TEAM = une de ces équipes : $(tr '\n' ' ' <<<"$equipe")"; equipe=$(head -1 <<<"$equipe"); fi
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
    # Xcode réutilise une autorisation déjà entamée : la vraie date est dans l'application, pas forcément dans sept jours.
    fin=$(security cms -D -i construction/Build/Products/Release-iphoneos/LaipAR.app/embedded.mobileprovision 2>/dev/null | plutil -extract ExpirationDate raw -o - - 2>/dev/null) || fin=
    s=$(date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$fin" '+%s' 2>/dev/null) || s=
    [ -z "$s" ] || fin="valable jusqu'au $(date -r "$s" '+%d/%m à %H h %M')"
    dire "✅ $modele : LAIP AR est installée, ${fin:-pour sept jours au plus}."
  else tail -5 construction.log; dire "❌ $modele : l'installation a échoué. Déverrouille l'iPhone et relance."; rates=1; fi
done <<<"$iphones"
dire "Première fois sur un iPhone : Réglages, Général, VPN et gestion de l'appareil, touche le compte Apple, puis « Faire confiance »."
exit $rates
