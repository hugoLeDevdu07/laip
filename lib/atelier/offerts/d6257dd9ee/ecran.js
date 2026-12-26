// Sprint Hurlant, l'écran : six lieux en 3D, dessinés par le code, sans aucune image.
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const echelle = (p, x) => { let a = 0; for (let k = 0; k < p.f.length - 1; k++) { a += p.f[k]; if (x >= a && x < a + p.e) return true; a += p.e; } return false; };
const zone = (p, x) => p.c && x >= p.c ? 'c' : echelle(p, x) ? 'e' : p.o && x >= p.o[0] && x < p.o[1] ? 'o' : p.q && x >= p.q[0] && x < p.q[1] ? 'f' : 'p';
function segs(p) { const s = []; let a = 0; p.f.forEach((l, k) => { s.push({ k, a, b: a + l, e: 0 }); a += l; if (k < p.f.length - 1) { s.push({ k, a, b: a + p.e, e: 1 }); a += p.e; } }); return s; }
// Le lieu vu de côté : trois étages de 26 unités de long, hauts de 3,92 ; les échelles sont aux deux bouts. La côte monte de 2 unités.
const DEMI = 13, ECH = 14.5, HET = 3.92, COTE = 2;
// Où est le mètre x de la piste : { x, y, dir (1 vers la droite), ech (sur une échelle), k (étage) }.
function lieu(p, x) {
  const S = segs(p); let s = S[S.length - 1]; for (let i = 0; i < S.length; i++) if (x < S[i].b) { s = S[i]; break; }
  const u = borne((x - s.a) / (s.b - s.a), 0, 1), dir = s.k % 2 ? -1 : 1;
  if (s.e) return { x: dir * ECH, y: s.k * HET + u * HET, dir, ech: 1, k: s.k };
  return { x: dir * (-DEMI + 2 * DEMI * u), y: s.k * HET + (p.c && x > p.c ? (x - p.c) / (s.b - p.c) * COTE : 0), dir, ech: 0, k: s.k };
}
// ---------- Outils de dessin ----------
// Une seule matière pour presque tout : chaque sommet porte sa couleur, sa lueur, son balancement au vent et son vernis.
// Des centaines de formes fondues ensemble ne coûtent alors qu'un appel de dessin.
let T = null; // three.js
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
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; if (aux.y > 0.0) { float ph = position.x * 0.35 + position.z * 0.3; transformed.x += sin(horl * 1.7 + ph) * aux.y; transformed.z += cos(horl * 1.3 + ph * 1.4) * aux.y * 0.7; if (aux.y > 1.0) { transformed.x = position.x; transformed.z = position.z; float am = mod(aux.y - 1.0, 2.0), nu = floor((aux.y - 1.0) * 0.5); transformed.y += abs(sin(horl * (4.5 + fract(nu * 0.37) * 3.0) + nu * 1.9)) * am * 2.2; } }');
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
  else if (nom === 'hexa') { g = new T.CylinderGeometry(1, 1, 1, 6).toNonIndexed(); g.computeVertexNormals(); }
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

// ---------- Matières vivantes ----------
const BRUIT = 'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return br(p)*0.55+br(p*2.1+7.0)*0.3+br(p*4.3+3.0)*0.15;}';
const SOMMETS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Eau, lave, liquide des cuves, aurore : un même courant de bruit à trois couleurs. o : { c: [creux, plein, écume], ex, ey, v (vitesse), a (opacité), bord, plus (additif) }
function flux(o) {
  const m = new T.ShaderMaterial({ transparent: o.a !== undefined || !!o.bord || !!o.plus, depthWrite: !(o.a !== undefined || o.bord || o.plus), side: T.DoubleSide, blending: o.plus ? T.AdditiveBlending : T.NormalBlending,
    uniforms: { h: HORL, ca: { value: new T.Color(o.c[0]) }, cb: { value: new T.Color(o.c[1]) }, cc: { value: new T.Color(o.c[2]) }, e: { value: new T.Vector2(o.ex || 4, o.ey || 4) }, v: { value: o.v === undefined ? 1 : o.v }, a: { value: o.a === undefined ? 1 : o.a }, b: { value: o.bord || 0 } },
    vertexShader: SOMMETS, fragmentShader: BRUIT + 'varying vec2 vUv; uniform float h, v, a, b; uniform vec3 ca, cb, cc; uniform vec2 e; void main(){ vec2 p = vUv * e; float n = fb(p + vec2(0.35 * br(p * 0.7 + h * 0.2), h * v)); vec3 c = mix(ca, cb, smoothstep(0.25, 0.6, n)); c = mix(c, cc, smoothstep(0.62, 0.78, n)); float k = b > 0.0 ? smoothstep(0.0, b, vUv.x) * smoothstep(0.0, b, 1.0 - vUv.x) * smoothstep(0.0, b, vUv.y) * smoothstep(0.0, b, 1.0 - vUv.y) : 1.0; gl_FragColor = vec4(c, a * k * (b > 0.5 ? n * 1.5 : 1.0)); \n#include <colorspace_fragment>\n }' });
  return m;
}
// Le rideau électrique d'une barrière. etat : 1 orange, 2 surtension rouge, 0 coupé.
function rideau() {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { h: HORL, c: { value: new T.Color('#ff8a1e') }, f: { value: 1 }, g: { value: 0 } }, vertexShader: SOMMETS,
    fragmentShader: BRUIT + 'varying vec2 vUv; uniform float h, f, g; uniform vec3 c; void main(){ float t = floor(h * 22.0), l = 0.0; for (int i = 0; i < 3; i++) { float q = float(i), x = 0.5 + (br(vec2(vUv.y * 7.0 + q * 9.0, t * 1.7 + q * 5.0 + g)) - 0.5) * 0.85; l += 0.035 / (abs(vUv.x - x) + 0.012); } l = min(l, 3.0) * f; vec3 k = mix(vec3(0.05, 0.01, 0.12), c, clamp(l, 0.0, 1.0)) + vec3(1.0) * clamp(l - 1.3, 0.0, 1.0); gl_FragColor = vec4(k, clamp(0.5 + l * 0.6, 0.0, 1.0) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x)); \n#include <colorspace_fragment>\n }' });
}
// Poussière, lucioles, bulles, neige ou braises : des points qui dérivent dans une boîte. o : { n, c, t (taille), v: [vx, vy, vz], b: [l, h, p], o: [x, y, z], s (balancement), sc (scintille), plus }
function particules(s, o) {
  const g = new T.BufferGeometry(), P = new Float32Array(o.n * 3), A = new Float32Array(o.n); for (let i = 0; i < o.n; i++) { P[i * 3] = alea1(i * 3.1) * o.b[0]; P[i * 3 + 1] = alea1(i * 5.7 + 2) * o.b[1]; P[i * 3 + 2] = alea1(i * 7.3 + 4) * o.b[2]; A[i] = alea1(i * 1.9 + 8); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('al', new T.BufferAttribute(A, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.plus ? T.AdditiveBlending : T.NormalBlending, uniforms: { h: HORL, c: { value: new T.Color(o.c) }, t: { value: o.t }, v: { value: new T.Vector3(...o.v) }, b: { value: new T.Vector3(...o.b) }, d: { value: new T.Vector3(...o.o) }, s: { value: o.s || 0 }, sc: { value: o.sc || 0 }, px: { value: 900 } },
    vertexShader: 'attribute float al; uniform float h, t, s, px, sc; uniform vec3 v, b, d; varying float k; void main(){ vec3 q = mod(position + v * h * (0.6 + 0.8 * al), b) - b * 0.5 + d; q.x += sin(h * (0.6 + al) + al * 40.0) * s; q.z += cos(h * (0.5 + al) + al * 30.0) * s * 0.5; k = mix(1.0, 0.5 + 0.5 * sin(h * (2.0 + al * 4.0) + al * 60.0), sc); vec4 w = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * w; gl_PointSize = t * (0.5 + al) * px / -w.z; }',
    fragmentShader: 'uniform vec3 c; varying float k; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(c, k * smoothstep(0.5, 0.15, r)); \n#include <colorspace_fragment>\n }' });
  const q = new T.Points(g, m); q.frustumCulled = false; q.onBeforeRender = (r) => { m.uniforms.px.value = r.domElement.height * (s.camera.fov < 35 ? 1.9 : 1.4); }; return q;
}
// Le ciel : un grand fond peint, du haut vers le bas, avec un soleil ou une lueur. st : [hauteur 0 à 1, couleur], du bas vers le haut
function ciel(st, so) {
  const g = new T.PlaneGeometry(260, 120, 26, 40), P = g.attributes.position, C = [], a = new T.Color(), S = so ? new T.Color(so.c) : null;
  for (let i = 0; i < P.count; i++) { const u = P.getY(i) / 120 + 0.5; let k = 0; while (k < st.length - 2 && u > st[k + 1][0]) k++; a.copy(coul(st[k][1])).lerp(coul(st[k + 1][1]), borne((u - st[k][0]) / (st[k + 1][0] - st[k][0]), 0, 1)); if (S) { const d = Math.hypot(P.getX(i) - so.x, P.getY(i) - so.y); a.lerp(S, 0.75 * Math.exp(-d * d / (so.r * so.r))); } C.push(a.r, a.g, a.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false })); m.position.set(0, 8, -75); m.renderOrder = -5; return m;
}
function plan(l, h, mat, x, y, z, ry, rx) { const m = new T.Mesh(new T.PlaneGeometry(l, h), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); return m; }
// Des rais de lumière, plus clairs en haut
function rais(c, a, l) { const g = new T.Group(), m = flux({ c: [c, c, c], ex: 3, ey: 0.4, v: 0.05, a, bord: 0.51, plus: 1 }); l.forEach((q) => { const p = plan(q[3], q[4], m, q[0], q[1], q[2]); p.rotation.z = q[5]; g.add(p); }); return g; }
// Un pan de roche bosselé, face à nous
function paroi(F, x0, x1, y0, y1, z, amp, c0, c1, nx, ny, o) {
  const g = new T.PlaneGeometry(x1 - x0, y1 - y0, nx, ny), P = g.attributes.position; o = o || {}; const k = o.k || 0.7;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) + (x0 + x1) / 2, y = P.getY(i) + (y0 + y1) / 2; P.setXYZ(i, x, y, z + (bruit(x * k + 31, y * k * 1.2 + 17) - 0.5) * 2 * amp + (bruit(x * k * 2.7, y * k * 2.9 + 5) - 0.5) * amp * 0.7); }
  const h = g.toNonIndexed(); h.computeVertexNormals(); F.mettre(h, c0, { peindre: (x, y, zz, c) => { c.lerp(coul(c1), borne(bruit(x * 0.9 + 4, y * 1.3 + 8) * 1.4 - 0.2, 0, 1)); if (o.peindre) o.peindre(x, y, zz, c); } });
}
// ---------- Accessoires partagés ----------
const boite = (F, x, y, z, l, h, p, c, o) => F.mettre(forme('boite'), c, Object.assign({ x, y, z, e: [l, h, p] }, o));
const boule = (F, x, y, z, r, c, o) => F.mettre(forme('bille'), c, Object.assign({ x, y, z, e: r }, o));
const tube = (F, x, y, z, r, h, c, o) => F.mettre(forme('tube'), c, Object.assign({ x, y, z, e: [r, h, r] }, o));
const rond = (F, x, y, z, r, h, c, o) => F.mettre(forme('rond'), c, Object.assign({ x, y, z, e: [r, h, r] }, o));
const cone = (F, x, y, z, r, h, c, o) => F.mettre(forme('cone'), c, Object.assign({ x, y, z, e: [r, h, r] }, o));
const roc = (F, x, y, z, e, c, o) => F.mettre(forme('roc'), c, Object.assign({ x, y, z, e, ry: x * 3 + z }, o));
const cristal = (F, x, y, z, e, c, o) => F.mettre(forme('cristal'), c, Object.assign({ x, y, z, e, lueur: 0.35, vernis: 1 }, o));
// Une feuille pliée, longue de 1, qui part vers +z
function feuille() {
  if (FORMES.feuille) return FORMES.feuille; const g = new T.PlaneGeometry(0.34, 1, 2, 6), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const v = P.getY(i) + 0.5, x = P.getX(i) * (Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.12)) + 0.05); P.setXYZ(i, x, 0.45 * Math.sin(v * 2.4) - Math.abs(x) * 0.5, v); }
  const a = g.toNonIndexed(), b = a.clone(), Q = b.attributes.position; for (let i = 0; i < Q.count; i += 3) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i); Q.setXYZ(i, Q.getX(i + 1), Q.getY(i + 1) - 0.004, Q.getZ(i + 1)); Q.setXYZ(i + 1, x, y - 0.004, z); }
  a.computeVertexNormals(); b.computeVertexNormals(); const f = new Forge(); f.mettre(a, '#ffffff'); f.mettre(b, '#ffffff'); return FORMES.feuille = f.geo();
}
function touffe(F, x, y, z, n, t, c, h, o) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + x; F.mettre(feuille(), c, Object.assign({ x, y, z, ry: a, rx: -0.5 - 0.5 * alea1(i + x * 7), e: t * (0.75 + 0.5 * alea1(i * 3 + z)), haut: h, vent: 0.05 }, o)); } }
function palmier(F, x, y, z, t, c1, c2) { F.mettre(tuyau([[0, 0, 0], [0.15 * t, t * 1.2, 0], [0.5 * t, t * 2.2, 0], [0.95 * t, t * 3, 0]], (u) => 0.16 * t * (1 - u * 0.45), 7, 10), '#8a5a3c', { x, y, z, haut: '#c08a5a' }); for (let i = 0; i < 9; i++) F.mettre(feuille(), c1, { x: x + 0.95 * t, y: y + 3 * t, z, ry: i * 0.698, rx: -0.15 - (i % 3) * 0.22, e: [t * 1.6, t * 1.5, t * 1.9], haut: c2, vent: 0.1 }); boule(F, x + 0.9 * t, y + 2.85 * t, z + 0.15 * t, 0.18 * t, '#7a4a28'); }
function liane(F, x, y, z, l, c) { F.mettre(tuyau([[0, 0, 0], [0.12, -l * 0.35, 0.06], [-0.08, -l * 0.7, 0], [0.05, -l, 0.05]], 0.045, 4, 8), c, { x, y, z, vent: 0.0 }); for (let i = 1; i < l * 2.4; i++) F.mettre(feuille(), c, { x, y: y - i * 0.4, z: z + 0.04, ry: i * 2.4, rx: 0.9, e: 0.42, haut: '#b8f07a' }); }
function torche(F, G, x, y, z, c) { tube(F, x, y, z, 0.06, 0.7, '#5a3820'); F.mettre(forme('cone'), '#8a6a3a', { x, y: y + 0.4, z, e: [0.16, 0.3, 0.16], rx: Math.PI }); cone(G, x, y + 0.78, z, 0.15, 0.55, c || '#ffb02e', { lueur: 1.6, vent: 0.07, haut: '#fff1a0' }); }
function pilier(F, x, y, z, r, h, c, d) { rond(F, x, y + h / 2, z, r, h, c); rond(F, x, y + 0.14, z, r * 1.35, 0.28, d || c); rond(F, x, y + h - 0.14, z, r * 1.35, 0.28, d || c); }
function fenetre(F, G, x, y, z, l, h, cadre, c, c2) { boite(F, x, y, z, l + 0.24, h + 0.24, 0.14, cadre); boite(G, x, y, z + 0.06, l, h, 0.05, c, { lueur: 0.85, haut: c2 }); boite(F, x, y, z + 0.1, 0.07, h, 0.05, cadre); boite(F, x, y, z + 0.1, l, 0.07, 0.05, cadre); }
function bulle(F, x, y, z, t, c, ye) { const w = 1.12 + 2 * Math.round(x + 24); boule(F, x, y, z, t, c, { vent: w, ventBas: 1 }); boule(F, x - t * 0.35, y + t * 0.3, z + t * 0.85, t * 0.17, ye || '#1a1426', { vent: w, ventBas: 1 }); boule(F, x + t * 0.35, y + t * 0.3, z + t * 0.85, t * 0.17, ye || '#1a1426', { vent: w, ventBas: 1 }); }
// Le public, au premier plan : des petites têtes qui sautent, aux couleurs du lieu. chapeau(F, x, y, z, t, i) les habille
function public3(F, cs, chapeau) { for (let i = 0; i < 40; i++) { const x = -19.5 + i + alea1(i) * 0.5, z = 3.1 + (i % 3) * 0.75, t = 0.42 + alea1(i * 7) * 0.12, y = -1.2 - (i % 3) * 0.24; bulle(F, x, y, z, t, cs[i % cs.length]); if (chapeau) chapeau(F, x, y, z, t, i); } }
// ---------- Ce qui se joue ----------
function pile3() { const f = new Forge(); rond(f, 0, 0, 0, 0.3, 0.85, '#0d6a2c'); rond(f, 0, -0.16, 0, 0.315, 0.5, '#3bff6e', { lueur: 1.1 }); rond(f, 0, 0.48, 0, 0.12, 0.14, '#eafff0'); f.mettre(forme('tore'), '#eafff0', { y: 0.4, rx: Math.PI / 2, e: 0.29 }); f.mettre(forme('tore'), '#eafff0', { y: -0.42, rx: Math.PI / 2, e: 0.29 }); boite(f, 0.06, -0.06, 0.32, 0.12, 0.3, 0.04, '#ffffff', { rz: -0.4, lueur: 1 }); boite(f, -0.06, -0.26, 0.32, 0.12, 0.3, 0.04, '#ffffff', { rz: -0.4, lueur: 1 }); return f.objet(null, true, false); }
function mega3() {
  const f = new Forge(), c = new T.CylinderGeometry(0.42, 0.13, 0.75, 16, 1, true), d = new T.CylinderGeometry(0.4, 0.12, 0.74, 16, 1, true); c.rotateZ(-Math.PI / 2); d.rotateZ(-Math.PI / 2); d.scale(1, 1, 1); { const I = d.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } d.computeVertexNormals(); }
  f.mettre(c, '#ff4632', { x: 0.1, haut: '#ff7a2a', vernis: 1 }); f.mettre(d, '#ffe9b0', { x: 0.1, lueur: 0.5 }); f.mettre(forme('tore'), '#ffffff', { x: 0.48, ry: Math.PI / 2, e: 0.41 }); boule(f, -0.35, 0, 0, 0.17, '#ffd23a', { vernis: 1 }); boite(f, -0.1, -0.3, 0, 0.1, 0.36, 0.12, '#2a1a40'); return f.objet(null, true, false);
}
// L'Œil : un globe, son iris et deux paupières. Il change d'habit : caméra géante, pieuvre, monstre des glaces.
function oeil3(c, peau, r) {
  const g = new T.Group(), f = new Forge(), i = new Forge(), p = new Forge(); f.mettre(forme('boule'), '#fff6e0', { e: r, vernis: 1, lueur: 0.25 }); g.add(f.objet(null, false, false));
  const cal = (k, a, c) => { const g2 = new T.SphereGeometry(r * k, 28, 8, 0, 6.2832, 0, a); g2.rotateX(Math.PI / 2); return new T.Mesh(g2, new T.MeshBasicMaterial({ color: c })); }, iris = cal(1.012, 0.62, c), pu = cal(1.024, 0.33, '#12060a'), re = cal(1.034, 0.11, '#ffffff'), q = new T.Group(); re.rotation.set(-0.24, -0.22, 0); q.add(iris, pu, re); g.add(q);
  const demi = new T.SphereGeometry(r * 1.1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2); p.mettre(demi, peau, { peindre: (x, y, z, k) => { if (y < r * 0.14) k.multiplyScalar(0.55); } }); const h = new T.Mesh(p.geo(), matiere({ d: 1 })), b = new T.Mesh(h.geometry, h.material); b.scale.y = -1; g.add(h, b);
  g.regler = (o, x) => { h.rotation.x = -0.15 - o * 0.95 + (1 - o) * 0.72; b.rotation.x = 0.15 + o * 0.8 - (1 - o) * 0.55; q.rotation.y = x; }; g.iris = iris; return g;
}

