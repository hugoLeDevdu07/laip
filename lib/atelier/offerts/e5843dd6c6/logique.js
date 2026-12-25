// ======================================================================
// PLUME CONTRE GOMME : deux équipes, treize épreuves de culture générale, de 5 à 40 minutes.
// ----------------------------------------------------------------------
// PRÉPARATION ('equipes', 90 s au plus) : équipe, nom, vote de la durée (DUREES) et du temps de réponse (RYTHMES).
// PROGRAMME (e.prog) : la suite des épreuves, tirée au départ. v.manche est le rang dans la partie, v.ep le type d'épreuve :
//  1 Le Pari, 2 L'Estimation, 3 La Frise, 4 Le Vol, 5 Le Tour de France, 6 La Finale, 7 La Rafale, 8 L'Année,
//  9 Le Tour du monde, 10 Les Drapeaux, 11 Qui suis-je, 12 Le Conseil de classe, 13 D'où vient ce mot.
// PHASES : 'equipes', puis par épreuve 'intro', et par question 'lecture' (sautée si la question tient en un coup d'œil), une phase
//  de réponse, 'revele', et enfin 'resultat'. Phases de réponse : 'question' (choix), 'nombre', 'frise', 'annee', 'carte', 'mystere', 'theme' (mise de la finale).
//  Au Vol s'ajoutent 'vol' et 'butin'. La partie finit par 'fin'.
// Une phase de réponse finit 1,2 s après que tous les présents sont prêts, et rouvre si quelqu'un se ravise. Être prêt :
//  au Pari, avoir choisi sa réponse ET sa mise ; à la frise, à l'année et sur les cartes, avoir touché « Valider » ;
//  au Conseil, que chaque équipe soit unanime ; ailleurs, avoir répondu.
// Qui n'a pas validé à la fin du temps garde sa dernière position : rien de ce qui est posé n'est perdu.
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
  [19, 'Quelle planète est la plus proche du Soleil ?', ['Mercure', 'Vénus', 'Mars', 'La Terre']],
  [17, 'Quel est le symbole chimique de l’or ?', ['Au', 'Or', 'Ag', 'Go']],
  [2, 'À quelle température l’eau bout-elle au niveau de la mer ?', ['100 °C', '90 °C', '110 °C', '120 °C']],
  [2, 'Quel gaz les plantes rejettent-elles à la lumière ?', ['L’oxygène', 'L’azote', 'L’hélium', 'Le méthane']],
  [2, 'Sur la Lune, que montre la balance d’une personne de 60 kg ?', ['10 kg', '30 kg', '60 kg', '120 kg']],
  [2, 'Quel organe filtre le sang pour faire l’urine ?', ['Les reins', 'Le foie', 'La rate', 'Le pancréas']],
  [3, 'Qui a peint La Joconde ?', ['Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli']],
  [23, 'Qui a écrit Les Misérables ?', ['Victor Hugo', 'Émile Zola', 'Honoré de Balzac', 'Alexandre Dumas']],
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
  [27, 'Quel est le plus grand animal du monde ?', ['La baleine bleue', 'L’éléphant', 'Le requin-baleine', 'La girafe']],
  [16, 'Combien de pattes a une araignée ?', ['8', '6', '10', '12']],
  [5, 'Lequel de ces animaux peut dormir debout ?', ['Le cheval', 'Le chat', 'Le lapin', 'Le cochon']],
  [5, 'Quel arbre donne des glands ?', ['Le chêne', 'Le hêtre', 'Le châtaignier', 'Le bouleau']],
  [16, 'Comment s’appelle le petit du lièvre ?', ['Le levraut', 'Le lapereau', 'Le faon', 'Le marcassin']],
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
  [30, 'Quel fruit est très légèrement radioactif ?', ['La banane', 'La fraise', 'La cerise', 'Le kiwi']],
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

  [27, 'Quel est le plus petit pays du monde ?', ['Le Vatican', 'Monaco', 'Saint-Marin', 'Nauru']],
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
  [17, 'Quel gaz compose environ 78 % de l’air ?', ['L’azote', 'L’oxygène', 'L’argon', 'Le dioxyde de carbone']],
  [17, 'De quoi est fait un diamant ?', ['De carbone', 'De silice', 'De quartz', 'De calcium']],
  [2, 'Quelle est l’unité de mesure de la résistance électrique ?', ['L’ohm', 'Le volt', 'L’ampère', 'Le watt']],
  [17, 'Quel est l’élément chimique le plus léger ?', ['L’hydrogène', 'L’hélium', 'Le lithium', 'Le carbone']],
  [2, 'Qui a formulé la théorie de la relativité ?', ['Albert Einstein', 'Isaac Newton', 'Niels Bohr', 'Galilée']],
  [2, 'Quelle échelle mesure l’acidité ?', ['Le pH', 'Beaufort', 'Kelvin', 'Scoville']],
  [2, 'Dans quel milieu le son ne se propage-t-il pas ?', ['Le vide', 'L’eau', 'L’acier', 'Le bois']],
  [2, 'Quel élément a pour symbole chimique K ?', ['Le potassium', 'Le krypton', 'Le calcium', 'Le cobalt']],
  [2, 'Quel instrument mesure la pression de l’air ?', ['Le baromètre', 'L’hygromètre', 'L’anémomètre', 'Le thermomètre']],
  [2, 'Quelle scientifique a reçu deux prix Nobel, en physique et en chimie ?', ['Marie Curie', 'Rosalind Franklin', 'Irène Joliot-Curie', 'Ada Lovelace']],
  [2, 'Quelles couleurs mélange-t-on en peinture pour obtenir du vert ?', ['Bleu et jaune', 'Rouge et bleu', 'Rouge et jaune', 'Jaune et violet']],
  [2, 'Que mesure l’échelle de Mohs ?', ['La dureté des minéraux', 'La force du vent', 'Les séismes', 'La luminosité']],
  [19, 'Quelle planète est surnommée la planète rouge ?', ['Mars', 'Vénus', 'Jupiter', 'Mercure']],
  [2, 'Qui a marché le premier sur la Lune ?', ['Neil Armstrong', 'Buzz Aldrin', 'Youri Gagarine', 'Michael Collins']],
  [2, 'Combien de planètes compte le Système solaire ?', ['8', '7', '9', '10']],
  [19, 'Quelle est la plus grande planète du Système solaire ?', ['Jupiter', 'Saturne', 'Neptune', 'La Terre']],
  [19, 'Qui a été le premier humain dans l’espace ?', ['Youri Gagarine', 'Neil Armstrong', 'Alan Shepard', 'Alexeï Leonov']],
  [19, 'Combien de temps la lumière du Soleil met-elle pour nous parvenir ?', ['Environ 8 minutes', 'Environ 8 secondes', 'Environ 8 heures', 'Environ 1 minute']],
  [19, 'Comment s’appelle notre galaxie ?', ['La Voie lactée', 'Andromède', 'Orion', 'Le Sombrero']],
  [2, 'Quelle planète est la plus chaude du Système solaire ?', ['Vénus', 'Mercure', 'Mars', 'Jupiter']],
  [19, 'Comment s’appelait la chienne envoyée dans l’espace en 1957 ?', ['Laïka', 'Belka', 'Strelka', 'Mouchka']],
  [2, 'Autour de quelle planète tourne la lune Titan ?', ['Saturne', 'Jupiter', 'Uranus', 'Neptune']],
  [19, 'Quelle planète tourne presque couchée sur le côté ?', ['Uranus', 'Neptune', 'Saturne', 'Vénus']],
  [19, 'Quel astre a perdu son titre de planète en 2006 ?', ['Pluton', 'Cérès', 'Neptune', 'Éris']],
  [2, 'Quel a été le premier satellite artificiel ?', ['Spoutnik 1', 'Explorer 1', 'Astérix', 'Telstar']],
  [2, 'Quelle mission a posé les premiers hommes sur la Lune ?', ['Apollo 11', 'Apollo 13', 'Gemini 4', 'Soyouz 1']],
  [2, 'Combien de personnes ont marché sur la Lune entre 1969 et 1972 ?', ['12', '2', '6', '24']],
  [20, 'Quel est le plus grand organe du corps humain ?', ['La peau', 'Le foie', 'L’estomac', 'Le cœur']],
  [2, 'Combien de poumons a un être humain, normalement ?', ['2', '1', '3', '4']],
  [20, 'Quel est l’os le plus long du corps ?', ['Le fémur', 'Le tibia', 'L’humérus', 'La colonne']],
  [20, 'Où se trouve le plus petit os du corps ?', ['Dans l’oreille', 'Dans le nez', 'Dans le petit doigt', 'Dans le poignet']],
  [20, 'Quel organe produit l’insuline ?', ['Le pancréas', 'Le foie', 'Les reins', 'La rate']],
  [2, 'Quels sont les donneurs de sang dits universels ?', ['Groupe O négatif', 'Groupe AB positif', 'Groupe A positif', 'Groupe B négatif']],
  [20, 'Quelle vitamine la peau fabrique-t-elle grâce au soleil ?', ['La vitamine D', 'La vitamine C', 'La vitamine A', 'La vitamine K']],
  [2, 'Où se trouve l’os appelé scaphoïde carpien ?', ['Au poignet', 'Au genou', 'À l’épaule', 'À la hanche']],
  [2, 'Comment s’appelle la peur du vide et des hauteurs ?', ['L’acrophobie', 'L’agoraphobie', 'La claustrophobie', 'L’hydrophobie']],

  [20, 'Quel muscle sépare la poitrine de l’abdomen et sert à respirer ?', ['Le diaphragme', 'Le grand droit', 'Le trapèze', 'Le psoas']],
  [20, 'Quelle partie de l’œil lui donne sa couleur ?', ['L’iris', 'La pupille', 'La rétine', 'La cornée']],
  [2, 'Combien de chromosomes compte une cellule humaine, en général ?', ['46', '23', '48', '64']],
  [2, 'Quelle partie du corps n’a pas de vaisseaux sanguins ?', ['La cornée', 'La langue', 'Le nez', 'Le foie']],
  [2, 'Que signifie « avoir une myopie » ?', ['Voir mal de loin', 'Voir mal de près', 'Voir double', 'Ne pas voir les couleurs']],
  [16, 'Quel est l’animal terrestre le plus rapide ?', ['Le guépard', 'Le lion', 'L’antilope', 'Le lévrier']],
  [16, 'Quel mammifère pond des œufs ?', ['L’ornithorynque', 'La chauve-souris', 'Le pangolin', 'Le tatou']],
  [5, 'Quel oiseau est le plus grand du monde ?', ['L’autruche', 'L’émeu', 'L’albatros', 'Le condor']],
  [5, 'Comment s’appelle le petit du sanglier ?', ['Le marcassin', 'Le faon', 'Le levraut', 'Le porcelet']],
  [16, 'Quel est le seul mammifère capable de voler vraiment ?', ['La chauve-souris', 'L’écureuil volant', 'Le lémurien', 'Le phalanger']],
  [5, 'Que mange presque uniquement le panda géant ?', ['Du bambou', 'De l’eucalyptus', 'Du poisson', 'Des fourmis']],
  [5, 'Chez quel animal le mâle porte-t-il les petits dans une poche ?', ['L’hippocampe', 'Le kangourou', 'Le koala', 'Le manchot']],
  [5, 'Où vivent les manchots empereurs ?', ['En Antarctique', 'Au pôle Nord', 'En Alaska', 'Au Groenland']],
  [5, 'Combien de bosses a un dromadaire ?', ['Une', 'Deux', 'Trois', 'Aucune']],
  [5, 'Comment s’appelle le cri du cerf ?', ['Le brame', 'Le barrissement', 'Le glapissement', 'Le hululement']],
  [5, 'Quel animal barrit ?', ['L’éléphant', 'Le rhinocéros', 'Le chameau', 'L’hippopotame']],
  [5, 'Quelle forme ont les crottes du wombat ?', ['Des cubes', 'Des spirales', 'Des étoiles', 'Des anneaux']],
  [5, 'Quel insecte transmet le paludisme ?', ['Le moustique anophèle', 'La mouche tsé-tsé', 'La tique', 'La puce']],
  [16, 'Quel animal est réputé changer de couleur ?', ['Le caméléon', 'L’iguane', 'Le gecko', 'Le crocodile']],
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
  [21, 'Quel dieu égyptien a une tête de chacal ?', ['Anubis', 'Horus', 'Thot', 'Sobek']],
  [21, 'Combien de travaux Hercule a-t-il accomplis ?', ['12', '7', '10', '3']],
  [21, 'Qui se noie parce qu’il a volé trop près du Soleil ?', ['Icare', 'Persée', 'Orphée', 'Jason']],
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
  [23, 'Qui a écrit « Le Petit Prince » ?', ['Antoine de Saint-Exupéry', 'Marcel Pagnol', 'Jules Verne', 'Jacques Prévert']],
  [3, 'Qui a écrit « Roméo et Juliette » ?', ['William Shakespeare', 'Molière', 'Oscar Wilde', 'Dante']],
  [3, 'Quel écrivain a créé le capitaine Nemo ?', ['Jules Verne', 'Alexandre Dumas', 'Robert Louis Stevenson', 'Herman Melville']],
  [3, 'Qui a écrit « L’Avare » ?', ['Molière', 'Racine', 'Corneille', 'Beaumarchais']],
  [3, 'Comment s’appelle le quatrième compagnon d’Athos, Porthos et Aramis ?', ['D’Artagnan', 'Rochefort', 'Planchet', 'Lagardère']],
  [23, 'Qui a écrit « 1984 » ?', ['George Orwell', 'Aldous Huxley', 'Ray Bradbury', 'Philip K. Dick']],
  [3, 'Qui a écrit « L’Étranger » ?', ['Albert Camus', 'Jean-Paul Sartre', 'André Malraux', 'Boris Vian']],
  [23, 'Quel gâteau fait remonter les souvenirs de Proust ?', ['La madeleine', 'Le macaron', 'Le financier', 'Le palmier']],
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
  [21, 'Quel héros grec a tué le Minotaure ?', ['Thésée', 'Hercule', 'Achille', 'Ulysse']],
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

  [27, 'Qui a couru le 100 mètres en 9,58 secondes en 2009 ?', ['Usain Bolt', 'Yohan Blake', 'Asafa Powell', 'Carl Lewis']],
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
  [22, 'Qui a découvert la pénicilline ?', ['Alexander Fleming', 'Louis Pasteur', 'Marie Curie', 'Robert Koch']],
  [2, 'Quel peuple a inventé la poudre noire ?', ['Les Chinois', 'Les Romains', 'Les Vikings', 'Les Perses']],
  [2, 'Quels frères français ont organisé une célèbre projection de cinéma en 1895 ?', ['Les frères Lumière', 'Les frères Montgolfier', 'Les frères Goncourt', 'Les frères Michelin']],
  [2, 'Qu’ont fait voler les frères Montgolfier en 1783 ?', ['Un ballon à air chaud', 'Un avion', 'Un planeur', 'Un dirigeable à moteur']],
  [2, 'Qui a mis au point l’imprimerie à caractères mobiles en Europe ?', ['Gutenberg', 'Copernic', 'Galilée', 'Érasme']],
  [2, 'Quel inventeur a donné son nom à un prix après avoir créé la dynamite ?', ['Alfred Nobel', 'Joseph Pulitzer', 'Thomas Edison', 'Nikola Tesla']],
  [22, 'Quel préfet a donné son nom à un objet qui contient des déchets ?', ['Eugène Poubelle', 'Georges Haussmann', 'Louis Lépine', 'Claude Rambuteau']],
  [2, 'Quels frères ont réussi le premier vol motorisé, en 1903 ?', ['Les frères Wright', 'Les frères Voisin', 'Les frères Dassault', 'Les frères Boeing']],
  [2, 'Pour qui Louis Braille a-t-il inventé son alphabet ?', ['Les aveugles', 'Les sourds', 'Les marins', 'Les espions']],
  [2, 'Quel tissu a rendu célèbre Levi Strauss ?', ['Le denim', 'Le velours', 'Le lin', 'La soie']],
  [2, 'Quel appareil de cuisine est né de recherches sur les radars ?', ['Le four à micro-ondes', 'Le réfrigérateur', 'Le mixeur', 'La cafetière']],
  [2, 'À quoi servait d’abord le papier bulle, dans l’idée de ses inventeurs ?', ['De papier peint', 'D’emballage', 'De matelas', 'De parapluie']],
  [22, 'Qui a inventé la pile électrique ?', ['Alessandro Volta', 'Luigi Galvani', 'André-Marie Ampère', 'Michael Faraday']],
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
  [16, 'Quel oiseau sait voler à reculons ?', ['Le colibri', 'Le pigeon', 'Le moineau', 'L’aigle']],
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
  [16, 'Quel est le plus grand des félins ?', ['Le tigre', 'Le lion', 'Le jaguar', 'Le léopard']],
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
  [27, 'Quel est le plus grand pays du monde ?', ['La Russie', 'Le Canada', 'La Chine', 'Les États-Unis']],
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
  [23, 'Quel détective habite au 221B Baker Street ?', ['Sherlock Holmes', 'Rouletabille', 'Arsène Lupin', 'Le chevalier Dupin']],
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
// ---------- Banque de la version 6 : dates, histoire, monde, intrus ----------
QCM.push(
  // Dates
  [13, 'En quelle année l’homme a-t-il marché sur la Lune ?', ['1969', '1959', '1972', '1965']],
  [13, 'En quelle année Christophe Colomb atteint-il l’Amérique ?', ['1492', '1515', '1453', '1534']],
  [13, 'Marignan, c’est…', ['1515', '1415', '1615', '1552']],
  [13, 'En quelle année Constantinople tombe-t-elle aux mains des Ottomans ?', ['1453', '1204', '1571', '1389']],
  [13, 'En quelle année les États-Unis déclarent-ils leur indépendance ?', ['1776', '1789', '1765', '1812']],
  [13, 'En quelle année Napoléon devient-il empereur ?', ['1804', '1799', '1810', '1815']],
  [13, 'En quelle année la peine de mort est-elle abolie en France ?', ['1981', '1974', '1968', '1995']],
  [13, 'En quelle année Louis XIV meurt-il ?', ['1715', '1685', '1743', '1661']],
  [13, 'En quelle année est signé l’édit de Nantes ?', ['1598', '1572', '1610', '1685']],
  [13, 'En quelle année le Titanic coule-t-il ?', ['1912', '1905', '1918', '1923']],
  [13, 'En quelle année a eu lieu le débarquement de Normandie ?', ['1944', '1942', '1943', '1945']],
  [13, 'En quelle année a eu lieu la catastrophe de Tchernobyl ?', ['1986', '1979', '1991', '1983']],
  [13, 'En quelle année l’esclavage est-il aboli pour de bon dans les colonies françaises ?', ['1848', '1789', '1871', '1905']],
  [13, 'En quelle année la loi sépare-t-elle les Églises et l’État en France ?', ['1905', '1882', '1936', '1958']],
  [13, 'En quelle année les premiers congés payés sont-ils votés en France ?', ['1936', '1919', '1945', '1956']],
  [13, 'En quelle année naît la Cinquième République ?', ['1958', '1946', '1968', '1962']],
  [13, 'En quelle année Nelson Mandela est-il élu président ?', ['1994', '1990', '1986', '1999']],
  [13, 'En quelle année l’URSS disparaît-elle ?', ['1991', '1989', '1986', '1995']],
  [13, 'En quelle année Kennedy est-il assassiné ?', ['1963', '1961', '1968', '1959']],
  [13, 'En quelle année la bataille de Verdun a-t-elle lieu ?', ['1916', '1914', '1915', '1918']],
  [13, 'En quelle année la Révolution russe renverse-t-elle le tsar ?', ['1917', '1905', '1922', '1912']],
  [13, 'En quelle année l’Algérie devient-elle indépendante ?', ['1962', '1954', '1958', '1968']],
  [13, 'En quelle année l’Inde devient-elle indépendante ?', ['1947', '1939', '1955', '1961']],
  [13, 'En quelle année François Mitterrand est-il élu président pour la première fois ?', ['1981', '1974', '1978', '1988']],
  [13, 'En quelle année Jeanne d’Arc est-elle brûlée ?', ['1431', '1415', '1453', '1492']],
  [13, 'En quelle année la grande peste atteint-elle l’Europe ?', ['1347', '1250', '1415', '1492']],
  [13, 'En quelle année Elizabeth II devient-elle reine ?', ['1952', '1947', '1960', '1936']],
  [13, 'En quelle année l’iPhone est-il présenté pour la première fois ?', ['2007', '2003', '2010', '2005']],
  [13, 'En quelle année l’incendie de Notre-Dame de Paris a-t-il eu lieu ?', ['2019', '2017', '2020', '2018']],
  [13, 'En quelle année Paris a-t-elle accueilli les Jeux d’été avant ceux de 2024 ?', ['1924', '1936', '1948', '1968']],
  [13, 'En quelle année la France abaisse-t-elle la majorité à 18 ans ?', ['1974', '1968', '1981', '1965']],
  [13, 'En quelle année Jules César est-il assassiné ?', ['44 av. J.-C.', '52 av. J.-C.', '27 av. J.-C.', '14 apr. J.-C.']],
  [13, 'En quelle année le Vésuve ensevelit-il Pompéi ?', ['79', '476', '14', '212']],
  [13, 'Quelle année marque la fin de l’Empire romain d’Occident ?', ['476', '313', '800', '622']],
  [13, 'En quel siècle a vécu Molière ?', ['XVIIe siècle', 'XVIe siècle', 'XVIIIe siècle', 'XIXe siècle']],
  [13, 'En quel siècle a vécu Léonard de Vinci, surtout ?', ['XVe siècle', 'XIIIe siècle', 'XVIIe siècle', 'XVIIIe siècle']],
  [13, 'En quel siècle la construction de Notre-Dame de Paris a-t-elle commencé ?', ['XIIe siècle', 'IXe siècle', 'XIVe siècle', 'XVIe siècle']],
  [13, 'En quel siècle le métro de Londres a-t-il ouvert ?', ['XIXe siècle', 'XVIIIe siècle', 'XXe siècle', 'XVIIe siècle']],
  [13, 'Quel jour célèbre-t-on l’armistice de 1918 ?', ['Le 11 novembre', 'Le 8 mai', 'Le 14 juillet', 'Le 1er mai']],
  [13, 'Quel jour les États-Unis fêtent-ils leur indépendance ?', ['Le 4 juillet', 'Le 14 juillet', 'Le 1er mai', 'Le 11 novembre']],
  // Histoire
  [0, 'Quel roi dit-on avoir rendu la justice sous un chêne ?', ['Saint Louis', 'Henri IV', 'Louis XVI', 'Dagobert']],
  [0, 'Qui était la femme de Napoléon au moment du sacre ?', ['Joséphine', 'Marie-Louise', 'Eugénie', 'Désirée']],
  [0, 'Quel cardinal servait Louis XIII ?', ['Richelieu', 'Wolsey', 'Borgia', 'Fleury']],
  [0, 'Quelle ville fut divisée par un mur de 1961 à 1989 ?', ['Berlin', 'Vienne', 'Prague', 'Varsovie']],
  [0, 'Qui a dirigé l’Union soviétique pendant la Seconde Guerre mondiale ?', ['Staline', 'Lénine', 'Khrouchtchev', 'Trotski']],
  [0, 'Qui était Premier ministre du Royaume-Uni à la fin de l’été 1940 ?', ['Winston Churchill', 'Neville Chamberlain', 'Margaret Thatcher', 'Clement Attlee']],
  [0, 'Quel empire Soliman le Magnifique dirigeait-il ?', ['L’Empire ottoman', 'L’Empire perse', 'L’Empire moghol', 'L’Empire russe']],
  [0, 'Quel conquérant a fondé l’Empire mongol ?', ['Gengis Khan', 'Attila', 'Tamerlan', 'Saladin']],
  [0, 'Quel roi de Macédoine a conquis la Perse ?', ['Alexandre le Grand', 'Périclès', 'Léonidas', 'Hannibal']],
  [0, 'Avec quels animaux Hannibal a-t-il traversé les Alpes ?', ['Des éléphants', 'Des chameaux', 'Des lions', 'Des rennes']],
  [0, 'Quel peuple d’Amérique avait pour capitale Tenochtitlan ?', ['Les Aztèques', 'Les Mayas', 'Les Incas', 'Les Sioux']],
  [0, 'Quel président américain a aboli l’esclavage ?', ['Abraham Lincoln', 'George Washington', 'Thomas Jefferson', 'Theodore Roosevelt']],
  [0, 'Qui a mené l’Inde vers l’indépendance sans violence ?', ['Gandhi', 'Nehru', 'Tagore', 'Bouddha']],
  [0, 'Comment appelait-on les soldats français de 14-18 ?', ['Les poilus', 'Les grognards', 'Les bleuets', 'Les bidasses']],
  [0, 'Comment appelait-on les vieux soldats de Napoléon ?', ['Les grognards', 'Les poilus', 'Les spadassins', 'Les mousquetaires']],
  [0, 'Quel roi a eu six épouses ?', ['Henri VIII', 'François Ier', 'Louis XV', 'Charles Quint']],
  [0, 'Qui fut la première femme à recevoir un prix Nobel ?', ['Marie Curie', 'Simone Veil', 'Rosa Parks', 'Mère Teresa']],
  [0, 'Quelle ministre a porté la loi sur l’avortement en France ?', ['Simone Veil', 'Édith Cresson', 'Simone de Beauvoir', 'Élisabeth Badinter']],
  [0, 'Quel navigateur a donné son nom au détroit du sud de l’Amérique ?', ['Magellan', 'Vasco de Gama', 'Jacques Cartier', 'James Cook']],
  [0, 'Qui était le premier homme dans l’espace ?', ['Youri Gagarine', 'Neil Armstrong', 'Buzz Aldrin', 'John Glenn']],
  // Le monde
  [14, 'Quelle est la capitale du Japon ?', ['Tokyo', 'Kyoto', 'Osaka', 'Séoul']],
  [14, 'Quelle est la capitale de la Suisse, de fait ?', ['Berne', 'Zurich', 'Genève', 'Bâle']],
  [14, 'Quelle est la capitale du Maroc ?', ['Rabat', 'Casablanca', 'Marrakech', 'Fès']],
  [14, 'Quelle est la capitale du Vietnam ?', ['Hanoï', 'Hô Chi Minh-Ville', 'Hué', 'Da Nang']],
  [14, 'Quelle est la capitale du Pérou ?', ['Lima', 'Cuzco', 'Quito', 'La Paz']],
  [14, 'Quelle est la capitale de la Colombie ?', ['Bogota', 'Medellín', 'Caracas', 'Carthagène']],
  [14, 'Quelle est la capitale de la Finlande ?', ['Helsinki', 'Tallinn', 'Oslo', 'Stockholm']],
  [14, 'Quelle est la capitale de l’Islande ?', ['Reykjavik', 'Nuuk', 'Oslo', 'Akureyri']],
  [14, 'Quelle est la capitale du Kenya ?', ['Nairobi', 'Mombasa', 'Kampala', 'Addis-Abeba']],
  [14, 'Quelle est la capitale du Nigeria ?', ['Abuja', 'Lagos', 'Kano', 'Accra']],
  [14, 'Quelle est la capitale du Pakistan ?', ['Islamabad', 'Karachi', 'Lahore', 'Kaboul']],
  [14, 'Quelle est la capitale des Philippines ?', ['Manille', 'Jakarta', 'Cebu', 'Bangkok']],
  [14, 'Quelle est la capitale de la Roumanie ?', ['Bucarest', 'Budapest', 'Sofia', 'Belgrade']],
  [14, 'Quelle est la capitale de la Croatie ?', ['Zagreb', 'Split', 'Dubrovnik', 'Ljubljana']],
  [14, 'Quelle est la capitale de l’Ukraine ?', ['Kyiv', 'Minsk', 'Odessa', 'Varsovie']],
  [14, 'Quelle est la capitale de Cuba ?', ['La Havane', 'Santiago', 'Kingston', 'San Juan']],
  [14, 'Quelle est la capitale de l’Éthiopie ?', ['Addis-Abeba', 'Khartoum', 'Asmara', 'Nairobi']],
  [14, 'Quelle est la capitale de Madagascar ?', ['Antananarivo', 'Port-Louis', 'Maputo', 'Toamasina']],
  [14, 'Dans quel pays se trouve le temple d’Angkor Vat ?', ['Au Cambodge', 'En Thaïlande', 'En Inde', 'Au Laos']],
  [14, 'Dans quel pays se trouve Pétra ?', ['En Jordanie', 'En Égypte', 'En Syrie', 'En Turquie']],
  [14, 'Dans quel pays se trouve le Kilimandjaro ?', ['En Tanzanie', 'Au Kenya', 'En Ouganda', 'En Éthiopie']],
  [14, 'Dans quel pays se trouve le Taj Mahal ?', ['En Inde', 'Au Pakistan', 'En Iran', 'Au Népal']],
  [14, 'À quel pays appartient l’île de Pâques ?', ['Au Chili', 'Au Pérou', 'À la France', 'À l’Équateur']],
  [14, 'À quel pays appartiennent les îles Galápagos ?', ['À l’Équateur', 'Au Chili', 'À la Colombie', 'Au Pérou']],
  [14, 'Quel désert couvre une grande partie de la Mongolie ?', ['Le désert de Gobi', 'Le Sahara', 'Le Kalahari', 'L’Atacama']],
  [14, 'Quel pays est entièrement entouré par l’Afrique du Sud ?', ['Le Lesotho', 'Le Botswana', 'La Namibie', 'Le Zimbabwe']],
  [14, 'Quel canal relie l’Atlantique au Pacifique ?', ['Le canal de Panama', 'Le canal de Suez', 'Le canal de Corinthe', 'Le canal de Kiel']],
  [14, 'Quelles deux mers le canal de Suez relie-t-il ?', ['Méditerranée et mer Rouge', 'Mer Noire et Caspienne', 'Baltique et mer du Nord', 'Méditerranée et mer Noire']],
  [14, 'Quel fleuve traverse Londres ?', ['La Tamise', 'La Severn', 'Le Rhin', 'L’Escaut']],
  [14, 'Quel fleuve traverse Le Caire ?', ['Le Nil', 'Le Niger', 'Le Congo', 'L’Euphrate']],
  [14, 'Quel fleuve se jette dans l’Atlantique au nord du Brésil ?', ['L’Amazone', 'L’Orénoque', 'Le Paraná', 'Le Mississippi']],
  [14, 'Quel fleuve traverse le Grand Canyon ?', ['Le Colorado', 'Le Mississippi', 'Le Missouri', 'Le Rio Grande']],
  [14, 'Quelle chaîne de montagnes longe l’Amérique du Sud ?', ['Les Andes', 'Les Rocheuses', 'Les Appalaches', 'L’Atlas']],
  [14, 'Quelle montagne sert de limite entre l’Europe et l’Asie ?', ['L’Oural', 'L’Himalaya', 'Les Carpates', 'L’Atlas']],
  [27, 'Quelle est la plus grande île du monde, hors continents ?', ['Le Groenland', 'Madagascar', 'Bornéo', 'La Nouvelle-Guinée']],
  [14, 'Quel est le plus grand pays d’Afrique ?', ['L’Algérie', 'Le Soudan', 'L’Égypte', 'Le Congo']],
  [14, 'Quel est le plus grand pays d’Amérique du Sud ?', ['Le Brésil', 'L’Argentine', 'Le Pérou', 'La Colombie']],
  [14, 'Quel pays est le plus peuplé du monde depuis 2023 ?', ['L’Inde', 'La Chine', 'Les États-Unis', 'L’Indonésie']],
  [14, 'Quelle langue parle-t-on surtout au Brésil ?', ['Le portugais', 'L’espagnol', 'Le brésilien', 'L’italien']],
  [14, 'Quelle est la monnaie du Japon ?', ['Le yen', 'Le yuan', 'Le won', 'Le baht']],
  [14, 'Quelle est la monnaie de l’Inde ?', ['La roupie', 'Le dinar', 'Le rial', 'Le yuan']],
  [14, 'Quelle est la monnaie du Royaume-Uni ?', ['La livre sterling', 'L’euro', 'Le dollar', 'La couronne']],
  [14, 'Dans quel pays peut-on voir les moaï, ces statues géantes ?', ['Au Chili', 'Au Mexique', 'Au Pérou', 'En Indonésie']],
  [14, 'Quel pays s’appelait autrefois la Perse ?', ['L’Iran', 'L’Irak', 'La Syrie', 'La Turquie']],
  [14, 'Quel pays s’appelait autrefois le Siam ?', ['La Thaïlande', 'Le Vietnam', 'La Birmanie', 'Le Cambodge']],
  [14, 'Quel pays s’appelait autrefois Ceylan ?', ['Le Sri Lanka', 'Les Maldives', 'La Malaisie', 'Le Bangladesh']],
  [14, 'Quelle ville des États-Unis est surnommée la Grosse Pomme ?', ['New York', 'Chicago', 'Boston', 'Los Angeles']],
  [14, 'Sur quelle île se trouve la ville de Palerme ?', ['La Sicile', 'La Sardaigne', 'Malte', 'La Crète']],
  [14, 'Quel pays a une feuille d’érable sur son drapeau ?', ['Le Canada', 'Le Liban', 'La Suède', 'La Nouvelle-Zélande']],
  [14, 'Quel pays a un cèdre sur son drapeau ?', ['Le Liban', 'Chypre', 'Le Canada', 'Israël']],
  // L'intrus
  [15, 'Trois sont des capitales. Qui est l’intrus ?', ['Sydney', 'Ottawa', 'Rome', 'Lisbonne']],
  [15, 'Trois sont des îles. Qui est l’intrus ?', ['Le Monténégro', 'Malte', 'Chypre', 'L’Islande']],
  [15, 'Trois traversent la France. Qui est l’intrus ?', ['Le Pô', 'La Garonne', 'La Seine', 'Le Rhône']],
  [15, 'Trois sont des mammifères. Qui est l’intrus ?', ['Le requin', 'Le dauphin', 'L’orque', 'Le phoque']],
  [15, 'Trois sont des insectes. Qui est l’intrus ?', ['L’araignée', 'La fourmi', 'Le papillon', 'La mouche']],
  [15, 'Trois ont été rois de France. Qui est l’intrus ?', ['Richelieu', 'Henri IV', 'François Ier', 'Louis XV']],
  [15, 'Trois ont été présidents de la République. Qui est l’intrus ?', ['Jean Jaurès', 'Georges Pompidou', 'Jacques Chirac', 'René Coty']],
  [15, 'Trois sont des planètes. Qui est l’intrus ?', ['La Lune', 'Vénus', 'Neptune', 'Saturne']],
  [15, 'Trois sont des instruments à cordes. Qui est l’intrus ?', ['La flûte', 'La harpe', 'Le violon', 'La guitare']],
  [15, 'Trois sont des peintres. Qui est l’intrus ?', ['Mozart', 'Monet', 'Renoir', 'Van Gogh']],
  [15, 'Trois sont des compositeurs. Qui est l’intrus ?', ['Rembrandt', 'Vivaldi', 'Beethoven', 'Chopin']],
  [15, 'Trois sont des pays d’Afrique. Qui est l’intrus ?', ['La Guyane', 'La Guinée', 'Le Ghana', 'Le Gabon']],
  [15, 'Trois sont des pays d’Asie. Qui est l’intrus ?', ['Le Pérou', 'Le Népal', 'Le Laos', 'La Mongolie']],
  [15, 'Trois sont membres de l’Union européenne. Qui est l’intrus ?', ['La Suisse', 'L’Autriche', 'La Pologne', 'Le Portugal']],
  [15, 'Trois sont des fromages. Qui est l’intrus ?', ['Le cassoulet', 'Le reblochon', 'Le comté', 'Le maroilles']],
  [15, 'Trois sont des pâtes. Qui est l’intrus ?', ['La mozzarella', 'Les penne', 'Les farfalle', 'Les linguine']],
  [15, 'Trois sont des métaux. Qui est l’intrus ?', ['Le diamant', 'Le cuivre', 'Le zinc', 'L’argent']],
  [15, 'Trois sont des oiseaux qui volent. Qui est l’intrus ?', ['L’autruche', 'L’aigle', 'Le cygne', 'La pie']],
  [15, 'Trois sont des romans de Jules Verne. Qui est l’intrus ?', ['Les Misérables', 'Michel Strogoff', 'L’Île mystérieuse', 'De la Terre à la Lune']],
  [15, 'Trois sont des fables de La Fontaine. Qui est l’intrus ?', ['Le Chat botté', 'La Cigale et la Fourmi', 'Le Lion et le Rat', 'Le Corbeau et le Renard']],
  [15, 'Trois sont des régions françaises. Qui est l’intrus ?', ['La Wallonie', 'La Bretagne', 'La Normandie', 'L’Occitanie']],
  [15, 'Trois se jouent avec une raquette. Qui est l’intrus ?', ['Le handball', 'Le badminton', 'Le squash', 'Le ping-pong']],
  [15, 'Trois sont des langues latines. Qui est l’intrus ?', ['L’allemand', 'Le roumain', 'L’italien', 'Le portugais']],
  [15, 'Trois sont en Italie. Qui est l’intrus ?', ['Barcelone', 'Naples', 'Turin', 'Florence']],
);
THEMES.push('Dates', 'Le monde', 'L’intrus');

