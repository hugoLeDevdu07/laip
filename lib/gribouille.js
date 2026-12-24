// Gribouille : comment un joueur IA dessine, et comment il choisit le dessin pour lequel il vote.
//  dessiner(mot, talent) -> des traits au même format qu'un doigt sur l'écran : [{ c: encre 0-4, p: [x, y, x, y…] }], coordonnées de 0 à 300.
//  lireSujet(mot)        -> ce que l'IA a compris du sujet : qui (le personnage ou l'objet), avec (ce qui lui arrive), et un second rôle. qui vaut null si elle n'a rien reconnu.
//  noter(traits)         -> de 0 à 100, le soin d'un dessin (longueur de trait, détails, couleurs, place occupée), sans savoir ce qu'il représente ni qui l'a fait.
//  enImage(traits)       -> le dessin en PNG, pour que Claude le regarde vraiment (voir jury dans ia.js).
// Un joueur IA respecte les mêmes limites qu'un joueur : 5 encres, 80 traits, 2 400 nombres.
import { deflateSync } from 'node:zlib';

const NOIR = 0, ROUGE = 1, BLEU = 2, VERT = 3, JAUNE = 4, PI2 = Math.PI * 2;
const sans = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();

// ---------- la main ----------
export class Main {
  constructor(tremble, hasard) { this.traits = []; this.tremble = tremble; this.r = hasard; this.vue = [1, 1, 0, 0]; }
  // Une main tremble lentement : le trait ondule, il ne vibre pas.
  poser(c, pts) {
    const [k, l, dx, dy] = this.vue, f = [this.r() * 6, this.r() * 6, 0.02 + this.r() * 0.03], p = []; let s = 0;
    pts.forEach(([x, y], i) => {
      x = x * k + dx; y = y * l + dy; if (i) s += Math.hypot(x - p.at(-2), y - p.at(-1));
      p.push(...[x + Math.sin(f[0] + s * f[2]) * this.tremble, y + Math.cos(f[1] + s * f[2] * 1.3) * this.tremble].map((v) => Math.max(2, Math.min(298, Math.round(v)))));
    });
    this.traits.push({ c, p });
  }
  ligne(c, ...n) { const pts = []; for (let i = 0; i < n.length; i += 2) { const q = [n[i], n[i + 1]], a = pts.at(-1); if (a) { const m = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 22); for (let k = 1; k < m; k++) pts.push([a[0] + (q[0] - a[0]) * k / m, a[1] + (q[1] - a[1]) * k / m]); } pts.push(q); } this.poser(c, pts); }
  // Une courbe souple qui passe par tous les points donnés.
  courbe(c, ...n) {
    const q = []; for (let i = 0; i < n.length; i += 2) q.push([n[i], n[i + 1]]);
    const pts = [q[0]]; for (let i = 0; i < q.length - 1; i++) {
      const [a, b, d, e] = [q[i - 1] || q[i], q[i], q[i + 1], q[i + 2] || q[i + 1]], m = Math.max(2, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / 9));
      for (let k = 1; k <= m; k++) { const t = k / m, f = (u) => 0.5 * (2 * b[u] + (d[u] - a[u]) * t + (2 * a[u] - 5 * b[u] + 4 * d[u] - e[u]) * t * t + (3 * b[u] - a[u] - 3 * d[u] + e[u]) * t * t * t); pts.push([f(0), f(1)]); }
    } this.poser(c, pts);
  }
  rond(c, x, y, rx, ry = rx, de = 0, a = PI2 + 0.12) { const m = Math.max(10, Math.ceil((rx + ry) / 2 * Math.abs(a - de) / 9)); this.poser(c, Array.from({ length: m + 1 }, (_, i) => { const t = de + (a - de) * i / m; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; })); }
  // Colorier : un seul zigzag, comme avec un feutre.
  plein(c, x, y, rx, ry = rx, pas = 9) { const pts = []; for (let v = -ry + pas / 2, g = 1; v < ry; v += pas, g = -g) { const l = rx * Math.sqrt(1 - (v / ry) ** 2) * 0.9; pts.push([x - g * l, y + v], [x + g * l, y + v]); } if (pts.length) this.poser(c, pts); }
  bloc(c, x, y, l, h, pas = 9) { const pts = []; for (let v = pas / 2, g = 1; v < h; v += pas, g = -g) pts.push([x + (g > 0 ? 3 : l - 3), y + v], [x + (g > 0 ? l - 3 : 3), y + v]); this.poser(c, pts); }
  point(c, x, y, r = 3) { this.rond(c, x, y, r); }
  boite(c, x, y, l, h) { this.ligne(c, x, y, x + l, y, x + l, y + h, x, y + h, x, y - 2); }
  etoile(c, x, y, r) { this.ligne(c, ...Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * PI2 * 2 / 5; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }).flat()); }
  coeur(c, x, y, r) { this.courbe(c, x, y + r, x - r, y - r * 0.1, x - r * 0.55, y - r * 0.8, x, y - r * 0.3, x + r * 0.55, y - r * 0.8, x + r, y - r * 0.1, x, y + r); }
}

