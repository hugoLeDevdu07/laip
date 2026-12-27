// Un Seul Corps : ce que le PC et les écrans savent tous les deux. Les membres, les lieux, les obstacles, la loi de l'équilibre.
// L'unité est l'enjambée. Le géant avance vers les z croissants. Deux couloirs : 0 pour le pied gauche, 1 pour le pied droit.
var GeantRegles = (function () {
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function doux(a, b, x) { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  // Un hasard qui se rejoue : la même graine donne la même rue sur le PC et dans les essais.
  function graine(n) { var s = (n >>> 0) || 1; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Le pied. Il avance tant qu'il est en l'air. Plus on lève haut, moins on avance : lever à fond sans regarder évite les toits, mais fait perdre la nuit. long : la moitié de sa longueur. ecart : le grand écart. frole : ce qu'on pardonne au bord.
  var PIED = { vite: 0.72, haut: 0.26, monte: 3.6, descend: 5.5, sol: 0.03, long: 0.2, frole: 0.05, ecart: 1.5, fesses: 0.55, dechire: 1.4, choc: 0.85, trou: 1.2 };
  function vitesse(h) { return h <= PIED.sol ? 0 : PIED.vite - PIED.haut * borne(h, 0, 1); }
  // Se décider, crier « pose », être entendu, baisser la jambe : tout cela prend presque une seconde. L'anneau que voient les yeux est en avance d'autant : quand il
  // est vert, c'est le moment de crier. Celui qui tient lui-même les jambes au doigt n'a besoin que d'un tiers de seconde.
  var AVANCE = { voix: 0.85, doigt: 0.35 };
  // Où tombera ce pied si on crie maintenant. z, h : le pied qui vole. autre : l'autre pied, dont on ne peut pas trop s'éloigner.
  function chute(z, h, autre, avance) { return Math.min(Math.max(z, autre + PIED.ecart), z + vitesse(h) * avance); }

  // Chaque chose cassée réveille un coq, et le soleil se lève quatre secondes plus tôt. Les coqs s'appellent : la deuxième bêtise en douze secondes en coûte six, les
  // suivantes huit. Une maladresse se rattrape ; foncer sans écouter les yeux, qui casse quelque chose tous les sept pas, coûte plus de nuit que marcher avec soin.
  var COQ = { base: 2, plus: 2, max: 3, echo: 12 };

  // L'équilibre, la loi du funambule de Porcelaine : la vitesse de la chute suit la pente, le vent et la main. Bras tendus sur les côtés, il tombe moins vite.
  var DEBOUT = { pente: 0.5, bras: 0.24, vent: 0.4, main: 1.4, suit: 11, tombe: 1, jambe: 0.16, traine: 0.22 };
  function pencher(a, v, f, p, stable, dt) { var vise = (DEBOUT.pente - DEBOUT.bras * stable) * a + DEBOUT.vent * f + DEBOUT.main * p; v += (vise - v) * Math.min(1, DEBOUT.suit * dt); return [a + v * dt, v]; }
  // Les bras : tendus au milieu, ils servent de balancier.
  function balancier(h) { return doux(0.24, 0.4, h) * (1 - doux(0.62, 0.78, h)); }
  var BRAS = { haut: 0.68, bas: 0.26, suit: 4.2, marge: 0.14 };

  // ---------- les membres ----------
  // Un rôle tient un ou plusieurs membres. geste : ce que le téléphone écoute.
  var MEMBRES = {
    yeux: { nom: 'Les yeux', court: 'les yeux', icone: '👀' }, jambeG: { nom: 'La jambe gauche', court: 'la jambe gauche', icone: '🦵' }, jambeD: { nom: 'La jambe droite', court: 'la jambe droite', icone: '🦵' },
    bassin: { nom: 'Le bassin', court: 'le bassin', icone: '🍑' }, brasG: { nom: 'Le bras gauche', court: 'le bras gauche', icone: '💪' }, brasD: { nom: 'Le bras droit', court: 'le bras droit', icone: '💪' }, bouche: { nom: 'La bouche', court: 'la bouche', icone: '👄' },
  };
  var ROLES = {
    tout: { nom: 'Tout le corps', membres: ['yeux', 'jambeG', 'jambeD', 'bassin'], ordre: 'Un pouce par jambe, et penche le téléphone pour rester droit.' },
    yeuxBassin: { nom: 'Les yeux et le bassin', membres: ['yeux', 'bassin'], ordre: 'Toi seul vois la route : crie quand lever, quand poser. Et penche le téléphone pour rester droit.' },
    yeux: { nom: 'Les yeux', membres: ['yeux'], ordre: 'Toi seul vois la route. Crie quand lever, quand poser, de quel côté pencher.' },
    oeilG: { nom: 'L’œil gauche', membres: ['yeux'], oeil: 0, ordre: 'Tu ne vois que le côté gauche. Guide le pied gauche, et tout ce qui pend à gauche.' },
    oeilD: { nom: 'L’œil droit', membres: ['yeux'], oeil: 1, ordre: 'Tu ne vois que le côté droit. Guide le pied droit, et tout ce qui pend à droite.' },
    jambes: { nom: 'Les jambes', membres: ['jambeG', 'jambeD'], ordre: 'Lève ton genou : c’est le pied de derrière qui part. Repose : il se pose.' },
    jambeG: { nom: 'La jambe gauche', membres: ['jambeG'], ordre: 'Lève ton genou : le pied avance. Repose : il se pose, là où il est.' },
    jambeD: { nom: 'La jambe droite', membres: ['jambeD'], ordre: 'Lève ton genou : le pied avance. Repose : il se pose, là où il est.' },
    bassin: { nom: 'Le bassin', membres: ['bassin'], ordre: 'Penche le téléphone du côté opposé à sa chute.' },
    bras: { nom: 'Les bras', membres: ['brasG', 'brasD'], ordre: 'Bras tendu : il tient mieux debout. En haut : il soulève les fils. En bas : il évite les balcons.' },
    brasG: { nom: 'Le bras gauche', membres: ['brasG'], ordre: 'Bras tendu : il tient mieux debout. En haut : il soulève les fils. En bas : il évite les balcons.' },
    brasD: { nom: 'Le bras droit', membres: ['brasD'], ordre: 'Bras tendu : il tient mieux debout. En haut : il soulève les fils. En bas : il évite les balcons.' },
    bouche: { nom: 'La bouche', membres: ['bouche'], ordre: 'Appuie et crie pour faire fuir la foule. Mais pas pour rien : tu réveilles la ville.' },
  };
  // L'ordre compte : à chaque étape, on glisse d'une place. À huit, les deux yeux et les deux jambes sont à quatre places l'un de l'autre, donc en quatre étapes chacun a
  // été une fois les yeux et une fois une jambe. À cinq, six et sept, tout le monde passe par une jambe au moins.
  var TABLES = [null, ['tout'], ['yeuxBassin', 'jambes'], ['yeuxBassin', 'jambeG', 'jambeD'], ['yeux', 'jambeG', 'bassin', 'jambeD'], ['yeux', 'jambeG', 'bassin', 'jambeD', 'bras'], ['yeux', 'jambeG', 'bassin', 'bras', 'jambeD', 'bouche'], ['yeux', 'jambeG', 'bassin', 'brasG', 'jambeD', 'bouche', 'brasD'], ['oeilG', 'jambeG', 'bassin', 'brasG', 'oeilD', 'jambeD', 'bouche', 'brasD']];
  function table(n) { return TABLES[borne(n, 1, 8)]; }
  function distribuer(ids, etape) { var T = table(ids.length), n = T.length, r = {}; ids.forEach(function (id, i) { if (i < n) r[id] = T[((i - etape) % n + n) % n]; }); return r; }

  // ---------- les obstacles ----------
  // l : la largeur, dans le sens de la marche. h : la hauteur à passer. mal : ce qui arrive quand on tape dedans ou qu'on marche dessus.
  // glisse : l'équilibre en prend un coup. trou : le pied y reste coincé. bouge : il va et vient.
  var TYPES = {
    maison: { l: [0.44, 0.62], h: 0.6, nom: 'maison' }, immeuble: { l: [0.36, 0.46], h: 0.82, nom: 'immeuble' }, voiture: { l: [0.3, 0.42], h: 0.16, nom: 'voiture' }, chat: { l: [0.18, 0.18], h: 0.1, nom: 'chat' }, fontaine: { l: [0.4, 0.5], h: 0.34, nom: 'fontaine' }, arbre: { l: [0.26, 0.32], h: 0.5, nom: 'arbre' }, kiosque: { l: [0.3, 0.36], h: 0.42, nom: 'kiosque' },
    flaque: { l: [0.44, 0.7], h: 0, nom: 'flaque', glisse: 0.42 }, caisses: { l: [0.36, 0.5], h: 0.36, nom: 'pile de caisses', pluriel: 'piles de caisses' }, barque: { l: [0.46, 0.56], h: 0.2, nom: 'barque' }, mouette: { l: [0.18, 0.18], h: 0.1, nom: 'mouette' }, phare: { l: [0.3, 0.34], h: 0.84, nom: 'phare' },
    stand: { l: [0.4, 0.5], h: 0.48, nom: 'stand de tir', pluriel: 'stands de tir' }, tasse: { l: [0.3, 0.34], h: 0.2, nom: 'auto tamponneuse', pluriel: 'autos tamponneuses', bouge: 0.16 }, chapiteau: { l: [0.5, 0.6], h: 0.72, nom: 'chapiteau', pluriel: 'chapiteaux' }, barbe: { l: [0.22, 0.26], h: 0.4, nom: 'barbe à papa', pluriel: 'barbes à papa' },
    wagon: { l: [0.5, 0.62], h: 0.4, nom: 'wagon' }, valise: { l: [0.2, 0.24], h: 0.14, nom: 'valise' }, signal: { l: [0.18, 0.2], h: 0.78, nom: 'signal', pluriel: 'signaux' }, guerite: { l: [0.32, 0.38], h: 0.52, nom: 'guérite' },
    mouton: { l: [0.24, 0.26], h: 0.16, nom: 'mouton', bouge: 0.18 }, meule: { l: [0.38, 0.46], h: 0.34, nom: 'meule de foin', pluriel: 'meules de foin' }, tracteur: { l: [0.4, 0.46], h: 0.28, nom: 'tracteur' }, epouvantail: { l: [0.18, 0.2], h: 0.62, nom: 'épouvantail', pluriel: 'épouvantails' }, moulin: { l: [0.36, 0.42], h: 0.84, nom: 'moulin' },
    sapin: { l: [0.28, 0.34], h: 0.66, nom: 'sapin' }, chalet: { l: [0.46, 0.58], h: 0.54, nom: 'chalet' }, rocher: { l: [0.32, 0.42], h: 0.28, nom: 'rocher' }, marmotte: { l: [0.16, 0.18], h: 0.1, nom: 'marmotte' }, verglas: { l: [0.44, 0.66], h: 0, nom: 'plaque de verglas', pluriel: 'plaques de verglas', glisse: 0.46 },
    crevasse: { l: [0.5, 0.56], h: 0, nom: 'crevasse', trou: true }, foule: { l: [0.86, 0.86], h: 0.1, nom: 'fêtard', pluriel: 'fêtards' }, moutons: { l: [0.86, 0.86], h: 0.12, nom: 'troupeau', pluriel: 'troupeaux' }, train: { l: [0.46, 0.46], h: 0.44, nom: 'train' },
    fil: { nom: 'fil électrique', pluriel: 'fils électriques', pose: 'haut' }, guirlande: { nom: 'guirlande', pose: 'haut' }, filet: { nom: 'filet de pêche', pluriel: 'filets de pêche', pose: 'haut' }, branche: { nom: 'branche', pose: 'haut' }, balcon: { nom: 'balcon', pose: 'bas' }, clocher: { nom: 'clocher', pose: 'bas' }, grue: { nom: 'grue', pose: 'bas' }, manege: { nom: 'manège', pose: 'bas' }, horloge: { nom: 'horloge', pose: 'bas' }, eolienne: { nom: 'éolienne', pose: 'bas' }, pic: { nom: 'pic', pose: 'bas' },
  };
  // poids : ce qu'on rencontre, et combien de fois plus que le reste. foule : ce qu'on fait fuir en criant. vent, hic : toutes les combien de secondes.
  var LIEUX = {
    village: { nom: 'Le village', mot: 'Des maisons partout, et des chats.', poids: { maison: 4, voiture: 4, chat: 2, fontaine: 1.5, arbre: 2, kiosque: 1.5, immeuble: 1.2 }, hauts: ['fil', 'guirlande'], bas: ['balcon', 'clocher'], foule: 'foule', vent: 0 },
    port: { nom: 'Le port', mot: 'Ça glisse. Vise le sec.', poids: { flaque: 5, caisses: 3, barque: 3, mouette: 1.5, phare: 1.2 }, hauts: ['filet', 'fil'], bas: ['grue'], foule: 'foule', vent: 13 },
    fete: { nom: 'La fête foraine', mot: 'Des manèges, des lampions, et du monde.', poids: { stand: 3, tasse: 4, chapiteau: 1.8, barbe: 2, voiture: 1 }, hauts: ['guirlande'], bas: ['manege'], foule: 'foule', beaucoup: true, vent: 0 },
    gare: { nom: 'La gare', mot: 'Un train peut en cacher un autre.', poids: { wagon: 3.5, valise: 3, signal: 1.5, guerite: 2, voiture: 1 }, hauts: ['fil'], bas: ['horloge'], foule: 'foule', trains: 2, vent: 0 },
    champs: { nom: 'Les champs', mot: 'Du vent, et des moutons qui se promènent.', poids: { mouton: 4, meule: 3, tracteur: 2.5, epouvantail: 1.5, moulin: 1 }, hauts: ['branche', 'fil'], bas: ['eolienne'], foule: 'moutons', beaucoup: true, vent: 8 },
    montagne: { nom: 'La montagne', mot: 'Sa maison est là-haut. Attention aux crevasses.', poids: { sapin: 3.5, chalet: 2.5, rocher: 3, marmotte: 1.5, verglas: 2.5 }, hauts: ['branche'], bas: ['pic'], foule: 'moutons', crevasses: 2, vent: 11 },
  };
  var MILIEU = ['port', 'fete', 'gare', 'champs'], ETAPES = { court: 3, normal: 4, long: 6 };
  // Le village d'abord, sa maison à la fin. Entre les deux, on tire au sort, sans jamais repasser au même endroit.
  function programme(duree, h) { var l = MILIEU.slice(), i, k, x, n = ETAPES[duree] || 4; for (i = l.length - 1; i > 0; i--) { k = Math.floor(h() * (i + 1)); x = l[i]; l[i] = l[k]; l[k] = x; } return ['village'].concat(l.slice(0, n - 2), ['montagne']); }

  // ---------- la rue ----------
  // On écrit d'abord un chemin de pas possible, puis on remplit les trous entre deux pas du même pied. Il existe donc toujours un passage, et des endroits libres larges d'un pied et de deux marges.
  var RUE = { long: 13, debut: 1.6, marge: 0.17, pas: [0.62, 0.74], plein: { doux: 0.75, normal: 0.9, feroce: 1 }, bras: [2.1, 3], bande: 1.28 };
  function tirer(h, poids, place) { var l = [], s = 0, k; for (k in poids) if (TYPES[k].l[0] <= place) { s += poids[k]; l.push([k, s]); } if (!l.length) return null; k = h() * s; for (var i = 0; i < l.length; i++) if (k < l[i][1]) return l[i][0]; return l[l.length - 1][0]; }
  // a : { lieu, niveau, bras, bouche } ; bras et bouche : quelqu'un les tient. Sans personne, rien ne pend et personne ne barre la route.
  function rue(n, a) {
    var h = graine(n), L = LIEUX[a.lieu], obs = [], hauts = [], pas = [0, 0], z = 0, k = 1, id = 0, bandes = [], libre = RUE.long, miroir = h() < 0.5 ? 1 : 0, i, b;
    // Les bandes barrent les deux couloirs : crevasse, train, foule. On les répartit sur la route.
    var veut = []; for (i = 0; i < (L.crevasses || 0); i++) veut.push('crevasse'); for (i = 0; i < (L.trains || 0); i++) veut.push('train'); if (a.bouche) { veut.push(L.foule); veut.push(L.foule); if (L.beaucoup) veut.push(L.foule); }
    for (i = veut.length - 1; i > 0; i--) { b = Math.floor(h() * (i + 1)); k = veut[i]; veut[i] = veut[b]; veut[b] = k; }
    var espace = (libre - RUE.debut - 1.6) / Math.max(1, veut.length); k = 1; b = 0;
    while (z < libre + 1.2) {
      var saut = veut.length > b && z >= RUE.debut + espace * (b + 0.35) - 0.2;
      if (saut) { var T = TYPES[veut[b]], vive = veut[b] === 'crevasse' || veut[b] === 'train', d = vive ? RUE.bande : 1.36, m = z + d / 2, w = T.l[0]; bandes.push([z, z + d]); obs.push({ id: id++, t: veut[b], c: 2, a: m - w / 2, b: m + w / 2, h: T.h, p: h() }); z += d; b++; }
      else z += RUE.pas[0] + h() * (RUE.pas[1] - RUE.pas[0]);
      pas.push(z); k++;
    }
    var peuple = RUE.plein[a.niveau] || RUE.plein.normal, dernier = [null, null];
    for (i = 2; i < pas.length; i++) {
      var c = (i + miroir) % 2, de = pas[i - 2] + PIED.long + RUE.marge, fin = pas[i] - PIED.long - RUE.marge; if (fin > libre - 0.35 || de < RUE.debut * 0.55 || i < 4) continue;
      if (bandes.some(function (B) { return de < B[1] - 0.2 && fin > B[0] + 0.2; }) || h() > peuple) continue;
      var t = tirer(h, L.poids, fin - de - 0.02); if (!t || t === dernier[c] && h() < 0.7 && !(t = tirer(h, L.poids, fin - de - 0.02))) continue; dernier[c] = t;
      var Y = TYPES[t], jeu = Y.bouge ? Math.min(Y.bouge, (fin - de - Y.l[0]) / 2) : 0, l = Math.min(fin - de - 2 * jeu, Y.l[0] + h() * (Y.l[1] - Y.l[0])), ou = de + jeu + h() * (fin - de - l - 2 * jeu);
      obs.push({ id: id++, t: t, c: c, a: ou, b: ou + l, h: Y.h, p: h(), g: jeu || undefined });
    }
    if (a.bras) for (z = 2.6; z < libre - 0.8; z += RUE.bras[0] + h() * (RUE.bras[1] - RUE.bras[0])) { var haut = h() < 0.55, q = haut ? L.hauts : L.bas; hauts.push({ id: id++, t: q[Math.floor(h() * q.length)], c: a.bras === 1 ? 2 : h() < 0.3 ? 2 : h() < 0.5 ? 0 : 1, z: z, pose: haut ? 'haut' : 'bas' }); }
    obs.sort(function (x, y) { return x.a - y.a; });
    return { long: libre, obs: obs, hauts: hauts, pas: pas };
  }
  // Où est un obstacle à l'instant t. Un mouton fait l'aller et retour en cinq secondes.
  function place(o, t) { var d = o.g ? Math.sin((t / 5 + o.p) * 6.2832) * o.g : 0; return [o.a + d, o.b + d]; }
  // Les trains : trois secondes de passage, une de cloche avant, sur un tour de neuf. Le reste du temps, la voie est libre.
  var TRAIN = { tour: 9, passe: 2.4, cloche: 1.6 };
  function train(o, t) { var u = (t / TRAIN.tour + o.p) % 1 * TRAIN.tour; return u < TRAIN.passe ? { passe: u / TRAIN.passe, libre: 0 } : { passe: null, libre: TRAIN.tour - u, cloche: TRAIN.tour - u < TRAIN.cloche }; }
  // Le pied de ce couloir peut-il se poser en z ? Rend l'obstacle qui gêne, ou null.
  function sous(R, col, z, t, parti) { for (var i = 0; i < R.obs.length; i++) { var o = R.obs[i]; if (parti && parti[o.id] || o.c !== 2 && o.c !== col) continue; if (o.t === 'train' && train(o, t).passe === null) continue; var p = place(o, t); if (z + PIED.long - PIED.frole > p[0] && z - PIED.long + PIED.frole < p[1]) return o; } return null; }
  return { borne: borne, doux: doux, graine: graine, PIED: PIED, vitesse: vitesse, AVANCE: AVANCE, chute: chute, COQ: COQ, DEBOUT: DEBOUT, pencher: pencher, balancier: balancier, BRAS: BRAS, MEMBRES: MEMBRES, ROLES: ROLES, table: table, distribuer: distribuer, TYPES: TYPES, LIEUX: LIEUX, ETAPES: ETAPES, programme: programme, RUE: RUE, rue: rue, place: place, TRAIN: TRAIN, train: train, sous: sous };
})();
if (typeof globalThis !== 'undefined') globalThis.GeantRegles = GeantRegles;
