// ======================================================================
// PLUME CONTRE GOMME : deux équipes, six épreuves de culture générale.
// Cadence 4. Durée : environ 3 min 45 s.
// ----------------------------------------------------------------------
// PHASES (v.phase), dans l'ordre :
//  'equipes' (5 s)  la télé montre les deux pupitres.
//  Manche 1, Le Pari :   'question' 15 s, 'revele' 4 s, deux fois, puis 'resultat' 6 s.
//  Manche 2, L'Estimation : 'nombre' 20 s, 'revele' 4 s, 'resultat' 6 s.
//  Manche 3, La Frise :  'frise' 25 s, 'revele' 4 s, 'resultat' 6 s.
//  Manche 4, Le Vol :    'question' 12 s, 'revele' 4 s, 'vol' 8 s (sautée sans voleur), 'resultat' 6 s.
//  Manche 5, La Carte :  'carte' 15 s, 'revele' 4 s, deux fois, puis 'resultat' 6 s.
//  Manche 6, La Finale : 'theme' 8 s, 'question' 15 s, 'revele' 4 s, 'resultat' 7 s, puis 'fin'.
//  Une phase de réponse finit 0,5 s après que tous les présents ont répondu.
//  La phase 'vol' dure toujours 8 s : les cibles bougent en direct et les gardiens doivent pouvoir y réagir.
//
// CHAMPS COMMUNS DE LA VUE
//  phase, manche (1 à 6), manches (6), titre ('Le Pari'…), sous / sousTotal (question 1 ou 2 sur 2).
//  reste, total : ms avant la fin de la phase (null en 'fin'). annonce : phrase lue à voix haute.
//  bilan : null, sauf en 'resultat' et 'fin'. decor : 'classe' | 'nuit' (manche 4, volets mi-clos)
//    | 'carte' (manche 5, carte murale déroulée) | 'finale' (tampon doré ×2). double : true en finale.
//  equipes : { id: 'plume' | 'gomme' } pour les présents (Plume en encre bleue, Gomme en rose).
//  moyennes : { plume, gomme } moyenne des scores totaux de chaque équipe (null si vide).
//  points : { id: score total }. evt : compteur qui change à chaque révélation, vol et bilan.
//  prets : ids qui ont répondu (pour les ✓), attend : ids qui n'ont pas encore répondu.
//  consigne : courte phrase active pour le haut du téléphone.
//  Seulement pour un joueur : monEquipe.
// PAR PHASE
//  'question' : qid (index public de la banque), question, choix [4 textes, A à D], theme.
//     Joueur : maRep (0 à 3 ou null), maMise ('prudent' | 'sur' en manche 1, 'prudent' | 'audacieux' en finale, null sinon).
//  'theme' : theme (seul le thème, pas la question). Joueur : maMise ('prudent' | 'audacieux' | null).
//  'nombre' : eid, question, unite. Joueur : maValeur (nombre ou null), monBrouillon (texte en cours de frappe, secret).
//  'frise' : fid, titreFrise, critere ('du plus ancien au plus récent'…), cartes [4 textes, ordre affiché].
//     Joueur : monOrdre [positions des cartes, dans l'ordre choisi] ; la carte monOrdre[0] porte le n° 1.
//  'carte' : lid, lieu, indice, carte { largeur: 1000, hauteur, contour [[x, y]…], corse [[x, y]…] }.
//     Joueur : maPunaise { x, y } ou null. Les coordonnées sont celles de la carte (0 à 1000, 0 à hauteur).
//  'vol' : vol { voleurs [ids], gardiens [ids], cibles { voleur: cible } (public, flèches), n (compteur de changements) }.
//     Joueur : monRole ('voleur' | 'gardien'), maCible (id ou null), monCadenas (id ou null, secret).
//  'revele' : etape (0 : répartition, 1 : bonne réponse tamponnée, 2 : points qui montent), rev :
//     qcm   { type, bonne, reponses { id: { c, m } }, pts { id: points } } (+ question, choix, qid)
//     est   { type, vraie, unite, valeurs { id: nombre }, ecarts { id: % }, pts } (+ question)
//     frise { type, vraiOrdre [positions], dates [affichage par position], ordres { id: [positions] }, bien { id }, pts } (+ cartes…)
//     carte { type, cible { x, y, nom }, punaises { id: { x, y, km } }, pts (à la 2e seulement) } (+ carte)
//  'resultat' / 'fin' : bilan, gagnante ('plume' | 'gomme' | null, équipe qui touche le bonus), volRes en manche 4 :
//     { res [{ de, vers, res: 'vole' | 'cadenas' | 'vide' }], cadenas { gardien: protégé } }, vainqueur en finale.
// ACTIONS
//  { type: 'reponse', c: 0..3, m: 'prudent' | 'sur' } en 'question' (m ignoré hors manche 1), modifiables jusqu'au bout.
//  { type: 'mise', m: 'prudent' | 'audacieux' } en 'theme'.
//  { type: 'nombre', v: nombre ≥ 0 } en 'nombre'. { type: 'brouillon', txt: '12,5' } garde la frappe en cours (ne compte pas comme réponse).
//  { type: 'frise', carte: 0..3 } numérote la carte (ou la libère si elle l'est) ; { type: 'frise', ordre: [..] } remplace tout.
//  { type: 'punaise', x, y } en 'carte'.
//  { type: 'cible', id: rival | null } pour un voleur, { type: 'cadenas', id: coéquipier (ou soi) } pour un gardien.
// ======================================================================