// La Rafale : [affirmation ou duel, bonne réponse, mauvaise réponse]
const VF = (t, v) => ['Vrai ou faux : ' + t, v ? 'Vrai' : 'Faux', v ? 'Faux' : 'Vrai'];
const DAB = (a, b) => ['Lequel est arrivé en premier ?', a, b];
const RAFALE = [
  DAB('La tour Eiffel', 'Le naufrage du Titanic'), DAB('La Révolution française', 'La machine à écrire de série'), DAB('L’imprimerie de Gutenberg', 'La découverte de l’Amérique'),
  DAB('Le premier Tour de France', 'La Première Guerre mondiale'), DAB('La mort de Cléopâtre', 'La destruction de Pompéi'), DAB('Le sacre de Charlemagne', 'La première croisade'),
  DAB('La bataille de Marignan', 'L’édit de Nantes'), DAB('Le téléphone de Bell', 'L’avion des frères Wright'), DAB('Le premier homme dans l’espace', 'Le premier pas sur la Lune'),
  DAB('La chute du mur de Berlin', 'La fin de l’URSS'), DAB('Mai 68', 'L’élection de Mitterrand'), DAB('Les pyramides de Gizeh', 'Le Colisée de Rome'),
  DAB('Jeanne d’Arc', 'François Ier'), DAB('La mort de Louis XIV', 'La naissance de Mozart'), DAB('Le Web', 'Facebook'), DAB('YouTube', 'Instagram'),
  DAB('La photographie', 'Le cinéma des Lumière'), DAB('L’abolition de la peine de mort en France', 'Le tunnel sous la Manche'), DAB('Le premier métro de Londres', 'Le premier métro de Paris'),
  DAB('Le Parthénon d’Athènes', 'Le pont du Gard'), DAB('Molière', 'Voltaire'), DAB('La mort de Jules César', 'Le règne de Néron'), DAB('L’université d’Oxford', 'L’Empire aztèque'),
  DAB('La console Game Boy', 'La PlayStation'), DAB('La bataille de Waterloo', 'La guerre de Sécession'), DAB('Le vote des Françaises', 'La Ve République'),
  ['Quel pays est le plus peuplé ?', 'Le Japon', 'L’Allemagne'], ['Quel pays est le plus grand ?', 'L’Argentine', 'Le Mexique'], ['Quel pays est le plus grand ?', 'La France', 'Le Royaume-Uni'],
  ['Quelle ville est la plus au nord ?', 'Paris', 'New York'], ['Quelle ville est la plus au sud ?', 'Sydney', 'Rio de Janeiro'], ['Quelle ville est la plus au nord ?', 'Rome', 'Madrid'],
  ['Quel fleuve est le plus long ?', 'Le Danube', 'Le Rhin'], ['Quel sommet est le plus haut ?', 'Le Kilimandjaro', 'Le mont Blanc'], ['Quel pays est le plus peuplé ?', 'L’Égypte', 'La France'],
  ['Quel pays est le plus grand ?', 'Le Canada', 'Les États-Unis'], ['Quelle ville est la plus peuplée ?', 'Tokyo', 'Londres'], ['Quel océan est le plus grand ?', 'L’Atlantique', 'L’océan Indien'],
  ['Quel pays est le plus à l’est ?', 'Le Japon', 'L’Inde'], ['Quelle île est la plus grande ?', 'Madagascar', 'La Sicile'], ['Quelle ville est la plus au nord ?', 'Londres', 'Bruxelles'],
  VF('Istanbul est la capitale de la Turquie.', false), VF('L’Alaska a été vendu par la Russie aux États-Unis.', true), VF('Le Portugal touche la France.', false),
  VF('La Russie touche la Norvège.', true), VF('L’Autriche a un accès à la mer.', false), VF('L’Équateur traverse le Brésil.', true), VF('Le Mont-Saint-Michel est en Bretagne.', false),
  VF('La Suisse fait partie de l’Union européenne.', false), VF('Napoléon est né en Corse.', true), VF('Louis XVI a été guillotiné avant Marie-Antoinette.', true),
  VF('Vincent Van Gogh était néerlandais.', true), VF('La Grande Muraille se voit à l’œil nu depuis la Lune.', false), VF('Les Vikings portaient des casques à cornes au combat.', false),
  VF('Einstein a reçu le prix Nobel.', true), VF('La guerre de Cent Ans a duré exactement cent ans.', false), VF('Cléopâtre a vécu plus près de nous que des grandes pyramides.', true),
  VF('Un poulpe a trois cœurs.', true), VF('La chauve-souris est un oiseau.', false), VF('Le koala est un ours.', false), VF('Le bambou est une herbe.', true),
  VF('L’eau bout à plus basse température en montagne.', true), VF('Le Soleil est une étoile.', true), VF('Un homme et une femme n’ont pas le même nombre de côtes.', false),
  VF('Les diamants sont faits de carbone.', true), VF('Le son va plus vite que la lumière.', false), VF('Vénus est plus chaude que Mercure.', true), VF('La tomate est un fruit pour les botanistes.', true),
  VF('Frankenstein est le nom de la créature dans le roman.', false), VF('La Joconde se trouve au musée d’Orsay.', false), VF('Le croissant est arrivé d’Autriche.', true),
  VF('Le drapeau de la Suisse est carré.', true), VF('Le français est une langue officielle du Canada.', true), VF('Brasília est plus peuplée que São Paulo.', false),
  VF('L’Australie est plus large que la Lune.', true), VF('Le Groenland est plus grand que l’Afrique.', false), VF('Il y a des manchots au pôle Nord.', false),
];

// L'Année : [question, année]. La règle (frise de temps) est choisie d'après l'époque, jamais centrée sur la réponse.
const ANNEES = [
  ['Prise de la Bastille', 1789], ['Naissance de Napoléon Bonaparte', 1769], ['Bataille de Waterloo', 1815], ['Mort de Louis XIV', 1715], ['Sacre de Napoléon', 1804],
  ['Bataille de Marignan', 1515], ['Colomb atteint l’Amérique', 1492], ['Jeanne d’Arc délivre Orléans', 1429], ['Massacre de la Saint-Barthélemy', 1572], ['Édit de Nantes', 1598],
  ['Indépendance des États-Unis', 1776], ['Grand incendie de Londres', 1666], ['Naissance de Mozart', 1756], ['Mort de Molière', 1673], ['Naissance de Victor Hugo', 1802],
  ['Vol de la première montgolfière habitée', 1783], ['Abolition définitive de l’esclavage par la France', 1848], ['Ouverture du canal de Suez', 1869], ['Inauguration de la tour Eiffel', 1889], ['Naissance de Léonard de Vinci', 1452],
  ['Chute de Constantinople', 1453], ['La Commune de Paris', 1871], ['Première machine à vapeur brevetée par Watt', 1769], ['Exécution de Louis XVI', 1793],
  ['Naufrage du Titanic', 1912], ['Premier Tour de France', 1903], ['Révolution russe', 1917], ['Traité de Versailles', 1919], ['Traversée de l’Atlantique par Lindbergh', 1927], ['Krach de Wall Street', 1929],
  ['Premiers congés payés en France', 1936], ['Débarquement de Normandie', 1944], ['Droit de vote accordé aux Françaises', 1944], ['Naissance de l’ONU', 1945], ['Indépendance de l’Inde', 1947], ['Elizabeth II devient reine', 1952],
  ['Premier satellite, Spoutnik', 1957], ['Gagarine dans l’espace', 1961], ['Construction du mur de Berlin', 1961], ['Assassinat de Kennedy', 1963], ['Premier pas sur la Lune', 1969], ['Loi Veil sur l’avortement', 1975],
  ['Premier TGV entre Paris et Lyon', 1981], ['Abolition de la peine de mort en France', 1981], ['Catastrophe de Tchernobyl', 1986], ['Chute du mur de Berlin', 1989], ['Libération de Nelson Mandela', 1990], ['Fin de l’URSS', 1991],
  ['Ouverture du tunnel sous la Manche', 1994], ['Première Coupe du monde gagnée par les Bleus', 1998], ['Arrivée des pièces et billets en euros', 2002], ['Création de Facebook', 2004], ['Premier iPhone', 2007], ['Incendie de Notre-Dame de Paris', 2019],
  ['Séparation des Églises et de l’État en France', 1905], ['Naissance de la Ve République', 1958], ['Sortie du premier Star Wars', 1977], ['Découverte de la tombe de Toutânkhamon', 1922], ['Première Coupe du monde de football', 1930],
  ['Assassinat de Jules César', -44], ['Destruction de Pompéi', 79], ['Sacre de Charlemagne', 800], ['Fin de l’Empire romain d’Occident', 476], ['Guillaume conquiert l’Angleterre', 1066], ['Victoire de César à Alésia', -52],
  ['Première croisade lancée par Urbain II', 1095], ['La Magna Carta en Angleterre', 1215], ['Hugues Capet devient roi', 987], ['Arrivée de la peste noire en Europe', 1347], ['Bataille de Poitiers de Charles Martel', 732], ['Bataille d’Azincourt', 1415], ['Bataille de Bouvines', 1214],
];
const REGLES_AN = [[1900, 2025], [1400, 1900], [-200, 1500]];
const regleAn = (a) => REGLES_AN[a >= 1900 ? 0 : a >= 1500 || [1492, 1429, 1452, 1453].includes(a) ? 1 : 2];
const anTxt = (a) => (a < 0 ? -a + ' av. J.-C.' : String(a));

