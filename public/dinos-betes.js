// L'Île qui écoute, les bêtes : leur peau, leurs os, leur démarche, leur gueule. La sculpture vient de dinos-corps.bin (outils/dinos-sculpter.js), tout le mouvement se calcule ici.
// Une bête est posée par pose(dt, o) : elle marche sans glisser, car ses pieds suivent le chemin vraiment parcouru, et chaque jambe est repliée pour les atteindre.
var DinosBetes = (function () {
  var T = null, fichier = null, PI = Math.PI, NOMS = ['bassin', 'torse', 'cou1', 'cou2', 'tete', 'machoire', 'queue1', 'queue2', 'queue3', 'queue4', 'queue5', 'cuisseG', 'tibiaG', 'metaG', 'piedG', 'cuisseD', 'tibiaD', 'metaD', 'piedD', 'brasG', 'mainG', 'brasD', 'mainD'], PARENTS = [-1, 0, 1, 2, 3, 4, 0, 6, 7, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17, 1, 19, 1, 21];
  // foulee : la longueur d'un pas selon la vitesse. leve : la hauteur du pied en l'air. dos, ventre, raies : les couleurs de la peau. grain : la taille des écailles.
  var ESPECES = {
    trex: { foulee: [2.4, 0.42], leve: 0.62, appui: 0.62, balance: 0.05, grain: 15, dos: '#3b342a', ventre: '#6e6048', raies: '#1a1712', oeil: '#ffb02e', gueule: 0.62 },
    raptor: { foulee: [0.72, 0.24], leve: 0.2, appui: 0.56, balance: 0.035, grain: 62, dos: '#2c3530', ventre: '#605c4a', raies: '#0d100f', oeil: '#d8ff4a', gueule: 0.6 },
    carno: { foulee: [1.7, 0.4], leve: 0.45, appui: 0.56, balance: 0.045, grain: 20, dos: '#4a1f1a', ventre: '#8a6a50', raies: '#170b0a', oeil: '#ff4a2a', gueule: 0.6 },
    faucheur: { foulee: [1.5, 0.36], leve: 0.36, appui: 0.64, balance: 0.06, grain: 22, dos: '#343d40', ventre: '#7d7663', raies: '#23282a', oeil: '#dfe6ea', gueule: 0.4, bras: 2.4 },
    para: { foulee: [1.4, 0.36], leve: 0.3, appui: 0.64, balance: 0.045, grain: 24, dos: '#4d5a3a', ventre: '#a08d62', raies: '#6e4428', oeil: '#6a4a1c', gueule: 0.35, doux: 1 },
    galli: { foulee: [0.95, 0.3], leve: 0.26, appui: 0.52, balance: 0.03, grain: 60, dos: '#6a5638', ventre: '#b7a680', raies: '#33291c', oeil: '#5a3a14', gueule: 0.3, doux: 1 },
  };
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, u) { return a + (b - a) * u; }
  function doux(u) { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }

  function charger(t) {
    T = t; if (fichier) return fichier;
    fichier = fetch('/dinos-corps.bin?v=' + (window.LAIP_version || '')).then(function (r) { if (!r.ok) throw new Error('dinos-corps.bin'); return r.arrayBuffer(); }).then(lire);
    fichier.catch(function () { fichier = null; }); return fichier;
  }
  function lire(b) {
    var d = new DataView(b), k = 4, G = {};
    function pris(C, n) { var a = new C(b, k, n); k += (a.byteLength + 3) & ~3; return a; }
    Object.keys(ESPECES).forEach(function (nom) { if (k >= b.byteLength) return;
      var n = d.getUint32(k, true), t = d.getUint32(k + 4, true), e = d.getUint32(k + 8, true), i, os, P, N, oss, pds, zone, g = new T.BufferGeometry(); k += 12;
      os = pris(Float32Array, 69); P = pris(Int16Array, n * 3); N = pris(Int8Array, n * 4); oss = pris(Uint8Array, n * 4); pds = pris(Uint8Array, n * 4); zone = pris(Uint8Array, n);
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), plus = new Float32Array(n * 2); for (i = 0; i < n * 3; i++) pos[i] = P[i] / e; for (i = 0; i < n; i++) { nor[i * 3] = N[i * 4] / 127; nor[i * 3 + 1] = N[i * 4 + 1] / 127; nor[i * 3 + 2] = N[i * 4 + 2] / 127; plus[i * 2] = zone[i]; plus[i * 2 + 1] = Math.max(0, N[i * 4 + 3] / 127); }
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('plus', new T.BufferAttribute(plus, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(oss, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(pds, 4, true)); g.setIndex(new T.BufferAttribute(pris(Uint16Array, t), 1));
      G[nom] = { g: g, os: os };
    }); return G;
  }

  // ---------- la peau ----------
  // Des écailles, des plis, des raies, une robe plus claire dessous, le brillant de la pluie. Les yeux renvoient la lampe, comme ceux d'un chat : c'est souvent la première chose qu'on voit.
  var BRUIT = 'float dh(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float db(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); } float ecaille(vec3 p){ vec3 i = floor(p), f = fract(p); float m = 1.; for(int a=0;a<2;a++) for(int b=0;b<2;b++) for(int c=0;c<2;c++){ vec3 g = vec3(a,b,c), o = vec3(dh(i+g),dh(i+g+31.),dh(i+g+57.))*.7-.35; m = min(m,length(g+o-f)); } return m; } ';
  function peau(E, U, leger) {
    var m = new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }); m.customProgramCacheKey = function () { return 'dinos-peau' + (leger ? 'l' : ''); };
    m.onBeforeCompile = function (s) {
      for (var k in U) s.uniforms[k] = U[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 plus; varying vec3 vR, vNR; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position; vNR = normal; vP = plus;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR, vNR; varying vec2 vP; uniform vec3 uDos, uVentre, uRaies, uOeil; uniform float uGrain, uReflet, uPluie, uTemps, uHanche, uSang; ' + BRUIT + 'float relief(vec3 p){ return ' + (leger ? 'db(p*uGrain*.8)*.5' : '(1.-ecaille(p*uGrain))*.8+db(p*uGrain*.35)*.6') + '; }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ float z = vP.x, h = uHanche, n1 = db(vR*4./h), n2 = db(vR*13./h); float haut = smoothstep(-.55,.45,vNR.y+(n1-.5)*.7); vec3 c = mix(uVentre,uDos,haut); float r = smoothstep(.1,.5,sin(vR.z*13./h+n1*5.+vR.y*3./h)*.5+n2*.45-.12)*smoothstep(-.15,.55,vNR.y+.25); c = mix(c,uRaies,r*.72); c *= .72+.5*n2; if (z > .5 && z < 1.5) c = mix(vec3(.62,.55,.38),vec3(.3,.2,.1),n2*.8); else if (z > 1.5 && z < 2.5) c = uOeil*.5; else if (z > 2.5 && z < 3.5) c = vec3(.34,.07,.07)*(.7+.6*n2); else if (z > 3.5) c = vec3(.09,.08,.07)*(.7+.7*n2); if (z < 1.5) { float s = smoothstep(.56,.78,n2)*uSang*smoothstep(4.1,4.6,vR.z*3.45/h); c = mix(c,vec3(.1,.008,.006),s*.85); } diffuseColor.rgb = c*mix(.28,1.,vP.y); }')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness; if (vP.x > .5) roughnessFactor = .28; else roughnessFactor = mix(.78,.34+.3*db(vR*9./uHanche),uPluie);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vP.x < .5) { float e = .22/uGrain, r0 = relief(vR); vec3 g = vec3(relief(vR+vec3(e,0,0))-r0,relief(vR+vec3(0,e,0))-r0,relief(vR+vec3(0,0,e))-r0)/e; vec3 dx = dFdx(vR), dy = dFdy(vR), px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec3 r1 = cross(py,normal), r2 = cross(normal,px); float de = dot(px,r1); vec3 gs = sign(de)*(dot(g,dx)*r1+dot(g,dy)*r2); float loin = smoothstep(26.,6.,length(vViewPosition)/max(1.,uHanche)); normal = normalize(abs(de)*normal-gs*.35/uGrain*loin); }')
        .replace('#include <opaque_fragment>', 'if (vP.x > 1.5 && vP.x < 2.5) { vec3 vue = normalize(vViewPosition); float f = max(0.,dot(vue,normal)), fente = smoothstep(.0,.09,abs(fract(atan(vNR.y,vNR.z)/6.2832+.5)-.5)+.02); outgoingLight = uOeil*(.03+uReflet*(.25+1.6*f*f))*mix(.35,1.,fente); }\n#include <opaque_fragment>');
    }; return m;
  }

  // ---------- une bête ----------
  // o : { leger, taille, teinte : de 0 à 1, pour ne pas en voir deux pareilles }
  function Bete(G, espece, o) {
    o = o || {}; var E = ESPECES[espece], S = G[espece], os = S.os, racine = new T.Group(), L = [], B = {}, R = [], h = os[1], i, k = (o.teinte || 0) - 0.5;
    var U = { uDos: { value: new T.Color(E.dos).offsetHSL(k * 0.06, k * 0.12, k * 0.05) }, uVentre: { value: new T.Color(E.ventre).offsetHSL(k * 0.05, 0, k * 0.06) }, uRaies: { value: new T.Color(E.raies) }, uOeil: { value: new T.Color(E.oeil) }, uGrain: { value: E.grain }, uReflet: { value: 0.2 }, uPluie: { value: 0.6 }, uTemps: { value: 0 }, uHanche: { value: h }, uSang: { value: E.doux || espece === 'faucheur' ? 0 : 1 } };
    for (i = 0; i < NOMS.length; i++) { var b = new T.Bone(), p = PARENTS[i], v = new T.Vector3(os[i * 3], os[i * 3 + 1], os[i * 3 + 2]); R.push(v); b.position.copy(v); if (p >= 0) { b.position.sub(R[p]); L[p].add(b); } else racine.add(b); b.repos = b.position.clone(); b.rotation.order = 'YXZ'; L.push(b); B[NOMS[i]] = b; }
    racine.updateMatrixWorld(true); var M = new T.SkinnedMesh(S.g, o.matiere || peau(E, U, o.leger)); M.bind(new T.Skeleton(L), new T.Matrix4()); M.frustumCulled = false; M.castShadow = true; M.receiveShadow = !o.leger; racine.add(M); if (espece === 'trex') B.tete.scale.setScalar(1.22); if (o.taille) racine.scale.setScalar(o.taille);

    // Les longueurs et les angles au repos de chaque jambe, vus de côté. Un angle : 0 vers le haut, un quart de tour vers l'avant.
    function ecart(a, c) { var y = R[c].y - R[a].y, z = R[c].z - R[a].z; return { l: Math.hypot(y, z), a: Math.atan2(z, y) }; }
    var J = [11, 15].map(function (c) { return { c: L[c], t: L[c + 1], m: L[c + 2], p: L[c + 3], s1: ecart(c, c + 1), s2: ecart(c + 1, c + 2), s3: ecart(c + 2, c + 3), h: R[c], sol: R[c + 3].y }; });
    var P = { ph: Math.random(), v: 0, gueule: 0, lacet: 0, tangage: 0, dort: 0, bas: 0, cri: 0, mord: 0, courbe: 0, souffle: Math.random() * 6, resp: 0, pas: [0, 0], pose: null };

    // q : { v : vitesse en m/s, gueule 0 à 1, lacet et tangage de la tête, dort 0 à 1, bas 0 à 1 (à l'affût), cri 0 à 1, mord 0 à 1, courbe : le virage }
    function pose(dt, q) {
      var a = 1 - Math.exp(-dt * 7), a2 = 1 - Math.exp(-dt * 3); ['gueule', 'lacet', 'tangage'].forEach(function (n) { P[n] += ((q[n] || 0) - P[n]) * a; }); ['v', 'bas', 'cri', 'courbe'].forEach(function (n) { P[n] += ((q[n] || 0) - P[n]) * (n === 'cri' ? a : a2 * 1.6 > 1 ? 1 : a2 * 1.6); }); P.dort += ((q.dort || 0) - P.dort) * Math.min(1, dt * 1.6); P.mord = q.mord || 0;
      var v = Math.max(0, P.v) / (o.taille || 1), S0 = E.foulee[0] + E.foulee[1] * v, course = doux((v - h * 1.1) / (h * 1.3)), duty = mix(E.appui, 0.4, course), marche = doux(v / (h * 0.25)); P.ph = (P.ph + v * dt / S0) % 1; P.souffle += dt * (0.9 + course * 2.4) * (P.dort > 0.5 ? 0.55 : 1.6); U.uTemps.value += dt;
      var ph = P.ph * 2 * PI, resp = Math.sin(P.souffle), bob = Math.cos(ph * 2) * marche, dort = doux(P.dort), veille = 1 - dort;
      var hy = h * (1 - 0.055 * marche - 0.1 * P.bas - 0.62 * dort) - bob * h * 0.022 * (1 + course), incl = (0.05 + 0.09 * course + 0.16 * P.bas) * veille - 0.07 * P.cri + 0.3 * P.mord; // tout le corps bascule vers l'avant
      B.bassin.position.y = hy; B.bassin.position.x = Math.sin(ph) * h * 0.03 * marche; B.bassin.rotation.set(incl, Math.sin(ph) * E.balance * marche, Math.sin(ph) * E.balance * 0.7 * marche + dort * 0.12);
      B.torse.rotation.set(-0.03 * bob + resp * 0.012 - 0.1 * P.cri, -Math.sin(ph) * E.balance * 1.4 * marche + P.courbe * 0.22, 0); B.torse.scale.setScalar(1 + resp * 0.014 * (1 + course));
      // Le cou garde la tête immobile pendant que le corps marche, comme un oiseau.
      var ly = P.lacet, lx = P.tangage - incl * 0.9;
      B.cou1.rotation.set(lx * 0.3 + bob * 0.03 + 0.24 * P.bas - 0.12 * P.cri + 0.3 * P.mord + 0.75 * dort, ly * 0.32 + P.courbe * 0.12 + dort * 0.7, 0); B.cou2.rotation.set(lx * 0.3 + bob * 0.03 - 0.05 * P.bas - 0.02 * P.cri + 0.18 * P.mord + 0.5 * dort, ly * 0.32 + dort * 0.65, 0);
      var tr = P.cri > 0.3 ? Math.sin(U.uTemps.value * 47) * 0.025 * P.cri : 0; B.tete.rotation.set(lx * 0.4 - 0.12 * P.bas + 0.4 * P.cri - 0.2 * P.mord - 0.5 * dort + tr, ly * 0.36 + tr + dort * 0.2, Math.sin(U.uTemps.value * 0.7 + P.souffle * 0.1) * 0.05 * veille); B.machoire.rotation.x = E.gueule * Math.max(P.gueule, P.cri * 0.95) + (resp > 0.6 ? (resp - 0.6) * 0.09 : 0);
      for (var n = 0; n < 5; n++) { var w = B['queue' + (n + 1)]; w.rotation.set((n ? 0.02 : -incl * 0.75) - 0.02 * bob + (n ? 0.06 : 0.12) * dort, Math.sin(ph - 0.7 * (n + 1)) * (0.05 + 0.02 * n) * (0.35 + marche) + Math.sin(U.uTemps.value * 0.8 - n * 0.8) * 0.05 * (1 - course) * veille - P.courbe * 0.16 + dort * 0.34, 0); }
      [B.brasG, B.brasD].forEach(function (e, s) { e.rotation.set(-0.12 + Math.sin(ph + s * PI) * 0.12 * marche + 0.5 * P.cri - 0.7 * P.mord * (E.bras || 1) + 0.3 * P.bas, 0, (s ? -1 : 1) * (0.12 * P.cri + 0.25 * P.mord)); }); B.mainG.rotation.x = B.mainD.rotation.x = 0.1 + resp * 0.04 - 0.3 * P.mord;
      // Les jambes : le pied d'abord, la hanche suit.
      var amp = S0 * duty, tomb = [];
      J.forEach(function (j, s) {
        var u = (P.ph + s * 0.5) % 1, z, y = 0, roule = 0, leve = E.leve * (1 + course * 0.7) * marche; if (u < duty) { z = amp * (0.5 - u / duty); roule = -doux((u / duty - 0.6) / 0.4) * 0.5; } else { var w2 = (u - duty) / (1 - duty); z = amp * (doux(w2) - 0.5); y = Math.sin(w2 * PI) * leve; roule = mix(-0.5, 0.25, doux(w2 * 1.3)); tomb[s] = 1; } z *= marche; roule *= marche;
        var ci = Math.cos(incl), si = Math.sin(incl), Hy = hy + (j.h.y - h) * ci - j.h.z * si, Hz = (j.h.y - h) * si + j.h.z * ci, Fy = j.sol + y, Fz = R[14].z + z + 0.22 * h * dort - 0.03 * h, m3 = j.s3.a + roule - 0.62 * dort, Ay = Fy - Math.cos(m3) * j.s3.l, Az = Fz - Math.sin(m3) * j.s3.l, dy = Ay - Hy, dz = Az - Hz, d = borne(Math.hypot(dy, dz), Math.abs(j.s1.l - j.s2.l) * 1.05, (j.s1.l + j.s2.l) * 0.999), fi = Math.atan2(dz, dy); if (fi < 0) fi += 2 * PI;
        var al = Math.acos(borne((j.s1.l * j.s1.l + d * d - j.s2.l * j.s2.l) / (2 * j.s1.l * d), -1, 1)), c1 = fi - al, Ky = Hy + Math.cos(c1) * j.s1.l, Kz = Hz + Math.sin(c1) * j.s1.l, c2 = Math.atan2(Az - Kz, Ay - Ky), g1 = tour(c1 - j.s1.a), g2 = tour(c2 - j.s2.a), g3 = tour(m3 - j.s3.a), g4 = y > 0 ? 0.55 * Math.sin((u - duty) / (1 - duty) * PI) * marche : 0;
        j.c.rotation.set(tour(g1 - incl), 0, 0); j.t.rotation.set(tour(g2 - g1), 0, 0); j.m.rotation.set(tour(g3 - g2), 0, 0); j.p.rotation.set(tour(g4 - g3), 0, 0); if (!tomb[s] && P.pas[s] && marche > 0.5 && q.touche) q.touche(s, z); P.pas[s] = tomb[s];
      });
    }
    function tour(x) { while (x > PI) x -= 2 * PI; while (x < -PI) x += 2 * PI; return x; }
    return { el: racine, M: M, U: U, B: B, P: P, pose: pose, espece: espece, hanche: h };
  }
  return { charger: charger, Bete: Bete, ESPECES: ESPECES, BRUIT: BRUIT };
})();