// ---------- Les lieux ----------
// Chaque fonction reçoit B : F (solide, avec ombres), G (solide sans ombre : lumières, lointain), H (transparent), add(objet), anime(f(t, dt)),
// p (la piste) et tr(k) : les morceaux de sol de l'étage k, sans le pont. Elle peint le lieu ; les barrières, piles et échelles viennent après.
function vitre(B, x, y, z, l, h) { boite(B.H, x, y, z, l, h, 0.04, '#dff6ff', { vernis: 1 }); }
function bande(F, B, k, o) { // le sol d'un étage : dalle, dessus, chant
  B.tr(k).forEach((q) => { const l = q[1] - q[0], x = (q[0] + q[1]) / 2, y = k * HET; boite(F, x, y - 0.22, -0.25, l, 0.4, 4.3, o.dalle); boite(F, x, y - 0.01, -0.25, l, 0.05, 4.3, o.dessus); boite(F, x, y - 0.18, 1.94, l, 0.3, 0.12, o.chant, { lueur: o.lueur || 0 }); if (o.filet) boite(F, x, y + 0.02, 1.86, l, 0.06, 0.14, o.filet); });
}
const LIEUX = [
  // 0. Le Grand Hôtel, au coucher du soleil, au bord de la mer
  { pal: { mur: '#ffd9b0', trait: '#3a1238', cri: '#ff5fa2' }, sol: '#7a3a4a', echelle: ['#d9a441', '#ffe39a'], borne: '#c98a2e', pont: ['#c98a5a', '#8a5a34'], foule: ['#ff8fb8', '#ffd23f', '#7fd8ff', '#b48aff', '#8affb0', '#ff9d5c'], amb: ['#ffd6c0', '#8a5a78', 2.3], sol3: ['#ffd2a0', 2.6, [-16, 18, 24]], brume: ['#ffb48a', 60, 160],
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#ff8f6a'], [0.38, '#ffb87a'], [0.52, '#ff9a8a'], [0.68, '#c879b8'], [0.85, '#6a56b8'], [1, '#3a3a90']], { x: -38, y: 6, r: 26, c: '#fff4c0' }));
      const so = new T.Mesh(new T.CircleGeometry(7, 40), new T.MeshBasicMaterial({ color: '#fff3b8', fog: false })); so.position.set(-36, 11, -70); B.add(so);
      B.add(plan(240, 30, flux({ c: ['#d8688a', '#ffb07a', '#fff0b0'], ex: 60, ey: 9, v: 0.25 }), 0, -13, -58, 0, -0.2));
      for (let i = 0; i < 34; i++) { const x = -56 + i * 3.4 + alea1(i) * 1.5, h = 7 + alea1(i * 3) * 15 * (0.5 + 0.5 * Math.abs(Math.sin(i * 0.5))), z = -42 - (i % 3) * 4, c = ['#7a4a90', '#8a558f', '#a0609a'][i % 3]; boite(G, x, h / 2 - 3, z, 2.7, h, 2.5, c, { haut: '#e58a8a' }); for (let a = 0; a < 3; a++) for (let b = 1; b < h / 1.3 - 1; b++) if (alea1(i * 31 + a * 7 + b * 13) > 0.45) boite(G, x - 0.8 + a * 0.8, b * 1.3 - 2.6, z + 1.27, 0.42, 0.62, 0.05, '#ffe9a0', { lueur: 1.1 }); }
      [[-21, -2, -6, 2.6], [20.5, -2, -5, 2.4], [-26, -2, -13, 3.2], [26, -2, -12, 3.4], [31, -2, -17, 3]].forEach((q) => palmier(F, q[0], q[1], q[2], q[3], '#2f8a5a', '#9fe08a'));
      const murs = [['#b8324e', '#d9566a', '#ffd98a'], ['#1f8a80', '#3bb5a4', '#fff0c0'], ['#4a45a8', '#7a6fd8', '#ffd0ea']];
      for (let k = 0; k < 3; k++) {
        const y = k * HET, m = murs[k]; boite(F, 0, y + 1.76, -2.55, 30.8, 3.52, 0.2, m[0]); for (let i = 0; i < 40; i++) boite(F, -15 + i * 0.77, y + 2.1, -2.44, 0.3, 2.7, 0.03, m[1]);
        boite(F, 0, y + 0.42, -2.4, 30.8, 0.8, 0.12, '#6a3428'); boite(F, 0, y + 0.84, -2.36, 30.8, 0.08, 0.2, '#e8b04a', { vernis: 1 }); boite(F, 0, y + 3.36, -2.3, 30.8, 0.22, 0.4, '#fff0d8'); for (let i = 0; i < 52; i++) boite(F, -15.1 + i * 0.59, y + 3.2, -2.18, 0.26, 0.12, 0.14, '#e8b04a');
        bande(F, B, k, { dalle: '#5a2a3c', dessus: ['#e8d0b0', '#e6c9a2', '#d9c0e8'][k], chant: '#e8b04a', filet: '#fff0c8' });
        B.tr(k).forEach((q) => { const l = q[1] - q[0] - 0.5, x = (q[0] + q[1]) / 2; boite(F, x, y + 0.03, 0, l, 0.04, 2.7, ['#d8304e', '#c2304a', '#a83a9a'][k]); boite(F, x, y + 0.035, 1.2, l, 0.045, 0.12, '#ffd98a'); boite(F, x, y + 0.035, -1.2, l, 0.045, 0.12, '#ffd98a'); for (let i = 0; i < l / 1.3; i++) F.mettre(forme('boite'), '#ffd98a', { x: q[0] + 0.9 + i * 1.3, y: y + 0.036, z: 0, ry: 0.785, e: [0.34, 0.04, 0.34] }); });
        for (let i = 0; i < 6; i++) { const x = -12.3 + i * 4.9; tube(F, x + 2.45, y + 1.95, -2.2, 0.05, 0.5, '#e8b04a', { vernis: 1 }); boule(G, x + 2.45, y + 2.35, -2.12, 0.2, '#fff2b0', { lueur: 1.5 }); }
      }
      // Rez-de-chaussée : le hall, ses baies sur la mer et sa réception. Premier : les chambres. Second : le bar panoramique.
      for (let i = 0; i < 4; i++) { const x = -9.9 + i * 4.9; fenetre(F, G, x, 1.95, -2.4, 2.6, 2.1, '#fff0d8', '#ff9a7a', '#ffe0a0'); boite(F, x - 1.62, 1.95, -2.24, 0.5, 2.6, 0.2, '#8a1f3a'); boite(F, x + 1.62, 1.95, -2.24, 0.5, 2.6, 0.2, '#8a1f3a'); }
      boite(F, 10.2, 0.65, -1.9, 3.8, 1.3, 0.8, '#7a3a28'); boite(F, 10.2, 1.33, -1.85, 4.1, 0.12, 1, '#fff0d8', { vernis: 1 }); for (let i = 0; i < 4; i++) boite(F, 8.8 + i * 0.95, 0.65, -1.48, 0.7, 0.9, 0.04, '#a8553a'); for (let i = 0; i < 24; i++) boite(F, 9.1 + (i % 8) * 0.32, 1.9 + Math.floor(i / 8) * 0.4, -2.4, 0.24, 0.3, 0.1, ['#ffd98a', '#fff0d8', '#e8b04a'][i % 3]); boule(G, 9, 1.52, -1.7, 0.14, '#ffe27a', { vernis: 1 });
      for (let i = 0; i < 6; i++) { const x = -12.3 + i * 4.9, y = HET; boite(F, x, y + 1.32, -2.38, 1.75, 2.6, 0.18, '#fff0d8'); boite(F, x, y + 1.27, -2.32, 1.42, 2.42, 0.18, '#a5405a'); boite(F, x, y + 1.82, -2.22, 1.0, 0.95, 0.04, '#c45a72'); boite(F, x, y + 0.66, -2.22, 1.0, 0.8, 0.04, '#c45a72'); boule(F, x + 0.52, y + 1.2, -2.14, 0.09, '#ffd98a', { vernis: 1 }); boite(F, x, y + 2.42, -2.2, 0.44, 0.2, 0.05, '#ffd98a', { vernis: 1 }); }
      for (let i = 0; i < 5; i++) { const x = -9.8 + i * 4.9, y = 2 * HET; fenetre(F, G, x, y + 1.95, -2.4, 3.2, 1.9, '#2f2a78', '#c879b8', '#ffb87a'); if (i % 2) { tube(F, x, y + 0.5, -1.75, 0.07, 1, '#e8b04a'); rond(F, x, y + 1.02, -1.75, 0.55, 0.08, '#fff0d8', { vernis: 1 }); cone(F, x + 0.1, y + 1.28, -1.7, 0.13, 0.26, '#8affd8', { rx: Math.PI, lueur: 0.5 }); tube(F, x + 0.1, y + 1.12, -1.7, 0.02, 0.2, '#ffffff'); } }
      [[-12.4, 0], [5.6, 0], [-14.2, 2]].forEach((q) => { cone(F, q[0], q[1] * HET + 0.35, -1.85, 0.42, 0.75, '#e8b04a', { rx: Math.PI }); touffe(F, q[0], q[1] * HET + 0.7, -1.85, 9, 1.15, '#2f9a5a', '#a5ea7a'); });
      // Lustres qui balancent
      [[-3, 0], [5, 0], [0, 2], [-9, 2]].forEach((q, i) => { const f = new Forge(), g = new T.Group(); tube(f, 0, -0.18, 0, 0.03, 0.4, '#e8b04a'); f.mettre(forme('tore'), '#e8b04a', { y: -0.42, rx: Math.PI / 2, e: 0.55, vernis: 1 }); for (let a = 0; a < 8; a++) { boule(f, Math.cos(a * 0.785) * 0.55, -0.32, Math.sin(a * 0.785) * 0.55, 0.09, '#fff4b8', { lueur: 1.6 }); f.mettre(forme('cristal'), '#dff6ff', { x: Math.cos(a * 0.785 + 0.4) * 0.42, y: -0.6, z: Math.sin(a * 0.785 + 0.4) * 0.42, e: 0.16, vernis: 1, lueur: 0.4 }); } g.add(f.objet(null, false)); g.position.set(q[0], q[1] * HET + 3.45, -0.9); B.add(g); B.anime((t) => { g.rotation.z = Math.sin(t * 1.1 + i) * (0.05 + 0.3 * MONDE.trem); }); });
      // Le toit : enseigne et parasols
      bande(F, B, 3, { dalle: '#5a2a3c', dessus: '#e8d0b0', chant: '#e8b04a', filet: '#fff0c8' }); for (let i = 0; i < 31; i++) { tube(F, -15 + i, 3 * HET + 0.32, 1.7, 0.05, 0.6, '#fff0d8'); } boite(F, 0, 3 * HET + 0.66, 1.7, 30.6, 0.1, 0.14, '#fff0d8');
      [-11, 11].forEach((x) => { tube(F, x, 3 * HET + 0.9, -0.5, 0.05, 1.8, '#fff0d8'); cone(F, x, 3 * HET + 1.95, -0.5, 1.6, 0.7, '#ff5f7a', { haut: '#fff0d8' }); });
      const E = new Forge(); for (let i = 0; i < 5; i++) { E.mettre(forme('cristal'), '#ffe27a', { x: -3 + i * 1.5, y: 3 * HET + 1.2 + (i === 2 ? 0.35 : 0), z: 0, e: 0.7, lueur: 1.3 }); } B.add(E.objet(null, false, false));
      // Un ascenseur doré qui monte et descend à gauche, dehors
      { const f = new Forge(), g = new T.Group(); boite(f, 0, 0.9, 0, 1.5, 0.12, 1.3, '#e8b04a'); boite(f, 0, -0.9, 0, 1.5, 0.12, 1.3, '#e8b04a'); boite(f, -0.7, 0, 0, 0.1, 1.7, 1.3, '#e8b04a'); boite(f, 0.7, 0, 0, 0.1, 1.7, 1.3, '#e8b04a'); boite(f, 0, 0, -0.6, 1.4, 1.7, 0.08, '#ffe9b8', { lueur: 0.7 }); bulle(f, 0, -0.45, 0, 0.38, '#7fd8ff'); g.add(f.objet()); B.add(g); boite(F, -17.4, 5, -3.2, 0.14, 15, 0.14, '#c98a2e'); boite(F, -19.2, 5, -3.2, 0.14, 15, 0.14, '#c98a2e'); B.anime((t) => g.position.set(-18.3, 5.4 + Math.sin(t * 0.4) * 5, -2.7)); }
      B.add(particules(B.s, { n: 90, c: '#fff0b0', t: 0.09, v: [0.15, 0.12, 0], b: [32, 13, 5], o: [0, 6, 0.5], s: 0.3, sc: 1, plus: 1 }));
      public3(F, this.foule, (f, x, y, z, t, i) => { const w = 1.12 + 2 * Math.round(x + 24); if (i % 3 === 0) { rond(f, x, y + t * 0.95, z, t * 0.75, 0.06, '#2a1a40', { vent: w, ventBas: 1 }); rond(f, x, y + t * 1.3, z, t * 0.48, t * 0.7, '#2a1a40', { vent: w, ventBas: 1 }); } else if (i % 3 === 1) rond(f, x, y + t * 1.05, z, t * 0.5, t * 0.4, '#d8304e', { vent: w, ventBas: 1 }); });
    } },
  // 1. Le Temple perdu, dans la jungle, avec sa cascade
  { pal: { mur: '#e8ffc0', trait: '#1f3a1c', cri: '#2fbf5a' }, sol: '#4a8a44', echelle: ['#5a8a34', '#9fd85a'], borne: '#8a7a5a', pont: ['#b8894f', '#8a6234'], foule: ['#a5683c', '#8a5230', '#c98a52', '#6f4427'], amb: ['#e0ffe0', '#6a7a4a', 2.1], sol3: ['#fff0b8', 2.9, [-14, 20, 22]], brume: ['#bff0c8', 34, 105],
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#6fcf97'], [0.4, '#b8f0c0'], [0.55, '#f4ffd0'], [0.75, '#a5ecd8'], [1, '#4fc0e0']], { x: 34, y: 20, r: 30, c: '#fffbe0' }));
      // La jungle, sur quatre rangs de plus en plus clairs, et les pyramides au loin
      [['#8fd8a0', -46, 20, 5], ['#5fbf78', -32, 15, 4], ['#3aa05c', -20, 11, 3.2]].forEach((r, j) => { for (let i = 0; i < 24; i++) { const x = -48 + i * 4.2 + alea1(i + j * 50) * 3, y = r[2] * (0.35 + 0.65 * alea1(i * 7 + j)) - 3; G.mettre(forme('nuage'), r[0], { x, y, z: r[1] + alea1(i) * 3, e: r[3] * (0.7 + alea1(i * 3 + j) * 0.6), haut: '#e0ffa0' }); tube(G, x, y / 2 - 3, r[1], 0.35, y + 6, '#6a5a3a'); } boite(G, 0, -6, r[1] - 1, 130, 10, 1, r[0]); });
      [[-26, -50, 9], [16, -56, 12]].forEach((q) => { for (let i = 0; i < 7; i++) boite(G, q[0], i * q[2] / 6, q[1], q[2] * (2.1 - i * 0.27), q[2] / 6, 4, i % 2 ? '#c8d8a0' : '#b0c890'); boite(G, q[0], q[2] * 1.25, q[1], q[2] * 0.42, q[2] * 0.3, 3, '#d8e8b0'); });
      // La cascade, derrière le temple, et sa vapeur
      const ea = flux({ c: ['#3fa8d8', '#a8ecf8', '#ffffff'], ex: 5, ey: 7, v: 2.4 }); paroi(G, -2, 18, -4, 17, -11, 1.2, '#5a7a58', '#8aa870', 26, 24); B.add(plan(6.4, 20, ea, 6.5, 6.4, -9.2)); B.add(plan(2, 12, ea, 12.4, 9, -9.3)); for (let i = 0; i < 14; i++) roc(G, 2.6 + (i % 2) * 8 + alea1(i) * 0.8, -2 + i * 1.3, -9.4, 0.9 + alea1(i * 5) * 0.8, '#6a8a62');
      B.add(particules(B.s, { n: 60, c: '#ffffff', t: 1.5, v: [0.2, 0.7, 0], b: [10, 5, 2], o: [6.5, 0.5, -8], s: 0.6, sc: 0.5 }));
      B.add(rais('#fffbd0', 0.34, [[-9, 9, -7, 4, 26, 0.5], [-3, 10, -6, 3, 26, 0.5], [11, 9, -5, 4.5, 26, 0.45]]));
      const st = ['#c8b488', '#a8a070'], mo = (x, y, z, c) => { if (y > 0) c.lerp(coul('#7ab050'), 0.25 * bruit(x * 2, y * 2)); };
      for (let k = 0; k < 3; k++) {
        const y = k * HET; bande(F, B, k, { dalle: '#8a7a58', dessus: '#d8c898', chant: '#a89868', filet: '#7ac04a' });
        B.tr(k).forEach((q) => { for (let x = q[0] + 0.5; x < q[1]; x += 0.9 + alea1(x) * 0.7) { boite(F, x, y - 0.14 - alea1(x * 3) * 0.12, 2.02, 0.5 + alea1(x) * 0.4, 0.22 + alea1(x * 5) * 0.3, 0.12, ['#6ab03f', '#84cc50', '#55983a'][Math.floor(alea1(x * 9) * 3)]); } for (let x = q[0] + 1; x < q[1] - 1; x += 1.5) boite(F, x, y + 0.02, -0.25, 0.05, 0.03, 4.2, '#a89868'); });
        // Des murs par morceaux : entre eux, on voit la jungle
        const M = [[[-15.4, -7.6], [-2.6, 3.4], [10.6, 15.4]], [[-15.4, -11], [-6.4, 1.4], [11, 15.4]], [[-15.4, -9.4], [-1.2, 2.4], [11.6, 15.4]]][k];
        M.forEach((q) => { const n = Math.round((q[1] - q[0]) / 1.1); for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const l = (q[1] - q[0]) / n; boite(F, q[0] + (i + 0.5) * l + (r % 2 ? 0.12 : -0.12), y + 0.44 + r * 0.87, -2.5 + alea1(i * 3 + r * 7 + k) * 0.14, l * 0.95, 0.82, 0.4, r % 2 ? st[0] : '#bfae80', { peindre: mo, haut: st[Math.floor(alea1(i + r * 5 + k * 9) * 2)] }); } });
        [-7.6, -2.6, 3.4, 10.6].forEach((x, i) => { const X = x + (k - 1) * 0.6 * (i % 2 ? 1 : -1); pilier(F, X, y, -2.1, 0.42, 3.52, '#d0bf92', '#e8d8a8'); for (let a = 0; a < 3; a++) F.mettre(forme('tore'), '#a89868', { x: X, y: y + 0.9 + a * 0.85, z: -2.1, rx: Math.PI / 2, e: 0.42 }); torche(F, G, X + 0.02, y + 1.75, -1.5); });
        for (let i = 0; i < 9; i++) liane(F, -14.4 + i * 3.6 + alea1(i + k * 11) * 1.4, y + 3.5, i % 3 ? -1.75 : 1.85, i % 3 ? 1.4 + alea1(i * 5 + k) * 1.2 : 0.5, i % 2 ? '#3f9a3c' : '#5ab84a');
        [-14, -5.2, 7.6, 13.6].forEach((x, i) => touffe(F, x + k * 0.7, y, -1.9, 8, 0.95 + alea1(i + k) * 0.5, ['#2f9a4a', '#4ab854', '#1f8a58'][(i + k) % 3], '#c8f47a'));
      }
      // Les visages de pierre aux yeux d'émeraude
      [[0.4, 0, 1.15], [-12.2, 1, 1.05], [-11.8, 2, 1.1], [13, 1, 1]].forEach((q) => { const x = q[0], y = q[1] * HET + 1.75, e = q[2]; boite(F, x, y, -2.15, 1.7 * e, 2.3 * e, 0.6, '#d8c890'); boite(F, x, y + 0.62 * e, -1.8, 1.8 * e, 0.28 * e, 0.4, '#b8a870'); boite(F, x, y - 0.02, -1.78, 0.36 * e, 0.8 * e, 0.42, '#c8b880'); boite(F, x, y - 0.68 * e, -1.82, 1 * e, 0.3 * e, 0.3, '#6a5a3a'); [-0.7, 0, 0.7].forEach((a) => boite(F, x + a * 0.42 * e, y - 0.62 * e, -1.7, 0.2 * e, 0.16 * e, 0.1, '#fff4d0')); [-1, 1].forEach((a) => { boite(G, x + a * 0.45 * e, y + 0.28 * e, -1.82, 0.42 * e, 0.24 * e, 0.12, '#3bffa0', { lueur: 1.4 }); boite(F, x + a * 1.05 * e, y, -2.1, 0.34 * e, 1.1 * e, 0.4, '#b8a870'); }); for (let a = 0; a < 5; a++) F.mettre(forme('cone'), a % 2 ? '#e8b04a' : '#3aa88a', { x: x + (a - 2) * 0.38 * e, y: y + 1.45 * e, z: -2.1, e: [0.2 * e, 0.7 * e, 0.2 * e], rz: -(a - 2) * 0.2 }); });
      // Le sommet du temple et le grand arbre qui le tient dans ses racines
      bande(F, B, 3, { dalle: '#8a7a58', dessus: '#8ac858', chant: '#a89868', filet: '#7ac04a' }); for (let i = 0; i < 4; i++) boite(F, 3, 3 * HET + 0.4 + i * 0.75, -1.2, 11 - i * 2.4, 0.75, 3 - i * 0.4, i % 2 ? '#c8b488' : '#d8c898', { peindre: mo }); boite(G, 3, 3 * HET + 1.3, 0.4, 1.3, 1.5, 0.1, '#3bffa0', { lueur: 0.7, haut: '#b0ffd0' });
      F.mettre(tuyau([[-17.6, -3, -4], [-16.6, 4, -4.2], [-15.2, 9, -3.6], [-13.5, 13.4, -3], [-10, 15.4, -3]], (u) => 1.4 - u * 0.8, 10, 18), '#7a5434', { haut: '#a87a4a' }); [[-13.4, 11.7, 0.5, 6], [-15.6, 7, 0.4, 5]].forEach((q) => F.mettre(tuyau([[q[0], q[1] + 1.4, -3], [q[0] + 1.2, q[1] + 0.6, 0.6], [q[0] + 0.7, q[1] - 1, 2.1], [q[0] - 1.4, q[1] - q[3], 2.3]], (u) => 0.32 - u * 0.2, 7, 12), '#8a6038'));
      for (let i = 0; i < 11; i++) F.mettre(forme('nuage'), i % 2 ? '#3aa84a' : '#58c454', { x: -21 + i * 1.7, y: 14.8 + Math.sin(i * 1.3) * 1.2, z: -3.4 + (i % 3) * 0.8, e: 1.4 + alea1(i) * 0.8, haut: '#d0f87a', vent: 0.05 });
      [[18.6, -2.4, -4, 2.7], [22, -2.4, -9, 3.2], [-23, -2.4, -8, 3]].forEach((q) => palmier(F, q[0], q[1], q[2], q[3], '#2a9a4a', '#b8f070'));
      // Deux aras qui traversent
      [['#ff4632', '#ffd23a', 0], ['#2f8cff', '#ffd23a', 6]].forEach((q, i) => { const g = new T.Group(), c = new Forge(), a = new Forge(), b = new Forge(); boule(c, 0, 0, 0, 0.3, q[0], { e: [0.45, 0.24, 0.24] }); boule(c, 0.42, 0.14, 0, 0.2, q[0]); cone(c, 0.64, 0.1, 0, 0.1, 0.24, '#2a2030', { rz: -Math.PI / 2 }); boite(c, -0.7, -0.02, 0, 0.8, 0.05, 0.16, q[0], { haut: q[1] }); boite(a, 0, 0, 0.45, 0.4, 0.05, 0.9, q[1]); boite(b, 0, 0, -0.45, 0.4, 0.05, 0.9, q[1]); const A = a.objet(null, false), Z = b.objet(null, false); g.add(c.objet(null, false), A, Z); g.scale.setScalar(1.5); B.add(g); B.anime((t) => { const u = ((t * 0.07 + q[2] * 0.1) % 1); g.position.set(-26 + u * 52, 12.5 + Math.sin(t * 0.8 + i * 2) * 1.1 - i * 1.2, -5 - i * 2); const w = Math.sin(t * 11 + i) * 0.7; A.rotation.x = w; Z.rotation.x = -w; }); });
      B.add(particules(B.s, { n: 110, c: '#e8ff8a', t: 0.16, v: [0.1, 0.12, 0.05], b: [34, 14, 7], o: [0, 6, 0], s: 0.7, sc: 1, plus: 1 }));
      public3(F, this.foule, (f, x, y, z, t) => { const w = 1.12 + 2 * Math.round(x + 24), o = { vent: w, ventBas: 1 }; boule(f, x - t * 0.95, y + t * 0.2, z, t * 0.34, '#e8b888', o); boule(f, x + t * 0.95, y + t * 0.2, z, t * 0.34, '#e8b888', o); boule(f, x, y - t * 0.15, z + t * 0.6, t * 0.5, '#e8c098', o); });
    } },
  // 2. La Centrale : verre, vapeur et liquide doré, en plein jour
  { pal: { mur: '#d8fff4', trait: '#063c3c', cri: '#12b5a5' }, sol: '#2a8a80', echelle: ['#ffd23f', '#fff2a0'], borne: '#e8f4f0', pont: ['#8ab', '#567'], foule: ['#ffd23f', '#ff9a3c', '#ffffff', '#5fe0d0'], amb: ['#e0fbff', '#4a8a80', 2.3], sol3: ['#fff6d8', 2.7, [-15, 20, 24]], brume: ['#c8f4f0', 50, 140], oeil: ['#ff3b2e', '#e8f0ee'],
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#a8ecd8'], [0.42, '#e8ffe8'], [0.6, '#9fe8f0'], [1, '#2f9fd8']], { x: 30, y: 16, r: 22, c: '#ffffff' }));
      for (let i = 0; i < 26; i++) G.mettre(forme('nuage'), '#7fcfa8', { x: -55 + i * 4.5, y: -2 + Math.sin(i) * 1.5, z: -44, e: 5, haut: '#c8f4b8' });
      // Tours de refroidissement et leur vapeur
      [[-24, -34, 1.2], [-13, -40, 1], [23, -36, 1.25]].forEach((q) => { const g = new T.CylinderGeometry(2.9, 5, 16, 26, 10, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i) / 16 + 0.5, r = (1 - 0.42 * Math.sin(v * 2.1)) * 5.2 / Math.hypot(P.getX(i), P.getZ(i)); P.setX(i, P.getX(i) * r); P.setZ(i, P.getZ(i) * r); } g.computeVertexNormals(); G.mettre(g, '#e8f4ee', { x: q[0], y: 5, z: q[1], e: q[2], haut: '#ffffff' }); for (let a = 0; a < 2; a++) rond(G, q[0], 10 + a * 2.2, q[1], 3.35 * q[2], 0.9, a ? '#ffffff' : '#ff5a4a'); const v = new Forge(); for (let a = 0; a < 6; a++) v.mettre(forme('nuage'), '#ffffff', { x: a * 1.3, y: a * 1.7, e: 1.7 + a * 0.45 }); const n = v.objet(matiere({ a: 0.72 }), false, false); B.add(n); B.anime((t) => { n.position.set(q[0] + Math.sin(t * 0.3 + q[0]) * 0.6, 14.5 * q[2] + Math.sin(t * 0.5 + q[0]) * 0.4, q[1]); }); });
      const li = flux({ c: ['#f0a010', '#ffd23f', '#fffbd0'], ex: 2, ey: 3, v: -0.7 }), lv = flux({ c: ['#0f9a6a', '#3bffb0', '#eafff4'], ex: 2, ey: 3, v: -0.7 });
      for (let k = 0; k < 3; k++) {
        const y = k * HET; boite(F, 0, y + 1.76, -2.6, 30.8, 3.52, 0.2, ['#3fbfb0', '#58c8d8', '#7fd0a8'][k]); for (let i = 0; i < 20; i++) { boite(F, -14.6 + i * 1.54, y + 1.76, -2.48, 1.42, 3.3, 0.06, ['#5fd4c4', '#74d8e6', '#98e0ba'][k], { haut: ['#a8f0e4', '#c0f4fa', '#d0f8dc'][k] }); }
        bande(F, B, k, { dalle: '#2a5a5a', dessus: '#b8d8d0', chant: '#ffd23f' }); B.tr(k).forEach((q) => { for (let x = q[0] + 0.3; x < q[1] - 0.3; x += 0.75) F.mettre(forme('boite'), '#1c2a2a', { x, y: y - 0.18, z: 2.01, rz: -0.6, e: [0.26, 0.34, 0.02] }); boite(F, (q[0] + q[1]) / 2, y + 0.03, -1.4, q[1] - q[0] - 0.4, 0.04, 0.12, '#ffffff'); boite(F, (q[0] + q[1]) / 2, y + 0.03, 1.5, q[1] - q[0] - 0.4, 0.04, 0.12, '#ffffff'); });
        // Tuyaux du plafond, brides et vannes
        [[3.1, -2.1, 0.2, '#ff6a4a'], [2.68, -2.2, 0.13, '#ffffff'], [3.25, -1.6, 0.12, '#ffd23f']].forEach((q) => { F.mettre(forme('rond'), q[3], { x: 0, y: y + q[0], z: q[1], rz: Math.PI / 2, e: [q[2], 30.4, q[2]], vernis: 0.8 }); for (let i = 0; i < 10; i++) F.mettre(forme('rond'), '#d0e4e0', { x: -14 + i * 3.1, y: y + q[0], z: q[1], rz: Math.PI / 2, e: [q[2] * 1.35, 0.16, q[2] * 1.35] }); });
        for (let i = 0; i < 4; i++) {
          const x = -11.4 + i * 7.6 + (k % 2) * 1.2, u = 0.45 + 0.4 * alea1(i * 3 + k * 7), m = (i + k) % 2 ? lv : li;
          rond(F, x, y + 0.2, -1.75, 0.98, 0.4, '#e8f4f0'); rond(F, x, y + 2.42, -1.75, 0.98, 0.26, '#e8f4f0'); const l = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 1.9 * u, 20), m); l.position.set(x, y + 0.4 + 0.95 * u, -1.75); B.add(l); rond(B.H, x, y + 1.36, -1.75, 0.88, 1.9, '#e0ffff', { vernis: 1 }); rond(F, x, y + 2.62, -1.95, 0.24, 0.4, '#ff6a4a');
          const g = new Forge(), h = new T.Group(), ax = x + 3.4; rond(F, ax, y + 1.45, -2.36, 0.82, 0.16, '#ffffff', { rx: Math.PI / 2 }); rond(F, ax, y + 1.45, -2.32, 0.7, 0.16, '#1f6a68', { rx: Math.PI / 2 }); for (let a = 0; a < 5; a++) g.mettre(forme('boite'), '#ffffff', { x: Math.cos(a * 1.2566) * 0.36, y: Math.sin(a * 1.2566) * 0.36, rz: a * 1.2566, rx: 0.4, e: [0.62, 0.26, 0.04] }); g.mettre(forme('bille'), '#ff6a4a', { e: 0.17 }); h.add(g.objet(null, false)); h.position.set(ax, y + 1.45, -2.16); B.add(h); B.anime((t) => { h.rotation.z = t * (1.4 + i * 0.5) * (i % 2 ? 1 : -1); });
          boite(F, x + 1.75, y + 0.95, -2.28, 0.95, 1.4, 0.3, '#e8f4f0'); for (let a = 0; a < 6; a++) boule(G, x + 1.5 + (a % 3) * 0.25, y + 1.36 - Math.floor(a / 3) * 0.26, -2.1, 0.075, ['#3bff6e', '#ff5a4a', '#ffd23f'][(a + i) % 3], { lueur: 1.6 }); boite(G, x + 1.75, y + 0.62, -2.11, 0.7, 0.3, 0.03, '#0d3a3a'); for (let a = 0; a < 5; a++) boite(G, x + 1.48 + a * 0.135, y + 0.56 + alea1(a + i) * 0.05, -2.08, 0.08, 0.1 + alea1(a * 3 + i + k) * 0.16, 0.02, '#3bffd0', { lueur: 1.4 });
        }
      }
      // Le toit : gyrophares, bras de grue et dirigeable
      bande(F, B, 3, { dalle: '#2a5a5a', dessus: '#b8d8d0', chant: '#ffd23f' }); [-12, -4, 4, 12].forEach((x, i) => { rond(F, x, 3 * HET + 0.4, -0.6, 0.7, 0.8, i % 2 ? '#ff6a4a' : '#ffffff'); rond(F, x, 3 * HET + 1.4, -0.6, 0.34, 1.6, '#e8f4f0'); boule(G, x, 3 * HET + 2.35, -0.6, 0.24, '#ff5a4a', { lueur: 1.7 }); });
      { const f = new Forge(), g = new T.Group(); f.mettre(forme('boule'), '#ffd23f', { e: [3, 1.05, 1.05], haut: '#fff6c0' }); f.mettre(forme('boule'), '#ff6a4a', { e: [3.03, 0.4, 0.98] }); boite(f, 0, -1.2, 0, 1.4, 0.5, 0.6, '#ffffff'); boite(f, -2.7, 0, 0, 0.9, 1.7, 0.1, '#ff6a4a'); boite(f, -2.7, 0, 0, 0.9, 0.1, 1.7, '#ff6a4a'); g.add(f.objet(null, false, false)); B.add(g); B.anime((t) => { const u = (t * 0.022 + 0.35) % 1; g.position.set(-34 + 68 * u, 13.9 + Math.sin(t * 0.7) * 0.3, -14); }); }
      // Silos de part et d'autre
      [[-19, -4, 9], [19.5, -4, 11], [-23, -9, 13], [24, -9, 9]].forEach((q) => { rond(F, q[0], q[2] / 2 - 2.5, q[1], 1.9, q[2], '#e8f4f0', { haut: '#ffffff' }); boule(F, q[0], q[2] - 2.5, q[1], 1.9, '#ffffff'); for (let a = 0; a < 3; a++) rond(F, q[0], a * 2.6 - 0.4, q[1], 1.96, 0.3, '#ff6a4a'); });
      B.add(particules(B.s, { n: 60, c: '#ffffff', t: 0.5, v: [0.3, 0.9, 0], b: [32, 13, 2], o: [0, 6, -1.6], s: 0.3, sc: 0.8 }));
      public3(F, this.foule, (f, x, y, z, t, i) => { const w = 1.12 + 2 * Math.round(x + 24), o = { vent: w, ventBas: 1 }; f.mettre(forme('bille'), i % 2 ? '#ffd23f' : '#ff6a4a', Object.assign({ x, y: y + t * 0.45, z: z - 0.04, e: [t * 1.02, t * 0.75, t * 1.02] }, o)); rond(f, x, y + t * 0.5, z + t * 0.3, t * 1.05, 0.07, i % 2 ? '#e8b020' : '#d84a34', o); });
    } },
  // 3. L'Abysse : une épave coupée en deux, au fond d'une mer turquoise
  { pal: { mur: '#c0fff8', trait: '#05305a', cri: '#0fa0d0' }, sol: '#e0c890', echelle: ['#c9965a', '#f0cf94'], borne: '#d8a04a', pont: ['#a8764a', '#7a5230'], foule: ['#ff8a5c', '#ffd23f', '#ff6fa8', '#5fe8ff', '#b48aff'], amb: ['#e4f6ff', '#7a78a8', 2.4], sol3: ['#fff2dc', 2.7, [-8, 24, 18]], brume: ['#2fb0d0', 26, 90], oeil: ['#ffb020', '#d8508a'],
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#0c5a9a'], [0.35, '#1583bd'], [0.6, '#27b4d4'], [0.8, '#66e4e8'], [1, '#c8fff4']], { x: -10, y: 42, r: 34, c: '#f0fff4' })); B.add(rais('#d0ffff', 0.42, [[-20, 9, -14, 5, 40, 0.35], [-9, 9, -12, 3.5, 40, 0.3], [2, 9, -16, 6, 40, 0.2], [13, 9, -11, 4, 40, 0.12], [23, 9, -15, 5, 40, 0.02]]));
      // Fond marin, rochers et forêt de coraux
      for (let i = 0; i < 26; i++) roc(G, -50 + i * 4, -3 + alea1(i) * 3, -26 - (i % 3) * 7, [3 + alea1(i * 3) * 3, 3 + alea1(i * 5) * 8, 3], ['#2a86b8', '#1f74a8', '#3596c4'][i % 3]); boite(F, 0, -3.4, -6, 90, 2, 24, '#f0dca8', { haut: '#fff0c8' });
      const cor = (x, y, z, t, c) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + x, r = 0.3 * t; F.mettre(tuyau([[0, 0, 0], [Math.cos(a) * r, 0.6 * t, Math.sin(a) * r * 0.6], [Math.cos(a) * r * 2.3, (1.2 + alea1(i + x) * 0.7) * t, Math.sin(a) * r]], (u) => 0.15 * t * (1 - u * 0.5), 6, 6), c, { x, y, z, haut: '#fff0e0' }); boule(F, x + Math.cos(a) * r * 2.3, y + (1.2 + alea1(i + x) * 0.7) * t, z + Math.sin(a) * r, 0.1 * t, '#fff6e8'); } };
      const alg = (x, y, z, h, c) => { for (let i = 0; i < 4; i++) { const g = new T.PlaneGeometry(0.34, h * (0.7 + alea1(i + x) * 0.5), 1, 8); g.translate(0, h * 0.42, 0); F.mettre(g, c, { x: x + (i - 1.5) * 0.34, y, z: z + (i % 2) * 0.3, ry: (i - 1.5) * 0.35, haut: '#c8ff9a', vent: 0.4 }); } };
      [[-20, -2.4, -3, 2.2, '#ff6f91'], [-24, -2.4, -7, 3, '#ff9a4a'], [20, -2.4, -3, 2.4, '#ffb03a'], [25, -2.4, -8, 3.4, '#e05ac0'], [-17.4, -2.4, 1, 1.3, '#b070ff'], [17.6, -2.4, 0.6, 1.4, '#ff6f91']].forEach((q) => cor(...q)); [[-22, -2.4, -1, 4.5], [-18.6, -2.4, -4, 6.5], [18.4, -2.4, -4.4, 6], [22.6, -2.4, -1.4, 5], [27, -2.4, -6, 8], [-28, -2.4, -6, 8]].forEach((q, i) => alg(q[0], q[1], q[2], q[3], i % 2 ? '#2aa86a' : '#3ac090'));
      // L'épave : bordés, membrures, hublots
      for (let k = 0; k < 3; k++) {
        const y = k * HET; for (let r = 0; r < 7; r++) for (let i = 0; i < 11; i++) { const x = -14 + i * 2.8 + (r % 2) * 0.7; if ((i * 5 + r * 3 + k * 7) % 17 === 0) continue; boite(F, x, y + 0.27 + r * 0.5, -2.55, 2.72, 0.46, 0.16, ['#c87a48', '#b4663a', '#dc9458'][(i + r * 2 + k) % 3], { haut: ['#dc9458', '#eaa86a', '#c87a48'][(i * 3 + r) % 3] }); } boite(F, 0, y + 1.76, -2.8, 30.6, 3.5, 0.1, '#4a4a78');
        bande(F, B, k, { dalle: '#7a4a2c', dessus: '#d8a468', chant: '#c08048', filet: '#ffe0a0' }); B.tr(k).forEach((q) => { for (let z = -2; z < 1.9; z += 0.62) boite(F, (q[0] + q[1]) / 2, y + 0.018, z, q[1] - q[0] - 0.1, 0.03, 0.05, '#a87440'); });
        for (let i = 0; i < 7; i++) { const x = -15 + i * 5; F.mettre(tuyau([[0, 0, 0], [0.1, 1.8, 0], [0, 3.1, 0.3], [0, 3.52, 1.3]], 0.17, 6, 10), '#8a5430', { x, y, z: -2.3 }); }
        for (let i = 0; i < 5; i++) { const x = -12.4 + i * 5; rond(F, x, y + 2, -2.4, 0.78, 0.2, '#e8b04a', { rx: Math.PI / 2, vernis: 1 }); rond(G, x, y + 2, -2.35, 0.6, 0.2, '#5fe8f0', { rx: Math.PI / 2, lueur: 0.7 }); for (let a = 0; a < 8; a++) boule(F, x + Math.cos(a * 0.785) * 0.7, y + 2 + Math.sin(a * 0.785) * 0.7, -2.28, 0.06, '#fff0b0'); }
        [-9.9, 5.4].forEach((x, i) => { const X = x + k * 1.6; tube(F, X, y + 3.2, -1.2, 0.02, 0.6, '#5a3a20'); boite(F, X, y + 2.62, -1.2, 0.34, 0.5, 0.34, '#e8b04a'); boite(G, X, y + 2.62, -1.2, 0.27, 0.36, 0.38, '#b8ffe8', { lueur: 1.5 }); });
        for (let i = 0; i < 5; i++) alg(-13.6 + i * 6.3 + k, y, -2, 1.1 + alea1(i + k * 3) * 0.8, i % 2 ? '#2ab87a' : '#4ad0a0');
      }
      // Trésors, tonneaux, étoiles de mer, ancre
      [[-6.6, 0], [7.4, 1], [-3, 2]].forEach((q) => { const x = q[0], y = q[1] * HET; boite(F, x, y + 0.36, -1.9, 1.5, 0.72, 0.8, '#8a4a26'); F.mettre(forme('rond'), '#a85a30', { x, y: y + 0.95, z: -2.25, rz: Math.PI / 2, rx: 0, e: [0.4, 1.5, 0.4] }); [-0.6, 0.6].forEach((a) => boite(F, x + a, y + 0.36, -1.88, 0.14, 0.76, 0.84, '#ffd23f')); for (let i = 0; i < 26; i++) rond(G, x - 0.62 + alea1(i) * 1.24, y + 0.72 + alea1(i * 3) * 0.2, -1.95 + alea1(i * 7) * 0.55, 0.12, 0.04, '#ffe04a', { lueur: 0.5, vernis: 1, rx: alea1(i) * 2 }); cristal(G, x + 0.3, y + 0.75, -1.7, 0.26, '#ff4f7a'); cristal(G, x - 0.35, y + 0.75, -1.7, 0.22, '#4fffc0'); });
      [[3, 0], [4, 0], [3.5, 0.92], [-12, 1], [12.6, 2]].forEach((q) => { const y = (q[1] % 1 ? 0.92 : q[1] * HET); rond(F, q[0], y + 0.46, -1.95, 0.44, 0.9, '#b8743c'); [0.16, 0.76].forEach((a) => rond(F, q[0], y + a, -1.95, 0.46, 0.08, '#5a5a70')); });
      for (let i = 0; i < 9; i++) for (let a = 0; a < 5; a++) F.mettre(forme('bille'), ['#ff8a3c', '#ff5f8a', '#ffd23f'][i % 3], { x: -13 + i * 3.2 + Math.cos(a * 1.2566 + i) * 0.17, y: (i % 3) * HET + 0.9 + Math.sin(a * 1.2566 + i) * 0.17, z: -2.42, rz: a * 1.2566 + i, e: [0.2, 0.08, 0.07] });
      // Le pont, les mâts et leurs voiles déchirées
      bande(F, B, 3, { dalle: '#7a4a2c', dessus: '#d8a468', chant: '#c08048', filet: '#ffe0a0' }); [-8.5, 4.5].forEach((x, i) => { rond(F, x, 3 * HET + 2.2, -1, 0.26, 4.6, '#8a5430'); F.mettre(forme('rond'), '#8a5430', { x, y: 3 * HET + 3.5, z: -0.9, rz: Math.PI / 2, e: [0.13, 6.6, 0.13] }); const g = new T.PlaneGeometry(6, 2.8, 14, 8), P = g.attributes.position; for (let a = 0; a < P.count; a++) { P.setZ(a, 0.5 * Math.cos(P.getX(a) * 0.5)); if (P.getY(a) < -1) P.setY(a, P.getY(a) + alea1(a) * 1.1); } g.computeVertexNormals(); G.mettre(g, '#fff0d0', { x, y: 3 * HET + 2.1, z: -0.8, haut: '#ffffff', vent: 0.0 }); }); for (let i = 0; i < 16; i++) tube(F, -15 + i * 2, 3 * HET + 0.36, 1.7, 0.09, 0.7, '#a86a3c'); boite(F, 0, 3 * HET + 0.74, 1.7, 30.6, 0.12, 0.2, '#c98a54');
      // Méduses, bancs de poissons, et la baleine au loin
      for (let i = 0; i < 6; i++) { const f = new Forge(), c = ['#ff9ad8', '#a8b8ff', '#8affea'][i % 3], g = new T.Group(), d = new T.SphereGeometry(0.7, 16, 8, 0, 6.283, 0, 1.7); f.mettre(d, c, { lueur: 0.7, haut: '#ffffff' }); for (let a = 0; a < 7; a++) f.mettre(tuyau([[Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [Math.cos(a) * 0.5, -0.8, Math.sin(a) * 0.4], [Math.cos(a) * 0.3, -1.7, Math.sin(a) * 0.3]], 0.05, 4, 6), c, { lueur: 0.8 }); g.add(f.objet(matiere({ a: 0.78, d: 1 }), false, false)); B.add(g); const X = [-19, 18.5, -17.5, 20, 8, -8][i], Y = [4, 8, 11, 2.6, 14.4, 14.9][i], Z = [-1, -1.5, -4, 0.5, -3, -4][i]; B.anime((t) => { const q = Math.sin(t * 1.6 + i); g.position.set(X + Math.sin(t * 0.3 + i) * 0.6, Y + Math.sin(t * 0.5 + i * 2) * 0.7, Z); g.scale.set(1 + q * 0.12, 1 - q * 0.14, 1 + q * 0.12); }); }
      const po = new Forge(); po.mettre(forme('bille'), '#ffffff', { e: [0.3, 0.17, 0.09] }); po.mettre(forme('cone'), '#ffffff', { x: -0.36, rz: -Math.PI / 2, e: [0.16, 0.24, 0.05] }); const PG = po.geo();
      [['#ffd23f', 12.8, -4, 1, 16], ['#ff7a4a', 5, -8, -1, 20], ['#eaffff', 9, -12, 1, 24]].forEach((q, j) => { const m = new T.InstancedMesh(PG, new T.MeshLambertMaterial({ color: q[0] }), q[4]), d = new T.Object3D(); m.frustumCulled = false; B.add(m); B.anime((t) => { for (let i = 0; i < q[4]; i++) { const u = ((t * 0.035 + j * 0.3) % 1) * 64 - 32; d.position.set(q[3] * u + (alea1(i * 3 + j) - 0.5) * 7, q[1] + (alea1(i * 7 + j) - 0.5) * 3 + Math.sin(t * 2 + i) * 0.15, q[2] + (alea1(i * 11) - 0.5) * 2); d.rotation.y = (q[3] > 0 ? 0 : Math.PI) + Math.sin(t * 9 + i) * 0.25; d.scale.setScalar(1 + alea1(i) * 0.6); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; }); });
      { const f = new Forge(), g = new T.Group(), q = new T.Group(), e = new Forge(); f.mettre(forme('boule'), '#3f7ac0', { e: [7, 2.6, 2.6], peindre: (x, y, z, c) => { if (y < -0.25) c.set('#d8f4ff'); } }); f.mettre(forme('cone'), '#3f7ac0', { x: -7.6, rz: Math.PI / 2, e: [1.4, 4.4, 1.1] }); boule(f, 4.6, -0.1, 2, 0.24, '#0a1a30'); f.mettre(forme('bille'), '#356aa8', { x: 1.6, y: -1.7, z: 2.2, rz: 0.6, rx: 0.5, e: [1.9, 0.24, 0.8] }); e.mettre(forme('bille'), '#3f7ac0', { x: -1, z: 1, ry: 0.6, e: [1.7, 0.2, 0.8] }); e.mettre(forme('bille'), '#3f7ac0', { x: -1, z: -1, ry: -0.6, e: [1.7, 0.2, 0.8] }); q.add(e.objet(null, false, false)); q.position.x = -9.6; g.add(f.objet(null, false, false), q); B.add(g); B.anime((t) => { const u = (t * 0.016 + 0.32) % 1; g.position.set(-46 + 92 * u, 13.2 + Math.sin(t * 0.5) * 0.7, -20); g.rotation.z = Math.cos(t * 0.5) * 0.05; q.rotation.z = Math.sin(t * 1.5) * 0.35; }); }
      B.add(particules(B.s, { n: 130, c: '#e8ffff', t: 0.17, v: [0, 1.1, 0], b: [40, 18, 10], o: [0, 6, -1], s: 0.35 }));
      public3(F, this.foule, (f, x, y, z, t) => { const w = 1.12 + 2 * Math.round(x + 24), o = { vent: w, ventBas: 1 }; f.mettre(forme('bille'), '#fff0d0', Object.assign({ x, y: y + t * 0.95, z, e: [t * 0.12, t * 0.4, t * 0.4] }, o)); f.mettre(forme('bille'), '#fff0d0', Object.assign({ x: x - t, y: y - 0.05, z, e: [t * 0.4, t * 0.22, t * 0.12] }, o)); f.mettre(forme('bille'), '#fff0d0', Object.assign({ x: x + t, y: y - 0.05, z, e: [t * 0.4, t * 0.22, t * 0.12] }, o)); });
    } },
  // 4. Le Sommet : le refuge, la grotte de glace, puis la crête sous l'aurore
  { pal: { mur: '#e8f6ff', trait: '#1d3358', cri: '#2f7fd8' }, sol: '#eaf6ff', echelle: ['#a8683a', '#e8b07a'], borne: '#d8453a', pont: ['#a8683a', '#7a4a28'], foule: ['#2a3350', '#33405f', '#26304a'], amb: ['#dcecff', '#7a8ac0', 2.4], sol3: ['#ffe0d0', 2.7, [-15, 19, 24]], brume: ['#c8c4ee', 50, 150], oeil: ['#38e0ff', '#dff2ff'],
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#ffd8d0'], [0.42, '#ffc4d4'], [0.55, '#c8b0ec'], [0.72, '#6f8ce0'], [1, '#24358c']], { x: 40, y: -4, r: 30, c: '#fff0d0' }));
      [[-14, 26, 70, 13, 0.1], [22, 30, 60, 11, -0.12], [-34, 34, 50, 9, 0.2]].forEach((q, i) => { const p = plan(q[2], q[3], flux({ c: ['#20ffa0', i % 2 ? '#60a0ff' : '#5fffc8', '#ff9af0'], ex: 5, ey: 0.6, v: 0.12, a: 1.25, bord: 0.52, plus: 1 }), q[0], q[1], -66); p.rotation.z = q[4]; B.add(p); });
      // Trois rangs de pics enneigés
      [[-56, 25, 14, '#a8a8e0', 9], [-40, 17, 10, '#8a9ad8', 11], [-27, 10, 7.5, '#7a94cc', 13]].forEach((r, j) => { for (let i = 0; i < r[4]; i++) { const x = (i - (r[4] - 1) / 2) * r[2] * 1.05 + (alea1(i + j * 9) - 0.5) * 4, h = r[1] * (0.65 + alea1(i * 5 + j) * 0.55), g = new T.ConeGeometry(r[2] * 0.95, h, 9, 7), P = g.attributes.position; for (let a = 0; a < P.count; a++) { const b = 1 + (bruit(P.getX(a) * 0.5 + i * 9, P.getY(a) * 0.5 + 40) - 0.5) * 0.45; P.setX(a, P.getX(a) * b); P.setZ(a, P.getZ(a) * b); } const n = g.toNonIndexed(); n.computeVertexNormals(); G.mettre(n, r[3], { x, y: h / 2 - 5, z: r[0], ry: i, peindre: (px, py, pz, c) => { if (py / h + 0.5 > 0.42 + (bruit(px + i * 3, pz) - 0.5) * 0.5) c.set('#ffffff'); } }); } });
      boite(F, 0, -3.3, -6, 90, 2, 24, '#ffffff', { haut: '#ffffff' });
      const sap = (x, y, z, t) => { tube(F, x, y + 0.3 * t, z, 0.13 * t, 0.7 * t, '#7a4a28'); for (let a = 0; a < 4; a++) { cone(F, x, y + (0.95 + a * 0.62) * t, z, (0.95 - a * 0.2) * t, 0.95 * t, '#2f7a6a', { haut: '#4fa088' }); cone(F, x, y + (1.12 + a * 0.62) * t, z, (0.72 - a * 0.16) * t, 0.66 * t, '#ffffff'); } }; [[-18.6, -3, 1.7], [-21.5, -6, 2.3], [-25, -4, 1.9], [19, -3.4, 1.9], [22.4, -7, 2.5], [26, -5, 2], [-29, -9, 2.6], [30, -10, 2.8]].forEach((q) => sap(q[0], -2.4, q[1], q[2]));
      // Rez : le refuge de bois
      for (let r = 0; r < 7; r++) F.mettre(forme('rond'), r % 2 ? '#b87444' : '#a86638', { x: 0, y: 0.26 + r * 0.5, z: -2.5, rz: Math.PI / 2, e: [0.27, 30.6, 0.27], haut: '#c98a58' }); for (let i = 0; i < 5; i++) if (i !== 2) { const x = -11.6 + i * 5.8; fenetre(F, G, x, 1.9, -2.2, 1.9, 1.4, '#6b4326', '#ffb54a', '#fff0b0'); boite(F, x, 1.1, -2.05, 2.3, 0.14, 0.34, '#ffffff'); [-1.3, 1.3].forEach((a) => boite(F, x + a, 1.9, -2.12, 0.5, 1.6, 0.08, '#d8453a')); }
      boite(F, 0, 1.5, -2.2, 3.2, 3, 0.7, '#8a94b0'); for (let i = 0; i < 18; i++) roc(F, -1.4 + (i % 6) * 0.56, 0.4 + Math.floor(i / 6) * 1.1, -1.84, [0.3, 0.34, 0.12], ['#a8b0c8', '#7a84a0'][i % 2]); boite(F, 0, 0.75, -1.84, 1.5, 1.2, 0.1, '#2a1a2a'); boite(F, 0, 1.52, -1.7, 3.4, 0.18, 0.5, '#6b4326'); for (let i = 0; i < 4; i++) cone(G, -0.45 + i * 0.3, 0.5 + (i % 2) * 0.1, -1.74, 0.2, 0.75, '#ff8a2a', { lueur: 1.6, vent: 0.08, haut: '#fff0a0' });
      [[-8.7, '#d8453a'], [3.2, '#2f6fd0'], [8.8, '#ffb020']].forEach((q) => { [-0.16, 0.16].forEach((a) => { boite(F, q[0] + a, 1.15, -2.05, 0.15, 2.3, 0.07, q[1], { rz: a * 0.7 }); }); tube(F, q[0] + 0.5, 0.9, -2.05, 0.03, 1.8, '#d0d8e8', { rz: -0.12 }); });
      // Premier : la grotte de glace, avec ses cristaux
      paroi(F, -15.4, 15.4, HET, 2 * HET, -2.5, 0.42, '#8fd0f4', '#d8f6ff', 56, 9); for (let i = 0; i < 26; i++) { const x = -14.6 + i * 1.17; cristal(i % 2 ? F : G, x, HET + (i % 3 ? 0.1 : 0.2), -2.05 + alea1(i) * 0.3, [0.5 + alea1(i * 3) * 0.4, 0.55 + alea1(i * 5) * 1.05, 0.5], ['#7fe0ff', '#b0f0ff', '#a0b8ff', '#e0c0ff'][i % 4], { rz: (alea1(i * 7) - 0.5) * 0.7 }); cone(F, x + 0.4, 2 * HET - 0.95 + alea1(i * 9) * 0.3, -1.7 + (i % 2) * 0.4, 0.16, 0.7 + alea1(i * 11) * 0.6, '#d8f6ff', { rx: Math.PI, vernis: 1 }); }
      // Second : la crête à ciel ouvert, corniches et fanions
      for (let i = 0; i < 17; i++) { const x = -15 + i * 1.9; roc(F, x, 2 * HET + 0.2, -2.7, [1.2, 0.8 + alea1(i * 3) * 1.1, 0.8], '#8a9cc8'); boule(F, x, 2 * HET + 0.75 + alea1(i * 3) * 0.75, -2.75, 0.9, '#ffffff', { e: [1.15, 0.5, 0.75] }); }
      const fa = [[-13, 2 * HET + 3.4, -1.9], [-4, 2 * HET + 3.2, -1.9], [5, 2 * HET + 3.4, -1.9]]; fa.forEach((q) => tube(F, q[0], 2 * HET + 1.7, q[2], 0.07, 3.4, '#a8683a')); for (let j = 0; j < 2; j++) for (let i = 0; i < 13; i++) { const u = (i + 0.5) / 13, x = mel(fa[j][0], fa[j + 1][0], u), y = mel(fa[j][1], fa[j + 1][1], u) - Math.sin(u * Math.PI) * 0.7; const g = new T.PlaneGeometry(0.42, 0.5, 1, 3); g.translate(0, -0.25, 0); F.mettre(g, ['#ff5a5a', '#ffd23f', '#4fd8a0', '#5fa8ff', '#ffffff'][i % 5], { x, y, z: -1.85, vent: 0.0 }); }
      [['#c98a58', '#b87444', '#ffffff'], ['#a8dcf8', '#d0f2ff', '#8fd8ff'], ['#a8bce0', '#ffffff', '#ffffff']].forEach((q, k) => { bande(F, B, k, { dalle: q[0], dessus: q[1], chant: k ? '#c8ecff' : '#a86638', filet: q[2] }); B.tr(k).forEach((z) => { for (let x = z[0] + 0.5; x < z[1]; x += 0.8) { const g = 0.16 + alea1(x * 7 + k) * 0.3; if (k) cone(F, x, k * HET - 0.4 - g / 2, 1.9, 0.09, 0.3 + g, '#e8faff', { rx: Math.PI, vernis: 1 }); if (k !== 1) F.mettre(forme('bille'), '#ffffff', { x, y: k * HET - 0.02, z: 1.86, e: [0.55, 0.13 + alea1(x) * 0.07, 0.2] }); } }); });
      // Le téléphérique
      { const f = new Forge(), g = new T.Group(); boite(f, 0, 0, 0, 2.2, 1.4, 1.3, '#d8453a'); boite(f, 0, 0.18, 0.62, 1.9, 0.65, 0.1, '#ffe9b0', { lueur: 0.9 }); boite(f, 0, 0.8, 0, 2.4, 0.2, 1.5, '#ffffff'); tube(f, 0, 1.5, 0, 0.06, 1.4, '#3a4668'); g.add(f.objet(null, false)); B.add(g); G.mettre(forme('tube'), '#3a4668', { x: 0, y: 14.7, z: -8, rz: Math.PI / 2 + 0.07, e: [0.04, 90, 0.04] }); B.anime((t) => { const x = Math.sin(t * 0.09) * 24; g.position.set(x, 12.5 + x * 0.07, -8); g.rotation.z = Math.sin(t * 1.3) * 0.04; }); }
      B.add(particules(B.s, { n: 260, c: '#ffffff', t: 0.17, v: [-1.6, -1.5, 0], b: [46, 20, 14], o: [0, 6, 1], s: 0.4 }));
      public3(F, this.foule, (f, x, y, z, t) => { const w = 1.12 + 2 * Math.round(x + 24), o = { vent: w, ventBas: 1 }; f.mettre(forme('bille'), '#ffffff', Object.assign({ x, y: y - t * 0.05, z: z + t * 0.32, e: [t * 0.78, t * 0.72, t * 0.62] }, o)); boule(f, x - t * 0.3, y + t * 0.25, z + t * 0.92, t * 0.12, '#101830', o); boule(f, x + t * 0.3, y + t * 0.25, z + t * 0.92, t * 0.12, '#101830', o); f.mettre(forme('cone'), '#ff9a2a', Object.assign({ x, y, z: z + t * 1.05, rx: Math.PI / 2, e: [t * 0.17, t * 0.3, t * 0.17] }, o)); });
    } },
  // 5. Le Volcan : terrasses de basalte, rideaux de lave et forge des géants
  { pal: { mur: '#ffe0b0', trait: '#3a0c1c', cri: '#ff5a1e' }, sol: '#5a3a5c', echelle: ['#8a7a9a', '#d0c0e0'], borne: '#8a6a9a', pont: ['#7a5a80', '#4a3050'], foule: ['#ff5a2a', '#ff8a2a', '#e8344a', '#ffb02e'], amb: ['#ffd8c8', '#b85a5a', 2.5], sol3: ['#ffd0a0', 2.5, [-15, 18, 24]], brume: ['#e8705a', 48, 150],
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#ff6a2a'], [0.4, '#ff9a4a'], [0.52, '#ff7a5a'], [0.7, '#b84a86'], [1, '#4a2a7a']], { x: 0, y: 4, r: 36, c: '#ffe08a' }));
      const la = flux({ c: ['#e8380f', '#ff8a1a', '#fff0a0'], ex: 3, ey: 5, v: 0.9 }), lac = flux({ c: ['#c82a10', '#ff7a1a', '#ffe890'], ex: 26, ey: 6, v: 0.18 });
      // Le grand cône, son cratère et ses coulées
      { const g = new T.CylinderGeometry(6, 34, 32, 30, 12, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i) / 32 + 0.5, r = Math.pow(1 - v, 1.5) * 28 + 6 + (bruit(P.getX(i) * 0.2, P.getY(i) * 0.3 + P.getZ(i) * 0.2) - 0.5) * 4, a = Math.hypot(P.getX(i), P.getZ(i)); P.setX(i, P.getX(i) * r / a); P.setZ(i, P.getZ(i) * r / a); } const n = g.toNonIndexed(); n.computeVertexNormals(); G.mettre(n, '#8a4a78', { x: 2, y: 8, z: -58, peindre: (x, y, z, c) => { c.lerp(coul('#d8708a'), borne(y / 32 + 0.4, 0, 1) * 0.6); const a = Math.atan2(x, z) + Math.sin(y * 0.35) * 0.13; [-0.62, -0.1, 0.45].forEach((q, i) => { if (Math.abs(a - q) < 0.035 + (0.5 - y / 32) * 0.03) c.set(i % 2 ? '#ffb03a' : '#ff6a1a'); }); } }); }
      const ba = new T.Mesh(new T.SphereGeometry(7, 20, 12), new T.MeshBasicMaterial({ color: '#ffd06a', transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, fog: false })); ba.position.set(2, 25, -57); B.add(ba); B.anime((t) => ba.scale.setScalar(1 + 0.12 * Math.sin(t * 3) + MONDE.trem * 0.8));
      { const v = new Forge(); for (let a = 0; a < 9; a++) v.mettre(forme('nuage'), a % 2 ? '#8a4a80' : '#a85a88', { x: 2 + (a % 3 - 1) * 3 + a * 1.6, y: 27 + a * 1.5, z: -56 - a, e: 3 + a * 0.55, haut: '#ff9a7a' }); B.add(v.objet(null, false, false)); }
      for (let i = 0; i < 22; i++) { const x = -48 + i * 4.6; G.mettre(forme('roc'), ['#7a3f6c', '#8f4a72'][i % 2], { x, y: -2, z: -30 - (i % 3) * 5, ry: i, e: [3.4, 3 + alea1(i * 3) * 6, 3], haut: '#e87a6a' }); }
      B.add(plan(130, 26, lac, 0, -3, -16, 0, -Math.PI / 2 + 0.12));
      // Des éclats de lave qui jaillissent du cratère et du lac
      { const n = 46, m = new T.InstancedMesh(forme('roc'), new T.MeshBasicMaterial({ color: '#ffb02e' }), n), d = new T.Object3D(); m.frustumCulled = false; B.add(m); B.anime((t) => { for (let i = 0; i < n; i++) { const T0 = 2.2 + alea1(i) * 1.4, u = (t + alea1(i * 3) * 9) % T0, g = i < 24, f = 1 + MONDE.trem * 0.6; if (g) d.position.set(2 + (alea1(i * 5) - 0.5) * 15 * u, 25 + (13 * f + alea1(i * 7) * 6) * u - 7 * u * u, -56); else d.position.set(-30 + alea1(i * 5) * 60 + (alea1(i * 9) - 0.5) * 2 * u, -3 + (6 + alea1(i * 7) * 3) * u - 5 * u * u, -9 - alea1(i * 2) * 8); d.scale.setScalar((g ? 0.55 : 0.2) * (1 - u / T0 * 0.6)); d.rotation.set(t * 3 + i, t * 2, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; }); }
      const bas = ['#5f55a0', '#7060b4', '#50488c'];
      for (let k = 0; k < 3; k++) {
        const y = k * HET, tr = [[[-15.4, -5.2], [-1.6, 6.6], [10, 15.4]], [[-15.4, -9.6], [-6, 3.8], [7.4, 15.4]], [[-15.4, -3.2], [0.4, 8.6], [12, 15.4]]][k];
        // Orgues basaltiques par morceaux ; dans les trous, les rideaux de lave
        tr.forEach((q) => { for (let x = q[0] + 0.3; x < q[1]; x += 0.6) { const h = 3.5 - (alea1(x * 7 + k) < 0.3 ? alea1(x * 3) * 1.1 : 0); F.mettre(forme('hexa'), bas[Math.floor(alea1(x * 5 + k * 3) * 3)], { x, y: y + h / 2, z: -2.5 + alea1(x * 9 + k) * 0.4, e: [0.36, h, 0.36], ry: alea1(x) * 0.3, haut: '#9a7cc8' }); } });
        for (let i = 0; i < 2; i++) { const a = tr[i][1], b = tr[i + 1][0]; B.add(plan(b - a + 0.5, 3.6, la, (a + b) / 2, y + 1.7, -2.75)); for (let j = 0; j < 6; j++) roc(F, j % 2 ? a + 0.1 : b - 0.1, y + 0.3 + j * 0.6, -2.3, 0.42, '#6a4a74'); for (let j = 0; j < 5; j++) boule(G, a + 0.3 + j * (b - a - 0.6) / 4, y + 0.06, -2.3, 0.3 + alea1(j) * 0.16, '#ffd04a', { lueur: 1.2, e: [0.42, 0.2, 0.3] }); }
        bande(F, B, k, { dalle: '#5a3a5e', dessus: '#a58cc8', chant: '#ff9a3a', lueur: 0.55, filet: '#d8c0f0' }); B.tr(k).forEach((q) => { for (let x = q[0] + 0.6; x < q[1] - 0.6; x += 1.15) { boite(G, x, y + 0.02, (alea1(x) - 0.5) * 3.4, 0.7 + alea1(x * 3), 0.02, 0.05, '#ff8a2a', { lueur: 1, ry: (alea1(x * 5) - 0.5) * 2.4 }); if (k) F.mettre(forme('cone'), '#7a5684', { x, y: y - 0.62, z: 1.7 - alea1(x) * 0.8, rx: Math.PI, e: [0.2, 0.5 + alea1(x * 9) * 0.4, 0.2] }); } });
        for (let i = 0; i < 7; i++) { const x = -13.8 + i * 4.4 + k * 0.8, c = ['#ff5a8a', '#ffb03a', '#c86aff'][(i + k) % 3]; if (Math.abs(x) < 15) { cristal(G, x, y + 0.1, -1.75, [0.5, 0.75 + alea1(i * 3 + k) * 0.5, 0.5], c, { rz: 0.3, lueur: 0.6 }); cristal(G, x + 0.4, y + 0.05, -1.65, [0.4, 0.5, 0.4], c, { rz: -0.4, lueur: 0.6 }); } }
        [-11, 1.8, 13].forEach((x, i) => { const X = x - k * 1.1; tube(F, X, y + 2.2, -1.75, 0.05, 2.4, '#4a3454'); F.mettre(forme('rond'), '#5a4468', { x: X, y: y + 1.2, z: -1.75, e: [0.42, 0.3, 0.42] }); boule(G, X, y + 1.4, -1.75, 0.34, '#ffc04a', { lueur: 1.5 }); });
      }
      // La forge des géants : enclumes, chaînes et masques de feu
      [[-8.6, 0], [4.6, 1], [-7.6, 2]].forEach((q) => { const x = q[0], y = q[1] * HET + 1.95; F.mettre(forme('roc'), '#6a4a78', { x, y, z: -1.95, e: [1.1, 1.3, 0.55] }); [-1, 1].forEach((a) => { cone(F, x + a * 0.95, y + 1.05, -1.95, 0.24, 1.1, '#e8d0c0', { rz: -a * 0.5 }); F.mettre(forme('bille'), '#ffd04a', { x: x + a * 0.42, y: y + 0.25, z: -1.42, rz: a * 0.4, e: [0.28, 0.13, 0.1], lueur: 1.6 }); }); boite(F, x, y - 0.5, -1.42, 1, 0.26, 0.12, '#ff8a2a', { lueur: 1.4 }); [-0.3, 0, 0.3].forEach((a) => cone(F, x + a, y - 0.42, -1.34, 0.09, 0.24, '#fff0d8', { rx: Math.PI })); });
      bande(F, B, 3, { dalle: '#5a3a5e', dessus: '#8a78b8', chant: '#ff9a3a', lueur: 0.55, filet: '#d0a8b8' }); for (let i = 0; i < 13; i++) { const x = -14.8 + i * 2.45; F.mettre(forme('roc'), bas[i % 3], { x, y: 3 * HET + 0.4, z: -1.2, ry: i, e: [1.2, 0.8 + alea1(i * 7) * 1.3, 1], haut: '#b890d8' }); if (i % 3 === 1) cristal(G, x + 0.8, 3 * HET + 0.4, 0.3, 1, '#ff7a4a', { lueur: 0.7 }); }
      [[-19, 4.5], [19.4, 5.5], [-24, 8], [25, 9]].forEach((q, i) => { F.mettre(forme('rocher'), '#7a5080', { x: q[0], y: q[1] - 5, z: -5 - i * 1.5, e: [2.6, q[1], 2.4], haut: '#c0809a' }); B.add(plan(1, q[1] * 1.3, la, q[0] + 0.2, q[1] - 5, -2.7 - i * 1.4)); });
      B.add(particules(B.s, { n: 170, c: '#ffb84a', t: 0.17, v: [0.5, 1.7, 0], b: [44, 19, 10], o: [0, 6, 0], s: 0.6, sc: 1, plus: 1 }));
      public3(F, this.foule, (f, x, y, z, t) => { const w = 1.12 + 2 * Math.round(x + 24), o = { vent: w, ventBas: 1 }; cone(f, x - t * 0.55, y + t * 1, z, t * 0.2, t * 0.6, '#fff0d0', Object.assign({ rz: 0.4 }, o)); cone(f, x + t * 0.55, y + t * 1, z, t * 0.2, t * 0.6, '#fff0d0', Object.assign({ rz: -0.4 }, o)); boite(f, x, y - t * 0.3, z + t * 0.88, t * 0.6, t * 0.14, 0.06, '#fff0d0', o); });
    } },
];

