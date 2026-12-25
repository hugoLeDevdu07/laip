// Le Dernier Wagon, les modèles : les ratons laveurs, l'inspecteur, la locomotive, les wagons coupés comme une maison de poupée, le dirigeable et le butin.
// Tout est fabriqué ici, sans fichier. Un modèle est une seule géométrie, avec sa couleur et sa lumière propre (attribut « lum ») par sommet.
var WagonModeles = (function () {
  var P = WagonTrain, L = P.LONG, H = P.TOIT, T = null, leger = false, B = {}, mats = {};
  // Ce que partagent toutes les matières : l'heure, la distance parcourue, la teinte des lampes de chaque wagon, et l'obscurité d'un tunnel.
  var U = { uT: { value: 0 }, uD: { value: 0 }, uTeintes: { value: [] }, uSombre: { value: 0 }, uLisere: { value: null }, uChaud: { value: 1 }, uBrume: { value: null } };
  var BRUIT = 'float nH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float nB(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(nH(i),nH(i+vec2(1,0)),f.x),mix(nH(i+vec2(0,1)),nH(i+vec2(1,1)),f.x),f.y);} float nF(vec2 p){return nB(p)*.55+nB(p*2.1+7.)*.3+nB(p*4.3+3.)*.15;} ';
  function alea(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function charger(t, l) { T = t; if (l !== undefined) leger = l; B = {}; mats = {}; U.uLisere.value = new T.Color('#5f86d8'); U.uBrume.value = new T.Color('#2a4a80'); U.uTeintes.value = []; for (var i = 0; i < 7; i++) U.uTeintes.value.push(new T.Color('#ffb060')); }

  // ---------- assembler ----------
  // F().a(géométrie, couleur, x, y, z, { r: [rx, ry, rz], s: échelle ou [x, y, z], l: lumière, plat: facettes }).fin()
  function F() {
    var l = [], o3 = new T.Object3D(), o = {
      a: function (g, c, x, y, z, p) {
        p = p || {}; g = g.index ? g.toNonIndexed() : g.clone(); if (p.plat) g.computeVertexNormals(); o3.position.set(x || 0, y || 0, z || 0); var r = p.r || [0, 0, 0], s = p.s === undefined ? [1, 1, 1] : p.s.length ? p.s : [p.s, p.s, p.s];
        o3.rotation.set(r[0], r[1], r[2]); o3.scale.set(s[0], s[1], s[2]); o3.updateMatrix(); g.applyMatrix4(o3.matrix); l.push([g, new T.Color(c), p.l || 0]); return o;
      },
      avec: function (geo, x, y, z, p) { p = p || {}; geo = geo.clone(); o3.position.set(x || 0, y || 0, z || 0); var r = p.r || [0, 0, 0]; o3.rotation.set(r[0], r[1], r[2]); o3.scale.setScalar(p.s || 1); o3.updateMatrix(); geo.applyMatrix4(o3.matrix); l.push([geo]); return o; },
      fin: function () {
        var n = 0, i, k = 0; l.forEach(function (q) { n += q[0].attributes.position.count; }); var A = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), J = new Float32Array(n);
        l.forEach(function (q) { var a = q[0].attributes, m = a.position.count; A.set(a.position.array, k * 3); N.set(a.normal.array, k * 3); if (q[1]) for (i = 0; i < m; i++) { C[(k + i) * 3] = q[1].r; C[(k + i) * 3 + 1] = q[1].g; C[(k + i) * 3 + 2] = q[1].b; J[k + i] = q[2]; } else { C.set(a.color.array, k * 3); J.set(a.lum.array, k); } k += m; q[0].dispose(); });
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('lum', new T.BufferAttribute(J, 1)); return g;
      }
    }; return o;
  }

  // ---------- la matière ----------
  // Dehors, la lune et le ciel. Dans un wagon (sous le toit, entre les parois), rien de tout ça : deux lampes par wagon, à sa teinte, calculées ici. Aucune ombre à préparer, et chaque salon garde son ambiance.
  // u : { x0: décalage du wagon, une fois décroché }
  function matiere(cle, o) {
    if (mats[cle]) return mats[cle]; o = o || {}; var x0 = { value: 0 }, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.r === undefined ? 0.72 : o.r, metalness: o.m || 0, transparent: !!o.a, opacity: o.a || 1, side: o.deux ? T.DoubleSide : T.FrontSide, shadowSide: T.BackSide, fog: !o.loin });
    m.decal = x0; m.customProgramCacheKey = function () { return 'wagon' + (o.dehors ? '-d' : '') + (o.tourne ? '-t' : '') + (o.a ? '-a' : '') + (o.grain ? '-g' : '') + (o.loin ? '-l' : ''); };
    m.onBeforeCompile = function (s) {
      s.uniforms.uT = U.uT; s.uniforms.uTeintes = U.uTeintes; s.uniforms.uSombre = U.uSombre; s.uniforms.uLisere = U.uLisere; s.uniforms.uChaud = U.uChaud; s.uniforms.uBrume = U.uBrume; s.uniforms.x0 = x0;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lum; varying float vL; varying vec3 vM, vNM, vO; uniform float uT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = lum; vO = position;' + (o.tourne ? '\nfloat ph = instanceMatrix[3][0]*1.7, an = uT*2.2+ph, ca = cos(an), sa = sin(an); transformed.xz = mat2(ca,-sa,sa,ca)*transformed.xz; transformed.y += sin(uT*3.2+ph)*.07;' : ''))
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wm = vec4(transformed,1.); vec3 nm = objectNormal;\n#ifdef USE_INSTANCING\nwm = instanceMatrix*wm; nm = mat3(instanceMatrix)*nm;\n#endif\nvM = (modelMatrix*wm).xyz; vNM = mat3(modelMatrix)*nm;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying vec3 vM, vNM, vO; ' + (o.grain ? BRUIT : '') + 'uniform vec3 uBrume; uniform vec3 uTeintes[7], uLisere; uniform float uSombre, x0, uT, uChaud;')
        .replace('#include <color_fragment>', '#include <color_fragment>' + (o.grain ? '\nvec2 gp = abs(vNM.y) > .6 ? vO.xz : vec2(vO.x+vO.z, vO.y); float gr = nF(gp*1.1), st = nF(vec2(gp.x*.12, gp.y*1.6)); diffuseColor.rgb *= .62+.5*gr+.28*st;' : ''))
        .replace('#include <opaque_fragment>', [
          'float bord = pow(1.-abs(dot(normalize(vViewPosition), normal)), 3.);',
          'vec3 lueur = diffuseColor.rgb*vL;',
          'outgoingLight = outgoingLight*(1.-uSombre*.82) + uLisere*bord*.5*max(0.,vNM.y*.5+.6)*(1.-uSombre*.7) + lueur;',
          o.dehors ? '' : 'float xi = vM.x-x0, k = floor(xi/8.); if(k >= 0. && k < 6.5 && vM.y > -.04 && vM.y < 3.24 && abs(vM.z) < 1.66){',
          o.dehors ? '' : ' int ki = int(k); vec3 te = uTeintes[ki]; float lx = xi-k*8.; vec3 N = normalize(vNM), so = vec3(0.); for(int i=0;i<2;i++){ vec3 d = vec3((i==0?2.:6.)-lx, 2.75-vM.y, .1-vM.z); float d2 = dot(d,d); so += te*(max(0.,dot(N,d/sqrt(d2)))*.85+.2)/(1.+d2*.34); }',
          o.dehors ? '' : ' float coin = smoothstep(-.05,.7,vM.y)*.35+.65; coin *= smoothstep(-1.75,-.6,vM.z)*.3+.7; vec3 ndv = vec3(max(0.,N.z)*.16+max(0.,N.y)*.05);',
          o.dehors ? '' : ' outgoingLight = diffuseColor.rgb*(so*2.5*coin*uChaud + mix(te,vec3(1.),.4)*(.13+ndv)) + te*bord*.16 + lueur; }',
          o.loin ? 'float br = clamp((-vM.y+4.)/34.+.18+(-vM.z-40.)/420.,0.,.82); outgoingLight = mix(outgoingLight, uBrume, br*(1.-min(1.,vL*.5)));' : '',
          '#include <opaque_fragment>'].join('\n'));
    }; return (mats[cle] = m);
  }

  // ---------- les briques ----------
  function n0(n) { return leger && n > 7 ? Math.max(6, Math.round(n * 0.62)) : n; }
  function b(l, h, p) { var k = 'b' + [l, h, p]; return B[k] || (B[k] = new T.BoxGeometry(l, h, p)); }
  // Une boîte aux arêtes adoucies : la lumière accroche les bords, et rien n'a l'air d'un cube.
  function bd(l, h, p, r) { if (leger) return b(l, h, p); r = Math.min(r || 0.05, l / 2.01, h / 2.01, p / 2.01); var k = 'd' + [l, h, p, r]; if (B[k]) return B[k]; var s = new T.Shape(), x = l / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); return (B[k] = new T.ExtrudeGeometry(s, { depth: p - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }).translate(0, 0, -p / 2 + r)); }
  function cy(a, z, h, n, o) { n = n0(n || 14); var k = 'c' + [a, z, h, n, !!o]; return B[k] || (B[k] = new T.CylinderGeometry(a, z, h, n, 1, !!o)); }
  function co(r, h, n) { n = n0(n || 12); var k = 'k' + [r, h, n]; return B[k] || (B[k] = new T.ConeGeometry(r, h, n)); }
  function sp(r, n, m) { n = n0(n || 16); m = n0(m || 12); var k = 's' + [r, n, m]; return B[k] || (B[k] = new T.SphereGeometry(r, n, m)); }
  function to(r, e, n, m, arc) { n = leger ? 5 : n || 8; m = n0(m || 24); var k = 't' + [r, e, n, m, arc]; return B[k] || (B[k] = new T.TorusGeometry(r, e, n, m, arc || 6.2832)); }
  function tour(pts, n) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), n0(n || 18)); }
  function tube(pts, r, n, m) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), n || 12, r, leger ? 5 : m || 7); }
  function vive(c) { var k = new T.Color(c), h = {}; k.getHSL(h); k.setHSL(h.h, Math.min(1, h.s * 1.15), Math.max(0.42, Math.min(0.62, h.l))); return k; }
  function ombre(c, f) { return '#' + new T.Color(c).multiplyScalar(f).getHexString(); }
  var OR = '#e8ab3c', LAITON = '#c98a35', ACAJOU = '#5b2a1c', NOYER = '#3d2217', CREME = '#f6e9cf', NOIR = '#17151f', FER = '#2a2c3a';

  // ---------- le raton laveur : tourné vers +z, les pieds à 0, 1,9 m avec les oreilles ----------
  var POIL = '#8f96a8', CLAIR = '#d5d9e2', MASQUE = '#20202c';
  function corps(c) {
    var f = F(), k = '#' + vive(c).getHexString(), i, pts = [[0, 0.36], [0.27, 0.38], [0.39, 0.5], [0.42, 0.64], [0.38, 0.82], [0.28, 0.98], [0.2, 1.06], [0, 1.08]];
    // Le maillot rayé du cambrioleur, à la couleur du joueur.
    for (i = 0; i < pts.length - 2; i++) f.a(tour([pts[i], [(pts[i][0] + pts[i + 1][0]) / 2 + 0.012, (pts[i][1] + pts[i + 1][1]) / 2], pts[i + 1]], 20), i === 0 ? '#343a55' : i % 2 ? k : CREME, 0, 0, 0, { s: [1, 1, 0.9] });
    f.a(to(0.4, 0.045, 8, 22), '#4a2c1c', 0, 0.52, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.9, 1] }).a(bd(0.15, 0.13, 0.05, 0.02), OR, 0, 0.52, 0.375, { l: 0.3 });
    f.a(to(0.235, 0.085, 8, 20), k, 0, 1.03, 0, { r: [Math.PI / 2, 0, 0], l: 0.22 }).a(co(0.13, 0.3, 8), k, 0.1, 0.9, 0.25, { r: [0.3, 0, 2.8], l: 0.22 }); return f.fin();
  }
  function tete() {
    var f = F(); f.a(sp(0.42, 22, 16), POIL, 0, 0.3, 0, { s: [1.08, 0.92, 0.95] }).a(sp(0.4, 20, 14), CLAIR, 0, 0.22, 0.06, { s: [1.06, 0.72, 0.95] });
    [-1, 1].forEach(function (s) {
      f.a(sp(0.175, 14, 10), MASQUE, s * 0.185, 0.31, 0.27, { s: [1.25, 0.78, 0.72], r: [0, s * 0.35, s * -0.32] }).a(sp(0.16, 12, 8), CLAIR, s * 0.2, 0.49, 0.25, { s: [1.2, 0.36, 0.6], r: [0, 0, s * -0.3] });
      f.a(sp(0.088, 14, 10), '#ffffff', s * 0.158, 0.32, 0.372, { s: [0.9, 1.1, 0.55], l: 0.5 }).a(sp(0.052, 10, 8), '#120d18', s * 0.15, 0.32, 0.415, { s: [0.95, 1.15, 0.5] }).a(sp(0.018, 6, 5), '#ffffff', s * 0.15 + 0.018, 0.345, 0.442, { l: 1.6 });
      f.a(sp(0.15, 12, 9), POIL, s * 0.31, 0.63, -0.02, { s: [0.95, 1.05, 0.42], r: [0, 0, s * -0.35] }).a(sp(0.1, 10, 8), '#e8b5a8', s * 0.31, 0.62, 0.035, { s: [0.9, 1, 0.35], r: [0, 0, s * -0.35] });
      f.a(co(0.09, 0.2, 6), CLAIR, s * 0.42, 0.2, 0.05, { r: [0, 0, s * -1.9] });
    });
    f.a(sp(0.16, 14, 10), '#f4f1ea', 0, 0.17, 0.37, { s: [1, 0.72, 1.05] }).a(sp(0.06, 10, 8), '#15121c', 0, 0.225, 0.525, { s: [1.2, 0.85, 0.8], l: 0.05 }).a(b(0.07, 0.3, 0.04), MASQUE, 0, 0.48, 0.355, { r: [-0.45, 0, 0] }).a(to(0.055, 0.013, 5, 10, 3), '#15121c', 0, 0.125, 0.5, { r: [0.2, 0, Math.PI] }); return f.fin();
  }
  function bras() { return F().a(new T.CapsuleGeometry(0.085, 0.3, 4, n0(10)), CREME, 0, -0.17, 0).a(sp(0.105, 10, 8), MASQUE, 0, -0.39, 0.01, { s: [1, 0.95, 1.1] }).fin(); }
  function jambe() { return F().a(new T.CapsuleGeometry(0.11, 0.16, 4, n0(10)), '#343a55', 0, -0.12, 0).a(sp(0.135, 12, 8), MASQUE, 0, -0.31, 0.055, { s: [0.95, 0.62, 1.4] }).fin(); }
  function queue() { var f = F(), i; for (i = 0; i < 6; i++) f.a(sp(0.16 + Math.sin((i + 0.6) / 6 * Math.PI) * 0.06, 12, 9), i % 2 ? '#2c2d3a' : POIL, 0, i * i * 0.022, -i * 0.15 - 0.05, { s: [0.95, 0.95, 0.92] }); return f.fin(); }
  // Le sac, à la couleur du joueur : il grossit avec le butin. L'or qui dépasse brille.
  function sac(c) { var k = '#' + vive(c).getHexString(); return F().a(tour([[0, 0], [0.3, 0.03], [0.43, 0.22], [0.4, 0.45], [0.2, 0.66], [0.13, 0.72], [0.24, 0.86], [0, 0.8]], 16), ombre(k, 0.72), 0, 0, 0, { l: 0.08 }).a(to(0.15, 0.035, 6, 14), OR, 0, 0.71, 0, { r: [Math.PI / 2, 0, 0], l: 0.4 }).a(cy(0.13, 0.13, 0.03, 14), '#ffd45a', 0.02, 0.35, -0.42, { r: [Math.PI / 2, 0, 0], l: 0.6 }).fin(); }
  // Huit coiffes : on se reconnaît de loin, même quand deux couleurs se ressemblent.
  function coiffe(i, c) {
    var f = F(), k = '#' + vive(c).getHexString(), s = ombre(k, 0.62), D = { l: 0.1 }; switch (i % 8) {
      case 0: f.a(cy(0.44, 0.44, 0.05, 20), s, 0, 0, 0, D).a(cy(0.31, 0.27, 0.46, 20), k, 0, 0.25, 0, D).a(cy(0.285, 0.28, 0.1, 20), CREME, 0, 0.09, 0); break; // haut-de-forme
      case 1: f.a(cy(0.43, 0.43, 0.05, 20), s, 0, 0, 0, D).a(sp(0.29, 18, 12), k, 0, 0.06, 0, { s: [1, 0.95, 1], l: 0.1 }).a(cy(0.297, 0.297, 0.08, 20), CREME, 0, 0.06, 0); break; // melon
      case 2: f.a(sp(0.37, 18, 10), k, -0.05, 0.05, 0, { s: [1.1, 0.42, 1.1], r: [0, 0, 0.18], l: 0.1 }).a(cy(0.025, 0.03, 0.12, 6), s, -0.05, 0.22, 0); break; // béret
      case 3: f.a(sp(0.34, 18, 10), k, 0, 0.02, 0, { s: [1.05, 0.62, 1.05], l: 0.1 }).a(cy(0.28, 0.33, 0.05, 18), s, 0, -0.01, 0.2, { s: [1, 1, 1.05], r: [0.18, 0, 0] }); break; // gavroche
      case 4: f.a(co(0.34, 0.62, 16), k, 0, 0.26, -0.03, { r: [-0.18, 0, 0.12], l: 0.1 }).a(to(0.31, 0.07, 8, 20), CREME, 0, 0, 0, { r: [Math.PI / 2, 0, 0] }).a(sp(0.1, 10, 8), CREME, -0.05, 0.6, -0.1); break; // bonnet pointu
      case 5: f.a(cy(0.6, 0.6, 0.05, 24), k, 0, 0.02, 0, { s: [1, 1, 0.92], l: 0.1 }).a(to(0.59, 0.045, 6, 26), s, 0, 0.05, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.92, 1] }).a(co(0.27, 0.5, 16), k, 0, 0.26, 0, D).a(cy(0.265, 0.27, 0.07, 18), CREME, 0, 0.07, 0); break; // sombrero
      case 6: f.a(cy(0.31, 0.32, 0.26, 18), k, 0, 0.12, 0, D).a(cy(0.325, 0.325, 0.07, 18), OR, 0, 0.03, 0, { l: 0.3 }).a(cy(0.26, 0.32, 0.04, 16), NOIR, 0, 0, 0.2, { r: [0.15, 0, 0] }).a(sp(0.05, 8, 6), OR, 0, 0.14, 0.31, { l: 0.5 }); break; // casquette de groom
      default: f.a(cy(0.45, 0.45, 0.045, 20), s, 0, 0, 0, D).a(cy(0.24, 0.3, 0.3, 18), k, 0, 0.16, 0, D).a(cy(0.305, 0.305, 0.07, 18), CREME, 0, 0.06, 0).a(tube([[0.24, 0.1, 0], [0.34, 0.45, -0.08], [0.2, 0.75, -0.25]], 0.055, 10, 6), CREME, 0, 0, 0, { l: 0.12 }); // feutre à plume
    } return f.fin();
  }
  function moustache() { return F().a(tube([[0, 0, 0], [0.13, -0.05, 0.01], [0.26, 0.03, -0.05], [0.31, 0.11, -0.08]], 0.05, 10, 7), '#2a1a12', 0, 0, 0).a(tube([[0, 0, 0], [-0.13, -0.05, 0.01], [-0.26, 0.03, -0.05], [-0.31, 0.11, -0.08]], 0.05, 10, 7), '#2a1a12', 0, 0, 0).a(to(0.1, 0.014, 5, 14), OR, 0.155, 0.17, 0.02, { l: 0.4 }).fin(); }
  // La malle où l'on se cache, dans les wagons.
  function malle() { return F().a(bd(1.15, 0.62, 0.8, 0.07), '#7a4326', 0, 0.31, 0).a(bd(1.18, 0.28, 0.84, 0.09), '#8f5230', 0, 0.76, 0).a(b(0.1, 0.92, 0.88), LAITON, -0.36, 0.46, 0, { l: 0.1 }).a(b(0.1, 0.92, 0.88), LAITON, 0.36, 0.46, 0, { l: 0.1 }).a(bd(0.2, 0.2, 0.06, 0.02), OR, 0, 0.6, 0.43, { l: 0.4 }).a(cy(0.16, 0.16, 0.02, 14), '#d84a3a', -0.12, 0.28, 0.41, { r: [Math.PI / 2, 0, 0], l: 0.1 }).a(b(0.24, 0.15, 0.02), '#4a90c8', 0.13, 0.3, 0.41, { r: [0, 0, 0.2], l: 0.1 }).fin(); }

  // ---------- l'inspecteur : un blaireau en uniforme, deux fois plus large que nous ----------
  function flicCorps() {
    var f = F(), i, V = '#28407e'; f.a(tour([[0, 0.34], [0.42, 0.36], [0.6, 0.62], [0.62, 0.95], [0.46, 1.32], [0.28, 1.46], [0, 1.48]], 22), V, 0, 0, 0, { s: [1, 1, 0.88], l: 0.05 }).a(tour([[0.44, 0.36], [0.625, 0.62], [0.63, 0.72], [0.45, 0.5]], 22), '#1c2c5c', 0, 0, 0, { s: [1, 1, 0.9] });
    for (i = 0; i < 4; i++) [-1, 1].forEach(function (s) { f.a(sp(0.045, 8, 6), OR, s * 0.14, 0.72 + i * 0.17, 0.545 - i * i * 0.025, { l: 0.6 }); }); f.a(to(0.58, 0.05, 8, 24), '#4a2c1c', 0, 0.68, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.88, 1] }).a(bd(0.2, 0.16, 0.05, 0.02), OR, 0, 0.68, 0.54, { l: 0.5 }); [-1, 1].forEach(function (s) { f.a(bd(0.34, 0.07, 0.3, 0.03), OR, s * 0.4, 1.35, 0, { r: [0, 0, s * -0.35], l: 0.35 }); }); return f.fin();
  }
  function flicTete() {
    var f = F(); f.a(sp(0.4, 20, 14), '#f1efe9', 0, 0.28, 0, { s: [1.05, 0.9, 1] }); [-1, 1].forEach(function (s) { f.a(sp(0.2, 14, 10), '#1c1b24', s * 0.2, 0.34, 0.16, { s: [0.72, 1.35, 1.25], r: [0.2, 0, s * 0.12] }).a(sp(0.06, 10, 8), '#ffffff', s * 0.17, 0.35, 0.375, { l: 0.6 }).a(sp(0.034, 8, 6), '#a01818', s * 0.16, 0.34, 0.42, { l: 0.2 }).a(b(0.17, 0.05, 0.06), '#f1efe9', s * 0.17, 0.445, 0.375, { r: [0, 0, s * 0.42] }).a(sp(0.1, 8, 6), '#1c1b24', s * 0.36, 0.5, -0.04); });
    f.a(sp(0.17, 14, 10), '#f1efe9', 0, 0.18, 0.4, { s: [1, 0.8, 1.2] }).a(sp(0.075, 10, 8), '#15121c', 0, 0.25, 0.6).a(tube([[0, 0, 0], [0.16, -0.08, -0.02], [0.32, 0, -0.1], [0.36, 0.1, -0.14]], 0.07, 10, 7), '#d9d4c8', 0, 0.13, 0.53).a(tube([[0, 0, 0], [-0.16, -0.08, -0.02], [-0.32, 0, -0.1], [-0.36, 0.1, -0.14]], 0.07, 10, 7), '#d9d4c8', 0, 0.13, 0.53);
    f.a(cy(0.38, 0.34, 0.26, 20), '#28407e', 0, 0.68, 0, { r: [-0.06, 0, 0] }).a(cy(0.35, 0.35, 0.07, 20), OR, 0, 0.56, 0, { l: 0.4 }).a(cy(0.3, 0.38, 0.04, 18), NOIR, 0, 0.54, 0.2, { r: [0.2, 0, 0] }).a(sp(0.075, 10, 8), '#ffd45a', 0, 0.7, 0.37, { l: 0.9, s: [1, 1, 0.4] }); return f.fin();
  }
  function flicBras() { return F().a(new T.CapsuleGeometry(0.13, 0.36, 4, n0(10)), '#28407e', 0, -0.2, 0).a(cy(0.145, 0.145, 0.07, 12), OR, 0, -0.4, 0, { l: 0.3 }).a(sp(0.14, 10, 8), CREME, 0, -0.52, 0).fin(); }
  function flicJambe() { return F().a(new T.CapsuleGeometry(0.16, 0.18, 4, n0(10)), '#1c2c5c', 0, -0.14, 0).a(sp(0.18, 12, 8), NOIR, 0, -0.34, 0.08, { s: [0.95, 0.6, 1.5] }).fin(); }
  function lanterne() { return F().a(to(0.12, 0.018, 5, 14), LAITON, 0, -0.02, 0, { l: 0.2 }).a(cy(0.05, 0.13, 0.1, 10), LAITON, 0, -0.16, 0).a(cy(0.11, 0.11, 0.24, 10), '#ffe2a0', 0, -0.33, 0, { l: 2.6 }).a(cy(0.14, 0.14, 0.05, 10), LAITON, 0, -0.47, 0).fin(); }

  // ---------- le butin ----------
  // Six formes ordinaires, le cadeau (8) et la grande bouteille (9). Toutes brillent : on les voit de l'autre bout de la pièce.
  function butin(q) {
    var f = F(), O2 = { l: 0.55 }, i; switch (q) {
      case 0: f.a(cy(0.2, 0.2, 0.06, 20), '#ffcf45', 0, 0.28, 0, { r: [Math.PI / 2, 0, 0], l: 0.6 }).a(to(0.19, 0.028, 6, 22), '#ffe58a', 0, 0.28, 0, { l: 0.7 }).a(b(0.07, 0.2, 0.09), '#ffeaa0', 0, 0.28, 0, { l: 0.8 }); break; // pièce
      case 1: f.a(tour([[0, 0], [0.14, 0.02], [0.05, 0.06], [0.04, 0.2], [0.17, 0.3], [0.21, 0.48], [0.18, 0.47], [0, 0.32]], 16), '#ffc23a', 0, 0, 0, O2).a(sp(0.04, 8, 6), '#ff4a5a', 0.18, 0.38, 0, { l: 1 }).a(sp(0.04, 8, 6), '#4ac8ff', -0.18, 0.38, 0, { l: 1 }); break; // calice
      case 2: f.a(new T.OctahedronGeometry(0.22), '#58e0ff', 0, 0.3, 0, { s: [1, 1.15, 1], l: 0.8, plat: true }).a(new T.OctahedronGeometry(0.15), '#d8f8ff', 0, 0.36, 0, { s: [1, 0.6, 1], l: 1.1, plat: true }); break; // diamant
      case 3: f.a(cy(0.13, 0.19, 0.17, 4), '#ffbf30', 0, 0.12, 0, { r: [0, 0.785, 0], s: [1.6, 1, 0.8], l: 0.55, plat: true }).a(cy(0.1, 0.15, 0.13, 4), '#ffd766', 0, 0.28, 0, { r: [0, 0.785, 0], s: [1.6, 1, 0.8], l: 0.6, plat: true }); break; // lingots
      case 4: for (i = 0; i < 12; i++) f.a(sp(0.052, 8, 6), '#fff4ea', Math.cos(i / 12 * 6.283) * 0.18, 0.28 + Math.sin(i / 12 * 6.283) * 0.18, 0, { l: 0.7 }); f.a(new T.OctahedronGeometry(0.09), '#ff4a7a', 0, 0.06, 0.02, { l: 1.1, plat: true }); break; // collier
      case 5: f.a(tour([[0, 0.02], [0.14, 0.08], [0.2, 0.22], [0.16, 0.4], [0.07, 0.52], [0, 0.55]], 18), '#c8307a', 0, 0, 0, { l: 0.45 }).a(to(0.185, 0.022, 6, 20), '#ffd45a', 0, 0.2, 0, { r: [Math.PI / 2, 0, 0], l: 0.8 }).a(to(0.15, 0.02, 6, 18), '#ffd45a', 0, 0.38, 0, { r: [Math.PI / 2, 0, 0], l: 0.8 }).a(cy(0.05, 0.12, 0.06, 12), '#ffd45a', 0, 0, 0, { l: 0.6 }); break; // œuf impérial
      case 8: f.a(bd(0.52, 0.44, 0.52, 0.05), '#7a3cff', 0, 0.26, 0, { l: 0.35 }).a(bd(0.58, 0.14, 0.58, 0.04), '#9a62ff', 0, 0.5, 0, { l: 0.4 }).a(b(0.12, 0.6, 0.6), '#ffe14a', 0, 0.29, 0, { l: 0.7 }).a(b(0.6, 0.6, 0.12), '#ffe14a', 0, 0.29, 0, { l: 0.7 }).a(to(0.12, 0.035, 6, 14), '#ffe14a', 0.11, 0.67, 0, { r: [0, 0, 0.5], l: 0.8 }).a(to(0.12, 0.035, 6, 14), '#ffe14a', -0.11, 0.67, 0, { r: [0, 0, -0.5], l: 0.8 }); break;
      default: f.a(tour([[0, 0], [0.25, 0.02], [0.28, 0.1], [0.28, 0.62], [0.22, 0.82], [0.095, 1], [0.085, 1.28], [0, 1.28]], 22), '#e8a020', 0, 0, 0, { l: 0.55 }).a(cy(0.1, 0.1, 0.12, 14), '#fff0b8', 0, 1.22, 0, { l: 0.8 }).a(sp(0.12, 12, 8), '#fff0b8', 0, 1.33, 0, { l: 0.8, s: [1, 0.8, 1] }).a(cy(0.287, 0.287, 0.34, 22), CREME, 0, 0.38, 0, { l: 0.3 }).a(P5(0.13), '#c8302a', 0, 0.38, 0.29, { l: 0.5 }); // la Cuvée du siècle
    } return f.fin();
  }
  function P5(r) { var s = new T.Shape(), i; for (i = 0; i < 10; i++) { var a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * 0.45 : r; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q * Math.cos(a), q * Math.sin(a)); } return new T.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }); }
  function dynamite() { var f = F(); [-0.09, 0.09, 0].forEach(function (x, i) { f.a(cy(0.085, 0.085, 0.46, 10), '#e2352b', x, i === 2 ? 0.24 : 0.09, 0, { r: [Math.PI / 2, 0, 0], l: 0.25 }); }); return f.a(b(0.34, 0.33, 0.08), '#2a1a12', 0, 0.14, 0).a(tube([[0, 0.24, 0.2], [0, 0.4, 0.26], [0.06, 0.5, 0.2]], 0.02, 8, 5), CREME, 0, 0, 0).fin(); }
  function bouchon() { return F().a(cy(0.13, 0.1, 0.24, 12), '#d8a868', 0, 0, 0, { r: [0, 0, Math.PI / 2], l: 0.4 }).a(sp(0.16, 12, 8), '#ecc48a', 0.13, 0, 0, { s: [0.7, 1, 1], l: 0.4 }).fin(); }
  function coffre() { var f = F().a(bd(1.15, 1.35, 0.85, 0.07), '#3c4a63', 0, 0.72, 0).a(bd(0.98, 1.16, 0.06, 0.03), '#53637f', 0, 0.73, 0.43).a(b(1.2, 0.08, 0.9), LAITON, 0, 0.08, 0, { l: 0.1 }).a(b(1.2, 0.08, 0.9), LAITON, 0, 1.36, 0, { l: 0.1 }); [[-0.4, 0.28], [-0.4, 1.18], [0.4, 0.28], [0.4, 1.18]].forEach(function (p) { f.a(sp(0.045, 8, 6), OR, p[0], p[1], 0.47, { l: 0.3 }); }); return f.fin(); }
  function volant() { var f = F().a(to(0.24, 0.035, 7, 22), OR, 0, 0, 0, { l: 0.45 }).a(cy(0.08, 0.08, 0.1, 12), OR, 0, 0, 0, { r: [Math.PI / 2, 0, 0], l: 0.45 }), i; for (i = 0; i < 3; i++) f.a(b(0.05, 0.46, 0.04), OR, 0, 0, 0, { r: [0, 0, i * 1.047], l: 0.45 }); return f.fin(); }

  // ---------- le train ----------
  // mur, bois : les parois. tapis : le sol. lampe : la teinte de la lumière. peau : la robe extérieure du wagon.
  var SALONS = {
    restaurant: { nom: 'WAGON-RESTAURANT', mur: '#8e2433', bois: ACAJOU, tapis: '#c23a3a', tapis2: '#e8b04a', lampe: '#ffb35c', peau: '#8c1f2e' }, bar: { nom: 'WAGON-BAR', mur: '#0f5a4a', bois: '#4a2a1a', tapis: '#17403c', tapis2: '#d9a441', lampe: '#ffc070', peau: '#0e4a44' },
    nuit: { nom: 'WAGON-LITS', mur: '#31407e', bois: '#5a3a2a', tapis: '#24306a', tapis2: '#8a9ae0', lampe: '#a9a4ff', peau: '#26356f' }, casino: { nom: 'CASINO ROULANT', mur: '#5a1f6e', bois: '#3a1a2a', tapis: '#a81f46', tapis2: '#f0b93a', lampe: '#ff9a62', peau: '#4e1c63' },
    serre: { nom: 'JARDIN D’HIVER', mur: '#cfe0c0', bois: '#e6e0c8', tapis: '#7a8a5a', tapis2: '#a8b878', lampe: '#ffe08a', peau: '#2f6a42' }, livres: { nom: 'BIBLIOTHÈQUE', mur: '#5a4028', bois: NOYER, tapis: '#8a3a28', tapis2: '#d8a050', lampe: '#ff9c48', peau: '#5a3420' },
    aquarium: { nom: 'AQUARIUM', mur: '#12465e', bois: '#1c2c3e', tapis: '#164a66', tapis2: '#3a9ab0', lampe: '#5fd8f0', peau: '#12506a' }, bal: { nom: 'WAGON-BAL', mur: '#2c1450', bois: '#1a1030', tapis: '#24123e', tapis2: '#ff5ac8', lampe: '#ff7ae0', peau: '#6a1f7a' },
    poste: { nom: 'WAGON POSTAL', mur: '#a8803a', bois: '#6a4522', tapis: '#8a6a3a', tapis2: '#6a4e28', lampe: '#ffc878', peau: '#a86a1c' },
  };
  function rideau(f, x, y, h, c, z) { var i; for (i = 0; i < 4; i++) f.a(cy(0.05, 0.06, h, 8), i % 2 ? c : ombre(c, 0.8), x + (i - 1.5) * 0.075, y, z); }
  function bouteille(f, x, y, z, c, s, l) { s = s || 1; f.a(cy(0.055 * s, 0.055 * s, 0.22 * s, 8), c, x, y + 0.11 * s, z, { l: l || 0.25 }).a(cy(0.02 * s, 0.045 * s, 0.12 * s, 8), c, x, y + 0.27 * s, z, { l: l || 0.25 }); }
  function applique(f, x) { f.a(cy(0.05, 0.07, 0.12, 10), OR, x, 2.02, -1.5, { l: 0.2 }).a(tour([[0.07, 0], [0.16, 0.2], [0.14, 0.2], [0.05, 0.02]], 14), '#fff0c8', x, 2.06, -1.42, { l: 1.5 }); }
  function chaise(f, x, z, s, c) { f.a(bd(0.4, 0.1, 0.4, 0.04), c, x, 0.45, z).a(bd(0.09, 0.62, 0.42, 0.04), c, x + s * 0.2, 0.75, z); [-0.15, 0.15].forEach(function (a) { [-0.15, 0.15].forEach(function (d) { f.a(cy(0.025, 0.02, 0.42, 6), NOYER, x + a, 0.21, z + d); }); }); }
  function plante(f, x, z, h, n) { var i; f.a(tour([[0, 0], [0.16, 0], [0.22, 0.3], [0.19, 0.3], [0, 0.26]], 12), '#c86a3a', x, 0, z); for (i = 0; i < n; i++) { var a = i * 2.4, r = 0.25 + alea(i + x) * 0.3, y = h * (0.6 + alea(i) * 0.5); f.a(tube([[0, 0.28, 0], [Math.cos(a) * r * 0.5, y * 0.8, Math.sin(a) * r * 0.4], [Math.cos(a) * r * 1.3, y, Math.sin(a) * r * 0.7], [Math.cos(a) * r * 1.9, y * 0.75, Math.sin(a) * r]], 0.035, 8, 5), ['#3f9a4a', '#5fbf58', '#2f7a48'][i % 3], x, 0, z, { l: 0.05 }); } }
  var MEUBLES = {
    restaurant: function (f) {
      [1.55, 6.35].forEach(function (x, i) { f.a(cy(0.52, 0.6, 0.62, 20), CREME, x, 0.5, -0.85).a(cy(0.53, 0.53, 0.04, 20), '#ffffff', x, 0.83, -0.85, { l: 0.1 }).a(cy(0.06, 0.1, 0.03, 10), OR, x, 0.87, -0.85).a(cy(0.02, 0.02, 0.18, 6), OR, x, 0.95, -0.85).a(tour([[0.05, 0.16], [0.17, 0], [0.16, 0], [0.04, 0.15]], 12), '#ffd890', x, 1, -0.85, { l: 2.2 }); [-0.27, 0.27].forEach(function (d) { f.a(cy(0.13, 0.09, 0.025, 14), '#ffffff', x + d, 0.865, -0.68, { l: 0.15 }); }); f.a(sp(0.12, 12, 8), i ? '#d8dce8' : '#e8a24a', x + 0.27, 0.9, -0.68, { s: [1, 0.7, 1], l: 0.15 }); bouteille(f, x - 0.24, 0.85, -1.05, '#2f6a3a', 1); chaise(f, x - 0.82, -0.85, -1, '#a83040'); chaise(f, x + 0.82, -0.85, 1, '#a83040'); });
    },
    bar: function (f) {
      var i, C = ['#3fbf6a', '#e88a2a', '#d84a5a', '#5ab8e8', '#e8d04a', '#b06ae0']; f.a(bd(2.7, 0.92, 0.5, 0.05), '#5a2e1a', 1.7, 0.46, -0.72).a(bd(2.85, 0.09, 0.66, 0.04), '#9a5a2c', 1.7, 0.96, -0.7).a(b(2.6, 0.04, 0.03), OR, 1.7, 0.7, -0.45, { l: 0.3 }).a(cy(0.03, 0.03, 2.6, 8), OR, 1.7, 0.2, -0.38, { r: [0, 0, Math.PI / 2], l: 0.3 });
      [1.35, 1.8, 2.25].forEach(function (y, r) { f.a(b(2.6, 0.05, 0.24), '#6a3a1c', 1.7, y, -1.42).a(b(2.6, 0.02, 0.02), '#ffd070', 1.7, y + 0.035, -1.3, { l: 1.4 }); for (i = 0; i < 12; i++) if (alea(i + r * 13) > 0.12) bouteille(f, 0.55 + i * 0.21, y + 0.03, -1.42, C[(i * 5 + r) % 6], 0.95 + alea(i) * 0.25, 0.55); });
      [0.75, 1.55, 2.35].forEach(function (x) { f.a(cy(0.19, 0.17, 0.08, 14), '#c23a3a', x, 0.62, -0.18).a(cy(0.03, 0.03, 0.6, 8), OR, x, 0.3, -0.18).a(cy(0.17, 0.19, 0.04, 14), OR, x, 0.03, -0.18); }); f.a(tour([[0, 0], [0.09, 0], [0.09, 0.2], [0, 0.18]], 10), '#ffc84a', 1.1, 1.01, -0.6, { l: 0.7 }).a(sp(0.09, 8, 6), '#ffffff', 1.1, 1.21, -0.6, { l: 0.5 });
      f.a(bd(1.35, 1.05, 0.55, 0.05), '#17131c', 6.3, 0.72, -1.1).a(b(1.25, 0.05, 0.24), '#f6f0e4', 6.3, 0.86, -0.75, { l: 0.2 }); for (i = 0; i < 8; i++) f.a(b(0.06, 0.05, 0.14), '#17131c', 5.77 + i * 0.15, 0.9, -0.8); f.a(b(1.3, 0.1, 0.1), '#17131c', 6.3, 0.76, -0.66).a(to(0.42, 0.035, 6, 24), '#ff4a7a', 6.3, 2, -1.52, { l: 2.6 }).a(tube([[-0.2, 0.2, 0], [0, 0, 0], [0.2, 0.2, 0], [-0.2, 0.2, 0]], 0.025, 14, 5), '#5ae8ff', 6.3, 1.98, -1.5, { l: 2.8 }).a(cy(0.025, 0.025, 0.24, 6), '#5ae8ff', 6.3, 1.86, -1.5, { l: 2.8 });
    },
    nuit: function (f) {
      [1.65, 6.3].forEach(function (x, i) { [0.42, 1.62].forEach(function (y, e) { var c = [['#5a6ad8', '#e8c86a'], ['#d86a8a', '#6ac8b0']][i][e]; f.a(bd(2.3, 0.16, 0.95, 0.05), '#6a4430', x, y, -1.05).a(bd(2.2, 0.14, 0.9, 0.06), '#ffffff', x, y + 0.14, -1.05).a(bd(0.42, 0.16, 0.6, 0.07), '#f4f0ff', x - 0.82, y + 0.28, -1.05).a(sp(0.5, 16, 10), c, x + 0.18, y + 0.2, -1.05, { s: [1.7, 0.62, 0.86] }).a(sp(0.2, 14, 10), ['#e8b890', '#c89070', '#f0c8a0', '#d8a080'][i * 2 + e], x - 0.78, y + 0.46, -1, { s: [1, 0.95, 1] }).a(co(0.19, 0.42, 10), c, x - 0.95, y + 0.62, -1, { r: [0, 0, 0.9] }).a(sp(0.06, 8, 6), '#ffffff', x - 1.14, y + 0.74, -1); f.a(b(2.3, 0.06, 0.04), OR, x, y + 0.02, -0.56, { l: 0.2 }); });
        [-1.12, 1.12].forEach(function (d) { f.a(cy(0.045, 0.045, 2.6, 8), '#8a5a3c', x + d, 1.3, -0.56); }); rideau(f, x - 1.0, 1.95, 1.7, '#d8a83a', -0.5); rideau(f, x + 1.0, 1.95, 1.7, '#d8a83a', -0.5); }); f.a(sp(0.2, 14, 10), '#fff6d0', 3.35, 2.35, -1.35, { l: 1.6 });
    },
    casino: function (f) {
      var i; f.a(cy(0.72, 0.6, 0.1, 26), '#8a4a22', 1.75, 0.86, -0.75).a(cy(0.64, 0.64, 0.05, 26), '#1f8a4a', 1.75, 0.92, -0.75, { l: 0.1 }).a(cy(0.1, 0.3, 0.8, 12), '#5a2a16', 1.75, 0.42, -0.75); for (i = 0; i < 18; i++) f.a(b(0.13, 0.03, 0.11), i % 2 ? '#d82a34' : '#1a1420', 1.75 + Math.cos(i / 18 * 6.283) * 0.44, 0.96, -0.75 + Math.sin(i / 18 * 6.283) * 0.44, { r: [0, -i / 18 * 6.283, 0], l: 0.3 }); f.a(co(0.13, 0.2, 12), OR, 1.75, 1.03, -0.75, { l: 0.5 }).a(sp(0.045, 8, 6), '#ffffff', 2.1, 1, -0.55, { l: 1 });
      [5.35, 6.2, 7.05].forEach(function (x, k) { var c = ['#e23a4a', '#3a8ae8', '#e8a02a'][k]; f.a(bd(0.66, 1.75, 0.55, 0.1), c, x, 0.88, -1.15).a(b(0.5, 0.36, 0.05), '#fff6e0', x, 1.2, -0.86, { l: 1 }); for (i = 0; i < 3; i++) f.a(sp(0.06, 8, 6), ['#e8303a', '#ffc82a', '#3aa84a'][(i + k) % 3], x - 0.15 + i * 0.15, 1.2, -0.82, { l: 1 }); f.a(sp(0.12, 10, 8), '#ffe04a', x, 1.84, -1.15, { l: 2.2 }).a(bd(0.5, 0.08, 0.2, 0.03), OR, x, 0.82, -0.82, { l: 0.3 }).a(cy(0.025, 0.025, 0.4, 6), '#c8ccd8', x + 0.38, 1.15, -1).a(sp(0.07, 8, 6), '#ff3a3a', x + 0.38, 1.38, -1, { l: 0.5 }); });
      ['#e8303a', '#1a1420', '#e8303a', '#1a1420'].forEach(function (c, k) { f.a(bd(0.24, 0.34, 0.03, 0.01), '#ffffff', 1.05 + k * 0.46, 2.3 + Math.sin(k) * 0.08, -1.5, { r: [0, 0, 0.25 - k * 0.17], l: 0.3 }).a(new T.OctahedronGeometry(0.07), c, 1.05 + k * 0.46, 2.3 + Math.sin(k) * 0.08, -1.47, { l: 0.3 }); });
    },
    serre: function (f) {
      var i; [0.8, 2.5, 5.3, 7.2].forEach(function (x, k) { plante(f, x, -1.05, 1.2 + alea(k) * 0.8, 9); }); f.a(cy(0.55, 0.62, 0.3, 20), '#d8d0bc', 6.25, 0.15, -0.85).a(cy(0.5, 0.5, 0.03, 20), '#5ac8e8', 6.25, 0.31, -0.85, { l: 0.8 }).a(tour([[0, 0.3], [0.08, 0.3], [0.05, 0.8], [0.26, 0.95], [0.24, 0.98], [0, 0.9]], 14), '#e8e2d0', 6.25, 0, -0.85).a(sp(0.12, 10, 8), '#a8f0ff', 6.25, 1.08, -0.85, { l: 0.9 });
      for (i = 0; i < 13; i++) { var x = 0.4 + i * 0.6, h = 0.4 + alea(i) * 0.75; f.a(tube([[0, 0, 0], [0.06, -h * 0.5, 0.05], [-0.03, -h, 0.02]], 0.025, 8, 4), '#4a9a4a', x, 3.1, -1.1 + alea(i + 4) * 0.8); f.a(sp(0.075, 8, 6), ['#ff7ab0', '#ffd24a', '#ff9a5a', '#d88aff'][i % 4], x - 0.03, 3.1 - h, -1.08 + alea(i + 4) * 0.8, { l: 0.65 }); } f.a(bd(1, 0.08, 0.4, 0.03), '#ffffff', 1.65, 0.45, -0.7).a(bd(1, 0.45, 0.06, 0.02), '#ffffff', 1.65, 0.75, -0.9); [-0.4, 0.4].forEach(function (d) { f.a(b(0.06, 0.45, 0.36), '#ffffff', 1.65 + d, 0.22, -0.7); });
    },
    livres: function (f) {
      var i, y, x, C = ['#a83a2a', '#2a5a7a', '#c89a3a', '#3a6a3a', '#6a3a6a', '#d8c8a0', '#8a4a2a']; [[0.45, 3.05], [5.0, 7.6]].forEach(function (z, k) { [0.25, 0.8, 1.35, 1.9, 2.45].forEach(function (y0, r) { f.a(b(z[1] - z[0], 0.05, 0.36), '#6a3f22', (z[0] + z[1]) / 2, y0, -1.38); if (k && r < 3) return; for (x = z[0] + 0.08, i = 0; x < z[1] - 0.1; i++) { var e = 0.055 + alea(i + r * 31 + k * 7) * 0.05, hh = 0.3 + alea(i * 3 + r) * 0.16; if (alea(i * 7 + r) > 0.1) f.a(b(e, hh, 0.24), C[Math.floor(alea(i * 11 + r * 5 + k) * 7)], x + e / 2, y0 + 0.03 + hh / 2, -1.36, { r: [0, 0, alea(i + r) > 0.9 ? 0.15 : 0] }); x += e + 0.008; } }); });
      f.a(bd(1.7, 1.35, 0.4, 0.05), '#8a7a70', 6.3, 0.68, -1.25).a(b(0.95, 0.8, 0.06), '#1a0d0a', 6.3, 0.46, -1.04).a(bd(1.9, 0.12, 0.55, 0.04), '#b0a090', 6.3, 1.38, -1.2); for (i = 0; i < 7; i++) f.a(co(0.12, 0.34 + alea(i) * 0.3, 7), i % 2 ? '#ffb02a' : '#ff6a1a', 5.98 + i * 0.105, 0.3 + alea(i) * 0.07, -1.0, { l: 2.6 }); f.a(cy(0.06, 0.06, 0.7, 8), '#5a3018', 6.3, 0.13, -0.98, { r: [0, 0, 1.5] });
      f.a(bd(0.8, 0.35, 0.7, 0.1), '#7a2a22', 1.7, 0.35, -0.75).a(bd(0.8, 0.8, 0.22, 0.1), '#8a322a', 1.7, 0.8, -1.02).a(bd(0.2, 0.5, 0.7, 0.09), '#7a2a22', 1.28, 0.5, -0.75).a(bd(0.2, 0.5, 0.7, 0.09), '#7a2a22', 2.12, 0.5, -0.75).a(sp(0.24, 16, 12), '#4a9ac8', 5.35, 1.0, -0.7, { l: 0.2 }).a(to(0.28, 0.02, 6, 20), OR, 5.35, 1.0, -0.7, { l: 0.3 }).a(cy(0.04, 0.16, 0.72, 10), NOYER, 5.35, 0.36, -0.7); [[5.42, 1.12, -0.5], [5.25, 1.02, -0.49], [5.4, 0.9, -0.49]].forEach(function (p) { f.a(sp(0.08, 8, 6), '#6ab85a', p[0], p[1], p[2], { s: [1, 0.7, 0.3], l: 0.2 }); });
    },
    aquarium: function (f) {
      var i; [[1.7, 2.7], [6.25, 2.7]].forEach(function (q, k) { var x = q[0], l = q[1]; f.a(b(l, 1.9, 0.05), k ? '#1590b8' : '#0f7ab0', x, 1.45, -1.5, { l: 0.85 }).a(b(l, 0.16, 0.5), '#e8d8a0', x, 0.58, -1.25, { l: 0.35 }).a(bd(l + 0.15, 0.5, 0.62, 0.05), '#22384e', x, 0.25, -1.22).a(bd(l + 0.15, 0.14, 0.62, 0.05), LAITON, x, 2.46, -1.22, { l: 0.2 }); [-1, 1].forEach(function (s) { f.a(b(0.08, 1.9, 0.55), LAITON, x + s * l / 2, 1.45, -1.22, { l: 0.1 }); });
        for (i = 0; i < 6; i++) { var cx = x - l / 2 + 0.3 + i * l / 6.4; f.a(tube([[0, 0, 0], [0.06 * (i % 2 ? 1 : -1), 0.3, 0], [0, 0.5 + alea(i + k) * 0.5, 0]], 0.04, 8, 5), ['#ff6a8a', '#7affb0', '#ffb04a', '#c08aff'][(i + k) % 4], cx, 0.64, -1.3, { l: 0.9 }); }
        for (i = 0; i < 5; i++) { cx = x - l * 0.38 + i * l * 0.19; var y = 1.15 + alea(i * 3 + k) * 1.05, c = ['#ffb02a', '#ff5a6a', '#ffe86a', '#6affd8', '#ff8ad8'][(i + k * 2) % 5], s = i % 2 ? 1 : -1; f.a(sp(0.13, 12, 8), c, cx, y, -1.2, { s: [1.3, 0.8, 0.4], l: 1.1 }).a(co(0.11, 0.17, 4), c, cx - s * 0.21, y, -1.2, { r: [0, 0, s * -1.57], s: [1, 1, 0.3], l: 1.1 }).a(sp(0.022, 6, 5), '#101018', cx + s * 0.1, y + 0.03, -1.13); } });
    },
    bal: function (f) {
      var i, C = ['#ff3aa0', '#3ac8ff', '#ffe03a', '#8a4aff', '#3affa0']; for (i = 0; i < 24; i++) f.a(b(0.9, 0.02, 0.92), C[(i * 7) % 5], 0.75 + (i % 8) * 0.93, 0.012, -1.05 + Math.floor(i / 8) * 0.96, { l: 0.5 + (i % 3) * 0.18 }); f.a(cy(0.015, 0.015, 0.45, 5), '#c8ccd8', 2.3, 3, -0.6);
      [0.55, 7.45].forEach(function (x) { f.a(bd(0.7, 1.7, 0.6, 0.06), '#15101f', x, 0.86, -1.2); [0.42, 1.0, 1.42].forEach(function (y, k) { f.a(cy(k ? 0.15 : 0.25, k ? 0.13 : 0.2, 0.08, 16), '#3a3050', x, y, -0.88, { r: [Math.PI / 2, 0, 0] }).a(to(k ? 0.15 : 0.25, 0.02, 5, 18), C[k], x, y, -0.84, { l: 1.6 }); }); });
      f.a(bd(1.5, 0.95, 0.55, 0.06), '#1c1430', 6.1, 0.48, -1.0).a(b(1.4, 0.06, 0.03), '#ff3aa0', 6.1, 0.72, -0.71, { l: 2.2 }).a(b(1.4, 0.06, 0.03), '#3ac8ff', 6.1, 0.42, -0.71, { l: 2.2 }); [-0.4, 0.4].forEach(function (d) { f.a(cy(0.26, 0.26, 0.04, 20), '#0c0a14', 6.1 + d, 0.98, -1).a(cy(0.08, 0.08, 0.05, 12), '#ff7a3a', 6.1 + d, 0.99, -1, { l: 0.8 }); }); for (i = 0; i < 5; i++) f.a(b(0.12, 0.3 + alea(i) * 0.9, 0.04), C[i], 1.2 + i * 0.3 + (i > 2 ? 0.7 : 0), 1.2 + alea(i) * 0.45, -1.53, { l: 1.6 });
    },
    poste: function (f) {
      var i, r; f.a(b(2.6, 1.7, 0.1), '#5a3a1c', 1.75, 1.75, -1.5); for (r = 0; r < 5; r++) for (i = 0; i < 8; i++) f.a(b(0.27, 0.27, 0.12), '#2c1c0e', 0.66 + i * 0.315, 1.1 + r * 0.33, -1.45).a(b(0.2, 0.07 + alea(i + r * 9) * 0.15, 0.1), ['#f6eeda', '#e8d8b0', '#f0c8a8', '#c8d8e8'][(i * 3 + r) % 4], 0.66 + i * 0.315, 1.02 + r * 0.33, -1.38, { l: 0.12 });
      [[5.2, 0.35, 0.7, '#c8925a'], [6.0, 0.45, 0.9, '#b8804a'], [6.95, 0.38, 0.76, '#d8a468'], [5.55, 0.98, 0.56, '#d8a468'], [6.4, 1.17, 0.54, '#c8925a'], [6.1, 1.68, 0.46, '#e0b078']].forEach(function (q, k) { f.a(bd(q[2], q[2], q[2] * 0.85, 0.03), q[3], q[0], q[1], -1.0, { r: [0, (alea(k) - 0.5) * 0.3, 0] }).a(b(q[2] * 1.01, q[2] * 1.01, 0.08), '#8a5a2a', q[0], q[1], -1.0, { r: [0, (alea(k) - 0.5) * 0.3, 0] }).a(b(0.16, 0.12, 0.02), '#f6eeda', q[0] - 0.1, q[1] + 0.08, -1.0 + q[2] * 0.44, { l: 0.1 }); });
      [0.9, 1.6, 2.3].forEach(function (x, k) { f.a(sp(0.34, 14, 10), '#d8c8a0', x, 0.3, -0.95, { s: [0.9, 1, 0.8] }).a(cy(0.07, 0.16, 0.2, 10), '#d8c8a0', x, 0.66, -0.95).a(to(0.09, 0.02, 5, 12), '#c8402a', x, 0.62, -0.95, { r: [Math.PI / 2, 0, 0] }); });
    },
  };
  // Un wagon, son coin arrière gauche en 0, 0. On regarde par la face avant, ôtée.
  function wagon(nom, dernier) {
    var S = SALONS[nom], f = F(), i, x, FE = [1.55, 4, 6.45], C = S.peau; void dernier;
    f.a(bd(L - 0.24, 0.42, 3.3, 0.06), C, L / 2, -0.24, 0).a(b(L - 0.3, 0.07, 0.03), OR, L / 2, -0.1, 1.67, { l: 0.35 }).a(b(L - 0.3, 0.05, 0.03), OR, L / 2, -0.4, 1.67, { l: 0.2 }).a(b(L - 0.8, 0.26, 2.4), '#1b1a26', L / 2, -0.58, 0); // la caisse
    f.a(b(L, 0.05, 3.2), S.tapis, L / 2, -0.02, 0); for (i = 0; i < 9; i++) f.a(b(0.42, 0.012, 0.42), S.tapis2, 0.6 + i * 0.85, 0.008, 0.75, { r: [0, 0.785, 0] }).a(b(0.2, 0.014, 0.2), S.tapis, 0.6 + i * 0.85, 0.01, 0.75, { r: [0, 0.785, 0] }); f.a(b(L, 0.012, 0.07), S.tapis2, L / 2, 0.01, 1.42).a(b(L, 0.012, 0.07), S.tapis2, L / 2, 0.01, 0.1);
    // La paroi du fond, percée de trois fenêtres : on voit filer le paysage.
    f.a(b(L, 1.05, 0.1), S.bois, L / 2, 0.5, -1.6).a(b(L, 0.75, 0.1), S.mur, L / 2, 2.85, -1.6).a(b(L, 0.07, 0.16), OR, L / 2, 1.05, -1.56, { l: 0.12 }).a(b(L, 0.07, 0.16), OR, L / 2, 3.02, -1.55, { l: 0.12 }); var bords = [0].concat(FE.reduce(function (l, w) { return l.concat([w - 0.62, w + 0.62]); }, []), [L]);
    for (i = 0; i < bords.length; i += 2) { x = (bords[i] + bords[i + 1]) / 2; f.a(b(bords[i + 1] - bords[i], 1.5, 0.1), S.mur, x, 1.77, -1.6); } for (i = 0; i < 16; i++) f.a(b(0.36, 0.62, 0.04), ombre(S.bois, 1.35), 0.3 + i * 0.493, 0.5, -1.54);
    FE.forEach(function (w) { f.a(b(1.36, 0.08, 0.18), OR, w, 1.04, -1.55, { l: 0.15 }).a(b(1.36, 0.08, 0.16), OR, w, 2.5, -1.55, { l: 0.15 }).a(b(0.07, 1.46, 0.16), OR, w - 0.65, 1.77, -1.55, { l: 0.15 }).a(b(0.07, 1.46, 0.16), OR, w + 0.65, 1.77, -1.55, { l: 0.15 }).a(b(0.035, 1.4, 0.06), OR, w, 1.77, -1.58, { l: 0.1 }); if (nom !== 'aquarium' && nom !== 'bar') { rideau(f, w - 0.6, 1.95, 1.1, ombre(S.peau, 1.5), -1.44); rideau(f, w + 0.6, 1.95, 1.1, ombre(S.peau, 1.5), -1.44); } });
    if (nom !== 'bar' && nom !== 'livres' && nom !== 'poste') { applique(f, 2.78); applique(f, 5.22); } MEUBLES[nom](f);
    [2, 6].forEach(function (w) { f.a(cy(0.02, 0.02, 0.28, 6), OR, w, 3.05, 0.1).a(cy(0.17, 0.06, 0.08, 14), OR, w, 2.92, 0.1, { l: 0.2 }).a(sp(0.15, 14, 10), S.lampe, w, 2.82, 0.1, { l: 2.4 }); }); // les deux lampes
    // Les cloisons des bouts : une arche, assez basse derrière pour voir passer d'un wagon à l'autre.
    [0.1, L - 0.1].forEach(function (w) { f.a(b(0.16, 3.1, 0.95), S.bois, w, 1.55, -1.12).a(b(0.16, 0.55, 3.2), S.bois, w, 2.85, 0).a(b(0.18, 3.1, 0.12), OR, w, 1.55, -0.62, { l: 0.12 }).a(b(0.2, 0.1, 3.24), OR, w, 2.56, 0, { l: 0.15 }).a(cy(0.07, 0.07, 3.1, 10), OR, w, 1.55, 1.55, { l: 0.15 }); });
    // Le toit : une corniche dorée, des ampoules, une allée de planches où l'on court.
    f.a(b(L, 0.08, 3.1), '#e8dcc0', L / 2, H - 0.2, 0).a(bd(L - 0.04, 0.17, 3.44, 0.07), ombre(C, 0.8), L / 2, H - 0.1, 0).a(b(L - 0.04, 0.1, 0.06), OR, L / 2, H - 0.13, 1.74, { l: 0.4 }).a(b(L - 0.1, 0.035, 1.7), '#8a6a52', L / 2, H - 0.01, 0.55); for (i = 0; i < 13; i++) f.a(b(0.03, 0.04, 1.7), '#5a4030', 0.35 + i * 0.6, H - 0.005, 0.55); for (i = 0; i < 16; i++) f.a(sp(0.055, 8, 6), '#ffdf9a', 0.27 + i * 0.5, H - 0.27, 1.7, { l: 2.2 });
    f.a(bd(1.5, 0.32, 0.7, 0.08), ombre(C, 0.65), 1.7, H + 0.16, -1.05).a(cy(0.16, 0.2, 0.4, 12), FER, 6.4, H + 0.2, -1.05).a(co(0.26, 0.16, 12), FER, 6.4, H + 0.5, -1.05).a(bd(1.2, 0.05, 0.06, 0.02), OR, 1.7, H + 0.33, -0.7, { l: 0.2 });
    // L'échelle et sa trappe.
    var E = P.ECHELLE; [-0.32, 0.32].forEach(function (d) { f.a(cy(0.045, 0.045, H + 0.5, 8), OR, E + d, (H + 0.5) / 2, -0.62, { l: 0.35 }); }); for (i = 0; i < 9; i++) f.a(cy(0.035, 0.035, 0.64, 8), OR, E, 0.3 + i * 0.4, -0.62, { r: [0, 0, Math.PI / 2], l: 0.35 }); f.a(b(1.25, 0.07, 1.5), '#2a1a12', E, H + 0.0, 0.3).a(b(1.05, 0.08, 1.3), '#ffca70', E, H + 0.005, 0.3, { l: 0.9 }).a(b(1.35, 0.1, 0.1), OR, E, H + 0.03, 1.05, { l: 0.5 }).a(b(1.35, 0.1, 0.1), OR, E, H + 0.03, -0.45, { l: 0.5 }).a(b(0.1, 0.1, 1.5), OR, E - 0.63, H + 0.03, 0.3, { l: 0.5 }).a(b(0.1, 0.1, 1.5), OR, E + 0.63, H + 0.03, 0.3, { l: 0.5 }).a(bd(1.25, 0.9, 0.08, 0.03), ombre(C, 0.9), E, H + 0.42, -0.62, { r: [-0.35, 0, 0] });
    f.a(b(0.5, 0.14, 0.5), FER, -0.1, -0.5, 0).a(b(0.5, 0.05, 1.5), FER, 0, -0.03, 0.3); return f.fin();
  }
  function levier() { return F().a(cy(0.05, 0.07, 0.95, 10), '#d8dce8', 0, 0.47, 0).a(sp(0.14, 14, 10), '#ff3524', 0, 1.02, 0, { l: 0.9 }).fin(); }
  function socle() { return F().a(bd(0.5, 0.24, 0.4, 0.05), '#c22a20', 0, 0.12, 0, { l: 0.1 }).a(b(0.4, 0.06, 0.42), '#ffd23f', 0, 0.2, 0, { l: 0.3 }).fin(); }
  function roue(r) { r = r || 0.5; var f = F().a(to(r, 0.09, 8, 26), '#3a3c4c', 0, 0, 0).a(to(r * 0.93, 0.05, 6, 26), '#c22f2a', 0, 0, 0.04).a(cy(0.13, 0.13, 0.2, 12), OR, 0, 0, 0, { r: [Math.PI / 2, 0, 0], l: 0.2 }), i; for (i = 0; i < 4; i++) f.a(b(0.08, r * 1.9, 0.06), '#c22f2a', 0, 0, 0, { r: [0, 0, i * 0.785] }); return f.fin(); }

  // La locomotive : le tender en 0, la machine ensuite, le nez vers +x. Bielles et roues sont à part, elles tournent.
  var LOCO = { roues: [[6.6, 0.98], [8.75, 0.98], [10.9, 0.98]], petites: [[13.1, 0.52], [14.3, 0.52], [1.2, 0.52], [2.5, 0.52], [3.8, 0.52]], cheminee: [13.3, 5.1], phare: [15.3, 2.35], axe: -1.62 };
  function loco() {
    var f = F(), i, V = '#143c46', V2 = '#1d5a64'; f.a(bd(4.7, 0.4, 2.9, 0.06), '#1b1a26', 2.5, -0.35, 0).a(bd(4.5, 1.9, 2.9, 0.16), V, 2.5, 0.85, 0).a(b(4.2, 0.07, 0.04), OR, 2.5, 1.5, 1.47, { l: 0.35 }).a(b(4.2, 0.07, 0.04), OR, 2.5, 0.2, 1.47, { l: 0.35 }).a(P5(0.45), OR, 2.5, 0.85, 1.46, { l: 0.45 }); for (i = 0; i < 26; i++) f.a(new T.DodecahedronGeometry(0.3 + alea(i) * 0.2), i % 6 ? '#191822' : '#2e2c3c', 0.6 + (i % 9) * 0.47, 1.85 + alea(i + 3) * 0.25, -0.95 + Math.floor(i / 9) * 0.9, { r: [i, i * 2, 0], plat: true });
    f.a(bd(10.2, 0.36, 2.6, 0.06), '#1b1a26', 10.3, -0.35, 0).a(b(9.8, 0.07, 0.04), '#c22f2a', 10.3, -0.3, 1.32, { l: 0.15 }); // le châssis
    f.a(bd(2.6, 2.5, 3, 0.12), V, 6.6, 1.15, 0).a(b(1.5, 1.05, 0.06), '#ffb050', 6.7, 1.85, 1.49, { l: 1.3 }).a(b(1.7, 0.09, 0.09), OR, 6.7, 1.28, 1.52, { l: 0.35 }).a(b(1.7, 0.09, 0.09), OR, 6.7, 2.42, 1.52, { l: 0.35 }).a(b(0.09, 1.2, 0.09), OR, 5.9, 1.85, 1.52, { l: 0.35 }).a(b(0.09, 1.2, 0.09), OR, 7.5, 1.85, 1.52, { l: 0.35 }).a(bd(3.2, 0.2, 3.5, 0.09), V2, 6.5, 2.62, 0).a(b(3.1, 0.07, 0.05), OR, 6.5, 2.55, 1.76, { l: 0.4 }); // la cabine
    f.a(cy(1.12, 1.12, 6.9, 28), V, 11.2, 1.42, 0, { r: [0, 0, Math.PI / 2] }); [8.3, 9.9, 11.5, 13.1, 14.55].forEach(function (x) { f.a(to(1.13, 0.06, 8, 30), OR, x, 1.42, 0, { r: [0, Math.PI / 2, 0], l: 0.35 }); });
    f.a(cy(1.06, 1.12, 0.3, 28), '#1b1a26', 14.8, 1.42, 0, { r: [0, 0, -Math.PI / 2] }).a(sp(1.02, 24, 10), '#262534', 14.85, 1.42, 0, { s: [0.24, 1, 1] }).a(to(0.62, 0.05, 6, 24), OR, 15.02, 1.42, 0, { r: [0, Math.PI / 2, 0], l: 0.35 }).a(cy(0.36, 0.32, 0.42, 18), LAITON, 15.1, 2.42, 0, { r: [0, 0, -Math.PI / 2], l: 0.2 }).a(cy(0.3, 0.3, 0.05, 18), '#fff4cc', 15.33, 2.42, 0, { r: [0, 0, -Math.PI / 2], l: 4 });
    f.a(tour([[0.34, 0], [0.3, 0.5], [0.3, 1.1], [0.56, 1.5], [0.6, 1.66], [0.46, 1.66], [0.28, 1.2], [0, 1.1]], 22), '#262534', 13.3, 2.4, 0).a(to(0.57, 0.06, 8, 24), OR, 13.3, 3.98, 0, { r: [Math.PI / 2, 0, 0], l: 0.4 }); [[11.6, 0.46], [9.5, 0.42]].forEach(function (q) { f.a(cy(q[1], q[1] * 1.15, 0.5, 20), LAITON, q[0], 2.6, 0, { l: 0.15 }).a(sp(q[1], 20, 10), OR, q[0], 2.84, 0, { s: [1, 0.8, 1], l: 0.25 }); }); f.a(cy(0.05, 0.05, 0.5, 8), OR, 8.5, 2.75, 0.3, { l: 0.4 }).a(sp(0.1, 10, 8), OR, 8.5, 3.02, 0.3, { l: 0.5 });
    f.a(cy(0.035, 0.035, 6.4, 8), OR, 11.2, 1.9, 1.08, { r: [0, 0, Math.PI / 2], l: 0.35 }).a(bd(1.5, 0.75, 0.55, 0.12), V2, 13.6, -0.35, 1.25).a(b(1.3, 0.06, 0.04), OR, 13.6, -0.12, 1.55, { l: 0.4 }).a(bd(0.35, 0.5, 2.9, 0.06), '#c22f2a', 15.4, -0.4, 0, { l: 0.1 }); for (i = 0; i < 9; i++) f.a(b(0.09, 1.1, 0.09), i % 2 ? '#c22f2a' : OR, 15.75, -0.85, -1.25 + i * 0.312, { r: [0, 0, 0.55], l: 0.15 }); [-1, 1].forEach(function (s) { f.a(cy(0.2, 0.2, 0.2, 14), LAITON, 15.5, 0.1, s * 1.1, { r: [0, 0, -Math.PI / 2] }).a(cy(0.17, 0.17, 0.03, 14), '#ffe0a0', 15.62, 0.1, s * 1.1, { r: [0, 0, -Math.PI / 2], l: 3 }); });
    for (i = 0; i < 3; i++) f.a(to(1.12, 0.07, 6, 18, Math.PI), V2, 6.6 + i * 2.15, -0.62, 1.3, { l: 0.05 }); return f.fin();
  }
  function bielle(l) { return F().a(bd(l + 0.3, 0.16, 0.08, 0.03), '#d8dce8', 0, 0, 0, { l: 0.15 }).a(sp(0.15, 12, 8), OR, -l / 2, 0, 0.03, { l: 0.3, s: [1, 1, 0.6] }).a(sp(0.15, 12, 8), OR, l / 2, 0, 0.03, { l: 0.3, s: [1, 1, 0.6] }).fin(); }

  // ---------- le dirigeable de Mémé : en rayures, rafistolé, avec une nacelle de barque ----------
  function dirigeable() {
    var f = F(), i, n = leger ? 16 : 24, C = ['#e8503a', '#ffe6b8']; for (i = 0; i < n; i++) { var g = new T.SphereGeometry(1, 2, leger ? 12 : 18, i / n * 6.2832, 6.2832 / n); f.a(g, C[i % 2], 0, 0, 0, { r: [0, 0, Math.PI / 2], s: [2.15, 5.4, 2.15], l: 0.34 }); }
    [-3, -1.2, 0.8, 2.7].forEach(function (x) { f.a(to(2.17 * Math.sqrt(1 - x * x / 29.2), 0.05, 6, 34), OR, x, 0, 0, { r: [0, Math.PI / 2, 0], l: 0.5 }); }); f.a(sp(0.34, 14, 10), OR, 5.35, 0, 0, { l: 0.5 }); [[0, 1.1, 0], [0, -1.1, 0], [1.57, 0, 1.1], [1.57, 0, -1.1]].forEach(function (q) { f.a(bd(1.7, 1.5, 0.1, 0.05), '#2f7a8a', -4.4, q[1] * 0.95, q[2] * 0.95, { r: [q[0], 0, 0.25 * (q[1] < 0 ? -1 : 1)], l: 0.2 }); }); f.a(bd(0.8, 0.7, 0.04, 0.02), '#4a90c8', 1.6, -0.6, 1.98, { r: [0.3, 0, 0.2], l: 0.3 }).a(bd(0.6, 0.6, 0.04, 0.02), '#e8b04a', -1.9, 0.5, 1.98, { r: [-0.25, 0, -0.3], l: 0.3 });
    var s = new T.Shape(); s.moveTo(-1.7, 0.5); s.quadraticCurveTo(-1.5, -0.55, -0.7, -0.6); s.lineTo(0.8, -0.6); s.quadraticCurveTo(1.7, -0.5, 2.1, 0.65); s.lineTo(1.6, 0.42); s.lineTo(-1.7, 0.5); f.a(new T.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }), '#8a4e2a', 0, -3.4, -0.6, { l: 0.1 }).a(bd(3.7, 0.12, 1.6, 0.05), OR, 0.05, -2.9, 0, { l: 0.35 });
    [[-1.4, 0.55], [1.5, 0.55], [-1.4, -0.55], [1.5, -0.55]].forEach(function (q) { f.a(cy(0.03, 0.03, 1.7, 6), '#e8d8b0', q[0], -2.2, q[1], { r: [0, 0, q[0] > 0 ? -0.2 : 0.2] }); }); for (i = 0; i < 7; i++) f.a(sp(0.1, 8, 6), ['#ffd24a', '#ff6a5a', '#6ae0ff'][i % 3], -1.6 + i * 0.55, -3.1, 0.78, { l: 2.4 }); return f.fin();
  }
  function helice() { var f = F().a(sp(0.15, 10, 8), OR, 0, 0, 0, { l: 0.4 }), i; for (i = 0; i < 3; i++) f.a(bd(0.05, 0.95, 0.22, 0.02), '#f6e9cf', 0, 0, 0, { r: [i * 2.094, 0.4, 0], l: 0.2 }); return f.fin(); }

  return { U: U, F: F, BRUIT: BRUIT, charger: charger, matiere: matiere, alea: alea, vive: vive, ombre: ombre, b: b, bd: bd, cy: cy, co: co, sp: sp, to: to, tour: tour, tube: tube, P5: P5, SALONS: SALONS, LOCO: LOCO, OR: OR,
    corps: corps, tete: tete, bras: bras, jambe: jambe, queue: queue, sac: sac, coiffe: coiffe, moustache: moustache, malle: malle, flicCorps: flicCorps, flicTete: flicTete, flicBras: flicBras, flicJambe: flicJambe, lanterne: lanterne,
    butin: butin, dynamite: dynamite, bouchon: bouchon, coffre: coffre, volant: volant, wagon: wagon, levier: levier, socle: socle, roue: roue, loco: loco, bielle: bielle, dirigeable: dirigeable, helice: helice };
})();
