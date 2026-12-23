# LAIP, Local AI Platform

Des jeux de soirée qui tournent sur ton PC. Les téléphones du même Wi-Fi servent de manettes, la télé affiche le spectacle si tu en as une. Rien à installer sur les téléphones : on scanne un QR code et on joue.

## Les jeux

- **La Bête** : un plateau, des dés, des cartes et plus de vingt mini-jeux, avec une créature qui retient ta façon de jouer et invente ses règles. **Blitz** et **Masques** en sont deux versions courtes.
- **Marathon** : les mini-jeux à la suite, de cinq épreuves à deux heures.
- **Undercover**, **Grillé !** et **Spiritueux** : mots secrets, questions et séance de spiritisme.
- **La Guerre des comptoirs** : deux bars s'affrontent à travers les époques.
- **Labyrinthe**, **Évasion** et **L'ascenseur** : sortir avant de se faire attraper.
- **Sumo Néon** : pousser les autres hors du ring.
- **L'atelier** : décris un jeu en une phrase, Claude Code le programme sur ton PC, LAIP l'essaie, et tu y joues.

Des joueurs IA complètent la table. Chaque hasard et chaque récompense est mesuré par simulation.

## Installer

Il faut [Node.js](https://nodejs.org) 22.13 ou plus.

```
npm install
npm start
```

Ouvre ensuite <http://localhost:7777>. Les téléphones scannent le QR code, la télé ouvre la même adresse suivie de `/tv`.

Sous Windows, tu peux aussi double-cliquer sur `Lancer LAIP.bat`. Si les téléphones n'arrivent pas à se connecter, `Autoriser le Wi-Fi.bat` ouvre les ports 7777 et 7778 au réseau local, pas à Internet.

LAIP est prévu pour un réseau de confiance, chez toi. Ne l'expose pas sur Internet : les profils n'ont pas de mot de passe.

## L'IA, en option

Tous les jeux marchent sans IA, sauf la création dans l'atelier. Les réglages sont sur <http://localhost:7777/hote>, où l'on peut aussi supprimer un joueur.

- **Claude Code**, installé et connecté à ton propre compte : règles inventées, questions, commentaires et atelier.
- **Un modèle local** compatible avec l'API d'OpenAI (Ollama, LM Studio, llama.cpp…) : votes, gages et dessins.

## Tes données

Les profils, les souvenirs et l'historique restent sur le PC, dans `donnees/`, ou dans `%LOCALAPPDATA%\LAIP` avec `Lancer LAIP.bat`. Ce dossier n'est jamais versionné. Les commentaires demandés à Claude partent avec des alias (J1, J2…), jamais les prénoms. L'idée écrite dans l'atelier lui est envoyée telle quelle. Le son et l'image des mini-jeux sont analysés dans le téléphone et n'en sortent pas.

## Voix naturelles, en option

Sans rien installer, LAIP utilise la voix de Windows ou du navigateur. Pour dix voix françaises locales, voir « Voix » dans le [guide de développement](docs/DEVELOPPEMENT.md).

## Alcool et contenu adulte

Les gorgées sont désactivées par défaut, réservées aux majeurs qui l'acceptent, plafonnées, et toujours remplaçables par un gage. Les questions sexuelles de Grillé ! ne sortent que si chaque joueur est majeur et a dit oui sur son téléphone. L'abus d'alcool est dangereux pour la santé.

## Contribuer

L'architecture, les tests (`npm test`) et la façon d'ajouter un mini-jeu ou un jeu sont dans le [guide de développement](docs/DEVELOPPEMENT.md). Une règle à respecter : toute récompense et tout hasard ont une espérance calculée et justifiée.

## Éléments tiers

La police Bricolage Grotesque est sous licence SIL Open Font License (`public/polices/LICENCE.txt`). Les dépendances npm gardent leurs propres licences.

## Licence

[MIT](LICENSE).