// ---------- Six lieux de plus ----------
// En plus des champs des premiers lieux : cote (corps, dessus, liseré, palier de la pente finale), deb (débris d'une secousse), habit(B, x, y) : ce qui entoure l'Œil.
function spirale() { if (!FORMES.spirale) FORMES.spirale = new T.RingGeometry(0.02, 1, 36, 7); return FORMES.spirale; }
function cercle() { if (!FORMES.cercle) FORMES.cercle = new T.TorusGeometry(1, 0.02, 6, 60); return FORMES.cercle; }
function beignet() { if (!FORMES.beignet) FORMES.beignet = new T.TorusGeometry(1, 0.45, 9, 20); return FORMES.beignet; }
function sucette(F, x, y, z, r, h, c1, c2, o) { tube(F, x, y + h / 2, z, 0.09 * r + 0.03, h, '#fff6ee'); rond(F, x, y + h + r * 0.8, z, r * 1.02, 0.3 * r, c1, Object.assign({ rx: Math.PI / 2 }, o)); F.mettre(spirale(), c1, Object.assign({ x, y: y + h + r * 0.8, z: z + 0.16 * r, e: r, vernis: 0.8, peindre: (a, b, d, c) => { if (Math.sin(Math.atan2(b, a) * 3 + Math.hypot(a, b) * 7) > 0) c.set(c2); } }, o)); }
function donut(F, x, y, z, r, c, o) { F.mettre(beignet(), '#e0a060', Object.assign({ x, y, z, e: r }, o)); F.mettre(beignet(), c, Object.assign({ x, y, z: z + 0.09 * r, e: [r * 1.02, r * 1.02, r], vernis: 0.8 }, o)); for (let i = 0; i < 12; i++) { const a = i * 0.524 + 0.2, q = r * (0.85 + (i % 3) * 0.16); boite(F, x + Math.cos(a) * q, y + Math.sin(a) * q, z + r * 0.54, r * 0.2, r * 0.07, 0.05, ['#ffffff', '#ffe04a', '#5fd8ff', '#8affa0'][i % 4], { rz: i * 1.7 }); } }
function canne(F, x, y, z, h, s, c) { const p = [[0, 0, 0], [0, h * 0.5, 0], [0, h * 0.8, 0], [0.16 * h * s, h, 0], [0.34 * h * s, h * 0.86, 0], [0.34 * h * s, h * 0.72, 0]]; F.mettre(tuyau(p, 0.05 * h + 0.02, 7, 26), '#ffffff', { x, y, z, vernis: 0.8, peindre: (a, b, d, k) => { if (Math.sin((b + a * s) * 24 / h) > 0) k.set(c || '#ff3a5e'); } }); }
// Une guirlande d'ampoules qui pend entre deux points
function guirlande(F, G, x0, y0, x1, y1, z, n, cs, creux) { const P = (u) => [mel(x0, x1, u), mel(y0, y1, u) - Math.sin(u * Math.PI) * creux, z]; F.mettre(tuyau([P(0), P(0.25), P(0.5), P(0.75), P(1)], 0.025, 4, 10), '#3a2a4a'); for (let i = 0; i < n; i++) { const q = P((i + 0.5) / n); F.mettre(forme('grain'), cs[i % cs.length], { x: q[0], y: q[1] - 0.12, z: q[2], e: [0.12, 0.15, 0.12], lueur: 1.5 }); } }
function toile(F, x, y, z, r, a0, a1) { const c = '#e8e0ff'; for (let i = 0; i < 5; i++) { const a = mel(a0, a1, i / 4); tube(F, x + Math.cos(a) * r / 2, y + Math.sin(a) * r / 2, z, 0.015, r, c, { rz: a - Math.PI / 2 }); if (i) { const b = mel(a0, a1, (i - 1) / 4); for (let j = 1; j < 5; j++) { const q = r * j / 4.6, xa = Math.cos(a) * q, ya = Math.sin(a) * q, xb = Math.cos(b) * q, yb = Math.sin(b) * q; tube(F, x + (xa + xb) / 2, y + (ya + yb) / 2, z, 0.012, Math.hypot(xa - xb, ya - yb), c, { rz: Math.atan2(ya - yb, xa - xb) - Math.PI / 2 }); } } } }
function citrouille(F, G, x, y, z, r) { for (let i = 0; i < 6; i++) boule(F, x + Math.cos(i * 1.047) * r * 0.42, y + r * 0.72, z + Math.sin(i * 1.047) * r * 0.42, r, '#ff8a1e', { e: [r * 0.62, r * 0.78, r * 0.62], haut: '#ffb04a' }); tube(F, x, y + r * 1.55, z, r * 0.12, r * 0.4, '#4a8a3a', { rz: 0.25 }); [-1, 1].forEach((a) => cone(G, x + a * r * 0.4, y + r * 0.95, z + r * 0.94, r * 0.2, r * 0.32, '#fff08a', { lueur: 1.6 })); for (let i = 0; i < 4; i++) boite(G, x + (i - 1.5) * r * 0.26, y + r * 0.5 + (i % 2) * r * 0.08, z + r * 0.98, r * 0.2, r * 0.17, 0.05, '#fff08a', { lueur: 1.6 }); }
// Un groupe qui bouge : fabrique un objet à part et le rend
function mobile(B, faire, mat) { const f = new Forge(), g = new T.Group(); faire(f); g.add(f.objet(mat || null, false, false)); B.add(g); return g; }
// Une ogive : un vitrail fait de losanges de couleur, dans son cadre de pierre
function vitrail(F, G, x, y, z, l, h, cs) {
  boite(F, x - l / 2 - 0.09, y + h * 0.36, z, 0.18, h * 0.74, 0.3, '#8a7ab8'); boite(F, x + l / 2 + 0.09, y + h * 0.36, z, 0.18, h * 0.74, 0.3, '#8a7ab8'); boite(F, x, y - 0.06, z + 0.05, l + 0.5, 0.16, 0.45, '#a898d0');
  [-1, 1].forEach((s) => boite(F, x + s * l * 0.27, y + h * 0.86, z, 0.18, l * 0.8, 0.3, '#8a7ab8', { rz: s * 0.72 }));
  const n = 4, m = Math.round(h / (l / n)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const u = (j + 0.5) / m, X = (i + 0.5) / n - 0.5, lim = u < 0.72 ? 0.5 : 0.5 * (1 - (u - 0.72) / 0.3); if (Math.abs(X) > lim) continue; boite(G, x + X * l, y + u * h, z - 0.02, l / n * 0.9, h / m * 0.9, 0.05, cs[(i * 3 + j * 5 + (i * j) % 3) % cs.length], { lueur: 0.95 }); }
}
LIEUX.push(
  // 6. La Confiserie : pain d'épices, sucettes géantes et rivière de chocolat
  { pal: { mur: '#ffe0f0', trait: '#5a1a3a', cri: '#ff4a8a' }, sol: '#8ad0a8', echelle: ['#ff6a8a', '#ffffff'], borne: '#ff8ab0', pont: ['#f0c080', '#c88a4a'], foule: ['#ff5a6a', '#ffb02e', '#6ade6a', '#5fb8ff', '#c87aff', '#ffe04a'], amb: ['#fff0f6', '#c890a0', 2.2], sol3: ['#fff0d0', 2.4, [-14, 18, 24]], brume: ['#ffc8e0', 45, 140], cote: ['#ff9ac0', '#fff0f6', '#ffffff', '#ffb8d4'], deb: '#ff9ac8',
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#ffb0d0'], [0.4, '#ffd0e0'], [0.55, '#ffe8d8'], [0.75, '#a8e0f8'], [1, '#78b8f0']], { x: 26, y: 18, r: 26, c: '#fffbe0' }));
      // Des montagnes de glace en cornet et une forêt de sucettes
      for (let i = 0; i < 15; i++) { const x = -50 + i * 7.2, h = 7 + alea1(i * 3) * 11, r = 4.2 + alea1(i) * 1.5, c = ['#ff9ac0', '#a8e8c8', '#fff0c0', '#c8a8f0', '#a86a4a'][i % 5]; cone(G, x, h - 11, -46 - (i % 2) * 5, r, 18, '#e8b070', { rx: Math.PI }); G.mettre(forme('nuage'), c, { x, y: h - 0.6, z: -46 - (i % 2) * 5, e: r * 0.72, haut: '#ffffff' }); boule(G, x, h + r * 0.7, -46 - (i % 2) * 5, r * 0.72, c, { haut: '#ffffff' }); boule(G, x + 0.5, h + r * 1.45, -45 - (i % 2) * 5, 0.8, '#ff3a5e', { vernis: 1 }); }
      for (let i = 0; i < 13; i++) { const x = -34 + i * 5.6 + alea1(i) * 2; sucette(G, x, -6, -20 - (i % 3) * 4, 1.9 + alea1(i * 5), 5 + alea1(i * 7) * 9, ['#ff5a8a', '#5fc8ff', '#8ade5a', '#ffb02e', '#b47aff'][i % 5], '#ffffff'); }
      B.add(plan(120, 16, flux({ c: ['#5a2a18', '#8a4a28', '#c88a5a'], ex: 22, ey: 5, v: 0.3 }), 0, -4, -13, 0, -Math.PI / 2 + 0.15));
      const cho = flux({ c: ['#6a3018', '#9a5a30', '#d8a070'], ex: 3, ey: 4, v: 1.3 }), mur = ['#d89050', '#8a4a2c', '#f0c088'];
      const M = [[[-15.4, -8.6], [-3.4, 4.4], [9.2, 15.4]], [[-15.4, -9.8], [-4.4, 2.6], [7.6, 15.4]], [[-15.4, -10.4], [-0.4, 6], [10.8, 15.4]]];
      for (let k = 0; k < 3; k++) {
        const y = k * HET; bande(F, B, k, { dalle: '#c88048', dessus: ['#ffd0e4', '#fff4e4', '#c8f0e0'][k], chant: '#e8a868', filet: '#ffffff' });
        // Le glaçage qui coule sur la tranche, et les vermicelles
        B.tr(k).forEach((q) => { for (let x = q[0] + 0.2; x < q[1]; x += 0.42) { const g = 0.1 + alea1(x * 7 + k) * 0.28; F.mettre(forme('grain'), ['#ff9ac0', '#ffffff', '#8ae0c8'][k], { x, y: y - 0.1 - g / 2, z: 2, e: [0.24, 0.14 + g, 0.1], vernis: 1 }); } for (let i = 0; i < (q[1] - q[0]) * 3; i++) boite(F, q[0] + 0.3 + alea1(i * 3 + k) * (q[1] - q[0] - 0.6), y + 0.03, -1.9 + alea1(i * 7) * 3.6, 0.2, 0.03, 0.06, ['#ff4a7a', '#ffd23a', '#5fc8ff', '#7ade6a', '#b47aff'][i % 5], { ry: i * 2.3 }); });
        M[k].forEach((q, j) => { const l = q[1] - q[0], x = (q[0] + q[1]) / 2;
          if (k === 1) { const n = Math.round(l / 0.95); boite(F, x, y + 1.76, -2.6, l, 3.5, 0.24, '#5a2a18'); for (let a = 0; a < n; a++) for (let b = 0; b < 4; b++) { boite(F, q[0] + (a + 0.5) * l / n, y + 0.45 + b * 0.86, -2.42, l / n * 0.88, 0.76, 0.16, '#7a3c22', { haut: '#a05a34', vernis: 0.5 }); boite(F, q[0] + (a + 0.5) * l / n, y + 0.45 + b * 0.86, -2.33, l / n * 0.6, 0.48, 0.06, '#8e4a2a', { vernis: 0.5 }); } }
          else { boite(F, x, y + 1.76, -2.55, l, 3.5, 0.3, mur[k], { haut: k ? '#ffe0b0' : '#eaa868' }); if (k === 2) for (let a = 0; a < l / 0.6; a++) { boite(F, q[0] + a * 0.6 + 0.2, y + 1.76, -2.38, 0.05, 3.4, 0.04, '#d89a58', { rz: 0.0 }); } for (let a = 0; a < 7; a++) boite(F, x, y + 0.3 + a * 0.5, -2.38, l, 0.05, 0.04, k ? '#d89a58' : '#c87c40'); }
          [q[0], q[1]].forEach((X) => { if (Math.abs(X) < 15) for (let b = 0; b < 8; b++) boule(F, X, y + 0.25 + b * 0.46, -2.3, 0.25, k === 1 ? '#ffd0e4' : '#ffffff', { vernis: 0.6 }); }); });
        // Dans les trous, la cascade de chocolat ou des cannes de sucre d'orge
        [0, 1].forEach((j) => { const a = M[k][j][1], b = M[k][j + 1][0]; if ((j + k) % 2 === 0) { canne(F, a + 0.9, y, -2.2, 2.9, 1, '#ff3a5e'); canne(F, b - 0.9, y, -2.2, 2.9, -1, ['#3ac88a', '#5fa8ff'][j]); } });
      }
      B.add(plan(3.4, 16, cho, 6.8, 2.6, -6.4)); for (let i = 0; i < 10; i++) boule(G, 5 + (i % 2) * 3.6, -4 + i * 1.5, -6.3, 0.7 + alea1(i) * 0.5, '#ffffff', { haut: '#ffd0e4' });
      // Rez : les maisons de pain d'épices. Premier : la vitrine aux donuts. Second : les sucettes et les meringues.
      [[-12.4, '#ff6a9a'], [0.4, '#5fc8b0'], [12.2, '#ffb02e']].forEach((q) => { fenetre(F, G, q[0], 1.9, -2.3, 1.5, 1.3, '#ffffff', '#ffd86a', '#fff4b0'); [-1, 1].forEach((s) => boite(F, q[0] + s * 0.62, 3.02, -2.1, 1.6, 0.2, 0.5, '#ffffff', { rz: -s * 0.45 })); for (let i = 0; i < 7; i++) boule(F, q[0] - 1.2 + i * 0.4, 3.35 - Math.abs(i - 3) * 0.19, -1.85, 0.15, i % 2 ? q[1] : '#ffffff', { vernis: 1 }); for (let i = 0; i < 5; i++) boule(F, q[0] - 0.8 + i * 0.4, 0.95, -2.1, 0.17, ['#ff4a7a', '#ffd23a', '#5fc8ff', '#7ade6a', '#b47aff'][i], { vernis: 1 }); });
      [[-13.2, 1, '#ff7ab0'], [-11, 2.1, '#8a4ad8'], [-2.6, 2.1, '#ffd23a'], [0.6, 1.1, '#5fd0ff'], [9.4, 2.1, '#ff5a7a'], [11.8, 1.2, '#7ade8a']].forEach((q) => donut(F, q[0], HET + q[1] + 0.1, -2.05, 0.66, q[2]));
      [[-12.8, '#ff5a8a'], [1.2, '#5fb8ff'], [4.4, '#ffb02e'], [13, '#8a6aff']].forEach((q, i) => sucette(F, q[0], 2 * HET, -1.95, 0.8, 1.5 + (i % 2) * 0.4, q[1], '#ffffff'));
      for (let i = 0; i < 9; i++) { const x = [-14.4, -11.4, 2.8, 5.4, 11.6, 14.4, -14.2, 3.6, 10][i], k = i < 6 ? 2 : 0; [0.42, 0.32, 0.2].forEach((r, j) => boule(F, x, k * HET + 0.2 + j * 0.3, -1.85, r, ['#ffffff', '#ffd0e4', '#d0f4e8'][i % 3], { e: [r, r * 0.7, r] })); }
      // Le toit : crème fouettée, cerises et cannes géantes
      bande(F, B, 3, { dalle: '#c88048', dessus: '#ff9ac0', chant: '#e8a868', filet: '#ffffff' }); for (let i = 0; i < 16; i++) { const x = -14.4 + i * 1.92; [0.95, 0.68, 0.4].forEach((r, j) => boule(F, x, 3 * HET + 0.25 + j * 0.42, -0.6, r, '#ffffff', { e: [r, r * 0.62, r], haut: '#fff0f8' })); if (i % 3 === 1) { boule(F, x, 3 * HET + 1.55, -0.6, 0.36, '#ff2a4e', { vernis: 1 }); tube(F, x + 0.12, 3 * HET + 2, -0.6, 0.03, 0.6, '#4a8a3a', { rz: -0.3 }); } }
      canne(F, -17.6, -2.2, -3, 12, 1, '#ff3a5e'); canne(F, 18, -2.2, -3, 13, -1, '#3ac88a'); canne(F, 21, -2.2, -6, 9, -1, '#ff3a5e'); canne(F, -21, -2.2, -6, 9.5, 1, '#5fa8ff');
      // Une montgolfière en guimauve
      { const g = mobile(B, (f) => { boule(f, 0, 0, 0, 2, '#ff8ab8', { e: [2, 2.2, 2], peindre: (x, y, z, c) => { if (Math.sin(Math.atan2(z, x) * 5) > 0) c.set('#ffffff'); } }); boite(f, 0, -3.1, 0, 0.9, 0.7, 0.9, '#c88048'); [-1, 1].forEach((a) => tube(f, a * 0.5, -2.3, 0, 0.03, 1.3, '#ffffff', { rz: a * 0.25 })); bulle(f, 0, -2.6, 0, 0.3, '#ffe04a'); }); B.anime((t) => g.position.set(Math.sin(t * 0.07) * 22, 15.4 + Math.sin(t * 0.6) * 0.4, -12)); }
      B.add(particules(B.s, { n: 130, c: '#ffffff', t: 0.13, v: [0.3, -0.5, 0], b: [40, 18, 8], o: [0, 7, 0], s: 0.5, sc: 0.6 }));
      public3(F, this.foule, (f, x, y, z, t, i) => { const o = { vent: 1.12 + 2 * Math.round(x + 24), ventBas: 1, vernis: 1 }, c = this.foule[i % 6]; [-1, 1].forEach((s) => boule(f, x + s * t * 0.7, y + t * 0.75, z, t * 0.36, c, o)); boule(f, x, y - t * 0.12, z + t * 0.72, t * 0.4, '#ffffff', o); });
    } },
  // 7. Le Château hanté, une nuit de pleine lune
  { pal: { mur: '#e0d0ff', trait: '#1a0c30', cri: '#a04aff' }, sol: '#3a3458', echelle: ['#6a5a8a', '#c0b0e0'], borne: '#6a5a9a', pont: ['#8a6a5a', '#5a4038'], foule: ['#e8f0ff', '#c8f0d8', '#ffb04a', '#d0b8ff'], amb: ['#c8c0ff', '#5a4a90', 2.5], sol3: ['#d0d8ff', 1.9, [14, 20, 22]], brume: ['#5a4aa0', 40, 140], oeil: ['#8aff5a', '#5a3a8a'], cote: ['#5a4c88', '#9a8cc8', '#a0ff6a', '#7a6ab0'], deb: '#a89ac8',
    habit(B, x, y) { for (let i = 0; i < 12; i++) { const a = i * 0.5236; boule(B.F, x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.4, -1.8, 0.22, '#e8b84a', { vernis: 1 }); } [-1, 1].forEach((s) => torche(B.F, B.G, x + s * 2.6, y - 0.3, -1.9, '#8aff5a')); },
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#ff8a5a'], [0.36, '#c85a9a'], [0.52, '#6a4ac0'], [0.75, '#3a3490'], [1, '#1c1c5a']], { x: 24, y: 16, r: 22, c: '#c8b8ff' }));
      const lu = new T.Mesh(new T.CircleGeometry(8, 44), new T.MeshBasicMaterial({ color: '#fff6d8', fog: false })); lu.position.set(22, 21, -70); B.add(lu); for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.CircleGeometry(0.7 + alea1(i) * 1.1, 20), new T.MeshBasicMaterial({ color: '#e8dcb8', fog: false })); m.position.set(18 + alea1(i * 3) * 8, 17 + alea1(i * 7) * 8, -69.8); B.add(m); }
      // La colline aux tours, le cimetière, les arbres morts
      for (let i = 0; i < 12; i++) { const x = -44 + i * 8 + alea1(i) * 2, h = 8 + alea1(i * 5) * 16, z = -40 - (i % 3) * 5; rond(G, x, h / 2 - 8, z, 2.2, h + 8, '#4a3c88', { haut: '#6a58b0' }); cone(G, x, h + 0.2, z, 3, 7, '#3a2c70', { haut: '#8a5ab0' }); for (let a = 0; a < 3; a++) if (alea1(i * 7 + a) > 0.3) boite(G, x - 0.6 + (a % 2) * 1.2, h - 6 - a * 3, z + 2.15, 0.6, 1.2, 0.1, '#ffd86a', { lueur: 1.2 }); }
      for (let i = 0; i < 26; i++) { const x = -40 + i * 3.2; boite(G, x, -4.6 + alea1(i * 3) * 0.6, -16 - (i % 4) * 3, 1.2, 2.2, 0.4, '#7a70a8', { rz: (alea1(i) - 0.5) * 0.4, haut: '#a8a0d0' }); }
      [[-19.5, -5, 1.4, 1], [20, -5, 1.5, -1], [-26, -12, 2, 1], [27, -13, 2, -1]].forEach((q) => { const s = q[2]; F.mettre(tuyau([[0, 0, 0], [0.2 * q[3], 2.5, 0], [-0.3 * q[3], 5, 0], [0.8 * q[3], 7.5, 0]], (u) => 0.45 - u * 0.36, 7, 12), '#4a3860', { x: q[0], y: -2.5, z: q[1], e: s }); [[2.6, 1], [3.8, -1], [5.2, 1], [6, -1]].forEach((b) => F.mettre(tuyau([[0, b[0], 0], [b[1] * 1.1, b[0] + 0.8, 0.2], [b[1] * 1.7, b[0] + 0.7, 0.3], [b[1] * 2.3, b[0] + 1.5, 0.3]], (u) => 0.19 - u * 0.15, 5, 8), '#4a3860', { x: q[0], y: -2.5, z: q[1], e: s })); });
      const st = ['#6a5e98', '#7a6ea8', '#5c5288'], mu = [['#5a7098', '#6a82a8', '#4e6288'], ['#8a4a72', '#9a5680', '#7a4068'], ['#8a6a5c', '#9a7868', '#7a5c50']], cs = [['#ff5a7a', '#ffb02e', '#ff8a4a', '#c84aff'], ['#4ac8ff', '#6a7aff', '#4affc8', '#c88aff'], ['#ffd23a', '#ff6ab0', '#8aff6a', '#6ab0ff']];
      const M = [[[-15.4, -11.2], [-1.8, 5], [9, 15.4]], [[-15.4, -7.4], [-3.4, 4], [8, 15.4]], [[-15.4, -9], [-5, 1.4], [5.4, 15.4]]];
      for (let k = 0; k < 3; k++) {
        const y = k * HET; bande(F, B, k, { dalle: '#4a4078', dessus: ['#8a80b8', '#a03a5a', '#9a7a68'][k], chant: '#7a6eb0', filet: k === 1 ? '#e8b84a' : '#a89cd8' });
        B.tr(k).forEach((q) => { for (let x = q[0] + 0.8; x < q[1]; x += k === 2 ? 0.7 : 1.4) if (k !== 1) boite(F, x, y + 0.02, -0.25, 0.05, 0.03, 4.2, k ? '#7a5c4c' : '#6a60a0'); else F.mettre(forme('boite'), '#e8b84a', { x, y: y + 0.02, z: 0.1, ry: 0.785, e: [0.3, 0.03, 0.3] }); });
        M[k].forEach((q) => { const n = Math.round((q[1] - q[0]) / 1.15), l = (q[1] - q[0]) / n; for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) boite(F, q[0] + (i + 0.5) * l + (r % 2 ? 0.14 : -0.14), y + 0.35 + r * 0.7, -2.55 + alea1(i * 3 + r * 7 + k) * 0.1, l * 0.95, 0.65, 0.35, mu[k][Math.floor(alea1(i * 5 + r * 3 + k * 11) * 3)]); });
        // Dans les ouvertures : arcs brisés et rideaux déchirés
        [0, 1].forEach((j) => { const a = M[k][j][1], b = M[k][j + 1][0], m = (a + b) / 2; pilier(F, a, y, -2.2, 0.3, 3.5, '#8a7ec0', '#a89cd8'); pilier(F, b, y, -2.2, 0.3, 3.5, '#8a7ec0', '#a89cd8'); [-1, 1].forEach((s) => boite(F, m + s * (b - a) * 0.26, y + 3.05, -2.3, 0.3, (b - a) * 0.6, 0.3, '#8a7ec0', { rz: s * 1.08 })); toile(F, a + 0.3, y + 3.2, -2.05, 1.5, -1.5, 0); });
        for (let i = 0; i < 4; i++) { const x = [-13.4, -5.8, 3.2, 12.6][i] + (k - 1) * 0.6; torche(F, G, x, y + 1.9, -1.9, ['#ffb02e', '#ffb02e', '#8aff5a'][k]); }
      }
      // Rez : la crypte. Premier : la galerie des portraits. Second : le grenier aux vitraux.
      [[-13.2, 0.2], [2.2, 0], [11, 0]].forEach((q, i) => { boite(F, q[0], 1.3, -2.05, 1.2, 2.5, 0.5, '#8a5a3a', { rz: 0.06 * (i - 1) }); boite(F, q[0], 1.36, -1.8, 0.95, 2.2, 0.12, '#a8704a', { rz: 0.06 * (i - 1) }); boite(F, q[0], 1.7, -1.7, 0.12, 0.9, 0.08, '#e8b84a', { vernis: 1 }); boite(F, q[0], 1.9, -1.7, 0.5, 0.12, 0.08, '#e8b84a', { vernis: 1 }); });
      [[-0.6, 0.5], [4.2, 0.62], [9.6, 0.46], [14, 0.5], [-11.8, 0.42]].forEach((q) => citrouille(F, G, q[0], 0, -1.7, q[1]));
      [[-12.9, '#c85a7a'], [-9.6, '#5a9a8a'], [-1.4, '#c8904a'], [2, '#7a6ad0'], [10.2, '#5a8ac8'], [13.1, '#a85a9a']].forEach((q, i) => { const x = q[0], y = HET + 2; boite(F, x, y, -2.28, 1.75, 2.15, 0.16, '#e8b84a', { vernis: 0.8 }); boite(F, x, y, -2.18, 1.4, 1.8, 0.06, q[1], { haut: '#2a1c4a' }); boule(F, x, y + 0.05, -2.1, 0.4, ['#d8f0c0', '#f0d8c8', '#d0d8f8'][i % 3], { e: [0.4, 0.5, 0.2] }); boule(F, x, y - 0.75, -2.12, 0.6, '#2a1c4a', { e: [0.62, 0.42, 0.18] }); if (i % 2) cone(F, x, y + 0.72, -2.08, 0.46, 0.7, '#2a1c4a'); [-1, 1].forEach((s) => boule(G, x + s * 0.16, y + 0.12, -1.9, 0.075, '#ffe04a', { lueur: 2 })); });
      [[-13, 1], [-7.2, 0], [-1.8, 1], [7.4, 0], [10.6, 1], [13.4, 0]].forEach((q, i) => { if (q[1] || i === 5) vitrail(F, G, q[0], 2 * HET + 0.75, -2.28, 1.7, 2.5, cs[i % 3]); });
      [[-4.4, 1], [5.4, 1]].forEach((q) => { const x = q[0], y = q[1] * HET; boite(F, x, y + 0.14, -1.9, 0.9, 0.28, 0.7, '#5a4c88'); [-1, 1].forEach((s) => { tube(F, x + s * 0.17, y + 0.75, -1.9, 0.12, 1, '#c8d0e8', { vernis: 1 }); boule(F, x + s * 0.44, y + 1.85, -1.9, 0.2, '#e8f0ff', { vernis: 1 }); tube(F, x + s * 0.5, y + 1.45, -1.8, 0.09, 0.75, '#c8d0e8', { vernis: 1 }); }); boule(F, x, y + 1.5, -1.9, 0.4, '#d8e0f4', { e: [0.4, 0.52, 0.3], vernis: 1 }); boule(F, x, y + 2.25, -1.9, 0.27, '#e8f0ff', { e: [0.27, 0.34, 0.27], vernis: 1 }); boite(G, x, y + 2.27, -1.64, 0.32, 0.07, 0.06, '#ff5a3a', { lueur: 1.6 }); cone(F, x, y + 2.8, -1.9, 0.12, 0.55, '#ff4a6a'); });
      // Le toit : créneaux, tours pointues et gargouilles
      bande(F, B, 3, { dalle: '#4a4078', dessus: '#8a80b8', chant: '#7a6eb0', filet: '#a89cd8' }); for (let i = 0; i < 16; i++) boite(F, -15 + i * 2, 3 * HET + 0.45, 1.5, 1.1, 0.9, 0.5, st[i % 3], { haut: '#a89cd8' });
      [[-11.4, 1.3, 1.7], [-3.6, 0.9, 1.2], [5, 1.1, 1.6], [12, 1.4, 1.5]].forEach((q) => { rond(F, q[0], 3 * HET + q[2] / 2, -1.2, q[1], q[2], '#6a5e98', { haut: '#8a7ec0' }); cone(F, q[0], 3 * HET + q[2] + 1.1, -1.2, q[1] * 1.35, 2.4, '#5a2c80', { haut: '#c86ad0' }); boite(G, q[0], 3 * HET + q[2] * 0.6, -1.2 + q[1], 0.42, 0.8, 0.1, '#ffd86a', { lueur: 1.3 }); });
      [[-17.8, 12], [18.4, 10]].forEach((q) => { rond(F, q[0], q[1] / 2 - 2.5, -4.6, 1.9, q[1] + 1, '#5c5288', { haut: '#8a7ec0' }); cone(F, q[0], q[1] + 0.1, -4.6, 2.7, 4.2, '#5a2c80', { haut: '#c86ad0' }); for (let a = 0; a < 3; a++) boite(G, q[0], 1 + a * 3.2, -2.68, 0.55, 1.1, 0.1, '#ffd86a', { lueur: 1.3 }); });
      // Fantômes : de vrais draps qui flottent, à demi transparents
      { const mat = matiere({ a: 0.72 }); [[0, 0, -1.7], [1, 7, -3.4], [2, 13, -3.4], [1, 19, 3], [3, 4, -1]].forEach((q, i) => { const g = mobile(B, (f) => { boule(f, 0, 0.35, 0, 0.55, '#ffffff', { lueur: 0.5 }); rond(f, 0, -0.15, 0, 0.55, 0.95, '#e8f4ff', { lueur: 0.45 }); for (let a = 0; a < 6; a++) boule(f, Math.cos(a * 1.047) * 0.38, -0.66, Math.sin(a * 1.047) * 0.38, 0.2, '#e0f0ff', { lueur: 0.4 }); [-1, 1].forEach((s) => { boule(f, s * 0.2, 0.42, 0.5, 0.1, '#1a0c30', { e: [0.09, 0.15, 0.06] }); boule(f, s * 0.62, 0, 0.15, 0.17, '#ffffff', { lueur: 0.5 }); }); boule(f, 0, 0.1, 0.53, 0.1, '#1a0c30', { e: [0.12, 0.15, 0.05] }); }, mat); B.anime((t) => { const u = t * (0.32 + i * 0.05) + q[1]; g.position.set(Math.sin(u) * 12.5, q[0] * HET + 2.4 + Math.sin(t * 1.7 + i) * 0.35, q[2]); g.rotation.y = Math.cos(u) * 0.8; g.rotation.z = Math.sin(t * 2 + i) * 0.1; }); }); }
      // Une volée de chauves-souris
      for (let i = 0; i < 5; i++) { const g = new T.Group(), c = new Forge(), a = new Forge(), b = new Forge(); boule(c, 0, 0, 0, 0.22, '#2a1c4a'); [-1, 1].forEach((s) => cone(c, s * 0.12, 0.24, 0, 0.07, 0.2, '#2a1c4a')); [[a, 1], [b, -1]].forEach((q) => { [0, 1, 2].forEach((j) => cone(q[0], q[1] * (0.3 + j * 0.26), -0.05 - j * 0.03, 0, 0.17, 0.55, '#3a2866', { rx: Math.PI, rz: q[1] * 0.2 })); }); const A = a.objet(null, false), Z = b.objet(null, false); g.add(c.objet(null, false), A, Z); g.scale.setScalar(1.5 + (i % 2) * 0.5); B.add(g); B.anime((t) => { const u = t * 0.5 + i * 0.5; g.position.set(Math.cos(u) * (9 + i * 1.6), 14.6 + Math.sin(u * 2.3) * 1.2, -4 - i); const w = Math.sin(t * 13 + i * 2) * 0.7; A.rotation.z = w; Z.rotation.z = -w; }); }
      B.add(plan(44, 3.4, flux({ c: ['#8a7ad8', '#c0b0ff', '#ffffff'], ex: 9, ey: 1.4, v: 0.12, a: 0.5, bord: 0.51 }), 0, -0.9, 2.5)); B.add(particules(B.s, { n: 90, c: '#b8ff8a', t: 0.13, v: [0.1, 0.25, 0], b: [32, 14, 5], o: [0, 6, 0], s: 0.6, sc: 1, plus: 1 }));
      public3(F, this.foule, (f, x, y, z, t, i) => { const o = { vent: 1.12 + 2 * Math.round(x + 24), ventBas: 1 }; if (i % 4 === 2) tube(f, x, y + t * 1.1, z, t * 0.13, t * 0.4, '#4a8a3a', o); else if (i % 4 === 3) cone(f, x, y + t * 1.3, z, t * 0.8, t * 1.3, '#3a1c6a', o); else boule(f, x, y - t * 0.1, z + t * 0.9, t * 0.2, '#1a0c30', o); });
    } },
  // 8. La Fête foraine, la nuit : grande roue, manège et montagnes russes
  { pal: { mur: '#fff0c0', trait: '#2a0c3a', cri: '#ff3a6a' }, sol: '#4a3a7a', echelle: ['#ff4a5a', '#ffe08a'], borne: '#ffb02e', pont: ['#ffd23a', '#ff4a5a'], foule: ['#ffd8b0', '#ffb88a', '#d89868', '#a86a48', '#ffe0c8'], amb: ['#ffd8e8', '#5a4aa0', 2.3], sol3: ['#ffe0b0', 2.3, [-12, 16, 26]], brume: ['#4a3a98', 55, 160], cote: ['#ff5a6a', '#ffe0a0', '#ffe04a', '#ff8a7a'], deb: '#ffe04a',
    faire(B) {
      const F = B.F, G = B.G, am = ['#ffe04a', '#ff5a8a', '#5fe0ff', '#8aff7a', '#ffffff']; B.add(ciel([[0, '#ff7a6a'], [0.34, '#e05a9a'], [0.5, '#8a4ac8'], [0.7, '#3a3aa8'], [1, '#141a5a']], { x: -8, y: -14, r: 34, c: '#ffb06a' }));
      const ro = (r, x, y, z, v, n) => { const g = new T.Group(), f = new Forge(); [0.98, 0.7].forEach((q) => f.mettre(cercle(), '#ff5a8a', { e: [r * q, r * q, r], lueur: 0.5 })); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; tube(f, Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0, 0.09, r, '#fff0d8', { rz: a - Math.PI / 2, lueur: 0.3 }); for (let j = 2; j < 9; j++) f.mettre(forme('grain'), am[(i + j) % 5], { x: Math.cos(a) * r * j / 9, y: Math.sin(a) * r * j / 9, z: 0.25, e: 0.24, lueur: 1.6 }); } rond(f, 0, 0, 0, r * 0.13, 0.8, '#ffe04a', { rx: Math.PI / 2, lueur: 0.8 }); g.add(f.objet(null, false, false)); const na = new T.InstancedMesh(forme('bille'), new T.MeshBasicMaterial({ color: '#ffffff' }), n), d = new T.Object3D(); for (let i = 0; i < n; i++) na.setColorAt(i, new T.Color(am[i % 4])); na.frustumCulled = false; const o = new T.Group(); o.position.set(x, y, z); o.add(g, na); B.add(o); [-1, 1].forEach((s) => tube(G, x + s * r * 0.28, y - r * 0.6, z - 0.6, 0.35, r * 1.35, '#c8b8f0', { rz: s * 0.42 })); B.anime((t) => { g.rotation.z = t * v; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + t * v; d.position.set(Math.cos(a) * r, Math.sin(a) * r - 0.7, 0.4); d.scale.set(1.05, 0.9, 0.9); d.updateMatrix(); na.setMatrixAt(i, d.matrix); } na.instanceMatrix.needsUpdate = true; }); };
      ro(15, 7, 11, -34, 0.16, 16); ro(6, -25, 9, -26, -0.3, 10);
      // Les chapiteaux et les montagnes russes
      const chap = (F1, x, y, z, r, h, c) => { const g = new T.ConeGeometry(1, 1, 24, 1, true).toNonIndexed(); F1.mettre(g, '#ffffff', { x, y: y + h * 0.72, z, e: [r * 1.12, h * 0.56, r * 1.12], peindre: (a, b, d, k) => { if (Math.floor((Math.atan2(d || 1e-6, a) + 6.2832) / 0.2618 / 2) % 2) k.set(c); } }); const q = new T.CylinderGeometry(1, 1, 1, 24, 1, true).toNonIndexed(), Q = q.attributes.position, L = []; for (let i = 0; i < Q.count; i += 3) { const a = Math.atan2((Q.getZ(i) + Q.getZ(i + 1) + Q.getZ(i + 2)) / 3, (Q.getX(i) + Q.getX(i + 1) + Q.getX(i + 2)) / 3); L.push(Math.floor((a + 6.2832) / 0.2618) % 2); } let n = 0; F1.mettre(q, '#ffffff', { x, y: y + h * 0.23, z, e: [r, h * 0.46, r], peindre: (a, b, d, k) => { if (L[Math.floor(n++ / 3)]) k.set(c); } }); boule(F1, x, y + h * 1.02, z, r * 0.09, '#ffe04a', { lueur: 1 }); };
      [[-20, -18, 7, 11, '#ff4a5a'], [-4, -24, 8, 12, '#5a7aff'], [22, -20, 7, 13, '#ff8a2e'], [36, -28, 9, 14, '#3ac8a8'], [-38, -28, 9, 15, '#c85aff']].forEach((q) => chap(G, q[0], -6, q[1], q[2], q[3], q[4]));
      const rail = new T.CatmullRomCurve3([[-24, 2, -8], [-17, 13.4, -8], [-11, 14.8, -7.5], [-5, 9, -7], [0, 4, -7], [5, 8, -7], [9, 14.6, -7.5], [14, 13.6, -8], [18, 6, -8], [24, 1, -9], [27, 6, -15], [10, 3, -18], [-14, 2, -18], [-27, 0, -13]].map((q) => new T.Vector3(...q)), true);
      { const P = rail.getSpacedPoints(150), f = new Forge(), d = new T.Vector3(); [-0.35, 0.35].forEach((a) => { const g = new T.TubeGeometry(new T.CatmullRomCurve3(P.map((p) => new T.Vector3(p.x, p.y, p.z + a)), true), 170, 0.08, 5, true); f.mettre(g, '#ff5a6a', { lueur: 0.35 }); }); P.forEach((p, i) => { if (i % 2 === 0) boite(f, p.x, p.y - 0.06, p.z, 0.1, 0.1, 0.9, '#ffe08a'); if (i % 6 === 0) tube(f, p.x, (p.y - 6) / 2, p.z, 0.08, p.y + 6, '#d8c8ff'); }); B.add(f.objet(null, false, false));
        for (let k = 0; k < 5; k++) { const g = mobile(B, (h) => { boite(h, 0, 0.42, 0, 1.15, 0.6, 0.95, k ? '#5a7aff' : '#ffe04a', { haut: '#ffffff' }); boule(h, 0, 0.98, 0, 0.32, this.foule[k]); [-1, 1].forEach((s) => tube(h, 0.05, 1.3, s * 0.3, 0.07, 0.6, this.foule[k], { rx: s * 0.3 })); if (!k) cone(h, 0.8, 0.45, 0, 0.42, 0.6, '#ff4a5a', { rz: -Math.PI / 2 }); }); B.anime((t) => { const u = ((t * 0.075 - k * 0.0135) % 1 + 1) % 1; rail.getPointAt(u, d); g.position.copy(d); rail.getTangentAt(u, d); g.rotation.set(0, d.x < 0 ? Math.PI : 0, Math.atan2(d.y, Math.abs(d.x) + 1e-3)); }); } }
      // Trois étages de baraques : poteaux rayés, bandeaux et auvents, ouverts sur la fête
      const cs = [['#ff4a5a', '#fff4e0'], ['#4a7aff', '#fff4e0'], ['#2ab8a0', '#fff4e0']], M = [[[-15.4, -6], [6.2, 15.4]], [[-15.4, -8.4], [-0.6, 0.6], [8.8, 15.4]], [[-13.2, -4.6], [3, 11.4]]];
      for (let k = 0; k < 3; k++) {
        const y = k * HET, c = cs[k]; bande(F, B, k, { dalle: '#5a3a8a', dessus: ['#f0b878', '#e8a8c8', '#a8c8f0'][k], chant: c[0], filet: '#ffe08a' });
        B.tr(k).forEach((q) => { for (let x = q[0] + 0.7; x < q[1]; x += 1.4) boite(F, x, y + 0.02, -0.25, 0.7, 0.03, 4.2, ['#e8a868', '#d890b8', '#90b0e0'][k]); for (let x = q[0] + 0.4; x < q[1]; x += 0.8) F.mettre(forme('grain'), am[Math.round(x * 5 + 90) % 5], { x, y: y - 0.18, z: 2.05, e: 0.12, lueur: 1.6 }); });
        M[k].forEach((q) => { const l = q[1] - q[0], n = Math.max(1, Math.round(l / 0.6)); for (let i = 0; i < n; i++) boite(F, q[0] + (i + 0.5) * l / n, y + 1.76, -2.55, l / n, 3.5, 0.2, c[i % 2]); if (l > 2) { const m = Math.round(l / 0.55); for (let i = 0; i < m; i++) { const X = q[0] + (i + 0.5) * l / m; boite(F, X, y + 3.02, -1.95, l / m, 0.09, 1.3, i % 2 ? '#fff4e0' : c[0], { rx: 0.42 }); boule(F, X, y + 2.72, -1.35, l / m / 2, i % 2 ? '#fff4e0' : c[0], { e: [l / m / 2, 0.18, 0.05] }); } } });
        guirlande(F, G, -15, y + 3.5, -5, y + 3.5, 1.5, 14, am, 0.45); guirlande(F, G, -5, y + 3.5, 5, y + 3.5, 1.5, 14, am, 0.45); guirlande(F, G, 5, y + 3.5, 15, y + 3.5, 1.5, 14, am, 0.45);
      }
      // Rez : pêche aux canards, manège de chevaux, pop-corn. Premier : tir et peluches. Second : barbe à papa et ballons.
      boite(F, -10.6, 0.55, -1.95, 5.6, 1.1, 0.7, '#5fb8ff', { haut: '#ffffff' }); { const na = [0, 1, 2, 3, 4].map((i) => mobile(B, (f) => { boule(f, 0, 0, 0, 0.26, '#ffe04a', { e: [0.34, 0.24, 0.24] }); boule(f, 0.2, 0.28, 0, 0.18, '#ffe04a'); cone(f, 0.42, 0.26, 0, 0.08, 0.2, '#ff8a2e', { rz: -Math.PI / 2 }); boule(f, 0.26, 0.33, 0.14, 0.04, '#1a1426'); })); B.anime((t) => na.forEach((g, i) => { const u = (t * 0.12 + i / 5) % 1; g.position.set(-13.1 + u * 5, 1.3 + Math.sin(t * 3 + i) * 0.05, -1.8); })); }
      { const ch = ['#ffffff', '#ffb0c8', '#a8d8ff', '#ffe08a', '#c8a8ff', '#a8f0c8'], N = 6, L = ch.map((c) => mobile(B, (f) => { tube(f, 0, 0.3, 0, 0.05, 3.3, '#ffe08a', { vernis: 1 }); boule(f, 0, 0, 0, 0.4, c, { e: [0.62, 0.34, 0.27] }); f.mettre(tuyau([[0.4, 0.1, 0], [0.62, 0.42, 0], [0.75, 0.68, 0]], (u) => 0.2 - u * 0.05, 7, 6), c); boule(f, 0.92, 0.7, 0, 0.15, c, { e: [0.26, 0.14, 0.13] }); boite(f, 0.05, 0.3, 0, 0.42, 0.1, 0.46, '#ff4a5a'); [[0.4, 0.5], [0.3, -0.4], [-0.38, 0.4], [-0.45, -0.3]].forEach((q, i) => tube(f, q[0] + q[1] * 0.18, -0.45, i % 2 ? 0.14 : -0.14, 0.07, 0.6, c, { rz: q[1] })); f.mettre(feuille(), '#ff8ab0', { x: -0.55, y: 0.1, ry: -Math.PI / 2, rx: 0.6, e: 0.6 }); }));
        rond(F, 0, 0.12, -4.4, 4.8, 0.3, '#ff8ab0'); chap(F, 0, 1.9, -4.6, 4.9, 3.2, '#ffb02e'); rond(F, 0, 1.7, -4.4, 0.9, 3.2, '#fff4e0'); B.anime((t) => L.forEach((g, i) => { const a = t * 0.5 + i / N * 6.2832; g.position.set(Math.cos(a) * 3.7, 1.35 + Math.sin(t * 2.4 + i * 2) * 0.3, -4.4 + Math.sin(a) * 1.5); g.rotation.y = -a - Math.PI / 2 + Math.PI; })); }
      { const x = 10; boite(F, x, 0.75, -1.9, 2.4, 1.5, 0.8, '#ff4a5a'); for (let i = 0; i < 4; i++) boite(F, x - 0.9 + i * 0.6, 0.75, -1.48, 0.3, 1.5, 0.05, '#fff4e0'); boite(B.H, x, 2.05, -1.9, 2.2, 1.1, 0.8, '#dff6ff', { vernis: 1 }); for (let i = 0; i < 26; i++) boule(F, x - 0.95 + alea1(i) * 1.9, 1.6 + alea1(i * 3) * 0.45, -2.1 + alea1(i * 7) * 0.5, 0.15, i % 3 ? '#fff4c0' : '#ffe08a'); boite(F, x, 2.7, -1.9, 2.5, 0.2, 1, '#ffe04a', { lueur: 0.5 }); }
      [[-13.6, 1], [-10.6, 1], [10.4, 1], [13.2, 1]].forEach((q, i) => { const x = q[0], y = HET + 1.7; [1, 0.72, 0.42].forEach((r, j) => rond(F, x, y, -2.35 + j * 0.05, r, 0.08, j % 2 ? '#ffffff' : '#ff3a4a', { rx: Math.PI / 2 })); boule(G, x, y, -2.1, 0.12, '#ffe04a', { lueur: 1.4 }); boite(F, x, HET + 0.35, -1.9, 2, 0.7, 0.6, cs[(i + 1) % 3][0]); const c = ['#c88a5a', '#ff9ac0', '#8ac8ff', '#ffe08a'][i]; boule(F, x + 0.4, HET + 1, -1.8, 0.32, c); boule(F, x + 0.4, HET + 1.42, -1.8, 0.25, c); [-1, 1].forEach((s) => boule(F, x + 0.4 + s * 0.2, HET + 1.63, -1.8, 0.1, c)); boule(F, x + 0.4, HET + 1.36, -1.56, 0.1, '#ffffff'); });
      [[-10.4, '#ff9ad0'], [-9.4, '#8ad8ff'], [-7.4, '#ffb0e0'], [5, '#c8a8ff'], [6, '#ff9ad0'], [8.4, '#8ad8ff']].forEach((q) => { cone(F, q[0], 2 * HET + 0.75, -1.9, 0.16, 1, '#fff4e0', { rx: Math.PI }); F.mettre(forme('nuage'), q[1], { x: q[0], y: 2 * HET + 1.5, z: -1.9, e: [0.36, 0.55, 0.36], haut: '#ffffff' }); });
      [[-14.2, 2], [2, 2], [12.8, 2], [-7, 1], [7.4, 1]].forEach((q, j) => { for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.42 : 0; boule(F, q[0] + Math.cos(a) * r, q[1] * HET + 2.55 + Math.sin(a) * r, -1.9, 0.3, am[(i + j) % 4], { vernis: 1, vent: 0.06, ventBas: 1 }); tube(F, q[0] + Math.cos(a) * r * 0.5, q[1] * HET + 1.25, -1.9, 0.012, 2.3, '#ffffff'); } });
      // Le toit et ses fanions, puis le feu d'artifice
      bande(F, B, 3, { dalle: '#5a3a8a', dessus: '#ffe0a0', chant: '#ff4a5a', filet: '#ffe08a' }); [-12, -4, 4, 12].forEach((x, i) => { chap(F, x, 3 * HET, -0.9, 2, 2.7, ['#ff4a5a', '#4a7aff', '#2ab8a0', '#ff8a2e'][i]); }); for (let i = 0; i < 38; i++) F.mettre(forme('grain'), am[i % 5], { x: -14.8 + i * 0.8, y: 3 * HET + 0.2, z: 1.9, e: 0.16, lueur: 1.7 });
      { const n = 150, m = new T.InstancedMesh(forme('grain'), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), n), d = new T.Object3D(), c = new T.Color(); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, c); B.add(m); B.anime((t) => { for (let i = 0; i < n; i++) { const k = i % 3, u = t / 2.4 + k / 3, s = Math.floor(u) * 7 + k * 31, f = u - Math.floor(u), a = alea1(i * 3) * 6.2832, b = Math.acos(2 * alea1(i * 7) - 1), r = 5.5 * (1 - Math.pow(1 - Math.min(1, f * 1.3), 3)); d.position.set(-26 + alea1(s) * 52 + Math.cos(a) * Math.sin(b) * r, 21 + alea1(s + 3) * 5 + Math.cos(b) * r - f * f * 3, -40 + Math.sin(a) * Math.sin(b) * r); d.scale.setScalar(0.34 * (1 - f) + 0.001); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, coul(am[(s + (i % 2)) % 4])); } m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }); }
      B.add(particules(B.s, { n: 100, c: '#ffe08a', t: 0.11, v: [0.1, 0.3, 0], b: [34, 15, 6], o: [0, 6, 0], s: 0.5, sc: 1, plus: 1 }));
      public3(F, this.foule, (f, x, y, z, t, i) => { const o = { vent: 1.12 + 2 * Math.round(x + 24), ventBas: 1 }; if (i % 3 === 0) cone(f, x, y + t * 1.25, z, t * 0.55, t * 1.1, am[i % 4], o); else if (i % 3 === 1) { boule(f, x, y + t * 0.42, z - t * 0.12, t * 1.02, ['#5a3020', '#2a1a2a', '#c87a3a'][i % 9 % 3], o); } else { boule(f, x + t * 1, y + t * 1.9, z, t * 0.75, am[i % 4], Object.assign({}, o, { vernis: 1 })); } });
    } },
  // 9. La Station spatiale, en orbite autour d'une planète à anneaux
  { pal: { mur: '#d8f4ff', trait: '#0c1438', cri: '#2ab8ff' }, sol: '#3a4478', echelle: ['#8a9ac8', '#e8f4ff'], borne: '#5a7ad8', pont: ['#b8c8e8', '#6a7ab0'], foule: ['#7aff8a', '#5fe0c8', '#b88aff', '#ff9ad0', '#ffe04a'], amb: ['#e0ecff', '#4a5aa8', 2.3], sol3: ['#ffffff', 2.4, [-16, 16, 22]], brume: ['#141c50', 80, 260], oeil: ['#3bd8ff', '#8a9ad0'], cote: ['#a8b8e0', '#eaf2ff', '#3bd8ff', '#c8d4f0'], deb: '#c8b8a8',
    habit(B, x, y) { [-1, 1].forEach((s) => { boite(B.F, x + s * 1.9, y, -1.95, 0.7, 0.5, 0.5, '#c8d4f0'); boite(B.F, x + s * 3, y, -1.95, 1.6, 1.5, 0.1, '#3a5ad8', { vernis: 1 }); for (let i = 0; i < 3; i++) { boite(B.F, x + s * 3, y - 0.5 + i * 0.5, -1.88, 1.6, 0.04, 0.03, '#c8e0ff'); boite(B.F, x + s * (2.5 + i * 0.5), y, -1.88, 0.04, 1.5, 0.03, '#c8e0ff'); } }); tube(B.F, x, y + 1.7, -1.9, 0.04, 0.7, '#e8f4ff'); boule(B.G, x, y + 2, -1.8, 0.13, '#ff4a4a', { lueur: 1.6 }); },
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#3a2a90'], [0.35, '#5a3ab0'], [0.52, '#2a2a88'], [0.75, '#12164e'], [1, '#080a2a']], { x: -36, y: 14, r: 24, c: '#c85ab8' }));
      B.add(particules(B.s, { n: 420, c: '#ffffff', t: 0.75, v: [0, 0, 0], b: [150, 80, 3], o: [0, 10, -68], sc: 0.8, plus: 1 })); B.add(particules(B.s, { n: 90, c: '#a8d8ff', t: 1.5, v: [0, 0, 0], b: [150, 80, 3], o: [0, 10, -66], sc: 0.6, plus: 1 }));
      // La géante à anneaux, sa lune et la comète
      { const g = new T.Group(), p = new T.Mesh(new T.SphereGeometry(15, 48, 32), new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false })), P = p.geometry.attributes.position, C = [], c = new T.Color(); for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 15, u = bruit(P.getX(i) * 0.12 + 9, y * 9 + bruit(P.getX(i) * 0.2, y * 5) * 1.4); c.set('#ff9a5a').lerp(coul('#ffe0a8'), borne(u * 1.6 - 0.3, 0, 1)).lerp(coul('#d84a8a'), 0.55 * (0.5 + 0.5 * Math.sin(y * 13))); C.push(c.r, c.g, c.b); } p.geometry.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.add(p); [[19, 23, '#ffe0b0', 0.75], [23.6, 27, '#ff9ac8', 0.55], [27.6, 29, '#a8c8ff', 0.5]].forEach((q) => { const m = new T.Mesh(new T.RingGeometry(q[0], q[1], 80), new T.MeshBasicMaterial({ color: q[2], transparent: true, opacity: q[3], side: T.DoubleSide, fog: false, depthWrite: false })); m.rotation.x = Math.PI / 2 - 0.32; g.add(m); }); g.rotation.z = 0.28; g.position.set(12, 14, -62); B.add(g); B.anime((t) => { p.rotation.y = t * 0.03; }); }
      { const q = new Forge(); q.mettre(forme('rocher'), '#c8d0f0', { x: -30, y: 21, z: -55, e: 4.2, haut: '#ffffff' }); B.add(q.objet(null, false, false)); const co = mobile(B, (f) => { boule(f, 0, 0, 0, 0.7, '#ffffff', { lueur: 1.5 }); cone(f, -4.5, 0, 0, 0.6, 9, '#8ae0ff', { rz: Math.PI / 2, lueur: 1 }); }); B.anime((t) => { const u = (t * 0.045) % 1; co.position.set(-60 + u * 130, 27 - u * 11, -50); co.rotation.z = -0.09; }); }
      // Trois modules : cloisons blanches et grandes baies ouvertes sur l'espace
      const M = [[[-15.4, -9.2], [-2.8, 3.4], [9.8, 15.4]], [[-15.4, -11.6], [-5.2, -0.8], [5.6, 15.4]], [[-15.4, -7.6], [-1.2, 5.2], [11.6, 15.4]]], li = ['#3bd8ff', '#8aff8a', '#ff9a4a'];
      for (let k = 0; k < 3; k++) {
        const y = k * HET; bande(F, B, k, { dalle: '#7a88b8', dessus: '#dce6fa', chant: li[k], lueur: 0.7, filet: '#ffffff' });
        B.tr(k).forEach((q) => { for (let x = q[0] + 1; x < q[1]; x += 2) { boite(F, x, y + 0.02, -0.25, 0.06, 0.03, 4.2, '#a8b8e0'); boite(G, x + 1, y + 0.025, 1.3, 0.9, 0.03, 0.12, li[k], { lueur: 0.9 }); } });
        boite(F, 0, y + 3.42, -2.35, 30.8, 0.2, 0.7, '#a8b8e0'); for (let i = 0; i < 14; i++) boite(G, -14.2 + i * 2.2, y + 3.3, -2.1, 1.3, 0.06, 0.24, '#ffffff', { lueur: 1.3 });
        M[k].forEach((q) => { const l = q[1] - q[0], n = Math.round(l / 1.5); for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) { const x = q[0] + (i + 0.5) * l / n; boite(F, x, y + 0.86 + r * 1.6, -2.5, l / n * 0.95, 1.52, 0.24, (i + r) % 3 ? '#eef4ff' : '#c8d6f4', { vernis: 0.5 }); [-1, 1].forEach((a) => boite(F, x + a * l / n * 0.38, y + 0.24 + r * 1.6, -2.36, 0.07, 0.07, 0.04, '#7a88b8')); } });
        [0, 1].forEach((j) => { const a = M[k][j][1], b = M[k][j + 1][0], l = b - a; boite(F, (a + b) / 2, y + 0.25, -2.45, l, 0.5, 0.4, '#c8d6f4'); for (let i = 0; i <= 2; i++) boite(F, a + l * i / 2, y + 1.9, -2.4, 0.16, 3, 0.34, '#8a9ac8'); vitre(B, (a + b) / 2, y + 1.9, -2.5, l, 2.9); });
      }
      const ecr = (x, y, l, h, c) => { boite(F, x, y, -2.25, l + 0.16, h + 0.16, 0.12, '#3a4478'); boite(G, x, y, -2.17, l, h, 0.05, '#12205a', { lueur: 0.5 }); for (let i = 0; i < 6; i++) boite(G, x - l * 0.4 + i * l * 0.16, y - h * 0.4 + (0.15 + alea1(i + x) * 0.65) * h * 0.5, -2.13, l * 0.1, (0.15 + alea1(i + x) * 0.65) * h, 0.03, c, { lueur: 1.3 }); };
      // Rez : le poste de pilotage. Premier : la serre. Second : le laboratoire et le sas.
      [[-12.6, '#3bd8ff'], [0.3, '#ffb02e'], [11.6, '#8aff8a']].forEach((q) => { ecr(q[0] - 0.9, 2.3, 1.5, 1.05, q[1]); ecr(q[0] + 0.9, 2.3, 1.5, 1.05, '#ff6ab0'); boite(F, q[0], 0.62, -1.9, 3.4, 1.2, 0.75, '#8a9ad0', { haut: '#dce6fa' }); boite(F, q[0], 1.28, -1.75, 3.5, 0.1, 0.8, '#ffffff', { rx: 0.35 }); for (let i = 0; i < 14; i++) boite(G, q[0] - 1.5 + (i % 7) * 0.5, 1.3 - Math.floor(i / 7) * 0.1, -1.72 + Math.floor(i / 7) * 0.26, 0.24, 0.08, 0.13, ['#ff5a5a', '#ffe04a', '#5fff8a', '#5fd8ff'][(i * 5) % 4], { lueur: 1.2, rx: 0.35 }); });
      [[-13.5], [-3], [8], [11.2]].forEach((q, j) => { const x = q[0], y = HET; boite(F, x, y + 0.35, -1.95, 2.3, 0.7, 0.8, '#ffffff', { haut: '#c8d6f4' }); boite(F, x, y + 0.72, -1.95, 2.1, 0.08, 0.65, '#6a4a3a'); for (let i = 0; i < 4; i++) touffe(F, x - 0.8 + i * 0.53, y + 0.74, -1.95, 6, 0.8 + alea1(i + j) * 0.5, ['#2fb85a', '#5ad84a', '#1fa88a'][(i + j) % 3], '#d0ff8a'); for (let i = 0; i < 4; i++) boule(F, x - 0.7 + i * 0.5, y + 1.05 + (i % 2) * 0.25, -1.6, 0.14, ['#ff4a5a', '#ffb02e', '#ff6ad0'][j % 3], { vernis: 1 }); boite(G, x, y + 2.6, -1.95, 2.2, 0.1, 0.3, '#ffa8ff', { lueur: 1.4 }); });
      [[-13, '#5fff8a'], [-10, '#ff6ad0'], [0.4, '#3bd8ff'], [3.6, '#ffb02e']].forEach((q, i) => { const x = q[0], y = 2 * HET; rond(F, x, y + 0.25, -1.9, 0.75, 0.5, '#8a9ad0'); rond(F, x, y + 2.75, -1.9, 0.75, 0.35, '#8a9ad0'); rond(B.H, x, y + 1.55, -1.9, 0.62, 2.1, q[1], { vernis: 1, lueur: 0.5 }); const g = mobile(B, (f) => { bulle(f, 0, 0, 0, 0.32, q[1]); for (let a = 0; a < 5; a++) cone(f, (a - 2) * 0.12, -0.4, 0, 0.07, 0.5, q[1], { rx: Math.PI }); }); B.anime((t) => g.position.set(x, y + 1.6 + Math.sin(t * 1.3 + i) * 0.3, -1.75)); });
      { const x = 13.4, y = 2 * HET + 1.6; rond(F, x, y, -2.3, 1.35, 0.3, '#ffb02e', { rx: Math.PI / 2 }); rond(F, x, y, -2.2, 1.1, 0.3, '#8a9ad0', { rx: Math.PI / 2 }); for (let i = 0; i < 4; i++) boite(F, x, y, -2, 1.7, 0.12, 0.1, '#eef4ff', { rz: i * 0.785 }); }
      // Dehors : la fusée, les panneaux solaires, les astronautes au bout de leur filin
      { const x = -18.8; rond(F, x, 5, -4, 1.25, 11, '#f4f8ff', { haut: '#dce6fa', vernis: 0.6 }); cone(F, x, 12, -4, 1.25, 3, '#ff4a5a', { vernis: 0.6 }); [1.5, 4.5, 8.4].forEach((y) => rond(F, x, y, -4, 1.29, 0.35, '#ff4a5a')); [6, 9.6].forEach((y) => { rond(F, x + 0.2, y, -2.8, 0.55, 0.2, '#8a9ad0', { rx: Math.PI / 2 }); rond(G, x + 0.2, y, -2.7, 0.4, 0.2, '#8ae8ff', { rx: Math.PI / 2, lueur: 0.9 }); }); [-1, 1].forEach((s) => cone(F, x + s * 1.4, 0.4, -4, 0.7, 3.6, '#ff4a5a')); const g = mobile(B, (f) => { cone(f, 0, -1, 0, 0.8, 2.6, '#ffb02e', { rx: Math.PI, lueur: 1.6 }); cone(f, 0, -0.6, 0.1, 0.45, 1.5, '#fff8d0', { rx: Math.PI, lueur: 1.8 }); }); g.position.set(x, -0.8, -4); B.anime((t) => g.scale.set(1, 1 + Math.sin(t * 23) * 0.14 + MONDE.trem * 0.5, 1)); }
      [[18.6, 4, -5], [19.6, 10.4, -7]].forEach((q) => { tube(F, q[0] + 2, q[1], q[2], 0.14, 9, '#c8d4f0', { rz: Math.PI / 2 }); for (let i = 0; i < 3; i++) { boite(F, q[0] + i * 2.4, q[1], q[2] + 0.1, 2.1, 3.8, 0.12, '#2a4ad8', { haut: '#6a8aff', vernis: 1 }); for (let j = 0; j < 4; j++) boite(F, q[0] + i * 2.4, q[1] - 1.35 + j * 0.9, q[2] + 0.18, 2.1, 0.05, 0.03, '#c8e0ff'); } });
      [[-6, 13.8, -5, 0], [7.4, 6, -7, 2], [-8, 10, -8, 4], [8, 1.8, -8, 6]].forEach((q, i) => { const g = mobile(B, (f) => { boule(f, 0, 0.62, 0, 0.42, '#ffffff'); boule(f, 0, 0.62, 0.17, 0.33, ['#ffb02e', '#3a7aff', '#ff6ab0', '#3bd8a8'][i], { vernis: 1, lueur: 0.3 }); boule(f, 0, 0, 0, 0.42, '#eef4ff', { e: [0.42, 0.5, 0.34] }); boite(f, 0, 0.1, -0.38, 0.6, 0.8, 0.3, '#c8d4f0'); [-1, 1].forEach((s) => { tube(f, s * 0.52, 0.15, 0.1, 0.13, 0.65, '#ffffff', { rz: s * 0.9 }); tube(f, s * 0.2, -0.65, 0, 0.15, 0.65, '#ffffff', { rz: s * 0.15 }); boule(f, s * 0.24, -1, 0.05, 0.18, '#ff8a4a'); }); boite(f, 0, 0.05, 0.33, 0.3, 0.2, 0.06, '#ff5a5a', { lueur: 0.5 }); }); g.scale.setScalar(1.25); B.anime((t) => { g.position.set(q[0] + Math.sin(t * 0.3 + q[3]) * 2, q[1] + Math.sin(t * 0.5 + q[3] * 2) * 0.6, q[2]); g.rotation.set(Math.sin(t * 0.4 + i) * 0.4, Math.sin(t * 0.3 + i) * 0.7, Math.sin(t * 0.25 + q[3]) * 0.6); }); });
      // Le toit : antennes, paraboles et coupole
      bande(F, B, 3, { dalle: '#7a88b8', dessus: '#dce6fa', chant: '#3bd8ff', lueur: 0.7, filet: '#ffffff' }); [[-11, 1.2], [9.4, 1.5]].forEach((q) => { tube(F, q[0], 3 * HET + 0.7, -1, 0.12, 1.4, '#8a9ac8'); const g = new T.SphereGeometry(q[1], 20, 8, 0, 6.2832, 0, 1.1); g.scale(1, 0.7, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, -p.getY(i)); const I = g.index.array; const h = g.clone(), J = h.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } g.computeVertexNormals(); h.computeVertexNormals(); [g, h].forEach((z) => F.mettre(z, '#eef4ff', { x: q[0], y: 3 * HET + 2.4, z: -0.9, rx: 0.9, ry: q[0] < 0 ? 0.5 : -0.5 })); boule(G, q[0], 3 * HET + 2.3, 0, 0.16, '#ff4a4a', { lueur: 1.6 }); }); { const g = new T.SphereGeometry(2.4, 24, 10, 0, 6.2832, 0, Math.PI / 2); B.H.mettre(g, '#a8ecff', { x: -1, y: 3 * HET + 0.1, z: -0.8, vernis: 1 }); rond(F, -1, 3 * HET + 0.12, -0.8, 2.6, 0.24, '#8a9ac8'); for (let i = 0; i < 5; i++) touffe(F, -2.4 + i * 0.7, 3 * HET + 0.2, -0.8, 6, 1.1, i % 2 ? '#2fb85a' : '#5ad84a', '#d0ff8a'); }
      for (let i = 0; i < 6; i++) tube(F, 3 + i * 0.7, 3 * HET + 0.9 + (i % 3) * 0.4, -1, 0.04, 1.8 + (i % 3) * 0.8, '#c8d4f0');
      // Pluie de météorites, dehors, quand la station tremble
      { const n = 26, m = new T.InstancedMesh(forme('roc'), new T.MeshStandardMaterial({ color: '#c89a7a', emissive: '#ff6a2a', emissiveIntensity: 0.5 }), n), d = new T.Object3D(); m.frustumCulled = false; B.add(m); B.anime((t) => { for (let i = 0; i < n; i++) { const u = (t * (0.09 + alea1(i) * 0.08) + alea1(i * 3)) % 1, f = 0.25 + MONDE.trem; d.position.set(-34 + alea1(i * 5) * 60 + u * 14, 26 - u * 40, -14 - alea1(i * 7) * 14); d.rotation.set(t + i, t * 0.7, 0); d.scale.setScalar((0.3 + alea1(i * 9) * 0.7) * f); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; }); }
      public3(F, this.foule, (f, x, y, z, t, i) => { const o = { vent: 1.12 + 2 * Math.round(x + 24), ventBas: 1 }; [-1, 1].forEach((s) => { tube(f, x + s * t * 0.45, y + t * 1.15, z, t * 0.07, t * 0.7, this.foule[i % 5], Object.assign({ rz: -s * 0.35 }, o)); boule(f, x + s * t * 0.6, y + t * 1.55, z, t * 0.2, '#ffffff', Object.assign({ lueur: 0.8 }, o)); }); if (i % 2) boule(f, x, y + t * 0.75, z + t * 0.72, t * 0.22, '#ffffff', o); });
    } },
  // 10. La Vallée des dinosaures : falaises pleines d'os, fougères géantes et long-cous
  { pal: { mur: '#f0ffd0', trait: '#2a3010', cri: '#ff7a2a' }, sol: '#7aa04a', echelle: ['#c8a070', '#fff0d0'], borne: '#c88a4a', pont: ['#c89a5a', '#8a6038'], foule: ['#6ac84a', '#ffb02e', '#5fb8d8', '#d87ac8', '#ff7a5a'], amb: ['#fff4d8', '#8a8a5a', 2.2], sol3: ['#ffe8b0', 2.8, [-15, 18, 23]], brume: ['#ffe0b0', 40, 130], cote: ['#c88a58', '#a8d860', '#fff0c0', '#d8a068'], deb: '#d8a070',
    faire(B) {
      const F = B.F, G = B.G; B.add(ciel([[0, '#ffb870'], [0.4, '#ffd890'], [0.55, '#fff0b8'], [0.75, '#90e0d8'], [1, '#48b0d8']], { x: -30, y: 12, r: 28, c: '#fffbe0' }));
      // Au loin : montagnes, volcan qui fume, canopée
      for (let i = 0; i < 13; i++) cone(G, -54 + i * 9, 2, -56 - (i % 2) * 5, 9, 18 + alea1(i * 3) * 14, i % 2 ? '#d89a90' : '#c8889a', { haut: '#ffe0c0' }); cone(G, 22, 6, -50, 12, 30, '#b06a6a', { haut: '#ffb080' }); for (let i = 0; i < 6; i++) G.mettre(forme('nuage'), '#fff0e0', { x: 22 + i * 2.2, y: 22 + i * 2, z: -50, e: 1.8 + i * 0.5 });
      [['#a8d890', -36, 9, 4.6], ['#78c068', -24, 6, 3.6]].forEach((r, j) => { for (let i = 0; i < 20; i++) { const x = -44 + i * 4.6 + alea1(i + j * 40) * 3, y = r[2] * (0.3 + 0.7 * alea1(i * 7 + j)) - 5; G.mettre(forme('nuage'), r[0], { x, y, z: r[1], e: r[3] * (0.7 + alea1(i * 3) * 0.5), haut: '#f0ffa0' }); } boite(G, 0, -9, r[1] - 1, 130, 10, 1, r[0]); });
      B.add(plan(130, 14, flux({ c: ['#3aa8b8', '#78d8d0', '#f0fff0'], ex: 30, ey: 4, v: 0.2 }), 0, -5, -15, 0, -Math.PI / 2 + 0.14));
      // Les long-cous : le cou se balance et la tête broute
      [[-3, -16, 1.5, '#5aa8a0', 1, 0], [15, -20, 1.8, '#a888c8', -1, 2], [-23, -11, 1.35, '#e09a5a', 1, 4]].forEach((q) => { const s = q[4], f = new Forge(), g = new T.Group(), c = q[3], cl = '#fff0c8'; boule(f, 0, 0, 0, 2, c, { e: [2.6, 1.7, 1.5], haut: cl }); [[1.4, 0.7], [1.2, -0.7], [-1.4, 0.7], [-1.2, -0.7]].forEach((a) => rond(f, a[0], -2.2, a[1], 0.5, 3, c)); f.mettre(tuyau([[-2, 0.2, 0], [-3.6, 0, 0], [-5.2, -0.9, 0], [-7, -1.2, 0]], (u) => 1 - u * 0.95, 8, 12), c); for (let i = 0; i < 7; i++) cone(f, -2.1 + i * 0.65, 1.55 - Math.abs(i - 3) * 0.13, 0, 0.28, 0.6, '#ffb04a'); g.add(f.objet(null, false, false)); const n = new Forge(), N = new T.Group(); n.mettre(tuyau([[0, 0, 0], [1.2, 1.8, 0], [1.7, 4, 0], [2.4, 6, 0]], (u) => 0.95 - u * 0.5, 9, 16), c, { haut: cl }); boule(n, 2.9, 6.3, 0, 0.7, c, { e: [0.95, 0.56, 0.58] }); boule(n, 3.6, 6.15, 0, 0.5, c, { e: [0.55, 0.36, 0.45] }); [-1, 1].forEach((a) => { boule(n, 2.85, 6.72, a * 0.36, 0.21, '#ffffff'); boule(n, 2.95, 6.74, a * 0.5, 0.11, '#1a1426'); }); N.position.set(1.9, 0.6, 0); N.add(n.objet(null, false, false)); g.add(N); g.position.set(q[0], -1 + q[2] * 1.2, q[1]); g.scale.set(q[2] * s, q[2], q[2]); B.add(g); B.anime((t) => { N.rotation.z = Math.sin(t * 0.45 + q[5]) * 0.2; g.position.y = -1 + q[2] * 1.2 + Math.abs(Math.sin(t * 0.9 + q[5])) * 0.12 + MONDE.trem * Math.sin(t * 40) * 0.08; }); });
      // Trois corniches : la roche par morceaux, l'herbe qui déborde
      const M = [[[-15.4, -7.8], [2.4, 7.4], [12, 15.4]], [[-15.4, -11.6], [-5.6, 3.2], [9.4, 15.4]], [[-15.4, -10.4], [-4.8, 1.6], [6.8, 13]]], ro = [['#b8744a', '#d89a60'], ['#c88a58', '#e8b878'], ['#d8a068', '#f4d090']];
      for (let k = 0; k < 3; k++) {
        const y = k * HET; bande(F, B, k, { dalle: ro[k][0], dessus: '#8ac850', chant: ro[k][1], filet: '#6ab03a' });
        B.tr(k).forEach((q) => { for (let x = q[0] + 0.3; x < q[1]; x += 0.45) { const g = 0.18 + alea1(x * 7 + k) * 0.34; cone(F, x, y - 0.03 - g / 2, 2.02, 0.16, 0.2 + g, ['#6ab03a', '#8ad050', '#58983a'][Math.floor(alea1(x * 3) * 3)], { rx: Math.PI }); } for (let x = q[0] + 0.5; x < q[1]; x += 1.3) boule(F, x, y + 0.01, -1.6 + alea1(x) * 3, 0.5, '#a0d860', { e: [0.6, 0.03, 0.3] }); });
        M[k].forEach((q) => paroi(F, q[0], q[1], y, y + 3.55, -2.55, 0.34, ro[k][0], ro[k][1], Math.round((q[1] - q[0]) * 1.5), 7));
        M[k].forEach((q) => [q[0], q[1]].forEach((X) => { if (Math.abs(X) < 15) for (let b = 0; b < 5; b++) roc(F, X + (alea1(b + X) - 0.5) * 0.3, y + 0.35 + b * 0.72, -2.4, [0.5, 0.5, 0.4], ro[k][b % 2]); }));
        [-13.8, -8.6, 4.8, 11.4, 1.6].forEach((x, i) => { const X = x + (k - 1) * 0.9; touffe(F, X, y, -1.85, 9, 1.1 + alea1(i + k * 3) * 0.6, ['#3a9a3a', '#5ab83a', '#2a8a58'][(i + k) % 3], '#d8f870'); });
        for (let i = 0; i < 4; i++) liane(F, -12 + i * 7.6 + k, y + 3.5, 1.8, 0.7, '#5aa83a');
      }
      // Les fossiles pris dans la roche : un grand squelette, des crânes, une ammonite
      const os = '#fff4dc'; { const y = HET + 1.7; F.mettre(tuyau([[-5.2, y - 0.6, -2], [-3.6, y + 0.35, -2], [-1.4, y + 0.6, -2], [0.8, y + 0.4, -2], [1.8, y + 0.8, -2]], (u) => 0.13 + 0.06 * Math.sin(u * 3), 6, 18), os); for (let i = 0; i < 7; i++) F.mettre(tuyau([[0, 0, 0], [0.22, -0.4, 0.16], [0.12, -0.9, 0.2], [-0.12, -1.15, 0.1]], (u) => 0.08 - u * 0.03, 5, 7), os, { x: -3.3 + i * 0.5, y: y + 0.46 + 0.12 * Math.sin(i * 0.6), z: -2, e: 0.7 + 0.35 * Math.sin((i + 1) * 0.42) }); }
      const crane = (x, y, e, s) => { boule(F, x, y, -2, 0.6 * e, os, { e: [0.75 * e, 0.55 * e, 0.35 * e] }); boite(F, x + s * 0.85 * e, y - 0.12 * e, -2, 1.05 * e, 0.42 * e, 0.4, os); boite(F, x + s * 0.7 * e, y - 0.62 * e, -2, 1.2 * e, 0.18 * e, 0.36, os, { rz: -s * 0.16 }); for (let i = 0; i < 6; i++) cone(F, x + s * (0.42 + i * 0.17) * e, y - 0.42 * e, -1.8, 0.07 * e, 0.24 * e, '#ffffff', { rx: Math.PI }); boule(F, x + s * 0.12 * e, y + 0.1 * e, -1.7, 0.17 * e, '#4a2a1a', { e: [0.19 * e, 0.17 * e, 0.12] }); }; crane(2.5, HET + 2.6, 0.75, 1); crane(-12.4, 1.9, 1.15, 1); crane(-12.6, 2 * HET + 1.9, 1, 1); crane(12.2, HET + 1.9, 1.1, -1);
      [[4.9, 1.9, 0.9], [-1.6, 2 * HET + 2, 1], [9.8, 2 * HET + 1.9, 0.85]].forEach((q) => { const P = []; for (let i = 0; i <= 26; i++) { const a = i * 0.5, r = 0.14 + i * 0.034; P.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } F.mettre(tuyau(P, (u) => 0.05 + u * 0.13, 6, 60), '#ffd8a0', { x: q[0], y: q[1], z: -2, e: q[2], haut: '#fff4dc' }); });
      // Ambre, œufs et nids, champignons géants
      [[-9.4, 0], [6.6, 0], [-14.2, 1], [14.2, 2], [-6, 2], [0.4, 1]].forEach((q) => { cristal(G, q[0], q[1] * HET + 0.05, -1.75, [0.6, 0.95, 0.6], '#ffb02e', { rz: 0.25, lueur: 0.5 }); cristal(G, q[0] + 0.45, q[1] * HET + 0.05, -1.65, [0.45, 0.6, 0.45], '#ffd23a', { rz: -0.4, lueur: 0.5 }); });
      [[-10.6, 0, '#a8e8f0', '#5fb8d8'], [13.4, 0, '#ffe0b0', '#ff8a5a'], [10.6, 1, '#e0c8ff', '#a87ad8'], [-8.6, 2, '#d0f8b0', '#6ab03a']].forEach((q, j) => { F.mettre(beignet(), '#a87840', { x: q[0], y: q[1] * HET + 0.18, z: -1.7, rx: Math.PI / 2, e: [0.62, 0.62, 0.45] }); for (let i = 0; i < 3; i++) { const x = q[0] + (i - 1) * 0.42, y = q[1] * HET + 0.55; boule(F, x, y, -1.7 + (i % 2) * 0.15, 0.3, q[2], { e: [0.28, 0.4, 0.28] }); for (let a = 0; a < 3; a++) boule(F, x - 0.12 + a * 0.12, y + 0.18 - a * 0.16, -1.44 + (i % 2) * 0.15, 0.06, q[3]); } if (j === 1) bulle(F, q[0], 1.05, -1.6, 0.28, '#6ac84a'); });
      [[8.6, 0, 1.2, '#ff6a5a'], [-7, 1, 0.9, '#c87ad8'], [4.6, 2, 1.1, '#ff9a3a'], [-4, 0, 0.8, '#5fb8d8']].forEach((q) => { const y = q[1] * HET, e = q[2]; rond(F, q[0], y + 0.6 * e, -1.9, 0.2 * e, 1.2 * e, '#fff0d8'); const g = new T.SphereGeometry(0.85, 16, 7, 0, 6.2832, 0, 1.6); F.mettre(g, q[3], { x: q[0], y: y + 1.05 * e, z: -1.9, e: [e, e * 0.8, e], vernis: 0.6 }); for (let i = 0; i < 6; i++) boule(F, q[0] + Math.cos(i * 1.1) * 0.55 * e, y + 1.5 * e - (i % 2) * 0.15, -1.9 + Math.sin(i * 1.1 + 0.5) * 0.5 * e, 0.13 * e, '#ffffff', { e: [0.14 * e, 0.07 * e, 0.14 * e] }); });
      // Le toit de verdure, les palmiers, le grand carnivore qui guette et rugit quand la terre tremble
      bande(F, B, 3, { dalle: '#c88a58', dessus: '#8ac850', chant: '#e8b878', filet: '#6ab03a' }); for (let i = 0; i < 12; i++) F.mettre(forme('nuage'), i % 2 ? '#5ab04a' : '#7ac850', { x: -14.6 + i * 2.6, y: 3 * HET + 0.7, z: -1.6 - (i % 2) * 0.6, e: 0.9 + alea1(i * 3) * 0.6, haut: '#e0ff88', vent: 0.04 }); [[-10, 1.2], [3, 1.05], [11.4, 1.3]].forEach((q) => palmier(F, q[0], 3 * HET, -0.8, q[1], '#3a9a3a', '#d0f070'));
      { const x = 18.6, c = '#d85a4a', g = new T.Group(), f = new Forge(), m = new Forge(), J = new T.Group(); f.mettre(tuyau([[3, -7, 0], [2.4, -3, 0], [1.6, 0, 0], [0.4, 1.4, 0]], (u) => 2.2 - u * 1, 10, 14), c, { haut: '#ff9a6a' }); boule(f, 0, 1.8, 0, 1.3, c, { e: [1.5, 1.15, 1.1], haut: '#ff9a6a' }); boite(f, -1.6, 1.55, 0, 2.2, 0.85, 1.5, c, { haut: '#ff9a6a' }); boule(f, -2.6, 1.72, 0, 0.75, c, { e: [0.5, 0.52, 0.76], haut: '#ff9a6a' }); for (let i = 0; i < 6; i++) [-1, 1].forEach((s) => cone(f, -2.7 + i * 0.4, 1, s * 0.62, 0.12, 0.44, '#ffffff', { rx: Math.PI })); [-1, 1].forEach((s) => { boule(f, -0.5, 2.62, s * 0.62, 0.42, '#ffe04a'); boule(f, -0.72, 2.68, s * 0.88, 0.17, '#1a1426'); boite(f, -0.55, 3, s * 0.65, 0.9, 0.16, 0.5, '#a83a3a', { rz: 0.3 }); boule(f, -2.95, 1.95, s * 0.3, 0.12, '#4a1a1a'); }); for (let i = 0; i < 6; i++) cone(f, 0.6 + i * 0.5, 2.6 - i * 0.75, 0, 0.32, 0.8, '#ffb04a', { rz: -0.7 }); boite(m, -1.3, -0.2, 0, 2.6, 0.45, 1.3, '#c04a40'); boite(m, -1.3, 0.05, 0, 2.3, 0.1, 1, '#ff8a9a'); for (let i = 0; i < 5; i++) [-1, 1].forEach((s) => cone(m, -2.4 + i * 0.42, 0.2, s * 0.55, 0.1, 0.36, '#ffffff')); J.position.set(0, 1, 0); J.add(m.objet(null, false, false)); g.add(f.objet(null, false, false), J); g.position.set(x, 3.2, -5.4); g.rotation.y = 0.5; B.add(g); B.anime((t) => { const o = Math.max(MONDE.trem, 0.5 + 0.5 * Math.sin(t * 0.8) > 0.93 ? 0.6 : 0.12); J.rotation.z = J.rotation.z + (o * 0.6 - J.rotation.z) * 0.12; g.position.y = 3.2 + Math.sin(t * 0.9) * 0.25; }); }
      // Des ptérosaures qui planent
      [['#e87a5a', 0], ['#5a90c8', 0.45], ['#c8a04a', 0.75]].forEach((q, i) => { const g = new T.Group(), c = new Forge(), a = new Forge(), b = new Forge(); boule(c, 0, 0, 0, 0.3, q[0], { e: [0.75, 0.24, 0.24] }); boule(c, 0.8, 0.22, 0, 0.24, q[0]); cone(c, 1.35, 0.16, 0, 0.13, 0.9, '#ffe0a0', { rz: -Math.PI / 2 }); cone(c, 0.42, 0.46, 0, 0.13, 0.7, '#ffb04a', { rz: 1 }); [[a, 1], [b, -1]].forEach((w) => { const S = new T.BufferGeometry(); S.setAttribute('position', new T.Float32BufferAttribute([0.5, 0, 0, -0.5, 0, 0, 0.1, 0, 2.2 * w[1], 0.5, 0, 0, 0.1, 0, 2.2 * w[1], -0.5, 0, 0], 3)); S.computeVertexNormals(); w[0].mettre(S, q[0], { haut: '#ffd0a0' }); }); const A = a.objet(null, false), Z = b.objet(null, false); g.add(c.objet(null, false), A, Z); g.scale.setScalar(1.5); B.add(g); B.anime((t) => { const u = (t * 0.05 + q[1]) % 1, s = i % 2 ? -1 : 1; g.position.set(s * (-28 + u * 56), 14.8 + Math.sin(t * 0.7 + i * 2) * 1, -6 - i * 3); g.rotation.y = s < 0 ? Math.PI : 0; const w = Math.sin(t * 4 + i) * 0.45; A.rotation.x = w; Z.rotation.x = -w; }); });
      [[-18.4, -2.4, -4, 2.6], [-22, -2.4, -8, 3]].forEach((q) => palmier(F, q[0], q[1], q[2], q[3], '#3a9a3a', '#d0f070')); B.add(rais('#fff4c0', 0.28, [[-8, 9, -6, 4, 26, 0.5], [4, 9, -6, 3.5, 26, 0.5]]));
      B.add(particules(B.s, { n: 100, c: '#fff0a0', t: 0.14, v: [0.25, 0.1, 0], b: [34, 14, 6], o: [0, 6, 0], s: 0.6, sc: 1, plus: 1 }));
      public3(F, this.foule, (f, x, y, z, t, i) => { const o = { vent: 1.12 + 2 * Math.round(x + 24), ventBas: 1 }; for (let a = 0; a < 3; a++) cone(f, x, y + t * (1.05 - Math.abs(a - 1) * 0.1), z + (1 - a) * t * 0.4, t * 0.2, t * 0.55, '#fff0b0', o); boule(f, x, y - t * 0.2, z + t * 0.7, t * 0.45, this.foule[i % 5], Object.assign({ haut: '#ffffff' }, o)); });
    } },
  // 11. La Cité néon, sous la pluie
  { pal: { mur: '#d8f0ff', trait: '#180a38', cri: '#ff2a9a' }, sol: '#2a2458', echelle: ['#3a3a78', '#4affff'], borne: '#4a4a98', pont: ['#5a6ab8', '#3a3a78'], foule: ['#ffcfa8', '#e8a878', '#b87850', '#8a5638'], amb: ['#c0b8ff', '#5a3a98', 2.3], sol3: ['#ffc8f0', 1.7, [-12, 16, 26]], brume: ['#4a2a90', 45, 150], cote: ['#3a3a80', '#7a7ad0', '#4affff', '#5a5aa8'], deb: '#4affff',
    faire(B) {
      const F = B.F, G = B.G, ne = ['#ff3aa8', '#3affff', '#ffe83a', '#8a5aff', '#4aff9a']; B.add(ciel([[0, '#ff5a9a'], [0.35, '#c83ab0'], [0.52, '#6a2ab0'], [0.75, '#2a1c78'], [1, '#100c40']], { x: 6, y: -6, r: 34, c: '#ff9ac8' }));
      // La ville : trois rangs de tours, fenêtres allumées et enseignes
      [[-56, 13, 24, '#8a4ac0', '#e070c8'], [-38, 13, 16, '#5a38a8', '#a050c0'], [-22, 9, 9, '#3a2c88', '#6a40a8']].forEach((r, j) => { for (let i = 0; i < r[1]; i++) { const L = j === 2 ? 5.4 : 6, x = (i - (r[1] - 1) / 2) * (j === 2 ? 7.4 : 7.6) + alea1(i + j * 20) * 1.6, h = r[2] * (0.6 + alea1(i * 7 + j * 3) * 0.75) + 8; boite(G, x, h / 2 - 12, r[0], L, h, 4, r[3], { haut: r[4] }); const n = 4, m = Math.min(12, Math.floor(h / 1.9)); for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) if (alea1(i * 31 + a * 7 + b * 13 + j) > 0.42) boite(G, x - L / 2 + (a + 0.5) * L / n, h - 13.6 - b * 1.8, r[0] + 2.05, L / n * 0.55, 0.9, 0.05, alea1(a + b * 3 + i) > 0.25 ? '#ffe0a0' : ne[(a + b) % 2], { lueur: 1 }); if (j) { const c = ne[(i + j) % 5]; boite(G, x + L * 0.42, h - 16, r[0] + 2.3, 0.7, 6, 0.3, c, { lueur: 1.2 }); boite(G, x, h - 11.9, r[0] + 2.1, L, 0.18, 0.1, c, { lueur: 1.4 }); tube(G, x, h - 10.6, r[0], 0.1, 3, '#8a7ac8'); boule(G, x, h - 9, r[0], 0.28, '#ff3a5a', { lueur: 1.6 }); } } });
      // Des voitures volantes sur deux files
      for (let i = 0; i < 9; i++) { const c = ne[i % 5], s = i % 2 ? 1 : -1, g = mobile(B, (f) => { boule(f, 0, 0, 0, 0.6, c, { e: [1.15, 0.34, 0.5], vernis: 1 }); boule(f, -0.1, 0.26, 0, 0.4, '#a8f4ff', { e: [0.55, 0.3, 0.38], lueur: 0.7 }); boule(f, 1.05, 0, 0, 0.15, '#fffbd0', { lueur: 2 }); boite(f, -1.6, 0, 0, 1.4, 0.07, 0.4, '#ff3a5a', { lueur: 1.6 }); }); g.rotation.y = s < 0 ? Math.PI : 0; B.anime((t) => { const u = (t * (0.05 + alea1(i) * 0.03) + i * 0.137) % 1; g.position.set(s * (-30 + u * 60), [2, 6, 13.6, 14.8][i % 4] + Math.sin(t + i) * 0.2, i % 4 < 2 ? -11 - (i % 3) * 2 : -9); }); }
      const M = [[[-15.4, -5.2], [0.2, 7.2], [11.6, 15.4]], [[-15.4, -8.4], [-3.4, 3.4], [8.4, 15.4]], [[-15.4, -11], [-5.2, 0.8], [5.4, 11.4]]], mu = [['#3a3478', '#4a4090'], ['#4a2c80', '#5e3a98'], ['#2c3c80', '#3c509a']];
      // Un tube de néon qui suit des points
      const neon = (pts, c, x, y, z, e, r) => G.mettre(tuyau(pts, r || 0.05, 5, pts.length * 5), c, { x, y, z, e, lueur: 1.7 });
      for (let k = 0; k < 3; k++) {
        const y = k * HET, c = ne[k]; bande(F, B, k, { dalle: '#2a2460', dessus: ['#5a58a8', '#6a4aa0', '#4a68a8'][k], chant: c, lueur: 1.1, filet: '#8a80d8' });
        // Le sol mouillé renvoie les néons
        B.tr(k).forEach((q) => { for (let i = 0; i < (q[1] - q[0]) / 1.6; i++) { const x = q[0] + 0.8 + i * 1.6; boite(F, x, y + 0.02, -0.6 + alea1(i + k) * 1.6, 0.9 + alea1(i * 3) * 0.6, 0.02, 0.3 + alea1(i * 7) * 0.5, ne[(i + k) % 5], { lueur: 0.25, vernis: 1 }); } });
        M[k].forEach((q, j) => { const l = q[1] - q[0], n = Math.round(l / 1.3); for (let i = 0; i < n; i++) { boite(F, q[0] + (i + 0.5) * l / n, y + 1.76, -2.55, l / n * 0.96, 3.5, 0.22, mu[k][i % 2]); boite(F, q[0] + (i + 0.5) * l / n, y + 0.3, -2.4, l / n * 0.96, 0.5, 0.12, '#221c50'); } boite(G, (q[0] + q[1]) / 2, y + 3.36, -2.36, l, 0.09, 0.1, ne[(k + j + 1) % 5], { lueur: 1.6 }); });
        for (let i = 0; i < 5; i++) { const x = -13 + i * 6.2 + k; F.mettre(tuyau([[x - 2.6, y + 3.45, 1.5], [x - 1, y + 3.05, 1.5], [x + 1, y + 3.05, 1.5], [x + 3.4, y + 3.45, 1.5]], 0.03, 4, 10), '#140e34'); }
      }
      // Rez : l'échoppe de nouilles, les lanternes et les distributeurs
      { const x = -10.8; boite(F, x, 0.6, -1.85, 6, 1.2, 0.8, '#a83a4a', { haut: '#d85a4a' }); boite(F, x, 1.24, -1.75, 6.3, 0.1, 1.1, '#ffd8a0'); for (let i = 0; i < 6; i++) { boite(F, x - 2.6 + i * 1.04, 2.7, -1.7, 0.96, 0.75, 0.06, i % 2 ? '#fff0e0' : '#ff3a5a', { vent: 0.04 }); } for (let i = 0; i < 4; i++) { const X = x - 2.1 + i * 1.4; F.mettre(forme('cone'), '#ffffff', { x: X, y: 1.42, z: -1.55, rx: Math.PI, e: [0.34, 0.34, 0.34] }); rond(F, X, 1.55, -1.55, 0.3, 0.05, '#ffc84a', { lueur: 0.3 }); boule(F, X + 0.1, 1.6, -1.5, 0.09, '#ff8ab0'); [0, 0.08].forEach((a) => tube(F, X - 0.12 + a, 1.8, -1.55, 0.015, 0.6, '#c87a3a', { rz: 0.4 })); } B.add(particules(B.s, { n: 26, c: '#ffffff', t: 0.2, v: [0.05, 0.5, 0], b: [5.4, 1.2, 0.4], o: [x, 2.2, -1.5], s: 0.12, sc: 0.3 })); }
      [-14.8, -12.2, -9.4, -6.6, 1.2, 4, 6.6].forEach((x, i) => { boule(G, x, 3.05, -1.3, 0.3, i % 2 ? '#ffb03a' : '#ff4a4a', { e: [0.32, 0.36, 0.32], lueur: 1.1 }); rond(F, x, 3.4, -1.3, 0.13, 0.08, '#140e34'); tube(F, x, 2.55, -1.3, 0.03, 0.3, '#ffe08a'); });
      [[1.4, '#3affff'], [3.1, '#ff3aa8'], [4.8, '#4aff9a'], [12.9, '#ffe83a']].forEach((q) => { boite(F, q[0], 1.25, -1.95, 1.4, 2.5, 0.8, '#4a4a98', { haut: '#7a7ad0' }); boite(G, q[0], 1.6, -1.52, 1.15, 1.5, 0.05, q[1], { lueur: 0.6 }); for (let i = 0; i < 9; i++) rond(F, q[0] - 0.36 + (i % 3) * 0.36, 1.15 + Math.floor(i / 3) * 0.46, -1.44, 0.1, 0.3, ne[(i * 2) % 5], { vernis: 1 }); boite(F, q[0], 0.5, -1.5, 0.9, 0.25, 0.05, '#140e34'); });
      // Premier : la salle d'arcade
      [[-13.6], [-11.8], [-10], [-2.2], [-0.4], [1.6], [9.9], [11.7], [13.4]].forEach((q, i) => { const x = q[0], y = HET, c = ne[i % 5]; boite(F, x, y + 0.65, -1.95, 1.25, 1.3, 0.8, '#2c2468', { haut: c }); boite(F, x, y + 1.75, -2.15, 1.25, 1.2, 0.5, '#2c2468'); boite(G, x, y + 1.78, -1.88, 1, 0.8, 0.05, '#0c1040', { lueur: 0.4 }); for (let a = 0; a < 5; a++) boite(G, x - 0.36 + a * 0.18, y + 1.5 + alea1(a + i * 3) * 0.5, -1.84, 0.12, 0.12, 0.03, ne[(a + i) % 5], { lueur: 1.6 }); boite(F, x, y + 1.25, -1.6, 1.2, 0.1, 0.45, c, { rx: 0.25 }); boule(F, x - 0.25, y + 1.45, -1.5, 0.08, '#ff3a5a'); [0.1, 0.3].forEach((a) => boule(G, x + a, y + 1.32, -1.45, 0.06, '#ffe83a', { lueur: 1 })); boite(G, x, y + 2.5, -1.95, 1.25, 0.32, 0.45, c, { lueur: 1.1 }); });
      // Enseignes au néon : cœur, bol, flèche, étoile, note, chat
      const coeur = [[0, -0.9, 0], [-0.9, 0, 0], [-0.75, 0.7, 0], [-0.25, 0.75, 0], [0, 0.35, 0], [0.25, 0.75, 0], [0.75, 0.7, 0], [0.9, 0, 0], [0, -0.9, 0]], eto = [...Array(11)].map((_, i) => { const a = i * 0.6283 + Math.PI / 2, r = i % 2 ? 0.45 : 1; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), chat = [[-0.6, -0.6, 0], [-0.8, 0.1, 0], [-0.75, 0.95, 0], [-0.3, 0.6, 0], [0.3, 0.6, 0], [0.75, 0.95, 0], [0.8, 0.1, 0], [0.6, -0.6, 0], [0, -0.75, 0], [-0.6, -0.6, 0]], fle = [[-1, 0, 0], [0.9, 0, 0]], fl2 = [[0.35, 0.55, 0], [0.95, 0, 0], [0.35, -0.55, 0]];
      neon(chat, '#ff3aa8', -13.4, 2 * HET + 1.9, -2.2, 0.95); [-0.3, 0.3].forEach((a) => boule(G, -13.4 + a, 2 * HET + 2, -2.2, 0.1, '#3affff', { lueur: 1.7 })); neon(eto, '#ffe83a', -3.4, 2 * HET + 2, -2.2, 0.9); neon(coeur, '#ff3aa8', -0.8, 2 * HET + 2, -2.2, 0.75); neon(fle, '#4aff9a', 8.2, 2 * HET + 2.3, -2.2, 1.2); neon(fl2, '#4aff9a', 8.2, 2 * HET + 2.3, -2.2, 1.2); neon(fle, '#3affff', 8.2, 2 * HET + 1.1, -2.2, 1.2); neon(fl2, '#3affff', 8.2, 2 * HET + 1.1, -2.2, 1.2);
      // Second : la terrasse, ses climatiseurs et ses plantes
      [[-14.6], [-12], [-4.6], [0], [6.2], [10.4]].forEach((q, i) => { const x = q[0], y = 2 * HET; if (i % 2) { boite(F, x, y + 0.45, -1.95, 1.3, 0.9, 0.7, '#8a90d0', { haut: '#c0c8f8' }); rond(F, x, y + 0.45, -1.58, 0.34, 0.06, '#2a2460', { rx: Math.PI / 2 }); for (let a = 0; a < 4; a++) boite(F, x, y + 0.45, -1.54, 0.6, 0.07, 0.03, '#c0c8f8', { rz: a * 0.785 }); } else { rond(F, x, y + 0.25, -1.9, 0.34, 0.5, '#ff3aa8'); touffe(F, x, y + 0.45, -1.9, 9, 1.1, '#2ac88a', '#a8ffb0'); } });
      // Un poisson en hologramme qui nage entre les tours
      { const mat = matiere({ a: 0.55 }), g = new T.Group(), f = new Forge(), q = new Forge(), Q = new T.Group(); boule(f, 0, 0, 0, 1, '#3affff', { e: [2.1, 1.05, 0.7], lueur: 1.1, haut: '#ff6ad0' }); boule(f, 1.4, 0.3, 0.5, 0.2, '#ffffff', { lueur: 1.6 }); cone(f, 0, 1.25, 0, 0.6, 1.2, '#ff6ad0', { lueur: 1.1, rz: 0.4 }); cone(q, -0.9, 0.55, 0, 0.55, 1.7, '#ff6ad0', { rz: -2.1, lueur: 1.1 }); cone(q, -0.9, -0.55, 0, 0.55, 1.7, '#ff6ad0', { rz: -1.05, lueur: 1.1 }); Q.position.x = -1.9; Q.add(q.objet(mat, false, false)); g.add(f.objet(mat, false, false), Q); g.scale.setScalar(1.25); B.add(g); B.anime((t) => { const u = (t * 0.035) % 1; g.position.set(-24 + u * 48, 14.6 + Math.sin(t * 0.7) * 0.5, -6); g.rotation.y = Math.sin(t * 1.4) * 0.15; Q.rotation.y = Math.sin(t * 4) * 0.55; }); }
      // Le toit et les deux tours voisines
      bande(F, B, 3, { dalle: '#2a2460', dessus: '#5a58a8', chant: '#ff3aa8', lueur: 1.1, filet: '#8a80d8' }); [[-12, 1.5], [-6, 1.1], [1.5, 1.7], [12.4, 1.3]].forEach((q, i) => { boite(F, q[0], 3 * HET + q[1] / 2, -0.9, 2.2, q[1], 1.7, '#3a3a80', { haut: '#6a6ac8' }); boite(G, q[0], 3 * HET + q[1] - 0.2, 0, 2.2, 0.1, 0.06, ne[i], { lueur: 1.6 }); tube(F, q[0] + 0.6, 3 * HET + q[1] + 0.8, -0.9, 0.04, 1.6, '#8a80d8'); boule(G, q[0] + 0.6, 3 * HET + q[1] + 1.65, -0.9, 0.12, '#ff3a5a', { lueur: 1.8 }); });
      { const x = 6.8, y = 3 * HET; [-1.2, 1.2].forEach((a) => tube(F, x + a, y + 0.6, -0.9, 0.08, 1.2, '#8a80d8')); boite(F, x, y + 1.85, -0.9, 4.2, 1.7, 0.2, '#140e34'); boite(G, x, y + 1.85, -0.78, 3.9, 1.45, 0.05, '#ff3aa8', { lueur: 0.7, haut: '#8a5aff' }); neon(coeur, '#ffffff', x - 1.2, y + 1.85, -0.7, 0.5); neon(eto, '#ffe83a', x, y + 1.85, -0.7, 0.5); neon(coeur, '#ffffff', x + 1.2, y + 1.85, -0.7, 0.5); }
      [[-19.6, 15, 0], [20, 12.5, 2]].forEach((q) => { boite(F, q[0], q[1] / 2 - 3, -5, 5, q[1], 3, '#2c2468', { haut: '#5a48b0' }); for (let a = 0; a < 3; a++) for (let b = 0; b < 7; b++) if (alea1(a * 7 + b * 3 + q[0]) > 0.3) boite(G, q[0] - 1.5 + a * 1.5, b * 1.7 - 2, -3.46, 0.8, 0.95, 0.05, (a + b) % 4 ? '#ffe0a0' : ne[b % 5], { lueur: 1 }); boite(G, q[0] + (q[0] < 0 ? 2.2 : -2.2), q[1] / 2 - 1, -3.2, 0.9, 7, 0.3, ne[q[2]], { lueur: 1.2 }); });
      // La pluie
      { const n = 260, P = new Float32Array(n * 6), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#b8d8ff', transparent: true, opacity: 0.45, depthWrite: false })); l.frustumCulled = false; B.add(l); B.anime((t) => { for (let i = 0; i < n; i++) { const d = alea1(i * 7), y = 19 - ((t * (15 + d * 7) + alea1(i * 3) * 24) % 24), x = -21 + alea1(i * 5) * 42 - y * 0.05, z = d < 0.7 ? -3.4 - d * 9 : 2.4 + alea1(i) * 3; P.set([x, y, z, x + 0.05, y + 0.95, z], i * 6); } g.attributes.position.needsUpdate = true; }); }
      public3(F, this.foule, (f, x, y, z, t, i) => { const o = { vent: 1.12 + 2 * Math.round(x + 24), ventBas: 1 }, c = ne[i % 5]; if (i % 3 === 0) { const g = new T.SphereGeometry(1, 12, 5, 0, 6.2832, 0, 1.4); f.mettre(g, c, Object.assign({ x, y: y + t * 1.05, z, e: [t * 1.5, t * 0.9, t * 1.5] }, o, { lueur: 0.35 })); tube(f, x, y + t * 1.2, z, t * 0.05, t * 1.2, '#ffffff', o); } else { boule(f, x, y + t * 0.4, z - t * 0.15, t * 1, i % 2 ? c : '#1a1240', o); boite(f, x, y + t * 0.3, z + t * 0.9, t * 1.2, t * 0.25, 0.08, c, Object.assign({}, o, { lueur: 1.3 })); } });
    } },
);

