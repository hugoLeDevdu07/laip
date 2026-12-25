// Pas chez moi ! : ce que le PC et les écrans partagent. L'île tirée d'une graine, les coups de pelle et la lave : la même coulée partout, à la goutte près.
// L'île est faite d'anneaux de cases à six côtés. Anneau 0 sous le cratère, dernier anneau au bord de la mer. Une case : anneau × S + secteur.
// Le terrain de chaque joueur est la copie exacte de celui des autres : personne n'a une meilleure place.
var VolcanTerre = (function () {
  var R = 6, PENTE = 2, MUR = 3, FOSSE = -3, HAUT = 24, TOURS = 6, PELLES = 2, COULE = 1.5, DEPART = 3;
  var LARGE = { 1: 8, 2: 8, 3: 6, 4: 5 }; // secteurs par joueur ; 4 à partir de cinq joueurs
  // Un pied de vigne donne une bouteille par récolte, deux sur la terre noire, là où la lave a refroidi.
  var VIN = 1, NOIR = 1;
  // Les trois cartes : une seule par volcan, au tour que l'on veut. Quoi : 3 bouchon, 4 procession, 5 grande cuvée.
  var CUVEE = 1, SAUTE = 1; // la pression fait sauter le bouchon : une bouteille pour qui l'a posé
  var LIEUX = [
    { cle: 'midi', nom: 'L’île du Midi', gouttes: [1, 2, 3, 3, 4, 5] },
    { cle: 'lacs', nom: 'Le mont des Lacs', gouttes: [1, 2, 3, 3, 4, 5], lacs: true },
    { cle: 'nuit', nom: 'La Nuit rouge', gouttes: [1, 2, 2, 3, 4, 4], flancs: true },
  ];
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function large(n) { return LARGE[n] || 4; }
  function voisins(S) {
    var V = [], r, a, l; function c(r, a) { return r * S + (a + S) % S; }
    for (r = 0; r < R; r++) for (a = 0; a < S; a++) { l = r % 2 ? 0 : -1; V.push([r < R - 1 ? c(r + 1, a + l) : -1, r < R - 1 ? c(r + 1, a + l + 1) : -1, c(r, a - 1), c(r, a + 1), r ? c(r - 1, a + l) : -2, r ? c(r - 1, a + l + 1) : -2]); }
    return V; // bas-gauche, bas-droite, gauche, droite, haut-gauche, haut-droite. -1 : la mer. -2 : le cratère, infranchissable.
  }
  function creer(graine, n, lieu) {
    var h = suite(graine * 31 + lieu * 97 + n), w = large(n), S = n * w, L = LIEUX[lieu], T = { n: n, w: w, S: S, R: R, lieu: lieu, h: [], vigne: [], noir: [], lac: [], V: voisins(S), bouches: [], vent: [], flancs: [], bouche: {}, sacre: {}, cuvee: {}, saute: {} }, r, a, p, bosse = [], i, x;
    for (i = 0; i < R * w; i++) { x = h(); bosse.push(x < 0.28 ? 1 : x > 0.78 ? -1 : 0); }
    for (r = 0; r < R; r++) for (p = 0; p < n; p++) for (a = 0; a < w; a++) { T.h.push((R - 1 - r) * PENTE + 2 + bosse[r * w + a]); T.vigne.push(0); T.noir.push(0); T.lac.push(0); }
    // Les bouches : une par joueur et par tour, au même endroit de chaque terrain. Elles se déplacent sans jamais rester sur place.
    x = Math.floor(h() * w); for (i = 0; i < TOURS; i++) { T.bouches.push(x); x = (x + 1 + Math.floor(h() * (w - 1))) % w; T.vent.push(h() < 0.5 ? -1 : 1); }
    if (L.lacs) { x = Math.floor(h() * w); T.lacs = [[2, x], [4, (x + 1 + Math.floor(h() * (w - 1))) % w]]; T.lacs.forEach(function (l) { for (p = 0; p < n; p++) { T.lac[l[0] * S + p * w + l[1]] = 1; T.h[l[0] * S + p * w + l[1]] = (R - 1 - l[0]) * PENTE + 1; } }); }
    // La Nuit rouge : une deuxième bouche s'ouvre à mi-pente, un tour sur deux.
    for (i = 0; i < TOURS; i++) T.flancs.push(L.flancs && i % 2 ? Math.floor(h() * w) : -1);
    // Trois pieds déjà plantés, aux mêmes places chez tout le monde : la première coulée menace déjà quelqu'un.
    for (i = 0; i < DEPART;) { x = (1 + Math.floor(h() * (R - 1))) * S + Math.floor(h() * w); if (T.vigne[x] || T.lac[x]) continue; i++; for (p = 0; p < n; p++) T.vigne[x + p * w] = 1; }
    return T;
  }
  function copier(T) { return Object.assign({}, T, { h: T.h.slice(), vigne: T.vigne.slice(), noir: T.noir.slice(), lac: T.lac.slice(), bouche: {}, sacre: {}, cuvee: {}, saute: {} }); }
  function maitre(T, c) { return Math.floor(c % T.S / T.w); }
  function anneau(T, c) { return Math.floor(c / T.S); }
  function vaut(T, c) { return VIN + (T.noir[c] ? NOIR : 0); }
  function plantable(T, c, p) { return c >= T.S && c < T.h.length && maitre(T, c) === p && !T.vigne[c] && !T.lac[c]; }
  // Un coup : [quoi, case]. 0 planter, 1 mur, 2 fossé, puis les cartes. Tous les coups tombent en même temps : un mur et un fossé au même endroit s'annulent.
  function permis(T, p, k, tour) { return Array.isArray(k) && Number.isInteger(k[1]) && k[1] >= 0 && k[1] < T.h.length && (k[0] === 0 ? plantable(T, k[1], p) : k[0] === 1 || k[0] === 2 || k[0] === 5 || k[0] === 4 || k[0] === 3 && k[1] < T.S && k[1] % T.w === T.bouches[tour]); }
  function poser(T, p, coups) { for (var i = 0; i < coups.length; i++) { var k = coups[i]; if (k[0] === 0) { if (plantable(T, k[1], p)) T.vigne[k[1]] = 1; } else if (k[0] < 3) T.h[k[1]] += k[0] === 1 ? MUR : FOSSE; else if (k[0] === 3) { T.bouche[maitre(T, k[1])] = 1; T.saute[p] = 1; } else if (k[0] === 4) { T.sacre[k[1]] = 1; T.V[k[1]].forEach(function (v) { if (v >= 0) T.sacre[v] = 1; }); } else T.cuvee[p] = 1; } }
  function tasser(T) { for (var i = 0; i < T.h.length; i++) T.h[i] = T.h[i] < 0 ? 0 : T.h[i] > HAUT ? HAUT : T.h[i]; }
  // La lave, goutte après goutte. Une goutte descend toujours vers la case voisine la plus basse ; à égalité, elle suit le vent.
  // Coincée dans un creux, elle s'arrête. Tout ce qu'elle traverse brûle, puis monte d'un cran en refroidissant : plus il y a de gouttes, plus la coulée s'élargit.
  // Chaque source : [case, combien de gouttes]. Une bouche bouchée envoie toute sa lave à la bouche suivante, dans le sens du vent.
  function sources(T, tour) {
    var l = [], p, G = LIEUX[T.lieu].gouttes[tour], m = [], v = T.vent[tour]; for (p = 0; p < T.n; p++) m.push(0);
    for (p = 0; p < T.n; p++) m[T.bouche[p] ? (p + v + T.n) % T.n : p] += G;
    for (p = 0; p < T.n; p++) { if (m[p]) l.push([p * T.w + T.bouches[tour], m[p]]); if (T.flancs[tour] >= 0 && G > 1) l.push([2 * T.S + p * T.w + T.flancs[tour], G - 1]); } return l;
  }
  function couler(T, tour, trace) {
    var src = sources(T, tour), G = 0, ordre = T.vent[tour] > 0 ? [1, 0, 3, 2, 5, 4] : [0, 1, 2, 3, 4, 5], passe = [], H = T.h, g, i, j, c, v, b, m, L, ch, touche = new Uint8Array(H.length), vague = new Int8Array(H.length), liste = [], fins, brule = [];
    for (i = 0; i < src.length; i++) G = Math.max(G, src[i][1]);
    for (g = 1; g <= G; g++) {
      fins = []; liste.length = 0;
      for (i = 0; i < src.length; i++) {
        if (g > src[i][1]) continue;
        c = src[i][0]; ch = trace ? [c] : null;
        for (;;) {
          if (vague[c] !== g) { vague[c] = g; liste.push(c); } if (T.lac[c]) { fins.push(c); break; } b = -9; m = H[c]; L = T.V[c];
          for (j = 0; j < 6; j++) { v = L[ordre[j]]; if (v === -2) continue; if (v === -1) { if (0 < m) { m = 0; b = -1; } } else if (H[v] < m) { m = H[v]; b = v; } }
          if (b === -9) break; if (ch) ch.push(b); if (b === -1) break; c = b;
        }
        if (trace) passe.push({ g: g - 1, s: i, c: ch });
      }
      // Les gouttes d'une même vague coulent ensemble. Ensuite, la croûte : tout ce qu'elles ont traversé monte d'un cran, et la vague suivante débordera à côté.
      for (i = 0; i < liste.length; i++) { c = liste[i]; touche[c] = 1; if (H[c] < HAUT) H[c]++; }
      for (i = 0; i < fins.length; i++) T.lac[fins[i]] = 0;
    }
    for (c = 0; c < H.length; c++) if (touche[c]) { if (T.vigne[c] && !T.sacre[c]) { T.vigne[c] = 0; brule.push(c); } T.noir[c] = 1; }
    return { brule: brule, passe: passe, touche: touche };
  }
  function recolte(T) { var l = [], p, c; for (p = 0; p < T.n; p++) l.push(T.saute[p] ? SAUTE : 0); for (c = T.S; c < T.h.length; c++) if (T.vigne[c]) l[maitre(T, c)] += vaut(T, c) + (T.cuvee[maitre(T, c)] ? CUVEE : 0); return l; }
  // Le film d'une éruption, en secondes, le même sur le PC et les écrans : les pelles, les cartes, les vagues de lave, puis la récolte.
  function film(b) {
    var c = b.coups.some(function (l) { return l.some(function (k) { return k[0] > 2; }); }), G = 0, l = [], pas, t; b.passe.forEach(function (x) { G = Math.max(G, x.g + 1); });
    t = 2.6 + (c ? 2.2 : 0); pas = Math.min(1.15, 6.5 / G); for (var i = 0; i < G; i++) l.push(t + 0.7 + i * pas);
    var fin = l[G - 1] + COULE + 0.5; return { pelles: 0.4, cartes: c ? 2.6 : -1, gronde: t, vagues: l, recolte: fin, total: fin + 4 };
  }
  return { R: R, COULE: COULE, film: film, TOURS: TOURS, PELLES: PELLES, VIN: VIN, NOIR: NOIR, MUR: MUR, FOSSE: FOSSE, CUVEE: CUVEE, SAUTE: SAUTE, LIEUX: LIEUX, suite: suite, large: large, creer: creer, copier: copier, maitre: maitre, anneau: anneau, vaut: vaut, plantable: plantable, permis: permis, poser: poser, tasser: tasser, sources: sources, couler: couler, recolte: recolte };
})();
if (typeof globalThis !== 'undefined') globalThis.VolcanTerre = VolcanTerre;
