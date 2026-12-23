# LAIP : guide de développement

Installer et jouer : voir le [README](../README.md).

- `server.js` : serveur web, comptes, diffusion en direct (Server-Sent Events + requêtes POST).
- `lib/salon.js` : le déroulé d'une partie. `lib/defis.js` : les mini-jeux, leurs formats (solo, duel, équipes, collectif) et leur nombre de manches propre (une seule en solo). `lib/equilibre.js` : dés, gains et cartes justifiés par leur espérance ; toute nouvelle récompense doit y trouver sa place, et `outils/equilibre.test.js` la vérifie. `lib/voix.js` : la voix, faite par Windows. `lib/bete.js` : la Bête et son langage de règles.
- `lib/memoire.js` : ce qui est retenu de chaque joueur. `lib/ia.js` : Claude Code et le modèle local. `lib/contenu.js` : questions, votes et gages.
- `public/` : l'interface, sans étape de construction. Syntaxe ES2017 pour les vieux navigateurs de télé.

Lancer : `npm install`, puis `npm start` (Node 22.13 ou plus). Tests : `npm test`.

Variables : `PARTY_PORT` (7777 ; le HTTPS prend le suivant), `PARTY_DONNEES` (dossier de la base), `PARTY_CLAUDE` (chemin de la commande claude), `PARTY_DEFIS=gage,bluff` (impose les défis, pour la mise au point), `PARTY_FORMATS=duel,solo` (impose les formats), `PARTY_TEMPO=0.2` (accélère).

**Ajouter un jeu entier**, avec son propre moteur : une classe qui hérite de `Salon` et s'inscrit dans `JEUX` avec `classe` (voir `lib/evasion.js`), et un module `Modules[jeu]` (`attente`, `telephone`, `tele`) dans `public/`. En temps réel, `pf.trame` diffuse vingt images par seconde et l'action `jeu` remonte les commandes à `s.action(id, v)`.

- Évasion (identifiant interne `zombies`) : `lib/zombies-lieu.js` (la distillerie tirée au sort, chemins, ligne de vue), `lib/zombies-monde.js` (une manche : bruit, vue, morsures, objets, zombies et joueurs IA, sans réseau), `lib/zombies.js` (camps, manches, points), `public/zombies-corps.js` (murs et déplacements, le même code sur le PC et les téléphones), `public/zombies-dessin.js` (décor, personnages, affiche), `public/zombies.js` et `public/zombies.css`. Tests : `outils/zombies.test.js`. Équilibre (valeur des objets, chances et points par camp, calage de la difficulté) : `node outils/zombies-mesures.js`.
- Labyrinthe (identifiant interne `evasion`, son premier nom) : `lib/evasion-monde.js` (labyrinthe, chasseuses, bonus, sans réseau), `lib/evasion.js` (camps, manches, scores), `public/evasion.js` et `public/evasion.css`. Tests : `outils/evasion.test.js`. Équilibre (valeur des bonus, chances et points par camp) : `node outils/evasion-mesures.js`.