// ---------- les personnages ----------
// Chacun rend ses repères : la tête (x, y, r), les yeux, la bouche, les mains. Les accessoires s'y accrochent.
const visage = (x, y, r) => ({ x, y, r, yeux: [[x - r * 0.38, y - r * 0.12], [x + r * 0.38, y - r * 0.12]], bouche: [x, y + r * 0.45], haut: y - r, mains: [[88, 205], [212, 205]], sol: 268 });
const MUSEAUX = {
  moustaches(m, v) { m.ligne(NOIR, v.x - 5, v.y + 6, v.x + 5, v.y + 6, v.x, v.y + 12, v.x - 5, v.y + 6); for (const g of [-1, 1]) for (const k of [-4, 5]) m.ligne(NOIR, v.x + g * 20, v.y + 12 + k * 0.4, v.x + g * 62, v.y + 10 + k * 2); },
  museau(m, v) { m.plein(NOIR, v.x, v.y + 8, 9, 6, 4); m.ligne(NOIR, v.x, v.y + 13, v.x, v.y + 20); },
  groin(m, v) { m.rond(ROUGE, v.x, v.y + 10, 16, 11); m.point(ROUGE, v.x - 6, v.y + 10, 2); m.point(ROUGE, v.x + 6, v.y + 10, 2); v.bouche[1] += 6; },
  mufle(m, v) { m.rond(ROUGE, v.x, v.y + 22, 30, 16); m.point(NOIR, v.x - 11, v.y + 19, 2); m.point(NOIR, v.x + 11, v.y + 19, 2); v.bouche[1] += 5; },
  bec(m, v) { m.ligne(JAUNE, v.x - 13, v.y + 6, v.x + 13, v.y + 6, v.x, v.y + 24, v.x - 13, v.y + 6); m.ligne(JAUNE, v.x - 8, v.y + 10, v.x + 8, v.y + 10); v.bec = true; },
  trompe(m, v) { m.courbe(BLEU, v.x - 10, v.y + 6, v.x - 12, v.y + 50, v.x + 14, v.y + 78, v.x + 34, v.y + 62); m.courbe(BLEU, v.x + 10, v.y + 6, v.x + 8, v.y + 44, v.x + 18, v.y + 60, v.x + 30, v.y + 50); v.bouche[0] -= 24; v.bouche[1] += 4; },
  rien() {},
};
const OREILLES = {
  pointues(m, v, c) { for (const g of [-1, 1]) { m.ligne(c, v.x + g * v.r * 0.92, v.y - v.r * 0.4, v.x + g * v.r * 0.85, v.y - v.r * 1.45, v.x + g * v.r * 0.25, v.y - v.r * 0.97); } },
  longues(m, v, c) { for (const g of [-1, 1]) { m.rond(c, v.x + g * 18, v.y - v.r - 30, 11, 34); m.ligne(ROUGE, v.x + g * 18, v.y - v.r - 48, v.x + g * 18, v.y - v.r - 14); } },
  rondes(m, v, c) { for (const g of [-1, 1]) m.rond(c, v.x + g * v.r * 0.82, v.y - v.r * 0.82, v.r * 0.36); },
  grandes(m, v, c) { for (const g of [-1, 1]) m.rond(c, v.x + g * v.r * 1.35, v.y - 2, v.r * 0.55, v.r * 0.85); },
  tombantes(m, v, c) { for (const g of [-1, 1]) { m.courbe(c, v.x + g * v.r * 0.7, v.y - v.r * 0.75, v.x + g * v.r * 1.35, v.y - v.r * 0.4, v.x + g * v.r * 1.3, v.y + v.r * 0.5, v.x + g * v.r * 0.95, v.y + v.r * 0.2); } },
  cornes(m, v, c) { for (const g of [-1, 1]) { m.courbe(JAUNE, v.x + g * 22, v.y - v.r * 0.9, v.x + g * 38, v.y - v.r * 1.15, v.x + g * 34, v.y - v.r * 1.5); m.rond(c, v.x + g * v.r * 1.25, v.y - 12, 15, 9); } },
  licorne(m, v) { m.ligne(JAUNE, v.x - 9, v.y - v.r, v.x, v.y - v.r - 48, v.x + 9, v.y - v.r); m.ligne(JAUNE, v.x - 5, v.y - v.r - 14, v.x + 6, v.y - v.r - 20); for (const [c, d] of [[ROUGE, 0], [BLEU, 9], [VERT, 18]]) m.courbe(c, v.x + 20 + d, v.y - v.r + 4, v.x + v.r + d, v.y - 12, v.x + v.r - 4 + d, v.y + 40); OREILLES.pointues(m, { ...v, r: v.r * 0.96 }, NOIR); },
  crete(m, v) { m.courbe(ROUGE, v.x - 18, v.y - v.r * 0.9, v.x - 16, v.y - v.r - 20, v.x - 5, v.y - v.r - 6, v.x, v.y - v.r - 24, v.x + 6, v.y - v.r - 6, v.x + 17, v.y - v.r - 18, v.x + 18, v.y - v.r * 0.9); },
  criniere(m, v) { const n = 13; m.courbe(JAUNE, ...Array.from({ length: n * 2 + 1 }, (_, i) => { const a = i / (n * 2) * PI2, r = v.r * (i % 2 ? 1.55 : 1.2); return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r]; }).flat()); },
  laine(m, v) { const n = 9; m.courbe(NOIR, ...Array.from({ length: n * 2 + 1 }, (_, i) => { const a = Math.PI + i / (n * 2) * Math.PI, r = v.r * (i % 2 ? 1.3 : 1.02); return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r]; }).flat()); OREILLES.tombantes(m, v, NOIR); },
  globes(m, v, c) { for (const g of [-1, 1]) m.rond(c, v.x + g * 20, v.y - v.r * 0.85, 15); v.yeux = [[v.x - 20, v.y - v.r * 0.85], [v.x + 20, v.y - v.r * 0.85]]; },
  rien() {},
};
// Un animal debout : tête, corps, bras, jambes, et ce qui le distingue.
const animal = (o) => (m) => {
  const v = visage(150, 105, 45), c = o.c ?? NOIR;
  m.rond(c, v.x, v.y, 45, 42); OREILLES[o.oreilles || 'rien'](m, v, c); MUSEAUX[o.nez || 'museau'](m, v);
  m.courbe(c, 122, 140, 106, 185, 112, 232, 150, 240, 188, 232, 194, 185, 178, 140); v.corps = [150, 192, 36, 40];
  v.bras = c; if (!o.ailes) for (const x of [130, 170]) m.courbe(c, x - 8, 238, x - 9, 262, x + (x < 150 ? -20 : 14), 266, x + 8, 262, x + 8, 238); else for (const x of [134, 166]) m.ligne(JAUNE, x, 239, x, 262, x - 9, 268, x, 262, x + 10, 268);
  if (o.ailes) { for (const g of [-1, 1]) m.courbe(c, 150 + g * 40, 160, 150 + g * 70, 195, 150 + g * 44, 220); v.bras = null; }
  if (o.queue) m.courbe(c, 190, 222, 232, 224, 238, 186, 226, 168);
  if (o.ventre !== undefined) m.plein(o.ventre, 150, 194, 26, 34, 11);
  if (o.taches) for (const [x, y, r] of [[128, 172, 11], [170, 205, 14], [136, 218, 8], [176, 86, 10]]) m.plein(o.taches === true ? NOIR : o.taches, x, y, r, r * 0.8, 5);
  if (o.rayures) for (const y of [165, 185, 205]) { m.ligne(o.rayures, 112, y, 134, y + 5); m.ligne(o.rayures, 188, y, 166, y + 5); }
  if (o.plus) o.plus(m, v);
  return v;
};
const humain = (o = {}) => (m) => {
  const v = visage(150, 100, 38); m.rond(NOIR, v.x, v.y, 36, 39); v.nez = true;
  const c = o.habit ?? BLEU; if (o.robe) m.ligne(c, 134, 140, 102, 228, 198, 228, 166, 140, 134, 140); else m.ligne(c, 126, 142, 118, 212, 182, 212, 174, 142, 126, 142);
  m.bloc(c, o.robe ? 122 : 122, o.robe ? 172 : 148, 56, o.robe ? 50 : 60, 12); v.corps = [150, 178, 26, 32]; v.bras = NOIR;
  for (const x of [136, 164]) m.ligne(NOIR, x, o.robe ? 228 : 212, x, 264, x + (x < 150 ? -13 : 13), 266);
  if (o.plus) o.plus(m, v); return v;
};
const chignon = (m, v) => { m.rond(NOIR, v.x, v.y - 48, 15, 13); m.courbe(NOIR, v.x - 36, v.y - 8, v.x - 22, v.y - 30, v.x, v.y - 34, v.x + 22, v.y - 30, v.x + 36, v.y - 8); for (const [x, y] of v.yeux) m.rond(BLEU, x, y, 11); m.ligne(BLEU, v.x - 4, v.yeux[0][1], v.x + 4, v.yeux[0][1]); v.lunettes = true; };
// Un objet auquel on donne un visage. Le tracé est libre, le visage se pose où il faut.
const objet = (x, y, r, tracer, plus = {}) => (m) => { const v = { ...visage(x, y, r), objet: true, bras: NOIR, corps: [x, y + r, r, r], ...plus }; tracer(m, v); return v; };
const roues = (m, y, ...x) => { for (const a of x) { m.rond(NOIR, a, y, 20); m.point(NOIR, a, y, 4); } };
const pattes = (m, y, x1 = 136, x2 = 164) => { for (const [x, g] of [[x1, -1], [x2, 1]]) m.ligne(NOIR, x, y, x, y + 26, x + g * 12, y + 27); };
const profil = (o) => (m) => { // grand animal à quatre pattes, vu de côté
  const v = visage(o.cou ? 92 : 88, o.cou ? 72 : 112, 27); v.mains = [[60, 180], [215, 190]]; v.haut = v.y - 24; v.corps = [170, 185, 50, 28]; v.yeux = [[v.x - 4, v.y - 7], [v.x + 10, v.y - 7]]; v.bouche = [v.x - 12, v.y + 11];
  const c = o.c; m.courbe(c, v.x + 24, v.y + 8, 112, 150, 118, 200, 150, 226, 200, 222, 228, 200, 262, 212, 288, 190, 250, 184, 214, 150, 170, 140, 138, 142, 122, v.y + 4, v.x + 18, v.y - 20, v.x - 10, v.y - 24, v.x - 34, v.y - 2, v.x - 30, v.y + 16, v.x, v.y + 20, v.x + 24, v.y + 8);
  for (const x of [142, 200]) m.ligne(c, x, 222, x - 2, 262, x + 16, 262, x + 16, 220); if (o.plus) o.plus(m, v); return v;
};
const nage = (dents) => (m) => {
  const v = visage(100, 150, 42); v.yeux = [[92, 132], [116, 130]]; v.bouche = [90, 170]; v.haut = 104; v.mains = [[70, 215], [205, 215]]; v.sol = 240; v.corps = [170, 155, 40, 25];
  m.courbe(BLEU, 40, 158, 70, 116, 130, 98, 190, 122, 236, 148); m.courbe(BLEU, 236, 158, 190, 196, 120, 208, 66, 188, 40, 158); m.ligne(BLEU, 234, 148, 276, 106, 264, 152, 278, 200, 234, 160); m.ligne(BLEU, 136, 100, 168, 58, 178, 114); m.courbe(BLEU, 146, 176, 172, 206, 190, 184);
  if (dents) { m.courbe(NOIR, 48, 162, 82, 182, 122, 168); m.ligne(NOIR, 60, 168, 66, 178, 73, 173, 80, 184, 88, 176, 96, 183, 103, 174, 110, 178, 116, 170); for (const x of [150, 160, 170]) m.courbe(BLEU, x, 132, x - 6, 148, x, 164); v.dents = true; } else for (const x of [160, 182, 204]) m.courbe(JAUNE, x, 130, x + 12, 150, x, 170);
  return v;
};
const QUI = [
  ['tour Eiffel', 'tour eiffel', objet(150, 108, 21, (m) => { m.courbe(NOIR, 144, 30, 136, 110, 112, 190, 70, 262); m.courbe(NOIR, 156, 30, 164, 110, 188, 190, 230, 262); m.ligne(NOIR, 150, 32, 150, 12); m.ligne(NOIR, 122, 84, 178, 84); m.ligne(NOIR, 106, 158, 194, 158); m.ligne(NOIR, 90, 214, 210, 214); m.courbe(NOIR, 104, 262, 120, 228, 150, 220, 180, 228, 196, 262); for (const [a, b, l] of [[164, 208, 36], [30 + 134, 208, -36]]) m.ligne(NOIR, 150 - l, a, 150 + l, b); }, { haut: 32, mains: [[88, 160], [212, 160]] })],
  ['réveil', 'reveil|horloge|pendule', objet(150, 145, 60, (m, v) => { m.rond(ROUGE, 150, 145, 74); m.rond(NOIR, 150, 145, 62); for (const g of [-1, 1]) { m.rond(JAUNE, 150 + g * 46, 66, 24, 17, Math.PI, PI2); m.ligne(JAUNE, 150 + g * 22, 66, 150 + g * 70, 66); } for (let i = 0; i < 12; i += 3) { const a = i / 12 * PI2; m.ligne(NOIR, 150 + Math.cos(a) * 60, 145 + Math.sin(a) * 60, 150 + Math.cos(a) * 49, 145 + Math.sin(a) * 49); } m.ligne(NOIR, 150, 145, 150, 104); m.ligne(NOIR, 150, 145, 178, 158); pattes(m, 214, 110, 190); for (const g of [-1, 1]) for (const k of [0, 1]) m.ligne(BLEU, 150 + g * (88 + k * 14), 74 - k * 6, 150 + g * (96 + k * 14), 96 + k * 4); v.r = 46; }, { haut: 60, mains: [[60, 185], [240, 185]] })],
  ['cactus', 'cactus', objet(150, 125, 34, (m) => { m.courbe(VERT, 118, 218, 114, 120, 126, 62, 150, 48, 174, 62, 186, 120, 182, 218); m.courbe(VERT, 116, 168, 84, 166, 74, 140, 78, 108, 94, 108, 94, 138, 116, 142); m.courbe(VERT, 184, 150, 216, 150, 226, 124, 222, 92, 206, 92, 206, 122, 184, 126); for (const [x, y] of [[134, 80], [164, 78], [134, 176], [166, 184], [150, 200], [84, 124], [214, 108]]) m.ligne(NOIR, x - 5, y - 4, x, y, x + 6, y - 4); m.ligne(ROUGE, 106, 218, 194, 218, 182, 266, 118, 266, 106, 218); m.bloc(ROUGE, 120, 224, 60, 38, 11); }, { haut: 48, mains: [[78, 106], [222, 92]], bras: null, sol: 266 })],
  ['pizza', 'pizza', objet(150, 140, 42, (m) => { m.courbe(JAUNE, 62, 84, 104, 66, 150, 60, 196, 66, 238, 84); m.courbe(JAUNE, 62, 84, 56, 98, 74, 104, 150, 86, 226, 104, 244, 98, 238, 84); m.ligne(NOIR, 72, 104, 150, 262, 228, 104); for (const [x, y, r] of [[102, 122, 13], [196, 124, 14], [150, 204, 12]]) { m.rond(ROUGE, x, y, r); m.plein(ROUGE, x, y, r - 2, r - 2, 6); } m.courbe(JAUNE, 94, 148, 96, 172, 103, 166); m.courbe(VERT, 134, 106, 142, 98, 150, 106); m.courbe(VERT, 170, 176, 178, 168, 184, 176); }, { haut: 62, mains: [[66, 170], [234, 170]] })],
  ['fantôme', 'fantome|revenant', objet(150, 110, 48, (m) => { m.courbe(NOIR, 88, 244, 82, 150, 100, 74, 150, 48, 200, 74, 218, 150, 212, 244, 192, 226, 171, 246, 150, 226, 129, 246, 108, 226, 88, 244); m.courbe(NOIR, 86, 160, 62, 158, 56, 142); m.courbe(NOIR, 214, 160, 238, 158, 244, 142); }, { haut: 48, mains: [[56, 142], [244, 142]], bras: null })],
  ['robot', 'robot|androide|cyborg', objet(150, 98, 42, (m, v) => { m.boite(NOIR, 104, 60, 92, 74); m.ligne(NOIR, 150, 60, 150, 40); m.plein(ROUGE, 150, 33, 8, 8, 5); m.boite(NOIR, 112, 146, 76, 72); m.ligne(NOIR, 142, 134, 142, 146); m.ligne(NOIR, 158, 134, 158, 146); m.rond(BLEU, 132, 168, 9); m.plein(VERT, 156, 168, 8, 8, 5); m.ligne(BLEU, 124, 196, 134, 188, 142, 204, 152, 188, 162, 202, 176, 192); for (const g of [-1, 1]) m.boite(NOIR, 150 + g * 24 - 10, 218, 20, 44); m.boite(NOIR, 94, 88, 10, 20); m.boite(NOIR, 196, 88, 10, 20); v.carre = true; }, { haut: 58, mains: [[84, 204], [216, 204]] })],
  ['pieuvre', 'poulpe|pieuvre|calamar|meduse|kraken', objet(150, 105, 50, (m) => { m.courbe(ROUGE, 98, 150, 88, 96, 112, 54, 150, 44, 188, 54, 212, 96, 202, 150); for (let i = 0; i < 6; i++) { const x = 100 + i * 20, g = i < 3 ? -1 : 1; m.courbe(ROUGE, x, 148, x + g * 8, 190, x + g * (34 - Math.abs(i - 2.5) * 5), 216, x + g * 22, 250, x + g * 40, 244); } for (const [x, y] of [[112, 184], [190, 184], [130, 200], [170, 200]]) m.point(NOIR, x, y, 3); }, { haut: 44, mains: [[66, 214], [234, 214]], bras: null })],
  ['escargot', 'escargot|limace', (m) => { const v = visage(84, 150, 24); v.yeux = [[70, 104], [100, 100]]; v.bouche = [78, 176]; v.haut = 92; v.mains = [[62, 210], [150, 236]]; v.sol = 236; v.corps = [170, 170, 50, 50]; m.courbe(VERT, 262, 236, 190, 236, 100, 236, 66, 212, 62, 164, 84, 146, 106, 164, 116, 206, 160, 220); m.ligne(VERT, 78, 148, 70, 112); m.ligne(VERT, 94, 148, 100, 108); m.courbe(VERT, 262, 236, 250, 222, 226, 214); const n = 34; m.poser(ROUGE, Array.from({ length: n }, (_, i) => { const a = 1.4 + i / n * PI2 * 2.6, r = 60 * (1 - i / n * 0.93); return [176 + Math.cos(a) * r, 164 + Math.sin(a) * r]; })); return v; }],
  ['requin', 'requin', nage(true)], ['poisson', 'poisson|dauphin|baleine|sardine|saumon|thon', nage(false)],
  ['dinosaure', 'dinosaure|dino|t rex|tyrannosaure|diplodocus|dragon|crocodile', profil({ c: VERT, plus(m) { m.ligne(ROUGE, 128, 134, 134, 116, 148, 136, 160, 116, 172, 137, 188, 120, 198, 143, 214, 130, 220, 156, 236, 148, 238, 174); m.bloc(VERT, 140, 160, 66, 44, 14); } })],
  ['girafe', 'girafe', profil({ c: JAUNE, cou: true, plus(m, v) { for (const x of [-6, 8]) { m.ligne(JAUNE, v.x + x, v.y - 22, v.x + x, v.y - 40); m.point(NOIR, v.x + x, v.y - 43, 4); } for (const [x, y] of [[112, 108], [128, 150], [160, 164], [190, 176], [152, 196], [212, 196]]) m.plein(ROUGE, x, y, 9, 8, 5); } })],
  ['tortue', 'tortue', (m) => { const v = visage(72, 168, 26); v.mains = [[72, 230], [220, 232]]; v.corps = [168, 170, 60, 40]; v.sol = 246; m.rond(VERT, 72, 168, 27, 25); m.courbe(VERT, 100, 206, 108, 140, 168, 104, 228, 140, 238, 206, 100, 206); m.ligne(JAUNE, 142, 150, 170, 132, 198, 150, 190, 182, 150, 182, 142, 150); m.ligne(JAUNE, 142, 150, 112, 158); m.ligne(JAUNE, 198, 150, 230, 160); m.ligne(JAUNE, 150, 182, 142, 206); m.ligne(JAUNE, 190, 182, 196, 206); for (const x of [120, 196]) m.courbe(VERT, x, 206, x, 240, x + 24, 240, x + 24, 206); m.ligne(VERT, 238, 202, 260, 212, 238, 212); return v; }],
  ['araignée', 'araignee', objet(150, 145, 46, (m) => { m.rond(NOIR, 150, 145, 50, 46); m.ligne(NOIR, 150, 99, 150, 4); for (const g of [-1, 1]) for (const k of [0, 1, 2, 3]) m.ligne(NOIR, 150 + g * 46, 128 + k * 13, 150 + g * 84, 92 + k * 26, 150 + g * 110, 134 + k * 34); }, { haut: 99, bras: null, mains: [[60, 180], [240, 180]] })],
  ['insecte', 'insecte|abeille|guepe|mouche|moustique|coccinelle|papillon|bourdon', (m) => { const v = visage(92, 140, 34); v.mains = [[86, 214], [196, 216]]; v.corps = [178, 156, 50, 32]; m.rond(NOIR, 92, 140, 34); m.rond(JAUNE, 176, 154, 54, 34); for (const x of [154, 176, 198]) m.courbe(NOIR, x, 122, x + 7, 154, x, 187); m.rond(BLEU, 160, 88, 22, 36); m.rond(BLEU, 200, 92, 20, 32); m.ligne(NOIR, 230, 154, 250, 156); for (const x of [80, 104]) { m.courbe(NOIR, x, 108, x - 4, 88, x - 14, 80); m.point(NOIR, x - 15, 78, 3); } for (const x of [150, 176, 202]) m.ligne(NOIR, x, 186, x - 6, 210); v.bras = null; return v; }],
  ['serpent', 'serpent|ver de terre|vipere|boa', (m) => { const v = visage(98, 88, 30); v.mains = [[70, 150], [200, 150]]; v.corps = [160, 200, 60, 40]; m.rond(VERT, 98, 88, 34, 28); for (const d of [0, 20]) m.courbe(VERT, 100 + d, 114, 116 + d, 150, 170, 160 - d * 0.2, 220 - d * 0.5, 176 + d * 0.3, 210 - d * 0.5, 212 - d * 0.5, 130, 218 - d * 0.6, 82 + d * 0.8, 240 - d * 0.5, 130, 262 - d * 0.6, 230, 262); for (const [x, y] of [[124, 146], [176, 166], [208, 194], [150, 214], [104, 238], [170, 256]]) m.plein(JAUNE, x, y, 7, 6, 4); m.ligne(ROUGE, 66, 98, 44, 104, 34, 98); m.ligne(ROUGE, 44, 104, 36, 112); v.bras = null; return v; }],
  ['crabe', 'crabe|homard|crevette', objet(150, 165, 44, (m) => { m.rond(ROUGE, 150, 170, 66, 44); m.plein(ROUGE, 150, 196, 40, 14, 7); for (const g of [-1, 1]) { m.courbe(ROUGE, 150 + g * 58, 148, 150 + g * 88, 130, 150 + g * 86, 100); m.rond(ROUGE, 150 + g * 88, 82, 24, 24, g > 0 ? -1 : -2.1, g > 0 ? 4.2 : 3.1); for (const k of [0, 1, 2]) m.ligne(ROUGE, 150 + g * (58 - k * 12), 190 + k * 8, 150 + g * (90 - k * 14), 214 + k * 12, 150 + g * (84 - k * 14), 240 + k * 6); } }, { haut: 126, bras: null, mains: [[62, 78], [238, 78]] })],
  ['hérisson', 'herisson|porc epic', animal({ c: NOIR, plus(m, v) { m.ligne(NOIR, ...Array.from({ length: 27 }, (_, i) => { const a = Math.PI * 0.95 + i / 26 * Math.PI * 1.1, r = i % 2 ? 72 : 50; return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r]; }).flat()); } })],
  ['chat', 'chats?|chaton|felin|matou', animal({ oreilles: 'pointues', nez: 'moustaches', queue: true, c: NOIR, ventre: ROUGE })],
  ['chien', 'chien|chiot|caniche|teckel|labrador', animal({ oreilles: 'tombantes', queue: true, taches: JAUNE })],
  ['lapin', 'lapin|lievre', animal({ oreilles: 'longues', nez: 'moustaches', ventre: ROUGE })],
  ['ours', 'ours|ourson|nounours|koala', animal({ oreilles: 'rondes', c: JAUNE, ventre: JAUNE })], ['panda', 'panda', animal({ oreilles: 'rondes', plus(m, v) { for (const [x, y] of v.yeux) m.rond(NOIR, x, y, 13, 15); m.bloc(NOIR, 112, 146, 76, 26, 7); } })],
  ['souris', 'souris|rat|hamster|rongeur|cochon d inde', animal({ oreilles: 'rondes', nez: 'moustaches', queue: true, ventre: JAUNE })],
  ['cochon', 'cochon|porc|sanglier', animal({ oreilles: 'pointues', nez: 'groin', c: ROUGE, queue: true })],
  ['vache', 'vache|taureau|boeuf|veau', animal({ oreilles: 'cornes', nez: 'mufle', taches: true, queue: true })],
  ['lion', 'lion', animal({ oreilles: 'criniere', nez: 'moustaches', c: NOIR, queue: true, ventre: JAUNE })], ['tigre', 'tigre|zebre', animal({ oreilles: 'rondes', nez: 'moustaches', c: ROUGE, rayures: NOIR, queue: true })],
  ['renard', 'renard|loup|ecureuil|raton', animal({ oreilles: 'pointues', c: ROUGE, queue: true, ventre: ROUGE })], ['singe', 'singe|gorille|chimpanze|ouistiti', animal({ oreilles: 'grandes', c: JAUNE, queue: true, ventre: JAUNE })],
  ['grenouille', 'grenouille|crapaud', animal({ oreilles: 'globes', nez: 'rien', c: VERT, ventre: VERT })], ['licorne', 'licorne|poney', animal({ oreilles: 'licorne', nez: 'mufle', queue: true })],
  ['cheval', 'cheval|ane|mule|chameau|lama', animal({ oreilles: 'longues', nez: 'mufle', c: JAUNE, queue: true })], ['mouton', 'mouton|chevre|agneau|brebis', animal({ oreilles: 'laine', plus(m) { m.courbe(NOIR, 104, 160, 92, 172, 104, 184, 92, 200, 106, 212, 100, 230, 122, 240); m.courbe(NOIR, 196, 160, 208, 172, 196, 184, 208, 200, 194, 212, 200, 230, 178, 240); } })],
  ['éléphant', 'elephant|mammouth', animal({ oreilles: 'grandes', nez: 'trompe', c: BLEU })],
  ['poule', 'poule|coq|poulet|poussin|dinde', animal({ oreilles: 'crete', nez: 'bec', ailes: true, ventre: JAUNE })], ['pingouin', 'pingouin|manchot', animal({ nez: 'bec', ailes: true, plus(m, v) { m.bloc(NOIR, 112, 152, 14, 76, 8); m.bloc(NOIR, 174, 152, 14, 76, 8); m.rond(NOIR, v.x, v.y - 2, 44, 41, Math.PI * 1.08, Math.PI * 1.92); m.plein(NOIR, v.x, v.y - 32, 27, 9, 5); } })],
  ['oiseau', 'canard|oiseau|pigeon|perroquet|mouette|flamant|hibou|chouette|corbeau|autruche|oie', animal({ nez: 'bec', ailes: true, c: BLEU, ventre: BLEU })],
  ['grand-mère', 'grand mere|mamie|meme|vieille|belle mere|tante', humain({ robe: true, habit: ROUGE, plus: chignon })],
  ['bonhomme de neige', 'bonhomme de neige|yeti', objet(150, 92, 34, (m, v) => { m.rond(NOIR, 150, 92, 35); m.rond(NOIR, 150, 188, 60, 58); m.ligne(ROUGE, 148, 96, 180, 104, 148, 104); for (const y of [160, 184, 208]) m.point(NOIR, 150, y, 4); m.courbe(VERT, 118, 126, 150, 136, 184, 124); m.ligne(VERT, 172, 130, 184, 164); }, { haut: 58, mains: [[62, 150], [238, 150]] })],
  ['extraterrestre', 'extraterrestre|alien|martien|monstre|zombie|momie', (m) => { const v = visage(150, 105, 46); m.courbe(VERT, 150, 152, 112, 128, 98, 84, 124, 54, 150, 48, 176, 54, 202, 84, 188, 128, 150, 152); for (const g of [-1, 1]) { m.courbe(VERT, 150 + g * 18, 52, 150 + g * 28, 28, 150 + g * 40, 22); m.point(VERT, 150 + g * 43, 21, 5); } m.courbe(VERT, 134, 150, 124, 200, 130, 234, 150, 238, 170, 234, 176, 200, 166, 150); m.bloc(VERT, 130, 166, 40, 60, 11); pattes(m, 238); v.corps = [150, 195, 22, 36]; v.bras = VERT; v.grands = true; return v; }],
  ['humain', 'pirate|vampire|dracula|sorciere|sorcier|magicien|roi|reine|prince|princesse|ninja|astronaute|cosmonaute|clown|facteur|boulanger|cuisinier|chef|policier|pompier|prof|professeur|docteur|medecin|dentiste|homme|femme|bebe|bonhomme|chevalier|cowboy|pere noel|president|coiffeur|serveur|barman|touriste|papi|papy|grand pere|mariee|surfeur|skieur|plombier|avocat|juge|super heros|geant|lutin|fee|ange|diable|statue|viking|gladiateur|romain|cavalier', humain()],
  ['hamburger', 'hamburger|burger|sandwich|kebab', objet(150, 104, 40, (m) => { m.courbe(JAUNE, 72, 138, 82, 82, 150, 60, 218, 82, 228, 138, 72, 138); for (const [x, y] of [[112, 82], [150, 72], [188, 84]]) m.ligne(JAUNE, x, y, x + 6, y + 3); m.courbe(VERT, 66, 146, 90, 158, 112, 146, 134, 158, 156, 146, 180, 158, 204, 146, 232, 152); m.boite(ROUGE, 74, 162, 152, 20); m.bloc(ROUGE, 76, 163, 148, 18, 6); m.courbe(JAUNE, 74, 190, 82, 222, 150, 226, 218, 222, 226, 190, 74, 190); }, { haut: 62, corps: [150, 176, 76, 8], mains: [[56, 210], [244, 210]] })],
  ['fruit', 'pomme|tomate|orange|citron|fraise|peche|cerise|melon|pasteque|fruit|patate|pomme de terre|oignon|citrouille|poire|avocats', objet(150, 145, 56, (m) => { m.courbe(ROUGE, 150, 84, 104, 74, 72, 126, 88, 196, 130, 222, 150, 214, 170, 222, 212, 196, 228, 126, 196, 74, 150, 84); m.courbe(NOIR, 150, 84, 152, 60, 160, 48); m.courbe(VERT, 156, 66, 182, 44, 204, 56, 182, 72, 156, 66); m.courbe(ROUGE, 94, 120, 92, 146, 100, 172); pattes(m, 220); }, { haut: 76, mains: [[58, 190], [242, 190]] })],
  ['banane', 'banane|carotte|frites?|saucisse|baguette|croissant|cornichon|concombre|courgette|asperge|poireau|aubergine|ananas|glace', objet(146, 120, 32, (m) => { m.courbe(JAUNE, 122, 40, 98, 110, 112, 190, 168, 236, 190, 222, 172, 176, 178, 110, 142, 38, 122, 40); m.ligne(NOIR, 122, 40, 128, 26, 140, 28, 142, 38); m.courbe(JAUNE, 128, 170, 142, 198, 166, 214); m.plein(NOIR, 178, 230, 8, 6, 4); pattes(m, 232, 146, 170); }, { haut: 34, mains: [[70, 170], [222, 168]] })],
  ['fromage', 'fromage|camembert|raclette|fondue|gruyere', objet(150, 170, 34, (m) => { m.ligne(JAUNE, 62, 150, 200, 88, 240, 128, 62, 150); m.ligne(JAUNE, 62, 150, 62, 218, 240, 206, 240, 128); for (const [x, y, r] of [[92, 178, 10], [214, 156, 12], [110, 204, 8], [208, 190, 7], [186, 112, 8]]) m.rond(JAUNE, x, y, r); }, { haut: 92, mains: [[44, 200], [256, 190]] })],
  ['gâteau', 'gateau|tarte|crepe|cupcake|muffin|donut|cookie', objet(150, 170, 38, (m) => { m.boite(JAUNE, 82, 138, 136, 84); m.courbe(ROUGE, 82, 138, 92, 158, 104, 140, 120, 160, 136, 140, 150, 158, 168, 140, 184, 160, 200, 140, 210, 156, 218, 138, 82, 138); for (const x of [112, 150, 188]) { m.ligne(BLEU, x, 136, x, 106); m.courbe(JAUNE, x, 104, x - 6, 94, x, 82, x + 6, 94, x, 104); } m.ligne(NOIR, 62, 224, 238, 224); }, { haut: 84, mains: [[60, 206], [240, 206]] })],
  ['verre', 'biere|verre|cocktail|vin|bouteille|cafe|the|tasse|theiere|shot|mug|soupe', objet(142, 160, 38, (m) => { m.ligne(NOIR, 92, 92, 100, 236, 186, 236, 194, 92); m.courbe(NOIR, 192, 118, 232, 116, 236, 176, 190, 192); m.courbe(NOIR, 90, 94, 84, 70, 110, 60, 126, 72, 146, 54, 166, 70, 192, 62, 202, 82, 194, 96, 168, 88, 142, 100, 116, 90, 90, 94); m.bloc(JAUNE, 100, 104, 88, 26, 8); m.bloc(JAUNE, 104, 202, 80, 30, 8); }, { haut: 58, mains: [[66, 206], [250, 212]] })],
  ['chaussette', 'chaussettes?|chaussures?|botte|pantoufle|basket|slip|pantalon', objet(140, 112, 30, (m) => { m.courbe(BLEU, 104, 56, 104, 170, 112, 204, 160, 236, 214, 240, 236, 214, 216, 188, 178, 172, 176, 56, 104, 56); m.ligne(ROUGE, 104, 72, 176, 72); m.ligne(ROUGE, 104, 86, 176, 86); m.courbe(ROUGE, 206, 190, 194, 214, 204, 240); m.courbe(ROUGE, 108, 184, 132, 186, 134, 216); }, { haut: 56, mains: [[72, 160], [212, 150]] })],
  ['téléphone', 'telephone|smartphone|portable|tele|television|ordinateur|ordi|ecran|console|radio|micro onde|frigo|refrigerateur|grille pain|machine|aspirateur|lave linge|imprimante|toilettes?|poubelle|valise|livre|lit|canape|fauteuil|chaise|table|porte|lampe|parapluie|boite|brosse|savon|cahier|stylo', objet(150, 128, 44, (m) => { m.courbe(NOIR, 96, 52, 150, 46, 204, 52, 210, 130, 204, 226, 150, 232, 96, 226, 90, 130, 96, 52); m.boite(BLEU, 104, 72, 92, 126); m.rond(NOIR, 150, 214, 8); m.ligne(NOIR, 138, 60, 162, 60); m.ligne(BLEU, 112, 186, 132, 186); m.ligne(BLEU, 168, 186, 188, 186); pattes(m, 232); }, { haut: 48, mains: [[60, 180], [240, 180]] })],
  ['soleil', 'soleil', objet(150, 145, 50, (m) => { m.rond(JAUNE, 150, 145, 56); for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; m.ligne(i % 2 ? ROUGE : JAUNE, 150 + Math.cos(a) * 68, 145 + Math.sin(a) * 68, 150 + Math.cos(a) * (i % 2 ? 88 : 98), 145 + Math.sin(a) * (i % 2 ? 88 : 98)); } }, { haut: 89, bras: null, mains: [[62, 210], [238, 210]] })],
  ['lune', 'lune|planete|terre', objet(134, 140, 38, (m) => { m.courbe(JAUNE, 176, 42, 100, 50, 62, 130, 84, 214, 160, 244, 196, 232, 150, 200, 136, 140, 148, 78, 176, 42); m.etoile(JAUNE, 226, 84, 14); m.etoile(JAUNE, 238, 170, 10); m.rond(JAUNE, 92, 176, 8); }, { x: 106, yeux: [[92, 122], [118, 122]], bouche: [106, 156], haut: 46, bras: null, mains: [[70, 220], [190, 236]] })],
  ['nuage', 'nuage|tornade|orage', objet(150, 140, 44, (m) => { m.courbe(BLEU, 78, 186, 44, 170, 50, 130, 86, 122, 96, 84, 140, 72, 172, 92, 206, 84, 232, 112, 226, 136, 256, 156, 238, 188, 78, 186); for (const x of [100, 134, 168, 202]) m.ligne(BLEU, x, 204, x - 8, 228); }, { haut: 74, bras: null, mains: [[50, 200], [250, 200]] })],
  ['arbre', 'arbre|sapin|chene|palmier|plante|champignon|salade|brocoli|chou', objet(150, 108, 42, (m) => { m.courbe(VERT, 126, 172, 82, 170, 68, 128, 92, 104, 88, 62, 134, 58, 154, 36, 190, 56, 216, 74, 210, 108, 232, 138, 206, 170, 174, 172); m.courbe(ROUGE, 132, 170, 136, 214, 118, 256); m.courbe(ROUGE, 170, 170, 166, 214, 184, 256); m.ligne(VERT, 90, 258, 212, 258); for (const [x, y] of [[96, 142], [200, 88], [198, 146]]) { m.rond(ROUGE, x, y, 7); } }, { haut: 42, mains: [[66, 190], [234, 190]] })],
  ['fleur', 'fleur|tournesol|rose|marguerite|tulipe', objet(150, 104, 36, (m) => { m.rond(JAUNE, 150, 104, 37); for (let i = 0; i < 9; i++) { const a = i / 9 * PI2; m.rond(ROUGE, 150 + Math.cos(a) * 55, 104 + Math.sin(a) * 55, 17); } m.courbe(VERT, 150, 176, 146, 220, 150, 266); m.courbe(VERT, 149, 232, 178, 204, 202, 210, 180, 232, 149, 232); }, { haut: 34, bras: null, mains: [[92, 220], [208, 214]] })],
  ['maison', 'maison|chateau|immeuble|hotel|bar|igloo|cabane|ecole|usine', objet(150, 170, 40, (m) => { m.boite(NOIR, 84, 132, 132, 116); m.ligne(ROUGE, 68, 136, 150, 62, 232, 136, 68, 136); m.bloc(ROUGE, 124, 98, 52, 34, 9); m.ligne(NOIR, 188, 92, 188, 62, 206, 62, 206, 108); m.courbe(NOIR, 198, 54, 206, 40, 196, 30, 206, 18); m.boite(BLEU, 134, 212, 32, 36); }, { haut: 62, yeux: [[116, 162], [184, 162]], bouche: [150, 190], mains: [[56, 210], [244, 210]] })],
  ['voiture', 'voiture|taxi|camion|bus|tracteur|train|moto|velo|trottinette|ambulance', objet(190, 172, 34, (m) => { m.courbe(ROUGE, 40, 214, 40, 170, 80, 156, 104, 112, 190, 108, 220, 152, 262, 170, 264, 214, 40, 214); m.ligne(BLEU, 92, 154, 112, 122, 146, 122, 146, 154, 92, 154); m.ligne(BLEU, 158, 154, 158, 120, 184, 120, 202, 152); roues(m, 218, 92, 214); m.plein(JAUNE, 256, 182, 7, 7, 4); m.ligne(ROUGE, 54, 184, 160, 184); }, { yeux: [[176, 136], [196, 136]], bouche: [226, 196], haut: 108, bras: null, mains: [[70, 190], [250, 200]], sol: 240 })],
  ['fusée', 'fusee|avion|helicoptere|soucoupe|bateau|sous marin|ovni', objet(150, 118, 28, (m) => { m.courbe(NOIR, 118, 208, 108, 120, 150, 26, 192, 120, 182, 208, 118, 208); m.rond(BLEU, 150, 118, 28); m.ligne(ROUGE, 114, 164, 82, 214, 118, 206); m.ligne(ROUGE, 186, 164, 218, 214, 182, 206); m.courbe(JAUNE, 128, 212, 134, 250, 150, 280, 166, 250, 172, 212); m.courbe(ROUGE, 140, 212, 150, 250, 160, 212); m.ligne(ROUGE, 128, 76, 172, 76); }, { haut: 28, bras: null, mains: [[80, 180], [220, 180]] })],
].map(([nom, mots, faire]) => ({ nom, faire, mots: new RegExp(`\\b(${mots})s?\\b`) }));

