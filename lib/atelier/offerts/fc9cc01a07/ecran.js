// Tortues Turbo, l’écran : tout est dessiné en 3D par le code, sans aucune image.
// ---------- Les trois circuits (partie commune à la logique et à l'écran) ----------
// Tout est en mètres. Une tortue est repérée par s (le long de la piste) et y (en travers, positif à droite).
// seg : [longueur, virage en degrés (positif à droite), dénivelé]. haies : rangées de trois caisses. tremplins : toute la largeur.
// obst : [s, y, rayon]. tapis : bande turbo [s, y]. roule : [s, décalage] traverse la piste. jets : [s, y, décalage]. tonneaux : [début, fin, y, décalage].
const DEMI = 4.5, CIRCUITS = [
  { nom: 'Plage du Club',
    seg: [[22, 0, 0], [34, 75, -1.6], [18, 0, -0.4], [40, -130, -0.6], [20, 0, 1.2], [32, 80, -1.4], [22, 0, -0.4], [30, -60, -0.6], [22, 0, -0.2]],
    haies: [18, 44, 69, 100, 124, 158, 184, 210], tremplins: [116, 200],
    obst: [[31, 2.2, 0.75], [38, -2.4, 0.75], [54, 0, 0.75], [62, 3, 0.75], [80, -2.8, 0.75], [88, 1.4, 0.75], [108, -1, 0.75], [139, 2.9, 0.75], [148, -1.8, 0.75], [170, 0.6, 0.75], [177, -3.2, 0.75], [193, 2.4, 0.75], [220, -1.2, 0.75], [228, 2.6, 0.75]],
    tapis: [[50, -3], [92, 3.2], [143, -3.2], [188, 3.3]], roule: [[74, 0], [131, 1400], [165, 2600], [214, 700]], jets: [], tonneaux: [] },
  { nom: 'Grotte aux cristaux',
    seg: [[20, 0, 0], [30, -70, -1.2], [16, 0, 0], [34, 110, -1.4], [24, -40, 0.8], [26, -60, 0], [24, 0, -1.2], [36, 120, -1], [32, -60, -0.8]],
    haies: [17, 40, 64, 90, 113, 141, 168, 198, 224], tremplins: [106, 181],
    obst: [[28, -2, 0.8], [34, 2.6, 0.8], [51, 0.4, 0.8], [58, -3, 0.8], [73, 2.8, 0.8], [81, -1.2, 0.8], [98, 3, 0.8], [121, -2.6, 0.8], [129, 1, 0.8], [149, 3, 0.8], [156, -2.2, 0.8], [175, 1.8, 0.8], [191, -2.8, 0.8], [208, 1.6, 0.8], [216, -1.6, 0.8], [233, 2.8, 0.8]],
    tapis: [[55, 3.2], [85, 3.2], [134, -3.2], [204, -3.2]], roule: [[125, 0], [212, 1800]],
    jets: [[46, -1.8, 0], [47, 2.2, 1500], [77, 0.4, 700], [102, -1.6, 2200], [146, -0.4, 300], [162, 2.4, 1900], [186, 0, 1100], [229, -1.6, 0]], tonneaux: [] },
  { nom: 'Port des néons',
    seg: [[22, 0, 0], [22, -50, -0.6], [18, 0, 0], [92, 400, -6.2], [20, 0, 0], [30, -80, -0.6], [24, 0, 0], [26, 40, -0.4]],
    haies: [17, 41, 66, 88, 112, 136, 163, 188, 214, 238], tremplins: [58, 206],
    obst: [[30, 2.4, 0.8], [36, -2.6, 0.8], [50, 0.4, 0.8], [76, 2.8, 0.8], [83, -1.6, 0.8], [97, 0.8, 0.8], [105, -3, 0.8], [122, 2.2, 0.8], [130, -1.4, 0.8], [148, 3, 0.8], [156, -2, 0.8], [171, 1.2, 0.8], [180, -3, 0.8], [196, 2.8, 0.8], [221, -0.8, 0.8], [230, 2.6, 0.8]],
    tapis: [[46, -3.2], [80, 3.4], [126, -3.2], [175, 3.2], [226, -3.2]], roule: [[144, 900], [184, 2600]],
    jets: [], tonneaux: [[56, 24, -2.6, 0], [56, 24, 1.6, 2300], [134, 92, 0, 900], [134, 92, 3, 3600], [204, 162, -2.2, 0], [204, 162, 2.4, 2600], [204, 162, 0, 4400]] },
];
// La piste, mètre par mètre : position (x, z), hauteur h, cap t, courbure k (positive à droite). Virages et pentes sans à-coup.
function tracer(c) {
  const p = []; let x = 0, z = 0, h = -c.seg.reduce((a, g) => a + g[2], 0), t = 0, n = 0;
  c.seg.forEach((g) => {
    const L = g[0], h0 = h;
    for (let i = 0; i < L; i++) {
      const u = (i + 0.5) / L, k = g[1] * Math.PI / 180 / L * (L > 60 ? Math.min(1, u * 8, (1 - u) * 8) / 0.875 : 1 - Math.cos(2 * Math.PI * u));
      h = h0 + g[2] * (i / L) * (i / L) * (3 - 2 * i / L);
      p.push({ x, z, h, t, k }); t -= k; x += Math.sin(t + k / 2); z += Math.cos(t + k / 2); n++;
    }
    h = h0 + g[2];
  });
  c.long = n; for (let i = 0; i < 40; i++) { p.push({ x, z, h, t, k: 0 }); x += Math.sin(t); z += Math.cos(t); }
  return p;
}
CIRCUITS.forEach((c) => { c.piste = tracer(c); });
function borne(x, a, b) { return Math.min(b, Math.max(a, x)); }
// Dangers réglés par l'horloge de la course : la même formule pour la logique et pour l'image.
// Ballon ou rocher qui traverse : 1,1 s de couloir allumé, puis 2,2 s de roulade. Rend { y, on, sens, dans }.
const ROUP = 4600, ROUA = 1100, ROUD = 2200;
function rouleur(r, h) {
  const tt = h + r[1] + 9200, u = tt % ROUP, sens = Math.floor(tt / ROUP) % 2 ? -1 : 1;
  return { sens, on: u >= ROUA && u < ROUA + ROUD, dans: ROUA - u, y: sens * (-5.6 + 11.2 * borne((u - ROUA) / ROUD, 0, 1)), vu: u < ROUA + ROUD };
}
// Geyser : 1 s de bulles, 1,1 s de jet, sur 3,6 s.
const JETP = 3600, JETA = 1000, JETD = 1100;
function geyser(j, h) { const u = (h + j[2]) % JETP; return { on: u >= JETA && u < JETA + JETD, alerte: u < JETA, u }; }
// Tonneau : il remonte la piste vers les tortues à 4 m/s, visible de loin.
const TONV = 4;
function tonneau(b, h) { const L = b[0] - b[1], T = L / TONV * 1000, P = Math.max(T + 600, 5600), u = (h + b[3]) % P; return { on: u < T, s: b[0] - u / 1000 * TONV }; }

// ---------- Outils de dessin ----------
// Une seule matière pour presque tout : chaque sommet porte sa couleur, sa lueur, son balancement au vent et son vernis.
// Des centaines de formes fondues ensemble ne coûtent alors qu'un appel de dessin.
let V = null, K = null, T = null, TV0 = 0; // la dernière vue, le kit, three.js, l'heure de la vue
const mel = (a, b, f) => a + (b - a) * f, doux3 = (x) => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
const alea1 = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const alea2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
function bruit(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = doux3(x - i), v = doux3(y - j);
  return mel(mel(alea2(i, j), alea2(i + 1, j), u), mel(alea2(i, j + 1), alea2(i + 1, j + 1), u), v);
}
const COUL = {}; function coul(c) { return COUL[c] || (COUL[c] = new T.Color(c)); }
function Forge() { this.p = []; this.n = []; this.c = []; this.x = []; this.i = []; this.v = 0; }
const FM = {};
// o : { x, y, z, rx, ry, rz, e (échelle, nombre ou [x, y, z]), lueur, vent, vernis, haut (couleur du sommet), peindre(x, y, z, couleur) }
Forge.prototype.mettre = function (g, couleur, o) {
  o = o || {}; if (!FM.o) { FM.o = new T.Object3D(); FM.v = new T.Vector3(); FM.n = new T.Matrix3(); FM.c = new T.Color(); }
  const d = FM.o, e = o.e === undefined ? 1 : o.e; d.position.set(o.x || 0, o.y || 0, o.z || 0); d.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
  if (typeof e === 'number') d.scale.setScalar(e); else d.scale.set(e[0], e[1], e[2]); d.updateMatrix();
  const M = o.mere ? d.matrix.clone().premultiply(o.mere) : d.matrix, P = g.attributes.position, N = g.attributes.normal, v = FM.v; FM.n.getNormalMatrix(M);
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, dy = Math.max(1e-6, g.boundingBox.max.y - y0), c0 = coul(couleur), c1 = o.haut ? coul(o.haut) : null;
  for (let k = 0; k < P.count; k++) {
    const c = FM.c.copy(c0), px = P.getX(k), py = P.getY(k), pz = P.getZ(k); if (c1) c.lerp(c1, (py - y0) / dy); if (o.peindre) o.peindre(px, py, pz, c);
    v.set(px, py, pz).applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.set(N.getX(k), N.getY(k), N.getZ(k)).applyMatrix3(FM.n).normalize(); this.n.push(v.x, v.y, v.z);
    this.c.push(c.r, c.g, c.b); this.x.push(o.lueur || 0, o.vent ? o.vent * (o.ventBas ? 1 : (py - y0) / dy) : 0, o.vernis || 0);
  }
  if (g.index) { const I = g.index.array; for (let k = 0; k < I.length; k++) this.i.push(I[k] + this.v); } else for (let k = 0; k < P.count; k++) this.i.push(k + this.v);
  this.v += P.count; return this;
};
Forge.prototype.geo = function () {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(this.x, 3)); g.setIndex(this.i); return g;
};
Forge.prototype.objet = function (mat, ombre, recoit) { const m = new T.Mesh(this.geo(), mat || matiere()); m.castShadow = ombre !== false; m.receiveShadow = recoit !== false; return m; };
const HORL = { value: 0 }, MATS = {};
function matiere(o) {
  o = o || {}; const cle = JSON.stringify([o.a, o.f, o.d, o.t ? o.nom : '']); if (MATS[cle]) return MATS[cle];
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, flatShading: !!o.f, side: o.d ? T.DoubleSide : T.FrontSide, map: o.t || null });
  if (o.a !== undefined) { m.transparent = true; m.opacity = o.a; m.depthWrite = false; }
  m.onBeforeCompile = (h) => {
    h.uniforms.horl = HORL;
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux; varying vec3 vAux; uniform float horl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; if (aux.y > 0.0) { float ph = position.x * 0.35 + position.z * 0.3; transformed.x += sin(horl * 1.7 + ph) * aux.y; transformed.z += cos(horl * 1.3 + ph * 1.4) * aux.y * 0.7; if (aux.y > 1.0) { transformed.x = position.x; transformed.z = position.z; transformed.y += abs(sin(horl * (5.0 + fract(ph * 3.7) * 3.0) + ph * 9.0)) * (aux.y - 1.0); } }');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAux;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.16, clamp(vAux.z, 0.0, 1.0));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vAux.x;');
  };
  return MATS[cle] = m;
}
// Formes de base, créées une fois.
const FORMES = {};
function forme(nom) {
  if (FORMES[nom]) return FORMES[nom]; let g;
  if (nom === 'boite') g = new T.BoxGeometry(1, 1, 1);
  else if (nom === 'boule') g = new T.SphereGeometry(1, 20, 14);
  else if (nom === 'oeil') g = new T.SphereGeometry(1, 14, 10);
  else if (nom === 'grain') g = new T.SphereGeometry(1, 6, 4);
  else if (nom === 'bille') g = new T.SphereGeometry(1, 10, 7);
  else if (nom === 'rond') g = new T.CylinderGeometry(1, 1, 1, 18);
  else if (nom === 'tube') g = new T.CylinderGeometry(1, 1, 1, 8);
  else if (nom === 'cone') g = new T.ConeGeometry(1, 1, 14);
  else if (nom === 'roc') { g = new T.IcosahedronGeometry(1, 1); bosseler(g, 0.28, 1.7); }
  else if (nom === 'rocher') { g = new T.IcosahedronGeometry(1, 3); bosseler(g, 0.24, 1.4); }
  else if (nom === 'cristal') { g = new T.CylinderGeometry(0.0, 0.34, 0.5, 6, 1); g.translate(0, 0.95, 0); const b = new T.CylinderGeometry(0.34, 0.26, 0.9, 6, 1); b.translate(0, 0.25, 0); const f = new Forge(); f.mettre(g.toNonIndexed(), '#fff').mettre(b.toNonIndexed(), '#fff'); g = f.geo(); g = g.toNonIndexed(); g.computeVertexNormals(); }
  else if (nom === 'tore') g = new T.TorusGeometry(1, 0.12, 10, 30);
  else if (nom === 'nuage') { const f = new Forge(); [[0, 0, 0, 1], [1.05, -0.12, 0.1, 0.75], [-1.1, -0.15, 0, 0.7], [0.45, 0.45, -0.1, 0.72], [-0.5, 0.35, 0.15, 0.66], [1.8, -0.3, 0, 0.45], [-1.8, -0.32, 0.1, 0.42]].forEach((q) => f.mettre(forme('bille'), '#fff', { x: q[0], y: q[1], z: q[2], e: [q[3], q[3] * 0.8, q[3]] })); g = f.geo(); }
  return FORMES[nom] = g;
}
function bosseler(g, f, k) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), b = 1 + (bruit(x * k + 5, y * k + z * k * 1.3 + 9) - 0.5) * 2 * f; P.setXYZ(i, x * b, y * b, z * b); } g.computeVertexNormals(); }
// Un tuyau le long d'une courbe, dont le rayon peut varier.
function tuyau(pts, rayon, cotes, pas) {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), n = pas || 14, g = new T.TubeGeometry(c, n, 1, cotes || 8, false), P = g.attributes.position, m = (cotes || 8) + 1;
  for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), r = typeof rayon === 'function' ? rayon(i / n) : rayon; for (let k = 0; k < m; k++) { const a = i * m + k; P.setXYZ(a, q.x + (P.getX(a) - q.x) * r, q.y + (P.getY(a) - q.y) * r, q.z + (P.getZ(a) - q.z) * r); } }
  g.computeVertexNormals(); return g;
}
// ---------- La piste dans l'espace ----------
function lieuDe(C, s, y, h, r) {
  const p = C.piste, i = borne(Math.floor(s), 0, p.length - 2), f = s - i, a = p[i], b = p[i + 1], t = mel(a.t, b.t, borne(f, 0, 1));
  r = r || {}; r.x = mel(a.x, b.x, f) - Math.cos(t) * y; r.z = mel(a.z, b.z, f) + Math.sin(t) * y; r.y = mel(a.h, b.h, borne(f, 0, 1)) + (h || 0); r.t = t; r.pente = b.h - a.h; return r;
}
const RAMPE = 2.8, RAMPH = 0.85;
function surRampe(C, s) { for (const r of C.tremplins) if (s > r - RAMPE && s <= r) return RAMPH * (s - r + RAMPE) / RAMPE; return 0; }