- Spiritueux : `lib/spiritueux-monde.js` (une séance : le verre, le souffle, les mains glacées, les joueurs IA, sans réseau), `lib/spiritueux-points.js` (les points et leur justification), `lib/spiritueux-contenu.js` (questions et défis, par niveau), `lib/spiritueux.js` (manches, accusation, défis, pénalités, mémoire de l'esprit), `public/spiritueux-dessin.js` (table, film de la séance, image d'entrée), `public/spiritueux.js` et `.css`. Le PC ne donne la proie qu'à son propriétaire. Tests : `outils/spiritueux.test.js`. Équilibre (pousser fort ou se cacher) : `node outils/spiritueux-mesures.js`.
- L'ascenseur : `public/ascenseur-monde.js` (les étages, partagé par le serveur et les écrans : même graine, mêmes gens), `lib/ascenseur.js` (descentes, sonnerie, scores, joueurs IA), `public/ascenseur-dessin.js` (personnages, vue de la cabine, image d'entrée), `public/ascenseur.js` et `.css`. Le téléphone joue sans attendre le Wi-Fi et annonce l'instant où il a fermé ; le serveur recalcule le résultat. Se joue seul (`min: 1`). Tests : `outils/ascenseur.test.js`. Équilibre (attendre ou fermer) : `node outils/ascenseur-mesures.js`.
- Grillé ! (identifiant interne `toz`), questions de soirée façon Toz : `lib/toz/*.js` (les questions, une par ligne, en quatre paquets : `doux`, `soiree`, `sexe`, `alcool`), `lib/toz/base.js` (lecture et identifiants), `lib/toz/regles.js` (les barèmes et leur justification), `lib/toz.js` (déroulé, accords, joueurs IA), `public/toz-dessin.js` (guimauves, feu, image d'entrée), `public/toz.js` et `.css`. Le paquet `sexe` ne sort que si chaque joueur est majeur et a dit oui sur son téléphone ; l'accord se retire à tout moment et aucune réponse n'est enregistrée. Ajouter une question : une ligne dans le bon paquet, puis `node --test outils/toz.test.js` (doublons, typographie, contenu interdit). Équilibre : `node outils/toz-mesures.js`.

- Undercover : `lib/undercover-mots.js` (512 paires de mots en 12 thèmes ; une ligne = écart 1 à 3, `b` bar ou `c` corsé, les deux mots, des indices communs puis propres à chaque mot pour les joueurs IA), `lib/undercover-regles.js` (rôles par nombre de joueurs, points, vote, comparaison des mots, sans réseau), `lib/undercover.js` (la partie), `public/undercover.js` et `.css` (écrans et image d'entrée). Le mot secret ne part que vers le téléphone de son joueur : ni la télé, ni la voix, ni les autres téléphones ne le reçoivent avant le bilan de la manche, et la voix ne le lit jamais. Tests : `outils/undercover.test.js` (base sans doublon ni indice qui trahit, équilibre, fuites, parties entières de 3 à 12). Équilibre (chances et points par camp) : `node outils/undercover-mesures.js`. À voix haute, les joueurs IA n'entendent pas la table : leur vote penche 1,5 fois vers un vrai infiltré pour ne pas être du pur hasard ; avec les indices écrits, ils jugent seulement ce qui est écrit.
- La Guerre des comptoirs (`comptoirs`) : `lib/comptoirs-monde.js` (la rue, les troupes, les époques et le patron IA, sans réseau), `lib/comptoirs.js` (programme des duels, paris, votes, points, pénalités), `public/comptoirs-dessin.js` (personnages, bars, décors, image d'entrée), `public/comptoirs.js` et `.css`. Le serveur envoie dix images par seconde ; les écrans lissent. Se joue seul (`min: 1`). Tests : `outils/comptoirs.test.js`. Équilibre : `node outils/comptoirs-mesures.js triangle|strategies|niveaux|durees|choix`, à relancer après tout réglage.

**Ajouter un défi** : une entrée dans `DEFIS` (`creer`, `lire`, `bot`, `juger`), une manette du même nom dans `public/defis.js`, une scène dans `Vivants` (`public/tv.js`), une couleur dans `FAM` (`public/outils.js`), et son nom dans `FAMILLES` (`lib/bete.js`).
- Atelier de création : `lib/atelier/agents.js` (styles, ambiances, contrat d'un jeu et consignes du concepteur, du développeur, du correcteur et du relecteur ; la règle d'équilibre y est écrite), `lib/atelier/index.js` (file d'attente, parties simulées, contrôle des écrans, versions), `lib/atelier/moteur.js` et `bac.js` (le code créé tourne dans un processus séparé, sans fichiers ni réseau, avec temps et mémoire limités), `lib/atelier/salon-cree.js` (une partie). Côté écran : `public/atelier.js` (créer), `public/cree.js` (jouer), `public/kit.js` (la seule boîte à outils que voit un jeu créé, dans un cadre isolé). Les jeux créés sont dans le dossier de données, sous `jeux/`. Tests : `outils/atelier.test.js`.
- `server.js` ne fait que lancer et surveiller `serveur.js`, le vrai serveur, pour pouvoir redémarrer depuis l'application.
- Bande son : `public/musique.js` compose tout en direct (un style par entrée de `STYLES`, cinq humeurs chacun). `lib/musique.js` dit quel style va à quel jeu et retient le choix de l'hôte ; un jeu donne le sien avec `JEUX[jeu].musique`. L'humeur suit la phase, ou `humeur` dans la vue du salon. Tests : `outils/musique.test.js`.

## Application à double-cliquer

`npm run application` fabrique dans `dist/` celle du système où l'on est : installateur Inno Setup sous Windows, image disque sur Mac, AppImage sous Linux. Elle contient les sources telles quelles et le Node officiel, dont la signature est conservée : c'est elle que les pare-feu reconnaissent.

- `lanceur.js` est ce que lance l'icône : si LAIP tourne déjà, il ouvre sa page ; sinon il choisit le dossier de données, s'occupe du pare-feu (`lib/pare-feu.js`, Mac et Linux) et charge `server.js`. Un redémarrage pour mise à jour ne repasse pas par lui : aucun onglet de plus.
- Sous Windows, l'installateur appelle `outils/pare-feu.ps1` avec la règle « LAIP (application) ».
- `.github/workflows/application.yml` fabrique les trois, les installe et y joue (`outils/application/essai.js`) sur de vraies machines à chaque modification qui les touche. Les fichiers se récupèrent en bas de la page de l'exécution.
- **Publier** : monter la version dans `package.json`, fusionner, puis `git tag v0.7.0 && git push origin v0.7.0` avec cette version. Les Releases se remplissent seules.
- La voix Supertonic n'est pas dans l'application : elle demande les sources.
- Tests : `node --test outils/lanceur.test.js`.

## Voix

`lib/voix.js` choisit le moteur : Supertonic 3 (local, dix voix, licence dans l'archive du modèle) si le paquet facultatif `sherpa-onnx-node` et le modèle sont là, sinon la voix française de Windows, sinon celle du navigateur. Le modèle (129 Mo) se décompresse dans `voix/`, à la racine du projet ou à côté, ou ailleurs avec `LAIP_VOIX=<dossier>` : <https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2>. Les nombres sont écrits en lettres avant la lecture (`prononcer`).

## Pages périmées

Le serveur envoie sa version avec chaque état. Une page plus ancienne se recharge une fois (`Fraicheur`, outils.js), puis propose un bouton. Tout nouveau script s'ajoute dans index.html avec `?v=__VERSION__`.

## Affiches

`Affiches.de(jeu)` (affiches.js) dessine l'entrée d'un jeu. Un module fournit la sienne avec `Modules[jeu].affiche()` : un SVG de 320 × 150, fond opaque, sans texte, identifiants préfixés par le jeu.

## La Bête : le tour, le décompte et le retour au plateau (depuis la 0.6)

Un tour enchaîne les phases `tour`, `de`, `intro`, puis `depart` (3, 2, 1), `defi` et `manche` autant de fois que nécessaire, `resultat`, `retour` (les pions avancent), et parfois `mutation`, `regle` ou `evenement`. Pendant un mini-jeu, la télé quitte le plateau et passe en plein écran.

- `synchro: true` dans une entrée de `DEFIS` : un 3, 2, 1 commun avant chaque manche. À mettre seulement si la vitesse compte et si le mini-jeu n'a pas déjà son propre départ. Le contenu du défi n'est pas envoyé avant la fin du décompte.
- `salon.faits` : les performances surprenantes, par rapport à ce que chacun fait d'habitude. La Bête et l'IA ne commentent qu'à partir de là ; `choisirSujets` (lib/ia.js) choisit de qui l'on parle, en donnant moins de chances à ceux dont on vient de parler. Les alias J1, J2 sont mélangés à chaque demande.
- `public/relief.js` : le plateau vu de trois quarts, en SVG calculé, sans WebGL. Retour automatique au plateau plat si le dessin échoue ou après trois mesures de suite sous 18 images par seconde. `/tv?plat` force le plat, et l'organisateur peut le choisir dans les réglages.
- `Capteurs.roulis` : l'angle du téléphone tenu comme un volant, positif à droite, sans tremblement (gyroscope et pesanteur ensemble).

## Culture générale

`lib/questions-base.js` contient les questions livrées : une ligne par question, rangée par thème. `lib/questions.js` choisit laquelle poser et prépare la commande passée à Claude.

- Une question déjà vue par quelqu'un de la table ne revient que lorsque tout le reste a été vu, la plus ancienne d'abord. Cette mémoire est gardée par joueur dans la base (`questions_vues`).
- Le thème est tiré avant la question, et un thème ne revient pas dans les dix questions suivantes.
- Claude ne choisit pas ses sujets : le jeu lui impose le thème, le terrain, la forme et la difficulté, et lui donne les réponses déjà prises. Il relit ensuite ses propres questions sans voir les réponses ; celles où il se contredit, mal écrites ou devinables à leur forme sont jetées, et `soigner` écarte aussi les choix qui contiennent une explication. Le journal dit combien tombent, et pourquoi. Les autres sont gardées pour toutes les soirées (`questions`). Au-delà de soixante questions inédites pour la table, le jeu ne lui en demande plus.
- Le modèle local n'écrit pas ces questions : il invente trop souvent les faits.
- Essais : `node --test outils/questions.test.js`. Variété sur quarante soirées : `node outils/questions-mesures.js 40 12`.

## Mesurer La Bête

`node outils/bete-mesures.js 50 4 normal` joue cinquante parties entières et donne la fréquence des attaques, le gain moyen du défi spécial et les gorgées par joueur, en mode normal et corsé.

`node outils/defis-mesures.js` donne les cases gagnées par joueur et par mini-jeu. Repère : deux cases par joueur en moyenne. Essais propres à La Bête : `node --test outils/bete.test.js outils/capteurs.test.js`.

## Effets et pause (depuis la 0.6)

Tout est dans `public/effets.js` (téléphone et télé) et `lib/salon.js` (PC). Un jeu n'appelle jamais `navigator.vibrate` lui-même.

**Vibrations.** `Effets.vibrer(nom)` avec `touche`, `bien`, `rate`, `choc`, `alerte`, `peine`, `coeur`, `peur`, `fin`, ou une durée, ou un motif `[200, 80, 200]`. Le joueur peut les couper. Sur iPhone, `navigator.vibrate` n'existe pas : l'écran tremble et le haut-parleur bourdonne, sans rien faire de plus. D'iOS 17.4 à 26.4, un interrupteur caché ajoute une vraie petite secousse ; Apple l'a fermé en 26.5. Les résultats (`resultat.lignes`), la fin de partie et le tour d'un défi vibrent déjà pour tous les jeux (`Effets.ressentir`).

**Cris** (ni musique, ni parole). `Effets.cri(nom, force)` avec `cri`, `rugissement`, `grognement`, `strident`, `impact`, `explosion`, `sursaut`, `rire`, `ricanement`, `hurlement` (loup), `rale` (mort-vivant), `murmure`, `sifflement`, `craquement`, `coeur`, `porte`. Chacun varie à chaque appel. Aucun ne doit dépasser 1 en crête : `tordre` et le limiteur ne servent qu'à arrondir. Les étapes communes (annonce, résultat, pénalité, fin) ont déjà les leurs, dans `Effets.ressentir`. Le son s'endort après 6 secondes de silence : appeler `Son.reveiller()` avant de jouer soi-même sur `Son.ctx`. L'option commune `cris` (0 coupés, 1 normaux, 2 à fond) est déjà appliquée. À jouer sur chaque téléphone et sur la télé sonore : `if (Son.actif || !tele) Effets.cri(…)`, donc hors du code réservé à `Son.actif`. Chacun peut les couper sur son téléphone (« Cris sur ce téléphone »). Le son d'un téléphone s'ouvre à son premier toucher.

**Apparition plein écran.** `Effets.surgir({ visage: 'bete' | 'zombie' | 'spectre', svg, cri, texte, muet })`. Une seconde, au plus une toutes les 2,5 s, jamais de clignotement ; chacun peut la refuser. À garder pour les moments rares, sinon elle ne surprend plus.

**Depuis le PC.** `salon.effet({ cri, vibre, surgit, texte, pour: [id] })`. Sans `pour`, l'effet est pour tout le monde et le cri sort de tous les téléphones ; avec `pour`, seuls ces téléphones réagissent, et l'écran sonore joue le cri.

**3, 2, 1.** `var annuler = Effets.decompte(fin, { de: 3, pas: 800, titre, go: 'GO', dans: element })`. `fin()` est appelée au « GO ». S'arrête avec la pause. Le PC doit compter la durée du décompte dans celle du défi.

**Pause.** N'importe quel joueur touche l'icône ; n'importe qui reprend. Le voile, le nom, le bouton et le 3, 2, 1 de reprise sont communs : un jeu ne dessine rien.
- Icône : mettre `Pause.bouton()` dans l'en-tête, juste avant « Menu de la partie » (44 × 44). Sans elle, une icône flottante est posée en haut à droite.
- PC : le jeu définit `basculerPause()`, qui fige son moteur (pose `this.pause = { … }`) puis le relance (`this.pause = null`). `salon.pause` ne se lit que par sa valeur vraie ou fausse. `demanderPause`, `etatPause` et le décompte ne se redéfinissent pas. Si la phase se joue avec les mains et ne s'appelle pas `defi`, `jeu` ou `cree`, redéfinir `vif()`.
- PC : pour un délai pendant le jeu, `this.plusTard(ms, f)` au lieu de `setTimeout`. Refuser les actions quand `this.pause` est posé.
- Téléphone : `Pause.performance.now()`, `Pause.setTimeout`, `Pause.setInterval`, `Pause.requestAnimationFrame` s'arrêtent avec la pause. Dans `defis.js`, les noms habituels y sont déjà reliés. `Date.now()` ne s'arrête pas.

**Versions d'un jeu.** Modifier un jeu, le sien, celui d'un autre ou un jeu livré, le fait évoluer lui-même : même nom, numéro de version interne (`version` : la plus récente, essayée par son créateur et par le `pilote`, le dernier à l'avoir modifiée ; `versionPublique` : celle de tous). Chaque entrée de `versions` garde règles, équilibre et nombre de joueurs, et se reprend depuis la fiche du jeu. Un jeu de `offerts/` porte `livree`, la version de LAIP reçue : pour livrer une évolution, augmente `version` dans son `jeu.json`. Elle prend la place si personne n'a modifié le jeu, sinon elle est proposée (`proposee`) sans rien écraser. Les copies d'avant la 0.7 (`inspire`) rejoignent leur jeu d'origine au démarrage quand elles sont parties de la version jouée.

**Jeux de l'atelier.** `kit.vibrer(ms, cle)` et `kit.cri(nom, cle)`. La pause y est automatique. En temps réel : `cadence: 20`, `kit.manche(cle, rappel, { flottant: true })`, et un canevas d'au moins 500 unités de large. `offerts/sumo-neon/ecran.js` montre comment glisser d'une vue à l'autre sans à-coups.

Essais : `node --test outils/pause.test.js`.

## Marathon : des mini-jeux à la suite, sans plateau

`lib/marathon.js` et `public/marathon.js`. L'hôte choisit les jeux (Surprise, Nerveux, Bluff et culture, ou un par un, au hasard ou dans son ordre), la longueur (5 à 40 épreuves, ou 30 minutes à 2 heures) et les manches. Aucun mini-jeu n'est recopié. C'est un combat, chacun pour soi : un défi ajouté à `DEFIS` y arrive tout seul s'il a une `perf` (donc un classement) et n'est pas collectif. Quatre autres y sont aussi, avec leur propre barème (`COMBATS`, `CONSIGNES` et `combattre()` dans `lib/marathon.js`) : Menteur, La bombe, Gribouille et L'imposteur. Aucune épreuve ne peut donner des points à toute la table.

Un grand jeu (Labyrinthe, Évasion, L'ascenseur) se joue en une manche, dans un salon caché à l'intérieur de la partie. Pour qu'un nouveau jeu puisse servir d'épreuve, il suffit de donner ses réglages : `JEUX[jeu].epreuve = { tours: 1 }` et, si on veut, `JEUX[jeu].icone`. Il doit finir par `finir()` et remplir `classement` avec des places.

Équilibre (`JOKER` et `MARATHON` dans `lib/equilibre.js`) :
- Le barème est celui de La Bête : 4 points au premier, 0 au dernier, 2 en moyenne.
- Joker : résultat × 2, moins 2 points. Pour un joueur moyen, 2 × 2 − 2 = 2, donc aucun gain au hasard : il récompense celui qui connaît ses points forts. Un par tranche de 5 épreuves, non cumulable, et seulement là où l'on est classé.
- Finale : le dernier cinquième compte double. Un grand jeu aussi, sans se cumuler avec la finale. Les ex æquo d'un grand jeu se partagent les points de leurs places.
- Le dernier ne marque jamais, même à plusieurs. Une égalité générale ne rapporte rien et rend les jokers. Si toute la table bat un seul joueur (bombe, menteur, imposteur), lui perd 4 points et les autres n'en marquent aucun : l'écart est le même qu'entre un premier et un dernier.
- Tout le monde joue à chaque épreuve. Les rôles à part (menteur, gage, première bombe) tournent.

Mesures : `node outils/marathon-mesures.js [parties] [joueurs] [longueur]`, par exemple `400 4 e20`. Essais : `node --test outils/marathon.test.js`.

## Les mini-jeux d'attention, le temps et les capteurs

- `chrono: true` : le mini-jeu dure `d.public.secondes`, et la barre de temps montre exactement ce temps. Le PC attend 1,5 seconde de plus (`MARGE`, `lib/salon.js`) pour recevoir les réponses. Sur le téléphone, `d.deja` dit combien de secondes sont passées si la page a été rechargée. `arrive(rep)` donne le moment où un joueur IA finit en avance.
- `public/attention.js` tire les épreuves (sauts du bouton, yeux et pièges, sommeil de la Bête, ordres) à partir d'une graine envoyée par le PC : tous les écrans jouent la même. `outils/attention-mesures.js` y fait jouer des mains attentives, pressées ou aveugles : l'attentif doit gagner, celui qui tape sans regarder doit finir dernier.
- Barème : une faute coûte deux bonnes touches, donc taper au hasard ne paie qu'au-dessus de deux chances sur trois. Dans Crève les yeux, mourir divise par deux : c'est toujours au moins la moitié du total, même à la dernière seconde. Dans Pas de loup, rester une demi-seconde de trop rapporte 4 mètres et en coûte 15 trois fois sur quatre.
- `objectif({ … })` (`lib/defis.js`) fabrique un « atteins ce nombre sans le dépasser » : sans marge au doigt, 8 % en secouant.
- `mouvement: true` réserve un mini-jeu aux tables dont tous les téléphones connectés ont activé leurs capteurs (`permet()` dans `lib/salon.js`).
- `essai: 'micro' | 'camera' | 'mouvement'` ajoute à l'écran des explications de quoi l'autoriser et l'essayer (`Essai`, `public/outils.js`). Pour le micro et la caméra, cet écran attend jusqu'à 35 secondes, ou que tout le monde soit prêt. Le flux est coupé dès la fin du mini-jeu.

## Le classement d'un mini-jeu

`perf` donne une note à la réponse, et cette note seule fait la place. Elle suit ce que le joueur voit : millisecondes, pourcentage, nombre de clics, écart à la cible, bonne réponse puis temps. Le passé du joueur n'y entre pas : la difficulté se règle sur le niveau moyen de la table (`niveau` dans `lib/defis.js`), et tout le monde joue la même épreuve. À plusieurs manches, on additionne les places, puis la performance départage. Les ex æquo se partagent les gains de leurs places.

Le résultat montre toujours la valeur : `texte` sur chaque ligne (« 7,21 s, à 0,21 s près »), `bref` dès qu'il y a plusieurs manches (« 7,21 s (écart 0,21 s) »), et `rappel: { q, r }` pour la question ou la cible et sa réponse, affiché manche par manche. Un nouveau mini-jeu classé doit avoir son échelle dans `ECHELLES` (`outils/marathon.test.js`), sinon l'essai échoue.

## L'atelier : comment un jeu est bon du premier coup

Quatre étages, du moins cher au plus cher :

1. **Le savoir-faire** (`lib/atelier/savoir/*.md`) : le contrat technique, et une fiche par sujet (leçons des vraies soirées, équilibre, télé et téléphone, dessin, temps réel, tours, textes, secrets). `STYLES` dans `agents.js` dit quelles fiches vont à quel style. Changer ce que l'atelier sait faire, c'est changer une fiche.
2. **Les modèles** (`lib/atelier/exemples/`) : le développeur les imite, donc leur soin fixe le niveau.
3. **Les contrôles** (`controles.js`, `bac.js`, `public/essai.js`), sans appel à Claude : bilan de chaque manche (vraie valeur, gains dans l'ordre du classement, le dernier à zéro, somme juste), temps affiché égal au temps réel, 3, 2, 1 avant la vitesse, un robot habile bat des maladroits, un joueur inactif perd, télé, téléphone, petit téléphone et mode social examinés.
4. **Le relecteur** voit le code, les mesures et quatre images de la partie (`photos.js`), puis le correcteur applique ses remarques par remplacements ciblés.

Un jeu créé porte `contrat: 2` ; ceux d'avant gardent leurs anciens contrôles. `social: true` dit que ses écrans connaissent le mode social (`kit.social`).

- `node outils/atelier-controle.js [dossier] [style] [images]` : les contrôles et les images, sans Claude.
- `node outils/atelier-creer.js <style> <ambiance> "<demande>" <dossier>` : une vraie création de bout en bout, 4 à 8 appels à Claude.
- Nouveau défaut vu en soirée : une ligne dans la fiche, et un contrôle si une machine peut le voir, avec son essai.
