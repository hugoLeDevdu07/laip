# LAIP : guide de développement

Installer et jouer : voir le [README](../README.md).

- `server.js` : serveur web, comptes, diffusion en direct (Server-Sent Events + requêtes POST).
- `lib/salon.js` : le déroulé d'une partie. `lib/defis.js` : les mini-jeux, leurs formats (solo, duel, équipes, collectif) et leur nombre de manches propre (une seule en solo). `lib/equilibre.js` : dés, gains et cartes justifiés par leur espérance ; toute nouvelle récompense doit y trouver sa place, et `outils/equilibre.test.js` la vérifie. `lib/voix.js` : la voix, faite par Windows. `lib/bete.js` : la Bête et son langage de règles.
- `lib/memoire.js` : ce qui est retenu de chaque joueur. `lib/ia.js` : Claude Code et le modèle local. `lib/contenu.js` : questions, votes et gages.
- `public/` : l'interface, sans étape de construction. Syntaxe ES2017 pour les vieux navigateurs de télé.

Lancer : `npm install`, puis `npm start` (Node 22.13 ou plus). Tests : `npm test`.

Variables : `PARTY_PORT` (7777 ; le HTTPS prend le suivant), `PARTY_DONNEES` (dossier de la base), `PARTY_CLAUDE` (chemin de la commande claude), `PARTY_DEFIS=gage,bluff` (impose les défis, pour la mise au point), `PARTY_FORMATS=duel,solo` (impose les formats), `PARTY_TEMPO=0.2` (accélère).

**Ajouter un jeu entier**, avec son propre moteur : une classe qui hérite de `Salon` et s'inscrit dans `JEUX` avec `classe` (voir `lib/evasion.js`), et un module `Modules[jeu]` (`attente`, `telephone`, `tele`) dans `public/`. `JEUX[jeu].section` la range dans une section (voir « Les sections de jeux »). En temps réel, `pf.trame` diffuse vingt images par seconde et l'action `jeu` remonte les commandes à `s.action(id, v)`.

- Évasion (identifiant interne `zombies`) : `lib/zombies-lieu.js` (la distillerie tirée au sort, chemins, ligne de vue), `lib/zombies-monde.js` (une manche : bruit, vue, morsures, objets, zombies et joueurs IA, sans réseau), `lib/zombies-niveaux.js` (les six lieux et leur nouveauté, et leurs réglages : pour en ajouter un, une entrée dans `EFFETS` et `NIVEAUX`, son écart dans `ECARTS` de `zombies-modes.js`, sa règle dans `zombies-monde.js`, son thème et sa scène dans `zombies-dessin.js`), `lib/zombies-modes.js` (les cinq modes : combien de zombies, la part de fuyards dehors visée, la difficulté qui l'atteint, et l'adaptation au groupe), `lib/zombies.js` (camps, manches, choix du lieu, points), `public/zombies-corps.js` (murs et déplacements, le même code sur le PC et les téléphones), `public/zombies-dessin.js` (décor, personnages, affiche), `public/zombies.js` et `public/zombies.css`. Tests : `outils/zombies.test.js`. Équilibre (valeur des objets, chances et points par camp, calage de la difficulté) : `node outils/zombies-mesures.js`. Il se règle avec des joueurs simulés aussi maladroits que de vraies personnes (`GAUCHE`), jamais avec les joueurs IA.
- Labyrinthe (identifiant interne `evasion`, son premier nom) : `lib/evasion-monde.js` (labyrinthe, chasseuses, bonus, sans réseau), `lib/evasion.js` (camps, manches, scores), `public/evasion.js` et `public/evasion.css`. Tests : `outils/evasion.test.js`. Équilibre (valeur des bonus, chances et points par camp) : `node outils/evasion-mesures.js`.

