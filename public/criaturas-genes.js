// Criaturas, les gènes : ce qu'un bruit donne comme monstre. Le PC, la télé et les téléphones lisent les mêmes, et le corps en est sculpté dans criaturas-corps.js.
// Un gène ne change jamais les chances de gagner : dans un duel, les deux joueurs refont le même cri. Tout ici est pour l'œil.
// Pour de nouveaux monstres : une famille dans FAMILLES (et son corps dans PLANS, criaturas-corps.js), ou un mot de plus dans ORGANES (et sa forme dans le même fichier).
var CriaturasGenes = (function () {
  var V = CriaturasVoix, borne = V.borne;
  // Le lien entre le bruit et le corps, toujours le même : c'est ce que l'écran allume pendant qu'on crie.
  var LIENS = [
    { cle: 'grave', icone: '🪨', bruit: 'Grave', corps: 'il est lourd' }, { cle: 'aigu', icone: '🪽', bruit: 'Aigu', corps: 'il a des ailes' }, { cle: 'long', icone: '🦵', bruit: 'Long', corps: 'il a plein de pattes' },
    { cle: 'saccade', icone: '👀', bruit: 'Saccadé', corps: 'il a plein d’yeux' }, { cle: 'rauque', icone: '🌵', bruit: 'Râpeux', corps: 'il pique' }, { cle: 'souffle', icone: '🧸', bruit: 'Soufflé', corps: 'il est poilu' }, { cle: 'fort', icone: '🦷', bruit: 'Fort', corps: 'il a une grande gueule' }, { cle: 'vague', icone: '🐙', bruit: 'Tremblé', corps: 'il est tout rayé' },
  ];
  // Une famille : le bruit qui lui ressemble le plus (hauteur, durée, saccades, rauque, souffle, vague, pente), et la façon dont elle attaque.
  // place : ce qu'il faut ajouter pour qu'aucune famille ne soit rare ni partout. Réglé par `node outils/criaturas-mesures.js familles`.
  var FAMILLES = {
    ogre: { nom: 'Mastoc', dit: 'une montagne à grands bras', t: [0.1, 0.45, 0.1, 0.4, 0.05, 0.3, 0], attaque: 'saut', place: 0.11 },
    crapaud: { nom: 'Baveux', dit: 'un crapaud gros comme un camion', t: [0.22, 0.25, 0.1, 0.35, 0, 0.3, 0.1], attaque: 'langue', place: 0.06 },
    ver: { nom: 'Fouisseur', dit: 'un ver qui sort de terre', t: [0.15, 0.85, 0.05, 0.25, 0.05, 0.45, 0], attaque: 'creuse', place: 0.19 },
    chenille: { nom: 'Mille-pattes', dit: 'un train qui aurait des pattes', t: [0.5, 0.9, 0.6, 0.45, 0.1, 0.5, 0], attaque: 'charge', place: -0.02 },
    serpent: { nom: 'Sifflard', dit: 'un serpent dressé, sans une épaule', t: [0.6, 0.7, 0.05, 0.05, 0.15, 0.75, 0.1], attaque: 'fouet', place: -0.02 },
    dragon: { nom: 'Rugisseur', dit: 'un dragon de poche, très susceptible', t: [0.45, 0.45, 0.15, 0.6, 0.15, 0.4, 0.6], attaque: 'souffle', place: 0.05 },
    rocaille: { nom: 'Rocaille', dit: 'une carapace avec un mauvais caractère', t: [0.22, 0.55, 0.3, 1, 0.2, 0.4, -0.05], attaque: 'roule', place: 0.02 },
    poulpe: { nom: 'Poulpard', dit: 'une tête, et des bras partout', t: [0.45, 0.6, 0.55, 0.3, 0.2, 0.95, -0.3], attaque: 'fouet', place: 0.01 },
    champi: { nom: 'Champignard', dit: 'un champignon qui a bu', t: [0.35, 0.3, 0.05, 0.2, 0.75, 0.2, -0.1], attaque: 'spores', place: 0.04 },
    boule: { nom: 'Rondouille', dit: 'une boule, et surtout des yeux', t: [0.65, 0.08, 0.05, 0.4, 0.1, 0.15, 0], attaque: 'rebond', place: -0.09 },
    echasse: { nom: 'Échassier', dit: 'des jambes, et très peu d’idées', t: [0.85, 0.6, 0.35, 0.3, 0.15, 0.55, 0.35], attaque: 'bec', place: -0.08 },
    volant: { nom: 'Ailé', dit: 'une chauve-souris qui se croit belle', t: [0.92, 0.3, 0.1, 0.15, 0.2, 0.4, 0.1], attaque: 'pique', place: -0.18 },
    meduse: { nom: 'Flottard', dit: 'un nuage à tentacules', t: [0.85, 0.55, 0.1, 0.15, 0.85, 0.4, 0], attaque: 'eclair', place: -0.08 },
  };
  var CLES = Object.keys(FAMILLES), POIDS = [1.6, 1, 0.9, 0.9, 1.2, 0.55, 0.4];
  // Ce qui se choisit d'après le bruit et le grain de hasard propre à ce bruit : le même bruit redonne toujours le même monstre.
  var ORGANES = {
    cornes: ['rien', 'belier', 'pointes', 'antennes', 'bois', 'licorne', 'crete'], dos: ['rien', 'pics', 'plaques', 'voile', 'champignons', 'cristaux', 'bosses'], queue: ['rien', 'pointe', 'massue', 'touffe', 'dard', 'tire-bouchon'],
    oeil: ['rond', 'fente', 'chevre', 'spirale', 'vide', 'etoile'], dents: ['crocs', 'scie', 'lapin', 'fanons', 'sabre'], oreilles: ['rien', 'rondes', 'pointues', 'pendantes', 'nageoires'], motif: ['uni', 'rayures', 'taches', 'anneaux', 'ocelles', 'marbre', 'pointille'],
    aile: ['cuir', 'libellule', 'plumes', 'nageoire'],
  };
  function semis(c) { var g = 2166136261, i; for (i = 0; i < c.n; i += 2) g = Math.imul(g ^ Math.round(c.p[i]) * 7 + Math.round(c.e[i] * 9) * 131 + Math.round(c.v[i] * 5) * 911, 16777619) >>> 0; return g % 2147483646 + 1; }
  function De(g) { g = g || 1; return function () { g = g * 16807 % 2147483647; return (g & 0xfffffff) / 0x10000000; }; }

  // De quelle famille est ce bruit ? prises : celles de la table, déjà nées. Deux bruits voisins ne donnent pas deux fois le même corps : le second prend la famille la plus proche encore libre.
  function vecteur(t) { return [t.hauteur, borne((t.duree - 0.2) / 2.8, 0, 1), borne((t.saccades - 1) / 5, 0, 1), t.rauque, t.souffle, t.vague, t.pente]; }
  function affinites(t) { var v = vecteur(t); return CLES.map(function (k) { var F = FAMILLES[k], d = 0; F.t.forEach(function (x, i) { d += POIDS[i] * (v[i] - x) * (v[i] - x); }); return [k, F.place - Math.sqrt(d)]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function famille(t, prises) { var l = affinites(t), n = {}, i, mini = 99; (prises || []).forEach(function (k) { n[k] = (n[k] || 0) + 1; }); CLES.forEach(function (k) { mini = Math.min(mini, n[k] || 0); }); for (i = 0; i < l.length; i++) if ((n[l[i][0]] || 0) === mini) return l[i][0]; return l[0][0]; }

  // ---------- le nom ----------
  // Il se prononce comme le bruit : une syllabe par saccade, des voyelles sombres pour un grave et claires pour un aigu, une fin qui râpe ou qui souffle.
  var SONS = [['Gr', 'Br', 'M', 'B', 'D', 'Gl', 'Br', 'V', 'Bl', 'G'], ['R', 'T', 'K', 'Cr', 'Tr', 'P', 'Z', 'L', 'Kr', 'N'], ['Z', 'P', 'Tch', 'Kw', 'Y', 'T', 'Fl', 'Pl', 'V', 'Tz']], VOYELLES = [['ou', 'o', 'ou', 'on', 'eu'], ['a', 'o', 'a', 'é', 'an'], ['i', 'i', 'é', 'in', 'ui']], FINS = { rauque: ['rk', 'x', 'g', 'rax', 'zz', 'kr'], souffle: ['f', 'ff', 'fou', 'ch', 'fla', 'fy'], net: ['', 'lo', 'mi', 'p', 'l', 'bo', 'n', 'ko', 'm'] };
  function nommer(t, de) {
    var r = t.hauteur < 0.36 ? 0 : t.hauteur < 0.7 ? 1 : 2, n = Math.min(4, Math.max(1, t.saccades + (t.saccades < 2 && t.duree > 0.7 ? 1 : 0))), s = '', i, c0 = '', fin = FINS[t.rauque > 0.55 ? 'rauque' : t.souffle > 0.45 ? 'souffle' : 'net'];
    function parmi(l) { return l[Math.floor(de() * l.length)]; }
    for (i = 0; i < n; i++) { var c = i && t.saccades > 2 && de() < 0.55 ? c0 : parmi(SONS[r]); c0 = c; s += (i ? c.toLowerCase() : c) + parmi(VOYELLES[r]); }
    s += parmi(fin); return s.length < 3 ? s + 'mi' : s.slice(0, 12);
  }

  // Le monstre d'un cri. o : { prises: familles déjà nées à cette table, noms: noms déjà pris }.
  function naitre(cri, o) {
    o = o || {}; var t = V.traits(cri), graine = semis(cri), de = De(graine), F = famille(t, o.prises), nom = nommer(t, de), i; for (i = 0; i < 20 && (o.noms || []).indexOf(nom) >= 0; i++) nom = nommer(t, de);
    function parmi(l) { return l[Math.floor(de() * l.length)]; } function chance(p) { return de() < p; }
    var g = {
      famille: F, nom: nom, graine: graine,
      pattes: borne(1 + Math.floor(t.duree / 0.45), 1, 7), // en paires : une de plus toutes les 0,45 seconde
      yeux: borne(t.saccades === 1 ? (de() < 0.3 ? 1 : 2) : t.saccades + 1, 1, 9), // un de plus par saccade
      gueule: r2(borne(0.25 + t.force * 0.6 + de() * 0.15, 0.2, 1)), ailes: t.hauteur > 0.66 ? r2(0.5 + t.hauteur * 0.5) : 0, pics: r2(t.rauque > 0.35 ? 0.3 + t.rauque * 0.7 : 0), poids: r2(borne(1 - t.hauteur * 1.05, 0, 1)),
      peau: t.souffle > 0.42 ? 'poils' : t.rauque > 0.72 ? parmi(['roche', 'ecailles']) : t.rauque > 0.42 ? 'ecailles' : t.clair < 0.18 && t.hauteur > 0.3 ? 'gelee' : t.rauque < 0.16 ? parmi(['lisse', 'lisse', 'gelee']) : parmi(['lisse', 'cuir', 'poils']),
      motif: t.vague > 0.55 ? parmi(['rayures', 'anneaux', 'marbre']) : t.saccades > 2 ? parmi(['taches', 'ocelles', 'pointille']) : parmi(ORGANES.motif),
      cornes: t.pente > 0.25 ? parmi(['pointes', 'bois', 'licorne', 'crete']) : t.pente < -0.25 ? parmi(['belier', 'belier', 'rien']) : parmi(ORGANES.cornes), dos: t.rauque > 0.5 ? parmi(['pics', 'plaques', 'cristaux', 'pics']) : chance(0.45) ? 'rien' : parmi(ORGANES.dos), queue: t.vague > 0.6 && chance(0.6) ? 'tire-bouchon' : parmi(ORGANES.queue),
      oeil: parmi(ORGANES.oeil), dents: t.rauque > 0.5 ? parmi(['scie', 'crocs', 'sabre']) : parmi(ORGANES.dents), oreilles: parmi(ORGANES.oreilles), aile: t.souffle > 0.4 ? 'plumes' : t.clair > 0.6 ? 'libellule' : parmi(ORGANES.aile),
      ton: Math.floor(de() * 12), // sa seconde couleur, parmi douze accords (criaturas-corps.js) ; la première est celle du joueur
    };
    if (g.cornes === 'rien' && g.oreilles === 'rien' && !g.ailes) g.oreilles = parmi(['rondes', 'pointues', 'pendantes', 'nageoires']);
    return g;
  }
  function r2(x) { return Math.round(x * 100) / 100; }
  // Ce que l'on dit de lui à sa naissance : ses traits les plus marqués, jamais plus de trois. Les nombres sont ceux qu'on voit sur son corps.
  function legende(cri, g) {
    var t = V.traits(cri), l = [];
    l.push([t.hauteur < 0.36 ? 1 - t.hauteur : 0, 'grave', 'il est lourd'], [g.ailes ? t.hauteur : 0, 'aigu', 'il a des ailes'], [borne(t.duree / 2.6, 0, 1) * (g.pattes > 2 ? 1 : 0), 'long', g.pattes * 2 + (['poulpe', 'meduse', 'serpent', 'ver'].indexOf(g.famille) >= 0 ? ' tentacules' : ' pattes')], [t.saccades > 1 ? Math.min(1, 0.45 + t.saccades * 0.1) : 0, 'saccade', g.yeux + ' yeux'],
      [g.pics ? t.rauque * 0.95 : 0, 'rauque', 'il pique'], [g.peau === 'poils' && t.souffle > 0.42 ? 0.95 : 0, 'souffle', 'il est poilu'], [t.force > 0.8 ? t.force * 0.6 : 0, 'fort', 'une grande gueule'], [t.vague > 0.55 ? t.vague * 0.55 : 0, 'vague', 'des ' + (g.motif === 'anneaux' ? 'anneaux' : g.motif === 'marbre' ? 'marbrures' : 'rayures')], [t.duree < 0.6 ? 0.5 : 0, 'court', 'il est tout petit de partout']);
    l = l.filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 3); return (l.length ? l : [[1, 'moyen', 'il est moyen, et il le sait']]).map(function (x) { return [x[1], x[2]]; });
  }

  // ---------- muter ----------
  // Après une soirée, un monstre garde un morceau d'un autre : la fin de son cri, et un organe à sa couleur. Rien d'autre ne change : il pèse toujours cent kilos au combat suivant.
  var GREFFES = ['cornes', 'dos', 'queue', 'oreilles', 'dents', 'oeil', 'motif', 'ailes'], NOMS = { cornes: 'les cornes', dos: 'le dos', queue: 'la queue', oreilles: 'les oreilles', dents: 'les dents', oeil: 'le regard', motif: 'les motifs', ailes: 'les ailes' };
  function muter(g, autre, couleur, de) {
    var n = JSON.parse(JSON.stringify(g)), l = GREFFES.filter(function (k) { return k === 'ailes' ? autre.ailes > g.ailes : autre[k] !== g[k] && autre[k] !== 'rien' && autre[k] !== 'uni'; }), k = l.length ? l[Math.floor(de() * l.length)] : 'yeux';
    if (k === 'yeux') n.yeux = borne(g.yeux + 1, 1, 9); else if (k === 'ailes') { n.ailes = autre.ailes; n.aile = autre.aile; } else n[k] = autre[k];
    n.greffes = (g.greffes || []).filter(function (x) { return x.quoi !== k; }).concat([{ quoi: k, de: autre.nom, couleur: couleur }]).slice(-4); return { genes: n, quoi: k, texte: k === 'yeux' ? 'un œil de plus' : NOMS[k] };
  }
  // Des gènes venus d'une vieille base ou d'une autre version : ce qui manque ou n'existe plus est remplacé.
  function valider(g) {
    if (!g || typeof g !== 'object' || CLES.indexOf(g.famille) < 0 || typeof g.nom !== 'string') return null; var n = JSON.parse(JSON.stringify(g)), k; for (k in ORGANES) if (ORGANES[k].indexOf(n[k]) < 0) n[k] = ORGANES[k][0];
    n.pattes = borne(Math.round(+n.pattes) || 2, 1, 7); n.yeux = borne(Math.round(+n.yeux) || 2, 1, 9); ['gueule', 'ailes', 'pics', 'poids'].forEach(function (q) { n[q] = borne(+n[q] || 0, 0, 1); }); n.ton = borne(Math.round(+n.ton) || 0, 0, 11); n.graine = Math.round(+n.graine) || 1; if (['lisse', 'poils', 'ecailles', 'roche', 'gelee', 'cuir'].indexOf(n.peau) < 0) n.peau = 'lisse'; n.nom = n.nom.slice(0, 14); if (!Array.isArray(n.greffes)) n.greffes = []; return n;
  }
  // La gorge du monstre, pour CriaturasVoix.chanter : un lourd a un gros crâne, un rocailleux grogne, un tentaculaire tremble. La mélodie reste celle du joueur.
  function gorge(g) { return { ton: Math.round((0.5 - g.poids) * 5), gorge: 0.82 + g.poids * 0.5, grogne: borne(g.pics * 0.5 + (g.poids > 0.7 ? 0.25 : 0), 0, 0.7), tremble: g.famille === 'meduse' || g.famille === 'poulpe' ? 0.35 : 0 }; }

  // ---------- un bruit inventé ----------
  // Pour les joueurs IA, pour qui n'ose pas, et pour les essais : douze bruits qu'on fait vraiment dans un salon, jamais deux fois pareils.
  // [départ et arrivée de la voix en demi-tons au-dessus de 55 Hz, durée, saccades, netteté, sifflement (0 grave, 1 aigu), tremblement]
  var BRUITS = {
    meuh: [14, 17, 1.7, 1, 0.95, 0.1, 0.5], miaou: [34, 26, 1, 1, 0.9, 0.5, 1], ouaf: [22, 17, 0.8, 2, 0.6, 0.35, 0.3], brrr: [10, 9, 1.4, 1, 0.3, 0.1, 0.4], wiii: [36, 43, 1.1, 1, 0.95, 0.7, 0.4], pfff: [44, 38, 0.8, 1, 0.04, 0.95, 0.2], toutou: [24, 24, 1.5, 5, 0.9, 0.2, 0.2], ahah: [26, 21, 1.6, 6, 0.65, 0.4, 0.6],
    houla: [19, 30, 1.9, 1, 0.92, 0.2, 2.4], grr: [8, 12, 1.8, 1, 0.15, 0.25, 0.8], cocorico: [30, 36, 2, 4, 0.85, 0.6, 1.6], plop: [18, 30, 0.3, 1, 0.8, 0.2, 0], sirene: [28, 30, 2.6, 1, 0.95, 0.5, 5], pshitt: [46, 46, 1.4, 3, 0.05, 1, 0.3], prout: [12, 8, 0.7, 1, 0.25, 0.15, 0.9], hihan: [38, 16, 1.6, 2, 0.6, 0.5, 1.2],
  };
  function inventer(de, quel) {
    var noms = Object.keys(BRUITS), k = quel || noms[Math.floor(de() * noms.length)], b = BRUITS[k], d = b[2] * (0.75 + de() * 0.6), n = borne(Math.round(d / V.PAS), 10, Math.round(V.LONG / V.PAS)), c = V.vide(n), s = Math.max(1, b[3] + (b[3] > 1 && de() < 0.4 ? 1 : 0)), dec = (de() - 0.5) * 9, f = 1.2 + de() * 2.4, ph = de() * 6, i, j, pas = [], g1 = 3 + de() * 3;
    for (i = 0; i < 60; i++) pas.push(de() * 2 - 1); function grain(x) { var a = Math.floor(x), u = x - a; return pas[(a % 60 + 60) % 60] * (1 - u) + pas[(a + 1) % 60] * u; }
    for (i = 0; i < n; i++) {
      var u = i / (n - 1), q = u * s % 1, bord = Math.min(1, u * n / 3, (1 - u) * n / 5 + 0.15), v = borne(b[4] + grain(i / 3) * 0.12, 0, 1), arc = Math.sin(u * Math.PI);
      c.p[i] = borne(b[0] + (b[1] - b[0]) * u + dec + b[6] * Math.sin(i * V.PAS * 6.28 * f + ph) + grain(i / 4 + 20) * (0.4 + (1 - b[4]) * 2.2) + (k === 'miaou' || k === 'houla' ? arc * 5 : 0), 3, 58);
      c.e[i] = borne(bord * (s > 1 ? 0.18 + 0.85 * Math.pow(Math.sin(Math.min(1, q * 1.25) * Math.PI), 0.7) : 0.72 + 0.28 * arc) + grain(i / 2 + 40) * 0.05, 0, 1); c.v[i] = v;
      for (j = 0; j < V.B; j++) { var centre = 1.5 + b[5] * 6.5 + Math.sin(u * g1 + j * 0.4) * 1.1, w = 1 - Math.abs(j - centre) * (0.095 - (1 - b[4]) * 0.03); c.b[i * V.B + j] = borne(w + grain(j * 5 + i / 5) * 0.05, 0, 1); }
    }
    c.force = 0.6 + de() * 0.4; return c;
  }

  return { BRUITS: BRUITS, inventer: inventer, LIENS: LIENS, FAMILLES: FAMILLES, CLES: CLES, ORGANES: ORGANES, De: De, vecteur: vecteur, affinites: affinites, famille: famille, naitre: naitre, legende: legende, muter: muter, valider: valider, gorge: gorge, nommer: nommer };
})();
if (typeof globalThis !== 'undefined') globalThis.CriaturasGenes = CriaturasGenes;
