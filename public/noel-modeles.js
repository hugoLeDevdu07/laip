// Minuit moins cinq, les modèles : maisons, clochers, traîneaux, rennes, lutins, le chat, le grand sapin et le Père Noël. Tout est fabriqué ici, sans fichier.
// Un modèle est une seule géométrie, avec sa couleur et sa lumière (attribut « lum ») par sommet : une rue entière se dessine en quelques appels.
var NoelModeles = (function () {
  var T = null, U = { uT: { value: 0 }, uB: { value: 0.0011 }, uC: { value: 0 }, uNuit: { value: 1 } }, H = NoelPiste.HAUT;
  function alea(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  // ---------- assembler ----------
  // F().a(géométrie, couleur, x, y, z, { r: [rx, ry, rz], s: échelle ou [x, y, z], l: lumière, plat: facettes }).fin()
  function F() {
    var l = [], o3 = new T.Object3D(), o = {
      a: function (g, c, x, y, z, p) {
        p = p || {}; g = g.index ? g.toNonIndexed() : g.clone(); if (p.plat !== false) g.computeVertexNormals(); o3.position.set(x || 0, y || 0, z || 0); var r = p.r || [0, 0, 0], s = p.s === undefined ? [1, 1, 1] : p.s.length ? p.s : [p.s, p.s, p.s];
        o3.rotation.set(r[0], r[1], r[2]); o3.scale.set(s[0], s[1], s[2]); o3.updateMatrix(); g.applyMatrix4(o3.matrix); l.push([g, new T.Color(c), p.l || 0]); return o;
      },
      avec: function (geo, x, y, z, p) { p = p || {}; geo = geo.clone(); o3.position.set(x || 0, y || 0, z || 0); var r = p.r || [0, 0, 0], s = p.s || 1; o3.rotation.set(r[0], r[1], r[2]); o3.scale.setScalar(s); o3.updateMatrix(); geo.applyMatrix4(o3.matrix); l.push([geo]); return o; },
      fin: function () {
        var n = 0, i, k = 0; l.forEach(function (q) { n += q[0].attributes.position.count; }); var P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), L = new Float32Array(n);
        l.forEach(function (q) { var a = q[0].attributes, m = a.position.count; P.set(a.position.array, k * 3); N.set(a.normal.array, k * 3); if (q[1]) for (i = 0; i < m; i++) { C[(k + i) * 3] = q[1].r; C[(k + i) * 3 + 1] = q[1].g; C[(k + i) * 3 + 2] = q[1].b; L[k + i] = q[2]; } else { C.set(a.color.array, k * 3); L.set(a.lum.array, k); } k += m; q[0].dispose(); });
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('lum', new T.BufferAttribute(L, 1)); return g;
      }
    }; return o;
  }
  // ---------- les matières : le monde se courbe au loin, comme sur une petite planète ----------
  var COURBE = 'float bz = max(0., -mvPosition.z - 24.); mvPosition.y -= bz*bz*uB; mvPosition.x += bz*bz*uC; gl_Position = projectionMatrix*mvPosition;';
  function courber(m, cle, plus) {
    m.customProgramCacheKey = function () { return 'noel-' + cle; };
    m.onBeforeCompile = function (s) {
      for (var k in U) s.uniforms[k] = U[k]; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uB, uC;').replace('#include <project_vertex>', '#include <project_vertex>\n' + COURBE);
      if (plus) plus(s);
    }; return m;
  }
  var mats = {};
  function matiere(cle, o) { // cle : 'mat', 'givre' (reflets), 'vole' (tourne et flotte), 'verre'
    if (mats[cle]) return mats[cle]; o = o || {};
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.r === undefined ? 0.78 : o.r, metalness: o.m || 0, transparent: !!o.a, opacity: o.a || 1, side: o.deux ? T.DoubleSide : T.FrontSide });
    return mats[cle] = courber(m, cle, function (s) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lum; varying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = lum;' + (cle === 'vole' ? ' { float ph = instanceMatrix[3][2]*1.7+instanceMatrix[3][0]; float an = uT*1.8+ph, ca = cos(an), sa = sin(an); transformed.xz = mat2(ca,-sa,sa,ca)*transformed.xz; transformed.y += sin(uT*3.+ph)*.16; }' : ''));
      if (cle === 'vole') s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float ph = instanceMatrix[3][2]*1.7+instanceMatrix[3][0]; float an = uT*1.8+ph, ca = cos(an), sa = sin(an); objectNormal.xz = mat2(ca,-sa,sa,ca)*objectNormal.xz; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vL;')
        .replace('#include <opaque_fragment>', 'float li = pow(1.-abs(dot(normalize(vViewPosition), normal)), 3.); outgoingLight += vec3(.22,.36,.62)*li*.4*max(0.,normal.y+.5);\n#include <opaque_fragment>');
    });
  }
  var leger = false; function charger(t, l) { T = t; if (l !== undefined) leger = l; mats = {}; B = {}; }

  // ---------- les briques ----------
  var B = {}; // les géométries de base, partagées
  // Sur un téléphone, une boîte perd ce qu'on ne voit pas : le dessous, et la tranche des fenêtres et des poutres. Trois fois moins de triangles, même image.
  function b(l, h, p) {
    var k = 'b' + [l, h, p]; if (B[k]) return B[k]; var g = B[k] = new T.BoxGeometry(l, h, p); if (!leger) return g;
    var S = [h * p, h * p, l * p, l * p, l * h, l * h], m = Math.max.apply(null, S), mince = Math.min(l, h, p) <= 0.35, i = Array.from(g.index.array), n = []; S.forEach(function (a, f) { if (mince ? a >= m * 0.3 : f !== 3) n.push.apply(n, i.slice(f * 6, f * 6 + 6)); }); g.setIndex(n); return g;
  }
  // Sur un téléphone, les rondeurs ont un quart de facettes en moins.
  function rond(n) { return leger && n > 7 ? Math.max(7, Math.round(n * 0.74)) : n; }
  function cy(a, z, h, n, o) { n = rond(n || 10); var k = 'c' + [a, z, h, n, !!o]; return B[k] || (B[k] = new T.CylinderGeometry(a, z, h, n || 10, 1, !!o)); }
  function co(r, h, n) { var k = 'k' + [r, h, n]; return B[k] || (B[k] = new T.ConeGeometry(r, h, n || 8)); }
  function sp(r, n, m) { n = rond(n || 12); m = rond(m || 9); var k = 's' + [r, n, m]; return B[k] || (B[k] = new T.SphereGeometry(r, n || 12, m || 9)); }
  function to(r, e, n, m) { n = leger ? 4 : n; m = rond(m || 20); var k = 't' + [r, e, n, m]; return B[k] || (B[k] = new T.TorusGeometry(r, e, n || 6, m || 20)); }
  var LISSE = { plat: false };
  function toit(l, h, p, bord) { // un prisme à deux pans, le faîte le long de la profondeur
    var s = new T.Shape(); s.moveTo(-l / 2, 0); s.lineTo(0, h); s.lineTo(l / 2, 0); s.lineTo(l / 2, -bord); s.lineTo(0, h - bord * 1.3); s.lineTo(-l / 2, -bord); s.closePath(); return new T.ExtrudeGeometry(s, { depth: p, bevelEnabled: false }).translate(0, 0, -p / 2);
  }
  function pignon(l, h, p) { var s = new T.Shape(); s.moveTo(-l / 2, 0); s.lineTo(0, h); s.lineTo(l / 2, 0); s.closePath(); return new T.ExtrudeGeometry(s, { depth: p, bevelEnabled: false }).translate(0, 0, -p / 2); }
  function tube(pts, r, n, m) { m = leger ? 4 : m; return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), n || 10, r, m || 6); }
  function etoile(R, r, e) { var s = new T.Shape(), i; for (i = 0; i < 10; i++) { var a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r : R; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelSize: e * 0.4, bevelThickness: e * 0.5, bevelSegments: 1 }).translate(0, 0, -e / 2); }
  var OR = '#ffc14a', NEIGE = '#eef4ff', CHAUD = '#ffb052', BRIQUE = '#a8493a', BOIS = '#5a3a28';

  // Large : c'est la cible, on doit la voir de loin et avoir envie de viser dedans.
  function cheminee(f, x, y, z) { f.a(b(1.9, 1.7, 1.9), BRIQUE, x, y + 0.5, z).a(b(2.3, 0.3, 2.3), '#8a3a30', x, y + 1.36, z).a(b(2.1, 0.18, 0.5), NEIGE, x, y + 1.58, z + 0.88).a(b(0.5, 0.18, 2.1), NEIGE, x - 0.88, y + 1.58, z).a(b(1.4, 0.06, 1.4), '#1c0d0a', x, y + 1.53, z); return f; }
  // Une maison à colombages, face à nous. v : la variante, avec sa couleur.
  function maison(v, avecCheminee) {
    var f = F(), mur = ['#f0dcb8', '#e8a27a', '#b9cfa8', '#e6c56a'][v % 4], l = 3.3, h = 3.1 + (v % 3) * 0.25, p = 5, i, y;
    f.a(b(l, h, p), mur, 0, h / 2, 0).a(b(l + 0.2, 0.5, p + 0.2), '#7d7784', 0, 0.2, 0).a(pignon(l, 1.9, p - 0.06), mur, 0, h, 0).a(toit(l + 0.9, 2.3, p + 0.8, 0.22), '#7a3b30', 0, h - 0.18, 0).a(toit(l + 1.05, 2.42, p + 0.98, 0.3), NEIGE, 0, h + 0.05, 0);
    [-1, 1].forEach(function (s) { var z = s * (p / 2 + 0.03); [-l / 2 + 0.1, l / 2 - 0.1, 0].forEach(function (x) { f.a(b(0.17, h, 0.1), BOIS, x, h / 2, z); }); f.a(b(l, 0.17, 0.1), BOIS, 0, h - 0.05, z).a(b(l, 0.15, 0.1), BOIS, 0, h * 0.5, z).a(b(0.13, 1.5, 0.08), BOIS, -0.85, h + 0.45, z, { r: [0, 0, -0.75] }).a(b(0.13, 1.5, 0.08), BOIS, 0.85, h + 0.45, z, { r: [0, 0, 0.75] });
      [-0.82, 0.82].forEach(function (x) { f.a(b(0.78, 0.86, 0.08), CHAUD, x, h * 0.76, z, { l: 2.1 }).a(b(0.07, 0.86, 0.12), BOIS, x, h * 0.76, z).a(b(0.9, 0.12, 0.3), NEIGE, x, h * 0.76 - 0.48, z); }); f.a(b(0.5, 0.55, 0.08), CHAUD, 0, h + 0.62, z, { l: 1.7 });
      f.a(b(0.8, 1.3, 0.1), ['#8a2f2a', '#2f5a4a', '#35507a'][v % 3], 0.8, 0.75, z).a(to(0.25, 0.08, 5, 10), '#3f8a4a', 0.8, 1.05, z + s * 0.08).a(b(0.8, 0.8, 0.08), CHAUD, -0.8, 0.95, z, { l: 1.5 }); });
    for (i = -1; i < 2; i++) for (y = 0; y < 2; y++) [-1, 1].forEach(function (s) { f.a(b(0.08, 0.7, 0.7), CHAUD, s * (l / 2 + 0.02), 0.95 + y * 1.4, i * 1.45, { l: (i + y + v) % 3 ? 1.6 : 0.05 }); });
    if (avecCheminee) cheminee(f, 0, h + 1.35, 0); return f.fin();
  }
  // Une cabane du grand nord, en bois peint, sur ses pilotis.
  function cabane(v, avecCheminee) {
    var f = F(), c = ['#c2402f', '#2f6fa8', '#e0a83a', '#3f8a72'][v % 4], l = 3.4, h = 2.9, p = 4.4, i; for (i = 0; i < 4; i++) f.a(cy(0.13, 0.16, 1.4, 6), '#3a2c28', (i % 2 ? 1 : -1) * 1.4, 0.5, (i < 2 ? 1 : -1) * 1.8); f.a(b(l + 0.5, 0.2, p + 1), '#6a5040', 0, 1.15, 0).a(b(l + 0.5, 0.14, p + 1), NEIGE, 0, 1.28, 0);
    f.a(b(l, h, p), c, 0, 1.2 + h / 2, 0).a(pignon(l, 1.4, p), c, 0, 1.2 + h, 0); for (i = 0; i < 7; i++) f.a(b(l + 0.04, 0.05, p + 0.04), '#00000a', 0, 1.5 + i * 0.4, 0, { s: [1, 1, 1] }); [-1, 1].forEach(function (x) { [-1, 1].forEach(function (z) { f.a(b(0.2, h, 0.2), '#f4f0e6', x * l / 2, 1.2 + h / 2, z * p / 2); }); });
    f.a(toit(l + 0.9, 1.75, p + 0.8, 0.22), '#39404e', 0, 1.2 + h - 0.12, 0).a(toit(l + 1.05, 1.88, p + 0.98, 0.34), NEIGE, 0, 1.2 + h + 0.1, 0); [-1, 1].forEach(function (s) { var z = s * (p / 2 + 0.04); [-0.85, 0.85].forEach(function (x) { f.a(b(1, 1, 0.06), '#f4f0e6', x, 2.75, z).a(b(0.8, 0.8, 0.1), CHAUD, x, 2.75, z, { l: 2.2 }).a(b(0.06, 0.8, 0.14), '#f4f0e6', x, 2.75, z); }); f.a(b(0.55, 0.5, 0.08), CHAUD, 0, 4.35, z, { l: 1.6 }); });
    [-1, 1].forEach(function (s) { [-1, 1].forEach(function (z) { f.a(b(0.08, 0.8, 0.8), CHAUD, s * (l / 2 + 0.03), 2.75, z, { l: 1.8 }); }); }); if (avecCheminee) cheminee(f, 0, 4.75, 0); return f.fin();
  }
  // Un immeuble de la grande ville : le sol est seize mètres plus bas.
  function immeuble(v, avecCheminee) {
    var f = F(), mur = ['#cdbb9c', '#b7a58e', '#c9a68e', '#a9a3a8'][v % 4], l = 3.5, p = 6, y0 = -17, h = 20, i, k, y; f.a(b(l, h, p), mur, 0, y0 + h / 2, 0).a(b(l + 0.3, 0.3, p + 0.3), '#e6dcc8', 0, y0 + h, 0).a(b(l + 0.2, 0.16, p + 0.2), '#e6dcc8', 0, y0 + h - 3.4, 0);
    var s = new T.Shape(); s.moveTo(-l / 2, 0); s.lineTo(-l / 2 + 0.55, 1.75); s.lineTo(l / 2 - 0.55, 1.75); s.lineTo(l / 2, 0); s.closePath(); f.a(new T.ExtrudeGeometry(s, { depth: p, bevelEnabled: false }), '#4d5f7a', 0, y0 + h + 0.14, -p / 2).a(b(l - 0.8, 0.3, p + 0.1), NEIGE, 0, y0 + h + 1.98, 0);
    for (k = 0; k < (leger ? 4 : 6); k++) { y = y0 + h - 1.5 - k * 3; for (i = -1; i < 2; i++) [-1, 1].forEach(function (z) { f.a(b(0.66, 1.5, 0.08), CHAUD, i * 1.08, y, z * (p / 2 + 0.02), { l: alea(k * 3 + i + v * 7) < 0.62 ? 1.6 : 0.03 }); if (k < 2) f.a(b(0.86, 0.34, 0.16), '#2c2c36', i * 1.08, y - 0.75, z * (p / 2 + 0.08)); }); for (i = -1; i < 2; i++) [-1, 1].forEach(function (x) { f.a(b(0.08, 1.4, 0.7), CHAUD, x * (l / 2 + 0.02), y, i * 1.9, { l: alea(k * 5 + i + v * 11 + x) < 0.55 ? 1.5 : 0.03 }); }); }
    [-1, 1].forEach(function (z) { f.a(b(0.7, 0.9, 0.5), '#e6dcc8', 0, y0 + h + 0.8, z * (p / 2 - 0.05)).a(b(0.48, 0.62, 0.1), CHAUD, 0, y0 + h + 0.8, z * (p / 2 + 0.22), { l: 2 }); });
    if (avecCheminee) cheminee(f, 0, y0 + h + 1.95 - 0.35, 0); else { f.a(b(0.5, 0.9, 1.6), BRIQUE, 0.9, y0 + h + 2.2, 0.6); [-0.5, 0, 0.5].forEach(function (z) { f.a(cy(0.1, 0.13, 0.4, 6), '#c4613f', 0.9, y0 + h + 2.8, 0.6 + z); }); } return f.fin();
  }
  function clocher() {
    var f = F(), i; f.a(b(2.5, 8.2, 2.5), '#cfc3b4', 0, 4.1, 0).a(b(2.8, 0.3, 2.8), '#8d8494', 0, 5.6, 0).a(b(2.8, 0.34, 2.8), '#8d8494', 0, 8.2, 0).a(b(2.9, 0.16, 2.9), NEIGE, 0, 8.44, 0).a(co(2.15, 5.4, 4), '#3f5f78', 0, 11.1, 0, { r: [0, Math.PI / 4, 0] }).a(co(1.5, 3.7, 4), NEIGE, 0.05, 12.15, 0.05, { r: [0, Math.PI / 4, 0] });
    for (i = 0; i < 4; i++) { var a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); f.a(cy(0.82, 0.82, 0.12, 20), '#fff0c0', s * 1.28, 6.9, c * 1.28, { r: [Math.PI / 2, 0, -a].slice(), l: 1.6 }).a(b(0.09, 0.6, 0.06), '#1c1420', s * 1.38, 7.12, c * 1.38, { r: [0, a, 0] }).a(b(0.09, 0.42, 0.06), '#1c1420', s * 1.38, 7.05, c * 1.38, { r: [0, a, 0.55] }).a(b(0.6, 1.5, 0.1), CHAUD, s * 1.27, 3.4, c * 1.27, { r: [0, a, 0], l: 1.4 }); }
    return f.a(etoile(0.62, 0.27, 0.16), '#ffd873', 0, 14.2, 0, { l: 2.6 }).a(b(2.2, 2.6, 5), '#cfc3b4', 0, 1.3, 3.4).a(toit(3, 1.7, 5.4, 0.3), NEIGE, 0, 2.6, 3.4).fin();
  }
  function pic() { var f = F(), l = [[0, 13.5, 1.5, 0, 0, 0], [1.2, 8.5, 0.95, 0.5, 0.12, -0.2], [-1.15, 9.5, 1, 0.4, -0.1, 0.17], [0.3, 7, 0.9, 1.4, 0.24, 0], [-0.4, 6.4, 0.8, -1.3, -0.2, 0.05]]; l.forEach(function (q, i) { f.a(co(q[2], q[1], 5), ['#8fe4ff', '#6cc7f2', '#b8f0ff'][i % 3], q[0], q[1] / 2 - 0.4, q[3], { r: [q[4], i, q[5]], l: 0.26 }); }); return f.a(sp(2.3, 9, 5), NEIGE, 0, 0, 0, { s: [1, 0.35, 1], plat: false }).fin(); }
  function tour() { var f = F(), y0 = -17, i, k; [[3, 20, y0 + 10], [2.5, 6, y0 + 23], [1.9, 3.4, y0 + 27.6]].forEach(function (q, n) { f.a(b(q[0], q[1], q[0]), ['#4a4f6e', '#545a7c', '#606790'][n], 0, q[2], 0).a(b(q[0] + 0.24, 0.26, q[0] + 0.24), NEIGE, 0, q[2] + q[1] / 2, 0); }); for (k = 0; k < 13; k++) for (i = 0; i < 4; i++) { var a = i * Math.PI / 2, r = k < 9 ? 1.52 : k < 12 ? 1.27 : 0.97, y = y0 + 2 + k * 2.1 + (k > 8 ? 0.8 : 0), j; for (j = -1; j < 2; j++) f.a(b(0.42, 1.2, 0.06), j ? '#ffd48a' : '#9fd0ff', Math.sin(a) * r + Math.cos(a) * j * 0.72 * r / 1.5, y, Math.cos(a) * r - Math.sin(a) * j * 0.72 * r / 1.5, { r: [0, a, 0], l: alea(k * 7 + i * 3 + j) < 0.6 ? 1.7 : 0.03 }); } return f.a(cy(0.08, 0.16, 3.4, 6), '#c9ccd8', 0, y0 + 31, 0).a(sp(0.3, 8, 6), '#ff3b2e', 0, y0 + 32.8, 0, { l: 4 }).fin(); }
  function sapin(h, lampes) {
    var f = F(), i, k; f.a(cy(0.07 * h, 0.1 * h, h * 0.24, 7), BOIS, 0, h * 0.1, 0); for (k = 0; k < 4; k++) { var r = (0.34 - k * 0.07) * h, y = h * (0.32 + k * 0.19); f.a(co(r, h * 0.34, 9), ['#1f5a44', '#256a4c'][k % 2], 0, y, 0, { r: [0, k, 0] }).a(co(r * 0.78, h * 0.24, 9), NEIGE, 0, y + h * 0.062, 0, { r: [0, k, 0] }); }
    if (lampes) { for (i = 0; i < 22; i++) { var u = i / 22, a = i * 2.1; f.a(sp(0.024 * h, 5, 4), ['#ff4a3d', '#ffd23f', '#4fc8ff', '#5fe07a'][i % 4], Math.cos(a) * (0.35 - u * 0.29) * h, h * (0.22 + u * 0.68), Math.sin(a) * (0.35 - u * 0.29) * h, { l: 3 }); } f.a(etoile(0.075 * h, 0.032 * h, 0.02 * h), '#ffd873', 0, h * 1.09, 0, { l: 3 }); } return f.fin();
  }
  function lampadaire() { return F().a(cy(0.07, 0.12, 3.6, 7), '#23283a', 0, 1.8, 0).a(cy(0.26, 0.18, 0.55, 6), '#ffc877', 0, 3.85, 0, { l: 3.4 }).a(co(0.38, 0.34, 6), '#23283a', 0, 4.28, 0).a(co(0.3, 0.2, 6), NEIGE, 0, 4.42, 0).a(to(0.3, 0.09, 5, 12), '#3f8a4a', 0, 2.9, 0.12).a(sp(0.1, 6, 5), '#e0342a', 0, 2.62, 0.2, { l: 0.4 }).fin(); }
  function bonhomme() { var f = F().a(sp(0.95, 12, 9), NEIGE, 0, 0.75, 0, LISSE).a(sp(0.68, 12, 9), NEIGE, 0, 1.9, 0, LISSE).a(sp(0.48, 12, 9), NEIGE, 0, 2.8, 0, LISSE).a(co(0.1, 0.55, 6), '#ff8a2a', 0, 2.8, 0.65, { r: [Math.PI / 2, 0, 0] }).a(cy(0.36, 0.4, 0.6, 12), '#23202c', 0, 3.4, 0).a(cy(0.6, 0.6, 0.07, 14), '#23202c', 0, 3.12, 0).a(to(0.48, 0.14, 6, 14), '#d43a2f', 0, 2.38, 0, { r: [Math.PI / 2, 0, 0] }); [-1, 1].forEach(function (s) { f.a(sp(0.07, 6, 5), '#15121c', s * 0.18, 2.92, 0.43).a(cy(0.04, 0.05, 1.3, 5), BOIS, s * 1.05, 2.1, 0, { r: [0, 0, -s * 1.1] }); }); [1.6, 1.95, 2.25].forEach(function (y) { f.a(sp(0.07, 6, 5), '#15121c', 0, y, 0.66); }); return f.fin(); }
  function igloo() { var f = F().a(sp(2.4, 14, 8), '#dcecff', 0, 0, 0, { plat: false }).a(cy(1, 1, 1.8, 12), '#c8dcf8', 0, 0.1, 2.5, { r: [Math.PI / 2, 0, 0] }).a(cy(0.78, 0.78, 0.1, 12), '#ffb052', 0, 0.12, 3.42, { r: [Math.PI / 2, 0, 0], l: 1.8 }), k, i; for (k = 1; k < 5; k++) f.a(to(2.42 * Math.cos(k * 0.3), 0.035, 4, 24), '#9dbbe6', 0, 2.42 * Math.sin(k * 0.3), 0, { r: [Math.PI / 2, 0, 0] }); for (i = 0; i < 12; i++) f.a(sp(0.09, 5, 4), ['#ff4a3d', '#ffd23f', '#5fe07a'][i % 3], Math.cos(i * 0.524) * 2.35, 0.85, Math.sin(i * 0.524) * 2.35, { l: 3 }); return f.fin(); }
  function ours() { var f = F().a(sp(1, 12, 9), '#f2efe6', 0, 1.2, 0, { s: [0.95, 0.95, 1.5], plat: false }).a(sp(0.62, 12, 9), '#f7f4ec', 0, 2.15, 1.35, LISSE).a(sp(0.34, 10, 7), '#efe9da', 0, 2, 1.9, LISSE).a(sp(0.13, 6, 5), '#15121c', 0, 2.1, 2.22).a(to(0.62, 0.17, 6, 14), '#d43a2f', 0, 1.75, 1.05, { r: [0.5, 0, 0] }).a(b(0.3, 0.9, 0.12), '#d43a2f', 0.45, 1.2, 1.5); [-1, 1].forEach(function (s) { f.a(sp(0.18, 7, 5), '#efe9da', s * 0.42, 2.66, 1.2).a(sp(0.07, 6, 5), '#15121c', s * 0.24, 2.3, 1.88); [-1, 1].forEach(function (z) { f.a(cy(0.3, 0.34, 1, 8), '#f2efe6', s * 0.55, 0.45, z * 0.9, LISSE); }); }); return f.fin(); }
  function butte() { return F().a(sp(1, 12, 6), '#dfe9fb', 0, 0, 0, { s: [1, 0.42, 1], plat: false }).fin(); }

  // ---------- les paquets ----------
  var PAPIERS = [['#d8322c', '#ffe08a'], ['#1f8a5a', '#ffd0d0'], ['#2f62d0', '#ffffff'], ['#8a3fc0', '#ffe08a'], ['#f0a020', '#c22a2a']];
  function paquet(k, t) { t = t || 0.95; var p = PAPIERS[k % 5], f = F().a(b(1, 0.86, 1), p[0], 0, 0, 0, { s: t, l: 0.16 }).a(b(1.03, 0.89, 0.2), p[1], 0, 0, 0, { s: t, l: 0.35 }).a(b(0.2, 0.89, 1.03), p[1], 0, 0, 0, { s: t, l: 0.35 }); [-1, 1].forEach(function (s) { f.a(to(0.18, 0.06, 5, 10), p[1], s * 0.17 * t, 0.56 * t, 0, { s: t, r: [0, 0.4 * s, s * 0.5], l: 0.35 }); }); return f.fin(); }
  function boule() { return F().a(sp(0.8, 18, 13), '#ff4fa0', 0, 0, 0, { l: 0.75, plat: false }).a(to(0.8, 0.07, 5, 26), '#ffe08a', 0, 0, 0, { r: [Math.PI / 2, 0, 0], l: 1.2 }).a(to(0.74, 0.05, 5, 26), '#fff', 0, 0.28, 0, { r: [Math.PI / 2, 0, 0], l: 1 }).a(cy(0.2, 0.24, 0.24, 10), OR, 0, 0.88, 0, { l: 0.6 }).a(to(0.13, 0.04, 5, 10), OR, 0, 1.1, 0).a(etoile(0.42, 0.18, 0.1), '#fff3b0', 0, 0, 0.78, { l: 1.8 }).a(etoile(0.42, 0.18, 0.1), '#fff3b0', 0, 0, -0.78, { l: 1.8 }).fin(); }

  // ---------- l'attelage : il avance vers -z ----------
  function vive(c) { var x = new T.Color(c), h = {}; x.getHSL(h); if (h.l < 0.4) x.setHSL(h.h, h.s, 0.42); return x; }
  function traineau(coul) {
    var c = vive(coul), s = new T.Shape(); s.moveTo(-1, 0.1); s.bezierCurveTo(-1.45, 0.3, -1.25, 0.9, -1.55, 1.3); s.bezierCurveTo(-1.5, 1.55, -1.2, 1.45, -1.12, 1.2); s.bezierCurveTo(-0.95, 0.75, -0.6, 0.62, 0.2, 0.62); s.bezierCurveTo(0.75, 0.62, 0.75, 1, 1.1, 1.12); s.bezierCurveTo(1.4, 1.15, 1.42, 0.85, 1.2, 0.78); s.bezierCurveTo(1.35, 0.3, 1.1, 0.1, 0.8, 0.1); s.closePath();
    var g = new T.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, -0.65), f = F().a(g, c, 0, 0, 0, { r: [0, Math.PI / 2, 0], l: 0.1 });
    [-1, 1].forEach(function (x) { f.a(tube([[x * 0.6, -0.12, 1.5], [x * 0.6, -0.2, 0.8], [x * 0.6, -0.2, -0.9], [x * 0.6, -0.02, -1.55], [x * 0.6, 0.35, -1.75], [x * 0.6, 0.45, -1.5]], 0.065, 18, 6), OR, 0, 0, 0, { l: 0.3, plat: false }); [-0.7, 0.6].forEach(function (z) { f.a(cy(0.045, 0.045, 0.4, 5), OR, x * 0.6, 0, z, { l: 0.3 }); }); f.a(tube([[x * 0.74, 1.3, 1.5], [x * 0.74, 0.75, 0.95], [x * 0.74, 0.66, 0], [x * 0.74, 0.8, -0.7], [x * 0.74, 1.05, -1.15]], 0.05, 14, 5), OR, 0, 0, 0, { l: 0.5, plat: false }); f.a(etoile(0.24, 0.1, 0.06), '#fff0c0', x * 0.75, 0.38, 0.1, { r: [0, Math.PI / 2, 0], l: 1 }); });
    return f.a(b(1.2, 0.12, 0.9), '#6a2030', 0, 0.72, 0.62).fin();
  }
  var RB = '#9a6238', RC = '#d9b088';
  function renne(coul) { // tête en -z ; les pattes sont à part
    var f = F().a(new T.CapsuleGeometry(0.4, 0.85, 5, 12), RB, 0, 1.15, 0, { r: [Math.PI / 2, 0, 0], plat: false }).a(sp(0.36, 10, 8), RC, 0, 1.02, -0.1, { s: [0.9, 0.85, 1.7], plat: false }).a(sp(0.17, 8, 6), '#f4ead8', 0, 1.36, 0.86, LISSE).a(new T.CapsuleGeometry(0.22, 0.5, 4, 10), RB, 0, 1.55, -0.72, { r: [-0.7, 0, 0], plat: false }).a(sp(0.29, 12, 9), RB, 0, 1.98, -1.02, { s: [0.92, 0.95, 1.1], plat: false }).a(sp(0.2, 10, 8), RC, 0, 1.88, -1.32, { s: [1, 0.85, 1.25], plat: false });
    f.a(to(0.3, 0.1, 6, 14), vive(coul), 0, 1.5, -0.68, { r: [0.85, 0, 0], l: 0.25, plat: false }).a(b(0.18, 0.62, 0.08), vive(coul), 0.2, 1.42, -0.98, { r: [-0.2, 0, 0.2], l: 0.25 }).a(to(0.42, 0.05, 5, 16), '#5a2a1c', 0, 1.15, 0.25, { plat: false }); for (var i = 0; i < 5; i++) { var a = -0.9 + i * 0.45; f.a(sp(0.07, 6, 5), '#ffd23f', Math.sin(a) * 0.43, 1.15 - Math.cos(a) * 0.43, 0.25, { l: 0.9 }); }
    [-1, 1].forEach(function (s) { f.a(sp(0.12, 7, 5), RB, s * 0.32, 2.12, -0.92, { s: [1.5, 0.6, 0.8], plat: false }).a(sp(0.062, 7, 6), '#ffffff', s * 0.16, 2.08, -1.27, LISSE).a(sp(0.04, 6, 5), '#120c10', s * 0.165, 2.08, -1.32, LISSE).a(tube([[s * 0.12, 2.2, -0.95], [s * 0.38, 2.55, -0.8], [s * 0.42, 2.95, -0.92]], 0.05, 8, 5), '#e8cfa0', 0, 0, 0, LISSE).a(tube([[s * 0.36, 2.52, -0.82], [s * 0.62, 2.68, -0.98], [s * 0.7, 2.92, -1.02]], 0.04, 6, 5), '#e8cfa0', 0, 0, 0, LISSE).a(tube([[s * 0.4, 2.75, -0.86], [s * 0.26, 2.95, -1.06]], 0.035, 4, 5), '#e8cfa0', 0, 0, 0, LISSE); });
    return f.fin();
  }
  function pattes() { var f = F(); [-1, 1].forEach(function (s) { f.a(cy(0.1, 0.07, 0.95, 7), RB, s * 0.22, -0.42, 0, LISSE).a(cy(0.085, 0.1, 0.16, 7), '#2a1a18', s * 0.22, -0.93, 0); }); return f.fin(); }
  function renes(coul) { var f = F(); [-1, 1].forEach(function (s) { f.a(tube([[s * 0.3, 1.25, 0.35], [s * 0.42, 1.12, -0.6], [s * 0.4, 1.2, -1.9], [s * 0.22, 1.8, -2.75]], 0.028, 10, 4), '#f0d6a0', 0, 0, 0, LISSE); }); void coul; return f.fin(); }
  // Un lutin debout, tête à 1,55 m : la tête elle-même est l'emoji du joueur.
  function lutin(coul) {
    var c = vive(coul), som = c.clone().multiplyScalar(0.55), f = F().a(cy(0.2, 0.46, 0.85, 12), c, 0, 0.78, 0, { l: 0.1, plat: false }).a(to(0.44, 0.09, 6, 16), '#fff6e8', 0, 0.38, 0, { r: [Math.PI / 2, 0, 0], plat: false }).a(to(0.31, 0.05, 5, 14), '#2a1a18', 0, 0.75, 0, { r: [Math.PI / 2, 0, 0] }).a(b(0.16, 0.14, 0.06), OR, 0, 0.75, 0.34, { l: 0.4 }).a(b(0.16, 0.14, 0.06), OR, 0, 0.75, -0.34, { l: 0.4 }).a(to(0.22, 0.08, 6, 12), '#fff6e8', 0, 1.18, 0, { r: [Math.PI / 2, 0, 0], plat: false });
    [-1, 1].forEach(function (s) { f.a(cy(0.1, 0.1, 0.4, 7), som, s * 0.17, 0.2, 0, LISSE).a(sp(0.15, 8, 6), '#2f8a4a', s * 0.17, 0.04, 0.08, { s: [0.9, 0.7, 1.5], plat: false }).a(co(0.13, 0.42, 6), '#f2c9a0', s * 0.52, 1.6, -0.02, { r: [0, 0, -s * 1.35], plat: false }); }); return f.fin();
  }
  function bras(coul) { return F().a(cy(0.08, 0.1, 0.55, 7), vive(coul), 0, -0.25, 0, { l: 0.1, plat: false }).a(sp(0.12, 8, 6), '#fff6e8', 0, -0.55, 0, LISSE).fin(); }
  function bonnet(coul) { return F().a(cy(0.42, 0.44, 0.17, 14), '#fffaf0', 0, 0, 0, { l: 0.15, plat: false }).a(co(0.4, 0.62, 12), vive(coul), 0, 0.36, 0, { l: 0.12, plat: false }).a(co(0.17, 0.42, 9), vive(coul), 0.16, 0.66, 0, { r: [0, 0, -1.1], l: 0.12, plat: false }).a(sp(0.13, 9, 7), '#fffaf0', 0.4, 0.58, 0, { l: 0.3, plat: false }).fin(); }

  // ---------- les grands personnages ----------
  // Le Père Noël, assis contre son sac, hors service. Le ventre est à part : il respire.
  function pereNoel() {
    var R = '#c8202a', f = F(), i; f.a(sp(1.5, 18, 12), '#7a4a2e', -2.3, 1.5, -0.8, { s: [1.1, 1.15, 0.9], plat: false }).a(sp(0.6, 10, 8), '#7a4a2e', -2.5, 3.3, -0.9, { s: [1.1, 0.7, 0.9], plat: false }).a(to(0.52, 0.1, 5, 14), OR, -2.45, 2.95, -0.9, { r: [Math.PI / 2, 0, 0], l: 0.3 });
    f.a(sp(1.25, 18, 12), R, 0, 2.35, -0.25, { s: [1.1, 1, 0.9], plat: false }).a(sp(0.72, 18, 14), '#f3b792', 0.12, 3.75, 0.15, LISSE).a(sp(0.24, 12, 9), '#ff4a3a', 0.16, 3.72, 0.86, { l: 0.9, plat: false }); [-1, 1].forEach(function (s) { f.a(sp(0.2, 10, 7), '#ff8f78', 0.14 + s * 0.38, 3.62, 0.62, LISSE).a(to(0.13, 0.034, 5, 10), '#4a2a20', 0.14 + s * 0.25, 3.92, 0.74, { r: [0, 0, Math.PI], s: [1, 0.55, 1] }).a(b(0.32, 0.1, 0.14), '#fff', 0.14 + s * 0.27, 4.12, 0.7, { r: [0, 0, -s * 0.2] }); });
    for (i = 0; i < 26; i++) { var a = (i % 9 - 4) * 0.24, k = Math.floor(i / 9); f.a(sp(0.34 - k * 0.04, 8, 6), '#fbfaf6', 0.14 + Math.sin(a) * (0.72 - k * 0.12), 3.35 - k * 0.32 - Math.cos(a) * 0.12, 0.36 + Math.cos(a) * 0.42, LISSE); } [-1, 1].forEach(function (s) { f.a(sp(0.24, 9, 6), '#fbfaf6', 0.16 + s * 0.24, 3.55, 0.88, { s: [1.25, 0.55, 0.7], r: [0, 0, -s * 0.35], plat: false }); });
    f.a(to(0.66, 0.17, 7, 20), '#fbfaf6', 0.12, 4.2, 0.08, { r: [Math.PI / 2 - 0.15, 0, 0], plat: false }).a(co(0.68, 1.1, 14), R, 0.05, 4.72, -0.05, { r: [-0.15, 0, 0.15], plat: false }).a(co(0.36, 1.15, 10), R, -0.6, 5.1, -0.05, { r: [0, 0, 1.75], plat: false }).a(sp(0.25, 10, 8), '#fbfaf6', -1.15, 4.92, 0, LISSE);
    [-1, 1].forEach(function (s) { f.a(new T.CapsuleGeometry(0.46, 1, 5, 12), R, s * 0.75, 0.55, 1.35, { r: [Math.PI / 2, 0, s * 0.22], plat: false }).a(to(0.46, 0.14, 6, 14), '#fbfaf6', s * 0.98, 0.55, 2.1, { r: [0, s * 0.25, 0], plat: false }).a(new T.CapsuleGeometry(0.42, 0.45, 5, 10), '#221a20', s * 1.04, 0.75, 2.5, { plat: false }).a(sp(0.42, 10, 7), '#221a20', s * 1.06, 0.45, 2.55, { s: [1, 0.9, 1.1], plat: false }).a(new T.CapsuleGeometry(0.36, 0.95, 5, 10), R, s * 1.35, 2.05, 0.35, { r: [-0.5, 0, s * 0.5], plat: false }).a(sp(0.33, 10, 8), '#fbfaf6', s * 1.6, 1.35, 0.75, LISSE).a(sp(0.28, 10, 8), '#2f7a4a', s * 1.62, 1.08, 0.88, LISSE); });
    f.a(cy(0.26, 0.28, 0.85, 12), '#2f7a3f', 1.85, 1.35, 1.1, { r: [0.35, 0, -0.6], l: 0.15 }).a(cy(0.1, 0.12, 0.5, 9), '#2f7a3f', 2.17, 1.85, 1.3, { r: [0.35, 0, -0.6] }); [[2.7, 0.35, 1.7, 1.5], [3.2, 0.3, 0.8, 1.6], [2.4, 0.6, 2.6, 0]].forEach(function (q, i) { f.a(cy(0.27, 0.29, 0.95, 12), ['#2f7a3f', '#7a3a1f', '#3a5a2f'][i], q[0], q[1], q[2], { r: [q[3], i, 0] }).a(cy(0.1, 0.13, 0.5, 9), '#c9a04a', q[0] + (q[3] ? Math.sin(i) * 0.68 : 0), q[1] + (q[3] ? 0 : 0.68), q[2] + (q[3] ? Math.cos(i) * 0.68 : 0), { r: [q[3], i, 0] }); });
    return f.fin();
  }
  function ventre() { return F().a(sp(1.5, 22, 16), '#c8202a', 0, 0, 0, { s: [1.08, 0.95, 1], plat: false }).a(to(1.45, 0.17, 6, 34), '#221a20', 0, -0.25, 0, { r: [Math.PI / 2, 0, 0], s: [1.08, 1, 1], plat: false }).a(b(0.7, 0.55, 0.16), OR, 0, -0.25, 1.56, { l: 0.35 }).a(b(0.4, 0.28, 0.2), '#221a20', 0, -0.25, 1.58).a(b(0.3, 1.5, 0.14), '#fbfaf6', 0, 0.62, 1.26, { r: [-0.55, 0, 0] }).fin(); }
  // Le chat du dernier étage. Sa tête et son corps ; les paupières, les oreilles et la queue bougent à part.
  var ROUX = '#d9772e', CREME = '#f6dfbf';
  function chatCorps() { var f = F().a(sp(5, 24, 16), ROUX, 0, 2.6, -4.6, { s: [1.25, 0.85, 1.05], plat: false }).a(sp(2.8, 18, 12), CREME, 0, 1.5, -0.7, { s: [1.1, 0.72, 0.7], plat: false }); [-1, 1].forEach(function (s) { f.a(new T.CapsuleGeometry(1, 2.2, 6, 14), ROUX, s * 2.1, 0.85, 0.7, { r: [Math.PI / 2, 0, 0], plat: false }).a(sp(1.12, 14, 10), CREME, s * 2.1, 0.8, 2.1, { s: [1, 0.78, 0.85], plat: false }); [-0.4, 0, 0.4].forEach(function (x) { f.a(sp(0.17, 7, 5), '#c9a183', s * 2.1 + x, 0.75, 3, { s: [0.35, 1.1, 0.5] }); }); }); for (var i = 0; i < 6; i++) f.a(to(4.9 - i * 0.1, 0.3, 6, 30), '#a8501c', 0, 2.8, -3 - i * 1.15, { s: [1.24 * (1 - i * 0.05), 0.84, 1], r: [0, 0, 0], plat: false }); return f.fin(); }
  function chatTete() {
    var f = F().a(sp(3.4, 28, 20), ROUX, 0, 0, 0, { s: [1.15, 0.95, 0.9], plat: false }).a(sp(1.25, 16, 12), CREME, -0.8, -1.15, 2.35, { s: [1, 0.78, 0.8], plat: false }).a(sp(1.25, 16, 12), CREME, 0.8, -1.15, 2.35, { s: [1, 0.78, 0.8], plat: false }).a(sp(1, 14, 10), CREME, 0, -1.95, 2.1, { s: [1, 0.6, 0.8], plat: false }).a(co(0.4, 0.45, 3), '#e8787a', 0, -0.55, 3.35, { r: [Math.PI, 0, 0] }), i; [-1, 1].forEach(function (s) { for (i = 0; i < 3; i++) f.a(cy(0.035, 0.02, 3.2, 4), '#fff4e0', s * 2.9, -1.1 + (i - 1) * 0.35, 2.6, { r: [0, s * 0.35, Math.PI / 2 + s * (i - 1) * 0.16], l: 0.3 }); });
    [-0.85, 0, 0.85].forEach(function (x) { f.a(new T.CapsuleGeometry(0.17, 1.1, 4, 8), '#a8501c', x, 2.45 - Math.abs(x) * 0.18, 1.75, { r: [-0.95, 0, x * 0.25], plat: false }); }); [-1, 1].forEach(function (s) { [0, 0.7].forEach(function (y) { f.a(new T.CapsuleGeometry(0.15, 0.9, 4, 8), '#a8501c', s * 3.45, -0.1 - y, 1.1, { r: [0, 0, Math.PI / 2 + s * 0.2], plat: false }); }); });
    f.a(to(1.55, 0.42, 7, 22), '#fbfaf6', 0.5, 3, -0.1, { r: [Math.PI / 2, 0.12, 0], plat: false }).a(co(1.55, 2.5, 16), '#c8202a', 0.62, 4.2, -0.15, { r: [0, 0, -0.14], plat: false }).a(co(0.8, 2, 12), '#c8202a', 1.6, 5.1, -0.15, { r: [0, 0, -1.7], plat: false }).a(sp(0.55, 12, 9), '#fbfaf6', 2.65, 4.8, -0.1, LISSE); return f.fin();
  }
  function chatOreille() { return F().a(co(1.15, 1.9, 4), ROUX, 0, 0.7, 0, { r: [0, Math.PI / 4, 0], s: [1, 1, 0.6], plat: false }).a(co(0.75, 1.3, 4), '#f0a48a', 0, 0.55, 0.28, { r: [0, Math.PI / 4, 0], s: [1, 1, 0.4], plat: false }).fin(); }
  function chatOeil() { return F().a(sp(0.86, 18, 13), '#b8ff4a', 0, 0, 0, { l: 1.9, s: [1, 1, 0.6], plat: false }).a(sp(0.5, 12, 10), '#0b0a10', 0, 0, 0.36, { s: [0.42, 1.35, 0.5], plat: false }).a(sp(0.12, 7, 6), '#ffffff', 0.22, 0.3, 0.56, { l: 2 }).fin(); }
  function chatPaupiere() { return F().a(new T.SphereGeometry(0.97, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#c96a26', 0, 0, 0, { s: [1, 1, 0.72], plat: false }).a(to(0.96, 0.07, 5, 22), '#6a3014', 0, 0, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.72, 1], plat: false }).fin(); }
  function chatQueue() { return F().a(tube([[4.6, 0.8, -6.5], [7.4, 0.7, -3], [6.6, 0.75, 0.4], [4.3, 0.7, 1]], 0.72, 22, 10), ROUX, 0, 0, 0, LISSE).a(sp(0.86, 12, 9), CREME, 4.1, 0.75, 1, LISSE).fin(); }
  function biscuit(k) { var f = F(), i, n = 26; for (i = 0; i < n; i++) { var a = i * 2.4, r = Math.sqrt(i / n) * 0.66; if (Math.cos(a) * r > 0.72 - k * 0.42) continue; f.a(cy(0.24, 0.26, 0.24, 7), i % 3 ? '#d99a4e' : '#c98740', Math.cos(a) * r, 0, Math.sin(a) * r, { l: 0.08 }); if (i % 3 === 0) f.a(sp(0.09, 6, 4), ['#4a2418', '#d8322c', '#2f8a4a'][i % 9 / 3], Math.cos(a) * r, 0.13, Math.sin(a) * r); } return f.fin(); }
  function lait() { return F().a(cy(0.36, 0.3, 0.9, 14, true), '#d8ecff', 0, 0.45, 0, LISSE).a(cy(0.33, 0.28, 0.66, 14), '#fffdf4', 0, 0.36, 0, { l: 0.25, plat: false }).a(cy(0.03, 0.03, 1.2, 5), '#e0342a', 0.12, 0.8, 0, { r: [0, 0, -0.25], l: 0.3 }).fin(); }
  // Le grand sapin de la place : 26 m, sans ses lumières, qui sont posées une à une.
  function grandSapin() { var f = F(), k, i; f.a(cy(1.1, 1.5, 3, 12), BOIS, 0, 1, 0); for (k = 0; k < 8; k++) { var r = 9.6 * (1 - k / 8.6), y = 3.6 + k * 2.75; f.a(co(r, 5, 22), ['#14493a', '#1a5a44', '#1f6a4c'][k % 3], 0, y, 0, { r: [0, k * 0.4, 0] }); for (i = 0; i < 16; i++) { var a = i / 16 * 6.283 + k; f.a(co(r * 0.17, r * 0.42, 5), k % 2 ? '#1a5a44' : '#23704f', Math.cos(a) * r * 0.9, y - 2.3, Math.sin(a) * r * 0.9, { r: [Math.sin(a) * 2.2, 0, -Math.cos(a) * 2.2] }); if (i % 2) f.a(sp(r * 0.12, 7, 5), NEIGE, Math.cos(a) * r * 0.78, y - 1.55, Math.sin(a) * r * 0.78, { s: [1.5, 0.45, 1.5], plat: false }); } } return f.fin(); }
  function bloc() { return F().a(new T.BoxGeometry(2.5, 3, 5.4, 1, 1, 1), '#a9e4ff', 0, 1.5, 0, { l: 0.12 }).a(co(0.5, 1.2, 5), '#d6f4ff', 0.8, 3.2, 1.4, { l: 0.2 }).a(co(0.4, 0.9, 5), '#d6f4ff', -0.8, 3.1, -1.2, { l: 0.2 }).a(co(0.45, 1, 5), '#d6f4ff', -0.5, 3.1, 2, { l: 0.2 }).fin(); }
  function conduit() { var f = F(), y, i; f.a(cy(1.12, 1.2, 2.6, 4, true), BRIQUE, 0, 1.3, 0, { r: [0, Math.PI / 4, 0] }); for (y = 0; y < 6; y++) for (i = 0; i < 4; i++) { var a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), d = (y % 2 ? 0.28 : -0.28); f.a(b(0.66, 0.3, 0.08), alea(y * 4 + i) < 0.5 ? '#b9543f' : '#98402f', s * 0.84 + c * d, 0.35 + y * 0.42, c * 0.84 - s * d, { r: [0, a, 0] }); } for (i = 0; i < 4; i++) { var q = i * Math.PI / 2; f.a(b(2.1, 0.34, 0.42), '#e0d6cc', Math.sin(q) * 0.86, 2.68, Math.cos(q) * 0.86, { r: [0, q, 0] }).a(b(2, 0.16, 0.36), NEIGE, Math.sin(q) * 0.86, 2.92, Math.cos(q) * 0.86, { r: [0, q, 0] }); } return f.fin(); }
  function marche(h, c) { return F().a(b(3.2, h, 3.2), c, 0, h / 2, 0, { l: 0.12 }).a(b(3.26, h, 0.6), '#ffe08a', 0, h / 2, 0, { l: 0.3 }).a(b(0.6, h, 3.26), '#ffe08a', 0, h / 2, 0, { l: 0.3 }).a(b(3.4, 0.2, 3.4), '#fff6e0', 0, h, 0).fin(); }

  return { U: U, COURBE: COURBE, charger: charger, F: F, courber: courber, matiere: matiere, alea: alea, vive: vive, etoile: etoile,
    toits: function (l, v, c) { return [maison, cabane, immeuble][l](v, c); }, obstacle: function (l) { return [clocher, pic, tour][l](); }, sapin: sapin, lampadaire: lampadaire, bonhomme: bonhomme, igloo: igloo, ours: ours, butte: butte, paquet: paquet, boule: boule,
    traineau: traineau, renne: renne, pattes: pattes, renes: renes, lutin: lutin, bras: bras, bonnet: bonnet, pereNoel: pereNoel, ventre: ventre, chatCorps: chatCorps, chatTete: chatTete, chatOreille: chatOreille, chatOeil: chatOeil, chatPaupiere: chatPaupiere, chatQueue: chatQueue, biscuit: biscuit, lait: lait, grandSapin: grandSapin, bloc: bloc, conduit: conduit, marche: marche };
})();
