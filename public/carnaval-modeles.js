// Le Roi Carnaval, les modèles : la matière papier mâché, les caisses à savon, les grosses têtes, les Arlequins et ce qui roule sur la route.
// Tout est fabriqué ici, sans fichier. Un modèle est une seule géométrie, avec sa couleur et sa lumière propre (« lum ») par sommet.
var CarnavalModeles = (function () {
  var T = null, leger = false, B = {}, mats = {};
  // uT : l'heure. uD : la distance parcourue. uVir : le virage, seulement loin devant. uPente : la rue descend un peu.
  var U = { uT: { value: 0 }, uD: { value: 0 }, uVir: { value: 0 }, uPente: { value: 0.00042 }, uLisere: { value: null }, uEclair: { value: 0 }, uRoi: { value: -9 } };
  var PLI = 'uniform float uVir, uPente; vec4 plier(vec4 p){ float d = max(0., -p.z-9.); p.x += uVir*d*d*.0021; p.y -= uPente*d*d; return p; } ';
  var BRUIT = 'float nH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float nB(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(nH(i),nH(i+vec2(1,0)),f.x),mix(nH(i+vec2(0,1)),nH(i+vec2(1,1)),f.x),f.y);} ';
  function alea(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function charger(t, l) { T = t; if (l !== undefined) leger = l; B = {}; mats = {}; U.uLisere.value = new T.Color('#ffb070'); }

  // Un quartier se fabrique pendant que l'autre se joue : chacun a son cahier de briques et de matières. Rend celui d'avant.
  function cahier(c) { var v = [B, mats]; if (c) { B = c[0]; mats = c[1]; } return v; }
  // Va au bout d'un travail découpé (voir « function* ») : tout de suite, sans pause.
  function aBout(g) { var r; do r = g.next(); while (!r.done); return r.value; }

  // F().a(géométrie, couleur, x, y, z, { r: rotation, s: échelle, l: lumière, plat: facettes, d: [saut, phase] }).fin()
  function F() {
    var l = [], o3 = new T.Object3D(), danse = false, o = {
      a: function (g, c, x, y, z, p) {
        p = p || {}; g = g.index ? g.toNonIndexed() : g.clone(); var r = p.r || [0, 0, 0], s = p.s === undefined ? [1, 1, 1] : p.s.length ? p.s : [p.s, p.s, p.s]; o3.position.set(x || 0, y || 0, z || 0); o3.rotation.set(r[0], r[1], r[2]); o3.scale.set(s[0], s[1], s[2]); o3.updateMatrix(); g.applyMatrix4(o3.matrix); if (p.plat) g.computeVertexNormals(); if (p.d) danse = true; l.push([g, new T.Color(c), p.l || 0, p.d]); return o;
      },
      avec: function (geo, x, y, z, p) { p = p || {}; geo = geo.clone(); var r = p.r || [0, 0, 0]; o3.position.set(x || 0, y || 0, z || 0); o3.rotation.set(r[0], r[1], r[2]); if (p.s && p.s.length) o3.scale.set(p.s[0], p.s[1], p.s[2]); else o3.scale.setScalar(p.s || 1); o3.updateMatrix(); geo.applyMatrix4(o3.matrix); if (geo.attributes.danse) danse = true; l.push([geo]); return o; },
      fin: function () { return aBout(o.finir()); },
      // La même chose en petits morceaux : une ville entière ne doit pas arrêter l'image.
      finir: function* () {
        var n = 0, i, k = 0, u; l.forEach(function (q) { n += q[0].attributes.position.count; }); var A = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), J = new Float32Array(n), W = danse ? new Float32Array(n * 2) : null;
        for (u = 0; u < l.length; u++) { if (u % 250 === 249) yield; var q = l[u], a = q[0].attributes, m = a.position.count; A.set(a.position.array, k * 3); N.set(a.normal.array, k * 3); if (q[1]) for (i = 0; i < m; i++) { C[(k + i) * 3] = q[1].r; C[(k + i) * 3 + 1] = q[1].g; C[(k + i) * 3 + 2] = q[1].b; J[k + i] = q[2]; if (q[3]) { W[(k + i) * 2] = q[3][0]; W[(k + i) * 2 + 1] = q[3][1]; } } else { C.set(a.color.array, k * 3); J.set(a.lum.array, k); if (a.danse) W.set(a.danse.array, k * 2); } k += m; q[0].dispose(); }
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('lum', new T.BufferAttribute(J, 1)); if (W) g.setAttribute('danse', new T.BufferAttribute(W, 2)); return g;
      }
    }; return o;
  }

  // La matière : du papier peint à la main, un liseré de lumière sur les bords, et le monde qui se courbe au loin.
  // o : { r: rugosité, m: métal, papier: grain, deux: deux faces, a: opacité, droit: ne se courbe pas }
  function matiere(cle, o) {
    if (mats[cle]) return mats[cle]; o = o || {}; var C = leger ? T.MeshLambertMaterial : T.MeshStandardMaterial, base = { vertexColors: true, transparent: !!o.a, opacity: o.a || 1, side: o.deux ? T.DoubleSide : T.FrontSide }; if (!leger) { base.roughness = o.r === undefined ? 0.82 : o.r; base.metalness = o.m || 0; } if (o.map) base.map = o.map;
    var m = new C(base), eclat = { value: 0 }, teinte = { value: new T.Color('#ffffff') }, noir = { value: 0 }; m.eclat = eclat; m.noir = noir; m.teinteE = teinte; m.customProgramCacheKey = function () { return 'carnaval' + (o.papier && !leger ? 'p' : '') + (o.map ? 'm' : '') + (o.a ? 'a' : '') + (o.danse ? 'd' : '') + (o.coupe ? 'c' : ''); };
    m.onBeforeCompile = function (s) {
      for (var k in U) s.uniforms[k] = U[k]; s.uniforms.eclat = eclat; s.uniforms.teinteE = teinte; s.uniforms.noir = noir;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lum; ' + (o.danse ? 'attribute vec2 danse; ' : '') + 'uniform float uT; varying float vL; varying vec3 vO, vNM; ' + (o.coupe ? 'varying float vZ; ' : '') + PLI)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = lum; vO = position;' + (o.danse ? '\ntransformed.y += danse.x*abs(sin(uT*4.6+danse.y*6.283)); transformed.x += danse.x*.35*sin(uT*2.3+danse.y*9.);' : ''))
        .replace('#include <project_vertex>', 'vec4 wp = vec4(transformed,1.); vec3 nm = objectNormal;\n#ifdef USE_INSTANCING\nwp = instanceMatrix*wp; nm = mat3(instanceMatrix)*nm;\n#endif\nwp = modelMatrix*wp; ' + (o.coupe ? 'vZ = wp.z; ' : '') + 'wp = plier(wp); vNM = mat3(modelMatrix)*nm; vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying vec3 vO, vNM; uniform vec3 uLisere, teinteE; uniform float eclat, noir, uEclair; ' + (o.coupe ? 'varying float vZ; uniform float uRoi; ' : '') + (o.papier && !leger ? BRUIT : ''))
        .replace('#include <color_fragment>', '#include <color_fragment>' + (o.coupe ? '\nif (vZ > uRoi) discard;' : '') + (o.papier && !leger ? '\nvec2 pp = abs(vNM.y) > .7 ? vO.xz : abs(vNM.x) > abs(vNM.z) ? vO.zy : vO.xy; float bd = nB(vec2(pp.x*1.7+pp.y*.6, pp.y*4.2-pp.x*.8)), gr = nB(pp*13.); diffuseColor.rgb *= .8+.22*bd+.12*gr; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9,.85,.74), smoothstep(.83,.9,nB(pp*2.3+4.))*.22);' : '') + '\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035,.028,.035), noir);')
        .replace('#include <opaque_fragment>', 'float bord = pow(1.-abs(dot(normalize(vViewPosition), normal)), 3.);\noutgoingLight += uLisere*bord*.42*max(0.,vNM.y*.5+.6)*(1.-noir) + diffuseColor.rgb*(vL*(1.-noir*.9) + uEclair) + teinteE*eclat;\n#include <opaque_fragment>');
    }; return (mats[cle] = m);
  }

  // ---------- les briques ----------
  function n0(n) { return leger && n > 7 ? Math.max(6, Math.round(n * 0.6)) : n; }
  function b(l, h, p) { var k = 'b' + [l, h, p]; return B[k] || (B[k] = new T.BoxGeometry(l, h, p)); }
  function bd(l, h, p, r) { if (leger) return b(l, h, p); r = Math.min(r || 0.05, l / 2.01, h / 2.01, p / 2.01); var k = 'd' + [l, h, p, r]; if (B[k]) return B[k]; var s = new T.Shape(), x = l / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); return (B[k] = new T.ExtrudeGeometry(s, { depth: p - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }).translate(0, 0, -p / 2 + r)); }
  function cy(a, z, h, n, o) { n = n0(n || 14); var k = 'c' + [a, z, h, n, !!o]; return B[k] || (B[k] = new T.CylinderGeometry(a, z, h, n, 1, !!o)); }
  function co(r, h, n) { n = n0(n || 12); var k = 'k' + [r, h, n]; return B[k] || (B[k] = new T.ConeGeometry(r, h, n)); }
  function sp(r, n, m) { n = n0(n || 14); m = n0(m || 10); var k = 's' + [r, n, m]; return B[k] || (B[k] = new T.SphereGeometry(r, n, m)); }
  function to(r, e, n, m, arc) { n = leger ? 5 : n || 8; m = n0(m || 24); var k = 't' + [r, e, n, m, arc]; return B[k] || (B[k] = new T.TorusGeometry(r, e, n, m, arc || 6.2832)); }
  function tour(pts, n) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), n0(n || 18)); }
  function tube(pts, r, n, m) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), n || 12, r, leger ? 5 : m || 7); }
  function forme(pts, ep) { var s = new T.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); s.closePath(); return new T.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false }).translate(0, 0, -ep / 2); }
  function vive(c) { var k = new T.Color(c), h = {}; k.getHSL(h); k.setHSL(h.h, Math.min(1, h.s * 1.12), Math.max(0.42, Math.min(0.62, h.l))); return '#' + k.getHexString(); }
  function ombre(c, f) { return '#' + new T.Color(c).multiplyScalar(f).getHexString(); }
  var OR = '#f2b53c', CREME = '#fff0d4', ENCRE = '#241426', ROUGE = '#e8352e', DEMI = Math.PI / 2, FETE = ['#ff4d5a', '#ffc93c', '#2fc4b2', '#4f8cff', '#ff7ac8', '#8ad84a', '#ff8a2a', '#a56bff'];

  // ---------- la caisse à savon : l'avant vers -z, les roues posées à 0 ----------
  function caisse(c, i) {
    var f = F(), k = vive(c), s = ombre(k, 0.6), n; f.a(bd(1.28, 0.42, 2.1, 0.09), k, 0, 0.55, 0.05, { l: 0.1 }).a(bd(1.08, 0.34, 0.6, 0.12), s, 0, 0.52, -1.18, { l: 0.05 }).a(b(1.34, 0.09, 2.14), CREME, 0, 0.58, 0.05).a(bd(1.18, 0.62, 0.16, 0.06), s, 0, 0.98, 0.94, { r: [-0.16, 0, 0] });
    // Le dossier porte un éventail de plumes en papier, différent pour chacun : c'est lui qu'on voit de derrière.
    var P = 7; for (n = 0; n < P; n++) { var a = (n - (P - 1) / 2) * 0.26; f.a(forme([[-0.09, 0], [0.09, 0], [0.15, 0.55], [0, 0.78 + (n % 2) * 0.1], [-0.15, 0.55]], 0.04), n % 2 ? CREME : k, Math.sin(a) * 0.62, 1.12 + Math.cos(a) * 0.1, 1.05, { r: [0.22, 0, -a], l: 0.16 }); }
    f.a(cy(0.05, 0.05, 1.86, 8), '#5a3a26', 0, 0.36, -0.82, { r: [0, 0, DEMI] }).a(cy(0.05, 0.05, 1.86, 8), '#5a3a26', 0, 0.36, 0.76, { r: [0, 0, DEMI] }).a(to(0.21, 0.035, 6, 16), ENCRE, 0, 1.02, -0.62, { r: [-0.7, 0, 0] }).a(cy(0.03, 0.03, 0.4, 6), ENCRE, 0, 0.88, -0.74, { r: [-0.7, 0, 0] });
    [-1, 1].forEach(function (x) { f.a(sp(0.12, 10, 8), '#fff3b8', x * 0.36, 0.62, -1.48, { l: 1.6 }).a(cy(0.17, 0.17, 0.02, 14), CREME, x * 0.655, 0.6, 0.1, { r: [0, 0, DEMI] }).a(cy(0.11, 0.13, 0.42, 10), OR, x * 0.34, 0.5, 1.2, { r: [DEMI - 0.12, 0, 0], l: 0.2 }); });
    // Le pilote : une veste à la couleur du joueur, les gants sur le volant.
    f.a(tour([[0, 0.62], [0.36, 0.66], [0.4, 0.95], [0.3, 1.25], [0.16, 1.4], [0, 1.4]], 14), ombre(k, 0.82), 0, 0, 0.32, { l: 0.08 }); for (n = 0; n < 9; n++) f.a(co(0.13, 0.26, 5), n % 2 ? CREME : ROUGE, Math.sin(n * 0.698) * 0.27, 1.36, 0.32 + Math.cos(n * 0.698) * 0.27, { r: [Math.cos(n * 0.698) * 1.35, 0, -Math.sin(n * 0.698) * 1.35] });
    [-1, 1].forEach(function (x) { f.a(tube([[x * 0.34, 1.2, 0.3], [x * 0.5, 0.98, -0.1], [x * 0.2, 1.04, -0.58]], 0.09, 8, 6), ombre(k, 0.82), 0, 0, 0).a(sp(0.12, 8, 6), CREME, x * 0.2, 1.05, -0.62); }); return f.fin();
  }
  function essieu() { var f = F(), i; [-1, 1].forEach(function (x) { f.a(to(0.31, 0.065, 7, 18), ENCRE, x * 0.82, 0, 0, { r: [0, DEMI, 0] }).a(cy(0.09, 0.09, 0.16, 8), OR, x * 0.82, 0, 0, { r: [0, 0, DEMI], l: 0.2 }); for (i = 0; i < 4; i++) f.a(b(0.05, 0.6, 0.055), CREME, x * 0.82, 0, 0, { r: [i * Math.PI / 4, 0, 0] }); }); return f.fin(); }

  // ---------- les huit grosses têtes : 1,3 m de carton, reconnaissables de dos ----------
  function yeux(f, y, z, e, r) { [-1, 1].forEach(function (x) { f.a(sp(r || 0.13, 10, 8), '#ffffff', x * e, y, z, { s: [1, 1.15, 0.5], l: 0.25 }).a(sp((r || 0.13) * 0.55, 8, 6), ENCRE, x * e, y, z - (r || 0.13) * 0.42, { s: [1, 1.2, 0.5] }); }); }
  var TETES = ['soleil', 'coq', 'renard', 'lune', 'grenouille', 'taureau', 'hibou', 'chat'];
  function tete(i) {
    var f = F(), n, Pl = { plat: 1 }, P = function (o) { o.plat = 1; return o; }; switch (TETES[i % 8]) {
      case 'soleil': f.a(sp(0.6, 14, 10), '#ffc42e', 0, 0.62, 0, P({ l: 0.25 })); for (n = 0; n < 12; n++) f.a(co(0.17, 0.46, 4), n % 2 ? '#ff7a2a' : '#ffdf5a', Math.sin(n * 0.5236) * 0.74, 0.62 + Math.cos(n * 0.5236) * 0.74, 0.02, P({ r: [0, 0, -n * 0.5236], l: 0.35 })); f.a(sp(0.12, 8, 6), '#ff7a2a', 0, 0.56, -0.6).a(sp(0.15, 8, 6), '#ff9a4a', 0.32, 0.46, -0.46).a(sp(0.15, 8, 6), '#ff9a4a', -0.32, 0.46, -0.46); yeux(f, 0.74, -0.52, 0.21); break;
      case 'coq': f.a(sp(0.55, 12, 9), '#f7efe2', 0, 0.58, 0, P({ s: [0.92, 1.08, 1] })); for (n = 0; n < 5; n++) f.a(sp(0.2, 8, 7), '#e02a2a', 0, 1.12 + Math.sin(n / 4 * Math.PI) * 0.24, -0.38 + n * 0.21, { s: [0.45, 1.25, 0.8], l: 0.12 }); f.a(co(0.17, 0.42, 5), '#ffb02a', 0, 0.55, -0.66, P({ r: [-DEMI, 0, 0], l: 0.1 })).a(sp(0.14, 8, 6), '#e02a2a', 0, 0.28, -0.52, { s: [0.7, 1.3, 0.6] }); for (n = 0; n < 7; n++) f.a(forme([[-0.09, 0], [0.09, 0], [0, 0.5]], 0.05), ['#2a7a6a', '#e07a2a', '#c8352e'][n % 3], (n - 3) * 0.13, 0.28, 0.44, { r: [2.55, 0, (n - 3) * 0.1] }); yeux(f, 0.72, -0.44, 0.24, 0.12); break;
      case 'renard': f.a(sp(0.56, 12, 9), '#f07a2a', 0, 0.55, 0, P({ s: [1.05, 0.95, 1] })).a(co(0.34, 0.6, 7), '#fff0dc', 0, 0.42, -0.55, P({ r: [-DEMI, 0, 0], s: [1, 1, 0.8] })).a(sp(0.09, 8, 6), ENCRE, 0, 0.45, -0.86); [-1, 1].forEach(function (x) { f.a(co(0.26, 0.62, 4), '#f07a2a', x * 0.36, 1.12, 0.02, P({ r: [0, 0.78, x * -0.2] })).a(co(0.13, 0.26, 4), ENCRE, x * 0.42, 1.36, 0.02, P({ r: [0, 0.78, x * -0.2] })); }); yeux(f, 0.68, -0.46, 0.25, 0.11); break;
      case 'lune': for (n = 0; n < 11; n++) { var a = -1.25 + n * 0.25, w = Math.cos(a * 1.18) * 0.34 + 0.06; f.a(sp(w, 9, 7), n % 2 ? '#cfe0ff' : '#e8f0ff', 0.3 - Math.cos(a) * 0.62 + 0.12, 0.72 + Math.sin(a) * 0.72, 0, P({ s: [1, 1, 1.15], l: 0.38 })); } f.a(sp(0.13, 8, 6), '#ffffff', -0.02, 0.8, -0.38, { s: [1, 1.1, 0.5], l: 0.3 }).a(sp(0.065, 8, 6), ENCRE, -0.02, 0.8, -0.45).a(forme(etoile(0.26, 0.11), 0.08), '#ffd23f', 0.42, 0.78, 0, { l: 0.9 }); break;
      case 'grenouille': f.a(sp(0.6, 14, 9), '#4fc04a', 0, 0.5, 0, P({ s: [1.12, 0.82, 1] })).a(sp(0.52, 12, 8), '#d8f0a0', 0, 0.36, -0.14, { s: [1.1, 0.6, 1] }); [-1, 1].forEach(function (x) { f.a(sp(0.24, 10, 8), '#4fc04a', x * 0.33, 0.98, -0.08, Pl).a(sp(0.18, 10, 8), '#ffffff', x * 0.33, 1.02, -0.18, { l: 0.25 }).a(sp(0.09, 8, 6), ENCRE, x * 0.33, 1.03, -0.33); for (n = 0; n < 3; n++) f.a(sp(0.08, 6, 5), '#2f8a3a', x * (0.2 + n * 0.14), 0.75 - n * 0.16, 0.42 - n * 0.02); }); break;
      case 'taureau': f.a(sp(0.58, 12, 9), '#7a3f2a', 0, 0.58, 0, P({ s: [1.05, 1, 1] })).a(sp(0.34, 10, 8), '#e8b89a', 0, 0.38, -0.42, { s: [1.15, 0.8, 0.8] }).a(to(0.13, 0.035, 6, 14), OR, 0, 0.24, -0.7, { l: 0.5 }); [-1, 1].forEach(function (x) { f.a(tube([[x * 0.45, 0.85, 0], [x * 0.85, 0.95, 0], [x * 0.98, 1.3, -0.05]], 0.11, 8, 7), CREME, 0, 0, 0, { l: 0.12 }).a(sp(0.17, 8, 6), '#7a3f2a', x * 0.62, 0.66, 0.05, { s: [1.3, 0.6, 0.5] }); }); yeux(f, 0.72, -0.48, 0.22, 0.11); break;
      case 'hibou': f.a(sp(0.6, 12, 9), '#8a5ac8', 0, 0.6, 0, P({ s: [1, 1.08, 0.95] })); [-1, 1].forEach(function (x) { f.a(co(0.16, 0.5, 4), '#b88af0', x * 0.38, 1.2, 0, P({ r: [0, 0, x * -0.42] })).a(cy(0.27, 0.27, 0.06, 14), CREME, x * 0.25, 0.72, -0.5, { r: [DEMI, 0, 0] }).a(cy(0.16, 0.16, 0.08, 12), '#ffc42e', x * 0.25, 0.72, -0.53, { r: [DEMI, 0, 0], l: 0.4 }).a(sp(0.08, 8, 6), ENCRE, x * 0.25, 0.72, -0.59); }); for (n = 0; n < 9; n++) f.a(forme([[-0.13, 0], [0.13, 0], [0, -0.24]], 0.04), n % 2 ? '#b88af0' : '#6a3fa8', (n % 3 - 1) * 0.3, 0.92 - Math.floor(n / 3) * 0.22, 0.52 + (Math.floor(n / 3) === 1 ? 0.06 : 0), { r: [-0.1, 0, 0] }); f.a(co(0.1, 0.24, 4), '#ff9a2a', 0, 0.55, -0.62, { r: [-2.4, 0, 0] }); break;
      default: f.a(sp(0.57, 12, 9), '#3a3550', 0, 0.55, 0, P({ s: [1.08, 0.94, 0.98] })); [-1, 1].forEach(function (x) { f.a(co(0.24, 0.48, 4), '#3a3550', x * 0.36, 1.08, 0, P({ r: [0, 0.78, x * -0.18] })).a(sp(0.15, 8, 6), '#fff0dc', x * 0.13, 0.36, -0.5, { s: [1, 0.75, 0.7] }); for (n = 0; n < 2; n++) f.a(b(0.46, 0.02, 0.02), CREME, x * 0.42, 0.4 - n * 0.1, -0.5, { r: [0, x * 0.3, x * (0.1 - n * 0.2)] }); }); f.a(cy(0.2, 0.26, 0.34, 12), '#d8352e', 0.02, 1.16, 0.05, { r: [0, 0, -0.1] }).a(sp(0.06, 6, 5), OR, 0.04, 1.36, 0.05, { l: 0.4 }).a(sp(0.06, 6, 5), '#ff9ab0', 0, 0.45, -0.6); yeux(f, 0.66, -0.47, 0.23, 0.13);
    } return f.fin();
  }
  function etoile(r, q, n) { var l = []; n = n || 5; for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n, s = i % 2 ? q : r; l.push([Math.sin(a) * s, Math.cos(a) * s]); } return l; }

  // ---------- l'Arlequin sur son monocycle : corps, roue et bras à part ----------
  function arlequin() {
    var f = F(), i, k, c = ['#ff4d5a', '#ffd23f', '#2fc4b2', '#6a4fd8']; for (i = 0; i < 4; i++) for (k = 0; k < 8; k++) f.a(co(0.17, 0.2, 4), c[(i + k) % 4], Math.sin(k * 0.785) * (0.27 - i * 0.02), 1.12 + i * 0.17, Math.cos(k * 0.785) * (0.27 - i * 0.02), { s: [1, 1.1, 0.5], r: [0, k * 0.785, 0], plat: 1 });
    f.a(cy(0.24, 0.3, 0.78, 10), '#3a2a5a', 0, 1.38, 0).a(b(0.09, 0.75, 0.09), '#7a7a8a', 0, 0.75, 0).a(sp(0.3, 12, 9), '#fbf6ee', 0, 2.08, 0, { l: 0.1 }).a(sp(0.07, 8, 6), ROUGE, 0, 2.04, 0.3, { l: 0.4 }).a(to(0.3, 0.08, 6, 14), CREME, 0, 1.8, 0, { r: [DEMI, 0, 0] });
    [-1, 1].forEach(function (x) { f.a(tube([[0, 2.25, 0], [x * 0.34, 2.62, 0], [x * 0.62, 2.3, 0.05]], 0.12, 8, 6), x < 0 ? '#ff4d5a' : '#2fc4b2', 0, 0, 0).a(sp(0.09, 8, 6), OR, x * 0.64, 2.24, 0.05, { l: 0.6 }).a(b(0.13, 0.2, 0.03), '#241426', x * 0.12, 2.14, 0.27, { r: [0, 0, x * 0.4] }).a(tube([[x * 0.13, 1.05, 0], [x * 0.3, 0.75, 0.2], [x * 0.16, 0.42, 0.05]], 0.085, 7, 6), x < 0 ? '#ffd23f' : '#6a4fd8', 0, 0, 0); }); return f.fin();
  }
  function roue1() { var f = F().a(to(0.38, 0.07, 7, 18), ENCRE, 0, 0, 0, { r: [0, DEMI, 0] }), i; for (i = 0; i < 4; i++) f.a(b(0.04, 0.74, 0.04), OR, 0, 0, 0, { r: [i * Math.PI / 4, 0, 0], l: 0.2 }); return f.fin(); }
  function batte() { return F().a(tube([[0, 0, 0], [0.12, -0.3, 0.1], [0, -0.5, 0.3]], 0.08, 6, 6), '#ff4d5a', 0, 0, 0).a(cy(0.2, 0.09, 1.15, 10), '#ffd23f', 0, -0.5, 0.85, { r: [DEMI, 0, 0], l: 0.15 }).a(cy(0.205, 0.17, 0.2, 10), '#ff4d5a', 0, -0.5, 1.2, { r: [DEMI, 0, 0], l: 0.15 }).fin(); }

  // ---------- ce qui roule, tombe et brille ----------
  function tambour() { var f = F().a(cy(0.92, 0.92, 1.7, 16), '#d8352e', 0, 0, 0, { r: [0, 0, DEMI], l: 0.08 }), i; [-1, 1].forEach(function (x) { f.a(cy(0.98, 0.98, 0.16, 16), OR, x * 0.82, 0, 0, { r: [0, 0, DEMI], l: 0.25 }).a(cy(0.86, 0.86, 0.03, 16), CREME, x * 0.91, 0, 0, { r: [0, 0, DEMI] }); }); for (i = 0; i < 8; i++) f.a(b(1.6, 0.06, 0.06), CREME, 0, Math.cos(i * 0.785) * 0.93, Math.sin(i * 0.785) * 0.93, { r: [0, (i % 2 ? 1 : -1) * 0.0, 0], l: 0.1 }); return f.fin(); }
  // Un étal de marché, trop près de la route : haut, rayé, franchement infranchissable.
  function etal() { var f = F(), i; f.a(bd(2.5, 0.9, 1.3, 0.06), '#8a5a3a', 0, 0.45, 0); for (i = 0; i < 7; i++) f.a(b(0.38, 0.06, 1.75), i % 2 ? CREME : '#ff4d5a', -1.14 + i * 0.38, 2.2, 0.05, { r: [0.22, 0, 0], l: 0.14 }).a(co(0.19, 0.24, 3), i % 2 ? CREME : '#ff4d5a', -1.14 + i * 0.38, 1.9, 0.92, { r: [Math.PI, 0, 0], l: 0.14 }); [-1, 1].forEach(function (x) { f.a(cy(0.05, 0.05, 2.2, 6), CREME, x * 1.2, 1.1, 0.6).a(cy(0.05, 0.05, 2.3, 6), CREME, x * 1.2, 1.15, -0.6); }); for (i = 0; i < 12; i++) f.a(sp(0.17, 7, 6), FETE[i % 8], -1 + (i % 6) * 0.4, 1 + (i > 5 ? 0.05 : 0), i > 5 ? -0.2 : 0.35, { l: 0.12 }); f.a(b(2.5, 0.16, 0.05), '#ffd23f', 0, 0.75, 0.68, { l: 0.5 }); return f.fin(); }
  function lampion() { return F().a(tour([[0, -0.42], [0.2, -0.38], [0.38, -0.12], [0.38, 0.12], [0.2, 0.38], [0, 0.42]], 10), '#ffb02a', 0, 0, 0, { l: 1.25, plat: 1 }).a(cy(0.17, 0.17, 0.08, 8), '#d8352e', 0, 0.42, 0).a(cy(0.17, 0.17, 0.08, 8), '#d8352e', 0, -0.42, 0).a(co(0.06, 0.26, 5), '#ffd23f', 0, -0.58, 0, { r: [Math.PI, 0, 0], l: 0.5 }).fin(); }
  function obus() { var f = F().a(sp(0.5, 12, 9), '#ff4d9a', 0, 0, 0, { l: 0.35, plat: 1 }), i; for (i = 0; i < 6; i++) f.a(b(0.1, 1.02, 0.1), i % 2 ? '#ffd23f' : '#4fe0ff', Math.sin(i * 1.047) * 0.44, 0, Math.cos(i * 1.047) * 0.44, { r: [0, i * 1.047, 0], s: [1, 0.8, 0.5], l: 0.4 }); return f.fin(); }
  // Les serpentins autour d'une caisse prise.
  function noeud() { var f = F(), i, k, p; for (i = 0; i < 4; i++) { p = []; for (k = 0; k <= 16; k++) { var a = k / 16 * 9.5 + i * 1.57; p.push([Math.sin(a) * (1.15 - k * 0.018), 0.25 + k * 0.105, Math.cos(a) * (1.35 - k * 0.022)]); } f.a(tube(p, 0.07, leger ? 26 : 44, 4), ['#ff4d9a', '#ffd23f', '#4fe0ff', '#8aff6a'][i], 0, 0, 0, { l: 0.45 }); } return f.fin(); }
  function flamme() { return F().a(co(0.17, 1, 8), '#ffffff', 0, 0, 0.5, { r: [DEMI, 0, 0], l: 1 }).fin(); }
  function ampoule() { return F().a(sp(0.1, 6, 5), '#ffffff', 0, 0, 0, { l: 1 }).fin(); }
  function plume() { return F().a(co(0.3, 0.9, 6), '#ffe27a', 0, 0, 0, { r: [Math.PI, 0, 0], l: 1.4, plat: 1 }).fin(); }

  // Le panneau d'un virage : une grosse flèche blanche sur fond rouge, qui montre où tourner. s : 1 à droite, -1 à gauche.
  function panneau(s) { var f = F(), i; [-1, 1].forEach(function (x) { f.a(cy(0.1, 0.1, 2.2, 6), CREME, x * 0.9, 1.1, -0.1); }); f.a(bd(3, 1.7, 0.2, 0.08), '#e8202c', 0, 2.2, 0, { l: 0.35 }).a(bd(3.25, 1.95, 0.12, 0.05), CREME, 0, 2.2, -0.08, { l: 0.2 }); for (i = 0; i < 2; i++) f.a(forme([[-0.5, 0.62], [0, 0.62], [0.55, 0], [0, -0.62], [-0.5, -0.62], [0.05, 0]].map(function (p) { return [p[0] * s, p[1]]; }), 0.1), '#ffffff', s * (-0.55 + i * 0.95), 2.2, 0.14, { l: 1.1 }); return f.fin(); }
  // Un morceau de papier mâché déchiré, un peu courbe.
  function eclatPapier() { return F().a(forme([[-0.6, -0.3], [-0.1, -0.5], [0.55, -0.25], [0.4, 0.2], [0.65, 0.45], [0, 0.35], [-0.45, 0.5]], 0.09), '#ffffff', 0, 0, 0, { r: [0.2, 0, 0] }).a(forme([[-0.4, 0], [0.5, -0.1], [0.3, 0.5], [-0.3, 0.4]], 0.08), '#ffffff', 0.05, 0.3, 0.16, { r: [0.8, 0, 0] }).fin(); }
  return { panneau: panneau, eclatPapier: eclatPapier, U: U, PLI: PLI, BRUIT: BRUIT, F: F, charger: charger, cahier: cahier, aBout: aBout, matiere: matiere, alea: alea, leger: function () { return leger; }, b: b, bd: bd, cy: cy, co: co, sp: sp, to: to, tour: tour, tube: tube, forme: forme, etoile: etoile, vive: vive, ombre: ombre, OR: OR, CREME: CREME, ENCRE: ENCRE, ROUGE: ROUGE, FETE: FETE, TETES: TETES,
    caisse: caisse, essieu: essieu, tete: tete, arlequin: arlequin, roue1: roue1, batte: batte, tambour: tambour, etal: etal, lampion: lampion, obus: obus, noeud: noeud, flamme: flamme, ampoule: ampoule, plume: plume };
})();