// ---------- ce qui lui arrive ----------
// quand : où l'accessoire se place dans l'ordre du dessin. tete : ce qu'il change au visage.
const lunettes = (m, v) => { for (const [x, y] of v.yeux) m.plein(NOIR, x, y, 12, 9, 4); m.ligne(NOIR, v.yeux[0][0] - 14, v.yeux[0][1] - 5, v.yeux[1][0] + 14, v.yeux[1][1] - 5); };
const AVEC = [
  ['colere', 'colere|enerve|furieu|fache|rage|grognon|mechant|ronchon', (m, v) => { const h = Math.max(24, v.haut - 8); for (const g of [-1, 1]) m.ligne(ROUGE, v.x + g * 26, h, v.x + g * 34, h - 14, v.x + g * 26, h - 18, v.x + g * 36, h - 24); }, { yeux: 'colere', bouche: 'triste' }],
  ['amour', 'amoureu|amour|romantique|drague|saint valentin|mari(e|age|ee)|bisou|seduc', (m, v) => { m.coeur(ROUGE, 52, 66, 20); m.coeur(ROUGE, 248, 52, 24); m.coeur(ROUGE, 262, 120, 13); }, { yeux: 'coeurs', bouche: 'rire', joues: true }],
  ['larmes', 'pleur|triste|chagrin|depri|melancoli|larme|seul|nostalg|perdu', (m, v) => { for (const [x, y] of v.yeux) { m.courbe(BLEU, x, y + 10, x - 6, y + 24, x, y + 30, x + 6, y + 24, x, y + 10); m.courbe(BLEU, x - 2, y + 40, x - 6, y + 50, x, y + 54, x + 5, y + 48, x - 2, y + 40); } m.courbe(BLEU, 104, 276, 150, 268, 200, 276, 150, 284, 104, 276); }, { bouche: 'triste' }],
  ['dodo', 'fatigu|dort|dormi|endormi|sieste|sommeil|matin|reveille|epuise|insomni|creve|paresseu|flemm|ronfl', (m, v) => { for (const [x, y, r] of [[222, 74, 8], [242, 50, 11], [264, 22, 14]]) m.ligne(BLEU, x - r, y - r, x + r, y - r, x - r, y + r, x + r, y + r); }, { yeux: 'fermes', bouche: 'baille' }],
  ['danse', 'dans(e|ant|eu)|disco|boite de nuit|discotheque|zumba|tango', (m) => { for (const [x, y, c] of [[42, 72, BLEU], [252, 62, ROUGE], [36, 176, VERT]]) { m.plein(c, x, y + 24, 7, 5, 3); m.ligne(c, x + 7, y + 24, x + 7, y, x + 20, y + 6); } m.rond(JAUNE, 262, 190, 16); m.ligne(JAUNE, 246, 190, 278, 190); m.ligne(JAUNE, 262, 174, 262, 206); }, { bouche: 'rire', bras: 'haut' }],
  ['plage', 'plage|vacances|ete\\b|bronz|surf|(mer|ile)\\b|palmier|bikini|camping|touriste|piscine|sable|canicule|chaud', (m, v) => { lunettes(m, v); m.rond(JAUNE, 262, 38, 20); for (let i = 1; i < 6; i++) { const a = Math.PI * 0.45 + i * 0.28; m.ligne(JAUNE, 262 + Math.cos(a) * 26, 38 + Math.sin(a) * 26, 262 + Math.cos(a) * 38, 38 + Math.sin(a) * 38); } m.courbe(JAUNE, 40, 274, 44, 210, 36, 160); for (const [x, y] of [[2, 158], [14, 138], [60, 138], [74, 162]]) m.courbe(VERT, 36, 160, (36 + x) / 2, y - 12, x, y + 6); m.courbe(BLEU, 6, 284, 40, 276, 74, 286, 110, 276, 146, 286, 182, 276, 218, 286, 254, 276, 292, 285); }, { sansYeux: true, bouche: 'rire' }],
  ['travail', 'travail|bureau|reunion|boulot|chomage|entretien|comptable|avocat|patron|president|impots|examen|ecole|prof', (m, v) => { const [x, y] = v.corps; m.ligne(ROUGE, x - 6, y - 40, x + 6, y - 40, x, y - 30, x + 8, y - 8, x, y, x - 8, y - 8, x, y - 30); m.ligne(NOIR, 20, 236, 282, 236); m.ligne(NOIR, 34, 236, 34, 284); m.ligne(NOIR, 268, 236, 268, 284); m.boite(BLEU, 202, 180, 66, 44); m.ligne(BLEU, 235, 224, 235, 236); m.ligne(BLEU, 212, 194, 246, 194); m.ligne(BLEU, 212, 206, 256, 206); m.boite(NOIR, 38, 214, 44, 20); m.ligne(NOIR, 40, 208, 80, 208); }, { bouche: 'droite' }],
  ['espace', 'astronaute|cosmonaute|espace|fusee|lune|mars|planete|alien|galaxie', (m, v) => { const r = Math.max(v.r * 1.5, 52); m.rond(BLEU, v.x, v.y - 4, r); m.courbe(BLEU, v.x - r * 0.75, v.y - r * 0.1, v.x - r * 0.62, v.y - r * 0.55, v.x - r * 0.3, v.y - r * 0.82); for (const [x, y, k] of [[34, 48, 13], [266, 60, 11], [44, 238, 10], [270, 214, 13]]) m.etoile(JAUNE, x, y, k); m.rond(ROUGE, 262, 132, 16); m.courbe(ROUGE, 236, 142, 262, 134, 290, 120); }, {}],
  ['dents', 'dentiste|dents?|brosse|carie|sourire', (m, v) => { m.boite(BLEU, 226, 60, 26, 44); for (const y of [66, 76, 86, 96]) m.ligne(BLEU, 210, y, 226, y); m.ligne(BLEU, 239, 104, 239, 214); m.rond(NOIR, 48, 84, 18); m.ligne(NOIR, 48, 102, 48, 176); m.etoile(JAUNE, v.bouche[0] - 26, v.bouche[1] - 14, 8); }, { bouche: 'dents' }],
  ['pirate', 'pirate|corsaire', (m, v) => { const y = v.haut + 6, r = Math.max(34, v.r); m.courbe(NOIR, v.x - r * 1.3, y, v.x - r * 0.6, y - 34, v.x, y - 44, v.x + r * 0.6, y - 34, v.x + r * 1.3, y, v.x, y - 8, v.x - r * 1.3, y); m.rond(NOIR, v.x, y - 24, 7); m.ligne(NOIR, v.x - 11, y - 10, v.x + 11, y - 17); const [a, b] = v.yeux[1]; m.plein(NOIR, a, b, 12, 11, 4); m.ligne(NOIR, v.x - v.r * 0.9, b - 20, a, b - 6, v.x + v.r * 0.95, b + 2); m.courbe(JAUNE, 226, 236, 246, 190, 238, 134); m.ligne(NOIR, 214, 206, 252, 216); }, { borgne: true, bouche: 'rire' }],
  ['course', 'course|court\\b|rapide|presse|vitesse|marathon|retard|sprint|formule 1|sport|fuit|ski|patin|roller|skate', (m, v) => { for (const [x, y, l] of [[8, 130, 38], [2, 160, 46], [10, 192, 36]]) m.ligne(ROUGE, 298 - x, y, 298 - x - l, y); const [x, y] = v.corps; m.rond(NOIR, x, y, 17); m.ligne(NOIR, x - 3, y - 8, x + 2, y - 10, x + 2, y + 10); m.courbe(BLEU, 250, 252, 264, 238, 276, 250, 264, 262, 288, 266); }, { bouche: 'dents' }],
  ['vole', 'vol(e|ant|ante|er)|ailes|ange\\b|fee\\b|parachute', (m, v) => { for (const g of [-1, 1]) { const [x, y] = v.corps, a = x + g * Math.max(v.corps[2], 30); m.courbe(BLEU, a, y - 10, a + g * 40, y - 60, a + g * 74, y - 52, a + g * 58, y - 26, a + g * 66, y - 10, a + g * 40, y, a + g * 36, y + 14, a, y + 6); } m.courbe(NOIR, 20, 270, 26, 254, 46, 250, 58, 260, 76, 256, 82, 272, 20, 270); m.courbe(NOIR, 214, 280, 222, 264, 242, 262, 254, 270, 270, 266, 278, 281, 214, 280); }, { bouche: 'rire', bras: 'rien' }],
  ['musique', 'batteu|musicien|rock|concert|guitar|chant(e|ant|eu)|orchestre|piano|dj|karaoke|rap\\b|star\\b', (m, v) => { m.rond(JAUNE, 150, 232, 40, 14); m.courbe(ROUGE, 110, 232, 112, 268, 150, 280, 188, 268, 190, 232); m.ligne(ROUGE, 114, 246, 128, 274, 142, 250, 158, 278, 172, 250, 184, 268); m.rond(JAUNE, 52, 176, 30, 9); m.ligne(NOIR, 52, 176, 52, 272); m.rond(JAUNE, 250, 180, 30, 9); m.ligne(NOIR, 250, 180, 250, 272); m.ligne(NOIR, 96, 172, 132, 222); m.ligne(NOIR, 206, 172, 168, 222); m.plein(BLEU, 262, 84, 7, 5, 3); m.ligne(BLEU, 269, 84, 269, 58, 283, 66); m.ligne(ROUGE, 34, 90, 34, 62, 52, 58, 52, 86); }, { bouche: 'rire' }],
  ['timide', 'timide|gene|honte|rougi|cache|discret', (m, v) => { m.courbe(NOIR, 236, 98, 252, 84, 262, 102, 250, 116, 250, 128); m.point(NOIR, 250, 142, 3); }, { yeux: 'cote', joues: true, bouche: 'petite' }],
  ['cuisine', 'cuisin|chef|boulang|patissi|restaurant|mange|repas|bbq|barbecue|faim|regime', (m, v) => { const y = v.haut + 4; m.courbe(NOIR, v.x - 26, y, v.x - 26, y - 20, v.x - 40, y - 34, v.x - 18, y - 48, v.x, y - 40, v.x + 18, y - 48, v.x + 40, y - 34, v.x + 26, y - 20, v.x + 26, y, v.x - 26, y); m.rond(NOIR, 252, 196, 26, 10); m.ligne(NOIR, 228, 200, 196, 212); m.courbe(ROUGE, 244, 180, 238, 164, 246, 150); m.courbe(ROUGE, 262, 180, 256, 164, 264, 150); }, { bouche: 'rire' }],
  ['froid', 'neige|froid|hiver|glac(e|on|ial)|banquise|polaire|noel|montagne', (m, v) => { const y = v.haut + 8, r = Math.max(28, v.r * 0.85); m.courbe(ROUGE, v.x - r, y, v.x - r * 0.7, y - 30, v.x, y - 42, v.x + r * 0.7, y - 30, v.x + r, y); m.ligne(ROUGE, v.x - r - 4, y, v.x + r + 4, y); m.plein(ROUGE, v.x, y - 48, 9, 8, 4); for (const [x, y2] of [[38, 60], [262, 92], [40, 190], [264, 210], [254, 26]]) { m.ligne(BLEU, x - 10, y2, x + 10, y2); m.ligne(BLEU, x - 5, y2 - 9, x + 5, y2 + 9); m.ligne(BLEU, x + 5, y2 - 9, x - 5, y2 + 9); } }, { bouche: 'dents' }],
  ['ivre', 'ivre|bourre|saoul|soul|alcool|biere|vin\\b|cocktail|bar\\b|apero|barman|gueule de bois|fete|soiree', (m, v) => { m.ligne(NOIR, 228, 150, 232, 206, 264, 206, 268, 150); m.bloc(JAUNE, 232, 168, 32, 36, 7); m.courbe(NOIR, 226, 152, 230, 138, 244, 146, 254, 134, 270, 142, 270, 154); for (const [x, y, r] of [[212, 60, 7], [228, 40, 5], [204, 34, 4]]) m.rond(BLEU, x, y, r); }, { yeux: 'spirale', joues: true, bouche: 'rire' }],
  ['roi', 'rois?\\b|reine|prince|princesse|royal|couronne', (m, v) => { const y = v.haut + 6, r = Math.max(26, v.r * 0.75); m.ligne(JAUNE, v.x - r, y, v.x - r - 4, y - 36, v.x - r / 2, y - 16, v.x, y - 42, v.x + r / 2, y - 16, v.x + r + 4, y - 36, v.x + r, y, v.x - r, y); m.plein(ROUGE, v.x, y - 10, 5, 5, 3); }, { bouche: 'rire' }],
  ['vampire', 'vampire|dracula|chauve souris', (m, v) => { const [x, y] = v.corps; for (const g of [-1, 1]) m.ligne(ROUGE, x + g * 22, y - 36, x + g * 46, y - 58, x + g * 40, y - 20, x + g * 70, y + 62, x + g * 30, y + 48); if (v.nez) m.ligne(NOIR, v.x - 34, v.y - 14, v.x - 18, v.y - 30, v.x, v.y - 14, v.x + 18, v.y - 30, v.x + 34, v.y - 14); }, { bouche: 'crocs' }],
  ['magie', 'sorci|magi|halloween|harry', (m, v) => { const y = v.haut + 8; m.ligne(NOIR, v.x - 26, y, v.x + 6, y - 66 < 6 ? 6 : y - 66, v.x + 26, y); m.rond(NOIR, v.x, y + 2, 48, 8); m.ligne(JAUNE, v.x - 20, y - 12, v.x + 22, y - 12); m.ligne(NOIR, 226, 226, 258, 150); m.etoile(JAUNE, 262, 134, 16); m.etoile(JAUNE, 232, 108, 7); }, { bouche: 'rire' }],
  ['ninja', 'ninja|karate|judo|samourai', (m, v) => { const y = v.y - v.r * 0.55; m.ligne(ROUGE, v.x - v.r, y, v.x + v.r, y, v.x + v.r + 26, y - 12); m.ligne(ROUGE, v.x + v.r, y, v.x + v.r + 28, y + 10); m.ligne(BLEU, 236, 232, 268, 98); m.ligne(NOIR, 228, 196, 256, 204); }, { yeux: 'colere', bouche: 'droite' }],
  ['heros', 'heros|sauve|masque', (m, v) => { const [x, y] = v.corps; m.courbe(ROUGE, x - 24, y - 40, x - 70, y + 30, x - 62, y + 62, x - 28, y + 46); m.courbe(ROUGE, x + 24, y - 40, x + 70, y + 30, x + 62, y + 62, x + 28, y + 46); m.etoile(JAUNE, x, y - 8, 17); }, { bouche: 'rire', bras: 'haut' }],
  ['pluie', 'pluie|parapluie|orage|mouille|douche|bain', (m, v) => { for (const [x, y] of [[30, 40], [62, 78], [28, 128], [272, 44], [244, 84], [274, 134], [40, 196], [262, 196]]) m.ligne(BLEU, x, y, x - 7, y + 20); m.courbe(BLEU, 60, 280, 150, 270, 240, 280, 150, 290, 60, 280); }, { bouche: 'triste' }],
  ['anniv', 'anniversaire|cadeau|ans\\b', (m, v) => { const y = v.haut + 6; m.ligne(ROUGE, v.x - 20, y, v.x, y - 44, v.x + 20, y); m.point(JAUNE, v.x, y - 48, 5); m.boite(ROUGE, 222, 212, 52, 46); m.ligne(JAUNE, 248, 212, 248, 258); m.ligne(JAUNE, 222, 234, 274, 234); m.courbe(JAUNE, 248, 212, 232, 196, 236, 208, 248, 212, 264, 196, 260, 208, 248, 212); }, { bouche: 'rire' }],
  ['peur', 'peur|panique|effraye|terrifie|stress|choque|surpris|angoiss', (m, v) => { for (const [x, y] of [[v.x - v.r - 16, v.y - v.r], [v.x + v.r + 16, v.y - v.r]]) m.courbe(BLEU, x, y, x - 5, y + 14, x, y + 19, x + 5, y + 14, x, y); m.ligne(ROUGE, 262, 40, 262, 84); m.point(ROUGE, 262, 100, 4); }, { yeux: 'ronds', bouche: 'cri', bras: 'haut' }],
  ['foot', 'foot|ballon|basket|tennis|rugby|golf|but\\b', (m) => { m.rond(NOIR, 244, 244, 24); m.ligne(NOIR, 244, 232, 255, 240, 251, 253, 237, 253, 233, 240, 244, 232); m.ligne(NOIR, 244, 232, 244, 220); m.ligne(NOIR, 255, 240, 267, 236); m.ligne(NOIR, 233, 240, 221, 236); }, { bouche: 'rire' }],
].map(([nom, mots, faire, tete]) => ({ nom, faire, tete, mots: new RegExp(`\\b(${mots})`) }));

