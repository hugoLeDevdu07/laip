// Porcelaine : ce que le PC et les écrans partagent. Un parcours sort d'une graine : tout le monde court le même, chacun sur sa piste.
// Tout ce qui bouge ne dépend que de l'heure de la course : une boule est au même endroit pour tous, au même instant.
// s : mètres depuis le départ ; x : de gauche à droite ; y : la hauteur au-dessus de la piste.
var PorcelainePiste = (function () {
  var PALIER = 8, DEPART = 5, FINALE = 13;
  // Neuf épreuves, sept gestes. long : la longueur en mètres.
  var EPREUVES = { pendules: { long: 58 }, bols: { long: 27.6 }, fil: { long: 44 }, glisse: { long: 118 }, voile: { long: 78 }, valse: { long: 26 }, bulle: { long: 66 }, dragon: { long: 40 }, tapis: { long: 60 } };
  // Trois services de table, trois lumières, et des épreuves différentes à chaque fois. Le nombre est la difficulté, de 0 à 2.
  var LIEUX = [
    { cle: 'bleu', nom: 'Le service bleu', regle: 'Secoue, tape, penche : on fait connaissance avec la vaisselle.', epreuves: [['pendules', 0], ['bols', 0], ['fil', 0], ['tapis', 0], ['glisse', 0]] },
    { cle: 'celadon', nom: 'Le jardin de jade', regle: 'Du souffle, des tours sur soi-même, et un dragon à ne pas réveiller.', epreuves: [['voile', 0], ['dragon', 1], ['valse', 1], ['pendules', 1]] },
    { cle: 'laque', nom: 'La nuit de laque', regle: 'Une bulle, un fil et une tempête. On chante, on tremble, on souffle.', epreuves: [['bulle', 1], ['fil', 2], ['voile', 2], ['tapis', 2]] },
  ];
  // La course unique : quatre gestes, les plus parlants, dans un décor tiré au sort.
  var UNIQUE = [['tapis', 1], ['voile', 1], ['fil', 1], ['glisse', 1]];
  var BOULE = { a: 4.6, r: 1.35, long: 0.95 }, ROULEAU = { v: 4.4, tous: 2.7, r: 0.8, chute: 0.55, haut: 3.5 }, TAMPON = { r: 1.2 }, RONDE = { tour: 330 }, ANNEAU = 0.95, PAPILLON = 0.65, COQUE = { l: 0.85, d: 1.6, sucre: 0.95, bord: 4.6 };
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function r1(x) { return Math.round(x * 100) / 100; }

  // ---------- ce qui attend sur chaque épreuve, en mètres depuis son début ----------
  var FAIRE = {
    pendules: function (h, n) {
      // Les familles de pièges tournent, pour ne jamais faire deux fois de suite le même geste.
      var M = [['boule', 'trou', 'boule', 'rouleaux', 'double'], ['trou', 'rouleaux', 'boule', 'trou', 'double', 'boule'], ['tampon', 'boule', 'trou', 'rouleaux', 'tampon', 'double']][n], O = [], s = 5;
      M.forEach(function (q) {
        if (q === 'boule' || q === 'double') { var T = r1(3.5 - n * 0.3 + h() * 0.5), p = r1(h()); O.push({ q: 'boule', s: s, T: T, p: p }); if (q === 'double') { s += 3.1; O.push({ q: 'boule', s: s, T: T, p: r1(p + 0.25) }); } s += 5.6; }
        if (q === 'trou') { O.push({ q: 'trou', s: s, l: 1.9 }); s += 6.6; }
        if (q === 'tampon') { O.push({ q: 'tampon', s: s, T: r1(3.2 + h() * 0.5), p: r1(h()) }); s += 5.8; }
        if (q === 'rouleaux') { O.push({ q: 'rouleau', s: s - 1, f: s + 13, p: r1(h()) }); s += 16; }
      });
      return O;
    },
    // Quatre morceaux, dans un ordre tiré au sort. Un tapis rouge recule : s'arrêter, c'est perdre du terrain. Un tapis vert emporte : il dépose devant le piège, avec la place de s'arrêter.
    tapis: function (h, n) {
      var O = [], s = 4, l = ['contre', 'avec', 'rouleaux', 'trou'], i, j, x; for (i = 3; i > 0; i--) { j = Math.floor(h() * (i + 1)); x = l[i]; l[i] = l[j]; l[j] = x; }
      function boule(d, lent) { O.push({ q: 'boule', s: r1(d), T: r1(3.6 + (lent || 0) - n * 0.3 + h() * 0.5), p: r1(h()) }); }
      l.forEach(function (q) {
        if (q === 'contre') { O.push({ q: 'tapis', s: r1(s), f: r1(s + 9), v: r1(-1.3 - n * 0.15) }); boule(s + 5.4, 0.5); s += 11.4; }
        if (q === 'avec') { O.push({ q: 'tapis', s: r1(s), f: r1(s + 8), v: r1(2.6 + n * 0.3) }); boule(s + 10.8); s += 13.1; }
        if (q === 'rouleaux') { O.push({ q: 'tapis', s: r1(s + 1.4), f: r1(s + 12.4), v: r1(-1 - n * 0.15) }, { q: 'rouleau', s: r1(s), f: r1(s + 14), p: r1(h()) }); s += 16; }
        if (q === 'trou') { O.push({ q: 'tapis', s: r1(s), f: r1(s + 7), v: r1(2.6 + n * 0.3) }, { q: 'trou', s: r1(s + 8.5), l: 1.9 }); s += 13; }
      });
      return O;
    },
    bols: function (h) { var O = [], i, c = h() < 0.5 ? 0 : 1, meme = 0; for (i = 0; i < 12; i++) { if (h() < 0.62 || meme > 1) { c = 1 - c; meme = 0; } else meme++; O.push({ q: 'bol', s: r1(1.2 + i * 2.3), x: c ? 1.25 : -1.25, c: c }); } return O; },
    // Les papillons de nuit se posent au bout du balancier : on les voit venir, puis il faut compenser.
    fil: function (h, n) { var O = [], i; for (i = 0; i < 1 + n; i++) O.push({ q: 'papillon', s: r1(9 + i * (n > 1 ? 12 : 16) + h() * 4), c: h() < 0.5 ? -1 : 1 }); return O; },
    glisse: function (h, n) {
      var O = [], s = 12, x = 0, sens = h() < 0.5 ? -1 : 1; while (s < 112) { sens = h() < 0.75 ? -sens : sens; x = r1(Math.max(-3.7, Math.min(3.7, x + sens * (2.6 + h() * 2.2)))); if (Math.abs(x) > 3.6) sens = x > 0 ? 1 : -1; O.push({ q: 'porte', s: r1(s), x: x });
        if (h() < 0.55 + n * 0.12) O.push({ q: 'vase', s: r1(s + 4.6), x: r1(Math.max(-4, Math.min(4, x + (h() < 0.5 ? -1 : 1) * (1.9 + h())))) }); s += 9.6 - n * 0.5; } return O;
    },
    // De chaque côté d'un sucre seul, la barque passe. Le second d'une paire touche la berge : on voit que c'est fermé, et l'entre-deux est large.
    voile: function (h, n) {
      var O = [], s = 9, avant = 0; while (s < 72) { var x = r1((h() - 0.5) * 4.6); if (Math.abs(x - avant) < 1.6) x = r1(avant > 0 ? avant - 2.3 : avant + 2.3); O.push({ q: 'sucre', s: r1(s), x: x, r: r1(1 + h() * 0.35) }); if (n && h() < 0.6 && Math.abs(x) > 0.8) O.push({ q: 'sucre', s: r1(s + 0.6), x: r1(x > 0 ? x - 5.4 : x + 5.4), r: 1 });
        if (h() < 0.5) O.push({ q: 'courant', s: r1(s + 4.4), x: r1((h() - 0.5) * 6) }); avant = x; s += 8.4 - n * 0.5; } return O;
    },
    valse: function (h) { var O = [], i, c = h() < 0.5 ? 1 : -1, m = 0; for (i = 0; i < 4; i++) { O.push({ q: 'tour', s: 6.5 * i, c: c }); if (h() < 0.7 || m) { c = -c; m = 0; } else m = 1; } if (O[0].c === O[3].c && O[1].c === O[0].c && O[2].c === O[0].c) O[2].c = -O[2].c; return O; },
    bulle: function (h, n) { var O = [], s = 9, y = 3.6; while (s < 62) { y = r1(Math.max(1.7, Math.min(6.1, y + (h() < 0.5 ? -1 : 1) * (1.2 + h() * 1.7)))); O.push({ q: 'passage', s: r1(s), y: y, o: r1(1.62 - n * 0.08) }); s += 8.8; } return O; },
    dragon: function () { return []; },
  };
  // Le parcours entier : pour chaque épreuve, d (début), f (fin), O (pièges, en mètres depuis d).
  function parcours(graine, liste) {
    var h = suite(graine * 31 + 7), s = DEPART, y = 0, E = liste.map(function (e) { var L = EPREUVES[e[0]].long, o = { type: e[0], niv: e[1], d: s, f: s + L, y0: y, O: FAIRE[e[0]](h, e[1]) }; if (e[0] === 'glisse') y -= 27; if (e[0] === 'valse') y += 9; o.y1 = y; s = o.f + PALIER; return o; });
    return { E: E, fin: E[E.length - 1].f + FINALE, yeux: yeux(h) };
  }
  function doux(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  // La hauteur de la piste : la théière descend, la tasse folle monte.
  function haut(C, s) { for (var i = 0; i < C.E.length; i++) { var e = C.E[i]; if (s <= e.f || i === C.E.length - 1) return e.y0 + (e.y1 - e.y0) * (e.type === 'glisse' ? pente((s - e.d) / (e.f - e.d)) : doux((s - e.d) / (e.f - e.d))); } return 0; }
  function pente(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * 0.55 + doux(u) * 0.45; }

  // ---------- où sont les choses à l'instant t ----------
  function boule(o, t) { return BOULE.a * Math.sin((t / o.T + o.p) * 6.28319); }
  function angleBoule(o, t) { return Math.sin((t / o.T + o.p) * 6.28319); }
  function rouleaux(o, t) { var l = [], e = ROULEAU.v * ROULEAU.tous, p = o.f - ((ROULEAU.v * t + o.p * e) % e); while (p > o.s) { l.push(p); p -= e; } return l; }
  // Les mêmes rouleaux, pour les yeux : [où, à quelle hauteur]. Le suivant pend toujours au-dessus du bout de la zone, tombe, rebondit, roule, puis disparaît dans une fente.
  function roulis(o, t) {
    var v = ROULEAU.v, e = v * ROULEAU.tous, d = (v * t + o.p * e) % e, reste = (e - d) / v, l = [[o.f, reste > ROULEAU.chute ? ROULEAU.haut + Math.max(0, reste - ROULEAU.tous + 0.6) * 11 : ROULEAU.haut * (1 - Math.pow(1 - reste / ROULEAU.chute, 2))]], p = o.f - d;
    for (; p > o.s - 1.1; p -= e) { var u = (o.f - p) / v / 0.34; l.push([p, p < o.s ? (p - o.s) * 1.9 : u < 1 ? 0.4 * Math.sin(u * 3.14159) : 0]); } l.reste = reste; return l;
  }
  // Le sceau : levé, il tombe d'un coup, marque, puis remonte. [hauteur de 0 à 1, 'leve' | 'tombe' | 'pose']
  function tampon(o, t) { var u = (t / o.T + o.p) % 1; return u < 0.5 ? [1, 'leve'] : u < 0.6 ? [1 + 0.12 * Math.sin((u - 0.5) * 31.4), 'leve'] : u < 0.66 ? [1 - Math.pow((u - 0.6) / 0.06, 2), 'tombe'] : u < 0.8 ? [0, 'pose'] : [doux((u - 0.8) / 0.2), u < 0.88 ? 'pose' : 'leve']; }
  // Les réveils du dragon : [il remue, il ouvre l'œil, il le referme], pour toute la course.
  function yeux(h) { var l = [], t = 2; while (t < 420) { t += 1.7 + h() * 2.3; var r = t, o = r + 0.75 + h() * 0.35, f = o + 1.1 + h() * 0.9; l.push([r1(r), r1(o), r1(f)]); t = f; } return l; }
  function oeil(C, t) { var a = 0, b = C.yeux.length - 1; while (a < b) { var m = (a + b) >> 1; if (C.yeux[m][2] <= t) a = m + 1; else b = m; } return C.yeux[a]; }
  // La barque contre un sucre : une coque ovale, un bloc rond, et rien d'invisible. s, x : la barque, dans l'épreuve.
  // Rien, ou [de face ?, s où la coque s'arrête, x où elle est dégagée, le côté par où elle glisse]. plus : une marge.
  function heurte(o, s, x, plus) {
    var A = o.r * COQUE.sucre + COQUE.l + (plus || 0), B = o.r * COQUE.sucre + COQUE.d + (plus || 0), ds = s - o.s, dx = x - o.x; if (dx * dx / A / A + ds * ds / B / B >= 1) return null;
    var c = Math.abs(o.x) > 2.6 ? (o.x > 0 ? -1 : 1) : dx || o.x < 0 ? (dx >= 0 ? 1 : -1) : -1, large = A * Math.sqrt(1 - ds * ds / B / B); return [ds < 0 && large - dx * c > 0.4, o.s - B * Math.sqrt(Math.max(0, 1 - dx * dx / A / A)), o.x + c * large, c];
  }
  // Sur le fil : ce qui pousse (le vent, le papillon posé), puis la réponse du balancier. Pencher fait tourner tout de suite, sans élan à rattraper.
  function poussee(E, s, t) { var f = rafale(t) * (0.5 + E.niv * 0.22) * Math.min(1, s / 4), i, d; for (i = 0; i < E.O.length; i++) { d = s - E.O[i].s; if (d > 0 && d < 5.5) f += E.O[i].c * PAPILLON * Math.min(1, d / 2, (5.5 - d) / 0.8); } return f; }
  function balancer(e, p, f, niv, court, dt) { var vise = e.a * (0.55 + 0.12 * niv) * (court ? 2.1 : 1) + f * 0.4 * (court ? 2 : 1) + p * 1.5; e.va += (vise - e.va) * Math.min(1, dt * 11); e.a += e.va * dt; }
  function rafale(t) { return Math.sin(t * 0.83) * 0.6 + Math.sin(t * 1.9 + 1.3) * 0.4; }

  return { PALIER: PALIER, DEPART: DEPART, FINALE: FINALE, EPREUVES: EPREUVES, LIEUX: LIEUX, UNIQUE: UNIQUE, BOULE: BOULE, ROULEAU: ROULEAU, TAMPON: TAMPON, RONDE: RONDE, ANNEAU: ANNEAU, COQUE: COQUE, heurte: heurte, poussee: poussee, balancer: balancer, suite: suite, parcours: parcours, haut: haut, doux: doux, boule: boule, angleBoule: angleBoule, rouleaux: rouleaux, roulis: roulis, tampon: tampon, oeil: oeil, rafale: rafale };
})();
if (typeof globalThis !== 'undefined') globalThis.PorcelainePiste = PorcelainePiste;
