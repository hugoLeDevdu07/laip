---
name: jeu-laip
description: Créer ou modifier un jeu ou un mini-jeu de LAIP (règles, équilibre, écrans télé et téléphone, dessin). À lire avant de concevoir ou de coder un jeu, dans l'atelier comme dans la plateforme.
---
# Faire un jeu LAIP bon du premier coup

Les règles de qualité vivent dans `lib/atelier/savoir/`. L'atelier les donne à ses agents ; elles valent aussi pour un jeu écrit à la main.

1. Toujours lire `lecons.md`, `equilibre.md`, `ecrans.md` et `dessin.md`.
2. Selon le jeu : `temps-reel.md`, `tours.md`, `contenu.md`, `secrets.md`.
3. Pour un jeu de l'atelier : `contrat.md`, puis les modèles de `lib/atelier/exemples/`. Pour un jeu de la plateforme : `docs/DEVELOPPEMENT.md`.
4. Mesurer avant de livrer : `node outils/atelier-controle.js <dossier> <style> <images>` pour un jeu de l'atelier, un fichier `outils/<jeu>-mesures.js` pour les autres. Regarder les images.

Quand une vraie partie révèle un nouveau défaut : corriger le jeu, ajouter une ligne à la fiche concernée, et, si une machine peut le voir, un contrôle dans `lib/atelier/controles.js` avec son essai dans `outils/atelier.test.js`.

## Ranger le jeu dans l'accueil

Un jeu de l'atelier va seul dans la section de son style. Un jeu de la plateforme écrit la sienne dans sa fiche, `JEUX[jeu].section` : `plateau`, `action`, `frissons`, `bluff`, `questions`, `strategie`, `ensemble` ou `piece` (voir `lib/sections.js`). Une variante d'un jeu qui existe déjà en est un mode (`JEUX[jeu].mode`), pas une nouvelle carte.
