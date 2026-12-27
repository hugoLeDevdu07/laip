// Rayon Baston : ce que le PC et les écrans partagent. Un magasin sort d'une graine : les mêmes rayons et les mêmes pièges,
// au même endroit et au même moment pour tout le monde. Rien n'est tiré au sort pour un joueur en particulier.
// s : le chemin fait, en mètres. x : de -LARGE, à gauche, à LARGE, à droite. T : les secondes depuis le départ d'une épreuve.
var BastonPiste = (function () {
  var LARGE = 4.6, LIRE = 2.9, BARRE = 9, LONGUEURS = [44, 42, 42, 54];
  function suite(g) { g = Math.floor(Math.abs(g)) % 2147483647 || 1; return function () { g = g * 16807 % 2147483647; return (g - 1) / 2147483646; }; }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function doux(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }
  function melange(l, r) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), t = l[i]; l[i] = l[k]; l[k] = t; } return l; }

  // Cinq coins du magasin, une loi chacun. `pieges` : ce que l'on rencontre entre deux épreuves.
  var LIEUX = [
    { cle: 'marche', nom: 'Le marché', regle: 'Des mamies partout. Crie PARDON, elles s’écartent.', pieges: ['mamie', 'pile', 'mamie'] },
    { cle: 'froid', nom: 'Les surgelés', regle: 'Le sol est gelé : ça glisse. Penche plus tôt.', pieges: ['flaque', 'pile', 'flaque'], glace: 1 },
    { cle: 'jouets', nom: 'Les jouets', regle: 'De gros ballons rebondissent d’un mur à l’autre. Ils t’envoient valser.', pieges: ['ballon', 'pile', 'ballon'] },
    { cle: 'brico', nom: 'Le bricolage', regle: 'Tapis vert, tu files. Tapis rouge, tu recules.', pieges: ['tapis', 'pile', 'tapis'] },
    { cle: 'fete', nom: 'Le rayon fête', regle: 'Tout est permis, et ta voix revient deux fois plus vite.', pieges: ['mamie', 'ballon', 'pile', 'flaque'], voix: 2 },
  ];

  // Neuf épreuves, neuf gestes, neuf articles sur la liste de courses. `groupe` : une course en prend une de chaque.
  // Z : la longueur de l'allée. max : au-delà, tout le monde est poussé vers la sortie.
  var EPREUVES = {
    guirlande: { groupe: 'corps', Z: 16, max: 13, ordre: 'TOURNE', nom: 'Les guirlandes', article: 'une guirlande', dit: 'Rayon guirlandes. Tournez sur vous-mêmes.' },
    baguettes: { groupe: 'corps', Z: 13, max: 13, ordre: 'TAPE TES VOISINS', nom: 'La boulangerie', article: 'des baguettes', dit: 'Rayon boulangerie. Bataille de baguettes, à gauche et à droite.' },
    serpillere: { groupe: 'corps', Z: 16, max: 13, ordre: 'SAUTE', nom: 'Sol mouillé', article: 'une éponge', dit: 'Attention, sol mouillé. Sautez par-dessus le balai.' },
    champagne: { groupe: 'souffle', Z: 17, max: 12, ordre: 'SECOUE', nom: 'La cave', article: 'du champagne', dit: 'Rayon cave. Secouez la bouteille, puis retournez-la au signal.' },
    ballon: { groupe: 'souffle', Z: 18, max: 15, ordre: 'SOUFFLE', nom: 'Les ballons', article: 'des ballons', dit: 'Rayon ballons. Soufflez, puis lâchez avant que ça éclate.' },
    vitrine: { groupe: 'souffle', Z: 18, max: 14, ordre: 'CRIE AIGU', nom: 'La vaisselle', article: 'des flûtes', dit: 'Rayon vaisselle. Un cri très aigu, et la vitre casse.' },
    vigile: { groupe: 'main', Z: 14, max: 14, ordre: 'CACHE-TOI', nom: 'Les chocolats', article: 'des chocolats', dit: 'Rayon chocolats. Quand le vigile regarde, cachez votre téléphone sous votre pull.' },
    scan: { groupe: 'main', Z: 17, max: 13.5, ordre: 'SCANNE LES AUTRES', nom: 'Les promotions', article: 'une promo', dit: 'Promotion. Scannez le code-barres des autres.' },
    bulles: { groupe: 'main', Z: 16, max: 13, ordre: 'ÉCLATE', nom: 'Les paquets cadeaux', article: 'un paquet cadeau', dit: 'Rayon emballage. Éclatez le papier bulle, avec tous vos doigts.' },
  };
  // Le papier bulle, avec le nez : entre ces deux moments, une seule grosse bulle à la fois.
  var NEZ = [4.2, 8.4];

  // Quel coin et quelles épreuves pour chaque course. Une partie de trois courses montre les neuf épreuves, une fois chacune.
  // sans : les épreuves impossibles à cette table (scanner demande une télé ou un autre téléphone).
  function programme(graine, courses, sans) {
    var r = suite(graine), G = { corps: [], souffle: [], main: [] }, tas = {}, lieux, l = [], i; sans = sans || [];
    Object.keys(EPREUVES).forEach(function (q) { if (sans.indexOf(q) < 0) G[EPREUVES[q].groupe].push(q); });
    Object.keys(G).forEach(function (k) { tas[k] = []; });
    function piocher(k) { if (!tas[k].length) tas[k] = melange(G[k], r); return tas[k].shift(); }
    lieux = courses > 1 ? melange([0, 1, 2, 3], r).slice(0, courses - 1).concat(4) : [Math.floor(r() * 5)];
    for (i = 0; i < courses; i++) {
      var m = piocher('main'); if (i === 0 && m === 'scan' && G.main.length > 1) { tas.main.push(m); m = tas.main.shift(); } // le scanner demande un peu d'habitude : jamais dans la première course
      var c = piocher('corps'), s = piocher('souffle'); l.push({ lieu: lieux[i], epreuves: i === 0 ? [c].concat(melange([m, s], r)) : melange([c, s, m], r) });
    }
    return l;
  }

  // ---------- le parcours ----------
  // rouler, épreuve, rouler, épreuve, rouler, épreuve, sprint jusqu'aux caisses.
  function parcours(graine, lieu, epreuves) {
    var r = suite(graine + 7), L = LIEUX[lieu], segs = [], d = 0, i, n = 0, menu = [];
    function piege() { if (!menu.length) menu = melange(L.pieges, r); return menu.shift(); }
    function poser(S, q, o) { o.q = q; o.i = n++; S.O.push(o); }
    for (i = 0; i < 4; i++) {
      var long = LONGUEURS[i], S = { type: 'rouler', d: d, f: d + long, O: [], sprint: i === 3 }, s = d + 9 + r() * 1.5, rang = 0, promo = i % 2; segs.push(S);
      while (s < S.f - (S.sprint ? 17 : 6.5)) { // devant les caisses, la place reste libre pour la bagarre
        if (rang % 2 === promo) { var a = -3.3 + r() * 1.6, b = 0.7 + r() * 2.6; if (r() < 0.5) { var c = -a; a = -b; b = c; } poser(S, 'promo', { s: s, x: a, r: 1.05 }); poser(S, 'promo', { s: s, x: b, r: 1.05 }); s += 5.5 + r(); }
        else {
          var q = piege(); if (q === 'tapis' && s > S.f - (S.sprint ? 25 : 15)) q = 'pile';
          if (q === 'pile') { var t = -2.6 + r() * 5.2; [-4.9, -2.7, 2.7, 4.9].forEach(function (x) { if (Math.abs(t + x) <= 4.1) poser(S, 'pile', { s: s + (r() - 0.5) * 0.8, x: t + x, r: 0.75 }); }); }
          if (q === 'mamie') { poser(S, 'mamie', { s: s, x: -2.3 + r() * 0.6, a: 1.5, w: 0.85 + r() * 0.25, f: r() * 6.28, r: 0.55 }); poser(S, 'mamie', { s: s + 1.6, x: 1.9 + r() * 0.7, a: 1.5, w: 0.85 + r() * 0.25, f: r() * 6.28, r: 0.55 }); }
          if (q === 'flaque') { t = -3 + r() * 2; poser(S, 'flaque', { s: s, x: t, r: 1.3 }); poser(S, 'flaque', { s: s + 1.2, x: t + 3.9 + r(), r: 1.3 }); }
          if (q === 'ballon') poser(S, 'ballon', { s: s, a: LARGE - 1, w: 0.42 + r() * 0.08, f: r(), r: 1.05 });
          if (q === 'tapis') { poser(S, 'tapis', { s: s - 1, f: s + 8, voies: melange([2.6, -2.2, 0], r) }); s += 6; }
          s += 8.4 + r() * 1.2;
        }
        rang++;
      }
      d = S.f; if (S.sprint) { S.caisses = melange([0, 1, 2, 3, 4], r); break; }
      var E = { type: 'epreuve', q: epreuves[i], d: d, f: d + EPREUVES[epreuves[i]].Z, n: i, O: [] }; segs.push(E); d = E.f; plan(E, r);
    }
    return { segs: segs, fin: d, lieu: lieu, nb: n };
  }
  // Ce que chaque épreuve a décidé d'avance.
  function plan(E, r) {
    var i, t;
    if (E.q === 'guirlande') E.sens = r() < 0.5 ? 1 : -1;
    if (E.q === 'champagne') E.signal = 5 + r() * 1.8;
    if (E.q === 'vigile') { E.yeux = []; t = 2 + r() * 0.6; for (i = 0; i < 7; i++) { var w = 1.4 + r() * 0.6; E.yeux.push([t, t + 1, t + 1 + w]); t += 1 + w + 1.5 + r() * 0.9; } }
    if (E.q === 'serpillere') { E.passes = []; t = 1.1; for (i = 0; i < 9; i++) { E.passes.push(t); t += Math.max(1.35, 2.05 - i * 0.14) + r() * 0.12; } }
    if (E.q === 'vitrine') E.vitres = [E.d + 3.6, E.d + 8.8, E.d + 14];
    if (E.q === 'scan') E.graine = Math.floor(r() * 1e6);
  }

  // ---------- ce qui bouge, à l'instant t ----------
  function mamie(o, t) { return o.x + o.a * Math.sin(o.w * t + o.f); }
  function gonfle(air) { return 0.42 * (0.35 + 0.65 * air); } // le ballon que l'on gonfle : sa part gagnée par seconde, selon la force du souffle
  function ballon(o, t) { var u = (o.f + t * o.w) % 1; return o.a * (4 * Math.abs(u - 0.5) - 1); }
  function voie(o, x) { return o.voies[x < -LARGE / 3 ? 0 : x > LARGE / 3 ? 2 : 1]; }
  // Le balai part du fond de l'allée et revient vers les joueurs : où il est, et quand il passe à la hauteur s.
  function balai(E, i, T) { return E.f + 2.5 - (T - E.passes[i]) * BARRE; }
  // « SAUTE ! » se dit PREVIENT secondes avant le balai : il faut l'entendre (0,3 s), plier les jambes et pousser (0,3 s), et traverser deux fois le Wi-Fi.
  var PREVIENT = 0.75;
  function passage(E, i, s) { return E.passes[i] + (E.f + 2.5 - s) / BARRE; }
  // Le vigile : 0 il a le dos tourné, 1 il se retourne, 2 il regarde.
  function regard(E, T) { for (var i = 0; i < E.yeux.length; i++) { var y = E.yeux[i]; if (T < y[0]) return 0; if (T < y[1]) return 1; if (T < y[2]) return 2; } return 0; }
  // Les articles à scanner sur la télé : trois à la fois, renouvelés toutes les 3,4 s. Numéros 12 à 31.
  function articles(E, T) { var k = Math.floor(Math.max(0, T) / 3.4), r = suite(E.graine + k * 31 + 1), l = []; r(); while (l.length < 3) { var a = 12 + Math.floor(r() * 20); if (l.indexOf(a) < 0) l.push(a); } return l; }
  // Les cinq caisses. Une seule est ouverte, deux à partir de cinq joueurs, et ce ne sont plus les mêmes dès que le premier a fait la moitié du sprint (k passe de 0 à 1).
  var CAISSE = 1.84, GUICHET = 5;
  function ouvertes(S, n, k) { var c = n > 4 ? 2 : 1; return S.caisses.slice(k * c, k * c + c); }
  function allee(x) { return borne(Math.round(x / CAISSE), -2, 2) + 2; }
  function sensGuirlande(E, s) { return s < (E.d + E.f) / 2 ? E.sens : -E.sens; }

  // La main sur la barre du chariot : l'inclinaison choisit une place sur la route, jamais une accélération. La glace rend la réponse plus lente.
  function braquer(x, vx, p, dt, glace) { var v = borne((p * LARGE - x) * (glace ? 2.6 : 4), -7, 7); vx += (v - vx) * Math.min(1, (glace ? 2.6 : 8) * dt); x += vx * dt; if (Math.abs(x) > LARGE) { x = borne(x, -LARGE, LARGE); vx *= -0.2; } return [x, vx]; }
  // Les couloirs d'une épreuve : n places côte à côte, de gauche à droite.
  function couloir(i, n) { if (n < 2) return 0; var e = Math.min(2.1, 2 * (LARGE - 0.15) / (n - 1)); return (i - (n - 1) / 2) * e; }

  // Le rang en direct. j : une ligne de la trame, [s, x, …, temps]. Les arrivés d'abord, puis le chemin fait.
  function rangs(T) { var k = T.j.map(function (v, i) { return [v[v.length - 1] ? -1e9 + v[v.length - 1] : -v[0], i]; }).sort(function (a, b) { return a[0] - b[0]; }), r = [], p = 1; k.forEach(function (x, i) { if (i && x[0] !== k[i - 1][0]) p = i + 1; r[x[1]] = p; }); return r; }

  // Le passage à la nouvelle année, s'il tombe pendant une partie. reveillon : combien de millisecondes il reste (moins que zéro juste après), et l'année qui commence.
  // compte : ce qu'on affiche alors, de 10 à 1, puis 0 pendant les vingt premières secondes de l'année. Sinon, rien.
  function reveillon(d) { var an = d.getFullYear() + (d.getMonth() ? 1 : 0); return [new Date(an, 0, 1) - d, an]; } function compte(ms) { return ms > 10000 || ms <= -20000 ? null : ms > 0 ? Math.ceil(ms / 1000) : 0; }
  function minuit(d) { return compte(reveillon(d)[0]); }

  return { minuit: minuit, reveillon: reveillon, compte: compte, LARGE: LARGE, LIRE: LIRE, BARRE: BARRE, LONGUEURS: LONGUEURS, LIEUX: LIEUX, EPREUVES: EPREUVES, NEZ: NEZ, CAISSE: CAISSE, GUICHET: GUICHET, ouvertes: ouvertes, allee: allee, suite: suite, borne: borne, doux: doux, melange: melange, programme: programme, parcours: parcours, mamie: mamie, ballon: ballon, gonfle: gonfle, voie: voie, balai: balai, PREVIENT: PREVIENT, passage: passage, regard: regard, articles: articles, sensGuirlande: sensGuirlande, braquer: braquer, couloir: couloir, rangs: rangs };
})();
if (typeof globalThis !== 'undefined') globalThis.BastonPiste = BastonPiste;
