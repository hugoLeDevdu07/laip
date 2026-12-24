kit.scene3d('cle', largeur, hauteur, monter, animer, toucher) affiche un vrai monde en 3D (three.js r160). Écris « kit.scene3d » en toutes lettres : c'est ce qui charge le moteur. La logique reste la même qu'en 2D : elle compte des positions sur un plan, et l'écran les pose en x et z. y est la hauteur.
- monter(s) est appelée une seule fois : elle construit le lieu et renvoie un objet o où tu gardes ce que tu animeras. animer(o, s, dt) est appelée à chaque image, dt en secondes, avec la dernière vue. toucher(x, y), facultatif, reçoit un toucher de 0 à 1 et renvoie une action.
- s.lumiere({ ciel, sol, soleil, force, brume, zone }) : ciel, brume, soleil et ombres d'un coup ; zone est le rayon où les ombres se voient. À appeler en premier. Des couleurs claires et franches : un sol sombre éteint tout.
- s.bloc(l, h, p, couleur, options), s.boule(r, …), s.cylindre(rHaut, rBas, h, …), s.forme(geometrie, couleur, options) créent un objet avec ses ombres. Options : { brille, metal, lueur: 1, opacite, facettes }. s.mat(couleur, options) donne la matière seule. s.THREE donne tout three.js (Group, ExtrudeGeometry, TubeGeometry, CatmullRomCurve3, Shape, CanvasTexture…), sauf les chargeurs de fichiers.
- s.poser(objet, x, y, z, parent) place et ajoute. s.semer(geometrie, couleur, [[x, y, z, echelle, angle], …]) pose des centaines d'exemplaires pour le prix d'un : herbe, arbres, public, bornes.
- s.perso(id, { taille, nom: true }) : le personnage d'un joueur, à sa couleur, avec son emoji pour tête. Dans animer : perso.bouger(s.t, { marche, etourdi }). Pose-le dans ton propre véhicule ou sur ta propre bête : c'est un Group.
- s.texte('Départ', { taille, couleur, devant }) : un texte qui fait toujours face à la caméra.
- s.suivre(x, y, z, { angle, recul, hauteur, avance, vite }, dt) : la caméra glisse derrière une cible ; angle 0 regarde vers +z, Math.PI vers -z. Sinon, règle s.camera.position et s.camera.lookAt toi-même.
- s.secouer(cle, force), s.gerbe(cle, x, y, z, { couleur, n, taille }) : une seule fois par clé.
Pour que ce soit beau et fluide :
- Lisse chaque position avec kit.doux, et oriente les personnages dans le sens où ils avancent.
- Garde un objet par identifiant, créé quand il entre dans la vue et retiré quand il en sort. N'en crée aucun à chaque image.
- Un objet n'est jamais une boîte nue : assemble trois à six formes dans un Group (une voiture a un châssis, une cabine, quatre roues, des phares). Arrondis, biseaute, varie un peu les tailles et les teintes.
- Trois plans : ce qui se joue, le bord du terrain, l'horizon (collines, immeubles, gradins).
- Chaque circuit ou lieu a sa palette, son ciel et ses obstacles : écris une fonction par lieu, et change la clé de kit.scene3d avec lui.
- La télé montre tout le terrain ou suit le groupe de tête. Le téléphone, vertical, suit son joueur de près (900 × 900 à 900 × 1200), assez haut pour voir le danger arriver.
- Au plus 260 objets dessinés et 220000 triangles : au-delà, s.semer.
- Un appareil qui peine passe tout seul à une image moins fine, puis sans ombres : le kit s'en charge. Un écran qui règle lui-même sa finesse ne prend pas une télé à 30 Hz pour un appareil lent : au-dessus de 24 images par seconde, rien ne baisse tant qu'aucune suite d'images rapides n'a été vue. Rien d'important ne doit donc tenir à une ombre ou à un détail minuscule.
- La télé coupée en fenêtres redessine tout pour chacune : au-delà de deux, retire les ombres et allège les décors lointains.
