// La troisième série d'épreuves : La photo de classe, Le bal des momies, La pièce montée, Le vol de poules, Midi pile.
// Ici, seulement leurs règles et leur hasard, sans rien qui touche à la page : le PC, la télé et les téléphones font tourner ce même fichier.
// Il complète Epreuves (epreuves.js). Dessins : epreuves3-dessin.js. Manettes et scènes : epreuves3-jeu.js. Équilibre mesuré par outils/epreuves3-mesures.js.
(function () {
  var E = Epreuves, tirage = Attention.tirage, hasard = E.hasard, borne = E.borne, PI = Math.PI;

  function melanger(t, r) { for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; } return t; }

  // ---------- La photo de classe ----------
  // Sept élèves qui ne tiennent pas en place, huit photos dans l'appareil. Un élève qui regarde l'objectif vaut 1 point ; si toute la classe regarde, 10 de plus.
  // Il y a huit ou neuf bons moments, de plus en plus courts. Déclencher au hasard donne environ 3 points sur les 17 d'une photo parfaite : ça ne paie pas.
  var PHOTO = { film: 8, rearme: 1.1, retard: 0.16, parfait: 10 }, BETISES = ['ferme', 'cote', 'langue', 'baille', 'grimace'];
  function classe(graine, secondes, palier) {
    var P = palier || 0, r = tirage(graine), N = 7 + Math.round(P), eleves = [], bons = [], pions = [], s = 3.4 + r(), i, k; for (i = 0; i < N; i++) eleves.push([]);
    while (s < secondes - 1.2) { var q = s / secondes, d = (1 - 0.56 * q) * (1 - 0.1 * P) * (0.88 + r() * 0.24); bons.push([s, s + d]); s += d + 2.5 + r() * 1.7; }
    function betise(e, a, b) { var l = eleves[e]; if (b - a < 0.2 || l.some(function (x) { return a < x.b + 0.22 && b > x.a - 0.22; })) return false; l.push({ a: a, b: b, quoi: BETISES[Math.floor(r() * BETISES.length)] }); return true; }
    for (i = 0; i <= bons.length; i++) { // entre deux bons moments, il y en a toujours au moins un qui fait l'imbécile
      var A = i ? bons[i - 1][1] : -1, B = i < bons.length ? bons[i][0] : secondes + 3, t = A, avant = -1;
      while (t < B - 0.01) { var fin = Math.min(B, t + 0.7 + r() * 0.9); if (B - fin < 0.45) fin = B; k = Math.floor(r() * N); for (var z = 0; z < N; z++, k = (k + 1) % N) if (k !== avant && betise(k, t, fin)) break; avant = k; t = fin; }
      for (k = 0; k < N; k++) for (var n = 0, u = A + 0.1 + r() * 0.7; n < 3 && u < B - 0.4; n++) { var l = 0.6 + r() * 1.3; if (r() < 0.72) betise(k, u, Math.min(B - r() * 0.7, u + l)); u += l + 0.4 + r() * 1.2; }
      if (i === 2 || i === 5) pions.push({ a: A + 0.15, d: Math.min(2.2, B - A - 0.5), sens: r() < 0.5 ? 1 : -1 }); // le surveillant passe devant, entre deux bons moments
    }
    var arriere = Math.ceil(N / 2), T = { N: N, eleves: eleves, bons: bons, pions: pions, betes: melanger([0, 1, 2, 3, 4, 5, 6, 7, 8], r).slice(0, N), places: [] };
    for (i = 0; i < N; i++) { var der = i < arriere, m = der ? arriere : N - arriere, c = der ? i : i - arriere; T.places.push({ x: 0.5 + (c - (m - 1) / 2) * (0.8 / arriere), rang: der ? 0 : 1 }); } return T;
  }
  function pion(T, s) { for (var i = 0; i < T.pions.length; i++) { var p = T.pions[i], q = (s - p.a) / p.d; if (q > 0 && q < 1) return p.sens > 0 ? -0.15 + 1.3 * q : 1.15 - 1.3 * q; } return null; }
  function tete(T, i, s) { var l = T.eleves[i]; for (var k = 0; k < l.length; k++) if (s >= l[k].a && s < l[k].b) return l[k]; return null; } // null : il regarde l'objectif
  function sages(T, s) { var n = 0, p = pion(T, s); for (var i = 0; i < T.N; i++) if (!tete(T, i, s) && !(p !== null && Math.abs(p - T.places[i].x) < 0.1)) n++; return n; }
  // Le doigt suit l'œil avec un peu de retard : on garde le meilleur instant des 16 derniers centièmes.
  function photo(T, s) { var m = { n: -1, s: s }; for (var q = 0; q <= PHOTO.retard + 1e-6; q += 0.04) { var n = sages(T, s - q); if (n > m.n) m = { n: n, s: s - q }; } m.points = m.n + (m.n === T.N ? PHOTO.parfait : 0); return m; }
  function photographe(graine, secondes, palier) {
    var A = { T: classe(graine, secondes, palier), film: PHOTO.film, points: 0, parfaites: 0, a: -9, ms: 0 };
    A.declencher = function (s) { if (A.film <= 0 || s - A.a < PHOTO.rearme) return null; var p = photo(A.T, s); A.a = s; A.film--; A.points += p.points; if (p.n === A.T.N) A.parfaites++; A.ms = Math.round(s * 1000); return p; }; return A;
  }

  // ---------- Le bal des momies ----------
  // La musique joue, on danse téléphone en main : jusqu'à 8 points par seconde. Elle s'arrête : statue. Se figer aussitôt vaut 15 points, 5 au dernier moment ; bouger en coûte 20.
  // Danser sans jamais s'arrêter perd presque tout, ne jamais danser ne rapporte rien : une statue ne compte que si l'on a dansé juste avant.
  var BAL = { danse: 8, grace: 0.85, seuil: 1.2, plein: 5, prime: [5, 15], faute: 20, chute: 1.2, bouge: 0.12 };
  function bal(graine, secondes, palier) {
    var P = palier || 0, r = tirage(graine), l = [], s = 0, d;
    while (s < secondes - 0.1) {
      d = 2.4 + r() * 3.4 - 0.3 * P; if (secondes - s - d < 4.6) d = secondes - s - 2.6; var o = { t: s, d: d, quoi: 'danse', faux: [], air: Math.floor(r() * 3) }; if (d > 3.4 && r() < 0.55 + 0.15 * P) o.faux.push(1.2 + r() * (d - 2.6)); l.push(o); s += d; // le disque ralentit, puis repart : il ne fallait pas s'arrêter
      d = 1.7 + r() * 1.5; if (secondes - s - d < 4.4) d = secondes - s; l.push({ t: s, d: d, quoi: 'statue', gong: d > 2 && r() < 0.45 + 0.2 * P ? 1.1 + r() * (d - 1.7) : 0 }); s += d; // un coup de gong pour faire sursauter
    }
    return l;
  }
  function phaseBal(l, s) { for (var i = l.length - 1; i >= 0; i--) if (s >= l[i].t) return i; return 0; }
  function danseur(graine, secondes, palier) {
    var J = { L: bal(graine, secondes, palier), k: 0, points: 0, pris: false, chutes: 0, statues: 0, tombe: -9, danse: 0, niveau: 0, bouge: 0, dernier: 0, gain: 0, ms: 0 };
    // agite : la vivacité du téléphone, en m/s². Rend ce qui vient d'arriver, ou null.
    J.avancer = function (s, dt, agite) {
      var p = J.L[J.k], q = null; if (s >= p.t + p.d) {
        if (p.quoi === 'statue') { if (!J.pris && J.danse >= 0.9) { var vite = 1 - borne(J.dernier / BAL.grace, 0, 1); J.gain = Math.round(BAL.prime[0] + (BAL.prime[1] - BAL.prime[0]) * vite); J.points += J.gain; J.statues++; J.ms = Math.round(s * 1000); q = 'statue'; } J.danse = 0; }
        if (J.k < J.L.length - 1) { J.k++; J.pris = false; J.bouge = 0; J.dernier = 0; } else J.fini = true; p = J.L[J.k]; if (q || J.fini) return J.fini && !q ? null : q;
      }
      if (J.fini) return null; J.niveau = borne((agite - BAL.seuil) / (BAL.plein - BAL.seuil), 0, 1);
      if (p.quoi === 'danse') { if (s - J.tombe < BAL.chute) return null; J.points += BAL.danse * J.niveau * dt; J.danse += J.niveau * dt; return null; }
      var e = s - p.t; if (agite > BAL.seuil && e < BAL.grace) J.dernier = e; if (e < BAL.grace || J.pris) return null; J.bouge = agite > BAL.seuil ? J.bouge + dt : Math.max(0, J.bouge - dt);
      if (J.bouge > BAL.bouge) { J.pris = true; J.chutes++; J.tombe = p.t + p.d; J.points = Math.max(0, J.points - BAL.faute); return 'pris'; } return null;
    };
    return J;
  }

  // ---------- La pièce montée ----------
  // Un étage se balance au bout d'une ficelle : on touche, il tombe. Ce qui dépasse est perdu, l'étage suivant sera donc plus étroit.
  // Pile au milieu : 10 points et rien de perdu ; sinon 5. Trois pile de suite, et le gâteau s'élargit. À côté : l'étage s'écrase et emporte les deux du dessus.
  // Plus le gâteau est de travers, plus il tangue : c'est la maladresse qui rend la suite difficile, pas le hasard. Lâcher sans regarder ne fait jamais monter bien haut.
  var GATEAU = { amplitude: 1.18, pile: 0.055, mini: 0.15, chute: 0.36, pause: 0.22, rate: 1, points: [5, 10], elargit: 0.09 };
  function patissier(graine, palier) {
    var P = palier || 0, r = tirage(graine), sens = r() < 0.5 ? 1 : -1, C = { etages: [], etat: 'balance', a: 0, x: sens * GATEAU.amplitude, angle: sens * PI / 2, suite: 0, points: 0, piles: 0, rates: 0, poses: 0, haut: 0, ms: 0, tombes: [], penche: 0 };
    C.dessus = function () { return C.etages[C.etages.length - 1] || { x: 0, l: 1 }; };
    C.vitesse = function () { return Math.min(3.9, 1.95 + 0.075 * C.etages.length) * (1 + 0.1 * P); };
    C.tangue = function (s, i) { var n = C.etages.length; return n ? C.penche * Math.sin(s * 2.05) * Math.pow((i === undefined ? n : i) / n, 1.6) : 0; }; // de combien l'étage i est déporté à l'instant s
    C.lacher = function (s) { if (C.etat !== 'balance') return false; C.etat = 'tombe'; C.a = s; return true; };
    C.avancer = function (s, dt) {
      if (C.etat === 'balance') { C.angle += C.vitesse() * dt; C.x = GATEAU.amplitude * Math.sin(C.angle); return null; }
      if (C.etat === 'tombe') {
        if (s - C.a < GATEAU.chute) return null; var H = C.dessus(), x = C.x - C.tangue(s), d = x - H.x, reste = H.l - Math.abs(d); C.a = s;
        if (Math.abs(d) <= GATEAU.pile) { C.suite++; C.piles++; C.poses++; var l = C.suite >= 3 ? Math.min(1, H.l + GATEAU.elargit) : H.l; C.etages.push({ x: H.x, l: l, v: GATEAU.points[1], pile: true }); C.etat = 'pose'; fin(s); return 'pile'; }
        C.suite = 0; if (!C.etages.length && Math.abs(d) < 0.55) { C.poses++; C.tombes = []; C.etages.push({ x: d * 0.2, l: 1, v: GATEAU.points[0] }); C.etat = 'pose'; fin(s); return 'pose'; } // le premier étage glisse au milieu du plateau, entier
        if (reste >= GATEAU.mini) { C.poses++; C.tombes = [{ x: d > 0 ? H.x + H.l / 2 + d / 2 : H.x - H.l / 2 + d / 2, l: Math.abs(d), i: C.etages.length, sens: d > 0 ? 1 : -1 }]; C.etages.push({ x: H.x + d / 2, l: reste, v: GATEAU.points[0] }); C.etat = 'pose'; fin(s); return 'pose'; }
        C.tombes = [{ x: C.x, l: H.l, i: C.etages.length, sens: d > 0 ? 1 : -1 }]; for (var k = 0; k < 2 && C.etages.length; k++) { var e = C.etages.pop(); C.tombes.push({ x: e.x, l: e.l, i: C.etages.length, sens: d > 0 ? 1 : -1 }); } C.rates++; C.etat = 'rate'; compter(); return 'rate';
      }
      if (s - C.a >= (C.etat === 'rate' ? GATEAU.rate : GATEAU.pause)) { C.etat = 'balance'; sens = -sens; C.angle = sens * PI / 2; C.x = sens * GATEAU.amplitude; return 'suivant'; } return null;
    };
    function compter() { C.points = C.etages.reduce(function (n, e) { return n + e.v; }, 0); C.haut = Math.max(C.haut, C.etages.length); var m = 0; C.etages.forEach(function (e) { m += e.x; }); C.penche = Math.min(0.3, 0.006 * C.etages.length + 0.55 * Math.abs(C.etages.length ? m / C.etages.length : 0) + 0.35 * Math.abs(C.dessus().x)); }
    function fin(s) { compter(); C.ms = Math.round(s * 1000); }
    return C;
  }

  // ---------- Le vol de poules ----------
  // Une basse-cour de 96 sur 54. On attrape une poule en la touchant, trois au plus, et on la ramène dans son enclos. On peut aussi se servir dans celui des autres.
  // Porter ralentit de 7 % par poule : trois poules d'un coup font gagner deux trajets, mais on les lâche toutes si quelqu'un te percute. Après un choc, deux secondes de paix.
  // Seules les poules rentrées à la fin comptent : 1 chacune, 3 pour la poule d'or, qui sort au milieu de la cour, à 14 s.
  var COURSE = { L: 96, H: 54, vitesse: 21, poids: 0.07, max: 3, prend: 3.6, nid: 6.4, choc: 4, paix: 2, sonne: 0.7, vole: 0.55, ferme: 1.4, or: 14, valeur: 3 }, NID = { a: 32, trois: 20, b: 21, carre: 1 };
  var NIDS = {};
  function nid(rang, n) { return (NIDS[n] = NIDS[n] || nids(n))[rang]; }
  function nids(n) { // sur un ovale, à égale distance : ni les coins ni les bords ne sont mieux placés (mesuré). À trois, il se resserre, sinon celui du bas est plus près de tout le monde.
    var P = 96, t = [], l = [], tot = 0, i, k = 0, but, f, A = n === 3 ? NID.trois : NID.a; for (i = 0; i <= P; i++) { var a = (i / P - 0.25) * 2 * PI, c = Math.cos(a), q = Math.sin(a), x = 48 + A * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), NID.carre), y = 27 + NID.b * (q < 0 ? -1 : 1) * Math.pow(Math.abs(q), NID.carre); if (i) tot += Math.hypot(x - t[i - 1][0], y - t[i - 1][1]); t.push([x, y, tot]); }
    for (i = 0; i < n; i++) { but = (i + 0.5) / n * tot; while (t[k + 1][2] < but) k++; f = (but - t[k][2]) / (t[k + 1][2] - t[k][2]); l.push({ x: t[k][0] + (t[k + 1][0] - t[k][0]) * f, y: t[k][1] + (t[k + 1][1] - t[k][1]) * f }); } return l;
  }
  // Une poule est une ligne de six nombres : son état (0 libre, 1 portée, 2 rentrée, 3 pas encore sortie), à qui, d'où elle part et quand, et un numéro qui change son chemin.
  function basseCour(graine, n) { var r = tirage(graine), l = [], K = Math.min(38, 9 + 3 * n); for (var i = 0; i < K; i++) l.push(i ? [0, -1, 26 + r() * 44, 18 + r() * 18, 0, 0] : [3, -1, 48, 27, COURSE.or, 0]); return l; }
  // Où est la poule i à l'instant s, si elle est libre : une promenade tirée de la graine, la même sur tous les écrans. Rend [x, y, sens, court].
  function promener(graine, i, o, s, palier) {
    var x = o[2], y = o[3], t = o[4], k = 0, sens = 1, vite = 0, or = i === 0; while (t < s && k < 60) {
      var h = function (m) { return hasard(graine, i * 71 + o[5] * 13 + m, k); }, d = 0.7 + h(1) * 1.1, cx = 22 + h(2) * 52, cy = 17 + h(3) * 20, court = h(4) < (or ? 0.9 : 0.45), v = (court ? or ? 13 : 9 : h(5) < 0.4 ? 0 : 3.4) * (1 + 0.15 * (palier || 0)), e = Math.hypot(cx - x, cy - y) || 1, dt = Math.min(d, s - t), a = Math.min(e, v * dt);
      x += (cx - x) / e * a; y += (cy - y) / e * a; sens = cx > x ? 1 : -1; vite = v; t += d; k++;
    } return [x, y, sens, vite];
  }
  function rentrees(l, rang) { return l.reduce(function (n, o, i) { return n + (o[0] === 2 && o[1] === rang ? (i ? 1 : COURSE.valeur) : 0); }, 0); }
  function portees(l, rang) { return l.filter(function (o) { return o[0] === 1 && o[1] === rang; }).length; }
  // La cour telle que le PC la tient. bouger(rang, x, y, s) rend les changements : [i, ...la poule], ou [100 + rang percuté, rang de l'autre, 0, x, y, s, 0].
  function cour(graine, n, palier) {
    var F = { n: n, poules: basseCour(graine, n), ou: {}, paix: {}, sonne: {}, prisA: {}, ferme: {}, ms: {} };
    F.bouger = function (g, x, y, s) {
      var l = F.poules, vu = [], mien = nid(g, n), P, i, j; F.ou[g] = [x, y, s]; if (s < (F.sonne[g] || 0)) return vu;
      function change(i, o) { o[5] = (l[i][5] + 1) % 90; l[i] = o; vu.push([i].concat(o)); }
      function lacher(q, par) { var p = F.ou[q], k = 0; l.forEach(function (o, i) { if (o[0] === 1 && o[1] === q) { k++; change(i, [0, -1, borne(p[0] + Math.cos(i * 2.4) * 3, 2, 94), borne(p[1] + Math.sin(i * 2.4) * 3, 2, 52), s]); } }); F.paix[q] = s + COURSE.paix; F.sonne[q] = s + COURSE.sonne; vu.push([100 + q, par, 0, p[0], p[1], s, k]); }
      for (j = 0; j < n; j++) { var p = F.ou[j]; if (j === g || !p || s - p[2] > 1 || Math.hypot(p[0] - x, p[1] - y) > COURSE.choc) continue; var a = portees(l, g) && s >= (F.paix[g] || 0), b = portees(l, j) && s >= (F.paix[j] || 0); if (b) lacher(j, g); if (a) lacher(g, j); if (a) return vu; }
      if (l[0][0] === 3 && s >= COURSE.or) change(0, [0, -1, 48, 27, s]);
      P = portees(l, g); if (P && Math.hypot(x - mien.x, y - mien.y) < COURSE.nid) { l.forEach(function (o, i) { if (o[0] === 1 && o[1] === g) change(i, [2, g, 0, 0, s]); }); F.ms[g] = Math.round(s * 1000); return vu; }
      if (P >= COURSE.max || s < (F.prisA[g] || 0)) return vu; var m = -1, d = COURSE.prend;
      l.forEach(function (o, i) { if (o[0] !== 0 || s - o[4] < 0.35) return; var q = promener(graine, i, o, s, palier), e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; m = i; } }); if (m >= 0) { change(m, [1, g, 0, 0, s]); F.prisA[g] = s + 0.15; return vu; }
      for (j = 0; j < n; j++) if (j !== g && s >= (F.ferme[j] || 0)) { var q = nid(j, n); if (Math.hypot(q.x - x, q.y - y) > COURSE.nid) continue; for (i = 0; i < l.length; i++) if (l[i][0] === 2 && l[i][1] === j) { change(i, [1, g, 0, 0, s]); F.prisA[g] = s + COURSE.vole; F.ferme[j] = s + COURSE.ferme; return vu; } } return vu;
    };
    F.score = function (g) { return rentrees(F.poules, g); }; return F;
  }
  // Un pas de coureur. dx, dy : le joystick, de -1 à 1 ; charge : les poules portées.
  function courir(R, dx, dy, dt, charge) { var v = COURSE.vitesse * (1 - COURSE.poids * charge), n = Math.hypot(dx, dy), k = n > 1 ? 1 / n : 1, f = 1 - Math.exp(-dt * 14); R.vx = (R.vx || 0) + (dx * k * v - (R.vx || 0)) * f; R.vy = (R.vy || 0) + (dy * k * v - (R.vy || 0)) * f; R.x = borne(R.x + R.vx * dt, 2, COURSE.L - 2); R.y = borne(R.y + R.vy * dt, 2.5, COURSE.H - 1.5); if (n > 0.2) R.sens = R.vx < 0 ? -1 : 1; return R; }

  // ---------- Midi pile ----------
  // Pistolet à eau vers le sol. Des mots s'affichent sur l'horloge de la gare : on ne dégaine que sur « FEU ». De 20 points (0,3 s) à 3 (1,3 s et plus) ; le dernier duel compte double.
  // Dégainer sur un autre mot, ou avant, coûte 10 points. Dégainer sur le premier mot venu n'est juste qu'une fois sur cinq : 0,2 × 14 − 0,8 × 10, une perte.
  var MIDI = { duels: 5, fenetre: 1.4, mot: 0.85, garde: 1.9, montre: 1.3, faute: 10, max: 20, mini: 3 }, LEURRES = ['JEU', 'FOU', 'PEU', 'FÉE', 'BLEU', 'PNEU', 'FLEUR', 'FEUTRE', 'FEUILLE', 'FUTÉ', 'DEUX', 'CREUX'];
  function duels(graine, palier) {
    var P = palier || 0, r = tirage(graine), l = [], s = 0.6, sac = [], n = melanger([0, 1, 1, 2, 3], r); if (n[0] === 3) { n[0] = n[4]; n[4] = 3; }
    for (var i = 0; i < MIDI.duels; i++) { var D = { t: s, mots: [], final: i === MIDI.duels - 1 }, q = s + MIDI.garde + r() * 1.2; for (var k = 0; k < n[i]; k++) { if (!sac.length) sac = melanger(LEURRES.slice(), r); D.mots.push({ t: q, x: sac.pop() }); q += (MIDI.mot + 0.35 + r() * 0.9) * (1 - 0.08 * P); } D.feu = q; D.mots.push({ t: q, x: 'FEU' }); D.fin = q + MIDI.fenetre + MIDI.montre; s = D.fin; l.push(D); }
    return l;
  }
  function duelA(l, s) { for (var i = l.length - 1; i > 0; i--) if (s >= l[i].t) return i; return 0; }
  function motA(D, s) { for (var i = D.mots.length - 1; i >= 0; i--) if (s >= D.mots[i].t) return s < D.mots[i].t + (D.mots[i].x === 'FEU' ? MIDI.fenetre : MIDI.mot) ? D.mots[i].x : ''; return ''; }
  function valeurTir(ms) { return Math.round(borne(MIDI.max - (ms - 300) / 1000 * 17, MIDI.mini, MIDI.max)); }
  function tireur(graine, palier) {
    var J = { L: duels(graine, palier), k: 0, etat: 'garde', pret: false, points: 0, touches: 0, fautes: 0, total: 0, temps: 0, gain: 0, mieux: 0, ms: 0 };
    // haut : le téléphone est-il levé ? Rend 'tire', 'faux', 'dort' (pas dégainé, ou pas en garde), 'duel' (un nouveau commence), ou null.
    J.avancer = function (s, haut) {
      var D = J.L[J.k]; if (s >= D.fin) { if (J.k === J.L.length - 1) { J.fini = true; return null; } J.k++; J.etat = 'garde'; J.pret = !haut; return 'duel'; } if (J.etat !== 'garde' || s < D.t) return null;
      if (!haut) { J.pret = true; } else if (J.pret) {
        if (s < D.feu) { if (s < D.mots[0].t - 0.6) { J.pret = false; return null; } J.etat = 'faux'; J.fautes++; J.points = Math.max(0, J.points - MIDI.faute); return 'faux'; }
        if (s <= D.feu + MIDI.fenetre) { J.temps = Math.round((s - D.feu) * 1000); J.gain = valeurTir(J.temps) * (D.final ? 2 : 1); J.points += J.gain; J.touches++; J.total += J.temps; J.mieux = J.mieux ? Math.min(J.mieux, J.temps) : J.temps; J.ms = J.total; J.etat = 'tire'; return 'tire'; }
      }
      if (s > D.feu + MIDI.fenetre) { J.etat = 'dort'; return 'dort'; } return null;
    };
    return J;
  }

  var X = { PHOTO: PHOTO, classe: classe, pion: pion, tete: tete, sages: sages, photo: photo, photographe: photographe, BAL: BAL, bal: bal, phaseBal: phaseBal, danseur: danseur, GATEAU: GATEAU, patissier: patissier,
    COURSE: COURSE, NID: NID, nid: nid, nids: nids, basseCour: basseCour, promener: promener, rentrees: rentrees, portees: portees, cour: cour, courir: courir, MIDI: MIDI, duels: duels, duelA: duelA, motA: motA, valeurTir: valeurTir, tireur: tireur };
  Object.keys(X).forEach(function (k) { E[k] = X[k]; });
})();
