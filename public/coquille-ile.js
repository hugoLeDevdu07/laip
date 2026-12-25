// La Coquille d'Or : ce que le PC et les écrans partagent. L'île, son sentier, ses raccourcis et ses cases sortent d'une graine : tout le monde fabrique les mêmes.
// Les distances sont en mètres. Le volcan est au centre (0, 0) ; la télé le regarde depuis z positif. Le sentier monte en lacets sur la face que l'on voit.
var CoquilleIle = (function () {
  'use strict';
  var N = 48, PI = Math.PI;                 // cases du grand sentier, la plage (0) et le cratère (N) à part
  var REGLES = { effet: 3, grappin: 3, noix: 3, portee: 9, sac: 2, bombes: 3, rive: 4, roule: 4 };
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, u) { return a + (b - a) * u; }
  function doux(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }
  function suite(g) { g = Math.floor(Math.abs(g)) % 2147483646 + 1; return function () { g = (g * 16807) % 2147483647; return (g - 1) / 2147483646; }; }
  function melanger(l, h) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(h() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; }

  // ---------- le relief ----------
  // Le profil du volcan, du cratère au fond du lagon : [rayon, hauteur].
  var PROFIL = [[0, 11.6], [2.4, 11.8], [3.7, 15.2], [5, 14.2], [8.6, 11.2], [13.6, 7.7], [19.6, 4.3], [26, 1.5], [30, 0.35], [33, -1], [42, -3.2], [90, -4]];
  function profil(r) { for (var i = 1; i < PROFIL.length; i++) if (r <= PROFIL[i][0]) { var a = PROFIL[i - 1], b = PROFIL[i]; return mix(a[1], b[1], (r - a[0]) / (b[0] - a[0])); } return -4; }
  function bosse(x, z) { return Math.sin(x * 0.42 + z * 0.13) * Math.cos(z * 0.37 - x * 0.11) + 0.5 * Math.sin(x * 0.93 - 1.3) * Math.cos(z * 0.81 + 0.7); }
  // Des ravines rayonnent du sommet ; elles creusent la silhouette sans toucher au sentier.
  function brut(x, z) {
    var r = Math.sqrt(x * x + z * z), a = Math.atan2(x, z), rive = 1 + 0.07 * Math.sin(a * 3 + 0.6) + 0.045 * Math.sin(a * 7 + 2), h = profil(r / (r > 22 ? mix(1, rive, borne((r - 22) / 8, 0, 1)) : 1)), k = borne((r - 5) / 6, 0, 1) * borne((34 - r) / 10, 0, 1);
    return h + bosse(x, z) * 0.55 * k + (Math.abs(Math.sin(a * 9 + bosse(x * 0.5, z * 0.5))) - 0.6) * 0.8 * k * borne((22 - r) / 8, 0, 1);
  }

  // ---------- le sentier ----------
  function polaire(r, deg) { var a = deg * PI / 180; return [Math.sin(a) * r, Math.cos(a) * r]; }
  var TRACE = (function () {
    var p = [], i; function arc(r, a, b, n) { for (var k = 0; k <= n; k++) p.push(polaire(r, mix(a, b, k / n))); }
    arc(26.2, -47, 44, 14); p.push(polaire(23.6, 51.5)); p.push(polaire(21, 49.5)); arc(19.6, 43, -43, 12); p.push(polaire(17.2, -53)); p.push(polaire(14.9, -53)); arc(13.8, -44, 40, 9); p.push(polaire(11.9, 55)); p.push(polaire(9.7, 53)); arc(8.7, 38, -38, 7); p.push(polaire(6.8, -52)); p.push(polaire(5, -34)); p.push(polaire(3.9, -4));
    // Une courbe lisse par tous ces points, puis des pas égaux.
    var c = []; for (i = 0; i < p.length - 1; i++) for (var u = 0; u < 1; u += 0.05) { var a = p[Math.max(0, i - 1)], b = p[i], d = p[i + 1], e = p[Math.min(p.length - 1, i + 2)], u2 = u * u, u3 = u2 * u; c.push([0, 1].map(function (k) { return 0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u2 + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u3); })); } c.push(p[p.length - 1]);
    var l = [0]; for (i = 1; i < c.length; i++) l.push(l[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); return { c: c, l: l, total: l[l.length - 1] };
  })();
  function surTrace(s) { var l = TRACE.l, a = 0, b = l.length - 1; s = borne(s, 0, TRACE.total); while (b - a > 1) { var m = (a + b) >> 1; if (l[m] <= s) a = m; else b = m; } var u = (s - l[a]) / Math.max(1e-6, l[b] - l[a]); return [mix(TRACE.c[a][0], TRACE.c[b][0], u), mix(TRACE.c[a][1], TRACE.c[b][1], u)]; }
  // Trois raccourcis, un à chaque lacet : [case où il quitte le sentier, case où il le rejoint, combien de cases].
  var RACCOURCIS = [[13, 19, 3], [26, 32, 3], [36, 42, 3]], NOMS = ['le pont de lianes', 'l’échelle de corail', 'la corde du singe'];
  // Les cases : { i, x, z, y, q: type, h: [plus haut], b: [plus bas], d: pas jusqu'au bateau par le chemin le plus court, br: numéro du raccourci ou -1 }
  function relier(L, a, b) { L[a].h.push(b); L[b].b.push(a); }
  function sentier() {
    var L = [], i; for (i = 0; i <= N; i++) { var p = surTrace(TRACE.total * i / N); L.push({ i: i, x: p[0], z: p[1], y: 0, q: 'sable', h: [], b: [], br: -1, d: 0 }); } for (i = 0; i < N; i++) relier(L, i, i + 1);
    RACCOURCIS.forEach(function (r, n) { var a = L[r[0]], b = L[r[1]], av = r[0], k; for (k = 1; k <= r[2]; k++) { var u = k / (r[2] + 1), c = { i: L.length, x: mix(a.x, b.x, u), z: mix(a.z, b.z, u), y: 0, q: 'sable', h: [], b: [], br: n, d: 0 }; L.push(c); relier(L, av, c.i); av = c.i; } relier(L, av, r[1]); });
    L.forEach(function (c) { c.y = brut(c.x, c.z); }); L[N].y = 15; for (var t = 0; t < 3; t++) for (i = 1; i < N; i++) L[i].y = (L[i - 1].y + L[i].y * 2 + L[i + 1].y) / 4; L[0].y = Math.max(0.7, L[0].y);
    RACCOURCIS.forEach(function (r, n) { var g = L.filter(function (c) { return c.br === n; }); g.forEach(function (c, k) { c.y = mix(L[r[0]].y, L[r[1]].y, (k + 1) / (g.length + 1)); }); });
    var file = [0], vu = { 0: 1 }; while (file.length) { var c = L[file.shift()]; c.h.forEach(function (j) { if (!vu[j]) { vu[j] = 1; L[j].d = c.d + 1; file.push(j); } }); } return L;
  }
  // Les cases spéciales. vert : le geyser te propulse de 3 cases dans ton sens. rouge : la case cède, 3 cases en arrière. coffre : un objet.
  // Chaque raccourci gagne deux cases et en ont deux rouges sur trois ; le grand tour qu'ils évitent a un geyser et un coffre.
  function ile(graine) {
    var h = suite(graine * 7 + 13), L = sentier(), Z = [[2, 12], [20, 25], [33, 35], [43, 46]]; function pose(l, q, n) { l = melanger(l.filter(function (i) { return L[i].q === 'sable'; }), h); for (var k = 0; k < l.length && n > 0; k++) { var i = l[k]; if (q === 'rouge' && L[i].h.concat(L[i].b).some(function (j) { return L[j].q === 'rouge'; })) continue; L[i].q = q; n--; } }
    function plage(a, b) { var l = []; for (var i = a; i <= b; i++) l.push(i); return l; }
    RACCOURCIS.forEach(function (r, n) { var tour = plage(r[0] + 1, r[1] - 1), g = L.filter(function (c) { return c.br === n; }); pose(tour, 'vert', 1); pose(tour, 'coffre', 1); g[0].q = 'rouge'; g[2].q = 'rouge'; if (h() < 0.5) { g[1].q = 'coffre'; } });
    pose(plage(Z[0][0], Z[0][1]), 'rouge', 3); pose(plage(Z[0][0], Z[0][1]), 'vert', 2); pose(plage(Z[0][0], Z[0][1]), 'coffre', 3); pose(plage(Z[1][0], Z[1][1]), 'rouge', 2); pose(plage(Z[1][0], Z[1][1]), 'vert', 1); pose(plage(Z[1][0], Z[1][1]), 'coffre', 1); pose(plage(Z[2][0], Z[2][1]), 'coffre', 1); pose(plage(Z[3][0], Z[3][1]), 'rouge', 1); pose(plage(Z[3][0], Z[3][1]), 'coffre', 1); pose(plage(Z[3][0], Z[3][1]), 'vert', 1);
    return L;
  }

  // ---------- les pas ----------
  // sens 1 : vers le sommet, -1 : vers le bateau. voies : à chaque embranchement rencontré, 0 le grand tour, 1 le raccourci.
  function suivant(L, i, sens, voie) { var l = sens > 0 ? L[i].h : L[i].b; return l.length ? l[Math.min(voie || 0, l.length - 1)] : -1; }
  // Le chemin de n pas depuis i. stop(case) arrête dessus, mur(case) empêche d'y entrer. Rend [i, …].
  function chemin(L, i, sens, n, voies, stop, mur) { var r = [i], k = 0; if (stop && stop(i)) return r; while (n-- > 0) { var l = sens > 0 ? L[i].h : L[i].b, v = 0; if (l.length > 1) v = +(voies || '')[k++] || 0; var j = suivant(L, i, sens, v); if (j < 0 || mur && mur(j)) break; r.push(i = j); if (stop && stop(i)) break; } return r; }
  // Toutes les façons de faire n pas : ['', '0', '01'…], une par chemin différent.
  function voies(L, i, sens, n, stop, mur) { var r = []; (function aller(v) { var c = chemin(L, i, sens, n, v, stop, mur), f = 0; c.slice(0, -1).forEach(function (j) { if ((sens > 0 ? L[j].h : L[j].b).length > 1) f++; }); if (f > v.length) { aller(v + '0'); aller(v + '1'); } else r.push({ v: v, c: c }); })(''); return r; }

  // ---------- les dés ----------
  // Le mini-jeu donne le deuxième dé. En moyenne : or 5, argent 3,5, bronze 2 ; le dé de bois, que tout le monde lance, 3,5.
  var DES = { bois: [1, 2, 3, 4, 5, 6], or: [4, 4, 5, 5, 6, 6], argent: [2, 3, 3, 4, 4, 5], bronze: [1, 1, 2, 2, 3, 3] };
  // Le premier a l'or, le dernier le seul dé de bois ; entre les deux, la première moitié a l'argent, l'autre le bronze. À deux, le second garde le bronze : l'écart ferait la partie à lui seul.
  function des(place, n) { return place === 1 ? 'or' : n === 2 ? 'bronze' : place >= n ? null : place - 1 <= (n - 1) / 2 ? 'argent' : 'bronze'; }

  var OBJETS = { grappin: { nom: 'Grappin', icone: '🪝', texte: 'Trois pas de plus, ajoutés à tes dés.' }, noix: { nom: 'Noix de coco', icone: '🥥', texte: 'Fait reculer de trois cases un rival à neuf cases au plus.' }, masque: { nom: 'Masque de bois', icone: '🗿', texte: 'Encaisse tout seul la prochaine noix, case rouge ou bombe.' } };
  return { N: N, REGLES: REGLES, TRACE: TRACE, RACCOURCIS: RACCOURCIS, NOMS: NOMS, DES: DES, OBJETS: OBJETS, borne: borne, mix: mix, doux: doux, suite: suite, melanger: melanger, brut: brut, profil: profil, surTrace: surTrace, ile: ile, sentier: sentier, suivant: suivant, chemin: chemin, voies: voies, des: des };
})();
if (typeof globalThis !== 'undefined') globalThis.CoquilleIle = CoquilleIle;
