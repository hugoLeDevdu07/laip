// L'Île qui écoute : ce que le PC et les téléphones partagent. Les cinq lieux, tirés d'une graine, la marche, les murs, ce que le bruit porte.
// Un lieu se creuse dans la jungle : des clairières et des sentiers (creux), des arbres, des rochers et des murs dedans. Tout est en mètres et en secondes, x vers l'est, z vers le sud.
var DinosIle = (function () {
  var MARCHE = 2.3, COURSE = 5, BAS = 1.35, CORPS = 0.32, PORTEE = 1.7;
  // Ce que chaque bruit porte, en mètres. La voix : voir portee().
  var BRUITS = { bas: 1, marche: 2.6, course: 15, treuil: 13, groupe: 30, tir: 42, souffle: 9, planche: 11, plein: 7 };
  var CHAPITRES = [
    { id: 'plage', nom: 'La plage', titre: 'Le crash', mot: 'L’avion est en morceaux, la nuit tombe.', but: 'Retrouvez les morceaux de la radio et rapportez-les au cockpit.', regle: 'Quand une bête approche, plus un mot : elle entend ton micro. Les grands paisibles ne font rien, mais si tu les effraies, leur fuite attire les autres.', piece: ['morceau de radio', 'morceaux de radio'], sortie: 'Prenez le sentier de la jungle' },
    { id: 'pont', nom: 'La jungle', titre: 'Le pont', mot: 'Un ravin coupe l’île en deux.', but: 'Trouvez les deux manivelles, puis tournez les deux treuils en même temps.', regle: 'Un carnotaure rôde, avec ses deux cornes. Il gratte le sol, puis fonce tout droit : écarte-toi au dernier moment, un arbre l’assomme.', piece: ['manivelle', 'manivelles'], sortie: 'Traversez le pont' },
    { id: 'station', nom: 'La station', titre: 'Le générateur', mot: 'Quelqu’un a vécu ici. Quelqu’un a fermé la grille.', but: 'Rapportez les bidons d’essence au générateur, puis démarrez-le.', regle: 'Le faucheur est aveugle, mais il entend tout, et les fougères ne l’arrêtent pas : éloigne-toi accroupi. Le T-Rex, lui, ne voit que ce qui bouge.', piece: ['bidon', 'bidons'], sortie: 'La grille est ouverte, fuyez' },
    { id: 'nid', nom: 'Le nid', titre: 'Le nid', mot: 'La batterie est là, au milieu des œufs.', but: 'Prenez la batterie sans réveiller les raptors, puis sortez de la grotte.', regle: 'Chaque bruit les réveille un peu plus. Marche doucement, et chuchote.', piece: ['batterie', 'batteries'], sortie: 'Sortez par le fond de la grotte' },
    { id: 'signal', nom: 'La crête', titre: 'Le signal', mot: 'La vieille antenne marche encore.', but: 'Branchez la batterie, puis appelez au secours : quelqu’un doit parler dans la radio.', regle: 'Ici, il faut faire du bruit. Pendant que l’un parle, les autres attirent les bêtes ailleurs.', piece: ['batterie', 'batteries'], sortie: 'Montez dans l’hélicoptère' },
  ];
  var VERSIONS = { court: [0, 2, 4], normal: [0, 1, 2, 3, 4], long: [0, 1, 2, 3, 4] };

  function graine(n) { var a = n >>> 0 || 1; return function () { a = a + 0x6d2b79f5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function seg(c, x, z) { var dx = c[2] - c[0], dz = c[3] - c[1], l = dx * dx + dz * dz, u = l ? borne(((x - c[0]) * dx + (z - c[1]) * dz) / l, 0, 1) : 0; return Math.hypot(x - c[0] - dx * u, z - c[1] - dz * u); }

  // ---------- la forme du lieu ----------
  // La distance au bord : négative dans la clairière, positive dans les fourrés. Le bord ondule, pour ne jamais avoir l'air tracé.
  function bord(L, x, z) {
    var m = 1e9, i, c, o = Math.sin(x * 0.61 + z * 0.23) * 0.5 + Math.sin(z * 0.83 - x * 0.31) * 0.45, d; for (i = 0; i < L.creux.length; i++) { c = L.creux[i]; d = seg(c, x, z) - c[4]; if (d < m) m = d; } m += L.net ? o * 0.3 : o;
    if (L.ravin && !surPont(L, x, z)) { d = L.ravin.r + Math.sin(x * 0.7) * 0.4 - Math.abs(z - L.ravin.z - Math.sin(x * 0.11) * 2.2); if (d > m) m = d; } return m;
  }
  function surPont(L, x, z) { return L.ravin && L.ouvert && Math.abs(x - L.ravin.pont) < 1.15 && Math.abs(z - L.ravin.z) < L.ravin.r + 3; }
  function dansMur(m, x, z, r) { var c = Math.cos(m.a || 0), s = Math.sin(m.a || 0), dx = x - m.x, dz = z - m.z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < m.w / 2 + r && Math.abs(v) < m.d / 2 + r; }
  function mur(L, m) { return m.grille && L.ouvert ? false : true; }
  // Remet un corps de rayon r hors de tout ce qui est plein, en glissant le long. Trois passes suffisent dans un coin.
  function pousser(L, p, r) {
    for (var n = 0; n < 3; n++) {
      var l = pres(L, p.x, p.z), i, o, d, k, b = bord(L, p.x, p.z) + r;
      if (b > 0) { var e = 0.15, gx = bord(L, p.x + e, p.z) - bord(L, p.x - e, p.z), gz = bord(L, p.x, p.z + e) - bord(L, p.x, p.z - e); d = Math.hypot(gx, gz) || 1; k = Math.min(b, 0.6); p.x -= gx / d * k; p.z -= gz / d * k; }
      for (i = 0; i < l.length; i++) {
        o = l[i];
        if (o.w === undefined) { d = Math.hypot(p.x - o.x, p.z - o.z); if (d < o.r + r) { if (d < 1e-4) { p.x += 0.01; d = 0.01; } k = (o.r + r - d) / d; p.x += (p.x - o.x) * k; p.z += (p.z - o.z) * k; } continue; }
        if (!mur(L, o)) continue; var c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), dx = p.x - o.x, dz = p.z - o.z, u = dx * c - dz * s, v = dx * s + dz * c, U = o.w / 2 + r, V = o.d / 2 + r; if (Math.abs(u) >= U || Math.abs(v) >= V) continue;
        if (U - Math.abs(u) < V - Math.abs(v)) u = u < 0 ? -U : U; else v = v < 0 ? -V : V; p.x = o.x + u * c + v * s; p.z = o.z - u * s + v * c;
      }
    } return p;
  }
  // Les obstacles rangés par cases de 4 m : on ne regarde que ceux d'à côté.
  function pres(L, x, z) { return L.cases[(x / 4 | 0) + 64 * (z / 4 | 0)] || []; }
  function ranger(L) { L.cases = {}; L.ronds.concat(L.murs).forEach(function (o) { var r = (o.w === undefined ? o.r : Math.hypot(o.w, o.d) / 2) + 2.2, a, b; for (a = Math.max(0, (o.x - r) / 4 | 0); a <= ((o.x + r) / 4 | 0); a++) for (b = Math.max(0, (o.z - r) / 4 | 0); b <= ((o.z + r) / 4 | 0); b++) (L.cases[a + 64 * b] = L.cases[a + 64 * b] || []).push(o); }); }
  // Un pas de joueur : dx et dz disent la direction, fort de 0 à 1, au-delà de 0,75 on court. Rend la vitesse voulue.
  function pas(L, p, dx, dz, dt, o) { var l = Math.hypot(dx, dz), v = 0; if (l > 0.08) { v = vitesse(l, o); var n = Math.max(1, Math.ceil(v * dt / 0.25)), i; for (i = 0; i < n; i++) { p.x += dx / l * v * dt / n; p.z += dz / l * v * dt / n; pousser(L, p, CORPS); } } return v; }
  function vitesse(l, o) { if (o && o.bas) return BAS * Math.min(1, l / 0.6) * (o.lourd ? 0.72 : 1) * (o.plaies > 1 ? 0.8 : 1); var p = o && o.plaies || 0, court = l > 0.8 && !p && !(o && o.vide), v = court ? COURSE : MARCHE * Math.min(1, l / 0.6); return v * (o && o.lourd ? 0.72 : 1) * (p > 1 ? 0.74 : p ? 0.9 : 1); }
  // Voit-on d'un point à l'autre ? Les fourrés, les murs et les gros troncs cachent.
  function voit(L, x, z, x2, z2) { var d = Math.hypot(x2 - x, z2 - z), n = Math.ceil(d / 0.5), i, k, u, a, b; for (i = 1; i < n; i++) { u = i / n; a = x + (x2 - x) * u; b = z + (z2 - z) * u; if (bord(L, a, b) > 0.7 && !(L.ravin && Math.abs(b - L.ravin.z) < L.ravin.r + 3.5)) return false; var l = pres(L, a, b); for (k = 0; k < l.length; k++) { var o = l[k]; if (o.bas) continue; if (o.w === undefined ? Math.hypot(a - o.x, b - o.z) < o.r * 0.9 : mur(L, o) && !o.jour && dansMur(o, a, b, 0)) return false; } } return true; }
  // Une touffe déborde de son centre : on y est caché partout où ses feuilles arrivent.
  function cacheDe(L, x, z) { for (var i = 0; i < L.caches.length; i++) { var c = L.caches[i]; if (Math.hypot(x - c.x, z - c.z) < c.r + (c.genre === 'fougere' ? 0.6 : 0)) return i; } return feuillage(L, x, z) ? i : -1; }
  // Le bord de la jungle, là où ses feuilles vous couvrent : pas dans la grotte, ni sur la crête, ni du côté de la mer ou du ravin.
  function feuillage(L, x, z) { return !L.grotte && !L.crete && !(L.mer && z > L.mer - 14) && !(L.ravin && Math.abs(z - L.ravin.z) < L.ravin.r + 3) && !(L.plat && z < 19) && bord(L, x, z) > -1.05; }
  // Jusqu'où porte une voix, selon ses décibels au-dessus du calme de la pièce : chuchoter ne porte pas, parler porte à 14 m, crier à 42 m.
  function portee(dB) { return dB < 9 ? 0 : Math.min(42, 5 + (dB - 9) * 1.55); }

  // ---------- la hauteur du sol, pour les yeux seulement ----------
  function sol(L, x, z) {
    var y = Math.sin(x * 0.13 + L.g) * 0.35 + Math.sin(z * 0.17 - L.g) * 0.3 + Math.sin(x * 0.41 + z * 0.37) * 0.09, b;
    if (L.mer) { y *= 0.5; y -= borne((z - L.mer + 12) / 12, 0, 3) * 1.25; y += borne((L.mer - 26 - z) / 20, 0, 1) * 0.9; } if (L.ravin) { b = Math.abs(z - L.ravin.z - Math.sin(x * 0.11) * 2.2) - L.ravin.r; y = y * borne((b + 1) / 5, 0, 1); if (b < 0.6) y -= Math.min(11, (0.6 - b) * 7); }
    if (L.plat) y *= 0.25; if (L.net) y *= 0.45; if (L.crete) { y += 3.2 - borne(Math.hypot(x - 55, z - 40) / 48, 0, 1.6) * 3.6; } return y;
  }
  function pied(L, x, z) { return surPont(L, x, z) ? 0.12 : sol(L, x, z); }

  // ---------- les cinq lieux ----------
  function creer(ch, g, n) { for (var i = 0; i < 40; i++) { var L = tirer(ch, (g + i * 7919) >>> 0, n); if (relie(L)) return L; } throw new Error('Aucun lieu praticable pour ' + CHAPITRES[ch].id); }
  function tirer(ch, g, n) {
    var R = graine(g + ch * 101), L = { ch: ch, id: CHAPITRES[ch].id, g: g % 628 / 100, w: 112, d: 88, creux: [], ronds: [], murs: [], caches: [], objets: [], postes: [], rondes: [], decor: [], feux: [], betes: [], ouvert: false };
    function e(a, b) { return a + R() * (b - a); } function creuse() { for (var i = 0; i < arguments.length; i++) L.creux.push(arguments[i]); } function boite(x, z, w, d, a, genre, o) { var m = { x: x, z: z, w: w, d: d, a: a || 0, genre: genre, h: 3 }; for (var k in o) m[k] = o[k]; L.murs.push(m); return m; } function rond(x, z, r, genre, bas) { L.ronds.push({ x: x, z: z, r: r, genre: genre, bas: !!bas, k: R() }); }
    function loin(x, z, r) { function ok(o) { return Math.hypot(o.x - x, o.z - z) > r + (o.r && o.genre === 'sortie' ? o.r : 0); } return L.objets.every(ok) && L.postes.every(ok) && ok(L.depart) && ok(L.sortie); }
    // Sème des arbres, des rochers ou des buissons dans les creux, à distance de tout ce qui sert.
    function semer(nb, genre, r0, r1, ecart, bas) { for (var i = 0, t = 0; i < nb && t < nb * 30; t++) { var x = e(4, L.w - 4), z = e(4, L.d - 4), r = e(r0, r1), b = bord(L, x, z); if (b > -r - 0.5 || L.mer && z > L.mer - 9 && genre !== 'rocher' || !loin(x, z, r + 2.4) || L.ronds.some(function (o) { return Math.hypot(o.x - x, o.z - z) < o.r + r + ecart; }) || L.murs.some(function (m) { return dansMur(m, x, z, r + 1.3); }) || L.ravin && Math.abs(z - L.ravin.z) < L.ravin.r + 4) continue; rond(x, z, r, genre, bas); i++; } }
    function cacher(nb, genre) { for (var i = 0, t = 0; i < nb && t < nb * 40; t++) { var x = e(4, L.w - 4), z = e(4, L.d - 4), r = genre === 'niche' ? e(1.5, 1.8) : e(1.25, 1.75), b = bord(L, x, z); if (b > -0.4 || b < -5.5 || L.mer && z > L.mer - 14 || !loin(x, z, 4) || L.caches.some(function (c) { return Math.hypot(c.x - x, c.z - z) < 9; }) || L.ronds.some(function (o) { return Math.hypot(o.x - x, o.z - z) < o.r + r + (genre === 'niche' ? 1.4 : 0.2); }) || L.murs.some(function (m) { return dansMur(m, x, z, r); })) continue; L.caches.push({ x: x, z: z, r: r, genre: genre || 'fougere' }); if (genre === 'niche') for (var k = 0, a = e(0, 6.28); k < 4; k++, a += 0.95) rond(x + Math.sin(a) * (r + 0.45), z + Math.cos(a) * (r + 0.45), e(0.45, 0.65), 'rocher', 1); i++; } }
    function poser(l, nb) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } l.slice(0, nb).forEach(function (p) { L.objets.push({ x: p[0], z: p[1] }); }); }

    if (ch === 0) {
      L.mer = 72; creuse([14, 56, 98, 56, 14.5], [30, 48, 26, 24, 5], [26, 24, 40, 18, 4.5], [78, 48, 84, 26, 5], [84, 26, 98, 22, 5], [55, 46, 56, 8, 3.6], [40, 18, 56, 24, 3], [84, 26, 58, 26, 3]); L.depart = { x: 50, z: 61, a: Math.PI }; L.sortie = { x: 56, z: 8, r: 3.2, genre: 'sortie' };
      // La carlingue : un tunnel ouvert des deux bouts, où une bête ne voit pas. Le cockpit est arraché, plus loin.
      boite(62, 54.4, 11, 0.8, 0, 'carlingue'); boite(62, 57.6, 11, 0.8, 0, 'carlingue'); L.carlingue = { x: 62, z: 56, w: 11, d: 3.6, a: 0 }; L.caches.push({ x: 62, z: 56, r: 2.6, genre: 'carlingue' }); boite(44, 53, 4.4, 2.6, 0.5, 'cockpit', { bas: 1 }); boite(80, 60, 8, 2.1, -0.35, 'aile', { bas: 1 }); boite(28, 60, 4.1, 2.4, 0.8, 'queue'); boite(28 - 1.4 * Math.cos(0.8), 60 + 1.4 * Math.sin(0.8), 1.4, 4.6, 0.8, 'empennage', { bas: 1 }); boite(70, 64, 2.2, 2.4, -0.6, 'moteur', { bas: 1 });
      L.postes.push({ id: 'radio', genre: 'depot', x: 46.8, z: 55.6 }); boite(46.8, 55.6, 0.8, 0.5, -0.4, 'poste', { bas: 1 }); L.feux = [[70, 64, 1], [87, 58, 0.6]]; poser([[62, 56], [26, 24], [40, 18], [98, 22], [84, 26], [16, 60], [97, 62], [29, 36], [81, 38], [90, 47]].map(function (p) { return [p[0] + e(-0.8, 0.8), p[1] + e(-0.8, 0.8)]; }), Math.min(5, 2 + Math.ceil(n / 2)));
      semer(16, 'palmier', 0.22, 0.3, 4); semer(9, 'rocher', 0.7, 1.6, 4, 0); cacher(13); L.rondes = [[24, 50], [40, 48], [57, 47], [76, 49], [94, 52], [84, 28], [27, 28], [55, 20]]; L.betes = [['raptor', 84, 28], ['raptor', 27, 27]].slice(0, n > 2 ? 2 : 1);
    } else if (ch === 1) {
      L.ravin = { z: 34, r: 5, pont: 58 }; creuse([18, 74, 40, 66, 7], [40, 66, 74, 70, 6], [74, 70, 98, 60, 7], [40, 66, 34, 48, 5], [98, 60, 92, 46, 5], [34, 48, 58, 45, 5.5], [58, 45, 92, 46, 5.5], [58, 45, 58, 70, 4], [58, 40, 58, 22, 5], [58, 22, 78, 14, 6], [58, 22, 36, 18, 5], [30, 42, 90, 42, 3.4]); L.depart = { x: 17, z: 75, a: Math.PI / 2 }; L.sortie = { x: 79, z: 13, r: 3.4, genre: 'sortie' };
      L.postes.push({ id: 'treuilG', genre: 'treuil', x: 50, z: 42.4, tenir: 9 }, { id: 'treuilD', genre: 'treuil', x: 66, z: 42.4, tenir: 9 }); boite(50, 41.5, 1.7, 0.6, 0, 'poste', { bas: 1 }); boite(66, 41.5, 1.7, 0.6, 0, 'poste', { bas: 1 }); boite(58, 48.5, 2.5, 1.1, 0, 'caisses', { bas: 1 }); poser([[98, 60], [92, 48], [34, 49], [74, 70], [58, 64], [44, 67]].map(function (p) { return [p[0] + e(-2, 2), p[1] + e(-2, 2)]; }), 2);
      semer(46, 'arbre', 0.35, 0.75, 2.6); semer(12, 'rocher', 0.6, 1.3, 3); cacher(17); L.rondes = [[40, 64], [74, 69], [96, 58], [92, 46], [58, 46], [35, 47], [58, 60]]; L.betes = [['raptor', 92, 48], ['raptor', 58, 58], ['raptor', 60, 18]].slice(0, n > 3 ? 3 : 2);
    } else if (ch === 2) {
      L.plat = true; creuse([30, 44, 82, 44, 19], [30, 30, 82, 30, 12], [12, 60, 30, 54, 5], [56, 24, 56, 5, 4]); L.depart = { x: 11, z: 61, a: Math.PI / 2 }; L.sortie = { x: 56, z: 6, r: 3.4, genre: 'sortie' };
      boite(44, 18, 20, 0.4, 0, 'cloture', { jour: 1 }); boite(68.6, 18, 21, 0.4, 0, 'cloture', { jour: 1 }); boite(56, 18, 4, 0.4, 0, 'grille', { jour: 1, grille: 1 }); boite(33.6, 14.5, 0.4, 8, 0, 'cloture', { jour: 1 }); boite(79.4, 14.5, 0.4, 8, 0, 'cloture', { jour: 1 });
      // Un bâtiment : quatre murs, une ou deux portes. L'intérieur cache des bêtes, mais il n'a pas deux issues partout.
      var maison = function (x, z, w, d, portes, genre) { L.toits = L.toits || []; L.toits.push({ x: x, z: z, w: w, d: d, genre: genre }); [['n', x, z - d / 2, w, 0], ['s', x, z + d / 2, w, 0], ['o', x - w / 2, z, d, 1], ['e', x + w / 2, z, d, 1]].forEach(function (m) { var p = portes.filter(function (q) { return q[0] === m[0]; })[0], l = m[3], t = 2.3; function pan(c, k) { boite(m[1] + (m[4] ? 0 : c), m[2] + (m[4] ? c : 0), m[4] ? 0.25 : k, m[4] ? k : 0.25, 0, 'mur'); } if (!p) return pan(0, l + 0.25); var a = p[1] - t / 2 + l / 2, b = l / 2 - p[1] - t / 2; pan(-l / 2 + a / 2, a); pan(l / 2 - b / 2, b); }); L.caches.push({ x: x, z: z, r: Math.min(w, d) / 2 - 0.4, genre: 'abri' });
        var s = genre === 'labo' ? -1 : 1; L.toits[L.toits.length - 1].s = s; boite(x - s * (w / 2 - 1.4), z - d / 2 + 0.8, 1.8, 0.8, 0, 'meuble', { bas: 1 }); boite(x + s * (w / 2 - 0.8), z - d / 2 + 0.5, 0.9, 0.45, 0, 'meuble'); }; // une table et une armoire, du côté où il n'y a pas de porte
      maison(28, 50, 9, 7, [['e', 0], ['n', -2]], 'labo'); maison(82, 50, 10, 7, [['o', 0], ['n', 2]], 'dortoir'); maison(34, 30, 7, 6, [['s', 0], ['e', 0]], 'garde'); maison(78, 29, 7, 6, [['s', 0]], 'reserve'); boite(56, 36, 4.1, 1.8, 0, 'groupe', { bas: 1 }); boite(50, 54, 5.4, 2.3, 0.4, 'camion'); boite(66, 45, 2.4, 6, -0.2, 'conteneur'); boite(44, 42, 2.4, 6, 0.3, 'conteneur');
      L.postes.push({ id: 'groupe', genre: 'depot', x: 56, z: 38.2, tenir: 5 }); poser([[28, 50], [82, 50], [34, 30], [78, 29], [66, 58], [90, 38], [45, 60]], Math.min(4, 2 + Math.ceil(n / 3))); semer(10, 'palmier', 0.24, 0.32, 5); semer(8, 'rocher', 0.6, 1.2, 4); cacher(8); L.rondes = [[24, 40], [40, 36], [56, 44], [72, 38], [88, 42], [68, 52], [40, 52]]; L.betes = [['raptor', 72, 38], ['raptor', 40, 36]].slice(0, n > 2 ? 2 : 1); L.rex = [72, 24];
    } else if (ch === 3) {
      L.net = true; L.grotte = true; creuse([14, 70, 34, 66, 5], [34, 66, 40, 50, 4.4], [40, 50, 56, 42, 5], [56, 42, 56, 40, 14], [56, 28, 74, 16, 4.6], [74, 16, 96, 18, 5], [34, 66, 62, 70, 4], [62, 70, 74, 54, 4], [74, 54, 64, 44, 4.4], [44, 34, 30, 28, 4], [30, 28, 26, 44, 3.6], [26, 44, 38, 54, 3.6]); L.depart = { x: 13, z: 70, a: Math.PI / 2 }; L.sortie = { x: 97, z: 18, r: 3.4, genre: 'sortie' };
      L.objets.push({ x: 56, z: 38, tenir: 2.5 }); L.nid = { x: 56, z: 38, r: 2.6 }; var nb = Math.min(5, 2 + Math.ceil(n / 2)), a0 = R() * 6.28; for (var i = 0; i < nb; i++) { var a = a0 + i / nb * 6.283 + e(-0.2, 0.2), r = e(5.4, 8.8); L.betes.push(['raptor', 56 + Math.sin(a) * r, 41 + Math.cos(a) * r * 0.92, 'dort']); }
      semer(26, 'colonne', 0.4, 0.95, 3); semer(12, 'rocher', 0.5, 1.1, 3); cacher(9, 'niche'); L.ronds = L.ronds.filter(function (o) { return L.betes.every(function (b) { return Math.hypot(b[1] - o.x, b[2] - o.z) > o.r + 2.4; }); }); L.rondes = [[40, 50], [34, 64], [62, 69], [74, 54], [56, 46], [30, 30], [74, 17]];
    } else {
      L.crete = true; creuse([56, 42, 56, 42, 22], [14, 72, 36, 58, 5], [36, 58, 46, 52, 6], [78, 42, 98, 34, 7], [56, 24, 50, 10, 5], [50, 10, 74, 10, 4.5], [74, 10, 80, 28, 5], [70, 58, 88, 70, 5], [88, 70, 96, 40, 4.5]); L.depart = { x: 13, z: 73, a: Math.PI * 0.7 }; L.sortie = { x: 96, z: 35, r: 4.2, genre: 'sortie' };
      boite(54, 38, 2.4, 2.4, 0, 'pylone', { jour: 1 }); boite(48, 43, 4.6, 3.2, 0.2, 'cabane'); boite(66, 34, 7, 0.6, 0.5, 'muret', { bas: 1 }); boite(62, 52, 6, 0.6, -0.4, 'muret', { bas: 1 }); L.postes.push({ id: 'radio', genre: 'depot', x: 51.8, z: 41.6, tenir: 2 }); boite(51.8, 41.6, 1.2, 0.7, 0.2, 'poste', { bas: 1 }); L.objets.push({ x: 16, z: 71 }); semer(16, 'arbre', 0.3, 0.6, 4); semer(13, 'rocher', 0.7, 1.7, 4); cacher(12); L.rondes = [[40, 34], [50, 14], [74, 12], [72, 50], [86, 66], [40, 50], [92, 42]]; L.betes = [['raptor', 74, 12], ['raptor', 88, 66], ['raptor', 50, 12]].slice(0, n > 3 ? 3 : 2); L.rex = [80, 26];
    }
    // Qui vit là en plus : les deux terreurs et les paisibles. Et ce qu'on peut trouver au fond d'une cachette : de quoi se soigner, rarement une balle.
    var F = [[['para', 2], ['galli', 4], ['galli', 4]], [['carno', 3], ['galli', 1], ['galli', 1]], [['faucheur', 4], ['para', 0]], [], [['carno', 3], ['galli', 0], ['galli', 0]]][ch]; if (ch !== 3 && ch) L.betes = L.betes.slice(0, Math.max(ch === 2 ? 0 : 1, L.betes.length - 1)); F.forEach(function (f, i) { var r = L.rondes[f[1]]; L.betes.push([f[0], r[0] + (i % 2 ? 1.6 : 0), r[1] + (i % 2 ? 1.2 : 0)]); });
    L.butin = []; var trous = L.caches.filter(function (c) { return Math.hypot(c.x - L.depart.x, c.z - L.depart.z) > 14; }); function cacherButin(g) { if (trous.length) { var c = trous.splice(R() * trous.length | 0, 1)[0]; L.butin.push({ x: c.x, z: c.z, g: g }); } } cacherButin('soin'); if (n > 3) cacherButin('soin'); for (var t = Math.ceil(n / 2); t > 0; t--) if (R() < 0.5) cacherButin('balle');
    ranger(L); return L;
  }

  // ---------- la carte des pas possibles ----------
  // Une case par mètre. marge : le rayon du corps ; le T-Rex ne passe pas entre deux arbres serrés, et c'est par là qu'on lui échappe.
  function carte(L, marge) { var G = new Uint8Array(L.w * L.d), x, z, k, l; for (z = 0; z < L.d; z++) for (x = 0; x < L.w; x++) { var a = x + 0.5, b = z + 0.5; if (bord(L, a, b) > -marge) continue; l = pres(L, a, b); for (k = 0; k < l.length; k++) { var o = l[k]; if (o.w === undefined ? Math.hypot(a - o.x, b - o.z) < o.r + marge : mur(L, o) && dansMur(o, a, b, marge)) break; } if (k === l.length) G[x + z * L.w] = 1; } return G; }
  function relie(L) {
    L.ouvert = true; var G = carte(L, 0.45); L.ouvert = false; var vu = new Uint8Array(G.length), q = [(L.depart.x | 0) + (L.depart.z | 0) * L.w], i, c; vu[q[0]] = 1; while (q.length) { c = q.pop(); for (i = 0; i < 4; i++) { var v = c + [1, -1, L.w, -L.w][i]; if (v >= 0 && v < G.length && G[v] && !vu[v]) { vu[v] = 1; q.push(v); } } }
    function ok(x, z) { for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) if (vu[(x | 0) + a + ((z | 0) + b) * L.w]) return true; return false; }
    function clos(x, z) { for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var c = (x | 0) + a + ((z | 0) + b) * L.w; if (G[c] && !vu[c]) return true; } return false; } // une poche d'où l'on ne sortirait pas
    return L.objets.every(function (o) { return ok(o.x, o.z); }) && L.postes.every(function (o) { return ok(o.x, o.z); }) && ok(L.sortie.x, L.sortie.z) && L.rondes.every(function (o) { return ok(o[0], o[1]); }) && L.caches.every(function (o) { return ok(o.x, o.z) && !clos(o.x, o.z); }) && L.betes.every(function (o) { return ok(o[1], o[2]); });
  }

  // La caméra de la télé, derrière le joueur suivi. Elle garde un côté tant qu'on y voit, tourne lentement, et quand le joueur est caché ou qu'elle n'a plus de place, elle passe d'un coup de l'autre côté, comme au cinéma.
  var COTES = [0.45, -0.45, 1.05, -1.05, 1.75, -1.75, 2.5, -2.5];
  function tourne(x) { return Math.atan2(Math.sin(x), Math.cos(x)); }
  function recul(L, a, t) { var k, l, i, s = Math.sin(t), c = Math.cos(t); for (k = 1; k <= 5.8; k += 0.4) { var x = a.x - s * k, z = a.z - c * k; if (bord(L, x, z) > -0.3 || !voit(L, a.x, a.z, x, z)) break; for (l = pres(L, x, z), i = 0; i < l.length; i++) if (k > 1.6 && !l[i].jour && (l[i].w === undefined ? Math.hypot(x - l[i].x, z - l[i].z) < l[i].r + 0.7 : dansMur(l[i], x, z, 0.8))) return k - 0.5; } return k - 0.5; } // jusqu'où elle peut reculer de ce côté sans se coller à un mur
  // Un gros corps ou un tronc entre la caméra et le joueur : gros = [{ x, z, a, r }]. La bête est longue, on la compte en cinq cercles, de la queue au museau. Rend jusqu'où la caméra peut reculer, au plus d, sans rien mettre devant lui.
  function libre(L, gros, a, t, d) {
    var s = Math.sin(t), c = Math.cos(t), m = d; function rond(x, z, r) { var dx = a.x - x, dz = a.z - z, u = dx * s + dz * c, v = Math.abs(dx * c - dz * s); if (u > 0.3 && v < r) m = Math.min(m, u - Math.sqrt(r * r - v * v) - 0.25); }
    (gros || []).forEach(function (g) { for (var q = -2; q <= 2; q++) rond(g.x + Math.sin(g.a) * g.r * q * 1.2, g.z + Math.cos(g.a) * g.r * q * 1.2, g.r); }); pres(L, a.x - s * d / 2, a.z - c * d / 2).concat(pres(L, a.x - s * d, a.z - c * d)).forEach(function (o) { if (o.w === undefined && !o.bas) rond(o.x, o.z, o.r + 0.1); }); return m;
  }
  function masque(L, gros, a, x, z) { var d = Math.hypot(x - a.x, z - a.z); return libre(L, gros, a, Math.atan2(a.x - x, a.z - z), d) < d; }
  // Coincée partout (la carlingue, un boyau de la grotte), la caméra prend les yeux du joueur (tv.oeil), au lieu de se coller à son dos.
  function cadrer(L, tv, a, t, dt, gros) {
    var neuf = !tv, ici, m, bon, u, s, c, d; if (neuf) tv = { x: a.x, z: a.z, a: a.a, d: 4, t: 0.45, c: 0.45, vuA: -9, coupeA: t, mal: 0, coupes: 0, oeil: false };
    var apres = (gros || []).map(function (g) { return { x: g.x + Math.sin(g.a) * (g.v || 0) * 0.8, z: g.z + Math.cos(g.a) * (g.v || 0) * 0.8, a: g.a, r: g.r }; }); // où sera la bête dans un instant
    function place(q) { var e = recul(L, a, tv.a + q); var l = Math.min(libre(L, gros, a, tv.a + q, e), libre(L, apres, a, tv.a + q, e) + 0.8); return l < 1.7 ? l - 2 : l; }
    tv.a += borne(tourne(a.a - tv.a) * 0.9, -0.9, 0.9) * dt;
    if (neuf || t - tv.vuA > 0.25) {
      tv.vuA = t; ici = place(tv.t); var cache = !neuf && !tv.oeil && !voit(L, tv.cx, tv.cz, a.x, a.z); var devant = !neuf && !tv.oeil && masque(L, gros, a, tv.cx, tv.cz) && !masque(L, null, a, tv.cx, tv.cz); tv.mal = cache || devant || ici < 2 ? tv.mal + (devant ? 2 : 1) : 0;
      if (neuf || t - tv.coupeA > (devant && !tv.bete ? 1.5 : 3) && (tv.mal > 2 || tv.oeil)) {
        var large = 0; bon = tv.c; m = neuf || tv.oeil ? -9 : ici + 0.8; COTES.forEach(function (q) { var p = place(q), e = p - Math.abs(q) * 0.35; large = Math.max(large, p); if (e > m) { m = e; bon = q; } });
        var oeil = large < (tv.oeil ? 2.9 : 2.1) && !a.bas; if (oeil !== tv.oeil || !oeil && bon !== tv.c || neuf) { tv.bete = devant; tv.oeil = oeil; tv.c = tv.t = bon; d = recul(L, a, tv.a + bon); tv.d = Math.max(1.7, libre(L, gros, a, tv.a + bon, d)); tv.x = a.x; tv.z = a.z; tv.coupeA = t; tv.mal = 0; tv.coupes++; }
      }
    }
    if (tv.oeil) { tv.x = a.x; tv.z = a.z; tv.d = 1.7; s = Math.sin(tv.a); c = Math.cos(tv.a); tv.cx = a.x + s * 0.3; tv.cz = a.z + c * 0.3; tv.vx = a.x + s * 6; tv.vz = a.z + c * 6; return tv; }
    d = recul(L, a, tv.a + tv.t); m = libre(L, gros, a, tv.a + tv.t, d); d = Math.max(1.7, m < 1.7 ? d : m); s = Math.sin(tv.a + tv.t); c = Math.cos(tv.a + tv.t); tv.d += (d - tv.d) * Math.min(1, dt * (d < tv.d ? 6 : 1)); u = Math.min(1, dt * 3.2); tv.x += (a.x - tv.x) * u; tv.z += (a.z - tv.z) * u; tv.cx = tv.x - s * tv.d; tv.cz = tv.z - c * tv.d; var k = Math.min(2.2, tv.d * 0.5) * Math.max(0, Math.cos(tv.t)); tv.vx = tv.x + Math.sin(tv.a) * k; tv.vz = tv.z + Math.cos(tv.a) * k; return tv; // elle regarde un peu devant lui, et droit sur lui quand elle est en face
  }

  return { CHAPITRES: CHAPITRES, VERSIONS: VERSIONS, MARCHE: MARCHE, COURSE: COURSE, BAS: BAS, CORPS: CORPS, PORTEE: PORTEE, BRUITS: BRUITS, creer: creer, bord: bord, pousser: pousser, pas: pas, vitesse: vitesse, voit: voit, cacheDe: cacheDe, portee: portee, sol: sol, pied: pied, carte: carte, pres: pres, surPont: surPont, graine: graine, borne: borne, dansMur: dansMur, cadrer: cadrer, masque: masque };
})();
if (typeof globalThis !== 'undefined') globalThis.DinosIle = DinosIle;
