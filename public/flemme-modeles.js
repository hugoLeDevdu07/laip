// À bas la Flemme !, les modèles : le velours qui tremble, le canapé et son visage, le salon, les héros en morceaux, et ce qu'on lui jette dessus.
// Tout est fabriqué ici, sans fichier. Un modèle est une seule géométrie, avec sa couleur et sa lumière propre (« lum ») par sommet.
var FlemmeModeles = (function () {
  var T = null, leger = false, B = {}, mats = {}, DEMI = Math.PI / 2;
  // uT : l'heure. uGel : trois ondes de choc dans le velours, où (x, y, z) et depuis quand ; uGelF : leur force. uFissure : les coutures qui rougeoient. uJour : 0 la nuit, 1 en plein soleil.
  var U = { uT: { value: 0 }, uGel: { value: null }, uGelF: { value: [0, 0, 0] }, uFissure: { value: 0 }, uJour: { value: 0 }, uSouffle: { value: 0 }, uLisere: { value: null } };
  var MOU = 'uniform float uT, uSouffle; uniform vec4 uGel[3]; uniform float uGelF[3]; void gelee(inout vec3 p, inout vec3 n){ vec3 p0 = p, n0 = n; for(int i=0;i<3;i++){ float f = uGelF[i]; if(f<.002) continue; vec3 d = p0-uGel[i].xyz; float r = length(d)+.001, t = uGel[i].w, a = f*exp(-t*3.1)*exp(-r*r*.022); float h = r*1.55-t*15.; p += n0*a*sin(h)*min(1.,t*9.); p -= normalize(vec3(0.,.15,1.))*a*1.5*exp(-r*r*.05)*cos(t*13.); n -= (d/r)*a*1.5*cos(h); } p += n0*uSouffle*.09*sin(uT*1.5+p0.y*.35); n = normalize(n); } ';
  function alea(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function charger(t, l) { T = t; if (l !== undefined) leger = l; B = {}; mats = {}; U.uGel.value = [0, 1, 2].map(function () { return new T.Vector4(0, 0, 0, 9); }); U.uGelF.value = [0, 0, 0]; U.uLisere.value = new T.Color('#ff9ad0'); U.uFissure.value = 0; U.uJour.value = 0; }
  // Va au bout d'un travail découpé (voir « function* ») : tout de suite, sans pause.
  function aBout(g) { var r; do r = g.next(); while (!r.done); return r.value; }

  // F().a(géométrie, couleur, x, y, z, { r: rotation, s: échelle, l: lumière }).fin()
  function F() {
    var l = [], o3 = new T.Object3D(), o = {
      a: function (g, c, x, y, z, p) { p = p || {}; g = g.index ? g.toNonIndexed() : g.clone(); var r = p.r || [0, 0, 0], s = p.s === undefined ? [1, 1, 1] : p.s.length ? p.s : [p.s, p.s, p.s]; o3.position.set(x || 0, y || 0, z || 0); o3.rotation.set(r[0], r[1], r[2]); o3.scale.set(s[0], s[1], s[2]); o3.updateMatrix(); g.applyMatrix4(o3.matrix); if (s[0] * s[1] * s[2] < 0) retourner(g); l.push([g, new T.Color(c), p.l || 0]); return o; },
      fin: function () {
        var n = 0, k = 0, i; l.forEach(function (q) { n += q[0].attributes.position.count; }); var A = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), J = new Float32Array(n), V = new Float32Array(n * 2), uv = false;
        l.forEach(function (q) { var a = q[0].attributes, m = a.position.count, t = a.teinte; A.set(a.position.array, k * 3); N.set(a.normal.array, k * 3); if (a.uv) { V.set(a.uv.array, k * 2); uv = true; } for (i = 0; i < m; i++) { var f = t ? t.array[i] : 1; C[(k + i) * 3] = q[1].r * f; C[(k + i) * 3 + 1] = q[1].g * f; C[(k + i) * 3 + 2] = q[1].b * f; J[k + i] = a.pli ? -1 - a.pli.array[i] : q[2]; } k += m; q[0].dispose(); });
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('lum', new T.BufferAttribute(J, 1)); if (uv) g.setAttribute('uv', new T.BufferAttribute(V, 2)); return g;
      }
    }; return o;
  }
  function retourner(g) { ['position', 'normal', 'uv', 'teinte', 'pli'].forEach(function (k) { var a = g.attributes[k]; if (!a) return; var n = a.itemSize, t = a.array, i, j, x; for (i = 0; i < a.count; i += 3) for (j = 0; j < n; j++) { x = t[(i + 1) * n + j]; t[(i + 1) * n + j] = t[(i + 2) * n + j]; t[(i + 2) * n + j] = x; } }); }

  // La matière. o : { r: rugosité, m: métal, mou: velours côtelé qui tremble, map, deux: deux faces, a: opacité }
  // Le velours : des côtes verticales, un duvet clair sur les bords, et des coutures qui peuvent rougeoyer (lum négatif : la profondeur du pli).
  function matiere(cle, o) {
    if (mats[cle]) return mats[cle]; o = o || {}; var C = leger ? T.MeshLambertMaterial : T.MeshStandardMaterial, base = { vertexColors: true, transparent: !!o.a, opacity: o.a || 1, side: o.deux ? T.DoubleSide : T.FrontSide }; if (!leger) { base.roughness = o.r === undefined ? 0.8 : o.r; base.metalness = o.m || 0; } if (o.map) base.map = o.map;
    var m = new C(base), eclat = { value: 0 }, teinte = { value: new T.Color('#ffffff') }; m.eclat = eclat; m.teinteE = teinte; m.customProgramCacheKey = function () { return 'flemme' + (o.mou ? 'v' : '') + (o.map ? 'm' : '') + (o.a ? 'a' : ''); };
    m.onBeforeCompile = function (s) {
      for (var k in U) s.uniforms[k] = U[k]; s.uniforms.eclat = eclat; s.uniforms.teinteE = teinte;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lum; varying float vL; varying vec3 vO; ' + (o.mou ? MOU : '')).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.mou ? 'vec3 pMou = position; { vec3 pw = (modelMatrix*vec4(position,1.)).xyz, nw = normalize(mat3(modelMatrix)*objectNormal), p1 = pw, n1 = nw; gelee(p1,n1); mat3 inv = transpose(mat3(modelMatrix)); float e2 = max(.0001,dot(modelMatrix[0].xyz,modelMatrix[0].xyz)); pMou += inv*(p1-pw)/e2; objectNormal = normalize(inv*n1); }' : ''))
        .replace('#include <begin_vertex>', 'vec3 transformed = ' + (o.mou ? 'pMou' : 'position') + '; vL = lum; vO = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying vec3 vO; uniform vec3 uLisere, teinteE; uniform float eclat, uFissure, uT;')
        .replace('#include <color_fragment>', '#include <color_fragment>' + (o.mou ? '\nfloat cote = .5+.5*sin(vO.x*23.+vO.z*9.); diffuseColor.rgb *= .84+.2*cote*cote;' : ''))
        .replace('#include <opaque_fragment>', 'float bord = pow(1.-abs(dot(normalize(vViewPosition), normal)), ' + (o.mou ? '2.2' : '3.') + ');\noutgoingLight += ' + (o.mou ? 'mix(uLisere,diffuseColor.rgb*2.,.55)*bord*.5' : 'uLisere*bord*.22') + ' + diffuseColor.rgb*max(0.,vL) + teinteE*eclat;' + (o.mou ? '\nif (vL < -1.) outgoingLight += vec3(2.1,.55,.05)*uFissure*smoothstep(.55,1.,-1.-vL)*(.75+.25*sin(uT*9.+vO.x*3.+vO.y*2.));' : '') + '\n#include <opaque_fragment>');
    }; return (mats[cle] = m);
  }

  // ---------- les briques ----------
  function n0(n) { return leger && n > 7 ? Math.max(6, Math.round(n * 0.62)) : n; }
  function garde(k, f) { return B[k] || (B[k] = f()); }
  // Un coussin : une boîte dont les coins s'arrondissent. e = 2 : une boule ; 4 à 6 : un gros coussin.
  function co(l, h, p, e, n) {
    n = n0(n || 10); return garde('q' + [l, h, p, e, n], function () {
      var g = new T.BoxGeometry(2, 2, 2, n, n, n), P = g.attributes.position, N = g.attributes.normal, i, a = l / 2, b = h / 2, c = p / 2; e = e || 4;
      for (i = 0; i < P.count; i++) { var x = Math.tan(P.getX(i) * 0.785), y = Math.tan(P.getY(i) * 0.785), z = Math.tan(P.getZ(i) * 0.785), k = Math.pow(Math.pow(Math.abs(x), e) + Math.pow(Math.abs(y), e) + Math.pow(Math.abs(z), e), 1 / e); x /= k; y /= k; z /= k; var nx = Math.sign(x) * Math.pow(Math.abs(x), e - 1) / a, ny = Math.sign(y) * Math.pow(Math.abs(y), e - 1) / b, nz = Math.sign(z) * Math.pow(Math.abs(z), e - 1) / c, q = Math.hypot(nx, ny, nz) || 1; P.setXYZ(i, x * a, y * b, z * c); N.setXYZ(i, nx / q, ny / q, nz / q); } return g;
    });
  }
  function b(l, h, p) { return garde('b' + [l, h, p], function () { return new T.BoxGeometry(l, h, p); }); }
  function cy(a, z, h, n, ouvert) { n = n0(n || 14); return garde('c' + [a, z, h, n, !!ouvert], function () { return new T.CylinderGeometry(a, z, h, n, 1, !!ouvert); }); }
  function sp(r, n, m) { n = n0(n || 14); m = n0(m || 10); return garde('s' + [r, n, m], function () { return new T.SphereGeometry(r, n, m); }); }
  function to(r, e, n, m, arc) { n = leger ? 5 : n || 8; m = n0(m || 24); return garde('t' + [r, e, n, m, arc], function () { return new T.TorusGeometry(r, e, n, m, arc || 6.2832); }); }
  function tube(pts, r, n, m, ferme) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }), !!ferme), n || 12, r, leger ? 5 : m || 7, !!ferme); }
  function disque(r, n) { return garde('d' + [r, n], function () { return new T.CircleGeometry(r, n || 20); }); }
  // Un passepoil : le tour d'un coussin, dans le plan xy (ou xz avec plat).
  function passepoil(l, h, e, r, plat) { var p = [], i, n = 28; for (i = 0; i < n; i++) { var a = i / n * 6.2832, x = Math.cos(a), y = Math.sin(a), k = Math.pow(Math.pow(Math.abs(x), e) + Math.pow(Math.abs(y), e), 1 / e); p.push(plat ? [x / k * l / 2, 0, y / k * h / 2] : [x / k * l / 2, y / k * h / 2, 0]); } return tube(p, r, leger ? 40 : 84, 6, true); }

  // ---------- la Flemme ----------
  var MIEL = '#dd9d28', MIEL2 = '#b9781b', PRUNE = '#7c3a63', OR = '#ffd98a', BOIS = '#6b3a22';
  // Le dossier capitonné : une grille de boutons en losange, des plis entre les boutons, des bourrelets entre les plis. Autour des yeux, le tissu est lisse.
  var PAS = [2.15, 1.72], YEUX = [2.75, 5.3];
  function capiton(x, y) { var a = 2 * x / PAS[0] + y / PAS[1], c = 2 * x / PAS[0] - y / PAS[1], da = Math.abs(a - 2 * Math.round(a / 2)), dc = Math.abs(c - 2 * Math.round(c / 2)); return Math.min(da, dc); }
  function dossier() {
    return garde('dossier', function () {
      var L = 13.4, H = 9, nx = leger ? 54 : 120, ny = leger ? 38 : 84, g = new T.PlaneGeometry(2, 2, nx, ny), P = g.attributes.position, n = P.count, te = new Float32Array(n), pl = new Float32Array(n), i;
      for (i = 0; i < n; i++) {
        var u = P.getX(i), v = P.getY(i), x = u * L / 2, y = (v + 1) * H / 2, m = Math.pow(Math.pow(Math.abs(u), 7) + Math.pow(Math.abs(v), 7), 1 / 7), rond = Math.max(0, (m - 0.74) / 0.26), oeil = Math.min(Math.hypot(x - YEUX[0], y - YEUX[1]), Math.hypot(x + YEUX[0], y - YEUX[1])), force = Math.min(1, Math.max(0.12, (oeil - 1.35) / 1.1)) * Math.min(1, Math.max(0, (1 - m) * 9)), c = capiton(x, y), z = 1.35 - u * u * 0.5 - v * v * 0.25 - 2.9 * Math.pow(rond, 2.4) + (0.62 * Math.pow(c, 0.55) - 0.32) * force;
        if (m > 1e-6) { var k = 1 / Math.max(1, m * 1.0); x *= 1 - 0.05 * rond * rond; void k; } P.setXYZ(i, x, y, z); te[i] = 1 - (1 - Math.pow(c, 0.45)) * 0.5 * force; pl[i] = Math.pow(1 - c, 2.2) * force;
      }
      g.setAttribute('teinte', new T.BufferAttribute(te, 1)); g.setAttribute('pli', new T.BufferAttribute(pl, 1)); g.computeVertexNormals(); return g;
    });
  }
  function boutons(f) { var i, j; for (j = -1; j < 6; j++) for (i = -4; i < 5; i++) { var x = i * PAS[0] + (Math.abs(j) % 2) * PAS[0] / 2, y = j * PAS[1]; if (Math.abs(x) > 5.6 || y < 0.9 || y > 8.2 || Math.min(Math.hypot(x - YEUX[0], y - YEUX[1]), Math.hypot(x + YEUX[0], y - YEUX[1])) < 1.7) continue; f.a(sp(0.17, 10, 7), OR, x, y, 1.06 - x * x * 0.011, { s: [1, 1, 0.6], l: 0.12 }); } return f; }
  var LA = {
    // La tête : le dossier, son rouleau, la lèvre du haut, le nez. Pivot : en bas, au milieu.
    tete: function () { var f = F(); f.a(dossier(), MIEL, 0, 0, 0); f.a(co(13, 8.8, 2.6, 5, 10), MIEL2, 0, 4.4, -1.7); f.a(co(13.6, 2.5, 3.2, 3.2, 14), MIEL, 0, 8.9, -0.8); f.a(co(12.2, 1.25, 2, 3, 14), MIEL, 0, 0.35, 0.75); boutons(f); f.a(passepoil(13.15, 8.75, 6, 0.1), OR, 0, 4.45, -0.95); return f.fin(); },
    nez: function () { return F().a(co(1.7, 1.35, 1.25, 2.4, 10), '#e8ac38', 0, 0, 0).a(sp(0.26, 10, 8), OR, 0, 0.05, 0.6, { s: [1, 1, 0.5], l: 0.15 }).fin(); },
    oeil: function () { var r = 1.3; return F().a(sp(r, 26, 18), '#fff3dc', 0, 0, 0, { l: 0.08 }).a(new T.SphereGeometry(r * 1.006, 24, 6, 0, 6.2832, 0, 0.56), '#c2622a', 0, 0, 0, { r: [DEMI, 0, 0], l: 0.05 }).a(new T.SphereGeometry(r * 1.012, 22, 5, 0, 6.2832, 0, 0.33), '#1c0d16', 0, 0, 0, { r: [DEMI, 0, 0] }).a(sp(0.17, 8, 6), '#ffffff', 0.34, 0.42, 1.2, { l: 1.1, s: [1, 1, 0.4] }).a(sp(0.08, 8, 6), '#ffffff', -0.26, -0.24, 1.29, { l: 0.9, s: [1, 1, 0.4] }).fin(); },
    // Une paupière : une demi-coque. Elle tourne autour de l'œil pour se fermer.
    paupiere: function () { return F().a(new T.SphereGeometry(1.42, n0(26), n0(12), 0, 6.2832, 0, DEMI + 0.06), PRUNE, 0, 0, 0).a(to(1.42, 0.09, 6, 30), '#5a2547', 0, -0.05, 0, { r: [DEMI, 0, 0] }).fin(); },
    poche: function () { return F().a(new T.SphereGeometry(1.4, n0(22), n0(9), 0, 6.2832, DEMI - 0.04, DEMI * 0.75), '#a3578a', 0, 0, 0).fin(); },
    coquart: function () { return F().a(new T.SphereGeometry(1.56, n0(24), n0(12), 0, 6.2832, DEMI - 0.36, DEMI), '#4b2a8a', 0, 0, 0).a(co(1.5, 0.7, 0.8, 2.4, 8), '#6a3bb0', 0.2, -1.35, 0.75).fin(); },
    // Le sourcil : une frange de tapis.
    sourcil: function () { var f = F().a(co(3, 0.62, 0.8, 3, 10), '#8a4a16', 0, 0, 0), i; for (i = -5; i <= 5; i++) f.a(cy(0.13, 0.03, 0.62, 6), i % 2 ? '#a75d1f' : '#c0762c', i * 0.26, -0.42 + Math.abs(i) * 0.012, 0.18, { r: [-0.12, 0, i * 0.05] }); return f.fin(); },
    // La mâchoire : l'assise. Pivot : au fond.
    machoire: function () { var f = F().a(co(13, 2.1, 6.4, 5, 16), MIEL, 0, -1.05, 3.1).a(passepoil(12.7, 6.1, 5, 0.09, true), OR, 0, -0.35, 3.1).a(passepoil(12.7, 6.1, 5, 0.09, true), OR, 0, -1.75, 3.1); return f.fin(); },
    langue: function () { return F().a(co(5.4, 0.8, 4.6, 3, 12), '#ff6f91', 0, 0, 2.2).a(b(0.12, 0.05, 3.2), '#d9486c', 0, 0.41, 2.3).fin(); },
    gueule: function () { return F().a(co(11.4, 5.4, 3, 4, 12), '#2a0a1c', 0, 0, 0).fin(); },
    dents: function () { return F().a(co(1.25, 1.15, 0.7, 3.4, 8), '#fff6e4', -0.68, -0.4, 0, { l: 0.06 }).a(co(1.25, 1.05, 0.7, 3.4, 8), '#fff6e4', 0.68, -0.36, 0, { l: 0.06 }).fin(); },
    // Le bas : le socle, sa frange, ses pieds de bois.
    socle: function () { var f = F().a(co(14.6, 3, 7.2, 6, 10), MIEL2, 0, 1.9, 0), i; for (i = -13; i <= 13; i++) f.a(cy(0.2, 0.07, 1, 6), i % 2 ? '#8a4a16' : '#a75d1f', i * 0.52, 0.35, 3.5); [[-6, 2.6], [6, 2.6]].forEach(function (p) { f.a(cy(0.5, 0.3, 0.9, 12), BOIS, p[0], 0.1, p[1]); }); return f.fin(); },
    // Un bras : le rouleau de l'accoudoir, et sa volute pour poing. Origine : au centre du poing, l'avant-bras part vers l'arrière.
    bras: function () { var f = F().a(co(2.9, 2.9, 5.4, 5, 14), MIEL, 0, 0, -2.6).a(co(3.2, 3.2, 1.1, 3, 14), MIEL, 0, 0, 0).a(to(1.42, 0.12, 6, 30), OR, 0, 0, 0.42).a(sp(0.34, 12, 8), OR, 0, 0, 0.55, { s: [1, 1, 0.6], l: 0.12 }), i; for (i = 0; i < 11; i++) { var a = i / 11 * 6.2832; f.a(co(0.34, 1.02, 0.4, 2.4, 6), i % 2 ? '#e8ac38' : '#d18f22', Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.42, { r: [0, 0, a - DEMI] }); } return f.fin(); },
    manche: function () { return F().a(co(2.5, 2.5, 2.5, 2.3, 10), '#cf8f22', 0, 0, 0).fin(); },
    pouce: function () { return F().a(co(1.05, 1.5, 1.05, 2.5, 8), '#e8ac38', 0, 0, 0).fin(); },
    // Les jambes : un pyjama rayé, et au bout une énorme pantoufle écossaise. Dessous, un petit pied de canapé tout bête.
    pantoufle: function () { var f = F().a(co(2.75, 2.2, 4.6, 2.5, 14), '#ffffff', 0, 0.05, 0.2).a(co(3, 0.5, 4.8, 4, 10), '#5a2a1c', 0, -1.02, 0.2).a(to(1.12, 0.42, 8, 22), '#fff4dc', 0, 0.75, -0.95, { r: [DEMI - 0.5, 0, 0], s: [1.05, 1.15, 1], l: 0.08 }), i; for (i = 0; i < 9; i++) f.a(sp(0.3, 8, 6), '#ffffff', (alea(i) - 0.5) * 0.75, 1.12 + alea(i + 9) * 0.35, 1.05 + (alea(i + 5) - 0.5) * 0.7, { l: 0.12 }); return f.fin(); },
    pied: function () { return F().a(cy(0.75, 0.42, 1.7, 14), BOIS, 0, 0, 0, { r: [DEMI, 0, 0] }).a(to(0.62, 0.11, 6, 20), '#d8b060', 0, 0, 0.35).fin(); },
    jambe: function () { var f = F(), i; for (i = 0; i < 7; i++) f.a(cy(1.02, 1.02, 1.02, 16), i % 2 ? '#e9f0ff' : '#5a7be0', 0, 0, -i, { r: [DEMI, 0, 0] }); return f.fin(); },
    ressort: function () { return garde('ressort', function () { var p = [], i; for (i = 0; i <= 60; i++) p.push([Math.cos(i * 0.62) * (0.5 - i * 0.003), i * 0.045, Math.sin(i * 0.62) * (0.5 - i * 0.003)]); return F().a(tube(p, 0.075, leger ? 70 : 150, 5), '#dfe6f2', 0, 0, 0, { l: 0.12 }).a(sp(0.24, 9, 7), '#dfe6f2', p[60][0], 2.7, p[60][2], { l: 0.1 }).fin(); }); },
    bourre: function () { var f = F(), i; for (i = 0; i < 11; i++) f.a(sp(0.34 + alea(i) * 0.3, 9, 7), i % 3 ? '#fffdf6' : '#f1ead8', (alea(i + 20) - 0.5) * 1.5, (alea(i + 40) - 0.5) * 0.9, (alea(i + 60) - 0.5) * 0.7, { l: 0.1 }); return f.fin(); },
    bosse: function () { return F().a(co(2.5, 2.3, 2.1, 2.2, 12), '#f08a7a', 0, 0.2, 0).a(b(1.9, 0.46, 0.12), '#ffe2b8', 0, 0.62, 0.92, { r: [-0.42, 0, 0.72] }).a(b(1.9, 0.46, 0.12), '#fff0d2', 0, 0.62, 0.95, { r: [-0.42, 0, -0.72] }).fin(); },
    pompon: function () { return F().a(sp(0.85, 14, 11), '#ffffff', 0, 0, 0, { l: 0.12 }).fin(); },
  };
  // Le bonnet de nuit : des anneaux posés sur une courbe qui se balance. On recalcule ses points à chaque image (570 sommets).
  function bonnet() {
    var n = 15, m = leger ? 10 : 18, g = new T.BufferGeometry(), S = 2 * n * (m + 1), P = new Float32Array(S * 3), N = new Float32Array(S * 3), C = new Float32Array(S * 3), I = [], i, k, z, c1 = new T.Color('#2f55d4'), c2 = new T.Color('#e6ecff');
    for (i = 0; i < n; i++) for (z = 0; z < 2; z++) for (k = 0; k <= m; k++) { var q = (i * 2 + z) * (m + 1) + k, c = i % 4 < 2 ? c1 : c2; C[q * 3] = c.r; C[q * 3 + 1] = c.g; C[q * 3 + 2] = c.b; if (!z && k < m) I.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } g.setIndex(I); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('lum', new T.BufferAttribute(new Float32Array(S), 1));
    // a : la base, b : le coude, c : la pointe (dans le repère de la tête). r : le rayon à la base.
    g.plier = function (a, b2, c0, r) { var x = [0, 0, 0], d = [0, 0, 0], e1 = [0, 0, 1], e2 = [0, 0, 0], q2 = 0; for (var i2 = 0; i2 < n * 2; i2++) { var u = ((i2 >> 1) + (i2 & 1)) / n, w = 1 - u, j; for (j = 0; j < 3; j++) { x[j] = w * w * a[j] + 2 * w * u * b2[j] + u * u * c0[j]; d[j] = 2 * w * (b2[j] - a[j]) + 2 * u * (c0[j] - b2[j]); } var l = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= l; d[1] /= l; d[2] /= l; e2[0] = d[1] * e1[2] - d[2] * e1[1]; e2[1] = d[2] * e1[0] - d[0] * e1[2]; e2[2] = d[0] * e1[1] - d[1] * e1[0]; l = Math.hypot(e2[0], e2[1], e2[2]) || 1; e2[0] /= l; e2[1] /= l; e2[2] /= l; var f = [e2[1] * d[2] - e2[2] * d[1], e2[2] * d[0] - e2[0] * d[2], e2[0] * d[1] - e2[1] * d[0]], R = r * Math.pow(1 - u * 0.93, 0.8) * (1 + 0.05 * Math.sin(u * 22)); for (var k2 = 0; k2 <= m; k2++) { var an = k2 / m * 6.2832, ca = Math.cos(an), sa = Math.sin(an); for (j = 0; j < 3; j++) { var nn = e2[j] * ca + f[j] * sa; N[q2 * 3 + j] = nn; P[q2 * 3 + j] = x[j] + nn * R * (j === 2 ? 0.62 : 1); } q2++; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
    return g;
  }
  // Le plaid de grand-mère : des carrés au crochet, jeté sur l'épaule.
  function toilePlaid() { var c = document.createElement('canvas'), g, i, j, k, l = ['#ff7ac8', '#4fd0ff', '#ffd23f', '#7de08a', '#ff9a4d', '#b98aff']; c.width = c.height = 256; g = c.getContext('2d'); g.fillStyle = '#4a2140'; g.fillRect(0, 0, 256, 256); for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) for (k = 0; k < 4; k++) { g.fillStyle = k === 3 ? '#fff4dc' : l[(i * 3 + j * 5 + k * 2) % 6]; var r = 29 - k * 7.6; g.beginPath(); if (g.roundRect) g.roundRect(i * 64 + 32 - r, j * 64 + 32 - r, r * 2, r * 2, 6 + (k > 1 ? 6 : 0)); else g.rect(i * 64 + 32 - r, j * 64 + 32 - r, r * 2, r * 2); g.fill(); } var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
  // L'écossais des pantoufles : des bandes qui se croisent, plus fortes là où elles se superposent.
  function toileEcosse() { var c = document.createElement('canvas'), g, i; c.width = c.height = 128; g = c.getContext('2d'); g.fillStyle = '#c4262e'; g.fillRect(0, 0, 128, 128); function bandes(o, l, k) { g.fillStyle = k; g.fillRect(o, 0, l, 128); g.fillRect(0, o, 128, l); } bandes(20, 34, 'rgba(16,52,40,.62)'); bandes(84, 34, 'rgba(16,52,40,.62)'); for (i = 0; i < 2; i++) { bandes(34 + i * 64, 6, 'rgba(255,214,64,.95)'); bandes(6 + i * 64, 4, 'rgba(255,246,232,.9)'); } var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
  function plaid(l, h) { var g = new T.PlaneGeometry(1, 1, 22, 26), P = g.attributes.position, i, n = P.count; for (i = 0; i < n; i++) { var u = P.getX(i), v = 0.5 - P.getY(i), x = u * l * (1 + 0.1 * v), s = v * h, haut = 1.55, y, z; if (s < haut) { y = 10.15 - Math.pow(1 - s / haut, 2) * 1.2; z = -2 + s / haut * 3.1; } else { y = 10.15 - (s - haut); z = 1.12 + Math.min(1, (s - haut) * 0.9) * 0.62; } z += Math.sin(u * 15 + v * 2) * 0.17 * Math.min(1, v * 2.4); x += Math.sin(v * 7 + u * 3) * 0.1; P.setXYZ(i, x, y, z); } g.computeVertexNormals(); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('lum', new T.BufferAttribute(new Float32Array(n), 1)); return g; }

  // ---------- le salon ----------
  function table() { var f = F().a(co(18.4, 0.85, 8.2, 9, 12), '#a35f2c', 0, -0.42, 6.4).a(co(17.4, 0.2, 7.3, 9, 12), '#cf8a44', 0, -0.02, 6.4), i; for (i = 0; i < 6; i++) f.a(b(17, 0.012, 0.05), '#9a5a30', 0, 0.09, 3.55 + i * 1.15); [[-7.6, 3.6], [7.6, 3.6], [-7.6, 9.2], [7.6, 9.2]].forEach(function (p) { f.a(cy(0.42, 0.26, 3.5, 12), '#7a4526', p[0], -2.4, p[1]); }); return f.fin(); }
  // Le mur, le parquet, le tapis, le lampadaire, les cadres : le sommeil est un art de vivre, ici.
  function piece() {
    var f = F(), i, k; f.a(b(58, 46, 1), '#1f6a73', 0, 17, -12.6).a(b(1, 46, 80), '#1a5a63', -28, 17, 27).a(b(1, 46, 80), '#1a5a63', 28, 17, 27); for (i = -13; i <= 13; i++) f.a(b(0.5, 46, 0.05), '#26767f', i * 2, 17, -12.08); f.a(b(66, 1.5, 0.5), '#f0dcc0', 0, -3.2, -12); f.a(b(66, 0.35, 0.7), '#e4cca8', 0, -2.45, -11.95);
    // Les lames et les murs passent loin derrière la caméra : un bout de lame pile à sa hauteur se dessine par-dessus la table sur certaines cartes graphiques.
    for (i = -11; i <= 11; i++) f.a(b(2.9, 0.3, 80), i % 2 ? '#7a4a30' : '#855236', i * 2.95, -4.15, 24); f.a(co(34, 0.35, 17, 8, 10), '#a5305a', 0, -3.95, 4).a(co(32, 0.36, 15, 8, 10), '#f0c890', 0, -3.93, 4).a(co(30.6, 0.37, 13.6, 8, 10), '#8a2450', 0, -3.91, 4);
    // Trois cadres : un paresseux, un croissant de lune, un oreiller décoré comme un général.
    [[14.2, 9.6, 3.6, 4.4], [19.4, 7.4, 3, 3], [19.2, 11.6, 3.2, 2.4]].forEach(function (p, n) { f.a(co(p[2] + 0.7, p[3] + 0.7, 0.4, 9, 6), '#c9973a', p[0], p[1], -11.9, { l: 0.05 }).a(b(p[2], p[3], 0.1), ['#ffd9a0', '#28346e', '#8ec7c0'][n], p[0], p[1], -11.66); if (n === 0) f.a(co(2.3, 2.5, 0.3, 2.4, 8), '#8a6a50', p[0], p[1] - 0.6, -11.55).a(co(1.7, 1.3, 0.3, 2.3, 8), '#e6cfae', p[0], p[1] + 0.35, -11.42).a(co(0.5, 0.26, 0.2, 2, 6), '#4a3428', p[0] - 0.42, p[1] + 0.4, -11.28, { r: [0, 0, -0.5] }).a(co(0.5, 0.26, 0.2, 2, 6), '#4a3428', p[0] + 0.42, p[1] + 0.4, -11.28, { r: [0, 0, 0.5] }).a(co(0.32, 0.22, 0.2, 2, 6), '#3a2a22', p[0], p[1] + 0.08, -11.24); if (n === 1) f.a(to(0.8, 0.26, 8, 20, 3.9), '#ffe9a8', p[0], p[1], -11.5, { r: [0, 0, 1.2], l: 0.5 }); if (n === 2) f.a(co(1.9, 1.2, 0.3, 3.4, 8), '#fff6e8', p[0], p[1], -11.5).a(co(0.4, 0.4, 0.2, 2, 6), '#ffcf3f', p[0] + 0.4, p[1] - 0.1, -11.3, { l: 0.2 }); });
    f.a(cy(1.5, 1.7, 0.35, 20), '#3a2430', 13.6, -3.85, -7).a(cy(0.13, 0.13, 14, 8), '#c9973a', 13.6, 3, -7).a(co(3.3, 3, 3.3, 3, 10), '#5a3a6a', 22.5, -2.6, -6).a(cy(1.1, 0.8, 1.6, 14), '#e07a4a', -24.4, -3.1, -8); for (k = 0; k < 9; k++) f.a(co(0.8, 4.4, 0.2, 2.2, 6), k % 2 ? '#2f9a5a' : '#3fb56a', -24.4 + (alea(k) - 0.5) * 2.4, 0 + alea(k + 9), -8 + (alea(k + 4) - 0.5) * 1.6, { r: [(alea(k + 2) - 0.5) * 0.7, 0, (alea(k + 7) - 0.5) * 1.1] }); return f.fin();
  }
  function abatJour() { return F().a(cy(1.5, 2.6, 2.9, 24, true), '#ffcf8a', 0, 0, 0, { l: 0.95 }).a(cy(2.6, 2.6, 0.12, 24, true), '#ff9a4d', 0, -1.42, 0, { l: 0.9 }).fin(); }
  // La fenêtre : le cadre seul. Le ciel est peint derrière, le rideau vit devant.
  function fenetre() { var f = F(), W = 11, H = 12.5; f.a(b(W + 1.4, 0.7, 0.8), '#fff0d8', 0, H / 2 + 0.3, 0).a(b(W + 2, 0.6, 1.3), '#fff0d8', 0, -H / 2 - 0.3, 0.2).a(b(0.7, H, 0.8), '#fff0d8', -W / 2 - 0.3, 0, 0).a(b(0.7, H, 0.8), '#fff0d8', W / 2 + 0.3, 0, 0).a(b(0.32, H, 0.4), '#fff0d8', 0, 0, 0).a(b(W, 0.32, 0.4), '#fff0d8', 0, 1.2, 0).a(cy(0.16, 0.16, W + 4.4, 10), '#c9973a', 0, H / 2 + 1.3, 1.1, { r: [0, 0, DEMI] }).a(sp(0.42, 12, 9), '#c9973a', -W / 2 - 2.2, H / 2 + 1.3, 1.1).a(sp(0.42, 12, 9), '#c9973a', W / 2 + 2.2, H / 2 + 1.3, 1.1); return f.fin(); }

  // ---------- les héros et leurs outils ----------
  var OUTILS = {
    tronc: function () { return F().a(co(0.66, 0.78, 0.44, 3, 8), '#ffffff', 0, 0, 0).a(b(0.05, 0.5, 0.02), '#e8e8e8', 0.18, 0, 0.225).fin(); },
    short: function () { return F().a(co(0.6, 0.36, 0.46, 3, 6), '#fff6e8', 0, 0, 0).a(b(0.62, 0.06, 0.47), '#2b2440', 0, 0.14, 0).fin(); },
    membre: function () { return F().a(cy(1, 0.86, 1, 9), '#ffffff', 0, 0, 0).a(sp(1, 9, 6), '#ffffff', 0, 0.5, 0, { s: [1, 0.24, 1] }).fin(); },
    main: function () { return F().a(sp(0.145, 10, 8), '#fffaf0', 0, 0, 0, { l: 0.08 }).fin(); },
    basket: function () { return F().a(co(0.24, 0.19, 0.44, 3, 6), '#ffffff', 0, 0.02, 0.07).a(b(0.25, 0.06, 0.46), '#ff5a7a', 0, -0.07, 0.07).fin(); },
    pompe: function () { return F().a(cy(0.13, 0.13, 0.9, 10), '#ff5a4d', 0, 0.5, 0).a(co(0.62, 0.1, 0.24, 4, 5), '#2b2440', 0, 0.05, 0).a(to(0.14, 0.03, 5, 14), '#ffd23f', 0, 0.94, 0, { r: [DEMI, 0, 0] }).fin(); },
    poignee: function () { return F().a(cy(0.045, 0.045, 0.7, 7), '#dfe6f2', 0, -0.35, 0).a(co(0.66, 0.13, 0.15, 3, 6), '#2b2440', 0, 0, 0).fin(); },
    couverture: function () { return F().a(co(1.5, 0.46, 2.1, 3, 10), '#ff7ac8', 0, 0.16, 0).a(co(1.52, 0.18, 2.12, 3, 8), '#fff4dc', 0, 0.28, 0.02).a(co(1.4, 0.3, 1.9, 3, 8), '#8a5ad8', 0, 0.31, 0).fin(); },
    livre: function () { return F().a(b(1, 1, 1), '#ffffff', 0, 0, 0).a(b(0.94, 0.72, 1.02), '#fff2d6', 0.035, 0, 0.005).fin(); },
    planche: function () { return F().a(co(1, 0.3, 1.5, 7, 8), '#ffffff', 0, 0, 0).a(b(0.96, 0.05, 1.3), '#ffe9c8', 0, 0.14, 0).fin(); },
    oreiller: function () { return F().a(co(1.9, 1.35, 0.8, 2.7, 10), '#ffffff', 0, 0, 0, { l: 0.1 }).a(passepoil(1.78, 1.22, 3.4, 0.05), '#e0dcec', 0, 0, 0).fin(); },
    gant: function () { return F().a(co(2.1, 2, 2.3, 2.3, 16), '#ff2f43', 0, 0.1, -0.2).a(co(0.95, 1.2, 1.35, 2.3, 10), '#ff4a5c', 1, 0.35, 0.05, { r: [0.35, 0, -0.35] }).a(cy(0.86, 0.98, 0.85, 20), '#fff4e4', 0, 0.02, 1.2, { r: [DEMI, 0, 0], l: 0.05 }).a(to(0.97, 0.09, 6, 24), '#ffd23f', 0, 0.02, 1.6, { l: 0.1 }).a(sp(0.34, 10, 8), '#ffffff', -0.5, 0.75, -0.95, { l: 0.5, s: [1.5, 0.8, 0.8] }).fin(); },
    // Une plume : deux barbes de part et d'autre d'une tige plus sombre, cambrée, avec son petit tuyau.
    plume: function () { var f = F(), w = [0.03, 0.13, 0.19, 0.2, 0.15, 0.05], n = 6, i; function c(k, s) { return [s * w[k], (k / (n - 1) - 0.42) * 1.05 + Math.abs(s) * 0.07, 0.16 * Math.sin(k / (n - 1) * 2.6) - 0.055 * Math.abs(s)]; } function lame(s) { var p = [], g = new T.BufferGeometry(); for (i = 0; i < n - 1; i++) { var a = c(i, 0), d = c(i, s), e = c(i + 1, s), h = c(i + 1, 0); (s > 0 ? [a, d, e, a, e, h] : [a, e, d, a, h, e]).forEach(function (v) { p.push(v[0], v[1], v[2]); }); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g; } return f.a(lame(1), '#ffffff', 0, 0, 0, { l: 0.24 }).a(lame(-1), '#e4e8f4', 0, 0, 0, { l: 0.16 }).a(b(0.022, 0.42, 0.02), '#c9b48a', 0, -0.52, 0.01, { l: 0.1 }).fin(); },
    tasse: function () { return F().a(cy(0.55, 0.42, 0.95, 20), '#fff4e4', 0, 0.48, 0).a(cy(0.48, 0.48, 0.02, 20), '#5a2f1c', 0, 0.94, 0).a(to(0.26, 0.075, 7, 16), '#fff4e4', 0.62, 0.5, 0).a(cy(0.561, 0.53, 0.2, 20, true), '#ff5a4d', 0, 0.62, 0).a(cy(0.8, 0.7, 0.08, 24), '#ffe2b8', 0, 0.03, 0).fin(); },
    piece: function () { return F().a(cy(0.3, 0.3, 0.07, 14), '#ffcf3f', 0, 0, 0, { l: 0.2 }).fin(); },
    chaussette: function () { return F().a(co(0.42, 0.95, 0.36, 2.8, 7), '#ffffff', 0, 0.2, 0).a(co(0.42, 0.4, 0.8, 2.5, 7), '#ffffff', 0, -0.24, 0.24).a(co(0.46, 0.16, 0.4, 3, 5), '#ff5a4d', 0, 0.58, 0).fin(); },
    telecommande: function () { var f = F().a(co(0.42, 1.25, 0.2, 4, 6), '#2b2440', 0, 0, 0), i; for (i = 0; i < 6; i++) f.a(b(0.09, 0.09, 0.05), i ? '#d8dcec' : '#ff3b4b', i % 2 ? 0.09 : -0.09, 0.4 - Math.floor(i / 2) * 0.2, 0.1, { l: 0.2 }); return f.fin(); },
    popcorn: function () { return F().a(sp(0.16, 7, 5), '#fff6d8', 0, 0, 0, { l: 0.1 }).a(sp(0.13, 7, 5), '#ffe9a8', 0.13, 0.08, 0).a(sp(0.12, 7, 5), '#fffaf0', -0.07, 0.12, 0.08).fin(); },
    coussin: function () { return F().a(co(2.2, 2.2, 1.1, 3, 10), '#ffffff', 0, 0, 0).a(passepoil(2.08, 2.08, 4, 0.07), OR, 0, 0, 0).a(sp(0.16, 8, 6), OR, 0, 0, 0.5).fin(); },
    // Le tout petit pouf qui reste à la fin.
    pouf: function () { return F().a(co(1.7, 1.1, 1.7, 3, 12), MIEL, 0, 0.6, 0).a(passepoil(1.62, 1.62, 3.4, 0.06, true), OR, 0, 0.92, 0).a(sp(0.2, 12, 9), '#fff3dc', -0.34, 0.75, 0.74, { l: 0.1 }).a(sp(0.2, 12, 9), '#fff3dc', 0.34, 0.75, 0.74, { l: 0.1 }).a(sp(0.1, 9, 7), '#1c0d16', -0.32, 0.74, 0.9).a(sp(0.1, 9, 7), '#1c0d16', 0.32, 0.74, 0.9).a(co(0.36, 0.2, 0.16, 2.4, 6), '#7a2a40', 0, 0.42, 0.84).a(cy(0.1, 0.06, 0.24, 8), BOIS, -0.5, 0, 0.45).a(cy(0.1, 0.06, 0.24, 8), BOIS, 0.5, 0, 0.45).a(cy(0.1, 0.06, 0.24, 8), BOIS, -0.5, 0, -0.45).a(cy(0.1, 0.06, 0.24, 8), BOIS, 0.5, 0, -0.45).fin(); },
  };
  // Des couleurs vives, même si le joueur a choisi une couleur terne.
  function vive(c) { var k = new T.Color(c), t = {}; k.getHSL(t); return '#' + k.setHSL(t.h, Math.max(t.s, t.s < 0.12 ? t.s : 0.7), Math.min(0.68, Math.max(0.5, t.l))).getHexString(); }
  return { U: U, F: F, LA: LA, OUTILS: OUTILS, YEUX: YEUX, MIEL: MIEL, charger: charger, aBout: aBout, matiere: matiere, alea: alea, co: co, sp: sp, cy: cy, to: to, b: b, tube: tube, disque: disque, bonnet: bonnet, plaid: plaid, toilePlaid: toilePlaid, toileEcosse: toileEcosse, table: table, piece: piece, abatJour: abatJour, fenetre: fenetre, vive: vive, garde: garde, n0: n0 };
})();
