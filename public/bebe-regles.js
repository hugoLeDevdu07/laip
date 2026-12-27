// Bébé Monstre : ce que le PC, les téléphones et la télé partagent. Les soins, les bruits de la maison, les niveaux et les mots.
// Un seul fichier de chiffres : lib/bebe-monde.js juge avec, public/bebe-corps.js mesure les gestes avec, outils/bebe-mesures.js vérifie l'équilibre avec.
(function (g) {
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // ---------- les soins ----------
  // Deux familles. « doux » : facile, mais la nuit n'avance que d'un petit pas, donc il en faudra davantage. « ose » : la nuit avance bien plus, et une maladresse coûte cher.
  // besoin : ce que le téléphone doit savoir faire (« gestes », « tour » pour le gyroscope, « micro »). doigt : le soin existe aussi sans capteur. mini : le temps le plus court, que le PC impose. temps : le temps donné.
  // calme : au-dessus de cette vivacité, en m/s², le bébé sent qu'on le secoue. Une main posée reste sous 0,5, un pas de marche fait 1 à 3.
  var SOINS = {
    biberon: { icone: '🍼', nom: 'Le biberon', rang: 'doux', besoin: 'gestes', doigt: true, mini: 5, temps: 22, calme: 2.4, faire: 'Penche le téléphone : garde le lait dans le vert.', auDoigt: 'Glisse de haut en bas : garde le lait dans le vert.', tele: 'lui donne le biberon' },
    tetine: { icone: '🎯', nom: 'La tétine perdue', rang: 'doux', besoin: 'gestes', doigt: true, mini: 3, temps: 24, calme: 2.4, faire: 'Penche doucement : fais rouler la tétine jusqu’à sa bouche.', auDoigt: 'Pousse la tétine du doigt jusqu’à sa bouche.', tele: 'cherche la tétine dans le noir' },
    caresse: { icone: '💗', nom: 'La caresse', rang: 'doux', besoin: null, doigt: true, mini: 5, temps: 20, calme: 2.4, faire: 'Suis le cœur du bout du doigt, sans te presser.', tele: 'lui caresse le front' },
    couche: { icone: '🧷', nom: 'La couche', rang: 'doux', besoin: null, doigt: true, mini: 4, temps: 22, calme: 2.4, faire: 'Tire les trois attaches. Très, très lentement.', tele: 'change la couche' },
    manivelle: { icone: '🎶', nom: 'La boîte à musique', rang: 'doux', besoin: null, doigt: true, mini: 5, temps: 22, calme: 2.4, faire: 'Tourne la manivelle du doigt. Ni trop vite, ni trop lentement.', tele: 'tourne la boîte à musique' },
    secret: { icone: '🤫', nom: 'Le secret', rang: 'doux', besoin: 'micro', doigt: false, mini: 4, temps: 22, calme: 2.4, faire: 'Garde le doigt sur son oreille, et chuchote-lui la réponse :', tele: 'lui chuchote un secret' },
    rot: { icone: '👋', nom: 'Le rot', rang: 'ose', besoin: 'gestes', doigt: true, mini: 3, temps: 18, calme: 12, faire: 'Tapote le dos du téléphone. Huit petites tapes, pas trop fort.', auDoigt: 'Touche son dos quand l’aiguille est dans le vert.', tele: 'lui fait faire son rot' },
    ventre: { icone: '🙃', nom: 'Sur le ventre', rang: 'ose', besoin: 'gestes', doigt: false, mini: 4, temps: 18, calme: 5, faire: 'Retourne-le, écran vers le bas. Il ronronne ? Reviens doucement.', tele: 'le retourne sur le ventre' },
    ronde: { icone: '🎠', nom: 'Le manège', rang: 'ose', besoin: 'tour', doigt: false, mini: 4, temps: 20, calme: 3.6, faire: 'Debout ! Fais un tour complet sur toi-même, lentement.', tele: 'fait le manège' },
    marche: { icone: '👣', nom: 'La promenade', rang: 'ose', besoin: 'gestes', doigt: false, mini: 5, temps: 20, calme: 6, faire: 'Debout ! Marche dans la pièce en le portant.', tele: 'le promène dans la maison' },
    mouche: { icone: '🦟', nom: 'Le moustique', rang: 'ose', besoin: null, doigt: true, mini: 3, temps: 20, calme: 2.4, faire: 'Attrape-le quand il se pose sur la couverture. Jamais sur son nez !', tele: 'chasse le moustique' },
    pied: { icone: '🦩', nom: 'Le flamant rose', rang: 'ose', besoin: 'gestes', doigt: true, mini: 5, temps: 20, calme: 3.2, faire: 'Debout sur un pied, un doigt sur son cœur, sans bouger.', auDoigt: 'Debout sur un pied, le doigt sur son cœur, sans le lâcher.', tele: 'le berce sur un pied' },
  };
  // Ce que ce téléphone peut proposer. sait : { gestes, tour, micro }.
  function possibles(rang, sait) { return Object.keys(SOINS).filter(function (k) { var s = SOINS[k]; return s.rang === rang && (!s.besoin || sait[s.besoin] || s.doigt); }); }

  // ---------- la maison ----------
  // Un bruit prévient sur le téléphone de son gardien, puis se met à sonner pour de vrai jusqu'à ce qu'on le calme.
  var BRUITS = {
    chien: { icone: '🐶', nom: 'Le chien', mon: 'Ton chien', calme: 'Ton chien dort.', bientot: 'Ton chien dresse l’oreille…', fort: 'Ton chien aboie !', geste: 'Caresse-le', le: 'le chien', son: 'son chien' },
    reveil: { icone: '⏰', nom: 'Le réveil', mon: 'Ton réveil', calme: 'Ton réveil se tait.', bientot: 'Ton réveil va sonner…', fort: 'Ton réveil sonne !', geste: 'Attrape le bouton, trois fois', le: 'le réveil', son: 'son réveil' },
    porte: { icone: '🚪', nom: 'La porte', mon: 'Ta porte', calme: 'Ta porte est fermée.', bientot: 'Un courant d’air pousse ta porte…', fort: 'Ta porte grince !', geste: 'Referme-la, sans la claquer', le: 'la porte', son: 'sa porte' },
    robinet: { icone: '🚰', nom: 'Le robinet', mon: 'Ton robinet', calme: 'Ton robinet est fermé.', bientot: 'Ton robinet se dévisse…', fort: 'Ton robinet goutte !', geste: 'Tourne-le pour le fermer', le: 'le robinet', son: 'son robinet' },
    radio: { icone: '📻', nom: 'La radio', mon: 'Ta radio', calme: 'Ta radio est éteinte.', bientot: 'Ta radio grésille…', fort: 'Ta radio hurle !', geste: 'Baisse le son', le: 'la radio', son: 'sa radio' },
    volet: { icone: '💨', nom: 'Le volet', mon: 'Ton volet', calme: 'Ton volet est tiré.', bientot: 'Le vent secoue ton volet…', fort: 'Ton volet claque !', geste: 'Tiens-le fermé', le: 'le volet', son: 'son volet' },
  };
  var BRUIT = { prevenir: 2.4, crier: 8 }; // secondes de silence où l'on peut encore l'arrêter, puis la durée la plus longue du vacarme

  // ---------- la nuit ----------
  var NUIT = 540, CHAPITRES = [
    { nom: 'Il s’endort', de: '22 h', a: '1 h', texte: 'La maison est calme. Apprenez à le porter.' },
    { nom: 'Il rêve', de: '1 h', a: '4 h', texte: 'La maison se réveille : gardez vos téléphones sous les yeux.' },
    { nom: 'Il fait ses dents', de: '4 h', a: '7 h', texte: 'Son sommeil est tout léger, et les bruits s’enchaînent.' },
  ];
  // Combien de soins « moyens » font la nuit. mains : le nombre de vrais joueurs. Chacun porte le bébé au moins une fois.
  function soins(duree, mains) { return Math.min(20, duree === 'court' ? Math.max(6, mains) : duree === 'long' ? Math.max(13, Math.ceil(1.6 * mains)) : Math.max(9, Math.ceil(1.15 * mains))); }
  // Un soin doux avance la nuit d'un petit pas, un soin osé de bien plus ; raté, le temps passe un peu quand même. Une crise fait passer du temps : la nuit finit toujours.
  var PAS = { doux: 0.8, ose: 1.45, rate: 0.35, crise: 0.4 };
  // Le sommeil du bébé. gain : ce que lui font les maladresses et les bruits. repos : ce qu'il oublie par seconde de calme. bercer : le temps pour le rendormir. ecart : le temps entre deux bruits, par tiers de nuit.
  var SOMMEILS = {
    lourd: { nom: 'Lourd', texte: 'Pour découvrir, ou avec des enfants.', gain: 1.3, repos: 1.1, bercer: 21, ecart: [22, 15, 12] },
    normal: { nom: 'Normal', texte: 'Il faut s’appliquer, et chanter juste assez fort.', gain: 1.85, repos: 0.9, bercer: 16.5, ecart: [18, 12, 9] },
    leger: { nom: 'Léger', texte: 'Un rien le réveille. Pour les parents aguerris.', gain: 2, repos: 0.75, bercer: 16.5, ecart: [14, 9, 7] },
  };
  var BERCE = { periode: 3.6, annonce: 2.8 }; // la lune va et revient en 3,6 s ; on a 2,8 s pour se mettre debout avant que ça compte
  function lune(t) { return Math.sin(2 * Math.PI * (t - BERCE.annonce) / BERCE.periode); } // t : depuis qu'il a ouvert un œil

  // L'air d'« Au clair de la lune », que tout le monde connaît, avec des mots pour lui. Une ligne par aller-retour de la lune, et huit temps par ligne.
  // AIR : [demi-tons depuis le do, temps] pour chaque syllabe.
  var PAROLES = ['Au clair de la lune,', 'petit monstre, dors.', 'Ferme ta paupière,', 'il fait noir dehors.'];
  var AIR = [[[0, 1], [0, 1], [0, 1], [2, 1], [4, 2], [2, 2]], [[0, 1], [4, 1], [2, 1], [2, 1], [0, 4]]]; AIR = AIR.concat(AIR);

  // ---------- le bébé ----------
  var NOMS = ['Groumf', 'Boubouille', 'Zigotte', 'Patapon', 'Grizou', 'Bulbo', 'Moufle', 'Babouche', 'Gloups', 'Ronfline', 'Chamalo', 'Tartignol', 'Pustule', 'Raoul', 'Bidule', 'Frimousse'];
  function visage(hasard) { var n = function (k) { return Math.floor(hasard() * k); }; return { nom: NOMS[n(NOMS.length)], couleur: n(6), cornes: n(4), yeux: [2, 2, 2, 1, 3][n(5)], taches: n(3), dent: n(3) }; }

  // Ce qu'on lui chuchote : seule la personne qui le porte lit la question. Rien n'est enregistré ni envoyé.
  var SECRETS = [
    ['Ta plus grosse bêtise d’enfant.', 'Ce que tu fais quand personne ne regarde.', 'La dernière fois que tu as pleuré.', 'Le cadeau que tu as détesté en souriant.', 'Ta chanson honteuse.', 'Un mensonge que tu as dit cette semaine.', 'Ce que tu as mangé en cachette.', 'Le surnom que tu n’avoues jamais.', 'Ta peur la plus ridicule.', 'Le métier que tu voulais faire à six ans.', 'Ce que tu as cassé sans le dire.', 'La personne ici qui ronfle sûrement le plus.', 'Ce que tu ferais si tu étais invisible une heure.', 'Ton dernier rêve bizarre.'],
    ['La personne ici que tu appellerais à trois heures du matin.', 'Le message que tu regrettes d’avoir envoyé.', 'Ton pire rendez-vous.', 'La personne de cette pièce qui t’a déjà fait rêver.', 'Ce que tes parents ne savent toujours pas.', 'La dernière fois que tu as fait semblant.'],
    ['L’endroit le plus osé où tu as embrassé quelqu’un.', 'La personne ici que tu trouves la plus séduisante.', 'Ton fantasme le plus avouable.', 'La dernière photo que tu ne montrerais à personne.', 'Ce qui te fait craquer à tous les coups.'],
  ];

  // ---------- les mots ----------
  // « le chien d’Ana », « le chien de Tom ».
  function de(nom) { return (/^[aeiouyhàâäéèêëîïôöùûüœ]/i.test(nom) ? 'd’' : 'de ') + nom; }
  // Pourquoi il a ouvert un œil, pour toute la table. q : { quoi, mot }. nom : la personne, s'il y en a une.
  function cause(q, nom) {
    var m = q.mot, S = SOINS[m] && SOINS[m].nom.toLowerCase();
    if (q.quoi === 'bruit') return 'Réveillé par ' + BRUITS[m].le + (nom ? ' ' + de(nom) : '');
    if (q.quoi === 'geste' && nom) return S ? 'Une maladresse ' + de(nom) + ' pendant ' + S : nom + ({ secoue: ' l’a secoué', passage: ' l’a secoué au passage', tombe: ' a laissé tomber le téléphone', rate: ' n’a pas fini son soin' }[m] || ' l’a secoué');
    return { geste: 'Secoué entre deux mains', abandon: 'Plus personne ne le tenait', salle: 'La salle a fait trop de bruit', jeu: 'Trop excité par ' + S, soleil: 'Le soleil lui a chatouillé le nez' }[q.quoi] || 'Un peu de tout : un bruit, une secousse…';
  }
  // La même chose, à côté du verre de la personne.
  function motif(q) { var m = q.mot; return q.quoi === 'bruit' ? BRUITS[m].son + ' a réveillé le bébé' : SOINS[m] ? 'maladresse pendant ' + SOINS[m].nom.toLowerCase() : { secoue: 'a secoué le bébé', passage: 'a secoué le bébé au passage', tombe: 'a laissé tomber le bébé', rate: 'soin pas fini' }[m] || 'a réveillé le bébé'; }
  // 22 h, 23 h 20, 0 h 40 : la nuit avance de cinq minutes en cinq minutes.
  function heure(m) { m = 5 * Math.round(borne(m, 0, NUIT) / 5) + 22 * 60; var h = Math.floor(m / 60) % 24, r = m % 60; return h + ' h' + (r ? ' ' + (r < 10 ? '0' : '') + r : ''); }
  // Ce que dit son visage : 0 il dort, 1 il remue, 2 il grogne, 3 un œil va s'ouvrir.
  function humeur(eveil) { return eveil < 30 ? 0 : eveil < 55 ? 1 : eveil < 80 ? 2 : 3; }
  var HUMEURS = ['Il dort à poings fermés', 'Il remue', 'Il grogne', 'Il va se réveiller !'];

  g.BebeRegles = { borne: borne, SOINS: SOINS, possibles: possibles, BRUITS: BRUITS, BRUIT: BRUIT, NUIT: NUIT, CHAPITRES: CHAPITRES, soins: soins, PAS: PAS, SOMMEILS: SOMMEILS, BERCE: BERCE, lune: lune, PAROLES: PAROLES, AIR: AIR, NOMS: NOMS, visage: visage, SECRETS: SECRETS, de: de, cause: cause, motif: motif, heure: heure, humeur: humeur, HUMEURS: HUMEURS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
