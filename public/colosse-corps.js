// Colosse : le corps des trois géants. Le même code tourne sur le PC (où sont les prises, qui peut sauter où) et sur les écrans (qui sculptent
// le géant à partir des mêmes formes). Unité : le mètre, à l'échelle du jeu. x va de gauche à droite sur la télé, y monte, z vient vers nous.
// Tout est décrit dans la pose de repos ; quand le géant bouge, ses prises et ses grimpeurs suivent sa peau.
(function (racine) {
  // Les os : nom, parent, place de l'articulation au repos. g = à gauche sur la télé.
  var OS = [['bassin', -1, 0, 1.5, -1], ['ventre', 0, 0, 4.4, -0.6], ['torse', 1, 0, 8, -0.3], ['cou', 2, 0, 12.2, 0], ['tete', 3, 0, 13.6, 0.4], ['machoire', 4, 0, 13.7, 1],
    ['brasG', 2, -6, 11, 0], ['avantG', 6, -11, 8.2, 1.4], ['mainG', 7, -12.6, 2.7, 3.2], ['brasD', 2, 6, 11, 0], ['avantD', 9, 11, 8.2, 1.4], ['mainD', 10, 12.6, 2.7, 3.2]];
  var N = {}; OS.forEach(function (o, i) { N[o[0]] = i; });
  // Une forme : ['e', os, x, y, z, rx, ry, rz] une boule étirée ; ['c', os, x1, y1, z1, x2, y2, z2, r1, r2] un boudin. Les bras sont symétriques (`deux`).
  function deux(l) { var r = []; l.forEach(function (f) { r.push(f); var m = f.slice(); m[1] = f[1] + 3; m[2] = -f[2]; if (f[0] === 'c') m[5] = -f[5]; r.push(m); }); return r; }
  function bras(e, h, a, m) { // épaule, haut du bras, avant-bras, main : les grosseurs font le caractère
    return deux([['e', N.brasG, -6.3, 11.1, 0, e, e * 0.92, e * 0.95], ['c', N.brasG, -6.6, 10.8, 0, -10.8, 8.4, 1.3, h, h * 0.86], ['c', N.avantG, -11, 8.2, 1.4, -12.4, 3.4, 2.9, a * 0.84, a],
      ['e', N.mainG, -12.7, 1.5, 3.5, m * 1.12, m * 0.8, m], ['c', N.mainG, -14.2, 1.2, 4.6, -14.6, 0.4, 5.6, 0.75, 0.6], ['c', N.mainG, -12.8, 1.1, 5, -12.9, 0.3, 6.1, 0.8, 0.62], ['c', N.mainG, -11.4, 1.2, 4.7, -11.1, 0.4, 5.7, 0.75, 0.6], ['c', N.mainG, -10.9, 1.9, 3.4, -10, 0.6, 4.2, 0.7, 0.55]]);
  }
  var FORMES = [
    // Vieux-Mousse : un troll de pierre, large, le ventre rond, la barbe de mousse.
    [['e', N.bassin, 0, 0.8, -1, 6, 3.4, 4], ['e', N.ventre, 0, 5, -0.2, 5.1, 4.3, 4], ['e', N.torse, 0, 9.5, -0.1, 5.9, 3.5, 3.5], ['e', N.torse, -2.5, 9.6, 1.5, 2.6, 2, 2], ['e', N.torse, 2.5, 9.6, 1.5, 2.6, 2, 2], ['c', N.cou, 0, 11.6, 0, 0, 13.6, 0.4, 2.7, 2.4],
      ['e', N.tete, 0, 15.3, 0.5, 3.3, 2.8, 2.9], ['e', N.tete, 0, 16.2, 2.3, 2.7, 0.75, 1.1], ['e', N.tete, 0, 14.9, 3.4, 0.85, 0.95, 0.9], ['e', N.tete, -3.2, 15.2, 0.2, 0.75, 1.1, 0.6], ['e', N.tete, 3.2, 15.2, 0.2, 0.75, 1.1, 0.6], ['e', N.machoire, 0, 13.3, 1.7, 2.5, 1.15, 1.9]].concat(bras(2.7, 2.1, 2.1, 2.3)),
    // Dame Marée : plus fine de taille, des épaules en coquille, un crâne haut.
    [['e', N.bassin, 0, 0.6, -1, 6.6, 2.6, 4.2], ['e', N.ventre, 0, 4.8, -0.2, 4.1, 4.4, 3.4], ['e', N.torse, 0, 9.3, 0, 5.4, 3.5, 3.4], ['e', N.torse, 0, 10.6, 1.6, 3.6, 1.5, 1.8], ['c', N.cou, 0, 11.6, 0, 0, 13.6, 0.4, 2.2, 2],
      ['e', N.tete, 0, 15.5, 0.2, 2.9, 3, 2.9], ['e', N.tete, 0, 14.6, 1.7, 2.5, 1.7, 1.8], ['e', N.tete, -2.7, 16.4, 0.2, 0.9, 1.6, 1.4], ['e', N.tete, 2.7, 16.4, 0.2, 0.9, 1.6, 1.4], ['e', N.machoire, 0, 13.3, 1.7, 2, 1, 1.6]].concat(bras(3.2, 1.8, 2, 2.4)),
    // Père Braise : un torse en enclume, des avant-bras énormes, un front bas.
    [['e', N.bassin, 0, 0.4, -1, 6.2, 2.8, 4], ['e', N.ventre, 0, 4.9, -0.3, 4.4, 4.2, 3.6], ['e', N.torse, 0, 9.4, 0, 6.3, 3.3, 3.6], ['e', N.torse, -2.9, 10, 1.6, 2.8, 1.8, 2], ['e', N.torse, 2.9, 10, 1.6, 2.8, 1.8, 2], ['c', N.cou, 0, 11.6, 0, 0, 13.4, 0.5, 3, 2.5],
      ['e', N.tete, 0, 15.1, 0.5, 3, 2.7, 2.8], ['e', N.tete, 0, 16, 2.5, 2.8, 0.8, 1], ['e', N.machoire, 0, 13.1, 1.9, 2.7, 1.3, 2]].concat(bras(2.6, 2, 2.5, 2.6)),
  ];
  function dist(f, x, y, z) {
    if (f[0] === 'e') { var a = (x - f[2]) / f[5], b = (y - f[3]) / f[6], c = (z - f[4]) / f[7], k = Math.sqrt(a * a + b * b + c * c); a /= f[5]; b /= f[6]; c /= f[7]; var q = Math.sqrt(a * a + b * b + c * c); return q < 1e-6 ? -Math.min(f[5], f[6], f[7]) : k * (k - 1) / q; }
    var dx = f[5] - f[2], dy = f[6] - f[3], dz = f[7] - f[4], px = x - f[2], py = y - f[3], pz = z - f[4], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); px -= dx * t; py -= dy * t; pz -= dz * t; return Math.sqrt(px * px + py * py + pz * pz) - (f[8] + (f[9] - f[8]) * t);
  }
  // Union fondue des formes : négatif à l'intérieur.
  var FONDU = 0.9;
  function volume(c, x, y, z) { var F = FORMES[c], d = 1e9, i; for (i = 0; i < F.length; i++) { var e = dist(F[i], x, y, z); if (e - d > FONDU) continue; if (d - e > FONDU) { d = e; continue; } var h = Math.max(0, FONDU - Math.abs(d - e)) / FONDU; d = Math.min(d, e) - h * h * FONDU * 0.25; } return d; }
  // Où est la peau, de face, à cet endroit ? Null si le géant n'est pas là.
  function peau(c, x, y) { var z = 9, d, i; for (i = 0; i < 60; i++) { d = volume(c, x, y, z); if (d < 0.02) return z; z -= Math.max(0.03, d * 0.8); if (z < -4) return null; } return z > -3 ? z : null; }
  function normale(c, x, y, z) { var e = 0.12, a = volume(c, x + e, y, z) - volume(c, x - e, y, z), b = volume(c, x, y + e, z) - volume(c, x, y - e, z), k = volume(c, x, y, z + e) - volume(c, x, y, z - e), l = Math.sqrt(a * a + b * b + k * k) || 1; return [a / l, b / l, k / l]; }
  // À quels os tient ce point : quatre au plus, le plus proche en premier. Rend [os, poids, os, poids…].
  function attaches(c, x, y, z) {
    var p = [], F = FORMES[c], i, s = 0, l = []; for (i = 0; i < F.length; i++) { var w = Math.exp(-Math.max(0, dist(F[i], x, y, z) + 0.3) * 2.6); p[F[i][1]] = Math.max(p[F[i][1]] || 0, w); }
    for (i = 0; i < OS.length; i++) if (p[i] > 1e-6) l.push([i, p[i]]); l.sort(function (a, b) { return b[1] - a[1]; }); if (!l.length) return [N.ventre, 1, 0, 0, 0, 0, 0, 0]; l = l.slice(0, 4).filter(function (q) { return q[1] > l[0][1] * 0.04; }); l.forEach(function (q) { s += q[1]; });
    var r = []; for (i = 0; i < 4; i++) r.push(l[i] ? l[i][0] : 0, l[i] ? l[i][1] / s : 0); return r;
  }

  // ---------- les prises ----------
  // Trois voies : le bras gauche, le ventre, le bras droit. Elles se rejoignent aux épaules, puis au cou. x, y ; r = repos (une corniche où l'on reprend des forces).
  var COURONNE = 0, PORTEE = 3.7, SOL = 0;
  function voie(l) { return l.map(function (q) { return { x: q[0], y: q[1], r: !!q[2] }; }); }
  function miroir(l) { return l.concat(l.map(function (q) { return [-q[0], q[1], q[2]]; })); }
  var PRISES = [
    // Vieux-Mousse : le ventre est direct mais sans repos ; les bras sont plus longs, avec une corniche au coude.
    voie([[0, 18.4]].concat(miroir([[-12.8, 2.4], [-11.3, 3.8], [-13.2, 4.7], [-11.6, 5.9], [-12.6, 7.4], [-10.6, 8.9, 1], [-9.2, 7.6], [-8.6, 10], [-6.9, 8.9], [-6.6, 12.9, 1], [-4.6, 11.6], [-3.3, 2.3], [-1.7, 3.9], [-3.9, 4.7], [-2.3, 6.2], [-4.6, 7], [-1.3, 8], [-3.3, 8.9], [-1.6, 10.3], [-2.4, 12.6], [-3.2, 14.6], [-2.1, 16.6]]), [[0, 5.4], [0, 12.2]])),
    // Dame Marée : une taille étroite, donc un passage serré au ventre, et de larges épaules où l'on se bouscule.
    voie([[0, 18.7]].concat(miroir([[-12.8, 2.6], [-11.4, 4.1], [-13, 5.2], [-11.4, 6.6], [-12.2, 8.1, 1], [-10, 8.4], [-9.2, 10.4], [-7.6, 8.8], [-7.6, 12.6], [-5.6, 13.1, 1], [-5.4, 10.7], [-3.6, 1.9], [-1.6, 3.2], [-2.7, 5], [-1.1, 6.6], [-3.2, 7.4], [-2, 9], [-4, 9.1], [-1.7, 11], [-2, 13.1], [-2.7, 15], [-1.7, 17]]), [[0, 4.8], [0, 12.3]])),
    // Père Braise : peu de prises sur le ventre brûlant, un repos au milieu du torse où tout le monde se retrouve.
    voie([[0, 18]].concat(miroir([[-13, 2.7], [-11.5, 4], [-13.8, 4.9], [-12, 5.9], [-13, 7.4], [-11.2, 8.8, 1], [-9.6, 7.8], [-8.9, 10], [-7, 8.6], [-6.6, 12.6, 1], [-4.8, 11.4], [-4, 2.4], [-2, 3.4], [-3.4, 5.6], [-1.4, 6], [-4.4, 7.8], [-2.2, 8.6], [-3.2, 10.2], [-2.6, 12.6], [-2.6, 14.6], [-2, 16.4]]), [[0, 4.5], [0, 10.2, 1], [0, 12.4]])),
  ];
  var ZONES = ['bras gauche', 'torse', 'bras droit'];
  PRISES.forEach(function (P, c) {
    P.forEach(function (p, i) { p.i = i; p.zone = Math.abs(p.x) > 5 ? (p.x < 0 ? 0 : 2) : 1; });
    // La carte des sauts : le nombre de bonds jusqu'à la couronne, depuis chaque prise.
    P.forEach(function (p) { p.voisins = P.filter(function (q) { return q !== p && Math.hypot(q.x - p.x, q.y - p.y) <= PORTEE; }).map(function (q) { return q.i; }); p.loin = 99; });
    P[COURONNE].loin = 0; for (var f = [COURONNE], k = 0; k < f.length; k++) P[f[k]].voisins.forEach(function (v) { if (P[v].loin === 99) { P[v].loin = P[f[k]].loin + 1; f.push(v); } }); void c;
  });
  // La prise visée depuis (x, y) quand on tire dans la direction (dx, dy), longueur 0 à 1. libre(i) dit si on peut y aller. -1 si rien.
  function viser(c, x, y, dx, dy, libre, ici) {
    var l = Math.hypot(dx, dy); if (l < 0.12) return -1; var P = PRISES[c], ux = dx / l, uy = dy / l, d0 = 1.3 + 2.2 * Math.min(1, l), mieux = -1, note = 1e9, i;
    for (i = 0; i < P.length; i++) { if (i === ici || !libre(i)) continue; var ax = P[i].x - x, ay = P[i].y - y, d = Math.hypot(ax, ay); if (d > PORTEE || d < 0.3) continue; var cos = (ax * ux + ay * uy) / d; if (cos < 0.62) continue; var ex = ax - ux * d0, ey = ay - uy * d0, n = Math.hypot(ex, ey) + (1 - cos) * 5; if (n < note) { note = n; mieux = i; } }
    return mieux;
  }
  racine.ColosseCorps = { OS: OS, N: N, FORMES: FORMES, volume: volume, peau: peau, normale: normale, attaches: attaches, PRISES: PRISES, ZONES: ZONES, COURONNE: COURONNE, PORTEE: PORTEE, SOL: SOL, viser: viser };
})(typeof window !== 'undefined' ? window : globalThis);
