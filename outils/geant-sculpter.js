// Sculpte le géant de « Un Seul Corps » et l'écrit dans public/geant-corps.bin : node outils/geant-sculpter.js
// Le corps est fait de volumes fondus les uns dans les autres (ellipsoïdes, capsules, coques découpées), puis d'une peau tendue dessus. On calcule ici, une fois pour toutes,
// ce qui serait trop long sur un téléphone : la surface fine, les plis dans l'ombre, et ce que chaque point doit à chaque os. Le jeu n'a plus qu'à lire le fichier.
// Repère : pieds à y = 0, il regarde vers +z, sa gauche est du côté des x positifs. Une unité vaut une enjambée ; il mesure 3,4 unités.
import { writeFileSync } from 'node:fs';

// ---------- les os : [nom, parent, x, y, z] ----------
export const OS = [['bassin', -1, 0, 1.2, 0], ['ventre', 0, 0, 1.55, 0.1], ['dos', 0, 0, 1.5, -0.02], ['torse', 2, 0, 1.95, -0.02], ['cou', 3, 0, 2.38, 0], ['tete', 4, 0, 2.58, 0.04], ['machoire', 5, 0, 2.72, 0.1], ['pompon', 5, 0, 3.36, -0.06], ['oreilleG', 5, 0.44, 2.86, 0], ['oreilleD', 5, -0.44, 2.86, 0],
  ['epauleG', 3, 0.6, 2.2, -0.02], ['coudeG', 10, 1.02, 1.76, -0.02], ['poignetG', 11, 1.38, 1.36, 0.06], ['epauleD', 3, -0.6, 2.2, -0.02], ['coudeD', 13, -1.02, 1.76, -0.02], ['poignetD', 14, -1.38, 1.36, 0.06],
  ['cuisseG', 0, 0.3, 1.14, 0], ['genouG', 16, 0.33, 0.66, 0.05], ['chevilleG', 17, 0.33, 0.17, -0.02], ['cuisseD', 0, -0.3, 1.14, 0], ['genouD', 19, -0.33, 0.66, 0.05], ['chevilleD', 20, -0.33, 0.17, -0.02], ['echarpe', 3, 0.26, 2.2, 0.4], ['bout', 22, 0.32, 1.92, 0.56], ['barbe', 6, 0, 2.5, 0.42], ['cle', 0, -0.52, 1.24, 0.28]];
const O = Object.fromEntries(OS.map((o, i) => [o[0], i])), BOUT = { bassin: [0, 1.3, 0], ventre: [0, 1.6, 0.45], dos: [0, 1.95, -0.02], torse: [0, 2.35, 0], cou: [0, 2.58, 0.04], tete: [0, 3.2, 0.05], machoire: [0, 2.52, 0.42], pompon: [0, 3.6, -0.12], oreilleG: [0.66, 2.96, -0.06], oreilleD: [-0.66, 2.96, -0.06], epauleG: OS[11].slice(2), coudeG: OS[12].slice(2), poignetG: [1.52, 1.1, 0.1], epauleD: OS[14].slice(2), coudeD: OS[15].slice(2), poignetD: [-1.52, 1.1, 0.1], cuisseG: OS[17].slice(2), genouG: OS[18].slice(2), chevilleG: [0.33, 0.08, 0.24], cuisseD: OS[20].slice(2), genouD: OS[21].slice(2), chevilleD: [-0.33, 0.08, 0.24], echarpe: [0.32, 1.92, 0.56], bout: [0.34, 1.62, 0.66], barbe: [0, 2.24, 0.5], cle: [-0.54, 0.9, 0.34] };
// Les zones de couleur. Le jeu y met la couleur du joueur qui tient le membre.
export const ZONES = { peau: 0, chemise: 1, mancheG: 2, mancheD: 3, pantalon: 4, jambeG: 5, jambeD: 6, piedG: 7, piedD: 8, ceinture: 9, poil: 10, bonnet: 11, echarpe: 12, bretelle: 13, metal: 14, semelle: 15, rose: 16, bouche: 17, piece: 18, ongle: 19 };