// ---------- Les modèles ----------
const FROID = '#1a1030';
function nuance(c, f) { const x = new T.Color(c), h = {}; x.getHSL(h); x.setHSL(h.h, borne(h.s * (f < 1 ? 1.05 : 0.95), 0, 1), borne(h.l * f, 0, 0.95)); return '#' + x.getHexString(); }
// Carapace : un dôme dont chaque écaille est bombée, avec un joint sombre entre elles. Les centres sont ceux d'une vraie tortue.
let ECAILLES = null;
function carapace(col) {
  if (!ECAILLES) { ECAILLES = [[0, 1, 0]]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.52; ECAILLES.push([Math.cos(a) * 0.72, 0.69, Math.sin(a) * 0.72]); } for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; ECAILLES.push([Math.cos(a) * 0.985, 0.2, Math.sin(a) * 0.985]); } }
  const g = new T.SphereGeometry(1, plein12() ? 32 : 44, plein12() ? 16 : 22, 0, 6.2832, 0, 1.62), P = g.attributes.position, clair = new T.Color(nuance(col, 1.22)), base = new T.Color(col), joint = new T.Color(nuance(col, 0.42)), cs = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let d1 = 9, d2 = 9; for (const e of ECAILLES) { const d = Math.hypot(x - e[0], y - e[1], z - e[2]); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const bord = borne((d2 - d1) / 0.16, 0, 1), b = 0.93 + 0.1 * doux3(bord) + 0.03 * (1 - d1); P.setXYZ(i, x * b, y * b, z * b);
    const c = joint.clone().lerp(base, doux3(bord)); if (d1 < 0.26) c.lerp(clair, doux3(1 - d1 / 0.26) * 0.8); cs.push(c);
  }
  g.computeVertexNormals(); let k = 0; return { g, peindre: (x, y, z, c) => c.copy(cs[k++]) };
}
// À huit et plus, des carapaces un peu moins fines : douze tortues restent légères pour un téléphone.
function plein12() { return V && V.t.length > 7; }
function tortue(col, moi) {
  const g = new T.Group(), corps = new T.Group(), f = new Forge(), peau = '#7ddc7a', peauB = '#4fb866', creme = '#ffeec2', car = carapace(col);
  f.mettre(car.g, col, { y: 0.17, e: [0.41, 0.37, 0.5], peindre: car.peindre, vernis: 0.85 });
  f.mettre(new T.TorusGeometry(1, 0.13, 7, 28), nuance(col, 0.62), { y: 0.18, rx: Math.PI / 2, e: [0.425, 0.515, 0.55], vernis: 0.6 });
  f.mettre(forme('oeil'), creme, { y: 0.15, e: [0.38, 0.1, 0.46] });
  f.mettre(forme('cone'), peauB, { y: 0.13, z: -0.58, rx: -1.75, e: [0.06, 0.2, 0.05] });
  // Nageoires arrière, collées au corps
  [1, -1].forEach((c) => f.mettre(forme('oeil'), peauB, { x: c * 0.33, y: 0.09, z: -0.42, ry: c * -0.7, e: [0.11, 0.045, 0.2] }));
  // Sac de l'objet : deux sangles
  f.mettre(new T.TorusGeometry(1, 0.045, 6, 24, Math.PI), '#ffffff', { y: 0.19, z: -0.08, e: [0.405, 0.375, 0.4], vernis: 0.3 });
  const co = f.objet(); corps.add(co);
  // Tête : joues rondes, grands yeux, bandeau de course à la couleur du joueur
  const t = new Forge(); t.mettre(tuyau([[0, 0, -0.16], [0, 0.03, 0], [0, 0.12, 0.1]], 0.1, 8, 6), peauB); t.mettre(forme(plein12() ? 'oeil' : 'boule'), peau, { y: 0.19, z: 0.13, e: [0.185, 0.165, 0.19], haut: '#a5f08e' });
  t.mettre(forme('oeil'), peau, { y: 0.14, z: 0.24, e: [0.135, 0.095, 0.12] }); t.mettre(forme('grain'), '#ff9f9f', { x: 0.14, y: 0.13, z: 0.21, e: [0.035, 0.028, 0.03] }); t.mettre(forme('grain'), '#ff9f9f', { x: -0.14, y: 0.13, z: 0.21, e: [0.035, 0.028, 0.03] });
  t.mettre(new T.TorusGeometry(1, 0.17, 6, 20), col, { y: 0.27, z: 0.11, rx: 1.35, e: [0.165, 0.17, 0.16], vernis: 0.5 });
  [1, -1].forEach((c) => {
    t.mettre(forme('oeil'), '#ffffff', { x: c * 0.092, y: 0.255, z: 0.225, e: [0.074, 0.088, 0.06], vernis: 1 }); t.mettre(forme('bille'), FROID, { x: c * 0.088, y: 0.257, z: 0.272, e: [0.04, 0.052, 0.024], vernis: 1 }); t.mettre(forme('grain'), '#ffffff', { x: c * 0.088 + 0.014, y: 0.28, z: 0.292, e: 0.014, lueur: 0.6 });
    t.mettre(forme('bille'), col, { x: c * 0.05, y: 0.28, z: -0.09, rz: c * 0.5, e: [0.045, 0.09, 0.03], vernis: 0.4 });
  });
  t.mettre(new T.TorusGeometry(0.05, 0.009, 5, 12, 2.4), '#2c6b3a', { y: 0.155, z: 0.345, rz: -2.77 });
  const tete = t.objet(null, !plein12()); tete.position.set(0, 0.16, 0.44); corps.add(tete);
  // Grandes nageoires avant, animées
  const na = [1, -1].map((c) => { const q = new Forge(); q.mettre(forme('oeil'), peau, { x: c * 0.2, z: -0.04, ry: c * 0.45, e: [0.25, 0.04, 0.105], haut: '#a5f08e' }); for (let i = 0; i < 4; i++) q.mettre(forme('grain'), peauB, { x: c * (0.12 + i * 0.075), y: 0.03, z: -0.03 - i * 0.035, e: [0.03, 0.012, 0.024] }); const m = q.objet(null, !plein12()); m.position.set(c * 0.34, 0.13, 0.27); corps.add(m); return m; });
  g.add(corps); g.userData = { corps, tete, na }; g.scale.setScalar(1.12);
  if (moi) { const a = new T.Mesh(new T.RingGeometry(0.72, 0.84, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false })); a.rotation.x = -Math.PI / 2; a.position.y = 0.05; g.add(a); g.userData.anneau = a; }
  return g;
}
// Les dix objets, chacun fondu en une seule forme. Taille voulue : environ un mètre.
const OBJETS = {};
function objet(k) {
  if (OBJETS[k]) return OBJETS[k]; const f = new Forge(), B = forme('boule'), b = forme('bille');
  if (k === 'b') { [-0.32, 0, 0.32].forEach((a, i) => { const m = new T.Matrix4().makeRotationY(a * 1.6); f.mettre(tuyau([[0, 0.42, -0.1], [0.02, 0.1, 0.16], [0, -0.26, 0.12], [0, -0.46, -0.1]], (u) => 0.02 + 0.125 * Math.sin(Math.PI * borne(u * 0.94 + 0.05, 0, 1)), 7, 16), i === 1 ? '#ffe03a' : '#ffd21c', { mere: m, x: a * 0.45, vernis: 0.5 }); f.mettre(b, '#6b4a1c', { mere: m, x: a * 0.45, y: -0.46, z: -0.1, e: 0.035 }); }); f.mettre(forme('tube'), '#7a5a22', { y: 0.46, z: -0.12, e: [0.07, 0.14, 0.07] }); }
  else if (k === 'n') { const g = new T.SphereGeometry(1, 26, 18), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const r = 1 + (alea1(i) - 0.5) * 0.07; P.setXYZ(i, P.getX(i) * r, P.getY(i) * r, P.getZ(i) * r); } g.computeVertexNormals(); f.mettre(g, '#8a5630', { e: [0.4, 0.44, 0.4], haut: '#b67a45' }); [[-0.12, 0.1], [0.12, 0.1], [0, -0.08]].forEach((q) => f.mettre(b, '#2c1608', { x: q[0], y: q[1], z: 0.375, e: [0.055, 0.06, 0.04] })); for (let i = 0; i < 7; i++) f.mettre(forme('cone'), '#d9a566', { y: 0.46, x: Math.cos(i) * 0.06, z: Math.sin(i) * 0.06, rz: Math.cos(i * 2) * 0.6, rx: Math.sin(i * 2) * 0.6, e: [0.035, 0.2, 0.035] }); }
  else if (k === 'c') {
    f.mettre(B, '#ff5136', { e: [0.4, 0.24, 0.3], haut: '#ff8a5c', vernis: 0.8 }); f.mettre(B, '#ffd9b8', { y: -0.09, e: [0.34, 0.14, 0.25] });
    [1, -1].forEach((c) => { f.mettre(tuyau([[c * 0.33, 0, 0.12], [c * 0.52, 0.06, 0.26], [c * 0.5, 0.14, 0.4]], 0.05, 6, 6), '#ff5136'); f.mettre(B, '#ff6a45', { x: c * 0.5, y: 0.2, z: 0.44, e: [0.14, 0.17, 0.09], vernis: 0.8 }); f.mettre(forme('cone'), '#ff8a5c', { x: c * 0.43, y: 0.4, z: 0.44, rz: c * 0.35, e: [0.05, 0.2, 0.05] }); f.mettre(forme('cone'), '#ff8a5c', { x: c * 0.58, y: 0.38, z: 0.44, rz: c * -0.35, e: [0.06, 0.2, 0.05] });
      f.mettre(forme('tube'), '#ff5136', { x: c * 0.12, y: 0.26, z: 0.18, e: [0.025, 0.18, 0.025] }); f.mettre(b, '#fff', { x: c * 0.12, y: 0.38, z: 0.19, e: 0.085, vernis: 1 }); f.mettre(b, FROID, { x: c * 0.12, y: 0.385, z: 0.255, e: [0.042, 0.05, 0.03] });
      for (let i = 0; i < 3; i++) f.mettre(tuyau([[c * 0.3, 0, -0.1 - i * 0.09 + 0.1], [c * 0.5, 0.06, -0.08 - i * 0.12 + 0.1], [c * 0.58, -0.2, -0.08 - i * 0.14 + 0.1]], 0.03, 5, 6), '#e8402a'); });
  } else if (k === 'p') { f.mettre(tuyau([[0.02, 0.34, 0], [0.1, 0.12, 0], [0.05, -0.16, 0], [-0.14, -0.46, 0]], (u) => 0.19 * (1 - u * u * 0.96) * doux3(u * 8 + 0.5), 14, 18), '#ff2d1f', { haut: '#ff5a2a', vernis: 1 }); f.mettre(B, '#3fae3f', { x: 0.02, y: 0.36, e: [0.17, 0.07, 0.17] }); f.mettre(tuyau([[0.02, 0.38, 0], [0.0, 0.5, 0], [-0.1, 0.58, 0]], 0.035, 6, 6), '#2f8f35'); }
  else if (k === 'o') { f.mettre(b, '#e9fbff', { x: 0.12, y: 0.16, z: 0.28, e: [0.1, 0.06, 0.03], rz: -0.6, lueur: 0.9 }); f.mettre(new T.TorusGeometry(0.36, 0.045, 8, 36), '#6fe6ff', { lueur: 0.7, vernis: 1 }); f.mettre(new T.TorusGeometry(0.36, 0.045, 8, 36), '#c58bff', { ry: 1.57, lueur: 0.6, vernis: 1 }); f.mettre(new T.TorusGeometry(0.36, 0.045, 8, 36), '#8effd0', { rx: 1.57, lueur: 0.6, vernis: 1 }); f.mettre(B, '#bdf5ff', { e: 0.17, lueur: 0.4, vernis: 1 }); }
  else if (k === 'e') { f.mettre(B, '#8a4be0', { y: 0.16, e: [0.3, 0.34, 0.28], haut: '#b67cff', vernis: 0.8 }); [1, -1].forEach((c) => { f.mettre(b, '#fff', { x: c * 0.11, y: 0.14, z: 0.245, e: [0.085, 0.1, 0.05], vernis: 1 }); f.mettre(b, FROID, { x: c * 0.1, y: 0.13, z: 0.288, e: [0.04, 0.055, 0.02] }); }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.4, x = Math.cos(a), z = Math.sin(a); f.mettre(tuyau([[x * 0.14, -0.02, z * 0.14], [x * 0.28, -0.24, z * 0.28], [x * 0.42, -0.3, z * 0.42], [x * 0.5, -0.18, z * 0.5]], (u) => 0.075 * (1 - u * 0.7), 6, 9), i % 2 ? '#7a3bd0' : '#8a4be0', { vernis: 0.6 }); } }
  else if (k === 'h') { f.mettre(tuyau([[0, 0.38, 0], [0, 0, 0], [0.02, -0.28, 0], [0.18, -0.4, 0], [0.34, -0.26, 0], [0.34, -0.08, 0]], (u) => 0.055 * (u > 0.9 ? 1 - (u - 0.9) * 8 : 1), 8, 24), '#d6e4f2', { vernis: 1 }); f.mettre(forme('cone'), '#d6e4f2', { x: 0.27, y: -0.12, rz: 0.9, e: [0.05, 0.16, 0.05], vernis: 1 }); f.mettre(new T.TorusGeometry(0.09, 0.03, 8, 20), '#ffcf3a', { y: 0.46, vernis: 1 }); f.mettre(tuyau([[0, 0.54, 0], [-0.16, 0.6, 0.05], [-0.26, 0.46, 0], [-0.14, 0.36, -0.05]], 0.028, 6, 12), '#e2a45a'); }
  else if (k === 'g') { const g = new T.SphereGeometry(1, 40, 26); f.mettre(g, '#3fae3f', { e: [0.5, 0.46, 0.5], vernis: 0.95, peindre: (x, y, z, c) => { const an = Math.atan2(z, x) * 9 + Math.sin(y * 9 + Math.atan2(z, x) * 3) * 0.7, v = Math.sin(an); c.copy(coul(v > 0.15 ? '#1c6f2b' : '#6fd84a')).lerp(coul('#d9f07a'), doux3((Math.abs(y) - 0.8) / 0.2) * 0.6); } }); f.mettre(tuyau([[0, 0.44, 0], [0.03, 0.56, 0], [0.13, 0.62, 0.02]], 0.035, 6, 6), '#7a5a22'); f.mettre(B, '#7ddc4a', { x: 0.2, y: 0.57, z: 0.03, rz: -0.3, e: [0.14, 0.02, 0.08] }); }
  else if (k === 's') { const s = new T.Shape(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, r = 0.34 + 0.17 * Math.cos(a * 5); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const g = new T.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -0.04); f.mettre(g, '#ffc928', { lueur: 0.35, vernis: 0.9 }); [1, -1].forEach((c) => { f.mettre(b, FROID, { x: c * 0.09, y: 0.05, z: 0.13, e: [0.035, 0.075, 0.03] }); f.mettre(b, '#ff8f6b', { x: c * 0.17, y: -0.06, z: 0.12, e: [0.045, 0.03, 0.02] }); }); }
  else if (k === 'm') { f.mettre(B, '#ffffff', { e: [0.22, 0.2, 0.38], haut: '#ffffff' }); f.mettre(B, '#ffffff', { y: 0.2, z: 0.32, e: 0.16 }); f.mettre(forme('cone'), '#ffa21f', { y: 0.17, z: 0.53, rx: 1.62, e: [0.06, 0.24, 0.05], vernis: 0.6 }); [1, -1].forEach((c) => { f.mettre(b, FROID, { x: c * 0.09, y: 0.24, z: 0.44, e: 0.032 }); f.mettre(forme('boite'), FROID, { x: c * 0.08, y: 0.31, z: 0.44, rz: c * 0.5, e: [0.11, 0.025, 0.02] }); }); f.mettre(B, '#8fa4c8', { y: 0.05, z: -0.4, rx: 0.2, e: [0.13, 0.035, 0.18] }); }
  else { const g = new T.TorusGeometry(0.2, 0.075, 10, 26, 4.2); g.rotateZ(-1.05); f.mettre(g, '#ffffff', { y: 0.2, lueur: 0.5, vernis: 0.6 }); f.mettre(tuyau([[0.02, 0.0, 0], [0, -0.1, 0], [0, -0.2, 0]], 0.075, 8, 6), '#ffffff', { lueur: 0.5 }); f.mettre(b, '#ffffff', { y: -0.4, e: 0.1, lueur: 0.5 }); }
  return OBJETS[k] = f.geo();
}
function aile(c) { const f = new Forge(); f.mettre(forme('boule'), '#ffffff', { x: c * 0.38, e: [0.42, 0.035, 0.17] }); f.mettre(forme('boule'), '#8fa4c8', { x: c * 0.82, z: -0.06, ry: c * 0.35, e: [0.3, 0.03, 0.12] }); f.mettre(forme('boule'), '#31405e', { x: c * 1.08, z: -0.15, ry: c * 0.6, e: [0.13, 0.026, 0.07] }); return f.objet(); }
function mouette() { const g = new T.Group(), c = new T.Mesh(objet('m'), matiere()), a = [aile(1), aile(-1)]; c.castShadow = true; a[0].position.set(0.12, 0.06, 0); a[1].position.set(-0.12, 0.06, 0); g.add(c, a[0], a[1]); g.userData.ailes = a; return g; }
function battre(g, t, f) { const a = Math.sin(t * (f || 9)) * 0.55; g.userData.ailes[0].rotation.z = a; g.userData.ailes[1].rotation.z = -a; }
// Un palmier : tronc courbé à anneaux, palmes en gouttière qui retombent, noix de coco.
function palmier(f, x, y, z, e, n, loin) {
  const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), alea1(n) * 6.28), new T.Vector3(e, e, e)), h = 4 + alea1(n + 3) * 1.6, pen = 0.5 + alea1(n + 7) * 0.9;
  if (!FORMES.tronc) { FORMES.tronc = 1; }
  const tr = tuyau([[0, -0.4, 0], [pen * 0.2, h * 0.35, 0], [pen * 0.6, h * 0.7, 0], [pen, h, 0]], (u) => (0.2 - u * 0.085) * (1 + 0.1 * (((u * 8.5) % 1) - 0.5)), loin ? 5 : 7, loin ? 7 : 15); f.mettre(tr, '#8b5e3c', { mere: m, haut: '#c08d5c', vent: 0.05 });
  const np = loin ? 7 : 9; for (let i = 0; i < np; i++) { const a = i / np * 6.283 + alea1(n + i) * 0.4; f.mettre(palme(), i % 2 ? '#2fae57' : '#23994c', { mere: m, x: pen, y: h, z: 0, ry: a, rz: 0.12 + alea1(n * 3 + i) * 0.3, e: 0.9 + alea1(n + i * 2) * 0.25, haut: '#7fe06a', vent: 0.13, ventBas: 1 }); }
  if (!loin) for (let i = 0; i < 3; i++) f.mettre(forme('grain'), '#7a4a26', { mere: m, x: pen + Math.cos(i * 2.1) * 0.17, y: h - 0.14, z: Math.sin(i * 2.1) * 0.17, e: 0.14 });
}
function palme() {
  if (FORMES.palme) return FORMES.palme; const n = 9, p = [], id = [];
  for (let i = 0; i <= n; i++) { const u = i / n, x = u * 2.5, y = 0.55 * u - 1.55 * u * u, l = 0.42 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) * (i % 2 ? 1 : 0.72); p.push(x, y - l * 0.45, -l, x, y, 0, x, y - l * 0.45, l); if (i < n) { const a = i * 3; [[0, 1, 3], [1, 4, 3], [1, 2, 4], [2, 5, 4]].forEach((q) => { id.push(a + q[0], a + q[2], a + q[1], a + q[0], a + q[1], a + q[2]); }); } }
  // Deux faces : on double les sommets pour garder des normales franches de chaque côté.
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id.filter((_, i) => i % 6 < 3)); const h = g.clone(); h.setIndex(id.filter((_, i) => i % 6 >= 3)); g.computeVertexNormals(); h.computeVertexNormals();
  const f = new Forge(); f.mettre(g, '#fff').mettre(h, '#fff'); return FORMES.palme = f.geo();
}
// Peau de banane posée au sol : trois pans ouverts autour d'un trognon.
function peau() { if (FORMES.peau) return FORMES.peau; const f = new Forge(); for (let i = 0; i < 4; i++) { const m = new T.Matrix4().makeRotationY(i * 1.571); f.mettre(tuyau([[0, 0.3, 0], [0.1, 0.24, 0], [0.26, 0.09, 0], [0.44, 0.05, 0]], (u) => 0.085 * (1 - u * 0.65), 7, 9), i % 2 ? '#ffd21c' : '#ffe85a', { mere: m, vernis: 0.5 }); } f.mettre(forme('tube'), '#7a5a22', { y: 0.37, e: [0.035, 0.12, 0.035] }); return FORMES.peau = f.geo(); }
function ballon(m) {
  const f = new Forge();
  if (m === 1) f.mettre(new T.SphereGeometry(1, 36, 22), '#ffffff', { vernis: 0.9, e: 0.95, peindre: (x, y, z, c) => c.copy(coul(['#ff3d6e', '#ffffff', '#12a5e8', '#ffffff', '#ffd23a', '#ffffff'][Math.floor((Math.atan2(z, x) + 3.1416) / 1.0473) % 6])).lerp(coul('#ffffff'), Math.abs(y) > 0.93 ? 1 : 0) });
  else if (m === 2) f.mettre(forme('rocher'), '#a85a52', { e: 1, haut: '#f0a070' });
  else { f.mettre(new T.TorusGeometry(0.72, 0.28, 14, 40), '#ff3d6e', { vernis: 0.8, lueur: 0.35, peindre: (x, y, z, c) => { if (Math.floor((Math.atan2(y, x) + 3.1416) / 0.7854) % 2) c.copy(coul('#ffffff')); } }); f.mettre(new T.TorusGeometry(0.99, 0.03, 6, 40), '#ffe23a', { lueur: 1.2 }); }
  return f.geo();
}
function futaille() { const f = new Forge(), pr = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pr.push(new T.Vector2(0.55 + 0.14 * Math.sin(u * Math.PI), u * 1.7 - 0.85)); } f.mettre(new T.LatheGeometry(pr, 22), '#a8622c', { vernis: 0.3, peindre: (x, y, z, c) => c.multiplyScalar(Math.floor((Math.atan2(z, x) + 3.15) * 3.5) % 2 ? 1.12 : 0.9) }); [-0.55, 0.55].forEach((y) => f.mettre(new T.TorusGeometry(0.645, 0.05, 6, 26), '#19e3ff', { y, rx: Math.PI / 2, lueur: 1.1 })); [-0.85, 0.85].forEach((y) => f.mettre(forme('rond'), '#7a431c', { y, e: [0.54, 0.05, 0.54] })); const g = f.geo(); g.rotateZ(Math.PI / 2); return g; }