// Le tour du monde : [lieu, indice, latitude, longitude]
const MONDE = [
  ['Tokyo', 'capitale', 35.68, 139.69], ['Le Caire', 'capitale', 30.04, 31.24], ['Sydney', 'son opéra au bord de l’eau', -33.87, 151.21], ['Rio de Janeiro', 'son carnaval', -22.91, -43.17],
  ['New York', 'la Grosse Pomme', 40.71, -74.01], ['Moscou', 'la place Rouge', 55.75, 37.62], ['Le Cap', 'au bout d’un continent', -33.92, 18.42], ['Reykjavik', 'capitale volcanique', 64.15, -21.94],
  ['Buenos Aires', 'berceau du tango', -34.6, -58.38], ['Pékin', 'la Cité interdite', 39.9, 116.4], ['Bombay', 'capitale du cinéma indien', 19.08, 72.88], ['Mexico', 'bâtie sur un lac', 19.43, -99.13],
  ['Nairobi', 'capitale', -1.29, 36.82], ['Dakar', 'capitale', 14.72, -17.47], ['Bangkok', 'capitale', 13.76, 100.5], ['San Francisco', 'le Golden Gate', 37.77, -122.42],
  ['Montréal', 'grande ville francophone', 45.5, -73.57], ['La Havane', 'capitale', 23.11, -82.37], ['Lima', 'capitale', -12.05, -77.04], ['Istanbul', 'entre deux continents', 41.01, 28.98],
  ['Téhéran', 'capitale', 35.69, 51.39], ['New Delhi', 'capitale', 28.61, 77.21], ['Singapour', 'ville et pays à la fois', 1.35, 103.82], ['Séoul', 'capitale', 37.57, 126.98],
  ['Vancouver', 'grand port de l’Ouest', 49.28, -123.12], ['Honolulu', 'plage et surf', 21.31, -157.86], ['Alger', 'capitale', 36.75, 3.06], ['Antananarivo', 'capitale', -18.88, 47.51],
  ['Le Machu Picchu', 'cité perdue des Incas', -13.16, -72.55], ['Le Taj Mahal', 'tombeau de marbre blanc', 27.17, 78.04], ['Les pyramides de Gizeh', 'merveille antique', 29.98, 31.13], ['Le Colisée', 'arène antique', 41.89, 12.49],
  ['Pétra', 'cité taillée dans la roche', 30.33, 35.44], ['Angkor', 'temples dans la jungle', 13.41, 103.87], ['Le Grand Canyon', 'gorge géante', 36.1, -112.1], ['Les chutes du Niagara', 'entre deux pays', 43.08, -79.07],
  ['Les chutes Victoria', 'la fumée qui gronde', -17.92, 25.86], ['L’Everest', 'toit du monde', 27.99, 86.93], ['Le Kilimandjaro', 'neige près de l’équateur', -3.07, 37.36], ['Le mont Fuji', 'volcan sacré', 35.36, 138.73],
  ['L’île de Pâques', 'ses statues géantes', -27.12, -109.35], ['Les îles Galápagos', 'les tortues de Darwin', -0.7, -90.6], ['La Réunion', 'département français', -21.12, 55.53], ['Tahiti', 'Polynésie française', -17.65, -149.43],
  ['Tombouctou', 'aux portes du désert', 16.77, -3.01], ['Le lac Baïkal', 'lac le plus profond', 53.5, 108.2], ['Uluru', 'grand rocher rouge', -25.34, 131.04], ['Hollywood', 'usine à films', 34.1, -118.33],
  ['Stonehenge', 'cercle de pierres', 51.18, -1.83], ['Tchernobyl', 'accident nucléaire de 1986', 51.39, 30.1], ['Hiroshima', 'bombe atomique de 1945', 34.39, 132.46], ['Pearl Harbor', 'attaque de 1941', 21.36, -157.95],
  ['Sainte-Hélène', 'dernier exil de Napoléon', -15.97, -5.71], ['Waterloo', 'défaite de Napoléon', 50.68, 4.41], ['Troie', 'cheval de bois', 39.96, 26.24], ['Carthage', 'la ville d’Hannibal', 36.85, 10.32],
  ['Dallas', 'assassinat de Kennedy', 32.78, -96.8], ['Cap Canaveral', 'départ vers la Lune', 28.39, -80.6], ['Le canal de Panama', 'raccourci entre océans', 9.08, -79.68], ['Le canal de Suez', 'raccourci entre deux mers', 30.6, 32.3],
  ['Le détroit de Gibraltar', 'porte de la Méditerranée', 35.97, -5.6], ['Ushuaïa', 'ville du bout du monde', -54.8, -68.3], ['Bali', 'île aux temples', -8.4, 115.19], ['Samarcande', 'étape de la route de la soie', 39.65, 66.96],
  ['Kourou', 'fusées européennes', 5.16, -52.65], ['Las Vegas', 'casinos en plein désert', 36.17, -115.14], ['Dubaï', 'tour la plus haute du monde', 25.2, 55.27], ['Athènes', 'capitale', 37.98, 23.73],
  ['Kinshasa', 'capitale au bord d’un grand fleuve', -4.32, 15.31], ['Wellington', 'capitale', -41.29, 174.78], ['Oulan-Bator', 'capitale', 47.92, 106.92], ['Nuuk', 'capitale du Groenland', 64.18, -51.72],
];

// Les drapeaux : [pays, dessin, trois faux]. v : bandes verticales, h : horizontales, x : croix nordique, puis des formes (voir DRAPEAUX dans l'écran).
const DRAPEAUX = [
  ['L’Italie', 'v:008c45,f4f5f0,cd212a', ['L’Irlande', 'Le Mexique', 'La Hongrie']], ['L’Irlande', 'v:169b62,ffffff,ff883e', ['La Côte d’Ivoire', 'L’Italie', 'L’Inde']],
  ['La Côte d’Ivoire', 'v:ff8200,ffffff,009a44', ['L’Irlande', 'Le Niger', 'L’Italie']], ['La Belgique', 'v:000000,fdda24,ef3340', ['L’Allemagne', 'La Roumanie', 'Le Tchad']],
  ['La Roumanie', 'v:002b7f,fcd116,ce1126', ['La Belgique', 'Le Mali', 'La Colombie']], ['Le Mali', 'v:14b53a,fcd116,ce1126', ['La Guinée', 'Le Sénégal', 'La Roumanie']],
  ['La Guinée', 'v:ce1126,fcd116,009460', ['Le Mali', 'Le Cameroun', 'La Bolivie']], ['Le Pérou', 'v:d91023,ffffff,d91023', ['L’Autriche', 'Le Canada', 'Le Danemark']],
  ['Le Nigeria', 'v:008753,ffffff,008753', ['Le Pakistan', 'L’Arabie saoudite', 'L’Irlande']], ['L’Allemagne', 'h:000000,dd0000,ffce00', ['La Belgique', 'L’Ouganda', 'L’Autriche']],
  ['Les Pays-Bas', 'h:ae1c28,ffffff,21468b', ['La France', 'La Russie', 'La Croatie']], ['La Russie', 'h:ffffff,0039a6,d52b1e', ['Les Pays-Bas', 'La Slovénie', 'La Serbie']],
  ['L’Autriche', 'h:ed2939,ffffff,ed2939', ['Le Pérou', 'La Lettonie', 'La Pologne']], ['La Hongrie', 'h:cd2a3e,ffffff,436f4d', ['La Bulgarie', 'L’Italie', 'L’Iran']],
  ['La Bulgarie', 'h:ffffff,00966e,d62612', ['La Hongrie', 'La Russie', 'La Lituanie']], ['L’Estonie', 'h:0072ce,000000,ffffff', ['La Lettonie', 'La Finlande', 'Le Botswana']],
  ['La Lituanie', 'h:fdb913,006a44,c1272d', ['La Bolivie', 'Le Ghana', 'L’Éthiopie']], ['L’Ukraine', 'h:0057b7,ffd700', ['La Suède', 'Le Kazakhstan', 'La Bosnie']],
  ['La Pologne', 'h:ffffff,dc143c', ['Monaco', 'L’Indonésie', 'L’Autriche']], ['L’Indonésie', 'h:ce1126,ffffff', ['La Pologne', 'Singapour', 'Le Danemark']],
  ['La Colombie', 'h:fcd116*2,003893,ce1126', ['La Roumanie', 'Le Venezuela', 'La Lituanie']], ['Le Gabon', 'h:009e60,fcd116,3a75c4', ['La Colombie', 'Le Rwanda', 'Les Bahamas']],
  ['La Suède', 'x:006aa7,fecc00', ['L’Ukraine', 'La Norvège', 'La Finlande']], ['Le Danemark', 'x:c8102e,ffffff', ['La Suisse', 'La Norvège', 'L’Angleterre']],
  ['La Finlande', 'x:ffffff,003580', ['La Norvège', 'La Suède', 'L’Estonie']], ['La Norvège', 'x:ba0c2f,ffffff,00205b', ['L’Islande', 'Le Danemark', 'Le Royaume-Uni']],
  ['L’Islande', 'x:02529c,ffffff,dc1e35', ['La Norvège', 'La Finlande', 'La Grande-Bretagne']], ['La Suisse', 'croix:da291c,ffffff', ['Le Danemark', 'L’Autriche', 'La Géorgie']],
  ['Le Japon', 'rond:ffffff,bc002d', ['La Corée du Sud', 'La Chine', 'Le Bangladesh']], ['Le Bangladesh', 'rond:006a4e,f42a41', ['Le Japon', 'Le Pakistan', 'Le Maroc']],
  ['La Chine', 'chine:', ['Le Vietnam', 'La Corée du Nord', 'La Turquie']], ['Le Vietnam', 'etoile:da251d,ffff00', ['La Chine', 'Le Maroc', 'La Somalie']],
  ['Le Maroc', 'maroc:', ['La Tunisie', 'Le Vietnam', 'L’Algérie']], ['La Somalie', 'etoile:4189dd,ffffff', ['Le Honduras', 'Israël', 'La Micronésie']],
  ['La Turquie', 'turquie:', ['La Tunisie', 'Le Maroc', 'L’Algérie']], ['Le Pakistan', 'pakistan:', ['L’Algérie', 'La Mauritanie', 'L’Arabie saoudite']],
  ['Le Sénégal', 'v:00853f,fdef42,e31b23;e:00853f', ['Le Mali', 'Le Cameroun', 'Le Ghana']], ['Le Cameroun', 'v:007a5e,ce1126,fcd116;e:fcd116', ['Le Sénégal', 'La Guinée', 'Le Ghana']],
  ['Le Ghana', 'h:ce1126,fcd116,006b3f;e:000000', ['La Bolivie', 'Le Cameroun', 'Le Sénégal']], ['Les États-Unis', 'usa:', ['Le Liberia', 'La Malaisie', 'Porto Rico']],
  ['La Grèce', 'grece:', ['L’Uruguay', 'Israël', 'La Finlande']], ['Cuba', 'cuba:', ['Porto Rico', 'Le Chili', 'Les Philippines']],
  ['Le Chili', 'chili:', ['Le Panama', 'Cuba', 'La Tchéquie']], ['La Tchéquie', 'tcheque:', ['La Pologne', 'La Slovaquie', 'Les Philippines']],
  ['Israël', 'israel:', ['La Grèce', 'L’Argentine', 'Chypre']], ['La Thaïlande', 'h:a51931,f4f5f8,2d2a4a*2,f4f5f8,a51931', ['Le Costa Rica', 'La Corée du Nord', 'Le Laos']],
];

// Qui suis-je : [réponse, trois faux, quatre indices du plus vague au plus clair]
const MYSTERES = [
  ['Napoléon Bonaparte', ['Louis XIV', 'Jules César', 'Charles de Gaulle'], ['Je suis né sur une île.', 'J’ai fini ma vie sur une autre île.', 'J’ai perdu en Russie, à cause de l’hiver.', 'Je suis devenu empereur en 1804.']],
  ['Cléopâtre', ['Néfertiti', 'Catherine de Médicis', 'Jeanne d’Arc'], ['J’ai régné très jeune.', 'J’ai vécu à Alexandrie.', 'Jules César est tombé sous mon charme.', 'Je suis la dernière reine d’Égypte.']],
  ['Marie Curie', ['Louise Michel', 'Ada Lovelace', 'Simone Veil'], ['Je suis née à l’étranger, mais je repose au Panthéon.', 'J’ai travaillé avec mon mari.', 'J’ai reçu deux prix Nobel.', 'J’ai découvert le radium.']],
  ['Christophe Colomb', ['Magellan', 'Marco Polo', 'Vasco de Gama'], ['Je me suis trompé d’adresse.', 'Je suis sans doute né à Gênes.', 'La reine d’Espagne a payé mes trois bateaux.', 'J’ai atteint l’Amérique en 1492.']],
  ['Jeanne d’Arc', ['Aliénor d’Aquitaine', 'Marie-Antoinette', 'Sainte Geneviève'], ['Je suis morte à 19 ans environ.', 'Je viens de Lorraine.', 'J’entendais des voix.', 'J’ai délivré Orléans.']],
  ['Louis XIV', ['Louis XVI', 'François Ier', 'Henri IV'], ['Je suis devenu roi à 4 ans.', 'J’adorais danser.', 'J’ai régné 72 ans.', 'On m’appelle le Roi-Soleil.']],
  ['Léonard de Vinci', ['Michel-Ange', 'Galilée', 'Raphaël'], ['J’écrivais à l’envers.', 'J’ai dessiné des machines volantes.', 'Je suis mort à Amboise.', 'J’ai peint La Joconde.']],
  ['Charles de Gaulle', ['Georges Clemenceau', 'François Mitterrand', 'Le maréchal Foch'], ['J’étais très grand.', 'J’ai été prisonnier en 1916.', 'J’ai parlé à la radio depuis Londres.', 'J’ai fondé la Ve République.']],
  ['Gandhi', ['Nelson Mandela', 'Le dalaï-lama', 'Martin Luther King'], ['J’ai été avocat en Afrique du Sud.', 'J’ai marché des centaines de kilomètres pour du sel.', 'J’ai gagné sans violence.', 'J’ai mené l’Inde à l’indépendance.']],
  ['Nelson Mandela', ['Gandhi', 'Barack Obama', 'Desmond Tutu'], ['J’ai boxé dans ma jeunesse.', 'J’ai passé 27 ans en prison.', 'J’ai reçu le Nobel de la paix en 1993.', 'J’ai été le premier président noir d’Afrique du Sud.']],
  ['Mozart', ['Beethoven', 'Bach', 'Chopin'], ['J’ai voyagé dans toute l’Europe enfant.', 'Je suis né à Salzbourg.', 'Mon Requiem est resté inachevé.', 'J’ai composé La Flûte enchantée.']],
  ['Beethoven', ['Mozart', 'Vivaldi', 'Wagner'], ['Je suis né à Bonn.', 'J’ai composé une Lettre à Élise.', 'Je suis devenu sourd.', 'Mon Ode à la joie est l’hymne de l’Europe.']],
  ['Van Gogh', ['Monet', 'Picasso', 'Rembrandt'], ['Je n’ai presque rien vendu de mon vivant.', 'J’écrivais à mon frère Théo.', 'J’ai peint des tournesols.', 'Je me suis coupé l’oreille.']],
  ['Victor Hugo', ['Molière', 'Émile Zola', 'Jules Verne'], ['J’ai vécu en exil à Guernesey.', 'Deux millions de personnes ont suivi mon enterrement.', 'J’ai créé un bossu célèbre.', 'J’ai écrit Les Misérables.']],
  ['Molière', ['Racine', 'La Fontaine', 'Voltaire'], ['Mon vrai nom est Poquelin.', 'J’ai joué devant Louis XIV.', 'J’ai eu un malaise en pleine représentation.', 'J’ai écrit Le Malade imaginaire.']],
  ['Jules Verne', ['Alexandre Dumas', 'Victor Hugo', 'Antoine de Saint-Exupéry'], ['Je suis né à Nantes.', 'J’ai imaginé un voyage vers la Lune.', 'Le capitaine Nemo, c’est moi.', 'J’ai écrit Le Tour du monde en quatre-vingts jours.']],
  ['Albert Einstein', ['Isaac Newton', 'Stephen Hawking', 'Nikola Tesla'], ['J’ai travaillé au bureau des brevets.', 'On m’a proposé de devenir président d’Israël.', 'Je tire la langue sur une photo.', 'E = mc², c’est moi.']],
  ['L’Égypte', ['Le Maroc', 'La Grèce', 'L’Irak'], ['Je suis sur deux continents.', 'Presque tous mes habitants vivent près d’un fleuve.', 'Un canal me traverse.', 'J’ai des pyramides et un Sphinx.']],
  ['Le Japon', ['La Corée du Sud', 'La Chine', 'Les Philippines'], ['Je tremble souvent.', 'Je suis fait de milliers d’îles.', 'Mes trains sont très à l’heure.', 'Mon plus haut sommet est le mont Fuji.']],
  ['L’Australie', ['La Nouvelle-Zélande', 'L’Afrique du Sud', 'L’Argentine'], ['Mon centre est presque vide.', 'J’ai une barrière que l’on voit du ciel.', 'Noël tombe chez moi en été.', 'On y croise des kangourous.']],
  ['Le Brésil', ['Le Portugal', 'L’Argentine', 'Le Mexique'], ['Je touche presque tous les pays de mon continent.', 'Ma capitale a été bâtie en quelques années.', 'On y parle portugais.', 'J’ai gagné cinq Coupes du monde de football.']],
  ['Le Canada', ['La Russie', 'Les États-Unis', 'La Norvège'], ['J’ai plus de lacs que tout le monde.', 'J’ai deux langues officielles.', 'Je suis le deuxième plus grand pays.', 'J’ai une feuille d’érable sur mon drapeau.']],
  ['L’Islande', ['L’Irlande', 'La Norvège', 'Le Groenland'], ['On s’y baigne dehors en hiver.', 'Je n’ai pas d’armée.', 'Mes volcans clouent parfois les avions au sol.', 'Ma capitale est Reykjavik.']],
  ['Venise', ['Amsterdam', 'Bruges', 'Naples'], ['Je m’enfonce peu à peu.', 'Je suis bâtie sur plus de cent îles.', 'Mon carnaval est masqué.', 'On s’y promène en gondole.']],
  ['La tour Eiffel', ['La statue de la Liberté', 'Big Ben', 'La tour de Pise'], ['On voulait me démonter après vingt ans.', 'Je grandis un peu en été.', 'On me repeint régulièrement.', 'Je suis née pour l’Exposition de 1889.']],
  ['La statue de la Liberté', ['La tour Eiffel', 'Le Christ de Rio', 'La Joconde'], ['Je suis en cuivre, et je suis devenue verte.', 'J’ai voyagé en caisses, par bateau.', 'Je suis un cadeau de la France.', 'J’accueille les visiteurs de New York.']],
  ['La Grande Muraille', ['Le mur d’Hadrien', 'La Cité interdite', 'Le Colisée'], ['On raconte sur moi une bêtise au sujet de la Lune.', 'J’ai été bâtie sur plusieurs siècles.', 'Je devais arrêter les cavaliers du Nord.', 'Je suis en Chine.']],
  ['Le Colisée', ['Le Parthénon', 'Le pont du Gard', 'Le Panthéon'], ['On m’a volé beaucoup de pierres.', 'J’avais environ 50 000 places.', 'On y voyait des gladiateurs.', 'Je suis à Rome.']],
  ['La pieuvre', ['La méduse', 'L’hippocampe', 'L’étoile de mer'], ['J’ai trois cœurs.', 'Mon sang est bleu.', 'Je change de couleur en un clin d’œil.', 'J’ai huit bras.']],
  ['L’ornithorynque', ['Le castor', 'La loutre', 'L’échidné'], ['Les savants ont cru à une farce.', 'Je vis en Australie.', 'Je ponds des œufs et j’allaite.', 'J’ai un bec de canard.']],
  ['La girafe', ['L’autruche', 'Le chameau', 'Le zèbre'], ['Je dors très peu.', 'J’ai sept vertèbres dans le cou, comme toi.', 'Ma langue est presque noire.', 'Je suis le plus grand animal terrestre.']],
  ['Le Soleil', ['La Lune', 'Vénus', 'L’étoile Polaire'], ['J’ai plus de quatre milliards d’années.', 'Ma lumière met huit minutes à venir.', 'Les Égyptiens m’adoraient.', 'La Terre tourne autour de moi.']],
  ['Le café', ['Le chocolat', 'Le thé', 'Le coca'], ['Une légende dit que des chèvres m’ont découvert.', 'Je viens d’Éthiopie.', 'Le Brésil m’exporte plus que tout autre pays.', 'On me boit serré ou allongé.']],
  ['Le chocolat', ['Le café', 'La vanille', 'Le caramel'], ['Mes graines ont servi de monnaie.', 'Les Aztèques me buvaient amer.', 'Je suis toxique pour les chiens.', 'On m’offre à Pâques.']],
  ['La pomme de terre', ['La tomate', 'Le maïs', 'La carotte'], ['Je viens des Andes.', 'Parmentier m’a rendue célèbre en France.', 'Ma maladie a affamé l’Irlande.', 'On me mange en frites.']],
  ['Sherlock Holmes', ['Hercule Poirot', 'Arsène Lupin', 'Le commissaire Maigret'], ['Je joue du violon.', 'Mon ami est médecin.', 'J’habite Baker Street.', 'Mon auteur est Conan Doyle.']],
];