const THEMES = ['Histoire', 'Géographie', 'Sciences', 'Arts', 'Sport', 'Nature', 'Cuisine', 'Langue française', 'Cinéma', 'Jeux et loisirs', 'Drôle de monde', 'Musique', 'Contes et légendes'];
// [thème, question, [bonne réponse, trois fausses]] : la bonne est toujours la première ici, l'ordre est mélangé au tirage.
const QCM = [
  [0, 'En quelle année a eu lieu la prise de la Bastille ?', ['1789', '1792', '1776', '1804']],
  [0, 'Qui fut le premier empereur des Français ?', ['Napoléon Ier', 'Louis XIV', 'Napoléon III', 'Louis XVIII']],
  [0, 'Dans quelle ville Jeanne d’Arc a-t-elle été brûlée ?', ['Rouen', 'Orléans', 'Reims', 'Paris']],
  [0, 'Quel peuple a bâti le Machu Picchu ?', ['Les Incas', 'Les Aztèques', 'Les Mayas', 'Les Olmèques']],
  [0, 'Que portaient les courtisans de Louis XIV pour se grandir ?', ['Des talons hauts', 'Des échasses', 'Des chapeaux pointus', 'Des coussins cachés']],
  [0, 'En quelle année le mur de Berlin est-il tombé ?', ['1989', '1991', '1985', '1979']],
  [1, 'Quel est le plus long fleuve de France ?', ['La Loire', 'La Seine', 'Le Rhône', 'La Garonne']],
  [1, 'Quelle est la capitale de l’Australie ?', ['Canberra', 'Sydney', 'Melbourne', 'Perth']],
  [1, 'Quel est le plus haut sommet des Alpes ?', ['Le mont Blanc', 'Le Cervin', 'La Jungfrau', 'Le mont Rose']],
  [1, 'Combien de pays touchent la France métropolitaine ?', ['8', '6', '7', '9']],
  [1, 'Quel village de la Somme a le nom le plus court de France ?', ['Y', 'O', 'A', 'U']],
  [1, 'Quel pays a la forme d’une botte ?', ['L’Italie', 'La Grèce', 'Le Portugal', 'La Croatie']],
  [2, 'Quelle planète est la plus proche du Soleil ?', ['Mercure', 'Vénus', 'Mars', 'La Terre']],
  [2, 'Quel est le symbole chimique de l’or ?', ['Au', 'Or', 'Ag', 'Go']],
  [2, 'À quelle température l’eau bout-elle au niveau de la mer ?', ['100 °C', '90 °C', '110 °C', '120 °C']],
  [2, 'Quel gaz les plantes rejettent-elles à la lumière ?', ['L’oxygène', 'L’azote', 'L’hélium', 'Le méthane']],
  [2, 'Sur la Lune, que montre la balance d’une personne de 60 kg ?', ['10 kg', '30 kg', '60 kg', '120 kg']],
  [2, 'Quel organe filtre le sang pour faire l’urine ?', ['Les reins', 'Le foie', 'La rate', 'Le pancréas']],
  [3, 'Qui a peint La Joconde ?', ['Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli']],
  [3, 'Qui a écrit Les Misérables ?', ['Victor Hugo', 'Émile Zola', 'Honoré de Balzac', 'Alexandre Dumas']],
  [3, 'Combien de musiciens jouent dans un quatuor ?', ['4', '3', '5', '8']],
  [3, 'Quel peintre s’est coupé un morceau d’oreille ?', ['Van Gogh', 'Monet', 'Picasso', 'Gauguin']],
  [3, 'Chez La Fontaine, que tient le corbeau dans son bec ?', ['Un fromage', 'Une noix', 'Un ver', 'Une cerise']],
  [3, 'Quel compositeur a continué d’écrire en devenant sourd ?', ['Beethoven', 'Mozart', 'Bach', 'Chopin']],
  [4, 'Combien de joueurs par équipe sur un terrain de football ?', ['11', '10', '12', '9']],
  [4, 'Tous les combien ont lieu les Jeux olympiques d’été ?', ['4 ans', '2 ans', '3 ans', '5 ans']],
  [4, 'De quelle couleur est le maillot du leader du Tour de France ?', ['Jaune', 'Vert', 'Rouge', 'Blanc']],
  [4, 'Sur quelle surface se joue Roland-Garros ?', ['La terre battue', 'Le gazon', 'Le béton', 'La moquette']],
  [4, 'Quel sport se joue avec un balai et une pierre sur la glace ?', ['Le curling', 'Le hockey', 'Le biathlon', 'Le bobsleigh']],
  [4, 'Combien de points vaut un essai au rugby à XV ?', ['5', '3', '4', '7']],
  [5, 'Combien de cœurs a une pieuvre ?', ['3', '1', '2', '8']],
  [5, 'Quel est le plus grand animal du monde ?', ['La baleine bleue', 'L’éléphant', 'Le requin-baleine', 'La girafe']],
  [5, 'Combien de pattes a une araignée ?', ['8', '6', '10', '12']],
  [5, 'Lequel de ces animaux peut dormir debout ?', ['Le cheval', 'Le chat', 'Le lapin', 'Le cochon']],
  [5, 'Quel arbre donne des glands ?', ['Le chêne', 'Le hêtre', 'Le châtaignier', 'Le bouleau']],
  [5, 'Comment s’appelle le petit du lièvre ?', ['Le levraut', 'Le lapereau', 'Le faon', 'Le marcassin']],
  [6, 'De quelle région vient la choucroute ?', ['L’Alsace', 'La Bretagne', 'La Provence', 'La Normandie']],
  [6, 'Quel fromage met-on dans une tartiflette ?', ['Le reblochon', 'Le comté', 'Le brie', 'Le roquefort']],
  [6, 'Quel est l’ingrédient principal du guacamole ?', ['L’avocat', 'La tomate', 'Le concombre', 'Le poivron']],
  [6, 'Le safran vient de quelle partie d’une fleur ?', ['Les stigmates', 'Les pétales', 'Les racines', 'Les graines']],
  [6, 'Avec quelle pâte fait-on les éclairs ?', ['La pâte à choux', 'La pâte feuilletée', 'La pâte brisée', 'La pâte sablée']],
  [6, 'Que cache-t-on dans une galette des rois ?', ['Une fève', 'Une bille', 'Une pièce', 'Un dé']],
  [7, 'Quel est le pluriel de « cheval » ?', ['Chevaux', 'Chevals', 'Chevaus', 'Chevails']],
  [7, 'Lequel de ces mots est un palindrome ?', ['Kayak', 'Canoë', 'Radeau', 'Barque']],
  [7, 'Que fait-on quand on « pose un lapin » ?', ['On ne vient pas', 'On offre un cadeau', 'On ment un peu', 'On part tôt']],
  [7, 'Combien de lettres compte l’alphabet français ?', ['26', '24', '25', '28']],
  [7, 'Que fait-on quand on « tire les vers du nez » ?', ['On fait parler', 'On se mouche', 'On va pêcher', 'On éternue']],
  [7, 'Quel est le féminin de « canard » ?', ['La cane', 'La canarde', 'La canaille', 'La canine']],
  // Faits vrais mais absurdes, deux ou trois par thème, avec des leurres drôles de même longueur.
  [0, 'Par quels animaux Napoléon a-t-il été attaqué lors d’une partie de chasse ?', ['Des lapins', 'Des canards', 'Des hérissons', 'Des écureuils']],
  [0, 'Combien de temps a duré la plus courte guerre de l’histoire, en 1896 ?', ['Moins d’une heure', 'Toute une semaine', 'Trois mois et demi', 'Cent ans tout rond']],
  [1, 'Quel pays compte environ cinq moutons par habitant ?', ['La Nouvelle-Zélande', 'La Principauté de Monaco', 'Le Vatican', 'Le Groenland']],
  [1, 'Quel grand pays n’a aucune rivière permanente ?', ['L’Arabie saoudite', 'Les Pays-Bas', 'Le Brésil', 'La Norvège']],
  [2, 'Quel fruit est très légèrement radioactif ?', ['La banane', 'La fraise', 'La cerise', 'Le kiwi']],
  [2, 'Qu’est-ce qui est plus chaud que la surface du Soleil ?', ['Un éclair', 'Un volcan', 'Un four à pizza', 'Une bouillotte']],
  [3, 'Quel animal Salvador Dalí a-t-il promené en laisse dans Paris ?', ['Un fourmilier', 'Un pingouin', 'Une tortue', 'Un dindon']],
  [3, 'Que joue le pianiste pendant le morceau 4′33″ de John Cage ?', ['Rien du tout', 'Trois notes', 'La Marseillaise', 'Une gamme']],
  [4, 'Quel sport était olympique de 1900 à 1920 ?', ['Le tir à la corde', 'Le lancer de tongs', 'La course en sac', 'Le saut de flaque']],
  [4, 'Combien de temps a duré le plus long match de tennis, à Wimbledon en 2010 ?', ['Plus de 11 heures', 'Environ 5 heures', 'Plus de 20 heures', 'Pile 2 heures']],
  [5, 'Quel animal a des empreintes digitales presque identiques aux nôtres ?', ['Le koala', 'Le hérisson', 'Le pingouin', 'Le crocodile']],
  [5, 'Que font les loutres de mer pour ne pas dériver en dormant ?', ['Elles se tiennent la main', 'Elles ronflent en chœur', 'Elles avalent des cailloux', 'Elles dorment debout']],
  [5, 'De quelle couleur est le sang du homard ?', ['Bleu', 'Vert', 'Noir', 'Jaune']],
  [6, 'Quel aliment retrouvé dans des tombes égyptiennes était encore comestible ?', ['Le miel', 'Le pain', 'Le fromage', 'La crème']],
  [6, 'Au XIXe siècle, le ketchup était vendu comme…', ['Un médicament', 'Un shampoing', 'Une peinture', 'Un parfum']],
  [7, 'Que signifie « avoir un poil dans la main » ?', ['Être paresseux', 'Être très poilu', 'Être généreux', 'Être maladroit']],
  [7, 'Que signifie « tomber dans les pommes » ?', ['S’évanouir', 'Faire une tarte', 'Tomber amoureux', 'Rater son train']],
  // Questions de culture générale livrées avec LAIP.
  [1, 'Quel est le plus grand océan ?', ['Pacifique', 'Atlantique', 'Indien', 'Arctique']],
  [1, 'Quelle est la capitale du Canada ?', ['Ottawa', 'Toronto', 'Montréal', 'Vancouver']],

  [1, 'Quel est le plus petit pays du monde ?', ['Le Vatican', 'Monaco', 'Saint-Marin', 'Nauru']],
  [1, 'Quelle est la capitale de la Nouvelle-Zélande ?', ['Wellington', 'Auckland', 'Christchurch', 'Hamilton']],
  [1, 'Quel fleuve traverse Budapest ?', ['Le Danube', 'Le Rhin', 'L’Elbe', 'La Vistule']],
  [1, 'Quelle est la capitale du Portugal ?', ['Lisbonne', 'Porto', 'Madrid', 'Séville']],
  [1, 'Sur quel continent se trouve l’Égypte ?', ['Afrique', 'Asie', 'Europe', 'Océanie']],
  [1, 'Quelle est la capitale de la Turquie ?', ['Ankara', 'Istanbul', 'Izmir', 'Antalya']],
  [1, 'Quel détroit sépare l’Espagne du Maroc ?', ['Gibraltar', 'Le Bosphore', 'Ormuz', 'Béring']],
  [1, 'Quel pays compte le plus de fuseaux horaires, territoires compris ?', ['La France', 'La Russie', 'Les États-Unis', 'La Chine']],
  [1, 'Quelle est la capitale du Kazakhstan ?', ['Astana', 'Almaty', 'Tachkent', 'Bichkek']],
  [1, 'Lequel de ces pays n’a pas accès à la mer ?', ['La Bolivie', 'L’Équateur', 'L’Uruguay', 'Le Guyana']],
  [1, 'À quel pays appartient le Groenland ?', ['Danemark', 'Norvège', 'Islande', 'Canada']],
  [1, 'Quel est le lac le plus profond du monde ?', ['Le Baïkal', 'Le Tanganyika', 'Le lac Supérieur', 'Le Titicaca']],
  [1, 'Quelle ville est à cheval sur l’Europe et l’Asie ?', ['Istanbul', 'Athènes', 'Moscou', 'Le Caire']],
  [2, 'Quel gaz les plantes absorbent-elles pour la photosynthèse ?', ['Le dioxyde de carbone', 'L’oxygène', 'L’azote', 'L’hydrogène']],
  [2, 'À quelle température l’eau gèle-t-elle, au niveau de la mer ?', ['0 °C', '−10 °C', '4 °C', '10 °C']],
  [2, 'Quelle est la formule chimique de l’eau ?', ['H₂O', 'CO₂', 'O₂', 'NaCl']],
  [2, 'Quel gaz compose environ 78 % de l’air ?', ['L’azote', 'L’oxygène', 'L’argon', 'Le dioxyde de carbone']],
  [2, 'De quoi est fait un diamant ?', ['De carbone', 'De silice', 'De quartz', 'De calcium']],
  [2, 'Quelle est l’unité de mesure de la résistance électrique ?', ['L’ohm', 'Le volt', 'L’ampère', 'Le watt']],
  [2, 'Quel est l’élément chimique le plus léger ?', ['L’hydrogène', 'L’hélium', 'Le lithium', 'Le carbone']],
  [2, 'Qui a formulé la théorie de la relativité ?', ['Albert Einstein', 'Isaac Newton', 'Niels Bohr', 'Galilée']],
  [2, 'Quelle échelle mesure l’acidité ?', ['Le pH', 'Beaufort', 'Kelvin', 'Scoville']],
  [2, 'Dans quel milieu le son ne se propage-t-il pas ?', ['Le vide', 'L’eau', 'L’acier', 'Le bois']],
  [2, 'Quel élément a pour symbole chimique K ?', ['Le potassium', 'Le krypton', 'Le calcium', 'Le cobalt']],
  [2, 'Quel instrument mesure la pression de l’air ?', ['Le baromètre', 'L’hygromètre', 'L’anémomètre', 'Le thermomètre']],
  [2, 'Quelle scientifique a reçu deux prix Nobel, en physique et en chimie ?', ['Marie Curie', 'Rosalind Franklin', 'Irène Joliot-Curie', 'Ada Lovelace']],
  [2, 'Quelles couleurs mélange-t-on en peinture pour obtenir du vert ?', ['Bleu et jaune', 'Rouge et bleu', 'Rouge et jaune', 'Jaune et violet']],
  [2, 'Que mesure l’échelle de Mohs ?', ['La dureté des minéraux', 'La force du vent', 'Les séismes', 'La luminosité']],
  [2, 'Quelle planète est surnommée la planète rouge ?', ['Mars', 'Vénus', 'Jupiter', 'Mercure']],
  [2, 'Qui a marché le premier sur la Lune ?', ['Neil Armstrong', 'Buzz Aldrin', 'Youri Gagarine', 'Michael Collins']],
  [2, 'Combien de planètes compte le Système solaire ?', ['8', '7', '9', '10']],
  [2, 'Quelle est la plus grande planète du Système solaire ?', ['Jupiter', 'Saturne', 'Neptune', 'La Terre']],
  [2, 'Qui a été le premier humain dans l’espace ?', ['Youri Gagarine', 'Neil Armstrong', 'Alan Shepard', 'Alexeï Leonov']],
  [2, 'Combien de temps la lumière du Soleil met-elle pour nous parvenir ?', ['Environ 8 minutes', 'Environ 8 secondes', 'Environ 8 heures', 'Environ 1 minute']],
  [2, 'Comment s’appelle notre galaxie ?', ['La Voie lactée', 'Andromède', 'Orion', 'Le Sombrero']],
  [2, 'Quelle planète est la plus chaude du Système solaire ?', ['Vénus', 'Mercure', 'Mars', 'Jupiter']],
  [2, 'Comment s’appelait la chienne envoyée dans l’espace en 1957 ?', ['Laïka', 'Belka', 'Strelka', 'Mouchka']],
  [2, 'Autour de quelle planète tourne la lune Titan ?', ['Saturne', 'Jupiter', 'Uranus', 'Neptune']],
  [2, 'Quelle planète tourne presque couchée sur le côté ?', ['Uranus', 'Neptune', 'Saturne', 'Vénus']],
  [2, 'Quel astre a perdu son titre de planète en 2006 ?', ['Pluton', 'Cérès', 'Neptune', 'Éris']],
  [2, 'Quel a été le premier satellite artificiel ?', ['Spoutnik 1', 'Explorer 1', 'Astérix', 'Telstar']],
  [2, 'Quelle mission a posé les premiers hommes sur la Lune ?', ['Apollo 11', 'Apollo 13', 'Gemini 4', 'Soyouz 1']],
  [2, 'Combien de personnes ont marché sur la Lune entre 1969 et 1972 ?', ['12', '2', '6', '24']],
  [2, 'Quel est le plus grand organe du corps humain ?', ['La peau', 'Le foie', 'L’estomac', 'Le cœur']],
  [2, 'Combien de poumons a un être humain, normalement ?', ['2', '1', '3', '4']],
  [2, 'Quel est l’os le plus long du corps ?', ['Le fémur', 'Le tibia', 'L’humérus', 'La colonne']],
  [2, 'Où se trouve le plus petit os du corps ?', ['Dans l’oreille', 'Dans le nez', 'Dans le petit doigt', 'Dans le poignet']],
  [2, 'Quel organe produit l’insuline ?', ['Le pancréas', 'Le foie', 'Les reins', 'La rate']],
  [2, 'Quels sont les donneurs de sang dits universels ?', ['Groupe O négatif', 'Groupe AB positif', 'Groupe A positif', 'Groupe B négatif']],
  [2, 'Quelle vitamine la peau fabrique-t-elle grâce au soleil ?', ['La vitamine D', 'La vitamine C', 'La vitamine A', 'La vitamine K']],
  [2, 'Où se trouve l’os appelé scaphoïde carpien ?', ['Au poignet', 'Au genou', 'À l’épaule', 'À la hanche']],
  [2, 'Comment s’appelle la peur du vide et des hauteurs ?', ['L’acrophobie', 'L’agoraphobie', 'La claustrophobie', 'L’hydrophobie']],

  [2, 'Quel muscle sépare la poitrine de l’abdomen et sert à respirer ?', ['Le diaphragme', 'Le grand droit', 'Le trapèze', 'Le psoas']],
  [2, 'Quelle partie de l’œil lui donne sa couleur ?', ['L’iris', 'La pupille', 'La rétine', 'La cornée']],
  [2, 'Combien de chromosomes compte une cellule humaine, en général ?', ['46', '23', '48', '64']],
  [2, 'Quelle partie du corps n’a pas de vaisseaux sanguins ?', ['La cornée', 'La langue', 'Le nez', 'Le foie']],
  [2, 'Que signifie « avoir une myopie » ?', ['Voir mal de loin', 'Voir mal de près', 'Voir double', 'Ne pas voir les couleurs']],
  [5, 'Quel est l’animal terrestre le plus rapide ?', ['Le guépard', 'Le lion', 'L’antilope', 'Le lévrier']],
  [5, 'Quel mammifère pond des œufs ?', ['L’ornithorynque', 'La chauve-souris', 'Le pangolin', 'Le tatou']],
  [5, 'Quel oiseau est le plus grand du monde ?', ['L’autruche', 'L’émeu', 'L’albatros', 'Le condor']],
  [5, 'Comment s’appelle le petit du sanglier ?', ['Le marcassin', 'Le faon', 'Le levraut', 'Le porcelet']],
  [5, 'Quel est le seul mammifère capable de voler vraiment ?', ['La chauve-souris', 'L’écureuil volant', 'Le lémurien', 'Le phalanger']],
  [5, 'Que mange presque uniquement le panda géant ?', ['Du bambou', 'De l’eucalyptus', 'Du poisson', 'Des fourmis']],
  [5, 'Chez quel animal le mâle porte-t-il les petits dans une poche ?', ['L’hippocampe', 'Le kangourou', 'Le koala', 'Le manchot']],
  [5, 'Où vivent les manchots empereurs ?', ['En Antarctique', 'Au pôle Nord', 'En Alaska', 'Au Groenland']],
  [5, 'Combien de bosses a un dromadaire ?', ['Une', 'Deux', 'Trois', 'Aucune']],
  [5, 'Comment s’appelle le cri du cerf ?', ['Le brame', 'Le barrissement', 'Le glapissement', 'Le hululement']],
  [5, 'Quel animal barrit ?', ['L’éléphant', 'Le rhinocéros', 'Le chameau', 'L’hippopotame']],
  [5, 'Quelle forme ont les crottes du wombat ?', ['Des cubes', 'Des spirales', 'Des étoiles', 'Des anneaux']],
  [5, 'Quel insecte transmet le paludisme ?', ['Le moustique anophèle', 'La mouche tsé-tsé', 'La tique', 'La puce']],
  [5, 'Quel animal est réputé changer de couleur ?', ['Le caméléon', 'L’iguane', 'Le gecko', 'Le crocodile']],
  [5, 'Combien de saisons compte une année en France ?', ['4', '2', '3', '5']],
  [5, 'Quel arbre perd ses aiguilles en automne ?', ['Le mélèze', 'Le sapin', 'L’épicéa', 'Le cèdre']],
  [5, 'Quel est le plus haut sommet du monde au-dessus de la mer ?', ['L’Everest', 'Le K2', 'Le mont Blanc', 'Le Kilimandjaro']],
  [5, 'Comment nomme-t-on un spécialiste des volcans ?', ['Un volcanologue', 'Un vulcain', 'Un séismologue', 'Un spéléologue']],
  [5, 'Dans une grotte, qu’est-ce qui monte du sol ?', ['La stalagmite', 'La stalactite', 'La draperie', 'Le siphon']],
  [5, 'Quel phénomène cause principalement les marées ?', ['L’attraction de la Lune', 'Le vent', 'Les courants chauds', 'Les séismes']],
  [5, 'Quel nuage annonce souvent l’orage ?', ['Le cumulonimbus', 'Le cirrus', 'Le stratus', 'L’altocumulus']],
  [5, 'Quel est le désert chaud le plus vaste du monde ?', ['Le Sahara', 'Le Gobi', 'L’Atacama', 'Le Kalahari']],
  [5, 'De quelle plante vient l’opium ?', ['Le pavot', 'Le chanvre', 'La digitale', 'La belladone']],
  [5, 'Quel champignon est mortel et très courant en Europe ?', ['L’amanite phalloïde', 'Le cèpe de Bordeaux', 'La girolle', 'La trompette de la mort']],
  [5, 'Quel gaz forme la couche qui nous protège des UV ?', ['L’ozone', 'Le méthane', 'L’hélium', 'Le néon']],
  [5, 'Que devient un têtard ?', ['Une grenouille', 'Un lézard', 'Une truite', 'Un poisson rouge']],
  [5, 'De quel arbre vient le caoutchouc naturel ?', ['L’hévéa', 'Le baobab', 'L’acajou', 'Le teck']],
  [5, 'Quelle est la couleur d’un rubis ?', ['Rouge', 'Bleu', 'Vert', 'Jaune']],
  [0, 'Sur quelle île Napoléon est-il mort ?', ['Sainte-Hélène', 'Elbe', 'Corse', 'Malte']],
  [0, 'Quel roi était surnommé le Roi-Soleil ?', ['Louis XIV', 'Louis XVI', 'François Iᵉʳ', 'Henri IV']],
  [0, 'En quelle année les Françaises ont-elles obtenu le droit de vote ?', ['1944', '1936', '1918', '1958']],
  [0, 'Quelle ville s’appelait autrefois Constantinople ?', ['Istanbul', 'Athènes', 'Le Caire', 'Bagdad']],
  [0, 'Quelle reine a été guillotinée en 1793 ?', ['Marie-Antoinette', 'Catherine de Médicis', 'Anne d’Autriche', 'Joséphine']],
  [0, 'Quel président américain a été assassiné à Dallas ?', ['John F. Kennedy', 'Abraham Lincoln', 'Ronald Reagan', 'Richard Nixon']],
  [0, 'En quelle année a commencé la Première Guerre mondiale ?', ['1914', '1912', '1916', '1918']],
  [0, 'Quel traité a mis fin à la guerre avec l’Allemagne en 1919 ?', ['Versailles', 'Verdun', 'Maastricht', 'Westphalie']],
  [0, 'Quel roi a promulgué l’édit de Nantes ?', ['Henri IV', 'Louis XIII', 'François Iᵉʳ', 'Louis XIV']],
  [0, 'Quelle bataille Napoléon a-t-il perdue en 1815 ?', ['Waterloo', 'Austerlitz', 'Iéna', 'Wagram']],
  [0, 'Qui a prononcé l’appel du 18 juin 1940 ?', ['Charles de Gaulle', 'Philippe Pétain', 'Jean Moulin', 'Winston Churchill']],
  [0, 'Où l’empereur Hadrien a-t-il fait bâtir un célèbre mur ?', ['En Grande-Bretagne', 'En Germanie', 'En Égypte', 'En Espagne']],
  [0, 'Quelle épidémie a ravagé l’Europe vers 1348 ?', ['La peste noire', 'Le choléra', 'La grippe espagnole', 'La variole']],
  [0, 'Quel pays Vercingétorix défendait-il contre Jules César ?', ['La Gaule', 'L’Hispanie', 'La Germanie', 'La Bretagne']],
  [0, 'Qui était le roi des dieux chez les Grecs ?', ['Zeus', 'Poséidon', 'Hadès', 'Apollon']],
  [0, 'Quel peuple a construit les pyramides de Gizeh ?', ['Les Égyptiens', 'Les Mayas', 'Les Romains', 'Les Grecs']],
  [0, 'Quel dieu romain correspond à Poséidon ?', ['Neptune', 'Mars', 'Vulcain', 'Mercure']],
  [0, 'Quelle créature a un corps d’homme et une tête de taureau ?', ['Le Minotaure', 'Le Centaure', 'Le Cyclope', 'Le Satyre']],
  [0, 'Dans la mythologie nordique, qui manie le marteau Mjöllnir ?', ['Thor', 'Odin', 'Loki', 'Freyr']],
  [0, 'Qui a fondé Rome avec Rémus, selon la légende ?', ['Romulus', 'César', 'Énée', 'Néron']],
  [0, 'Quel volcan a enseveli Pompéi ?', ['Le Vésuve', 'L’Etna', 'Le Stromboli', 'Le Santorin']],
  [0, 'Quel dieu égyptien a une tête de chacal ?', ['Anubis', 'Horus', 'Thot', 'Sobek']],
  [0, 'Combien de travaux Hercule a-t-il accomplis ?', ['12', '7', '10', '3']],
  [0, 'Qui se noie parce qu’il a volé trop près du Soleil ?', ['Icare', 'Persée', 'Orphée', 'Jason']],
  [0, 'Comment s’appelle le fleuve des Enfers le plus célèbre chez les Grecs ?', ['Le Styx', 'Le Tibre', 'L’Alphée', 'Le Nil']],
  [0, 'Que voit-on à la place des cheveux de Méduse ?', ['Des serpents', 'Des flammes', 'Des algues', 'Des plumes']],
  [0, 'Quelle reine d’Égypte a aimé Jules César et Marc Antoine ?', ['Cléopâtre', 'Néfertiti', 'Hatchepsout', 'Néfertari']],
  [0, 'Qui a rendu célèbre la phrase « Alea jacta est » ?', ['Jules César', 'Auguste', 'Cicéron', 'Brutus']],
  [0, 'Par quel cadeau piégé les Grecs ont-ils pris Troie ?', ['Un cheval de bois', 'Un bouclier d’or', 'Un navire', 'Une statue de Zeus']],
  [0, 'Quel roi changeait en or tout ce qu’il touchait ?', ['Midas', 'Crésus', 'Œdipe', 'Minos']],
  [3, 'De quel pays vient le groupe ABBA ?', ['Suède', 'Danemark', 'Norvège', 'Pays-Bas']],
  [3, 'Combien de cordes a une guitare classique ?', ['6', '4', '5', '8']],
  [3, 'Qui chantait « Bohemian Rhapsody » ?', ['Queen', 'Pink Floyd', 'The Who', 'Genesis']],
  [3, 'De quel duo français vient « Get Lucky » ?', ['Daft Punk', 'Justice', 'Air', 'Cassius']],
  [3, 'De quel instrument jouait Miles Davis ?', ['Trompette', 'Saxophone', 'Piano', 'Contrebasse']],
  [3, 'Qui a composé « Les Quatre Saisons » ?', ['Vivaldi', 'Mozart', 'Bach', 'Chopin']],
  [3, 'Qui était surnommé le « King of Pop » ?', ['Michael Jackson', 'Elvis Presley', 'Prince', 'Stevie Wonder']],
  [3, 'De quelle ville venaient les Beatles ?', ['Liverpool', 'Londres', 'Manchester', 'Dublin']],
  [3, 'Qui chantait « Ne me quitte pas » ?', ['Jacques Brel', 'Georges Brassens', 'Léo Ferré', 'Charles Aznavour']],
  [3, 'Quel chanteur français a interprété « Allumer le feu » ?', ['Johnny Hallyday', 'Eddy Mitchell', 'Renaud', 'Florent Pagny']],
  [3, 'Quelle chanteuse s’appelle en réalité Stefani Germanotta ?', ['Lady Gaga', 'Madonna', 'Katy Perry', 'Rihanna']],
  [3, 'Qui a composé le « Boléro » ?', ['Maurice Ravel', 'Claude Debussy', 'Erik Satie', 'Georges Bizet']],
  [3, 'De quelle île venait Bob Marley ?', ['La Jamaïque', 'Cuba', 'Haïti', 'La Barbade']],
  [3, 'Combien de touches noires a un piano de 88 touches ?', ['36', '24', '40', '52']],
  [3, 'Quel groupe chante « Smells Like Teen Spirit » ?', ['Nirvana', 'Pearl Jam', 'Radiohead', 'Metallica']],
  [3, 'Qui chante « Rolling in the Deep » ?', ['Adele', 'Amy Winehouse', 'Beyoncé', 'Duffy']],
  [3, 'Dans quel opéra entend-on « L’amour est un oiseau rebelle » ?', ['Carmen', 'La Traviata', 'Tosca', 'Aïda']],
  [3, 'Quel instrument Django Reinhardt a-t-il rendu célèbre ?', ['La guitare', 'Le violon', 'L’accordéon', 'La clarinette']],
  [3, 'Dans quel musée peut-on voir « La Joconde » ?', ['Le Louvre', 'Le musée d’Orsay', 'Le Prado', 'Les Offices']],

  [3, 'Qui a peint « Guernica » ?', ['Pablo Picasso', 'Salvador Dalí', 'Joan Miró', 'Francisco de Goya']],
  [3, 'Qui a peint une série de Nymphéas ?', ['Claude Monet', 'Auguste Renoir', 'Edgar Degas', 'Édouard Manet']],
  [3, 'Qui a sculpté « Le Penseur » ?', ['Auguste Rodin', 'Camille Claudel', 'Alberto Giacometti', 'Donatello']],
  [3, 'Qui a peint le plafond de la chapelle Sixtine ?', ['Michel-Ange', 'Léonard de Vinci', 'Le Caravage', 'Titien']],
  [3, 'Qui a peint « Le Cri » ?', ['Edvard Munch', 'Gustav Klimt', 'Egon Schiele', 'James Ensor']],
  [3, 'Qui a peint « La Jeune Fille à la perle » ?', ['Vermeer', 'Rembrandt', 'Rubens', 'Frans Hals']],
  [3, 'Quel artiste a peint des montres molles ?', ['Salvador Dalí', 'René Magritte', 'Max Ernst', 'Marc Chagall']],
  [3, 'Quel artiste a écrit « Ceci n’est pas une pipe » ?', ['René Magritte', 'Marcel Duchamp', 'Man Ray', 'André Breton']],
  [3, 'Quel artiste de rue anonyme a peint la fillette au ballon ?', ['Banksy', 'Invader', 'JR', 'Basquiat']],
  [3, 'Qui a conçu la pyramide du Louvre ?', ['Ieoh Ming Pei', 'Jean Nouvel', 'Le Corbusier', 'Renzo Piano']],
  [3, 'Quel architecte a imaginé la Sagrada Família ?', ['Antoni Gaudí', 'Santiago Calatrava', 'Ricardo Bofill', 'Rafael Moneo']],
  [3, 'Quel artiste a prédit à chacun « son quart d’heure de célébrité » ?', ['Andy Warhol', 'Roy Lichtenstein', 'Keith Haring', 'Jackson Pollock']],
  [3, 'Quel peintre a fait « La Liberté guidant le peuple » ?', ['Eugène Delacroix', 'Jacques-Louis David', 'Théodore Géricault', 'Gustave Courbet']],
  [3, 'Qui a écrit « Le Petit Prince » ?', ['Antoine de Saint-Exupéry', 'Marcel Pagnol', 'Jules Verne', 'Jacques Prévert']],
  [3, 'Qui a écrit « Roméo et Juliette » ?', ['William Shakespeare', 'Molière', 'Oscar Wilde', 'Dante']],
  [3, 'Quel écrivain a créé le capitaine Nemo ?', ['Jules Verne', 'Alexandre Dumas', 'Robert Louis Stevenson', 'Herman Melville']],
  [3, 'Qui a écrit « L’Avare » ?', ['Molière', 'Racine', 'Corneille', 'Beaumarchais']],
  [3, 'Comment s’appelle le quatrième compagnon d’Athos, Porthos et Aramis ?', ['D’Artagnan', 'Rochefort', 'Planchet', 'Lagardère']],
  [3, 'Qui a écrit « 1984 » ?', ['George Orwell', 'Aldous Huxley', 'Ray Bradbury', 'Philip K. Dick']],
  [3, 'Qui a écrit « L’Étranger » ?', ['Albert Camus', 'Jean-Paul Sartre', 'André Malraux', 'Boris Vian']],
  [3, 'Quel gâteau fait remonter les souvenirs de Proust ?', ['La madeleine', 'Le macaron', 'Le financier', 'Le palmier']],
  [3, 'Qui a écrit « Le Rouge et le Noir » ?', ['Stendhal', 'Honoré de Balzac', 'Gustave Flaubert', 'Guy de Maupassant']],
  [3, 'Qui a écrit les « Contes du chat perché » ?', ['Marcel Aymé', 'Marcel Pagnol', 'Jacques Prévert', 'Jean Giono']],
  [3, 'Qui a écrit « Germinal » ?', ['Émile Zola', 'Victor Hugo', 'Gustave Flaubert', 'Guy de Maupassant']],
  [3, 'Quel poète a écrit « Les Fleurs du mal » ?', ['Charles Baudelaire', 'Arthur Rimbaud', 'Paul Verlaine', 'Guillaume Apollinaire']],
  [3, 'Qui a écrit « Shining » et « Ça » ?', ['Stephen King', 'Dan Brown', 'Dean Koontz', 'Clive Barker']],
  [3, 'Dans quel pays se déroule « Don Quichotte » ?', ['L’Espagne', 'Le Portugal', 'L’Italie', 'Le Mexique']],
  [12, 'Qui a écrit les contes « Barbe bleue » et « Le Chat botté » ?', ['Charles Perrault', 'Hans Christian Andersen', 'Les frères Grimm', 'Jean de La Fontaine']],
  [12, 'Que goûte Boucle d’or chez les trois ours ?', ['Trois bols de soupe', 'Trois pots de miel', 'Trois tartes aux pommes', 'Trois verres de lait']],
  [12, 'Chez les trois petits cochons, quelle maison résiste au loup ?', ['La maison de briques', 'La maison de paille', 'La maison de bois', 'La maison de boue']],
  [12, 'Qui le joueur de flûte de Hamelin emmène-t-il d’abord hors de la ville ?', ['Les rats', 'Les poules', 'Les loups', 'Les chats']],
  [12, 'Chez Andersen, que devient le vilain petit canard ?', ['Un cygne', 'Une oie', 'Un aigle', 'Un paon']],
  [12, 'Chez Andersen, qu’est-ce qui empêche la princesse de dormir ?', ['Un petit pois', 'Une puce', 'Un grillon', 'Une plume']],
  [12, 'Combien de lieues font d’un pas les bottes de l’ogre, dans « Le Petit Poucet » ?', ['Sept', 'Trois', 'Dix', 'Cent']],
  [12, 'Quelle formule ouvre la caverne des quarante voleurs ?', ['Sésame, ouvre-toi', 'Abracadabra', 'Hocus pocus', 'Alakazam']],
  [12, 'Dans les « Mille et Une Nuits », qui frotte une lampe magique ?', ['Aladin', 'Sinbad', 'Ali Baba', 'Shéhérazade']],
  [0, 'Quel héros grec a tué le Minotaure ?', ['Thésée', 'Hercule', 'Achille', 'Ulysse']],
  [0, 'Quel cheval ailé est né du sang de Méduse ?', ['Pégase', 'Bucéphale', 'Sleipnir', 'Arion']],
  [0, 'Quel héros rentre à Ithaque après dix ans d’errance ?', ['Ulysse', 'Achille', 'Hector', 'Jason']],
  [0, 'Où le héros Achille était-il vulnérable ?', ['Au talon', 'Au genou', 'À la nuque', 'Au coude']],
  [9, 'Avec quoi joue-t-on au bilboquet ?', ['Une boule et un manche', 'Des billes', 'Une toupie', 'Un cerceau']],
  [3, 'Chez La Fontaine, qui va crier famine chez la fourmi ?', ['La cigale', 'Le grillon', 'La sauterelle', 'L’abeille']],
  [3, 'Qui a réalisé « Le Voyage de Chihiro » ?', ['Hayao Miyazaki', 'Isao Takahata', 'Satoshi Kon', 'Makoto Shinkai']],
  [6, 'De quel pays viennent les sushis ?', ['Du Japon', 'De Chine', 'De Corée', 'De Thaïlande']],
  [6, 'De quelle ville vient la bouillabaisse ?', ['Marseille', 'Nice', 'Bordeaux', 'Sète']],
  [6, 'Avec quel lait fait-on le roquefort ?', ['Du lait de brebis', 'Du lait de vache', 'Du lait de chèvre', 'Du lait de bufflonne']],
  [6, 'Quelle épice est la plus chère au poids ?', ['Le safran', 'La cannelle', 'Le poivre', 'Le curcuma']],
  [6, 'Quelle est la base du houmous ?', ['Le pois chiche', 'La lentille', 'La fève', 'Le haricot blanc']],
  [6, 'Quelle ville a donné son nom à une sauce à la viande et à la tomate ?', ['Bologne', 'Naples', 'Florence', 'Gênes']],
  [6, 'De quelle région vient la quiche au lard et à la crème ?', ['La Lorraine', 'La Bretagne', 'Le Périgord', 'La Savoie']],
  [6, 'Avec quoi fait-on traditionnellement le tofu ?', ['Du soja', 'Du riz', 'Du lait', 'Du blé']],
  [6, 'Avec quelle farine fait-on les galettes bretonnes salées ?', ['Sarrasin', 'Maïs', 'Seigle', 'Pois chiche']],
  [6, 'Que mesure l’échelle de Scoville ?', ['La force du piment', 'Le taux de sucre', 'L’amertume', 'Le gras']],
  [6, 'Quel fruit séché devient un pruneau ?', ['La prune', 'Le raisin', 'L’abricot', 'La datte']],
  [6, 'De quel pays vient la feta ?', ['De Grèce', 'De Turquie', 'D’Italie', 'De Bulgarie']],
  [6, 'Quel poisson fournit le caviar ?', ['L’esturgeon', 'Le saumon', 'Le cabillaud', 'La truite']],
  [6, 'De quelle ville vient la recette du « cannelé » ?', ['Bordeaux', 'Lyon', 'Toulouse', 'Nantes']],
  [6, 'Quel pays a inventé le croissant sous sa forme ancienne, le kipferl ?', ['L’Autriche', 'La France', 'La Belgique', 'La Turquie']],
  [6, 'Quel légume fait pleurer quand on le coupe ?', ['L’oignon', 'La carotte', 'Le navet', 'Le radis']],

  [4, 'Combien de points rapporte le centre d’une cible de fléchettes ?', ['50', '100', '25', '60']],
  [4, 'Combien de joueurs compte une équipe de rugby à XV ?', ['15', '13', '11', '18']],
  [4, 'Quel maillot récompense le meilleur grimpeur du Tour de France ?', ['À pois rouges', 'Vert', 'Blanc', 'Jaune']],
  [4, 'Dans quel sport s’illustrait Muhammad Ali ?', ['La boxe', 'Le judo', 'Le basket', 'L’athlétisme']],
  [4, 'Combien y a-t-il d’anneaux sur le drapeau olympique ?', ['5', '4', '6', '7']],
  [4, 'Contre quelle équipe la France a-t-elle gagné la finale du Mondial 1998 ?', ['Le Brésil', 'L’Italie', 'L’Allemagne', 'L’Argentine']],
  [4, 'Dans quel sport fait-on un « smash » et un « lob » avec une raquette ?', ['Le tennis', 'L’escrime', 'Le golf', 'Le curling']],

  [4, 'Qui a couru le 100 mètres en 9,58 secondes en 2009 ?', ['Usain Bolt', 'Yohan Blake', 'Asafa Powell', 'Carl Lewis']],
  [4, 'Dans quel art martial combat-on sur un dohyo ?', ['Le sumo', 'Le judo', 'Le kendo', 'Le karaté']],
  [4, 'Combien de trous compte un parcours de golf complet ?', ['18', '9', '12', '21']],
  [4, 'Dans quelle ville ont eu lieu les premiers Jeux olympiques modernes ?', ['Athènes', 'Paris', 'Londres', 'Rome']],
  [4, 'Quelle nageuse française a gagné le 400 mètres nage libre aux Jeux de 2004 ?', ['Laure Manaudou', 'Camille Muffat', 'Coralie Balmy', 'Roxana Maracineanu']],
  [4, 'Au bowling, comment appelle-t-on dix quilles tombées au premier lancer ?', ['Un strike', 'Un spare', 'Un split', 'Un birdie']],
  [7, 'Quel est le féminin de « bouc » ?', ['Chèvre', 'Brebis', 'Biche', 'Truie']],
  [7, 'Que fait-on quand on « jette l’éponge » ?', ['On abandonne', 'On nettoie', 'On se fâche', 'On triche']],

  [7, 'Quelle figure de style trouve-t-on dans « un silence assourdissant » ?', ['Un oxymore', 'Une litote', 'Un pléonasme', 'Une ellipse']],
  [7, 'Lequel de ces mots est un synonyme de « ébahi » ?', ['Stupéfait', 'Fatigué', 'Vexé', 'Pressé']],
  [7, 'Quel mot est un pléonasme avec « monter » ?', ['En haut', 'En vitesse', 'En voiture', 'En scène']],
  [7, 'Complète : « Qui vole un œuf… »', ['vole un bœuf', 'casse la coquille', 'a faim', 'court toujours']],
  [7, 'Que veut dire « avoir le cafard » ?', ['Être triste', 'Avoir sommeil', 'Être malade du ventre', 'Avoir de la chance']],
  [7, 'Comment nomme-t-on les habitants de Saint-Étienne ?', ['Les Stéphanois', 'Les Étiennois', 'Les Saintongeais', 'Les Santons']],
  [7, 'Comment nomme-t-on les habitants de Besançon ?', ['Les Bisontins', 'Les Besançonnais', 'Les Bizuts', 'Les Burgondes']],
  [7, 'Combien de voyelles compte l’alphabet français, Y compris ?', ['6', '5', '7', '8']],
  [7, 'De quelle langue vient le mot « algèbre » ?', ['De l’arabe', 'Du grec', 'Du latin', 'De l’italien']],
  [7, 'De quelle langue vient le mot « kiosque » ?', ['Du turc', 'Du suédois', 'Du russe', 'De l’anglais']],
  [7, 'Que signifie « se mettre sur son trente et un » ?', ['Bien s’habiller', 'Fêter le Nouvel An', 'Prendre sa retraite', 'Se dépêcher']],
  [2, 'Qui a inventé le vaccin contre la rage ?', ['Louis Pasteur', 'Alexander Fleming', 'Robert Koch', 'Edward Jenner']],
  [2, 'Qui a découvert la pénicilline ?', ['Alexander Fleming', 'Louis Pasteur', 'Marie Curie', 'Robert Koch']],
  [2, 'Quel peuple a inventé la poudre noire ?', ['Les Chinois', 'Les Romains', 'Les Vikings', 'Les Perses']],
  [2, 'Quels frères français ont organisé une célèbre projection de cinéma en 1895 ?', ['Les frères Lumière', 'Les frères Montgolfier', 'Les frères Goncourt', 'Les frères Michelin']],
  [2, 'Qu’ont fait voler les frères Montgolfier en 1783 ?', ['Un ballon à air chaud', 'Un avion', 'Un planeur', 'Un dirigeable à moteur']],
  [2, 'Qui a mis au point l’imprimerie à caractères mobiles en Europe ?', ['Gutenberg', 'Copernic', 'Galilée', 'Érasme']],
  [2, 'Quel inventeur a donné son nom à un prix après avoir créé la dynamite ?', ['Alfred Nobel', 'Joseph Pulitzer', 'Thomas Edison', 'Nikola Tesla']],
  [2, 'Quel préfet a donné son nom à un objet qui contient des déchets ?', ['Eugène Poubelle', 'Georges Haussmann', 'Louis Lépine', 'Claude Rambuteau']],
  [2, 'Quels frères ont réussi le premier vol motorisé, en 1903 ?', ['Les frères Wright', 'Les frères Voisin', 'Les frères Dassault', 'Les frères Boeing']],
  [2, 'Pour qui Louis Braille a-t-il inventé son alphabet ?', ['Les aveugles', 'Les sourds', 'Les marins', 'Les espions']],
  [2, 'Quel tissu a rendu célèbre Levi Strauss ?', ['Le denim', 'Le velours', 'Le lin', 'La soie']],
  [2, 'Quel appareil de cuisine est né de recherches sur les radars ?', ['Le four à micro-ondes', 'Le réfrigérateur', 'Le mixeur', 'La cafetière']],
  [2, 'À quoi servait d’abord le papier bulle, dans l’idée de ses inventeurs ?', ['De papier peint', 'D’emballage', 'De matelas', 'De parapluie']],
  [2, 'Qui a inventé la pile électrique ?', ['Alessandro Volta', 'Luigi Galvani', 'André-Marie Ampère', 'Michael Faraday']],
  [2, 'Qui a breveté le téléphone en 1876 ?', ['Alexander Graham Bell', 'Thomas Edison', 'Samuel Morse', 'Guglielmo Marconi']],
  // Cinéma
  [8, 'Qui a réalisé « Les Dents de la mer » et « E.T. » ?', ['Steven Spielberg', 'George Lucas', 'James Cameron', 'Ridley Scott']],
  [8, 'Quel acteur joue Jack dans « Titanic » ?', ['Leonardo DiCaprio', 'Brad Pitt', 'Matt Damon', 'Johnny Depp']],
  [8, 'Dans quelle ville se tient le festival de la Palme d’or ?', ['Cannes', 'Deauville', 'Nice', 'Biarritz']],
  [8, 'Quelle statuette récompense chaque année le cinéma français ?', ['Le César', 'Le Molière', 'Le Goncourt', 'La Victoire']],
  [8, 'Quel pionnier a tourné « Le Voyage dans la Lune » en 1902 ?', ['Georges Méliès', 'Louis Lumière', 'Charlie Chaplin', 'Abel Gance']],
  [8, 'Dans quel quartier de Paris vit Amélie Poulain ?', ['Montmartre', 'Le Marais', 'Belleville', 'Saint-Germain']],
  [8, 'Quel réalisateur a tourné « Psychose » et « Les Oiseaux » ?', ['Alfred Hitchcock', 'Orson Welles', 'Stanley Kubrick', 'Billy Wilder']],
  [8, 'Comment s’appelle le festival de cinéma de Venise ?', ['La Mostra', 'La Berlinale', 'La Croisette', 'Le Festival Lumière']],
  [8, 'Qui partage l’affiche de « La Grande Vadrouille » avec Louis de Funès ?', ['Bourvil', 'Jean Gabin', 'Fernandel', 'Jean Marais']],
  [8, 'Quel film de 2011 réunit Omar Sy et François Cluzet ?', ['Intouchables', 'Les Choristes', 'Le Dîner de cons', 'La Haine']],
  [8, 'Dans quelle ville est muté le héros de « Bienvenue chez les Ch’tis » ?', ['Bergues', 'Lille', 'Dunkerque', 'Roubaix']],
  [8, 'Combien d’images par seconde défilent dans un film de cinéma classique ?', ['24', '12', '50', '100']],
  [8, 'Quel réalisateur a tourné « Les Quatre Cents Coups » ?', ['François Truffaut', 'Jean-Luc Godard', 'Éric Rohmer', 'Claude Chabrol']],
  [8, 'Quelle actrice française a quitté le cinéma pour défendre les animaux ?', ['Brigitte Bardot', 'Catherine Deneuve', 'Jeanne Moreau', 'Simone Signoret']],
  [8, 'De quelle ville vient le surnom du cinéma « Bollywood » ?', ['Bombay', 'Bangalore', 'Delhi', 'Calcutta']],
  [8, 'Quel réalisateur a tourné « Le Grand Bleu » et « Léon » ?', ['Luc Besson', 'Jean-Pierre Jeunet', 'Claude Lelouch', 'Jacques Audiard']],
  [8, 'Dans « Le Magicien d’Oz », de quelle couleur est la route de briques ?', ['Jaune', 'Rouge', 'Bleue', 'Verte']],
  [8, 'Qui joue Cyrano dans le film de Jean-Paul Rappeneau, en 1990 ?', ['Gérard Depardieu', 'Daniel Auteuil', 'Jean Reno', 'Christian Clavier']],
  [8, 'Quel acteur du muet a créé le personnage de Charlot ?', ['Charlie Chaplin', 'Buster Keaton', 'Harold Lloyd', 'Stan Laurel']],
  // Jeux et loisirs
  [9, 'Aux échecs, quelle pièce se déplace en L ?', ['Le cavalier', 'Le fou', 'La tour', 'Le roi']],
  [9, 'Aux échecs, avec quelle pièce le roi fait-il le roque ?', ['La tour', 'Le fou', 'La dame', 'Le cavalier']],
  [9, 'Aux échecs, comment s’appelle la fin où le roi ne peut plus s’échapper ?', ['Échec et mat', 'Le pat', 'Le roque', 'Le gambit']],
  [9, 'Sur un dé classique, combien font deux faces opposées ?', ['7', '6', '8', '12']],
  [9, 'Aux dames, combien de pions a chaque joueur sur un damier de 100 cases ?', ['20', '12', '16', '24']],
  [9, 'À la pétanque, comment appelle-t-on la petite boule à viser ?', ['Le cochonnet', 'Le palet', 'La bille', 'Le pion']],
  [9, 'Quelle enseigne de cartes a la forme d’un fer de lance noir ?', ['Le pique', 'Le trèfle', 'Le carreau', 'Le cœur']],
  [9, 'Combien de figures compte un jeu de 52 cartes ?', ['12', '16', '8', '13']],
  [9, 'Au sudoku classique, quels chiffres faut-il placer ?', ['De 1 à 9', 'De 0 à 9', 'De 1 à 8', 'De 1 à 6']],
  [9, 'Quel jeu de cartes français se joue avec 32 cartes et un atout ?', ['La belote', 'Le poker', 'Le bridge', 'Le rami']],
  [9, 'Combien de dés lance-t-on au 421 ?', ['3', '2', '4', '5']],
  [9, 'Avec quoi joue-t-on au mah-jong ?', ['Des tuiles', 'Des cartes', 'Des billes', 'Des bâtons']],
  [9, 'Au tarot, combien y a-t-il d’atouts, sans compter l’Excuse ?', ['21', '22', '18', '24']],
  [9, 'Au billard américain, quel numéro porte la boule noire ?', ['8', '1', '13', '15']],
  [9, 'Au jeu de go, de quelles couleurs sont les pierres ?', ['Noires et blanches', 'Rouges et bleues', 'Noires et rouges', 'Blanches et jaunes']],
  // Drôle de monde : des faits vrais, mais qui font sourire.
  [10, 'Quel animal a des dents qui poussent toute sa vie ?', ['Le lapin', 'Le chien', 'Le chat', 'Le mouton']],
  [10, 'Combien de poches a l’estomac d’une vache ?', ['4', '1', '2', '6']],
  [10, 'De quelle couleur est la langue d’une girafe ?', ['Violet foncé', 'Rose vif', 'Jaune pâle', 'Vert clair']],
  [10, 'Lequel de ces animaux ne peut pas sauter ?', ['L’éléphant', 'Le cheval', 'Le chat', 'Le kangourou']],
  [10, 'Quel oiseau sait voler à reculons ?', ['Le colibri', 'Le pigeon', 'Le moineau', 'L’aigle']],
  [10, 'Où se trouve la bouche d’une étoile de mer ?', ['Sous son corps', 'Au bout d’un bras', 'Sur son dos', 'Nulle part']],
  [10, 'Dans l’arène, qu’est-ce qui excite vraiment le taureau ?', ['Le mouvement de la cape', 'La couleur rouge', 'L’odeur du public', 'Le bruit des trompettes']],
  [10, 'Pourquoi les flamants roses sont-ils roses ?', ['À cause de leur nourriture', 'À cause du soleil', 'À cause de la boue', 'À cause de leur sang']],
  [10, 'Combien de pattes ont la plupart des mille-pattes ?', ['Bien moins de mille', 'Exactement mille', 'Plus de deux mille', 'Exactement cent']],
  [10, 'Quel minuscule animal a survécu au vide de l’espace ?', ['Le tardigrade', 'La fourmi', 'Le scorpion', 'La méduse']],
  [10, 'Comment dorment les dauphins ?', ['Un demi-cerveau à la fois', 'Couchés sur une plage', 'Accrochés à une algue', 'Jamais de leur vie']],
  [10, 'De quelle couleur est la peau d’un ours polaire, sous sa fourrure ?', ['Noire', 'Blanche', 'Rose', 'Grise']],
  [10, 'Quel animal peut tourner la tête de 270 degrés ?', ['La chouette', 'Le chat', 'Le lézard', 'Le cheval']],
  [10, 'Quel fruit porte ses graines à l’extérieur ?', ['La fraise', 'La framboise', 'La cerise', 'La myrtille']],
  // Renforts pour les thèmes d'origine.
  [4, 'De quel pays vient le judo ?', ['Le Japon', 'La Chine', 'La Corée', 'La Thaïlande']],
  [4, 'Combien de joueurs par équipe sur un terrain de basket ?', ['5', '6', '7', '4']],
  [4, 'Combien de joueurs par équipe sur un terrain de volley ?', ['6', '5', '7', '8']],
  [4, 'Quel tournoi de tennis se joue sur gazon à Londres ?', ['Wimbledon', 'L’US Open', 'L’Open d’Australie', 'Roland-Garros']],
  [4, 'Combien de haies sur un 110 mètres haies ?', ['10', '8', '12', '11']],
  [4, 'Dans quel sport utilise-t-on un fleuret ?', ['L’escrime', 'Le golf', 'Le polo', 'Le hockey']],
  [4, 'Quelle ville a accueilli les Jeux olympiques d’été de 2024 ?', ['Paris', 'Los Angeles', 'Londres', 'Tokyo']],
  [4, 'Combien de sets faut-il gagner pour remporter un match masculin de Grand Chelem ?', ['3', '2', '4', '5']],
  [6, 'De quelle région vient le cassoulet ?', ['L’Occitanie', 'L’Alsace', 'La Bretagne', 'La Picardie']],
  [6, 'Quel fromage normand est vendu dans une boîte ronde en bois ?', ['Le camembert', 'Le comté', 'Le roquefort', 'Le cantal']],
  [6, 'Quel légume est la base du gaspacho ?', ['La tomate', 'La courgette', 'Le chou', 'La betterave']],
  [6, 'De quel pays vient le risotto ?', ['L’Italie', 'L’Espagne', 'La Grèce', 'Le Portugal']],
  [6, 'Avec quel fruit fait-on le cidre ?', ['La pomme', 'La poire', 'Le raisin', 'La prune']],
  [6, 'Qu’est-ce qui fait lever la pâte à pain ?', ['La levure', 'Le sel', 'Le sucre', 'L’huile']],
  [6, 'Qu’y a-t-il au cœur d’une omelette norvégienne ?', ['De la glace', 'Du saumon', 'Du fromage', 'Des œufs durs']],
  [6, 'Avec quoi fabrique-t-on le chocolat ?', ['Les fèves de cacao', 'Les grains de café', 'Les noix de coco', 'Les gousses de vanille']],
  [7, 'Quel est le pluriel de « bijou » ?', ['Bijoux', 'Bijous', 'Bijoues', 'Bijeaux']],
  [7, 'Que veut dire « coûter les yeux de la tête » ?', ['Être très cher', 'Faire mal aux yeux', 'Être introuvable', 'Être gratuit']],
  [7, 'Que veut dire « avoir un chat dans la gorge » ?', ['Être enroué', 'Avoir faim', 'Être jaloux', 'Mentir']],
  [7, 'Que veut dire « mettre la puce à l’oreille » ?', ['Éveiller un soupçon', 'Chuchoter un secret', 'Donner un ordre', 'Faire une blague']],
  [7, 'Combien de « s » compte le mot « assassin » ?', ['4', '3', '5', '2']],
  [7, 'Comment appelle-t-on les habitants de Nancy ?', ['Les Nancéiens', 'Les Nancyens', 'Les Nancois', 'Les Nancyates']],
  [7, 'Comment appelle-t-on les habitants de Pont-à-Mousson ?', ['Les Mussipontains', 'Les Pontissaliens', 'Les Moussonnais', 'Les Pontois']],
  [7, 'Que veut dire « avoir la tête dans les nuages » ?', ['Être distrait', 'Avoir le vertige', 'Être très grand', 'Avoir mal au crâne']],
  [7, 'Quel mot est le contraire de « généreux » ?', ['Avare', 'Gentil', 'Riche', 'Timide']],
  [5, 'Quel animal construit des barrages sur les rivières ?', ['Le castor', 'La loutre', 'Le ragondin', 'Le blaireau']],
  [5, 'Comment s’appelle la femelle du cerf ?', ['La biche', 'La chevrette', 'La hase', 'La laie']],
  [5, 'Quel est le plus grand des félins ?', ['Le tigre', 'Le lion', 'Le jaguar', 'Le léopard']],
  [5, 'Que mange presque uniquement le koala ?', ['De l’eucalyptus', 'Du bambou', 'Des insectes', 'Des fruits']],
  [5, 'Combien de pattes a un insecte ?', ['6', '8', '4', '10']],
  [5, 'Quel arbre est surnommé l’arbre aux quarante écus ?', ['Le ginkgo', 'L’érable', 'Le platane', 'Le magnolia']],
  [0, 'Quel navigateur a atteint l’Amérique en 1492 ?', ['Christophe Colomb', 'Vasco de Gama', 'Fernand de Magellan', 'Jacques Cartier']],
  [0, 'Quel roi de France a été guillotiné en 1793 ?', ['Louis XVI', 'Louis XV', 'Louis XIV', 'Charles X']],
  [0, 'En quelle année a commencé la Seconde Guerre mondiale ?', ['1939', '1938', '1940', '1941']],
  [0, 'Pour quel événement la tour Eiffel a-t-elle été construite ?', ['L’Exposition universelle de 1889', 'Les Jeux olympiques de 1900', 'Le centenaire de Napoléon', 'Le couronnement d’un roi']],
  [0, 'Qui était le chef des Huns ?', ['Attila', 'Gengis Khan', 'Alaric', 'Clovis']],
  [0, 'Quel roi des Francs a été baptisé à Reims ?', ['Clovis', 'Charlemagne', 'Pépin le Bref', 'Dagobert']],
  [1, 'Quelle est la capitale du Brésil ?', ['Brasília', 'Rio de Janeiro', 'São Paulo', 'Salvador']],
  [1, 'Quel est le plus long fleuve d’Europe ?', ['La Volga', 'Le Danube', 'Le Rhin', 'Le Dniepr']],
  [1, 'Dans quel pays se trouve Tombouctou ?', ['Le Mali', 'Le Niger', 'Le Sénégal', 'Le Tchad']],
  [1, 'Quelle mer ou quel océan baigne Biarritz ?', ['L’Atlantique', 'La Méditerranée', 'La Manche', 'La mer du Nord']],
  [1, 'Quel est le plus grand pays du monde ?', ['La Russie', 'Le Canada', 'La Chine', 'Les États-Unis']],
  [1, 'Quelle île française est surnommée l’île de Beauté ?', ['La Corse', 'La Réunion', 'Belle-Île', 'Oléron']],
  [3, 'Qui a écrit « Le Comte de Monte-Cristo » ?', ['Alexandre Dumas', 'Victor Hugo', 'Jules Verne', 'Émile Zola']],
  [3, 'Qui a composé « La Flûte enchantée » ?', ['Mozart', 'Beethoven', 'Verdi', 'Wagner']],
  [3, 'Quel peintre est célèbre pour ses danseuses ?', ['Edgar Degas', 'Paul Cézanne', 'Paul Gauguin', 'Georges Seurat']],
  [3, 'Qui a écrit « Cyrano de Bergerac » ?', ['Edmond Rostand', 'Molière', 'Jean Racine', 'Alfred de Musset']],
  [3, 'Do, ré, mi… combien de notes différentes dans la gamme de do majeur ?', ['7', '8', '6', '12']],
  // Musique
  [11, 'Combien de lignes compte une portée de musique ?', ['5', '4', '6', '7']],
  [11, 'Sur une partition, quelle clé sert aux notes graves ?', ['La clé de fa', 'La clé de sol', 'La clé de mi', 'La clé de si']],
  [11, 'Quel instrument cache des marteaux qui frappent des cordes ?', ['Le piano', 'L’orgue', 'L’accordéon', 'Le xylophone']],
  [11, 'Combien de noires vaut une ronde ?', ['4', '2', '3', '8']],
  [11, 'De quel pays vient le flamenco ?', ['L’Espagne', 'Le Portugal', 'L’Italie', 'Le Mexique']],
  [11, 'Dans quelle ville le jazz est-il né, selon la tradition ?', ['La Nouvelle-Orléans', 'Chicago', 'New York', 'Memphis']],
  [11, 'Qui a écrit « La Marseillaise » ?', ['Rouget de Lisle', 'Hector Berlioz', 'Napoléon Ier', 'Victor Hugo']],
  [11, 'Lequel de ces instruments se joue avec un archet ?', ['Le violoncelle', 'La harpe', 'La guitare', 'Le banjo']],
  [11, 'Combien de cordes a un violon ?', ['4', '5', '6', '3']],
  [11, 'Qui chantait « La Vie en rose » ?', ['Édith Piaf', 'Dalida', 'Barbara', 'Juliette Gréco']],
  [11, 'Quel instrument surnomme-t-on le « piano à bretelles » ?', ['L’accordéon', 'L’harmonica', 'Le banjo', 'La cornemuse']],
  [11, 'Dans quel pays est né Frédéric Chopin ?', ['La Pologne', 'La France', 'L’Autriche', 'La Hongrie']],
  [11, 'Quel instrument écossais a un sac et des tuyaux ?', ['La cornemuse', 'L’ocarina', 'La vielle', 'Le tuba']],
  [11, 'Comment appelle-t-on un groupe de trois musiciens ?', ['Un trio', 'Un duo', 'Un quatuor', 'Un quintette']],
  [11, 'Dans un quatuor à cordes, quel instrument joue le plus grave ?', ['Le violoncelle', 'L’alto', 'Le violon', 'La contrebasse']],
  [11, 'Comment appelle-t-on la vitesse d’un morceau de musique ?', ['Le tempo', 'Le timbre', 'La nuance', 'La gamme']],
  // Contes et légendes
  [12, 'Que perd Cendrillon en quittant le bal ?', ['Une pantoufle de verre', 'Un collier de perles', 'Un gant de soie', 'Sa couronne d’or']],
  [12, 'Combien de nains accueillent Blanche-Neige ?', ['7', '5', '6', '12']],
  [12, 'Dans quel conte entend-on « Tire la chevillette, la bobinette cherra » ?', ['Le Petit Chaperon rouge', 'Le Petit Poucet', 'Les Trois Petits Cochons', 'Boucle d’or']],
  [12, 'Que sème d’abord le Petit Poucet pour retrouver son chemin ?', ['Des cailloux blancs', 'Des boutons dorés', 'Des plumes d’oie', 'Des noyaux de cerise']],
  [12, 'Combien de temps dort la Belle au bois dormant, chez Perrault ?', ['Cent ans', 'Dix ans', 'Mille ans', 'Sept ans']],
  [12, 'En quoi la fée change-t-elle la citrouille de Cendrillon ?', ['En carrosse', 'En maison', 'En cheval', 'En bateau']],
  [12, 'Chez Perrault, quel animal porte des bottes ?', ['Le chat', 'Le chien', 'Le renard', 'Le loup']],
  [12, 'Qui a écrit « La Petite Sirène » ?', ['Hans Christian Andersen', 'Charles Perrault', 'Les frères Grimm', 'Jean de La Fontaine']],
  [12, 'Dans la fable, qui gagne la course contre le lièvre ?', ['La tortue', 'Le renard', 'L’escargot', 'Le hérisson']],
  [12, 'Que se passe-t-il quand Pinocchio ment ?', ['Son nez s’allonge', 'Ses oreilles bougent', 'Il devient tout rouge', 'Il perd une dent']],
  [12, 'Quel détective habite au 221B Baker Street ?', ['Sherlock Holmes', 'Rouletabille', 'Arsène Lupin', 'Le chevalier Dupin']],
  [12, 'Quel héros de la forêt de Sherwood vole les riches pour les pauvres ?', ['Robin des Bois', 'Guillaume Tell', 'Lancelot', 'Arsène Lupin']],
  [12, 'Dans « Alice au pays des merveilles », qui est toujours en retard ?', ['Le lapin blanc', 'Le chat de Cheshire', 'La chenille', 'Le loir']],
  [12, 'De quoi est faite la maison de la sorcière de « Hansel et Gretel » ?', ['De pain et de friandises', 'De paille et de boue', 'De glace et de neige', 'De verre et d’argent']],
  [12, 'Quelle petite fée accompagne Peter Pan ?', ['La fée Clochette', 'La fée Morgane', 'La fée Carabosse', 'La fée Viviane']],
  [12, 'Combien de voleurs affronte Ali Baba ?', ['40', '12', '100', '7']],
  // Renforts : histoire
  [0, 'En quelle année Charlemagne a-t-il été couronné empereur ?', ['800', '732', '987', '1066']],
  [0, 'Quel duc normand a conquis l’Angleterre en 1066 ?', ['Guillaume le Conquérant', 'Richard Cœur de Lion', 'Rollon', 'Hugues Capet']],
  [0, 'Quel roi a fait du château de Versailles ce qu’il est aujourd’hui ?', ['Louis XIV', 'Louis XIII', 'Henri IV', 'François Iᵉʳ']],
  [0, 'Qui a délivré Orléans assiégée en 1429 ?', ['Jeanne d’Arc', 'Aliénor d’Aquitaine', 'Catherine de Médicis', 'Anne de Bretagne']],
  [0, 'Quel pharaon a été retrouvé dans une tombe presque intacte en 1922 ?', ['Toutânkhamon', 'Ramsès II', 'Khéops', 'Akhenaton']],
  [0, 'Selon la légende, quel empereur jouait de la lyre pendant que Rome brûlait ?', ['Néron', 'Caligula', 'Auguste', 'Trajan']],
  [0, 'Quels guerriers du Nord attaquaient les côtes en drakkar ?', ['Les Vikings', 'Les Huns', 'Les Wisigoths', 'Les Mongols']],
  [0, 'En quelle année les billets en euros sont-ils arrivés en France ?', ['2002', '1999', '2000', '2005']],
  [0, 'Quel animal a été jugé lors de vrais procès au Moyen Âge ?', ['Le cochon', 'La girafe', 'Le dauphin', 'Le perroquet']],
  // Renforts : géographie
  [1, 'Quelle est la capitale de l’Espagne ?', ['Madrid', 'Barcelone', 'Séville', 'Valence']],
  [1, 'Quel est le plus long fleuve d’Afrique ?', ['Le Nil', 'Le Congo', 'Le Niger', 'Le Zambèze']],
  [1, 'Dans quel pays se trouve Marrakech ?', ['Le Maroc', 'L’Algérie', 'La Tunisie', 'L’Égypte']],
  [1, 'Quelles montagnes séparent la France de l’Espagne ?', ['Les Pyrénées', 'Les Alpes', 'Le Jura', 'Les Vosges']],
  [1, 'Quelle est la capitale de la Belgique ?', ['Bruxelles', 'Anvers', 'Liège', 'Bruges']],
  [1, 'Quel pays a pour capitale Oslo ?', ['La Norvège', 'La Suède', 'Le Danemark', 'La Finlande']],
  [1, 'Dans quel océan se trouve l’île de La Réunion ?', ['L’océan Indien', 'L’Atlantique', 'Le Pacifique', 'L’océan Arctique']],
  [1, 'Quel est le plus haut volcan actif d’Europe ?', ['L’Etna', 'Le Vésuve', 'Le Stromboli', 'L’Hekla']],
  [1, 'Quelle est la capitale de l’Irlande ?', ['Dublin', 'Cork', 'Belfast', 'Galway']],
  // Renforts : sport
  [4, 'Combien de joueurs par équipe sur un terrain de handball ?', ['7', '6', '5', '8']],
  [4, 'Dans quel sport peut-on réussir un « albatros » ?', ['Le golf', 'Le surf', 'Le ski', 'La voile']],
  [4, 'Combien de minutes dure un match de football, hors arrêts de jeu ?', ['90', '80', '100', '120']],
  [4, 'Dans quel pays le rugby est-il né ?', ['L’Angleterre', 'La France', 'La Nouvelle-Zélande', 'L’Irlande']],
  [4, 'Parmi ces ceintures de judo, laquelle est la plus haute ?', ['La noire', 'La marron', 'La bleue', 'La verte']],
  [4, 'Que poussent les joueurs de hockey sur glace ?', ['Un palet', 'Un ballon', 'Une balle', 'Un volant']],
  // Renforts : nature
  [5, 'Combien de pattes a un crabe, pinces comprises ?', ['10', '8', '6', '12']],
  [5, 'Quel oiseau qui ne vole pas est le symbole de la Nouvelle-Zélande ?', ['Le kiwi', 'Le toucan', 'Le pélican', 'Le flamant']],
  [5, 'Quel arbre est le plus haut du monde ?', ['Le séquoia', 'Le baobab', 'Le chêne', 'Le palmier']],
  [5, 'Que fabrique le ver à soie ?', ['Un cocon', 'Du miel', 'De la cire', 'Une toile']],
  [5, 'Comment s’appelle la femelle du sanglier ?', ['La laie', 'La biche', 'La hase', 'La chèvre']],
  // Renforts : cuisine
  [6, 'Quel fromage est célèbre pour ses gros trous ?', ['L’emmental', 'Le brie', 'Le roquefort', 'La mozzarella']],
  [6, 'De quel pays vient la paella ?', ['L’Espagne', 'L’Italie', 'Le Portugal', 'Le Mexique']],
  [6, 'Quelle herbe fait la couleur du pesto ?', ['Le basilic', 'Le persil', 'La menthe', 'La coriandre']],
  [6, 'Quelle épice donne sa couleur jaune au curry ?', ['Le curcuma', 'Le safran', 'Le paprika', 'Le cumin']],
  [6, 'De quelle ville viennent les bêtises, ces bonbons à la menthe ?', ['Cambrai', 'Lille', 'Arras', 'Amiens']],
  [6, 'Quel gâteau breton est le plus chargé en beurre ?', ['Le kouign-amann', 'Le savarin', 'Le clafoutis', 'Le baba']],
  [6, 'Quel fruit met-on dans un clafoutis traditionnel ?', ['La cerise', 'La pomme', 'La poire', 'L’abricot']],
  // Renforts : langue
  [7, 'Quel est le pluriel de « œil » ?', ['Yeux', 'Œils', 'Œuils', 'Yeuxs']],
  [7, 'Que veut dire « donner sa langue au chat » ?', ['Renoncer à deviner', 'Dire un secret', 'Parler trop vite', 'Avoir très faim']],
  [7, 'Que veut dire « avoir la chair de poule » ?', ['Frissonner', 'Avoir faim', 'Avoir chaud', 'Être fatigué']],
  [7, 'Combien de syllabes compte un alexandrin ?', ['12', '10', '8', '14']],
  [7, 'Que veut dire « casser les pieds » ?', ['Ennuyer quelqu’un', 'Faire tomber quelqu’un', 'Danser très mal', 'Marcher longtemps']],
  [7, 'Quelle lettre est la plus utilisée en français ?', ['Le E', 'Le A', 'Le S', 'Le I']],
  // Renforts : cinéma
  [8, 'Quel réalisateur a tourné « Titanic » et « Avatar » ?', ['James Cameron', 'Steven Spielberg', 'Ridley Scott', 'Peter Jackson']],
  [8, 'Quel acteur jouait le gendarme de Saint-Tropez ?', ['Louis de Funès', 'Bourvil', 'Jean Gabin', 'Michel Serrault']],
  [8, 'Quelle statuette récompense le cinéma américain ?', ['L’Oscar', 'Le César', 'La Palme', 'Le Goncourt']],
  [8, 'Quel film muet français a gagné l’Oscar du meilleur film en 2012 ?', ['The Artist', 'Intouchables', 'La Môme', 'Amélie']],
  [8, 'Qui a réalisé « Le Fabuleux Destin d’Amélie Poulain » ?', ['Jean-Pierre Jeunet', 'Luc Besson', 'François Ozon', 'Cédric Klapisch']],
  // Renforts : jeux
  [9, 'Combien de pièces compte un jeu de dominos double-six ?', ['28', '36', '24', '32']],
  [9, 'Combien de cartes compte un jeu de belote ?', ['32', '52', '36', '40']],
  [9, 'Aux échecs, quelle pièce ne bouge qu’en diagonale ?', ['Le fou', 'La tour', 'Le cavalier', 'Le roi']],
  [9, 'Au jeu de l’oie, que fait-on en tombant sur une oie ?', ['On avance encore autant', 'On recule de trois', 'On passe un tour', 'On gagne la partie']],
  [9, 'Combien de chevaux a chaque joueur aux petits chevaux ?', ['4', '3', '5', '6']],
  // Renforts : drôle de monde
  [10, 'De quelle couleur étaient beaucoup de carottes avant d’être orange ?', ['Violettes', 'Bleues', 'Roses', 'Noires']],
  [10, 'Combien d’yeux a une abeille ?', ['5', '2', '4', '8']],
  [10, 'Quel animal peut dormir jusqu’à 20 heures par jour ?', ['Le koala', 'Le chien', 'Le cheval', 'La girafe']],
  [10, 'Quel animal peut vivre sans jamais boire, grâce à l’eau des graines ?', ['Le rat-kangourou', 'Le chameau', 'Le lézard vert', 'Le hérisson']],
  [10, 'Que mesure une « année-lumière » ?', ['Une distance', 'Une durée', 'Une vitesse', 'Une lumière']],
  [10, 'Que font les chats environ deux tiers de leur journée ?', ['Ils dorment', 'Ils chassent', 'Ils mangent', 'Ils se lavent']],
];
// [question, vraie valeur, unité]
const ESTIM = [
  ['Hauteur de la tour Eiffel, antennes comprises ?', 330, 'm'], ['Combien d’os dans le squelette d’un adulte ?', 206, 'os'],
  ['Combien de touches sur un piano classique ?', 88, 'touches'], ['Combien de pays dans l’Union européenne ?', 27, 'pays'],
  ['Combien de départements en France, outre-mer compris ?', 101, 'départements'], ['Combien d’étoiles sur le drapeau des États-Unis ?', 50, 'étoiles'],
  ['Combien de cases sur un échiquier ?', 64, 'cases'], ['Combien de cartes dans un jeu de tarot ?', 78, 'cartes'],
  ['Combien de minutes dans une journée ?', 1440, 'min'], ['Combien de dents chez un adulte, sagesse comprise ?', 32, 'dents'],
  ['Distance moyenne de la Terre à la Lune ?', 384400, 'km'], ['Combien de joueurs en tout sur un terrain de rugby à XV ?', 30, 'joueurs'],
  ['Longueur d’un marathon ?', 42.195, 'km'], ['Combien de pays membres de l’ONU ?', 193, 'pays'],
  ['Tour de la Terre à l’équateur ?', 40075, 'km'], ['Combien de secondes dans une heure ?', 3600, 's'],
  ['Quelle est l’altitude officielle de l’Everest ?', 8849, 'm'],
  ['Combien de minutes y a-t-il dans une semaine ?', 10080, 'min'],
  ['Combien de cartes compte un jeu classique, sans les jokers ?', 52, 'cartes'],
  ['Combien de lettres compte l’alphabet grec ?', 24, 'lettres'],
  ['Combien de lettres compte l’alphabet russe ?', 33, 'lettres'],
  ['Quelle est l’altitude du mont Blanc, environ ?', 4806, 'm'],
  ['Combien pèse au minimum un ballon de foot de match, en grammes ?', 410, 'g'],
  ['Quelle est la hauteur d’un panier de basket, en centimètres ?', 305, 'cm'],
  ['Combien de jours Vénus met-elle pour faire le tour du Soleil ?', 225, 'jours'],
  ['Combien de cordes a une harpe de concert ?', 47, 'cordes'],
  ['Sur combien d’îles Venise est-elle bâtie, environ ?', 118, 'îles'],
  ['Combien de semaines dure en moyenne la grossesse d’une éléphante ?', 95, 'semaines'],
  ['Combien de kilomètres mesure la Loire ?', 1006, 'km'],
  ['Combien de minutes dure un match de rugby, sans les arrêts ?', 80, 'min'],
  ['Combien de secondes y a-t-il dans une journée ?', 86400, 's'],
  ['Combien d’heures y a-t-il dans une année de 365 jours ?', 8760, 'h'],
  ['Combien de points vaut une partie de tarot, toutes cartes réunies ?', 91, 'points'],
  ['Combien de cartes compte un jeu des 7 familles classique ?', 42, 'cartes'],
  ['Combien de cases compte le parcours du jeu de l’oie ?', 63, 'cases'],
  ['Combien de flèches (cases) sur un plateau de backgammon ?', 24, 'flèches'],
  ['Combien de députés compte l’Assemblée nationale française ?', 577, 'députés'],
  ['Quelle est la température moyenne à la surface de Vénus ?', 465, '°C'],
  ['Combien d’enfants Jean-Sébastien Bach a-t-il eus ?', 20, 'enfants'],
  ['Combien de jours compte une année bissextile ?', 366, 'jours'],
  ['Combien de touches blanches sur un piano de 88 touches ?', 52, 'touches'],
  ['Combien de pièces en tout sur un échiquier, en début de partie ?', 32, 'pièces'],
  ['Combien de litres de sang dans le corps d’un adulte, environ ?', 5, 'litres'],
  ['Vitesse du son dans l’air, environ ?', 1225, 'km/h'],
  ['Distance à vol d’oiseau entre Paris et Marseille ?', 660, 'km'],
  ['Combien de pattes a un homard ?', 10, 'pattes'],
  ['Combien de joueurs sur un terrain de football, les deux équipes réunies ?', 22, 'joueurs'],
  ['Combien de pattes ont trois araignées réunies ?', 24, 'pattes'],
  ['Longueur du tunnel sous la Manche, environ ?', 50, 'km'],
  ['Hauteur de la statue de la Liberté, socle compris ?', 93, 'm'],
  ['Longueur de la Seine ?', 777, 'km'],
  ['Combien de communes compte la France, environ ?', 34900, 'communes'],
  ['Vitesse maximale d’un TGV en service commercial ?', 320, 'km/h'],
  ['Combien d’habitants compte la France, en millions ?', 68, 'millions'],
  ['Combien de jours terrestres dure une année sur Mars ?', 687, 'jours'],
  ['Combien d’années a duré la guerre de Cent Ans ?', 116, 'ans'],
];
const ANC = 'du plus ancien au plus récent';
// [titre, critère, [[carte, valeur de tri, affichage]…]]
const FRISES = [
  ['Les grands moments', ANC, [['Pyramides de Gizeh', -2560, 'vers 2560 av. J.-C.'], ['Charlemagne couronné empereur', 800, '800'], ['Prise de la Bastille', 1789, '1789'], ['Premier pas sur la Lune', 1969, '1969']]],
  ['Les inventions', ANC, [['Imprimerie de Gutenberg', 1450, 'vers 1450'], ['Ampoule d’Edison', 1879, '1879'], ['Premier vol des frères Wright', 1903, '1903'], ['Naissance du Web', 1989, '1989']]],
  ['Histoire de France', ANC, [['Bataille d’Alésia', -52, '52 av. J.-C.'], ['Bataille de Marignan', 1515, '1515'], ['Sacre de Napoléon', 1804, '1804'], ['Armistice de la Grande Guerre', 1918, '1918']]],
  ['Poids lourds', 'du plus léger au plus lourd', [['Poule', 2.5, 'environ 2,5 kg'], ['Labrador', 30, 'environ 30 kg'], ['Vache', 700, 'environ 700 kg'], ['Éléphant d’Afrique', 6000, 'environ 6 tonnes']]],
  ['Les monuments', 'du plus petit au plus grand', [['Arc de triomphe', 50, '50 m'], ['Tours de Notre-Dame de Paris', 69, '69 m'], ['Statue de la Liberté, socle compris', 93, '93 m'], ['Tour Eiffel', 330, '330 m']]],
  ['Les planètes', 'de la plus petite à la plus grande', [['Mercure', 4879, '4 879 km'], ['Mars', 6779, '6 779 km'], ['La Terre', 12742, '12 742 km'], ['Jupiter', 139820, '139 820 km']]],
  ['Les transports', ANC, [['Première draisienne', 1817, '1817'], ['Premier métro de Paris', 1900, '1900'], ['Premier vol du Concorde', 1969, '1969'], ['Premier TGV en service', 1981, '1981']]],
  ['Les arts', ANC, [['La Joconde', 1503, 'vers 1503'], ['Le Malade imaginaire de Molière', 1673, '1673'], ['Les Misérables', 1862, '1862'], ['Premier film des frères Lumière', 1895, '1895']]],
  ['Les fleuves', 'du plus court au plus long', [['La Seine', 777, '777 km'], ['Le Rhône', 812, '812 km'], ['La Loire', 1006, 'environ 1 000 km'], ['Le Nil', 6650, 'environ 6 650 km']]],
  ['Le sport', ANC, [['Premiers Jeux olympiques modernes', 1896, '1896'], ['Premier Tour de France', 1903, '1903'], ['Première Coupe du monde de football', 1930, '1930'], ['La France championne du monde', 1998, '1998']]],
  ['Les balles', 'de la plus légère à la plus lourde', [['Balle de ping-pong', 2.7, '2,7 g'], ['Balle de tennis', 58, 'environ 58 g'], ['Ballon de football', 430, 'environ 430 g'], ['Boule de pétanque', 700, 'environ 700 g']]],
  ['Les naissances', ANC, [['Louis XIV', 1638, '1638'], ['Victor Hugo', 1802, '1802'], ['Marie Curie', 1867, '1867'], ['Charles de Gaulle', 1890, '1890']]],
  ['Les sommets', 'du plus bas au plus haut', [['Puy de Dôme', 1465, '1 465 m'], ['Mont Blanc', 4806, 'environ 4 806 m'], ['Kilimandjaro', 5895, '5 895 m'], ['Everest', 8849, '8 849 m']]],
  ['Les découvertes', ANC, [['Colomb atteint l’Amérique', 1492, '1492'], ['Vaccin de Pasteur contre la rage', 1885, '1885'], ['Découverte de la pénicilline', 1928, '1928'], ['Gagarine dans l’espace', 1961, '1961']]],
  ['La musique', ANC, [['Naissance de Mozart', 1756, '1756'], ['Création du Boléro de Ravel', 1928, '1928'], ['Premier album des Beatles', 1963, '1963'], ['Première Fête de la musique', 1982, '1982']]],
  ['Les rois de France', ANC, [['Baptême de Clovis', 496, 'vers 496'], ['Hugues Capet devient roi', 987, '987'], ['Sacre de Louis XIV', 1654, '1654'], ['Exécution de Louis XVI', 1793, '1793']]],
  ['La course des bêtes', 'du plus lent au plus rapide', [['Escargot', 0.005, 'quelques mètres par heure'], ['Tortue de terre', 0.5, 'moins de 1 km/h'], ['Cheval au galop', 50, 'environ 50 km/h'], ['Guépard', 110, 'plus de 100 km/h']]],
  ['Les objets du quotidien', ANC, [['Machine à vapeur de Watt', 1769, '1769'], ['Téléphone de Bell', 1876, '1876'], ['Stylo à bille de Biro', 1938, '1938'], ['Premier SMS envoyé', 1992, '1992']]],
  ['Les distances depuis Paris', 'de la plus courte à la plus longue', [['Paris – Lyon', 392, 'environ 400 km'], ['Paris – Marseille', 660, 'environ 660 km'], ['Paris – New York', 5840, 'environ 5 800 km'], ['La Terre – la Lune', 384400, 'environ 384 000 km']]],
];
// [ville, indice, latitude, longitude]
const LIEUX = [
  ['Brest', 'Finistère', 48.39, -4.49], ['Strasbourg', 'Bas-Rhin', 48.58, 7.75], ['Mont-Saint-Michel', 'Manche', 48.636, -1.511],
  ['Ajaccio', 'Corse-du-Sud', 41.92, 8.74], ['Lille', 'Nord', 50.63, 3.06], ['Marseille', 'Bouches-du-Rhône', 43.3, 5.37],
  ['Bordeaux', 'Gironde', 44.84, -0.58], ['Lyon', 'Rhône', 45.76, 4.84], ['Toulouse', 'Haute-Garonne', 43.6, 1.44],
  ['Nice', 'Alpes-Maritimes', 43.7, 7.27], ['Nantes', 'Loire-Atlantique', 47.22, -1.55], ['Chamonix', 'Haute-Savoie', 45.92, 6.87],
  ['Biarritz', 'Pyrénées-Atlantiques', 43.48, -1.56], ['Perpignan', 'Pyrénées-Orientales', 42.7, 2.9], ['Reims', 'Marne', 49.26, 4.03],
  ['Dijon', 'Côte-d’Or', 47.32, 5.04], ['Clermont-Ferrand', 'Puy-de-Dôme', 45.78, 3.08], ['Carcassonne', 'Aude', 43.21, 2.35],
  ['La Rochelle', 'Charente-Maritime', 46.16, -1.15], ['Bastia', 'Haute-Corse', 42.7, 9.45], ['Limoges', 'Haute-Vienne', 45.83, 1.26],
  ['Rouen', 'Seine-Maritime', 49.44, 1.1], ['Annecy', 'Haute-Savoie', 45.9, 6.13], ['Le Havre', 'Seine-Maritime', 49.49, 0.11],
  ['Montpellier', 'Hérault', 43.61, 3.88], ['Metz', 'Moselle', 49.12, 6.18], ['Tours', 'Indre-et-Loire', 47.39, 0.69],
  ['Calais', 'Pas-de-Calais', 50.95, 1.86], ['Lourdes', 'Hautes-Pyrénées', 43.09, -0.05], ['Quimper', 'Finistère', 48.0, -4.1],
  ['Avignon', 'Vaucluse', 43.95, 4.81], ['Orléans', 'Loiret', 47.9, 1.9],
  ['Grenoble', 'Isère', 45.19, 5.72], ['Saint-Malo', 'Ille-et-Vilaine', 48.65, -2.01], ['Arcachon', 'Gironde', 44.66, -1.17],
  ['Besançon', 'Doubs', 47.24, 6.02], ['Pau', 'Pyrénées-Atlantiques', 43.3, -0.37], ['Mulhouse', 'Haut-Rhin', 47.75, 7.34],
  ['Cherbourg', 'Manche', 49.64, -1.62], ['Saint-Tropez', 'Var', 43.27, 6.64], ['Vichy', 'Allier', 46.13, 3.43],
  ['Amiens', 'Somme', 49.89, 2.3], ['Poitiers', 'Vienne', 46.58, 0.34], ['Caen', 'Calvados', 49.18, -0.37],
];
// Typographie : espace fine insécable avant ? ! : ; et dans les guillemets, pour qu'un « ? » ne finisse jamais seul à la ligne.
const fine = (s) => s.replace(/ ([?!:;»])/g, '\u202f$1').replace(/« /g, '«\u202f');
QCM.forEach((q) => { q[1] = fine(q[1]); q[2] = q[2].map(fine); });
ESTIM.forEach((q) => { q[0] = fine(q[0]); });
// Projection équirectangulaire centrée sur 46,5° de latitude : 1000 unités de large, Corse comprise.
const LON0 = -5.3, LAT0 = 51.3, COSL = Math.cos(46.5 * Math.PI / 180), K = 1000 / (15.1 * COSL), HAUT = Math.round(10.1 * K);
const proj = (lat, lon) => [Math.round((lon - LON0) * COSL * K * 10) / 10, Math.round((LAT0 - lat) * K * 10) / 10];
const deproj = (x, y) => [LAT0 - y / K, LON0 + x / (COSL * K)];
const trace = (t) => { const r = []; for (let i = 0; i < t.length; i += 2) r.push(proj(t[i + 1], t[i])); return r; };
const CARTE = { largeur: 1000, hauteur: HAUT,
  contour: trace([2.5, 51.1, 3.2, 50.75, 4.0, 50.3, 4.8, 50.15, 5.0, 49.8, 5.8, 49.55, 6.4, 49.45, 7.0, 49.15, 8.2, 48.97, 7.8, 48.6, 7.6, 48.0, 7.55, 47.58, 7.0, 47.45, 6.1, 46.95, 6.1, 46.2, 6.8, 46.4, 6.85, 45.85, 7.15, 45.25, 6.6, 45.0, 7.0, 44.25, 7.5, 43.78, 7.25, 43.7, 5.9, 43.1, 5.35, 43.3, 4.6, 43.4, 3.5, 43.27, 3.05, 42.9, 3.15, 42.43, 1.7, 42.5, 0.7, 42.85, -0.7, 42.9, -1.78, 43.37, -1.55, 43.48, -1.25, 44.65, -1.25, 45.7, -1.8, 46.5, -2.2, 47.1, -3.0, 47.5, -4.35, 47.8, -4.75, 48.35, -4.6, 48.6, -3.5, 48.85, -2.0, 48.65, -1.5, 48.65, -1.6, 49.25, -1.95, 49.72, -1.26, 49.67, -1.15, 49.35, -0.2, 49.3, 0.1, 49.5, 1.4, 50.05, 1.6, 50.75]),
  corse: trace([9.4, 43.0, 9.55, 42.6, 9.45, 42.0, 9.2, 41.37, 8.8, 41.6, 8.6, 42.0, 8.65, 42.5, 9.1, 42.75, 9.35, 42.95]) };

