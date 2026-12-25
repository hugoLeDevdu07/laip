# LAIP AR, l'application iPhone

Il faut un Mac avec Xcode 16 ou plus récent, un compte Apple (gratuit) et un iPhone sous iOS 17 ou plus récent. Le lidar (modèles Pro) rend le plan et les cachettes plus précis ; sans lui, l'application joue avec les surfaces planes.

## La première fois

1. **Sur le Mac** : installe Xcode depuis l'App Store et ouvre-le une fois. Il propose de télécharger iOS : accepte.
2. **Dans Xcode** : Réglages, Comptes, bouton +, et connecte ton compte Apple.
3. **Sur l'iPhone** : branche-le au Mac par câble, déverrouille-le, touche « Se fier ».
4. **Sur l'iPhone** : Réglages, Confidentialité et sécurité, Mode développeur, active-le. L'iPhone redémarre. Le réglage n'apparaît qu'après un premier branchement à Xcode.
5. **Sur le Mac**, dans le Terminal, depuis le dossier de LAIP : `ios/installer.sh`
6. **Sur l'iPhone** : Réglages, Général, VPN et gestion de l'appareil, touche ton compte Apple, puis « Faire confiance ».
7. Au premier lancement, autorise la caméra et le réseau local.

Un compte gratuit permet 3 iPhone, et l'application s'arrête au bout de 7 jours. Pour la renouveler : rebranche les iPhone et relance `ios/installer.sh`.

## Jouer

1. Lance LAIP sur le PC, avec la télé allumée.
2. Sur l'iPhone, ouvre la page LAIP dans Safari, choisis La Traque, Le Trésor, Sol en lave ou La Nuit des Minuscules, et touche « Ouvrir LAIP AR ».
3. Vise l'image de la télé à un ou deux mètres, fais un pas de côté, puis montre le sol et les meubles.

Dégage le passage : pas de verre ni de câble au sol. On marche, on ne court pas, on ne monte sur rien.