// Le Conseil de classe : une question plus dure, l'équipe en débat et répond ensemble.
const CONSEIL = [
  ['Laquelle de ces villes est la plus à l’ouest ?', ['Lisbonne', 'Dublin', 'Madrid', 'Bordeaux']], ['Lequel de ces pays compte le plus d’habitants ?', ['L’Éthiopie', 'L’Allemagne', 'La Turquie', 'La Thaïlande']],
  ['Lequel de ces événements est le plus ancien ?', ['La bataille de Marathon', 'La mort de Socrate', 'La fondation d’Alexandrie', 'La bataille d’Alésia']], ['Lequel de ces personnages est mort le plus jeune ?', ['Mozart', 'Napoléon', 'Molière', 'Louis XVI']],
  ['Lequel de ces monuments est le plus récent ?', ['Le Christ de Rio', 'La tour Eiffel', 'Big Ben', 'Le Sacré-Cœur']], ['Laquelle de ces planètes a la journée la plus courte ?', ['Jupiter', 'La Terre', 'Mars', 'Vénus']],
  ['Lequel de ces pays a le plus de voisins terrestres ?', ['La Chine', 'Le Brésil', 'La France', 'L’Inde']], ['Quelle distance sépare environ Paris de New York ?', ['5 800 km', '3 200 km', '8 900 km', '12 000 km']],
  ['Quel est l’os le plus long du corps humain ?', ['Le fémur', 'Le tibia', 'L’humérus', 'Le radius']], ['Quel roi a régné juste après Louis XIV ?', ['Louis XV', 'Louis XVI', 'Henri IV', 'Louis XVIII']],
  ['Quel pays a offert un obélisque à Paris ?', ['L’Égypte', 'La Grèce', 'L’Italie', 'La Turquie']], ['Laquelle de ces capitales est la plus haute ?', ['Quito', 'Mexico', 'Madrid', 'Katmandou']],
  ['Quel gaz est le plus présent dans l’air ?', ['L’azote', 'L’oxygène', 'Le gaz carbonique', 'L’argon']], ['Quel pays a gagné la première Coupe du monde de football ?', ['L’Uruguay', 'Le Brésil', 'L’Italie', 'L’Argentine']],
  ['Dans quel ordre ces présidents se sont-ils suivis ?', ['Pompidou, Giscard, Mitterrand', 'Giscard, Pompidou, Mitterrand', 'Pompidou, Mitterrand, Giscard', 'Mitterrand, Giscard, Pompidou']],
  ['Quel est le plus petit de ces pays ?', ['Monaco', 'Saint-Marin', 'Le Liechtenstein', 'Andorre']], ['Quel élément a pour symbole Fe ?', ['Le fer', 'Le fluor', 'Le francium', 'Le phosphore']],
  ['Quelle ville a été la capitale du Brésil avant Brasília ?', ['Rio de Janeiro', 'São Paulo', 'Recife', 'Manaus']], ['Quel traité de 1992 a créé l’Union européenne ?', ['Maastricht', 'Rome', 'Lisbonne', 'Schengen']],
  ['Quel animal a la plus forte pression du sang ?', ['La girafe', 'L’éléphant', 'Le cheval', 'Le lion']], ['Quel est le deuxième plus haut sommet du monde ?', ['Le K2', 'Le Kangchenjunga', 'L’Annapurna', 'Le Lhotse']],
  ['Quelle dynastie Hugues Capet a-t-il fondée ?', ['Les Capétiens', 'Les Mérovingiens', 'Les Carolingiens', 'Les Bourbons']], ['Quel océan borde la côte est de l’Afrique ?', ['L’océan Indien', 'L’Atlantique', 'Le Pacifique', 'L’océan Austral']],
  ['Quel pays n’a jamais organisé la Coupe du monde de football masculine, avant 2026 ?', ['Le Portugal', 'La Suède', 'Le Chili', 'La Suisse']], ['En quelle langue Shakespeare écrivait-il ?', ['En anglais', 'En latin', 'En gaélique', 'En français']],
  ['Quel est le plus grand désert chaud du monde ?', ['Le Sahara', 'Le Gobi', 'Le Kalahari', 'Le désert d’Arabie']], ['Quel savant a fui l’Allemagne nazie en 1933 ?', ['Albert Einstein', 'Isaac Newton', 'Louis Pasteur', 'Galilée']],
  ['Combien de pays l’équateur traverse-t-il à peu près ?', ['13', '4', '25', '40']], ['Quelle guerre a duré de 1337 à 1453 ?', ['La guerre de Cent Ans', 'La guerre de Trente Ans', 'La guerre des Deux-Roses', 'La guerre de Sept Ans']],
  ['Quel peintre a réalisé Guernica ?', ['Picasso', 'Dalí', 'Miró', 'Goya']], ['Quelle ville a accueilli les Jeux d’été de 1992 ?', ['Barcelone', 'Séoul', 'Atlanta', 'Athènes']],
  ['Quel est le plus peuplé de ces pays d’Afrique ?', ['Le Nigeria', 'L’Égypte', 'L’Afrique du Sud', 'Le Maroc']], ['Quelle reine d’Angleterre était surnommée la Reine vierge ?', ['Elizabeth Ire', 'Victoria', 'Marie Stuart', 'Anne Boleyn']],
];