// ---------- Les trois lieux ----------
const LIEUX = [
  { haut: '#1f86f0', bas: '#c8f2ff', soleil: '#fff0cf', force: 3.1, amb: 0.95, dir: [0.55, 1, 0.35], astre: '#fff7d8', brume: '#bfeaff', loin: 122, eau: '#0b86dc', peu: '#46eadb', ecume: '#ffffff', reflet: '#d8f6ff', bord: ['#ff4f6d', '#ffffff'], sol: '#ffdb98', nom: 'sable' },
  { haut: '#4b2a8c', bas: '#ffb066', soleil: '#ffc98a', force: 2.7, amb: 0.85, dir: [-0.7, 0.62, 0.5], astre: '#ffe2a0', brume: '#e58a72', loin: 108, eau: '#1c4f96', peu: '#3fc3c9', ecume: '#ffe9d6', reflet: '#ffae7a', bord: ['#2fe0d0', '#5b3fa8'], sol: '#f3c08a', nom: 'terre' },
  { haut: '#070a2c', bas: '#5a2a9c', soleil: '#a9b8ff', force: 1.7, amb: 0.8, dir: [0.5, 0.9, -0.3], astre: '#fdf3ff', brume: '#2c1a66', loin: 150, eau: '#0a1a52', peu: '#1c4ea8', ecume: '#9fb8ff', reflet: '#8a4be0', bord: ['#ff2bd6', '#19e3ff'], sol: '#c98a56', nom: 'bois' },
];
const EAU_Y = -0.32, TRON = 24;
function ciel(L) {
  const g = new T.SphereGeometry(260, 32, 18), m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { haut: { value: coul(L.haut) }, bas: { value: coul(L.bas) }, astre: { value: coul(L.astre) }, dir: { value: new T.Vector3(L.dir[0], L.dir[1] * (L === LIEUX[1] ? 0.35 : 0.75), L.dir[2] === 0.35 ? 1.2 : 1).normalize() }, nuit: { value: L === LIEUX[2] ? 1 : 0 }, horl: HORL },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; uniform vec3 haut, bas, astre, dir; uniform float horl; uniform float nuit; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float no(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); } float fb(vec2 x){ return no(x) * 0.5 + no(x * 2.1 + 3.1) * 0.27 + no(x * 4.3 + 7.7) * 0.15 + no(x * 8.9) * 0.08; } void main(){ vec3 n = normalize(d); float y = clamp(n.y, 0.0, 1.0); vec3 c = mix(bas, haut, pow(y, 0.55)); float a = max(0.0, dot(n, dir)); c += astre * (smoothstep(0.9965, 0.9975, a) * 0.95 + pow(a, 60.0) * 0.35 + pow(a, 8.0) * 0.16 * (1.0 - nuit * 0.5)); if (nuit > 0.5 && n.y > 0.02) { vec2 p = n.xz / (n.y + 0.35) * 42.0; vec2 q = floor(p); float s = h2(q); vec2 f = fract(p) - 0.5; c += vec3(0.9, 0.92, 1.0) * step(0.93, s) * smoothstep(0.16, 0.0, length(f + (s - 0.965) * 6.0)) * smoothstep(0.02, 0.25, n.y); } if (nuit < 0.5 && n.y > 0.0) { vec2 p = n.xz / (n.y + 0.22) * vec2(1.5, 1.5) + horl * 0.012; float f = fb(p), v = fb(p + dir.xz * 0.22); float k = smoothstep(0.5, 0.68, f) * smoothstep(0.03, 0.2, n.y); vec3 clair = mix(vec3(1.0), astre, 0.45), ombre = mix(bas, haut, 0.25); c = mix(c, mix(ombre, clair, clamp(0.55 + (f - v) * 4.0, 0.0, 1.0)), k * 0.85); } if (nuit > 0.5) { float an = atan(n.z, n.x) / 6.2832; for (int q = 0; q < 2; q++) { float nb = q == 0 ? 150.0 : 90.0, u = an * nb, i = floor(u), h = (0.02 + 0.1 * pow(h2(vec2(i, float(q) + 3.0)), 2.0)) * (0.35 + 0.9 * no(vec2(an * 14.0, 2.0))) * (q == 0 ? 0.85 : 0.6); if (n.y < h && n.y > -0.02) { vec2 w = vec2(fract(u) * 5.0, n.y * 330.0); c = mix(vec3(0.05, 0.03, 0.16), vec3(0.16, 0.08, 0.34), q == 0 ? 0.8 : 0.3); vec2 g = fract(w); if (h2(floor(w) + i * 7.0) > 0.62 && g.x > 0.25 && g.x < 0.8 && g.y > 0.3 && g.y < 0.8 && n.y > 0.003) c = mix(vec3(1.0, 0.78, 0.45), h2(vec2(i, 9.0)) > 0.5 ? vec3(1.0, 0.2, 0.8) : vec3(0.2, 0.85, 1.0), step(0.75, h2(floor(w) + 2.0))) * 0.85; if (n.y > h - 0.0025) c = h2(vec2(i, 4.0)) > 0.5 ? vec3(1.0, 0.2, 0.8) : vec3(0.15, 0.85, 1.0); } } } gl_FragColor = vec4(c, 1.0); \n#include <colorspace_fragment>\n }' });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
// L'eau : deux houles, un dégradé selon la profondeur, une écume qui respire au bord, des éclats de soleil.
function eau(L, xs, prof) {
  const nx = Math.ceil((xs[1] - xs[0]) / 3), nz = Math.ceil((xs[3] - xs[2]) / 3), g = new T.PlaneGeometry(xs[1] - xs[0], xs[3] - xs[2], nx, nz); g.rotateX(-Math.PI / 2); g.translate((xs[0] + xs[1]) / 2, EAU_Y, (xs[2] + xs[3]) / 2);
  const P = g.attributes.position, d = new Float32Array(P.count); for (let i = 0; i < P.count; i++) d[i] = prof(P.getX(i), P.getZ(i)); g.setAttribute('prof', new T.BufferAttribute(d, 1));
  const m = new T.ShaderMaterial({ transparent: true, uniforms: { horl: HORL, eau: { value: coul(L.eau) }, peu: { value: coul(L.peu) }, ecume: { value: coul(L.ecume) }, reflet: { value: coul(L.reflet) }, brume: { value: coul(L.brume) }, loin: { value: L.loin }, dir: { value: new T.Vector3(L.dir[0], L.dir[1], L.dir[2]).normalize() }, astre: { value: coul(L.astre) } },
    vertexShader: 'attribute float prof; varying float p; varying vec3 w; varying float dist; uniform float horl; void main(){ p = prof; vec3 q = position; q.y += (sin(q.x * 0.35 + horl * 1.1) + sin(q.z * 0.28 - horl * 0.9)) * 0.07; w = q; vec4 v = modelViewMatrix * vec4(q, 1.0); dist = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float p; varying vec3 w; varying float dist; uniform float horl, loin; uniform vec3 eau, peu, ecume, reflet, brume, dir, astre;\nfloat h2(vec2 x){ return fract(sin(dot(x, vec2(127.1, 311.7))) * 43758.5453); } float no(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\nvoid main(){ vec2 a = w.xz; float t = horl; float n1 = no(a * 0.9 + vec2(t * 0.5, t * 0.3)), n2 = no(a * 2.1 - vec2(t * 0.6, -t * 0.4)); vec3 n = normalize(vec3((n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.35, 1.0, (no(a * 0.9 + 7.0 + vec2(-t * 0.4, t * 0.5)) - 0.5) * 0.55 + (n1 - n2) * 0.2)); vec3 vue = normalize(cameraPosition - w); float fr = pow(1.0 - max(0.0, dot(n, vue)), 3.0); float s = smoothstep(0.0, 2.6, p); vec3 c = mix(peu, eau, s); c = mix(c, reflet, fr * 0.55); float ca = 1.0 - abs(n1 + n2 - 1.0) * 5.0; c += peu * max(0.0, ca) * 0.16 * (1.0 - s * 0.7); vec3 r = reflect(-vue, n); c += astre * pow(max(0.0, dot(r, dir)), 90.0) * 0.9; float bord = p + (n1 - 0.5) * 0.35 + sin(t * 1.2 + a.x * 0.15 + a.y * 0.12) * 0.12; float ec = smoothstep(0.34, 0.16, bord) + smoothstep(0.07, 0.0, abs(bord - 0.62 - sin(t * 0.8) * 0.1)) * 0.6; c = mix(c, ecume, clamp(ec, 0.0, 1.0) * 0.9); float al = mix(0.72, 0.97, s); al = max(al, ec); c = mix(c, brume, smoothstep(loin * 0.35, loin, dist) * 0.9); gl_FragColor = vec4(c, clamp(al, 0.0, 1.0)); \n#include <colorspace_fragment>\n }' });
  const o = new T.Mesh(g, m); o.renderOrder = 2; return o;
}
function texture(nom) {
  const im = K.calque('tx' + nom, 512, 512, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 512); const R = (n) => alea1(n) * 512;
    if (nom === 'sable') { for (let i = 0; i < 26; i++) { c.strokeStyle = i % 2 ? 'rgba(196,140,70,.20)' : 'rgba(255,255,255,.5)'; c.lineWidth = 7; c.beginPath(); for (let x = -10; x <= 522; x += 16) { const y = i * 19.7 + Math.sin(x / 512 * 6.2832 * 2 + i * 0.9) * 7 + Math.sin(x / 512 * 6.2832 * 5 + i) * 3; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? 'rgba(170,110,50,.28)' : 'rgba(255,255,255,.8)'; c.fillRect(R(i), R(i + 0.5), 3, 3); } }
    else if (nom === 'terre') { for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? 'rgba(120,50,30,.13)' : 'rgba(255,240,210,.22)'; c.beginPath(); c.ellipse(R(i), R(i + 0.3), 20 + alea1(i * 3) * 50, 10 + alea1(i * 5) * 24, alea1(i) * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(100,40,30,.28)'; c.lineWidth = 3; for (let i = 0; i < 26; i++) { let x = R(i * 7), y = R(i * 9); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (alea1(i * 11 + k) - 0.5) * 70; y += (alea1(i * 13 + k) - 0.5) * 70; c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 260; i++) { c.fillStyle = i % 3 ? 'rgba(110,50,40,.35)' : 'rgba(255,235,200,.6)'; c.beginPath(); c.arc(R(i + 40), R(i + 90), 2 + alea1(i) * 4, 0, 7); c.fill(); } }
    else { for (let i = 0; i < 8; i++) { const y = i * 64; c.fillStyle = ['#ffffff', '#ead7c4', '#f6e6d6', '#dcc3ab'][i * 3 % 4]; c.fillRect(0, y, 512, 64); c.strokeStyle = 'rgba(90,40,20,.22)'; c.lineWidth = 2; for (let k = 0; k < 6; k++) { c.beginPath(); for (let x = 0; x <= 512; x += 32) { const yy = y + 8 + k * 9 + Math.sin(x / 512 * 6.2832 + i * 2 + k) * 3; if (x) c.lineTo(x, yy); else c.moveTo(x, yy); } c.stroke(); } c.fillStyle = 'rgba(40,14,10,.85)'; c.fillRect(0, y, 512, 5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, y + 5, 512, 3); const xj = (i * 197) % 512; c.fillStyle = 'rgba(40,14,10,.7)'; c.fillRect(xj, y, 5, 64); [12, 50].forEach((q) => { c.fillStyle = 'rgba(50,30,30,.8)'; c.beginPath(); c.arc(xj + 18, y + q, 4, 0, 7); c.fill(); c.beginPath(); c.arc((xj + 500) % 512, y + q, 4, 0, 7); c.fill(); }); } }
  }), t = new T.CanvasTexture(im); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Un ruban posé le long de la piste, de y0 à y1, avec sa texture.
function ruban(C, a, b, ys, h, col, peindre) {
  const p = [], u = [], c = [], x = [], id = [], n = ys.length, q = {}, co = new T.Color();
  for (let s = a; s <= b; s++) ys.forEach((y, k) => { lieuDe(C, s, y, (typeof h === 'function' ? h(s, y) : h) + surRampe(C, Math.min(s, b)) * 0, q); p.push(q.x, q.y, q.z); u.push(s / 4, y / 4); co.copy(coul(col)); let l = 0; if (peindre) l = peindre(s, y, co) || 0; c.push(co.r, co.g, co.b); x.push(l, 0, 0); if (s < b && k < n - 1) { const i = (s - a) * n + k; id.push(i, i + 1, i + n, i + 1, i + n + 1, i + n); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(x, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}
// Distance d'un point à la piste, avec la hauteur et le s du mètre le plus proche.
function proximite(C, x, z, r) { let d = 1e9, b = 0; const p = C.piste; for (let i = 0; i < p.length; i += 2) { const q = (p[i].x - x) * (p[i].x - x) + (p[i].z - z) * (p[i].z - z); if (q < d) { d = q; b = i; } } r.d = Math.sqrt(d); r.s = b; r.h = p[b].h; const a = p[b]; r.c = (x - a.x) * -Math.cos(a.t) + (z - a.z) * Math.sin(a.t) > 0 ? 1 : -1; return r; }
function relief(C, m, x, z, r) {
  proximite(C, x, z, r); const d = r.d, H = r.h, n = bruit(x * 0.045 + 3, z * 0.045 + 8), n2 = bruit(x * 0.17, z * 0.17), fin = doux3((r.s - C.long + 9) / 14);
  if (m === 1) { const k = doux3((d - 5) / 15), ile = -2.6 + 9.5 * doux3((n - 0.36) / 0.42), du = H - 0.16 + doux3((d - 4.8) / 3) * (n2 - 0.32) * 1.5; return mel(mel(du, ile + (n2 - 0.5) * 1.2, k), -2.2, fin * (1 - 0.55 * doux3((d - 9) / 16))); }
  if (m === 2) { const vue = doux3((bruit(x * 0.03 + 40, z * 0.03 + 11) - 0.5) / 0.16), mur = (doux3((d - 5.4) / 3) * 0.34 + doux3((d - 9) / 3.4) * 0.3 + doux3((d - 14) / 5) * 0.36) * (3.4 + n * 11) + doux3((d - 5) / 2) * (n2 - 0.35) * 2, mer = mel(H - 0.16, -2.6, doux3((d - 5) / 8)); return mel(mel(H - 0.16 + mur, mer, vue), mel(-2.2, 7 * n, doux3((d - 13) / 10)), fin); }
  return -3;
}
// Terrain et mer d'un lieu, en carrés de 40 m pour ne dessiner que ce qui se voit.
function terrain(o, s, C, m, L) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; C.piste.forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
  const M = 34, r = {}, pas = m === 2 ? 1.7 : 2, sec = new T.Color(L.sol), mouille = new T.Color(m === 1 ? '#c99a5c' : '#8a5a5a'), herbe = new T.Color('#6fcf5a'), herbe2 = new T.Color('#3fa757'), roc = ['#c96a4a', '#a84c4a', '#7d3c5c', '#d98a5a'].map((c) => new T.Color(c)), c = new T.Color();
  if (m < 3) for (let X = x0 - M; X < x1 + M; X += 40) for (let Z = z0 - 22; Z < z1 + M; Z += 40) {
    const n = Math.round(40 / pas), p = [], co = [], au = [], id = []; let haut = -9;
    for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) {
      const x = X + i * 40 / n + (m === 2 ? (alea2(X + i, Z + k) - 0.5) * 0.6 * (i % n && k % n ? 1 : 0) : 0), z = Z + k * 40 / n, y = relief(C, m, x, z, r); haut = Math.max(haut, y); p.push(x, y, z);
      if (m === 1) { c.copy(sec); const v = bruit(x * 0.3, z * 0.3), h = y - EAU_Y; if (h < 0.7) c.lerp(mouille, 1 - borne(h / 0.7, 0, 1)); else if (r.d > 7.5) { const g = doux3((h - 1.5) / 1.3) * doux3((r.d - 7.5) / 3) * doux3((v + bruit(x * 0.08, z * 0.08) - 0.62) / 0.3); if (g > 0) c.lerp(v > 0.55 ? herbe : herbe2, g); } if (r.d < 7) c.offsetHSL(0, 0, (v - 0.5) * 0.05); }
      else { const h = y * 1.3 + bruit(x * 0.2, z * 0.2) * 1.6, b = ((Math.floor(h) % 4) + 4) % 4; c.copy(sec); c.lerp(roc[b], doux3((r.d - 5.3) / 1.6)); if (y - EAU_Y < 0.5) c.lerp(mouille, 0.6); if (y > 6.4 && r.d > 9) c.lerp(herbe2, 0.55); }
      co.push(c.r, c.g, c.b); au.push(0, 0, 0); if (i < n && k < n) { const a = i * (n + 1) + k, b = a + n + 1; id.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    if (haut < EAU_Y - 0.9) continue;
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(co, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(au, 3)); g.setIndex(id); g.computeVertexNormals(); const me = new T.Mesh(g, matiere(m === 2 ? { f: 1 } : {})); me.receiveShadow = true; me.castShadow = false; o.monde.add(me);
  }
  o.monde.add(eau(L, [x0 - 120, x1 + 120, z0 - 70, z1 + 130], (x, z) => (m === 3 || x < x0 - M || x > x1 + M || z < z0 - 22 || z > z1 + M ? 3 : EAU_Y - relief(C, m, x, z, r))));
}
function panneau(txt, o) {
  o = o || {}; const l = o.l || 512, im = K.calque('pn' + txt, l, 128, (c) => { c.fillStyle = o.fond || '#ff3d6e'; c.fillRect(0, 0, l, 128); if (o.damier) for (let i = 0; i < l / 16; i++) for (let k = 0; k < 2; k++) { c.fillStyle = (i + k) % 2 ? '#fff' : '#1a1030'; c.fillRect(i * 16, k * 11, 16, 11); c.fillRect(i * 16, 128 - 22 + k * 11, 16, 11); } c.font = '900 72px ' + (K.couleur('police') || 'sans-serif'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = o.trait || '#1a1030'; c.strokeText(txt, l / 2, 68); c.fillStyle = o.encre || '#ffffff'; c.fillText(txt, l / 2, 68); }), t = new T.CanvasTexture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(o.large || 5, (o.large || 5) * 128 / l), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }));
}
// Le circuit : ruban, bordures, tremplins, tapis, arches, obstacles, foule. Tout est rangé par tronçon de 24 m.
function circuit(o, s, C, m, L) {
  const nt = Math.ceil((C.long + 40) / TRON), F = [], q = {}, tex = texture(L.nom), mr = matiere({ t: tex, nom: L.nom }), ne = m === 3;
  for (let i = 0; i < nt; i++) F.push(new Forge());
  const F_ = (x) => F[borne(Math.floor(x / TRON), 0, nt - 1)];
  const poser = (sx, y, h) => { lieuDe(C, sx, y, h, q); return q; };
  const met = (sx, y, h, g, c, op) => { poser(sx, y, h); op = Object.assign({}, op); op.x = q.x; op.y = q.y; op.z = q.z; op.ry = (op.ry || 0) + q.t; F_(sx).mettre(g, c, op); };
  // Peinture du sol : ombre douce au bord, reflets des cristaux ou des néons, damier de départ.
  const haies = C.haies;
  for (let i = 0; i < nt; i++) {
    const a = i * TRON, b = Math.min(C.long + 39, a + TRON), ys = [-4.75, -4.2, -3, -1.5, 0, 1.5, 3, 4.2, 4.75];
    const g = ruban(C, a, b, ys, (sx) => (sx > C.long ? -Math.min(1.6, (sx - C.long) * 0.16) : 0), L.sol, (sx, y, c) => {
      const e = Math.abs(y); if (e > 4) c.multiplyScalar(0.78); if (sx > C.long - 7 && m < 3) c.lerp(coul(m === 1 ? '#c99a5c' : '#9a6a5a'), doux3((sx - C.long + 7) / 6));
      if (m === 2 && sx > 86 && sx < 170) { const v = 0.5 + 0.5 * Math.sin(sx * 0.35 + (y > 0 ? 2 : 0)); c.lerp(coul(v > 0.5 ? '#5ad8ff' : '#e07aff'), 0.2 + 0.4 * e / 4.5); return 0.16 + 0.2 * e / 4.5; }
      if (ne) { const v = Math.sin(sx * 0.16 + (y > 0 ? 1.8 : 0)); c.lerp(coul(v > 0 ? '#ff4fd8' : '#35c8ff'), 0.12 + 0.5 * Math.pow(e / 4.75, 2)); return 0.06 + 0.3 * Math.pow(e / 4.75, 2); } return 0;
    });
    const me = new T.Mesh(g, mr); me.receiveShadow = true; o.monde.add(me);
  }
  // Bordures bicolores, arrondies : on sait toujours où est le bord
  for (let sx = 0; sx < C.long + 1; sx++) [-1, 1].forEach((c) => {
    const col = L.bord[(sx >> 1) % 2]; met(sx + 0.5, c * 4.62, 0.06, forme('boite'), col, { e: [0.34, ne ? 0.2 : 0.26, 1.06], lueur: ne ? 0.9 : m === 2 ? 0.25 : 0.05, vernis: 0.5 });
    if (sx % 4 === 0 && !ne) met(sx, c * 4.95, 0.35, forme('tube'), m === 1 ? '#c58a52' : '#6b3a4c', { e: [0.09, 0.9, 0.09] });
  });
  if (!ne) [-1, 1].forEach((c) => { for (let a = 0; a < C.long; a += 4) { const A = Object.assign({}, poser(a, c * 4.95, 0.68)), M = Object.assign({}, poser(a + 2, c * 4.95, 0.5)), B = Object.assign({}, poser(a + 4, c * 4.95, 0.68)); F_(a).mettre(tuyau([[A.x, A.y, A.z], [M.x, M.y, M.z], [B.x, B.y, B.z]], 0.045, 5, 6), m === 1 ? '#fff4d8' : '#e8b07a'); } });
  // Tremplins : un coin de planches rayé, en travers de toute la piste
  C.tremplins.forEach((r) => {
    const g = new T.BufferGeometry(), v = [], h = RAMPH, A = [[r - RAMPE, 0.03], [r, h]]; const pt = (sx, y, z) => { poser(sx, y, z); return [q.x, q.y, q.z]; };
    const quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d), nb = 9;
    for (let i = 0; i < nb; i++) { const y0 = -4.4 + 8.8 * i / nb, y1 = -4.4 + 8.8 * (i + 1) / nb; const w = []; const f = new T.BufferGeometry(); const a = pt(A[0][0], y0, 0.03), b = pt(A[0][0], y1, 0.03), c = pt(r, y1, h), d = pt(r, y0, h); w.push(...a, ...c, ...b, ...a, ...d, ...c); f.setAttribute('position', new T.Float32BufferAttribute(w, 3)); f.computeVertexNormals(); if (f.attributes.normal.getY(0) < 0) { const P = f.attributes.position; for (let k = 0; k < 6; k += 3) { const x = [P.getX(k), P.getY(k), P.getZ(k)]; P.setXYZ(k, P.getX(k + 1), P.getY(k + 1), P.getZ(k + 1)); P.setXYZ(k + 1, x[0], x[1], x[2]); } f.computeVertexNormals(); } F_(r).mettre(f, i % 2 ? '#ffffff' : '#ff8a1f', { lueur: 0.22, vernis: 0.4 }); }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const y = -3.4 + i * 1.7; [-1, 1].forEach((c) => met(r - 2.2 + k * 0.75, y + c * 0.24, 0.1 + (0.6 + k * 0.75) * RAMPH / RAMPE, forme('boite'), '#7a2bff', { e: [0.62, 0.05, 0.16], ry: c * 0.62, rx: -0.29, lueur: 0.5 })); }
    met(r - 0.05, 0, h / 2, forme('boite'), '#8a4a1c', { e: [8.8, h, 0.1] }); [-1, 1].forEach((c) => { met(r - 0.2, c * 4.7, 1.1, forme('tube'), '#ffffff', { e: [0.09, 2.2, 0.09] }); met(r - 0.2, c * 4.7, 2.25, forme('bille'), '#ffd23a', { e: 0.2, lueur: 0.8 }); });
  });
  // Tapis turbo : des chevrons qui défilent
  const ch = new T.CanvasTexture(K.calque('chevron', 128, 128, (c) => { c.fillStyle = '#1b2cff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#29f3ff'; [0, 64].forEach((y) => { c.beginPath(); c.moveTo(0, y + 44); c.lineTo(64, y + 4); c.lineTo(128, y + 44); c.lineTo(128, y + 66); c.lineTo(64, y + 26); c.lineTo(0, y + 66); c.fill(); }); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 7, 128); c.fillRect(121, 0, 7, 128); }));
  ch.wrapS = ch.wrapT = T.RepeatWrapping; ch.colorSpace = T.SRGBColorSpace; o.chevron = ch; const mt = new T.MeshBasicMaterial({ map: ch });
  C.tapis.forEach((p) => { const v = [], u = [], id = []; for (let k = 0; k <= 4; k++) [-1, 1].forEach((c) => { poser(p[0] - 1.6 + k * 0.8, p[1] + c * 0.95, 0.06); v.push(q.x, q.y, q.z); u.push((c + 1) / 2, k / 2); }); for (let k = 0; k < 4; k++) { const a = k * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(id); o.monde.add(new T.Mesh(g, mt)); });
  // Arches gonflables : départ, et la mer au bout
  [[9, 'DÉPART', '#ff3d6e', '#ffd23a', 1.35], [C.long - 1, 'LA MER', '#0fb4ff', '#ffffff', 1.1]].forEach((a) => { const pts = []; for (let i = 0; i <= 12; i++) { const an = i / 12 * Math.PI; poser(a[0], -Math.cos(an) * 5.5, Math.pow(Math.sin(an), 0.7) * 4.7 * a[4] - 0.2); pts.push([q.x, q.y, q.z]); } const g = tuyau(pts, (u) => 0.5 + 0.06 * Math.sin(u * 90), 12, 70); let n = 0; F_(a[0]).mettre(g, a[2], { vernis: 0.8, lueur: ne ? 0.4 : 0.12, peindre: (x, y, z, c) => { if (Math.floor(n++ / 13 / 5) % 2) c.copy(coul(a[3])); } }); const p = panneau(a[1], { fond: a[2], damier: 1, large: 5.4 }); poser(a[0] - 0.62, 0, 4.0 * a[4]); p.position.set(q.x, q.y, q.z); p.rotation.y = q.t + Math.PI; o.monde.add(p); });
  for (let i = 0; i < 18; i++) for (let k = 0; k < 2; k++) met(2.2 + k * 0.5, -4.25 + i * 0.5, 0.02, forme('boite'), (i + k) % 2 ? '#1a1030' : '#ffffff', { e: [0.5, 0.03, 0.5] });
  return { F, F_, met, poser, q };
}

// ---------- Le décor de chaque lieu ----------
// Cherche des places libres autour de la piste : fait(x, z, y, s, côté, n) est appelée pour chacune.
// Le décor est fondu par tranches de 24 m : celles qu'on ne voit pas, et celles que la brume avale, ne coûtent rien.
function bandes(l) { const m = {}; return (z) => { const k = Math.floor(z / 24); return m[k] || (l.push(m[k] = new Forge()), m[k]); }; }
function parsemer(C, m, n, dmin, dmax, graine, garde, fait) {
  const r = {}, r2 = {}; for (let i = 0; i < n; i++) { const s = alea1(graine + i * 1.37) * (C.long + 6), c = i % 2 ? 1 : -1, d = dmin + alea1(graine + i * 2.71) * (dmax - dmin); lieuDe(C, s, c * d, 0, r); proximite(C, r.x, r.z, r2); if (r2.d < dmin - 0.6) continue; let y = m === 3 ? 0 : relief(C, m, r.x, r.z, r2); const dd = r2.d; if (m < 3) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((q) => { y = Math.min(y, relief(C, m, r.x + q[0], r.z + q[1], r2)); }); r2.d = dd; if (garde && !garde(y, r2.d)) continue; fait(r.x, r.z, y, s, c, i, r2.d); }
}
function parasol(f, x, y, z, e, c1, c2, n) {
  f.mettre(forme('tube'), '#ffffff', { x, y: y + 0.95 * e, z, e: [0.045 * e, 1.9 * e, 0.045 * e] }); f.mettre(forme('rond'), '#e8c07a', { x, y: y + 0.06, z, e: [0.36 * e, 0.16, 0.36 * e] });
  const g = FORMES.toile || (FORMES.toile = (() => { const q = new T.ConeGeometry(1, 0.5, 30, 4, false); const P = q.attributes.position; for (let i = 0; i < P.count; i++) { const u = Math.hypot(P.getX(i), P.getZ(i)), a = Math.atan2(P.getZ(i), P.getX(i)); if (P.getY(i) > -0.249) P.setY(i, 0.25 - 0.5 * u * u + (u > 0.9 ? -0.05 * Math.abs(Math.sin(a * 5)) : 0)); } q.computeVertexNormals(); return q; })());
  f.mettre(g, c1, { x, y: y + 1.75 * e, z, ry: n, e: [1.05 * e, 1.15 * e, 1.05 * e], vernis: 0.25, peindre: (a, b, c, k) => { if (Math.floor((Math.atan2(c, a) + 3.1416) / 0.6283 + 0.001) % 2) k.copy(coul(c2)); } }); f.mettre(forme('bille'), c2, { x, y: y + 2.05 * e, z, e: 0.08 * e });
}
function chateau(f, x, y, z, a) { const m = new T.Matrix4().makeRotationY(a).setPosition(x, y, z), S = '#f2c274', S2 = '#ffdf9e', t = (px, pz, r, h) => { f.mettre(forme('rond'), S, { mere: m, x: px, y: h / 2, z: pz, e: [r, h, r], haut: S2 }); for (let i = 0; i < 6; i++) f.mettre(forme('boite'), S2, { mere: m, x: px + Math.cos(i * 1.047) * r * 0.85, y: h + 0.05, z: pz + Math.sin(i * 1.047) * r * 0.85, ry: -i * 1.047, e: [0.1, 0.13, 0.12] }); }; f.mettre(forme('rond'), S, { mere: m, y: 0.08, e: [0.8, 0.2, 0.8] }); t(0, 0, 0.3, 0.95); t(0.42, 0.32, 0.19, 0.6); t(-0.45, 0.25, 0.19, 0.62); t(0.35, -0.42, 0.18, 0.55); t(-0.36, -0.42, 0.18, 0.58); f.mettre(forme('tube'), '#7a4a26', { mere: m, y: 1.25, e: [0.02, 0.6, 0.02] }); f.mettre(forme('boite'), '#ff3d6e', { mere: m, x: 0.16, y: 1.45, e: [0.32, 0.2, 0.02], vent: 0.03 }); }
// Public : crabes qui sautillent (vent > 1 : le sommet bondit sur place)
function foule(o, C, places, cols) { const l = [], F = bandes(l), B = forme('bille'), G = forme('grain'); places.forEach((p, i) => { const f = F(p.z), c = cols[i % cols.length], e = 0.8 + alea1(i) * 0.5, op = { x: p.x, z: p.z, ry: p.t, vent: 1.16, ventBas: 1 }, m = new T.Matrix4().makeRotationY(p.a).setPosition(p.x, p.y, p.z); [[0, 0.2, 0, 0.26, 0.16, 0.2, c], [0.24, 0.36, 0.08, 0.09, 0.12, 0.07, c], [-0.24, 0.36, 0.08, 0.09, 0.12, 0.07, c], [0.08, 0.38, 0.1, 0.055, 0.055, 0.055, '#ffffff'], [-0.08, 0.38, 0.1, 0.055, 0.055, 0.055, '#ffffff'], [0.08, 0.385, 0.145, 0.028, 0.03, 0.02, FROID], [-0.08, 0.385, 0.145, 0.028, 0.03, 0.02, FROID]].forEach((q, k) => f.mettre(k ? G : B, q[6], { mere: m, x: q[0] * e, y: q[1] * e, z: q[2] * e, e: [q[3] * e, q[4] * e, q[5] * e], vent: op.vent, ventBas: 1, vernis: 0.4 })); }); l.forEach((f) => { const g = f.objet(); g.receiveShadow = false; o.monde.add(g); }); }
function gradins(C, liste) { const l = [], q = {}; liste.forEach((z) => { for (let s = z[0]; s < z[1]; s += 0.85) { lieuDe(C, s, z[2] * (5.6 + alea1(s) * 0.7), 0, q); l.push({ x: q.x, y: q.y + (z[3] || 0), z: q.z, a: q.t + (z[2] > 0 ? 1.57 : -1.57) }); } }); return l; }
function fanions(f, C, s0, s1, y, cols) { const a = {}, b = {}; for (let s = s0; s < s1; s += 8) { lieuDe(C, s, y, 3.3, a); lieuDe(C, s + 8, y, 3.3, b); f(s).mettre(forme('tube'), '#ffffff', { x: a.x, y: a.y - 1.7, z: a.z, e: [0.06, 3.5, 0.06] }); for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12, w = Math.sin(u * Math.PI) * 0.6; f(s).mettre(forme('cone'), cols[i % cols.length], { x: mel(a.x, b.x, u), y: mel(a.y, b.y, u) - w - 0.16, z: mel(a.z, b.z, u), rx: Math.PI, ry: Math.atan2(b.x - a.x, b.z - a.z), e: [0.03, 0.34, 0.17], vent: 0.05, lueur: 0.12 }); } } }
function plage(o, s, C, m, L, J) {
  const loinF = [], F = bandes(loinF);
  parsemer(C, m, 150, 6.6, 26, 5, (y) => y > 0.35, (x, z, y, sx, c, i, d) => { if (i % 5 < 3) palmier(F(z), x, y - 0.1, z, 0.95 + alea1(i) * 0.5, i, d > 13); else if (i % 5 === 3) { const h = coul('#48b85a'); for (let k = 0; k < 7; k++) F(z).mettre(palme(), '#2f9e4c', { x, y, z, ry: k * 0.9, rz: 0.75, e: 0.4 + alea1(i + k) * 0.25, haut: '#a4e86a', vent: 0.05, ventBas: 1 }); for (let k = 0; k < 3; k++) F(z).mettre(forme('bille'), ['#ff5fa8', '#ffd23a', '#ffffff'][i % 3], { x: x + Math.cos(k * 2) * 0.4, y: y + 0.55, z: z + Math.sin(k * 2) * 0.4, e: 0.13 }); } else F(z).mettre(forme('rocher'), '#c9b08a', { x, y, z, ry: i, e: [0.9, 0.6, 0.8], haut: '#f4e2bd' }); });
  parsemer(C, m, 46, 6.2, 11, 77, (y) => y > -0.1 && y < 3.4, (x, z, y, sx, c, i) => { const k = i % 4; if (k < 2) parasol(F(z), x, y, z, 1.15, ['#ff4f6d', '#12b5e8', '#ffb01f', '#8a5bff'][i % 4], '#ffffff', i); F(z).mettre(forme('boite'), ['#ff6fa8', '#37c6ff', '#ffd23a', '#7be08a'][(i >> 1) % 4], { x: x + 0.9, y: y + 0.12, z: z + 0.3, ry: i, e: [0.8, 0.05, 1.7] }); if (k === 3) { F(z).mettre(forme('boule'), ['#ff3d6e', '#12b5e8', '#ffd23a'][i % 3], { x, y: y + 0.36, z, e: [0.34, 0.95, 0.07], rx: -0.12, ry: i, vernis: 1 }); } });
  // Le Bar du Club, au bord du premier virage, et des cabanes sur pilotis
  const q = {}; [[27, -9.5, 0.4], [97, 10, 2.8], [178, -9.5, 0.2]].forEach((b, n) => { lieuDe(C, b[0], b[1], 0, q); const f = new Forge(), W = '#b9793f', W2 = '#e0a866'; for (let i = 0; i < 9; i++) f.mettre(forme('boite'), i % 2 ? W : W2, { x: -2 + i * 0.5, y: 0.75, z: 0, e: [0.46, 1.5, 0.3] }); f.mettre(forme('boite'), '#ffe9c2', { y: 1.55, z: 0.1, e: [4.9, 0.14, 0.9], vernis: 0.4 }); [[-2.2, 0], [2.2, 0], [-2.2, -2.4], [2.2, -2.4]].forEach((p) => f.mettre(forme('tube'), '#8a5a30', { x: p[0], y: 1.6, z: p[1], e: [0.11, 3.4, 0.11] })); for (let r = 0; r < 4; r++) f.mettre(forme('cone'), r % 2 ? '#e9c46f' : '#d8ab52', { y: 3.3 + r * 0.42, z: -1.2, ry: 0.785, e: [3.7 - r * 0.85, 0.9, 3.7 - r * 0.85], peindre: (x, y, z, c) => c.multiplyScalar(0.86 + 0.28 * alea2(x * 9, z * 9)) }); ['#ff3d6e', '#29d3ff', '#ffd23a', '#8dff6a'].forEach((c, i) => { f.mettre(forme('rond'), c, { x: -1.5 + i, y: 1.82, z: 0.15, e: [0.1, 0.36, 0.1], vernis: 1, lueur: 0.35 }); f.mettre(forme('tube'), '#ffffff', { x: -1.45 + i, y: 2.05, z: 0.15, rz: 0.4, e: [0.015, 0.3, 0.015] }); }); const g = f.objet(); g.position.set(q.x, q.y - 0.1, q.z); g.rotation.y = q.t + (b[1] > 0 ? 1.57 : -1.57); const p = panneau(['BAR DU CLUB', 'GLACES', 'SURF'][n], { fond: ['#ff3d6e', '#12b5e8', '#ff8a1f'][n], large: 3.6 }); p.position.set(0, 2.6, 0.75); g.add(p); o.monde.add(g); });
  // Voiliers et îlots au large
  o.bateaux = []; const e = C.piste[C.long]; [[-34, 6, '#ff4f6d'], [22, 30, '#ffb01f'], [38, -14, '#ffffff'], [-26, 44, '#12b5e8'], [48, 30, '#8a5bff']].forEach((b, i) => { const f = new Forge(); f.mettre(forme('boule'), '#ffffff', { y: 0.2, e: [0.9, 0.7, 2.6], vernis: 0.8 }); f.mettre(forme('boite'), '#c98a4a', { y: 0.78, e: [1.2, 0.1, 3.2] }); f.mettre(forme('tube'), '#8a5a30', { y: 3, e: [0.06, 4.8, 0.06] }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0.9, 0.1, 0, 5.2, 0.1, 0.3, 0.9, 2.6, 0, 5.2, 0.1, 0, 0.9, 0.1, 0.3, 0.9, 2.6, 0, 0.9, -0.1, 0, 4.7, -0.1, 0.25, 0.9, -1.9, 0, 4.7, -0.1, 0, 0.9, -0.1, 0.25, 0.9, -1.9], 3)); g.computeVertexNormals(); f.mettre(g, b[2], { lueur: 0.2 }); const v = f.objet(); lieuDe(C, C.long, 0, 0, q); v.position.set(q.x + b[0], EAU_Y - 0.1, q.z + 22 + b[1]); v.rotation.y = i * 1.3; o.monde.add(v); o.bateaux.push(v); });
  fanions(J.F_, C, 4, 28, -5.6, ['#ff3d6e', '#ffd23a', '#12b5e8', '#8dff6a']); fanions(J.F_, C, 196, 220, 5.6, ['#ff3d6e', '#ffd23a', '#12b5e8', '#8dff6a']);
  foule(o, C, gradins(C, [[4, 20, 1], [44, 54, -1], [118, 130, 1], [206, 226, -1], [222, 238, 1]]), ['#ff5136', '#ff8a1f', '#ff4f9a', '#4fc3ff']);
  C.obst.forEach((p, i) => { J.poser(p[0], p[1], 0); const f = J.F_(p[0]); if (i % 3 === 1) chateau(f, J.q.x, J.q.y, J.q.z, i); else parasol(f, J.q.x, J.q.y, J.q.z, 1.05, ['#ff3d6e', '#12a5e8', '#ff8a1f'][i % 3], '#ffffff', i); anneauSol(f, J.q, p[2] + 0.12, '#e0503a'); });
  loinF.forEach((f) => { if (f.v) o.monde.add(f.objet()); });
}
// Cercle peint au sol autour de ce qui arrête une tortue
function anneauSol(f, q, r, col) { const g = new T.RingGeometry(r - 0.09, r, 28); g.rotateX(-Math.PI / 2); f.mettre(g, col, { x: q.x, y: q.y + 0.035, z: q.z, lueur: 0.35 }); }
function cristaux(f, x, y, z, e, c, n) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + n, k = i ? 0.5 + alea1(n + i) * 0.35 : 1; f.mettre(forme('cristal'), c, { x: x + (i ? Math.cos(a) * 0.34 * e : 0), y, z: z + (i ? Math.sin(a) * 0.34 * e : 0), rx: i ? Math.sin(a) * 0.5 : 0, rz: i ? -Math.cos(a) * 0.5 : 0, ry: a, e: e * k, lueur: 0.55, vernis: 1, haut: '#ffffff' }); } }
const CRIS = ['#29e6ff', '#d45bff', '#5b8cff', '#ff5bb8'];
function grotte(o, s, C, m, L, J) {
  const lf = [], F = bandes(lf);
  parsemer(C, m, 120, 5.9, 18, 21, (y) => y > -0.6, (x, z, y, sx, c, i) => { if (i % 3 === 0) cristaux(F(z), x, y - 0.1, z, 0.9 + alea1(i) * 1.5, CRIS[i % 4], i); else F(z).mettre(forme('rocher'), ['#b8604a', '#8d4658', '#d58a5c'][i % 3], { x, y, z, ry: i, e: [1 + alea1(i), 0.9 + alea1(i + 1) * 1.1, 1 + alea1(i + 2)], haut: '#e8a06a' }); });
  parsemer(C, m, 40, 7, 22, 55, (y) => y > 5, (x, z, y, sx, c, i, d) => palmier(F(z), x, y - 0.2, z, 0.9 + alea1(i) * 0.4, i + 90, d > 13));
  // La grotte : une voûte de roche au-dessus de la piste, percée de puits de lumière, tapissée de cristaux
  const q = {}, VO = [88, 166];
  for (let a = VO[0]; a < VO[1]; a += 13) { const b = Math.min(VO[1], a + 13), p = [], c = [], x = [], id = [], n = 22, co = new T.Color(); for (let sx = a; sx <= b; sx++) for (let k = 0; k <= n; k++) { const an = -0.18 + k / n * (Math.PI + 0.36), bo = 1 + (bruit(sx * 0.35 + 3, k * 0.55) - 0.35) * 0.4; lieuDe(C, sx, -Math.cos(an) * 7.2 * bo, Math.max(-0.6, Math.sin(an) * 7 * bo), q); p.push(q.x, q.y, q.z); const v = bruit(sx * 0.3 + 20, k * 0.5); co.copy(coul(v > 0.5 ? '#7a3f6a' : '#5a2f63')).lerp(coul(v > 0.5 ? '#c06aa8' : '#3f7fc0'), 0.25 + 0.3 * bruit(sx * 0.12, k * 0.2)); c.push(co.r, co.g, co.b); x.push(0.24 + 0.25 * Math.max(0, bruit(sx * 0.2 + 9, k * 0.4) - 0.5), 0, 0); if (sx < b && k < n) { const i = (sx - a) * (n + 1) + k; id.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2); } } let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(x, 3)); g.setIndex(id); g.computeVertexNormals(); const me = new T.Mesh(g, matiere({ f: 1, d: 1 })); o.monde.add(me); }
  for (let sx = VO[0] + 2; sx < VO[1] - 1; sx += 2.3) { const i = Math.round(sx * 10), an = 0.35 + alea1(i) * 2.4, f = J.F_(sx); lieuDe(C, sx, -Math.cos(an) * 6.5, Math.sin(an) * 6.3, q); const col = CRIS[i % 4]; for (let k = 0; k < 3; k++) f.mettre(forme('cristal'), col, { x: q.x + (alea1(i + k) - 0.5) * 0.8, y: q.y, z: q.z + (alea1(i + k + 5) - 0.5) * 0.8, rx: Math.PI + (alea1(i + k * 3) - 0.5) * 0.7, rz: (alea1(i + k * 7) - 0.5) * 0.8, e: 0.6 + alea1(i + k * 5) * 0.9, lueur: 0.8, vernis: 1, haut: '#ffffff' }); if (alea1(i) > 0.35) { const c = i % 2 ? 1 : -1; lieuDe(C, sx, c * 5.6, 0, q); cristaux(f, q.x, q.y - 0.1, q.z, 0.8 + alea1(i + 2), CRIS[(i + 1) % 4], i); } }
  [VO[0], VO[1]].forEach((sx, k) => { for (let i = 0; i <= 14; i++) { const an = i / 14 * Math.PI, f = J.F_(sx); lieuDe(C, sx, -Math.cos(an) * 8.1, Math.sin(an) * 7.3, q); f.mettre(forme('rocher'), i % 2 ? '#b8604a' : '#9a4e52', { x: q.x, y: q.y, z: q.z, ry: i, e: 1.35 + alea1(i + k * 9) * 0.7, haut: '#f0a46c' }); } });
  // Lucioles : des points de lumière qui flottent dans la voûte
  const lu = []; for (let i = 0; i < 130; i++) { lieuDe(C, mel(VO[0], VO[1], alea1(i + 0.2)), (alea1(i * 3) - 0.5) * 9, 0.8 + alea1(i * 7) * 3.4, q); lu.push(q.x, q.y, q.z); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lu, 3)); o.monde.add(new T.Points(g, new T.PointsMaterial({ color: '#bff6ff', size: 0.16, map: rond(), transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending })));
  // La sortie : une arche de pierre devant le soleil couchant
  foule(o, C, gradins(C, [[4, 18, -1], [34, 44, 1], [168, 180, -1], [224, 240, 1]]), ['#2fe0d0', '#ff8a5c', '#d45bff', '#ffd23a']);
  fanions(J.F_, C, 3, 27, 5.6, ['#2fe0d0', '#ff8a5c', '#d45bff', '#ffd23a']);
  C.obst.forEach((p, i) => { J.poser(p[0], p[1], 0); const f = J.F_(p[0]), z = J.q; if (i % 2) { f.mettre(forme('rocher'), '#7a4a66', { x: z.x, y: z.y + 0.25, z: z.z, ry: i, e: [0.72, 0.55, 0.72], haut: '#b0708a' }); cristaux(f, z.x, z.y + 0.45, z.z, 0.95, CRIS[i % 4], i); } else { f.mettre(forme('rocher'), '#9a5a58', { x: z.x, y: z.y + 0.42, z: z.z, ry: i * 2, e: [0.8, 0.95, 0.78], haut: '#f0b07c' }); f.mettre(forme('roc'), '#8a4e58', { x: z.x + 0.5, y: z.y + 0.14, z: z.z + 0.3, e: 0.3, haut: '#d8946c' }); } anneauSol(f, z, p[2] + 0.12, '#29e6ff'); });
  o.geysers = C.jets.map((p) => { const Q = Object.assign({}, J.poser(p[0], p[1], 0)), f = J.F_(p[0]); f.mettre(new T.TorusGeometry(0.72, 0.17, 8, 22), '#8d4658', { x: Q.x, y: Q.y + 0.04, z: Q.z, rx: Math.PI / 2, haut: '#e8a06a' }); f.mettre(forme('rond'), '#7ff2ff', { x: Q.x, y: Q.y + 0.05, z: Q.z, e: [0.64, 0.04, 0.64], lueur: 0.6, vernis: 1 }); const j = new T.Mesh(jet(), matiere({ a: 0.82 })); j.position.set(Q.x, Q.y, Q.z); j.renderOrder = 3; o.monde.add(j); return j; });
  lf.forEach((f) => { if (f.v) o.monde.add(f.objet()); });
}
function jet() { if (FORMES.jet) return FORMES.jet; const f = new Forge(), pr = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pr.push(new T.Vector2(0.5 - 0.22 * Math.sin(u * 2.6) + (u > 0.75 ? (u - 0.75) * 1.7 : 0), u)); } f.mettre(new T.LatheGeometry(pr, 18), '#8ff4ff', { haut: '#ffffff', lueur: 0.5 }); for (let i = 0; i < 9; i++) f.mettre(forme('bille'), '#ffffff', { x: Math.cos(i * 0.7) * 0.5, y: 0.95 + alea1(i) * 0.1, z: Math.sin(i * 0.7) * 0.5, e: [0.26, 0.09, 0.26], lueur: 0.5 }); return FORMES.jet = f.geo(); }
let ROND = null; function rond() { if (ROND) return ROND; return ROND = new T.CanvasTexture(K.calque('rond', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })); }
const NEON = ['#ff2bd6', '#19e3ff', '#ffe23a', '#8a5bff', '#3dffa0'];
function port(o, s, C, m, L, J) {
  const q = {}, lf = [], F = bandes(lf);
  // Dessous du ponton et pilotis, garde-corps à tubes de néon
  for (let sx = 0; sx < C.long; sx += 4) [-1, 1].forEach((c) => { J.poser(sx, c * 4.3, 0); const h = J.q.y - EAU_Y + 1.4, x = J.q.x, z = J.q.z, y = J.q.y; let gene = false; for (let k = 0; k < C.long; k += 2) { const p = C.piste[k]; if (y - p.h > 2.5 && Math.hypot(p.x - x, p.z - z) < 5.6) gene = true; } if (!gene) J.F_(sx).mettre(forme('tube'), '#4a2a22', { x, y: y - h / 2 - 0.2, z, e: [0.2, h, 0.2], haut: '#7a4a34' }); J.met(sx, c * 4.95, 0.55, forme('tube'), '#2a2148', { e: [0.07, 1.2, 0.07] }); });
  for (let a = 0; a < C.long; a += 24) o.monde.add(((g) => { const me = new T.Mesh(g, matiere({ d: 1 })); me.castShadow = true; return me; })(ruban(C, a, Math.min(C.long, a + 24), [-4.75, -4.7, 4.7, 4.75], (sx, y) => (Math.abs(y) > 4.72 ? -0.06 : -0.5), '#6a3f2c')));
  [-1, 1].forEach((c) => { for (let a = 0; a < C.long; a += 8) { const pts = []; for (let k = 0; k <= 4; k++) { J.poser(Math.min(C.long, a + k * 2), c * 4.95, 1.05); pts.push([J.q.x, J.q.y, J.q.z]); } J.F_(a).mettre(tuyau(pts, 0.055, 6, 8), NEON[c > 0 ? 0 : 1], { lueur: 1.4 }); } });
  // Le phare, au cœur de la spirale
  let cx = 0, cz = 0, n = 0; for (let k = 70; k < 146; k++) { cx += C.piste[k].x; cz += C.piste[k].z; n++; } cx /= n; cz /= n; const ph = new Forge(); for (let i = 0; i < 7; i++) ph.mettre(new T.CylinderGeometry(1.75 - (i + 1) * 0.12, 1.75 - i * 0.12, 1.9, 24), i % 2 ? '#ff3d6e' : '#f6f0ff', { y: 0.6 + i * 1.9, lueur: 0.22, vernis: 0.3 }); ph.mettre(new T.CylinderGeometry(1.5, 1.2, 0.3, 24), '#2a2148', { y: 13 }); ph.mettre(new T.CylinderGeometry(0.75, 0.75, 1.3, 16), '#fff3b0', { y: 13.8, lueur: 1.6 }); ph.mettre(new T.ConeGeometry(1.2, 1.1, 20), '#ff3d6e', { y: 15, lueur: 0.25 }); const P = ph.objet(); P.position.set(cx, EAU_Y, cz); o.monde.add(P);
  const fx = new T.ConeGeometry(3.2, 46, 24, 1, true); fx.translate(0, -23, 0); fx.rotateZ(Math.PI / 2); o.faisceau = new T.Mesh(fx, new T.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.1, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false })); o.faisceau.position.set(cx, 13.5, cz); o.monde.add(o.faisceau);
  // Ville sur l'eau : immeubles à fenêtres allumées, enseignes, reflets étirés
  const imm = (x, z, l, h, p, i) => { const f = F(z), col = ['#1c1650', '#2a1458', '#141f5c', '#33164a'][i % 4]; f.mettre(forme('boite'), col, { x, y: h / 2 - 0.6, z, e: [l, h, p], lueur: 0.35, haut: '#3a2a80' }); const N = NEON[i % 5]; f.mettre(forme('boite'), N, { x, y: h - 0.5, z, e: [l + 0.14, 0.16, p + 0.14], lueur: 1.5 }); for (let y = 1.2; y < h - 1.4; y += 1.25) for (let k = 0; k < 4; k++) for (let c = 0; c < 4; c++) if (alea1(i * 31 + y * 7 + k * 3 + c * 13) > 0.5) { const w = alea1(i + y + k) > 0.3 ? '#ffd58a' : NEON[(i + k) % 5]; if (c < 2) f.mettre(forme('boite'), w, { x: x + (k - 1.5) * l / 4.4, y, z: z + (c ? 1 : -1) * (p / 2 + 0.02), e: [l / 7, 0.6, 0.04], lueur: 1.1 }); else f.mettre(forme('boite'), w, { x: x + (c > 2 ? 1 : -1) * (l / 2 + 0.02), y, z: z + (k - 1.5) * p / 4.4, e: [0.04, 0.6, p / 7], lueur: 1.1 }); } f.mettre(forme('boite'), N, { x: x * 0.985, y: EAU_Y + 0.12, z: z - p * 0.4, e: [l * 0.7, 0.01, p * 1.6], lueur: 0.35 }); };
  let ni = 0; const r = {}; for (let i = 0; i < 150 && ni < 46; i++) { const a = alea1(i * 1.7) * C.long, c = i % 2 ? 1 : -1, d = 11 + alea1(i * 2.3) * 26; lieuDe(C, a, c * d, 0, q); if (proximite(C, q.x, q.z, r).d < 10.5 || (r.s > C.long - 4)) continue; if (Math.hypot(q.x - cx, q.z - cz) < 15) continue; imm(q.x, q.z, 3.4 + alea1(i) * 2.6, 4 + alea1(i * 5) * (d > 20 ? 15 : 7), 3.4 + alea1(i * 9) * 2.6, ni++); }
  // Enseignes et stands le long du ponton
  [['PÊCHERIE', 34, 7.4, '#0f1f6a', '#ffe23a'], ['CRABE BAR', 158, -7.6, '#3a0a5a', '#ff7ae0'], ['KARAOKÉ', 176, 7.6, '#0a2a5a', '#5cf0ff'], ['NOUILLES', 212, -7.4, '#4a0a2a', '#ffd23a'], ['HÔTEL MARÉE', 12, -7.8, '#0a2a5a', '#3dffa0']].forEach((e, i) => { lieuDe(C, e[1], e[2], 0, q); const g = new T.Group(), f = new Forge(); f.mettre(forme('boite'), '#241a4e', { y: 1.3, z: -1.2, e: [5, 3.4, 2.2], lueur: 0.3 }); f.mettre(forme('boite'), '#ffcf8a', { y: 1.1, z: -0.08, e: [4.2, 1.5, 0.06], lueur: 1 }); for (let k = 0; k < 7; k++) f.mettre(forme('boite'), k % 2 ? '#ffffff' : NEON[i % 5], { x: -2.1 + k * 0.7, y: 2.15, z: 0.35, rx: 0.5, e: [0.7, 0.06, 1], lueur: 0.5 }); f.mettre(forme('boite'), '#6a3f2c', { y: 0.3, z: 0.1, e: [4.8, 0.7, 0.5] }); f.mettre(forme('boite'), '#4a2a22', { y: -0.5, z: -0.9, e: [5.4, 0.3, 3.2] }); for (let k = 0; k < 4; k++) f.mettre(forme('boule'), k % 2 ? '#ff5a3a' : '#ffd23a', { x: -1.8 + k * 1.2, y: 1.72, z: 0.75, e: [0.17, 0.21, 0.17], lueur: 1.1, vent: 0.04 }); g.add(f.objet()); const p = panneau(e[0], { fond: e[3], encre: e[4], trait: e[3], large: 4.6 }); p.position.set(0, 3.55, 0); g.add(p); const cad = new Forge(); [[0, 0.62, 4.8, 0.07], [0, -0.62, 4.8, 0.07], [-2.38, 0, 0.07, 1.3], [2.38, 0, 0.07, 1.3]].forEach((k) => cad.mettre(forme('boite'), e[4], { x: k[0], y: 3.55 + k[1], z: 0.04, e: [k[2], k[3], 0.07], lueur: 1.6 })); g.add(cad.objet(null, false)); g.position.set(q.x, q.y, q.z); g.rotation.y = q.t + (e[2] > 0 ? 1.57 : -1.57); o.monde.add(g); });
  // Lampadaires, guirlandes, bateaux à quai
  for (let sx = 8, i = 0; sx < C.long; sx += 12, i++) { const c = i % 2 ? 1 : -1; J.met(sx, c * 5.2, 1.7, forme('tube'), '#2a2148', { e: [0.08, 3.6, 0.08] }); J.met(sx, c * 4.75, 3.45, forme('tube'), '#2a2148', { rz: 1.57, e: [0.05, 1, 0.05] }); J.met(sx, c * 4.3, 3.35, forme('boule'), '#ffe7a8', { e: [0.24, 0.17, 0.24], lueur: 1.5 }); }
  for (let sx = 148; sx < 200; sx += 10) { const a = {}, b = {}; lieuDe(C, sx, -5, 3.9, a); lieuDe(C, sx + 5, 5, 3.9, b); for (let k = 0; k <= 12; k++) { const u = k / 12; J.F_(sx).mettre(forme('bille'), NEON[k % 5], { x: mel(a.x, b.x, u), y: mel(a.y, b.y, u) - Math.sin(u * Math.PI) * 0.7, z: mel(a.z, b.z, u), e: 0.1, lueur: 1.5, vent: 0.03, ventBas: 1 }); } }
  o.bateaux = []; [[20, 9], [48, -10], [166, 11], [190, -11], [224, 11], [244, -13], [262, 14]].forEach((b, i) => { const f = new Forge(); f.mettre(forme('boule'), ['#e8e0ff', '#ff5a7a', '#2fc4d8'][i % 3], { y: 0.35, e: [1, 0.75, 2.5], vernis: 0.7, lueur: 0.1 }); f.mettre(forme('boite'), '#6a3f2c', { y: 0.95, e: [1.3, 0.08, 3.4] }); f.mettre(forme('boite'), '#3a2a6a', { y: 1.5, z: -0.6, e: [1, 1, 1.3] }); f.mettre(forme('boite'), '#ffd58a', { y: 1.6, z: -0.6, e: [1.04, 0.4, 0.9], lueur: 1.2 }); f.mettre(forme('tube'), '#c9b6ff', { y: 2.6, z: 0.5, e: [0.045, 3.4, 0.045] }); f.mettre(forme('bille'), NEON[i % 5], { y: 4.3, z: 0.5, e: 0.13, lueur: 1.6 }); const v = f.objet(); lieuDe(C, b[0], b[1], 0, q); v.position.set(q.x, EAU_Y - 0.1, q.z); v.rotation.y = q.t + 0.2; o.monde.add(v); o.bateaux.push(v); });
  foule(o, C, gradins(C, [[20, 30, 1, 0], [152, 170, 1, 0], [206, 222, -1, 0], [236, 252, 1, 0]]), ['#ff5136', '#19e3ff', '#ffe23a', '#ff2bd6']);
  C.obst.forEach((p, i) => { J.poser(p[0], p[1], 0); const f = J.F_(p[0]), z = Object.assign({}, J.q), M = new T.Matrix4().makeRotationY(z.t + (alea1(i) - 0.5)).setPosition(z.x, z.y, z.z); if (i % 2) { [[0, 0.32, 0, 1.02, 0.62, 0.9, '#2f7fc8'], [0.08, 0.9, 0.02, 0.8, 0.52, 0.72, '#e8703a']].forEach((b) => { f.mettre(forme('boite'), b[6], { mere: M, x: b[0], y: b[1], z: b[2], e: [b[3], b[4], b[5]], lueur: 0.15 }); [-1, 1].forEach((c) => { f.mettre(forme('boite'), '#f3e6ff', { mere: M, x: b[0], y: b[1] + c * b[4] * 0.42, z: b[2], e: [b[3] + 0.05, 0.07, b[5] + 0.05] }); f.mettre(forme('boite'), '#f3e6ff', { mere: M, x: b[0] + c * b[3] * 0.42, y: b[1], z: b[2], e: [0.08, b[4], b[5] + 0.05] }); }); }); f.mettre(forme('boule'), '#ff5136', { mere: M, y: 1.2, e: [0.2, 0.12, 0.15] }); } else { f.mettre(forme('rond'), '#3a2f6a', { mere: M, y: 0.45, e: [0.42, 0.95, 0.42], haut: '#5a4a9a', vernis: 0.8 }); f.mettre(forme('boule'), '#5a4a9a', { mere: M, y: 0.95, e: [0.56, 0.26, 0.56], vernis: 0.9 }); f.mettre(new T.TorusGeometry(0.47, 0.13, 8, 22), '#e8c07a', { mere: M, y: 0.4, rx: 1.4 }); f.mettre(new T.TorusGeometry(0.47, 0.13, 8, 22), '#d9aa5c', { mere: M, y: 0.6, rx: 1.65 }); } anneauSol(f, z, p[2] + 0.12, '#ffe23a'); });
  lf.forEach((f) => { if (f.v) o.monde.add(f.objet(null, false)); });
}