- Spiritueux : `lib/spiritueux-monde.js` (une séance : le verre, le souffle, les mains glacées, les joueurs IA, sans réseau), `lib/spiritueux-points.js` (les points et leur justification), `lib/spiritueux-contenu.js` (questions et défis, par niveau), `lib/spiritueux.js` (manches, accusation, défis, pénalités, mémoire de l'esprit), `public/spiritueux-dessin.js` (table, film de la séance, image d'entrée), `public/spiritueux.js` et `.css`. Le PC ne donne la proie qu'à son propriétaire. Tests : `outils/spiritueux.test.js`. Équilibre (pousser fort ou se cacher) : `node outils/spiritueux-mesures.js`.
- L'ascenseur : `public/ascenseur-monde.js` (les étages, partagé par le serveur et les écrans : même graine, mêmes gens), `lib/ascenseur.js` (descentes, sonnerie, scores, joueurs IA), `public/ascenseur-dessin.js` (personnages, vue de la cabine, image d'entrée), `public/ascenseur.js` et `.css`. Le téléphone joue sans attendre le Wi-Fi et annonce l'instant où il a fermé ; le serveur recalcule le résultat. Se joue seul (`min: 1`). Tests : `outils/ascenseur.test.js`. Pièges : chaque descente en contient le même paquet, dans un autre ordre (`programme`), et `place(E, g, t)` dit où est chacun ; un nouveau piège s'ajoute là, avec un temps de réaction d'au moins 0,55 s que l'essai vérifie. Le niveau « doux » (`tirage.calme`) n'en a pas. `E.tueur` est le monstre qui entre, les autres ne font que passer. Équilibre (attendre ou fermer, débutant ou expert) : `node outils/ascenseur-mesures.js`.
- Grillé ! (identifiant interne `toz`), questions de soirée façon Toz : `lib/toz/*.js` (les questions, une par ligne, en quatre paquets : `doux`, `soiree`, `sexe`, `alcool`), `lib/toz/base.js` (lecture et identifiants), `lib/toz/regles.js` (les barèmes et leur justification), `lib/toz.js` (déroulé, accords, joueurs IA), `public/toz-dessin.js` (guimauves, feu, image d'entrée), `public/toz.js` et `.css`. Le paquet `sexe` ne sort que si chaque joueur est majeur et a dit oui sur son téléphone ; l'accord se retire à tout moment et aucune réponse n'est enregistrée. Ajouter une question : une ligne dans le bon paquet, puis `node --test outils/toz.test.js` (doublons, typographie, contenu interdit). Équilibre : `node outils/toz-mesures.js`.

- Undercover : `lib/undercover-mots.js` (512 paires de mots en 12 thèmes ; une ligne = écart 1 à 3, `b` bar ou `c` corsé, les deux mots, des indices communs puis propres à chaque mot pour les joueurs IA), `lib/undercover-caprices.js` (les consignes de la Bête dès le deuxième tour ; à l'écrit, chacune a sa vérification `ok` et son refus `non`, et les joueurs IA y répondent avec `PASSE_PARTOUT`), `lib/francais.js` (dictionnaire de 383 000 formes : nature d'un mot, et `repete` qui refuse un mot déjà dit même au pluriel, conjugué ou mal écrit ; données sous licence LGPL-LR dans `lib/francais/`, fabriquées par `outils/dictionnaire.js`), `lib/undercover-regles.js` (civils, imposteurs et Mr. White en option dès 5 joueurs, rôles par nombre de joueurs, points, vote, comparaison des mots, sans réseau), `lib/undercover.js` (la partie), `public/undercover.js` et `.css` (écrans et image d'entrée). Le mot secret ne part que vers le téléphone de son joueur : ni la télé, ni la voix, ni les autres téléphones ne le reçoivent avant le bilan de la manche, et la voix ne le lit jamais. Tests : `outils/undercover.test.js` (base sans doublon ni indice qui trahit, équilibre, français, caprices, fuites, parties entières de 3 à 12). Équilibre (chances et points par camp) : `node outils/undercover-mesures.js`. À voix haute, les joueurs IA n'entendent pas la table : leur vote penche 1,5 fois vers un vrai imposteur pour ne pas être du pur hasard ; avec les indices écrits, ils jugent seulement ce qui est écrit. Troisième façon de donner un indice, le dessin (`table.indices: 'dessin'`) : phases `dessin` (tous à la fois) puis `expo` (un par un) ; `lib/pictos.js` donne aux joueurs IA un petit dessin par idée, `DESSINES` les consignes de la Bête propres au dessin, et `ia.regarder` fait regarder les dessins des humains à Claude pour le vote des joueurs IA. La feuille à dessiner (`feuilleDessin`, dans `outils.js`) est la même que celle de Gribouille.
- La Guerre des comptoirs (`comptoirs`) : `lib/comptoirs-monde.js` (la rue, les troupes, les époques et le patron IA, sans réseau), `lib/comptoirs.js` (programme des duels, paris, votes, points, pénalités), `public/comptoirs-dessin.js` (personnages, bars, décors, image d'entrée), `public/comptoirs.js` et `.css`. Le serveur envoie dix images par seconde ; les écrans lissent. Se joue seul (`min: 1`). Tests : `outils/comptoirs.test.js`. Équilibre : `node outils/comptoirs-mesures.js triangle|strategies|niveaux|durees|libre|choix`, à relancer après tout réglage.
- Colosse (`colosse`) : `public/colosse-corps.js` (les formes des trois géants, leur squelette et leurs prises, partagés par le PC et les écrans), `lib/colosse-monde.js` (la grimpe, la couronne, les gifles, la secousse, la marée, la braise, les objets et les joueurs IA, sans réseau), `lib/colosse.js` (manches, points, pénalités), `public/colosse-dessin.js` (la 3D : chaque géant est sculpté au chargement à partir de ses formes, puis animé par ses os), `public/colosse.js` et `.css`. `trois.js` n'est chargé qu'au début d'une partie. L'image s'allège d'elle-même si l'écran ne suit pas, et une carte à plat remplace la 3D quand elle est impossible. Vingt images par seconde. Pour ajouter un géant : ses formes et ses prises dans `colosse-corps.js`, son lieu dans `LIEUX` et `DECORS`, son nom dans `GEANTS`. Après tout réglage : `node outils/colosse-mesures.js`.
- Minuit moins cinq (`noel`) : `public/noel-piste.js` (la tournée, l'œil du chat, les ordres du sapin et les côtés de la cheminée, tirés d'une graine : le PC et les écrans fabriquent les mêmes), `lib/noel-monde.js` (vol, livraisons, poussées, coups d'épaule, vent, fusées, objets, six épreuves et joueurs IA, sans réseau), `lib/noel.js` (tournées, points, pénalités), `public/noel-modeles.js` (tous les modèles, une géométrie par objet), `public/noel-dessin.js` (la scène : vol, un plateau par épreuve, podium), `public/noel.js` et `.css`. La télé a les ombres et la lumière qui déborde ; un téléphone reçoit des modèles allégés, et l'image baisse seule sa finesse. Pour ajouter une épreuve : sa durée dans `EPREUVES` et son lieu dans `LIEUX` (`noel-piste.js`), ses règles et son joueur IA dans `noel-monde.js`, son plateau dans `SCENES` (`noel-dessin.js`), ses commandes dans `EP` et son texte dans `JEU` (`noel.js`). Après tout réglage : `node outils/noel-mesures.js 60`.
- Le Dernier Wagon (`wagon`) : `public/wagon-train.js` (le train et l'horaire de la nuit, tirés d'une graine : le PC et les écrans fabriquent les mêmes), `lib/wagon-monde.js` (course, coups, butin, dirigeable, wagons qui lâchent, dangers, inspecteur, objets et joueurs IA, sans réseau), `lib/wagon.js` (répétition avant la première nuit tant qu'un humain n'a jamais hissé une pièce, nuits, points, pénalités, trame envoyée vingt fois par seconde), `public/wagon-modeles.js` (personnages, wagons, locomotive), `public/wagon-decor.js` (les trois paysages, tunnel, vague, gare), `public/wagon-dessin.js` (la scène, la caméra, les effets), `public/wagon.js` et `.css`. L'éclairage des wagons est calculé dans la matière, avec la teinte de chaque salon. `node outils/wagon-mesures.js` mesure ce que valent les coups, les objets, le levier et les coffres. Un nouveau danger : l'annoncer d'au moins deux secondes, et un geste doit toujours le parer (`outils/wagon.test.js` le vérifie).
- Pas chez moi ! (`volcan`) : `public/volcan-terre.js` (l'île tirée d'une graine, les coups de pelle, la lave et la durée du film : le PC et les écrans calculent la même coulée), `lib/volcan-monde.js` (coups secrets, éruption, récolte, joueurs IA sans réseau ; le coupable d'une brûlure est trouvé en rejouant la coulée sans ses coups), `lib/volcan.js` (volcans, tours, points, pénalités ; les coups ne partent que vers leur auteur), `public/volcan-modeles.js` (cases, lave, vignes, chèvres), `public/volcan-dessin.js` (la scène, la caméra, le film de l'éruption, l'affiche), `public/volcan.js` et `.css` (télé et téléphone). Mesures : `node outils/volcan-mesures.js [ile|talent|styles|cartes|suspense] [îles] [joueurs]`. Équilibre mesuré entre joueurs IA : 35 à 40 bouteilles par île, de 50 à 70 % des pieds brûlés le sont à cause d'un autre joueur, l'adroit gagne 67, 43 et 18 % des îles à 2, 4 et 8 contre des joueurs moyens. Parts de victoire de qui n'a qu'une seule carte, à 2, 4 et 8 : bouchon 52, 21 et 7 %, procession 43, 20 et 6 %, grande cuvée 44, 25 et 16 % ; sans carte du tout, 29, 11 et 4 %.
- Porcelaine (`porcelaine`) : `public/porcelaine-piste.js` (le parcours tiré d'une graine et la place de chaque piège à l'instant t : le PC et les écrans calculent les mêmes), `lib/porcelaine-monde.js` (moteur, une fonction par épreuve, casse et recollage, joueurs IA, sans réseau), `lib/porcelaine.js` (courses, points, pénalités, trame envoyée vingt fois par seconde), `public/porcelaine-modeles.js` (vaisselle, figurines, atlas de motifs peint à la main, vernis et fêlures d'or), `public/porcelaine-dessin.js` (la scène, un panneau par joueur sur une seule scène, la caméra, la lumière), `public/porcelaine.js` et `.css` (manette et paravent de la télé). Sur le téléphone, la figurine se déplace et saute sans attendre le PC (`devancer`), avec les mêmes lois que le moteur : si l'une change, changer l'autre. `node outils/porcelaine-mesures.js` mesure la durée et les fautes de chaque épreuve, la part de victoires d'un joueur habile et ce que vaut courir sur le fil. Un tapis roulant est un piège `tapis` (`s`, `f`, `v` en m/s, négatif : il recule). Tomber dans le vide passe par `tomber`, qui dure `REGLES.vide` et se retire de la peine. Les chocs de la barque (`heurte`) et l'équilibre du fil (`poussee`, `balancer`) sont partagés : le téléphone les calcule aussi, et l'écume dessinée au pied d'un sucre est la zone de choc. On secoue seulement devant la télé ; quand on regarde son téléphone, on glisse le doigt de haut en bas. Un jeu qui écoute pendant la partie doit dire `micro: true` dans sa vue, sinon `Essai.suivre` referme le micro à l'étape suivante. Ajouter une épreuve : sa longueur et ses pièges dans `EPREUVES` et `FAIRE`, sa fonction et son joueur IA dans le moteur, son décor dans `BATIR`, sa manette dans `A2`, son texte dans `JEU`, son pictogramme.
- Le Roi Carnaval (`carnaval`) : `public/carnaval-route.js` (quartiers, points à frapper, conduite d'une caisse : le PC et le téléphone suivent la même loi), `lib/carnaval-monde.js` (moteur sans réseau : élan, farandole, carambolage, coups, fuite, cage, attaques du Roi, Arlequins, joueurs IA), `lib/carnaval.js` (quartiers, flambeaux, brasier, médailles, pénalités, trame envoyée vingt fois par seconde), `public/carnaval-modeles.js` (matière papier mâché, caisses, grosses têtes, objets), `public/carnaval-roi.js` (les trois corps du Roi), `public/carnaval-decor.js` (les trois quartiers, un tronçon de 96 m répété), `public/carnaval-dessin.js` (la scène, la caméra, les effets), `public/carnaval.js` et `.css`. Le monde ne se courbe qu'à plus de 9 m derrière le Roi : là où l'on joue, tout est plat, et une marque au sol est exactement la zone de choc. Le Roi arrache les guirlandes en passant (`uRoi`) : rien ne cache la course. `node outils/carnaval-mesures.js` mesure, avec des mains maladroites et non avec les joueurs IA, la part de victoires et ce que vaut chaque habitude ; `caler` cherche les forces du Roi à recopier dans `FORCES`. Ajouter une attaque : une méthode du moteur et son poids dans `attaquer`, une marque au sol d'au moins 0,8 s, sa ligne dans `peril` (joueurs IA) et dans `conseil` (téléphone), et son essai dans `outils/carnaval.test.js`.

**Ajouter un défi** : une entrée dans `DEFIS` (`creer`, `lire`, `bot`, `juger`), une manette du même nom dans `public/defis.js`, une scène dans `Vivants` (`public/tv.js`), une couleur dans `FAM` (`public/outils.js`), et son nom dans `FAMILLES` (`lib/bete.js`).
- Atelier de création : `lib/atelier/agents.js` (styles, ambiances, contrat d'un jeu et consignes du concepteur, du développeur, du correcteur et du relecteur ; la règle d'équilibre y est écrite), `lib/atelier/index.js` (file d'attente, parties simulées, contrôle des écrans, versions), `lib/atelier/moteur.js` et `bac.js` (le code créé tourne dans un processus séparé, sans fichiers ni réseau, avec temps et mémoire limités), `lib/atelier/salon-cree.js` (une partie). Côté écran : `public/atelier.js` (créer), `public/cree.js` (jouer), `public/kit.js` (la seule boîte à outils que voit un jeu créé, dans un cadre isolé). Les jeux créés sont dans le dossier de données, sous `jeux/`. Tests : `outils/atelier.test.js`.
- `server.js` ne fait que lancer et surveiller `serveur.js`, le vrai serveur, pour pouvoir redémarrer depuis l'application.
- Bande son : `public/musique.js` compose tout en direct (un style par entrée de `STYLES`, cinq humeurs chacun). `lib/musique.js` dit quel style va à quel jeu et retient le choix de l'hôte ; un jeu donne le sien avec `JEUX[jeu].musique`. L'humeur suit la phase, ou `humeur` dans la vue du salon. Tests : `outils/musique.test.js`.

## Application à double-cliquer

`npm run application` fabrique dans `dist/` celle du système où l'on est : installateur Inno Setup sous Windows, image disque sur Mac, AppImage sous Linux. Elle contient les sources telles quelles et le Node officiel, dont la signature est conservée : c'est elle que les pare-feu reconnaissent.

- `lanceur.js` est ce que lance l'icône : si LAIP tourne déjà, il ouvre l'écran télé ; sinon il choisit le dossier de données, s'occupe du pare-feu (`lib/pare-feu.js`, Mac et Linux) et charge `server.js`. Un redémarrage pour mise à jour ne repasse pas par lui : aucun onglet de plus.
- Sous Windows, l'installateur appelle `outils/pare-feu.ps1` avec la règle « LAIP (application) ».
- `.github/workflows/application.yml` fabrique les trois, les installe et y joue (`outils/application/essai.js`) sur de vraies machines à chaque modification qui les touche. Les fichiers se récupèrent en bas de la page de l'exécution.
- **Publier** : monter la version dans `package.json` et fusionner dans main. Si cette version n'est pas encore dans les Releases, GitHub fabrique, essaie et publie les trois fichiers. Si l'essai Mac est annulé faute de machine libre, relancer les tâches en échec depuis la page de l'exécution.
- La voix Supertonic n'est pas dans l'application : elle demande les sources.
- Tests : `node --test outils/lanceur.test.js`.

## Voix

`lib/voix.js` choisit le moteur : Supertonic 3 (local, dix voix) si le paquet facultatif `sherpa-onnx-node` et le modèle sont là, sinon la voix française de Windows, sinon celle du navigateur. L'application contient le moteur ; le modèle (129 Mo) s'installe d'un clic, dans `voix/` du dossier des données (`lib/voix-modele.js` : adresse et empreinte). Il n'est pas livré avec LAIP : sa licence OpenRAIL-M impose des usages interdits à transmettre à chaque destinataire, que l'on accepte ici directement auprès de l'éditeur. On peut aussi le décompresser dans `voix/`, à la racine du projet ou à côté, ou ailleurs avec `LAIP_VOIX=<dossier>`, qui passe avant tout ; `LAIP_VOIX=` (vide) coupe les voix naturelles. Les nombres sont écrits en lettres avant la lecture (`prononcer`).

## Pages périmées

Tout joystick ou bouton qu'on tient passe par `Doigt.suivre` (outils.js) : un nouveau doigt prend toujours la main, et un doigt dont le téléphone a oublié d'annoncer le départ est relâché.

Le serveur envoie sa version avec chaque état. Une page plus ancienne se recharge une fois (`Fraicheur`, outils.js), puis propose un bouton. Tout nouveau script s'ajoute dans index.html avec `?v=__VERSION__`.

## Affiches

`Affiches.de(jeu)` (affiches.js) dessine l'entrée d'un jeu. Un module fournit la sienne avec `Modules[jeu].affiche()` : un SVG de 320 × 150, fond opaque, sans texte, identifiants préfixés par le jeu.

Un jeu de l'atelier devenu officiel a une vraie image, prise dans son décor 3D : `public/affiches/<jeu>.webp`, 1024 × 480, sans texte, moins de 100 Ko, et une ligne `photo(...)` dans `FIXES`. Sa couleur donne l'ambiance de la page. Le sujet reste au milieu : les bords sont parfois coupés. La même image avec le titre, pour la page du dépôt, va dans `docs/images/`.

## La Bête : le tour, le décompte et le retour au plateau (depuis la 0.6)

Un tour enchaîne les phases `tour`, `de`, `intro`, puis `depart` (3, 2, 1), `defi` et `manche` autant de fois que nécessaire, `resultat`, `retour` (les pions avancent), et parfois `mutation`, `regle` ou `evenement`. Pendant un mini-jeu, la télé quitte le plateau et passe en plein écran.

- `synchro: true` dans une entrée de `DEFIS` : un 3, 2, 1 commun avant chaque manche. À mettre seulement si la vitesse compte et si le mini-jeu n'a pas déjà son propre départ. Le contenu du défi n'est pas envoyé avant la fin du décompte.
- `salon.faits` : les performances surprenantes, par rapport à ce que chacun fait d'habitude. La Bête et l'IA ne commentent qu'à partir de là ; `choisirSujets` (lib/ia.js) choisit de qui l'on parle, en donnant moins de chances à ceux dont on vient de parler. Les alias J1, J2 sont mélangés à chaque demande.
- `public/relief.js` : le plateau vu de trois quarts, en SVG calculé, sans WebGL. Il reste en relief toute la partie. La caméra déplace l'image entière (`transform` sur le `svg`) : la carte graphique s'en charge, rien n'est redessiné. Après trois mesures de suite sous 18 images par seconde, le plateau s'allège (classe `leger` : plus de glissement ni de petits mouvements) sans jamais repasser à plat. Seuls `/tv?plat` et le réglage de l'organisateur donnent le plateau plat.
- La ponte : quatre œufs dans les huit cases derrière le meneur (`PONTE`, `lib/salon.js`), donc surtout pour ceux qui le poursuivent. Groupe serré : les œufs manquants tombent juste devant lui.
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

**Cris** (ni musique, ni parole). `Effets.cri(nom, force)` avec `cri`, `rugissement`, `grognement`, `strident`, `impact`, `explosion`, `sursaut`, `rire`, `ricanement`, `hurlement` (loup), `rale` (mort-vivant), `murmure`, `sifflement`, `craquement`, `coeur`, `porte`. Chacun varie à chaque appel. Aucun ne doit dépasser 1 en crête : `tordre` et le limiteur ne servent qu'à arrondir. Les étapes communes (annonce, résultat, pénalité, fin) ont déjà les leurs, dans `Effets.ressentir`. Le son s'endort après 6 secondes de silence : appeler `Son.reveiller()` avant de jouer soi-même sur `Son.ctx`. L'option commune `cris` (0 coupés, 1 normaux, 2 à fond) est déjà appliquée. À jouer sur chaque téléphone et sur la télé sonore : `if (Son.actif || !tele) Effets.cri(…)`, donc hors du code réservé à `Son.actif`. Chacun peut les couper sur son téléphone (« Cris sur ce téléphone »). Le haut-parleur à côté de l'icône de pause (`Son.bouton()`, déjà posé par `Pause.bouton()`) coupe tout le son d'un téléphone et rend la main à la musique d'une autre application : ne jamais créer un autre `AudioContext`, il lui échapperait. Le son d'un téléphone s'ouvre à son premier toucher.

**Apparition plein écran.** `Effets.surgir({ visage: 'bete' | 'zombie' | 'spectre', svg, cri, texte, muet })`. Une seconde, au plus une toutes les 2,5 s, jamais de clignotement ; chacun peut la refuser. À garder pour les moments rares, sinon elle ne surprend plus.

**Depuis le PC.** `salon.effet({ cri, vibre, surgit, texte, pour: [id] })`. Sans `pour`, l'effet est pour tout le monde et le cri sort de tous les téléphones ; avec `pour`, seuls ces téléphones réagissent, et l'écran sonore joue le cri.

**Réactions.** À la fin d'un défi, d'une manche et de la partie, chaque téléphone montre la même barre (`Reactions`, `public/reactions.js`), et les émojis s'envolent sur tous les écrans. Un jeu ne dessine rien : le PC dit quand la montrer (`Salon.peutReagir`), et un jeu dont les étapes ont d'autres noms redéfinit `momentsReaction()`. La barre prend 64 px en bas : `body.reagit` rétrécit les écrans fixes, un écran qui défile gagne une marge. Pour un jeu de l'atelier, c'est automatique quand sa vue porte un `bilan` ou la phase « resultat ». Les cinq smileys de la barre sont les mêmes partout : chaque joueur peut les changer depuis le hall, « + » ouvre les autres, et le PC accepte tout vrai smiley (`lib/reactions.js`, qui dit aussi lesquels comptent dans les goûts de la Bête). Aucun point, aucune pénalité ; six réactions au plus par personne toutes les trois secondes.

**3, 2, 1.** `var annuler = Effets.decompte(fin, { de: 3, pas: 800, titre, go: 'GO', dans: element })`. `fin()` est appelée au « GO ». S'arrête avec la pause. Le PC doit compter la durée du décompte dans celle du défi.

**Pause.** N'importe quel joueur touche l'icône ; n'importe qui reprend. Le voile, le nom, le bouton et le 3, 2, 1 de reprise sont communs : un jeu ne dessine rien.
- Icône : mettre `Pause.bouton()` dans l'en-tête, juste avant « Menu de la partie » (44 × 44). Sans elle, une icône flottante est posée en haut à droite.
- PC : le jeu définit `basculerPause()`, qui fige son moteur (pose `this.pause = { … }`) puis le relance (`this.pause = null`). `salon.pause` ne se lit que par sa valeur vraie ou fausse. `demanderPause`, `etatPause` et le décompte ne se redéfinissent pas. Si la phase se joue avec les mains et ne s'appelle pas `defi`, `jeu` ou `cree`, redéfinir `vif()`.
- PC : pour un délai pendant le jeu, `this.plusTard(ms, f)` au lieu de `setTimeout`. Refuser les actions quand `this.pause` est posé.
- Téléphone : `Pause.performance.now()`, `Pause.setTimeout`, `Pause.setInterval`, `Pause.requestAnimationFrame` s'arrêtent avec la pause. Dans `defis.js`, les noms habituels y sont déjà reliés. `Date.now()` ne s'arrête pas.

**Versions d'un jeu.** Modifier un jeu, le sien, celui d'un autre ou un jeu livré, le fait évoluer lui-même : même nom, numéro de version interne (`version` : la plus récente, essayée par son créateur et par le `pilote`, le dernier à l'avoir modifiée ; `versionPublique` : celle de tous). Chaque entrée de `versions` garde règles, équilibre et nombre de joueurs, et se reprend depuis la fiche du jeu. Un jeu de `offerts/` porte `livree`, la version de LAIP reçue : pour livrer une évolution, augmente `version` dans son `jeu.json`. Elle prend la place si personne n'a modifié le jeu, sinon elle est proposée (`proposee`) sans rien écraser. Les copies d'avant la 0.7 (`inspire`) rejoignent leur jeu d'origine au démarrage quand elles sont parties de la version jouée.

**Passer un jeu de l'atelier avec les jeux de LAIP.** Un auteur d'un jeu publié le propose depuis sa fiche (`proposer`, `promotion.etat` vaut `demande`). L'hôte accepte ou refuse dans `/hote`, sur le PC seulement (`POST /api/hote` avec `promouvoir` et `oui`). Accepté, le jeu porte `standard` et s'affiche dans le hall avec les autres. Il reste un jeu de l'atelier : mêmes versions, même bac à sable. L'hôte peut revenir en arrière ; retirer ou supprimer le jeu l'enlève aussi.

**Sortir officiellement un jeu livré.** Ajoute `officiel` (la date de sortie, en millisecondes) au `jeu.json` de `offerts/<id>`. Au démarrage suivant, une seule fois par installation, le jeu passe avec ceux de LAIP et sa version livrée devient celle de tous. Une évolution faite sur place par quelqu'un qui n'a pas pris de version de LAIP reste la version jouée. Un jeu supprimé, retiré ou jamais publié ne bouge pas, et l'hôte peut toujours le remettre avec les créations.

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

## Social et immersif (depuis la 0.6.9)

L'hôte choisit pour tous les jeux, avant ou pendant la partie : `options.ecran` vaut `social` (d'office) ou `immersif`, et le PC retient le choix.

- **Social** : on regarde la télé, le téléphone est une manette. Il ne montre que ce qu'on touche, ce qui est secret (mot, proie, carte, consigne) et ce qui ne regarde que son joueur.
- **Immersif** : tout est aussi sur le téléphone, la télé est facultative.
- **Sans télé**, le social se comporte comme l'immersif. `pf.teles(salon)` compte les télés qui montrent la partie, l'état les donne dans `ici`. Si la télé s'éteint, chaque téléphone redevient complet après 3,5 s, sans rien recommencer (`public/social.js`).
- **Toujours immersif** : L'ascenseur (chacun sa cabine) et les jeux de l'atelier, sauf si leur fiche porte `social: true`. Ils reçoivent alors `social` (vrai ou faux) dans chaque `vue`, sur les téléphones et sur la télé.

Côté téléphone, `body.mode-social` est posé tant que le mode est actif, et `public/social.css` cache ce que la télé montre. Un nouveau jeu commence par là. `Social.pave(moi, geste)` donne une manette de déplacement toute faite, `Social.actif(s)` sert quand le CSS ne suffit pas.

**Mini-jeux.** `defi.social` est fixé au départ (`creerDefi`) et ne change plus, car le barème et les moyennes en dépendent (`cleDe` range les records à part). `consigneTele` remplace la consigne, `Social.vivants[famille]` dessine la scène de la télé, `.commande` cache ce qui est en double sur la manette. `surTelephone: true` garde un mini-jeu entier sur le téléphone, même en social : c'est le cas de L'intrus. Funambule, la chasse à la couleur, les dessins et les compteurs d'objectif restent sur le téléphone : on ne peut pas les jouer sans le regarder.

**Joueurs IA à la télé.** `lib/gestes.js` fait jouer les joueurs IA en direct, au même format que `Direct.envoyer`. Leur réponse est tirée au départ et leurs gestes en découlent, donc ce qu'on voit finit sur le résultat affiché. Un mini-jeu dont la télé montre les gestes (`Vivants[famille].direct`) ajoute sa ligne dans `GESTES`. Au Réflexe et à l'Écho, ils attendent le vert ou la fin de la suite, comme tout le monde.

**Images à comparer.** Les emojis changent d'un téléphone à l'autre. Dès qu'il faut repérer une différence, on dessine en SVG, comme `public/intrus.js`.

**Équité.** La télé a du retard (0,1 à 0,2 s) et le pouce cherche sa touche sans regarder. Zone rouge, Crève les yeux et La Bête attaque passent donc à six grandes zones fixes, avec une tolérance plus longue. Le retard est le même pour tous, donc le classement reste juste. Moyennes sur 3000 parties simulées (`node outils/attention-mesures.js`), dans l'ordre attentif, moyen, pressé, au hasard : Zone rouge 121, 92, 98, 0 ; Crève les yeux 42, 37, 26, 7 ; Pas de loup 93, 99, 72, 47 ; La Bête a dit 64, 51, 37, 0. Les gains suivent le classement, comme en immersif : leur espérance ne change pas.

## Les mini-jeux d'attention, le temps et les capteurs

- `chrono: true` : le mini-jeu dure `d.public.secondes`, et la barre de temps montre exactement ce temps. Le PC attend 1,5 seconde de plus (`MARGE`, `lib/salon.js`) pour recevoir les réponses. Sur le téléphone, `d.deja` dit combien de secondes sont passées si la page a été rechargée. `arrive(rep)` donne le moment où un joueur IA finit en avance.
- `public/attention.js` tire les épreuves (sauts du bouton, yeux, flammes et crânes, sommeil de la Bête, ordres) à partir d'une graine envoyée par le PC : tous les écrans jouent la même. `outils/attention-mesures.js` y fait jouer des mains attentives, pressées ou aveugles : l'attentif doit gagner, celui qui tape sans regarder doit finir dernier.
- Barème : une faute coûte deux bonnes touches, donc taper au hasard ne paie qu'au-dessus de deux chances sur trois. Dans Crève les yeux, mourir divise par deux : c'est toujours au moins la moitié du total, même à la dernière seconde. Dans Pas de loup, rester une demi-seconde de trop rapporte 4 mètres et en coûte 15 trois fois sur quatre.
- `objectif({ … })` (`lib/defis.js`) fabrique un « atteins ce nombre sans le dépasser » : sans marge au doigt, 8 % en secouant.
- `mouvement: true` réserve un mini-jeu aux tables dont tous les téléphones connectés ont activé leurs capteurs (`permet()` dans `lib/salon.js`).
- `essai: 'micro' | 'camera' | 'mouvement'` ajoute à l'écran des explications de quoi l'autoriser et l'essayer (`Essai`, `public/outils.js`). Pour le micro et la caméra, cet écran attend jusqu'à 35 secondes, ou que tout le monde soit prêt. Le flux est coupé dès la fin du mini-jeu.

## Le téléphone reste en portrait (depuis la 0.6.34)

Un iPhone ne laisse pas une page verrouiller son orientation. Quand le navigateur bascule en paysage, `public/droit.js` tourne la page dans l'autre sens : le joueur garde un écran droit. Pendant ce temps, `innerWidth`, `getBoundingClientRect`, `clientX`, `vw`, `vh`, `@media` et les marges de l'encoche décrivent tous le portrait redressé : un jeu n'a rien à faire. Les capteurs sont liés au téléphone, pas à l'écran, et ne changent pas. Un jeu créé dans l'atelier est redressé avec le reste.

Exceptions : les jeux qui s'affichent en paysage (`LIBRES` : Évasion, comptoirs, Colosse), la saisie au clavier, la télé et `/hote`. Pour des unités `vw` ou `vh`, passer par une feuille de style et non par un style posé en JavaScript, qui ne serait pas traduit.

## Les cinq épreuves de la nuit (depuis la 0.6.31)

L'île au trésor (`ile`), Nuit de pêche (`peche`), La pression parfaite (`biere`), Les montgolfières (`ballon`) et Le bonneteau (`gobelets`) se jouent dans La Bête et au Marathon.

- `public/epreuves.js` : règles et hasard, sans page. Le PC, la télé et les téléphones font tourner ce même fichier à partir d'une graine. `lib/epreuves.js` : ce que le PC envoie, accepte et classe. `lib/epreuves-robots.js` : les joueurs IA jouent la vraie partie avec une main plus ou moins sûre, et la télé rejoue leur film.
- `public/epreuves-dessin.js` : les décors, dans un canevas ; ce qui ne bouge pas est peint une fois (`fond`). `public/epreuves-jeu.js` : manettes, scènes de la télé, et `demo(fam)`, la petite démonstration de l'écran des explications.
- L'île se dispute en direct. Le téléphone tient sa position, l'envoie à la télé, et demande un trou fini par l'action `geste` ; le PC l'accorde au premier. Une trouvaille en découvre une autre.
- Sans capteur : le doigt pour marcher et la pelle pour creuser, un toucher pour ferrer, une réglette pour pencher le verre, le doigt posé pour monter. Un téléphone rechargé retrouve ses points (`garder`).
- Un envoi en direct vers la télé compte cinq nombres au plus (`direct`, `lib/salon.js`).
- Équilibre, mesuré par `node outils/epreuves-mesures.js` : courir au grand coffre (40 points, à disputer) rapporte autant que continuer à fouiller ; la fente aux rubis vaut la route large pour une main moyenne, plus pour une main sûre, moins pour une maladroite ; déterrer les barils divise les points presque par deux. Les objectifs suivent le nombre de joueurs sur l'île.
- Le bonneteau se durcit par la vitesse, plus que par le nombre de gobelets (3, puis 4 et 4) : un échange toutes les 0,63 s, puis 0,42 s, puis 0,27 s, et 6, 11, puis 16 échanges.
- Essayer un seul mini-jeu : `PARTY_DEFIS=ile PARTY_FORMATS=tous npm start`.

## La seconde série d'épreuves (depuis la 0.6.60)

Le stand de tir (`tir`), La crêpe volante (`crepe`), La liane (`liane`), Combien de moutons ? (`moutons`) et Le grand barbouillage (`peinture`) se jouent dans La Bête et au Marathon. Même découpage que la première série : `public/epreuves2.js` (règles et hasard), `lib/epreuves2.js` (le PC), `lib/epreuves2-robots.js` (joueurs IA), `public/epreuves2-dessin.js` (décors), `public/epreuves2-jeu.js` (manettes, télé, démonstrations).

- Capteurs : le stand vise avec la rotation du téléphone (58° pour toute la largeur, viseur adouci, bouton « Recentrer ») ; la crêpe se lance d'un coup de poignet dont la force (`Capteurs.force`) donne les tours ; la liane se saute en levant le téléphone. Le doigt remplace chaque geste, sauf à la liane (`mouvement` : elle ne sort que si tous les téléphones ont activé le mouvement ; `Capteurs.leve` ne réagit qu'à l'accélération vers le haut). Le barbouillage se joue au joystick, jamais en penchant : l'écran tournait avec le téléphone.
- La liane suit une vitesse continue (`T.angles`) qui passe d'une allure à l'autre (`T.allures`). Un saut en retard de moins de `LIANE.retard` compte, un saut demandé un peu tôt part à l'atterrissage. Après une chute, le premier passage une fois debout ne coûte rien (`abri`).
- Le barbouillage peint tout de suite sous le rouleau du joueur (`prevoir`), puis suit la grille du PC. Le boost va 1,7 fois plus vite avec un trait presque deux fois plus fin : l'utiliser rapporte à peine plus que s'en passer. Les départs se répartissent le long d'un rectangle, pour que chacun ait la même part de cour.
- Le stand et le barbouillage se disputent en direct. Au stand, le premier qui touche une cible l'a : le PC tranche (`geste`). Pour la peinture, le PC tient la cour.
- `D.partage` renvoie aussi les messages directs aux téléphones, `D.recoit` laisse le PC lire ou corriger un message direct, `D.calme` regroupe les états envoyés après un `geste` (`lib/salon.js`).
- Seul Combien de moutons ? a des manches qui durcissent : 2,1 animaux par seconde, puis 3,5, puis presque 5, dans les deux sens ; dès la deuxième, des peureux qui font demi-tour devant la barrière.
- Équilibre, mesuré par `node outils/epreuves2-mesures.js` : éviter les mouffettes rapporte deux fois plus que tirer sur tout ; assiettes et canards se valent, le canard d'or paie un peu son détour ; un triple salto paie une main sûre et coûte à une maladroite ; sauter sans arrêt sur la liane ne rapporte rien ; une grande boucle de peinture vaut une ligne droite, le risque en plus.

## La troisième série d'épreuves

La photo de classe (`photo`), Le bal des momies (`bal`), La pièce montée (`gateau`), Le vol de poules (`poules`) et Midi pile (`degaine`) se jouent dans La Bête et au Marathon. Même découpage : `public/epreuves3.js` (règles et hasard), `lib/epreuves3.js` (le PC), `lib/epreuves3-robots.js` (joueurs IA), `public/epreuves3-dessin.js` (décors), `public/epreuves3-jeu.js` (manettes, télé, démonstrations).

- Capteurs : le bal lit `Capteurs.agite`, la vivacité du téléphone sans la pesanteur ; sous `BAL.seuil`, on est une statue. Ne jamais faire vibrer le téléphone pendant une statue : la vibration se lirait comme un mouvement. Midi pile regarde si le haut du téléphone pointe vers le sol, avec deux seuils pour qu'une main qui tremble ne tire pas. Ces deux jeux demandent le mouvement sur tous les téléphones (`mouvement`).
- Le bal joue sa propre musique, note par note (`orchestre`), sur la télé s'il y en a une, sinon sur les téléphones. `Musique.silence()` fait taire la bande son tant qu'on le rappelle.
- Le vol de poules se dispute en direct (`partage`) : le PC tient la cour (`cour`) et ajoute à chaque pas ce qui vient de changer, sept nombres par changement. Les poules libres se promènent d'après la graine : rien à envoyer. Les enclos se tirent au sort, sur un ovale où aucune place ne vaut nettement mieux.
- Dessins : une poule, un étage, un enclos, un prénom sont peints une fois (`timbre`) puis reposés au pixel près. Le texte est ce qui coûte le plus cher à chaque image.
- Équilibre, mesuré par `node outils/epreuves3-mesures.js` : déclencher au hasard, danser sans arrêt, lâcher sans regarder ou dégainer au premier mot ne rapporte presque rien ; ne jamais voler de poules coûte la moitié des points, ne faire que voler en coûte un tiers ; rentrer dès la première poule ou attendre d'en avoir trois se vaut.

## Des manches de plus en plus dures

`palier(s)` (`lib/defis.js`) va de 0, pour la première manche ou une manche unique, à 2 pour la dernière. Il est le même pour toute la table. Une famille qui se complique le lit dans `creer`, le range dans `d.public.palier`, et déclare `monte` : la phrase annoncée avant la manche suivante, sur la télé et les téléphones. Un piège nouveau doit y être dit : on ne perd jamais sur une règle qu'on ignorait.

- Durcissent : les cinq épreuves de la nuit, Combien de moutons ?, Réflexe, Culture, Horloge interne, Écho, Funambule, Boussole, Coffre-fort, Zone rouge, Crève les yeux, Pas de loup, La Bête a dit. Culture va d'une question facile à une dure, avec la même difficulté moyenne.
- Ne changent pas : les séismes et les clics (seul le corps limite), Au pif, la chasse à la couleur, L'intrus, Dompteur, et tous les jeux de bluff et de vote.
- Le record d'un joueur ne se note qu'au palier 0 (`noterPropre`), et l'objectif des manches dures baisse de ce qu'une main moyenne y perd, mesuré par `node outils/attention-mesures.js`. À la dernière manche, une main moyenne garde entre la moitié et neuf dixièmes de ses points, et l'attentif bat toujours le pressé.
- À partir de `VICIEUX` (`public/attention.js`), les crânes trichent : le bouton de Zone rouge en devient un, et un œil se change en crâne 0,65 s après s'être ouvert (1,1 s en mode social). `visage(x, t)` dit ce qu'il faut voir, et rien ne compte pendant le changement.

**Coffre-fort.** L'inclinaison donne la vitesse de la molette (`allure`, `public/outils.js`), pas sa position : droit, elle s'arrête net. « Droit » vient de la pesanteur (`penche`). Les crans vont à droite, à gauche, puis à droite.

## Gribouille : dessins et votes des joueurs IA

`lib/gribouille.js` reconnaît dans le sujet un personnage ou un objet (`QUI`) et ce qui lui arrive (`AVEC`), puis les trace avec les limites d'un doigt. Ajouter un sujet, c'est ajouter une ligne ; `outils/gribouille.test.js` vérifie que chaque sujet de `DESSINS` est reconnu. Une table avec un joueur IA écarte les sujets inventés qu'il ne reconnaît pas.

Pour voter, le PC montre les dessins à Claude en images, sans aucun nom (`jury`, `lib/ia.js`), un appel par vote. Les joueurs IA l'attendent 16 secondes au plus (`bot` rend `ATTENDS`), puis choisissent d'après ces notes, avec un peu de goût personnel. Sans Claude, `noter` juge le soin : longueur de trait, détails, couleurs, place occupée. Il ne sait pas ce que le dessin représente.

## Le corps de la Bête

- **Ce qui reste.** À chaque règle adoptée, une goutte de sève (`grandir`, `lib/bete.js`), un tiers par tour où un humain a joué depuis un téléphone connecté, au tour même ou au précédent (`present`, `lib/salon.js`). Les parties entre joueurs IA, les tours joués sans personne et les scripts sans écran ouvert ne la font pas grandir ; `cout(n)` gouttes font pousser un organe, jamais perdu ; le surplus de sève sert au suivant. `STADES` donne les dix âges, l'organe où chacun commence et son prix en gouttes. La courbe est logarithmique : chaque stade dure environ deux fois plus que le précédent. Une partie normale à quatre donne 4,5 gouttes, donc les stades arrivent après 1, 3, 5, 11, 20, 40, 80, 160 puis 320 parties environ. Entre deux stades, `avance` (0 à 1) fait grandir son corps et sa jauge à chaque goutte. Pour ajouter un stade : une ligne à la fin de `STADES` (ne jamais changer les `des` existants, une Bête déjà grande reculerait), une taille dans `T` et un dessin dans `public/bete.js`.
- **Ce qui passe.** Chaque règle déguise aussi la Bête (`FOLIES`) jusqu'à la règle suivante. Ajouter une folie : une ligne dans `FOLIES` et son dessin dans `public/bete.js`. Purement visuel, sans effet sur les gains.
- Les tics (`TICS`, `public/tv.js`) l'occupent pendant qu'un joueur choisit son dé.
- `/hote`, sur le PC : la remettre bébé (`corpsNeuf`), ou lui rendre son ancien corps, gardé dans le réglage `bete-avant`. Les goûts, les parties et les profils ne bougent pas.

## Le classement d'un mini-jeu

`perf` donne une note à la réponse, et cette note seule fait la place. Elle suit ce que le joueur voit : millisecondes, pourcentage, nombre de clics, écart à la cible, bonne réponse puis temps. Le passé du joueur n'y entre pas : la difficulté se règle sur le niveau moyen de la table (`niveau` dans `lib/defis.js`), et tout le monde joue la même épreuve. À plusieurs manches, on additionne les places, puis la performance départage. Les ex æquo se partagent les gains de leurs places.

Le résultat montre toujours la valeur : `texte` sur chaque ligne (« 7,21 s, à 0,21 s près »), `bref` dès qu'il y a plusieurs manches (« 7,21 s (écart 0,21 s) »), et `rappel: { q, r }` pour la question ou la cible et sa réponse, affiché manche par manche. Un nouveau mini-jeu classé doit avoir son échelle dans `ECHELLES` (`outils/marathon.test.js`), sinon l'essai échoue.

## L'atelier : comment un jeu est bon du premier coup

Quatre étages, du moins cher au plus cher :

1. **Le savoir-faire** (`lib/atelier/savoir/*.md`) : le contrat technique, et une fiche par sujet (leçons des vraies soirées, équilibre, télé et téléphone, rythme, dessin, 3D, capteurs, temps réel, tours, textes, secrets). `STYLES` dans `agents.js` dit quelles fiches vont à quel style. Changer ce que l'atelier sait faire, c'est changer une fiche.
2. **Les modèles** (`lib/atelier/exemples/`) : le développeur les imite, donc leur soin fixe le niveau.
3. **Les contrôles** (`controles.js`, `bac.js`, `public/essai.js`), sans appel à Claude : bilan de chaque manche (vraie valeur, gains dans l'ordre du classement, le dernier à zéro, somme juste), temps affiché égal au temps réel, 3, 2, 1 avant la vitesse, un robot habile bat des maladroits, un joueur inactif perd, télé, téléphone, petit téléphone et mode social examinés. Une table de débutants doit voir la fin. Chaque réglage voté avant la partie est joué pour de vrai (`simuler` avec `regle`, même tirage) : un choix sans effet, ou des durées presque égales, sont refusés. En 3D, `s._regard()` compte les personnages que la caméra montre.
4. **Le relecteur** voit le code, les mesures et quatre images de la partie (`photos.js`), puis le correcteur applique ses remarques par remplacements ciblés.

**Quand le PC est chargé** (`lib/priorite.js`) : le bac d'une partie en cours passe devant, les essais de l'atelier, leur navigateur et Claude cèdent la place. Un appel au bac a 4 secondes, et `moteur.js` arrête le programme après 10 : ces délais comptent le temps réel, un délai plus court coupe un jeu sain.

**Les étapes d'une création** (`fabriquer` dans `index.js`) : le concepteur (avec la liste des points demandés, le rendu 2D ou 3D et les capteurs) ; le développeur écrit la logique seule, simulée aussitôt ; le dessinateur écrit les écrans d'après cette logique et de vraies vues de parties ; le metteur en scène reprend dessin, téléphone et rythme, images à l'appui (s'il casse le jeu, la version d'avant reste) ; le relecteur vérifie chaque point demandé. Chaque appel a une heure ; un appel trop long recommence une fois avec un cran de réflexion en moins. Le travail est gardé après chaque étape (`jeux/<id>/brouillon`) : au redémarrage de LAIP, une création interrompue ou en file reprend seule, trois fois au plus. Chaque appel à Claude tourne dans son propre processus (`lib/ia-fond.js`), avec sa sortie dans `jeux/<id>/appels` : un redémarrage ne le coupe pas, et la reprise retrouve sa réponse. LAIP peut donc redémarrer pendant une fabrication. `ensemble` (3 par défaut, dans /hote) jeux se fabriquent en même temps ; les essais automatiques passent un par un.

**Capteurs d'un jeu créé** : `kit.micro`, `kit.camera`, `kit.incliner`, `kit.volant`, `kit.tourner`. LAIP lit dans l'écran ceux qui servent (`besoins`) et les fait autoriser pendant les règles. Le cadre du jeu n'y accède pas lui-même : `cree.js` lui envoie la force de la voix, une image de 160 × 120 et les angles.

**3D** : `kit.scene3d` charge `public/trois.js` (three.js) seulement pour les jeux qui l'appellent. Modèle : `exemples/etoiles3d.*`. `s.suivre` tourne autour du joueur sans le traverser et s'approche devant ce qui est déclaré par `s.obstacle`.

**Petite télé** : sous 1280 pixels de large, `cree.js` garde un cadre de 1280 et le réduit. Ce que l'atelier a contrôlé reste vrai sur toutes les télés.

Un jeu créé porte `contrat: 2` ; ceux d'avant gardent leurs anciens contrôles. `social: true` dit que ses écrans connaissent le mode social (`kit.social`).

- `node outils/atelier-controle.js [dossier] [style] [images]` : les contrôles et les images, sans Claude.
- `node outils/atelier-creer.js <style> <ambiance> "<demande>" <dossier>` : une vraie création de bout en bout, 6 à 12 appels à Claude.
- `node outils/atelier-creer.js reprendre <dossier du jeu> "<retouche>" <dossier>` : fait évoluer un jeu déjà rendu, 3 à 6 appels.
- `node outils/atelier-poser.js <dossier du jeu> <données> <numéro du profil>` : le met dans LAIP, à l'essai, pour son seul créateur.
- Nouveau défaut vu en soirée : une ligne dans la fiche, et un contrôle si une machine peut le voir, avec son essai.

## L'accueil du téléphone (depuis la 0.6.43)

`public/accueil.js` et `public/accueil.css` (classes préfixées `ac-`) habillent le hall construit par `ecranHall` dans `app.js`. La télé, `/hote` et une partie en cours n'en voient rien.

- **La barre du bas** mène aux trois étages du hall, repérés par `data-coin` : `jeux`, `atelier`, `joueurs`. Un étage de plus : une section avec son `data-coin` et une entrée dans `COINS` et `ICONES`. En revenant d'un profil ou de l'atelier, on retrouve la hauteur où on était.
- **Les parties ouvertes** (`live.salons`) restent collées au-dessus de cette barre, sur tous les écrans hors partie, la salle d'attente la plus récente d'abord. Une partie qui s'ouvre se déploie six secondes, puis se range sans disparaître. `resume()` d'un salon donne `ouverte` : faux si la partie est pleine, ou si un jeu de l'atelier a commencé. Un jeu dont le maximum de joueurs est dans `JEUX` n'a rien à faire.
- **Le coin atelier** montre les créations du joueur qui ne sont pas publiées, celles qui l'attendent d'abord, puis celles des autres en fabrication. Tout vient de `atelier.resume` (`miens`, `autres`).
- **L'ambiance** prend la couleur la plus vive de l'affiche du milieu de l'écran. L'affiche touchée vole jusqu'à la salle d'attente (`partir`, `arriver`) : le nouvel écran la reçoit s'il a une `.affiche-jeu.grande`. Un refus du PC annule le vol.
- Toutes les animations s'éteignent avec le réglage « réduire les animations » du téléphone. Jamais de `transform` sur `#app`.
- Tests : `outils/accueil.test.js`, dont une visite dans un vrai navigateur avec `LAIP_NAVIGATEUR=<chemin>`.

## Les sections de jeux

`lib/sections.js` tient la liste des sections, dans l'ordre affiché. Rien d'autre à modifier pour ranger un jeu :

- **Un jeu de LAIP** écrit sa section dans sa fiche : `JEUX.monjeu = { section: 'action', nom: … }`. Choix : `plateau`, `action` (courses et bagarres), `frissons` (fuites, monstres), `bluff` (rôles secrets), `questions`, `strategie` (cartes, duels), `ensemble` (tous contre le jeu), `piece` (réalité augmentée). `outils/sections.test.js` échoue si un jeu l'oublie.
- **Un jeu de l'atelier** la reçoit de son style, choisi à la création (`PAR_STYLE`). Personne n'a rien à faire.
- **Un jeu qui ne dit rien** suit sa musique, sinon va dans « À découvrir ». Il ne disparaît jamais. Une section vide ne s'affiche pas.

`public/rayons.js` dessine les sections dans l'accueil et dans « Changer de jeu ». Par thème, une rangée par section ; rangés par étoiles, un seul classement.

**Les modes d'un jeu.** Blitz et Masques sont des modes de La Bête : `JEUX.blitz.mode = { de: 'bete', nom, icone, texte }`. Un mode garde son identifiant (historique, musique, marathon, habitudes des joueurs), mais n'a pas de carte à lui : il se choisit dans la salle d'attente. Ses étoiles vont au jeu (`racine`). Au premier démarrage, les étoiles déjà données aux deux modes sont copiées vers La Bête ; à deux avis du même joueur, le plus récent gagne.

**Les crédits** (`public/credits.js`) s'ouvrent en bas de l'accueil. Le bouton de don n'existe que si `DON` contient une adresse.

## Les étoiles des jeux

Chaque joueur note un jeu de 1 à 5 étoiles et peut changer ou retirer sa note (`POST /api/note`, 0 pour retirer). Une seule note par joueur et par jeu, dans la table `notes`, sous l'identifiant du jeu sans numéro de version (`bete`, `cree:…`) : elle suit le jeu quand il évolue. Si un jeu en remplace un autre, `db.fondreNotes(ancien, nouveau)` déplace les avis.

- L'état envoyé aux écrans porte `notes` (`{ jeu: [moyenne, nombre d'avis] }`) et `miennes`. `public/etoiles.js` affiche tout : `Etoiles.ligne(jeu)` sous une affiche, `Etoiles.reglage` et `Etoiles.trier` pour une liste.
- « Mieux notés » suit la moyenne affichée, au dixième, puis le nombre d'avis. « Mes préférés » suit ses propres étoiles, puis la moyenne. Les jeux sans note ferment la liste. Le choix est gardé sur chaque téléphone.
- En fin de partie, `app.js` pose la demande de note sous le podium. Un nouveau jeu n'a rien à faire, sauf garder la classe `podium` sur son classement final.

## La réalité augmentée

Safari sur iPhone n'a pas WebXR : `ios/` contient une application native (SwiftUI, ARKit, RealityKit). Les règles, elles, sont sur le PC.

- `lib/ar-plan.js` : la pièce vue de dessus, en 80 × 80 cases de 20 cm (inconnu, sol, meuble, mur, et une hauteur). `lib/ar-traque.js`, `lib/ar-tresor.js`, `lib/ar-lave.js` : une manche de chaque jeu, sans réseau. `lib/ar.js` : le salon, le calage, les manches, les points, et ce que voit chaque écran.
- `lib/ar-minuscules.js` et `lib/ar-nuit.js` : La Nuit des Minuscules. Le premier est une nuit sans réseau, le second le salon : les clans, et l'échange des téléphones. Un téléphone et une personne y sont deux choses : `mains[téléphone]` dit qui le tient ; le moteur ne connaît que des téléphones, les écrans, les points et les pénalités que des personnes. Les écrans : `public/nuit.js` et `public/nuit-dessin.js`, l'iPhone : `SceneNuit.swift`, `PeuplesNuit.swift` et `VuesNuit.swift`. Équilibre : `node outils/minuscules-mesures.js`.
- **Murs** : le lidar reconnaît murs, portes et fenêtres (`PlanPiece.dresser`) ; sans lidar, ce sont les surfaces verticales d'ARKit (`longer`). `plan.solides()` complète le scan : un relief haut, un bord de meuble qui donne sur l'inconnu, un petit trou dans un mur. Toute créature passe par `plan.chemin` avec `plan.marche` (petite) ou `plan.large` (jusqu'à 45 cm de rayon), et par `plan.tenir` à chaque pas : le scan change pendant la partie. Toute prise, tape ou attaque vérifie `plan.mur(a, b)`, même quand le lidar dit voir la cible.
- **Repère commun** : la télé affiche `public/repere.png`, toujours à la même place et à la même taille. L'origine est au sol, sous le centre de l'image ; x va vers la droite, y vers le haut, z vers la pièce ; tout est en mètres. Personne ne connaît la taille réelle de l'image : l'application croise les directions prises pendant un pas de côté (`ios/LaipAR/Mesures.swift`), puis se corrige dès que l'image repasse dans le champ.
- **Avant le départ** : la télé montre l'image dès la salle d'attente, car l'application la réclame avant son bouton « Commencer ». Lancer sans iPhone connecté mène au calage, qui attend : iOS endort l'application dès que l'on repasse sur la page (`pf.arRecente`). Avec un joueur IA et aucune application vue depuis 45 minutes, ou par le bouton de l'hôte (`imaginaire`), la partie se joue dans un salon imaginaire.
- **Ce que l'iPhone envoie** (`POST /api/action`, type `jeu`) : `{ cale, lidar, gestes }`, `{ geste: 'tape' ou 'cran' }`, `{ plan: [case, nature × 100 + décimètres, …] }`, `{ p: [x, y, z, dx, dy, dz], n, vu }` dix fois par seconde, `{ cache: [x, z, y] }`. Jamais d'image. Le plan reste en mémoire le temps de la partie : ne l'écris pas sur le disque.
- **Gestes** : tout se fait d'une tape : lancer le filet ou le démêler, forcer ou dégager un coffre, lui faire lâcher prise, valider une pierre, éteindre les flammes. Seule la roue de la crypte lit le gyroscope (`cran`). Jamais de secousse ni d'accéléromètre : la caméra y perd ses repères et le sol se décale. Le PC accepte encore `secoue` des applications d'avant. Un geste ne crée jamais de point : le temps qu'il demande est retiré ailleurs (`reflexe`, `coince`, `machoire`). Une application qui n'annonce pas `gestes` joue sans eux.
- **Vagues spéciales de la lave** : `programme()` les tire au sort, `VAGUES` dit combien elles comptent. Le multiplicateur vaut pour les marcheurs et les volcans : l'équilibre ne bouge pas. Brume : la valeur ne se lit que de près. Dérive : les pierres glissent. Le Titan ferme la partie.
- **Manches de La Traque** : le jour, la nuit (une lampe au milieu de l'écran, un tiers de la lumière partout pour voir où l'on marche), puis la Bête enragée. Repoussée, la Bête reste sonnée : `vie` coups la mettent en fuite. Le petit doré et la croquette dorée passent ensemble, une fois : la même prime pour chaque camp.
- **Le Trésor** : trois lieux, trois serrures (`serrure` : taper, taper dans le sable, tourner le téléphone), le même effort pour tous. L'application annonce `serrures: true` ; une plus ancienne garde les tapes. Le fantôme, dirigé par le cacheur, brouille le détecteur à 1,3 m ; quatre tapes le chassent. Chacun lit chaque parchemin une fois. Le cacheur gagne 2 points quand on met le temps habituel (`HABITUDE`, à remesurer si une règle change).
- **Lumière** : `ios/LaipAR/Rendu.swift` ajoute halo, air chaud et teinte des bords sur l'image finie. Le programme Metal est compilé au lancement, donc sans l'outil Metal de Xcode ; s'il échoue, le jeu s'affiche sans effet. Absent du simulateur, mais un essai le vérifie sur une petite image.
- **Entrer** : la page demande `/api/ar/code` et ouvre `laip-ar://entrer?s=…&c=…` ; l'application échange ce code, valable une fois et deux minutes, contre sa session.
- **Sécurité** : personne ne grimpe (coffre à 1,3 m au plus), courir annule la vague, la lave reste transparente pendant qu'on marche, et l'application prévient d'un obstacle ou d'un joueur trop proche.
- **Équilibre** : `node outils/ar-mesures.js`. **Essais** : `outils/ar.test.js` joue avec un faux iPhone ; `outils/ar-simulateur.js`, sur un Mac, fait jouer la vraie application dans le simulateur. La caméra et le lidar ne s'essaient que sur un vrai iPhone.
- **Installer** : `ios/installer.sh`. L'équipe Apple et l'identifiant vont dans `ios/Local.xcconfig`, ignoré par git. Avec un compte Apple gratuit : 3 iPhone, 7 jours.

## Les paris secrets de la Bête (depuis la 0.6.36)

À chaque vrai choix d'un joueur, la Bête a parié d'avance sur ce qu'il allait faire (`lib/paris.js`). La table `decisions` garde le choix, les options, le contexte (rang, jeu, manche…) et le pari. Elle reste dans la base du PC : aucune IA ne la reçoit et aucune adresse ne la montre. Le profil n'affiche que des taux de réussite, à côté de ceux du hasard et du choix habituel. « Effacer ma mémoire » et la suppression d'un joueur l'effacent.

- **Noter un choix** : `decider(salon, joueur, quoi, options, choix, contexte)`, `deciderQui` pour désigner quelqu'un, `deciderTendance` en temps réel (un choix par manche). À appeler quand le choix est définitif et avant de payer, pour que le rang soit celui que le joueur voyait. Un texte du contexte sert à deviner, un nombre est seulement gardé.
- **Ce qu'on ne note pas** : les joueurs IA, ce qu'une minuterie fait à la place d'un absent, l'adresse, et les réponses intimes (Je n'ai jamais, Tu préfères, les questions de Grillé !).
- **Deviner** (`pronostic`) : plusieurs avis (hasard, table, favori, suite du dernier choix, même situation), pesés par leurs succès passés chez ce joueur.
- **Conclure** (`verdict`) : rien avant 20 choix. « hasard » : elle ne le dépasse pas de deux écarts-types. « habitude » : elle bat le hasard, mais parier chaque fois sur le choix le plus fréquent jusque-là ferait aussi bien. « anticipe » : elle bat aussi cette habitude de deux écarts-types, en ne comptant que les paris où les deux diffèrent (`compter`).
- Les paris ne changent encore rien aux jeux. `node outils/paris-bilan.js <dossier des données>` dit, sans aucun nom, quels choix elle anticipe et lesquels sont de simples habitudes. Un jeu ne devrait dire « la Bête t'a deviné » que pour les premiers. `node outils/paris-mesures.js` mesure le devin sur des joueurs simulés.
- Un jeu de l'atelier note ses choix par `ctx.noterChoix`. Ceux d'avant la 0.6.36 ne le font pas : il faut les retoucher.