FRISES.push(
  ['La Révolution et l’Empire', ANC, [['Serment du Jeu de paume', 1789, '1789'], ['Exécution de Louis XVI', 1793, '1793'], ['Coup d’État de Bonaparte', 1799, '1799'], ['Waterloo', 1815, '1815']]],
  ['La Seconde Guerre mondiale', ANC, [['Invasion de la Pologne', 1939, '1939'], ['Attaque de Pearl Harbor', 1941, '1941'], ['Débarquement de Normandie', 1944, '1944'], ['Bombe sur Hiroshima', 1945, '1945']]],
  ['Les présidents', ANC, [['Charles de Gaulle', 1959, 'dès 1959'], ['Georges Pompidou', 1969, 'dès 1969'], ['Valéry Giscard d’Estaing', 1974, 'dès 1974'], ['François Mitterrand', 1981, 'dès 1981']]],
  ['L’Antiquité', ANC, [['Bataille de Marathon', -490, '490 av. J.-C.'], ['Conquêtes d’Alexandre le Grand', -334, 'dès 334 av. J.-C.'], ['Assassinat de Jules César', -44, '44 av. J.-C.'], ['Destruction de Pompéi', 79, '79']]],
  ['Le Moyen Âge', ANC, [['Sacre de Charlemagne', 800, '800'], ['Bataille d’Hastings', 1066, '1066'], ['Bataille de Bouvines', 1214, '1214'], ['Mort de Jeanne d’Arc', 1431, '1431']]],
  ['La guerre froide', ANC, [['Mur de Berlin construit', 1961, '1961'], ['Premier pas sur la Lune', 1969, '1969'], ['Tchernobyl', 1986, '1986'], ['Fin de l’URSS', 1991, '1991']]],
  ['Les grands navigateurs', ANC, [['Marco Polo part pour la Chine', 1271, '1271'], ['Vasco de Gama en Inde', 1498, '1498'], ['Départ de Magellan', 1519, '1519'], ['Premier voyage de James Cook', 1768, '1768']]],
  ['Les pays par surface', 'du plus petit au plus grand', [['La Belgique', 30.7, '30 700 km²'], ['La France métropolitaine', 552, 'environ 550 000 km²'], ['L’Inde', 3287, '3,3 millions de km²'], ['La Russie', 17098, '17,1 millions de km²']]],
  ['Les pays par population', 'du moins peuplé au plus peuplé', [['L’Islande', 0.4, 'environ 0,4 million'], ['La Suisse', 9, 'environ 9 millions'], ['La France', 68, 'environ 68 millions'], ['Les États-Unis', 340, 'environ 340 millions']]],
  ['Cap au sud', 'de la plus au nord à la plus au sud', [['Oslo', -59.9, '60° nord'], ['Rome', -41.9, '42° nord'], ['Nairobi', 1.3, '1° sud'], ['Le Cap', 33.9, '34° sud']]],
  ['Cap à l’est', 'de la plus à l’ouest à la plus à l’est', [['Los Angeles', -118, '118° ouest'], ['Paris', 2, '2° est'], ['New Delhi', 77, '77° est'], ['Tokyo', 140, '140° est']]],
  ['Les écrans', ANC, [['Premiers Jeux olympiques télévisés', 1936, '1936'], ['Télé en couleurs en France', 1967, '1967'], ['Premier iPhone', 2007, '2007'], ['Lancement de TikTok hors de Chine', 2017, '2017']]],
  ['Jeux vidéo', ANC, [['Pong', 1972, '1972'], ['Pac-Man', 1980, '1980'], ['Tetris', 1984, '1984'], ['Minecraft', 2011, '2011']]],
  ['Le cinéma', ANC, [['Blanche-Neige de Disney', 1937, '1937'], ['Les Dents de la mer', 1975, '1975'], ['Titanic', 1997, '1997'], ['Avatar', 2009, '2009']]],
  ['Les monuments de Paris', ANC, [['Notre-Dame', 1163, 'dès 1163'], ['Arc de triomphe', 1836, '1836'], ['Tour Eiffel', 1889, '1889'], ['Pyramide du Louvre', 1989, '1989']]],
  ['Les écrivains', 'du premier né au dernier né', [['Molière', 1622, '1622'], ['Voltaire', 1694, '1694'], ['Victor Hugo', 1802, '1802'], ['Marcel Proust', 1871, '1871']]],
  ['Les villes par population', 'de la moins peuplée à la plus peuplée', [['Bordeaux', 0.26, 'environ 260 000'], ['Marseille', 0.88, 'environ 880 000'], ['Paris', 2.1, 'environ 2,1 millions'], ['Londres', 8.9, 'environ 9 millions']]],
);
LIEUX.push(
  ['Verdun', 'bataille de 1916', 49.16, 5.38], ['Alésia', 'défaite de Vercingétorix', 47.54, 4.5], ['Omaha Beach', 'débarquement de 1944', 49.37, -0.88], ['Domrémy', 'village de Jeanne d’Arc', 48.44, 5.67],
  ['Versailles', 'château du Roi-Soleil', 48.8, 2.12], ['Lascaux', 'grotte peinte', 45.05, 1.17], ['Le pont du Gard', 'aqueduc romain', 43.95, 4.54], ['Le puy de Dôme', 'volcan endormi', 45.77, 2.96],
  ['Chambord', 'château de François Ier', 47.62, 1.52], ['Carnac', 'ses alignements de menhirs', 47.59, -3.08], ['Le viaduc de Millau', 'pont géant', 44.08, 3.02], ['Azincourt', 'défaite de 1415', 50.46, 2.13],
  ['La pointe du Raz', 'bout du monde breton', 48.04, -4.73], ['Oradour-sur-Glane', 'village martyr de 1944', 45.93, 1.03], ['Cannes', 'festival de cinéma', 43.55, 7.02], ['Le Mans', 'course de 24 heures', 48.0, 0.2],
  ['Roquefort', 'fromage bleu', 43.98, 2.99], ['Cognac', 'eau-de-vie célèbre', 45.7, -0.33], ['Colmar', 'petite Venise d’Alsace', 48.08, 7.36], ['Étretat', 'falaises blanches', 49.71, 0.2],
);
ESTIM.push(
  ['Combien d’habitants compte la Terre, en milliards, environ ?', 8.2, 'milliards'], ['Longueur du Nil, environ ?', 6650, 'km'], ['Distance à vol d’oiseau entre Paris et Tokyo, environ ?', 9700, 'km'],
  ['Combien d’années a régné Louis XIV ?', 72, 'ans'], ['Combien de pays compte l’Afrique, selon l’ONU ?', 54, 'pays'], ['Combien d’années a duré le mur de Berlin ?', 28, 'ans'],
  ['Hauteur du Burj Khalifa, plus haute tour du monde ?', 828, 'm'], ['À quel âge Napoléon a-t-il été sacré empereur ?', 35, 'ans'], ['Superficie de la France métropolitaine, environ ?', 552000, 'km²'],
  ['Combien de marches jusqu’au sommet de la tour Eiffel ?', 1665, 'marches'], ['Combien d’années Nelson Mandela a-t-il passées en prison ?', 27, 'ans'], ['Longueur de la frontière entre le Canada et les États-Unis ?', 8891, 'km'],
);
// ---------- D'où vient ce mot ? [mot, langue, trois autres langues, d'où il vient] ----------
// La réponse est la langue d'origine du mot ; une langue par laquelle il est seulement passé n'est jamais proposée comme piège.
const ORIGINES = [
  ['chocolat', 'Le nahuatl, langue des Aztèques', ['Le quechua, langue des Incas', 'Le swahili', 'Le malais'], 'du nahuatl « xocolatl », une boisson au cacao'],
  ['tomate', 'Le nahuatl, langue des Aztèques', ['L’italien', 'L’arabe', 'Le quechua, langue des Incas'], 'du nahuatl « tomatl »'],
  ['avocat (le fruit)', 'Le nahuatl, langue des Aztèques', ['Le latin', 'Le portugais', 'Le malais'], 'du nahuatl « ahuacatl »'],
  ['algèbre', 'L’arabe', ['Le grec', 'Le persan', 'L’hébreu'], 'de l’arabe « al-jabr », la remise en place'],
  ['magasin', 'L’arabe', ['L’anglais', 'Le néerlandais', 'Le russe'], 'de l’arabe « makhzan », l’entrepôt'],
  ['zéro', 'L’arabe', ['Le grec', 'L’hébreu', 'Le turc'], 'de l’arabe « sifr », le vide, qui a aussi donné « chiffre »'],
  ['hasard', 'L’arabe', ['L’allemand', 'Le russe', 'Le breton'], 'de l’arabe « az-zahr », le dé à jouer'],
  ['toubib', 'L’arabe', ['Le romani', 'Le vietnamien', 'Le hongrois'], 'de l’arabe « tabib », le médecin'],
  ['amiral', 'L’arabe', ['Le néerlandais', 'Le danois', 'Le grec'], 'de l’arabe « amir », le chef'],
  ['matelas', 'L’arabe', ['Le suédois', 'Le néerlandais', 'Le breton'], 'de l’arabe « matrah », ce qu’on jette au sol'],
  ['coton', 'L’arabe', ['L’anglais', 'Le hindi', 'Le malais'], 'de l’arabe « qutn »'],
  ['alcool', 'L’arabe', ['Le grec', 'Le persan', 'Le gaulois'], 'de l’arabe « al-kuhl », une poudre très fine'],
  ['café', 'L’arabe', ['Le hindi', 'Le quechua, langue des Incas', 'Le swahili'], 'de l’arabe « qahwa »'],
  ['jupe', 'L’arabe', ['Le gaélique', 'Le japonais', 'Le grec'], 'de l’arabe « jubba », un long vêtement'],
  ['cafard', 'L’arabe', ['L’espagnol', 'L’occitan', 'Le romani'], 'de l’arabe « kafir », l’infidèle, le faux dévot'],
  ['yaourt', 'Le turc', ['L’arabe', 'Le russe', 'Le hongrois'], 'du turc « yoğurt », le lait épaissi'],
  ['kiosque', 'Le turc', ['Le chinois', 'L’allemand', 'Le suédois'], 'du turc « köşk », un pavillon de jardin'],
  ['tulipe', 'Le turc', ['Le danois', 'Le hongrois', 'Le japonais'], 'du turc « tülbend », le turban, pour la forme de la fleur'],
  ['caviar', 'Le turc', ['Le russe', 'Le grec', 'Le géorgien'], 'du turc « havyar »'],
  ['cravache', 'Le turc', ['L’espagnol', 'Le hongrois', 'Le mongol'], 'du turc « kırbaç », le fouet'],
  ['bazar', 'Le persan', ['L’espagnol', 'Le russe', 'Le chinois'], 'du persan « bazar », le marché'],
  ['échecs', 'Le persan', ['Le russe', 'L’allemand', 'Le chinois'], 'du persan « shah », le roi'],
  ['paradis', 'Le persan', ['L’hébreu', 'L’arabe', 'L’égyptien ancien'], 'du vieux persan : un jardin clos'],
  ['pyjama', 'Le hindi', ['Le japonais', 'Le finnois', 'Le portugais'], 'du hindi : un vêtement de jambes'],
  ['shampoing', 'Le hindi', ['Le turc', 'Le coréen', 'Le suédois'], 'du hindi « champo », masser'],
  ['jungle', 'Le hindi', ['Le swahili', 'Le tupi, langue du Brésil', 'Le malais'], 'du hindi « jangal »'],
  ['bungalow', 'Le hindi', ['L’afrikaans', 'Le tahitien', 'Le malais'], 'du hindi « bangla », la maison du Bengale'],
  ['kaki (la couleur)', 'Le hindi', ['Le japonais', 'L’afrikaans', 'L’arabe'], 'du hindi « khaki », couleur de poussière'],
  ['kayak', 'L’inuit', ['Le finnois', 'Le russe', 'Le japonais'], 'de l’inuit « qajaq »'],
  ['anorak', 'L’inuit', ['Le norvégien', 'Le russe', 'Le suédois'], 'de l’inuit du Groenland « annoraaq »'],
  ['ski', 'Le norvégien', ['L’allemand', 'Le russe', 'Le finnois'], 'du norvégien « ski », le bois fendu'],
  ['slalom', 'Le norvégien', ['L’italien', 'Le tchèque', 'L’allemand'], 'du norvégien « slalåm », la piste en pente'],
  ['sauna', 'Le finnois', ['Le suédois', 'Le russe', 'Le turc'], 'du finnois « sauna », sans aucun changement'],
  ['robot', 'Le tchèque', ['L’anglais', 'Le japonais', 'L’allemand'], 'du tchèque « robota », la corvée, dans une pièce de 1920'],
  ['mammouth', 'Le russe', ['L’inuit', 'Le mongol', 'Le latin'], 'du russe « mamont »'],
  ['steppe', 'Le russe', ['Le mongol', 'Le turc', 'Le hongrois'], 'du russe « step »'],
  ['cravate', 'Le croate', ['L’italien', 'Le gaélique', 'Le turc'], 'de « Croate » : des cavaliers en portaient sous Louis XIII'],
  ['hussard', 'Le hongrois', ['Le russe', 'Le turc', 'Le suédois'], 'du hongrois « huszár »'],
  ['goulasch', 'Le hongrois', ['Le polonais', 'Le roumain', 'L’allemand'], 'du hongrois « gulyás », le gardien de bœufs'],
  ['vampire', 'Le serbe', ['Le roumain', 'Le latin', 'Le gaélique'], 'du serbe « vampir »'],
  ['boulevard', 'Le néerlandais', ['L’italien', 'Le latin', 'Le russe'], 'du néerlandais « bolwerk », le rempart'],
  ['mannequin', 'Le néerlandais', ['L’italien', 'L’anglais', 'Le turc'], 'du néerlandais « manneken », le petit homme'],
  ['vacarme', 'Le néerlandais', ['Le breton', 'L’arabe', 'L’espagnol'], 'du vieux néerlandais « wacharme », hélas !'],
  ['bouquin', 'Le néerlandais', ['L’occitan', 'Le latin', 'Le romani'], 'du vieux néerlandais : le petit livre'],
  ['matelot', 'Le néerlandais', ['Le portugais', 'Le breton', 'L’arabe'], 'du néerlandais « mattenoot », le compagnon de couchette'],
  ['kermesse', 'Le néerlandais', ['L’espagnol', 'Le breton', 'Le turc'], 'du néerlandais « kerkmisse », la messe d’église'],
  ['boomerang', 'Une langue aborigène d’Australie', ['Le maori', 'Le zoulou', 'L’hawaïen'], 'd’une langue aborigène de la région de Sydney'],
  ['kangourou', 'Une langue aborigène d’Australie', ['Le maori', 'Le malais', 'Le zoulou'], 'd’une langue aborigène : « gangurru »'],
  ['tatouage', 'Le tahitien', ['Le japonais', 'Le swahili', 'L’arabe'], 'du tahitien « tatau », rapporté par le capitaine Cook'],
  ['paréo', 'Le tahitien', ['Le créole', 'Le hindi', 'L’espagnol'], 'du tahitien « pareu »'],
  ['tabou', 'Le polynésien', ['Le zoulou', 'L’arabe', 'L’inuit'], 'du polynésien « tapu », sacré et interdit'],
  ['orang-outan', 'Le malais', ['Le swahili', 'Le vietnamien', 'Le tupi, langue du Brésil'], 'du malais : l’homme de la forêt'],
  ['ketchup', 'Le chinois', ['L’espagnol', 'Le hindi', 'Le nahuatl, langue des Aztèques'], 'du chinois du Sud : une sauce de poisson'],
  ['thé', 'Le chinois', ['Le hindi', 'Le japonais', 'L’arabe'], 'du chinois du Sud « tê »'],
  ['tsunami', 'Le japonais', ['Le chinois', 'Le malais', 'Le coréen'], 'du japonais : la vague du port'],
  ['bonze', 'Le japonais', ['Le tibétain', 'Le hindi', 'Le thaï'], 'du japonais « bozu », le moine'],
  ['safari', 'Le swahili', ['Le zoulou', 'L’afrikaans', 'Le hindi'], 'du swahili « safari », le voyage'],
  ['chimpanzé', 'Une langue bantoue du Congo', ['Le malais', 'Le portugais', 'L’amharique'], 'd’une langue bantoue de la région du Congo'],
  ['zombie', 'Le créole haïtien', ['Le nahuatl, langue des Aztèques', 'L’espagnol', 'Le latin'], 'du créole haïtien « zonbi », le revenant'],
  ['ouragan', 'Le taïno, langue des Caraïbes', ['Le quechua, langue des Incas', 'L’arabe', 'Le malais'], 'du taïno « hurakan », la tempête'],
  ['hamac', 'Le taïno, langue des Caraïbes', ['Le néerlandais', 'Le malais', 'Le breton'], 'du taïno « hamaca »'],
  ['barbecue', 'Le taïno, langue des Caraïbes', ['Le français', 'Le portugais', 'Le basque'], 'du taïno « barbacoa ». « De la barbe à la queue » est une légende'],
  ['patate', 'Le taïno, langue des Caraïbes', ['L’italien', 'L’allemand', 'Le quechua, langue des Incas'], 'du taïno « batata », la patate douce'],
  ['condor', 'Le quechua, langue des Incas', ['Le nahuatl, langue des Aztèques', 'Le basque', 'Le guarani'], 'du quechua « kuntur »'],
  ['lama (l’animal)', 'Le quechua, langue des Incas', ['Le tibétain', 'L’arabe', 'Le guarani'], 'du quechua « llama ». Le moine, lui, est tibétain'],
  ['ananas', 'Le tupi, langue du Brésil', ['Le malais', 'Le hindi', 'Le swahili'], 'du tupi « nanas », le parfum délicieux'],
  ['jaguar', 'Le tupi, langue du Brésil', ['Le nahuatl, langue des Aztèques', 'Le quechua, langue des Incas', 'Le maya'], 'du tupi « jaguara », le fauve'],
  ['alouette', 'Le gaulois', ['Le grec', 'L’arabe', 'Le francique, langue des Francs'], 'du gaulois « alauda »'],
  ['chemin', 'Le gaulois', ['Le francique, langue des Francs', 'Le grec', 'Le basque'], 'du gaulois « cammino »'],
  ['mouton', 'Le gaulois', ['Le francique, langue des Francs', 'Le grec', 'Le basque'], 'du gaulois « multo »'],
  ['guerre', 'Le francique, langue des Francs', ['Le latin', 'Le grec', 'Le gaulois'], 'du francique « werra ». En latin, c’est « bellum »'],
  ['blanc', 'Le francique, langue des Francs', ['Le latin', 'Le grec', 'Le gaulois'], 'du francique « blank ». En latin, c’est « albus »'],
  ['redingote', 'L’anglais', ['Le russe', 'Le polonais', 'L’italien'], 'de l’anglais « riding-coat », le manteau de cavalier'],
  ['paquebot', 'L’anglais', ['Le néerlandais', 'L’allemand', 'Le danois'], 'de l’anglais « packet-boat », le bateau du courrier'],
  ['choucroute', 'L’alsacien', ['Le flamand', 'Le polonais', 'Le breton'], 'de l’alsacien « sürkrüt », l’herbe aigre'],
  ['vasistas', 'L’allemand', ['Le russe', 'Le hongrois', 'Le finnois'], 'de l’allemand « Was ist das ? », qu’est-ce que c’est ?'],
  ['trinquer', 'L’allemand', ['L’italien', 'Le russe', 'Le breton'], 'de l’allemand « trinken », boire'],
  ['bijou', 'Le breton', ['L’arabe', 'L’italien', 'Le portugais'], 'du breton « bizou », l’anneau pour le doigt'],
  ['goéland', 'Le breton', ['Le norvégien', 'L’islandais', 'L’anglais'], 'du breton « gwelan »'],
  ['whisky', 'Le gaélique', ['Le gallois', 'L’ancien norrois, langue des Vikings', 'Le néerlandais'], 'du gaélique : l’eau-de-vie'],
  ['clan', 'Le gaélique', ['Le zoulou', 'Le mongol', 'Le francique, langue des Francs'], 'du gaélique « clann », les enfants'],
  ['slogan', 'Le gaélique', ['Le latin', 'L’allemand', 'Le suédois'], 'du gaélique : le cri de guerre du clan'],
  ['geyser', 'L’islandais', ['Le finnois', 'Le maori', 'Le norvégien'], 'de Geysir, une source jaillissante d’Islande'],
  ['édredon', 'L’islandais', ['Le turc', 'Le persan', 'Le russe'], 'de l’islandais : le duvet d’eider'],
  ['homard', 'L’ancien norrois, langue des Vikings', ['Le breton', 'Le basque', 'L’anglais'], 'de l’ancien norrois « humarr »'],
  ['vague (de la mer)', 'L’ancien norrois, langue des Vikings', ['Le latin', 'Le breton', 'Le grec'], 'de l’ancien norrois « vágr », la mer'],
  ['banque', 'L’italien', ['Le latin', 'Le néerlandais', 'L’hébreu'], 'de l’italien « banca », le banc du changeur'],
  ['carnaval', 'L’italien', ['Le portugais', 'L’espagnol', 'Le créole'], 'de l’italien « carnevale », ôter la viande'],
  ['vanille', 'L’espagnol', ['Le malgache', 'Le nahuatl, langue des Aztèques', 'Le hindi'], 'de l’espagnol « vainilla », la petite gousse'],
  ['moustique', 'L’espagnol', ['L’italien', 'Le créole', 'L’arabe'], 'de l’espagnol « mosquito », la petite mouche'],
  ['cobra', 'Le portugais', ['Le hindi', 'L’arabe', 'Le malais'], 'du portugais « cobra », la couleuvre'],
  ['fétiche', 'Le portugais', ['Le wolof', 'Le latin', 'Le swahili'], 'du portugais « feitiço », le sortilège'],
  ['marmelade', 'Le portugais', ['L’anglais', 'L’italien', 'Le gaélique'], 'du portugais « marmelo », le coing'],
  ['hippopotame', 'Le grec', ['L’égyptien ancien', 'Le swahili', 'L’arabe'], 'du grec : le cheval du fleuve'],
  ['démocratie', 'Le grec', ['Le latin', 'Le phénicien', 'L’étrusque'], 'du grec : le pouvoir du peuple'],
  ['cadet', 'Le gascon', ['Le latin', 'L’anglais', 'Le picard'], 'du gascon « capdet », le petit chef'],
  ['bouillabaisse', 'Le provençal', ['L’italien', 'Le catalan', 'Le corse'], 'du provençal : « ça bout, baisse le feu »'],
  ['maquis', 'Le corse', ['Le grec', 'Le catalan', 'L’occitan'], 'du corse « macchia », la tache sur la montagne'],
  ['ghetto', 'Le vénitien', ['L’hébreu', 'L’allemand', 'Le polonais'], 'du quartier de Venise où vivaient les Juifs dès 1516'],
  ['chamane', 'Une langue de Sibérie', ['Le quechua, langue des Incas', 'Le tibétain', 'Le nahuatl, langue des Aztèques'], 'du toungouse, en Sibérie'],
];
// ---------- Quinze thèmes de plus ----------
const THEMES_PLUS = {
  'Animaux': [
    ['Combien de cœurs a une pieuvre ?', ['Trois', 'Un', 'Deux', 'Cinq']],
    ['Chez l’hippocampe, qui porte les petits ?', ['Le mâle', 'La femelle', 'Les deux', 'Aucun : les œufs dérivent']],
    ['Que mange presque uniquement le koala ?', ['Des feuilles d’eucalyptus', 'Du bambou', 'Des insectes', 'Des racines']],
    ['Quel cri pousse l’éléphant ?', ['Il barrit', 'Il brame', 'Il blatère', 'Il mugit']],
    ['Comment appelle-t-on un groupe de loups ?', ['Une meute', 'Une harde', 'Une nuée', 'Un essaim']],
    ['Quel animal dort debout, souvent sur une patte ?', ['Le flamant rose', 'Le pingouin', 'Le castor', 'Le paresseux']],
    ['De quelle couleur est la langue de la girafe ?', ['Bleu noir', 'Rose vif', 'Jaune', 'Blanche']],
    ['Comment se dirige le dauphin dans l’eau trouble ?', ['Par les échos de ses sons', 'Par l’odeur', 'Par la chaleur', 'Par le toucher']],
  ],
  'Chimie': [
    ['Quelle est la formule de l’eau ?', ['H2O', 'CO2', 'O2', 'NaCl']],
    ['Quel élément porte le symbole Fe ?', ['Le fer', 'Le fluor', 'Le francium', 'Le phosphore']],
    ['Quel gaz fait pétiller les sodas ?', ['Le dioxyde de carbone', 'L’oxygène', 'L’hélium', 'L’azote']],
    ['Qu’est-ce que le NaCl ?', ['Le sel de cuisine', 'Le sucre', 'Le vinaigre', 'La craie']],
    ['Quel métal est liquide à température ambiante ?', ['Le mercure', 'Le plomb', 'L’étain', 'Le zinc']],
    ['Un pH de 2, c’est…', ['Acide', 'Neutre', 'Basique', 'Impossible']],
    ['Qui a créé le tableau périodique des éléments en 1869 ?', ['Dmitri Mendeleïev', 'Louis Pasteur', 'Antoine Lavoisier', 'Marie Curie']],
    ['Quels métaux forment le bronze ?', ['Cuivre et étain', 'Cuivre et zinc', 'Fer et carbone', 'Or et argent']],
    ['Quel acide trouve-t-on dans le vinaigre ?', ['L’acide acétique', 'L’acide citrique', 'L’acide lactique', 'L’acide chlorhydrique']],
    ['Qu’est-ce que la rouille ?', ['Du fer oxydé', 'Du cuivre fondu', 'Du plomb humide', 'Un champignon']],
    ['Quel gaz fait flotter les ballons de fête ?', ['L’hélium', 'Le néon', 'L’argon', 'L’azote']],
    ['Quel élément porte le nom du pays natal de Marie Curie ?', ['Le polonium', 'Le radium', 'Le francium', 'Le curium']],
  ],
  'Informatique': [
    ['Combien de bits y a-t-il dans un octet ?', ['8', '10', '16', '4']],
    ['Que veut dire le « www » d’une adresse web ?', ['World Wide Web', 'World Web Window', 'Wide Web Work', 'Web World Wire']],
    ['Qui a inventé le Web en 1989 ?', ['Tim Berners-Lee', 'Bill Gates', 'Steve Jobs', 'Alan Turing']],
    ['Quel animal est la mascotte de Linux ?', ['Un manchot', 'Un renard', 'Un chameau', 'Une baleine']],
    ['Quelle mathématicienne a publié le premier programme, en 1843 ?', ['Ada Lovelace', 'Grace Hopper', 'Hedy Lamarr', 'Sophie Germain']],
    ['Que signifie CPU ?', ['Le processeur central', 'La carte graphique', 'La mémoire vive', 'Le disque dur']],
    ['Quels sont les deux chiffres du binaire ?', ['0 et 1', '1 et 2', '0 et 9', '1 et 10']],
    ['Que vaut le nombre binaire 101 ?', ['5', '3', '6', '101']],
    ['Quel serpent a le même nom qu’un langage de programmation ?', ['Le python', 'Le cobra', 'Le boa', 'La vipère']],
    ['D’où vient le nom du langage Python ?', ['Des Monty Python', 'D’un serpent de zoo', 'D’une divinité grecque', 'D’un sigle']],
    ['Quel raccourci annule la dernière action sous Windows ?', ['Ctrl + Z', 'Ctrl + C', 'Ctrl + V', 'Ctrl + S']],
    ['Comment dit-on « spam » en français ?', ['Pourriel', 'Clavardage', 'Témoin', 'Hameçon']],
    ['Quel est le but de l’hameçonnage ?', ['Voler des mots de passe', 'Accélérer le Wi-Fi', 'Sauvegarder ses photos', 'Nettoyer un disque']],
    ['Que mesure-t-on en hertz sur un écran ?', ['Le nombre d’images par seconde', 'La luminosité', 'La taille', 'Le contraste']],
    ['Quel Britannique a aidé à casser les codes d’Enigma ?', ['Alan Turing', 'Charles Babbage', 'Isaac Newton', 'Stephen Hawking']],
    ['Quel terminal français a précédé Internet dans les foyers ?', ['Le Minitel', 'Le Bi-Bop', 'Le Tatoo', 'Le Télex']],
  ],
  'Espace': [
    ['Quel Français a passé Noël 2016 dans la Station spatiale ?', ['Thomas Pesquet', 'Jean-Loup Chrétien', 'Patrick Baudry', 'Michel Tognini']],
    ['De quoi est surtout fait le Soleil ?', ['D’hydrogène', 'De lave', 'D’oxygène', 'De fer']],
    ['Comment s’appelle la plus grande lune de Saturne ?', ['Titan', 'Europe', 'Ganymède', 'Triton']],
    ['Que voit-on lors d’une éclipse de Soleil ?', ['La Lune devant le Soleil', 'La Terre devant le Soleil', 'Le Soleil devant la Lune', 'Vénus devant la Lune']],
    ['D’où décolle la fusée Ariane ?', ['De Kourou', 'De Toulouse', 'De Baïkonour', 'De Cap Canaveral']],
  ],
  'Corps humain': [
    ['Combien d’os compte le squelette d’un adulte ?', ['206', '106', '306', '412']],
    ['Quel organe filtre le sang et produit l’urine ?', ['Le rein', 'Le foie', 'La rate', 'Le pancréas']],
    ['Combien de dents a un adulte, sagesse comprise ?', ['32', '28', '30', '36']],
    ['Quel groupe sanguin est donneur universel ?', ['O négatif', 'AB positif', 'A positif', 'B négatif']],
    ['Que transportent les globules rouges ?', ['L’oxygène', 'Le sucre', 'Les graisses', 'Les hormones']],
    ['Où se trouve le tendon d’Achille ?', ['Au-dessus du talon', 'Derrière le genou', 'Au poignet', 'Dans l’épaule']],
    ['Combien de vertèbres cervicales a le cou humain ?', ['7', '5', '9', '12']],
  ],
  'Mythologie': [
    ['Quel est le dieu grec de la mer ?', ['Poséidon', 'Hadès', 'Arès', 'Hermès']],
    ['Qui a une chevelure de serpents ?', ['Méduse', 'Circé', 'Athéna', 'Pandore']],
    ['Quel est le marteau du dieu Thor ?', ['Mjöllnir', 'Excalibur', 'Gungnir', 'Durandal']],
    ['Que contenait la boîte de Pandore ?', ['Tous les maux de l’humanité', 'De l’or', 'Le feu', 'Un dragon']],
    ['Quel est le nom romain de Zeus ?', ['Jupiter', 'Mars', 'Mercure', 'Saturne']],
    ['Quel chien à trois têtes garde les Enfers ?', ['Cerbère', 'Argos', 'Fenrir', 'Orthos']],
    ['Quelle épouse Ulysse retrouve-t-il à Ithaque ?', ['Pénélope', 'Hélène', 'Calypso', 'Circé']],
    ['Quel dieu nordique a sacrifié un œil pour la sagesse ?', ['Odin', 'Loki', 'Thor', 'Balder']],
    ['De qui Narcisse est-il tombé amoureux ?', ['De son reflet', 'D’Aphrodite', 'D’une statue', 'D’une étoile']],
    ['Quelle déesse est née de l’écume de la mer ?', ['Aphrodite', 'Héra', 'Artémis', 'Déméter']],
  ],
  'Inventions': [
    ['À quel âge Louis Braille a-t-il mis au point son alphabet ?', ['Vers 15 ans', 'Vers 30 ans', 'Vers 45 ans', 'Vers 60 ans']],
    ['Qui a volé en montgolfière devant Louis XVI en 1783 ?', ['Un mouton, un canard et un coq', 'Un chat et une souris', 'Un cheval', 'Les frères Montgolfier']],
    ['Quel fruit sec a inspiré le Velcro ?', ['La bardane', 'Le marron', 'Le gland', 'La pomme de pin']],
    ['De quel pays vient le papier ?', ['De Chine', 'D’Égypte', 'De Grèce', 'D’Allemagne']],
    ['Quel Italien a rendu célèbre la radio sans fil ?', ['Guglielmo Marconi', 'Alessandro Volta', 'Galileo Ferraris', 'Enrico Fermi']],
    ['Quel aliment a mené au four à micro-ondes en fondant dans une poche ?', ['Une barre de chocolat', 'Un fromage', 'Une bougie', 'Une glace']],
    ['À quoi servait le stéthoscope de Laennec ?', ['À écouter le cœur', 'À mesurer la fièvre', 'À voir les os', 'À peser les bébés']],
    ['Quel Français a inventé la mise en conserve ?', ['Nicolas Appert', 'Denis Papin', 'Antoine Parmentier', 'Clément Ader']],
    ['Quel Hongrois a donné son nom au stylo à bille ?', ['László Bíró', 'Ernő Rubik', 'Franz Liszt', 'Harry Houdini']],
    ['Quelle actrice a breveté un système de radio secrète en 1942 ?', ['Hedy Lamarr', 'Marlene Dietrich', 'Greta Garbo', 'Ava Gardner']],
    ['Qu’a inventé Joseph-Armand Bombardier ?', ['La motoneige', 'Le sous-marin', 'Le tracteur', 'Le téléski']],
  ],
  'Littérature': [
    ['Quel animal le Petit Prince apprivoise-t-il ?', ['Un renard', 'Un loup', 'Un mouton', 'Un serpent']],
    ['Quel monstre a donné son titre au roman de Mary Shelley ?', ['Aucun : Frankenstein est le savant', 'Le monstre s’appelle Frankenstein', 'Dracula', 'Mister Hyde']],
    ['Qui a créé le personnage de Miss Marple ?', ['Agatha Christie', 'Jane Austen', 'Virginia Woolf', 'Enid Blyton']],
    ['Quel est le vrai nom de Molière ?', ['Jean-Baptiste Poquelin', 'François-Marie Arouet', 'Henri Beyle', 'Jean Racine']],
    ['Dans quel pays se passe « Roméo et Juliette » ?', ['En Italie', 'En Angleterre', 'En Espagne', 'En France']],
    ['Quel capitaine commande le Nautilus ?', ['Nemo', 'Achab', 'Crochet', 'Haddock']],
    ['Quel animal poursuit le capitaine Achab ?', ['Une baleine blanche', 'Un requin', 'Un ours', 'Un calmar']],
    ['Contre quoi se bat Don Quichotte ?', ['Des moulins à vent', 'Des dragons', 'Des pirates', 'Des ours']],
    ['Qui a écrit « Harry Potter » ?', ['J. K. Rowling', 'J. R. R. Tolkien', 'C. S. Lewis', 'Roald Dahl']],
  ],
  'Jeux vidéo': [
    ['Quel est le métier de Mario ?', ['Plombier', 'Cuisinier', 'Pompier', 'Mécanicien']],
    ['Quel fruit apparaît au premier niveau de « Pac-Man » ?', ['La cerise', 'La banane', 'Le citron', 'La poire']],
    ['Quel hérisson bleu court plus vite que le son ?', ['Sonic', 'Tails', 'Knuckles', 'Crash']],
    ['De quel pays vient « Tetris » ?', ['D’Union soviétique', 'Du Japon', 'Des États-Unis', 'De Corée du Sud']],
    ['Quelle princesse Link vient-il sauver ?', ['Zelda', 'Peach', 'Daisy', 'Samus']],
    ['Quel monstre explosif vert est célèbre dans « Minecraft » ?', ['Le Creeper', 'Le Zombie', 'Le Golem', 'Le Slime']],
    ['De quel type est Pikachu ?', ['Électrique', 'Feu', 'Normal', 'Sol']],
    ['Quelle aventurière explore des tombeaux ?', ['Lara Croft', 'Jill Valentine', 'Bayonetta', 'Chun-Li']],
    ['Comment s’appelle le frère de Mario ?', ['Luigi', 'Wario', 'Toad', 'Yoshi']],
    ['Quel studio français a créé « Rayman » ?', ['Ubisoft', 'Quantic Dream', 'Dontnod', 'Arkane']],
    ['Dans quel jeu construit-on la vie de petits personnages en maison ?', ['Les Sims', 'Portal', 'Doom', 'Mortal Kombat']],
    ['Que lance-t-on pour attraper un Pokémon ?', ['Une Poké Ball', 'Un filet', 'Une corde', 'Une carte']],
    ['Quel lanceur de sorts de « Street Fighter » crie « Hadoken » ?', ['Ryu', 'Guile', 'Blanka', 'Zangief']],
    ['Combien de joueurs s’affrontent dans une partie classique de « Fortnite » ?', ['100', '10', '50', '500']],
  ],
  'Séries et télé': [
    ['Dans quelle ville vivent les personnages de « Friends » ?', ['À New York', 'À Los Angeles', 'À Chicago', 'À Boston']],
    ['Quelle est la famille jaune de Springfield ?', ['Les Simpson', 'Les Griffin', 'Les Pierrafeu', 'Les Addams']],
    ['Quelle matière enseigne Walter White dans « Breaking Bad » ?', ['La chimie', 'Les maths', 'L’histoire', 'La biologie']],
    ['Qui joue le roi Arthur dans « Kaamelott » ?', ['Alexandre Astier', 'Lionnel Astier', 'Franck Pitiot', 'Jean-Christophe Hembert']],
    ['Sur quel trône se bat-on dans « Game of Thrones » ?', ['Le Trône de fer', 'Le Trône d’or', 'Le Trône de glace', 'Le Trône d’os']],
    ['Dans quel lieu de travail se passe « Caméra Café » ?', ['Devant une machine à café', 'Dans un hôpital', 'Dans un restaurant', 'Dans une école']],
    ['Quel personnage de « La Casa de papel » dirige le braquage ?', ['Le Professeur', 'Tokyo', 'Berlin', 'Denver']],
    ['Quel est l’envers du monde dans « Stranger Things » ?', ['Le Monde à l’envers', 'La Zone', 'La Matrice', 'Le Miroir']],
    ['Quel médecin boiteux résout des énigmes ?', ['Dr House', 'Dr Ross', 'Dr Quinn', 'Dr Shepherd']],
    ['Quelle boisson boit tout le temps Homer Simpson ?', ['De la bière Duff', 'Du café', 'Du lait', 'Du soda Buzz']],
    ['En quelle couleur sont les tenues des joueurs de « Squid Game » ?', ['En vert', 'En rose', 'En bleu', 'En orange']],
    ['Que cherche-t-on dans l’émission « Fort Boyard » ?', ['Des clés et des boyards', 'Un trésor enterré', 'Un espion', 'Une bague']],
    ['Quel est le métier de Dexter dans la police ?', ['Expert en traces de sang', 'Profileur', 'Pilote', 'Médecin']],
    ['Quel jeu télé est célèbre pour sa roue et ses lettres ?', ['La Roue de la fortune', 'Motus', 'Questions pour un champion', 'Le Juste Prix']],
  ],
  'Maths et logique': [
    ['Combien font 7 fois 8 ?', ['56', '54', '63', '48']],
    ['Combien de côtés a un heptagone ?', ['7', '6', '8', '9']],
    ['Quel est le seul nombre premier pair ?', ['2', '4', '6', '0']],
    ['Quelle est la racine carrée de 144 ?', ['12', '14', '11', '16']],
    ['Combien de faces a un cube ?', ['6', '4', '8', '12']],
    ['Que vaut la somme des angles d’un triangle ?', ['180 degrés', '90 degrés', '270 degrés', '360 degrés']],
    ['Un article à 80 € baisse de 25 %. Combien coûte-t-il ?', ['60 €', '55 €', '65 €', '70 €']],
    ['Quel nombre continue la suite 1, 1, 2, 3, 5, 8… ?', ['13', '11', '12', '16']],
    ['Quel est le nombre romain L ?', ['50', '100', '500', '5']],
    ['Combien de minutes y a-t-il dans une journée ?', ['1 440', '2 400', '1 200', '3 600']],
    ['Si 5 machines font 5 objets en 5 minutes, combien de temps pour 100 machines et 100 objets ?', ['5 minutes', '100 minutes', '20 minutes', '1 minute']],
    ['Quel nombre s’écrit avec cent zéros derrière un 1 ?', ['Le gogol', 'Le trillion', 'Le quadrilliard', 'L’infini']],
    ['Combien y a-t-il de chances de faire deux 6 avec deux dés ?', ['1 sur 36', '1 sur 12', '1 sur 6', '1 sur 18']],
    ['Quel est le triple de la moitié de 10 ?', ['15', '30', '20', '25']],
  ],
  'Records': [
    ['Quel est le plus grand désert du monde, froid compris ?', ['L’Antarctique', 'Le Sahara', 'Le Gobi', 'L’Arabie']],
    ['Quelle est la plus haute tour du monde ?', ['Burj Khalifa', 'La tour de Shanghai', 'Le One World Trade Center', 'La tour CN']],
    ['Quel est l’océan le plus vaste ?', ['Le Pacifique', 'L’Atlantique', 'L’océan Indien', 'L’Arctique']],
    ['Quel est le lac le plus profond du monde ?', ['Le lac Baïkal', 'Le lac Supérieur', 'Le lac Victoria', 'Le loch Ness']],
    ['À quel âge est morte Jeanne Calment, doyenne de l’humanité ?', ['122 ans', '112 ans', '117 ans', '130 ans']],
    ['Quel oiseau pond le plus gros œuf ?', ['L’autruche', 'L’émeu', 'L’aigle', 'Le cygne']],
    ['Quelle est la fosse la plus profonde des océans ?', ['La fosse des Mariannes', 'La fosse de Porto Rico', 'La fosse du Japon', 'La fosse des Tonga']],
    ['Quel est le plus grand arbre par la hauteur ?', ['Le séquoia à feuilles d’if', 'Le baobab', 'Le chêne', 'Le cèdre du Liban']],
  ],
  'Transports': [
    ['Quelles villes reliait le premier trajet du Concorde Air France avec passagers ?', ['Paris et Rio', 'Paris et New York', 'Paris et Tokyo', 'Paris et Londres']],
    ['En quelle année le tunnel sous la Manche a-t-il ouvert ?', ['1994', '1984', '1989', '2001']],
    ['Que veut dire TGV ?', ['Train à grande vitesse', 'Transport général de voyageurs', 'Train grand voyage', 'Traction à gaz variable']],
    ['Quelle ville a ouvert le premier métro, en 1863 ?', ['Londres', 'Paris', 'New York', 'Budapest']],
    ['De quel côté du bateau est bâbord ?', ['À gauche, en regardant l’avant', 'À droite, en regardant l’avant', 'À l’avant', 'À l’arrière']],
    ['Quel moteur n’a pas de bougies d’allumage ?', ['Le diesel', 'L’essence', 'Le GPL', 'Le deux-temps à essence']],
    ['Quel aviateur a traversé la Manche en 1909 ?', ['Louis Blériot', 'Charles Lindbergh', 'Roland Garros', 'Jean Mermoz']],
    ['Quel constructeur a sorti la 2 CV ?', ['Citroën', 'Renault', 'Peugeot', 'Simca']],
    ['Quel canal évite de contourner l’Afrique ?', ['Le canal de Suez', 'Le canal de Panama', 'Le canal du Midi', 'Le canal de Corinthe']],
    ['Quel train reliait Paris à Constantinople ?', ['L’Orient-Express', 'Le Transsibérien', 'Le Train bleu', 'Le Mistral']],
    ['Quelle est l’unité de vitesse des bateaux ?', ['Le nœud', 'Le mille', 'La brasse', 'L’encablure']],
    ['Dans quel pays roule-t-on à gauche ?', ['Au Japon', 'En Chine', 'En Espagne', 'Au Canada']],
    ['Quelle marque a un cheval cabré pour emblème ?', ['Ferrari', 'Lamborghini', 'Jaguar', 'Maserati']],
    ['Que mesure un tachymètre ?', ['La vitesse', 'L’essence', 'L’altitude', 'La pression']],
  ],
  'Marques et objets': [
    ['De quel pays vient la marque Ikea ?', ['De Suède', 'De Norvège', 'Du Danemark', 'De Finlande']],
    ['De quel pays vient Lego ?', ['Du Danemark', 'De Suède', 'D’Allemagne', 'Des Pays-Bas']],
    ['Quel fruit est le logo d’une célèbre marque d’ordinateurs ?', ['Une pomme', 'Une poire', 'Une cerise', 'Une orange']],
    ['Combien d’anneaux a le logo d’Audi ?', ['4', '3', '5', '6']],
    ['Quel animal est sur les polos Lacoste ?', ['Un crocodile', 'Un lézard', 'Un cheval', 'Un aigle']],
    ['De quel pays vient Samsung ?', ['De Corée du Sud', 'Du Japon', 'De Chine', 'De Taïwan']],
    ['Quel bonhomme en pneus est né à Clermont-Ferrand ?', ['Bibendum', 'Casimir', 'Banania', 'Monsieur Propre']],
    ['Quelle marque a inventé le Post-it ?', ['3M', 'Bic', 'Xerox', 'Kodak']],
    ['Quelle marque a donné son nom au ruban adhésif en France ?', ['Scotch', 'Tesa', 'Velcro', 'Kleenex']],
    ['Que fabrique Michelin avant tout ?', ['Des pneus', 'Des voitures', 'Des guides', 'Des vélos']],
    ['Quelle déesse grecque a donné son nom à une marque de sport ?', ['Niké', 'Athéna', 'Héra', 'Artémis']],
    ['Que veut dire « Volkswagen » en allemand ?', ['Voiture du peuple', 'Voiture rapide', 'Belle voiture', 'Voiture de l’État']],
    ['De quelle région vient le couteau Opinel ?', ['De Savoie', 'D’Auvergne', 'De Corse', 'De Bretagne']],
    ['Quelle marque française a lancé le stylo Cristal en 1950 ?', ['Bic', 'Waterman', 'Reynolds', 'Parker']],
  ],
  'Sciences folles': [
    ['Le son voyage-t-il dans le vide ?', ['Non, jamais', 'Oui, plus vite', 'Oui, plus lentement', 'Seulement les graves']],
    ['Que perçoit-on d’abord d’un orage lointain ?', ['L’éclair, puis le tonnerre', 'Le tonnerre, puis l’éclair', 'Les deux ensemble', 'Le vent, puis l’éclair']],
    ['À quelle température les degrés Celsius et Fahrenheit sont-ils égaux ?', ['À −40', 'À 0', 'À 40', 'À 100']],
    ['Que mesure l’échelle de Beaufort ?', ['Le vent', 'Les séismes', 'Le piment', 'Le bruit']],
    ['Que mesure l’échelle de Scoville ?', ['Le piquant des piments', 'La dureté des pierres', 'La force du vent', 'L’acidité']],
    ['Quelle pierre est la plus tendre sur l’échelle de Mohs ?', ['Le talc', 'Le quartz', 'Le diamant', 'Le gypse']],
    ['Qu’étudie un volcanologue ?', ['Les volcans', 'Les séismes', 'Les nuages', 'Les fossiles']],
    ['Qu’étudie un entomologiste ?', ['Les insectes', 'Les mots', 'Les os', 'Les champignons']],
    ['Quelle force nous retient au sol ?', ['La gravité', 'Le magnétisme', 'La friction', 'L’inertie']],
    ['Pourquoi le ciel est-il bleu ?', ['L’air disperse surtout la lumière bleue', 'Il reflète la mer', 'L’ozone est peint en bleu', 'L’espace est bleu']],
    ['Quel animal a été cloné en premier à partir d’une cellule adulte ?', ['La brebis Dolly', 'Un chien', 'Une vache', 'Un chat']],
    ['Quelle couleur a la boîte noire d’un avion ?', ['Orange', 'Noire', 'Rouge', 'Jaune']],
    ['Que fait l’eau quand elle gèle ?', ['Elle prend plus de place', 'Elle prend moins de place', 'Elle devient plus lourde', 'Rien de spécial']],
  ],
};
for (const t in THEMES_PLUS) { THEMES.push(t); THEMES_PLUS[t].forEach((q) => QCM.push([THEMES.length - 1, q[0], q[1]])); }
// Typographie : espace fine insécable avant ? ! : ; et dans les guillemets, pour qu'un « ? » ne finisse jamais seul à la ligne.
const fine = (s) => s.replace(/ ([?!:;»])/g, '\u202f$1').replace(/« /g, '«\u202f');
QCM.forEach((q) => { q[1] = fine(q[1]); q[2] = q[2].map(fine); });
ESTIM.forEach((q) => { q[0] = fine(q[0]); });
RAFALE.forEach((q) => { for (let i = 0; i < 3; i++) q[i] = fine(q[i]); });
CONSEIL.forEach((q) => { q[0] = fine(q[0]); });
ORIGINES.forEach((q) => { q[3] = fine(q[3]); });
// Projection équirectangulaire centrée sur 46,5° de latitude : 1000 unités de large, Corse comprise.
const LON0 = -5.3, LAT0 = 51.3, COSL = Math.cos(46.5 * Math.PI / 180), K = 1000 / (15.1 * COSL), HAUT = Math.round(10.1 * K);
const proj = (lat, lon) => [Math.round((lon - LON0) * COSL * K * 10) / 10, Math.round((LAT0 - lat) * K * 10) / 10];
const deproj = (x, y) => [LAT0 - y / K, LON0 + x / (COSL * K)];
const CARTE = { largeur: 1000, hauteur: HAUT, type: 'france' }; // les tracés vivent dans l'écran
// Le monde en projection de Miller : 1000 unités de large, de 78° nord à 56° sud.
const KM = 500 / Math.PI, miller = (la) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * la * Math.PI / 180)), MTOP = miller(78), HMONDE = Math.round((MTOP - miller(-56)) * KM);
const CARTE_MONDE = { largeur: 1000, hauteur: HMONDE, type: 'monde' };
const projM = (la, lo) => [Math.round((lo + 180) / 0.36) / 1, Math.round((MTOP - miller(la)) * KM * 10) / 10];
const deprojM = (x, y) => [2.5 * (Math.atan(Math.exp(0.8 * (MTOP - y / KM))) - Math.PI / 4) * 180 / Math.PI, x * 0.36 - 180];

