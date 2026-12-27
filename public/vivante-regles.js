// La Table vivante. Ce que le PC, la télé et les téléphones partagent : les lieux, les côtés des téléphones, le grand décor commun, et le chemin de la bestiole.
// Tout se mesure en pixels CSS : sur un téléphone, un pixel vaut à peu près 0,16 mm, quel que soit le modèle. Une page est donc une fenêtre à la bonne taille sur le grand décor.
var VivanteRegles = (function () {
  // Les côtés d'un téléphone, en quarts de tour à partir de la droite. Le haut n'est jamais une porte : c'est par là que deux iPhone s'échangent leurs fiches (NameDrop, AirDrop).
  var D = 0, B = 1, G = 2, H = 3, NOMS = ['droite', 'bas', 'gauche', 'haut'];
  // ESPACE : le vide entre deux pages, environ trois doigts. BORD : ce que le navigateur et la coque ajoutent autour de la page. HAUTS : jamais deux hauts plus près que ça, environ 12 cm.
  var ESPACE = 200, BORD = 60, BARRE = 60, HAUTS = 750, PORTE = 34;
  // La place que prend le jeu, de part et d'autre du premier téléphone, en pixels : 60 cm, 110 cm, 3 m.
  var TABLES = { petite: 1900, grande: 3450, sol: 9400 };
  // Une marche sur un téléphone va de 0 à PAS ; le reste du compte, c'est le saut vers le suivant.
  var PAS = 0.9;
  // couleur et signe d'un pont : les deux portes à réunir ont toujours les mêmes, et le signe suffit à qui voit mal les couleurs.
  var LIENS = [['#ffc531', '★'], ['#35c9ff', '●'], ['#ff6fae', '♥'], ['#5fe07a', '▲']];
  // pas : ce que ce lieu change au temps qu'elle met, pour que chaque règle ajoutée pèse le même poids (mesuré). regle : pour tout le monde, avant de partir. court : au même moment, sur le téléphone. Les drapeaux allument les règles dans lib/vivante-monde.js.
  var LIEUX = {
    nappe: { nom: 'La nappe du dimanche', icone: '🍒', teinte: '#e8483f', regle: 'Elle trotte vers sa maison. À chaque nom appelé, apportez ce téléphone, et tendez un pont avant qu’elle arrive au bord.', court: 'Rien de plus. On apprend à construire vite.' },
    jardin: { nom: 'Le jardin du hibou', icone: '🦉', teinte: '#3f9b46', pas: 0.95, hibou: 2, regle: 'Un hibou rôde. Quand il plonge, couvrez-la de la main : sinon, elle file de peur sur deux téléphones.', court: 'Le hibou plonge ? Une main sur elle, vite.' },
    mare: { nom: 'La mare aux petits', icone: '🐣', teinte: '#2f8fb8', pas: 1.02, famille: 1, regle: 'Ses trois petits trottent derrière elle. Ne soulevez jamais un téléphone avant que le dernier soit passé.', court: 'Attends le dernier petit avant de soulever.' },
    toit: { nom: 'Les toits sous le vent', icone: '🌬️', teinte: '#c8643a', vent: 2, regle: 'Le vent arrache des ponts déjà tendus. Gardez un œil derrière vous, et retendez-les.', court: 'Un pont s’envole ? Un doigt sur chaque porte, encore.' },
    banquise: { nom: 'La banquise', icone: '🧊', teinte: '#4aa8d8', pas: 1.02, sol: 1, regle: 'Sur la glace, elle file. Dans la neige, elle peine. Regardez ce qui vient pour savoir s’il faut courir.', court: 'Glace : elle file. Neige : elle peine.' },
    nuit: { nom: 'Le grenier, la nuit', icone: '🕯️', teinte: '#6a55c8', pas: 1.06, leurre: 1, regle: 'Dans le noir, chaque téléphone appelé montre une porte de trop. Seules deux portes de la même couleur font un pont.', court: 'Deux portes allumées : une seule a la bonne couleur.' },
    volcan: { nom: 'Le volcan', icone: '🌋', teinte: '#e0502a', pas: 0.93, hibou: 1, vent: 2, cendre: 1, regle: 'Sa maison est de l’autre côté. Des ponts brûlent, il pleut des cendres : couvrez-la, retendez, et courez.', court: 'Cendres : couvre-la. Pont brûlé : retendez-le.' },
  };
  var MILIEUX = ['jardin', 'mare', 'toit', 'banquise', 'nuit'], DUREES = { court: 3, normal: 5, long: 7 };
  var BETES = [{ nom: 'Myrtille', poil: '#7a5cff', clair: '#a48dff', fonce: '#4a34b8', patte: '#ffb52e' }, { nom: 'Abricot', poil: '#ff8a2e', clair: '#ffb56b', fonce: '#c85a10', patte: '#7a3cff' }];

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function doux(u) { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }
  // Un hasard qu'on peut rejouer.
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // On apprend sur la nappe, on finit au volcan. Entre les deux, des lieux tirés au sort, jamais deux fois le même.
  function programme(duree, hasard) {
    var n = DUREES[duree] || 5, l = MILIEUX.slice(), r = ['nappe']; while (r.length < n - 1) r.push(l.splice(Math.floor(hasard() * l.length), 1)[0]); return r.concat('volcan');
  }

  // ---------- les téléphones dans le grand décor ----------
  // Un téléphone posé : { x, y } son milieu, r ses quarts de tour vers la droite, w et h la taille de sa page.
  function tourner(x, y, r) { return r === 1 ? [-y, x] : r === 2 ? [-x, -y] : r === 3 ? [y, -x] : [x, y]; }
  function monde(t, x, y) { var p = tourner(x, y, t.r); return [t.x + p[0], t.y + p[1]]; }
  function local(t, x, y) { return tourner(x - t.x, y - t.y, (4 - t.r) % 4); }
  // Le milieu d'un bord, en dedans de retrait pixels, vu depuis le milieu du téléphone.
  function bord(t, cote, retrait) { var a = t.w / 2 - (retrait || 0), b = t.h / 2 - (retrait || 0); return cote === D ? [a, 0] : cote === G ? [-a, 0] : cote === B ? [0, b] : [0, -b]; }
  function porte(t, cote, retrait) { var p = bord(t, cote, retrait); return monde(t, p[0], p[1]); }
  // Le haut du téléphone, là où sont les antennes.
  function haut(t) { return monde(t, 0, -t.h / 2 - BARRE); }
  // Le téléphone suivant, collé porte contre porte : son bord d'entrée fait face au bord de sortie du précédent.
  function coller(a, sortie, w, h, entree) {
    var r = (sortie + a.r + 2 - entree + 8) % 4, p = porte(a, sortie), q = tourner(sortie === D ? 1 : sortie === G ? -1 : 0, sortie === B ? 1 : 0, a.r), n = { x: 0, y: 0, r: r, w: w, h: h }, b = bord(n, entree), c = tourner(b[0], b[1], r);
    n.x = p[0] + q[0] * ESPACE - c[0]; n.y = p[1] + q[1] * ESPACE - c[1]; return n;
  }
  // Gauche contre droite mettrait deux téléphones côte à côte, les hauts à dix centimètres : interdit. Toutes les autres paires les éloignent d'au moins vingt.
  function permis(sortie, entree) { return sortie !== H && entree !== H && !(sortie !== B && entree !== B && sortie !== entree); }
  function boite(t) { var c = t.r % 2, a = (c ? t.h : t.w) / 2 + BORD, b = (c ? t.w : t.h) / 2 + BORD; return [t.x - a, t.y - b, t.x + a, t.y + b]; }
  function dessus(a, b) { a = boite(a); b = boite(b); var x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return x > 0 && y > 0 ? x * y : 0; }
  // Ce qui gêne un téléphone à cet endroit : 0 quand tout va bien.
  function gene(t, autres, table) {
    var g = 0, i, b = boite(t), lim = TABLES[table] || TABLES.grande, p = haut(t), q, d; for (i = 0; i < 4; i++) g += Math.max(0, Math.abs(b[i]) - lim) * 1.5;
    for (i = 0; i < autres.length; i++) { d = dessus(t, autres[i]); if (d) g += 4000 + d / 100; q = haut(autres[i]); d = Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])); if (d < HAUTS) g += 6000 + (HAUTS - d) * 4; } return g;
  }
  function sorties(entree) { return [D, B, G].filter(function (c) { return c !== entree; }); }
  // La meilleure suite possible après a, en regardant loin téléphones plus loin : 0 quand on trouvera toujours une bonne place.
  function suites(a, w, h, autres, table, loin) {
    var tous = autres.concat(a), mieux = 1e9; if (tous.length > 4) tous = tous.slice(-4);
    sorties(a.e).forEach(function (s) { [D, B, G].forEach(function (e) {
      if (!mieux || !permis(s, e)) return; var t = coller(a, s, w, h, e), g = gene(t, tous, table); t.e = e; if (g < mieux && loin > 1) g += suites(t, w, h, tous, table, loin - 1); if (g < mieux) mieux = g;
    }); }); return mieux;
  }
  // Où poser le prochain téléphone. a : le dernier posé, avec son entrée e. autres : ceux qui sont encore sur la table. On garde une place où l'on pourra encore continuer après, et on revient vers le milieu.
  // Trois téléphones à la fois : mesuré sur des milliers de chaînes, aucun ne se chevauche ni ne sort de la table. À quatre, un sur sept en sortait.
  function placer(a, w, h, autres, table, hasard, eviter) {
    var l = [], tous = autres.concat(a);
    sorties(a.e).forEach(function (s) { [D, B, G].forEach(function (e) {
      if (!permis(s, e) || eviter && eviter[0] === s && eviter[1] === e) return; var t = coller(a, s, w, h, e), g = gene(t, tous, table); t.e = e;
      l.push({ s: s, e: e, t: t, g: g, k: (g < 4000 ? g + suites(t, w, h, tous, table, 2) * 0.6 : g * 2) + Math.max(0, Math.max(Math.abs(t.x), Math.abs(t.y)) - (TABLES[table] || TABLES.grande) * 0.3) * 0.8 });
    }); });
    var mini = Math.min.apply(null, l.map(function (x) { return x.k; })), bons = l.filter(function (x) { return x.k <= mini + 1; }), c = bons[Math.floor(hasard() * bons.length)];
    return { s: c.s, e: c.e, x: c.t.x, y: c.t.y, r: c.t.r, w: w, h: h, gene: c.g };
  }

  // ---------- le chemin de la bestiole ----------
  // Sur un téléphone, u va de 0 à 1 : de la porte d'entrée au milieu, puis du milieu à la porte de sortie. n : le téléphone, avec e, s (null si on ne sait pas encore) et g, sa graine. Rend un point du grand décor.
  function hermite(p, a, q, b, u) { var v = u * u, w = v * u, k = 2 * w - 3 * v + 1, l = w - 2 * v + u, m = -2 * w + 3 * v, n = w - v; return [k * p[0] + l * a[0] + m * q[0] + n * b[0], k * p[1] + l * a[1] + m * q[1] + n * b[1]]; }
  function milieu(n) { if (n.fin) return [0, 0]; var f = suite(n.g || 7); f(); return [(f() - 0.5) * n.w * 0.26, (f() - 0.5) * n.h * 0.2]; }
  function sur(n, u) {
    var c = milieu(n), e = n.e === null || n.e === undefined ? [c[0], c[1]] : bord(n, n.e, PORTE), d = [c[0] - e[0], c[1] - e[1]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]) || 1, f = suite((n.g || 7) + 5), v = f() < 0.5 ? 1 : -1, t = l < 2 ? [0, 0] : [d[0] / l * 150 - d[1] / l * 110 * v, d[1] / l * 150 + d[0] / l * 110 * v], p, s, k = Math.sin(u * 22) * 7;
    if (u <= 0.5) { p = l < 2 ? c : hermite(e, [d[0] * 0.9, d[1] * 0.9], c, t, u * 2); }
    else { if (n.s === null || n.s === undefined || n.fin) return monde(n, c[0], c[1]); s = bord(n, n.s, PORTE); p = hermite(c, t, s, [(s[0] - c[0]) * 0.9, (s[1] - c[1]) * 0.9], u * 2 - 1); }
    k *= Math.sin(Math.PI * borne(u, 0, 1)); return monde(n, p[0] + k, p[1] - k * 0.6);
  }
  // Où elle est quand son compte vaut p : la partie entière dit le téléphone, le reste la marche puis le saut. trouver(k) rend le téléphone numéro k, ou rien. Rend { x, y, a, z } : l'endroit, où elle regarde, sa hauteur en l'air.
  function point(trouver, p) {
    var k = Math.floor(p + 1e-9), f = borne(p - k, 0, 1), n = trouver(k), m = trouver(k + 1), a, b, u; if (!n) return null;
    if (f <= PAS || !m || n.s === null) { u = borne(f / PAS, 0, 1); a = sur(n, u); b = sur(n, borne(u + 0.02, 0, 1)); if (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) < 0.4) { b = a; a = sur(n, Math.max(0, u - 0.02)); return { x: b[0], y: b[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), z: 0 }; } return { x: a[0], y: a[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), z: 0 }; }
    u = (f - PAS) / (1 - PAS); a = sur(n, 1); b = sur(m, 0); return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, a: Math.atan2(b[1] - a[1], b[0] - a[0]), z: 4 * u * (1 - u) };
  }
  return { D: D, B: B, G: G, H: H, NOMS: NOMS, ESPACE: ESPACE, HAUTS: HAUTS, PAS: PAS, TABLES: TABLES, LIENS: LIENS, LIEUX: LIEUX, DUREES: DUREES, BETES: BETES, borne: borne, doux: doux, suite: suite, programme: programme, monde: monde, local: local, bord: bord, porte: porte, haut: haut, coller: coller, permis: permis, boite: boite, dessus: dessus, gene: gene, sorties: sorties, placer: placer, sur: sur, milieu: milieu, point: point };
})();
if (typeof globalThis !== 'undefined') globalThis.VivanteRegles = VivanteRegles;