// ---------- les volumes ----------
const { sqrt, abs, max, min, sin, cos, hypot, floor, PI, atan2, exp } = Math, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = hypot(a, b, c), g = hypot(a / rx, b / ry, c / rz); return k < 1e-6 ? -min(rx, ry, rz) : (k * (k - 1)) / g; };
const cap = (ax, ay, az, bx, by, bz, r1, r2 = r1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const t = borne(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2, 0, 1); return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (r1 + (r2 - r1) * t); }; };
const tore = (cx, cy, cz, R, r, ny = 1) => (x, y, z) => (ny ? hypot(hypot(x - cx, z - cz) - R, y - cy) - r : hypot(hypot(x - cx, y - cy) - R, z - cz) - r);
const boite = (cx, cy, cz, a, b, c, r = 0.02) => (x, y, z) => { const p = abs(x - cx) - a + r, q = abs(y - cy) - b + r, s = abs(z - cz) - c + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const fondre = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const creuser = (f, g, k = 0.03) => (x, y, z) => smax(f(x, y, z), -g(x, y, z), k);
const couper = (f, plan, k = 0.02) => (x, y, z) => smax(f(x, y, z), plan(x, y, z), k);
const gonfler = (f, e) => (x, y, z) => f(x, y, z) - e, coque = (f, e, m) => (x, y, z) => abs(f(x, y, z) - e) - m;
const bosseler = (f, g) => (x, y, z) => { const d = f(x, y, z); return abs(d) > 0.12 ? d : d - g(x, y, z); };
const miroir = (f) => (x, y, z) => f(abs(x), y, z), cote = (f, s) => (x, y, z) => f(x * s, y, z);
const bosse = (x, l) => (abs(x) > l ? 0 : (1 + cos((x / l) * PI)) / 2);

// Le tronc nu, que la chemise, le pantalon et les bretelles suivent de près.
const tronc = fondre(0.3, ell(0, 1.58, 0.13, 0.64, 0.5, 0.57), ell(0, 2.06, -0.02, 0.56, 0.42, 0.4), ell(0, 1.26, -0.03, 0.52, 0.28, 0.42), ell(0, 1.4, -0.24, 0.42, 0.3, 0.3), cap(-0.42, 2.2, -0.03, 0.42, 2.2, -0.03, 0.22));
const plis = (x, y, z) => 0.011 * sin(y * 30 + 5 * sin(x * 4 + z * 3)) * bosse(y - 1.75, 0.5) * (0.4 + 0.6 * borne(abs(atan2(x, z)) / 1.6, 0, 1));
const ourlet = (x, y, z) => 1.42 + 0.07 * borne(z * 2, 0, 1) + 0.025 * sin(x * 9) - 0.06 * borne(-z * 3, 0, 1) - y;
const chemise = couper(bosseler(gonfler(tronc, 0.035), plis), ourlet, 0.05);
const col = tore(0, 2.4, 0.0, 0.29, 0.07);
const cuisse = (x, y, z) => smin(cap(0.29, 1.16, -0.01, 0.33, 0.66, 0.05, 0.285, 0.215)(x, y, z), cap(0.33, 0.66, 0.05, 0.33, 0.27, -0.01, 0.215, 0.205)(x, y, z), 0.08);
const plisJambe = (x, y, z) => 0.013 * sin(y * 42 + 3 * sin(x * 7 + z * 5)) * (bosse(y - 0.36, 0.2) + 0.7 * bosse(y - 0.68, 0.14));
const culotte = couper(gonfler(tronc, 0.03), (x, y) => max(y - 1.38, 0.98 - y), 0.05);
const jambe = couper(bosseler(cuisse, plisJambe), (x, y) => 0.235 + 0.012 * sin(x * 30) - y, 0.03);
const bras = fondre(0.06, cap(0.58, 2.18, -0.02, 1.02, 1.76, -0.02, 0.215, 0.165), cap(1.02, 1.76, -0.02, 1.13, 1.64, 0.0, 0.165, 0.17));
const plisBras = (x, y, z) => 0.012 * sin((x - y) * 34 + 2 * sin(z * 12)) * bosse(x - 0.98, 0.26);
const manche = couper(bosseler(bras, plisBras), (x, y) => (x - y) * 0.7071 + 0.37 - 0.0 * x, 0.025);
const revers = (x, y, z) => { const ux = 0.72, uy = -0.69, px = x - 1.115, py = y - 1.655, pz = z + 0.0, t = px * ux + py * uy, r = hypot(px - t * ux, py - t * uy, pz); return hypot(r - 0.165, t) - 0.045; };
const avantBras = fondre(0.05, cap(1.0, 1.78, -0.02, 1.36, 1.38, 0.05, 0.13, 0.115), ell(1.18, 1.58, 0.02, 0.16, 0.17, 0.15), cap(1.34, 1.4, 0.05, 1.4, 1.33, 0.06, 0.11, 0.115));
const mainG = fondre(0.035, ell(1.46, 1.22, 0.08, 0.125, 0.155, 0.125), cap(1.41, 1.3, 0.14, 1.42, 1.17, 0.27, 0.058, 0.05), cap(1.5, 1.13, 0.17, 1.56, 0.96, 0.235, 0.054, 0.05), cap(1.54, 1.12, 0.075, 1.65, 0.94, 0.085, 0.058, 0.052), cap(1.51, 1.13, -0.015, 1.58, 0.97, -0.075, 0.052, 0.046));
// La tête : le crâne, les pommettes, le front, le menton qui avance, un nez de buveur, et une bouche creusée pour de vrai.
const crane = fondre(0.16, ell(0, 2.92, 0.02, 0.46, 0.43, 0.44), ell(0, 2.68, 0.16, 0.42, 0.26, 0.36), miroir(ell(0.24, 2.73, 0.36, 0.155, 0.14, 0.13)), cap(-0.2, 3.075, 0.36, 0.2, 3.075, 0.36, 0.085), ell(0, 2.5, 0.27, 0.27, 0.13, 0.24));
const orbite = miroir(ell(0.165, 2.935, 0.5, 0.135, 0.12, 0.14)), nez = fondre(0.07, ell(0, 2.82, 0.6, 0.165, 0.145, 0.165), miroir(ell(0.12, 2.785, 0.55, 0.085, 0.075, 0.09)), cap(0, 2.98, 0.46, 0, 2.86, 0.56, 0.06, 0.09));
const oreille = miroir(creuser(fondre(0.06, ell(0.53, 2.88, -0.01, 0.075, 0.17, 0.13), cap(0.5, 2.86, 0, 0.68, 3.0, -0.08, 0.075, 0.03), ell(0.47, 2.76, 0.02, 0.06, 0.06, 0.07)), ell(0.59, 2.9, 0.07, 0.075, 0.11, 0.08), 0.04));
const cavite = ell(0, 2.565, 0.47, 0.215, 0.075, 0.26), tete = creuser(fondre(0.05, creuser(crane, orbite, 0.06), nez, oreille), cavite, 0.035);
const meches = (x, y, z) => 0.022 * sin(atan2(x, z) * 17 + y * 6) + 0.012 * sin(atan2(x, z) * 31 - y * 11);
const cheveux = couper(bosseler(gonfler(fondre(0.12, ell(0, 2.92, -0.03, 0.47, 0.42, 0.44), ell(0, 2.66, -0.22, 0.38, 0.22, 0.24)), 0.035), meches), (x, y, z) => max(z - 0.1 + 0.5 * max(0, 2.9 - y) - 0.25 * max(0, y - 3.0), y - 3.18), 0.04);
const barbe = bosseler(fondre(0.07, miroir(cap(0.41, 2.72, 0.14, 0.3, 2.47, 0.36, 0.055, 0.085)), cap(-0.2, 2.44, 0.42, 0.2, 2.44, 0.42, 0.1), ell(0, 2.36, 0.43, 0.2, 0.16, 0.12), cap(0, 2.34, 0.45, 0.05, 2.18, 0.5, 0.1, 0.03), miroir(cap(0.12, 2.36, 0.43, 0.17, 2.24, 0.46, 0.07, 0.02))), (x, y, z) => 0.014 * sin(x * 48 + y * 14) + 0.01 * sin(x * 77 - y * 30 + z * 20));
const moustache = bosseler(miroir(fondre(0.04, cap(0.02, 2.69, 0.6, 0.18, 2.645, 0.545, 0.062, 0.07), cap(0.18, 2.645, 0.545, 0.32, 2.66, 0.42, 0.07, 0.022))), (x, y) => 0.012 * sin(abs(x) * 60 + y * 25));
// Le bonnet de laine, ses côtes et son pompon ; l'écharpe et son bout qui pend.
const laine = (x, y, z) => 0.012 * abs(sin(atan2(x, z + 0.04) * 13)) - 0.004, bonnetF = fondre(0.1, ell(0, 3.02, -0.03, 0.475, 0.37, 0.455), ell(0.02, 3.28, -0.06, 0.24, 0.16, 0.24));
const bonnet = couper(bosseler(gonfler(bonnetF, 0.035), laine), (x, y, z) => 3.1 + 0.16 * borne(z, -0.5, 0.5) - y, 0.03), bord = (x, y, z) => { const c = 3.115 + 0.16 * borne(z, -0.5, 0.5), d = bonnetF(x, c, z); return hypot(d - 0.045, (y - c) * 0.85) - 0.062 - laine(x, y, z) * 1.3; };
const pompon = bosseler(ell(0.02, 3.5, -0.07, 0.145, 0.135, 0.145), (x, y, z) => 0.02 * sin(x * 47) * sin(y * 47) * sin(z * 47) + 0.012);
const echarpe = fondre(0.05, (x, y, z) => hypot((hypot(x / 1.06, z - 0.02) - 0.33) * 0.8, y - 2.38 - 0.06 * z) - 0.085 - 0.008 * sin(atan2(x, z) * 24), ell(0.24, 2.26, 0.36, 0.11, 0.095, 0.09)), bout = (x, y, z) => { const t = borne((2.26 - y) / 0.66, 0, 1), cx = 0.25 + 0.09 * t, cz = 0.43 + 0.29 * t; const d = boite(cx, 1.93, cz, 0.105 + 0.02 * t, 0.33, 0.032, 0.03)(x, y, z); return d - 0.006 * sin(y * 60); };
// Le pied gauche a perdu sa chaussure : une chaussette trouée, un gros orteil dehors. Le droit a une grosse chaussure.
const chaussette = bosseler(fondre(0.07, cap(0.33, 0.3, -0.02, 0.33, 0.14, -0.04, 0.125, 0.12), ell(0.33, 0.095, -0.06, 0.125, 0.1, 0.13), ell(0.335, 0.085, 0.13, 0.135, 0.09, 0.19), miroir(ell(0.33, 0.1, 0.2, 0.13, 0.075, 0.12))), (x, y, z) => 0.007 * sin((y > 0.17 ? y * 90 : z * 80 + y * 40)));
const plat = (x, y) => 0.012 - y, pied = couper(chaussette, plat), orteil = fondre(0.02, ell(0.27, 0.085, 0.325, 0.062, 0.058, 0.075), ell(0.36, 0.07, 0.315, 0.04, 0.04, 0.05)), ongle = ell(0.268, 0.122, 0.355, 0.038, 0.022, 0.034);
const chaussure = fondre(0.06, cap(0.33, 0.27, -0.03, 0.33, 0.14, -0.05, 0.15, 0.15), ell(0.33, 0.13, -0.07, 0.15, 0.12, 0.16), ell(0.33, 0.12, 0.2, 0.165, 0.115, 0.2)), chausse = couper(creuser(chaussure, ell(0.33, 0.36, -0.03, 0.125, 0.12, 0.125), 0.02), (x, y) => 0.05 - y), semelle = (x, y, z) => { const d = fondre(0.08, ell(0.33, 0.04, -0.07, 0.175, 0.3, 0.18), ell(0.33, 0.04, 0.19, 0.19, 0.3, 0.225))(x, 0.04, z); return max(d, abs(y - 0.038) - 0.036) - 0.006; };
const lacet = fondre(0.012, ...[0, 1, 2].map((i) => cap(0.25, 0.235 - i * 0.035, 0.085 + i * 0.05, 0.41, 0.235 - i * 0.035, 0.085 + i * 0.05, 0.016)), cap(0.33, 0.25, 0.1, 0.24, 0.22, 0.16, 0.014), cap(0.33, 0.25, 0.1, 0.43, 0.215, 0.17, 0.014));
// Les bretelles et la ceinture collent au tronc. Une seule bretelle tient encore.
const bande = (cx, l) => (x, y, z) => max(coque(tronc, 0.058, 0.024)(x, y, z), abs(x - cx(y, z)) - l), bretelleG = couper(bande((y) => 0.3 + 0.05 * (y - 1.4), 0.055), (x, y, z) => max(1.33 - y, -0.0 - z + (y - 2.36) * 0), 0.01);
const bretelleDos = couper(bande((y) => 0.02 + 0.33 * borne((y - 1.4) / 0.85, 0, 1), 0.055), (x, y, z) => max(1.33 - y, z + 0.0), 0.01), pendue = (x, y, z) => { const t = borne((1.36 - y) / 0.42, 0, 1), cx = -0.44 - 0.12 * sin(t * PI), cz = 0.44 + 0.04 * sin(t * PI) - 0.06 * t; return max(hypot((x - cx) * 0.5, z - cz) - 0.024, abs(y - 1.16) - 0.22) - 0.004; };
const ceinture = couper(coque(tronc, 0.05, 0.026), (x, y, z) => abs(y - 1.325 + 0.04 * z) - 0.052, 0.015), boucle = creuser(boite(0, 1.3, 0.69, 0.09, 0.076, 0.032, 0.02), boite(0, 1.3, 0.72, 0.054, 0.042, 0.08, 0.01), 0.01);
const boutons = fondre(0.005, ...[1.62, 1.84, 2.04].map((y, i) => ell(0.0, y, [0.742, 0.668, 0.515][i], 0.042, 0.042, 0.03)));
const genou = (x, y, z) => max(coque(cuisse, 0.012, 0.014)(x, y, z), boite(0.33, 0.7, 0.28, 0.115, 0.105, 0.2, 0.02)(x, y, z)), coude = (x, y, z) => max(coque(bras, 0.01, 0.014)(x, y, z), ell(1.0, 1.77, -0.2, 0.13, 0.13, 0.16)(x, y, z)), poche = (x, y, z) => max(coque(tronc, 0.045, 0.016)(x, y, z), boite(-0.3, 1.93, 0.4, 0.12, 0.11, 0.3, 0.02)(x, y, z));
const cle = fondre(0.012, (x, y, z) => tore(-0.535, 1.12, 0.33, 0.072, 0.022, 0)(x, y, z), cap(-0.535, 1.05, 0.33, -0.535, 0.82, 0.33, 0.022), boite(-0.5, 0.85, 0.33, 0.04, 0.016, 0.014, 0.008), boite(-0.503, 0.9, 0.33, 0.035, 0.014, 0.014, 0.008)), anneau = tore(-0.535, 1.215, 0.33, 0.04, 0.013, 0);
const dents = fondre(0.004, boite(-0.06, 2.62, 0.565, 0.034, 0.036, 0.018, 0.012), boite(0.03, 2.615, 0.57, 0.042, 0.044, 0.018, 0.012)), dentBas = fondre(0.004, boite(0.1, 2.525, 0.55, 0.03, 0.036, 0.018, 0.012), boite(-0.12, 2.52, 0.545, 0.026, 0.03, 0.018, 0.012)), langue = ell(0.01, 2.505, 0.46, 0.13, 0.036, 0.16), fond = ell(0, 2.565, 0.4, 0.2, 0.07, 0.2);

// ---------- les pièces ----------
// [zone, volume, pas de la grille, boîte, os permis (et portée de chacun), ce qui l'ombre]
const Z = ZONES, B = (a, b, c, d, e, f) => [a, b, c, d, e, f];
export const PIECES = [
  [Z.peau, couper(gonfler(tronc, 0.0), (x, y) => max(y - 1.62, 1.28 - y), 0.02), 0.045, B(-0.75, 1.2, -0.65, 0.75, 1.7, 0.8), { bassin: 1, ventre: 1.3, dos: 1 }],
  [Z.chemise, fondre(0.04, chemise, col), 0.04, B(-0.85, 1.25, -0.65, 0.85, 2.55, 0.85), { bassin: 0.5, ventre: 1.3, dos: 1, torse: 1.2, epauleG: 0.42, epauleD: 0.42 }],
  [Z.mancheG, manche, 0.038, B(0.35, 1.45, -0.3, 1.4, 2.5, 0.3), { torse: 0.5, epauleG: 1, coudeG: 0.75 }], [Z.mancheD, cote(manche, -1), 0.038, B(-1.4, 1.45, -0.3, -0.35, 2.5, 0.3), { torse: 0.5, epauleD: 1, coudeD: 0.75 }],
  [Z.mancheG, revers, 0.028, B(0.85, 1.4, -0.28, 1.38, 1.9, 0.28), { coudeG: 1 }], [Z.mancheD, cote(revers, -1), 0.028, B(-1.38, 1.4, -0.28, -0.85, 1.9, 0.28), { coudeD: 1 }],
  [Z.peau, fondre(0.045, avantBras, mainG), 0.027, B(0.86, 0.85, -0.25, 1.75, 1.95, 0.36), { coudeG: 1, poignetG: 0.8 }], [Z.peau, cote(fondre(0.045, avantBras, mainG), -1), 0.027, B(-1.75, 0.85, -0.25, -0.86, 1.95, 0.36), { coudeD: 1, poignetD: 0.8 }],
  [Z.pantalon, culotte, 0.045, B(-0.75, 0.9, -0.65, 0.75, 1.5, 0.8), { bassin: 1.4, ventre: 0.4, cuisseG: 0.6, cuisseD: 0.6 }],
  [Z.jambeG, jambe, 0.038, B(0.0, 0.15, -0.4, 0.72, 1.5, 0.42), { bassin: 0.45, cuisseG: 1, genouG: 0.85 }], [Z.jambeD, cote(jambe, -1), 0.038, B(-0.72, 0.15, -0.4, 0.0, 1.5, 0.42), { bassin: 0.45, cuisseD: 1, genouD: 0.85 }],
  [Z.piedG, pied, 0.03, B(0.12, -0.03, -0.27, 0.56, 0.5, 0.4), { genouG: 0.4, chevilleG: 1 }], [Z.peau, orteil, 0.021, B(0.18, -0.02, 0.2, 0.44, 0.18, 0.45), { chevilleG: 1 }], [Z.ongle, ongle, 0.016, B(0.2, 0.06, 0.28, 0.34, 0.18, 0.42), { chevilleG: 1 }],
  [Z.piedD, cote(chausse, -1), 0.03, B(-0.56, 0.0, -0.3, -0.1, 0.5, 0.46), { genouD: 0.3, chevilleD: 1 }], [Z.semelle, cote(semelle, -1), 0.028, B(-0.58, -0.04, -0.32, -0.08, 0.12, 0.48), { chevilleD: 1 }], [Z.bretelle, cote(lacet, -1), 0.014, B(-0.48, 0.1, 0.02, -0.18, 0.3, 0.26), { chevilleD: 1 }],
  [Z.peau, tete, 0.029, B(-0.78, 2.3, -0.5, 0.78, 3.42, 0.84), { cou: 0.4, tete: 1.6, machoire: 0, oreilleG: 0.8, oreilleD: 0.8 }], [Z.peau, cap(0, 2.3, -0.02, 0, 2.62, 0.02, 0.27, 0.27), 0.05, B(-0.32, 2.1, -0.34, 0.32, 2.75, 0.34), { torse: 0.6, cou: 1, tete: 0.6 }],
  [Z.poil, cheveux, 0.034, B(-0.6, 2.35, -0.62, 0.6, 3.3, 0.3), { tete: 1 }], [Z.poil, barbe, 0.026, B(-0.55, 2.08, 0.0, 0.55, 2.84, 0.64), { machoire: 1, barbe: 0.8 }], [Z.poil, moustache, 0.022, B(-0.38, 2.52, 0.32, 0.38, 2.8, 0.72), { tete: 1 }],
  [Z.bonnet, bonnet, 0.034, B(-0.62, 3.0, -0.6, 0.62, 3.56, 0.56), { tete: 1, pompon: 0.35 }], [Z.bonnet, bord, 0.03, B(-0.64, 2.9, -0.62, 0.64, 3.32, 0.6), { tete: 1 }], [Z.ongle, pompon, 0.03, B(-0.17, 3.32, -0.26, 0.21, 3.68, 0.12), { pompon: 1 }],
  [Z.echarpe, echarpe, 0.032, B(-0.5, 2.1, -0.5, 0.5, 2.55, 0.56), { torse: 1, cou: 0.8 }], [Z.echarpe, bout, 0.024, B(0.1, 1.55, 0.33, 0.52, 2.32, 0.84), { echarpe: 1, bout: 1 }],
  [Z.bretelle, bretelleG, 0.022, B(0.15, 1.3, -0.05, 0.5, 2.6, 0.85), { bassin: 0.5, ventre: 1.3, dos: 1, torse: 1.2 }], [Z.bretelle, bretelleDos, 0.024, B(-0.12, 1.3, -0.7, 0.5, 2.6, 0.05), { bassin: 0.5, dos: 1, torse: 1.2 }], [Z.bretelle, pendue, 0.022, B(-0.68, 0.9, 0.3, -0.34, 1.42, 0.56), { bassin: 1, cle: 0.6 }],
  [Z.ceinture, ceinture, 0.026, B(-0.72, 1.22, -0.62, 0.72, 1.44, 0.8), { bassin: 1.2, ventre: 0.5 }], [Z.metal, boucle, 0.018, B(-0.12, 1.2, 0.62, 0.12, 1.41, 0.76), { bassin: 1.2, ventre: 0.5 }], [Z.metal, boutons, 0.016, B(-0.06, 1.55, 0.45, 0.06, 2.1, 0.8), { ventre: 1.3, dos: 1, torse: 1.2 }],
  [Z.piece, genou, 0.024, B(0.18, 0.56, 0.1, 0.48, 0.84, 0.36), { cuisseG: 1, genouG: 0.85 }], [Z.piece, cote(coude, -1), 0.022, B(-1.2, 1.55, -0.32, -0.82, 1.98, 0.0), { epauleD: 1, coudeD: 0.75 }], [Z.piece, poche, 0.024, B(-0.46, 1.78, 0.2, -0.14, 2.08, 0.66), { ventre: 1, dos: 1, torse: 1.2 }],
  [Z.metal, cle, 0.016, B(-0.66, 0.78, 0.28, -0.42, 1.22, 0.38), { cle: 1 }], [Z.metal, anneau, 0.014, B(-0.6, 1.15, 0.3, -0.47, 1.28, 0.36), { cle: 1 }],
  [Z.ongle, dents, 0.014, B(-0.12, 2.55, 0.52, 0.1, 2.68, 0.61), { tete: 1 }], [Z.ongle, dentBas, 0.014, B(-0.17, 2.46, 0.5, 0.15, 2.58, 0.59), { machoire: 1 }], [Z.rose, langue, 0.024, B(-0.16, 2.44, 0.27, 0.18, 2.57, 0.65), { machoire: 1 }], [Z.bouche, fond, 0.03, B(-0.24, 2.46, 0.16, 0.24, 2.66, 0.63), { tete: 1, machoire: 1 }],
];

// ---------- la peau ----------
// Une grille, et un point par case que la surface traverse, posé au milieu de ses passages. Donne des triangles bien réguliers et aucun trou.
export function peau(f, h, b) {
  const nx = Math.ceil((b[3] - b[0]) / h) + 1, ny = Math.ceil((b[4] - b[1]) / h) + 1, nz = Math.ceil((b[5] - b[2]) / h) + 1, V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), num = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = f(b[0] + i * h, b[1] + j * h, b[2] + k * h);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], A = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = C.map((c) => V[id(i + c[0], j + c[1], k + c[2])]); let n = 0, x = 0, y = 0, z = 0; for (const [p, q] of A) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); n++; x += C[p][0] + t * (C[q][0] - C[p][0]); y += C[p][1] + t * (C[q][1] - C[p][1]); z += C[p][2] + t * (C[q][2] - C[p][2]); }
    if (n) { num[id(i, j, k)] = P.length / 3; P.push(b[0] + (i + x / n) * h, b[1] + (j + y / n) * h, b[2] + (k + z / n) * h); }
  }
  const face = (a, b2, c, d, s) => { if (a < 0 || b2 < 0 || c < 0 || d < 0) return; if (s) I.push(a, b2, c, a, c, d); else I.push(a, c, b2, a, d, c); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = V[id(i, j, k)] < 0; if (j && k && v !== V[id(i + 1, j, k)] < 0) face(num[id(i, j - 1, k - 1)], num[id(i, j, k - 1)], num[id(i, j, k)], num[id(i, j - 1, k)], v); if (i && k && v !== V[id(i, j + 1, k)] < 0) face(num[id(i - 1, j, k - 1)], num[id(i - 1, j, k)], num[id(i, j, k)], num[id(i, j, k - 1)], v); if (i && j && v !== V[id(i, j, k + 1)] < 0) face(num[id(i - 1, j - 1, k)], num[id(i, j - 1, k)], num[id(i, j, k)], num[id(i - 1, j, k)], v);
  }
  return { P, I, h };
}
// Ce que personne ne verra : les triangles enfouis dans une autre pièce. On les enlève, et les points qui ne servent plus.
export function cacher(m, autres) {
  const dedans = [], { P, I } = m; for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; dedans.push(autres.some(([, f, , b]) => x > b[0] && y > b[1] && z > b[2] && x < b[3] && y < b[4] && z < b[5] && f(x, y, z) < -0.034)); }
  m.I = []; for (let i = 0; i < I.length; i += 3) if (!(dedans[I[i]] && dedans[I[i + 1]] && dedans[I[i + 2]])) m.I.push(I[i], I[i + 1], I[i + 2]); return tasser(m);
}
function tasser(m) { const n = new Map(), P = []; m.I = m.I.map((i) => { if (!n.has(i)) { n.set(i, P.length / 3); P.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); } return n.get(i); }); m.P = P; return m; }
// Moins de triangles là où c'est plat. On fond deux points voisins tant que la surface bouge de moins que « tol » (Garland et Heckbert, 1997), sans jamais retourner un triangle ni faire d'arête trop longue, qui casserait aux genoux.
export function alleger(m, tol, long) {
  const { P, I } = m, n = P.length / 3, Q = new Float64Array(n * 10), T = [], de = Array.from({ length: n }, () => new Set()), vit = new Uint8Array(n).fill(1), age = new Uint32Array(n);
  const plan = (i, a, b, c, d, w) => { const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let k = 0; k < 10; k++) Q[i * 10 + k] += q[k] * w; };
  const norme = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1e-12; return [x / l, y / l, z / l]; }, bords = new Map();
  for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], k = T.length, N = norme(...t); T.push(t); for (let e = 0; e < 3; e++) { de[t[e]].add(k); plan(t[e], ...N, -(N[0] * P[t[0] * 3] + N[1] * P[t[0] * 3 + 1] + N[2] * P[t[0] * 3 + 2]), 1); const a = t[e], b = t[(e + 1) % 3], c = a < b ? `${a} ${b}` : `${b} ${a}`; bords.set(c, bords.has(c) ? null : [a, b, N]); } }
  for (const x of bords.values()) if (x) { const [a, b, N] = x, ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2]; let u = ey * N[2] - ez * N[1], v = ez * N[0] - ex * N[2], w = ex * N[1] - ey * N[0]; const l = hypot(u, v, w) || 1; u /= l; v /= l; w /= l; const d = -(u * P[a * 3] + v * P[a * 3 + 1] + w * P[a * 3 + 2]); plan(a, u, v, w, d, 3); plan(b, u, v, w, d, 3); }
  const cout = (a, b, x, y, z) => { let s = 0; for (const i of [a, b]) { const q = i * 10; s += Q[q] * x * x + 2 * Q[q + 1] * x * y + 2 * Q[q + 2] * x * z + 2 * Q[q + 3] * x + Q[q + 4] * y * y + 2 * Q[q + 5] * y * z + 2 * Q[q + 6] * y + Q[q + 7] * z * z + 2 * Q[q + 8] * z + Q[q + 9]; } return abs(s); };
  const H = [], monter = (e) => { let i = H.length; H.push(e); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, tirer = () => { const r = H[0], e = H.pop(); if (H.length) { H[0] = e; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++; if (H[k][0] >= H[i][0]) break; [H[k], H[i]] = [H[i], H[k]]; i = k; } } return r; };
  const essayer = (a, b) => { const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], B2 = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], l = hypot(A[0] - B2[0], A[1] - B2[1], A[2] - B2[2]); if (l > long) return; let mieux = null; for (const u of [0, 0.5, 1]) { const x = A[0] + (B2[0] - A[0]) * u, y = A[1] + (B2[1] - A[1]) * u, z = A[2] + (B2[2] - A[2]) * u, c = cout(a, b, x, y, z); if (!mieux || c < mieux[0]) mieux = [c, x, y, z]; } mieux[0] += l * l * tol * 6; if (mieux[0] < tol) monter([mieux[0], a, b, age[a], age[b], mieux[1], mieux[2], mieux[3]]); };
  const vois = (i) => { const s = new Set(); for (const t of de[i]) for (const x of T[t]) if (x !== i) s.add(x); return s; };
  for (let i = 0; i < n; i++) for (const j of vois(i)) if (j > i) essayer(i, j);
  while (H.length) {
    const [, a, b, ga, gb, x, y, z] = tirer(); if (!vit[a] || !vit[b] || age[a] !== ga || age[b] !== gb) continue; const va = vois(a), vb = vois(b); let communs = 0; for (const v of va) if (vb.has(v)) communs++; if (communs > 2) continue;
    let bon = true; for (const [i, j] of [[a, b], [b, a]]) for (const t of de[i]) { const q = T[t]; if (q.includes(j)) continue; const N0 = norme(...q), s = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; const N1 = norme(...q); P[i * 3] = s[0]; P[i * 3 + 1] = s[1]; P[i * 3 + 2] = s[2]; if (N0[0] * N1[0] + N0[1] * N1[1] + N0[2] * N1[2] < 0.55) { bon = false; break; } } if (!bon) continue;
    P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; vit[b] = 0; age[a]++; for (const t of de[b]) { const q = T[t]; if (q.includes(a)) { for (const v of q) if (v !== b) de[v].delete(t); T[t] = null; } else { q[q.indexOf(b)] = a; de[a].add(t); } } de[b].clear(); for (const v of vois(a)) essayer(a, v);
  }
  m.I = T.filter(Boolean).flat(); return tasser(m);
}
export function finir(m, f) {
  const { P, h } = m; // Deux pas pour coller vraiment à la surface, puis la normale : la pente du volume.
  const N = [], e = h * 0.35, g = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), c = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, c, d) || 1; return [a / l, c / l, d / l]; };
  for (let i = 0; i < P.length; i += 3) { let n = null; for (let r = 0; r < 2; r++) { n = g(P[i], P[i + 1], P[i + 2]); const d = borne(f(P[i], P[i + 1], P[i + 2]), -h * 0.6, h * 0.6); P[i] -= n[0] * d; P[i + 1] -= n[1] * d; P[i + 2] -= n[2] * d; } N.push(...g(P[i], P[i + 1], P[i + 2])); }
  m.N = N; return m;
}
const segment = (o, x, y, z) => { const a = OS[O[o]].slice(2), b = BOUT[o], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = borne(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t); };
// Le poids de chaque os : le plus proche l'emporte, et on fond en douceur près des articulations. La mâchoire prend tout ce qui est sous la bouche, d'un coup.
function attaches(permis, x, y, z) {
  const l = Object.entries(permis).filter((q) => q[1] > 0).map(([o, k]) => [O[o], segment(o, x, y, z) / k]), m = min(...l.map((q) => q[1])), r = l.map(([o, d]) => [o, exp(-(((d - m) / 0.075) ** 1.4)) * (permis.ventre && (o === O.epauleG || o === O.epauleD) ? borne((y - 1.96) / 0.26, 0, 1) : 1)]); // les flancs de la chemise restent au corps quand il lève les bras
  if (permis.machoire === 0) { const q = borne((2.6 - y) / 0.05 + 0.5, 0, 1) * borne((z - 0.02) / 0.22, 0, 1); for (const s of r) s[1] *= 1 - q; r.push([O.machoire, q * r.reduce((s, a) => s + a[1], 0.0001) / Math.max(0.0001, 1 - q)]); if (q > 0.999) return [[O.machoire, 1]]; }
  r.sort((a, b) => b[1] - a[1]); const t = r.slice(0, 4), s = t.reduce((a, b) => a + b[1], 0); return t.map(([o, w]) => [o, w / s]);
}