const TITRES = ['Les équipes', 'Le Pari', 'L’Estimation', 'La Frise', 'Le Vol', 'Le Tour de France', 'La Finale', 'La Rafale', 'L’Année', 'Le Tour du monde', 'Les Drapeaux', 'Qui suis-je\u202f?', 'Le Conseil de classe', 'D’où vient ce mot\u202f?'];
// La règle de chaque épreuve, affichée à l'ouverture.
const REGLES = ['', 'Choisis ta réponse, puis ta mise : 🛡️ Prudent +2 / −1 · 🔥 Sûr +3 / −3.', 'Tape un nombre : le plus proche prend 3 points, le plus loin 0.',
  'Remets quatre cartes dans l’ordre : 1 point par carte bien placée, moins 1.', 'Juste : +2 et tu voles 1 point à un rival. Faux : −1.',
  'Plante ta punaise, déplace-la, valide : le plus proche prend 3 points, le plus loin 0.', 'La finale compte double : mise sur le thème avant de voir la question.',
  'Deux réponses, dix secondes : juste +1, faux −1.', 'Fais glisser le curseur jusqu’à la bonne année : le plus proche prend 3 points, le plus loin 0.',
  'Le monde entier : plante, ajuste, valide. Le plus proche prend 3 points, le plus loin 0.', 'À qui est ce drapeau ? Juste +2, faux −1.',
  'Quatre indices : réponds tôt pour gagner 4, 3, 2 puis 1 point. Une erreur coûte 2 points, puis 1.', 'Parlez-vous ! La réponse la plus votée engage toute l’équipe : juste +3, faux −2.',
  'Un mot, quatre langues : laquelle nous l’a donné ? Juste +2, faux −1.'].map(fine);
const VOIX = ['', 'Choisis ta réponse, puis ta mise : Prudent gagne 2 ou perd 1, Sûr gagne 3 ou perd 3.', 'Tape un nombre : le plus proche prend 3 points.', 'Remets chaque fois les quatre cartes dans l’ordre.',
  'Réponds juste et tu voleras un point à un rival. Les autres cacheront un cadenas.', 'Plante ta punaise au plus près, et valide quand tu es sûr.', '', 'Deux réponses possibles, dix secondes, et on enchaîne.',
  'Place le curseur sur la bonne année.', 'Trouve ces lieux sur la carte du monde.', 'Reconnais ces drapeaux.', 'Quatre indices, du plus vague au plus clair. Plus tu réponds tôt, plus tu gagnes.', 'Mettez-vous d’accord à voix haute : toute l’équipe gagne ou perd ensemble.', 'Un mot de tous les jours, quatre langues. Laquelle nous l’a donné ?'];

