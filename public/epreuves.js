// Les cinq épreuves de la nuit : L'île au trésor, Nuit de pêche, La pression parfaite, Les montgolfières, Le bonneteau.
// Ici, seulement leurs règles et leur hasard, sans rien qui touche à la page : le PC, la télé et les téléphones font tourner ce même fichier.
// Le PC n'envoie qu'une graine, donc tout le monde affronte la même épreuve. Dessins : epreuves-dessin.js. Manettes et scènes : epreuves-jeu.js.
// Équilibre mesuré par outils/epreuves-mesures.js.
var Epreuves = (function () {
  var tirage = Attention.tirage;
  function borne(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function melanger(t, r) { for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; } return t; }

  // ---------- L'île au trésor ----------
  // Une carte de 160 sur 90, la même pour tous. Le radar du téléphone montre ce qui est enterré près de soi ; le PC dit qui a déterré quoi.
  var ILE = { L: 160, H: 90, cx: 80, cy: 47, vitesse: 19, portee: 5, radar: 36, revele: 13, grandA: 20, pause: 130, sonne: 2 };
  // Une pièce demande 4 coups de pelle, un coffre 7, le grand coffre 12. Un baril coûte 10 points et deux secondes, et le radar le trahit de près.
  // Le grand coffre vaut 40 : aller le chercher prend environ sept secondes, soit 20 points de fouille ordinaire. À deux dessus, chacun a une chance sur deux : l'espérance est la même.
  var ENFOUIS = { piece: { points: 10, coups: 4 }, coffre: { points: 20, coups: 7 }, baril: { points: -10, coups: 4 }, grand: { points: 40, coups: 12 } };
  function cote(graine) { // le contour de l'île : le rayon dans chaque direction, de 0 à 1
    var r = tirage(graine ^ 0x51ed), p = [r() * 6.28, r() * 6.28, r() * 6.28];
    return function (a) { return 0.93 + 0.05 * Math.sin(2 * a + p[0]) + 0.045 * Math.sin(3 * a + p[1]) + 0.03 * Math.sin(5 * a + p[2]); };
  }
  function rayon(c, x, y) { var dx = (x - ILE.cx) / 68, dy = (y - ILE.cy) / 35; return Math.hypot(dx, dy) / c(Math.atan2(dy, dx)); } // moins de 1 : on est sur l'île
  function surTerre(c, x, y, bord) { // ramène sur le sable celui qui marche vers la mer
    var k = rayon(c, x, y), m = bord || 0.95; return k <= m ? [x, y] : [ILE.cx + (x - ILE.cx) * m / k, ILE.cy + (y - ILE.cy) * m / k];
  }
  // Les cachettes, dans l'ordre où elles apparaissent. Au départ, `debut` sont actives ; chaque trouvaille en découvre une nouvelle : il reste toujours de quoi chercher.
  function ile(graine, joueurs, palier) {
    var r = tirage(graine), c = cote(graine), debut = joueurs + 5, t = [], sac = [], P = palier || 0;
    for (var i = 0; i < 130; i++) {
      if (!sac.length) sac = melanger(['piece', 'piece', 'piece', 'piece', 'coffre', 'coffre', 'baril', 'baril'].concat(P >= 1 ? ['baril'] : []), r);
      var o = null, essais = 0, d = 12;
      do { var a = r() * 6.283, k = Math.sqrt(r()) * 0.88 * c(a); o = { x: ILE.cx + Math.cos(a) * k * 68, y: ILE.cy + Math.sin(a) * k * 35 }; if (essais % 12 === 11) d *= 0.8; }
      while (++essais < 90 && t.slice(-debut - 4).some(function (q) { return Math.hypot(q.x - o.x, q.y - o.y) < d; }));
      o.quoi = i < 2 ? 'piece' : sac.pop(); t.push(o);
    }
    var g = r() * 6.283; return { cote: c, debut: debut, caches: t, grand: { x: ILE.cx + Math.cos(g) * 30, y: ILE.cy + Math.sin(g) * 14, quoi: 'grand' } };
  }
  function depart(rang, n) { var a = rang / n * 6.283 - 1.57; return [ILE.cx + Math.cos(a) * 26, ILE.cy + Math.sin(a) * 13]; }
  // Ce qui est encore sous le sable à l'instant s. pris : { numéro: joueur }, le grand coffre porte le numéro -1.
  function enterres(I, pris, s) {
    var n = 0, k, t = []; for (k in pris) if (+k >= 0) n++;
    for (k = 0; k < Math.min(I.caches.length, I.debut + n); k++) if (!(k in pris)) t.push({ i: k, x: I.caches[k].x, y: I.caches[k].y, quoi: I.caches[k].quoi });
    if (s >= ILE.grandA && !('-1' in pris)) t.push({ i: -1, x: I.grand.x, y: I.grand.y, quoi: 'grand' });
    return t;
  }
  function plusProche(t, x, y) { var m = null, d = 1e9; t.forEach(function (o) { var e = Math.hypot(o.x - x, o.y - y); if (e < d) { d = e; m = o; } }); return m ? { o: m, d: d } : null; }

  // ---------- Nuit de pêche ----------
  // Chacun a sa ligne et la même suite de prises. Le bouchon frémit (rien à faire), puis plonge : il faut ferrer pendant qu'il est sous l'eau.
  // La méduse aussi le fait plonger : la ferrer coûte 20 points et 1,8 seconde. La laisser passer ne coûte rien.
  var PRISES = { petit: { points: 10, tours: 1.5 }, moyen: { points: 20, tours: 3 }, gros: { points: 40, tours: 5.5 }, meduse: { points: -20, tours: 0 } }, NOMS_PRISES = ['petit', 'moyen', 'gros', 'meduse'];
  var PECHE = { fuite: 1.1, choc: 1.8, seau: 0.7, colere: 0.75, calme: 1.15, casse: 0.5, vite: 2.6 }; // vite : tours de moulinet par seconde, au plus
  function prises(graine, palier) {
    var P = palier || 0, r = tirage(graine), sac = [], t = [];
    for (var i = 0; i < 40; i++) {
      if (!sac.length) sac = melanger(['petit', 'petit', 'petit', 'moyen', 'moyen', 'gros', 'meduse', 'meduse'].concat(P >= 1.5 ? ['meduse'] : []), r);
      var o = { quoi: i === 0 ? 'petit' : sac.pop(), attente: 1 + r() * 1.5, touches: [], fenetre: 0.95 - 0.1 * P }, n = Math.floor(r() * (2.4 + 0.5 * P)), a = o.attente;
      for (var k = 0; k < n; k++) { o.touches.push(a); a += 0.45 + r() * 0.35; }
      o.plonge = a + 0.15; o.fin = o.plonge + o.fenetre; t.push(o);
    }
    return t;
  }
  // Une ligne à l'eau. Le téléphone lui dit le temps qui passe, les coups de poignet et les tours de moulinet ; elle dit ce qui arrive.
  function ligne(graine, palier) {
    var T = prises(graine, palier), L = { k: 0, etat: 'attend', a: 0, points: 0, ms: 0, n: 0, meduses: 0, cassees: 0, prise: T[0], tours: 0, tension: 0, colere: false, suite: T };
    function passer(etat, s) { L.etat = etat; L.a = s; }
    function suivante(s) { L.k++; L.prise = T[L.k % T.length]; L.tours = 0; L.tension = 0; L.colere = false; passer('attend', s); }
    // Où en est le bouchon : 'attend', 'touche' (il frémit), 'plonge', puis 'mouline', 'seau', 'choc', 'fuite'.
    L.bouchon = function (s) {
      if (L.etat !== 'attend') return L.etat; var t = s - L.a, p = L.prise; if (t >= p.plonge) return 'plonge';
      return p.touches.some(function (x) { return t >= x && t < x + 0.26; }) ? 'touche' : 'attend';
    };
    L.avancer = function (s) { // rend ce qui vient de se passer, ou null
      var t = s - L.a, p = L.prise;
      if (L.etat === 'attend' && t >= p.fin) { if (p.quoi === 'meduse') { suivante(s); return 'evitee'; } passer('fuite', s); return 'rate'; }
      if (L.etat === 'mouline' && p.quoi === 'gros') { var c = t % (PECHE.calme + PECHE.colere) > PECHE.calme; if (c !== L.colere) { L.colere = c; L.tension = 0; if (c) return 'colere'; } }
      if ((L.etat === 'fuite' && t >= PECHE.fuite) || (L.etat === 'choc' && t >= PECHE.choc) || (L.etat === 'seau' && t >= PECHE.seau)) { suivante(s); return 'suivante'; }
      return null;
    };
    L.ferrer = function (s) {
      if (L.etat !== 'attend' || s - L.a < 0.25) return null; // le geste d'avant finit de bouger
      if (L.bouchon(s) !== 'plonge') { passer('fuite', s); return 'tot'; }
      if (L.prise.quoi === 'meduse') { L.points = Math.max(0, L.points - 20); L.meduses++; passer('choc', s); return 'meduse'; }
      passer('mouline', s); return 'ferre';
    };
    // dt : le temps écoulé pendant ces tours. Mouliner quand le gros poisson tire use la ligne, qui finit par casser.
    L.mouliner = function (s, tours, dt) {
      if (L.etat !== 'mouline' || tours <= 0) return null; tours = Math.min(tours, PECHE.vite * dt);
      if (L.colere) { if (s - L.a > 0) L.tension += dt; if (L.tension > PECHE.casse) { L.cassees++; passer('fuite', s); return 'casse'; } return null; }
      L.tours += tours; if (L.tours < PRISES[L.prise.quoi].tours) return null;
      L.points += PRISES[L.prise.quoi].points; L.n++; L.ms = Math.round(s * 1000); passer('seau', s); return 'prise';
    };
    L.part = function () { return L.etat === 'seau' ? 1 : L.etat === 'mouline' ? Math.min(1, L.tours / PRISES[L.prise.quoi].tours) : 0; };
    return L;
  }

  // ---------- La pression parfaite ----------
  // Le téléphone est le verre. Droit sous la tireuse, il mousse ; penché, la bière glisse sans mousser, mais il déborde plus tôt : on le redresse en le remplissant.
  var BAR = { debit: 0.3, penche: 38, mousseMax: 0.62, mousseMin: 0.05, retombe: 0.16, col: [0.05, 0.14], service: 0.75 };
  // Chaque verre : le profil de sa paroi, du fond au bord (demi-largeur de 0 à 1).
  var VERRES = [
    { nom: 'La pinte', bord: [0.62, 0.66, 0.72, 0.78, 0.84, 0.86], anse: false, h: 1 }, { nom: 'La chope', bord: [0.84, 0.86, 0.86, 0.86, 0.86, 0.88], anse: true, h: 0.88 },
    { nom: 'Le ballon', bord: [0.42, 0.78, 0.95, 0.96, 0.86, 0.72], anse: false, pied: true, h: 0.8 }, { nom: 'La flûte', bord: [0.34, 0.46, 0.54, 0.6, 0.63, 0.62], anse: false, pied: true, h: 1.02 }, { nom: 'Le sablier', bord: [0.68, 0.58, 0.5, 0.56, 0.74, 0.86], anse: false, h: 1 },
  ];
  function largeur(v, h) { var B = v.bord, x = borne(h, 0, 1) * (B.length - 1), i = Math.min(B.length - 2, Math.floor(x)), k = x - i; k = k * k * (3 - 2 * k); return B[i] + (B[i + 1] - B[i]) * k; }
  function commandes(graine, palier) {
    var r = tirage(graine), t = [], sac = []; for (var i = 0; i < 24; i++) { if (!sac.length) sac = melanger([0, 1, 2, 3, 4], r); t.push({ v: i === 0 ? 0 : sac.pop(), trait: Math.round((0.6 + r() * 0.2) * 100) / 100, teinte: Math.floor(r() * 4) }); } return t;
  }
  // Le niveau que le verre peut tenir quand il est penché de `angle` degrés.
  function bordA(angle) { return 1 - 0.62 * Math.pow(Math.min(1, Math.abs(angle) / 45), 1.15); }
  function moussage(angle) { var x = Math.min(1, Math.abs(angle) / BAR.penche); return BAR.mousseMax + (BAR.mousseMin - BAR.mousseMax) * x * (2 - x); }
  function verre(c, palier) { // la tireuse coule plus fort à chaque palier
    var debit = BAR.debit * (1 + 0.15 * (palier || 0)), V = { c: c, n: 0, m: 0, perdu: 0, angle: 0 }; // n : la bière, m : la mousse, en hauteur de verre
    V.verser = function (dt, ouvert, angle) {
      var vol = VERRES[c.v], l = 0.72 / largeur(vol, V.n), f, x; V.angle = angle; // un verre étroit monte plus vite
      if (ouvert) { f = moussage(angle); x = debit * l * dt; V.n += x * (1 - f); V.m += x * f * 1.5; }
      var tombe = V.m * BAR.retombe * dt; V.m -= tombe; V.n += tombe * 0.25;
      var trop = V.n + V.m - bordA(angle); if (trop > 0) { V.perdu += trop; var a = Math.min(V.m, trop); V.m -= a; V.n -= trop - a; return 'deborde'; }
      return null;
    };
    // 20 points pour le trait, 10 pour un joli col de mousse, 10 de moins si on a renversé. Un verre presque vide ne vaut rien, col ou pas.
    V.note = function () {
      var e = Math.abs(V.n - c.trait), t = 20 * Math.max(0, 1 - Math.max(0, e - 0.012) / 0.17), k = BAR.col, col = V.m < k[0] ? V.m / k[0] : V.m > k[1] ? Math.max(0, 1 - (V.m - k[1]) / 0.16) : 1;
      return t <= 0 ? 0 : Math.max(0, Math.round(t + 10 * col - (V.perdu > 0.03 ? 10 : 0)));
    };
    return V;
  }

  // ---------- Les montgolfières ----------
  // Tous dans le même ciel, qui défile à la même vitesse. Souffler fait monter, se taire fait descendre.
  // À chaque passage, deux routes : la large, avec deux pièces (10 points), ou la fente entre les nuages, avec un rubis (15). Un éclair coûte 10 points :
  // une main moyenne y gagne autant que sur la route large ; une main sûre y gagne plus, une main maladroite y perd la moitié de ses points.
  var CIEL = { avance: 0.34, x: 0.27, rayon: 0.05, choc: 0.9, pousse: 2.5, poids: 1.1, frein: 1.7 }, BUTIN = { piece: 5, rubis: 15, eclair: -10 };
  function ciel(graine, secondes, palier) { // x en largeurs d'écran, y de 0 (le sol) à 1
    var P = palier || 0, r = tirage(graine), t = [], x = 1.15, fin = CIEL.x + secondes * CIEL.avance * (1 + 0.1 * P) - 0.1, avant = 0.5, n = 0;
    function mettre(quoi, x, y, l) { t.push({ quoi: quoi, x: x, y: y, l: l || 0 }); }
    [0.62, 0.78, 0.94].forEach(function (a, i) { mettre('piece', a, 0.45 + 0.08 * i); }); // pour prendre la main
    while (x < fin) {
      var fente = 0.207 - 0.018 * P, haut = r() < 0.5, m = haut ? 0.73 + r() * 0.05 : 0.25 - r() * 0.05, y = haut ? 0.24 + r() * 0.14 : 0.62 + r() * 0.14; if (n % 4 === 3) {
        for (var k = 0; k < 5; k++) mettre('piece', x + k * 0.075, borne(avant + Math.sin(k * 1.1 + n) * 0.2, 0.15, 0.85)); x += 0.62; // une ligne de pièces, pour souffler
      } else {
        // La fente : un nuage au-dessus, un nuage en dessous, le rubis au milieu. Un troisième nuage la sépare de la route large.
        var c = 0.062; mettre('nuage', x, m + fente / 2 + c, 0.1); mettre('nuage', x + 0.02, m - fente / 2 - c, 0.1); mettre('rubis', x + 0.01, m);
        mettre('piece', x - 0.05, y); mettre('piece', x + 0.07, y + (r() - 0.5) * 0.08); avant = r() < 0.5 ? m : y; x += (0.66 + r() * 0.12) * (1 - 0.04 * P);
      } n++;
    }
    return t;
  }
  function defile(palier) { return CIEL.avance * (1 + 0.1 * (palier || 0)); }
  function ballon(graine, secondes, palier) {
    var B = { y: 0.45, v: 0, points: 0, pieces: 0, rubis: 0, chocs: 0, ms: 0, touche: -9, pris: {}, objets: ciel(graine, secondes, palier) }, va = defile(palier);
    // s : le temps depuis le départ. feu : la force du souffle, de 0 à 1. Rend la liste de ce qu'on vient de toucher.
    B.avancer = function (s, dt, feu) {
      var sonne = s - B.touche < CIEL.choc, p = sonne ? 0 : borne(feu, 0, 1), t = []; B.v += (p * CIEL.pousse - CIEL.poids - CIEL.frein * B.v) * dt; B.y += B.v * dt;
      if (B.y < 0.07) { B.y = 0.07; B.v = Math.max(0, B.v); } if (B.y > 0.93) { B.y = 0.93; B.v = Math.min(0, B.v); }
      var x = CIEL.x + s * va;
      for (var i = 0; i < B.objets.length; i++) {
        var o = B.objets[i]; if (B.pris[i] || Math.abs(o.x - x) > 0.16) continue; var dx = (o.x - x) * 1.78, dy = o.y - B.y; // l'écran est 1,78 fois plus large que haut
        if (o.quoi === 'nuage') { if (!sonne && Math.pow(dx / (o.l + CIEL.rayon * 0.8), 2) + Math.pow(dy / (0.052 + CIEL.rayon * 0.8), 2) < 1) { B.pris[i] = true; B.chocs++; B.points = Math.max(0, B.points + BUTIN.eclair); B.touche = s; sonne = true; t.push(o); } }
        else if (Math.hypot(dx, dy) < CIEL.rayon + 0.034) { B.pris[i] = true; B.points += BUTIN[o.quoi]; if (o.quoi === 'rubis') B.rubis++; else B.pieces++; B.ms = Math.round(s * 1000); t.push(o); }
      }
      return t;
    };
    return B;
  }

  // ---------- Le bonneteau ----------
  // Une perle sous un gobelet, on mélange, on la retrouve. La vitesse fait la difficulté : des échanges 1,5 fois plus rapprochés à la deuxième manche, plus de 2 fois à la dernière, et un seul gobelet de plus.
  function gobelets(graine, palier) {
    var P = palier || 0, r = tirage(graine), n = 3 + Math.min(1, Math.round(P)), ou = Math.floor(r() * n), t = [], a = 2.3, place = ou, avant = '', nb = 6 + Math.round(5 * P), d0 = 0.66 * Math.pow(0.66, P), souffle = 0.07 * Math.pow(0.65, P);
    for (var i = 0; i < nb; i++) {
      var x, y, e = 0; do { x = Math.floor(r() * n); y = Math.floor(r() * n); } while (++e < 40 && (x === y || x + ',' + y === avant || y + ',' + x === avant || (i % 2 === 0 && x !== place && y !== place))); // la perle bouge au moins une fois sur deux
      avant = x + ',' + y; var d = d0 * (1 - 0.35 * i / nb); t.push({ t: a, d: d, a: x, b: y, haut: r() < 0.5 }); a += d + souffle; if (place === x) place = y; else if (place === y) place = x;
    }
    return { n: n, ou: ou, tours: t, fin: a + 0.25, bonne: place };
  }
  // Où est chaque gobelet à l'instant s : { x (sa place, entre 0 et n-1), z (devant ou derrière, de -1 à 1) }.
  function gobeletsA(G, s) {
    var qui = [], pos = [], i; for (i = 0; i < G.n; i++) { qui.push(i); pos.push({ x: i, z: 0 }); }
    for (i = 0; i < G.tours.length; i++) {
      var o = G.tours[i], a = qui[o.a], b = qui[o.b]; if (s < o.t) break; var k = Math.min(1, (s - o.t) / o.d); k = k * k * (3 - 2 * k);
      if (k < 1) { var arc = Math.sin(k * Math.PI) * (o.haut ? 1 : -1); pos[a] = { x: o.a + (o.b - o.a) * k, z: arc }; pos[b] = { x: o.b + (o.a - o.b) * k, z: -arc }; break; }
      qui[o.a] = b; qui[o.b] = a; pos[a] = { x: o.b, z: 0 }; pos[b] = { x: o.a, z: 0 };
    }
    return pos;
  }

  return { borne: borne, ILE: ILE, ENFOUIS: ENFOUIS, cote: cote, rayon: rayon, surTerre: surTerre, ile: ile, depart: depart, enterres: enterres, plusProche: plusProche,
    PRISES: PRISES, NOMS_PRISES: NOMS_PRISES, PECHE: PECHE, prises: prises, ligne: ligne, BAR: BAR, VERRES: VERRES, largeur: largeur, commandes: commandes, bordA: bordA, moussage: moussage, verre: verre,
    CIEL: CIEL, BUTIN: BUTIN, ciel: ciel, defile: defile, ballon: ballon, gobelets: gobelets, gobeletsA: gobeletsA };
})();
