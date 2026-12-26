// Bowling Comète, les modèles : la quille d'ivoire, les planètes, les astronautes, la piste laquée et ses anneaux de laiton. Tout est tourné et peint ici, sans aucun fichier.
// Un modèle est une seule géométrie : chaque sommet porte sa couleur, sa lumière et sa part de métal (attribut « lumor »).
var CometeModeles = (function () {
  var T = null, PI = Math.PI, OR = '#e8b04a', IVOIRE = '#fff4dc';
  function alea(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // F().a(géométrie, couleur, x, y, z, { r: [rx, ry, rz], s: échelle ou [x, y, z], l: lumière, o: métal de 0 à 1 })
  function F() {
    var l = [], o3 = new T.Object3D(), o = {
      a: function (g, c, x, y, z, p) {
        p = p || {}; g = g.index ? g.toNonIndexed() : g.clone(); var r = p.r || [0, 0, 0], s = p.s === undefined ? [1, 1, 1] : p.s.length ? p.s : [p.s, p.s, p.s]; o3.position.set(x || 0, y || 0, z || 0); o3.rotation.set(r[0], r[1], r[2]); o3.scale.set(s[0], s[1], s[2]); o3.updateMatrix(); g.applyMatrix4(o3.matrix); if (p.plat) g.computeVertexNormals(); l.push([g, new T.Color(c), p.l || 0, p.o || 0]); return o;
      },
      fin: function () {
        var n = 0, i, k = 0; l.forEach(function (q) { n += q[0].attributes.position.count; }); var P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), L = new Float32Array(n * 2);
        l.forEach(function (q) { var a = q[0].attributes, m = a.position.count; P.set(a.position.array, k * 3); N.set(a.normal.array, k * 3); for (i = 0; i < m; i++) { C[(k + i) * 3] = q[1].r; C[(k + i) * 3 + 1] = q[1].g; C[(k + i) * 3 + 2] = q[1].b; L[(k + i) * 2] = q[2]; L[(k + i) * 2 + 1] = q[3]; } k += m; q[0].dispose(); });
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('lumor', new T.BufferAttribute(L, 2)); return g;
      }
    }; return o;
  }
  function tour(p, n) { return new T.LatheGeometry(p.map(function (q) { return new T.Vector2(q[0], q[1]); }), n || 24); }
  // Une étoile à cinq branches, à plat dans le plan x, y.
  function etoile(r, creux, n) { var s = new T.Shape(), i, k = n || 5; for (i = 0; i < k * 2; i++) { var a = i / k * PI + PI / 2, q = i % 2 ? r * (creux || 0.45) : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new T.ShapeGeometry(s); }

  // Le vernis : couleur, métal et lumière lus sur chaque sommet, reflets du ciel.
  function vernis(env, o) {
    o = o || {}; var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.r === undefined ? 0.34 : o.r, metalness: 0, envMap: env, envMapIntensity: o.reflet || 0.9, side: o.deux ? T.DoubleSide : T.FrontSide });
    m.onBeforeCompile = function (s) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lumor; varying vec2 vLumor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLumor = lumor;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLumor;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vLumor.y; roughnessFactor = mix(roughnessFactor,.24,vLumor.y);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vLumor.x;');
    }; m.customProgramCacheKey = function () { return 'comete-vernis'; }; return m;
  }

  // ---------- la quille : ivoire, deux liserés, un collier de laiton et une étoile ----------
  // L'origine est le centre de gravité, à 14,7 cm du sol, comme dans la physique.
  function quille(fin) {
    var P = [[0, 0], [0.0262, 0], [0.0305, 0.004], [0.037, 0.022], [0.0445, 0.042], [0.0525, 0.069], [0.0585, 0.093], [0.0605, 0.114], [0.0598, 0.132], [0.0572, 0.152], [0.052, 0.172], [0.0445, 0.19], [0.036, 0.207], [0.0288, 0.222], [0.0243, 0.237], [0.0229, 0.252], [0.0236, 0.268], [0.0258, 0.284], [0.0288, 0.303], [0.0314, 0.322], [0.0323, 0.34], [0.0312, 0.355], [0.0272, 0.369], [0.0192, 0.378], [0.009, 0.3812], [0, 0.3815]];
    var f = F(), n = fin ? 22 : 12; f.a(tour(P.map(function (p) { return [p[0], p[1] - 0.147]; }), n), IVOIRE, 0, 0, 0, { l: 0.1 });
    f.a(new T.TorusGeometry(0.0236, 0.0048, 6, n), OR, 0, 0.105, 0, { r: [PI / 2, 0, 0], o: 1, l: 0.35 }); [0.074, 0.137].forEach(function (y, i) { f.a(new T.TorusGeometry(i ? 0.0268 : 0.0288, 0.0024, 5, n), '#1c2f7a', 0, y, 0, { r: [PI / 2, 0, 0], l: 0.1 }); });
    if (fin) f.a(etoile(0.026), OR, 0, -0.033, 0.0612, { o: 1, l: 0.45 }); return f.fin();
  }

  // ---------- les planètes ----------
  // La couleur du joueur, et cinq natures : géante gazeuse, monde craquelé, marbre de nuages, sphère de cratères, étoile de lave.
  var grilles = {}; // les mêmes hasards servent des milliers de fois : calculés une fois par taille de grille
  function bruit2(x, y, per) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var G = grilles[per]; if (!G) { G = grilles[per] = new Float32Array(per * 96); for (var i = 0; i < G.length; i++) G[i] = alea(i % per + Math.floor(i / per) * 57.3 + per); } function g(a, b) { return G[((a % per) + per) % per + b * per]; } return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy; }
  function planete(couleur, genre, fin) {
    var W = fin ? 384 : 256, H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data, x, y, k = new T.Color(couleur), hsl = {}; k.getHSL(hsl);
    function ton(h, s, l) { var q = new T.Color().setHSL((h + 1) % 1, borne(s, 0, 1), borne(l, 0, 1)); return [q.r, q.g, q.b].map(function (v) { return Math.pow(v, 1 / 2.2) * 255; }); }
    var gris = hsl.s < 0.12, S = gris ? 0.12 : borne(hsl.s, 0.45, 0.95), l0 = borne(hsl.l, 0.34, 0.62), P = [ton(hsl.h - 0.04, S, l0 * 0.42), ton(hsl.h, S, l0 * 0.85), ton(hsl.h + 0.02, S * 0.9, l0 * 1.2), ton(hsl.h + 0.05, S * 0.7, Math.min(0.9, l0 * 1.65))];
    function f(u, v) { return bruit2(u * 6, v * 5, 6) * 0.5 + bruit2(u * 13, v * 11, 13) * 0.27 + bruit2(u * 27, v * 23, 27) * 0.15 + bruit2(u * 55, v * 45, 55) * 0.08; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var u = x / W, v = y / H, n = f(u, v), t, e = 0;
      if (genre === 0) { t = 0.5 + 0.5 * Math.sin(v * 26 + n * 5.5 + Math.sin(v * 9) * 2); t = t * 0.8 + n * 0.25; } else if (genre === 1) { t = Math.abs(n - 0.5) * 7; t = t < 0.35 ? 1 : 0.25 + n * 0.5; } else if (genre === 2) { t = f(u + 0, v + n * 0.5); t = borne((t - 0.32) * 2.6, 0, 1); } else if (genre === 3) t = 0.3 + n * 0.5; else { t = Math.abs(n - 0.48) * 9; e = t < 0.5 ? 1 : 0; t = e ? 1 : borne(n * 0.55, 0, 1); }
      t = borne(t, 0, 1) * 2.999; var i = Math.floor(t), a = P[i], b = P[i + 1], r = t - i, o = (y * W + x) * 4; d[o] = a[0] + (b[0] - a[0]) * r; d[o + 1] = a[1] + (b[1] - a[1]) * r; d[o + 2] = a[2] + (b[2] - a[2]) * r; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); function rgb(p, a) { return 'rgba(' + p.map(Math.round).join() + ',' + a + ')'; }
    if (genre === 3) for (x = 0; x < 16; x++) { var cx = alea(x + 3) * W, cy = (0.15 + alea(x + 31) * 0.7) * H, r2 = (0.02 + alea(x + 7) * 0.05) * W; g.fillStyle = rgb(P[0], 0.75); g.beginPath(); g.arc(cx, cy, r2, 0, 7); g.fill(); g.strokeStyle = rgb(P[3], 0.9); g.lineWidth = r2 * 0.22; g.beginPath(); g.arc(cx, cy, r2, 2.6, 5.4); g.stroke(); }
    // Les trois trous des doigts : c'est à eux qu'on voit la boule tourner.
    [[0.25, 0.3, 1], [0.31, 0.27, 1], [0.28, 0.42, 1.25]].forEach(function (p) { g.fillStyle = rgb(P[3], 0.9); g.beginPath(); g.ellipse(p[0] * W, p[1] * H, 0.021 * W * p[2], 0.036 * H * p[2], 0, 0, 7); g.fill(); g.fillStyle = '#08060f'; g.beginPath(); g.ellipse(p[0] * W, p[1] * H, 0.016 * W * p[2], 0.029 * H * p[2], 0, 0, 7); g.fill(); });
    var tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = T.RepeatWrapping; tx.anisotropy = 4; return tx;
  }
  // L'atmosphère : un halo qui n'éclaire que les bords.
  function halo(couleur, force) { return new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide, uniforms: { c: { value: new T.Color(couleur) }, f: { value: force || 1 } }, vertexShader: 'varying vec3 n, p; void main(){ n = normalize(normalMatrix*normal); vec4 q = modelViewMatrix*vec4(position,1.); p = q.xyz; gl_Position = projectionMatrix*q; }', fragmentShader: 'uniform vec3 c; uniform float f; varying vec3 n, p; void main(){ float a = clamp(-dot(normalize(n),normalize(-p)),0.,1.); gl_FragColor = vec4(c*f,pow(a,2.6)*1.6); }' }); }

  // ---------- l'astronaute, vu de dos : il regarde vers les quilles (z négatifs) ----------
  function astronaute(couleur, fin) {
    var B = '#f4efe6', O2 = '#c9c2b6', S = fin ? 20 : 12, f = F(), j = F(), b = F(), g = F();
    f.a(tour([[0, 0.4], [0.17, 0.4], [0.235, 0.46], [0.25, 0.58], [0.235, 0.74], [0.2, 0.9], [0.15, 0.99], [0, 1.0]], S), B, 0, 0, 0); f.a(new T.TorusGeometry(0.243, 0.024, 8, S), couleur, 0, 0.62, 0, { r: [PI / 2, 0, 0], l: 0.25 }); f.a(new T.TorusGeometry(0.155, 0.03, 8, S), OR, 0, 1.0, 0, { r: [PI / 2, 0, 0], o: 1, l: 0.15 });
    // Le sac à dos : deux bouteilles de laiton et une étoile à la couleur du joueur.
    f.a(new T.BoxGeometry(0.27, 0.34, 0.12), O2, 0, 0.76, 0.23); f.a(new T.CylinderGeometry(0.05, 0.05, 0.36, S), OR, -0.115, 0.77, 0.3, { o: 1, l: 0.1 }); f.a(new T.CylinderGeometry(0.05, 0.05, 0.36, S), OR, 0.115, 0.77, 0.3, { o: 1, l: 0.1 }); [-0.115, 0.115].forEach(function (x) { f.a(new T.SphereGeometry(0.05, S, 8), couleur, x, 0.95, 0.3, { l: 0.3 }); }); f.a(etoile(0.075), couleur, 0, 0.77, 0.296, { l: 0.9 });
    // Le casque : une coque à l'arrière, une crête de couleur, un cerclage de laiton. Le verre est à part.
    f.a(new T.SphereGeometry(0.262, S, S, 0, PI, 0, PI), B, 0, 1.23, 0.004); f.a(new T.TorusGeometry(0.262, 0.021, 8, S * 2), OR, 0, 1.23, 0, { o: 1, l: 0.15 }); f.a(new T.TorusGeometry(0.262, 0.032, 6, S, PI), couleur, 0, 1.23, 0, { r: [0, PI / 2, PI / 2], l: 0.3 }); [-1, 1].forEach(function (c) { f.a(new T.CylinderGeometry(0.06, 0.06, 0.05, S), couleur, c * 0.265, 1.23, 0.03, { r: [0, 0, PI / 2], l: 0.25 }); });
    // Une jambe et un bras, attachés par le haut.
    j.a(new T.CylinderGeometry(0.095, 0.085, 0.34, S), B, 0, -0.17, 0); j.a(new T.TorusGeometry(0.09, 0.017, 6, S), couleur, 0, -0.27, 0, { r: [PI / 2, 0, 0], l: 0.2 }); j.a(new T.SphereGeometry(0.115, S, 10, 0, 7, 0, PI / 2), O2, 0, -0.43, -0.035, { s: [0.95, 0.95, 1.35] });
    function bras(q) { q.a(new T.SphereGeometry(0.095, S, 10), B, 0, 0, 0); q.a(new T.CylinderGeometry(0.075, 0.066, 0.4, S), B, 0, -0.22, 0); q.a(new T.TorusGeometry(0.07, 0.016, 6, S), couleur, 0, -0.36, 0, { r: [PI / 2, 0, 0], l: 0.2 }); q.a(new T.SphereGeometry(0.075, S, 10), couleur, 0, -0.46, 0, { l: 0.15 }); return q.fin(); }
    return { corps: f.fin(), jambe: j.fin(), brasD: bras(b), brasG: bras(g) };
  }

  // ---------- la piste ----------
  var LETTRES = { ourse: [[-0.7, 0.9], [-0.35, 0.72], [-0.12, 0.55], [0.12, 0.34], [0.05, 0.02], [0.52, -0.1], [0.62, 0.26], [0.12, 0.34]], cassiopee: [[-0.7, 0.35], [-0.3, -0.25], [0.02, 0.2], [0.36, -0.3], [0.72, 0.3]], orion: [[-0.45, 0.8], [-0.14, 0.06], [-0.42, -0.75], [0.44, -0.7], [0.16, 0.12], [0.44, 0.78], [-0.45, 0.8]], cygne: [[0, 0.95], [0.02, 0.35], [-0.04, -0.2], [0.05, -0.85]], ailes: [[-0.68, -0.05], [-0.3, 0.22], [0.02, 0.35], [0.36, 0.28], [0.7, 0.02]] };
  // demi : demi-largeur ; bout : là où la piste s'arrête derrière les quilles ; mur : là où sont les joues.
  function piste(demi, bout, mur, long) {
    var f = F(), z, i, L = bout + 0.95, r = (mur - demi) / 2; function plat(g, x, z2, s, l) { f.a(g, OR, x, 0.0016, z2, { r: [-PI / 2, 0, 0], s: s || 1, o: 0.7, l: l === undefined ? 0.5 : l }); }
    // Les marques : la ligne de faute, les points, les sept flèches, puis les constellations.
    f.a(new T.BoxGeometry(demi * 2, 0.003, 0.03), OR, 0, 0.001, 0, { o: 0.5, l: 1.3 }); for (i = -3; i <= 3; i++) { var x = i * demi / 4; plat(new T.CircleGeometry(0.011, 12), x, -2.1); var s = new T.Shape(); s.moveTo(0, 0.19); s.lineTo(0.026, -0.02); s.lineTo(0, 0.02); s.lineTo(-0.026, -0.02); s.closePath(); plat(new T.ShapeGeometry(s), x, -4.9 + Math.abs(i) * 0.28, 1, 0.9); }
    function constellation(p, z2, e) { p.forEach(function (q, k) { plat(etoile(k % 3 ? 0.024 : 0.036, 0.36, 4), q[0] * demi * 0.8, z2 - q[1] * e, 1, 1.1); if (!k) return; var a = p[k - 1], dx = (q[0] - a[0]) * demi * 0.8, dz = (q[1] - a[1]) * e, l = Math.hypot(dx, dz); f.a(new T.BoxGeometry(0.0045, 0.002, Math.max(0.02, l - 0.09)), OR, (q[0] + a[0]) / 2 * demi * 0.8, 0.001, z2 - (q[1] + a[1]) / 2 * e, { r: [0, Math.atan2(-dx, dz), 0], o: 0.6, l: 0.25 }); }); }
    constellation(LETTRES.ourse, -7.6, 1.1); constellation(LETTRES.cassiopee, -10.2, 0.9); constellation(LETTRES.orion, -12.7, 0.95); constellation(LETTRES.cygne, -15.4, 1.05); constellation(LETTRES.ailes, -15.4, 1.05);
    // Les rigoles, la quille du navire et ses filets de laiton.
    [-1, 1].forEach(function (c) {
      var g = new T.CylinderGeometry(r, r, bout + 0.02, 14, 1, true, c > 0 ? 0 : 0, PI); g = new T.CylinderGeometry(r, r, bout, 14, 1, true, PI / 2, PI); var a = g.attributes.normal; for (var k = 0; k < a.count; k++) a.setXYZ(k, -a.getX(k), -a.getY(k), -a.getZ(k)); var id = g.index.array; for (k = 0; k < id.length; k += 3) { var q = id[k]; id[k] = id[k + 1]; id[k + 1] = q; }
      f.a(g, '#141a3c', c * (demi + r), 0, -bout / 2, { r: [-PI / 2, 0, 0], s: [1, 1, 0.76] });
      f.a(new T.CylinderGeometry(0.0085, 0.0085, bout, 8), OR, c * (demi + 0.004), -0.002, -bout / 2, { r: [PI / 2, 0, 0], o: 1, l: 0.6 }); f.a(new T.CylinderGeometry(0.03, 0.03, L, 10), OR, c * (mur + 0.02), 0.012, -L / 2, { r: [PI / 2, 0, 0], o: 1, l: 0.12 });
      var co = new T.BufferGeometry(), v = [[mur + 0.045, 0], [mur + 0.1, -0.16], [mur * 0.72, -0.62], [0, -0.86]], p = [], n = []; for (k = 0; k < 3; k++) { var A = v[k], B = v[k + 1], nx = A[1] - B[1], ny = -(A[0] - B[0]), nl = Math.hypot(nx, ny); nx /= nl; ny /= nl; [[A, 0], [A, -L], [B, 0], [B, 0], [A, -L], [B, -L]].forEach(function (u) { p.push(c * u[0][0], u[0][1], u[1]); n.push(c * nx, ny, 0); }); if (c < 0) { for (var w = p.length - 18; w < p.length; w += 9) { for (var e = 0; e < 3; e++) { var t = p[w + 3 + e]; p[w + 3 + e] = p[w + 6 + e]; p[w + 6 + e] = t; } } } }
      co.setAttribute('position', new T.Float32BufferAttribute(p, 3)); co.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); f.a(co, '#1b2356', 0, 0, 0); for (z = 1.2; z < L; z += 2.4) f.a(new T.TorusGeometry(0.05, 0.012, 6, 14), OR, c * (mur + 0.1), -0.13, -z, { r: [0, PI / 2, 0], o: 1, l: 0.2 });
    });
    f.a(new T.BoxGeometry(mur * 2, 0.02, 0.95), '#0a0d24', 0, -0.33, -bout - 0.475); f.a(new T.BoxGeometry(mur * 2 + 0.02, 0.34, 0.02), '#10163a', 0, -0.17, -bout - 0.005); // le fond de la fosse et son rebord
    void long; return f.fin();
  }
  // Les anneaux qui portent les quilles : deux joues de verre cerclées, un arc, et la sphère armillaire qui tourne autour.
  function portique(mur, bout, haut) { var f = F(), z0 = -17.68, L = bout + 0.95 + z0; [-1, 1].forEach(function (c) { f.a(new T.CylinderGeometry(0.022, 0.022, haut, 10), OR, c * (mur + 0.02), haut / 2, z0, { o: 1, l: 0.2 }); f.a(new T.CylinderGeometry(0.022, 0.022, haut, 10), OR, c * (mur + 0.02), haut / 2, -bout - 0.95, { o: 1, l: 0.2 }); f.a(new T.CylinderGeometry(0.018, 0.018, L, 8), OR, c * (mur + 0.02), haut, z0 - L / 2, { r: [PI / 2, 0, 0], o: 1, l: 0.2 }); f.a(new T.SphereGeometry(0.05, 14, 10), IVOIRE, c * (mur + 0.02), haut + 0.05, z0, { l: 1.6 }); });
    // La fosse, derrière la piste : un fond sombre et deux parois, pour que les quilles y tombent vraiment.
    f.a(new T.BoxGeometry(mur * 2, 0.02, 0.96), '#0c0f30', 0, -0.62, -bout - 0.47); f.a(new T.BoxGeometry(mur * 2, 0.52, 0.02), '#10143a', 0, -0.35, -bout - 0.01); [-1, 1].forEach(function (c) { f.a(new T.BoxGeometry(0.02, 0.62, 0.96), '#10143a', c * (mur + 0.01), -0.31, -bout - 0.47); }); return f.fin();
  }
  // Le balai : la barre qui range les quilles tombées, tenue par deux bras.
  function balai(mur, haut) { var f = F(), l = mur * 2 - 0.03; f.a(new T.BoxGeometry(l, 0.15, 0.03), '#1b2360', 0, 0.09, 0, { l: 0.08 }); f.a(new T.BoxGeometry(l, 0.018, 0.036), OR, 0, 0.17, 0, { o: 1, l: 0.3 }); f.a(new T.BoxGeometry(l, 0.022, 0.008), IVOIRE, 0, 0.09, 0.018, { l: 2 }); [-1, 1].forEach(function (c) { f.a(new T.CylinderGeometry(0.012, 0.012, haut, 8), OR, c * (mur - 0.03), 0.09 + haut / 2, 0, { o: 1, l: 0.2 }); }); return f.fin(); }
  function anneau(r, e, n) { var f = F(), i; f.a(new T.TorusGeometry(r, e, 10, 96), OR, 0, 0, 0, { o: 1, l: 0.16 }); for (i = 0; i < n; i++) { var a = i / n * 2 * PI; f.a(new T.BoxGeometry(e * 0.7, e * (i % 5 ? 2.6 : 5), e * 0.7), OR, Math.cos(a) * r, Math.sin(a) * r, e * 0.9, { r: [0, 0, a - PI / 2], o: 1, l: i % 5 ? 0.2 : 0.9 }); } return f.fin(); }

  // La terrasse de départ : marbre sombre, rose des vents, et la petite planète-mécanique où attendent les autres boules.
  function terrasse(mur) {
    var f = F(), i, R = Math.max(2.5, mur + 1.5); f.a(tour([[0, 0], [R, 0], [R + 0.1, -0.05], [R + 0.05, -0.16], [R * 0.6, -0.55], [R * 0.2, -0.95], [0, -1.05]].slice().reverse(), 64), '#1a214f', 0, -0.004, R); f.a(new T.TorusGeometry(R + 0.04, 0.035, 8, 90), OR, 0, -0.03, R, { r: [PI / 2, 0, 0], o: 1, l: 0.15 }); f.a(new T.RingGeometry(R * 0.86, R * 0.875, 90), OR, 0, 0.002, R, { r: [-PI / 2, 0, 0], o: 0.8, l: 0.4 }); f.a(new T.RingGeometry(R * 0.6, R * 0.608, 90), OR, 0, 0.002, R, { r: [-PI / 2, 0, 0], o: 0.8, l: 0.4 });
    for (i = 0; i < 48; i++) { var a = i / 48 * 2 * PI, q = R * 0.81; f.a(new T.PlaneGeometry(0.012, i % 4 ? 0.07 : 0.16), OR, Math.cos(a) * q, 0.002, R + Math.sin(a) * q, { r: [-PI / 2, 0, -a + PI / 2], o: 0.7, l: 0.4 }); } f.a(etoile(R * 0.52, 0.28, 8), OR, 0, 0.0015, R, { r: [-PI / 2, 0, 0], o: 0.75, l: 0.05 }); f.a(etoile(R * 0.4, 0.34, 8), '#2a3478', 0, 0.0028, R, { r: [-PI / 2, 0, PI / 8] }); f.a(new T.CircleGeometry(R * 0.1, 40), IVOIRE, 0, 0.004, R, { r: [-PI / 2, 0, 0], l: 0.3 });
    return f.fin();
  }
  // Une lampe-croissant sur sa tige, et un rocher flottant avec ses cristaux.
  function lampe() { var f = F(); f.a(new T.CylinderGeometry(0.008, 0.012, 0.36, 7), OR, 0, 0.18, 0, { o: 1, l: 0.2 }); f.a(new T.TorusGeometry(0.075, 0.011, 7, 24, PI * 1.35), OR, 0, 0.45, 0, { r: [0, 0, -PI * 0.68], o: 1, l: 0.3 }); f.a(new T.SphereGeometry(0.042, 14, 10), IVOIRE, 0, 0.45, 0, { l: 2.4 }); return f.fin(); }
  function rocher(n, roche, cristal, dome) {
    var f = F(), g = new T.IcosahedronGeometry(1, 2), a = g.attributes.position, i; for (i = 0; i < a.count; i++) { var x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 0.8 + 0.34 * bruit2(x * 2 + n * 3 + 9, y * 2 + z * 1.7 + 9, 60) + 0.16 * bruit2(x * 5 + z * 4 + 20, y * 5 + 20, 60); a.setXYZ(i, x * k, (y > 0.25 ? 0.25 + (y - 0.25) * 0.25 : y * (1.1 + 0.5 * (1 - Math.hypot(x, z)))) * k, z * k); } f.a(g, roche, 0, 0, 0, { plat: 1 });
    for (i = 0; i < 5; i++) { var t = alea(n + i) * 6.3, q = 0.25 + alea(n * 3 + i) * 0.45, h = 0.25 + alea(n + i * 7) * 0.5; f.a(new T.ConeGeometry(0.09 + h * 0.1, h, 5), cristal, Math.cos(t) * q, 0.3 + h * 0.4, Math.sin(t) * q, { r: [(alea(i) - 0.5) * 0.7, t, (alea(i + 2) - 0.5) * 0.7], plat: 1, l: 0.75 }); }
    if (dome) { f.a(new T.CylinderGeometry(0.3, 0.33, 0.24, 20), IVOIRE, 0, 0.42, 0, { l: 0.05 }); f.a(new T.SphereGeometry(0.3, 20, 10, 0, 7, 0, PI / 2), OR, 0, 0.54, 0, { o: 1, l: 0.1 }); f.a(new T.CylinderGeometry(0.045, 0.06, 0.5, 12), OR, 0.12, 0.8, 0.12, { r: [0.8, 0.6, 0], o: 1, l: 0.15 }); f.a(new T.SphereGeometry(0.05, 10, 8), '#ffe2a0', 0, 0.42, 0.33, { l: 2 }); } return f.fin();
  }
  function charger(t) { T = t; }
  return { charger: charger, F: F, tour: tour, etoile: etoile, vernis: vernis, quille: quille, planete: planete, halo: halo, astronaute: astronaute, piste: piste, portique: portique, balai: balai, anneau: anneau, terrasse: terrasse, lampe: lampe, rocher: rocher, alea: alea, OR: OR };
})();