const TITRES = ['Les équipes', 'Le Pari', 'L’Estimation', 'La Frise', 'Le Vol', 'La Carte', 'La Finale'];
// La règle de chaque épreuve, affichée pendant la lecture de sa première question.
const REGLES = ['', 'Choisis ta réponse, puis ta mise : 🛡️ Prudent +2 / −1 · 🔥 Sûr +3 / −3.', 'Tape un nombre : le plus proche prend 3 points, le plus loin 0.',
  'Numérote les cartes dans l’ordre : 1 point par carte bien placée, moins 1.', 'Juste : +2 et tu voles 1 point à un rival. Faux : −1.',
  'Deux lieux : plante ta punaise au plus près, le total en km compte.', 'Finale : tout compte double, ta mise est faite.'].map(fine);


const REVELE = 6000, ETAPE = REVELE / 3, VOL = 8000; // révélation en trois temps de 2 s : répartition, bonne réponse, points
// Annonce de chaque épreuve, lue pendant la phase 'intro' : on respire entre deux épreuves et la règle est claire.
// Durée de la partie, votée pendant la préparation : nombre de questions par épreuve (index = manche).
// Courte : 8 questions (3½ à 4½ min). Moyenne : 10 (4½ à 5½ min). Longue : 12 (5½ à 6½ min).
// Les mêmes durées sont écrites sur les boutons de vote (DUR dans l'écran).
// Chaque question en plus garde le même barème : les espérances (Prudent 3p−1, Sûr 6p−3…) ne changent pas.
const NB = { courte: [0, 2, 1, 1, 1, 2, 1], moyenne: [0, 3, 2, 1, 1, 2, 1], longue: [0, 3, 2, 2, 1, 3, 1] };
const DUREES = { courte: 'courte', moyenne: 'moyenne', longue: 'longue' };
const MOTS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq'];
function regle(m, n) {
  if (m === 2 && n > 1) return fine(cap(MOTS[n]) + ' nombres à deviner : à chaque fois, le plus proche prend 3 points, le plus loin 0.');
  if (m === 3 && n > 1) return fine(cap(MOTS[n]) + ' frises : 1 point par carte bien placée, moins 1, à chaque frise.');
  if (m === 5) return fine(cap(MOTS[n] || String(n)) + ' lieux : plante ta punaise au plus près, le total en km compte.');
  return REGLES[m];
}
function intro(m, n) {
  const N = cap(MOTS[n] || String(n));
  if (m === 1) return 'Épreuve 1, le Pari. ' + N + ' questions. Choisis ta réponse, puis ta mise : Prudent gagne 2 ou perd 1, Sûr gagne 3 ou perd 3.';
  if (m === 2) return 'Épreuve 2, l’Estimation. ' + (n > 1 ? N + ' nombres à deviner : à chaque fois, le plus proche prend 3 points.' : 'Tape un nombre : le plus proche prend 3 points.');
  if (m === 3) return 'Épreuve 3, la Frise. ' + (n > 1 ? N + ' frises : remets chaque fois les quatre cartes dans l’ordre.' : 'Remets les quatre cartes dans l’ordre.');
  if (m === 4) return 'Épreuve 4, le Vol. Réponds juste et tu voleras un point à un rival. Les autres cacheront un cadenas.';
  return 'Épreuve 5, la Carte. ' + N + ' villes : plante ta punaise au plus près.';
}
const EQ = { plume: 'Plume', gomme: 'Gomme' };
// Préparation : chacun choisit son équipe. Une équipe ne reste jamais vide, et l'écart ne dépasse pas 2 joueurs
// (les moyennes comparent des équipes inégales, mais un contre cinq rendrait le bonus d'équipe trop aléatoire).
function peutChanger(e, ctx, id, t) {
  const de = e.equipe[id]; if (!de || de === t) return false;
  const n = { plume: 0, gomme: 0 }; for (const j of ctx.joueurs) if (e.equipe[j.id]) n[e.equipe[j.id]]++;
  return n[de] - 1 >= 1 && n[t] + 1 - (n[de] - 1) <= 2;
}
function nettoyerNom(x) {
  if (typeof x !== 'string') return '';
  const s = x.replace(/[\u0000-\u001f\u007f<>{}\[\]\\]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 16).join('').trim();
}
const plat = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
// Majorité des votes des présents ; égalité ou aucun vote : partie moyenne (le compromis).
function choixDuree(e, ctx) {
  const n = { courte: 0, moyenne: 0, longue: 0 };
  for (const j of ctx.joueurs) { const d = e.votes[j.id]; if (n[d] !== undefined) n[d]++; }
  const max = Math.max(n.courte, n.moyenne, n.longue);
  if (n.moyenne === max || (n.courte === max && n.longue === max)) return 'moyenne';
  return n.courte === max ? 'courte' : 'longue';
}
function demarrer(e, ctx) {
  const ids = ctx.joueurs.map((j) => j.id);
  // Une équipe vidée par un départ récupère un joueur au hasard.
  for (const t of ['plume', 'gomme']) if (ids.length >= 2 && !ids.some((id) => e.equipe[id] === t)) e.equipe[ctx.melanger(ids)[0]] = t;
  e.duree = choixDuree(e, ctx); e.nb = NB[e.duree];
  debutManche(e, ctx, 1);
  e.annonce = 'Partie ' + DUREES[e.duree] + ', ' + e.noms.plume + ' contre ' + e.noms.gomme + ' ! ' + e.annonce;
}
const autreEq = (t) => (t === 'plume' ? 'gomme' : 'plume');
const ici = (ctx, id) => ctx.joueurs.some((j) => j.id === id);
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const moyenne = (t) => (t.length ? t.reduce((a, b) => a + b, 0) / t.length : null);
function fmt(x, d) {
  const s = Math.abs(x).toFixed(d || 0).split('.');
  return (x < 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (s[1] ? ',' + s[1] : '');
}
function nombre(x) { const t = Math.round(x * 1000) / 1000; return fmt(t, Number.isInteger(t) ? 0 : Math.min(3, (String(t).split('.')[1] || '').length)); }
function km(a, b) { // formule de haversine, a et b en [latitude, longitude]
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function passer(e, phase, duree, ctx) { e.phase = phase; e.total = duree; e.debut = ctx.maintenant; e.finA = ctx.maintenant + duree; }
function tireQcm(e) { return piocher(e, e.themes[e.tour++ % THEMES.length]); }
// Tirage sans répétition, même déguisée : une question dont la bonne réponse est déjà sortie dans la partie
// (deux formulations du même fait, ou deux questions qui se trahissent) est sautée.
function piocher(e, t) {
  const pile = e.parTheme[t], vu = e.dejaRep || (e.dejaRep = []);
  for (let k = pile.length - 1; k >= 0; k--) {
    const r = QCM[pile[k]][2][0].toLowerCase();
    if (vu.indexOf(r) < 0) { vu.push(r); return pile.splice(k, 1)[0]; }
  }
  return pile.pop();
}
// Phase 'lecture' : la question est lue à voix haute, réponses cachées, puis tout le monde les voit s'ouvrir en même temps.
// Durée : environ 14 caractères par seconde (le rythme de la voix) plus 1,8 s, entre 4,5 et 9 s.
// La règle de l'épreuve a déjà été lue pendant la phase 'intro' : ici, seule la question compte.
function lire(e, ctx, quoi, annonce) {
  e.lect = { quoi, intro: false }; e.rep = {}; e.annonce = annonce;
  passer(e, 'lecture', Math.round(borne(1800 + 70 * annonce.length, 4500, 9000)), ctx);
}
function ouvrir(e, ctx) {
  const q = e.lect.quoi;
  passer(e, q === 'qcm' ? 'question' : q === 'est' ? 'nombre' : q, q === 'qcm' ? e.q.duree : q === 'est' ? 20000 : q === 'frise' ? 25000 : 15000, ctx);
}
function poserQcm(e, ctx, qid, duree) {
  e.q = { qid, ordre: ctx.melanger([0, 1, 2, 3]), duree };
  const pre = e.manche === 6 ? 'Finale, points doublés. ' : '';
  lire(e, ctx, 'qcm', pre + QCM[qid][1]);
}
function pret(e, id) {
  const r = e.rep[id];
  if (e.phase === 'question') return !!r && r.c !== undefined;
  if (e.phase === 'nombre' || e.phase === 'carte') return !!r;
  if (e.phase === 'frise') return !!r && r.o.length === 4;
  if (e.phase === 'theme') return !!e.miseF[id];
  return false;
}
function noter(e, id, p, txt, t) { e.rp[id] = (e.rp[id] || 0) + p; e.base[id] = (e.base[id] || 0) + p; e.lent[id] = (e.lent[id] || 0) + t; (e.detail[id] = e.detail[id] || []).push(txt); }

function debutManche(e, ctx, m) {
  e.manche = m; e.sous = 1; e.bilan = null; e.vol = null; e.sansVol = false; e.gagnante = null; e.rev = null;
  e.base = {}; e.rp = {}; e.lent = {}; e.detail = {}; e.km = {}; e.joue = {}; e.rep = {}; e.perdu = {}; e.gagne = {};
  for (const j of ctx.joueurs) { e.base[j.id] = 0; e.rp[j.id] = 0; e.lent[j.id] = 0; e.detail[j.id] = []; e.km[j.id] = 0; e.joue[j.id] = 0; }
  if (m === 6) {
    // La phase 'theme' sert d'ouverture à la finale : on voit le thème, on mise, puis la question tombe.
    e.themeF = e.themes[e.tour++ % THEMES.length]; e.miseF = {}; passer(e, 'theme', 8000, ctx);
    e.annonce = 'La finale compte double ! Thème : ' + THEMES[e.themeF] + '. Prudent ou Audacieux ?';
    return;
  }
  // Phase 'intro' : la télé écrit l'épreuve au tableau et montre sa règle ; aucune action n'est possible.
  const txt = intro(m, e.nb[m]);
  e.annonce = txt;
  passer(e, 'intro', Math.round(borne(1500 + 60 * txt.length, 5500, 8000)), ctx);
}
function lancerManche(e, ctx) {
  const m = e.manche;
  if (m === 1 || m === 4) return poserQcm(e, ctx, tireQcm(e), m === 1 ? 15000 : 12000);
  if (m === 2) return poserEst(e, ctx);
  if (m === 3) return poserFrise(e, ctx);
  e.lid = []; for (let i = 0; i < e.nb[5]; i++) e.lid.push(e.lie.pop());
  return poserLieu(e, ctx);
}
function poserEst(e, ctx) { e.eid = e.est.pop(); e.brouillon = {}; lire(e, ctx, 'est', ESTIM[e.eid][0]); }
function poserFrise(e, ctx) {
  e.fid = e.fri.pop(); e.fordre = ctx.melanger([0, 1, 2, 3]);
  lire(e, ctx, 'frise', FRISES[e.fid][0] + ', ' + FRISES[e.fid][1] + '.');
}
function poserLieu(e, ctx) { lire(e, ctx, 'carte', 'Où est ' + LIEUX[e.lid[e.sous - 1]][0] + '\u202f?'); }
function reveler(e, ctx, rev, annonce) { e.rev = rev; e.evt++; passer(e, 'revele', REVELE, ctx); e.annonce = annonce; }

// Prudent +2/−1 : espérance 3p−1. Sûr +3/−3 : espérance 6p−3. Égales à p = 2/3 ; au hasard (p = 1/4) : −0,25 et −1,5.
// Vol : +2/−1. Finale : Prudent +4/−2 (6p−2), Audacieux +6/−6 (12p−6), égales à p = 2/3. Sans réponse : 0.
// Ce sont des points de base : finirManche ramène le dernier de la table à zéro s'il est au-dessus,
// la même somme retirée à tous, ce qui ne change ni les écarts ni les points d'égalité des mises.
// Vrais choix, notés pour LAIP au jugement, sans effet sur le jeu : mise posée par le joueur (jamais le « prudent » par défaut),
// rival visé par le vol, coéquipier cadenassé. Rien s'il n'y avait qu'une possibilité. Au plus 5 notes par joueur et par partie.
function retenir(ctx, id, quoi, options, valeur) {
  if (typeof ctx.noterChoix === 'function' && options.length > 1 && options.includes(valeur)) ctx.noterChoix(id, quoi, options, valeur);
}
function resoudreQcm(e, ctx) {
  const m = e.manche, q = QCM[e.q.qid], bonne = e.q.ordre.indexOf(0), rev = { type: 'qcm', bonne, reponses: {}, pts: {} };
  if (m === 4) e.volJuste = [];
  for (const j of ctx.joueurs) {
    const id = j.id, r = e.rep[id];
    if (!r || r.c === undefined) { rev.pts[id] = 0; noter(e, id, 0, 'pas joué', e.total); continue; }
    const ok = r.c === bonne, mise = m === 1 ? r.m : m === 6 ? (e.miseF[id] ? e.miseF[id].m : 'prudent') : null;
    if (m === 1 && r.mp) retenir(ctx, id, 'mise', ['prudent', 'sur'], mise);
    if (m === 6 && e.miseF[id]) retenir(ctx, id, 'mise finale', ['prudent', 'audacieux'], mise);
    let p, txt;
    if (m === 1) { p = mise === 'sur' ? (ok ? 3 : -3) : (ok ? 2 : -1); txt = (ok ? 'juste' : 'faux') + (mise === 'sur' ? ' (Sûr)' : ' (Prudent)'); }
    else if (m === 4) { p = ok ? 2 : -1; txt = ok ? 'juste' : 'faux'; if (ok) e.volJuste.push(id); }
    else { p = mise === 'audacieux' ? (ok ? 6 : -6) : (ok ? 4 : -2); txt = (mise === 'audacieux' ? 'Audacieux' : 'Prudent') + (ok ? ', juste' : ', faux'); }
    rev.reponses[id] = { c: r.c, m: mise }; rev.pts[id] = p; noter(e, id, p, txt, r.t);
  }
  e.rappel = { q: q[1], r: q[2][0] };
  reveler(e, ctx, rev, 'La bonne réponse : ' + q[2][0] + '.');
}
// Classement : gain = arrondi de 3×(n−rang)/(n−1) : 3 au premier, 0 au dernier. Qui n'a pas joué finit dernier.
function barème(n, rang) { return n > 1 ? Math.round(3 * (n - rang) / (n - 1)) : 3; }
function resoudreEst(e, ctx) {
  const E = ESTIM[e.eid], js = ctx.joueurs, rev = { type: 'est', vraie: E[1], unite: E[2], valeurs: {}, ecarts: {}, pts: {} }, ec = {};
  for (const j of js) { const r = e.rep[j.id]; ec[j.id] = r ? Math.abs(r.v - E[1]) / E[1] : Infinity; if (r) { rev.valeurs[j.id] = r.v; rev.ecarts[j.id] = Math.round(ec[j.id] * 1000) / 10; } }
  for (const j of js) {
    const r = e.rep[j.id], rang = r ? 1 + js.filter((k) => ec[k.id] < ec[j.id]).length : js.length, p = r ? barème(js.length, rang) : 0;
    rev.pts[j.id] = p;
    noter(e, j.id, p, r ? nombre(r.v) + ' ' + E[2] + (ec[j.id] === 0 ? ', pile juste' : ', à ' + fmt(ec[j.id] * 100, 1) + ' % près') : 'pas joué', r ? r.t : e.total);
  }
  e.rappel = { q: E[0], r: nombre(E[1]) + ' ' + E[2] };
  reveler(e, ctx, rev, 'Réponse : ' + nombre(E[1]) + ' ' + E[2] + '.');
}
// Cartes bien placées − 1, de −1 à 3. Au hasard, une carte sur quatre tombe juste en moyenne : espérance 0.
function resoudreFrise(e, ctx) {
  const F = FRISES[e.fid], val = (pos) => F[2][e.fordre[pos]][1], vrai = [0, 1, 2, 3].sort((a, b) => val(a) - val(b));
  const rev = { type: 'frise', vraiOrdre: vrai, dates: e.fordre.map((k) => F[2][k][2]), ordres: {}, bien: {}, pts: {} };
  for (const j of ctx.joueurs) {
    const r = e.rep[j.id];
    if (!r || !r.o.length) { rev.pts[j.id] = 0; noter(e, j.id, 0, 'pas joué', e.total); continue; }
    const bien = r.o.filter((pos, i) => vrai[i] === pos).length, p = bien - 1;
    rev.ordres[j.id] = r.o.slice(); rev.bien[j.id] = bien; rev.pts[j.id] = p;
    noter(e, j.id, p, bien + (bien > 1 ? ' cartes' : ' carte') + ' sur 4 bien placée' + (bien > 1 ? 's' : '') + (r.o.length < 4 ? ' (frise incomplète)' : ''), r.t);
  }
  e.rappel = { q: F[0] + ', ' + F[1], r: vrai.map((pos) => F[2][e.fordre[pos]][0] + ' (' + F[2][e.fordre[pos]][2] + ')').join(' → ') };
  reveler(e, ctx, rev, 'Voici le bon ordre.');
}
// Somme des distances de deux punaises ; une punaise manquante compte 1 500 km. Même barème que l'Estimation.
function resoudrePunaise(e, ctx) {
  const L = LIEUX[e.lid[e.sous - 1]], c = proj(L[2], L[3]), js = ctx.joueurs;
  const rev = { type: 'carte', cible: { x: c[0], y: c[1], nom: L[0] }, punaises: {}, pts: {} };
  for (const j of js) {
    const r = e.rep[j.id];
    if (!r) { e.km[j.id] += 1500; (e.detail[j.id] = e.detail[j.id] || []).push(L[0] + ' : pas de punaise'); e.lent[j.id] += e.total; continue; }
    const d = km(deproj(r.x, r.y), [L[2], L[3]]);
    e.km[j.id] += d; e.joue[j.id]++; e.lent[j.id] += r.t;
    rev.punaises[j.id] = { x: r.x, y: r.y, km: Math.round(d) };
    e.detail[j.id].push(L[0] + ' à ' + fmt(d, 0) + ' km');
  }
  if (e.sous === e.nb[5]) for (const j of js) {
    const joue = e.joue[j.id] > 0, rang = joue ? 1 + js.filter((k) => e.joue[k.id] > 0 && e.km[k.id] < e.km[j.id]).length : js.length;
    const p = joue ? barème(js.length, rang) : 0;
    rev.pts[j.id] = p; e.rp[j.id] += p; e.base[j.id] += p;
    if (!joue) e.detail[j.id] = ['pas joué'];
  }
  e.rappel = { q: 'Où est ' + L[0] + '\u202f?', r: L[0] + ', ' + L[1] };
  reveler(e, ctx, rev, L[0] + ', c’est ici !');
}
function apresRevele(e, ctx) {
  const m = e.manche;
  if (e.sous < (e.nb[m] || 1)) {
    e.sous++;
    if (m === 1) return poserQcm(e, ctx, tireQcm(e), 15000);
    if (m === 2) return poserEst(e, ctx);
    if (m === 3) return poserFrise(e, ctx);
    if (m === 5) return poserLieu(e, ctx);
  }
  if (m === 4) return ouvrirVol(e, ctx);
  finirManche(e, ctx);
}
// Le vol déplace 1 point du rival vers le voleur : somme nulle. Au plus 2 points perdus par joueur.
function ouvrirVol(e, ctx) {
  const voleurs = e.volJuste.filter((id) => ici(ctx, id) && ctx.joueurs.some((k) => e.equipe[k.id] !== e.equipe[id]));
  if (!voleurs.length) { e.sansVol = true; return finirManche(e, ctx); }
  e.vol = { voleurs, gardiens: ctx.joueurs.map((j) => j.id).filter((id) => !e.volJuste.includes(id)), cibles: {}, cadenas: {}, res: [], n: 0 };
  passer(e, 'vol', VOL, ctx);
  e.annonce = 'Les bons élèves volent ! Les autres, posez un cadenas sur un coéquipier.';
}
function resoudreVol(e, ctx) {
  const V = e.vol, verrous = {}, perdu = {}, gagne = {}, utile = {}, voles = {}, nom = (id) => ctx.nom(id);
  for (const g of V.gardiens) { const c = V.cadenas[g]; if (ici(ctx, g) && c && ici(ctx, c)) (verrous[c] = verrous[c] || []).push(g); }
  const camp = (id, meme) => ctx.joueurs.filter((j) => e.equipe[j.id] && (e.equipe[j.id] === e.equipe[id]) === meme).map((j) => j.id);
  for (const id of V.voleurs) if (ici(ctx, id) && V.cibles[id]) retenir(ctx, id, 'vol', camp(id, false), V.cibles[id].id);
  for (const g of V.gardiens) if (ici(ctx, g) && V.cadenas[g]) retenir(ctx, g, 'cadenas', camp(g, true), V.cadenas[g]);
  // Le premier à viser passe le premier ; deux voleurs du même instant sont départagés au sort, jamais par leur place à la table.
  const tir = {}; for (const id of V.voleurs) tir[id] = ctx.alea();
  const ordre = V.voleurs.filter((id) => ici(ctx, id) && V.cibles[id] && ici(ctx, V.cibles[id].id))
    .sort((a, b) => V.cibles[a].t - V.cibles[b].t || tir[a] - tir[b]);
  for (const id of ordre) {
    const c = V.cibles[id].id; let res;
    if (verrous[c] && verrous[c].length) { utile[verrous[c].shift()] = true; res = 'cadenas'; e.detail[c].push('sauvé par un cadenas'); }
    else if ((perdu[c] || 0) >= 2) res = 'vide';
    else { perdu[c] = (perdu[c] || 0) + 1; gagne[id] = (gagne[id] || 0) + 1; e.base[c]--; e.base[id]++; res = 'vole'; (voles[c] = voles[c] || []).push(nom(id)); }
    V.res.push({ de: id, vers: c, res });
    e.detail[id].push(res === 'vole' ? 'a volé ' + nom(c) : res === 'cadenas' ? nom(c) + ' était cadenassé' : nom(c) + ' avait les poches vides');
  }
  for (const id of V.voleurs) if (ici(ctx, id) && !ordre.includes(id)) e.detail[id].push('n’a volé personne');
  for (const g of V.gardiens) if (ici(ctx, g)) { const c = V.cadenas[g]; e.detail[g].push(c ? 'cadenas sur ' + (c === g ? 'soi' : nom(c)) + (utile[g] ? ', qui a servi' : '') : 'pas de cadenas'); }
  for (const c in voles) e.detail[c].push('détroussé par ' + voles[c].join(' et '));
  e.perdu = perdu; e.gagne = gagne; e.evt++;
}

function finirManche(e, ctx) {
  const js = ctx.joueurs, m = e.manche, n = js.length, nom = (id) => ctx.nom(id);
  // Aucune règle de vitesse cachée : le plancher plus bas suffit pour que le dernier ne marque pas.
  // Bonus d'équipe : +1 (+2 en finale) à chaque membre de l'équipe à la meilleure moyenne de base. Égalité : rien.
  const moy = {}; for (const t of ['plume', 'gomme']) moy[t] = moyenne(js.filter((j) => e.equipe[j.id] === t).map((j) => e.base[j.id]));
  const g = moy.plume !== null && moy.gomme !== null && moy.plume !== moy.gomme ? (moy.plume > moy.gomme ? 'plume' : 'gomme') : null;
  const bonus = m === 6 ? 2 : 1;
  const bruts = js.map((j) => e.base[j.id] + (e.equipe[j.id] === g ? bonus : 0));
  // Le dernier ne marque jamais : si toute la table finit au-dessus de zéro (bonnes réponses partout, bonus d'équipe,
  // butin du vol), on retire à chacun le gain du dernier. Les écarts entre joueurs, donc le classement et le choix
  // Prudent/Sûr (3p−1 contre 6p−3, égaux à p = 2/3), restent les mêmes ; seul le niveau commun de la manche baisse.
  let gains = bruts.slice();
  const plancher = n ? Math.min(...gains) : 0;
  if (plancher > 0) gains = gains.map((x) => x - plancher);
  const haut = n ? Math.max(...gains) : 0, bas = n ? Math.min(...gains) : 0;
  const nul = haut === bas && haut > 0;
  if (nul) gains = gains.map(() => 0); // une égalité générale ne rapporte rien
  const lignes = js.map((j, i) => {
    const parts = (e.detail[j.id] || []).slice(), joue = parts.some((p) => p !== 'pas joué');
    if (g === e.equipe[j.id]) parts.push('bonus ' + e.noms[g]);
    // Le bilan dit pourquoi un pari gagné peut valoir 0 : le plancher retire la même somme à toute la table.
    if (bruts[i] !== gains[i]) parts.push(nul ? signe(bruts[i]) + ' annulé : égalité générale'
      : gains[i] === 0 ? signe(bruts[i]) + ' ramené à 0 : dernière place de la table'
      : signe(bruts[i]) + ' − ' + fmt(plancher) + ' : la dernière place ne marque pas');
    e.points[j.id] = (e.points[j.id] || 0) + gains[i];
    return { id: j.id, place: 1 + gains.filter((x) => x > gains[i]).length, valeur: joue ? cap(parts.join(', ')) : 'pas joué', gain: gains[i], base: bruts[i], role: e.noms[e.equipe[j.id]] };
  });
  // Pénalité de soirée : seulement pour le ou les derniers qui ont commis une vraie faute
  // (points de base négatifs, ou vol effectivement subi), avec le motif tiré de ce qu'ils ont fait.
  // Une seule pénalité par manche : parmi les derniers fautifs, la base la plus basse, puis le plus lent.
  if (n >= 3 && haut > bas) {
    const fautifs = js.filter((j, i) => gains[i] === bas && fauteReelle(e, j.id)).map((j) => j.id);
    if (fautifs.length) {
      const b = (k) => e.base[k] || 0, l = (k) => e.lent[k] || 0;
      const pire = fautifs.reduce((a, k) => (b(k) < b(a) || (b(k) === b(a) && l(k) > l(a)) ? k : a));
      ctx.penaliser(pire, motifFaute(e, pire));
    }
  }
  e.gagnante = g;
  e.bilan = { manche: m, titre: titrer(e, js, gains, moy, g, nom), rappel: e.rappel || null, lignes };
  passer(e, 'resultat', m === 6 ? 7000 : 6000, ctx); e.evt++;
  e.annonce = e.bilan.titre;
  if (m === 6) {
    const tot = {}; for (const t of ['plume', 'gomme']) tot[t] = moyenne(js.filter((j) => e.equipe[j.id] === t).map((j) => e.points[j.id]));
    e.vainqueur = tot.plume === null || tot.gomme === null || tot.plume === tot.gomme ? null : tot.plume > tot.gomme ? 'plume' : 'gomme';
    e.annonce += e.vainqueur ? '. ' + e.noms[e.vainqueur] + ' remporte la partie !' : '. Égalité parfaite entre ' + e.noms.plume + ' et ' + e.noms.gomme + ' !';
  }
}
function signe(x) { return (x > 0 ? '+' : '') + fmt(x); }
function fauteReelle(e, id) { return (e.base[id] || 0) < 0 || (e.manche === 4 && ((e.perdu || {})[id] || 0) > 0); }
function motifFaute(e, id) {
  const d = e.detail[id] || [], vol = d.filter((p) => p.indexOf('détroussé') === 0);
  const fautes = vol.length ? vol : d.filter((p) => /faux|^0 carte/.test(p));
  return TITRES[e.manche] + ' : ' + (fautes.length ? fautes : d).join(', ');
}
function titrer(e, js, gains, moy, g, nom) {
  if (e.manche === 4) {
    if (e.sansVol) return 'Personne n’a les mains assez propres';
    // Le titre vise le vrai perdant net (volé plus qu'il n'a volé), pas un voleur qui s'est fait rendre la monnaie.
    const p = e.perdu || {}, gg = e.gagne || {}, ids = Object.keys(Object.assign({}, p, gg));
    if (ids.length) {
      const net = (k) => (gg[k] || 0) - (p[k] || 0), pire = ids.reduce((a, b) => (net(b) < net(a) ? b : a));
      if (net(pire) < 0) return nom(pire) + ' se fait détrousser';
      return ids.length === 2 ? nom(ids[0]) + ' et ' + nom(ids[1]) + ' se volent mutuellement' : 'Œil pour œil : les vols s’annulent';
    }
    return 'Les cadenas claquent, rien ne passe';
  }
  const haut = Math.max(...gains), bas = Math.min(...gains), tete = js.filter((j, i) => gains[i] === haut), queue = js.filter((j, i) => gains[i] === bas);
  if (g && Math.abs(moy.plume - moy.gomme) >= 2) return e.noms[g] + ' écrase ' + e.noms[autreEq(g)];
  if (tete.length === 1 && haut > bas) return nom(tete[0].id) + (e.manche === 6 ? ' brille en finale' : ' rafle la mise');
  if (queue.length === 1 && bas < 0) return nom(queue[0].id) + ' finit au piquet';
  if (g) return e.noms[g] + ' devance ' + e.noms[autreEq(g)];
  return 'Match nul en classe';
}

const jeu = {
  cadence: 4,
  creer(ctx) {
    const e = { phase: 'equipes', manche: 0, sous: 1, equipe: {}, points: {}, evt: 0, bilan: null, rev: null, vol: null, rep: {}, miseF: {},
      annonce: 'Formez vos équipes, donnez-leur un nom et votez pour la durée !', tour: 0, vainqueur: null, brouillon: {}, dejaRep: [], perdu: {}, gagne: {} };
    // Nombre impair : l'équipe qui reçoit le joueur en plus est tirée au sort.
    const dec = ctx.alea() < 0.5 ? 0 : 1;
    ctx.melanger(ctx.joueurs).forEach((j, i) => { e.equipe[j.id] = (i + dec) % 2 ? 'gomme' : 'plume'; e.points[j.id] = 0; });
    e.parTheme = THEMES.map((_, t) => ctx.melanger(QCM.map((q, i) => i).filter((i) => QCM[i][0] === t)));
    e.themes = ctx.melanger(THEMES.map((_, i) => i)); // les thèmes alternent sans se répéter
    e.est = ctx.melanger(ESTIM.map((_, i) => i)); e.fri = ctx.melanger(FRISES.map((_, i) => i)); e.lie = ctx.melanger(LIEUX.map((_, i) => i));
    e.noms = { plume: 'Plume', gomme: 'Gomme' }; e.votes = {}; e.refus = {}; e.pretL = {}; e.lobN = 0; e.duree = null; e.nb = NB.moyenne;
    // Préparation : 30 s au plus, finie 1,5 s après que tout le monde s'est dit prêt.
    passer(e, 'equipes', 30000, ctx);
    return e;
  },
  action(e, id, a, ctx) {
    if (!a || typeof a !== 'object' || !e.equipe[id] || !ici(ctx, id)) return;
    const P = e.phase, t = ctx.maintenant - e.debut, num = (x) => typeof x === 'number' && isFinite(x);
    if (P === 'equipes') {
      if (a.type === 'equipe' && (a.t === 'plume' || a.t === 'gomme')) { if (!peutChanger(e, ctx, id, a.t)) return; e.equipe[id] = a.t; }
      else if (a.type === 'nomEquipe') {
        const q = e.equipe[id], s = nettoyerNom(a.txt) || EQ[q];
        // Nom déjà pris par l'autre équipe : refusé, et le téléphone le dit pendant 4 s.
        if (plat(s) === plat(e.noms[autreEq(q)])) { (e.refus = e.refus || {})[id] = ctx.maintenant; return; }
        if (s === e.noms[q]) return;
        e.noms[q] = s; if (e.refus) delete e.refus[id];
      } else if (a.type === 'duree' && DUREES[a.d]) e.votes[id] = a.d;
      else if (a.type === 'pret') { if (a.v === false) delete e.pretL[id]; else e.pretL[id] = true; }
      else return;
      e.lobN++;
      if (ctx.joueurs.every((j) => e.pretL[j.id])) e.finA = Math.min(e.finA, ctx.maintenant + 1500);
      return;
    }
    if (P === 'question' && a.type === 'reponse') {
      const r = e.rep[id] || { m: 'prudent' };
      const c = [0, 1, 2, 3].includes(a.c), mi = e.manche === 1 && (a.m === 'prudent' || a.m === 'sur');
      if (!c && !mi) return;
      if (c) r.c = a.c; if (mi) { r.m = a.m; r.mp = true; } r.t = t; e.rep[id] = r;
    } else if (P === 'theme' && a.type === 'mise' && (a.m === 'prudent' || a.m === 'audacieux')) e.miseF[id] = { m: a.m, t };
    else if (P === 'nombre' && a.type === 'brouillon') {
      // Frappe en cours sur le pavé : seulement pour l'écran du joueur, jamais une réponse.
      if (typeof a.txt === 'string' && a.txt.length <= 12 && /^\d*(,\d*)?$/.test(a.txt)) (e.brouillon = e.brouillon || {})[id] = a.txt;
      return;
    }
    else if (P === 'nombre' && a.type === 'nombre' && num(a.v) && a.v >= 0 && a.v < 1e10) e.rep[id] = { v: a.v, t };
    else if (P === 'frise' && a.type === 'frise') {
      const r = e.rep[id] || { o: [] };
      if (Array.isArray(a.ordre)) r.o = a.ordre.filter((x, i, l) => [0, 1, 2, 3].includes(x) && l.indexOf(x) === i).slice(0, 4);
      else if ([0, 1, 2, 3].includes(a.carte)) { const i = r.o.indexOf(a.carte); if (i >= 0) r.o.splice(i, 1); else r.o.push(a.carte); }
      else return;
      r.t = t; e.rep[id] = r;
    } else if (P === 'carte' && a.type === 'punaise' && num(a.x) && num(a.y)) e.rep[id] = { x: borne(a.x, 0, 1000), y: borne(a.y, 0, HAUT), t };
    else if (P === 'vol' && e.vol) {
      const V = e.vol, c = a.id;
      if (a.type === 'cible' && V.voleurs.includes(id)) {
        if (c === null) delete V.cibles[id];
        else if (typeof c === 'string' && ici(ctx, c) && e.equipe[c] && e.equipe[c] !== e.equipe[id]) { if (V.cibles[id] && V.cibles[id].id === c) return; V.cibles[id] = { id: c, t }; }
        else return;
        V.n++;
      } else if (a.type === 'cadenas' && V.gardiens.includes(id) && typeof c === 'string' && ici(ctx, c) && e.equipe[c] === e.equipe[id]) V.cadenas[id] = c;
      return;
    } else return;
    if (ctx.joueurs.every((j) => pret(e, j.id))) e.finA = Math.min(e.finA, ctx.maintenant + 500);
  },
  tic(e, dt, ctx) {
    if (e.phase === 'fin' || ctx.maintenant < e.finA) return;
    switch (e.phase) {
      case 'intro': return lancerManche(e, ctx);
      case 'lecture': return ouvrir(e, ctx);
      case 'equipes': return demarrer(e, ctx);
      case 'question': return resoudreQcm(e, ctx);
      case 'nombre': return resoudreEst(e, ctx);
      case 'frise': return resoudreFrise(e, ctx);
      case 'carte': return resoudrePunaise(e, ctx);
      case 'theme': return poserQcm(e, ctx, piocher(e, e.themeF), 15000);
      case 'revele': return apresRevele(e, ctx);
      case 'vol': resoudreVol(e, ctx); return finirManche(e, ctx);
      case 'resultat': if (e.manche >= 6) { e.phase = 'fin'; return; } return debutManche(e, ctx, e.manche + 1);
    }
  },
  vue(e, id, ctx) {
    const P = e.phase, m = e.manche, equipes = {}, tot = { plume: [], gomme: [] }, points = {};
    for (const j of ctx.joueurs) { equipes[j.id] = e.equipe[j.id]; points[j.id] = e.points[j.id] || 0; if (e.equipe[j.id]) tot[e.equipe[j.id]].push(points[j.id]); }
    const arr = (x) => (x === null ? null : Math.round(x * 10) / 10);
    const v = { phase: P, manche: Math.max(1, m), manches: 6, titre: TITRES[m], sous: e.sous, sousTotal: (e.nb && e.nb[m]) || 1,
      nomsEq: e.noms, duree: e.duree || null,
      reste: P === 'fin' ? null : Math.max(0, e.finA - ctx.maintenant), total: P === 'fin' ? null : e.total, annonce: e.annonce,
      bilan: P === 'resultat' || P === 'fin' ? e.bilan : null, decor: m === 4 ? 'nuit' : m === 5 ? 'carte' : m === 6 ? 'finale' : 'classe',
      double: m === 6, equipes, moyennes: { plume: arr(moyenne(tot.plume)), gomme: arr(moyenne(tot.gomme)) }, points, evt: e.evt,
      prets: [], attend: [], consigne: '' };
    if (['question', 'nombre', 'frise', 'carte', 'theme'].includes(P)) {
      v.prets = ctx.joueurs.filter((j) => pret(e, j.id)).map((j) => j.id);
      v.attend = ctx.joueurs.filter((j) => !pret(e, j.id)).map((j) => j.id);
    }
    if (id !== null) v.monEquipe = e.equipe[id] || null;
    const r = id !== null ? e.rep[id] : null;
    const qcm = () => { const q = QCM[e.q.qid]; v.qid = e.q.qid; v.question = q[1]; v.choix = e.q.ordre.map((k) => q[2][k]); v.theme = THEMES[q[0]]; };
    if (m === 5) v.carte = CARTE;
    if (P === 'equipes') {
      const cpt = { courte: 0, moyenne: 0, longue: 0 };
      for (const j of ctx.joueurs) { const d = e.votes[j.id]; if (cpt[d] !== undefined) cpt[d]++; }
      v.lobby = { votes: cpt, choix: choixDuree(e, ctx), n: e.lobN };
      v.prets = ctx.joueurs.filter((j) => e.pretL[j.id]).map((j) => j.id);
      v.attend = ctx.joueurs.filter((j) => !e.pretL[j.id]).map((j) => j.id);
      if (id !== null) {
        v.lobby.monVote = e.votes[id] || null; v.lobby.pret = !!e.pretL[id];
        v.lobby.refus = !!(e.refus && e.refus[id] !== undefined && ctx.maintenant - e.refus[id] < 4000);
      }
      v.consigne = 'Ton équipe, son nom, la durée';
    }
    else if (P === 'intro') { v.regle = regle(m, e.nb[m]); v.consigne = 'Écoute la règle'; }
    else if (P === 'lecture') {
      // Ni réponses ni qid : seulement ce qui est lu à voix haute.
      const L = e.lect; v.quoi = L.quoi; v.intro = L.intro; v.regle = regle(m, e.nb[m]); v.consigne = 'Écoute bien la question';
      if (L.quoi === 'qcm') { const q = QCM[e.q.qid]; v.question = q[1]; v.theme = THEMES[q[0]]; }
      else if (L.quoi === 'est') { v.question = ESTIM[e.eid][0]; v.unite = ESTIM[e.eid][2]; }
      else if (L.quoi === 'frise') { v.titreFrise = FRISES[e.fid][0]; v.critere = FRISES[e.fid][1]; }
      else { const Li = LIEUX[e.lid[e.sous - 1]]; v.lieu = Li[0]; v.indice = Li[1]; }
      if (id !== null && m === 6) v.maMise = e.miseF[id] ? e.miseF[id].m : 'prudent';
    }
    else if (P === 'question') {
      qcm();
      v.consigne = m === 1 ? 'Choisis, puis mise Prudent ou Sûr' : m === 4 ? 'Juste, et tu pourras voler un rival' : 'Finale : une seule chance';
      if (id !== null) { v.maRep = r && r.c !== undefined ? r.c : null; v.maMise = m === 1 ? (r ? r.m : 'prudent') : m === 6 ? (e.miseF[id] ? e.miseF[id].m : 'prudent') : null; }
    } else if (P === 'theme') {
      v.theme = THEMES[e.themeF]; v.consigne = 'Prudent ou Audacieux\u202f?';
      if (id !== null) v.maMise = e.miseF[id] ? e.miseF[id].m : null;
    } else if (P === 'nombre') {
      v.eid = e.eid; v.question = ESTIM[e.eid][0]; v.unite = ESTIM[e.eid][2]; v.consigne = 'Tape ton estimation';
      if (id !== null) { v.maValeur = r ? r.v : null; v.monBrouillon = (e.brouillon && e.brouillon[id]) || ''; }
    } else if (P === 'frise') {
      const F = FRISES[e.fid]; v.fid = e.fid; v.titreFrise = F[0]; v.critere = F[1]; v.cartes = e.fordre.map((k) => F[2][k][0]);
      v.consigne = 'Numérote les cartes, ' + F[1];
      if (id !== null) v.monOrdre = r ? r.o.slice() : [];
    } else if (P === 'carte') {
      const L = LIEUX[e.lid[e.sous - 1]]; v.lid = e.lid[e.sous - 1]; v.lieu = L[0]; v.indice = L[1]; v.consigne = 'Pique ' + L[0] + ' sur la carte';
      if (id !== null) v.maPunaise = r ? { x: r.x, y: r.y } : null;
    } else if (P === 'vol') {
      const V = e.vol, cibles = {}; for (const k in V.cibles) cibles[k] = V.cibles[k].id;
      v.vol = { voleurs: V.voleurs.filter((k) => ici(ctx, k)), gardiens: V.gardiens.filter((k) => ici(ctx, k)), cibles, n: V.n };
      if (id !== null) {
        v.monRole = V.voleurs.includes(id) ? 'voleur' : 'gardien';
        v.maCible = cibles[id] || null; v.monCadenas = V.cadenas[id] || null;
        v.consigne = v.monRole === 'voleur' ? 'Vole un rival !' : 'Pose ton cadenas sur un coéquipier';
      }
    } else if (P === 'revele') {
      v.rev = e.rev; v.etape = Math.min(2, Math.floor((ctx.maintenant - e.debut) / ETAPE)); v.consigne = 'La réponse !';
      if (e.rev.type === 'qcm') qcm();
      else if (e.rev.type === 'est') { v.question = ESTIM[e.eid][0]; v.unite = ESTIM[e.eid][2]; }
      else if (e.rev.type === 'frise') { const F = FRISES[e.fid]; v.titreFrise = F[0]; v.critere = F[1]; v.cartes = e.fordre.map((k) => F[2][k][0]); }
      else v.lieu = e.rev.cible.nom;
    } else if (P === 'resultat' || P === 'fin') {
      v.gagnante = e.gagnante; v.vainqueur = m === 6 ? e.vainqueur : null; v.consigne = 'Résultat';
      if (m === 4 && e.vol) v.volRes = { res: e.vol.res, cadenas: e.vol.cadenas };
    }
    return v;
  },
  // Le robot « sait » avec une chance de 0,25 + 0,7 × niveau ; habile, il mise gros seulement quand il sait.
  robot(v, id, ctx) {
    const n = ctx.niveau, P = v.phase;
    // Préparation : le robot garde l'équipe tirée, ne vote pas (les humains choisissent) et se dit prêt.
    if (P === 'equipes') return v.lobby && v.lobby.pret === false && v.total - v.reste > 2500 + 3000 * ctx.alea() ? { type: 'pret', v: true } : null;
    if (!['question', 'nombre', 'frise', 'carte', 'theme', 'vol'].includes(P)) return null;
    const ecoule = v.total - v.reste;
    // Maladroit : répond entre 1 et 2 s. Habile : après 3 s, une chance sur quatre par seconde, donc vers 3 à 8 s.
    const tot = ecoule >= 1000 + 2000 * n && (ctx.alea() < 1 - 0.75 * n || v.reste < 3000);
    const sait = ctx.alea() < 0.25 + 0.7 * n;
    if (P === 'question') {
      if (v.maRep !== null || !tot) return null;
      const a = { type: 'reponse', c: sait ? v.choix.indexOf(QCM[v.qid][2][0]) : ctx.entier(0, 3) };
      if (v.manche === 1) a.m = ctx.alea() < n ? (sait ? 'sur' : 'prudent') : ctx.choisir(['prudent', 'sur']);
      return a;
    }
    if (P === 'theme') {
      if (v.maMise || !tot) return null;
      const mien = v.moyennes[v.monEquipe], autre = v.moyennes[autreEq(v.monEquipe)], mene = autre !== null && mien < autre - 3;
      return { type: 'mise', m: ctx.alea() < n ? (0.25 + 0.7 * n >= 2 / 3 || mene ? 'audacieux' : 'prudent') : ctx.choisir(['prudent', 'audacieux']) };
    }
    if (P === 'nombre') {
      if (v.maValeur !== null || !tot) return null;
      const vrai = ESTIM[v.eid][1], s = 1.2 * (1 - n) + 0.05;
      const g = Math.sqrt(-2 * Math.log(1 - ctx.alea())) * Math.cos(2 * Math.PI * ctx.alea());
      const x = vrai * Math.exp(g * s);
      return { type: 'nombre', v: vrai >= 100 ? Math.round(x) : Math.round(x * 100) / 100 };
    }
    if (P === 'frise') {
      if (v.monOrdre.length === 4 || !tot) return null;
      const F = FRISES[v.fid][2], val = (t) => F.find((c) => c[0] === t)[1];
      let o = [0, 1, 2, 3].sort((a, b) => val(v.cartes[a]) - val(v.cartes[b]));
      const r = ctx.alea();
      if (r >= 2 * n) o = ctx.melanger(o);
      else if (r >= n) for (let k = ctx.entier(1, 2); k > 0; k--) { const i = ctx.entier(0, 3), j = (i + ctx.entier(1, 3)) % 4; const x = o[i]; o[i] = o[j]; o[j] = x; }
      return { type: 'frise', ordre: o };
    }
    if (P === 'carte') {
      if (v.maPunaise || !tot) return null;
      const L = LIEUX[v.lid], c = proj(L[2], L[3]), d = (30 + 400 * (1 - n)) * (0.6 + 0.8 * ctx.alea()) * K / 111.2, a = ctx.alea() * 2 * Math.PI;
      return { type: 'punaise', x: borne(c[0] + Math.cos(a) * d, 0, 1000), y: borne(c[1] + Math.sin(a) * d, 0, HAUT) };
    }
    const V = v.vol, vise = {}, autres = {};
    for (const k in V.cibles) { vise[V.cibles[k]] = (vise[V.cibles[k]] || 0) + 1; if (k !== id) autres[V.cibles[k]] = (autres[V.cibles[k]] || 0) + 1; }
    if (v.monRole === 'voleur') {
      const rivaux = Object.keys(v.equipes).filter((k) => v.equipes[k] !== v.monEquipe);
      if (!rivaux.length)return null;
      if (ctx.alea() >= n) return v.maCible ? null : { type: 'cible', id: ctx.choisir(rivaux) };
      // Habile : le rival le plus riche qui n'est pas déjà visé deux fois par les autres voleurs.
      const libres = rivaux.filter((k) => (autres[k] || 0) < 2), pool = ctx.melanger(libres.length ? libres : rivaux);
      if (pool.includes(v.maCible)) pool.unshift(v.maCible); // à richesse égale : au hasard, puis on n'en change plus
      const best = pool.reduce((a, b) => ((v.points[b] || 0) > (v.points[a] || 0) ? b : a));
      return best === v.maCible ? null : { type: 'cible', id: best };
    }
    if (v.monRole === 'gardien') {
      const amis = Object.keys(v.equipes).filter((k) => v.equipes[k] === v.monEquipe);
      if (!amis.length) return null;
      const ordre = ctx.melanger(amis); if (v.monCadenas) ordre.unshift(v.monCadenas);
      if (ctx.alea() >= n) return v.monCadenas ? null : { type: 'cadenas', id: ctx.choisir(amis) };
      // Habile : le coéquipier le plus visé, puis le plus riche à égalité.
      const best = ordre.reduce((a, b) => {
        const va = vise[a] || 0, vb = vise[b] || 0;
        return vb > va || (vb === va && (v.points[b] || 0) > (v.points[a] || 0)) ? b : a;
      });
      return best === v.monCadenas ? null : { type: 'cadenas', id: best };
    }
    return null;
  },
  fini: (e) => e.phase === 'fin',
  scores(e, ctx) { const s = {}; for (const j of ctx.joueurs) s[j.id] = e.points[j.id] || 0; return s; },
  depart(e, id, ctx) {
    if (e.phase === 'equipes' && ctx.joueurs.length && ctx.joueurs.every((j) => e.pretL[j.id])) e.finA = Math.min(e.finA, ctx.maintenant + 1500);
    // Le jeu n'attend pas l'absent : si tous les présents ont répondu, la phase se termine.
    if (['question', 'nombre', 'frise', 'carte', 'theme'].includes(e.phase) && ctx.joueurs.length && ctx.joueurs.every((j) => pret(e, j.id)))
      e.finA = Math.min(e.finA, ctx.maintenant + 500);
  },
};