// ---------- Le monde d'une manche ----------
const MONDE = { trem: 0, cle: '', suivi: null, vue: null, kit: null, o: null, s: null }; // trem : force de la secousse en cours, 0 à 1
const TON3 = { '-1': '#5fa0ff', 1: '#ff6fba' };
function construire(s, p, no) {
  const L = LIEUX[no], g = new T.Group(), an = [], S = s.scene, B = { s, p, F: new Forge(), G: new Forge(), H: new Forge(), add: (x) => { g.add(x); return x; }, anime: (f) => an.push(f) };
  // Le sol de l'étage k, coupé là où passent l'échelle et le pont
  const pq = p.q ? [lieu(p, p.q[0]), lieu(p, p.q[1])] : null, trou = pq ? [Math.min(pq[0].x, pq[1].x), Math.max(pq[0].x, pq[1].x), pq[0].k] : null;
  B.tr = (k) => { let a = k === 2 ? -13.7 : -15.5, b = k === 1 ? 13.7 : 15.5; if (k === 3) return [[-15.5, 15.5]]; return trou && trou[2] === k ? [[a, trou[0]], [trou[1], b]] : [[a, b]]; };
  S.fog = new T.Fog(L.brume[0], L.brume[1], L.brume[2]); S.background = new T.Color(L.brume[0]);
  g.add(new T.HemisphereLight(L.amb[0], L.amb[1], L.amb[2])); const so = new T.DirectionalLight(L.sol3[0], L.sol3[1]); so.position.set(...L.sol3[2]); so.castShadow = true; so.shadow.mapSize.set(2048, 1024); const c = so.shadow.camera; c.left = -21; c.right = 21; c.top = 14; c.bottom = -12; c.near = 1; c.far = 70; so.shadow.bias = -0.0015; so.shadow.normalBias = 0.04; so.target.position.set(0, 6, 0); g.add(so, so.target);
  const re = new T.DirectionalLight('#fff4e8', 0.9); re.position.set(6, 6, 30); g.add(re); L.faire(B);
  boite(B.F, 0, -3.1, 2.5, 90, 2, 9, L.sol, { haut: L.sol });
  // Échelles : deux montants et des barreaux, à la couleur du lieu
  for (let k = 0; k < 2; k++) { const x = (k % 2 ? -1 : 1) * ECH, y = k * HET; [-0.42, 0.42].forEach((a) => rond(B.F, x + a, y + 2.4, -0.55, 0.08, 4.9, L.echelle[0])); for (let i = 0; i < 11; i++) B.F.mettre(forme('rond'), L.echelle[1], { x, y: y + 0.3 + i * 0.42, z: -0.55, rz: Math.PI / 2, e: [0.065, 0.92, 0.065], lueur: 0.2 }); }
  // La côte finale : une rampe à marches
  const fin = lieu(p, p.L);
  if (p.c) { const a = lieu(p, p.c), n = 16, h = COTE, C = L.cote || (no === 4 ? ['#a8ccf0', '#dcecfc', '#7fc8ff', '#cfe2f8'] : ['#6a5aa4', '#a890d8', '#ff9a3a', '#9a84cc']); for (let i = 0; i < n; i++) { const u = (i + 1) / n, l = (DEMI - a.x) / n; boite(B.F, a.x + (i + 0.5) * l, a.y + h * u / 2 - 0.04, -0.25, l * 1.02, h * u, 4.2, C[0], { haut: C[1] }); boite(B.F, a.x + (i + 0.5) * l, a.y + h * u - 0.02, 1.87, l, 0.06, 0.1, C[2], { lueur: 0.5 }); } boite(B.F, 14.25, a.y + h / 2 - 0.02, -0.25, 2.5, h, 4.2, C[3]); }
  // L'arrivée : une arche à damier et son drapeau
  { const x = 13.6, y = fin.y; [-1.9, 1.6].forEach((z) => { for (let i = 0; i < 7; i++) boite(B.F, x, y + 0.22 + i * 0.4, z, 0.4, 0.4, 0.34, i % 2 ? '#1a1426' : '#ffffff'); }); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) boite(B.F, x, y + 2.95 + j * 0.38, -1.95 + i * 0.44, 0.36, 0.38, 0.44, (i + j) % 2 ? '#1a1426' : '#ffffff'); rond(B.F, 14.7, y + 2, 1.3, 0.07, 4, '#ffffff'); const f = new T.PlaneGeometry(1.7, 1, 10, 4); f.translate(-0.85, 0, 0); const d = new T.Mesh(f, new T.MeshStandardMaterial({ color: '#ff3b2e', side: T.DoubleSide, emissive: '#ff3b2e', emissiveIntensity: 0.3 })); d.position.set(14.68, y + 3.4, 1.3); g.add(d); const P = f.attributes.position; an.push((t) => { for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 3 + t * 7) * 0.16 * -P.getX(i)); P.needsUpdate = true; }); }
  // Barrières et leurs boutons au plafond
  const O = { p, no, g, an, h: [], b: [], per: {}, pl: null, oeil: null };
  const G1 = new T.PlaneGeometry(1.05, 2.75), cr = (() => { const f = new Forge(), a = G1.clone(), b = G1.clone(), d = new T.PlaneGeometry(3.6, 2.75); a.translate(0, 1.42, 1.72); b.translate(0, 1.42, -1.9); d.rotateY(Math.PI / 2); d.translate(0, 1.42, -0.1); const q = new T.BufferGeometry(), P = [], U = [], I = []; [a, b, d].forEach((z, i) => { P.push(...z.attributes.position.array); U.push(...z.attributes.uv.array); z.index.array.forEach((n) => I.push(n + i * 4)); }); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); return q; })();
  O.lam = { on: new T.MeshBasicMaterial({ color: '#ff9a2e' }), off: new T.MeshBasicMaterial({ color: '#3bff6e' }), mort: new T.MeshBasicMaterial({ color: '#ff2a1e' }) }; const LG = new T.BoxGeometry(1.25, 0.5, 1.1);
  p.h.forEach((hx, i) => {
    const q = lieu(p, hx), w = lieu(p, hx - 7.5); [[-0.62, 1.72], [0.62, 1.72], [-0.62, -1.9], [0.62, -1.9]].forEach((a) => { rond(B.F, q.x + a[0], q.y + 1.45, a[1], 0.13, 2.9, L.borne, { vernis: 0.6 }); rond(B.F, q.x + a[0], q.y + 0.12, a[1], 0.22, 0.24, '#2a2038'); boule(B.F, q.x + a[0], q.y + 2.98, a[1], 0.2, '#fff0c0', { lueur: 0.8 }); });
    boite(B.F, q.x, q.y + 2.92, 1.72, 1.5, 0.16, 0.2, '#2a2038'); const m = rideau(); m.uniforms.g.value = i * 3.3; const r = new T.Mesh(cr, m); r.position.set(q.x, q.y, 0); r.renderOrder = 3; g.add(r);
    tube(B.F, w.x, w.y + 3.35, 0.4, 0.07, 0.4, '#2a2038'); boite(B.F, w.x, w.y + 3.12, 0.4, 1.5, 0.22, 1.35, '#2a2038'); const l = new T.Mesh(LG, O.lam.on); l.position.set(w.x, w.y + 2.86, 0.4); g.add(l); O.h.push({ r, l, x: q.x, y: q.y, bx: w.x, by: w.y + 2.86, dir: q.dir });
  });
  p.b.forEach((bx, i) => { const q = lieu(p, bx - 3.5), m = p.bt[i] === 2 ? mega3() : pile3(); m.position.set(q.x, q.y + 2.6, 0.4); g.add(m); tube(B.F, q.x, q.y + 3.3, 0.4, 0.03, 0.5, '#2a2038'); const a = new T.Mesh(new T.RingGeometry(0.42, 0.56, 28), new T.MeshBasicMaterial({ color: p.bt[i] === 2 ? '#ffb02e' : '#3bff6e', transparent: true, opacity: 0.8, side: T.DoubleSide })); a.position.set(q.x, q.y + 2.6, 0.2); g.add(a); O.b.push({ m, a, x: q.x, y: q.y + 2.6, t: p.bt[i] }); });
  // Le pont fragile : planches sur deux cordes, au-dessus du vide
  if (trou) {
    const n = 15, l = (trou[1] - trou[0]) / n, y = trou[2] * HET, f = new T.BoxGeometry(l * 0.86, 0.13, 3), m = new T.InstancedMesh(f, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); O.pl = { m, n, l, x: trou[0], y, d: new T.Object3D(), v: new Float32Array(n), c: new T.Color(), k: L.pont };
    [-1.75, 1.4].forEach((z) => { [0, 1].forEach((h) => B.F.mettre(tuyau([0, 0.25, 0.5, 0.75, 1].map((u) => [mel(trou[0], trou[1], u), y + (h ? 1.05 : 0) - Math.sin(u * Math.PI) * 0.4, z]), 0.055, 5, 16), h ? '#f0d8a0' : '#a8824a')); for (let i = 1; i < 10; i++) { const u = i / 10; tube(B.F, mel(trou[0], trou[1], u), y + 0.52 - Math.sin(u * Math.PI) * 0.4, z, 0.03, 1.05, '#e0c48a'); } [trou[0], trou[1]].forEach((x) => { rond(B.F, x, y + 0.6, z, 0.13, 1.5, L.pont[1]); boule(B.F, x, y + 1.4, z, 0.18, L.pont[0]); }); });
  }
  if (p.o) { const a = lieu(p, p.o[0]), b = lieu(p, p.o[1]), x = (a.x + b.x) / 2, w = Math.abs(a.x - b.x), o = oeil3(L.oeil[0], L.oeil[1], 0.98); o.position.set(x, a.y + 1.95, -1.75); g.add(o); B.F.mettre(forme('tore'), no === 2 ? '#1c3a3a' : L.oeil[1], { x, y: a.y + 1.95, z: -1.95, e: [1.45, 1.35, 1.6] });
    const z = new T.Mesh(new T.PlaneGeometry(w, 3.4), new T.MeshBasicMaterial({ color: '#ff8a1e', transparent: true, opacity: 0.12, depthWrite: false })); z.position.set(x, a.y + 1.74, -1.0); g.add(z); const s2 = new T.Mesh(new T.PlaneGeometry(w, 4), new T.MeshBasicMaterial({ color: '#ff8a1e', transparent: true, opacity: 0.35, depthWrite: false })); s2.rotation.x = -Math.PI / 2; s2.position.set(x, a.y + 0.06, -0.2); g.add(s2);
    if (L.habit) L.habit(B, x, a.y + 1.95);
    if (no === 3) for (let i = 0; i < 6; i++) { const A = i / 6 * 6.283 + 0.5, X = Math.cos(A), Y = Math.sin(A); B.F.mettre(tuyau([[x + X * 1.1, a.y + 1.95 + Y * 0.9, -2], [x + X * 2.3, a.y + 1.8 + Y * 1.2, -1.9], [x + X * 3.6, a.y + 1.7 + Y * 0.8 + 0.3, -1.8], [x + X * 4.4, a.y + 1.8 + Y * 1.4, -1.9]], (u) => 0.4 * (1 - u * 0.82), 8, 14), '#d8508a', { haut: '#ff9ac0' }); for (let j = 0; j < 5; j++) boule(B.F, x + X * (1.6 + j * 0.55), a.y + 1.72 + Y * 1.05, -1.5, 0.12 - j * 0.012, '#ffd0e0'); }
    if (no === 4) for (let i = 0; i < 10; i++) cristal(B.F, x + Math.cos(i * 0.628) * 1.5, a.y + 1.95 + Math.sin(i * 0.628) * 1.4, -1.9, [0.5, 0.75, 0.4], '#9fe8ff', { rz: i * 0.628 - Math.PI / 2 });
    if (no === 2) for (let i = 0; i < 8; i++) rond(B.F, x + Math.cos(i * 0.785) * 1.45, a.y + 1.95 + Math.sin(i * 0.785) * 1.35, -1.72, 0.13, 0.2, '#ffd23f', { rx: Math.PI / 2 });
    O.oeil = { o, z, s2, x, y: a.y + 1.95 }; }
  g.add(B.F.objet(null, true)); if (B.G.v) g.add(B.G.objet(null, false, false)); if (B.H.v) { const v = B.H.objet(matiere({ a: 0.28 }), false, false); v.renderOrder = 2; g.add(v); }
  // Débris de la secousse : ils tombent du plafond de chaque étage
  { const n = 40, m = new T.InstancedMesh(forme('roc'), new T.MeshStandardMaterial({ color: ['#fff0d8', '#c8b488', '#b8d8d0', '#d8a468', '#ffffff', '#8a5a80'][no] || L.deb, roughness: 0.9 }), n); m.frustumCulled = false; m.visible = false; g.add(m); O.deb = { m, n, d: new T.Object3D() }; }
  S.add(g); return O;
}
function detruire(s, O) { O.g.traverse((x) => { if (x.geometry && !Object.values(FORMES).includes(x.geometry)) x.geometry.dispose(); if (x.isDirectionalLight && x.shadow.map) x.shadow.map.dispose(); if (x.material && x.material.map) { x.material.map.dispose(); } }); s.scene.remove(O.g); }
function monter3d(s) { T = s.THREE; s.rendu.toneMapping = T.NoToneMapping; s.camera.fov = 30; s.camera.near = 0.5; s.camera.far = 220; s.camera.updateProjectionMatrix(); MONDE.s = s; MONDE.cle = ''; MONDE.o = null; return {}; }
// Hauteur du saut, 0 à 1 : au signal du serveur, ou tout de suite pour soi dès l'appui
const bondT = {}, bondV = {};
function bond(kit, id, ld) {
  const now = performance.now(); if (ld && !bondV[id] && !(id === kit.moi && now - frap < 450)) bondT[id] = now; bondV[id] = ld;
  let t0 = bondT[id] || -1e9; if (id === kit.moi) t0 = Math.max(t0, frap); const u = (now - t0) / 400; return u >= 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
}
const arrT = {}, chuteT = {}, chuteV = {}, soufT = {}, soufV = {}, ROT = {};
// Fluidité (une télé réglée à 30 Hz n'est pas lente : le seuil est à 25 images par seconde) : si l'appareil peine plus d'une seconde, on dessine moins fin, puis sans ombres, par paliers. Le palier tient jusqu'à la fin de la partie.
const FLUIDE = { n: 0, len: 0, t: 0 };
function alleger(s, dt) {
  const f = FLUIDE; f.t += dt; if (dt <= 0 || dt > 0.1) return; f.len += ((dt > 1 / 25 ? 1 : 0) - f.len) * (1 - Math.exp(-dt)); if (f.t < 3 || f.len < 0.6 || f.n >= 4) return;
  f.t = 0; f.len = 0; f.n++; const e = s.rendu.domElement; if (f.n !== 2) s.rendu.setSize(Math.round(e.width * 0.8), Math.round(e.height * 0.8), false);
}
function animer(rien, s, dt) {
  alleger(s, dt); if (FLUIDE.n >= 2) s.scene.traverse((x) => { if (x.isDirectionalLight && x.castShadow) x.castShadow = false; });
  const vue = MONDE.vue, kit = MONDE.kit; if (!vue || !vue.p) return; const p = vue.p, cle = vue.manche + '-' + vue.lieu;
  if (MONDE.cle !== cle) { if (MONDE.o) detruire(s, MONDE.o); MONDE.o = construire(s, p, vue.lieu); MONDE.cle = cle; MONDE.cam = null; }
  const O = MONDE.o, t = s.t, now = performance.now(); HORL.value = t;
  // Secousse : le lieu tremble de plus en plus, jusqu'au choc
  const an = vue.se ? Math.max(0, vue.se[0] - (now - MONDE.recu)) : null, vise = an === null ? 0 : 0.25 + 0.75 * (1 - an / 2000); MONDE.trem += (vise - MONDE.trem) * Math.min(1, dt * (vise > MONDE.trem ? 8 : 2.2));
  O.an.forEach((f) => f(t, dt));
  const D = O.deb; D.m.visible = MONDE.trem > 0.08; if (D.m.visible) { for (let i = 0; i < D.n; i++) { const u = (t * (0.9 + alea1(i) * 0.5) + alea1(i * 3)) % 1; D.d.position.set(-14 + alea1(i * 5 + Math.floor(t * 0.7)) * 28, (i % 3) * HET + 3.5 * (1 - u * u), -1.6 + alea1(i * 7) * 3); D.d.rotation.set(t * 4 + i, t * 3, 0); D.d.scale.setScalar((0.09 + alea1(i * 11) * 0.17) * Math.min(1, MONDE.trem * 1.6)); D.d.updateMatrix(); D.m.setMatrixAt(i, D.d.matrix); } D.m.instanceMatrix.needsUpdate = true; }
  const ref = MONDE.suivi, rf = ref ? vue.v[ref] : null, hc = vue.hc || [], hs = vue.hs || [];
  O.h.forEach((q, i) => {
    const surt = hs[i] > 0, off = !surt && hc[i] > 0, u = q.r.material.uniforms;
    q.r.visible = !off; u.c.value.set(surt ? '#ff2a1e' : '#ff9a2e'); u.f.value = surt ? 1.7 : 1; q.l.material = off ? O.lam.off : surt ? O.lam.mort : O.lam.on; q.l.position.y = q.by + (off ? 0.12 : 0); q.off = off; q.surt = surt; q.arme = off && (vue.hp || [])[i] > 0; if (q.arme && Math.floor(t * 8) % 2) q.l.material = O.lam.mort;
  });
  O.b.forEach((q, i) => { q.m.rotation.y = q.t === 2 ? Math.sin(t * 1.6) * 0.6 : t * 1.8; q.m.position.y = q.y + Math.sin(t * 3 + i) * 0.1; const k = (t * 0.8 + i * 0.4) % 1; q.a.scale.setScalar(1 + k * 0.9); q.a.material.opacity = 0.8 * (1 - k); q.vu = !rf || rf[0] <= p.b[i] + 1; q.m.visible = q.a.visible = q.vu; });
  if (O.oeil) { const v = rf ? rf[2] || 1 : 0, o = v === 3 ? 1 : v === 2 ? 0.45 + 0.12 * Math.sin(t * 17) : v === 0 ? 0.6 : 0, w = O.oeil; w.ou = (w.ou === undefined ? o : w.ou + (o - w.ou) * Math.min(1, dt * 12)); w.o.regler(w.ou, v === 0 ? Math.sin(t * 1.1) * 0.7 : 0); w.o.iris.material.color.set(v === 3 ? '#ff2a1e' : LIEUX[O.no].oeil[0]); const c = v === 3 ? '#ff2a1e' : '#ff9a2e'; w.z.material.color.set(c); w.s2.material.color.set(c); w.z.material.opacity = v === 3 ? 0.2 : v === 2 ? 0.12 : 0.05; w.s2.material.opacity = v === 3 ? 0.6 : 0.3; }
  // Les coureurs
  const ids = kit.joueurs.map((j) => j.id).filter((id) => vue.v[id]), n = ids.length, R = MONDE.R = [], fini = ids.filter((id) => vue.v[id][7]).sort((a, b) => vue.v[a][7] - vue.v[b][7]);
  Object.keys(O.per).forEach((id) => { if (!vue.v[id]) { O.g.remove(O.per[id]); delete O.per[id]; } });
  const poids = O.pl ? new Array(O.pl.n).fill(0) : null; let craque = 0;
  ids.forEach((id, i) => {
    const m = vue.v[id], q = lieu(p, kit.doux('x' + id, m[0], 30)), K2 = vue.manche + id; let o = O.per[id]; if (!o) { o = O.per[id] = s.perso(id, { taille: 1, nom: false }); O.g.add(o); }
    const f = n > 1 ? i / (n - 1) : 0.5; let x = q.x, y = q.y, z = q.ech ? 0.05 : 1.25 - 2.3 * f, ry = q.ech ? Math.PI : q.dir * 1.05, sz = 1; if (q.ech) x += ((i % 3) - 1) * 0.22; else x += (f - 0.62) * Math.min(3, n * 0.7) * Math.max(0, 1 - m[0] / 20);
    const hb = bond(kit, id, m[14]); y += hb * 1.35;
    // Sur le pont : les planches ploient ; quand elles cèdent, on tombe au travers et on remonte
    if (O.pl && zone(p, m[0]) === 'f' && !q.ech) { const u = borne((x - O.pl.x) / (O.pl.n * O.pl.l), 0, 1); y -= Math.sin(u * Math.PI) * 0.4; const a = Math.floor(u * O.pl.n * 0.999); if (hb <= 0) for (let j = -1; j <= 1; j++) if (poids[a + j] !== undefined) poids[a + j] += j ? 0.06 : 0.13; if (m[27] > 0) { craque = Math.max(craque, m[27] / 500); y += Math.sin(t * 60) * 0.05; } }
    if (chuteV[K2] === undefined) chuteV[K2] = m[26]; if (m[26] > chuteV[K2]) { chuteV[K2] = m[26]; chuteT[id] = now; } const cu = (now - (chuteT[id] || -1e9)) / 1000; if (cu < 1) y -= Math.sin(Math.min(1, cu * 1.05) * Math.PI) * 1.9;
    if (soufV[K2] === undefined) soufV[K2] = m[31]; if (m[31] > soufV[K2]) { soufV[K2] = m[31]; soufT[id] = now; } const so = (now - (soufT[id] || -1e9)) / 900; let rz = so < 1 ? q.dir * -Math.sin(so * Math.PI) * 1.2 : 0; if (so < 1) y += Math.sin(so * Math.PI) * 0.7;
    const rg = fini.indexOf(id); if (rg >= 0) { const c = 'a' + K2; if (!arrT[c]) arrT[c] = now; if (now - arrT[c] > 900) { x = 14 - rg * Math.min(2, 22 / fini.length); y = -1.35 + Math.abs(Math.sin(t * 6 + rg)) * 0.35; z = 3.6; ry = 0; sz = 1.05; } }
    if (rf && id !== ref && !q.ech && rg < 0 && Math.abs(z) < 5) z -= 0.1; if (rf && id === ref && !q.ech && rg < 0) z = 1.3;
    ROT[id] = ROT[id] === undefined ? ry : ROT[id] + (ry - ROT[id]) * Math.min(1, dt * 9); o.position.set(x, y, z); o.rotation.set(0, ROT[id], rz); o.scale.setScalar(sz); const court = vue.phase === 'course' && !m[1] && !m[7] && hb <= 0 && m[2] !== 3 && (q.ech || m[10] >= 25); o.bouger(t, { marche: court, etourdi: !!m[1] });
    // Réserve portée sur le dos ; voix en anneaux ; mégaphone qui souffle
    if (!o._r) { o._r = [null, pile3(), mega3()]; [1, 2].forEach((k) => { o._r[k].scale.setScalar(0.62); o._r[k].position.set(0, 0.95, -0.72); o._r[k].castShadow = false; o.add(o._r[k]); }); o._v = [0, 1, 2].map(() => { const a = new T.Mesh(new T.TorusGeometry(0.5, 0.055, 6, 22), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); a.visible = false; O.g.add(a); return a; }); o._s = new T.Mesh(new T.ConeGeometry(1, 1, 22, 1, true), new T.MeshBasicMaterial({ color: '#ffd23a', transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); o._s.visible = false; O.g.add(o._s); o._c = m[34]; }
    o._r[1].visible = m[19] === 1; o._r[2].visible = m[19] === 2; const nb = !m[1] && !m[7] && !q.ech && m[10] >= 25 && vue.phase === 'course' ? (m[10] >= 80 ? 3 : m[10] >= 50 ? 2 : 1) : 0;
    o._v.forEach((a, k) => { const u = (t * 1.9 + k / 3) % 1; a.visible = k < nb; if (a.visible) { a.position.set(x + q.dir * (0.65 + u * 1.7), y + 1.05, z); a.rotation.y = Math.PI / 2 - q.dir * 0.55; a.scale.setScalar(0.35 + u * 1.05); a.material.opacity = (1 - u) * 0.9; a.material.color.set(m[4] > 0 && m[10] > 80 ? '#ff2a1e' : m[24] === -1 || m[24] === 1 ? TON3[m[24]] : '#ffffff'); } });
    if (m[34] > o._c) { o._c = m[34]; o._t = now; } else o._c = m[34]; const su = (now - (o._t || -1e9)) / 650; o._s.visible = su < 1; if (su < 1) { const lo = Math.max(1, m[33] / (p.f[q.k] / 26)) * (0.35 + 0.65 * Math.min(1, su * 2)); o._s.scale.set(1.5, lo, 1.5); o._s.rotation.z = q.dir * Math.PI / 2; o._s.position.set(x + q.dir * (lo / 2 + 0.4), y + 1.1, z); o._s.material.opacity = 0.75 * (1 - su); }
    R.push({ id, i, m, q, x, y, z, rg, fete: z > 3, hb });
  });
  if (O.pl) { const P = O.pl; for (let i = 0; i < P.n; i++) { P.v[i] += (Math.min(0.3, poids[i]) - P.v[i]) * Math.min(1, dt * 10); const u = (i + 0.5) / P.n; P.d.position.set(P.x + (i + 0.5) * P.l, P.y - 0.07 - Math.sin(u * Math.PI) * 0.4 - P.v[i], -0.2); P.d.rotation.set(Math.sin(t * 2 + i) * 0.02 + (craque ? Math.sin(t * 50 + i * 2) * 0.09 * craque : 0), 0, Math.cos(u * Math.PI) * -0.1); P.d.updateMatrix(); P.m.setMatrixAt(i, P.d.matrix); P.m.setColorAt(i, P.c.copy(coul(i % 2 ? P.k[0] : P.k[1])).lerp(coul('#ff3a1e'), craque * 0.8)); } P.m.instanceMatrix.needsUpdate = true; if (P.m.instanceColor) P.m.instanceColor.needsUpdate = true; }
  cadrer(s, dt, t, ref);
}
// La caméra : la télé voit tout le lieu, le téléphone suit son coureur de près
function cadrer(s, dt, t, ref) {
  const c = s.camera, tr = MONDE.trem * MONDE.trem, sx = tr * Math.sin(t * 47) * 0.16, sy = tr * Math.sin(t * 39 + 1) * 0.12, ch = performance.now() - choc < 300 ? Math.sin(t * 60) * 0.08 : 0; let a, b;
  if (!ref) { if (c.fov !== 30) { c.fov = 30; c.updateProjectionMatrix(); } a = [Math.sin(t * 0.17) * 1.5, 8.9 + Math.sin(t * 0.13) * 0.35, 34.4]; b = [0, 7.05, 0]; MONDE.cam = [a, b]; }
  else {
    if (c.fov !== 40) { c.fov = 40; c.updateProjectionMatrix(); } const r = (MONDE.R || []).filter((x) => x.id === ref)[0]; if (!r) return; const D = borne(4.6 / (0.364 * c.aspect), 6.4, 15), y = r.y - r.hb * 1.1;
    if (r.fete) { a = [borne(r.x - 5, -8, 8), 7.5, 30]; b = [borne(r.x - 5, -5, 5), 6.6, 0]; } else if (r.q.ech) { a = [r.x - r.q.dir * 2.6, y + 1.6, D + 0.6]; b = [r.x - r.q.dir * 1.6, y + 1.7, 0]; } else { a = [r.x + r.q.dir * 0.4, y + 2.1, D + 1]; b = [r.x + r.q.dir * 2.3, y + 1.55, 0]; }
    if (MONDE.cam && MONDE.camRef === ref) { const k = 1 - Math.exp(-dt * 6); a = a.map((v, i) => mel(MONDE.cam[0][i], v, k)); b = b.map((v, i) => mel(MONDE.cam[1][i], v, k)); } MONDE.camRef = ref; MONDE.cam = [a, b];
  }
  c.position.set(a[0] + sx + ch, a[1] + sy, a[2]); c.lookAt(b[0] + sx * 0.6, b[1] + sy * 0.6, b[2]); c.updateMatrixWorld();
}
// Un point du monde sur la toile posée devant : [x, y, taille d'une unité]
const PRV = { a: null, b: null };
function ecranDe(x, y, z, W, H) { if (!PRV.a) { PRV.a = new T.Vector3(); PRV.b = new T.Vector3(); } const c = MONDE.s.camera, a = PRV.a.set(x, y, z), d = PRV.b.copy(a).applyMatrix4(c.matrixWorldInverse).z; a.project(c); return [(a.x + 1) * W / 2, (1 - a.y) * H / 2, H / 2 / Math.tan(c.fov * Math.PI / 360) / Math.max(0.5, -d)]; }

const G = '#7dffa0', OR = '#ff8a1e', VIF = '#3bff6e', ROUGE = '#ff3b2e', NOIR = '#021208', PALE = '#c8ffd6';
let voixLoc = 0, cote = '', pulse = 0, frap = -1e9, choc = 0, secoue = 0, sigT = '', turLoc = -1e9, tenu = false;
// La voix du joueur : cris de l'échauffement, puis le milieu entre son grave et son aigu. Le ton se lit en demi-tons autour de ce milieu.
const BLEU = '#3f8cff', ROSE = '#ff4fa8', CRIS = { g: [], a: [], tout: [] };
let milieu = 0, noteLoc = 0, tonLoc = 2, colonne = 0;
const med = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];
function regler() {
  const g = CRIS.g.length > 2 ? med(CRIS.g) : 0, a = CRIS.a.length > 2 ? med(CRIS.a) : 0;
  if (g && a && a / g > 1.15) milieu = Math.sqrt(g * a); else if (CRIS.tout.length > 5) milieu = med(CRIS.tout);
}
function entendre(vue, f, note) {
  voixLoc = f; if (note === undefined) { tonLoc = 2; return; } // un LAIP plus ancien ne mesure pas la note
  noteLoc = note; if (!note) { tonLoc = 0; return; }
  if (vue.phase === 'voix') { const u = 8000 - vue.reste; if (u > 1300 && u < 4300) CRIS.g.push(note); else if (u > 4800 && u < 7900) CRIS.a.push(note); }
  CRIS.tout.push(note); if (CRIS.tout.length > 60) CRIS.tout.shift(); regler();
  if (!milieu) { tonLoc = 0; return; } const k = note / milieu; tonLoc = k > 1.03 ? 1 : k < 0.97 ? -1 : tonLoc === 2 ? 0 : tonLoc;
}
const demi = () => noteLoc && milieu ? Math.max(-1, Math.min(1, Math.log(noteLoc / milieu) / Math.log(2) / 0.9)) : 0;
const NTON = { '-1': 'GRAVE', 0: 'AAAAH', 1: 'AIGU' }, FTON = { '-1': '↓', 0: '', 1: '↑' }, CTON = { '-1': BLEU, 0: '#1f9d55', 1: ROSE }, sonTon = (d) => d > 0 ? 'top' : d < 0 ? 'coup' : 'bien';
let flash = { t: -1e9, txt: '', col: G };
// Hauteur de chaque toile du téléphone, en unités, mesurée sur sa vraie place à l'écran.
const HT = { cmd: 420, moi: 700, suite: 1200 };
function mesurer(c, cle, l) { const e = c.canvas; if (e.clientWidth && e.clientHeight) HT[cle] = Math.max(240, Math.round(e.clientHeight * l / e.clientWidth)); }
const vus = {};
const fmt = (n) => n.toFixed(1).replace('.', ',');
const prochain = (l, x) => { const a = l.filter((h) => h > x + 0.01)[0]; return a === undefined ? 1e9 : a - x; };
const court = (s) => s.length > 9 ? s.slice(0, 8) + '…' : s;
// L'Œil : une amande orange et une vraie paupière. s = 1 fermé (paupière baissée, cils pendants), 2 alerte (paupière à demi levée, qui tremble),
// 3 ouvert (iris rouge), 0 veille (télé : chacun a son propre cycle, la pupille balaie, la vraie couleur est au-dessus de chaque coureur).
function oeilD(c, x, y, r, s) {
  const now = performance.now(), o = s === 3 ? 1 : s === 2 ? 0.5 + 0.15 * Math.sin(now / 60) : s === 0 ? 0.55 : 0, k = 1.1 - 2.2 * (1 - o);
  const amande = () => { c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y - r * 1.1, x + r, y); c.quadraticCurveTo(x, y + r * 1.1, x - r, y); c.closePath(); };
  c.save();
  c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(x, y, r * 1.2, r * 0.75, 0, 0, 7); c.fill();
  amande(); c.fillStyle = s === 3 ? '#3a0c04' : '#1a0d02'; c.fill();
  c.save(); amande(); c.clip();
  if (o > 0) {
    const px = x + (s === 0 ? Math.sin(now / 900) * r * 0.45 : 0);
    c.fillStyle = s === 3 ? ROUGE : OR; c.beginPath(); c.arc(px, y, r * 0.4, 0, 7); c.fill();
    c.fillStyle = NOIR; c.beginPath(); c.arc(px, y, r * 0.17, 0, 7); c.fill();
    if (s === 3) { c.fillStyle = '#fff'; c.beginPath(); c.arc(px - r * 0.12, y - r * 0.12, r * 0.08, 0, 7); c.fill(); }
  }
  // Paupière : son bord passe de la courbe du haut (ouvert) à celle du bas (fermé).
  c.fillStyle = '#4a2a06'; c.beginPath(); c.moveTo(x - r - 4, y - r); c.lineTo(x + r + 4, y - r); c.lineTo(x + r, y); c.quadraticCurveTo(x, y - r * k, x - r, y); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = OR; c.lineWidth = Math.max(2, r * 0.09); c.lineCap = 'round'; amande(); c.stroke();
  if (o < 1) { c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y - r * k, x + r, y); c.stroke(); }
  if (o < 0.3) for (let i = 1; i < 6; i++) { const u = i / 6, bx = x + r * (2 * u - 1), by = y - 2 * u * (1 - u) * r * k; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + (u - 0.5) * r * 0.6, by + r * 0.38); c.stroke(); }
  c.restore();
}
// Barrière qu'on vient de franchir et qu'on peut encore rallumer (de 1 à 8 m après elle, pas déjà en surtension, pas déjà rallumée par moi).
function rallume(vue, kit, m) {
  const p = vue.p, x = m[0], ih = p.h.findIndex((q) => q > x + 0.01), ia = ih < 0 ? p.h.length - 1 : ih - 1, hs = vue.hs || [], hz = vue.hz || [];
  return ia >= 0 && x > p.h[ia] && x <= p.h[ia] + 8 && !(hs[ia] > 0) && !(vue.hp || [])[ia] && !vue.aide && hz[ia] !== kit.moi;
}
function ordre(vue, kit) {
  const k = (id) => { const m = vue.v[id]; return m[7] ? m[7] : 1e9 - m[0] * 1000; };
  return kit.joueurs.map((j) => j.id).filter((id) => vue.v[id]).sort((a, b) => k(a) - k(b));
}
function cri(vue, id) {
  const m = vue.v[id]; if (!m) return 'AAAAH'; if (m[7]) return 'OUAIS !'; if (m[35]) return 'STOP'; if (m[1] === 2) return 'HAAA… HAAA…'; if (m[2] >= 2) return 'chuuut…'; if (m[25] > 0) return 'HAAAAA !'; if (m[4] > 0) return 'BRRRR';
  const z = zone(vue.p, m[0]); if (z === 'c') return m[38] === 3 ? 'BOOST !!!' : 'HISSE !!!'; if (z === 'e') return 'HISSE !'; if (z === 'f') return 'psssst…';
  const dh = prochain(vue.p.h, m[0]), d = vue.ton[0]; return dh <= 12 && !m[15] ? 'HOP !' : d < 0 ? 'OOOOH' : d > 0 ? 'IIIIH' : 'AAAAH';
}
// ---------- Ce qui se lit par-dessus la 3D ----------
const TRAIT = () => LIEUX[MONDE.vue.lieu].pal.trait;
function ecrit(c, t, x, y, fs, col, al) { c.font = '900 ' + fs + 'px monospace'; c.textAlign = al || 'center'; c.lineJoin = 'round'; c.lineWidth = Math.max(5, fs * 0.2); c.strokeStyle = NOIR; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
// Secousse : [ms avant le choc, 1 = c'est le moment de sauter], ou rien
function secousse(vue) { if (!vue.se || vue.phase !== 'course') return null; const u = Math.max(0, vue.se[0] - (performance.now() - MONDE.recu)); return [u, u < 480 ? 1 : 0]; }
function dessus(c, kit, vue, ref, W, H) {
  const O = MONDE.o, R = MONDE.R, k = vue.manche; if (!O || !R || !MONDE.s || O.no !== vue.lieu) return; const p = vue.p, hc = vue.hc || [], hs = vue.hs || [], rf = ref ? vue.v[ref] : null, E = (x, y, z) => ecranDe(x, y, z, W, H), boites = [], dans = (q) => q[0] > -80 && q[0] < W + 80;
  O.h.forEach((q, i) => {
    const b = E(q.bx, q.by, 1), t = b[2]; if (dans(b)) { c.font = '900 ' + Math.round(t * 0.46) + 'px monospace'; c.textAlign = 'center'; c.fillStyle = NOIR; c.fillText(q.arme ? '☠' : q.off ? 'OFF' : q.surt ? '☠' : '⚡', b[0], b[1] + t * 0.17); boites.push({ x0: b[0] - t * 0.8, x1: b[0] + t * 0.8, y0: b[1] - t * 0.4, y1: b[1] + t * 0.4 }); }
    const f = hs[i] > 0 ? hs[i] / 2000 : hc[i] > 0 ? hc[i] / 2500 : 0; if (f > 0) { const a = E(q.x, q.y + 1.5, 1.8); if (dans(a)) { c.lineCap = 'butt'; [[NOIR, 0.3], [hs[i] > 0 ? ROUGE : VIF, 0.18]].forEach((z) => { c.strokeStyle = z[0]; c.lineWidth = t * z[1]; c.beginPath(); c.arc(a[0], a[1], t * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, f)); c.stroke(); }); } }
  });
  O.b.forEach((q) => { const b = E(q.x, q.y, 0.4); boites.push({ x0: b[0] - b[2] * 0.5, x1: b[0] + b[2] * 0.5, y0: b[1] - b[2] * 0.6, y1: b[1] + b[2] * 0.6 }); });
  if (O.pl) { const b = E(O.pl.x + O.pl.n * O.pl.l / 2, O.pl.y + 3.02, -1), t = b[2]; if (dans(b)) { ecrit(c, 'PONT : voix basse', b[0], b[1], Math.round(t * 0.5), '#ffe27a'); boites.push({ x0: b[0] - t * 2.6, x1: b[0] + t * 2.6, y0: b[1] - t * 0.5, y1: b[1] + t * 0.15 }); } }
  if (!rf) boites.push({ x0: 600, x1: 1260, y0: 806, y1: 900 }, { x0: 0, x1: 500, y0: 836, y1: 900 }); // le ton demandé et le nom du lieu
  // Les coureurs : leurs effets, leur Œil, leur nom
  const L = R.map((r) => { const a = E(r.x, r.y, r.z), t = a[2] * 1.95; return { id: r.id, m: r.m, dir: r.q.dir, rang: r.rg + 1, fete: r.fete, X: a[0], Y: a[1], sz: t }; }).sort((a, b) => a.X - b.X);
  L.forEach((r) => {
    const m = r.m, id = r.id, ex = borne(r.X, 70, W - 70), ey = r.Y - r.sz * 0.6, sz = r.sz; if (r.X < -60 || r.X > W + 60) return;
    if (rf && id === ref && m[15] && !m[1] && !m[7]) { c.strokeStyle = VIF; c.lineWidth = sz * 0.07; c.beginPath(); c.arc(r.X, r.Y - sz * 0.5, sz * 0.64 + Math.sin(performance.now() / 120) * 3, 0, 7); c.stroke(); }
    if (m[2]) { const lx = r.X - r.dir * sz * 0.66, ly = r.Y - sz * 0.9, rr = sz * 0.29; c.fillStyle = ['', VIF, '#ffb020', ROUGE][m[2]]; c.beginPath(); c.arc(lx, ly, rr, 0, 7); c.fill(); c.strokeStyle = NOIR; c.lineWidth = 3; c.stroke(); oeilD(c, lx, ly, rr * 0.8, m[2]); }
    const ec = (cle, n, col, txt, q, dy) => { if (n) kit.eclat(cle + id + '-' + k + '-' + n, ex, ey - (dy || 0), { couleur: col, texte: txt, n: q }); };
    ec('zz', m[5], OR, m[23] ? 'PIÉGÉ PAR ' + court(kit.nom(m[23])) : 'BZZT', 16); ec('za', m[9], VIF, 'ZAAP', 16); ec('bo', m[6], ROUGE, 'GRILLÉ', 34); ec('re', m[8], ROUGE, 'RECUL', 8); ec('cl', m[16], VIF, 'CLAC', 8, 40); ec('es', m[18], G, 'PFFF', 6); ec('pi', m[20], VIF, m[19] === 2 ? '📣' : '🔋', 10, 40); ec('su', m[21], ROUGE, 'RALLUMÉ', 14, 40);
    ec('cf', m[26], OR, 'CRAC', 20); ec('bs', m[39], VIF, 'BOOST', 18, 40); ec('sc', m[28], ROUGE, 'BOUM', 12); ec('sg', m[29], VIF, 'HOP', 8, 30); ec('me', m[34], '#ffd23a', 'HAAAAA', 18, 30); ec('so', m[31], '#ffd23a', 'SOUFFLÉ', 14); if (m[7]) ec('ar', 1, VIF, '🏁', 30);
  });
  // Télé : le nom au-dessus de la tête, plus haut, sous les pieds ou sur le côté, jamais sur un bouton ni une autre étiquette.
  // Téléphone : « Toi », ou celui qu'on suit, toujours ; les autres s'ils ont la place.
  const poids = (r) => r.id === kit.moi ? 2 : r.id === ref ? 1 : 0, touche = (q, b) => q.x0 < b.x1 && b.x0 < q.x1 && q.y0 < b.y1 && b.y0 < q.y1;
  const tetes = L.filter((r) => !r.fete).map((r) => ({ id: r.id, x0: r.X - r.sz * 0.36, x1: r.X + r.sz * 0.36, y0: r.Y - r.sz * 1.1, y1: r.Y - 4 }));
  L.filter((r) => r.X > -40 && r.X < W + 40).sort((a, b) => poids(b) - poids(a) || a.X - b.X).forEach((r) => {
    const moi = r.id === kit.moi, jj = kit.joueur(r.id), col = moi ? '#fff' : jj ? jj.couleur : PALE;
    if (r.fete) { ecrit(c, r.rang + '', r.X, r.Y - r.sz * 1.12, Math.round(r.sz * 0.42), r.rang === 1 ? '#ffd23f' : '#fff'); return; }
    const cle1 = poids(r) > 0, txt = moi ? 'Toi' : court(kit.nom(r.id)), fs = rf ? (moi ? 40 : 32) : 31; c.font = '900 ' + fs + 'px monospace';
    const w = c.measureText(txt).width + 10, h0 = r.Y - r.sz * 1.14 - 4, rows = rf ? [h0] : [h0, h0 - fs - 2, r.Y + fs + 2]; let best = null; const pas = rf ? 1 : 15;
    for (let tour = 0; tour < 2 && !best; tour++) for (let s = 0; s < pas && !best; s++) {
      const dx = s ? (s % 2 ? -1 : 1) * Math.ceil(s / 2) * 34 : 0;
      for (let ro = 0; ro < rows.length && !best; ro++) { const lx = borne(r.X + dx, w / 2 + 4, W - 4 - w / 2), ly = rows[ro], b = { x0: lx - w / 2, x1: lx + w / 2, y0: ly - fs * 0.8, y1: ly + 6 }; if (!boites.some((q) => touche(q, b)) && (tour || !tetes.some((q) => q.id !== r.id && touche(q, b)))) best = b; }
      if (rf && !cle1) break;
    }
    if (!best && !cle1) return; // personne ne lit deux noms l'un sur l'autre : la couleur et l'emoji suffisent
    if (!best) best = { x0: r.X - w / 2, x1: r.X + w / 2, y0: h0 - fs * 0.8, y1: h0 + 6 };
    if (rf && !cle1 && tetes.some((q) => q.id !== r.id && touche(q, best))) return;
    boites.push(best); const lx = (best.x0 + best.x1) / 2, ly = best.y1 - 6, haut = ly < r.Y;
    if (Math.abs(lx - r.X) > w * 0.4) { c.lineCap = 'round'; [[NOIR, 6], [col, 3]].forEach((q) => { c.strokeStyle = q[0]; c.lineWidth = q[1]; c.beginPath(); c.moveTo(lx, haut ? ly + 7 : ly - fs * 0.8); c.lineTo(r.X, haut ? r.Y - r.sz : r.Y); c.stroke(); }); c.lineCap = 'butt'; }
    ecrit(c, txt, lx, ly, fs, col);
  });
  // La secousse : le même compte à rebours pour toute la table
  const se = secousse(vue); if (se) {
    const y = rf ? 120 : 212, now = performance.now(), l = rf ? 560 : 620; c.fillStyle = se[1] ? (Math.floor(now / 70) % 2 ? '#ffffff' : '#ffd23a') : 'rgba(60,8,20,.88)'; c.fillRect(W / 2 - l / 2, y - 58, l, 84); c.fillStyle = se[1] ? NOIR : '#ffd23a'; c.fillRect(W / 2 - l / 2, y + 16, l * Math.min(1, se[0] / 2000), 10);
    c.font = '900 56px monospace'; c.textAlign = 'center'; c.fillStyle = se[1] ? '#c01020' : '#ffffff'; c.fillText(se[1] ? rf && (zone(p, rf[0]) === 'e' || zone(p, rf[0]) === 'c') ? 'ACCROCHÉ !' : 'SAUTEZ !!!' : 'ÇA TREMBLE…', W / 2, y);
  }
  c.textAlign = 'left';
}
function voileTele(c, kit, vue, ids, tete) {
  const now = performance.now(), k = vue.manche; c.clearRect(0, 0, 1600, 900); c.save(); if (now - secoue < 300) c.translate(Math.sin(now / 13) * 8, Math.cos(now / 17) * 6);
  dessus(c, kit, vue, null, 1600, 900);
  ids.forEach((id, i) => { const m = vue.v[id]; if (m[12]) { const j = kit.joueur(id); kit.eclat('hr' + id + '-' + k + '-' + m[12], 300 + ((i * 263 + m[12] * 151) % 1000), 500, { couleur: j ? j.couleur : '#fff', texte: '📣 ' + kit.nom(id), n: 12 }); } });
  kit.effets(c); c.restore();
  // Le cri de la zone de tête, qui pulse : toute la table le hurle.
  const d = vue.ton[0], bientot = vue.phase === 'course' && vue.ton[1] < 1300 && vue.ton[2] !== d, cr = (NTON[d] + ' ' + FTON[d]).trim(), sc = 1 + 0.05 * Math.sin(now / 80);
  if (vue.phase === 'course') { c.fillStyle = CTON[d]; c.globalAlpha = bientot && Math.floor(now / 130) % 2 ? 0.45 : 0.95; c.fillRect(615, 822, 370, 78); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(615, 822, 370 * Math.min(1, vue.ton[1] / 8500), 7); }
  if (bientot) { c.fillStyle = CTON[vue.ton[2]]; c.fillRect(999, 834, 250, 58); c.fillStyle = '#fff'; c.font = '900 32px monospace'; c.textAlign = 'center'; c.fillText('puis ' + NTON[vue.ton[2]] + ' ' + FTON[vue.ton[2]], 1124, 874); }
  if (vue.phase === 'course') { c.save(); c.translate(800, 884); c.scale(sc, sc); ecrit(c, cr, 0, 0, 54, '#fff'); c.restore(); }
  ecrit(c, k + '/' + vue.manches + ' · ' + vue.p.nom, 24, 880, 36, '#ffe9a0', 'left');
}
// Téléphone : la 3D suit un coureur (soi, ou celui qui court encore quand on a fini), la mini-carte en haut.
function vueMoi(c, kit, vue, H, ref, cle) { mesurer(c, cle, 900); c.clearRect(0, 0, 900, H); dessus(c, kit, vue, ref, 900, H); kit.effets(c); carte(c, kit, vue, 900); }
// Mini-carte de toute la piste : échelles, Œil, côte, barrières, piles, arrivée et tous les coureurs.
function carte(c, kit, vue, W) {
  const p = vue.p, a = 30, b = W - 44, X = (x) => a + (b - a) * Math.max(0, Math.min(p.L, x)) / p.L, y = 24;
  c.fillStyle = 'rgba(2,18,8,.88)'; c.fillRect(0, 0, W, 48);
  c.fillStyle = 'rgba(125,255,160,.35)'; c.fillRect(a, y - 3, b - a, 6);
  segs(p).forEach((s) => { if (s.e) { c.fillStyle = PALE; c.fillRect(X(s.a), y - 7, X(s.b) - X(s.a), 14); } });
  if (p.o) { c.fillStyle = 'rgba(255,138,30,.5)'; c.fillRect(X(p.o[0]), y - 10, X(p.o[1]) - X(p.o[0]), 20); }
  if (p.c) { c.fillStyle = 'rgba(200,255,214,.4)'; c.fillRect(X(p.c), y - 10, b - X(p.c), 20); }
  p.h.forEach((hx) => { c.fillStyle = OR; c.fillRect(X(hx) - 2, y - 13, 4, 26); });
  p.b.forEach((bx, i) => { c.fillStyle = p.bt[i] === 2 ? '#ffd23a' : VIF; c.fillRect(X(bx) - 4, y - 21, 8, 10); });
  if (p.q) { c.fillStyle = '#b8763c'; for (let x = X(p.q[0]); x < X(p.q[1]); x += 9) c.fillRect(x, y - 9, 6, 18); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? NOIR : PALE; c.fillRect(b + 6 + j * 8, y - 16 + i * 8, 8, 8); }
  kit.joueurs.map((j) => j.id).filter((id) => vue.v[id] && id !== kit.moi).forEach((id) => {
    const j = kit.joueur(id); c.fillStyle = j ? j.couleur : PALE; c.beginPath(); c.arc(X(vue.v[id][0]), y, 7, 0, 7); c.fill();
  });
  const m = vue.v[kit.moi];
  if (m) { const j = kit.joueur(kit.moi); c.fillStyle = j ? j.couleur : '#fff'; c.beginPath(); c.arc(X(m[0]), y, 11, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
}
// L'échauffement : les trois temps, partagés par la télé et le téléphone.
function temps(vue) { const u = 8000 - vue.reste; return u < 1200 ? 0 : u < 4500 ? -1 : 1; }
// Le vote d'avant-partie : combien de courses à la suite, et avec ou sans chrono.
const VOTES = [[0, '⏱️', 'AVEC CHRONO', '75 à 110 s par course'], [1, '🐢', 'SANS LIMITE', 'On attend tout le monde']];
const NOMBRES = [[3, 'environ 5 min'], [5, 'environ 8 min'], [8, 'environ 13 min']];
function pour(votes, l) { return Object.keys(votes || {}).filter((id) => votes[id] === l); }
function voteTele(vue, kit) {
  const h = kit.h, qui = (q) => h('div.electeurs', {}, q.map((id) => h('div', { cle: 'e' + id }, kit.pion(id)))); kit.son('top', 'vote');
  return h('div.vote', {}, kit.temps(vue.reste, vue.total), h('div.question', {}, 'Combien de courses à la suite ?'),
    h('div.camps', {}, NOMBRES.map((v) => h('div.camp.n' + v[0], { cle: 'n' + v[0] }, h('div.nombre', {}, h('b', {}, v[0]), h('span', {}, 'courses')), h('span', {}, v[1]), qui(pour(vue.vn, v[0]))))),
    h('div.question', {}, 'Et le temps ?'),
    h('div.camps', {}, VOTES.map((v) => h('div.camp.v' + v[0], { cle: 'v' + v[0] }, h('div.nombre', {}, h('span', {}, v[1]), h('b.mot', {}, v[2])), h('span', {}, v[3]), qui(pour(vue.votes, v[0]))))),
    h('div.note', {}, 'Égalité : la partie la plus courte, et sans limite.'));
}
function voteTel(vue, kit) {
  const h = kit.h, v = (vue.votes || {})[kit.moi], n = (vue.vn || {})[kit.moi], voix = (q) => q.length ? ' · ' + q.length + ' voix' : '';
  return h('div.colonne.vote.tel', {}, kit.temps(vue.reste, vue.total), h('div.question', {}, '1. Combien de courses ?'),
    h('div.trio', {}, NOMBRES.map((x) => h('div.urne.n' + x[0] + (n === x[0] ? '.moi' : ''), { cle: 'n' + x[0] }, kit.bouton(String(x[0]), { t: 'choix', n: x[0] }, { cle: 'nb' + x[0] }), h('span', {}, (n === x[0] ? '✓ ' : '') + (pour(vue.vn, x[0]).length ? pour(vue.vn, x[0]).length + ' voix' : x[1].replace('environ ', '≈ ')))))),
    h('div.question', {}, '2. Et le temps ?'),
    VOTES.map((x) => h('div.urne.v' + x[0] + (v === x[0] ? '.moi' : ''), { cle: 'u' + x[0] }, kit.bouton(x[2] + (v === x[0] ? ' ✓' : ''), { t: 'choix', l: x[0] }, { icone: x[1], cle: 'choix' + x[0] }), h('span', {}, x[3] + voix(pour(vue.votes, x[0]))))),
    h('div.note', {}, n === undefined || v === undefined ? 'Réponds aux deux questions : la majorité décide.' : 'Voté ! Tu peux encore changer d’avis.'));
}
// La pause entre deux courses : le lieu suivant, ce qui y change, et qui est prêt.
function titrePause(vue) { return vue.manche === vue.manches ? 'Dernière course, elle compte 1,5 fois' : 'Course ' + vue.manche + ' sur ' + vue.manches; }
function pauseTele(vue, kit) {
  const h = kit.h, k = vue.manche, reste = vue.attend.length; kit.son('top', 'pause' + k); if (!reste) kit.son('bien', 'prets' + k);
  return h('div.pause', { cle: 'pause' }, h('div.sur', {}, titrePause(vue)), h('div.lieu', {}, vue.p.nom), h('div.dit', {}, vue.consigne),
    h('div.appel', {}, reste ? 'Mettez-vous prêts !' : 'Tout le monde est prêt !'),
    h('div.equipe', {}, kit.joueurs.map((j) => { const ok = vue.prets.indexOf(j.id) >= 0; return h('div.' + (ok ? 'ok' : 'non'), { cle: 'q' + j.id }, kit.pion(j.id, { nom: kit.joueurs.length < 5 }), h('i', {}, ok ? '✓' : '…')); })));
}
function pauseTel(vue, kit) {
  const h = kit.h, k = vue.manche, ok = vue.prets.indexOf(kit.moi) >= 0, qui = vue.attend.filter((id) => id !== kit.moi);
  kit.vibrer(120, 'pause' + k); kit.son('top', 'pause' + k); if (ok) kit.son('bien', 'pret' + k);
  return h('div.colonne.tel.attente' + (ok ? '.ok' : ''), {}, kit.temps(vue.reste, vue.total),
    h('div.fiche', {}, h('div.sur', {}, titrePause(vue)), h('div.lieu', {}, vue.p.nom), h('div.dit', {}, vue.consigne)),
    kit.bouton(ok ? '✓ Prêt !' : 'Je suis prêt', { t: 'pret' }, { cle: 'pret', classe: 'principal feu', desactive: ok }),
    h('div.note', {}, !ok ? 'Respire, bois un coup d’eau, et reprends ta voix.' : !qui.length ? 'Tout le monde est prêt !' : 'On attend ' + (qui.length > 2 ? qui.length + ' joueurs' : qui.map((id) => kit.nom(id)).join(' et ')) + '…'));
}
// La barre du temps, ou le temps déjà couru quand il n'y a pas de limite
function horloge(vue, kit) {
  if (!vue.libre || vue.phase !== 'course') return kit.temps(vue.reste, vue.total);
  const u = vue.ecoule; return kit.h('div.sanslim' + (vue.aide ? '.aide' : ''), { cle: 'sanslim' }, (vue.aide ? 'Coup de pouce : on court plus vite ! ' : 'Sans limite · ') + Math.floor(u / 60) + ':' + String(100 + u % 60).slice(1));
}
function tele(vue, kit) {
  if (vue.phase === 'choix') return voteTele(vue, kit);
  const h = kit.h, k = vue.manche;
  if (vue.phase === 'voix') {
    const e = temps(vue); kit.son('top', 'ech' + e);
    return h('div.echauf' + (e < 0 ? '.grave' : e > 0 ? '.aigu' : ''), {}, kit.temps(vue.reste, vue.total), h('div.gros', {}, e < 0 ? 'GRAVE ↓' : e > 0 ? 'AIGU ↑' : 'TA VOIX'), h('div.dit', {}, e < 0 ? 'Tous ensemble : OOOOOOH, tout en bas !' : e > 0 ? 'Et maintenant : IIIIIIH, tout en haut !' : 'On cherche ta voix : un cri grave, puis un cri aigu'),
      h('div.choeur', {}, kit.joueurs.map((j) => { const f = vue.v[j.id] ? vue.v[j.id][10] : 0; return h('div', { cle: 'c' + j.id, style: 'transform:scale(' + (1 + f / 160).toFixed(2) + ')' }, kit.pion(j.id, { nom: kit.joueurs.length < 9 })); })));
  }
  if (vue.bilan) { kit.son('fin', 'fin' + k); return kit.bilan(vue.bilan); }
  const ids = ordre(vue, kit), tete = ids.filter((id) => !vue.v[id][7] && !vue.v[id][35])[0] || ids[0];
  let s = k + '';
  ids.forEach((id) => {
    const m = vue.v[id], K = (a, b) => a + id + '-' + k + '-' + b;
    if (m[5]) kit.cri('impact', K('i', m[5])); if (m[6]) kit.cri('explosion', K('b', m[6])); if (m[9]) kit.son('top', K('z', m[9]));
    if (m[21] || m[26]) kit.cri('craquement', K('s', m[21] + '/' + m[26])); if (m[34]) kit.cri('rugissement', K('g', m[34]));
    if (m[7]) kit.fete(K('f', 0), '🏁'); if (m[12]) kit.son('clic', K('h', m[12]));
    s += '|' + m[5] + '-' + m[6] + '-' + (m[7] ? 1 : 0);
  });
  if (s !== sigT) { if (sigT) secoue = performance.now(); sigT = s; }
  if (vue.phase === 'course') kit.son(sonTon(vue.ton[0]), 'to' + k + '-' + vue.ton[4]);
  if (vue.se) kit.cri('rugissement', 'sec' + k + '-' + vue.se[1]);
  if (vue.annonce.indexOf('Œil') >= 0) kit.cri('coeur', 'oeil' + k);
  if (vue.annonce.indexOf('pente') >= 0) kit.cri('rugissement', 'cote' + k);
  return h('div.plein', {}, kit.scene3d('sc', 1600, 900, monter3d, animer), h('div.voile', {}, kit.toile('tv', 1600, 900, (c) => voileTele(c, kit, vue, ids, tete))),
    h('div.haut', {}, horloge(vue, kit), kit.scores(vue.points, kit.joueurs.length > 5 ? {} : { unite: 'pts' })),
    vue.phase === 'pret' ? pauseTele(vue, kit) : null, vue.phase === 'depart' ? kit.depart(vue.reste) : null);
}
// Combien de coureurs sont devant moi, à portée d'un cri à fond dans le mégaphone (30 m)
function devant(vue, id) { const x = vue.v[id][0]; return Object.keys(vue.v).filter((k) => k !== id && !vue.v[k][7] && vue.v[k][0] > x && vue.v[k][0] <= x + 30).length; }
function radar(vue, kit, m) {
  const p = vue.p, x = m[0], z = zone(p, x), dh = prochain(p.h, x), ih = p.h.findIndex((q) => q > x + 0.01), hc = vue.hc || [], hq = vue.hq || [], hs = vue.hs || [], hz = vue.hz || [];
  const ib = p.b.findIndex((q) => q + 1 >= x), pileIci = !m[19] && !(m[4] > 0) && ib >= 0 && x >= p.b[ib] - 8;
  if (m[1] === 1) return [m[23] ? '⚡ ' + court(kit.nom(m[23])) + ' avait rallumé !' : m[6] && !m[5] ? 'ZZZT… étourdi' : '⚡ Barrière pas coupée !', 1]; if (m[1] === 2) return ['À BOUT DE SOUFFLE…', 1];
  if (m[1] === 3) return ['Trop fort ! Une planche a cédé', 1]; if (m[1] === 4) return ['La secousse t’a jeté par terre', 1]; if (m[1] === 5) return ['📣 ' + court(kit.nom(m[32])) + ' t’a soufflé !', 1];
  const se = z === 'c' ? null : secousse(vue); if (se) return z === 'e' ? ['Secousse : accroché, tu ne crains rien', 0] : [se[1] ? 'SAUTE MAINTENANT !' : 'Secousse : prépare ton saut', 1];
  if (m[25] > 0) return ['📣 HURLE ! Plus fort, plus loin', 1];
  if (m[2] === 3) return ['ŒIL OUVERT : SILENCE !', 1]; if (m[2] === 2) return ['ŒIL : tais-toi…', 1];
  if (ih >= 0 && (vue.hp || [])[ih] && dh <= 30 && !m[15]) return ['☠ ' + court(kit.nom(hz[ih])) + ' rallume : attends !', 1];
  if (ih >= 0 && hs[ih] > 0 && dh <= 30 && !m[15]) return ['☠ ' + (hz[ih] ? court(kit.nom(hz[ih])) + ' a rallumé' : 'RALLUMÉE') + ' : attends ' + fmt(hs[ih] / 1000) + ' s', 1];
  if (z === 'f') return [m[27] > 100 ? 'ÇA CRAQUE : moins fort !' : 'PONT : avance à voix basse', m[27] > 100 ? 1 : 0];
  if (p.q && x < p.q[0] && p.q[0] - x < 16) return ['Pont dans ' + Math.ceil(p.q[0] - x) + ' m : baisse la voix', 1];
  if (z === 'c') { const g = kit.capteurs ? 'SECOUE' : 'TAPE G / D'; return [m[13] < 25 ? 'Souffle bas : ' + g + ', puis crie' : m[38] === 3 ? '🚀 BOOST ! Continue les deux !' : m[38] === 1 ? 'Et CRIE en même temps : BOOST !' : m[38] === 2 ? 'Et ' + g + ' en même temps : BOOST !' : g + ' et CRIE : BOOST !', 0]; }
  if (m[4] > 0) return ['TURBO : reste sous la ligne rouge !', m[17] > 200 ? 1 : 0];
  if (z === 'e') return [kit.capteurs ? '📳 SECOUE ton téléphone !' : 'ÉCHELLE : GAUCHE / DROITE', 0];
  if (!pileIci && rallume(vue, kit, m)) return ['☠ SAUTE : rallume derrière toi', 0];
  if (dh <= 25) {
    if (m[15]) return ['✓ Ouverte pour toi : fonce !', 0];
    if (ih >= 0 && hc[ih] > 0) return ['✓ ' + (hq[ih] ? court(kit.nom(hq[ih])) + ' a coupé' : 'Coupée') + ' : encore ' + fmt(hc[ih] / 1000) + ' s', 0];
    return dh <= 12 ? (dh < 3 ? ['⚡ Trop tard : tais-toi, ou BZZT !', 1] : ['⚡ SAUTE : frappe le bouton !', 1]) : ['⚡ Barrière dans ' + Math.round(dh) + ' m', 0];
  }
  if (m[19] === 2) { const n = devant(vue, kit.moi); return [n ? '📣 ' + n + ' à portée : souffle !' : '📣 Mégaphone prêt : personne à portée', 0]; }
  if (m[19]) return ['🔋 Turbo prêt : choisis ton moment', 0];
  if (pileIci) return [(p.bt[ib] === 2 ? '📣 Mégaphone' : '🔋 Pile') + ' au plafond : saute !', 0];
  if (m[13] < 25) return ['Souffle bas : respire !', 0];
  return ['CRIE : plus fort = plus vite', 0];
}
// Commandes : à gauche la jauge CRIE au doigt (secours progressif : plus le doigt est haut, plus on crie fort), puis TURBO et SAUTE ;
// sur l'échelle, GAUCHE et DROITE prennent toute la largeur.
function commandes(vue, kit, m, Hc, r) {
  const p = vue.p, x = m[0], z = zone(p, x), ech = z === 'e' || z === 'c', pente = z === 'c', rouge = m[2] === 3, sk = m[1], tur = m[4] > 0, res = !!m[19] && !tur && !ech;
  const dh = prochain(p.h, x), ih = p.h.findIndex((q) => q > x + 0.01), hc = vue.hc || [], coupe = !m[15] && !(hc[ih] > 0) && dh >= 3 && dh <= 12;
  const ib = p.b.findIndex((q) => q + 1 >= x), pile = !tur && !m[19] && ib >= 0 && x >= p.b[ib] - 8, ral = !coupe && !pile && rallume(vue, kit, m);
  const T = 172, bh = Hc - T - 6, SW = z === 'e' || kit.micOuvert ? 0 : 250, TW = 160, pont = z === 'f', dem = pont || m[25] > 0 ? 0 : vue.ton[0], se = secousse(vue);
  // Hauteur du doigt → voix, par pas de 0,05 : bas = murmure (0), haut = cri à fond (1). Doser sous 0,8 en turbo demande de la précision.
  const niveau = (ty) => Math.round(Math.max(0, Math.min(1, 1 - (ty - T - 8) / (bh - 16))) * 20) / 20;
  return kit.toile('cmd', 600, Hc, (c) => {
    const now = performance.now(), pu = Math.max(0, 1 - (now - pulse) / 150), hit = now - choc < 400;
    mesurer(c, 'cmd', 600); c.clearRect(0, 0, 600, Hc); c.save();
    if (now - choc < 300) c.translate(Math.sin(now / 11) * 7, Math.cos(now / 15) * 4);
    // Radar : le prochain danger, en clair, et mon Œil à droite quand j'y suis.
    c.fillStyle = r[1] ? (Math.floor(now / 200) % 2 ? '#c0281c' : '#8a1a12') : 'rgba(125,255,160,.12)'; c.fillRect(0, 0, 600, 46);
    const rw = m[2] ? 520 : 580, rx = m[2] ? 270 : 300;
    c.fillStyle = r[1] ? '#fff' : PALE; c.font = 'bold ' + Math.min(28, Math.floor(rw / (r[0].length * 0.6))) + 'px monospace'; c.textAlign = 'center'; c.fillText(r[0], rx, 32);
    if (m[2]) oeilD(c, 566, 23, 24, m[2]);
    // Jauges : la voix (locale, immédiate), la chauffe du turbo et le souffle.
    const jauge = (y, lab, v, col, marques) => {
      c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(150, y, 440, 26); c.fillStyle = col; c.fillRect(150, y, 440 * Math.max(0, Math.min(1, v)), 26);
      c.fillStyle = G; c.font = 'bold 24px monospace'; c.textAlign = 'left'; c.fillText(lab, 8, y + 22);
      if (marques) marques.forEach((q) => { c.fillStyle = q[1]; c.fillRect(150 + 440 * q[0] - 2, y - 4, 5, 34); });
    };
    jauge(54, 'VOIX', voixLoc, ech && !pente ? '#2f5a3e' : voixLoc < 0.25 ? '#3a5a44' : (tur && voixLoc > 0.8) || (pont && voixLoc > 0.55) ? ROUGE : VIF, pont ? [[0.25, '#fff'], [0.6, ROUGE]] : tur ? [[0.25, '#fff'], [0.8, ROUGE]] : [[0.25, '#fff']]);
    if (tur) { c.fillStyle = ROUGE; c.fillRect(150, 81, 440 * Math.min(1, m[17] / 600), 5); } if (pont) { c.fillStyle = ROUGE; c.fillRect(150, 81, 440 * Math.min(1, m[27] / 500), 5); }
    jauge(90, 'SOUFFLE', m[13] / 100, m[13] < 25 ? OR : G, null);
    // Le ton : ce qu'on me demande, et où est ma voix. La flèche blanche doit être dans la moitié allumée.
    if (!ech || pente) {
      const y = 126, juste = !dem || tonLoc === dem || tonLoc === 2; [[-1, 0], [1, 300]].forEach((q) => { const on = dem === q[0]; c.globalAlpha = on ? 1 : dem ? 0.22 : 0.5; c.fillStyle = CTON[q[0]]; c.fillRect(q[1] + 4, y, 292, 40); c.globalAlpha = on || !dem ? 1 : 0.4; c.fillStyle = '#fff'; c.font = '900 28px monospace'; c.textAlign = 'center'; c.fillText(NTON[q[0]] + ' ' + FTON[q[0]], q[1] + 150, y + 30); c.globalAlpha = 1; });
      if (!dem && !pont && !(m[25] > 0)) { c.fillStyle = CTON[0]; c.fillRect(4, y, 592, 40); c.fillStyle = '#fff'; c.font = '900 28px monospace'; c.textAlign = 'center'; c.fillText('AAAAH : tout cri compte', 300, y + 30); }
      if (voixLoc >= 0.2 && tonLoc !== 2 && (dem || pont || m[25] > 0)) { const cx = 300 + (kit.micOuvert ? demi() : tonLoc * 0.5) * 285; c.fillStyle = juste ? '#fff' : ROUGE; c.strokeStyle = NOIR; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, y + 22); c.lineTo(cx - 20, y + 48); c.lineTo(cx + 20, y + 48); c.closePath(); c.fill(); c.stroke(); }
    }
    if (SW) {
      const v = tenu ? voixLoc : 0, y1 = T + 8, hh = bh - 16;
      // Sans micro : deux colonnes, la grave et l'aiguë. Le doigt choisit la colonne, sa hauteur donne la force.
      [-1, 1].forEach((g, i) => {
        const w = SW / 2 - 8, bx = 4 + i * SW / 2, on = dem === g || !dem, u = tenu && colonne === g ? v : 0;
        c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(bx, T, w, bh); c.globalAlpha = on ? 0.4 : 0.12; c.fillStyle = CTON[g]; c.fillRect(bx, T, w, bh); c.globalAlpha = 1;
        c.fillStyle = (tur && u > 0.8) || (pont && u > 0.55) || (rouge && u >= 0.35) ? ROUGE : u < 0.25 ? '#3a5a44' : CTON[g]; c.fillRect(bx + 5, y1 + hh * (1 - u), w - 10, hh * u);
        const mq = (f, col) => { c.fillStyle = col; c.fillRect(bx, y1 + hh * (1 - f) - 2, w, 5); };
        mq(0.25, '#fff'); if (tur) mq(0.8, ROUGE); if (pont) mq(0.6, ROUGE); if (rouge) mq(0.35, OR);
        c.strokeStyle = on && dem ? '#fff' : G; c.lineWidth = on && dem ? 7 : 3; c.strokeRect(bx, T, w, bh);
        c.font = '900 27px monospace'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = NOIR; [NTON[g], FTON[g]].forEach((x, q) => { const yy = q ? T + bh - 18 : T + 38; c.strokeText(x, bx + w / 2, yy); c.fillStyle = '#fff'; c.fillText(x, bx + w / 2, yy); });
      });
    }
    const btn = (bx, w, col, txt, on) => {
      c.fillStyle = col; c.fillRect(bx + 6, T, w - 12, bh); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(bx + 6, T, w - 12, 12);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(bx + 6, T + bh - 12, w - 12, 12);
      if (on) { c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(bx + 12, T + 6, w - 24, bh - 12); }
      if (txt.indexOf('|') > 0) { const q = txt.split('|'); c.fillStyle = NOIR; c.textAlign = 'center'; c.font = '900 ' + Math.floor(Math.min(64, bh * 0.42)) + 'px monospace'; c.fillText(q[0], bx + w / 2, T + bh * 0.5); c.font = '900 ' + Math.min(30, Math.floor((w - 40) / q[1].length / 0.6)) + 'px monospace'; c.fillText(q[1], bx + w / 2, T + bh * 0.8); return; }
      let fs = Math.floor(Math.min(70, bh * 0.4)); c.font = '900 ' + fs + 'px monospace'; fs = Math.floor(fs * Math.min(1, (w - 50) / c.measureText(txt).width));
      c.fillStyle = NOIR; c.font = '900 ' + fs + 'px monospace'; c.textAlign = 'center'; c.fillText(txt, bx + w / 2, T + bh / 2 + fs * 0.35);
    };
    if (sk) btn(SW, 600 - SW, '#3a3a3a', { 2: 'PFFF…', 3: 'AÏE…', 4: 'BOUM…', 5: 'OUILLE…' }[sk] || 'ZZZT…', false);
    else if (ech && kit.capteurs) {
      // Qui a des capteurs secoue : un grand panneau, et deux touches discrètes en secours.
      const bas = Math.min(64, bh * 0.3), mi = T + (bh - bas) / 2;
      c.fillStyle = hit ? '#8a1a12' : kit.couleur('accent2'); c.fillRect(SW + 6, T, 588 - SW, bh - bas - 6); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(SW + 12, T + 6, 576 - SW, bh - bas - 18);
      c.save(); c.translate(SW / 2 + 300 + Math.sin(now / 28) * 14, mi); c.rotate(Math.sin(now / 35) * 0.1); c.fillStyle = NOIR; c.font = '900 ' + Math.floor(Math.min(78, (bh - bas) * 0.5, (560 - SW) / (pente && !SW ? 10.5 : 6.6))) + 'px monospace'; c.textAlign = 'center'; c.fillText(pente && !SW ? '📳 SECOUE + CRIE !' : '📳 SECOUE !', 0, 22); c.restore();
      ['G', 'D'].forEach((x, q) => { c.globalAlpha = 0.6; c.fillStyle = '#3a3a3a'; const lw = (600 - SW) / 2, lx = SW + q * lw; c.fillRect(lx + 6, T + bh - bas, lw - 9, bas); c.globalAlpha = 1; c.fillStyle = '#bbb'; c.font = '700 ' + (SW ? 22 : 26) + 'px monospace'; c.textAlign = 'center'; c.fillText(q ? 'ou DROITE' : 'ou GAUCHE', lx + lw / 2, T + bh - bas / 2 + 9); });
    } else if (ech) { const lw = (600 - SW) / 2; btn(SW, lw, hit ? '#8a1a12' : kit.couleur('accent2'), 'GAUCHE', cote !== 'g'); btn(SW + lw, lw, hit ? '#c0281c' : kit.couleur('accent'), 'DROITE', cote !== 'd'); }
    else if (rouge) btn(SW, 600 - SW, '#c0281c', 'CHUT !', false);
    else {
      const x0 = SW + (res ? TW : 0), w = 600 - x0, s = 1 + pu * 0.05 + (coupe || pile || ral ? 0.03 * Math.sin(now / 90) : 0), cx = x0 + w / 2, cy = T + bh / 2;
      if (res) btn(SW, TW, now - turLoc < 300 ? '#ffffff' : m[19] === 2 ? '#ffd23a' : VIF, m[19] === 2 ? '📣|SOUFFLE' : '🔋|TURBO', Math.floor(now / 400) % 2 === 0);
      c.save(); c.translate(cx, cy); c.scale(s, s); c.translate(-cx, -cy);
      btn(x0, w, now - frap < 300 ? '#a8ffc0' : hit ? '#c0281c' : se ? (se[1] ? (Math.floor(now / 70) % 2 ? '#ffffff' : '#ffd23a') : '#ff9a4a') : coupe ? OR : pile ? VIF : ral ? '#a02018' : '#2d6b44',
        se ? (se[1] ? 'SAUTE !!!' : 'ATTENDS…') : coupe ? '⚡ COUPE !' : pile ? (p.bt[ib] === 2 ? '📣' : '🔋') + ' ATTRAPE' : ral ? '☠ RALLUME' : '✋ SAUTE', coupe || pile || ral || (se && se[1]));
      c.restore();
    }
    // Grand effet à chaque moment fort : il double la vibration (un iPhone ne vibre pas).
    const fa = (now - flash.t) / 700;
    if (fa >= 0 && fa < 1) {
      c.globalAlpha = 0.35 * (1 - fa); c.fillStyle = flash.col; c.fillRect(0, 0, 600, Hc); c.globalAlpha = 1 - fa * 0.6;
      c.font = '900 ' + Math.floor(Math.min(100, 900 / flash.txt.length) * (0.8 + 0.35 * fa)) + 'px monospace'; c.textAlign = 'center';
      c.lineWidth = 8; c.strokeStyle = NOIR; c.strokeText(flash.txt, 300, T + bh / 2 + 20); c.fillStyle = '#fff'; c.fillText(flash.txt, 300, T + bh / 2 + 20); c.globalAlpha = 1;
    }
    c.restore(); c.textAlign = 'left';
  }, (tx, ty, e) => {
    if (vue.phase !== 'course') return null;
    const now = performance.now();
    // Jauge CRIE tenue : on suit le doigt, et on se tait en le levant (ou en arrivant sur l'échelle).
    if (tenu && (e === 'fin' || e === 'bouge') && (z === 'e' || tx < SW + 60)) {
      if (e === 'fin' || z === 'e') { tenu = false; voixLoc = 0; return { t: 'voix', f: 0, g: 0 }; }
      const f = niveau(ty), g = tx < SW / 2 ? -1 : 1; if (f === voixLoc && g === colonne) return null; voixLoc = f; colonne = tonLoc = g; return { t: 'voix', f, g };
    }
    if (e !== 'debut') return null;
    if (SW && tx < SW && ty >= T) { tenu = true; voixLoc = niveau(ty); colonne = tonLoc = tx < SW / 2 ? -1 : 1; return { t: 'voix', f: voixLoc, g: colonne }; }
    // Étourdi ou Œil ouvert : rien d'autre à envoyer, le serveur ignorerait tout.
    if (sk || rouge) return null;
    if (ech) { const s = tx < SW + (600 - SW) / 2 ? 'g' : 'd'; if (s === cote) return null; cote = s; pulse = now; return { t: 'alt', n: 1 }; }
    if (res && tx < SW + TW) { if (now - turLoc < 600) return null; turLoc = now; return { t: 'turbo' }; }
    if (now - frap < 400) return null; frap = now; pulse = now; return { t: 'frappe' };
  });
}
// Moments forts vus par le serveur : [champ, texte, couleur, choc fort].
const EV = [[5, 'BZZT !', OR, 1], [6, 'GRILLÉ !', ROUGE, 1], [8, 'RECUL !', ROUGE, 1], [18, 'PFFF…', G, 1], [16, 'CLAC !', VIF, 0], [9, 'ZAAP !', VIF, 0], [20, '🔋 GARDÉE', VIF, 0], [21, 'RALLUMÉ !', ROUGE, 0], [22, '☠ PIÉGÉ !', VIF, 0], [26, 'CRAC !', OR, 1], [39, '🚀 BOOST !', VIF, 0], [28, 'BOUM !', ROUGE, 1], [29, 'BIEN SAUTÉ !', VIF, 0], [30, '📣 HURLE !', '#ffd23a', 0], [31, '📣 SOUFFLÉ !', OR, 1]];
function evenements(m, k) {
  const now = performance.now();
  EV.forEach((e) => { const cl = k + '-' + e[0], a = vus[cl]; if (a !== undefined && m[e[0]] > a) { flash = { t: now, txt: e[0] === 20 && m[19] === 2 ? '📣 GARDÉ' : e[1], col: e[2] }; if (e[3]) choc = now; } vus[cl] = m[e[0]]; });
}
function telephone(vue, kit) {
  const h = kit.h, m = vue.v[kit.moi], k = vue.manche, K = (a, b) => a + k + '-' + b;
  if (vue.phase !== 'course') tenu = false;
  if (vue.phase === 'course' && vue.ton[4]) { kit.son(sonTon(vue.ton[0]), 'to' + k + '-' + vue.ton[4]); kit.vibrer(60, 'to' + k + '-' + vue.ton[4]); }
  if (m) {
    if (m[5]) { kit.cri('impact', K('i', m[5])); kit.vibrer(250, K('vi', m[5])); }
    if (m[6]) { kit.cri('explosion', K('b', m[6])); kit.vibrer(400, K('vb', m[6])); }
    if (m[8]) { kit.son('mal', K('r', m[8])); kit.vibrer(150, K('vr', m[8])); }
    if (m[9]) { kit.son('top', K('z', m[9])); kit.vibrer(40, K('vz', m[9])); }
    if (m[16]) { kit.son('clic', K('c', m[16])); kit.vibrer(40, K('vc', m[16])); }
    if (m[18]) { kit.cri('rale', K('e', m[18])); kit.vibrer(100, K('ve', m[18])); }
    if (m[20]) { kit.son('bien', K('p', m[20])); kit.vibrer(40, K('vp', m[20])); }
    if (m[21]) { kit.son('coup', K('s', m[21])); kit.vibrer(60, K('vs', m[21])); }
    if (m[22]) kit.cri('ricanement', K('k', m[22]));
    if (m[26]) { kit.cri('craquement', K('cf', m[26])); kit.vibrer(250, K('vcf', m[26])); }
    if (m[28]) { kit.cri('impact', K('sc', m[28])); kit.vibrer(250, K('vsc', m[28])); }
    if (m[29]) { kit.son('bien', K('sg', m[29])); kit.vibrer(40, K('vsg', m[29])); }
    if (m[31]) { kit.cri('rugissement', K('so', m[31])); kit.vibrer(250, K('vso', m[31])); }
    if (m[27] > 100) kit.vibrer(50, K('vcr', m[26] + '/' + Math.floor(m[27] / 100)));
    if (vue.se) { kit.cri('rugissement', K('se', vue.se[1])); kit.vibrer(120, K('vse', vue.se[1])); const u = secousse(vue); if (u && u[1]) { kit.son('top', K('sj', vue.se[1])); kit.vibrer(200, K('vsj', vue.se[1])); } }
    if (m[39]) { kit.cri('rugissement', K('bs', m[39])); kit.vibrer(120, K('vbs', m[39])); }
    if (m[2] === 2) kit.son('tic', K('a', m[11]));
    if (m[2] === 3) { kit.cri('coeur', K('o', m[11])); kit.vibrer(60, K('vo', m[11])); }
    if (m[7]) kit.fete('f' + k, '🏁');
    evenements(m, k);
  }
  if (vue.bilan) { kit.son('fin', 'fin' + k); return kit.bilan(vue.bilan); }
  if (vue.phase === 'choix') return voteTel(vue, kit);
  if (vue.phase === 'pret') return pauseTel(vue, kit);
  if (vue.phase === 'voix') {
    const e = temps(vue);
    return h('div.echauf' + (e < 0 ? '.grave' : e > 0 ? '.aigu' : ''), {}, kit.temps(vue.reste, vue.total), h('div.gros', {}, e < 0 ? 'GRAVE ↓' : e > 0 ? 'AIGU ↑' : 'TA VOIX'), h('div.dit', {}, !kit.micOuvert ? 'Pas de micro : tu choisiras le ton au doigt' : e < 0 ? 'Crie OOOOOH, tout en bas !' : e > 0 ? 'Crie IIIIIIH, tout en haut !' : 'Un cri grave, puis un cri aigu'),
      h('div.voix.grande', {}, kit.micro('voix', (f, note) => { entendre(vue, f, note); return { t: 'voix', f: Math.round(f * 100) / 100, g: kit.micOuvert ? tonLoc : 0 }; }, { texte: e < 0 ? 'OOOOOH' : e > 0 ? 'IIIIIIH' : 'Prêt ?', secours: 'Sans micro : repose-toi' })));
  }
  if (!m) return h('div.colonne.centre', {}, h('div.geant', {}, 'Course en cours…'));
  const ids = ordre(vue, kit), pl = ids.indexOf(kit.moi) + 1, n = ids.length, p = vue.p, x = m[0], z = zone(p, x), ech = z === 'e' || z === 'c', rouge = m[2] === 3;
  const mic = kit.micOuvert;
  if (m[7] || m[35]) {
    const enC = ids.filter((id) => !vue.v[id][7] && !vue.v[id][35]), suivi = enC[0] || kit.moi;
    MONDE.suivi = suivi;
    return h('div.colonne.tel', {}, horloge(vue, kit),
      h('div.ligne.tete', {}, h('div.colonne', {}, h('b', {}, enC.length ? 'Ça court encore !' : vue.libre ? 'La course est finie' : 'Tout le monde est arrivé'), h('span.sous', {}, m[7] ? 'Arrivé en ' + fmt(m[7] / 1000) + ' s' : 'Course arrêtée à ' + Math.floor(m[0]) + ' m')), h('div.cri', {}, pl + (pl === 1 ? 'er' : 'e') + ' sur ' + n)),
      kit.social ? h('div.cadre.grand.arrive', {}, h('div.gros', {}, pl + (pl === 1 ? 'er' : 'e')), h('div', {}, enC.length ? 'Regarde la télé et fais du bruit !' : 'Les résultats arrivent…')) : h('div.cadre.grand', {}, kit.scene3d('sc', 900, HT.suite, monter3d, animer), kit.toile('suite', 900, HT.suite, (c) => vueMoi(c, kit, vue, HT.suite, suivi, 'suite'), (tx, ty, e) => e === 'debut' ? { t: 'hourra' } : null)),
      kit.bouton('📣 Encourager', { t: 'hourra' }, { classe: 'principal' }));
  }
  const course = vue.phase === 'course', r = radar(vue, kit, m);
  // Parts (style.css) : la voix, grande jauge si le micro écoute, une ligne sinon ; le terrain en mode immersif ; puis les commandes.
  const dh = prochain(p.h, x), ih = p.h.findIndex((q) => q > x + 0.01), hc = vue.hc || [], hs = vue.hs || [], coupe = !m[15] && !(hc[ih] > 0) && dh >= 3 && dh <= 12;
  const ib = p.b.findIndex((q) => q + 1 >= x), pile = !m[4] && !m[19] && ib >= 0 && x >= p.b[ib] - 8;
  const sur = ih >= 0 && (hs[ih] > 0 || (vue.hp || [])[ih]) && dh <= 30, ral = !coupe && !pile && rallume(vue, kit, m);
  const se = secousse(vue), pont = z === 'f', av = p.q && x < p.q[0] && p.q[0] - x < 16;
  const consigne = vue.phase === 'depart' ? 'Prépare ta voix…' : m[36] ? 'Avance, ou ta course s’arrête dans ' + m[36] + ' s !' : m[1] ? 'Respire, ça repart !' : m[25] > 0 ? '📣 HURLE !!!' : se && !ech ? (se[1] ? 'SAUTE !!!' : 'Prêt à sauter…') : pont ? 'Doucement : voix basse !' : av ? 'Pont : baisse la voix' : rouge ? 'TAIS-TOI !' : z === 'c' ? (kit.capteurs ? 'SECOUE' : 'TAPE') + ' et CRIE' + ' ' + NTON[vue.ton[0]] + ' ' + FTON[vue.ton[0]] : ech ? (kit.capteurs ? 'SECOUE pour grimper !' : 'Tape GAUCHE / DROITE !')
    : sur && !m[15] ? 'Barrière rallumée : attends !' : coupe ? 'SAUTE : coupe le courant !' : ral ? 'SAUTE : rallume derrière toi !' : m[19] && !m[4] ? (m[19] === 2 ? 'CRIE ! 📣 Mégaphone prêt' : 'CRIE ! 🔋 Turbo prêt') : 'CRIE ' + NTON[vue.ton[0]] + ' ' + FTON[vue.ton[0]] + (vue.ton[1] < 1300 ? ' puis ' + NTON[vue.ton[2]] : '');
  const terrain = kit.social ? null : h('div.cadre.terrain', {}, kit.scene3d('sc', 900, HT.moi, monter3d, animer), kit.toile('moi', 900, HT.moi, (c) => vueMoi(c, kit, vue, HT.moi, kit.moi, 'moi')));
  // Le micro reste branché pendant toute la course : sur l'échelle, la voix ne compte pas et le souffle revient.
  // Sans micro, la jauge CRIE des commandes se dose au doigt.
  const micro = vue.phase !== 'fin' ? h('div.voix' + (mic ? (kit.social ? '.grande' : '') : '.sans'), {}, kit.micro('voix', (f, note) => { entendre(vue, f, note); return { t: 'voix', f: Math.round(f * 100) / 100, g: kit.micOuvert ? tonLoc : 0 }; },
    { texte: m[25] > 0 ? 'HURLE !!!' : pont || av ? 'DOUCEMENT…' : z === 'e' ? 'Ta voix se repose' : rouge ? 'CHUT !' : 'CRIE ' + NTON[vue.ton[0]] + ' ' + FTON[vue.ton[0]], secours: z === 'e' ? 'Sans micro : tape G et D' : 'Sans micro : glisse dans CRIE ↓' })) : null;
  const bas = [h('div.cadre', {}, commandes(vue, kit, m, HT.cmd, course ? r : vue.phase === 'depart' ? ['Chauffe ta voix, puis CRIE', 0] : ['Course terminée : ' + Math.floor(x) + ' m', 0])), vue.phase === 'depart' ? kit.depart(vue.reste) : null];
  const sec = course && ech && kit.capteurs ? kit.incliner(() => null, () => ({ t: 'sec', n: 1 })) : null;
  return h('div.colonne.tel' + (rouge ? '.rouge' : ''), {}, horloge(vue, kit),
    h('div.ligne.tete', {}, h('div.colonne', {}, h('b', {}, consigne), h('span.sous', {}, pl + (pl === 1 ? 'er' : 'e') + ' sur ' + n + ' · ' + Math.floor(x) + ' m sur ' + p.L)), course && vue.libre && vue.seul ? kit.bouton(m[37] ? 'Sûr ?' : 'J’arrête', { t: 'stop' }, { classe: 'arret' + (m[37] ? ' sur' : ''), cle: 'arret' }) : h('div.cri', {}, cri(vue, kit.moi))),
    terrain, micro, bas, sec);
}
function ecran(vue, kit) { MONDE.vue = vue; MONDE.kit = kit; MONDE.recu = performance.now(); MONDE.suivi = kit.tele ? null : kit.moi; return kit.tele ? tele(vue, kit) : telephone(vue, kit); }