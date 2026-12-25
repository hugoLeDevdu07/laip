// L'ascenseur : ce qui attend à chaque étage. Le même fichier sert au serveur et aux écrans : à graine égale, tout le monde voit
// arriver les mêmes gens au même moment. Le téléphone ferme donc sa porte sans attendre le Wi-Fi, et le serveur recalcule le résultat.
// Tous les temps sont en millisecondes depuis le début de l'ouverture des portes.
(function (racine) {
  var HAUT = 10, OUVERTURE = 600, FERMETURE = 450, PASSE = 300, DESCENTE = 1900;
  // PASSE : après l'appui, on peut encore se glisser entre les portes pendant 300 ms. C'est vrai pour les humains comme pour les monstres.
  // d : durée du trajet dans le couloir, donc le temps pendant lequel on peut reconnaître quelqu'un.
  var HUMAINS = {
    cadre: { nom: 'cadre pressé', d: 4300 }, telephone: { nom: 'accro au téléphone', d: 5000 }, mamie: { nom: 'mamie', d: 7000 }, joggeuse: { nom: 'joggeuse', d: 3200 },
    livreur: { nom: 'livreur', d: 3900 }, enfant: { nom: 'enfant au ballon', d: 3700 }, touriste: { nom: 'touriste', d: 4800 }, infirmier: { nom: 'infirmier', d: 4000 },
  };
  var MONSTRES = {
    sourire: { nom: 'Le Grand Sourire', texte: 'Tout noir, trop grand, bien trop content', d: 5200, visage: 0.87 },
    courant: { nom: 'Le Courant d’air', texte: 'Il flotte et on voit à travers', d: 4600, visage: 0.8 },
    cou: { nom: 'Le Cou', texte: 'Costume correct, cou incorrect', d: 5000, visage: 0.93 },
    plafond: { nom: 'La Plafonnière', texte: 'Elle arrive par le plafond', d: 4400, visage: 0.62 },
    nounou: { nom: 'La Nounou', texte: 'Huit membres, huit yeux, un seul câlin', d: 3600, visage: 0.5 },
    gueule: { nom: 'La Gueule', texte: 'Pas de tête. Elle n’en a pas besoin', d: 4700, visage: 0.62 },
    parasite: { nom: 'Monsieur Parasite', texte: 'Une télé pour tête, il avance par sauts', d: 5400, visage: 0.88 },
    torticolis: { nom: 'Torticolis', texte: 'Sa tête fait des tours complets', d: 4400, visage: 0.87 },
  };
  // Les monstres les plus voyants d'abord ; ceux qui ressemblent à des gens arrivent plus bas.
  var ENTREE = { sourire: 0, courant: 0, plafond: 0, nounou: 1, gueule: 2, cou: 2, parasite: 3, torticolis: 4 };

  // Il ne se montre jamais autrement : immobile à la lumière, il avance dans le noir.
  MONSTRES.mannequin = { nom: 'Le Mannequin', texte: 'Immobile. Il avance quand la lumière saute', d: 9000, visage: 0.9 };

  // Les faux humains : ils arrivent comme tout le monde et se transforment à la dernière seconde. Leur ombre griffue et leurs yeux les trahissent avant.
  // Ceux qui flottent ou marchent au plafond ne savent pas se déguiser.
  var DEGUISES = ['sourire', 'nounou', 'gueule', 'cou', 'parasite', 'torticolis'];
  // Le même paquet à chaque descente, seul l'ordre change : 31 humains à prendre et les mêmes pièges. Un bon score ne vient donc pas d'un bon tirage.
  var PAQUET = [0, 2, 2, 3, 3, 3, 4, 4, 5, 5];
  // Comment le monstre arrive, du 8e étage au premier. Le 10e est toujours simple, et le 9e montre un monstre qui passe sans entrer.
  // mue : faux humain. duo : caché derrière le dernier humain. cote : il sort de la porte entrouverte. statue : le Mannequin. marche : à découvert, mais la porte de l'ascenseur est grippée.
  var ARRIVEES = ['mue', 'mue', 'mue', 'duo', 'duo', 'cote', 'statue', 'marche'];
  // Niveau « doux » (reglage.calme) : le jeu d'avant, sans pièges, avec quatre faux humains.
  var ARRIVEES_CALMES = ['mue', 'mue', 'mue', 'mue', 'marche', 'marche', 'marche', 'marche'];
  // GRIPPE : le temps pendant lequel on peut encore se glisser quand la porte est grippée. SEUIL : où donne la porte entrouverte, en mètres. NOIR : durée d'une coupure.
  // MORSURE : un mordu qui monte fait perdre deux personnes. Placé devant trois humains, le laisser monter rapporte 1 ; devant un seul, il coûte 1. Il faut compter la file.
  var GRIPPE = 950, SEUIL = 4.2, LONG = 16, NOIR = 380, MORSURE = 2, PLACES = [13.5, 10, 6.8, 3.9, 1.5];

  function alea(graine) { // mulberry32 : entiers seulement, donc identique sur tous les appareils
    var a = graine >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function tirer(r, poids) { var k, t = 0; for (k in poids) t += poids[k]; t *= r(); for (k in poids) if ((t -= poids[k]) <= 0) return k; return k; }

  function melanger(r, l) { for (var i = l.length - 1, j, x; i > 0; i--) { j = Math.floor(r() * (i + 1)); x = l[i]; l[i] = l[j]; l[j] = x; } return l; }
  function programme(reglage, essai) { // ce que chaque étage contient, tiré une fois par descente
    var r = alea((reglage.graine ^ Math.imul(essai, 0x9E3779B1) ^ 0x51ED270B) >>> 0), n, l, i, v, pris = {}; r(); r();
    function choisir(f) { var c = []; for (i = 1; i < HAUT; i++) if (f(n[i], l[i].arrivee, i)) c.push(i); return c.length ? c[Math.floor(r() * c.length)] : -1; }
    function poser(cle, valeur, f) { var k = choisir(function (n, a, i) { return !l[i][cle] && f(n, a, i); }); if (k > 0) l[k][cle] = valeur; }
    n = melanger(r, PAQUET.slice()); if (!n[0]) { i = 1 + Math.floor(r() * 9); n[0] = n[i]; n[i] = 0; } // le premier étage n'est jamais un piège
    v = ['marche', 'marche'].concat(melanger(r, (reglage.calme ? ARRIVEES_CALMES : ARRIVEES).slice())); l = n.map(function (n, i) { return { n: n, arrivee: v[i] }; });
    if (reglage.calme) return l;
    if (!n[1]) { i = 2 + Math.floor(r() * 8); n[1] = l[1].n = n[i]; n[i] = l[i].n = 0; } // il faut du monde au 9e pour que le passant serve à quelque chose
    for (i = 2; i < HAUT; i++) if (!n[i] && v[i] === 'duo') { var j = 2; while (v[j] === 'duo') j++; l[i].arrivee = v[j]; l[j].arrivee = 'duo'; } // derrière qui se cacher, sinon ?
    l.forEach(function (e, i) { if (i > 1 && e.arrivee === 'marche') e.grippe = true; });
    l[1].passant = true; poser('passant', true, function (n, a, i) { return i > 1 && n > 1 && (a === 'mue' || a === 'marche'); }); poser('passant', true, function (n, a, i) { return i > 1 && n > 2 && a !== 'statue' && a !== 'cote'; });
    poser('noir', true, function (n, a) { return a === 'mue'; }); poser('noir', true, function (n, a) { return a === 'duo'; });
    poser('mordu', 3, function (n) { return n === 5; }); poser('mordu', 1, function (n) { return n === 3; });
    poser('masque', true, function (n) { return n > 1; }); poser('masque', true, function (n) { return n > 1; });
    poser('voisin', true, function (n, a, i) { return n > 1 && a !== 'cote' && !l[i].masque; }); // un vrai humain sort aussi de la porte de côté
    poser('entrouverte', true, function (n, a) { return a !== 'cote'; });      // et parfois il n'en sort personne
    return l;
  }
  // Un étage : des humains, puis forcément un monstre. Attendre finit donc toujours mal, il n'y a pas d'étage gratuit.
  // Le dernier humain arrive juste devant le monstre : le « retardataire ». Le prendre vaut 1, le rater ne coûte rien, le confondre coûte toute la cabine.
  // reglage.marge : 1 au niveau normal, plus grand = plus facile. reglage.poids : les monstres qui ont déjà eu ces joueurs reviennent plus souvent.
  // Rend { gens, fin, tueur, passe, porte, noir, coupures, piege } ; tueur est celui qui entre à « fin », les autres monstres ne font que passer ou suivent.
  function creerEtage(reglage, essai, etage) {
    var r = alea((reglage.graine ^ Math.imul(essai, 0x9E3779B1) ^ Math.imul(etage, 0x85EBCA6B)) >>> 0), k = HAUT - etage, marge = reglage.marge || 1, gens = [], i, t, x, cote, p = programme(reglage, essai)[k], n = p.n, venue = p.arrivee, serre, fin, tueur, dernier, coupures = [];
    r(); r();
    function visiteur() { return tirer(r, { cadre: 3, telephone: 2, mamie: 1, joggeuse: 2, livreur: 2, enfant: 2, touriste: 2, infirmier: 1.5 }); }
    function humain(t, plus) { var type = visiteur(), c; x = cote * (0.25 + r() * 0.55); cote = -cote; c = { type: type, t: Math.round(t), d: Math.round(HUMAINS[type].d * (0.9 + r() * 0.2)), x: x, v: Math.floor(r() * 1e6) }; for (var q in plus) c[q] = plus[q]; gens.push(c); return c; }
    cote = r() < 0.5 ? 1 : -1; t = 2500 + r() * 800;
    var porte = p.passant || p.voisin || p.entrouverte || venue === 'cote' ? (r() < 0.5 ? 1 : -1) : 0, libres = venue === 'duo' ? n - 1 : n, masque = p.masque ? Math.floor(r() * libres) : -1, voisin = p.voisin ? Math.floor(r() * libres) : -1;
    for (i = 0; i < n; i++) {
      if (i) t += 600 + r() * 700;
      if (p.mordu && n - i === p.mordu) { humain(t, { mordu: true }); t += 600 + r() * 300; } // il monte avec les autres, et il a faim
      dernier = humain(t); if (i === masque) { dernier.masque = tirer(r, { sourire: 1, torticolis: 1, gueule: 1 }); dernier.d = Math.max(dernier.d, 4400); }
      if (i === voisin) { dernier.porte = true; dernier.d = 1900 + Math.round(r() * 400); dernier.x = porte * Math.abs(dernier.x); }
    }
    serre = (770 - 20 * k + (r() - 0.5) * 120) * marge; if (venue === 'duo') serre = Math.max(880, (960 - 14 * k) * marge); // le temps de le voir se déplier
    fin = Math.round(n ? t + serre : 3100 + r() * 700);
    var poids = {}, q; for (q in MONSTRES) if (ENTREE[q] <= k) poids[q] = (reglage.poids && reglage.poids[q]) || 1;
    function parmi(l) { var o = {}; l.forEach(function (q) { o[q] = (reglage.poids && reglage.poids[q]) || 1; }); return tirer(r, o); }
    function monstre(t, type, plus) { type = type || tirer(r, poids); var c = { type: type, monstre: true, t: Math.round(t), d: Math.round(MONSTRES[type].d * (1 - 0.018 * k)), x: cote * (0.2 + r() * 0.5), v: Math.floor(r() * 1e6) }; for (var q in plus) c[q] = plus[q]; gens.push(c); cote = -cote; return c; }
    if (venue === 'mue') { // mue : combien de temps avant la porte il se montre. Il reste au moins 0,55 s pour réagir, même au niveau le plus dur.
      var faux = tirer(r, { cadre: 3, telephone: 3, mamie: 1.5, livreur: 2, touriste: 3, infirmier: 2 }); // jamais les plus rapides : on doit avoir le temps de voir leur ombre
      tueur = monstre(fin, parmi(DEGUISES), { faux: faux, mue: Math.round(Math.max(850, ((reglage.calme ? 1250 : 1050) - 20 * k) * (0.5 + 0.5 * marge))), d: Math.round(HUMAINS[faux].d * (1.05 + r() * 0.2)), x: cote * (0.5 + r() * 0.25) });
    } else if (venue === 'duo') { // il marche plié en deux sur les talons du dernier humain, puis se déplie sur le seuil
      tueur = monstre(fin, parmi(['cou', 'torticolis', 'parasite', 'gueule', 'sourire']), { colle: dernier.t, d: dernier.d = Math.max(dernier.d, 4200), x: dernier.x, devant: dernier.type });
    } else if (venue === 'cote') tueur = monstre(fin, parmi(['sourire', 'nounou', 'gueule', 'torticolis', 'cou']), { porte: true, d: Math.round((1500 - 20 * k) * (0.6 + 0.4 * marge)), x: porte * (0.25 + r() * 0.3) });
    else if (venue === 'statue') { // une place par coupure ; à la dernière, il est dans la cabine
      t = fin - NOIR; for (i = PLACES.length; i > 0; i--) { coupures.unshift(Math.round(t)); t -= NOIR + (i === PLACES.length ? 1100 : 750) + r() * 500; }
      tueur = monstre(fin, 'mannequin', { statue: true, d: fin });
    } else tueur = monstre(fin);
    if (p.passant && n > 1) monstre(dernier.t - (dernier.t - avant(gens, dernier.t)) * (0.2 + r() * 0.6), parmi(['sourire', 'torticolis', 'gueule', 'cou', 'nounou']), { passe: true, x: porte * (0.3 + r() * 0.25) });
    // Ceux qui sont derrière le monstre : on les voit, on ne peut plus rien pour eux.
    t = fin; n = 1 + Math.floor(r() * 3); for (i = 0; i < n; i++) { t += 500 + r() * 900; humain(t); }
    if (r() < 0.25 + 0.06 * k) monstre(fin + 1200 + r() * 1800);
    return { etage: etage, gens: gens, fin: fin, tueur: tueur, venue: venue, passe: p.grippe ? GRIPPE : PASSE, porte: porte, noir: !!p.noir, coupures: coupures };
  }
  function avant(gens, t) { var m = 0; gens.forEach(function (g) { if (!g.monstre && !g.mordu && g.t < t) m = Math.max(m, g.t); }); return m; }
  function humains(E) { return E.gens.filter(function (g) { return !g.monstre && !g.mordu && g.t < E.fin; }); }
  // Où est quelqu'un à l'instant t : { z: mètres jusqu'à la porte, x: -1 à 1 (au-delà : dans la porte de côté) }, ou null s'il n'est pas là.
  function place(E, g, t) {
    var z = (g.t - t) / g.d * LONG, i, u;
    if (g.statue) { for (i = 0; i < E.coupures.length; i++) if (t < E.coupures[i] + NOIR / 2) return { z: PLACES[i], x: g.x }; return { z: Math.max(0, (g.t - t) / 200), x: g.x }; }
    if (g.colle) { if (z > LONG && t < g.colle - g.d) return null; return t >= g.t ? { z: 0, x: g.x } : { z: Math.max(0, (g.colle - t) / g.d * LONG) + 0.55, x: g.x }; }
    if (g.porte) { u = t - g.t + g.d; if (u < 0) return null; return { z: Math.min(1, (g.t - t) / (g.d - 350)) * SEUIL, x: g.x + (E.porte * 1.75 - g.x) * Math.max(0, 1 - u / 450) }; }
    if (g.passe) { u = (t - g.t + g.d * SEUIL / LONG) / 750; if (u >= 1) return null; if (u > 0) return { z: SEUIL, x: g.x + (E.porte * 1.75 - g.x) * u }; }
    return z > LONG ? null : { z: z, x: g.x };
  }
  function coupee(E, t) { return E.coupures.some(function (c) { return t >= c && t < c + NOIR; }); }
  // Le résultat d'un appui à l'instant t. marge : ce qui séparait le monstre de l'entrée. bord peut être négatif : un mordu compte pour -2.
  function bilan(E, t) {
    var bord = 0, dehors = 0, limite = t + (E.passe || PASSE), retard = 0, mordus = 0, rate = 0, fuite = false, i, g, m = E.tueur;
    if (E.fin <= limite) return { mort: true, monstre: m.type, faux: m.faux || null, bord: 0, dehors: 0, marge: 0 };
    for (i = 0; i < E.gens.length; i++) {
      g = E.gens[i]; if (g.monstre) { if (g.passe && t > g.t - g.d * 0.8 && t < g.t - g.d * SEUIL / LONG + 200) fuite = true; continue; }
      if (g.mordu) { if (g.t <= limite) mordus++; continue; }
      if (g.t <= limite) bord++; else { if (g.t - g.d < t) dehors++; if (g.t < E.fin) rate++; } if (g.t < E.fin) retard = Math.max(retard, g.t);
    }
    return { mort: false, bord: bord - MORSURE * mordus, montes: bord, mordus: mordus, dehors: dehors, leurre: fuite && rate > 0, marge: E.fin - limite, ose: retard > 0 && retard <= limite, possible: retard > 0 };
  }
  racine.AscenseurMonde = { HAUT: HAUT, OUVERTURE: OUVERTURE, FERMETURE: FERMETURE, PASSE: PASSE, DESCENTE: DESCENTE, HUMAINS: HUMAINS, MONSTRES: MONSTRES, PAQUET: PAQUET, ARRIVEES: ARRIVEES, GRIPPE: GRIPPE, SEUIL: SEUIL, LONG: LONG, NOIR: NOIR, MORSURE: MORSURE, alea: alea, creerEtage: creerEtage, humains: humains, place: place, coupee: coupee, bilan: bilan };
})(typeof window !== 'undefined' ? window : globalThis);