const REVELE = 6000, REVELE_VIF = 3600, VOL = 10000, BUTIN = 4500, FIN_TOUS = 1200; // révélation en trois temps : répartition, bonne réponse, points
// Durée de la partie, votée pendant la préparation. ep : épreuves avant la finale ; q : questions par épreuve ; f : questions de la finale.
// Plus la partie est longue, plus la finale a de questions, pour qu'elle pèse toujours sur le résultat.
// Les mêmes durées sont écrites sur les boutons de vote (DUR dans l'écran), mesurées avec outils et vrais temps de réponse.
const ORDRE_D = ['eclair', 'courte', 'moyenne', 'longue', 'marathon'];
const DUREES = { eclair: { nom: 'éclair', ep: 3, q: 2, f: 1 }, courte: { nom: 'courte', ep: 5, q: 3, f: 1 }, moyenne: { nom: 'normale', ep: 7, q: 3, f: 2 }, longue: { nom: 'longue', ep: 10, q: 4, f: 3 }, marathon: { nom: 'marathon', ep: 12, q: 6, f: 4 } };
// Temps pour répondre, voté lui aussi : il multiplie toutes les phases de réponse.
const ORDRE_R = ['vif', 'normal', 'calme'];
const RYTHMES = { vif: { nom: 'vif', x: 0.7 }, normal: { nom: 'normal', x: 1 }, calme: { nom: 'tranquille', x: 1.6 } };
const TEMPS = { 1: 18000, 2: 25000, 3: 30000, 4: 15000, 5: 25000, 6: 18000, 7: 10000, 8: 25000, 9: 30000, 10: 13000, 11: 28000, 12: 35000, 13: 15000 };
const SANS_LECTURE = [7, 10, 11, 13]; // la question tient en un coup d'œil
const NOMBRE = (ep, q) => (ep === 7 ? Math.min(10, q * 2) : ep === 3 || ep === 11 || ep === 12 ? Math.ceil(q * 0.6) : ep === 4 ? Math.ceil(q / 2) : q);
const FAMILLES = [[8, 3], [9, 5, 10], [7, 11, 12, 4], [1, 2, 13]]; // dates, lieux, coups d'éclat, culture
const famille = (ep) => FAMILLES.findIndex((f) => f.includes(ep));
// Le programme : toujours au moins une épreuve de dates, une de géographie et un coup d'éclat, et jamais deux de la même famille à la suite si on peut l'éviter.
function programme(ctx, duree) {
  const D = DUREES[duree], pris = FAMILLES.slice(0, 3).map((f) => ctx.choisir(f)), reste = ctx.melanger([].concat(...FAMILLES).filter((x) => !pris.includes(x)));
  while (pris.length < D.ep) pris.push(reste.pop());
  let mieux = null, note = 1e9;
  for (let k = 0; k < 40; k++) { const l = ctx.melanger(pris); let n = 0; for (let i = 1; i < l.length; i++) if (famille(l[i]) === famille(l[i - 1])) n++; if (n < note) { note = n; mieux = l; } }
  return mieux.map((t) => ({ t, n: NOMBRE(t, D.q) })).concat([{ t: 6, n: D.f }]);
}
const MOTS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const QUOI = ['', 'question', 'nombre', 'frise', 'question', 'lieu', 'question', 'question', 'date', 'lieu', 'drapeau', 'énigme', 'débat', 'mot'], MASC = [2, 5, 9, 10, 12, 13];
function combien(ep, n) { return (n === 1 && MASC.includes(ep) ? 'Un' : cap(MOTS[n] || String(n))) + ' ' + QUOI[ep] + (n > 1 ? (ep === 5 || ep === 9 || ep === 10 ? 'x' : 's') : ''); }
function intro(e) { return 'Épreuve ' + e.manche + ', ' + TITRES[e.ep] + (/\?$/.test(TITRES[e.ep]) ? ' ' : '. ') + combien(e.ep, e.nb) + '. ' + VOIX[e.ep]; }
const EQ = { plume: 'Plume', gomme: 'Gomme' };
function compter(e, ctx) { const n = { plume: 0, gomme: 0 }; for (const j of ctx.joueurs) if (e.equipe[j.id]) n[e.equipe[j.id]]++; return n; }
// Chacun choisit son équipe. Une équipe ne reste jamais vide, et l'écart ne dépasse pas 2 joueurs
// (les moyennes comparent des équipes inégales, mais un contre cinq rendrait le bonus d'équipe trop aléatoire).
function peutChanger(e, ctx, id, t) {
  const de = e.equipe[id]; if (!de || de === t) return false; const n = compter(e, ctx);
  return n[de] - 1 >= 1 && n[t] + 1 - (n[de] - 1) <= 2;
}
// Quand la place manque, on échange : avec un joueur IA, avec quelqu'un qui veut faire le chemin inverse, ou avec l'autre joueur dans une partie à deux.
function changer(e, ctx, id, t) {
  const de = e.equipe[id]; if (!de) return; if (de === t) { delete e.veut[id]; return; }
  if (peutChanger(e, ctx, id, t)) { e.equipe[id] = t; delete e.veut[id]; }
  else {
    const la = ctx.joueurs.filter((j) => e.equipe[j.id] === t), qui = la.find((j) => e.veut[j.id] === de) || la.find((j) => j.robot) || (ctx.joueurs.length === 2 ? la[0] : null);
    if (!qui) { e.veut[id] = t; return; }
    e.equipe[id] = t; e.equipe[qui.id] = de; delete e.veut[id]; delete e.veut[qui.id];
  }
  // Une place vient de se libérer : qui attendait peut passer.
  for (const j of ctx.joueurs) if (e.veut[j.id] && peutChanger(e, ctx, j.id, e.veut[j.id])) { e.equipe[j.id] = e.veut[j.id]; delete e.veut[j.id]; }
}
function nettoyerNom(x) {
  if (typeof x !== 'string') return '';
  const s = x.replace(/[\u0000-\u001f\u007f<>{}\[\]\\]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 16).join('').trim();
}
const plat = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
// Le choix le plus voté gagne ; à égalité, le plus long des deux. Personne n'a voté : le choix du milieu.
function elire(ctx, votes, ordre, defaut) {
  const n = {}; for (const d of ordre) n[d] = 0; for (const j of ctx.joueurs) if (n[votes[j.id]] !== undefined) n[votes[j.id]]++;
  let r = defaut, max = 0; for (const d of ordre) if (n[d] && n[d] >= max) { max = n[d]; r = d; } return r;
}
const choixDuree = (e, ctx) => elire(ctx, e.votes, ORDRE_D, 'moyenne'), choixRythme = (e, ctx) => elire(ctx, e.votesR, ORDRE_R, 'normal');
function demarrer(e, ctx) {
  const ids = ctx.joueurs.map((j) => j.id);
  // Une équipe vidée par un départ récupère un joueur au hasard.
  for (const t of ['plume', 'gomme']) if (ids.length >= 2 && !ids.some((id) => e.equipe[id] === t)) e.equipe[ctx.melanger(ids)[0]] = t;
  e.duree = choixDuree(e, ctx); e.rythme = choixRythme(e, ctx); e.prog = programme(ctx, e.duree);
  const q = e.prog.reduce((a, b) => a + b.n, 0);
  e.reglages = 'Partie ' + DUREES[e.duree].nom + ' · ' + e.prog.length + ' épreuves · ' + q + ' questions · temps ' + RYTHMES[e.rythme].nom;
  debutManche(e, ctx, 1);
  e.annonce = 'Partie ' + DUREES[e.duree].nom + ', ' + e.noms.plume + ' contre ' + e.noms.gomme + ' ! ' + e.annonce;
  e.finA += 2500; e.total += 2500;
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
// « Où est le pont du Gard ? », « Où sont les îles Galápagos ? », mais « Où est Le Havre ? »
const VILLES_LE = ['Le Havre', 'Le Mans', 'La Rochelle', 'Le Caire', 'Le Cap', 'La Havane', 'La Réunion'];
function ouEst(n) { const m = VILLES_LE.includes(n) ? n : n.replace(/^(Les?|La|L’)(?=[ \wÀ-ÿ])/, (x) => x.toLowerCase()); return (/^Les /.test(n) ? 'Où sont ' : 'Où est ') + m + '\u202f?'; }

function passer(e, phase, duree, ctx) { e.phase = phase; e.total = duree; e.debut = ctx.maintenant; e.finA = ctx.maintenant + duree; e.finPrevue = e.finA; }
function repondre(e, phase, ctx) { e.rep = {}; passer(e, phase, Math.round(TEMPS[e.ep] * RYTHMES[e.rythme].x), ctx); }
function tireQcm(e) { return piocher(e, e.themes[e.tour++ % THEMES.length]); }
// Tirage sans répétition, même déguisée : une question dont la bonne réponse est déjà sortie dans la partie
// (deux formulations du même fait, ou deux questions qui se trahissent) est sautée.
function piocher(e, t) {
  const pile = e.parTheme[t], vu = e.dejaRep;
  for (let k = pile.length - 1; k >= 0; k--) {
    const r = QCM[pile[k]][2][0].toLowerCase();
    if (vu.indexOf(r) < 0) { vu.push(r); return pile.splice(k, 1)[0]; }
  }
  return pile.pop();
}
// Une question à choix, quelle que soit sa banque : { q, choix (le bon en premier), theme }.
function fiche(src, i) {
  if (src === 'raf') return { q: RAFALE[i][0], choix: [RAFALE[i][1], RAFALE[i][2]], theme: 'La Rafale' };
  if (src === 'dra') return { q: 'À quel pays est ce drapeau\u202f?', choix: [DRAPEAUX[i][0]].concat(DRAPEAUX[i][2]), theme: 'Les Drapeaux', drapeau: DRAPEAUX[i][1] };
  if (src === 'mys') return { q: 'Qui suis-je\u202f?', choix: [MYSTERES[i][0]].concat(MYSTERES[i][1]), theme: 'Énigme' };
  if (src === 'ori') { const o = ORIGINES[i], x = o[0].split(' ('); return { q: 'De quelle langue vient le mot «\u202f' + x[0] + '\u202f»' + (x[1] ? ' (' + x[1] : '') + '\u202f?', choix: [o[1]].concat(o[2]), theme: 'D’où vient ce mot\u202f?' }; }
  if (src === 'con') return { q: CONSEIL[i][0], choix: CONSEIL[i][1], theme: 'À débattre' };
  return { q: QCM[i][1], choix: QCM[i][2], theme: THEMES[QCM[i][0]] };
}
// Phase 'lecture' : la question est lue à voix haute, réponses cachées, puis tout le monde les voit s'ouvrir en même temps.
// Durée : environ 14 caractères par seconde (le rythme de la voix) plus 1,8 s, entre 4,5 et 9 s.
function lire(e, ctx, quoi, annonce) {
  e.lect = { quoi }; e.rep = {}; e.annonce = annonce;
  passer(e, 'lecture', Math.round(borne(1800 + 70 * annonce.length, 4500, 9000)), ctx);
}
const PHASE = { qcm: 'question', est: 'nombre', frise: 'frise', carte: 'carte', annee: 'annee' };
function ouvrir(e, ctx) { repondre(e, PHASE[e.lect.quoi], ctx); }
function pose(e, ctx, src, i) {
  const f = fiche(src, i), n = f.choix.length;
  // « Vrai » reste toujours à gauche ; tout le reste est mélangé.
  e.q = { src, i, ordre: n === 2 && /^(Vrai|Faux)$/.test(f.choix[0]) ? (f.choix[0] === 'Vrai' ? [0, 1] : [1, 0]) : ctx.melanger(f.choix.map((_, k) => k)) };
  if (SANS_LECTURE.includes(e.ep)) { e.annonce = src === 'mys' ? MYSTERES[i][2][0] : f.q; return repondre(e, src === 'mys' ? 'mystere' : 'question', ctx); }
  lire(e, ctx, 'qcm', (e.ep === 6 ? 'Finale, points doublés. ' : '') + f.q);
}
// La question suivante de l'épreuve en cours.
function poser(e, ctx) {
  switch (e.ep) {
    case 1: case 4: return pose(e, ctx, 'qcm', tireQcm(e));
    case 2: e.eid = e.est.pop(); e.brouillon = {}; return lire(e, ctx, 'est', ESTIM[e.eid][0]);
    case 3: e.fid = e.fri.pop(); e.fordre = ctx.melanger([0, 1, 2, 3]); return lire(e, ctx, 'frise', FRISES[e.fid][0] + ', ' + FRISES[e.fid][1] + '.');
    case 5: e.lid = e.lie.pop(); return lire(e, ctx, 'carte', ouEst(LIEUX[e.lid][0]));
    case 6:
      // On voit le thème, on mise, puis la question tombe.
      e.themeF = e.themes[e.tour++ % THEMES.length]; e.miseF = {}; e.rep = {}; passer(e, 'theme', Math.round(9000 * RYTHMES[e.rythme].x), ctx);
      e.annonce = (e.sous === 1 ? 'La finale compte double ! ' : '') + 'Thème : ' + THEMES[e.themeF] + '. Prudent ou Audacieux ?'; return;
    case 7: return pose(e, ctx, 'raf', e.raf.pop());
    case 8: e.aid = e.ann.pop(); return lire(e, ctx, 'annee', 'En quelle année ? ' + ANNEES[e.aid][0] + '.');
    case 9: e.lid = e.mon.pop(); return lire(e, ctx, 'carte', ouEst(MONDE[e.lid][0]));
    case 10: return pose(e, ctx, 'dra', e.dra.pop());
    case 11: return pose(e, ctx, 'mys', e.mys.pop());
    case 13: return pose(e, ctx, 'ori', e.ori.pop());
    default: return pose(e, ctx, 'con', e.con.pop());
  }
}
const lieu = (e) => (e.ep === 9 ? MONDE : LIEUX)[e.lid], versCarte = (e, la, lo) => (e.ep === 9 ? projM : proj)(la, lo), versTerre = (e, x, y) => (e.ep === 9 ? deprojM : deproj)(x, y);
const REPONSE = ['question', 'nombre', 'frise', 'carte', 'annee', 'theme', 'mystere'];
function pret(e, id) {
  const r = e.rep[id], P = e.phase;
  if (P === 'theme') return !!e.miseF[id];
  if (P === 'question') return !!r && r.c !== undefined && (e.ep !== 1 || !!r.mp);
  if (P === 'nombre' || P === 'mystere') return !!r;
  if (P === 'frise' || P === 'carte' || P === 'annee') return !!r && !!r.ok;
  return false;
}
// Tout le monde est prêt : la phase se ferme bientôt. Quelqu'un se ravise : elle reprend son vrai temps.
function verifierFin(e, ctx) {
  if (!REPONSE.includes(e.phase)) return;
  let tous = ctx.joueurs.length > 0 && ctx.joueurs.every((j) => pret(e, j.id));
  if (tous && e.ep === 12 && e.phase === 'question') for (const t of ['plume', 'gomme']) if (new Set(ctx.joueurs.filter((j) => e.equipe[j.id] === t).map((j) => e.rep[j.id].c)).size > 1) tous = false;
  e.finA = tous ? Math.min(e.finPrevue, ctx.maintenant + FIN_TOUS) : e.finPrevue;
}
// s : 'ok', 'faux' ou null (pas joué). Les bilans longs se résument avec ces comptes.
function noter(e, id, p, txt, t, s, x) {
  e.base[id] = (e.base[id] || 0) + p; e.lent[id] = (e.lent[id] || 0) + t; (e.detail[id] = e.detail[id] || []).push(txt);
  const c = e.cpt[id] || (e.cpt[id] = { ok: 0, faux: 0, rien: 0, x: 0 }); c[s === 'ok' ? 'ok' : s === 'faux' ? 'faux' : 'rien']++; c.x += x || 0;
}
function resume(e, id) {
  const d = e.detail[id] || [], c = e.cpt[id];
  if (!c || c.rien === e.nb && !d.some((p) => p !== 'pas joué')) return 'pas joué';
  if (e.nb === 1) return d.join(', ');
  const s = (n, a, b) => n + ' ' + (n > 1 ? b : a), l = [], joue = c.ok + c.faux;
  if (e.ep === 3) l.push(c.x + (c.x > 1 ? ' cartes bien placées' : ' carte bien placée') + ' sur ' + 4 * joue);
  else if (joue && (e.ep === 5 || e.ep === 9)) l.push('à ' + fmt(c.x / joue) + ' km en moyenne');
  else if (joue && e.ep === 8) l.push('à ' + fmt(c.x / joue) + (c.x / joue >= 1.5 ? ' ans' : ' an') + ' en moyenne');
  else if (joue && e.ep === 2) l.push('à ' + fmt(c.x / joue, 1) + ' % en moyenne');
  else { l.push(s(c.ok, 'juste', 'justes')); if (c.faux) l.push(s(c.faux, 'faux', 'faux')); }
  if (c.rien) l.push(c.rien + ' sans réponse');
  if (e.ep === 4) { const g = (e.gagne || {})[id], p = (e.perdu || {})[id]; if (g) l.push(s(g, 'vol réussi', 'vols réussis')); if (p) l.push('volé ' + p + ' fois'); }
  return l.join(', ');
}

function debutManche(e, ctx, m) {
  e.manche = m; e.ep = e.prog[m - 1].t; e.nb = e.prog[m - 1].n; e.sous = 1; e.bilan = null; e.vol = null; e.volRes = null; e.vols = 0; e.gagnante = null; e.rev = null;
  e.base = {}; e.lent = {}; e.detail = {}; e.cpt = {}; e.rep = {}; e.perdu = {}; e.gagne = {}; e.rappel = null;
  for (const j of ctx.joueurs) { e.base[j.id] = 0; e.lent[j.id] = 0; e.detail[j.id] = []; }
  if (e.ep === 6) return poser(e, ctx); // la phase 'theme' sert d'ouverture à la finale
  // Phase 'intro' : la télé écrit l'épreuve au tableau et montre sa règle ; aucune action n'est possible.
  e.annonce = intro(e); e.evt++;
  passer(e, 'intro', Math.round(borne(1500 + 60 * e.annonce.length, 5500, 9000)), ctx);
}
function reveler(e, ctx, rev, annonce) { e.rev = rev; e.evt++; passer(e, 'revele', e.ep === 7 ? REVELE_VIF : REVELE, ctx); e.annonce = annonce; }

// Vrais choix, notés pour LAIP au jugement, sans effet sur le jeu : mise posée par le joueur (jamais le « prudent » par défaut),
// rival visé par le vol, coéquipier cadenassé. Rien s'il n'y avait qu'une possibilité.
function retenir(ctx, id, quoi, options, valeur) {
  if (typeof ctx.noterChoix === 'function' && options.length > 1 && options.includes(valeur)) ctx.noterChoix(id, quoi, options, valeur);
}
// Espérances, p étant la chance d'avoir juste. Sans réponse : 0.
// Pari : Prudent +2/−1 donne 3p−1, Sûr +3/−3 donne 6p−3, égales à p = 2/3 ; au hasard (1/4) : −0,25 et −1,5.
// Vol et Drapeaux : +2/−1, au hasard −0,25. Rafale, deux choix : +1/−1, 2p−1, au hasard 0.
// Finale : Prudent +4/−2 (6p−2), Audacieux +6/−6 (12p−6), égales à p = 2/3.
// Conseil : +3/−2 pour toute l'équipe, 5p−2, rentable dès p = 0,4 ; au hasard −0,75.
// Énigme, par indice : +4/−2, +3/−2, +2/−1, +1/−1. Au hasard : −0,5, −0,75, −0,25, −0,5. Répondre au premier indice vaut mieux
// que d'attendre le dernier (presque sûr, environ +0,9) dès une chance sur deux ; en dessous, il faut attendre.
// Ce sont des points de base : finirManche ramène le dernier de la table à zéro s'il est au-dessus,
// la même somme retirée à tous, ce qui ne change ni les écarts ni les points d'égalité des mises.
const ENIGME = [[4, -2], [3, -2], [2, -1], [1, -1]];
function resoudreQcm(e, ctx) {
  const m = e.ep, f = fiche(e.q.src, e.q.i), bonne = e.q.ordre.indexOf(0), rev = { type: 'qcm', bonne, reponses: {}, pts: {} }, choixEq = {};
  if (m === 4) e.volJuste = [];
  // Au Conseil, la réponse d'équipe est la plus votée ; à égalité, celle dont le dernier vote est arrivé le plus tôt.
  if (m === 12) {
    for (const t of ['plume', 'gomme']) {
      const v = {}; for (const j of ctx.joueurs) { const r = e.rep[j.id]; if (e.equipe[j.id] === t && r && r.c !== undefined) { const x = v[r.c] || (v[r.c] = { n: 0, t: 0 }); x.n++; x.t = Math.max(x.t, r.t); } }
      const l = Object.keys(v).sort((a, b) => v[b].n - v[a].n || v[a].t - v[b].t); choixEq[t] = l.length ? +l[0] : null;
    }
    rev.equipes = choixEq;
  }
  for (const j of ctx.joueurs) {
    const id = j.id, r = e.rep[id], c = m === 12 ? choixEq[e.equipe[id]] : r && r.c;
    if (r && r.c !== undefined) rev.reponses[id] = { c: r.c, m: null, k: r.k };
    if (c === undefined || c === null) { rev.pts[id] = 0; noter(e, id, 0, 'pas joué', e.total, null); continue; }
    const ok = c === bonne, mise = m === 1 ? r.m : m === 6 ? (e.miseF[id] ? e.miseF[id].m : 'prudent') : null, mot = ok ? 'juste' : 'faux';
    if (m === 1 && r.mp) retenir(ctx, id, 'mise', ['prudent', 'sur'], mise);
    if (m === 6 && e.miseF[id]) retenir(ctx, id, 'mise finale', ['prudent', 'audacieux'], mise);
    let p, txt = mot;
    if (m === 1) { p = mise === 'sur' ? (ok ? 3 : -3) : (ok ? 2 : -1); txt = mot + (mise === 'sur' ? ' (Sûr)' : ' (Prudent)'); }
    else if (m === 6) { p = mise === 'audacieux' ? (ok ? 6 : -6) : (ok ? 4 : -2); txt = (mise === 'audacieux' ? 'Audacieux, ' : 'Prudent, ') + mot; }
    else if (m === 7) p = ok ? 1 : -1;
    else if (m === 11) { p = ENIGME[r.k][ok ? 0 : 1]; txt = mot + ' à l’indice ' + (r.k + 1); }
    else if (m === 12) { p = ok ? 3 : -2; txt = 'équipe : ' + mot; }
    else { p = ok ? 2 : -1; if (ok && m === 4) e.volJuste.push(id); }
    if (rev.reponses[id]) rev.reponses[id].m = mise;
    rev.pts[id] = p; noter(e, id, p, txt, r && r.t !== undefined ? r.t : e.total, ok ? 'ok' : 'faux');
  }
  e.rappel = { q: m === 11 ? MYSTERES[e.q.i][2][3] : f.q, r: m === 13 ? cap(ORIGINES[e.q.i][3]) : f.choix[0] };
  reveler(e, ctx, rev, m === 13 ? 'Le mot vient ' + ORIGINES[e.q.i][3] + '.' : (m === 11 ? 'C’était ' : 'La bonne réponse : ') + f.choix[0] + '.');
}
// Classement : gain = arrondi de 3×(n−rang)/(n−1) : 3 au premier, 0 au dernier. Qui n'a pas joué finit dernier.
function barème(n, rang) { return n > 1 ? Math.round(3 * (n - rang) / (n - 1)) : 3; }
function classer(e, ctx, rev, ec, dire, mesure) {
  const js = ctx.joueurs;
  for (const j of js) {
    const r = e.rep[j.id], rang = r ? 1 + js.filter((k) => ec[k.id] < ec[j.id]).length : js.length, p = r ? barème(js.length, rang) : 0;
    rev.pts[j.id] = p; noter(e, j.id, p, r ? dire(j.id, r) : 'pas joué', r ? r.t : e.total, r ? 'ok' : null, r ? mesure(j.id) : 0);
  }
}
function resoudreEst(e, ctx) {
  const E = ESTIM[e.eid], rev = { type: 'est', vraie: E[1], unite: E[2], valeurs: {}, ecarts: {}, pts: {} }, ec = {};
  for (const j of ctx.joueurs) { const r = e.rep[j.id]; ec[j.id] = r ? Math.abs(r.v - E[1]) / E[1] : Infinity; if (r) { rev.valeurs[j.id] = r.v; rev.ecarts[j.id] = Math.round(ec[j.id] * 1000) / 10; } }
  // Une réponse absurde ne doit pas fausser la moyenne du bilan : l'écart y est compté 100 % au plus.
  classer(e, ctx, rev, ec, (id, r) => nombre(r.v) + ' ' + E[2] + (ec[id] === 0 ? ', pile juste' : ', à ' + fmt(ec[id] * 100, 1) + ' % près'), (id) => Math.min(100, ec[id] * 100));
  e.rappel = { q: E[0], r: nombre(E[1]) + ' ' + E[2] };
  reveler(e, ctx, rev, 'Réponse : ' + nombre(E[1]) + ' ' + E[2] + '.');
}
function resoudreAnnee(e, ctx) {
  const A = ANNEES[e.aid], [mi, ma] = regleAn(A[1]), rev = { type: 'annee', vraie: A[1], min: mi, max: ma, valeurs: {}, ecarts: {}, pts: {} }, ec = {}, ans = (n) => n + (n > 1 ? ' ans' : ' an');
  for (const j of ctx.joueurs) { const r = e.rep[j.id]; ec[j.id] = r ? Math.abs(r.v - A[1]) : Infinity; if (r) { rev.valeurs[j.id] = r.v; rev.ecarts[j.id] = ec[j.id]; } }
  classer(e, ctx, rev, ec, (id, r) => anTxt(r.v) + (ec[id] ? ', à ' + ans(ec[id]) + ' près' : ', pile juste'), (id) => ec[id]);
  e.rappel = { q: A[0], r: anTxt(A[1]) };
  reveler(e, ctx, rev, A[0] + ' : ' + anTxt(A[1]) + '.');
}
function resoudrePunaise(e, ctx) {
  const L = lieu(e), c = versCarte(e, L[2], L[3]), rev = { type: 'carte', cible: { x: c[0], y: c[1], nom: L[0] }, punaises: {}, pts: {} }, d = {};
  for (const j of ctx.joueurs) { const r = e.rep[j.id]; d[j.id] = r ? Math.round(km(versTerre(e, r.x, r.y), [L[2], L[3]])) : Infinity; if (r) rev.punaises[j.id] = { x: r.x, y: r.y, km: d[j.id] }; }
  classer(e, ctx, rev, d, (id) => 'à ' + fmt(d[id]) + ' km', (id) => d[id]);
  e.rappel = { q: ouEst(L[0]), r: L[0] + ', ' + L[1] };
  reveler(e, ctx, rev, L[0] + ', c’est ici !');
}
// Cartes bien placées − 1, de −1 à 3. Au hasard, une carte sur quatre tombe juste en moyenne : espérance 0.
function resoudreFrise(e, ctx) {
  const F = FRISES[e.fid], val = (pos) => F[2][e.fordre[pos]][1], vrai = [0, 1, 2, 3].sort((a, b) => val(a) - val(b));
  const rev = { type: 'frise', vraiOrdre: vrai, dates: e.fordre.map((k) => F[2][k][2]), ordres: {}, bien: {}, pts: {} };
  for (const j of ctx.joueurs) {
    const r = e.rep[j.id];
    if (!r || !r.o.length) { rev.pts[j.id] = 0; noter(e, j.id, 0, 'pas joué', e.total, null); continue; }
    const bien = r.o.filter((pos, i) => vrai[i] === pos).length, p = bien - 1;
    rev.ordres[j.id] = r.o.slice(); rev.bien[j.id] = bien; rev.pts[j.id] = p;
    noter(e, j.id, p, bien + (bien > 1 ? ' cartes' : ' carte') + ' sur 4 bien placée' + (bien > 1 ? 's' : '') + (r.o.length < 4 ? ' (frise incomplète)' : ''), r.t, bien ? 'ok' : 'faux', bien);
  }
  e.rappel = { q: F[0] + ', ' + F[1], r: vrai.map((pos) => F[2][e.fordre[pos]][0] + ' (' + F[2][e.fordre[pos]][2] + ')').join(' → ') };
  reveler(e, ctx, rev, 'Voici le bon ordre.');
}
function apresRevele(e, ctx) { return e.ep === 4 ? ouvrirVol(e, ctx) : suite(e, ctx); }
function suite(e, ctx) { if (e.sous < e.nb) { e.sous++; e.vol = null; return poser(e, ctx); } return finirManche(e, ctx); }
// Le vol déplace 1 point du rival vers le voleur : somme nulle. Au plus 2 points perdus par joueur et par vol.
function ouvrirVol(e, ctx) {
  const voleurs = e.volJuste.filter((id) => ici(ctx, id) && ctx.joueurs.some((k) => e.equipe[k.id] !== e.equipe[id]));
  if (!voleurs.length) return suite(e, ctx);
  e.vols++; e.vol = { voleurs, gardiens: ctx.joueurs.map((j) => j.id).filter((id) => !e.volJuste.includes(id)), cibles: {}, cadenas: {}, res: [], n: 0 };
  passer(e, 'vol', Math.round(VOL * Math.max(1, RYTHMES[e.rythme].x)), ctx);
  e.annonce = 'Les bons élèves volent ! Les autres, posez un cadenas sur un coéquipier.';
}
function resoudreVol(e, ctx) {
  const V = e.vol, verrous = {}, perdu = {}, utile = {}, voles = {}, nom = (id) => ctx.nom(id);
  const camp = (id, meme) => ctx.joueurs.filter((j) => e.equipe[j.id] && (e.equipe[j.id] === e.equipe[id]) === meme).map((j) => j.id);
  for (const id of V.voleurs) if (ici(ctx, id) && V.cibles[id]) retenir(ctx, id, 'vol', camp(id, false), V.cibles[id].id);
  for (const g of V.gardiens) if (ici(ctx, g) && V.cadenas[g]) retenir(ctx, g, 'cadenas', camp(g, true), V.cadenas[g]);
  for (const g of V.gardiens) { const c = V.cadenas[g]; if (ici(ctx, g) && c && ici(ctx, c)) (verrous[c] = verrous[c] || []).push(g); }
  // Le premier à viser passe le premier ; deux voleurs du même instant sont départagés au sort, jamais par leur place à la table.
  const tir = {}; for (const id of V.voleurs) tir[id] = ctx.alea();
  const ordre = V.voleurs.filter((id) => ici(ctx, id) && V.cibles[id] && ici(ctx, V.cibles[id].id))
    .sort((a, b) => V.cibles[a].t - V.cibles[b].t || tir[a] - tir[b]);
  for (const id of ordre) {
    const c = V.cibles[id].id; let res;
    if (verrous[c] && verrous[c].length) { utile[verrous[c].shift()] = true; res = 'cadenas'; e.detail[c].push('sauvé par un cadenas'); }
    else if ((perdu[c] || 0) >= 2) res = 'vide';
    else { perdu[c] = (perdu[c] || 0) + 1; e.perdu[c] = (e.perdu[c] || 0) + 1; e.gagne[id] = (e.gagne[id] || 0) + 1; e.base[c]--; e.base[id]++; res = 'vole'; (voles[c] = voles[c] || []).push(nom(id)); }
    V.res.push({ de: id, vers: c, res });
    e.detail[id].push(res === 'vole' ? 'a volé ' + nom(c) : res === 'cadenas' ? nom(c) + ' était cadenassé' : nom(c) + ' avait les poches vides');
  }
  for (const id of V.voleurs) if (ici(ctx, id) && !ordre.includes(id)) e.detail[id].push('n’a volé personne');
  for (const g of V.gardiens) if (ici(ctx, g)) { const c = V.cadenas[g]; e.detail[g].push(c ? 'cadenas sur ' + (c === g ? 'soi' : nom(c)) + (utile[g] ? ', qui a servi' : '') : 'pas de cadenas'); }
  for (const c in voles) e.detail[c].push('détroussé par ' + voles[c].join(' et '));
  e.volRes = { res: V.res, cadenas: V.cadenas }; e.evt++;
  const vole = V.res.filter((r) => r.res === 'vole').length;
  e.annonce = vole ? (vole > 1 ? vole + ' vols réussis !' : 'Un vol réussi !') : V.res.length ? 'Tout est bloqué, rien ne passe.' : 'Personne n’a osé voler.';
  passer(e, 'butin', BUTIN, ctx);
}

function finirManche(e, ctx) {
  const js = ctx.joueurs, m = e.ep, n = js.length, nom = (id) => ctx.nom(id), derniere = e.manche >= e.prog.length;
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
    const r = resume(e, j.id), parts = [r];
    if (g === e.equipe[j.id]) parts.push('bonus ' + e.noms[g]);
    // Le bilan dit pourquoi un pari gagné peut valoir 0 : le plancher retire la même somme à toute la table.
    if (bruts[i] !== gains[i]) parts.push(nul ? signe(bruts[i]) + ' annulé : égalité générale'
      : gains[i] === 0 ? signe(bruts[i]) + ' ramené à 0 : dernière place'
      : signe(bruts[i]) + '\u00a0−\u00a0' + fmt(plancher) + ' : le dernier ne marque pas');
    e.points[j.id] = (e.points[j.id] || 0) + gains[i];
    return { id: j.id, place: 1 + gains.filter((x) => x > gains[i]).length, valeur: r === 'pas joué' && parts.length === 1 ? r : cap(parts.join(', ')), gain: gains[i], base: bruts[i], role: e.noms[e.equipe[j.id]] };
  });
  // Pénalité de soirée : seulement pour le ou les derniers qui ont commis une vraie faute
  // (points de base négatifs, ou vol effectivement subi), avec le motif tiré de ce qu'ils ont fait.
  // Une seule pénalité par manche : parmi les derniers fautifs, la base la plus basse, puis le plus lent.
  if (n >= 3 && haut > bas) {
    const fautifs = js.filter((j, i) => gains[i] === bas && fauteReelle(e, j.id)).map((j) => j.id);
    if (fautifs.length) {
      const b = (k) => e.base[k] || 0, l = (k) => e.lent[k] || 0;
      const pire = fautifs.reduce((a, k) => (b(k) < b(a) || (b(k) === b(a) && l(k) > l(a)) ? k : a));
      ctx.penaliser(pire, TITRES[m] + ' : ' + resume(e, pire));
    }
  }
  e.gagnante = g;
  e.bilan = { manche: e.manche, titre: titrer(e, js, gains, moy, g, nom), rappel: e.rappel || null, lignes };
  passer(e, 'resultat', derniere ? 7000 : 6000, ctx); e.evt++;
  e.annonce = e.bilan.titre;
  if (derniere) {
    const tot = {}; for (const t of ['plume', 'gomme']) tot[t] = moyenne(js.filter((j) => e.equipe[j.id] === t).map((j) => e.points[j.id]));
    e.vainqueur = tot.plume === null || tot.gomme === null || tot.plume === tot.gomme ? null : tot.plume > tot.gomme ? 'plume' : 'gomme';
    // Le dernier tableau dit qui gagne la partie, pas seulement la finale : les deux peuvent être différents.
    e.bilan.titre = e.vainqueur ? e.noms[e.vainqueur] + ' remporte la partie !' : 'Égalité parfaite entre ' + e.noms.plume + ' et ' + e.noms.gomme + ' !';
    e.annonce += '. ' + e.bilan.titre;
  }
}
function signe(x) { return (x > 0 ? '+' : '') + fmt(x); }
function fauteReelle(e, id) { return (e.base[id] || 0) < 0 || (e.ep === 4 && ((e.perdu || {})[id] || 0) > 0); }
function titrer(e, js, gains, moy, g, nom) {
  if (e.ep === 4) {
    if (!e.vols) return 'Personne n’a les mains assez propres';
    // Le titre vise le vrai perdant net (volé plus qu'il n'a volé), pas un voleur qui s'est fait rendre la monnaie.
    const p = e.perdu, gg = e.gagne, ids = Object.keys(Object.assign({}, p, gg)).filter((k) => js.some((j) => j.id === k));
    if (ids.length) {
      const net = (k) => (gg[k] || 0) - (p[k] || 0), pire = ids.reduce((a, b) => (net(b) < net(a) ? b : a));
      if (net(pire) < 0) return nom(pire) + ' se fait détrousser';
      return ids.length === 2 ? nom(ids[0]) + ' et ' + nom(ids[1]) + ' se volent mutuellement' : 'Œil pour œil : les vols s’annulent';
    }
    return 'Les cadenas claquent, rien ne passe';
  }
  const haut = Math.max(...gains), bas = Math.min(...gains), tete = js.filter((j, i) => gains[i] === haut), queue = js.filter((j, i) => gains[i] === bas);
  const PIQUE = { 5: ' connaît sa France', 6: ' brille en finale', 7: ' dégaine plus juste', 8: ' a la mémoire des dates', 9: ' fait le tour du monde', 10: ' hisse les couleurs', 11: ' perce le mystère', 13: ' a l’oreille des langues' };
  if (e.ep === 12 && g) return e.noms[g] + ' a eu de meilleurs débats';
  if (g && Math.abs(moy.plume - moy.gomme) >= 2 + e.nb / 2) return e.noms[g] + ' écrase ' + e.noms[autreEq(g)];
  if (tete.length === 1 && haut > bas) return nom(tete[0].id) + (PIQUE[e.ep] || ' rafle la mise');
  if (queue.length === 1 && bas < 0) return nom(queue[0].id) + ' finit au piquet';
  if (g) return e.noms[g] + ' devance ' + e.noms[autreEq(g)];
  return 'Match nul en classe';
}
const indice = (e, ctx) => Math.min(3, Math.floor((ctx.maintenant - e.debut) / (e.total / 4)));

