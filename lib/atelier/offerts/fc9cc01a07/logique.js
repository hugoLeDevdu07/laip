// Tortues Turbo, la grande version : quatorze circuits en 3D, trois par partie, votés par la table, dix objets, un en main et un en réserve.
// ---------- Les quatorze circuits (partie commune à la logique et à l'écran) ----------
// Tout est en mètres. Une tortue est repérée par s (le long de la piste) et y (en travers, positif à droite).
// seg : [longueur, virage en degrés (positif à droite), dénivelé]. vrilles : [début, fin, degrés], la piste se couche d'un côté puis de l'autre. haies : rangées de trois caisses. tremplins : toute la largeur.
// obst : [s, y, rayon]. tapis : bande turbo [s, y]. roule : [s, décalage] traverse la piste. jets : [s, y, décalage]. tonneaux : [début, fin, y, décalage].
// Les mécaniques propres à un lieu : cour, rails, flaques, glace, bonds, vents, laves, anneaux (formules plus bas).
// tours : [s, y, sens], un tourbillon. yeux : [début, fin, période, décalage], un portrait qui surveille. canons : [s, y, décalage]. dalles : [début, rangées], un pont qui s'effrite.
// champis : [s, y, rayon], un champignon de flipper qui renvoie. flips : [s, décalage], une paire de battes. bete : le prédateur du lieu [nom dessiné, en gros, quand il touche].
// saut : durée d'un saut en ms. but : les mots de l'arrivée. meca : ce qu'il faut savoir, dit avant la course.
const DEMI = 4.5, CIRCUITS = [
  { nom: 'Plage du Club', bete: ['mouette', 'MOUETTE', 'Mouette !'], icone: '🏖️', danger: 'BALLON', cause: 'Ballon !', meca: 'Des ballons traversent la piste : passe derrière.',
    seg: [[22, 0, 0], [34, 75, -1.6], [18, 0, -0.4], [40, -130, -0.6], [20, 0, 1.2], [32, 80, -1.4], [22, 0, -0.4], [30, -60, -0.6], [22, 0, -0.2]],
    haies: [18, 44, 69, 100, 124, 158, 184, 210], tremplins: [116, 200],
    obst: [[31, 2.2, 0.75], [38, -2.4, 0.75], [54, 0, 0.75], [62, 3, 0.75], [80, -2.8, 0.75], [88, 1.4, 0.75], [108, -1, 0.75], [139, 2.9, 0.75], [148, -1.8, 0.75], [170, 0.6, 0.75], [177, -3.2, 0.75], [193, 2.4, 0.75], [220, -1.2, 0.75], [228, 2.6, 0.75]],
    tapis: [[50, -3], [92, 3.2], [143, -3.2], [188, 3.3]], roule: [[74, 0], [131, 1400], [165, 2600], [214, 700]], jets: [], tonneaux: [] },
  { nom: 'Grotte aux cristaux', bete: ['chauve', 'CHAUVE-SOURIS', 'Chauve-souris !'], icone: '💎', danger: 'ROCHER', cause: 'Rocher !', meca: 'Quand un geyser bouillonne, il va jaillir : écarte-toi.',
    seg: [[20, 0, 0], [30, -70, -1.2], [16, 0, 0], [34, 110, -1.4], [24, -40, 0.8], [26, -60, 0], [24, 0, -1.2], [36, 120, -1], [32, -60, -0.8]],
    haies: [17, 40, 64, 90, 113, 141, 168, 198, 224], tremplins: [106, 181],
    obst: [[28, -2, 0.8], [34, 2.6, 0.8], [51, 0.4, 0.8], [58, -3, 0.8], [73, 2.8, 0.8], [81, -1.2, 0.8], [98, 3, 0.8], [121, -2.6, 0.8], [129, 1, 0.8], [149, 3, 0.8], [156, -2.2, 0.8], [175, 1.8, 0.8], [191, -2.8, 0.8], [208, 1.6, 0.8], [216, -1.6, 0.8], [233, 2.8, 0.8]],
    tapis: [[55, 3.2], [85, 3.2], [134, -3.2], [204, -3.2]], roule: [[125, 0], [212, 1800]],
    jets: [[46, -1.8, 0], [47, 2.2, 1500], [77, 0.4, 700], [102, -1.6, 2200], [146, -0.4, 300], [162, 2.4, 1900], [186, 0, 1100], [229, -1.6, 0]], tonneaux: [] },
  { nom: 'Port des néons', bete: ['pelican', 'PÉLICAN', 'Pélican !'], icone: '🌃', danger: 'BOUÉE', cause: 'Bouée !', meca: 'Des tonneaux remontent la spirale vers toi.',
    seg: [[22, 0, 0], [22, -50, -0.6], [18, 0, 0], [92, 400, -6.2], [20, 0, 0], [30, -80, -0.6], [24, 0, 0], [26, 40, -0.4]],
    haies: [17, 41, 66, 88, 112, 136, 163, 188, 214, 238], tremplins: [58, 206],
    obst: [[30, 2.4, 0.8], [36, -2.6, 0.8], [50, 0.4, 0.8], [76, 2.8, 0.8], [83, -1.6, 0.8], [97, 0.8, 0.8], [105, -3, 0.8], [122, 2.2, 0.8], [130, -1.4, 0.8], [148, 3, 0.8], [156, -2, 0.8], [171, 1.2, 0.8], [180, -3, 0.8], [196, 2.8, 0.8], [221, -0.8, 0.8], [230, 2.6, 0.8]],
    tapis: [[46, -3.2], [80, 3.4], [126, -3.2], [175, 3.2], [226, -3.2]], roule: [[144, 900], [184, 2600]],
    jets: [], tonneaux: [[56, 24, -2.6, 0], [56, 24, 1.6, 2300], [134, 92, 0, 900], [134, 92, 3, 3600], [204, 162, -2.2, 0], [204, 162, 2.4, 2600], [204, 162, 0, 4400]] },
  { nom: 'Récif englouti', bete: ['requin', 'REQUIN', 'Requin !'], icone: '🐠', danger: 'OURSIN', cause: 'Oursin !', meca: 'Reste dans le courant clair : il te porte. Les méduses font rebondir.', but: ['LE GRAND BLEU', 'AU LARGE !', 'au large', 'du large'],
    seg: [[22, 0, 0], [32, -85, -1.4], [18, 0, 0], [40, 140, -1.6], [24, -50, 1], [30, -95, -1.2], [22, 30, 0], [34, 80, -1.4], [22, 0, -1]],
    haies: [17, 42, 67, 94, 124, 150, 177, 206, 230], tremplins: [109, 194],
    obst: [[30, 2.8, 0.8], [37, -1.2, 0.8], [54, 0.2, 0.8], [76, -2.8, 0.8], [84, 2.2, 0.8], [101, -0.6, 0.8], [134, 2.4, 0.8], [142, -2.6, 0.8], [160, 0, 0.8], [169, -3, 0.8], [185, 2.6, 0.8], [214, -2.2, 0.8], [222, 2.6, 0.8]],
    tapis: [[60, -3.2], [172, 3.2]], roule: [[72, 0], [146, 1700], [226, 900]], jets: [], tonneaux: [],
    cour: [[24, 66, 0.6, 2.4, 42], [74, 104, -0.4, 2.3, 34], [126, 188, 0.4, 2.5, 46], [204, 238, 0, 2.4, 38]], bonds: [[50, 3.1, 0.8], [88, -2.9, 0.8], [156, 3, 0.8], [218, 0.2, 0.8]] },
  { nom: 'Banquet des géants', bete: ['guepe', 'GUÊPE', 'Guêpe !'], icone: '🍣', danger: 'OLIVE', cause: 'Olive !', meca: 'Tapis à sushis : prends la file verte, elle change toutes les 4 secondes.', but: ['LE PUNCH', 'DANS LE PUNCH !', 'dans le punch', 'du punch'],
    seg: [[24, 0, 0], [30, 80, 0], [22, 0, 0], [34, -115, 0], [26, 0, 0], [32, 100, 0], [24, 0, 0], [34, -80, 0], [22, 0, -0.9]],
    haies: [18, 45, 78, 104, 131, 152, 182, 208, 232], tremplins: [96, 196],
    obst: [[30, -2.6, 0.8], [38, 1.6, 0.8], [51, -1, 0.8], [84, 3, 0.8], [89, -1.8, 0.8], [111, 0.4, 0.8], [118, -3, 0.8], [146, 2.6, 0.8], [158, -1.4, 0.8], [188, 0.2, 0.8], [214, -2.8, 0.8], [221, 1.8, 0.8], [239, -0.6, 0.8]],
    tapis: [[48, 3.2], [114, 3.2], [203, -3.2]], roule: [[82, 0], [150, 2300], [217, 1200]], jets: [], tonneaux: [[128, 100, -2.4, 0], [128, 100, 2.2, 2800]],
    rails: [[54, 75, 4000, 0], [160, 180, 4000, 1300]], flaques: [[34, -0.4, 1.5], [87, 0.8, 1.6], [136, -2, 1.6], [141, 1.9, 1.5], [211, 0.6, 1.6], [226, -2.2, 1.6], [236, 2.4, 1.5]] },
  { nom: 'Banquise aux aurores', bete: ['harfang', 'HARFANG', 'Harfang !'], icone: '🐧', danger: 'PINGOUIN', cause: 'Pingouin !', meca: 'Ça glisse ! Tiens un virage jusqu’aux étincelles, puis relâche : turbo.',
    seg: [[22, 0, 0], [36, 100, -1.6], [16, 0, 0], [44, -165, -1.8], [22, 0, 0.8], [40, 150, -1.8], [20, 0, 0], [28, -60, -0.8], [22, 0, -0.4]],
    haies: [17, 41, 66, 92, 118, 144, 172, 198, 224], tremplins: [128, 210],
    obst: [[28, -2.8, 0.8], [35, 1, 0.8], [52, -1.4, 0.8], [59, 3, 0.8], [76, -3, 0.8], [85, 1.6, 0.8], [101, -0.4, 0.8], [110, 3, 0.8], [152, -2.4, 0.8], [161, 1.8, 0.8], [180, -0.6, 0.8], [189, 3, 0.8], [220, -2.8, 0.8], [234, 1.4, 0.8]],
    tapis: [[62, -3.2], [122, 3.2], [203, -3.2]], roule: [[48, 0], [80, 1500], [138, 2900], [185, 800], [230, 2100]], jets: [], tonneaux: [], glace: [[22, 60], [74, 120], [140, 182], [192, 206]] },
  { nom: 'Îles du ciel', bete: ['aigle', 'AIGLE', 'Aigle !'], icone: '🎈', danger: 'ORAGE', cause: 'Foudre !', meca: 'La manche à air annonce la rafale : contre-braque. Rebondis sur les nuages.', but: ['LE LAC DU CIEL', 'DANS LE LAC !', 'au lac', 'du lac'], penche: 2.6, saut: 1250,
    seg: [[22, 0, 0], [32, -70, 1.2], [26, 0, -1.6], [40, 150, -2], [22, 0, 1.4], [44, -170, -2.6], [22, 0, 0.6], [30, 70, -1.6], [20, 0, -0.6]],
    haies: [17, 40, 71, 96, 119, 146, 172, 199, 233], tremplins: [58, 132, 212],
    obst: [[28, 2.4, 0.8], [35, -2.2, 0.8], [47, 0.2, 0.8], [78, -2.8, 0.8], [87, 1, 0.8], [104, -1, 0.8], [112, 2.8, 0.8], [152, 0.4, 0.8], [160, -2.8, 0.8], [180, 2.6, 0.8], [189, -1, 0.8], [226, -2.6, 0.8], [240, 2.4, 0.8]],
    tapis: [[51, 3.2], [165, 3.2]], roule: [[83, 0], [156, 2000], [229, 1100]], jets: [], tonneaux: [],
    vents: [[24, 54, 4600, 0], [74, 116, 4600, 1700], [144, 196, 4600, 3000], [222, 246, 4600, 900]], bonds: [[44, -3, 0.85], [92, 3, 0.85], [108, -3, 0.85], [176, -2.8, 0.85], [186, 2.4, 0.85]] },
  { nom: 'Volcan furieux', bete: ['dragon', 'DRAGON', 'Dragon !'], icone: '🌋', danger: 'BOMBE', cause: 'Bombe !', meca: 'Le sol rougit d’un côté ? La lave y monte : passe de l’autre.', but: ['LE LAGON', 'AU LAGON !', 'au lagon', 'du lagon'],
    seg: [[22, 0, 0], [30, 75, 0.6], [34, -130, -1.6], [20, 0, 0], [44, 175, -2.2], [20, 0, 0], [36, -140, -1.8], [22, 40, -0.8], [22, 0, -0.6]],
    haies: [17, 39, 64, 90, 117, 142, 169, 196, 226], tremplins: [100, 182],
    obst: [[28, -2.6, 0.8], [34, 2, 0.8], [57, -3.2, 0.8], [72, 0, 0.8], [96, 3, 0.8], [111, -2.6, 0.8], [124, 0.2, 0.8], [148, -3, 0.8], [155, 1.6, 0.8], [176, -1.4, 0.8], [203, 0, 0.8], [232, -2.4, 0.8], [238, 2.6, 0.8]],
    tapis: [[70, 3.2], [150, 3.2], [191, -3.2]], roule: [[31, 0], [87, 1900], [139, 600], [229, 2700]],
    jets: [[74, -2.6, 0], [94, -1.2, 1700], [145, 0, 900], [173, 2.6, 2500], [201, -3, 300]], tonneaux: [], laves: [[42, 62, 5200, 0], [118, 137, 5200, 1900], [158, 170, 5200, 3400], [206, 224, 5200, 800]] },
  { nom: 'Route des étoiles', bete: ['soucoupe', 'SOUCOUPE', 'Soucoupe !'], icone: '🪐', danger: 'MÉTÉORE', cause: 'Météore !', meca: 'Sauts géants : vise l’anneau en l’air, il donne un turbo. Et la piste se couche !', but: ['LA VOIE LACTÉE', 'VOIE LACTÉE !', 'à la Voie lactée', 'de la Voie lactée'], penche: 4, saut: 1700,
    seg: [[24, 0, 0], [40, 90, 1.5], [24, 0, -1], [34, -120, -2], [40, 0, 0], [36, 140, -1.6], [24, 0, 1], [30, -70, -1.4], [20, 0, -0.5]],
    vrilles: [[14, 80, 28], [114, 184, -28]],
    haies: [18, 44, 73, 101, 126, 152, 181, 208, 246], tremplins: [82, 192, 228],
    obst: [[30, 2.6, 0.8], [38, -2.4, 0.8], [52, 0.6, 0.8], [60, -3, 0.8], [68, 2.8, 0.8], [106, -0.4, 0.8], [115, 2.8, 0.8], [133, -2.6, 0.8], [142, 1.4, 0.8], [159, -1.2, 0.8], [168, 3, 0.8], [175, -2.8, 0.8], [215, 0.8, 0.8], [252, -2.6, 0.8]],
    tapis: [[56, 3.2], [120, -3.2], [146, 3.2], [221, -3.2]], roule: [[48, 0], [111, 1500], [163, 2700], [212, 600]], jets: [], tonneaux: [], anneaux: [[86.5, 2.4], [88.5, -2.4], [196, -2.4], [198, 2.6], [232, 0], [234.5, 2.8]] },
  { nom: 'Fosse aux lanternes', bete: ['baudroie', 'BAUDROIE', 'Baudroie !'], icone: '🔦', danger: 'NAUTILE', cause: 'Nautile !', meca: 'Tourbillons : passe du côté vert, il te lance. Le côté rouge te freine.', but: ['LE GRAND FOND', 'AU FOND !', 'au fond', 'du grand fond'],
    seg: [[22, 0, 0], [36, 110, -1.6], [16, 0, -0.4], [34, -130, -1.2], [20, 0, 0.8], [38, -90, -1.6], [18, 0, 0], [36, 120, -1.2], [24, 0, -0.8]],
    haies: [18, 43, 70, 96, 122, 149, 176, 202, 229], tremplins: [100, 190],
    obst: [[29, -2.8, 0.8], [47, 2.8, 0.8], [55, 3, 0.8], [65, -2.6, 0.8], [84, 0.4, 0.8], [106, 2.8, 0.8], [127, 1.6, 0.8], [143, -2.8, 0.8], [155, 3, 0.8], [171, 0, 0.8], [196, -1.6, 0.8], [215, 2.8, 0.8], [233, -2.8, 0.8]],
    tapis: [[74, 3.2], [131, -3.2], [207, -3.2]], roule: [[88, 0], [160, 1700], [224, 900]],
    jets: [[50, -2, 0], [68, 1.6, 1500], [112, -0.6, 700], [146, 1.8, 2300], [198, 2.4, 300]], tonneaux: [],
    tours: [[24, 0.6, 1], [36, 0, -1], [60, 0.4, 1], [79, -1, -1], [117, 0.8, 1], [137, 0.2, -1], [166, -0.6, 1], [182, 0.6, -1], [211, 0, 1], [238, 0.4, -1]] },
  { nom: 'Manoir hanté', bete: ['gargouille', 'GARGOUILLE', 'Gargouille !'], icone: '👻', danger: 'CITROUILLE', cause: 'Citrouille !', meca: 'Un, deux, trois, fantôme ! Quand un portrait ouvre l’œil, lâche tout.', but: ['LES DOUVES', 'DANS LES DOUVES !', 'dans les douves', 'des douves'],
    seg: [[22, 0, 0], [32, 90, -0.8], [18, 0, 0], [38, -150, -1.4], [22, 0, 0.8], [34, 115, -1.4], [18, 0, 0], [32, -95, -1.2], [20, 0, -0.6]],
    haies: [17, 42, 68, 95, 121, 146, 172, 199, 223], tremplins: [111, 207],
    obst: [[30, 2.6, 0.8], [36, -2, 0.8], [54, 0.4, 0.8], [61, 3, 0.8], [76, -2.8, 0.8], [87, 1.2, 0.8], [101, -3, 0.8], [128, 2.8, 0.8], [137, -1.4, 0.8], [154, 0.6, 0.8], [165, -3, 0.8], [180, 2.4, 0.8], [190, -1.2, 0.8], [217, 2.8, 0.8], [230, -2.4, 0.8]],
    tapis: [[50, -3.2], [73, 3.2], [118, -3.2], [160, 3.2], [194, 3.2], [213, -3.2]], roule: [[64, 0], [115, 1900], [168, 800], [226, 2700]], jets: [], tonneaux: [],
    yeux: [[25, 42, 6400, 0], [82, 99, 6400, 2700], [147, 164, 6400, 4600]] },
  { nom: 'Grand cirque', bete: ['lion', 'LION VOLANT', 'Lion !'], icone: '🎪', danger: 'TAMBOUR', cause: 'Tambour !', meca: 'Entre dans un canon et tire quand il est droit : tu voles loin.', but: ['LE GRAND BASSIN', 'DANS LE BASSIN !', 'au bassin', 'du bassin'], saut: 1300,
    seg: [[24, 0, 0], [32, -80, 0], [22, 0, 0], [40, 160, 0], [24, 0, 0], [34, -120, 0], [22, 0, 0], [30, 80, 0], [24, 0, -0.9]],
    haies: [18, 43, 72, 98, 128, 157, 183, 209, 235], tremplins: [116, 197],
    obst: [[27, -2.8, 0.8], [37, 2.8, 0.8], [56, -2.6, 0.8], [63, 1, 0.8], [79, -3, 0.8], [90, 2, 0.8], [106, -0.6, 0.8], [122, 2.8, 0.8], [148, -2.8, 0.8], [165, 0.4, 0.8], [177, 3, 0.8], [204, -2.6, 0.8], [228, 2.2, 0.8], [242, -1.4, 0.8]],
    tapis: [[60, 3.2], [111, 3.2], [170, -3.2]], roule: [[67, 0], [94, 1700], [152, 900], [224, 2600]], jets: [], tonneaux: [],
    canons: [[32, 0, 0], [83, -0.4, 700], [135, 0.4, 300], [214, 0, 1100]] },
  { nom: 'Temple de la jungle', bete: ['quetzal', 'SERPENT À PLUMES', 'Serpent !'], icone: '🗿', danger: 'TÊTE DE PIERRE', cause: 'Tête de pierre !', meca: 'Chaque dalle du pont tombe après ton passage : suis celles qui tiennent.', but: ['LE CÉNOTE', 'DANS LE CÉNOTE !', 'au cénote', 'du cénote'],
    seg: [[24, 0, 0], [32, 85, -0.8], [22, 0, 0], [38, -140, -1.2], [24, 0, 0.8], [36, 120, -1], [22, 0, 0], [30, -75, -2.2], [20, 0, -2.4]],
    haies: [17, 58, 72, 112, 128, 169, 184, 220, 234], tremplins: [122, 178],
    obst: [[24, 2.4, 0.8], [54, -2, 0.8], [62, 2.6, 0.8], [68, -2.8, 0.8], [78, 0.4, 0.8], [108, 2.8, 0.8], [117, -1.2, 0.8], [134, 2.4, 0.8], [164, -2.6, 0.8], [174, 1, 0.8], [189, -2.8, 0.8], [216, 1.4, 0.8], [226, -2.6, 0.8], [241, 2.6, 0.8]],
    tapis: [[65, 3.2], [115, 3.2], [225, 3.2]], roule: [[75, 0], [131, 1700], [230, 900]], jets: [], tonneaux: [],
    dalles: [[27, 11], [81, 11], [138, 11], [192, 10]] },
  { nom: 'Flipper géant', bete: ['pince', 'PINCE', 'Attrapée !'], icone: '🕹️', danger: 'BILLE', cause: 'Bille !', meca: 'Passe sur la batte qui s’allume, elle te propulse. Frôle les champignons.', but: ['LE BAIN DE NÉON', 'DANS LE BAIN !', 'au bain', 'du bain'],
    seg: [[24, 0, 0], [32, 100, 0], [18, 0, 0], [40, -170, 0], [24, 0, 0], [34, 125, 0], [22, 0, 0], [30, -70, 0], [22, 0, -0.9]],
    haies: [18, 44, 71, 97, 125, 152, 179, 207, 233], tremplins: [106, 189],
    obst: [[26, -2.8, 0.8], [66, 2.8, 0.8], [92, -2.8, 0.8], [120, 0.4, 0.8], [146, 2.8, 0.8], [173, -2.6, 0.8], [200, 0.6, 0.8], [240, -2.4, 0.8]],
    tapis: [[62, -3.2], [131, 3.2], [202, -3.2]], roule: [[76, 0], [148, 1700], [228, 900]], jets: [], tonneaux: [[104, 80, -2.4, 0], [186, 158, 2.4, 1500], [186, 158, -2, 4300]],
    champis: [[37, 0, 0.85], [40, -2.9, 0.75], [40.5, 2.8, 0.75], [82, -1.5, 0.85], [84, 2.2, 0.85], [114, -2.7, 0.8], [116, 2.6, 0.8], [140, 0, 0.9], [160, -0.4, 0.85], [164, 2.9, 0.75], [194, 2.7, 0.8], [196, -2.7, 0.8], [221, 0, 0.9], [224, -3, 0.75], [224.5, 3, 0.75]],
    flips: [[31, 0], [55, 900], [88, 1700], [134, 500], [168, 1300], [213, 2100]] },
];
const SAUT = 950, dureeSaut = (C) => C.saut || SAUT, BUT = ['LA MER', 'À LA MER !', 'à la mer', 'de la mer'], butDe = (C) => C.but || BUT;
// Une vrille couche la piste d'un côté puis de l'autre, en partant et en finissant à plat. Jamais à l'envers : à la télé, une vue qui se renverse ne se suit plus.
function vrille(c, s) {
  let a = 0; for (const v of c.vrilles || []) { const w = Math.min(1, Math.max(0, (s - v[0]) / (v[1] - v[0]))); a += v[2] * Math.PI / 180 * Math.sin(2 * Math.PI * w) * Math.sin(Math.PI * w) * 1.3; }
  return a;
}
// La piste, mètre par mètre : position (x, z), hauteur h, cap t, courbure k (positive à droite). Virages et pentes sans à-coup.
function tracer(c) {
  const p = []; let x = 0, z = 0, h = -c.seg.reduce((a, g) => a + g[2], 0), t = 0, n = 0;
  c.seg.forEach((g) => {
    const L = g[0], h0 = h;
    for (let i = 0; i < L; i++) {
      const u = (i + 0.5) / L, k = g[1] * Math.PI / 180 / L * (L > 60 ? Math.min(1, u * 8, (1 - u) * 8) / 0.875 : 1 - Math.cos(2 * Math.PI * u));
      h = h0 + g[2] * (i / L) * (i / L) * (3 - 2 * i / L);
      p.push({ x, z, h, t, k, r: vrille(c, n) + k * (c.penche || 0) }); t -= k; x += Math.sin(t + k / 2); z += Math.cos(t + k / 2); n++;
    }
    h = h0 + g[2];
  });
  c.long = n; for (let i = 0; i < 40; i++) { p.push({ x, z, h, t, k: 0, r: vrille(c, n) }); x += Math.sin(t); z += Math.cos(t); }
  return p;
}
CIRCUITS.forEach((c, i) => { c.n = i; c.piste = tracer(c); });
function borne(x, a, b) { return Math.min(b, Math.max(a, x)); }
// Dangers réglés par l'horloge de la course : la même formule pour la logique et pour l'image.
// Ballon ou rocher qui traverse : 1,1 s de couloir allumé, puis 2,2 s de roulade. Rend { y, on, sens, dans }.
const ROUP = 4600, ROUA = 1100, ROUD = 2200;
function rouleur(r, h) {
  const tt = h + r[1] + 9200, u = tt % ROUP, sens = Math.floor(tt / ROUP) % 2 ? -1 : 1;
  return { sens, on: u >= ROUA && u < ROUA + ROUD, dans: ROUA - u, y: sens * (-5.6 + 11.2 * borne((u - ROUA) / ROUD, 0, 1)), vu: u < ROUA + ROUD };
}
// Geyser : 1 s de bulles, 1,1 s de jet, sur 3,6 s.
const JETP = 3600, JETA = 1000, JETD = 1100;
function geyser(j, h) { const u = (h + j[2]) % JETP; return { on: u >= JETA && u < JETA + JETD, alerte: u < JETA, u }; }
// Tonneau : il remonte la piste vers les tortues à 4 m/s, visible de loin.
const TONV = 4;
function tonneau(b, h) { const L = b[0] - b[1], T = L / TONV * 1000, P = Math.max(T + 600, 5600), u = (h + b[3]) % P; return { on: u < T, s: b[0] - u / 1000 * TONV }; }
// ---------- Les mécaniques propres à un lieu ----------
// Courant marin [début, fin, milieu, ampleur, longueur d'onde] : une rivière qui serpente, DEMIC de demi-largeur. Dedans, on va COURV fois plus vite.
const DEMIC = 1.05, COURV = 1.22;
const milieuCour = (c, s) => c[2] + c[3] * Math.sin((s - c[0]) / c[4] * 2 * Math.PI);
function dansCour(C, s, y) { return !!C.cour && C.cour.some((c) => s > c[0] && s < c[1] && Math.abs(y - milieuCour(c, s)) < DEMIC); }
// Tourbillon [s, y, sens] : l'eau tourne autour du centre. D'un côté elle pousse vers l'avant, de l'autre elle retient à la même force, et on y reste donc plus longtemps : le mauvais côté coûte un peu plus que le bon ne rend.
const TOURR = 2.6, TOURV = 3.3;
function remous(C, s, y) { for (const t of C.tours || []) { const ds = s - t[0], dy = y - t[1], d = Math.hypot(ds, dy); if (d < TOURR && d > 0.01) { const f = TOURV * Math.sin(Math.PI * d / TOURR) * t[2] / d; return [dy * f, -ds * f]; } } return null; }
// Tapis à sushis [début, fin, durée, décalage] : trois files, une avance, une est arrêtée, une recule, et chacune passe à son tour. Somme nulle : au hasard, on n'y gagne rien.
const RAILV = 1.2, RAILF = 1.5;
function rail(r, h) { const u = h + r[3], k = Math.floor(u / r[2]); return { v: [0, 1, 2].map((i) => [1, 0, -1][(i + k) % 3]), reste: r[2] - u % r[2] }; }
const fileRail = (y) => (y < -RAILF ? 0 : y > RAILF ? 2 : 1);
function vitRail(C, s, y, h) { for (const r of C.rails || []) if (s > r[0] && s < r[1]) return rail(r, h).v[fileRail(y)] * RAILV; return 0; }
// Rafale [début, fin, période, décalage] : 1,2 s de manche à air tendue, puis 1,7 s de vent, une fois de chaque côté.
const VENTA = 1200, VENTD = 1700, VENTF = 2;
function rafale(r, h) { const tt = h + r[3], u = tt % r[2], sens = Math.floor(tt / r[2]) % 2 ? -1 : 1, on = u >= VENTA && u < VENTA + VENTD; return { sens, on, alerte: u < VENTA, f: on ? sens * VENTF * Math.min(1, (u - VENTA) / 250) : 0 }; }
// Marée de lave [début, fin, période, décalage] : 1,6 s de sol rouge, 2,4 s de lave sur une moitié, 1,2 s de calme. Un côté, puis l'autre.
const LAVEA = 1600, LAVED = 2400, LAVEB = 0.35;
function maree(l, h) { const tt = h + l[3], u = tt % l[2]; return { cote: Math.floor(tt / l[2]) % 2 ? 1 : -1, on: u >= LAVEA && u < LAVEA + LAVED, alerte: u < LAVEA, u }; }
const surGlace = (C, s) => !!C.glace && C.glace.some((g) => s > g[0] && s < g[1]);
// Portrait [début, fin, période, décalage] : OEILA ms de paupières qui tremblent, puis il regarde OEILD ms. Les OEILG premières pardonnent, le temps que l'image arrive et que la tortue s'arrête.
// L'ordre de lâcher part OEILL ms avant : une joueuse réagit en 0,65 s avec le réseau, sa tortue s'arrête en 0,5 s. Qui entre après cet ordre n'est pas vue.
const OEILA = 2000, OEILD = 800, OEILG = 400, OEILV = 1.1, OEILL = 1000;
function oeil(r, h) { const u = (h + r[3]) % r[2]; return { alerte: u < OEILA, on: u >= OEILA && u < OEILA + OEILD, prise: u >= OEILA + OEILG && u < OEILA + OEILD - 100, dans: OEILA - u, u }; }
// Canon [s, y, décalage] : le tube balance de CANA radians de chaque côté. CANC ms de chargement, CANM ms au plus dedans. Plus il est droit, plus on part vite.
const CANA = 0.6, CANP = 2000, CANC = 350, CANM = 2600;
const visee = (k, h) => CANA * Math.sin((h + k[2]) / CANP * 2 * Math.PI), droit = (k, h) => 1 - Math.abs(visee(k, h)) / CANA;
// Pont de dalles [début, rangées] : quatre files de DALL mètres. Une dalle tombe dalA ms après le premier pas, et revient dalT ms plus tard (n : tortues en course).
// À plus de six, elles tiennent plus longtemps et reviennent plus vite : sinon le pont n'est plus qu'un trou.
const DALL = 2.2, dalA = (n) => (n > 6 ? 950 : 650), dalT = (n) => (n > 6 ? 1300 : 2300), finDalles = (d) => d[0] + d[1] * DALL;
function dalleDe(C, s, y) { const l = C.dalles || []; for (let z = 0; z < l.length; z++) { const i = Math.floor((s - l[z][0]) / DALL); if (s >= l[z][0] && i < l[z][1]) return { z, i, c: borne(Math.floor((y + 2 * DALL) / DALL), 0, 3) }; } return null; }
const milieuDalle = (c) => (c - 1.5) * DALL;
// Battes [s, décalage] : la gauche et la droite frappent tour à tour, toutes les FLIP ms chacune. Dessus au bon moment, on est lancé.
const FLIP = 2600, FLID = 200, FLIL = 1.5;
function batte(f, h, c) { const u = (h + f[1] + (c > 0 ? FLIP / 2 : 0)) % FLIP; return { on: u < FLID, u, dans: FLIP - u }; }
const surBatte = (f, s, y) => (Math.abs(s - f[0]) < FLIL && Math.abs(y) > 0.35 ? Math.sign(y) : 0);
// ---------- Réglages ----------
// VIT : allure d'une tortue qui court. Tenir le pouce, c'est courir ; le lâcher arrête en une demi-seconde.
const VIT = 4.6, BRAQUE = 0.62, DEPART = 3000, DUREE = 100000, SPRINT = 12000, VOIR = 7000;
// Avant chaque manche : la table vote entre trois circuits, puis le circuit choisi est présenté. Neuf des quatorze passent dans une partie, trois par trois.
const CHOIX = 12000, PRESENTE = 5500;
const CADRES = ['b', 'n', 'c', 'g', 'p', 'o', 'e', 'h'], RARES = ['b', 'n', 'c', 'g', 'p', 'o', 'e', 'h', 's', 'm'];
const NOMSO = { b: 'une banane', n: 'une noix de coco', c: 'un crabe', g: 'une pastèque', p: 'un piment', o: 'une bulle', e: 'de l’encre', h: 'un hameçon', s: 'une étoile de mer', m: 'le prédateur du lieu' };
// Valeurs mesurées sur 300 courses de 4 robots moyens (points gagnés par objet reçu, écart ± 0,02) :
// banane 0,02 ; coco 0,06 ; crabe 0,08 ; pastèque 0,04 (0,11 pour un tireur habile) ; piment 0,13 ; bulle 0,16 ; encre 0,07 ; hameçon 0,11.
// Moyenne d'un cube visible 0,08 ; du mystère 0,10 : il ne paie qu'un peu mieux, contre 0,7 s à ignorer ce qu'on tient. Étoile 0,19 et
// mouette 0,12 n'existent que là. Pastèque : 3,6 s d'arrêt pour la cible, environ 1,3 s pour le tireur, rendues par l'élan s'il touche.
// Cube au premier arrivé : 6 à 7 cubes par course à toutes les tailles de table, la première en a 0,2 à 0,7 de plus que la dernière, soit moins
// de 0,1 point. Le retour rapide des cubes fait que mener n'affame personne.
// Mouettes et autres prédateurs, un dessin par circuit pour une seule règle : 1re visée environ 45 % du temps à quatre, 2e 25 %, 3e et 4e 15 % ; la moitié des piqués s'évitent. Mener reste payant :
// la première au quart de la course gagne 23 % du temps à six (17 % au hasard), et la tête change une quinzaine de fois.
// Circuits (outils : bilan9, solo, tailles) : première arrivée 55 à 62 s, 97 à 100 % des tortues arrivent, une habile bat trois maladroites 51 à
// 81 % du temps selon le lieu (25 % au hasard). De 2 à 12 tortues, le gain moyen par place à table reste à moins de deux écarts types de l'égalité.
// Mécaniques, en secondes par course pour une tortue bien menée, suivre contre ignorer : courant 0,8 ; tapis à sushis 2,6 ; flaques évitées 0,7 ;
// nuages 2,1 ; rafales 0,3 ; lave évitée 0,9 ; anneaux 1 ; tourbillons 1,4 (le bon côté rend 0,6, le mauvais coûte 0,9) ; méduses 0 (elles font quitter le courant : un choix). Un dérapage chargé rend 1 m
// et en coûte 0,4 en virage. Aucune n'est tirée au sort : même horloge, même endroit pour toutes.
// Manoir hanté : s'arrêter quand un portrait regarde rend 1,8 s seul en piste, 0,15 à 0,6 s à quatre (0,13 à 0,3 point) ; rester sage redonne un grand turbo. Se faire prendre coûte 1,2 s. Une joueuse qui obéit à l'ordre avec 0,65 s de retard n'est prise que 0,03 fois par course (3,9 fois avant la version 16).
// Grand cirque (outil : canon), quatre canons par course : tirer droit 51,7 s, au hasard 54,2, de travers 54,8, sans canon 55,8. Le canon paie toujours un peu, le soin trois fois plus.
// Temple : suivre les dalles qui tiennent rend 1 s et 0,5 point à une joueuse habile, rien à une débutante. À plus de six, une dalle tient 0,95 s au lieu de 0,65 et revient après 1,3 s au lieu de 2,3.
// Flipper : la batte allumée rend 0,5 s et 0,4 point, frôler les champignons 0,6 à 0,9 s et 0,3 à 0,5 point.
// Vote : douze secondes au plus, une voix par humain, ex æquo au sort ; les robots ne comptent que sans humain.
// Resserrer la course (outils : resserre, echappee ; 500 courses par ligne). À quatre de même niveau, l'écart du premier au deuxième dépasse 12 m 7 % du temps
// au lieu de 11, et une arrivée sur dix se joue à plus de 2,8 s au lieu de 4,3. Une échappée est attaquée 0,6 fois par course à quatre, 2 fois en duel ; un joueur habile
// évite 42 % des prédateurs et 89 % des bananes. Piments lancés par course : 0,8 pour la première, 1,3 pour la dernière (0,8 et 0,7 avant).
// Bien jouer paie toujours : une habile bat trois maladroites 68 % du temps (61 avant, écart dans le bruit), et gagne 78 % des duels (85 avant).
// Traîner exprès ne paie jamais : rester à 15 m jusqu'à 60 % du circuit rapporte 1,2 point au lieu de 2, à 26 m 0,7 point.
const TOUPIE = { banane: 1200, coco: 1400, crabe: 1300, pasteque: 3600, etoile: 900, mouette: 1500, roule: 800, jet: 800, tonneau: 900, charge: 600, choc: 350, brule: 1300, plat: 550, lave: 900, regard: 1200, chute: 1000 };
const REPIT = 1300; // après une toupie, rien ne la refait tomber : on ne s'acharne pas sur la même
const TURBOS = { p: [1050, 1.45], tapis: [700, 1.4], figure: [700, 1.35], tir: [900, 1.4], gros: [3000, 1.55], s: [2300, 1.18], anneau: [900, 1.35], derape: [650, 1.35], bond: [900, 1.3], flip: [900, 1.85], champi: [650, 1.4], sage: [1900, 1.55] };
// Glace : la carapace répond trois fois moins vite. Un virage tenu DERA ms fait des étincelles ; le relâcher donne un petit turbo, puis il faut DERR ms pour recommencer.
const DERA = 650, DERR = 900, FLAQ = 800;
const BULLE = 7000, ENCRE = 4000, ENCREF = 0.87, HAMT = 750, HAMP = 18, MOUT = 2400, MOUR = 1.7;
// Champignon de flipper : l'élan reçu, en m/s, qui s'éteint en un quart de seconde. ny au-dessus de CHAMN : c'est un frôlement.
const CHAMV = 6.5, CHAMN = 0.62;
// Canon : allure en vol, de travers puis bien droit.
const CANV = [0.4, 2.2];
// La pastèque se tire à l'arrêt : VISM ms au plus pour viser, 350 au moins ; elle roule à VPAS m/s et renverse tout le monde sur sa ligne.
const VISM = 2600, VISA = 0.6, VPAS = 25;
const DASH = 300, DASHV = 2, SOUFFLE = 800, RECHARGE = 6000;
// Un vrai choix, noté pour LAIP, sans effet sur le jeu : lancer son objet dans les 3 s où il arrive en main, ou le garder.
// v.th : l'heure de la course (e.h, remise à zéro à chaque manche) où l'objet en main y est arrivé.
const GARDE = 3000;
// Resserrer la course. Échappée : plus de ECHM mètres d'avance sur la suivante pendant une seconde, et le lieu s'en prend à la première,
// puis toutes les ECHT ms tant que l'écart dure : son prédateur, puis des bananes lâchées à ECHB mètres environ devant elle, et ainsi de suite.
// ECHM dépasse ce que coûte un coup reçu, 8 à 9 m en moyenne : 19 fois sur 20, la tortue touchée est toujours première six secondes après.
// Retard : la prochaine rangée d'une tortue à plus de RETM mètres de la première montre un piment, deux au-delà de RETG.
const ECHM = 12, ECHT = 6500, ECHB = 14, RETM = 14, RETG = 24;
// Un cube pris revient au même endroit avec un autre objet : 2,25 s après à quatre, plus vite à grande table, pour que chacune ait le sien.
const retour = (n) => borne(9000 / n, 900, 2500);
const fmt = (x) => x.toFixed(1).replace('.', ',');
const r2 = (x) => Math.round(x * 100) / 100;
const courbure = (c, s) => c.piste[borne(Math.floor(s), 0, c.piste.length - 1)].k;
const jeu = {
  cadence: 20,
  creer(ctx) {
    const e = { phase: 'choix', manche: 1, finA: CHOIX, debut: 0, points: {}, bilan: null, annonce: '', votes: {} };
    // Chaque vote propose un circuit d'origine, un des sept suivants et un des quatre derniers : sur une partie, aucun ne revient deux fois.
    const a = ctx.melanger([0, 1, 2]), b = ctx.melanger([3, 4, 5, 6, 7, 8, 9]), d = ctx.melanger([10, 11, 12, 13]); e.offres = [0, 1, 2].map((i) => ctx.melanger([a[i], b[i], d[i]])); e.lieu = e.offres[0][0];
    e.annonce = 'Votez pour le premier circuit !';
    for (const j of ctx.joueurs) e.points[j.id] = 0;
    jeu.monter(e, ctx);
    return e;
  },
  monter(e, ctx) {
    const c = CIRCUITS[e.lieu], js = ctx.joueurs, ordre = ctx.melanger(js.map((j, i) => i));
    e.n = 0; e.h = 0; e.ev = []; e.vol = []; e.sol = []; e.mou = []; e.premier = null; e.bascule = false; e.bilan = null; e.t = {}; e.sauv = 13000 + ctx.entier(0, 6000); e.ech = { id: '', des: 0, n: 0 }; e.dal = {};
    // Départ sur une seule ligne, places tirées au sort : personne ne part devant.
    js.forEach((j, i) => {
      e.t[j.id] = { id: j.id, s: 0, y: r2(js.length < 2 ? 0 : -3.8 + 7.6 * ordre[i] / (js.length - 1)), a: 0, v: 0, x: 0, go: false, frein: false, viseY: null, it: '', rs: '', rl: 0, pris: [], to: 0, rep: 0, tb: 0, tf: 1, tk: '', bu: 0, en: 0, hk: 0, hc: '', ch: 0, sf: 0, cd: 0, air: 0, fig: 0, arr: -1, bouge: false, spT: -1000, tu: 0, soi: 0, vo: 0, fi: 0, asp: 0, vi: 0, va: 0, vaB: null, tire: 0, pose: -9999, th: 0, cr: 0, dr: 0, ds: 0, dc: 0, fl: 0, vt: 0, ca: 0, ci: -1, cb: 0, px: 0, py: 0, sg: 0 };
    });
    // Trois caisses par rangée : deux objets visibles et différents, et un mystère. Chaque cube est à la première qui le touche.
    // [objet, mystère ou non, temps avant son retour]
    e.caisses = c.haies.map((s) => {
      const v = ctx.melanger(CADRES).slice(0, 2), l = ctx.melanger([[v[0], 0, 0], [v[1], 0, 0], [ctx.choisir(RARES), 1, 0]]);
      return [s, l[0], l[1], l[2]];
    });
  },
  // Les cubes touchés pendant ce pas : au plus près d'abord, à égalité au sort, jamais selon la place à table. Une rangée ne sert qu'une fois à chacune.
  ramasser(e, touches, ctx) {
    for (const [, v, i, q] of ctx.melanger(touches).sort((a, b) => a[0] - b[0])) {
      const r = e.caisses[i], o = r[q + 1]; if (o[2] || v.pris.indexOf(i) >= 0 || v.it && v.rs) continue;
      v.pris.push(i); if (v.it) v.rs = o[0]; else { v.it = o[0]; v.th = e.h; }
      if (o[1]) v.rl = 700;
      jeu.evt(e, 'prend', r[0], (q - 1) * 2.7, v.id, o[1] ? '' : o[0]);
      const vus = [1, 2, 3].map((k) => r[k]).filter((k) => !k[1]).map((k) => k[0]);
      o[0] = ctx.choisir(o[1] ? RARES : CADRES.filter((k) => vus.indexOf(k) < 0)); o[2] = retour(ctx.joueurs.length);
    }
  },
  evt(e, type, s, y, id, x, id2) { e.ev.push([++e.n, type, r2(s), r2(y), id || '', x || '', id2 || '', e.h]); },
  action(e, id, a, ctx) {
    const v = e.t && e.t[id]; if (!a || typeof a !== 'object' || !v) return;
    let quoi = a.type;
    if (quoi === 'voter') { if (e.phase === 'choix' && !e.choisi && [0, 1, 2].indexOf(a.i) >= 0) e.votes[id] = a.i; return; }
    if (quoi === 'cap') {
      if (!Number.isFinite(a.x)) return;
      if (e.phase === 'depart' && a.go !== 0 && !v.go) v.pose = ctx.maintenant;
      v.x = borne(a.x, -1, 1); v.go = a.go !== 0; v.vaB = null; v.frein = a.f === 1; v.viseY = null; v.sg = 0;
      if (v.go && e.phase === 'jeu') v.bouge = true;
      return;
    }
    // Les robots donnent une ligne à tenir plutôt qu'un angle, car ils ne décident qu'une fois par seconde.
    if (quoi === 'ligne') {
      if (!Number.isFinite(a.y)) return;
      v.viseY = borne(a.y, -4.2, 4.2); v.go = true; v.frein = a.f === 1; v.vaB = Number.isFinite(a.va) ? borne(a.va, -VISA, VISA) : null; v.tire = v.vaB !== null ? 1 : 0; v.sg = a.sage === 1 ? 1 : 0; v.cb = Number.isFinite(a.droit) ? borne(a.droit, 0, 1) : 0; if (e.phase === 'jeu') v.bouge = true;
      quoi = a.objet === 1 ? 'objet' : a.charge === 1 ? 'charge' : '';
    }
    if (quoi === 'splash') { if (v.arr < 0 || ctx.maintenant - v.spT < 400) return; v.spT = ctx.maintenant; jeu.evt(e, 'splash', CIRCUITS[e.lieu].long + 1, v.y, id); return; }
    if (!quoi || e.phase !== 'jeu' || v.arr >= 0 || v.to) return;
    if (v.ca) { if (quoi === 'charge') jeu.tirer(e, v); return; }
    if (quoi === 'objet') jeu.lancer(e, v, ctx);
    else if (quoi === 'charge') {
      // En l'air, le même bouton fait une figure : réussie dans les 70 premiers centièmes du saut, ratée après.
      if (v.air) { if (!v.fig) { v.fig = 1 - v.air / dureeSaut(CIRCUITS[e.lieu]) < 0.7 ? 1 : 2; jeu.evt(e, 'vrille', v.s, v.y, id); } return; }
      if (v.cd || v.sf || v.hk || v.vi) return;
      v.ch = DASH; v.cd = RECHARGE; v.bouge = true; jeu.evt(e, 'charge', v.s, v.y, id);
    }
  },
  devant(e, v, ctx, max) {
    let best = null, bd = max || 1e9;
    for (const j of ctx.melanger(ctx.joueurs)) { const o = e.t[j.id]; if (o && o !== v && o.arr < 0 && o.s > v.s && o.s - v.s < bd) { bd = o.s - v.s; best = o; } }
    return best;
  },
  lancer(e, v, ctx) {
    const it = v.it; if (!it || v.rl) return;
    if (it === 'h' && !jeu.devant(e, v, ctx, HAMP)) return; // personne au bout de la ligne : on garde l'hameçon
    if (it === 'g') { // premier appui : on s'arrête et on vise ; second appui : feu
      if (v.air) return;
      if (!v.vi) { v.vi = VISM; v.va = 0; v.tb = 0; v.tk = ''; v.ch = 0; v.hk = 0; v.bouge = true; jeu.evt(e, 'vise', v.s, v.y, v.id); return; }
      if (v.vi > VISM - 300) return;
      v.vi = 0;
    }
    if (typeof ctx.noterChoix === 'function') ctx.noterChoix(v.id, 'objet', ['tout de suite', 'garde'], e.h - v.th < GARDE ? 'tout de suite' : 'garde');
    v.th = e.h; // la réserve passe en main
    v.it = v.rs; v.rs = ''; v.bouge = true; jeu.evt(e, 'lance', v.s, v.y, v.id, it);
    if (it === 'b') { for (const d of [-1.3, 0, 1.3]) e.sol.push({ n: ++e.n, s: r2(v.s - 1 - Math.abs(d) * 0.3), y: r2(borne(v.y + d, -4.2, 4.2)), par: v.id, t: 25000 }); while (e.sol.length > 30) e.sol.shift(); }
    else if (it === 'n') for (const d of [-0.2, 0, 0.2]) e.vol.push({ n: ++e.n, k: 'n', s: v.s + 0.9, y: v.y, a: v.a * 0.6 + d, t: 2300, age: 0, par: v.id, cib: '' });
    else if (it === 'g') e.vol.push({ n: ++e.n, k: 'g', s: v.s + 1, y: v.y, a: v.va, t: 2000, age: 0, par: v.id, cib: '', vus: [v.id] });
    else if (it === 'c') { const o = jeu.devant(e, v, ctx); e.vol.push({ n: ++e.n, k: 'c', s: v.s + 0.8, y: v.y, a: v.a, t: 4200, age: 0, par: v.id, cib: o ? o.id : '' }); }
    else if (it === 'p' || it === 's') jeu.turbo(v, it);
    else if (it === 'o') v.bu = BULLE;
    else if (it === 'e') { for (const j of ctx.joueurs) { const o = e.t[j.id]; if (o && o !== v && o.arr < 0 && o.s > v.s) { if (o.tk === 's') continue; if (o.bu) jeu.creve(e, o); else { o.en = ENCRE; jeu.evt(e, 'encre', o.s, o.y, o.id, '', v.id); } } } }
    else if (it === 'h') { const o = jeu.devant(e, v, ctx, HAMP); if (o.bu) { jeu.creve(e, o); return; } v.hk = HAMT; v.hc = o.id; jeu.evt(e, 'croc', o.s, o.y, o.id, '', v.id); }
    else if (it === 'm') e.mou.push({ n: ++e.n, par: v.id, cib: jeu.cibler(e, ctx, v.id), s: v.s, y: v.y, t: MOUT, fixe: false });
  },
  // La mouette, ou l'animal qui la remplace sur chaque circuit, vise surtout la tête, jamais à coup sûr : chaque place compte moitié moins que la précédente, plus une part égale pour toutes.
  cibler(e, ctx, sauf) {
    const l = ctx.joueurs.map((j) => e.t[j.id]).filter((o) => o && o.arr < 0 && o.id !== sauf).sort((a, b) => b.s - a.s); if (!l.length) return '';
    const p = l.map((_, i) => Math.pow(0.45, i) + 0.12); let x = ctx.alea() * p.reduce((a, b) => a + b, 0);
    for (let i = 0; i < l.length; i++) { x -= p[i]; if (x <= 0) return l[i].id; } return l[0].id;
  },
  // Le canon part : plus le tube est droit, plus on vole vite, et dans la direction où il pointe. v.ci garde le numéro du canon : on n'entre qu'une fois dans chacun.
  tirer(e, v) {
    const C = CIRCUITS[e.lieu], k = C.canons[v.ci], q = droit(k, e.h); if (!v.ca || CANM - v.ca < CANC) return;
    v.ca = 0; v.air = dureeSaut(C); v.fig = 0; v.a = visee(k, e.h); v.py = visee(k, e.h) * 5; v.tb = v.air; v.tf = CANV[0] + (CANV[1] - CANV[0]) * q; v.tk = 'canon'; v.v = VIT * v.tf; jeu.evt(e, 'boum', v.s, v.y, v.id, q > 0.75 ? 'droit' : q < 0.35 ? 'travers' : '');
  },
  turbo(v, k) { const u = TURBOS[k]; v.tb = u[0]; v.tf = u[1]; v.tk = k; },
  creve(e, v) { v.bu = 0; v.rep = Math.max(v.rep, 500); jeu.evt(e, 'pouf', v.s, v.y, v.id); },
  // Une seule porte d'entrée pour tous les coups. Rend true si la tortue est vraiment partie en toupie.
  toucher(e, v, cause, par) {
    if (v.to || v.rep || v.ca || v.arr >= 0 || v.tk === 's') return false; // dans un canon, rien n'atteint
    if (v.bu) { jeu.creve(e, v); return false; }
    v.to = TOUPIE[cause]; v.tb = 0; v.tk = ''; v.ch = 0; v.hk = 0; v.air = 0; v.fig = 0; v.v = 0; v.vi = 0; v.px = v.py = 0; v.tu++;
    jeu.evt(e, 'touche', v.s, v.y, v.id, cause, par);
    if (par && par !== v.id && e.t[par]) e.t[par].vo++;
    if (par === v.id) v.soi++;
    // Bien viser donne de l'élan au tireur : la pastèque rembourse alors son arrêt, un tir léger ajoute un mètre et demi.
    const u = e.t[par], tir = cause === 'pasteque' ? 'gros' : cause === 'coco' || cause === 'crabe' ? 'tir' : ''; if (tir && u && u !== v && u.arr < 0 && !u.to && !u.vi && u.tk !== 's') { jeu.turbo(u, tir); jeu.evt(e, 'elan', u.s, u.y, u.id); if (tir === 'gros') jeu.voler(e, u, v); }
    return true;
  },
  etape(e, dt, ctx) {
    const s = dt / 1000, C = CIRCUITS[e.lieu], js = ctx.joueurs, tous = js.map((j) => e.t[j.id]).filter((v) => v && v.arr < 0);
    e.h += dt; const touches = [];
    for (const r of e.caisses) for (let q = 1; q < 4; q++) r[q][2] = Math.max(0, r[q][2] - dt);
    const DALA = dalA(Object.keys(e.t).length), DALT = dalT(Object.keys(e.t).length); for (const k in e.dal) { e.dal[k] += dt; if (e.dal[k] > DALA + DALT) delete e.dal[k]; }
    for (const v of tous) {
      for (const k of ['rep', 'bu', 'en', 'cd', 'sf']) v[k] = Math.max(0, v[k] - dt);
      if (v.rl) { v.rl = Math.max(0, v.rl - dt); }
      if (v.to) { v.to = Math.max(0, v.to - dt); if (!v.to) v.rep = REPIT; continue; }
      if (v.ca) { v.ca = Math.max(1, v.ca - dt); if (v.ca === 1 || v.cb && droit(C.canons[v.ci], e.h) >= v.cb) jeu.tirer(e, v); continue; }
      if (v.tb) { v.tb = Math.max(0, v.tb - dt); if (!v.tb) { v.tk = ''; v.tf = 1; } }
      const s0 = v.s;
      // Direction : le pouce donne l'angle, la carapace y tourne en un dixième de seconde.
      let x = v.x; if (v.viseY !== null) x = borne((v.viseY - v.y) * 1.1, -1, 1);
      const angle = v.go ? x * BRAQUE * (v.tk === 'p' ? 0.55 : 1) : 0, glace = !v.air && surGlace(C, v.s); v.fl = Math.max(0, v.fl - dt);
      if (!v.air && v.tk !== 's' && C.flaques) for (const f of C.flaques) if (Math.hypot(v.s - f[0], v.y - f[1]) < f[2]) { if (!v.fl) jeu.evt(e, 'flaque', v.s, v.y, v.id); v.fl = FLAQ; }
      v.a += (angle - v.a) * Math.min(1, s * (v.fl ? 2 : glace ? 3.4 : 10));
      // Dérapage : le même virage tenu sur la glace se charge, le relâcher le paie.
      v.dc = Math.max(0, v.dc - dt); const cote = Math.abs(x) > 0.5 ? Math.sign(x) : 0;
      if (glace && v.go && cote && cote === v.ds && v.v > 2.5 && !v.dc) { const d0 = v.dr; v.dr = Math.min(DERA, v.dr + dt); if (d0 < DERA && v.dr >= DERA) jeu.evt(e, 'etincelle', v.s, v.y, v.id); }
      else { if (v.dr >= DERA) { v.dc = DERR; if (!v.tb) jeu.turbo(v, 'derape'); jeu.evt(e, 'derape', v.s, v.y, v.id); } v.dr = 0; v.ds = cote; }
      // Un robot sage lâche le pouce un tiers de seconde avant qu'un portrait regarde, comme une joueuse attentive : il ne décide qu'une fois par seconde.
      const garde = v.sg && !v.bu && !v.oe && (C.yeux || []).some((r) => { const w = oeil(r, e.h); return v.s > r[0] - 1 && v.s < r[1] && (w.alerte && w.dans < 330 || w.on && w.u < OEILA + OEILD - 100); });
      // Allure
      let but = v.go && !garde ? (v.frein ? 0.45 : 1) : 0, sec = 0.32;
      if (v.tb) { but = v.tf; sec = 0.12; }
      // Sous un portrait qui se réveille, lâcher le pouce coupe aussi un turbo : sinon rien ne permettrait de s'arrêter.
      if (v.tb && (!v.go || garde) && !v.oe && (C.yeux || []).some((r) => { const w = oeil(r, e.h); return v.s > r[0] && v.s < r[1] && (w.on || w.alerte && w.dans < OEILL); })) { v.tb = 0; v.tk = ''; v.tf = 1; but = 0; sec = 0.32; }
      if (v.en) but *= ENCREF;
      if (v.sf) but *= 0.5;
      // Aspiration : bien rangée derrière une autre, à moins de 6 m, on gagne 6 %. Doubler reste une histoire de placement.
      v.asp = 0; if (v.go && !v.tb && !v.sf) for (const o of tous) if (o !== v && o.s - v.s > 1.2 && o.s - v.s < 6 && Math.abs(o.y - v.y) < 0.8) { v.asp = 1; but *= 1.06; break; }
      v.cr = v.go && !v.air && dansCour(C, v.s, v.y) ? 1 : 0; if (v.cr) but *= COURV;
      if (v.hk) { v.hk = Math.max(0, v.hk - dt); const o = e.t[v.hc]; if (o && o.arr < 0 && o.s > v.s + 1) { but = Math.max(but, 1.55); sec = 0.12; o.v = Math.min(o.v, VIT * 0.62); if (!v.hk) jeu.voler(e, v, o); } else { if (o && o.arr < 0) jeu.voler(e, v, o); v.hk = 0; } }
      if (v.ch) { but = DASHV; sec = 0.03; }
      if (v.vi) { but = 0; sec = 0.14; v.va += ((v.vaB !== null ? v.vaB : v.viseY === null ? v.x * VISA : 0) - v.va) * Math.min(1, s * 9); v.vi = Math.max(1, v.vi - dt); if (v.vi === 1 || v.tire && v.vi <= VISM - 900) jeu.lancer(e, v, ctx); }
      v.v += (but * VIT - v.v) * Math.min(1, s / sec * 1.6); if (v.v < 0.05) v.v = 0;
      if (v.air) { v.air = Math.max(0, v.air - dt); if (!v.air) { if (v.fig === 1) { jeu.turbo(v, 'figure'); v.fi++; jeu.evt(e, 'figure', v.s, v.y, v.id); } else if (v.fig === 2) jeu.toucher(e, v, 'plat', ''); v.fig = 0; if (v.to) continue; } }
      // La corde est plus courte : dans un virage, l'intérieur avance davantage. Et l'élan déporte vers l'extérieur.
      const k = courbure(C, v.s); v.s += v.v * Math.cos(v.a) * s / borne(1 - k * v.y, 0.6, 1.4);
      v.y += (v.v * Math.sin(v.a) - v.v * v.v * k * 0.16) * s;
      if (v.px || v.py) { v.s = Math.max(0, v.s + v.px * s); v.y += v.py * s; const f = Math.exp(-s * 4); v.px *= f; v.py *= f; if (Math.abs(v.px) + Math.abs(v.py) < 0.2) v.px = v.py = 0; }
      // Le vent pousse de côté, au sol comme en l'air ; le tapis à sushis avance ou recule sous les pattes.
      v.vt = 0; if (C.vents && v.tk !== 's') for (const r of C.vents) if (v.s > r[0] && v.s < r[1]) { const w = rafale(r, e.h); if (w.on) { v.vt = w.sens; v.y += w.f * s; } }
      const tb = !v.air && v.tk !== 's' ? remous(C, v.s, v.y) : null; if (tb) { v.s = Math.max(0, v.s + tb[0] * s); v.y += tb[1] * s; }
      if (C.rails && !v.air) v.s = Math.max(0, v.s + vitRail(C, v.s, v.y, e.h) * s);
      if (Math.abs(v.y) > 4.05) { v.y = borne(v.y, -4.05, 4.05); if (v.v > VIT * 0.86 && !v.air) v.v = Math.max(VIT * 0.86, v.v * 0.9); } // le bord freine
      if (v.ch) {
        v.ch = Math.max(0, v.ch - dt);
        const o = v.air ? null : jeu.proche(v.s + 0.5, v.y, 1, tous.filter((q) => q !== v && !q.to && !q.air), ctx);
        if (o) {
          const sg = o.y > v.y ? 1 : o.y < v.y ? -1 : (ctx.alea() < 0.5 ? 1 : -1);
          if (jeu.toucher(e, o, 'charge', v.id)) { o.y = borne(o.y + sg * 1.6, -4.05, 4.05); jeu.voler(e, v, o); }
          v.ch = 0;
        } else if (!v.ch) v.sf = SOUFFLE;
      }
      if (v.air && C.anneaux) for (const n of C.anneaux) if (s0 < n[0] && v.s >= n[0] && Math.abs(v.y - n[1]) < 1.25) { jeu.turbo(v, 'anneau'); jeu.evt(e, 'anneau', v.s, v.y, v.id); }
      if (v.air) { if (v.s >= C.long) jeu.arriver(e, v, s0, C, ctx, dt); continue; }
      for (const r of C.tremplins) if (s0 < r && v.s >= r && v.v > 1) { v.air = dureeSaut(C); v.fig = 0; jeu.evt(e, 'saut', v.s, v.y, v.id); }
      for (const b of C.bonds || []) if (!v.air && v.v > 1 && Math.hypot(v.s - b[0], v.y - b[1]) < b[2] + 0.3) { v.air = dureeSaut(C); v.fig = 0; if (!v.tb) jeu.turbo(v, 'bond'); jeu.evt(e, 'bond', b[0], b[1], v.id); }
      if (v.air) continue;
      if (C.canons && v.tk !== 's') { const i = C.canons.findIndex((k, n) => n > v.ci && Math.abs(v.s - k[0]) < 0.6 && Math.abs(v.y - k[1]) < 0.95); if (i >= 0) { const k = C.canons[i]; v.ca = CANM; v.ci = i; v.cb = 0; v.s = k[0]; v.y = k[1]; v.a = 0; v.v = 0; v.tb = 0; v.tk = ''; v.tf = 1; v.ch = 0; v.hk = 0; v.vi = 0; v.dr = 0; jeu.evt(e, 'charger', v.s, v.y, v.id); continue; } }
      // Entrée trop tard pour s'arrêter : cette ouverture-là ne la voit pas. L'œil refermé, la suivante compte.
      for (const r of C.yeux || []) { const w = oeil(r, e.h), dedans = v.s > r[0] && v.s < r[1]; if (s0 <= r[0] && dedans && (w.on || w.alerte && w.dans < OEILL)) v.oe = 1; else if (v.oe && dedans && !w.on && !(w.alerte && w.dans < OEILL)) v.oe = 0; }
      if (v.oe && !(C.yeux || []).some((r) => v.s > r[0] && v.s < r[1])) v.oe = 0;
      // L'œil se ferme : celles qui n'ont pas bougé repartent d'un bond.
      for (const r of C.yeux || []) if (v.s > r[0] && v.s < r[1] && v.v <= OEILV * 1.6 && !v.oe && !v.vi && !v.tb && oeil(r, e.h - dt).prise && !oeil(r, e.h).prise) { jeu.turbo(v, 'sage'); jeu.evt(e, 'sage', v.s, v.y, v.id); }
      // Portrait : pris, c'est être vu en mouvement. Une tortue déjà arrêtée, même sous un objet, ne risque rien.
      if (v.v > OEILV && !v.oe && C.yeux && C.yeux.some((r) => v.s > r[0] && v.s < r[1] && oeil(r, e.h).prise) && jeu.toucher(e, v, 'regard', '')) continue;
      if (C.dalles && v.tk !== 's' && !v.ch) { const d = dalleDe(C, v.s, v.y); if (d) {
        const cle = d.z + '/' + d.i + '/', k = cle + d.c; if (e.dal[k] === undefined) e.dal[k] = 0;
        else if (e.dal[k] > dalA(Object.keys(e.t).length) && Math.abs(v.y - milieuDalle(d.c)) < DALL / 2 - 0.2 && jeu.toucher(e, v, 'chute', '')) {
          // Une liane la remonte sur la dalle solide la plus proche de la même rangée ; s'il n'y en a plus, celle-ci revient.
          const l = [0, 1, 2, 3].filter((c) => !(e.dal[cle + c] >= 0)).sort((a, b) => Math.abs(a - d.c) - Math.abs(b - d.c)); if (l.length) v.y = milieuDalle(l[0]); else delete e.dal[k]; continue;
        } } }
      for (const f of C.flips || []) { const c = surBatte(f, v.s, v.y); if (c && v.tk !== 's' && v.tk !== 'flip' && batte(f, e.h, c).on) { jeu.turbo(v, 'flip'); v.py = -c * 2.2; jeu.evt(e, 'flip', v.s, v.y, v.id); } }
      for (const p of C.champis || []) {
        const ds = v.s - p[0], dy = v.y - p[1], R = p[2] + 0.42, d = Math.hypot(ds, dy); if (d >= R || v.tk === 's') continue; const nx = d ? ds / d : -1, sg = dy ? Math.sign(dy) : (ctx.alea() < 0.5 ? 1 : -1), ny = Math.max(0.35, Math.abs(dy / (d || 1))) * sg, frole = Math.abs(ny) > CHAMN;
        v.s = Math.max(0, p[0] + nx * R); v.y = borne(p[1] + ny * R, -4.05, 4.05); v.py = ny * CHAMV * (frole ? 0.45 : 1); if (frole) { if (!v.tb) jeu.turbo(v, 'champi'); } else { v.px = Math.min(0, nx) * CHAMV; v.v *= 0.7; } jeu.evt(e, 'champi', p[0], p[1], v.id, frole ? 'frole' : '');
      }
      for (let i = 0; i < C.tapis.length; i++) { const p = C.tapis[i]; if (s0 < p[0] + 1.5 && v.s >= p[0] - 1.5 && Math.abs(v.y - p[1]) < 1.05 && v.tk !== 'p' && v.tk !== 's' && !(v.tk === 'tapis' && v.tb > 350)) { jeu.turbo(v, 'tapis'); jeu.evt(e, 'tapis', v.s, v.y, v.id); } }
      for (const p of C.obst) {
        const ds = v.s - p[0], dy = v.y - p[1], R = p[2] + 0.42, d = Math.hypot(ds, dy);
        if (d >= R) continue;
        const fort = v.tk === 'p' || v.tk === 'tapis' || v.tk === 'figure', nx = d ? ds / d : -1, ny = d ? dy / d : 0;
        v.s = Math.max(0, p[0] + nx * R); v.y = borne(p[1] + ny * R, -4.05, 4.05);
        if (v.tk === 's') { v.y = borne(v.y + (ny >= 0 ? 0.5 : -0.5), -4.05, 4.05); continue; }
        if (nx < -0.55) { if (jeu.toucher(e, v, v.tk === 'p' ? 'brule' : 'choc', '')) { v.y = borne(v.y + (ny >= 0 ? 0.7 : -0.7), -4.05, 4.05); } else { v.y = borne(v.y + (ny >= 0 ? 0.35 : -0.35), -4.05, 4.05); if (!fort) v.v *= 0.6; } }
        else if (!v.rep) v.v = Math.min(v.v, VIT * 0.75);
      }
      if (v.to) continue;
      for (let i = 0; i < e.caisses.length; i++) {
        const ds = Math.abs(v.s - e.caisses[i][0]); if (ds > 0.75) continue;
        for (let q = 0; q < 3; q++) { const dy = Math.abs(v.y - (q - 1) * 2.7); if (dy < 0.95) touches.push([Math.hypot(ds, dy), v, i, q]); }
      }
      if (v.s >= C.long) jeu.arriver(e, v, s0, C, ctx, dt);
    }
    if (touches.length) jeu.ramasser(e, touches, ctx);
    const la = tous.filter((v) => v.arr < 0);
    // Les carapaces se poussent au contact : on peut serrer une voisine contre un parasol. L'étoile renverse.
    for (let a = 0; a < la.length; a++) for (let b = a + 1; b < la.length; b++) {
      const p = la[a], q = la[b], ds = p.s - q.s, dy = p.y - q.y, d = Math.hypot(ds, dy);
      if (d >= 0.86 || p.air || q.air || p.ca || q.ca) continue;
      if (p.tk === 's' && q.tk !== 's') { jeu.toucher(e, q, 'etoile', p.id); continue; }
      if (q.tk === 's' && p.tk !== 's') { jeu.toucher(e, p, 'etoile', q.id); continue; }
      const ny = dy ? Math.sign(dy) : (ctx.alea() < 0.5 ? 1 : -1), k = (0.86 - d) / 2 + 0.01;
      p.y = borne(p.y + ny * k, -4.05, 4.05); q.y = borne(q.y - ny * k, -4.05, 4.05);
    }
    // Dangers du circuit, réglés par l'horloge : les mêmes pour toutes.
    for (const r of C.roule) { const b = rouleur(r, e.h); if (b.on) for (const v of la) if (!v.air && Math.abs(v.s - r[0]) < 0.95 && Math.abs(v.y - b.y) < 0.95) { if (jeu.toucher(e, v, 'roule', '')) v.y = borne(v.y + b.sens * 1, -4.05, 4.05); } }
    for (const r of C.jets) if (geyser(r, e.h).on) for (const v of la) if (!v.air && Math.hypot(v.s - r[0], v.y - r[1]) < 0.95) jeu.toucher(e, v, 'jet', '');
    for (const r of C.tonneaux) { const b = tonneau(r, e.h); if (b.on) for (const v of la) if (!v.air && Math.abs(v.s - b.s) < 0.8 && Math.abs(v.y - r[2]) < 0.95) jeu.toucher(e, v, 'tonneau', ''); }
    for (const r of C.laves || []) { const m = maree(r, e.h); if (m.on) for (const v of la) if (!v.air && v.s > r[0] && v.s < r[1] && v.y * m.cote > LAVEB && jeu.toucher(e, v, 'lave', '')) v.y = borne(v.y - m.cote * 1.6, -4.05, 4.05); }
    e.sol = e.sol.filter((p) => {
      p.t -= dt; const v = jeu.proche(p.s, p.y, 0.68, la.filter((o) => !o.air && !(o.id === p.par && p.t > 24000) && !o.to && !o.rep), ctx);
      if (v) { if (v.tk !== 's') jeu.toucher(e, v, 'banane', p.par); return false; }
      return p.t > 0;
    });
    e.vol = e.vol.filter((b) => {
      b.t -= dt; b.age += dt; const u = s / 2;
      for (let i = 0; i < 2; i++) {
        const vb = b.k === 'c' ? 9 : b.k === 'g' ? VPAS : 12.5;
        if (b.k === 'c') { const o = e.t[b.cib]; if (o && o.arr < 0 && o.s > b.s - 0.5) { const but = Math.atan2(o.y - b.y, Math.max(1.2, o.s - b.s)); b.a += borne(but - b.a, -2.6 * u, 2.6 * u); } for (const p of C.obst) { const ds = p[0] - b.s, dy = p[1] - b.y; if (ds > 0 && ds < 2.6 && Math.abs(dy) < p[2] + 0.45) b.a += (dy > 0 ? -1 : 1) * 5.5 * u; } b.a = borne(b.a, -1.1, 1.1); }
        b.s += Math.cos(b.a) * vb * u / borne(1 - courbure(C, b.s) * b.y, 0.6, 1.4); b.y += Math.sin(b.a) * vb * u;
        if (Math.abs(b.y) > 4.2) { if (b.k === 'c') b.y = borne(b.y, -4.2, 4.2); else { b.y = borne(b.y, -4.2, 4.2); b.a = -b.a; jeu.evt(e, 'rebond', b.s, b.y); } }
        const mur = C.obst.filter((p) => Math.hypot(p[0] - b.s, p[1] - b.y) < p[2] + 0.2)[0];
        if (mur) { if (b.k !== 'n') { jeu.evt(e, 'casse', b.s, b.y, '', b.k); return false; } if (Math.abs(b.a) < 1.6) { b.a = Math.PI - b.a; b.s = Math.min(b.s, mur[0]) - 0.3; jeu.evt(e, 'rebond', b.s, b.y); } } // la noix de coco revient sur ses pas
        const i2 = e.sol.findIndex((p) => Math.hypot(p.s - b.s, p.y - b.y) < 0.6); if (i2 >= 0) { e.sol.splice(i2, 1); jeu.evt(e, 'casse', b.s, b.y, '', b.k === 'g' ? 'b' : b.k); if (b.k !== 'g') return false; }
        if (b.k === 'g') { for (const o of la) if (!o.air && b.vus.indexOf(o.id) < 0 && Math.hypot(o.s - b.s, o.y - b.y) < 1.35) { b.vus.push(o.id); jeu.toucher(e, o, 'pasteque', b.par); } continue; }
        const v = jeu.proche(b.s, b.y, 0.72, la.filter((o) => !o.air && (o.id !== b.par || b.k === 'n' && b.age > 350)), ctx);
        if (v) { if (!jeu.toucher(e, v, b.k === 'c' ? 'crabe' : 'coco', b.par)) jeu.evt(e, 'casse', b.s, b.y, '', b.k); return false; }
      }
      if (b.t <= 0 || b.s > C.long || b.s < 0) { jeu.evt(e, 'casse', b.s, b.y, '', b.k); return false; }
      return true;
    });
    // Des mouettes sauvages passent aussi, sans qu'on les appelle : trois ou quatre par course.
    if (la.length && e.h >= e.sauv) { e.sauv = e.h + 10000 + ctx.entier(0, 8000); for (let i = 0; i <= (js.length > 6 ? 1 : 0); i++) { const id = jeu.cibler(e, ctx, ''), o = e.t[id]; e.mou.push({ n: ++e.n, par: '', cib: id, s: o.s, y: o.y, t: MOUT + 300, fixe: false }); jeu.evt(e, 'sauvage', o.s, o.y, id); } }
    // La mouette suit sa cible, puis choisit son point de chute 0,75 s avant de piquer : freiner, tourner ou charger l'évite.
    e.mou = e.mou.filter((m) => {
      m.t -= dt;
      if (!m.fixe) {
        let p = e.t[m.cib]; if (!p || p.arr >= 0) p = e.t[jeu.cibler(e, ctx, m.par)]; if (!p) return false; m.cib = p.id; m.s = p.s; m.y = p.y;
        if (m.t <= 750) { m.fixe = true; m.s = p.s + p.v * 0.75; m.y = borne(p.y + p.v * Math.sin(p.a) * 0.4, -4, 4); }
      }
      if (m.t > 0) return true;
      let n = 0; for (const v of la) if (Math.hypot(v.s - m.s, v.y - m.y) < MOUR && jeu.toucher(e, v, 'mouette', m.par)) n++;
      jeu.evt(e, 'pique', m.s, m.y, m.cib, n ? 'touche' : ''); return false;
    });
    jeu.resserrer(e, C, ctx);
    for (const v of tous) if (v.arr < 0) v.s = Math.min(v.s, C.long - 0.01);
    e.ev = e.ev.filter((x) => e.h - x[7] < 900);
    if (!e.bascule && tous.some((v) => v.s > C.long * 0.72)) { e.bascule = true; if (!e.premier) e.annonce = 'L’arrivée est en vue, sprintez !'; }
  },
  resserrer(e, C, ctx) {
    const l = ctx.joueurs.map((j) => e.t[j.id]).filter((v) => v).sort((a, b) => b.s - a.s), p = l[0], x = e.ech; if (l.length < 2) return;
    if (e.premier || p.s - l[1].s < ECHM || p.s > C.long - 20) x.id = '';
    else if (x.id !== p.id) { x.id = p.id; x.des = Math.max(x.des, e.h + 1000); }
    else if (e.h >= x.des && !p.to && !p.air && !e.mou.some((m) => m.cib === p.id)) {
      x.des = e.h + ECHT; e.sauv = Math.max(e.sauv, e.h + 5000);
      // Des bananes seulement là où elles se voient et servent : ni après un tremplin, ni contre un obstacle, ni cachées derrière une rangée de cubes.
      const libre = (q) => !C.tremplins.some((z) => z > p.s && z < q + 1) && !C.obst.some((z) => Math.abs(z[0] - q) < 3) && !C.haies.some((z) => q - z > -1.5 && q - z < 4);
      const s = [0, 1.5, -1.5, 3, 4.5, 6].map((d) => r2(p.s + ECHB + d)).filter(libre)[0];
      if (x.n++ % 2 && s) {
        // Trois bananes sur une ligne, un passage libre de l'autre côté : elles fondent avant que le peloton arrive.
        const c = p.y > 0 ? 1 : -1; for (const y of [3.3, 1.7, 0.1]) e.sol.push({ n: ++e.n, s, y: r2(y * c), par: '', t: 4500 });
        jeu.evt(e, 'largue', s, 1.7 * c, p.id);
      } else { e.mou.push({ n: ++e.n, par: '', cib: p.id, s: p.s, y: p.y, t: MOUT + 300, fixe: false }); jeu.evt(e, 'sauvage', p.s, p.y, p.id, 'loin'); }
    }
    // Les piments se posent dix mètres au moins avant la prochaine tortue à passer : elle les voit venir et peut les choisir.
    for (const r of e.caisses) {
      const v = l.filter((o) => o.arr < 0 && o.s < r[0])[0]; if (!v || r[0] - v.s < 10 || r[0] - v.s > 32) continue;
      const ret = p.s - v.s, veut = ret > RETG ? 2 : ret > RETM ? 1 : 0, vus = [1, 2, 3].map((q) => r[q]).filter((o) => !o[1]); let a = vus.filter((o) => o[0] === 'p').length;
      for (const o of ctx.melanger(vus)) if (a < veut && o[0] !== 'p') { o[0] = 'p'; a++; jeu.evt(e, 'pimente', r[0], (r.indexOf(o) - 2) * 2.7, v.id); }
    }
  },
  // La plus proche d'un point. En tête : la plus avancée. Ex æquo au sort.
  proche(s, y, r, liste, ctx, tete) {
    let best = null, bd = r; if (!liste.length) return null;
    for (const v of ctx.melanger(liste)) { const d = tete ? s - v.s : Math.hypot(v.s - s, v.y - y); if (d < bd) { bd = d; best = v; } }
    return best;
  },
  // Vol : l'objet en main change de carapace, s'il y a une place chez la voleuse.
  voler(e, v, o) {
    if (!o.it || o.rl || (v.it && v.rs)) return;
    const x = o.it; o.it = o.rs; o.rs = ''; o.th = e.h; if (v.it) v.rs = x; else { v.it = x; v.th = e.h; } jeu.evt(e, 'vole', v.s, v.y, v.id, x, o.id);
  },
  arriver(e, v, s0, C, ctx, dt) {
    const pas = v.s - s0, trop = pas > 0 ? (v.s - C.long) / pas * dt : 0;
    v.arr = Math.max(1, Math.round(e.h - trop)); v.air = 0; v.ch = 0; v.tb = 0; v.tk = ''; v.en = 0; v.s = C.long; jeu.evt(e, 'arrive', C.long, v.y, v.id);
    if (!e.premier) {
      e.premier = v.id; e.finA = Math.min(e.finA, ctx.maintenant + SPRINT); e.tot = Math.max(1000, e.finA - ctx.maintenant);
      e.annonce = ctx.nom(v.id) + ' est arrivée ! Plus que ' + Math.ceil(e.tot / 1000) + ' secondes !';
    }
  },
  tic(e, dt, ctx) {
    const now = ctx.maintenant;
    // La phase « choix » a deux temps : le vote, puis la présentation du circuit choisi (e.choisi).
    if (e.phase === 'choix' && !e.choisi) {
      // Tous les humains ont voté : on n'attend pas. Les robots ne comptent que si aucun humain ne vote ; ex æquo au sort.
      const hum = ctx.joueurs.filter((j) => !j.robot), qui = hum.length ? hum : ctx.joueurs;
      if (qui.length && qui.every((j) => e.votes[j.id] !== undefined)) e.finA = Math.min(e.finA, now + 1200);
      if (now < e.finA) return;
      const n = jeu.compter(e, ctx), max = Math.max.apply(null, n), i = ctx.choisir([0, 1, 2].filter((k) => n[k] === max));
      e.lieu = e.offres[e.manche - 1][i]; e.choisi = true; e.finA = now + PRESENTE; jeu.monter(e, ctx); e.annonce = CIRCUITS[e.lieu].nom + ' ! ' + CIRCUITS[e.lieu].meca; return;
    }
    if (e.phase === 'choix') { if (now >= e.finA) { e.phase = 'depart'; e.choisi = false; e.finA = now + DEPART; e.annonce = 'Manche ' + e.manche + (e.manche === 3 ? ' : les points comptent double !' : ' : pose le pouce pour courir !'); } return; }
    if (e.phase === 'depart') { if (now >= e.finA) {
      e.phase = 'jeu'; e.finA = now + DUREE; e.annonce = 'C’est parti !';
      // Départ canon : le pouce posé dans les 0,8 dernières secondes donne un petit turbo (≈ 1 m d'avance, une fois).
      for (const j of ctx.joueurs) { const v = e.t[j.id]; if (v && v.go) { v.bouge = true; if (now - v.pose <= 800) { jeu.turbo(v, 'figure'); jeu.evt(e, 'canon', v.s, v.y, v.id); } } }
    } return; }
    if (e.phase === 'bilan') {
      if (now < e.finA) return;
      if (e.manche >= 3) { e.phase = 'fin'; return; }
      e.manche++; e.phase = 'choix'; e.votes = {}; e.finA = now + CHOIX; e.bilan = null; e.annonce = e.manche === 3 ? 'Votez pour le dernier circuit : il compte double !' : 'Votez pour le circuit suivant !';
      return;
    }
    if (e.phase !== 'jeu') return;
    for (let r = Math.min(dt, 2000); r > 0; r -= 50) jeu.etape(e, Math.min(50, r), ctx);
    const js = ctx.joueurs;
    if (now >= e.finA || !js.length || js.every((j) => !e.t[j.id] || e.t[j.id].arr >= 0)) jeu.conclure(e, ctx);
  },
  // Les voix de chaque circuit : celles des humains, ou celles des robots quand aucun humain ne vote.
  compter(e, ctx) {
    const v = ctx.joueurs.filter((j) => e.votes[j.id] !== undefined), h = v.filter((j) => !j.robot), n = [0, 0, 0];
    for (const j of h.length ? h : v) n[e.votes[j.id]]++; return n;
  },
  places(e, js) {
    const cle = (j) => { const v = e.t[j.id]; return !v ? 1e9 : v.arr >= 0 ? v.arr : 1e7 - Math.round(v.s * 10); }, p = {};
    for (const j of js) p[j.id] = 1 + js.filter((k) => cle(k) < cle(j)).length;
    return p;
  },
  conclure(e, ctx) {
    const js = ctx.joueurs.filter((j) => e.t[j.id]), mult = e.manche === 3 ? 2 : 1, pl = jeu.places(e, js), C = CIRCUITS[e.lieu];
    const der = Math.max.apply(null, js.map((j) => pl[j.id]).concat([1]));
    const lignes = js.map((j) => {
      const v = e.t[j.id], p = pl[j.id], g = der < 2 ? 0 : (p === 1 ? 4 : p === der ? 0 : Math.min(3, Math.round(4 * (der - p) / (der - 1)))) * mult;
      e.points[j.id] = (e.points[j.id] || 0) + g;
      let val = !v.bouge ? 'pas joué' : v.arr >= 0 ? butDe(C)[2] + ' en ' + fmt(v.arr / 1000) + ' s' : 'à ' + fmt(C.long - v.s) + ' m ' + butDe(C)[3];
      if (v.vo) val += ' · ' + v.vo + (v.vo > 1 ? ' victimes' : ' victime');
      else if (v.fi) val += ' · ' + v.fi + (v.fi > 1 ? ' figures' : ' figure');
      return { id: j.id, place: p, valeur: val, gain: g };
    }).sort((a, b) => a.place - b.place);
    // Une seule pénalité, pour une faute précise : tortue restée sur la dune, ou touchée par son propre objet.
    const fautifs = lignes.filter((l) => !e.t[l.id].bouge || e.t[l.id].soi);
    if (js.length > 1 && fautifs.length && fautifs.length < js.length) { const l = fautifs[fautifs.length - 1]; ctx.penaliser(l.id, e.t[l.id].bouge ? 's’est touchée avec son propre objet' : 'tortue restée sur la dune'); }
    const maxB = Math.max.apply(null, js.map((j) => e.t[j.id].vo).concat([0])), best = maxB ? js.filter((j) => e.t[j.id].vo === maxB).map((j) => ctx.nom(j.id)) : [];
    const tete = lignes.filter((l) => l.place === 1), maxT = Math.max.apply(null, js.map((j) => e.t[j.id].tu).concat([0])), toup = js.filter((j) => e.t[j.id].tu === maxT);
    const titre = !tete.length ? 'Personne à l’arrivée' : tete.length > 1 ? 'Égalité en tête' : ctx.nom(tete[0].id) + (e.t[tete[0].id].arr >= 0 ? ' plonge la première place' : ' frôle l’arrivée');
    const r = best.length && best.length < 4 ? (best.length > 1 ? 'Terreurs du sable : ' : 'Terreur du sable : ') + best.join(', ') + ' (' + maxB + ')' : maxT && toup.length === 1 ? 'Reine de la toupie : ' + ctx.nom(toup[0].id) + ' (' + maxT + ')' : 'Course serrée';
    e.bilan = { manche: e.manche, titre: titre.replace(' plonge la première place', ' plonge en tête'), rappel: { q: C.nom, r }, lignes };
    e.phase = 'bilan'; e.finA = ctx.maintenant + VOIR; e.annonce = e.bilan.titre;
  },
  // t : une ligne par tortue, dans l'ordre [id, s, y, angle, vitesse, état, reste, place, en main, en réserve, bulle, encre, recharge, hauteur du saut, cible de l'hameçon, répit, figure, angle de visée, dérapage (1 tenu, 2 chargé), vent (-1, 0, 1)].
  // état : 0 court, 1 toupie, 2 piment, 3 étoile, 4 petit turbo, 5 charge, 6 souffle, 7 arrivée, 8 hameçon, 9 aspiration, 10 visée à la pastèque, 11 porté par le courant, 12 dans un canon.
  vue(e, id, ctx) {
    const js = ctx.joueurs.filter((j) => e.t[j.id]), pl = jeu.places(e, js), fin = e.phase === 'bilan' || e.phase === 'fin', sec = (x) => Math.round(x / 100) / 10;
    return {
      phase: e.phase, choisi: e.phase === 'choix' && !!e.choisi, manche: e.manche, manches: 3, lieu: e.lieu, offre: e.phase === 'choix' ? e.offres[e.manche - 1] : null, voix: e.phase === 'choix' ? e.votes : null, nom: CIRCUITS[e.lieu].nom, h: e.h,
      reste: e.phase === 'fin' ? 0 : Math.max(0, e.finA - ctx.maintenant), total: e.phase === 'choix' ? (e.choisi ? PRESENTE : CHOIX) : e.phase === 'depart' ? DEPART : e.phase === 'jeu' ? (e.premier ? e.tot : DUREE) : VOIR,
      annonce: e.annonce, hum: ctx.joueurs.filter((j) => !j.robot).map((j) => j.id), bilan: fin ? e.bilan : null, points: e.points,
      t: js.map((j) => {
        const v = e.t[j.id], et = v.arr >= 0 ? 7 : v.to ? 1 : v.ca ? 12 : v.vi ? 10 : v.ch ? 5 : v.hk ? 8 : v.tk === 'p' ? 2 : v.tk === 's' ? 3 : v.tb ? 4 : v.sf ? 6 : v.cr ? 11 : v.asp ? 9 : 0;
        const cache = v.rl > 0, seul = v.rs === '';
        return [j.id, r2(v.s), r2(v.y), r2(v.a), r2(v.v), et, sec(v.to || v.ca || v.vi || v.tb), pl[j.id], cache && seul && v.it ? '?' : v.it, cache && !seul ? '?' : v.rs, sec(v.bu), sec(v.en), Math.ceil(v.cd / 1000), v.air ? Math.max(0.01, r2(1 - v.air / dureeSaut(CIRCUITS[e.lieu]))) : 0, v.hk ? v.hc : '', v.rep ? 1 : 0, v.fig, r2(v.va), v.dr >= DERA ? 2 : v.dr > 150 ? 1 : 0, v.vt, v.oe ? 1 : 0];
      }),
      // Rangées de cubes : '?' pour le mystère, sans jamais dire ce qu'il cache ; '-' quand une autre vient de le prendre.
      dal: Object.keys(e.dal).map((k) => [k, Math.round(e.dal[k])]), // dalles entamées : [pont/rangée/file, ms depuis le premier pas]
      caisses: e.caisses.map((c) => [1, 2, 3].map((q) => (c[q][2] ? '-' : c[q][1] ? '?' : c[q][0])).join('')), pris: id !== null && e.t[id] ? e.t[id].pris : [],
      sol: e.sol.map((p) => [p.n, p.s, p.y]), vol: e.vol.map((b) => [b.n, b.k, r2(b.s), r2(b.y), r2(b.a), b.cib]),
      mou: e.mou.map((m) => [m.n, r2(m.s), r2(m.y), Math.round(m.t), m.cib, m.fixe ? 1 : 0, m.par ? 1 : 0]), ev: e.ev.map((x) => x.slice(0, 7)),
    };
  },
  // Habile : lit la piste sur douze mètres, choisit sa caisse selon sa place, garde sa bulle pour la menace, lance quand
  // la cible est à portée, réussit ses figures. Maladroit : suit une ligne au hasard et tape sur tout.
  robot(v, id, ctx) {
    if (v.phase === 'choix') return !v.choisi && v.voix[id] === undefined && ctx.alea() < 0.4 ? { type: 'voter', i: Math.floor(ctx.alea() * 3) } : null;
    if (v.phase === 'depart') return v.reste < 750 && ctx.alea() < ctx.niveau ? { type: 'cap', x: 0, go: 1 } : null;
    if (v.phase !== 'jeu') return null;
    const q = ctx.niveau, me = v.t.filter((o) => o[0] === id)[0]; if (!me) return null;
    if (me[5] === 7) return ctx.alea() < 0.3 ? { type: 'splash' } : null;
    if (me[5] === 1) return null;
    const C = CIRCUITS[v.lieu], voit = ctx.alea() < q * (me[11] ? 0.6 : 1), s = me[1], y = me[2], vit = Math.max(3, me[4]), autres = v.t.filter((o) => o[0] !== id && o[5] !== 7);
    // Pastèque : l'angle qui mène à la tortue la plus en vue, sa course comprise, avec le tremblement d'un joueur moyen.
    const tir = () => { let m = null; for (const o of autres) { const d = (o[1] - s) * VPAS / (VPAS - 4.6); if (o[1] - s < 4 || o[1] - s > 24 || o[15] || o[10]) continue; const a = Math.atan2(o[2] - y, d); if (Math.abs(a) > VISA || C.obst.some((p) => p[0] > s && p[0] < s + d && Math.abs(y + Math.tan(a) * (p[0] - s) - p[1]) < p[2] + 0.35)) continue; const n = (o[7] === 1 ? 2 : 0) + autres.filter((z) => z[1] > s && z[1] < s + d && Math.abs(y + Math.tan(a) * (z[1] - s) - z[2]) < 0.9).length - d * 0.03; if (!m || n > m[0]) m = [n, a]; } return m; };
    const vise = () => { const m = voit && tir(); return m ? m[1] + (ctx.alea() - 0.5) * (1 - q) * 0.22 : (ctx.alea() - 0.5) * 0.6; }; // un robot tire après 0,9 s de visée, comme un joueur moyen
    if (me[5] === 10) return { type: 'ligne', y, va: vise(), objet: 0 };
    if (me[5] === 12) return { type: 'ligne', y, droit: voit ? 0.72 + 0.2 * q : 0.05 + ctx.alea() * 0.6 };
    if (me[13]) {
      const fait = !me[16] && ctx.alea() < 0.4 + q * 0.6 ? 1 : 0, an = (C.anneaux || []).filter((n) => n[0] > s + 0.4 && n[0] < s + 9).sort((a, b) => Math.abs(a[1] - y) - Math.abs(b[1] - y))[0];
      return an && ctx.alea() < q ? { type: 'ligne', y: an[1], charge: fait } : fait ? { type: 'charge' } : null;
    }
    const it = me[8]; let objet = 0, charge = 0;
    const avant = autres.filter((o) => o[1] > s), apres = autres.filter((o) => o[1] < s), menace = v.vol.some((b) => (b[5] === id || Math.abs(b[3] - y) < 0.8) && b[2] < s && s - b[2] < 9) || v.mou.some((m) => m[4] === id && m[3] < 1300);
    const large = (d) => !C.obst.some((p) => p[0] > s && p[0] < s + d && Math.abs(p[1] - y) < 1.35) && !v.sol.some((p) => p[1] > s && p[1] < s + d && Math.abs(p[2] - y) < 0.9);
    if (it && it !== '?') {
      if (!voit) objet = ctx.alea() < 0.3 ? 1 : 0;
      else if (it === 'b') objet = apres.some((o) => s - o[1] < 7 && Math.abs(o[2] - y) < 0.9) || (me[9] && apres.some((o) => s - o[1] < 15)) ? 1 : 0;
      else if (it === 'n') objet = avant.some((o) => o[1] - s < 11 && Math.abs(o[2] - y) < 0.6 + (o[1] - s) * 0.12) ? 1 : 0;
      else if (it === 'c') objet = avant.some((o) => o[1] - s < 16) && large(4) ? 1 : 0;
      else if (it === 'g') objet = tir() ? 1 : 0;
      else if (it === 'p') objet = large(11) ? 1 : 0;
      else if (it === 'o') objet = menace ? 1 : 0;
      else if (it === 'e') objet = avant.length >= Math.max(1, autres.length / 2) ? 1 : 0;
      else if (it === 'h') objet = avant.some((o) => o[1] - s < HAMP && o[1] - s > 4) ? 1 : 0;
      else if (it === 's') objet = 1;
      else if (it === 'm') objet = 1;
      if (voit && !objet && me[9] && ctx.alea() < 0.12 && it !== 'm') objet = 1; // deux objets en stock : on ne les garde pas toute la course
    }
    const dur = C.long - s < 25 && it && voit && it !== 'm'; if (dur && ctx.alea() < 0.5) objet = 1;
    if (!objet && !me[12]) { if (voit) charge = autres.some((o) => o[1] - s > 0.3 && o[1] - s < 2.4 && Math.abs(o[2] - y) < 0.7 && !o[15] && o[5] !== 1) ? 1 : 0; else if (ctx.alea() < 0.08) charge = 1; }
    // Notes des lignes possibles sur les douze mètres qui viennent.
    let best = y, note = -1e9, frein = 0;
    const libre = !(it && me[9]), envie = (c) => (c === '?' ? 0.8 : me[7] === 1 ? (c === 'b' || c === 'o' ? 1.2 : c === 'p' || c === 'n' ? 0.7 : 0.2) : c === 'b' ? 0.6 : c === 'p' && Math.max.apply(null, autres.map((o) => o[1]).concat([0])) - s > RETM ? 1.5 : 1);
    for (let i = 0; i <= 12; i++) {
      const c = -4 + i * 8 / 12; let n = -Math.abs(c - y) * 0.16 - Math.abs(c) * 0.02;
      const sur = (ds, dy, r, prix) => { if (ds < 0.2 || ds > 13) return; const la = Math.abs(c - y) > 0.1 ? y + borne(c - y, -ds * 0.55, ds * 0.55) : c; if (Math.abs(la - dy) < r) n -= prix * (ds < 6 ? 1.4 : 1); };
      if (voit) {
        for (const p of C.obst) sur(p[0] - s, p[1], p[2] + 0.6, 3);
        for (const p of v.sol) sur(p[1] - s, p[2], 0.85, 3);
        for (const r of C.roule) { const ds = r[0] - s; if (ds > 0 && ds < 10) { const b = rouleur(r, v.h + ds / vit * 1000); if (b.on) sur(ds, b.y, 1.3, 3); } }
        for (const r of C.jets) { const ds = r[0] - s; if (ds > 0 && ds < 10 && geyser(r, v.h + ds / vit * 1000).on) sur(ds, r[1], 1.2, 3); }
        for (const r of C.tonneaux) { const b = tonneau(r, v.h); if (b.on && b.s > s && b.s < s + 16) sur((b.s - s) * 0.55, r[2], 1.2, 3); }
        for (const m of v.mou) if (m[5] && Math.abs(m[1] - s) < 6 && Math.abs(c - m[2]) < MOUR + 0.3) n -= 3;
        for (const p of C.tapis) { const ds = p[0] - s; if (ds > 0 && ds < 9 && Math.abs(c - p[1]) < 0.8) n += 0.9; }
        if (libre) v.caisses.forEach((k, r) => { const ds = C.haies[r] - s; if (ds > 0.3 && ds < 11 && v.pris.indexOf(r) < 0) for (let z = 0; z < 3; z++) if (Math.abs(c - (z - 1) * 2.7) < 0.75) n += k[z] === '-' ? (ds > 6 ? 0.4 : 0) : envie(k[z]) * (autres.some((o) => o[1] > s && o[1] < C.haies[r] && !(o[8] && o[9]) && Math.abs(o[2] - (z - 1) * 2.7) < 0.95) ? 0.3 : 1); }); // une autre y sera avant moi
        if (C.cour) for (const k of C.cour) for (const d of [2, 5]) if (s + d > k[0] && s + d < k[1] && Math.abs(c - milieuCour(k, s + d)) < 0.8) n += 0.8;
        for (const r of C.tours || []) { const ds = r[0] - s, dy = (c - r[1]) * r[2]; if (ds > -0.5 && ds < 8 && Math.abs(dy) < TOURR) n += dy > 0.5 && dy < 1.8 ? 0.9 : dy < 0 ? -0.9 : 0; }
        for (const b of C.bonds || []) { const ds = b[0] - s; if (ds > 0.3 && ds < 8 && Math.abs(c - b[1]) < 0.7) n += 0.7; }
        for (const b of C.anneaux || []) { const ds = b[0] - s; if (ds > 0.3 && ds < 11 && Math.abs(c - b[1]) < 0.9) n += 0.6; }
        for (const k of C.canons || []) { const ds = k[0] - s; if (ds > 0.5 && ds < 9 && Math.abs(c - k[1]) < 0.75) n += 1.1; }
        if (C.dalles) for (const d of [1.2, 3, 5, 7]) { const DALA = dalA(v.t.length), DALT = dalT(v.t.length), k = dalleDe(C, s + d, Math.abs(c - y) > 0.1 ? y + borne(c - y, -d * 0.55, d * 0.55) : c); if (!k) continue; const u = v.dal.filter((x) => x[0] === k.z + '/' + k.i + '/' + k.c)[0]; if (u) { const t = u[1] + d / vit * 1000; if (t > DALA - 60 && t < DALA + DALT + 60) n -= d < 4 ? 2.6 : 1.5; } }
        for (const f of C.flips || []) { const ds = f[0] - s; if (ds > -1 && ds < 9 && Math.abs(c) > 0.5) { const b = batte(f, v.h, Math.sign(c)), t1 = Math.max(0, ds - FLIL + 0.2) / vit * 1000, t2 = (ds + FLIL - 0.2) / vit * 1000; if ([b.dans, b.dans + FLIP].some((t) => t > t1 - 150 && t < t2)) n += 1.8; } }
        for (const p of C.champis || []) { sur(p[0] - s, p[1], p[2] + 0.2, 1.6); const ds = p[0] - s, l = Math.abs(c - p[1]) - p[2]; if (ds > 0.3 && ds < 6 && l > 0.05 && l < 0.45) n += 0.35; }
        for (const f of C.flaques || []) sur(f[0] - s, f[1], f[2], 0.5);
        for (const r of C.rails || []) if (s > r[0] - 6 && s < r[1] - 1) { const R = rail(r, v.h + 900); n += 1.6 * R.v[fileRail(c)]; }
        for (const r of C.laves || []) if (s > r[0] - 7 && s < r[1]) { const m = maree(r, v.h + (s < r[0] ? (r[0] - s) / vit * 1000 : 500)), m0 = maree(r, v.h); if (((m.on || m.alerte && m.u > 500) && c * m.cote > -0.2) || (s > r[0] - 1 && (m0.on || m0.alerte) && c * m0.cote > -0.2)) n -= 4; }
        if (C.vents) for (const r of C.vents) if (s > r[0] && s < r[1]) { const w = rafale(r, v.h + 400); if (w.on || w.alerte) n -= Math.max(0, c * w.sens) * 0.25; }
        const p6 = courbure(C, s + 4); n += p6 * c * 1.6; // la corde
      } else n = ctx.alea() - Math.abs(c - y) * 0.12;
      if (n > note) { note = n; best = c; }
    }
    if (voit && v.mou.some((m) => m[4] === id && m[5] && !me[10])) frein = 1;
    const ordre = { type: 'ligne', y: Math.round(best * 100) / 100, objet, charge, f: frein }; (C.yeux || []).forEach((r, i) => { if (s > r[0] - 8 && s < r[1] && ((+id || 1) * 7 + i * 3 + Math.floor(v.h / 60000)) % 10 / 10 < q + 0.1) ordre.sage = 1; }); if (it === 'g' && objet) ordre.va = vise(); return ordre;
  },
  fini: (e) => e.phase === 'fin',
  scores(e, ctx) { const s = {}; for (const j of ctx.joueurs) s[j.id] = e.points[j.id] || 0; return s; },
  depart() {},
};