// gros : la finesse de la grille. tol : ce qu'on accepte de perdre en allégeant, en unités au carré.
export function sculpter(gros = 1, tol = 9e-5) {
  const tout = PIECES.map((p) => ({ ...finir(alleger(cacher(peau(p[1], p[2] * gros, p[3]), PIECES.filter((q) => q !== p && q[0] !== ZONES.bouche)), tol, 0.13), p[1]), zone: p[0], os: p[4] })), n = tout.reduce((s, p) => s + p.P.length / 3, 0), t = tout.reduce((s, p) => s + p.I.length, 0);
  // L'ombre des plis : seize rayons au-dessus de chaque point, à travers tout le corps sauf ce qui bouge trop.
  const rayons = Array.from({ length: 16 }, (_, i) => { const y = 1 - (i + 0.5) / 16, r = sqrt(1 - y * y), a = i * 2.39996; return [r * cos(a), y, r * sin(a)]; }), boites = PIECES.map((p) => p[3]);
  const occulte = (x, y, z, nx, ny, nz) => { const ux = abs(ny) < 0.9 ? 0 : 1, uy = ux ? 0 : 1, tx = uy * nz, ty = -ux * nz, tz = ux * ny - uy * nx, l = hypot(tx, ty, tz), a = [tx / l, ty / l, tz / l], c = [ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]]; let ouvert = 0;
    for (const r of rayons) { const d = [a[0] * r[0] + nx * r[1] + c[0] * r[2], a[1] * r[0] + ny * r[1] + c[1] * r[2], a[2] * r[0] + nz * r[1] + c[2] * r[2]]; let s = 0.03, libre = 1; for (let k = 0; k < 9 && s < 0.75; k++) { const px = x + d[0] * s, py = y + d[1] * s, pz = z + d[2] * s; let e = 0.3; for (let b = 0; b < boites.length; b++) { const q = boites[b]; if (px < q[0] || py < q[1] || pz < q[2] || px > q[3] || py > q[4] || pz > q[5]) { const dd = hypot(max(q[0] - px, 0, px - q[3]), max(q[1] - py, 0, py - q[4]), max(q[2] - pz, 0, pz - q[5])); e = min(e, dd + 0.02); continue; } e = min(e, PIECES[b][1](px, py, pz)); } if (e < 0.004) { libre = s / 0.75; break; } s += max(0.02, e); } ouvert += libre * (0.4 + 0.6 * r[1]); }
    return ouvert / rayons.reduce((q, r) => q + 0.4 + 0.6 * r[1], 0); };
  const pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), oss = new Uint8Array(n * 4), pds = new Uint8Array(n * 4), idx = n > 65535 ? new Uint32Array(t) : new Uint16Array(t); let v = 0, q = 0;
  for (const p of tout) {
    for (const i of p.I) idx[q++] = i + v;
    for (let i = 0; i < p.P.length; i += 3, v++) { const [x, y, z] = [p.P[i], p.P[i + 1], p.P[i + 2]], [a, b, c] = [p.N[i], p.N[i + 1], p.N[i + 2]]; pos.set([x, y, z].map((w) => Math.round(w * 8000)), v * 3); nor.set([a * 127, b * 127, c * 127, 0].map(Math.round), v * 4); const w = attaches(p.os, x, y, z); w.forEach(([o, k], m) => { oss[v * 4 + m] = o; pds[v * 4 + m] = Math.round(k * 255); }); nor[v * 4 + 3] = Math.round(borne(occulte(x, y, z, a, b, c), 0, 1) * 127); }
  }
  const zone = new Uint8Array(n); v = 0; for (const p of tout) { zone.fill(p.zone, v, v + p.P.length / 3); v += p.P.length / 3; } return { n, t, pos, nor, oss, pds, zone, idx };
}
// Le fichier : « GEAN », le nombre de points, le nombre d'indices, puis les tableaux à la suite, chacun commençant sur un multiple de quatre.
export function ecrire(m) { const l = [m.pos, m.nor, m.oss, m.pds, m.zone, m.idx], pas = (x) => (x + 3) & ~3; let k = 12; for (const a of l) k += pas(a.byteLength); const b = Buffer.alloc(k); b.write('GEAN', 0, 'latin1'); b.writeUInt32LE(m.n, 4); b.writeUInt32LE(m.t, 8); k = 12; for (const a of l) { Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(b, k); k += pas(a.byteLength); } return b; }

if (process.argv[1] && process.argv[1].endsWith('geant-sculpter.js')) { const d = Date.now(), m = sculpter(+process.argv[2] || 1, +process.argv[3] || undefined), b = ecrire(m); writeFileSync(new URL('../public/geant-corps.bin', import.meta.url), b); console.log(`${m.n} points, ${m.t / 3} triangles, ${Math.round(b.length / 1024)} Ko, en ${((Date.now() - d) / 1000).toFixed(1)} s`); }
