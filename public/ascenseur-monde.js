// L'ascenseur : ce qui attend à chaque étage. Le même fichier sert au serveur et aux écrans : à graine égale, tout le monde voit
// arriver les mêmes gens au même moment. Le téléphone ferme donc sa porte sans attendre le Wi-Fi, et le serveur recalcule le résultat.
// Tous les temps sont en millisecondes depuis le début de l'ouverture des portes.
(function (racine) {
  var HAUT = 10, OUVERTURE = 600, FERMETURE = 450, PASSE = 300, DESCENTE = 1900;
  // PASSE : après l'appui, on peut encore se glisser entre les portes pendant 300 ms. C'est vrai pour les humains comme pour les monstres.
  // d : durée du trajet dans le couloir, donc le temps pendant lequel on peut reconnaître quelqu'un.
  var HUMAINS = {
    cadre: { d: 4300 }, telephone: { d: 5000 }, mamie: { d: 7000 }, joggeuse: { d: 3200 }, livreur: { d: 3900 }, enfant: { d: 3700 }, touriste: { d: 4800 }, infirmier: { d: 4000 },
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

  function alea(graine) { // mulberry32 : entiers seulement, donc identique sur tous les appareils
    var a = graine >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function tirer(r, poids) { var k, t = 0; for (k in poids) t += poids[k]; t *= r(); for (k in poids) if ((t -= poids[k]) <= 0) return k; return k; }

  // Un étage : des humains, puis forcément un monstre. Attendre finit donc toujours mal, il n'y a pas d'étage gratuit.
  // Le dernier humain arrive juste devant le monstre : le « retardataire ». Le prendre vaut 1, le rater ne coûte rien, le confondre coûte toute la cabine.
  // reglage.marge : 1 au niveau normal, plus grand = plus facile. reglage.poids : les monstres qui ont déjà eu ces joueurs reviennent plus souvent.
  function creerEtage(reglage, essai, etage) {
    var r = alea((reglage.graine ^ Math.imul(essai, 0x9E3779B1) ^ Math.imul(etage, 0x85EBCA6B)) >>> 0), k = HAUT - etage, marge = reglage.marge || 1, gens = [], i, t, x, cote;
    r(); r();
    var genre = r(); genre = k && genre < 0.1 ? 'piege' : genre > 0.85 ? 'foule' : 'normal';
    var n = genre === 'piege' ? 0 : genre === 'foule' ? 5 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3);
    function humain(t) { var type = tirer(r, { cadre: 3, telephone: 2, mamie: 1, joggeuse: 2, livreur: 2, enfant: 2, touriste: 2, infirmier: 1.5 }); x = cote * (0.25 + r() * 0.55); cote = -cote; gens.push({ type: type, t: Math.round(t), d: Math.round(HUMAINS[type].d * (0.9 + r() * 0.2)), x: x, v: Math.floor(r() * 1e6) }); }
    cote = r() < 0.5 ? 1 : -1; t = 2500 + r() * 800;
    for (i = 0; i < n; i++) { if (i) t += 600 + r() * 700; humain(t); }
    var serre = (770 - 20 * k + (r() - 0.5) * 240) * marge, fin = Math.round(n ? t + serre : 3100 + r() * 700);
    var poids = {}, q; for (q in MONSTRES) if (ENTREE[q] <= k) poids[q] = (reglage.poids && reglage.poids[q]) || 1;
    function monstre(t) { var type = tirer(r, poids); gens.push({ type: type, monstre: true, t: Math.round(t), d: Math.round(MONSTRES[type].d * (1 - 0.018 * k)), x: cote * (0.2 + r() * 0.5), v: Math.floor(r() * 1e6) }); cote = -cote; }
    monstre(fin);
    // Ceux qui sont derrière le monstre : on les voit, on ne peut plus rien pour eux.
    t = fin; n = 1 + Math.floor(r() * 3); for (i = 0; i < n; i++) { t += 500 + r() * 900; humain(t); }
    if (r() < 0.25 + 0.06 * k) monstre(fin + 1200 + r() * 1800);
    return { etage: etage, genre: genre, gens: gens, fin: fin };
  }
  // Le résultat d'un appui à l'instant t. marge : ce qui séparait le monstre de l'entrée.
  function bilan(E, t) {
    var bord = 0, dehors = 0, limite = t + PASSE, retard = 0, i, g;
    if (E.fin <= limite) return { mort: true, monstre: E.gens.filter(function (g) { return g.monstre; })[0].type, bord: 0, dehors: 0, marge: 0 };
    for (i = 0; i < E.gens.length; i++) { g = E.gens[i]; if (g.monstre) continue; if (g.t <= limite) bord++; else if (g.t - g.d < t) dehors++; if (g.t < E.fin) retard = g.t; }
    return { mort: false, bord: bord, dehors: dehors, marge: E.fin - limite, ose: retard > 0 && retard <= limite, possible: retard > 0 };
  }
  racine.AscenseurMonde = { HAUT: HAUT, OUVERTURE: OUVERTURE, FERMETURE: FERMETURE, PASSE: PASSE, DESCENTE: DESCENTE, HUMAINS: HUMAINS, MONSTRES: MONSTRES, alea: alea, creerEtage: creerEtage, bilan: bilan };
})(typeof window !== 'undefined' ? window : globalThis);
