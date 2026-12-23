#!/bin/sh
# Appelé par l'application Mac : demarrer, ouvrir, etat <numéro>, arreter <numéro>.
ici="$(cd "$(dirname "$0")" && pwd)"
donnees="$HOME/Library/Application Support/LAIP"
puce=x64; [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] && puce=arm64
lancer() { LAIP_FIN="$1" nohup "$ici/node-$puce/node" --disable-warning=ExperimentalWarning "$ici/app/lanceur.js" </dev/null >>"$donnees/lanceur.log" 2>&1 & }
mkdir -p "$donnees"
case "$1" in
  demarrer) rm -f "$donnees/fin.txt"; : >"$donnees/lanceur.log"; lancer "$donnees/fin.txt"; echo $! ;;
  ouvrir) lancer "" ;;
  etat) if kill -0 "$2" 2>/dev/null; then echo marche; else cat "$donnees/fin.txt" 2>/dev/null || echo 1; fi ;;
  arreter) kill "$2" 2>/dev/null; i=0; while kill -0 "$2" 2>/dev/null && [ $i -lt 25 ]; do sleep 0.2; i=$((i + 1)); done ;;
esac
exit 0