// ---------- Le monde vivant ----------
const HV = {}; // horloge de la course, prolongée entre deux vues
const heure = () => V.h + (V.phase === 'jeu' ? Math.min(400, performance.now() - TV0) : 0);
const ici = {}, la = {}, MA = {};
const COQUE = { b: '#ffe03a', n: '#b67a45', c: '#ff6a45', g: '#5ed04a', p: '#ff4a2a', o: '#7fe9ff', e: '#a66bff', h: '#d6e4f2', s: '#ffd23a', m: '#ffffff' };
// Une bulle irisée : claire au centre, vive au bord. Sert aux caisses et au bouclier.
function irise(col, force) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new T.Color(col) }, f: { value: force || 1 }, horl: HORL },
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ mat4 im = mat4(1.0);\n#ifdef USE_INSTANCING\nim = instanceMatrix;\n#endif\nvec4 p = modelViewMatrix * im * vec4(position, 1.0); n = normalize(normalMatrix * mat3(im) * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n; varying vec3 v; uniform vec3 col; uniform float f, horl; void main(){ float d = abs(dot(normalize(n), normalize(v))); float b = pow(1.0 - d, 1.8); vec3 arc = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + d * 1.3 + n.y * 0.4 + horl * 0.15)); vec3 c = mix(col, arc, 0.35 * b); float e = smoothstep(0.93, 0.98, dot(normalize(n), normalize(vec3(-0.45, 0.6, 0.65)))); gl_FragColor = vec4(c + b * 0.35 + e, clamp((0.16 + b * 0.8 + e) * f, 0.0, 1.0));\n#include <colorspace_fragment>\n }' });
}
// ---------- Particules : un seul nuage de 600 points pour tout le monde ----------
const NP = 600, PA = { i: 0 };
function poudre(s) {
  const g = new T.BufferGeometry(), q = PA; q.p = new Float32Array(NP * 3); q.c = new Float32Array(NP * 3); q.a = new Float32Array(NP * 3); q.v = new Float32Array(NP * 3); q.t = new Float32Array(NP); q.d = new Float32Array(NP); q.g = new Float32Array(NP); q.e = new Float32Array(NP); q.f = new Float32Array(NP);
  g.setAttribute('position', new T.BufferAttribute(q.p, 3)); g.setAttribute('color', new T.BufferAttribute(q.c, 3)); g.setAttribute('info', new T.BufferAttribute(q.a, 3));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { haut: { value: 700 } }, vertexShader: 'attribute vec3 color; attribute vec3 info; varying vec3 c; varying vec2 k; uniform float haut; void main(){ c = color; k = info.yz; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(120.0, info.x * haut / -p.z); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 c; varying vec2 k; void main(){ vec2 u = gl_PointCoord * 2.0 - 1.0; float r = length(u); float a; if (k.y > 0.5) { float an = atan(u.x, -u.y); a = 1.0 - smoothstep(0.42, 0.52, r * (1.0 - 0.38 * cos(an * 5.0))); } else a = 1.0 - smoothstep(0.55, 1.0, r); if (a * k.x < 0.02) discard; gl_FragColor = vec4(c, a * k.x);\n#include <colorspace_fragment>\n }' });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; q.o = o; s.scene.add(o);
}
// o : { v (dispersion), h (élan vers le haut), t (taille), d (durée), g (gravité), e (étoile), x, y, z (vitesse d'ensemble) }
function souffler(n, x, y, z, cols, o) {
  const q = PA; if (!q.p) return; if (V && K.tele && HV.vues > 4) n = Math.ceil(n / 2);
  for (let j = 0; j < n; j++) {
    const i = q.i = (q.i + 1) % NP, k = i * 3, a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (o.v === undefined ? 2 : o.v), c = coul(cols[Math.floor(Math.random() * cols.length)]);
    q.p[k] = x + (Math.random() - 0.5) * (o.l || 0.3); q.p[k + 1] = y + (Math.random() - 0.5) * (o.l || 0.3); q.p[k + 2] = z + (Math.random() - 0.5) * (o.l || 0.3);
    q.v[k] = Math.cos(a) * r + (o.x || 0); q.v[k + 1] = (o.h || 0) * (0.5 + Math.random() * 0.7) + (o.y || 0); q.v[k + 2] = Math.sin(a) * r + (o.z || 0);
    q.c[k] = c.r; q.c[k + 1] = c.g; q.c[k + 2] = c.b; q.t[i] = 0; q.d[i] = (o.d || 0.7) * (0.7 + Math.random() * 0.6); q.g[i] = o.g === undefined ? 9 : o.g; q.e[i] = (o.t || 0.25) * (0.7 + Math.random() * 0.6); q.a[k + 2] = o.e ? 1 : 0; q.f[i] = o.f || 0;
  }
}
function envoler(dt) {
  const q = PA; for (let i = 0; i < NP; i++) {
    const k = i * 3; if (q.d[i] <= 0) { q.a[k] = 0; q.a[k + 1] = 0; continue; } q.t[i] += dt; const u = q.t[i] / q.d[i]; if (u >= 1) { q.d[i] = 0; q.a[k] = 0; q.a[k + 1] = 0; continue; }
    q.v[k + 1] -= q.g[i] * dt; const fr = Math.exp(-dt * 1.5); q.v[k] *= fr; q.v[k + 2] *= fr; q.p[k] += q.v[k] * dt; q.p[k + 1] += q.v[k + 1] * dt; q.p[k + 2] += q.v[k + 2] * dt;
    q.a[k] = q.e[i] * (q.f[i] ? 1 + u * q.f[i] : 1 - u * 0.5); q.a[k + 1] = Math.min(1, (1 - u) * 1.8);
  }
  const g = q.o.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.info.needsUpdate = true;
}
// ---------- Icônes : chaque objet photographié une fois en 3D ----------
const ORDRE = 'bncgpoehsm?', TI = 160;
function icones(s) {
  return K.calque('icones', TI * ORDRE.length, TI, (c) => {
    const R = s.rendu, sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 20), rt = new T.WebGLRenderTarget(TI, TI, { samples: 4 }), px = new Uint8Array(TI * TI * 4), am = R.shadowMap.enabled; cam.position.set(0.9, 0.75, 3); cam.lookAt(0, 0.02, 0);
    sc.add(new T.HemisphereLight('#ffffff', '#c9b6ff', 2.2)); const d = new T.DirectionalLight('#fff4e0', 2.8); d.position.set(1.5, 3, 2.5); sc.add(d); const me = new T.Mesh(objet('b'), matiere()); sc.add(me); R.shadowMap.enabled = false; R.setClearColor('#000000', 0);
    for (let i = 0; i < ORDRE.length; i++) {
      me.geometry = objet(ORDRE[i]); me.rotation.set(0, ORDRE[i] === 'm' ? 0.9 : ORDRE[i] === 'c' ? 0.1 : -0.15, 0); me.scale.setScalar(ORDRE[i] === 'g' ? 1.05 : 1.12); R.setRenderTarget(null); R.setRenderTarget(rt); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, TI, TI, px); const im = c.createImageData(TI, TI);
      for (let y = 0; y < TI; y++) for (let x = 0; x < TI; x++) { const a = (y * TI + x) * 4, b = ((TI - 1 - y) * TI + x) * 4, al = px[b + 3] / 255; for (let k = 0; k < 3; k++) im.data[a + k] = al ? Math.round(255 * Math.pow(Math.min(1, px[b + k] / 255 / al), 0.4545)) : 0; im.data[a + 3] = px[b + 3]; } c.putImageData(im, i * TI, 0);
    }
    R.setRenderTarget(null); R.shadowMap.enabled = am; rt.dispose();
  });
}
function icone(c, k, x, y, t) { if (!HV.ic || !k) return; const i = ORDRE.indexOf(k); if (i >= 0) c.drawImage(HV.ic, i * TI, 0, TI, TI, x - t / 2, y - t / 2, t, t); }
// ---------- Construction d'une manche ----------
function vider(s) { while (s.scene.children.length) { const c = s.scene.children[0]; s.scene.remove(c); c.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.isInstancedMesh) x.dispose(); if (x.isMesh && x.material && x.material.isMeshBasicMaterial && x.material.map) { x.material.map.dispose(); x.material.dispose(); } if (x.isSprite && x.material.map) { x.material.map.dispose(); x.material.dispose(); } }); } }
function serie(geo, mat, n, s, ombre) { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.castShadow = !!ombre; s.scene.add(m); return m; }
function placer(m, x, y, z, e, ry, rx, rz) { const d = MA.d || (MA.d = new T.Object3D()); d.position.set(x, y, z); d.rotation.set(rx || 0, ry || 0, rz || 0, 'YXZ'); if (typeof e === 'number') d.scale.setScalar(e); else d.scale.set(e[0], e[1], e[2]); d.updateMatrix(); m.setMatrixAt(m.count++, d.matrix); }
function construire(o, s) {
  vider(s); PA.p = null; const m = V.manche, C = CIRCUITS[m - 1], L = LIEUX[m - 1]; Object.keys(o).forEach((k) => { delete o[k]; }); Object.assign(o, { m, C, L, t: {}, vol: {}, mou: {}, cam: {}, evN: V.ev.length ? V.ev[V.ev.length - 1][0] : 0, len: 0, lent: 0, msg: [], secoue: 0, nes: {} });
  s.scene.background = coul(L.bas); s.scene.fog = new T.Fog(L.brume, L.loin * 0.32, L.loin * (m === 2 ? 1 : 1.05)); o.ciel = ciel(L); s.scene.add(o.ciel);
  s.scene.add(new T.HemisphereLight(m === 3 ? '#8f86ff' : '#eaf6ff', m === 1 ? '#ffd9a0' : m === 2 ? '#c98a8a' : '#6a3a8a', L.amb * (m === 1 ? 2.05 : 2.3)));
  const so = new T.DirectionalLight(L.soleil, L.force * 1.05); so.castShadow = true; so.shadow.mapSize.set(1024, 1024); const k = so.shadow.camera; k.left = k.bottom = plein12() ? -10 : -14; k.right = k.top = plein12() ? 10 : 14; k.near = 1; k.far = 90; so.shadow.bias = -0.0006; so.shadow.normalBias = 0.05; s.scene.add(so, so.target); o.so = so;
  o.monde = new T.Group(); s.scene.add(o.monde); terrain(o, s, C, m, L); const J = circuit(o, s, C, m, L); [plage, grotte, port][m - 1](o, s, C, m, L, J); J.F.forEach((f) => { if (f.v) o.monde.add(f.objet()); });
  o.monde.traverse((x) => { x.updateMatrix(); if (!o.bateaux || o.bateaux.indexOf(x) < 0) x.matrixAutoUpdate = x === o.faisceau || o.geysers && o.geysers.indexOf(x) >= 0 || false; });
  // Caisses : une bulle irisée, l'objet qui tourne dedans, le mystère en or
  const b = new T.IcosahedronGeometry(0.7, 2); o.bul = serie(b, irise('#8fe8ff'), 40, s); o.bulM = serie(b, irise('#ffc83a', 1.15), 20, s); o.bul.renderOrder = o.bulM.renderOrder = 4; o.dans = {}; ORDRE.split('').forEach((x) => { if (x !== 's' && x !== 'm') o.dans[x] = serie(objet(x), matiere(), 24, s, true); });
  o.sol = serie(peau(), matiere(), 40, s, true); const om = new T.MeshBasicMaterial({ map: rond(), color: '#120a28', transparent: true, opacity: m === 3 ? 0.6 : 0.42, depthWrite: false, fog: false }), pl = new T.PlaneGeometry(1, 1); pl.rotateX(-Math.PI / 2); o.omb = serie(pl, om, 60, s); o.omb.renderOrder = 1;
  const an = new T.RingGeometry(0.62, 1, 36); an.rotateX(-Math.PI / 2); o.cible = serie(an, new T.MeshBasicMaterial({ color: '#ff2440', transparent: true, opacity: 0.9, depthWrite: false, fog: false }), 8, s); o.cible.renderOrder = 1;
  // Ballons, rochers ou bouées qui traversent, avec leur couloir d'alerte
  const gb = C.roule.length ? ballon(m) : null, gc = new T.PlaneGeometry(9, 1.9); gc.rotateX(-Math.PI / 2); o.roule = C.roule.map((r) => { const g = new T.Mesh(gb, matiere()), a = new T.Mesh(gc, new T.MeshBasicMaterial({ color: '#ff3040', transparent: true, opacity: 0.4, depthWrite: false })); g.castShadow = true; lieuDe(C, r[0], 0, 0.07, ici); a.position.set(ici.x, ici.y, ici.z); a.rotation.y = ici.t; a.renderOrder = 1; s.scene.add(g, a); return [g, a]; });
  const gt = C.tonneaux.length ? futaille() : null; o.ton = C.tonneaux.map(() => { const g = new T.Mesh(gt, matiere()); g.castShadow = true; s.scene.add(g); return g; });
  // Lignes de visée de la pastèque, cordes de l'hameçon
  o.vis = [0, 1, 2, 3].map(() => { const g = new T.BufferGeometry(), id = [], u = []; for (let i = 0; i < 14; i++) { u.push(0, i * 0.9, 1, i * 0.9); if (i < 13) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setAttribute('position', new T.BufferAttribute(new Float32Array(84), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(id); const x = new T.Mesh(g, new T.MeshBasicMaterial({ map: fleches(), transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); x.frustumCulled = false; x.renderOrder = 2; x.visible = false; s.scene.add(x); return x; });
  o.cor = [0, 1, 2].map(() => { const g = new T.CylinderGeometry(0.035, 0.035, 1, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5); const x = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#ffe9b8' })); x.visible = false; s.scene.add(x); return x; });
  poudre(s); HV.ic = icones(s); s.rendu.shadowMap.enabled = true;
}
let FLE = null; function fleches() { if (FLE) return FLE; FLE = new T.CanvasTexture(K.calque('fleches', 64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.fillStyle = 'rgba(255,60,60,.28)'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(4, 14); c.lineTo(32, 46); c.lineTo(60, 14); c.lineTo(60, 30); c.lineTo(32, 62); c.lineTo(4, 30); c.fill(); })); FLE.wrapS = FLE.wrapT = T.RepeatWrapping; FLE.colorSpace = T.SRGBColorSpace; return FLE; }
// ---------- Une tortue à l'écran ----------
function eleve(o, s, id) {
  if (o.t[id]) return o.t[id]; const j = K.joueur(id), g = tortue(j.couleur, id === K.moi && !K.tele), a = { id, g, s: 0, y: 0, a: 0, h: 0, ph: alea1(+id || 3) * 6, tou: 0, ecr: 0, neuf: true, k: '', fl: 0 };
  a.ob = new T.Mesh(objet('b'), matiere()); a.ob.visible = false; a.ob.castShadow = true; a.ob.position.set(0, 0.92, -0.12); g.add(a.ob);
  a.bu = new T.Mesh(FORMES.bu || (FORMES.bu = new T.SphereGeometry(0.95, 28, 20)), MATS.bu || (MATS.bu = irise('#8fe8ff', 1.1))); a.bu.position.y = 0.4; a.bu.visible = false; a.bu.renderOrder = 4; g.add(a.bu);
  if (id !== K.moi || K.tele) { a.nom = s.texte(j.emoji + ' ' + j.nom, { couleur: j.couleur, taille: 0.46, devant: true }); a.nom.position.y = 1.75; g.add(a.nom); }
  s.scene.add(g); return o.t[id] = a;
}
function bouger(o, s, dt) {
  const C = o.C, age = V.phase === 'jeu' ? Math.min(0.22, (performance.now() - TV0) / 1000) : 0, vus = {}; let nv = 0, nc = 0;
  V.t.forEach((r) => {
    const a = eleve(o, s, r[0]), g = a.g, u = g.userData, et = r[5]; vus[r[0]] = 1; a.r = r; const fin = et === 7;
    let bs = r[1] + r[4] * Math.cos(r[3]) * age, by = r[2] + r[4] * Math.sin(r[3]) * age, av = r[3];
    if (fin) { a.fin = (a.fin || 0) + dt; bs = C.long + 3.5 + ((r[7] - 1) % 4) * 1.7 + Math.min(1, a.fin) * 1.5; by = r[2] * 0.7 + Math.sin(a.fin * 0.7 + r[7]) * 0.8; av = Math.cos(a.fin * 0.7 + r[7]) * 0.7; }
    if (a.neuf || Math.abs(bs - a.s) > 7) { a.s = bs; a.y = by; a.a = av; a.neuf = false; }
    else { const k = 1 - Math.exp(-dt * (fin ? 2 : 13)); if (!fin) { a.s += r[4] * Math.cos(r[3]) * dt; a.y += r[4] * Math.sin(r[3]) * dt; } a.s += (bs - a.s) * k; a.y += (by - a.y) * k; a.a += (av - a.a) * (1 - Math.exp(-dt * 12)); }
    // Hauteur : le sol, la rampe, le saut, l'eau
    let h = surRampe(C, a.s), ta = 0; if (r[13]) { a.air = Math.min(1, Math.max(a.air || 0, r[13]) + dt / 0.95); h = RAMPH * (1 - a.air) + 4 * 2.1 * a.air * (1 - a.air); ta = (0.5 - a.air) * 0.9; if (r[16] === 1 || a.vr) a.vr = Math.min(1, (a.vr || 0) + dt / 0.5); } else { a.air = 0; a.vr = 0; if (h) ta = 0.28; }
    lieuDe(C, a.s, a.y, h, ici); let py = ici.y, tan = -Math.atan(ici.pente || 0) * -1; if (fin) { py = Math.max(EAU_Y - 0.06, ici.y); if (a.s > C.long + 3) py = EAU_Y - 0.1 + Math.sin(s.t * 2 + a.ph) * 0.06; }
    a.x = ici.x; a.z = ici.z; a.py = py; a.t = ici.t; g.position.set(ici.x, py, ici.z);
    // Toupie, aplatissement sous la pastèque, figure
    a.tou = et === 1 ? a.tou + dt * (a.gros ? 1.2 : Math.max(3, r[6] * 9)) : a.tou * Math.exp(-dt * 12); if (et === 1) nettoyer(a); if (et !== 1) a.gros = 0;
    a.ecr += ((a.gros && et === 1 && r[6] > 0.25 ? 1 : 0) - a.ecr) * (1 - Math.exp(-dt * 14)); const cou = et === 5 ? 1 : 0; a.cou = (a.cou || 0) + (cou - (a.cou || 0)) * (1 - Math.exp(-dt * 18));
    g.rotation.set(-(ici.pente || 0) * (Math.abs(ici.pente) < 1 ? 1 : 0) - ta, ici.t - a.a * 1.05 + a.tou, 0, 'YXZ'); a.ph += r[4] * dt * (et === 2 || et === 3 || et === 4 ? 3.4 : 2.7) + (fin ? dt * 4 : 0);
    const pas = Math.sin(a.ph), vit = borne(r[4] / 4.6, 0, 1.6); u.na[0].rotation.set(0, -pas * 0.55 * Math.min(1, vit + (fin ? 0.6 : 0)), 0.12 + Math.abs(Math.cos(a.ph)) * 0.22 * vit); u.na[1].rotation.set(0, -pas * 0.55 * Math.min(1, vit + (fin ? 0.6 : 0)), -0.12 - Math.abs(Math.cos(a.ph)) * 0.22 * vit);
    u.corps.position.y = Math.abs(pas) * 0.045 * vit; u.corps.rotation.set((a.vr ? -a.vr * 6.283 : 0) + (et === 1 && a.gros ? Math.sin(s.t * 22) * 0.04 : 0), 0, -a.a * 0.55 + pas * 0.05 * vit + (r[8] === 'g' && et === 10 ? 0 : 0)); u.corps.scale.set(1 + a.ecr * 0.5 + a.cou * -0.1, 1 - a.ecr * 0.68, 1 + a.ecr * 0.4 + a.cou * 0.22);
    u.tete.position.z = 0.44 - a.cou * 0.12 - (et === 1 ? 0.16 : 0); u.tete.rotation.set(et === 1 ? 0.5 : Math.sin(a.ph * 2) * 0.05 * vit - (r[4] < 0.4 ? 0.1 : 0), Math.sin(s.t * 0.9 + a.ph * 0.01) * (vit < 0.2 ? 0.35 : 0.06), et === 1 ? Math.sin(s.t * 18) * 0.3 : 0);
    const ech = et === 3 ? 1.38 : 1.12; a.ec = a.ec ? a.ec + (ech - a.ec) * Math.min(1, dt * 8) : ech; g.scale.setScalar(a.ec); if (u.anneau) { u.anneau.visible = !fin; u.anneau.material.opacity = 0.55 + 0.3 * Math.sin(s.t * 5); }
    // L'objet en main flotte au-dessus de la carapace ; la pastèque se brandit quand on vise
    const it = r[8]; if (it && !fin && et !== 1) { if (a.k !== it) { a.k = it; a.ob.geometry = objet(it); a.pop = 0; } a.pop = Math.min(1, (a.pop || 0) + dt * 4); const v = et === 10; a.ob.visible = true; a.ob.scale.setScalar((v ? 0.85 : 0.46) * (0.3 + 0.7 * a.pop) + Math.sin(a.pop * 3.14) * 0.2); a.ob.position.y = (v ? 1.15 : 0.88) + Math.sin(s.t * 3 + a.ph * 0.02) * 0.04; a.ob.rotation.y = v ? s.t * 5 : s.t * 1.6; } else { a.ob.visible = false; a.k = ''; }
    a.bu.visible = r[10] > 0 && (r[10] > 1.5 || Math.floor(s.t * 8) % 2 === 0); if (a.bu.visible) a.bu.scale.setScalar(1 + Math.sin(s.t * 4 + a.ph) * 0.03); if (a.nom) { const cp = s.camera.position, d = HV.vues < 2 ? Math.hypot(cp.x - a.x, cp.z - a.z) : 9; a.nom.visible = !(HV.vues > 4) && d > 3.5 && d < 38; if (!a.ns) a.ns = a.nom.scale.clone(); const z = HV.vues < 2 ? borne(d / 9, 0.5, 1.5) : 1; a.nom.position.y = 1.55 + (V.t.length > 3 ? (r[7] % 3) * 0.42 * z : 0); a.nom.scale.copy(a.ns).multiplyScalar(z); }
    // Traînées
    const ar = ici.t - a.a, dx = -Math.sin(ar), dz = -Math.cos(ar); a.fl -= dt;
    if (a.fl <= 0 && !fin && et !== 1) {
      a.fl = 0.035; const X = ici.x + dx * 0.6, Z = ici.z + dz * 0.6;
      if (et === 2) souffler(3, X, py + 0.25, Z, ['#ffef6a', '#ff8a1f', '#ff3d1f'], { v: 0.6, h: 0.8, t: 0.42, d: 0.4, g: -1.5, x: dx * 3, z: dz * 3 });
      else if (et === 3) souffler(3, X, py + 0.5, Z, ['#ff5fa8', '#ffd23a', '#7dff8a', '#5cc8ff', '#c58bff'], { v: 1, h: 1.4, t: 0.34, d: 0.7, g: 1, e: 1, l: 0.8 });
      else if (et === 4 || et === 8) souffler(2, X, py + 0.2, Z, ['#aef6ff', '#29d3ff', '#3d7bff'], { v: 0.4, h: 0.5, t: 0.34, d: 0.34, g: 0, x: dx * 3, z: dz * 3 });
      else if (et === 5) souffler(4, X, py + 0.3, Z, ['#ffffff', '#ffe86a'], { v: 1.2, h: 0.6, t: 0.3, d: 0.3, g: 0 });
      else if (et === 9) souffler(1, X, py + 0.35, Z, ['#ffffff'], { v: 0.3, h: 0.1, t: 0.13, d: 0.3, g: 0 });
      else if (r[4] > 2.5 && !r[13] && Math.random() < 0.3) souffler(1, X, py + 0.08, Z, [o.m === 1 ? '#fff0c8' : o.m === 2 ? '#e8b890' : '#c9a0ff'], { v: 0.5, h: 0.7, t: 0.22, d: 0.45, g: 1, f: 1.4 });
      if (r[11]) souffler(1, ici.x, py + 0.8, ici.z, ['#5a2ab0', '#2a1050'], { v: 0.4, h: 0.2, t: 0.22, d: 0.6, g: 6 });
    }
    if (et === 1) { a.et = (a.et || 0) - dt; if (a.et <= 0) { a.et = 0.12; const n = s.t * 7; souffler(1, ici.x + Math.cos(n) * 0.5, py + 1.1, ici.z + Math.sin(n) * 0.5, ['#ffe23a', '#ffffff'], { v: 0.1, h: 0.2, t: 0.36, d: 0.45, g: 0, e: 1, l: 0.05 }); } }
    if (fin && Math.random() < dt * 3) souffler(1, ici.x, py + 0.1, ici.z, ['#ffffff', '#aef6ff'], { v: 1, h: 1, t: 0.2, d: 0.6, l: 0.8 });
    if (o.omb.count < 60 && !fin) { lieuDe(C, a.s, a.y, 0.05 + surRampe(C, a.s), la); placer(o.omb, la.x, la.y, la.z, [1.5 - h * 0.2, 1, 1.75 - h * 0.2], ici.t - a.a); }
    if (et === 10 && nv < 4) { const w = o.vis[nv++], P = w.geometry.attributes.position; w.visible = true; for (let i = 0; i < 14; i++) { const d = 0.9 + i * 1.9, l = 0.32 + i * 0.03, y0 = a.y + Math.tan(r[17] || 0) * d; lieuDe(C, a.s + d, y0 - l, 0.1, la); P.setXYZ(i * 2, la.x, la.y, la.z); lieuDe(C, a.s + d, y0 + l, 0.1, la); P.setXYZ(i * 2 + 1, la.x, la.y, la.z); } P.needsUpdate = true; }
    if (et === 8 && o.t[r[14]] && nc < 3) { const w = o.cor[nc++], b = o.t[r[14]]; w.visible = true; w.position.set(ici.x, py + 0.6, ici.z); MA.v = MA.v || new T.Vector3(); MA.v.set(b.x, b.py + 0.4, b.z); w.lookAt(MA.v); w.scale.set(1, 1, w.position.distanceTo(MA.v)); }
  });
  for (let i = nv; i < 4; i++) o.vis[i].visible = false; for (let i = nc; i < 3; i++) o.cor[i].visible = false; FLE && (FLE.offset.y -= dt * 2.2);
  Object.keys(o.t).forEach((id) => { if (!vus[id]) { s.scene.remove(o.t[id].g); delete o.t[id]; } });
}
function nettoyer(a) { a.vr = 0; }
// ---------- Objets, dangers, mouettes ----------
function animerChoses(o, s, dt) {
  const C = o.C, h = heure(), t = s.t, cs = o.vueS === undefined ? 0 : o.vueS, n = {}; const loin = (x) => HV.vues < 2 && (x < cs - 14 || x > cs + 75);
  o.bul.count = o.bulM.count = o.sol.count = o.omb.count = o.cible.count = 0; Object.keys(o.dans).forEach((k) => { o.dans[k].count = 0; });
  V.caisses.forEach((r, i) => { const x = C.haies[i]; if (loin(x) || V.pris.indexOf(i) >= 0) return; for (let q = 0; q < 3; q++) { const k = r[q], z = i * 3 + q; if (k === '-') { o.nes[z] = 0; continue; } const ne = o.nes[z] === undefined ? 1 : Math.min(1, o.nes[z] + dt / 0.35), b = Math.sin(t * 2.2 + i + q * 2) * 0.07, ech = ne < 1 ? ne * (1.6 - 0.6 * ne) + Math.sin(ne * 3.14) * 0.15 : 1; o.nes[z] = ne; lieuDe(C, x, (q - 1) * 2.7, 0.85 + b, ici); const M = k === '?' ? o.bulM : o.bul; placer(M, ici.x, ici.y, ici.z, (1 + b * 0.3) * ech, t * 0.5); const D = o.dans[k]; if (D && D.count < 24) placer(D, ici.x, ici.y, ici.z, (k === '?' ? 0.95 : 0.82) * ech, ici.t + Math.PI + (k === '?' ? 0 : Math.sin(t * 1.4 + q) * 0.7)); if (o.omb.count < 48) placer(o.omb, ici.x, ici.y - 0.8 - b, ici.z, 1.25 * ech, 0); } });
  V.sol.forEach((p) => { if (o.sol.count < 40) { lieuDe(C, p[1], p[2], 0.02, ici); placer(o.sol, ici.x, ici.y, ici.z, 1.25, p[0]); } });
  C.roule.forEach((r, i) => { const b = rouleur(r, h), g = o.roule[i][0], a = o.roule[i][1]; g.visible = b.on; a.visible = b.vu && !b.on; a.material.opacity = 0.25 + 0.3 * Math.abs(Math.sin(t * 9)); if (b.on) { lieuDe(C, r[0], b.y, 0.95 + Math.abs(Math.sin(b.y * 1.1)) * (o.m === 1 ? 0.7 : 0.05), ici); g.position.set(ici.x, ici.y, ici.z); g.rotation.set(0, ici.t, o.m === 3 ? -b.y / 1 : -b.y / 0.95, 'YXZ'); if (o.m === 3) g.rotation.y = ici.t; if (o.omb.count < 60) placer(o.omb, ici.x, ici.y - 0.85, ici.z, 2.2, 0); } });
  C.tonneaux.forEach((r, i) => { const b = tonneau(r, h), g = o.ton[i]; g.visible = b.on; if (!b.on) return; lieuDe(C, b.s, r[2], 0.66, ici); g.position.set(ici.x, ici.y, ici.z); g.rotation.set(-(b.s) / 0.66, ici.t, 0, 'YXZ'); if (o.omb.count < 60) placer(o.omb, ici.x, ici.y - 0.6, ici.z, [2, 1, 1.6], ici.t); });
  if (o.geysers) C.jets.forEach((r, i) => { const b = geyser(r, h), g = o.geysers[i], u = b.on ? (b.u - JETA) / JETD : 0; g.visible = b.on; if (b.on) g.scale.set(1 + Math.sin(t * 30) * 0.05, 3.4 * Math.min(1, u * 7) * (1 - Math.max(0, u - 0.8) * 4), 1 + Math.cos(t * 27) * 0.05); if (loin(r[0])) return; if (b.alerte && Math.random() < dt * 22) { lieuDe(C, r[0], r[1], 0.15, ici); souffler(1, ici.x, ici.y, ici.z, ['#bffaff', '#ffffff'], { v: 0.4, h: 1.8, t: 0.22, d: 0.5, g: 1, l: 0.8 }); } if (b.on && Math.random() < dt * 40) { lieuDe(C, r[0], r[1], 3.2, ici); souffler(1, ici.x, ici.y, ici.z, ['#ffffff', '#aef6ff'], { v: 2.4, h: 2, t: 0.3, d: 0.8 }); } });
  // Projectiles
  const age = Math.min(0.2, (performance.now() - TV0) / 1000);
  V.vol.forEach((b) => {
    n[b[0]] = 1; let v = o.vol[b[0]]; if (!v) { v = o.vol[b[0]] = { g: new T.Mesh(objet(b[1]), matiere()), s: b[2], y: b[3], r: 0 }; v.g.castShadow = true; s.scene.add(v.g); }
    const vb = b[1] === 'c' ? 9 : b[1] === 'g' ? 25 : 12.5, bs = b[2] + Math.cos(b[4]) * vb * age, by = b[3] + Math.sin(b[4]) * vb * age; v.s += Math.cos(b[4]) * vb * dt; v.y += Math.sin(b[4]) * vb * dt; const k = 1 - Math.exp(-dt * 20); v.s += (bs - v.s) * k; v.y += (by - v.y) * k; v.r += dt;
    const gros = b[1] === 'g'; lieuDe(C, v.s, v.y, (gros ? 0.95 : 0.42) + surRampe(C, v.s), ici); v.g.position.set(ici.x, ici.y, ici.z); v.g.scale.setScalar(gros ? 2 : b[1] === 'c' ? 1.05 : 0.95);
    if (b[1] === 'c') v.g.rotation.set(0, ici.t - b[4] + Math.sin(v.r * 30) * 0.15, Math.sin(v.r * 34) * 0.12); else v.g.rotation.set(v.r * (gros ? 25 : 16), ici.t - b[4], 0, 'YXZ');
    if (o.omb.count < 60) placer(o.omb, ici.x, ici.y - (gros ? 0.88 : 0.36), ici.z, gros ? 2.6 : 1.1, 0); souffler(gros ? 3 : 1, ici.x, ici.y - (gros ? 0.7 : 0.25), ici.z, gros ? ['#fff0c8', '#ff6a7a', '#8dff6a'] : ['#fff0c8'], { v: 1, h: 1, t: gros ? 0.35 : 0.2, d: 0.4, g: 3 });
  });
  Object.keys(o.vol).forEach((k) => { if (!n[k]) { s.scene.remove(o.vol[k].g); delete o.vol[k]; } });
  // Mouettes : l'ombre suit la cible, puis un cercle rouge se fige, et l'oiseau plonge dedans
  const nm = {}; V.mou.forEach((m) => {
    nm[m[0]] = 1; let v = o.mou[m[0]]; if (!v) { v = o.mou[m[0]] = { g: mouette(), s: m[1], y: m[2] }; v.g.scale.setScalar(1.9); s.scene.add(v.g); }
    const re = Math.max(0, m[3] - Math.min(200, performance.now() - TV0)), k = 1 - Math.exp(-dt * 10); v.s += (m[1] - v.s) * k; v.y += (m[2] - v.y) * k; const pl = m[5] ? doux3(1 - re / 420) : 0, H = 6.5 - pl * 6, an = t * 2.4 + m[0]; lieuDe(C, v.s + (m[5] ? 0 : Math.cos(an) * 1.2) - (1 - pl) * 0.5, v.y + (m[5] ? 0 : Math.sin(an) * 1.2), H, ici); v.g.position.set(ici.x, ici.y, ici.z); v.g.rotation.set(pl * 1.1, ici.t + (m[5] ? 0 : Math.sin(an) * 0.4), 0, 'YXZ'); battre(v.g, t, pl > 0.1 ? 26 : 10);
    lieuDe(C, v.s, v.y, 0.09, ici); if (m[5]) { if (o.cible.count < 8) placer(o.cible, ici.x, ici.y, ici.z, 1.7 * (0.75 + 0.25 * Math.abs(Math.sin(t * 14))), 0); } if (o.omb.count < 60) placer(o.omb, ici.x, ici.y, ici.z, m[5] ? 3.4 : 1.8, 0);
  });
  Object.keys(o.mou).forEach((k) => { if (!nm[k]) { s.scene.remove(o.mou[k].g); delete o.mou[k]; } });
  [o.bul, o.bulM, o.sol, o.cible].concat(Object.keys(o.dans).map((k) => o.dans[k])).forEach((m) => { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; });
  if (o.chevron) o.chevron.offset.y = (-t * 1.4) % 1; if (o.faisceau) o.faisceau.rotation.y = t * 0.5; if (o.bateaux) o.bateaux.forEach((b, i) => { b.position.y = EAU_Y - 0.1 + Math.sin(t * 0.9 + i) * 0.1; b.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; });
}
// ---------- Ce qui vient d'arriver : éclats, sons, petits mots ----------
const CAUSE = { banane: 'Glissade !', coco: 'Noix de coco !', crabe: 'Pincée !', pasteque: 'PASTÈQUE !', etoile: 'Renversée !', mouette: 'Mouette !', roule: ['Ballon !', 'Rocher !', 'Bouée !'], jet: 'Geyser !', tonneau: 'Tonneau !', charge: 'Bousculée !', choc: 'Aïe !', brule: 'Trop vite !', plat: 'Figure ratée !' };
function evenements(o, s) {
  const moi = K.tele ? null : K.moi, C = o.C;
  V.ev.forEach((e) => {
    if (e[0] <= o.evN) return; o.evN = e[0]; const q = e[1], id = e[4], x = e[5], de = e[6], cle = 'e' + V.manche + '-' + e[0], a = o.t[id], X = lieuDe(C, e[2], e[3], 0.4, ici).x, Y = ici.y, Z = ici.z, pres = moi && o.t[moi] ? Math.abs(o.t[moi].s - e[2]) < 16 : true, son = (n) => { if (pres) K.son(n, cle); }, dire1 = (t, c, d) => { if (id === moi && moi) o.msg.push({ t, c: c || '#ffffff', a: s.t, d: d || 1.1 }); };
    if (q === 'touche') {
      const gros = x === 'pasteque', c = Array.isArray(CAUSE[x]) ? CAUSE[x][V.manche - 1] : CAUSE[x] || 'Aïe !'; if (a && gros) a.gros = 1; souffler(gros ? 46 : 16, X, Y + 0.3, Z, gros ? ['#ff3d5a', '#ff6a7a', '#3fae3f', '#1c1020'] : ['#ffe23a', '#ffffff', '#ff8a1f'], { v: gros ? 6 : 3.5, h: gros ? 7 : 4, t: gros ? 0.4 : 0.34, d: 0.8, e: gros ? 0 : 1 });
      dire1(c, gros ? '#ff5a6e' : '#ffe23a', gros ? 1.8 : 1.2); if (id === moi && moi) { if (de && de !== moi) o.msg.push({ t: 'par ' + K.nom(de), c: '#ffffff', a: s.t + 0.05, d: 1.4, p: 1 }); o.secoue = gros ? 0.6 : 0.35; K.vibrer(gros ? 350 : 160, cle); K.cri(gros ? 'explosion' : 'impact', cle); } else { son(gros ? 'mal' : 'coup'); if (K.tele && gros) K.cri('explosion', cle); }
      if (moi && de === moi && id !== moi) { o.msg.push({ t: 'Touché : ' + K.nom(id) + ' !', c: '#8dff6a', a: s.t, d: 1.3 }); K.son('bien', 'b' + cle); K.vibrer(70, 'b' + cle); }
    } else if (q === 'prend') { souffler(14, X, Y + 0.5, Z, ['#ffffff', x ? COQUE[x] || '#8fe8ff' : '#ffc83a', '#aef6ff'], { v: 3, h: 2.5, t: 0.24, d: 0.5, g: 2 }); if (id === moi) { K.son('top', cle); K.vibrer(40, cle); } else if (moi && o.t[moi] && Math.abs(o.t[moi].s - e[2]) < 2.2 && Math.abs(o.t[moi].y - e[3]) < 1.3) o.msg.push({ t: K.nom(id) + ' l’a eu avant toi !', c: '#ffc83a', a: s.t, d: 1.2 }); }
    else if (q === 'vise') { if (id === moi) K.son('clic', cle); }
    else if (q === 'lance') { souffler(8, X, Y + 0.4, Z, [COQUE[x] || '#ffffff', '#ffffff'], { v: 2.5, h: 2, t: 0.3, d: 0.4, g: 1 }); if (x === 'g') son('mal'); else if (id === moi) son('clic'); if (x === 'g' && id === moi) o.secoue = 0.25; }
    else if (q === 'tapis' || q === 'canon' || q === 'elan') { souffler(12, X, Y, Z, ['#aef6ff', '#29d3ff'], { v: 2.5, h: 1.5, t: 0.3, d: 0.4, g: 0 }); if (id === moi) { K.son('top', cle); if (q === 'canon') dire1('Départ canon !', '#aef6ff'); if (q === 'elan') dire1('Élan !', '#aef6ff', 0.7); } }
    else if (q === 'figure') { souffler(18, X, Y + 0.4, Z, ['#ff5fa8', '#ffd23a', '#7dff8a', '#5cc8ff'], { v: 3.5, h: 3.5, t: 0.32, d: 0.7, e: 1 }); dire1('Figure réussie !', '#ffd23a'); if (id === moi) K.son('bien', cle); }
    else if (q === 'charge') { if (id === moi) K.son('coup', cle); }
    else if (q === 'saut') { souffler(8, X, Y, Z, ['#ffffff'], { v: 2, h: 1, t: 0.25, d: 0.4, g: 1 }); if (id === moi) K.son('top', cle); }
    else if (q === 'casse') souffler(x === 'g' ? 40 : 12, X, Y + 0.2, Z, x === 'g' ? ['#ff3d5a', '#3fae3f', '#6fd84a'] : [COQUE[x] || '#ffffff', '#ffffff'], { v: x === 'g' ? 5 : 3, h: 3.5, t: 0.3, d: 0.6 });
    else if (q === 'rebond') souffler(5, X, Y, Z, ['#fff0c8'], { v: 1.5, h: 1, t: 0.22, d: 0.3 });
    else if (q === 'encre') { souffler(18, X, Y + 0.8, Z, ['#5a2ab0', '#2a1050', '#8a4be0'], { v: 2.5, h: 2.5, t: 0.4, d: 0.7 }); dire1('Encre de ' + K.nom(de) + ' !', '#c58bff'); if (id === moi) { K.cri('sursaut', cle); K.vibrer(120, cle); } }
    else if (q === 'pouf') { souffler(20, X, Y + 0.4, Z, ['#ffffff', '#8fe8ff', '#c58bff'], { v: 4, h: 2, t: 0.22, d: 0.5, g: 1 }); dire1('Bulle crevée, sauvée !', '#8fe8ff'); if (id === moi) K.son('bien', cle); }
    else if (q === 'croc') { dire1('Accrochée par ' + K.nom(de) + ' !', '#ffe9b8'); if (id === moi) K.vibrer(150, cle); }
    else if (q === 'vole') { if (de === moi && moi) o.msg.push({ t: K.nom(id) + ' te vole !', c: '#ff8a6a', a: s.t, d: 1.2 }); dire1('Volé !', '#8dff6a'); }
    else if (q === 'pique') { souffler(22, X, Y, Z, ['#ffffff', '#dfe8ff', '#fff0c8'], { v: 4, h: 3, t: 0.3, d: 0.6, g: 3 }); son('coup'); }
    else if (q === 'sauvage') { if (id === moi || K.tele) K.cri('strident', cle); }
    else if (q === 'arrive' || q === 'splash') { lieuDe(C, C.long + (q === 'arrive' ? 2.5 : 4.5), e[3], 0, ici); souffler(q === 'arrive' ? 46 : 20, ici.x, EAU_Y + 0.2, ici.z, ['#ffffff', '#aef6ff', '#5cd8ff'], { v: 3.4, h: 6, t: 0.36, d: 0.9 }); if (id === moi || K.tele && q === 'arrive') K.son(q === 'arrive' ? 'fin' : 'clic', cle); }
  });
  o.msg = o.msg.filter((m) => s.t - m.a < m.d).slice(-4);
}
// ---------- Caméras ----------
// p : { id (tortue suivie) ou rien (le peloton), fov, recul, haut, vue (mémoire de cette caméra) }
function filmer(o, s, p, dt, asp) {
  const C = o.C, c = s.camera, w = p.mem, k = w.x === undefined ? 1 : 1 - Math.exp(-dt * 9); let S, Y, re = p.recul, ha = p.haut, fov = p.fov, av = 5.5, cote = 0; const a = p.id && o.t[p.id];
  if (a && a.r) {
    S = a.s; Y = a.y; const et = a.r[5]; w.f = (w.f || 0) + ((et === 2 || et === 3 || et === 4 || et === 5 ? 1 : 0) - (w.f || 0)) * (1 - Math.exp(-dt * 6)); fov += w.f * 9; re += w.f * 0.5; if (a.r[13]) ha += 0.5;
    if (et === 10) { re -= 0.6; ha += 0.9; } if (et === 7 || V.phase === 'bilan' || V.phase === 'fin') { w.o = (w.o || 0) + dt * 0.35; const an = a.t + Math.PI * 0.85 + Math.sin(w.o) * 0.7, d = asp < 1 ? 7.6 : 6.5; lieuDe(C, S, Y, 0, la); viser(o, s, w, k * 0.4, a.x + Math.sin(an) * d, Math.max(2.2, a.py + 3.4), a.z + Math.cos(an) * d, a.x, a.py + 0.6, a.z, 50, asp); return; }
    if (V.phase === 'depart') { const u = doux3(V.reste / 3000 - (performance.now() - TV0) / 3000), an = Math.PI + u * 2.4; lieuDe(C, S, Y * 0.6, 0, la); const d = mel(re, 5, u); viser(o, s, w, w.x === undefined ? 1 : k * 0.8, la.x + Math.sin(la.t + an) * d, la.y + mel(ha, 1.7, u), la.z + Math.cos(la.t + an) * d, mel(lieuDe(C, S + 5.5, Y * 0.7, 0, ici).x, la.x, u), la.y + 0.6, mel(ici.z, la.z, u), fov, asp); return; }
  } else {
    // Le peloton de tête, et de temps en temps un plan de face
    const l = V.t.filter((r) => r[5] !== 7 && o.t[r[0]]).sort((x, y) => y[1] - x[1]).slice(0, 5), q = l.length ? l : V.t.filter((r) => o.t[r[0]]).slice(0, 4); if (!q.length) return; const g = o.t[q[0][0]]; const pr = q.filter((r) => o.t[r[0]].s > g.s - 13); S = 0; Y = 0; pr.forEach((r) => { S += o.t[r[0]].s / pr.length; Y += o.t[r[0]].y / pr.length; }); const et = Math.max(3, g.s - S + 2); re = p.recul + et * 0.7; ha = p.haut + et * 0.25; w.s = w.s === undefined ? S : w.s + (S - w.s) * (1 - Math.exp(-dt * 4)); S = w.s; cote = V.phase === 'jeu' && Math.floor(s.t / 7) % 3 === 2 && S < C.long - 30 && S > 12 ? 1 : 0;
    if (cote !== w.c) { w.c = cote; w.x = undefined; } if (cote) { lieuDe(C, S + 9, -3.2, 2.1, ici); lieuDe(C, S - 1, Y * 0.5, 0.5, la); viser(o, s, w, w.x === undefined ? 1 : k * 0.6, ici.x, ici.y, ici.z, la.x, la.y, la.z, 46, asp); return; }
  }
  if (o.m === 2 && S > 84 && S - re < 168) ha = Math.min(ha, a ? 3.3 : 3.5); const suit = a ? (asp < 1 ? 0.88 : 0.72) : 0.62; // la grotte est basse
  o.vueS = S; lieuDe(C, S - re, Y * suit, ha, ici); const X = ici.x, H = Math.max(ici.y, lieuDe(C, S, 0, ha * 0.8, la).y), Z = ici.z; lieuDe(C, S + av, Y * (suit + 0.06), 0.5, la); viser(o, s, w, w.x === undefined ? 1 : k, X, H, Z, la.x, la.y, la.z, fov, asp);
}
function viser(o, s, w, k, x, y, z, lx, ly, lz, fov, asp) {
  if (w.x === undefined || Math.hypot(w.x - x, w.z - z) > 26) { w.x = x; w.y = y; w.z = z; w.lx = lx; w.ly = ly; w.lz = lz; } else { w.x += (x - w.x) * k; w.y += (y - w.y) * k; w.z += (z - w.z) * k; w.lx += (lx - w.lx) * k; w.ly += (ly - w.ly) * k; w.lz += (lz - w.lz) * k; }
  const c = s.camera, q = w.moi ? o.secoue : 0; c.position.set(w.x + Math.sin(s.t * 71) * q, w.y + Math.sin(s.t * 83) * q, w.z); c.lookAt(w.lx, w.ly, w.lz); c.fov = fov; c.aspect = asp; c.near = 0.2; c.far = 380; c.updateProjectionMatrix(); o.ciel.position.copy(c.position);
  o.monde.children.forEach((g) => { if (!g.geometry) return; const b = g.geometry.boundingSphere || (g.geometry.computeBoundingSphere(), g.geometry.boundingSphere), p = PV || (PV = new T.Vector3()); p.copy(b.center).add(g.position); g.visible = g.rotation.y !== 0 || p.distanceTo(c.position) - b.radius < o.L.loin * 1.08; });
}
// Le partage de l'écran de la télé : combien de fenêtres, et où
function fenetres(n) { const g = n <= 1 ? [1, 1] : n === 2 ? [2, 1] : n === 3 ? [3, 1] : n === 4 ? [2, 2] : n <= 6 ? [3, 2] : n <= 8 ? [4, 2] : n === 9 ? [3, 3] : [4, 3], l = []; for (let i = 0; i < n; i++) { const r = Math.floor(i / g[0]), nr = Math.min(g[0], n - r * g[0]); l.push([(i % g[0]) / nr, r / g[1], 1 / nr, 1 / g[1]]); } return l; }
function suivis() { if (!K.tele) return [K.moi]; const h = (V.hum || []).filter((id) => V.t.some((r) => r[0] === id)); return K.social && h.length ? h : []; }
let PV = null;
function animer(o, s, dt) {
  if (!V) return; if (o.m !== V.manche || o.po !== !!HV.po) { if (HV.po) podium(o, s); else construire(o, s); o.po = !!HV.po; }
  HORL.value = s.t; if (HV.po) return animerPodium(o, s, dt);
  const R = s.rendu, e = R.domElement, asp = e.clientWidth / Math.max(1, e.clientHeight), l = suivis(); HV.vues = Math.max(1, l.length); HV.o = o; HV.s = s; o.secoue *= Math.exp(-dt * 5);
  animerChoses(o, s, dt); bouger(o, s, dt); o.omb.instanceMatrix.needsUpdate = true; evenements(o, s); envoler(dt);
  // Fluidité, sous 25 images par seconde (une télé réglée à 30 Hz n'est pas lente) : on retire les ombres, puis on dessine moins fin, par paliers. HV.q garde le palier d'une manche à l'autre.
  if (HV.q === undefined) HV.q = 0; if (HV.q > 0 && o.so.castShadow) o.so.castShadow = false;
  if (dt > 0 && dt <= 0.1) { o.len += ((dt > 1 / 25 ? 1 : 0) - o.len) * (1 - Math.exp(-dt)); if (o.len > 0.6 && s.t - o.lent > 3) { o.lent = s.t; o.len = 0; if (HV.q < 4 && ++HV.q > 1) R.setSize(Math.round(e.width * 0.8), Math.round(e.height * 0.8), false); } }
  R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = o.so.castShadow; // une seule carte d'ombres par image, même à plusieurs fenêtres
  const mul = l.length > 2; if (mul && o.so.castShadow) o.so.castShadow = false; PA.o.material.uniforms.haut.value = e.height / (l.length > 3 ? 2 : 1) * 0.8;
  if (l.length < 2) { const id = l[0], tel = !K.tele, w = o.cam.a || (o.cam.a = { moi: tel }); filmer(o, s, tel ? { id, recul: 6.3, haut: 4.3, fov: 72, mem: w } : id ? { id, recul: 6.6, haut: 3.7, fov: 58, mem: w } : { recul: 8, haut: 4.6, fov: 52, mem: w }, dt, asp); soleil(o); R.setScissorTest(false); R.setViewport(0, 0, e.width, e.height); return; }
  const f = fenetres(l.length); R.setScissorTest(true); l.forEach((id, i) => { const q = f[i], x = Math.round(q[0] * e.width), y = Math.round((1 - q[1] - q[3]) * e.height), lw = Math.round(q[2] * e.width), lh = Math.round(q[3] * e.height), a = lw / lh; filmer(o, s, { id, recul: 6.3, haut: a < 1 ? 4.2 : 3.6, fov: a < 1 ? 70 : 60, mem: o.cam[id] || (o.cam[id] = {}) }, dt, a); if (!i) soleil(o); if (l.length < 5) prenoms(o, s); R.setViewport(x, y, lw, lh); R.setScissor(x, y, lw, lh); if (i < l.length - 1) R.render(s.scene, s.camera); });
}
// À plusieurs fenêtres, chaque caméra règle les prénoms à sa distance : une tortue toute proche ne couvre pas l'image de son nom.
function prenoms(o, s) { const p = s.camera.position; Object.keys(o.t).forEach((k) => { const a = o.t[k]; if (!a.nom || !a.ns) return; const d = Math.hypot(p.x - a.x, p.z - a.z), z = borne(d / 9, 0.5, 1.5); a.nom.visible = d > 3.5 && d < 38; a.nom.scale.copy(a.ns).multiplyScalar(z); }); }
function soleil(o) { const d = o.L.dir; lieuDe(o.C, (o.vueS || 0) + 5, 0, 0, ici); o.so.target.position.set(ici.x, ici.y, ici.z); o.so.position.set(ici.x + d[0] * 32, ici.y + Math.max(0.55, d[1]) * 34, ici.z + d[2] * 32); }
// ---------- Le téléphone en mode social : ma tortue en grand, sans le circuit ----------
function podium(o, s) {
  vider(s); PA.p = null; Object.keys(o).forEach((k) => { delete o[k]; }); const L = LIEUX[V.manche - 1]; Object.assign(o, { m: V.manche, L, C: CIRCUITS[V.manche - 1], msg: [], t: {}, evN: V.ev.length ? V.ev[V.ev.length - 1][0] : 0, secoue: 0 }); s.scene.background = null; s.scene.fog = null; o.ciel = ciel(L); s.scene.add(o.ciel); s.scene.add(new T.HemisphereLight('#ffffff', '#ffd9a0', 2.3)); const so = new T.DirectionalLight('#fff4e0', 3); so.position.set(3, 6, 5); so.castShadow = true; so.shadow.mapSize.set(512, 512); const k = so.shadow.camera; k.left = k.bottom = -3; k.right = k.top = 3; s.scene.add(so);
  const f = new Forge(); f.mettre(forme('rond'), L.sol, { y: -0.25, e: [1.7, 0.5, 1.7], haut: L.sol }); f.mettre(new T.TorusGeometry(1.7, 0.12, 8, 50), L.bord[0], { y: -0.05, rx: Math.PI / 2, lueur: 0.3 }); s.scene.add(f.objet()); o.a = eleve(o, s, K.moi); o.a.g.userData.anneau && (o.a.g.userData.anneau.visible = false); poudre(s); HV.ic = icones(s);
}
function animerPodium(o, s, dt) {
  const r = V.t.filter((x) => x[0] === K.moi)[0], e = s.rendu.domElement, c = s.camera, a = o.a; HV.o = o; HV.s = s; HV.vues = 1; if (!r) return; const u = a.g.userData, et = r[5]; o.secoue *= Math.exp(-dt * 5); a.ph += dt * (r[4] * 2.6 + 0.6); a.tou = et === 1 ? a.tou + dt * 9 : a.tou * Math.exp(-dt * 10); const pas = Math.sin(a.ph), v = borne(r[4] / 4.6, 0, 1.4);
  u.na[0].rotation.set(0, -pas * 0.55 * v, 0.12 + Math.abs(Math.cos(a.ph)) * 0.2 * v); u.na[1].rotation.set(0, -pas * 0.55 * v, -0.12 - Math.abs(Math.cos(a.ph)) * 0.2 * v); u.corps.position.y = Math.abs(pas) * 0.06 * v; u.corps.rotation.z = -r[3] * 0.6; a.g.rotation.y = 0.35 - r[3] + a.tou; const aplat = et === 1 && a.gros ? 0.4 : 1; u.corps.scale.y += (aplat - u.corps.scale.y) * Math.min(1, dt * 10); if (et !== 1) a.gros = 0;
  a.bu.visible = r[10] > 0; const it = r[8]; a.ob.visible = !!it; if (it) { if (a.k !== it) { a.k = it; a.ob.geometry = objet(it); } a.ob.scale.setScalar(0.75); a.ob.position.y = 1.25 + Math.sin(s.t * 3) * 0.05; a.ob.rotation.y = s.t * 1.6; }
  if (et === 2) souffler(1, 0, 0.3, -0.7, ['#ffef6a', '#ff8a1f', '#ff3d1f'], { v: 0.6, h: 0.8, t: 0.4, d: 0.5, g: -1.5, z: -2 }); else if (et === 3) souffler(1, 0, 0.6, 0, ['#ff5fa8', '#ffd23a', '#7dff8a'], { v: 1.5, h: 2, t: 0.3, d: 0.6, e: 1 });
  V.ev.forEach((q) => { if (q[0] <= o.evN) return; if (q[1] === 'touche' && q[4] === K.moi && q[5] === 'pasteque') a.gros = 1; }); evenements(o, s); envoler(dt); PA.o.material.uniforms.haut.value = e.height; c.position.set(Math.sin(s.t * 71) * o.secoue * 0.4, 1.9 + Math.sin(s.t * 83) * o.secoue * 0.4, 4.4); c.lookAt(0, 0.62, 0); c.fov = 40; c.aspect = e.clientWidth / Math.max(1, e.clientHeight); c.updateProjectionMatrix(); s.rendu.setScissorTest(false); s.rendu.setViewport(0, 0, e.width, e.height);
}

// ---------- L'affichage posé sur la 3D ----------
const POL = () => HV.pol || (HV.pol = K.couleur('police') || 'sans-serif');
function mot(c, t, x, y, taille, col, o) { o = o || {}; c.font = '900 ' + taille + 'px ' + POL(); c.textAlign = o.al || 'center'; c.textBaseline = 'middle'; if (o.max) { const l = c.measureText(t).width; if (l > o.max) { taille = Math.floor(taille * o.max / l); c.font = '900 ' + taille + 'px ' + POL(); } } c.lineJoin = 'round'; c.lineWidth = Math.max(4, taille * 0.2); c.strokeStyle = o.trait || 'rgba(20,8,48,.9)'; c.strokeText(t, x, y); c.fillStyle = col || '#fff'; c.fillText(t, x, y); }
function pastille(c, x, y, l, h, r, col) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + l, y, x + l, y + h, r); c.arcTo(x + l, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + l, y, r); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } }
const RANG = (n) => (n === 1 ? '1er' : n + 'e'), CRANG = ['#ffd23a', '#e8f0ff', '#ffa45c'];
const ligneDe = (id) => V.t.filter((r) => r[0] === id)[0];
// Le trajet : une ligne, les tremplins, et chaque tortue à sa place
function trajet(c, x, y, l, t, moi) {
  const C = CIRCUITS[V.manche - 1]; pastille(c, x - 6, y - 7, l + 12, 14, 7, 'rgba(20,8,48,.6)'); pastille(c, x, y - 3, l, 6, 3, 'rgba(255,255,255,.75)'); C.tremplins.forEach((r) => { c.fillStyle = '#ff8a1f'; c.fillRect(x + l * r / C.long - 3, y - 6, 6, 12); }); c.font = Math.round(t * 1.1) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🌊', x + l + t * 0.75, y + 1);
  V.t.slice().sort((a, b) => (b[0] === moi ? -1 : a[0] === moi ? 1 : b[7] - a[7])).forEach((r) => { const j = K.joueur(r[0]), px = x + l * Math.min(1, r[1] / C.long), e = r[0] === moi ? t * 1.3 : t; c.beginPath(); c.arc(px, y, e / 2, 0, 7); c.fillStyle = r[0] === moi ? '#ffffff' : '#241048'; c.fill(); c.lineWidth = e * 0.12; c.strokeStyle = j.couleur; c.stroke(); c.font = Math.round(e * 0.62) + 'px sans-serif'; c.fillStyle = '#fff'; c.fillText(j.emoji, px, y + e * 0.04); });
}
function encre(c, L, H, r, g) {
  if (!r || !r[11]) return; const f = Math.min(1, r[11] / 0.8); c.globalAlpha = f * 0.93;
  for (let i = 0; i < 8; i++) {
    const x = L * (i + 0.5 + (alea1(i * 3.1 + g) - 0.5) * 0.7) / 8, y = H * (0.2 + 0.42 * alea1(i * 7.7 + g)), t = Math.min(L * 0.8, H) * (0.065 + alea1(i * 1.9 + g) * 0.055), co = (1.2 + alea1(i * 5 + g) + (1 - f)) * t; c.fillStyle = i % 3 ? '#2a1050' : '#4a2190'; c.beginPath();
    for (let k = 0; k <= 48; k++) { const a = k / 48 * 6.283, q = t * (1 + 0.16 * Math.sin(a * 5 + i) + 0.09 * Math.sin(a * 8 + i * 2)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill();
    c.beginPath(); c.moveTo(x - t * 0.3, y + t * 0.6); c.quadraticCurveTo(x - t * 0.1, y + t, x - t * 0.1, y + co); c.arc(x, y + co, t * 0.15, Math.PI, 0, true); c.quadraticCurveTo(x + t * 0.1, y + t, x + t * 0.3, y + t * 0.6); c.fill(); [0, 1, 2].forEach((k) => { const a = alea1(i * 11 + k + g) * 6.283; c.beginPath(); c.arc(x + Math.cos(a) * t * 1.45, y + Math.sin(a) * t * 1.4, t * (0.09 + 0.07 * k), 0, 7); c.fill(); }); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(x - t * 0.35, y - t * 0.4, t * 0.26, t * 0.13, -0.6, 0, 7); c.fill();
  } c.globalAlpha = 1;
}
function vitesse(c, L, H, r, t) { if (!r || r[5] !== 2 && r[5] !== 3 && r[5] !== 4) return; c.strokeStyle = r[5] === 2 ? 'rgba(255,200,90,.75)' : 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + alea1(i + Math.floor(t * 14)) * 0.4, d = 0.62 + alea1(i * 3 + Math.floor(t * 14)) * 0.18; c.moveTo(L / 2 + Math.cos(a) * L * d, H * 0.45 + Math.sin(a) * H * d * 0.75); c.lineTo(L / 2 + Math.cos(a) * L * 0.95, H * 0.45 + Math.sin(a) * H * 0.75); } c.stroke(); }
// Ce qui menace une tortue maintenant : [texte, couleur]
function menace(r) {
  if (!r || r[5] === 7) return null; const C = CIRCUITS[V.manche - 1], h = heure();
  const m = V.mou.filter((x) => x[4] === r[0])[0]; if (m) return [m[5] ? 'BOUGE !' : 'MOUETTE SUR TOI', '#ff5a6e', m[5]];
  const b = V.vol.filter((x) => x[2] < r[1] && r[1] - x[2] < 16 && (x[5] === r[0] || Math.abs(x[3] - r[2]) < 1.6))[0]; if (b) return ['DERRIÈRE TOI !', '#ff8a1f', 1];
  for (const q of C.roule) { const u = rouleur(q, h); if (u.vu && q[0] - r[1] > 0 && q[0] - r[1] < 11) return [['BALLON', 'ROCHER', 'BOUÉE'][V.manche - 1] + (u.sens > 0 ? ' →' : ' ←'), '#ffd23a']; } return null;
}
const ETAT = (r) => (r[5] === 10 ? ['Vise, puis TIRE !', '#8dff6a'] : r[5] === 8 ? ['Hameçon !', '#ffe9b8'] : r[13] && !r[16] ? ['FIGURE !', '#ffd23a'] : null);
// Télé : une fenêtre par joueur en mode social, sinon le peloton filmé comme à la télé
function voileTele(c) {
  c.clearRect(0, 0, 1600, 900); const o = HV.o; if (!V || !o || !o.cam) return; const l = suivis(), t = HV.s.t, jeu1 = V.phase === 'jeu' || V.phase === 'depart';
  if (l.length > 1) fenetres(l.length).forEach((q, i) => {
    const id = l[i], j = K.joueur(id), r = ligneDe(id), x = q[0] * 1600, y = q[1] * 900, L = q[2] * 1600, H = q[3] * 900, k = Math.min(1.25, Math.max(0.55, Math.min(L / 640, H / 440))); if (!r) return; c.save(); c.beginPath(); c.rect(x, y, L, H); c.clip(); c.translate(x, y); vitesse(c, L, H, r, t); encre(c, L, H, r, +id || 1);
    c.strokeStyle = j.couleur; c.lineWidth = 10; c.strokeRect(3, 3, L - 6, H - 6); const b = H - 16 * k, haut = i < fenetres(l.length).filter((z) => z[1] === 0).length ? 84 : 20;
    if (jeu1) { mot(c, RANG(r[7]), 22 * k + 40 * k, b - 46 * k, 84 * k, CRANG[r[7] - 1] || '#ffffff'); pastille(c, 18 * k, b - 4 * k - 0, 1, 1, 0); objets2(c, L - 20 * k, b, 104 * k, r); }
    pastille(c, L / 2 - 105 * k, H - 52 * k, 210 * k, 40 * k, 20 * k, 'rgba(20,8,48,.78)'); mot(c, j.emoji + ' ' + j.nom, L / 2, H - 31 * k, 27 * k, j.couleur, { max: 190 * k });
    const e = r[5] === 1 ? ['TOUPIE ' + r[6].toFixed(1).replace('.', ','), '#ffe23a'] : r[5] === 7 ? ['À LA MER !', '#aef6ff'] : menace(r) || ETAT(r); if (e && V.phase === 'jeu') mot(c, e[0], L / 2, haut + 34 * k + (e[2] ? Math.sin(t * 30) * 4 : 0), 46 * k, e[1], { max: L - 40 }); c.restore();
  });
  else {
    const seul = l.length ? ligneDe(l[0]) : null; if (seul) { vitesse(c, 1600, 900, seul, t); encre(c, 1600, 900, seul, 1); }
    // Classement en direct, à gauche
    const q = V.t.slice().sort((a, b) => a[7] - b[7]), n = q.length, h = Math.min(62, 640 / n); if (V.phase === 'jeu') q.forEach((r, i) => { const j = K.joueur(r[0]), y = 130 + i * h, k = 'cl' + r[0], Y = K.doux(k, y, 400); pastille(c, 26, Y, 268, h - 7, 14, 'rgba(20,8,48,.72)'); c.fillStyle = j.couleur; c.fillRect(26, Y + 8, 6, h - 23); mot(c, String(r[7]), 58, Y + h / 2 - 3, h * 0.56, CRANG[r[7] - 1] || '#fff'); mot(c, j.emoji + ' ' + j.nom, 84, Y + h / 2 - 3, h * 0.44, '#ffffff', { al: 'left', max: 138 }); if (r[5] === 7) mot(c, '🌊', 266, Y + h / 2 - 3, h * 0.5); else icone(c, r[8], 262, Y + h / 2 - 3, h * 0.86); });
  }
  if (jeu1) trajet(c, 250, 58, 1100, V.t.length > 8 ? 40 : 48, null);
  if (V.phase === 'jeu' && V.reste < 15000) mot(c, String(Math.max(0, Math.ceil((V.reste - (performance.now() - TV0)) / 1000))), 1500, 66, 74, '#ff5a6e');
}
function objets2(c, x, y, t, r) { // la main, et la réserve plus petite derrière
  c.save(); if (r[9]) { pastille(c, x - t * 1.62, y - t * 0.66, t * 0.62, t * 0.62, t * 0.16, 'rgba(20,8,48,.7)'); icone(c, r[9], x - t * 1.31, y - t * 0.35, t * 0.56); } pastille(c, x - t, y - t, t, t, t * 0.22, 'rgba(20,8,48,.7)'); c.lineWidth = t * 0.05; c.strokeStyle = r[8] ? '#ffd23a' : 'rgba(255,255,255,.35)'; c.stroke(); if (r[8]) icone(c, r[8], x - t / 2, y - t / 2, t * 0.94); c.restore();
}
// Téléphone : tout ce qui se lit, au-dessus de la 3D
function voileTel(c) {
  const o = HV.o, e = c.canvas, L = 450, H = 450 * e.clientHeight / Math.max(1, e.clientWidth), S = K.social; c.save(); c.scale(1, 760 / H); c.clearRect(0, 0, L, H); const r = V && ligneDe(K.moi); if (!r || !HV.s) { c.restore(); return; } const t = HV.s.t, jeu1 = V.phase === 'jeu';
  if (!S) { vitesse(c, L, H, r, t); encre(c, L, H, r, 3); } trajet(c, 34, 30, 362, 28, K.moi);
  if (jeu1 || V.phase === 'depart') { mot(c, RANG(r[7]), 16, 82, 62, CRANG[r[7] - 1] || '#fff', { al: 'left' }); mot(c, 'sur ' + V.t.length, 18, 122, 20, '#ffffff', { al: 'left' }); if (jeu1 && V.reste < 15000) mot(c, String(Math.max(0, Math.ceil((V.reste - (performance.now() - TV0)) / 1000))), L - 40, 84, 54, '#ff5a6e'); }
  const y0 = S ? H * 0.4 : H * 0.3; if (jeu1 && o) {
    const m = menace(r) || ETAT(r); if (r[5] === 1) { const u = r[6]; pastille(c, 125, y0 + 34, 200, 16, 8, 'rgba(20,8,48,.7)'); pastille(c, 127, y0 + 36, 196 * borne(u / 3.6, 0.06, 1), 12, 6, '#ffe23a'); } else if (m) mot(c, m[0], L / 2, 158 + (m[2] ? Math.sin(t * 30) * 3 : 0), 36, m[1], { max: 400 });
    o.msg.forEach((q, i) => { const u = (t - q.a) / q.d, k = u < 0.12 ? 0.5 + u * 5 : 1; if (u < 0) return; c.globalAlpha = Math.min(1, (1 - u) * 3); mot(c, q.t, L / 2, y0 - 4 - (o.msg.length - 1 - i) * 42 - u * 14, (q.p ? 28 : 40) * k, q.c, { max: 420 }); c.globalAlpha = 1; });
    if (r[4] < 0.6 && r[5] !== 1 && r[5] !== 10 && !HV.tenu) mot(c, 'Pose le pouce pour courir', L / 2, H * 0.56, 27, '#ffffff', { max: 400 });
  }
  if (V.phase === 'depart') { pastille(c, 40, 128, 370, 92, 24, 'rgba(20,8,48,.72)'); mot(c, 'Manche ' + V.manche + '/3', L / 2, 150, 26, '#ffffff'); mot(c, V.nom, L / 2, 188, 42, '#ffd23a', { max: 420 }); mot(c, 'Pose le pouce juste avant GO :', L / 2, H * 0.76, 24, '#aef6ff', { max: 420 }); mot(c, 'départ canon !', L / 2, H * 0.76 + 30, 28, '#ffd23a'); }
  c.restore();
}
// Les deux boutons, dessinés : l'objet (avec la réserve) et la charge, qui devient « Figure » en l'air
function boutonObjet(c) {
  c.clearRect(0, 0, 200, 200); const r = V && ligneDe(K.moi); if (!r) return; const t = HV.s ? HV.s.t : 0, it = r[8], v = r[5] === 10, ok = it && it !== '?' && r[5] !== 1; pastille(c, 12, 26, 162, 162, 40, v ? '#ff3040' : ok ? '#ffd23a' : 'rgba(20,8,48,.62)'); c.lineWidth = 7; c.strokeStyle = ok || v ? '#ffffff' : 'rgba(255,255,255,.4)'; c.stroke();
  if (it) { const b = ok ? 1 + Math.sin(t * 5) * 0.03 : 0.92; if (it === '?') { const k = ORDRE[Math.floor(t * 14) % 10]; icone(c, k, 93, 100, 130); } else icone(c, it, 93, v ? 88 : 98, 138 * b); if (v) mot(c, 'TIRE !', 93, 160, 36, '#ffffff'); } else mot(c, 'objet', 93, 108, 28, 'rgba(255,255,255,.75)');
  if (r[9]) { c.beginPath(); c.arc(160, 40, 36, 0, 7); c.fillStyle = '#241048'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke(); icone(c, r[9] === '?' ? ORDRE[Math.floor(t * 14) % 10] : r[9], 160, 40, 60); }
}
function boutonCharge(c) {
  c.clearRect(0, 0, 200, 200); const r = V && ligneDe(K.moi); if (!r) return; const air = r[13] && !r[16], ok = (air || !r[12]) && r[5] !== 1 && r[5] !== 10; c.beginPath(); c.arc(100, 100, 84, 0, 7); c.fillStyle = air ? '#ff3da0' : ok ? '#19b8ff' : 'rgba(20,8,48,.62)'; c.fill(); c.lineWidth = 8; c.strokeStyle = ok ? '#ffffff' : 'rgba(255,255,255,.35)'; c.stroke(); if (!ok && r[12]) { c.beginPath(); c.arc(100, 100, 84, -1.571, -1.571 + 6.283 * (1 - r[12] / 6)); c.strokeStyle = '#19b8ff'; c.stroke(); } mot(c, air ? 'FIGURE' : 'CHARGE', 100, 104, 38, ok ? '#ffffff' : 'rgba(255,255,255,.6)', { max: 150 });
}
function monter3d(s) { T = s.THREE; s.rendu.toneMapping = T.NoToneMapping; return {}; }
function ecran(vue, kit) {
  const h = kit.h; V = vue; K = kit; TV0 = performance.now(); const fin = vue.phase === 'bilan' || vue.phase === 'fin', moi = !kit.tele && vue.t.filter((r) => r[0] === kit.moi)[0]; HV.po = !kit.tele && kit.social;
  if (HV.at !== vue.annonce) { HV.at = vue.annonce; HV.an = performance.now(); }
  if (kit.tele) return h('div.plein', {}, kit.scene3d('jeu', 1600, 900, monter3d, animer), h('div.voile', {}, kit.toile('voile', 1600, 900, voileTele)), h('div.haut', {}, fin ? null : kit.temps(vue.reste, vue.total)), h('div.bas', {}, fin || suivis().length > 1 || performance.now() - HV.an > 3500 ? null : h('div.annonce', {}, vue.annonce)), vue.phase === 'depart' ? kit.depart(vue.reste) : null, fin && vue.bilan ? h('div.sur', {}, kit.bilan(vue.bilan)) : null);
  const arrive = moi && moi[5] === 7, joue = moi && !fin && !arrive;
  if (kit.son && vue.phase === 'jeu' && vue.annonce) kit.son('top', 'an' + vue.annonce);
  if (vue.phase === 'jeu') kit.vibrer(60, 'go' + vue.manche);
  return h('div.course' + (kit.social ? '.social.perso' : ''), {},
    h('div.monde', {}, kit.scene3d('jeu', 900, 1520, monter3d, animer)), h('div.voile', {}, kit.toile('voile', 450, 760, voileTel)),
    joue ? h('div.pad', {}, kit.manche('cap', function (x, y) { const go = this && this.classList && this.classList.contains('tenu') || x || y ? 1 : 0; HV.tenu = go; return { type: 'cap', x: go ? Math.max(-1, Math.min(1, x * 1.15)) : 0, go, f: y > 0.72 && Math.abs(x) < 0.6 ? 1 : 0 }; }, { flottant: true })) : null,
    joue ? h('div.objet', {}, kit.toile('objet', 200, 200, boutonObjet, (x, y, q) => (q === 'debut' ? { type: 'objet' } : null))) : null,
    joue ? h('div.charge', {}, kit.toile('charge', 200, 200, boutonCharge, (x, y, q) => (q === 'debut' ? { type: 'charge' } : null))) : null,
    arrive && !fin ? h('div.mer', {}, h('div.etat', {}, 'À la mer, ' + RANG(moi[7]) + ' !'), kit.bouton('Éclabousse !', { type: 'splash' }, { classe: 'principal', icone: '💦' })) : null,
    vue.phase === 'depart' ? kit.depart(vue.reste) : null, fin && vue.bilan ? h('div.sur', {}, kit.bilan(vue.bilan)) : null);
}