export function lireSujet(mot) {
  const t = sans(mot), qui = QUI.map((q) => ({ q, i: t.search(q.mots) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  const autour = t.replace('bonhomme de neige', ''), avec = AVEC.filter((a) => a.mots.test(autour)), premier = qui[0] && qui[0].q;
  // Un second rôle n'est dessiné que si aucun accessoire ne le montre déjà (« une grand-mère pirate » n'est pas à côté d'un pirate).
  const second = qui.slice(1).find((x) => x.q.nom !== 'humain' && x.q !== premier && !avec.some((a) => a.mots.test((t.match(x.q.mots) || [''])[0])));
  return { qui: premier ? premier.nom : null, avec: avec.map((a) => a.nom), second: second ? second.q.nom : null };
}
// Ce que tous les joueurs IA savent dessiner, pour le demander à Claude.
export const SAIT_DESSINER = QUI.map((q) => q.nom).filter((n) => n !== 'humain');

function visageDe(m, v, tete) {
  const { yeux = 'points', bouche = 'sourire', joues, sansYeux, borgne } = tete, [bx, by] = v.bouche, l = Math.max(9, v.r * 0.36);
  if (!sansYeux) (borgne ? v.yeux.slice(0, 1) : v.yeux).forEach(([x, y], i) => {
    const g = i ? 1 : -1;
    if (yeux === 'coeurs') return m.coeur(ROUGE, x, y, 11);
    if (yeux === 'fermes') return m.courbe(NOIR, x - 9, y - 1, x, y + 5, x + 9, y - 1);
    if (yeux === 'spirale') return m.poser(NOIR, Array.from({ length: 14 }, (_, k) => [x + Math.cos(k * 0.9) * k * 0.75, y + Math.sin(k * 0.9) * k * 0.75]));
    if (v.lunettes) return m.point(NOIR, x, y, 2);
    if (v.grands) return m.plein(NOIR, x, y, 13, 17, 5);
    m.rond(NOIR, x, y, (yeux === 'ronds' ? 11 : 8) * (v.gros || 1), (yeux === 'ronds' ? 13 : 9) * (v.gros || 1)); if (v.cils && yeux === 'points') for (const k of [-5, 5]) m.ligne(NOIR, x + k, y - 9, x + k * 1.7, y - 16); m.point(NOIR, x + (yeux === 'cote' ? 4 : 0), y + (yeux === 'cote' ? 3 : 1), 2);
    if (yeux === 'colere') m.ligne(NOIR, x + g * 13, y - 19, x - g * 9, y - 9);
  });
  if (v.nez) m.courbe(NOIR, v.x, v.y, v.x + 6, v.y + 10, v.x - 1, v.y + 11);
  if (joues) for (const [x, y] of v.yeux) m.plein(ROUGE, x + (x < v.x ? -7 : 7), y + v.r * 0.45, 8, 5, 4);
  if (v.bec || v.dents && bouche === 'dents') return;
  if (bouche === 'triste') m.courbe(NOIR, bx - l, by + 6, bx, by - 3, bx + l, by + 6);
  else if (bouche === 'rire') m.courbe(ROUGE, bx - l, by - 3, bx - l * 0.6, by + 8, bx, by + 11, bx + l * 0.6, by + 8, bx + l, by - 3, bx - l, by - 3);
  else if (bouche === 'cri' || bouche === 'baille') m.rond(ROUGE, bx, by + 3, 7, bouche === 'cri' ? 11 : 8);
  else if (bouche === 'droite') m.ligne(NOIR, bx - l * 0.8, by + 2, bx + l * 0.8, by + 1);
  else if (bouche === 'petite') m.courbe(NOIR, bx - 6, by, bx, by + 4, bx + 6, by);
  else if (bouche === 'dents') { m.boite(NOIR, bx - l, by - 4, l * 2, 13); m.ligne(NOIR, bx - l, by + 2, bx + l, by + 2); for (const k of [-0.5, 0, 0.5]) m.ligne(NOIR, bx + l * k, by - 4, bx + l * k, by + 9); }
  else { m.courbe(NOIR, bx - l, by - 3, bx, by + 7, bx + l, by - 3); if (bouche === 'crocs') for (const g of [-1, 1]) m.ligne(NOIR, bx + g * l * 0.55, by + 2, bx + g * l * 0.4, by + 14, bx + g * l * 0.15, by + 5); }
}
function brasDe(m, v, tete) {
  if (v.bras === null || v.bras === undefined || tete.bras === 'rien') return; const [x, y, rx, ry] = v.corps, haut = tete.bras === 'haut';
  v.mains.forEach(([a, b], i) => { const g = i ? 1 : -1, px = x + g * rx * 0.98, py = v.objet ? y - ry * 0.25 : y - ry * 0.6, k = haut ? py - 62 : b; m.courbe(v.bras, px, py, (px + a) / 2 + g * 8, haut ? py - 14 : (py + k) / 2, a, k); m.rond(v.bras, a, k + (haut ? -6 : 6), 7); });
}
// Le soin ne fait pas tout : chacun a son coup de crayon (tremblement, taille, côté), et le moins doué oublie des détails.
export function dessiner(mot, talent = 0.7, hasard = Math.random) {
  const s = lireSujet(mot), m = new Main(0.6 + (1 - talent) * 5.5, hasard), q = QUI.find((x) => x.nom === s.qui) || QUI.find((x) => x.nom === 'humain');
  const avec = AVEC.filter((a) => s.avec.includes(a.nom)).slice(0, talent > 0.45 ? 2 : 1), tete = Object.assign({}, ...avec.map((a) => a.tete));
  // Deux joueurs IA ne font pas le même dessin : silhouette plus ou moins ronde, taille, place dans la feuille, encre préférée, décor.
  const taille = 0.74 + hasard() * 0.24, forme = 0.88 + hasard() * 0.24, large = Math.min(1, taille * forme), haut = Math.min(1, taille / forme), libre = 1 - large, vue = [large, haut, 150 * libre + (hasard() - 0.5) * 200 * libre, 150 * (1 - haut) + hasard() * 110 * (1 - haut)];
  m.vue = vue; const v = q.faire(m), encre = [NOIR, NOIR, BLEU, ROUGE, VERT, JAUNE][Math.floor(hasard() * 6)];
  for (const x of m.traits) if (x.c === NOIR && x.p.length >= (v.objet ? 6 : 20)) x.c = encre; if (v.bras === NOIR) v.bras = encre; // les détails du museau restent en noir
  { const g = 0.85 + hasard() * 0.3, [bx, by] = v.bouche, n = v.yeux.length; if (!v.nez && !v.lunettes) { v.yeux = v.yeux.map(([x, y], i) => [x + (i ? 1 : -1) * (g - 1) * 14, y]); v.r *= g; } v.gros = 0.8 + hasard() * 0.6; if (n && hasard() < 0.35) v.cils = true; v.bouche = [bx, by]; }
  if (!v.objet && !tete.bras && hasard() < 0.3) tete.bras = 'haut'; if (!tete.bouche && hasard() < 0.4) tete.bouche = 'rire'; if (!tete.yeux && hasard() < 0.2) tete.yeux = 'cote'; if (hasard() < 0.25) tete.joues = true;
  brasDe(m, v, tete); visageDe(m, v, tete); for (const a of avec) a.faire(m, v);
  // La touche personnelle : ce que ce dessinateur-là ajoute toujours quelque part.
  const [px, py, pr, ph] = v.corps, touche = Math.floor(hasard() * 7);
  if (touche === 0 && !v.objet) { m.ligne(ROUGE, px - 14, py - ph + 2, px - 14, py - ph + 16, px + 14, py - ph + 2, px + 14, py - ph + 16, px - 14, py - ph + 2); }
  else if (touche === 1) for (const [x, y] of [[30, 250], [268, 246]]) { m.ligne(VERT, x, 282, x, y + 8); for (let i = 0; i < 5; i++) { const a = i / 5 * PI2; m.rond(JAUNE, x + Math.cos(a) * 8, y + Math.sin(a) * 8, 5); } }
  else if (touche === 2) { m.ligne(ROUGE, 34, 118, 34, 142); m.point(ROUGE, 34, 154, 3); m.ligne(ROUGE, 48, 114, 48, 140); m.point(ROUGE, 48, 154, 3); }
  else if (touche === 3) m.plein([ROUGE, BLEU, VERT, JAUNE][Math.floor(hasard() * 4)], px, py, pr * 0.8, ph * 0.75, 8);
  else if (touche === 4) for (const [x, y] of [[36, 120], [266, 150], [28, 216]]) m.etoile(JAUNE, x, y, 9);
  else if (touche === 5) { m.courbe(BLEU, 252, 176, 262, 164, 270, 176, 280, 164, 290, 176); m.courbe(BLEU, 236, 196, 246, 184, 254, 196, 264, 184, 274, 196); }
  const autre = !avec.length && s.second && QUI.find((x) => x.nom === s.second);
  if (autre) { m.vue = [0.36, 0.36, 196, 186]; visageDe(m, autre.faire(m), {}); }
  m.vue = [1, 1, 0, 0]; const charge = avec.some((a) => ['plage', 'travail', 'musique', 'pluie', 'vole', 'larmes', 'espace'].includes(a.nom));
  if (!charge && hasard() < talent) { m.courbe(VERT, 14, 284, 80, 278, 150, 285, 220, 278, 288, 284); if (hasard() < 0.6) for (const x of [40, 262]) m.ligne(VERT, x - 6, 281, x - 9, 270, x, 280, x + 3, 268, x + 8, 281); }
  if (!avec.length && hasard() < talent) { if (hasard() < 0.5) { m.rond(JAUNE, 40, 40, 17); for (let i = 0; i < 5; i++) { const a = i * 0.45; m.ligne(JAUNE, 40 + Math.cos(a) * 24, 40 + Math.sin(a) * 24, 40 + Math.cos(a) * 36, 40 + Math.sin(a) * 36); } } else m.courbe(BLEU, 16, 62, 20, 44, 38, 40, 50, 28, 66, 40, 80, 46, 78, 62, 16, 62); }
  let t = m.traits; if (hasard() < 0.5) for (const x of t) for (let i = 0; i < x.p.length; i += 2) x.p[i] = 300 - x.p[i]; // l'autre profil
  if (talent < 0.5) t = t.filter((_, i) => i < 4 || hasard() > (0.5 - talent) * 0.45);
  if (talent < 0.35) for (const x of t) if (hasard() < 0.5) x.c = NOIR;
  let n = 0; return t.slice(0, 78).filter((x) => (n += x.p.length) <= 2400);
}

// Les traits envoyés par un téléphone, vérifiés, ou null s'ils sont faux.
export function lireTraits(l, max = 2400) {
  if (!Array.isArray(l) || l.length > 80) return null; let n = 0; const traits = [];
  for (const t of l) { if (!t || !Array.isArray(t.p) || ![0, 1, 2, 3, 4].includes(t.c)) return null; n += t.p.length; if (n > max || t.p.length % 2 || !t.p.every((x) => Number.isInteger(x) && x >= 0 && x <= 300)) return null; if (t.p.length) traits.push({ c: t.c, p: t.p }); }
  return traits;
}

// ---------- le jugement ----------
export function noter(traits) {
  let longueur = 0; const cases = new Set(), encres = {}; let g = 300, d = 0, h = 300, b = 0;
  for (const t of traits) for (let i = 0; i < t.p.length; i += 2) {
    const x = t.p[i], y = t.p[i + 1]; g = Math.min(g, x); d = Math.max(d, x); h = Math.min(h, y); b = Math.max(b, y);
    const a = i ? [t.p[i - 2], t.p[i - 1]] : [x, y], l = Math.hypot(x - a[0], y - a[1]), n = Math.max(1, Math.ceil(l / 10)); longueur += l; encres[t.c] = (encres[t.c] || 0) + l;
    for (let k = 1; k <= n; k++) cases.add(Math.min(14, Math.floor((a[0] + (x - a[0]) * k / n) / 20)) * 15 + Math.min(14, Math.floor((a[1] + (y - a[1]) * k / n) / 20)));
  }
  if (!cases.size) return 0;
  const plafond = (x, m) => Math.min(1, x / m), couleurs = Object.values(encres).filter((l) => l > 40).length, brouillon = Math.max(0, longueur / (cases.size * 20) - 3.5); // repasser dix fois au même endroit n'est pas du soin
  return Math.max(0, 25 * plafond(longueur, 3200) + 25 * plafond(traits.length, 32) + 15 * plafond(couleurs, 4) + 25 * plafond(cases.size, 105) + 10 * plafond(Math.max(0, (d - g) * (b - h)), 48000) - 20 * Math.min(1, brouillon / 3));
}
// Le vote d'un joueur IA : le meilleur dessin d'après les notes, à ses goûts près. Jamais le sien.
export function voter(id, dessins, notes, hasard = Math.random) {
  const gout = () => (hasard() + hasard() + hasard() - 1.5) * 14;
  return dessins.filter((x) => x.id !== id).map((x) => [x.id, (notes && notes[x.id] !== undefined ? notes[x.id] : noter(x.traits)) + gout()]).sort((a, b) => b[1] - a[1])[0][0];
}

// ---------- le dessin en image ----------
const COULEURS = [[16, 35, 31], [255, 106, 77], [47, 143, 208], [47, 158, 107], [224, 160, 0]], CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function enImage(traits, taille = 300) {
  const px = Buffer.alloc((taille * 3 + 1) * taille, 250), k = taille / 300, r = 2.5 * k;
  for (let y = 0; y < taille; y++) px[y * (taille * 3 + 1)] = 0;
  for (const t of traits) for (let i = 0; i < t.p.length; i += 2) {
    const x1 = t.p[i] * k, y1 = t.p[i + 1] * k, x0 = i ? t.p[i - 2] * k : x1, y0 = i ? t.p[i - 1] * k : y1, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r - 1)); y <= Math.min(taille - 1, Math.max(y0, y1) + r + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r - 1)); x <= Math.min(taille - 1, Math.max(x0, x1) + r + 1); x++) {
      const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)), a = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(x - x0 - u * dx, y - y0 - u * dy))); if (!a) continue;
      const o = y * (taille * 3 + 1) + 1 + x * 3; for (let c = 0; c < 3; c++) px[o + c] = Math.round(px[o + c] * (1 - a) + COULEURS[t.c][c] * a);
    }
  }
  const morceau = (nom, d) => { const b = Buffer.concat([Buffer.from(nom), d]), l = Buffer.alloc(4), f = Buffer.alloc(4); let c = 0xffffffff; for (const o of b) c = CRC[(c ^ o) & 255] ^ (c >>> 8); l.writeUInt32BE(d.length); f.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([l, b, f]); };
  const tete = Buffer.alloc(13); tete.writeUInt32BE(taille, 0); tete.writeUInt32BE(taille, 4); tete[8] = 8; tete[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), morceau('IHDR', tete), morceau('IDAT', deflateSync(px)), morceau('IEND', Buffer.alloc(0))]);
}
