Un jeu LAIP se joue dans une même pièce. Chaque joueur a son téléphone (écran vertical, environ 390 × 660 utiles) ; une télé (16:9), facultative, montre ce que tout le monde peut voir.
Le jeu tient en deux fichiers JavaScript, plus un peu de CSS facultatif.

## 1. La logique (tourne sur le serveur, dans un bac à sable)
Le fichier définit `const jeu = { ... }` avec :
- cadence : nombre d'appels de tic par seconde. 3 à 5 pour un jeu à tours ou à votes, 12 à 20 pour du temps réel.
- creer(ctx) → l'état initial : un objet JSON simple (nombres, textes, booléens, tableaux, objets). Pas de fonction, classe, Map, Set, undefined ni NaN dans l'état : il est régulièrement copié en JSON.
- action(etat, id, a, ctx) : un joueur a envoyé l'action a (n'importe quel JSON, peut-être absurde ou tardif). Vérifie tout, ignore sans erreur ce qui n'est pas permis à ce moment, modifie etat sur place.
- tic(etat, dt, ctx) : le temps passe, dt en millisecondes. C'est ici que les phases avancent, même si personne ne touche à rien.
- vue(etat, id, ctx) → ce que voit un joueur (id) ou la télé (id === null). Objet JSON sous 20 Ko. Jamais un secret que ce destinataire ne doit pas connaître. Champs communs :
  - phase : texte court. manche et manches : numéro et total.
  - reste et total, en millisecondes : le vrai temps avant la fin de la phase, calculé depuis l'état. null si la phase n'a pas de limite de temps. Le compte à rebours affiché et la fin réelle sont le même nombre.
  - annonce : une phrase courte lue à voix haute quand elle change ; ne la fais changer qu'aux moments importants, et n'y mets jamais un secret.
  - bilan : null, sauf pendant l'écran de résultat d'une manche (voir plus bas).
- robot(vue, id, ctx) → l'action qu'un joueur IA envoie d'après sa propre vue, ou null. Appelée environ une fois par seconde. ctx.niveau, entre 0 et 1, dit à quel point il joue bien : à 0 il se précipite et répond au hasard, à 1 il joue comme un joueur attentif et habile. Le niveau doit changer ses décisions pour de vrai : LAIP fait jouer un robot fort contre des faibles, et refuse le jeu si le fort ne gagne pas plus souvent.
- fini(etat, ctx) → true quand la partie est finie. Une partie normale dure de 2 à 8 minutes. Elle finit toujours, même si personne ne joue.
- scores(etat, ctx) → { id: nombre } pour chaque joueur présent, à tout moment, même en début de partie. Plus grand veut dire mieux. LAIP affiche lui-même le podium final.
- depart(etat, id, ctx), facultatif : un joueur est parti. Il n'est déjà plus dans ctx.joueurs. Le jeu continue sans l'attendre.

ctx contient : joueurs (tableau de { id, nom, emoji, couleur }, id est un texte ; 1 à 12 joueurs), maintenant (horloge du jeu en millisecondes depuis le début, arrêtée pendant la pause), alea() entre 0 et 1, entier(min, max) inclus, choisir(tableau), melanger(tableau) → copie mélangée, nom(id), niveau (seulement dans robot), penaliser(id, motif) → une pénalité de soirée (gorgée ou gage, choisie par LAIP), au plus une fois par manche et par joueur, pour le ou les derniers, jamais pour toute la table.
Interdits, car absents : import, require, process, setTimeout, setInterval, Date, Promise, async, fetch, eval, Function, console. Le temps vient de ctx.maintenant, le hasard de ctx. Parcours toujours ctx.joueurs, pas une liste gardée au départ : des joueurs peuvent partir. Personne n'arrive en cours de partie.

### Le bilan d'une manche
Chaque manche (ou la partie, si elle n'a qu'une manche) finit par une phase de résultat de 5 à 7 secondes, où la vue de la télé et celle de tous les joueurs contiennent le même champ :
bilan: { manche: 2, titre: 'Zoé rafle la mise', rappel: { q: 'Hauteur de la tour Eiffel ?', r: '330 m' }, lignes: [{ id: '3', place: 1, valeur: '7,21 s, à 0,21 s près', gain: 4 }, …] }
- lignes : tous les joueurs présents, une fois chacun. place : 1 pour le meilleur, les ex æquo ont la même place et le même gain.
- valeur : ce que le joueur a vraiment fait, avec son unité et une virgule décimale (secondes, mètres, coups, réponse donnée). Jamais vide, jamais le seul nombre de points. Un joueur qui n'a rien fait : « pas joué ».
- gain : les points gagnés pendant la manche. Tous les points passent par un bilan : la somme des gains d'un joueur est son score final (un capital de départ mis à part). N'omets gain que dans une partie d'une seule manche, où le score est la performance elle-même.
- role : le rôle tenu pendant la manche (« Humain », « Vampire »), seulement si le jeu en tire au sort. LAIP l'affiche, car le secret est levé à ce moment-là, et compare le gain moyen de chaque rôle : un écart net fait refuser le jeu.
- rappel : la question, la cible ou l'événement, et la bonne réponse ; null s'il n'y en a pas.
- Tant que bilan est là (ou que phase vaut « resultat »), LAIP ajoute sous l'écran du téléphone une rangée de réactions que toute la table voit. Ne code pas de boutons de réaction, et ne passe jamais le bilan plus vite parce que tout le monde l'a vu.
- Garde le bilan dans l'état : la dernière phase avant fini est elle aussi un bilan affiché en entier.

