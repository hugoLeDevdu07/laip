// La deuxième série d'épreuves : Le stand de tir, La crêpe volante, La liane, Les moutons, Le grand barbouillage.
// Ici, seulement leurs règles et leur hasard, sans rien qui touche à la page : le PC, la télé et les téléphones font tourner ce même fichier.
// Il complète Epreuves (epreuves.js). Dessins : epreuves2-dessin.js. Manettes et scènes : epreuves2-jeu.js. Équilibre mesuré par outils/epreuves2-mesures.js.
(function () {
  var E = Epreuves, tirage = Attention.tirage, borne = E.borne, PI = Math.PI;
  function hasard(graine, a, b) { var x = Math.sin((graine % 99991) * 12.9898 + a * 78.233 + b * 37.719) * 43758.5453; return x - Math.floor(x); } // toujours le même pour la même case

  // ---------- Le stand de tir ----------
  // Une galerie de 160 sur 90, la même pour tous. Une cible tombe pour le premier qui la touche, puis se relève.
  // Un bouchon toutes les 0,6 s. Canard 10, assiette 20 (deux fois moins de chances de la toucher), canard d'or 40 (trois passages, à disputer).
  // La mouffette coûte 15 points et 2 s de lunette embuée, soit trois bouchons : tirer sans regarder rapporte la moitié de ce que gagne une main qui choisit.
  var TIR = { L: 160, H: 90, recharge: 0.6, releve: 3, pue: 2, or: [9, 20, 31], orDuree: 4.6, rangs: [{ y: 37, v: 15, r: 5.4 }, { y: 53, v: -19, r: 6.2 }, { y: 70, v: 23, r: 7 }], VUE: 78 };
  var CIBLES = { canard: 10, assiette: 20, or: 40, mouffette: -15 };
  function galerie(graine, joueurs, palier) { var P = palier || 0; return { graine: graine, P: P, ecart: borne(35 - joueurs * 1.7, 17, 32), vite: 1 + 0.18 * P, assiettes: 3.4 / (1 + joueurs / 5), joueurs: joueurs }; }
  // Ce qui est à l'écran à l'instant s, debout ou tombé. Le numéro d'une cible ne change jamais.
  function cibles(G, s) {
    var t = [], k, m;
    TIR.rangs.forEach(function (R, n) {
      var d = R.v * G.vite * s, e = G.ecart * (1 + n * 0.06), a = Math.ceil((-9 - d) / e), b = Math.floor((169 - d) / e);
      for (k = a; k <= b; k++) { var puant = hasard(G.graine, n + 1, k) < 0.16 + 0.05 * G.P; t.push({ i: n * 1000 + k + 500, quoi: puant ? 'mouffette' : 'canard', x: k * e + d, y: R.y + Math.sin(s * 2.4 + k * 1.7) * 0.9, r: R.r, sens: R.v > 0 ? 1 : -1, rang: n }); }
    });
    for (m = Math.max(0, Math.floor((s - 2.8) / G.assiettes)); m <= Math.floor(s / G.assiettes); m++) { var q = (s - m * G.assiettes - hasard(G.graine, 9, m) * 0.5) / 2.3; if (q > 0 && q < 1 && m > 0) { var g = hasard(G.graine, 8, m) < 0.5; t.push({ i: 5000 + m, quoi: 'assiette', x: g ? 6 + 148 * q : 154 - 148 * q, y: 30 - Math.sin(q * PI) * (14 + 6 * hasard(G.graine, 7, m)), r: 4.4, sens: g ? 1 : -1 }); } }
    TIR.or.forEach(function (a, n) { var q = (s - a) / TIR.orDuree; if (q > 0 && q < 1) { var g = hasard(G.graine, 6, n) < 0.5; t.push({ i: 6000 + n, quoi: 'or', x: g ? -8 + 176 * q : 168 - 176 * q, y: 25 + Math.sin(q * 14 + n) * 7, r: 5.6, sens: g ? 1 : -1 }); } });
    return t;
  }
  function debout(tombes, c, s) { var x = tombes[c.i]; return !x || (c.i < 5000 && s - x[1] > TIR.releve); }
  // La cible sous le viseur : la main tremble, on lui laisse un peu de marge.
  function sousViseur(l, tombes, s, x, y) { var m = null, d = 1; l.forEach(function (c) { var e = Math.hypot(c.x - x, c.y - y) / (c.r * 1.12 + 1.4); if (e < d && debout(tombes, c, s)) { d = e; m = c; } }); return m; }

  // ---------- La crêpe volante ----------
  // Le téléphone est la poêle. Une face cuit, on la fait sauter, on la rattrape, l'autre face cuit, on la fait sauter encore, et hop dans l'assiette.
  // Chaque face bien dorée vaut 10 points. Lancer plus haut fait faire plus de tours (0, 5 ou 12 points de plus), mais la crêpe retombe plus loin de la poêle.
  // Une crêpe par terre perd tout ce qu'elle valait et 1,2 s : pour une main moyenne, les trois hauteurs rapportent à peu près autant.
  var CREPE = { cuisson: 1.65, dore: [0.82, 1.2], cru: 0.35, brule: 1.66, prise: 0.33, sol: 1.2, sert: 0.55 }, SAUTS = [{ demi: 1, bonus: 0, nom: 'Retournée' }, { demi: 3, bonus: 5, nom: 'Un tour et demi' }, { demi: 5, bonus: 12, nom: 'Double salto' }];
  function noteFace(c) { var d = CREPE.dore; return Math.round(10 * (c < d[0] ? borne((c - CREPE.cru) / (d[0] - CREPE.cru), 0, 1) : c > d[1] ? borne((CREPE.brule - c) / (CREPE.brule - d[1]), 0, 1) : 1)); }
  function poele(graine, palier) {
    var P = palier || 0, r = tirage(graine), derive = [], C = { etat: 'cuit', a: 0, face: 0, c: [0, 0], x: 0, z: 0, perdu: 0, points: 0, crepes: 0, perdues: 0, vaut: 0, lances: 0, tours: 0, ms: 0, saut: null };
    for (var i = 0; i < 90; i++) derive.push((r() < 0.5 ? -1 : 1) * (0.45 + 0.55 * r())); // de quel côté part chaque lancer : le même pour tous
    // p : la force du geste, de 0 à 1.
    C.lancer = function (s, p) {
      if (C.etat !== 'cuit' || C.c[C.face] < 0.2) return null; var k = p < 0.36 ? 0 : p < 0.72 ? 1 : 2;
      C.saut = { k: k, a: s, T: 0.95 + 0.3 * k + 0.1 * p, de: C.x, vers: borne(derive[C.lances++ % 90] * [0.2, 0.52, 0.92][k] * (1 + 0.1 * P), -1, 1), haut: 0.42 + 0.3 * k }; C.etat = 'vole'; C.a = s; return 'lance';
    };
    C.dessous = function (x) { return !!C.saut && Math.abs(x - C.saut.vers) <= CREPE.prise * (1 - 0.1 * P); }; // la poêle est-elle sous la crêpe ?
    // x : où est la poêle, de -1 à 1. Rend ce qui vient d'arriver, ou null.
    C.avancer = function (s, dt, x) {
      if (C.etat === 'cuit') { C.x = x; C.z = 0; var avant = C.c[C.face]; C.c[C.face] = Math.min(2, avant + dt / CREPE.cuisson * (1 + 0.08 * P)); return avant < CREPE.dore[0] && C.c[C.face] >= CREPE.dore[0] ? 'doree' : avant < CREPE.dore[1] && C.c[C.face] >= CREPE.dore[1] ? 'fume' : avant < CREPE.brule && C.c[C.face] >= CREPE.brule ? 'brule' : null; }
      if (C.etat === 'vole') {
        var S = C.saut, q = (s - S.a) / S.T; C.x = S.de + (S.vers - S.de) * Math.min(1, q); C.z = Math.max(0, 4 * q * (1 - q)) * S.haut; if (q < 1) return null; C.x = S.vers; C.z = 0;
        if (!C.dessous(x)) { C.perdu = C.vaut + noteFace(C.c[C.face]) + SAUTS[S.k].bonus; C.etat = 'sol'; C.a = s; C.perdues++; return 'perdue'; }
        C.vaut += noteFace(C.c[C.face]) + SAUTS[S.k].bonus; C.tours += SAUTS[S.k].demi; C.gain = noteFace(C.c[C.face]) + SAUTS[S.k].bonus;
        if (C.face === 0) { C.face = 1; C.etat = 'cuit'; return 'rattrapee'; }
        C.points += C.vaut; C.crepes++; C.ms = Math.round(s * 1000); C.etat = 'sert'; C.a = s; return 'servie';
      }
      if (s - C.a >= (C.etat === 'sol' ? CREPE.sol : CREPE.sert)) { C.etat = 'cuit'; C.face = 0; C.c = [0, 0]; C.vaut = 0; C.x = x; C.z = 0; return 'nouvelle'; }
      return null;
    };
    return C;
  }

  // ---------- La liane ----------
  // Deux singes font tourner une liane : il faut être en l'air quand elle passe. Un passage vaut 5 points, 8 si le saut est bien centré, 10 de moins si elle te fauche.
  // Elle accélère et ralentit sans jamais s'arrêter net : c'est l'œil qui donne le moment, pas un rythme appris par cœur.
  // Après une chute, le premier passage une fois debout ne coûte rien : on voit la liane passer, on reprend le rythme, et on ne se fait jamais faucher deux fois de suite sans avoir pu sauter.
  // Un saut dans le vide essouffle : sauter sans arrêt laisse les pieds au sol la moitié du temps, donc 5 × 1/2 − 10 × 1/2, une perte.
  var LIANE = { air: 0.46, sol: 0.12, souffle: 0.6, chute: 1.05, mieux: 0.075, final: 8, retard: 0.08, garde: 0.16, max: 1.46, pas: 0.02 }, ALLURES = { normal: 1, vite: 1.5, lent: 0.6 };
  // Les passages, tirés d'une vitesse qui glisse d'une allure à l'autre. T.angles : l'angle de la liane tous les LIANE.pas ; T.allures : quand elle change.
  function passages(graine, secondes, palier) {
    var P = palier || 0, r = tirage(graine), t = [], w = 0.78, A = -3.2 * w, genre = 'normal', depuis = 0, change = 6, angles = [A], allures = [], fin = secondes - 0.5, i, s;
    for (i = 1; i * LIANE.pas < secondes + 4; i++) {
      s = i * LIANE.pas; if (s >= change) { genre = genre !== 'normal' && r() < 0.3 ? 'normal' : genre === 'vite' ? 'lent' : genre === 'lent' ? 'vite' : r() < 0.5 ? 'vite' : 'lent'; depuis = s; change = s + 2.6 + r() * 1.6; allures.push({ t: s, genre: genre }); }
      var x = borne((s - 3) / (secondes - 8), 0, 1); w += (Math.min(LIANE.max, (0.78 + 0.3 * x) * (1 + 0.07 * P) * ALLURES[genre]) - w) * LIANE.pas * 2.4; var B = A + w * LIANE.pas, n = Math.floor(B);
      if (n > Math.floor(A) && n >= 0) { var q = s - LIANE.pas + (n - A) / (B - A) * LIANE.pas; if (q < fin) t.push({ t: q, genre: genre !== 'normal' && s - depuis < 1.8 ? genre : 'normal' }); } A = B; angles.push(A);
    }
    t.angles = angles; t.allures = allures; return t;
  }
  // L'angle de la liane, en tours : un nombre entier quand elle passe sous les pieds, un demi quand elle est en haut. Elle a du poids : plus vive en bas, plus lente en haut.
  function angleLiane(T, s) { var i = borne(s / LIANE.pas, 0, T.angles.length - 1.001), n = Math.floor(i), A = T.angles[n] + (T.angles[n + 1] - T.angles[n]) * (i - n); return A + 0.3 * Math.sin(A * 2 * PI) / (2 * PI); }
  function allureLiane(T, s) { var g = null; T.allures.forEach(function (a) { if (s >= a.t) g = a; }); return g; }
  function sauteur(graine, secondes, palier) {
    var T = passages(graine, secondes, palier), J = { T: T, k: 0, points: 0, bons: 0, mieux: 0, chutes: 0, sauts: 0, serie: 0, max: 0, a: -9, tombe: -9, ms: 0, utile: true, voulu: -9, abri: false };
    J.hauteur = function (s) { var q = (s - J.a) / LIANE.air; return q > 0 && q < 1 ? 4 * q * (1 - q) : 0; };
    J.auSol = function (s) { return s - J.tombe < LIANE.chute; };
    // Demandé un peu trop tôt, le saut part dès que les pieds touchent terre.
    J.sauter = function (s) { if (J.auSol(s)) return false; if (s - J.a < LIANE.air + (J.utile ? LIANE.sol : LIANE.souffle)) { J.voulu = s; return false; } J.voulu = -9; J.utile = false; J.a = s; J.sauts++; return true; };
    J.avancer = function (s) { // on attend un instant avant de juger : le doigt ou le téléphone ont toujours un peu de retard sur l'œil
      if (s - J.voulu < LIANE.garde && s - J.a >= LIANE.air + (J.utile ? LIANE.sol : LIANE.souffle)) J.sauter(s);
      if (J.k >= T.length || s < T[J.k].t + LIANE.retard) return null; var p = T[J.k++], q = p.t - J.a, fois = p.t > secondes - LIANE.final ? 2 : 1; if (p.t - J.tombe < LIANE.chute) return 'passe';
      if (q >= -LIANE.retard && q < LIANE.air) { J.utile = true; J.abri = false; var bien = Math.abs(q - LIANE.air / 2) <= LIANE.mieux; J.gain = (bien ? 8 : 5) * fois; J.points += J.gain; J.bons++; if (bien) J.mieux++; J.serie++; J.max = Math.max(J.max, J.serie); J.ms = Math.round(p.t * 1000); return bien ? 'mieux' : 'bien'; }
      if (J.abri) { J.abri = false; return 'abri'; }
      J.points = Math.max(0, J.points - 10); J.abri = true; J.utile = true; J.chutes++; J.serie = 0; J.tombe = p.t; return 'fauche';
    };
    return J;
  }

  // ---------- Les moutons ----------
  // On compte les moutons blancs qui sautent la barrière. Les noirs et les loups déguisés ne comptent pas, ni, dès la deuxième manche, les peureux : blancs, mais ils font demi-tour devant la barrière.
  // Chaque manche va nettement plus vite : 2,1 animaux par seconde, puis 3,5, puis presque 5, toujours dans les deux sens.
  function troupeau(graine, palier) {
    var P = palier || 0, r = tirage(graine), N = Math.round(20 + 14 * P + r() * 4), sac = [], t = [], s = 1.6, pas = 1 / (2.1 + 1.35 * P), noirs = Math.round(N * (0.22 + 0.03 * r())), loups = Math.round(1 + 1.5 * P + r()), peureux = P >= 1 ? Math.round(1.5 * P + r()) : 0, i;
    for (i = 0; i < N; i++) sac.push(i < noirs ? 'noir' : i < noirs + loups ? 'loup' : i < noirs + loups + peureux ? 'peureux' : 'blanc'); sac = melanger(sac, r); if (sac[0] !== 'blanc') { i = sac.indexOf('blanc'); sac[i] = sac[0]; sac[0] = 'blanc'; }
    for (i = 0; i < N; i++) { t.push({ t: s, quoi: sac[i], d: (2.5 - 0.45 * P) * (0.92 + r() * 0.16), voie: Math.floor(r() * 3), sens: r() < 0.4 ? -1 : 1, taille: 0.92 + r() * 0.16 }); s += pas * (r() < 0.3 ? 0.35 : 0.75 + r() * 1.05); } // parfois deux à la suite
    var fin = 0; t.forEach(function (m) { fin = Math.max(fin, m.t + m.d); }); return { betes: t, bon: sac.filter(function (q) { return q === 'blanc'; }).length, fin: fin + 0.2 };
  }
  function melanger(t, r) { for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; } return t; }

  // ---------- Le grand barbouillage ----------
  // Une cour de 96 sur 54, en carreaux de 2. Le rouleau avance tout seul, on ne fait que le diriger. Un carreau est à la couleur du dernier passé.
  // Rouler sur la couleur d'un autre freine d'un quart : reprendre un carreau compte double (un de plus pour soi, un de moins pour lui), donc ça coûte plus de temps.
  // Un pot de peinture éclabousse un rond de 60 carreaux environ, soit trois secondes de rouleau, pour le premier qui passe dessus ; aller le chercher en demande deux ou trois.
  // Le boost va 1,7 fois plus vite, mais le trait est presque deux fois plus fin : un peu moins de carreaux par seconde. Il sert à fermer une boucle à temps, ou à traverser sa propre couleur ; en échange, un trait fin se coupe d'un seul passage.
  // Il dure 1,6 s et se recharge en 5,5 s.
  var COUR = { L: 96, H: 54, pas: 2, l: 48, h: 27, vitesse: 14, freine: 0.75, virage: 6, rayon: 3, splash: 8.8, prend: 4.6, pots: 5.2, vie: 9, boost: { vite: 1.7, rayon: 1.6, duree: 1.6, plein: 5.5 } };
  // Les départs sont à égale distance le long d'un rectangle : chacun a autour de lui la même part de la cour. Sur une ellipse, partir à gauche ou à droite rapportait un quart de plus.
  function depart(rang, n) {
    var u = (rang + 0.5) / n * 8, x = u < 1 ? u : u < 3 ? 1 : u < 5 ? 4 - u : u < 7 ? -1 : u - 8, y = u < 1 ? -1 : u < 3 ? u - 2 : u < 5 ? 1 : u < 7 ? 6 - u : -1;
    return [COUR.L / 2 + x * 31, COUR.H / 2 + y * 17, Math.atan2(-y * 17, -x * 31)];
  }
  function grille(texte) { var t = [], i; for (i = 0; i < COUR.l * COUR.h; i++) t.push(texte ? texte.charCodeAt(i) - 48 : 0); return t; }
  function ecrire(G) { return String.fromCharCode.apply(null, G.map(function (x) { return x + 48; })); }
  // Peint un rond de couleur k ; vu(i) reçoit chaque carreau qui change.
  function tache(G, x, y, r, k, vu) {
    var p = COUR.pas, a = Math.max(0, Math.floor((x - r) / p)), b = Math.min(COUR.l - 1, Math.floor((x + r) / p)), c = Math.max(0, Math.floor((y - r) / p)), d = Math.min(COUR.h - 1, Math.floor((y + r) / p));
    for (var j = c; j <= d; j++) for (var i = a; i <= b; i++) { var dx = (i + 0.5) * p - x, dy = (j + 0.5) * p - y; if (dx * dx + dy * dy > r * r) continue; var n = j * COUR.l + i; if (G[n] !== k) { G[n] = k; if (vu) vu(n); } }
  }
  function trainee(G, x0, y0, x1, y1, k, vu, fin) { var d = Math.hypot(x1 - x0, y1 - y0), n = d > 12 ? 0 : Math.ceil(d / 1.2); for (var i = n ? 1 : 0; i <= n; i++) { var q = n ? i / n : 1; tache(G, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, fin ? COUR.boost.rayon : COUR.rayon, k, vu); } } // un bond trop grand ne peint que l'arrivée
  // Une boucle fermée se remplit : tout ce que la couleur k empêche de rejoindre le mur devient à elle. Rend les carreaux gagnés.
  function remplirBoucle(G, k) {
    var l = COUR.l, h = COUR.h, vu = [], pile = [], gagne = [], i, n; function va(m) { if (!vu[m] && G[m] !== k) { vu[m] = 1; pile.push(m); } }
    for (i = 0; i < l; i++) { va(i); va((h - 1) * l + i); } for (i = 0; i < h; i++) { va(i * l); va(i * l + l - 1); }
    while (pile.length) { n = pile.pop(); i = n % l; if (i) va(n - 1); if (i < l - 1) va(n + 1); if (n >= l) va(n - l); if (n < l * (h - 1)) va(n + l); }
    for (n = 0; n < l * h; n++) if (!vu[n] && G[n] !== k) { G[n] = k; gagne.push(n); } return gagne;
  }
  // Un pas du joueur k, tel que le PC et chaque écran le rejouent dans le même ordre. pot : vrai s'il vient d'en prendre un. fin : vrai pendant un boost. Rend les carreaux gagnés par une boucle.
  function barbouiller(G, x0, y0, x1, y1, k, pot, vu, fin) { var n = 0, f = function (i) { n++; if (vu) vu(i); }; trainee(G, x0, y0, x1, y1, k, f, fin); if (pot) tache(G, x1, y1, COUR.splash, k, f); return n ? remplirBoucle(G, k) : []; }
  function carreau(x, y) { return Math.min(COUR.h - 1, Math.max(0, Math.floor(y / COUR.pas))) * COUR.l + Math.min(COUR.l - 1, Math.max(0, Math.floor(x / COUR.pas))); }
  function compter(G) { var n = {}; G.forEach(function (k) { if (k) n[k] = (n[k] || 0) + 1; }); return n; }
  // Les pots, dans l'ordre où ils tombent : un de plus à la fois tous les cinq joueurs.
  function pots(graine, joueurs) { var r = tirage(graine), t = [], e = COUR.pots / (1 + Math.floor(joueurs / 5)); for (var i = 0; i < 40; i++) t.push({ i: i, t: 4 + i * e, x: 9 + r() * (COUR.L - 18), y: 8 + r() * (COUR.H - 16) }); return t; }
  function potsA(P, pris, s) { return P.filter(function (p) { return s >= p.t && s < p.t + COUR.vie && !(p.i in pris); }); }
  // Un pas de rouleau. cap : où on veut aller (en radians), ou null pour continuer tout droit. veut : le boost est demandé ; R.jauge (1 : pleine) se vide, R.boost dit s'il marche.
  function rouler(R, G, k, cap, dt, palier, veut) {
    var b = COUR.boost; if (R.jauge === undefined) R.jauge = 1; R.boost = !!veut && R.jauge > (R.boost ? 0 : 0.2); R.jauge = borne(R.jauge + (R.boost ? -dt / b.duree : dt / b.plein), 0, 1);
    if (cap !== null) { var e = cap - R.a; e = Math.atan2(Math.sin(e), Math.cos(e)); R.a += borne(e, -COUR.virage * dt, COUR.virage * dt); }
    var c = G[carreau(R.x, R.y)], v = COUR.vitesse * (1 + 0.12 * (palier || 0)) * (R.boost ? b.vite : 1) * (c && c !== k ? COUR.freine : 1), m = COUR.rayon * 0.8; R.x += Math.cos(R.a) * v * dt; R.y += Math.sin(R.a) * v * dt; R.x = borne(R.x, m, COUR.L - m); R.y = borne(R.y, m, COUR.H - m); return R;
  }

  var X = { hasard: hasard, TIR: TIR, CIBLES: CIBLES, galerie: galerie, cibles: cibles, debout: debout, sousViseur: sousViseur, CREPE: CREPE, SAUTS: SAUTS, noteFace: noteFace, poele: poele, LIANE: LIANE, passages: passages, angleLiane: angleLiane, allureLiane: allureLiane, sauteur: sauteur,
    troupeau: troupeau, COUR: COUR, departRouleau: depart, grille: grille, ecrireGrille: ecrire, tache: tache, trainee: trainee, remplirBoucle: remplirBoucle, barbouiller: barbouiller, carreau: carreau, compter: compter, pots: pots, potsA: potsA, rouler: rouler };
  Object.keys(X).forEach(function (k) { E[k] = X[k]; });
})();
