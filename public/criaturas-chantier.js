// Criaturas, le chantier : de quoi sculpter un monstre. On pose des os, on les habille de chair (des formes qui se fondent), on creuse une gueule, puis on ajoute ce qui est dur : cornes, dents, griffes, yeux, ailes.
// Rien ici ne connaît de monstre particulier : les treize corps sont dans criaturas-corps.js. Aucun fichier de modèle, tout est calculé sur place, en petits morceaux pour ne jamais figer l'image.
var CriaturasChantier = (function () {
  var V = CriaturasVoix, borne = V.borne;
  function mix(a, b, u) { return a + (b - a) * u; }
  function doux(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }
  function long(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function norme(a) { var l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function plus(a, b, k) { k = k === undefined ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function moins(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function point(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function entre(a, b, u) { return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)]; }
  // Tourne un point autour de x, puis y, puis z.
  function tourne(p, rx, ry, rz) { var x = p[0], y = p[1], z = p[2], c, s, t; if (rx) { c = Math.cos(rx); s = Math.sin(rx); t = y * c - z * s; z = y * s + z * c; y = t; } if (ry) { c = Math.cos(ry); s = Math.sin(ry); t = x * c + z * s; z = z * c - x * s; x = t; } if (rz) { c = Math.cos(rz); s = Math.sin(rz); t = x * c - y * s; y = x * s + y * c; x = t; } return [x, y, z]; }

  // finesse : 1 pour la télé, 0,55 environ pour un téléphone.
  function Chantier(finesse) {
    var C = { os: [], formes: [], creux: [], dur: Pile(), yeux: [], voiles: Pile(), noms: {}, finesse: finesse || 1, greffe: null };

    // ---------- les os ----------
    C.osseler = function (nom, parent, p) { var i = C.os.length; C.os.push({ nom: nom, p: p, parent: parent === null || parent === undefined ? -1 : typeof parent === 'string' ? C.noms[parent] : parent }); C.noms[nom] = i; return i; };
    function idOs(o) { return typeof o === 'string' ? C.noms[o] : o; }

    // ---------- la chair ----------
    // k : à quel point elle fond dans le reste. teinte : 0 la peau, 1 la seconde couleur. dur : cette forme n'est pas de la chair molle (sabot, bec), elle ne se rase pas.
    C.boule = function (os, c, r, o) { o = o || {}; if (typeof r === 'number') r = [r, r, r]; var f = { t: 0, os: idOs(os), c: c, r: r, k: o.k === undefined ? 0.12 : o.k, arc: o.arc || 0, teinte: o.teinte || 0, tour: o.tour || null, bout: o.bout || 0, greffe: C.greffe ? 1 : 0 }; f.m = Math.max(r[0], r[1], r[2]) + Math.abs(f.arc) * r[0] * r[0]; f.a = f.b = c; C.formes.push(f); return f; };
    C.cone = function (os, a, b, ra, rb, o) { o = o || {}; var f = { t: 1, os: idOs(os), a: a, b: b, ra: ra, rb: rb, k: o.k === undefined ? 0.09 : o.k, teinte: o.teinte || 0, bout: o.bout || 0, fin: o.fin === undefined ? -1 : idOs(o.fin), libre: !!o.libre, greffe: C.greffe ? 1 : 0 }; f.m = Math.max(ra, rb); C.formes.push(f); return f; };
    // Une bouche se creuse à la fin, dans tout le reste. ici : on creuse seulement ce qui est déjà posé (le dessous d'un chapeau, d'une cloche, d'une carapace).
    C.creuser = function (c, r, o) { o = o || {}; (o.ici ? C.formes : C.creux).push({ t: 0, c: c, r: r, a: c, b: c, k: o.k === undefined ? 0.04 : o.k, arc: o.arc || 0, m: Math.max(r[0], r[1], r[2]) + Math.abs(o.arc || 0) * r[0] * r[0], moins: true, teinte: 0, bout: 0 }); };
    function distance(f, x, y, z) {
      if (f.t) { var ax = f.b[0] - f.a[0], ay = f.b[1] - f.a[1], az = f.b[2] - f.a[2], u = borne(((x - f.a[0]) * ax + (y - f.a[1]) * ay + (z - f.a[2]) * az) / (ax * ax + ay * ay + az * az + 1e-9), 0, 1), dx = x - f.a[0] - ax * u, dy = y - f.a[1] - ay * u, dz = z - f.a[2] - az * u; f.u = u; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (f.ra + (f.rb - f.ra) * u); }
      var px = x - f.c[0], py = y - f.c[1], pz = z - f.c[2]; if (f.tour) { var q = tourne([px, py, pz], -f.tour[0], -f.tour[1], -f.tour[2]); px = q[0]; py = q[1]; pz = q[2]; } if (f.arc) py -= f.arc * px * px;
      var a = px / f.r[0], b = py / f.r[1], c = pz / f.r[2], k0 = Math.sqrt(a * a + b * b + c * c), d = a / f.r[0], e = b / f.r[1], g = c / f.r[2], k1 = Math.sqrt(d * d + e * e + g * g); return k1 < 1e-6 ? -Math.min(f.r[0], f.r[1], f.r[2]) : k0 * (k0 - 1) / k1;
    }
    function fondre(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
    // La distance à la peau, creux compris si avec est vrai. Négative à l'intérieur.
    C.champ = function (x, y, z, avec) { var d = 9, i; for (i = 0; i < C.formes.length; i++) { var f = C.formes[i], k = Math.max(1e-4, f.k); d = f.moins ? -fondre(-d, distance(f, x, y, z), k) : fondre(d, distance(f, x, y, z), k); } if (avec) for (i = 0; i < C.creux.length; i++) d = -fondre(-d, distance(C.creux[i], x, y, z), Math.max(1e-4, C.creux[i].k)); return d; };
    C.normale = function (p, avec) { var e = 0.012, d = C.champ(p[0], p[1], p[2], avec); return norme([C.champ(p[0] + e, p[1], p[2], avec) - d, C.champ(p[0], p[1] + e, p[2], avec) - d, C.champ(p[0], p[1], p[2] + e, avec) - d]); };
    // De l'intérieur vers dehors : où la peau est-elle dans cette direction ?
    C.peau = function (org, dir, avec) { dir = norme(dir); var t = 0, i, d, pas; for (i = 0; i < 90; i++) { d = C.champ(org[0] + dir[0] * t, org[1] + dir[1] * t, org[2] + dir[2] * t, avec); if (d > -0.002) break; pas = Math.max(0.012, -d * 0.8); t += pas; } return plus(org, dir, t); };

    // ---------- ce qui est dur : cornes, dents, griffes, piquants ----------
    // Un tube le long d'une ligne de points. os : un os, ou une fonction de la place u quand il suit une toile. teintes : couleur du pied et du bout. o : { cotes, plat, lum, ferme, tors }.
    C.tube = function (os, pts, rayons, teintes, o) {
      o = o || {}; C.dur.ancre = o.ancre || pts[0]; var n = pts.length, m = o.cotes || (C.finesse > 0.8 ? 8 : 6), P = C.dur, base = P.n, i, k, N = null, d, porte = typeof os === 'function' ? os : null; os = porte ? 0 : idOs(os);
      for (i = 0; i < n; i++) {
        d = norme(moins(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (!N) N = norme(croix(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); else N = norme(plus(N, d, -point(N, d))); var B = croix(d, N), u = i / (n - 1); if (porte) os = porte(u); var r = typeof rayons === 'function' ? rayons(u) : rayons[i], c = typeof teintes === 'function' ? teintes(u) : melange(teintes[0], teintes[1] || teintes[0], u);
        for (k = 0; k < m; k++) { var a = k / m * 6.28319 + (o.tors || 0) * u, ca = Math.cos(a), sa = Math.sin(a) * (o.plat || 1), rr = r * (o.cannelure ? 1 + 0.14 * Math.cos(a * o.cannelure) : 1), v = [N[0] * ca + B[0] * sa, N[1] * ca + B[1] * sa, N[2] * ca + B[2] * sa]; P.sommet(plus(pts[i], v, rr), norme(v), c, os, o.lum ? (typeof o.lum === 'function' ? o.lum(u) : o.lum) : 0); }
      }
      for (i = 0; i < n - 1; i++) for (k = 0; k < m; k++) { var q = base + i * m + k, w = base + i * m + (k + 1) % m; P.face(q, w, q + m); P.face(w, w + m, q + m); }
      if (o.ferme) { d = norme(moins(pts[n - 1], pts[n - 2])); var bout = P.sommet(plus(pts[n - 1], d, (typeof rayons === 'function' ? rayons(1) : rayons[n - 1]) * 0.6), d, typeof teintes === 'function' ? teintes(1) : teintes[1] || teintes[0], os, 0); for (k = 0; k < m; k++) P.face(base + (n - 1) * m + k, base + (n - 1) * m + (k + 1) % m, bout); }
    };
    // Une pointe qui part de p vers dir, et se courbe vers courbe.
    C.pointe = function (os, p, dir, l, r, teintes, o) { o = o || {}; dir = norme(dir); var n = o.pas || (C.finesse > 0.8 ? 6 : 4), pts = [], i, c = o.courbe || [0, 0, 0]; for (i = 0; i <= n; i++) { var u = i / n; pts.push([p[0] + (dir[0] * u + c[0] * u * u) * l, p[1] + (dir[1] * u + c[1] * u * u) * l, p[2] + (dir[2] * u + c[2] * u * u) * l]); } C.tube(os, pts, function (u) { return r * Math.pow(1 - u, o.fil || 0.72) + 0.002; }, teintes, o); return pts[n]; };
    C.bille = function (os, p, r, teinte, o) { o = o || {}; C.dur.ancre = p; if (typeof r === 'number') r = [r, r, r]; os = idOs(os); var a = o.fin || (C.finesse > 0.8 ? 10 : 7), b = Math.round(a * 0.7), P = C.dur, base = P.n, i, k; for (i = 0; i <= b; i++) for (k = 0; k <= a; k++) { var f = i / b * Math.PI, t = k / a * 6.28319, v = [Math.sin(f) * Math.cos(t), Math.cos(f), Math.sin(f) * Math.sin(t)], q = [v[0] * r[0], v[1] * r[1] * (o.dome && v[1] < 0 ? 0.25 : 1), v[2] * r[2]], w = norme([v[0] / r[0], v[1] / r[1], v[2] / r[2]]); if (o.tour) { q = tourne(q, o.tour[0], o.tour[1], o.tour[2]); w = tourne(w, o.tour[0], o.tour[1], o.tour[2]); } P.sommet(plus(p, q), w, typeof teinte === 'function' ? teinte(v) : teinte, os, o.lum || 0); } for (i = 0; i < b; i++) for (k = 0; k < a; k++) { var s = base + i * (a + 1) + k; P.face(s, s + 1, s + a + 1); P.face(s + 1, s + a + 2, s + a + 1); } };
    // Une plaque en forme de feuille, dressée le long de haut, à plat dans le plan (haut, cote).
    C.plaque = function (os, p, haut, cote, l, w, ep, teintes, o) { o = o || {}; C.dur.ancre = p; haut = norme(haut); cote = norme(plus(cote, haut, -point(cote, haut))); var face = croix(haut, cote), P = C.dur, base = P.n, n = 5, i; os = idOs(os); for (i = 0; i <= n; i++) { var u = i / n, larg = o.carre ? w * (0.86 + 0.14 * Math.sin(u * 2.6)) * (u > 0.9 ? 0.72 : 1) : w * Math.sin(Math.pow(u * 0.86 + 0.14, 0.75) * Math.PI) * (o.pointu ? 1 - u * 0.35 : 1), m = plus(p, haut, l * u), c = melange(teintes[0], teintes[1], u), e = ep * (1 - u * (o.carre ? 0.35 : 0.8)); [[-1, 0], [0, 1], [1, 0], [0, -1]].forEach(function (q) { P.sommet(plus(plus(m, cote, q[0] * larg), face, q[1] * e), norme(plus([cote[0] * q[0] * 0.5, cote[1] * q[0] * 0.5, cote[2] * q[0] * 0.5], face, q[1] || 0.01)), c, os, o.lum || 0); }); } for (i = 0; i < n; i++) for (var k = 0; k < 4; k++) { var a = base + i * 4 + k, b = base + i * 4 + (k + 1) % 4; P.face(a, b, a + 4); P.face(b, b + 4, a + 4); } if (o.carre) { a = base + n * 4; P.face(a, a + 1, a + 2); P.face(a, a + 2, a + 3); } };

    // ---------- les yeux ----------
    // Un œil : une bille que la peinture (criaturas-corps.js) partage en blanc, iris, pupille et paupières. cote : -1 à gauche, 1 à droite, 0 au milieu.
    C.oeil = function (os, p, r, dir, cote) { C.yeux.push({ os: idOs(os), p: p, r: r, dir: norme(dir), cote: cote || 0, g: C.yeux.length }); };

    // ---------- les toiles : ailes, nageoires, voiles, oreilles fines ----------
    // f(u, v) donne un point, une couleur, des poids [[os, part], …], et la lumière qui passe au travers.
    C.toile = function (nu, nv, f) { var P = C.voiles, base = P.n, i, k, g = []; P.ancre = f(0, 0.5).p; for (i = 0; i <= nu; i++) for (k = 0; k <= nv; k++) g.push(f(i / nu, k / nv)); for (i = 0; i <= nu; i++) for (k = 0; k <= nv; k++) { var a = g[Math.max(0, i - 1) * (nv + 1) + k].p, b = g[Math.min(nu, i + 1) * (nv + 1) + k].p, c = g[i * (nv + 1) + Math.max(0, k - 1)].p, d = g[i * (nv + 1) + Math.min(nv, k + 1)].p, s = g[i * (nv + 1) + k]; P.sommet(s.p, norme(croix(moins(b, a), moins(d, c))), s.c, s.os, s.l === undefined ? 1 : s.l); } for (i = 0; i < nu; i++) for (k = 0; k < nv; k++) { var q = base + i * (nv + 1) + k; P.face(q, q + nv + 1, q + 1); P.face(q + 1, q + nv + 1, q + nv + 2); } };

    // ---------- la sculpture ----------
    // Un générateur : on lui redonne la main entre deux images. À la fin, C.maille contient les sommets de la peau.
    C.sculpter = function* (cible) {
      var i, j, k, mn = [9, 9, 9], mx = [-9, -9, -9], M = 0.16; C.formes.forEach(function (f) { if (f.moins) return; for (i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], f.a[i] - f.m, f.b[i] - f.m); mx[i] = Math.max(mx[i], f.a[i] + f.m, f.b[i] + f.m); } }); for (i = 0; i < 3; i++) { mn[i] -= 0.1; mx[i] += 0.1; }
      // Assez de cases pour que les pattes les plus fines existent, jamais plus que le budget.
      var vol = (mx[0] - mn[0]) * (mx[1] - mn[1]) * (mx[2] - mn[2]), h = Math.max(Math.cbrt(vol / (cible || 210000)), 0.024), nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1, F = new Float32Array(nx * ny * nz).fill(0.4), X = nx, XY = nx * ny;
      function passe(f, signe) {
        var m = f.m + M, a = [0, 1, 2].map(function (q) { return Math.max(0, Math.floor((Math.min(f.a[q], f.b[q]) - m - mn[q]) / h)); }), b = [Math.min(nx - 1, Math.ceil((Math.max(f.a[0], f.b[0]) + m - mn[0]) / h)), Math.min(ny - 1, Math.ceil((Math.max(f.a[1], f.b[1]) + m - mn[1]) / h)), Math.min(nz - 1, Math.ceil((Math.max(f.a[2], f.b[2]) + m - mn[2]) / h))], kk = Math.max(1e-4, f.k), x, y, z, d, q, e;
        for (z = a[2]; z <= b[2]; z++) for (y = a[1]; y <= b[1]; y++) for (x = a[0], q = z * XY + y * X + x; x <= b[0]; x++, q++) { d = distance(f, mn[0] + x * h, mn[1] + y * h, mn[2] + z * h); if (d > 0.4) continue; if (signe > 0) { e = F[q] - d; e = kk - (e < 0 ? -e : e); if (e < 0) e = 0; e /= kk; F[q] = Math.min(F[q], d) - e * e * kk * 0.25; } else { d = -d; e = F[q] - d; e = kk - (e < 0 ? -e : e); if (e < 0) e = 0; e /= kk; F[q] = Math.max(F[q], d) + e * e * kk * 0.25; } }
      }
      for (i = 0; i < C.formes.length; i++) { passe(C.formes[i], C.formes[i].moins ? -1 : 1); if (i % 4 === 3) yield; } for (i = 0; i < C.creux.length; i++) passe(C.creux[i], -1); yield;
      function lire(x, y, z) { x = borne((x - mn[0]) / h, 0, nx - 1.001); y = borne((y - mn[1]) / h, 0, ny - 1.001); z = borne((z - mn[2]) / h, 0, nz - 1.001); var a = x | 0, b = y | 0, c = z | 0, u = x - a, v = y - b, w = z - c, q = c * XY + b * X + a; return ((F[q] * (1 - u) + F[q + 1] * u) * (1 - v) + (F[q + X] * (1 - u) + F[q + X + 1] * u) * v) * (1 - w) + ((F[q + XY] * (1 - u) + F[q + XY + 1] * u) * (1 - v) + (F[q + XY + X] * (1 - u) + F[q + XY + X + 1] * u) * v) * w; }
      var filet = mailler(F, nx, ny, nz), P = filet.p, I = filet.index, n = filet.n; for (i = 0; i < n; i++) for (k = 0; k < 3; k++) P[i * 3 + k] = mn[k] + P[i * 3 + k] * h; yield;

      // Chaque sommet : sa normale, l'ombre des plis, et les os qui le portent.
      var N = new Float32Array(n * 3), OM = new Float32Array(n), LP = new Float32Array(n), W = new Float32Array(n * 4), S = new Uint16Array(n * 4), Z = new Float32Array(n * 4), G = new Float32Array(n), e = h * 1.1, parts = new Float32Array(C.os.length), B = C.bouche;
      for (i = 0; i < n; i++) {
        var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g = norme([lire(x + e, y, z) - lire(x - e, y, z), lire(x, y + e, z) - lire(x, y - e, z), lire(x, y, z + e) - lire(x, y, z - e)]); N[i * 3] = g[0]; N[i * 3 + 1] = g[1]; N[i * 3 + 2] = g[2];
        var o = 0, dd; [0.06, 0.14, 0.27].forEach(function (d, w) { dd = Math.min(d, lire(x + g[0] * d, y + g[1] * d, z + g[2] * d)); o += Math.max(0, d - dd) / d * [0.42, 0.34, 0.24][w]; }); OM[i] = 1 - o * (1 - 0.25 * Math.max(0, g[1]));
        // La longueur du poil : court sur ce qui est mince, ras autour des yeux et de la bouche, et sous un chapeau.
        var ras = borne(-lire(x - g[0] * 0.13, y - g[1] * 0.13, z - g[2] * 0.13) / 0.1, 0.12, 1); for (j = 0; j < C.yeux.length; j++) { var oe = C.yeux[j], ox = x - oe.p[0], oy = y - oe.p[1], oz = z - oe.p[2]; ras = Math.min(ras, doux((Math.sqrt(ox * ox + oy * oy + oz * oz) / oe.r - 1.1) / 1.7)); } if (B) { ox = x - B.x; oy = y - B.y - B.arc * ox * ox; ras = Math.min(ras, 0.25 + doux((Math.hypot(ox / (B.l || 0.3), oy / 0.3, (z - (B.zs || z)) / 0.4) - 1) / 0.5)); } LP[i] = ras * (g[1] < -0.45 && C.court ? 0.15 : 1);
        var mini = 9, teinte = 0, bout = 0, greffe = 0, tw = 0; parts.fill(0); for (j = 0; j < C.formes.length; j++) { var f = C.formes[j]; if (f.moins) { f.d = 9; continue; } f.d = distance(f, x, y, z); f.v = f.u; if (f.d < mini) mini = f.d; }
        for (j = 0; j < C.formes.length; j++) { f = C.formes[j]; var p = Math.exp(-(f.d - mini) / 0.055); if (p < 0.004) continue; tw += p; teinte += p * f.teinte; greffe += p * f.greffe; if (f.t) { bout += p * f.bout * f.v; var par = C.os[f.os].parent, x1 = f.libre || par < 0 ? 0 : 0.5 * (1 - doux(f.v / 0.32)), x2 = f.fin >= 0 ? 0.5 * doux((f.v - 0.68) / 0.32) : 0; if (x1) parts[par] += p * x1; if (x2) parts[f.fin] += p * x2; parts[f.os] += p * (1 - x1 - x2); } else { parts[f.os] += p; bout += p * f.bout; } }
        // La mâchoire : ce qui est sous la bouche, devant la charnière, et pas plus bas que le menton.
        if (B && B.os !== undefined) { var sous = doux((B.y + B.arc * (x - B.x) * (x - B.x) - y + 0.02) / 0.07) * doux((z - B.charniere + 0.1) / 0.24) * doux((y - B.menton) / 0.16), tete = parts[B.tete]; if (sous > 0 && tete > 0) { parts[B.tete] -= tete * sous; parts[B.os] += tete * sous; } }
        var bou = 0; for (j = 0; j < C.creux.length; j++) bou = Math.max(bou, 1 - doux((Math.abs(distance(C.creux[j], x, y, z)) - 0.012) / 0.05)); Z[i * 4] = bou; Z[i * 4 + 1] = teinte / tw; Z[i * 4 + 2] = bout / tw; Z[i * 4 + 3] = greffe / tw;
        for (k = 0; k < 4; k++) { var best = -1, bv = 0.001; for (j = 0; j < parts.length; j++) if (parts[j] > bv) { bv = parts[j]; best = j; } if (best < 0) break; S[i * 4 + k] = best; W[i * 4 + k] = bv; parts[best] = 0; } var ws = W[i * 4] + W[i * 4 + 1] + W[i * 4 + 2] + W[i * 4 + 3] || 1; for (k = 0; k < 4; k++) W[i * 4 + k] /= ws;
        G[i] = C.ventre ? doux(0.5 - distance(C.ventre, x, y, z) / 0.16) : doux(g[2] * 0.8 - g[1] * 0.55 - 0.1); if (i % 700 === 699) yield;
      }
      C.maille = { n: n, p: new Float32Array(P), nor: N, ombre: OM, poil: LP, ventre: G, zones: Z, os: S, poids: W, index: I, boite: [mn, mx], h: h }; return C;
    };
    return C;
  }
  // La peau d'un champ de distances rangé dans une grille : un sommet par case qu'elle traverse, au milieu des arêtes coupées, et une face par arête coupée. Les sommets sont rendus en cases.
  function mailler(F, nx, ny, nz) {
    var X = nx, XY = nx * ny, id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], cx, cy, cz, n = 0, q;
    function quad(a, b, c, d, inv) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inv) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); }
    for (cz = 0; cz < nz - 1; cz++) for (cy = 0; cy < ny - 1; cy++) for (cx = 0; cx < nx - 1; cx++) {
      q = cz * XY + cy * X + cx; var f0 = F[q], f1 = F[q + 1], f2 = F[q + X], f3 = F[q + X + 1], f4 = F[q + XY], f5 = F[q + XY + 1], f6 = F[q + XY + X], f7 = F[q + XY + X + 1], s = (f0 < 0 ? 1 : 0) + (f1 < 0 ? 1 : 0) + (f2 < 0 ? 1 : 0) + (f3 < 0 ? 1 : 0) + (f4 < 0 ? 1 : 0) + (f5 < 0 ? 1 : 0) + (f6 < 0 ? 1 : 0) + (f7 < 0 ? 1 : 0); if (!s || s === 8) continue;
      var ex = 0, ey = 0, ez = 0, t = 0; if (f0 < 0 !== f1 < 0) { ex += f0 / (f0 - f1); t++; } if (f2 < 0 !== f3 < 0) { ex += f2 / (f2 - f3); ey++; t++; } if (f4 < 0 !== f5 < 0) { ex += f4 / (f4 - f5); ez++; t++; } if (f6 < 0 !== f7 < 0) { ex += f6 / (f6 - f7); ey++; ez++; t++; }
      if (f0 < 0 !== f2 < 0) { ey += f0 / (f0 - f2); t++; } if (f1 < 0 !== f3 < 0) { ex++; ey += f1 / (f1 - f3); t++; } if (f4 < 0 !== f6 < 0) { ey += f4 / (f4 - f6); ez++; t++; } if (f5 < 0 !== f7 < 0) { ex++; ey += f5 / (f5 - f7); ez++; t++; }
      if (f0 < 0 !== f4 < 0) { ez += f0 / (f0 - f4); t++; } if (f1 < 0 !== f5 < 0) { ex++; ez += f1 / (f1 - f5); t++; } if (f2 < 0 !== f6 < 0) { ey++; ez += f2 / (f2 - f6); t++; } if (f3 < 0 !== f7 < 0) { ex++; ey++; ez += f3 / (f3 - f7); t++; }
      id[q] = n++; P.push(cx + ex / t, cy + ey / t, cz + ez / t);
    }
    for (cz = 1; cz < nz - 1; cz++) for (cy = 1; cy < ny - 1; cy++) for (cx = 1; cx < nx - 1; cx++) { q = cz * XY + cy * X + cx; if (id[q] < 0) continue; var de = F[q] < 0; if (de !== F[q + 1] < 0) quad(id[q], id[q - X], id[q - X - XY], id[q - XY], !de); if (de !== F[q + X] < 0) quad(id[q], id[q - XY], id[q - 1 - XY], id[q - 1], !de); if (de !== F[q + XY] < 0) quad(id[q], id[q - 1], id[q - 1 - X], id[q - X], !de); }
    return { p: P, index: I, n: n };
  }
  // Une pile de sommets, avec leurs os. ancre : le point d'où pousse le morceau en cours, à la naissance. os : un numéro, ou [[os, part], …].
  function Pile() { var P = { n: 0, p: [], nor: [], ancres: [], ancre: [0, 0, 0], c: [], lum: [], os: [], poids: [], index: [] }; P.sommet = function (p, n, c, os, lum) { P.p.push(p[0], p[1], p[2]); P.nor.push(n[0], n[1], n[2]); P.c.push(c[0], c[1], c[2]); P.lum.push(lum || 0); P.ancres.push(P.ancre[0], P.ancre[1], P.ancre[2]); if (typeof os === 'number') { P.os.push(os, 0, 0, 0); P.poids.push(1, 0, 0, 0); } else for (var k = 0; k < 4; k++) { P.os.push(os[k] ? os[k][0] : 0); P.poids.push(os[k] ? os[k][1] : 0); } return P.n++; }; P.face = function (a, b, c) { P.index.push(a, b, c); }; return P; }
  function melange(a, b, u) { return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)]; }

  return { Chantier: Chantier, mailler: mailler, OUTILS: { mix: mix, doux: doux, long: long, norme: norme, plus: plus, moins: moins, croix: croix, point: point, entre: entre, tourne: tourne, melange: melange } };
})();