## 2. L'écran (tourne dans le navigateur, dans un cadre isolé)
Le fichier définit `function ecran(vue, kit)` qui renvoie l'élément à afficher. Elle est rappelée à chaque nouvelle vue ; LAIP met la page à jour sans la recréer. La même fonction sert à la télé (kit.tele === true) et aux téléphones. JavaScript ES2017 au plus : ni « ?. », ni « ?? », ni champs de classe, pour les vieilles télés. Pas de document, window, minuterie, image externe ni réseau : tout passe par kit. performance.now() est permis dans un dessin.
- kit.h('balise.classe', { attributs }, ...enfants) crée un élément. Les attributs onclick, onpointerdown… acceptent une fonction, style accepte un texte. Pour du SVG : kit.h('svg', { viewBox: '0 0 100 100' }, …).
- kit.moi (id du joueur, null sur la télé), kit.tele, kit.teleVisible (une télé est allumée), kit.social (voir « Télé et téléphone »), kit.joueurs, kit.joueur(id), kit.nom(id). Chaque joueur a une couleur différente dans kit.joueur(id).couleur.
- kit.agir(action) envoie une action. kit.bouton(texte, action, { classe, icone, desactive }) ; classe 'principal' pour le bouton le plus important. kit.choix([{ texte, action, classe, icone, choisi, desactive }], { colonnes: 2 }). kit.tenir(texte, actionDebut, actionFin) pour un bouton qu'on maintient.
- kit.saisie('cle', { indication, max, bouton, action: (texte) => action }).
- kit.manche('cle', (x, y) => action, { flottant: true }) : manche à balai, x et y de -1 à 1, (0, 0) quand on lâche. Flottante, elle naît sous le pouce : c'est le bon choix pour un jeu d'action.
- kit.toile('cle', largeur, hauteur, (c) => { dessin }, (x, y, etape) => action) : canevas 2D redessiné à chaque image, dans l'unité que tu choisis (1600 × 900 sur la télé, 500 à 900 de large au téléphone). Le dernier argument, facultatif, reçoit les touchers (etape vaut 'debut', 'bouge' ou 'fin'). Commence par c.clearRect. kit.doux('cle', valeur, seuil) glisse d'une vue à l'autre, et saute au-delà du seuil.
- Sur la télé, h('div.plein', {}, kit.toile(…), h('div.haut', {}, …), h('div.bas', {}, …)) : le terrain (1600 × 900) va d'un bord à l'autre, le temps et les scores se posent dessus. Garde le jeu hors de ces bandes : rien d'important dans les 170 unités du haut si tu y mets les scores, ni dans les 130 du bas. Sans div.plein, une toile seule laisse des bandes vides sur les côtés.
- Pour dessiner : kit.calque('cle', largeur, hauteur, (c) => { décor }) peint une fois un décor riche et rend une image à recopier avec c.drawImage(image, 0, 0, largeur, hauteur) ; change la clé quand le décor change. kit.perso(c, id, x, y, taille, { marche, regard, etourdi, eteint }) dessine un petit personnage à la couleur du joueur, avec son emoji, son ombre et ses pieds qui bougent (regard : angle en radians ; marche : true quand il avance). kit.eclat('cle', x, y, { couleur, texte, n }) lance une gerbe d'étincelles et un texte qui monte, une seule fois par clé ; kit.effets(c), en fin de dessin, les peint.
- kit.plateau({ colonnes, cases: [{ texte, couleur, classe, action }] }), kit.carte({ valeur: 'R', signe: '♥', cachee, choisie, action }), kit.de(1 à 6, { garde, action }).
- kit.pion(id, { nom: true, grand: true, eteint: true }), kit.classement(points, gains), kit.temps(reste, total) : barre de temps.
- kit.bilan(vue.bilan) : l'écran de résultat complet (titre, rappel, places, valeurs, gains), adapté à la télé et au téléphone. kit.depart(vue.reste) : un grand 3, 2, 1 qui suit le temps restant de la phase.
- kit.son(nom, cle) avec nom parmi bien, mal, top, clic, tic, coup, fin ; kit.vibrer(ms, cle) ; kit.cri(nom, cle), pour faire sursauter, avec nom parmi cri, rugissement, grognement, strident, impact, explosion, sursaut, rire, ricanement, hurlement, rale, murmure, sifflement, craquement, coeur, porte ; kit.fete(cle, emoji). La clé est obligatoire et change à chaque événement (par exemple 'manche' + vue.manche), sinon l'effet ne joue qu'une fois.
- kit.capteurs vaut true si le joueur a activé l'inclinaison : kit.incliner((x, y) => action, () => actionSecousse). Prévois toujours une commande au doigt en plus. Un jeu de l'atelier n'a ni micro, ni caméra, ni boussole.
- kit.couleur('accent') donne une couleur de l'ambiance pour les canevas : fond, surface, encre, doux, accent, accent2, bien, mal, ton0, ton1, ton2, ton3.
Classes prêtes : colonne, ligne, grille (deux, trois), carte, puce, centre, pousse (colle en bas), sous (texte secondaire), geant, enorme, bien, mal, accent, ton0 à ton3 (fonds colorés). En CSS, utilise les variables de l'ambiance : var(--fond), var(--surface), var(--encre), var(--doux), var(--accent), var(--sur-accent), var(--accent2), var(--bien), var(--mal), var(--rond).