const jeu = {
  cadence: 4,
  creer(ctx) {
    const e = { phase: 'equipes', manche: 0, ep: 0, nb: 1, sous: 1, equipe: {}, points: {}, evt: 0, bilan: null, rev: null, vol: null, volRes: null, rep: {}, miseF: {}, cpt: {},
      annonce: 'Formez vos équipes, donnez-leur un nom et votez pour la durée !', tour: 0, vainqueur: null, brouillon: {}, dejaRep: [], perdu: {}, gagne: {} };
    // Nombre impair : l'équipe qui reçoit le joueur en plus est tirée au sort.
    const dec = ctx.alea() < 0.5 ? 0 : 1, pile = (l) => ctx.melanger(l.map((_, i) => i));
    ctx.melanger(ctx.joueurs).forEach((j, i) => { e.equipe[j.id] = (i + dec) % 2 ? 'gomme' : 'plume'; e.points[j.id] = 0; });
    e.parTheme = THEMES.map((_, t) => ctx.melanger(QCM.map((q, i) => i).filter((i) => QCM[i][0] === t)));
    e.themes = pile(THEMES); // les thèmes alternent sans se répéter
    e.est = pile(ESTIM); e.fri = pile(FRISES); e.lie = pile(LIEUX); e.mon = pile(MONDE); e.raf = pile(RAFALE); e.ann = pile(ANNEES); e.dra = pile(DRAPEAUX); e.mys = pile(MYSTERES); e.con = pile(CONSEIL); e.ori = pile(ORIGINES);
    e.noms = { plume: 'Plume', gomme: 'Gomme' }; e.votes = {}; e.votesR = {}; e.veut = {}; e.refus = {}; e.pretL = {}; e.lobN = 0; e.duree = null; e.rythme = 'normal'; e.reglages = ''; e.prog = [];
    // Préparation : 90 s au plus, finie 1,5 s après que tout le monde s'est dit prêt.
    passer(e, 'equipes', 90000, ctx);
    return e;
  },
  action(e, id, a, ctx) {
    if (!a || typeof a !== 'object' || !e.equipe[id] || !ici(ctx, id)) return;
    const P = e.phase, t = ctx.maintenant - e.debut, num = (x) => typeof x === 'number' && isFinite(x);
    if (P === 'equipes') {
      if (a.type === 'equipe' && (a.t === 'plume' || a.t === 'gomme')) changer(e, ctx, id, a.t);
      else if (a.type === 'nomEquipe') {
        const q = e.equipe[id], s = nettoyerNom(a.txt) || EQ[q];
        // Nom déjà pris par l'autre équipe : refusé, et le téléphone le dit pendant 4 s.
        if (plat(s) === plat(e.noms[autreEq(q)])) { e.refus[id] = ctx.maintenant; return; }
        if (s === e.noms[q]) return;
        e.noms[q] = s; delete e.refus[id];
      } else if (a.type === 'duree' && ORDRE_D.includes(a.d)) e.votes[id] = a.d;
      else if (a.type === 'rythme' && ORDRE_R.includes(a.r)) e.votesR[id] = a.r;
      else if (a.type === 'pret') { if (a.v === false) delete e.pretL[id]; else e.pretL[id] = true; }
      else return;
      e.lobN++;
      // Un choix de dernière seconde repousse le départ : il est toujours compté, et tout le monde le voit.
      e.finA = ctx.joueurs.every((j) => e.pretL[j.id]) ? Math.min(e.finPrevue, ctx.maintenant + 1500) : e.finPrevue;
      return;
    }
    if (P === 'question' && a.type === 'reponse') {
      const r = e.rep[id] || { m: 'prudent' };
      const c = Number.isInteger(a.c) && a.c >= 0 && a.c < e.q.ordre.length, mi = e.ep === 1 && (a.m === 'prudent' || a.m === 'sur');
      if (!c && !mi) return;
      if (c) r.c = a.c; if (mi) { r.m = a.m; r.mp = true; } r.t = t; e.rep[id] = r;
    } else if (P === 'mystere' && a.type === 'reponse') {
      // On peut se raviser, mais au prix de l'indice en cours.
      if (!Number.isInteger(a.c) || a.c < 0 || a.c > 3 || (e.rep[id] && e.rep[id].c === a.c)) return;
      e.rep[id] = { c: a.c, k: indice(e, ctx), t };
    } else if (P === 'theme' && a.type === 'mise' && (a.m === 'prudent' || a.m === 'audacieux')) e.miseF[id] = { m: a.m, t };
    else if (P === 'nombre' && a.type === 'brouillon') {
      // Frappe en cours sur le pavé : seulement pour l'écran du joueur, jamais une réponse.
      if (typeof a.txt === 'string' && a.txt.length <= 12 && /^\d*(,\d*)?$/.test(a.txt)) e.brouillon[id] = a.txt;
      return;
    }
    else if (P === 'nombre' && a.type === 'nombre' && num(a.v) && a.v >= 0 && a.v < 1e10) e.rep[id] = { v: a.v, t };
    else if (P === 'annee' && a.type === 'annee' && num(a.v)) { const [mi, ma] = regleAn(ANNEES[e.aid][1]); e.rep[id] = { v: borne(Math.round(a.v), mi, ma), t, ok: a.ok === true }; }
    else if (P === 'frise' && a.type === 'frise') {
      const r = e.rep[id] || { o: [] };
      if (Array.isArray(a.ordre)) r.o = a.ordre.filter((x, i, l) => [0, 1, 2, 3].includes(x) && l.indexOf(x) === i).slice(0, 4);
      else if ([0, 1, 2, 3].includes(a.carte)) { const i = r.o.indexOf(a.carte); if (i >= 0) r.o.splice(i, 1); else r.o.push(a.carte); }
      else return;
      r.t = t; r.ok = false; e.rep[id] = r;
    } else if (P === 'carte' && a.type === 'punaise' && num(a.x) && num(a.y)) e.rep[id] = { x: borne(a.x, 0, 1000), y: borne(a.y, 0, e.ep === 9 ? HMONDE : HAUT), t, ok: false }; // la bouger retire la validation
    else if ((P === 'carte' || P === 'frise' || P === 'annee') && a.type === 'valide') {
      const r = e.rep[id]; if (!r || (P === 'frise' && r.o.length < 4)) return; r.ok = a.v !== false;
    } else if (P === 'vol' && e.vol) {
      const V = e.vol, c = a.id;
      if (a.type === 'cible' && V.voleurs.includes(id)) {
        if (c === null) delete V.cibles[id];
        else if (typeof c === 'string' && ici(ctx, c) && e.equipe[c] && e.equipe[c] !== e.equipe[id]) { if (V.cibles[id] && V.cibles[id].id === c) return; V.cibles[id] = { id: c, t }; }
        else return;
        V.n++;
      } else if (a.type === 'cadenas' && V.gardiens.includes(id) && typeof c === 'string' && ici(ctx, c) && e.equipe[c] === e.equipe[id]) V.cadenas[id] = c;
      return;
    } else return;
    verifierFin(e, ctx);
  },
  tic(e, dt, ctx) {
    if (e.phase === 'mystere' && ctx.maintenant < e.finA) { const k = indice(e, ctx), s = MYSTERES[e.q.i][2][k]; if (e.annonce !== s) e.annonce = s; } // chaque indice est lu quand il tombe
    if (e.phase === 'fin' || ctx.maintenant < e.finA) return;
    switch (e.phase) {
      case 'intro': return poser(e, ctx);
      case 'lecture': return ouvrir(e, ctx);
      case 'equipes': return demarrer(e, ctx);
      case 'question': case 'mystere': return resoudreQcm(e, ctx);
      case 'nombre': return resoudreEst(e, ctx);
      case 'annee': return resoudreAnnee(e, ctx);
      case 'frise': return resoudreFrise(e, ctx);
      case 'carte': return resoudrePunaise(e, ctx);
      case 'theme': return pose(e, ctx, 'qcm', piocher(e, e.themeF));
      case 'revele': return apresRevele(e, ctx);
      case 'vol': return resoudreVol(e, ctx);
      case 'butin': return suite(e, ctx);
      case 'resultat': if (e.manche >= e.prog.length) { e.phase = 'fin'; return; } return debutManche(e, ctx, e.manche + 1);
    }
  },
  vue(e, id, ctx) {
    const P = e.phase, m = e.ep, equipes = {}, tot = { plume: [], gomme: [] }, points = {};
    for (const j of ctx.joueurs) { equipes[j.id] = e.equipe[j.id]; points[j.id] = e.points[j.id] || 0; if (e.equipe[j.id]) tot[e.equipe[j.id]].push(points[j.id]); }
    const arr = (x) => (x === null ? null : Math.round(x * 10) / 10);
    const v = { phase: P, manche: Math.max(1, e.manche), manches: e.prog.length || 1, ep: m, titre: TITRES[m], sous: e.sous, sousTotal: e.nb,
      nomsEq: e.noms, reglages: e.reglages, reste: P === 'fin' ? null : Math.max(0, e.finA - ctx.maintenant), total: P === 'fin' ? null : e.total, annonce: e.annonce,
      bilan: P === 'resultat' || P === 'fin' ? e.bilan : null, decor: m === 4 ? 'nuit' : m === 5 ? 'carte' : m === 9 ? 'monde' : m === 6 ? 'finale' : 'classe',
      double: m === 6, equipes, moyennes: { plume: arr(moyenne(tot.plume)), gomme: arr(moyenne(tot.gomme)) }, points, evt: e.evt, prets: [], attend: [], consigne: '' };
    if (REPONSE.includes(P)) {
      v.prets = ctx.joueurs.filter((j) => pret(e, j.id)).map((j) => j.id);
      v.attend = ctx.joueurs.filter((j) => !pret(e, j.id)).map((j) => j.id);
    }
    if (id !== null) v.monEquipe = e.equipe[id] || null;
    const r = id !== null ? e.rep[id] : null, moi = id !== null;
    const qcm = () => { const f = fiche(e.q.src, e.q.i); v.src = e.q.src; v.qid = e.q.i; v.question = f.q; v.choix = e.q.ordre.map((k) => f.choix[k]); v.theme = f.theme; if (f.drapeau) v.drapeau = f.drapeau; };
    if (m === 5) v.carte = CARTE; else if (m === 9) v.carte = CARTE_MONDE;
    if (P === 'equipes') {
      const cpt = (votes, ordre) => { const n = {}; for (const d of ordre) n[d] = 0; for (const j of ctx.joueurs) if (n[votes[j.id]] !== undefined) n[votes[j.id]]++; return n; };
      v.lobby = { votes: cpt(e.votes, ORDRE_D), choix: choixDuree(e, ctx), votesR: cpt(e.votesR, ORDRE_R), choixR: choixRythme(e, ctx), n: e.lobN, veut: Object.keys(e.veut).filter((k) => ici(ctx, k)) };
      v.prets = ctx.joueurs.filter((j) => e.pretL[j.id]).map((j) => j.id);
      v.attend = ctx.joueurs.filter((j) => !e.pretL[j.id]).map((j) => j.id);
      if (moi) {
        v.lobby.monVote = e.votes[id] || null; v.lobby.monRythme = e.votesR[id] || null; v.lobby.pret = !!e.pretL[id]; v.lobby.libre = peutChanger(e, ctx, id, autreEq(e.equipe[id]));
        v.lobby.refus = e.refus[id] !== undefined && ctx.maintenant - e.refus[id] < 4000;
      }
      v.consigne = 'Prépare la partie';
    }
    else if (P === 'intro') { v.regle = REGLES[m]; v.combien = combien(m, e.nb); v.consigne = 'Écoute la règle'; if (e.manche === 1) v.debut = true; }
    else if (P === 'lecture') {
      // Ni réponses ni qid : seulement ce qui est lu à voix haute.
      const q = e.lect.quoi; v.quoi = q; v.consigne = 'Écoute bien la question';
      if (q === 'qcm') { const f = fiche(e.q.src, e.q.i); v.question = f.q; v.theme = f.theme; }
      else if (q === 'est') { v.question = ESTIM[e.eid][0]; v.unite = ESTIM[e.eid][2]; }
      else if (q === 'annee') v.question = ANNEES[e.aid][0];
      else if (q === 'frise') { v.titreFrise = FRISES[e.fid][0]; v.critere = FRISES[e.fid][1]; }
      else { const L = lieu(e); v.lieu = L[0]; v.indice = L[1]; v.question = ouEst(L[0]); }
      if (moi && m === 6) v.maMise = e.miseF[id] ? e.miseF[id].m : 'prudent';
    }
    else if (P === 'question') {
      qcm();
      v.consigne = m === 1 ? 'Choisis, puis mise Prudent ou Sûr' : m === 4 ? 'Juste, et tu pourras voler un rival' : m === 7 ? 'Vite, et juste !' : m === 10 ? 'À qui est ce drapeau\u202f?' : m === 12 ? 'Mettez-vous d’accord !' : m === 13 ? 'De quelle langue vient ce mot\u202f?' : 'Finale : mise ' + (moi && e.miseF[id] && e.miseF[id].m === 'audacieux' ? 'Audacieuse' : 'Prudente');
      if (moi) {
        v.maRep = r && r.c !== undefined ? r.c : null; v.maMise = m === 1 ? (r && r.mp ? r.m : null) : m === 6 ? (e.miseF[id] ? e.miseF[id].m : 'prudent') : null;
        // Au Conseil, on voit les votes de ses coéquipiers, jamais ceux d'en face.
        if (m === 12) { v.votes = {}; for (const j of ctx.joueurs) if (e.equipe[j.id] === e.equipe[id] && e.rep[j.id] && e.rep[j.id].c !== undefined) v.votes[j.id] = e.rep[j.id].c; }
      }
    } else if (P === 'mystere') {
      qcm(); const k = indice(e, ctx); v.indices = MYSTERES[e.q.i][2].slice(0, k + 1); v.gain = ENIGME[k][0]; v.perte = ENIGME[k][1]; v.consigne = 'Réponds maintenant, ou attends un indice';
      v.suivant = k < 3 ? Math.max(0, e.debut + (k + 1) * e.total / 4 - ctx.maintenant) : null;
      if (moi) { v.maRep = r ? r.c : null; v.monIndice = r ? r.k + 1 : null; v.monGain = r ? ENIGME[r.k] : null; }
    } else if (P === 'theme') {
      v.theme = THEMES[e.themeF]; v.consigne = 'Prudent ou Audacieux\u202f?';
      if (moi) v.maMise = e.miseF[id] ? e.miseF[id].m : null;
    } else if (P === 'nombre') {
      v.eid = e.eid; v.question = ESTIM[e.eid][0]; v.unite = ESTIM[e.eid][2]; v.consigne = 'Tape ton estimation';
      if (moi) { v.maValeur = r ? r.v : null; v.monBrouillon = e.brouillon[id] || ''; }
    } else if (P === 'annee') {
      const R = regleAn(ANNEES[e.aid][1]); v.aid = e.aid; v.question = ANNEES[e.aid][0]; v.min = R[0]; v.max = R[1]; v.consigne = 'Glisse jusqu’à la bonne année';
      if (moi) { v.maValeur = r ? r.v : null; v.monOk = !!(r && r.ok); }
    } else if (P === 'frise') {
      const F = FRISES[e.fid]; v.fid = e.fid; v.titreFrise = F[0]; v.critere = F[1]; v.cartes = e.fordre.map((k) => F[2][k][0]);
      v.consigne = 'Numérote les cartes, ' + F[1];
      if (moi) { v.monOrdre = r ? r.o.slice() : []; v.monOk = !!(r && r.ok); }
    } else if (P === 'carte') {
      const L = lieu(e); v.lid = e.lid; v.lieu = L[0]; v.indice = L[1]; v.question = ouEst(L[0]); v.consigne = L[0];
      if (moi) { v.maPunaise = r ? { x: r.x, y: r.y } : null; v.monOk = !!(r && r.ok); }
    } else if (P === 'vol') {
      const V = e.vol, cibles = {}; for (const k in V.cibles) cibles[k] = V.cibles[k].id;
      v.vol = { voleurs: V.voleurs.filter((k) => ici(ctx, k)), gardiens: V.gardiens.filter((k) => ici(ctx, k)), cibles, n: V.n };
      if (moi) {
        v.monRole = V.voleurs.includes(id) ? 'voleur' : 'gardien';
        v.maCible = cibles[id] || null; v.monCadenas = V.cadenas[id] || null;
        v.consigne = v.monRole === 'voleur' ? 'Vole un rival !' : 'Pose ton cadenas sur un coéquipier';
      }
    } else if (P === 'butin') { v.volRes = e.volRes; v.consigne = 'Le butin'; }
    else if (P === 'revele') {
      v.rev = e.rev; v.etape = Math.min(2, Math.floor((ctx.maintenant - e.debut) / (e.total / 3))); v.consigne = 'La réponse !';
      if (e.rev.type === 'qcm') { qcm(); v.note = m === 11 ? MYSTERES[e.q.i][2][3] : m === 13 && v.etape ? cap(ORIGINES[e.q.i][3]) : null; }
      else if (e.rev.type === 'est') { v.question = ESTIM[e.eid][0]; v.unite = ESTIM[e.eid][2]; }
      else if (e.rev.type === 'annee') { v.question = ANNEES[e.aid][0]; v.min = e.rev.min; v.max = e.rev.max; }
      else if (e.rev.type === 'frise') { const F = FRISES[e.fid]; v.titreFrise = F[0]; v.critere = F[1]; v.cartes = e.fordre.map((k) => F[2][k][0]); }
      else { v.lieu = e.rev.cible.nom; v.question = ouEst(v.lieu); }
    } else if (P === 'resultat' || P === 'fin') { v.gagnante = e.gagnante; v.vainqueur = e.manche >= e.prog.length ? e.vainqueur : null; v.derniere = e.manche >= e.prog.length; v.consigne = 'Résultat'; }
    return v;
  },
  // Le robot « sait » avec une chance de 0,25 + 0,7 × niveau ; habile, il mise gros seulement quand il sait.
  robot(v, id, ctx) {
    const n = ctx.niveau, P = v.phase;
    // Préparation : le robot garde l'équipe tirée, ne vote pas (les humains choisissent) et se dit prêt.
    if (P === 'equipes') return v.lobby && v.lobby.pret === false && v.total - v.reste > 2500 + 3000 * ctx.alea() ? { type: 'pret', v: true } : null;
    if (P !== 'vol' && !REPONSE.includes(P)) return null;
    const ecoule = v.total - v.reste;
    // Maladroit : répond entre 1 et 2 s. Habile : après 3 s, une chance sur quatre par seconde, donc vers 3 à 8 s.
    const tot = ecoule >= 1000 + 2000 * n && (ctx.alea() < 1 - 0.75 * n || v.reste < 3000);
    const sait = ctx.alea() < 0.25 + 0.7 * n, gauss = () => Math.sqrt(-2 * Math.log(1 - ctx.alea())) * Math.cos(2 * Math.PI * ctx.alea());
    if (P === 'question') {
      const bon = v.choix.indexOf(fiche(v.src, v.qid).choix[0]);
      if (v.ep === 12 && v.maRep !== null) { // passé la moitié du temps, il se range à l'avis de son équipe
        const cpt = {}; for (const k in v.votes) cpt[v.votes[k]] = (cpt[v.votes[k]] || 0) + 1;
        const tete = Object.keys(cpt).sort((a, b) => cpt[b] - cpt[a] || a - b)[0];
        return ecoule > v.total * 0.4 && +tete !== v.maRep ? { type: 'reponse', c: +tete } : null;
      }
      if (v.maRep !== null || !tot) return null;
      const a = { type: 'reponse', c: sait ? bon : ctx.entier(0, v.choix.length - 1) };
      if (v.ep === 1) a.m = ctx.alea() < n ? (sait ? 'sur' : 'prudent') : ctx.choisir(['prudent', 'sur']);
      return a;
    }
    if (P === 'mystere') {
      if (v.maRep !== null || !tot) return null; const k = v.indices.length, bon = v.choix.indexOf(MYSTERES[v.qid][0]);
      if (ctx.alea() < n * [0, 0.12, 0.25, 0.45, 0.8][k]) return { type: 'reponse', c: bon };
      return ctx.alea() < (1 - n) * 0.5 || (k === 4 && v.reste < 2500) ? { type: 'reponse', c: ctx.entier(0, 3) } : null;
    }
    if (P === 'theme') {
      if (v.maMise || !tot) return null;
      const mien = v.moyennes[v.monEquipe], autre = v.moyennes[autreEq(v.monEquipe)], mene = autre !== null && mien < autre - 3;
      return { type: 'mise', m: ctx.alea() < n ? (0.25 + 0.7 * n >= 2 / 3 || mene ? 'audacieux' : 'prudent') : ctx.choisir(['prudent', 'audacieux']) };
    }
    if (P === 'nombre') {
      if (v.maValeur !== null || !tot) return null;
      const vrai = ESTIM[v.eid][1], x = vrai * Math.exp(gauss() * (1.2 * (1 - n) + 0.05));
      return { type: 'nombre', v: vrai >= 20 ? Math.round(x) : Math.round(x * 100) / 100 };
    }
    if (P === 'annee') {
      if (v.maValeur !== null) return v.monOk ? null : { type: 'valide' };
      return tot ? { type: 'annee', v: borne(Math.round(ANNEES[v.aid][1] + gauss() * (v.max - v.min) * (0.35 * (1 - n) + 0.01)), v.min, v.max) } : null;
    }
    if (P === 'frise') {
      if (v.monOrdre.length === 4) return v.monOk ? null : { type: 'valide' };
      if (!tot) return null;
      const F = FRISES[v.fid][2], val = (t) => F.find((c) => c[0] === t)[1];
      let o = [0, 1, 2, 3].sort((a, b) => val(v.cartes[a]) - val(v.cartes[b]));
      const r = ctx.alea();
      if (r >= 2 * n) o = ctx.melanger(o);
      else if (r >= n) for (let k = ctx.entier(1, 2); k > 0; k--) { const i = ctx.entier(0, 3), j = (i + ctx.entier(1, 3)) % 4; const x = o[i]; o[i] = o[j]; o[j] = x; }
      return { type: 'frise', ordre: o };
    }
    if (P === 'carte') {
      if (v.maPunaise) return v.monOk ? null : { type: 'valide' };
      if (!tot) return null; const monde = v.ep === 9, L = (monde ? MONDE : LIEUX)[v.lid], c = (monde ? projM : proj)(L[2], L[3]), a = ctx.alea() * 2 * Math.PI;
      const d = (monde ? 8 + 250 * (1 - n) : (30 + 400 * (1 - n)) * K / 111.2) * (0.6 + 0.8 * ctx.alea());
      return { type: 'punaise', x: borne(c[0] + Math.cos(a) * d, 0, 1000), y: borne(c[1] + Math.sin(a) * d, 0, v.carte.hauteur) };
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
    delete e.veut[id];
    if (e.phase === 'equipes' && ctx.joueurs.length && ctx.joueurs.every((j) => e.pretL[j.id])) e.finA = Math.min(e.finA, ctx.maintenant + 1500);
    verifierFin(e, ctx); // le jeu n'attend pas l'absent
  },
};
