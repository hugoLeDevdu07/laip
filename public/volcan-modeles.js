// Pas chez moi !, les modèles : les chèvres vigneronnes, les vignes, les barques, les barriques, et la matière des terrasses et de la lave.
// Tout est fabriqué ici, sans fichier, avec les briques du Dernier Wagon (WagonModeles) : une géométrie par objet, sa couleur par sommet.
var VolcanModeles = (function () {
  var M = WagonModeles, V = VolcanTerre, T = null, leger = false, ECH = 0.27, PAS = 1.15, FOND = 9;
  function charger(t, l) { T = t; leger = l; M.charger(t, l); }
  // La taille de l'île dépend du nombre de secteurs : une case garde à peu près la même largeur.
  function rayon(S, r) { return S * 0.125 + r * PAS; }
  function angle(S, r, a) { return (a + (r % 2) * 0.5) * 2 * Math.PI / S; }

  // ---------- la vigne, la chèvre, la barque ----------
  function vigne() {
    var f = M.F(), i, k = 0; [-0.36, 0.36].forEach(function (x) { f.a(M.cy(0.035, 0.045, 0.78, 6), '#8a5f3a', x, 0.36, 0); }); f.a(M.cy(0.014, 0.014, 0.8, 5), '#d8c8a0', 0, 0.56, 0, { r: [0, 0, Math.PI / 2] });
    f.a(M.tube([[0, 0, 0], [0.05, 0.2, 0.02], [-0.03, 0.42, 0], [0.02, 0.58, 0]], 0.05, 6, 5), '#5d3c26', 0, 0, 0);
    [[-0.34, 0.6, 0.02, 0.2], [-0.12, 0.68, -0.05, 0.22], [0.13, 0.66, 0.06, 0.23], [0.35, 0.6, -0.02, 0.19], [-0.2, 0.46, 0.1, 0.15], [0.24, 0.45, 0.1, 0.15], [0.02, 0.78, 0, 0.15]].forEach(function (b, n) { f.a(new T.IcosahedronGeometry(b[3], leger ? 0 : 1), ['#5fa53a', '#7cc04a', '#4f9436', '#8fd058'][n % 4], b[0], b[1], b[2], { plat: true, s: [1.1, 0.85, 1] }); });
    [[-0.27, 0.36, 0.2], [0.03, 0.38, 0.22], [0.3, 0.34, 0.18], [-0.1, 0.4, -0.2], [0.2, 0.38, -0.2]].forEach(function (g) { for (i = 0; i < (leger ? 3 : 6); i++) { k++; f.a(M.sp(0.055, 6, 5), i % 2 ? '#6a2a9a' : '#8a3fc0', g[0] + (i % 3 - 1) * 0.05, g[1] - Math.floor(i / 3) * 0.075, g[2] + (i % 2) * 0.03, { l: 0.25 }); } }); return f.fin();
  }
  function fanion() { var s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0.34, -0.11); s.lineTo(0, -0.23); s.closePath(); return M.F().a(M.cy(0.02, 0.02, 1.15, 5), '#ffffff', 0.42, 0.57, 0).a(new T.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), '#ffffff', 0.43, 1.12, 0, { l: 0.15 }).fin(); }
  // La chèvre : tournée vers +z, les sabots à 0. Le foulard et le ruban du chapeau sont à part, à la couleur du joueur.
  function chevre() {
    var f = M.F(), B = '#fbf5ea', O = '#e2d6c2', N = '#2b2230', i; f.a(M.sp(0.3, 16, 12), B, 0, 0.52, -0.05, { s: [0.95, 0.92, 1.3] }).a(M.sp(0.15, 10, 8), B, 0, 0.67, 0.26, { s: [0.9, 1.25, 0.9], r: [0.35, 0, 0] });
    [[-0.15, 0.2], [0.15, 0.2], [-0.15, -0.28], [0.15, -0.28]].forEach(function (p) { f.a(M.cy(0.06, 0.05, 0.34, 7), O, p[0], 0.21, p[1]).a(M.cy(0.062, 0.07, 0.08, 7), N, p[0], 0.04, p[1]); });
    f.a(M.sp(0.2, 14, 10), B, 0, 0.95, 0.36, { s: [0.92, 0.95, 1.05] }).a(M.sp(0.13, 12, 9), '#f7dccb', 0, 0.87, 0.54, { s: [1, 0.8, 1] }).a(M.sp(0.018, 5, 4), N, -0.04, 0.9, 0.665).a(M.sp(0.018, 5, 4), N, 0.04, 0.9, 0.665);
    [-1, 1].forEach(function (s) { f.a(M.sp(0.055, 9, 7), '#ffffff', s * 0.11, 1.01, 0.5).a(M.sp(0.032, 8, 6), N, s * 0.115, 1.01, 0.545).a(M.sp(0.1, 9, 6), O, s * 0.25, 0.97, 0.3, { s: [1.3, 0.42, 0.65], r: [0, 0, s * -0.45] }).a(M.tube([[0, 0, 0], [s * 0.04, 0.16, -0.03], [s * 0.1, 0.27, -0.13], [s * 0.15, 0.27, -0.26]], 0.036, 8, 6), '#a88a62', s * 0.09, 1.1, 0.3); });
    f.a(M.co(0.055, 0.2, 7), O, 0, 0.71, 0.55, { r: [Math.PI - 0.2, 0, 0] }).a(M.sp(0.08, 8, 6), B, 0, 0.7, -0.47, { s: [0.8, 1.3, 0.8] });
    f.a(M.cy(0.29, 0.3, 0.025, 18), '#e8bf62', 0, 1.13, 0.36, { r: [-0.12, 0, 0] }).a(M.cy(0.14, 0.17, 0.14, 14), '#f0cb74', 0, 1.2, 0.35, { r: [-0.12, 0, 0] }); return f.fin();
  }
  function foulard() { var f = M.F(); f.a(M.to(0.155, 0.055, 7, 16), '#ffffff', 0, 0.76, 0.29, { r: [Math.PI / 2 + 0.4, 0, 0], l: 0.1 }).a(M.co(0.13, 0.22, 4), '#ffffff', 0, 0.63, 0.4, { r: [Math.PI - 0.15, 0.78, 0], s: [1, 1, 0.5], l: 0.1 }).a(M.cy(0.172, 0.178, 0.045, 14), '#ffffff', 0, 1.155, 0.355, { r: [-0.12, 0, 0], l: 0.1 }); return f.fin(); }
  function pelle() { return M.F().a(M.cy(0.025, 0.025, 0.8, 6), '#9a6a40', 0, 0.4, 0).a(M.bd(0.2, 0.26, 0.04, 0.015), '#c8d0dc', 0, 0.9, 0).a(M.cy(0.03, 0.03, 0.16, 6), '#6a4326', 0, 0, 0, { r: [0, 0, Math.PI / 2] }).fin(); }
  function barque() {
    var s = new T.Shape(), f = M.F(), i; s.moveTo(-1.15, 0.42); s.quadraticCurveTo(-0.95, -0.22, 0, -0.24); s.quadraticCurveTo(0.95, -0.22, 1.3, 0.55); s.lineTo(1.1, 0.42); s.closePath();
    f.a(new T.ExtrudeGeometry(s, { depth: 0.62, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.16, bevelSegments: 2 }), '#a5633a', 0, 0.05, -0.31).a(M.bd(2.0, 0.06, 0.8, 0.02), '#c98a55', -0.03, 0.44, 0).a(M.cy(0.045, 0.06, 2.3, 7), '#7a4a2a', 0.45, 1.45, 0).a(M.cy(0.03, 0.03, 1.5, 6), '#7a4a2a', 0.02, 0.85, 0, { r: [0, 0, Math.PI / 2 - 0.08] }).a(M.sp(0.09, 9, 7), '#ffd98a', 1.2, 0.78, 0, { l: 2.4 }).a(M.cy(0.02, 0.02, 0.3, 5), '#5a3a22', 1.2, 0.62, 0);
    for (i = 0; i < 4; i++) f.a(M.sp(0.085, 8, 6), '#f0e2c8', -0.8 + i * 0.5, 0.22, 0.52, { l: 0.1 }); return f.fin();
  }
  function voile() { var s = new T.Shape(), g = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(-0.95, 0.12, -1.25, 0.05); s.quadraticCurveTo(-0.5, 0.95, 0, 1.75); s.closePath(); g.moveTo(0.05, 0.15); g.quadraticCurveTo(0.45, 0.25, 0.72, 0.1); g.quadraticCurveTo(0.3, 0.8, 0.05, 1.45); g.closePath(); return M.F().a(new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }), '#ffffff', 0.41, 0.8, 0.03, { r: [0, 0.16, 0], l: 0.16 }).a(new T.ExtrudeGeometry(g, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }), '#ffffff', 0.45, 0.8, 0, { r: [0, 0.1, 0], l: 0.16 }).fin(); }
  function barrique() { return M.F().a(M.tour([[0, -0.19], [0.13, -0.19], [0.165, -0.08], [0.172, 0], [0.165, 0.08], [0.13, 0.19], [0, 0.19]], 12), '#b5763e', 0, 0, 0, { r: [0, 0, Math.PI / 2] }).a(M.cy(0.171, 0.171, 0.03, 12), '#5a4a48', -0.09, 0, 0, { r: [0, 0, Math.PI / 2] }).a(M.cy(0.171, 0.171, 0.03, 12), '#5a4a48', 0.09, 0, 0, { r: [0, 0, Math.PI / 2] }).fin(); }
  function bouchon() { return M.F().a(M.cy(0.4, 0.33, 0.95, 16), '#d8a870', 0, 0.45, 0).a(M.sp(0.47, 16, 9), '#e8c088', 0, 0.95, 0, { s: [1, 0.55, 1] }).a(M.to(0.41, 0.04, 6, 18), '#e8ab3c', 0, 0.75, 0, { r: [Math.PI / 2, 0, 0], l: 0.4 }).fin(); }

  // ---------- la végétation, par lieu ----------
  var POUSSE = [
    function () { var f = M.F(); return f.a(M.tube([[0, 0, 0], [0.04, 0.2, 0], [-0.03, 0.42, 0]], 0.06, 5, 5), '#7a5a42', 0, 0, 0).a(new T.IcosahedronGeometry(0.3, 1), '#8aa860', -0.03, 0.62, 0, { plat: true, s: [1.1, 0.85, 1] }).a(new T.IcosahedronGeometry(0.2, 1), '#a0bc72', 0.17, 0.52, 0.08, { plat: true }).fin(); },
    function () { var f = M.F(), i; f.a(M.cy(0.05, 0.07, 0.3, 6), '#5a4032', 0, 0.12, 0); for (i = 0; i < 3; i++) f.a(M.co(0.32 - i * 0.075, 0.42, 8), ['#2f6e58', '#38805f', '#459268'][i], 0, 0.42 + i * 0.25, 0, { r: [0, i, 0], plat: true }); return f.fin(); },
    function () { var f = M.F(), i, k; for (i = 0; i < 3; i++) f.a(M.co(0.05, 0.62 - i * 0.12, 5), ['#4a7a72', '#3a6a68', '#5a8a7a'][i], (i - 1) * 0.13, 0.28 - i * 0.05, (i % 2) * 0.1, { r: [0.1 * i, 0, (1 - i) * 0.35], plat: true }); f.a(new T.DodecahedronGeometry(0.16, 0), '#5c4a5e', 0.2, 0.08, -0.12, { plat: true }); return f.fin(); },
  ];
  function rocher() { return M.F().a(new T.DodecahedronGeometry(0.2, 0), '#b8a898', 0, 0.1, 0, { plat: true, s: [1.2, 0.8, 1] }).a(new T.DodecahedronGeometry(0.12, 0), '#a89888', 0.2, 0.06, 0.1, { plat: true }).fin(); }

  // ---------- une case ----------
  // Une colonne à six côtés, taillée dans l'anneau r. Le haut est à y = 0, les flancs descendent sous la mer. « bord » : 0 au milieu, 1 sur l'arête ; « flanc » : 1 sur les côtés.
  function colonne(S, r) {
    var ro = rayon(S, r), d = Math.PI / S, P = [], N = [], B = [], F = [], C6 = [[2 / 3, 0], [1 / 3, 1], [-1 / 3, 1], [-2 / 3, 0], [-1 / 3, -1], [1 / 3, -1]], i, e = r === 0 ? 0 : 0;
    function p(k, z, y) { var x = C6[k % 6], a = x[1] * d * z, q = ro + x[0] * PAS * z + e; return [Math.sin(a) * q, y, Math.cos(a) * q]; }
    function tri(a, b, c, ba, bb, bc, fl) { var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1; [a, b, c].forEach(function (q) { P.push(q[0], q[1], q[2]); N.push(n[0] / l, n[1] / l, n[2] / l); }); B.push(ba, bb, bc); F.push(fl, fl, fl); }
    var o = [0, 0, ro]; for (i = 0; i < 6; i++) { var a = p(i, 0.88, 0), b = p(i + 1, 0.88, 0), a1 = p(i, 0.985, -0.075), b1 = p(i + 1, 0.985, -0.075), a2 = p(i, 0.985, -FOND), b2 = p(i + 1, 0.985, -FOND); tri(o, a, b, 0, 0.8, 0.8, 0); tri(a, a1, b1, 0.8, 1, 1, 0); tri(a, b1, b, 0.8, 1, 0.8, 0); tri(a1, a2, b2, 1, 1, 1, 1); tri(a1, b2, b1, 1, 1, 1, 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('bord', new T.Float32BufferAttribute(B, 1)); g.setAttribute('flanc', new T.Float32BufferAttribute(F, 1)); return g;
  }
  var LAVE = 'vec3 laveC(vec2 p, float t){ float a = nF(p*1.3+vec2(0.,-t*.9)), b = nF(p*2.9+vec2(a*1.6,-t*1.5)); float k = smoothstep(.28,.72,a*.6+b*.5); return mix(vec3(.75,.05,.01),mix(vec3(2.1,.5,.04),vec3(2.5,1.15,.18),smoothstep(.55,1.,k)),k); }';
  // La terrasse : herbe, terre noire, lac ou lave selon l'état de la case. e1 : chaleur, terre noire, lac, menace. e2 : choisie, permise, sacrée, graine.
  function terre(L) {
    var m = new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), c = function (x) { return { value: new T.Color(x) }; }; m.customProgramCacheKey = function () { return 'volcan-terre' + (leger ? 1 : 0); };
    m.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, { uT: M.U.uT, h1: c(L.herbe[0]), h2: c(L.herbe[1]), r1: c(L.roche[0]), r2: c(L.roche[1]), ne: { value: L.neige || 0 }, li: M.U.uLisere });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bord, flanc; attribute vec4 e1, e2; attribute vec3 maitre; varying float vB, vF, vY; varying vec4 vE, vG; varying vec3 vQ, vC, vNW;').replace('#include <project_vertex>', '#include <project_vertex>\nvB = bord; vF = flanc; vY = position.y; vE = e1; vG = e2; vC = maitre; vQ = (instanceMatrix*vec4(transformed,1.)).xyz; vNW = mat3(instanceMatrix)*objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vB, vF, vY; varying vec4 vE, vG; varying vec3 vQ, vC, vNW; uniform float uT, ne; uniform vec3 h1, h2, r1, r2, li; ' + M.BRUIT + LAVE)
        .replace('#include <color_fragment>', ['#include <color_fragment>',
          'float g1 = nF(vQ.xz*.55+vG.w*3.), g2 = nB(vQ.xz*6.); vec3 her = mix(h1,h2,smoothstep(.25,.75,g1)+(vG.w-.5)*.35); her *= .86+.26*g2;',
          'her = mix(her, vec3(.93,.96,1.), ne*smoothstep(2.6,3.7,vQ.y+g1*.9));',
          'float an = atan(vQ.x,vQ.z)*' + (9).toFixed(1) + '; float st = nF(vec2(an*.35, vQ.y*3.2)); vec3 roc = mix(r1,r2,smoothstep(.3,.7,st)); roc *= .82+.3*nB(vec2(an*2.,vQ.y*9.)); roc *= smoothstep(-.6,.9,vQ.y)*.45+.55;',
          'vec3 noi = mix(vec3(.075,.05,.06),vec3(.2,.13,.12),g2*.6+g1*.4); float fe = abs(nF(vQ.xz*2.3)-.5); noi += vec3(.5,.3,.08)*smoothstep(.02,.0,fe)*.35;',
          'vec3 des = mix(her,noi,vE.y); float fr = -.1-.13*nB(vec2(an*4.,1.)); float cot = step(.5,vF)*(1.-smoothstep(fr-.03,fr,vY)); vec3 col = mix(des,mix(roc,roc*.45,vE.y*smoothstep(-1.1,-.1,vY)*.7),cot);',
          'float ba = smoothstep(.8,.9,vB)*(1.-vF); col = mix(col, vC, ba*.62*(1.-vE.z*.6));',
          'if(vE.z>.01 && vF<.5){ float on = nF(vQ.xz*2.2+vec2(uT*.25,uT*.13)); vec3 ea = mix(vec3(.03,.3,.5),vec3(.12,.62,.78),on); ea += smoothstep(.62,.7,on)*.5; col = mix(col, ea, vE.z*smoothstep(.86,.8,vB)); }',
          'float pu = .5+.5*sin(uT*4.); col = mix(col, vec3(1.,.28,.06), vE.w*(1.-vF)*(.22+.3*pu*(1.-vB*.4)));',
          'col = mix(col, col*1.35+vec3(.1,.12,.05), vG.y*(1.-vF)*(.2+.15*pu)); col = mix(col, vec3(1.,.97,.85), vG.x*(1.-vF)*(.25+.65*smoothstep(.72,.84,vB)));',
          'col = mix(col, vec3(1.,.85,.4), vG.z*(1.-vF)*(.3+.2*pu)); diffuseColor.rgb = col;'].join('\n'))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,.12,vE.z*(1.-vF)*step(vB,.82));')
        .replace('#include <opaque_fragment>', ['float bo = pow(1.-abs(dot(normalize(vViewPosition),normal)),3.); outgoingLight += li*bo*.22*(1.-vF);',
          'if(vE.x>.002){ vec2 pl = vF>.5 ? vec2(atan(vQ.x,vQ.z)*8., vQ.y*1.6) : vQ.xz; vec3 la = laveC(pl, uT*(vF>.5?1.4:.35)); float k = vF>.5 ? smoothstep(1.4*vE.x,0.,-vY)*vE.x : vE.x; float cr = smoothstep(1.-k,1.25-k*.7,nF(pl*1.7)+.35); outgoingLight = mix(outgoingLight+vec3(1.,.25,.03)*k*.25, la, cr*k); }',
          'outgoingLight += vG.y*(1.-vF)*smoothstep(.76,.86,vB)*vec3(1.,.95,.6)*(.25+.35*pu); outgoingLight += vG.x*(1.-vF)*smoothstep(.76,.86,vB)*vec3(1.1);', '#include <opaque_fragment>'].join('\n'));
    }; return m;
  }
  // La coulée : un ruban posé sur les marches. at : l'instant où elle arrive ; uV : le long et en travers. prev : la trace annoncée, en pointillés.
  function coulee(prev) {
    return new T.ShaderMaterial({ transparent: true, depthWrite: !prev, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uT: M.U.uT, f: { value: 0 }, fin: { value: 1e9 }, k: { value: 1 } }, vertexShader: 'attribute float at; attribute vec2 lo; varying float vA; varying vec2 vL; varying vec3 vP; void main(){ vA = at; vL = lo; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uT,f,fin,k; varying float vA; varying vec2 vL; varying vec3 vP;' + M.BRUIT + LAVE + (prev ? 'void main(){ float e = abs(vL.y), z = fract(vL.x*1.5-uT*.9+e*.28); float a = smoothstep(1.,.82,e)*(.3+.7*smoothstep(.5,.42,abs(z-.5)*1.25)*step(.25,z)); vec3 c = mix(vec3(1.8,.42,.05),vec3(2.4,1.5,.5),smoothstep(.55,.9,z)*(1.-e)); gl_FragColor = vec4(c,a*k*(.95-vA*.14));' : 'void main(){ float g = f-vA; if(g<0.) discard; float e = abs(vL.y); vec3 c = laveC(vec2(vL.y*.9,vL.x*1.1), uT*1.7); float t = smoothstep(.25,.0,g); c = mix(c, vec3(3.,1.9,.6), t*.8); float fr = smoothstep(1.,3.4,g); float cr = nF(vP.xz*2.6+vP.y); c = mix(c, vec3(.1,.04,.045)+vec3(2.2,.4,.03)*smoothstep(.06,.0,abs(cr-.5))*(1.-fr*.75), fr*.92); c *= 1.-.35*smoothstep(.55,1.,e); float a = smoothstep(1.,.86,e+nB(vP.xz*5.)*.12)*smoothstep(fin+1.2,fin,f); gl_FragColor = vec4(c,a);') + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  }
  return { charger: charger, rayon: rayon, angle: angle, ECH: ECH, PAS: PAS, LAVE: LAVE, colonne: colonne, terre: terre, coulee: coulee, vigne: vigne, fanion: fanion, chevre: chevre, foulard: foulard, pelle: pelle, barque: barque, voile: voile, barrique: barrique, bouchon: bouchon, rocher: rocher, POUSSE: POUSSE };
})();
