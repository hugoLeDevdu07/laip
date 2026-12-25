// Des mains simulées pour la deuxième série d'épreuves : les joueurs IA, et les mesures d'équilibre (outils/epreuves2-mesures.js).
// Chacune joue vraiment l'épreuve, avec les règles des téléphones (public/epreuves2.js). `film` : ce que son téléphone aurait envoyé à la télé, dix fois par seconde. a : l'habileté, de 0 à 1.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const boite = vm.createContext({});
for (const f of ['attention', 'epreuves', 'epreuves2']) vm.runInContext(readFileSync(new URL(`../public/${f}.js`, import.meta.url), 'utf8'), boite);
export const E = boite.Epreuves;
const PAS = 0.05, bruit = (e) => (Math.random() + Math.random() + Math.random() - 1.5) * e, borne = E.borne, rondi = (x) => Math.round(x * 1000) / 1000;

// ---------- Le stand de tir : on se dispute les cibles, donc les robots y jouent en direct ----------
const REUSSITE = { canard: (a) => 0.5 + 0.42 * a, assiette: (a) => 0.24 + 0.24 * a, or: (a) => 0.16 + 0.36 * a, mouffette: (a) => 0.5 + 0.42 * a };
// Choisit la prochaine cible. aveugle : la première venue, mouffettes comprises. b.tir : l'instant du coup.
export function viser(b, G, tombes, s, { aveugle = false, or = true, assiettes = true } = {}) {
  const lent = 0.62 + (1 - b.a) * 0.75 + Math.random() * 0.45, l = E.cibles(G, s + lent).filter((c) => c.x > 6 && c.x < 154 && E.debout(tombes, c, s + lent)); b.de = [b.x, b.y]; b.t0 = s; b.tir = s + lent; if (!l.length) { b.cible = null; return; }
  const note = (c) => -Math.hypot(c.x - b.x, c.y - b.y) * 0.5 + Math.random() * 22 + (aveugle ? 0 : c.quoi === 'mouffette' ? (Math.random() < 0.04 + (1 - b.a) * 0.1 ? 0 : -999) : c.quoi === 'or' ? (or ? 60 : -999) : c.quoi === 'assiette' ? (assiettes ? 6 : -999) : 0);
  b.cible = l.map((c) => [note(c), c]).sort((p, q) => q[0] - p[0])[0][1];
}
export const toucher = (b) => !!b.cible && Math.random() < REUSSITE[b.cible.quoi](b.a);
export function mire(b, s) { if (!b.cible) return [b.x, b.y]; const k = borne((s - b.t0) / Math.max(0.2, (b.tir - b.t0) * 0.85), 0, 1), q = k * k * (3 - 2 * k); return [b.de[0] + (b.cible.x - b.de[0]) * q, b.de[1] + (b.cible.y - b.de[1]) * q]; }

// ---------- La crêpe volante ----------
// haut : la hauteur visée (0, 1, 2), ou null pour changer au gré de l'humeur. audace : de 0 à 1.
export function crepes(graine, palier, secondes, a, { haut = null, audace = 0.5, aveugle = false } = {}) {
  const C = E.poele(graine, palier), film = []; let x = 0, i = 0, quand = null, erreur = 0, but = 0, k = 0;
  const choix = () => { k = haut ?? (Math.random() < 0.25 + 0.3 * (1 - audace) ? 0 : Math.random() < 0.65 - 0.3 * audace ? 1 : 2); if (Math.random() < (1 - a) * 0.3) k = borne(k + (Math.random() < 0.5 ? 1 : -1), 0, 2); quand = 1 + 0.02 + bruit(0.08 + (1 - a) * 0.5); }; choix();
  for (let s = 0; s < secondes; s += PAS, i++) {
    if (C.etat === 'cuit' && (aveugle ? Math.random() < 0.06 : C.c[C.face] >= quand)) { C.lancer(s, [0.2, 0.55, 0.9][k]); if (C.saut) { const d = Math.abs(C.saut.vers - C.saut.de); erreur = bruit((0.12 + (1 - a) * 0.62) * (0.3 + d + 0.15 * C.saut.k)); but = C.saut.vers; } }
    if (C.etat === 'vole') { const v = s - C.a > 0.22 + (1 - a) * 0.12 ? but + erreur : x; if (!aveugle) x += borne(v - x, -2.4 * PAS, 2.4 * PAS); } else x += (0 - x) * 0.06;
    const q = C.avancer(s, PAS, x); if (q === 'rattrapee' || q === 'nouvelle') choix();
    if (i % 2 === 0) film.push([C.z, C.x, x, C.points, codeCrepe(C)].map(rondi));
  }
  return { n: C.points, k: C.crepes, r: C.perdues, ms: C.ms, film };
}
// La cuisson des deux faces et l'état, en un seul nombre : le téléphone fait le même calcul (public/epreuves2-jeu.js).
export const codeCrepe = (C) => ['cuit', 'vole', 'sol', 'sert'].indexOf(C.etat) + 4 * (Math.min(14, Math.round(C.c[0] * 8)) + 15 * Math.min(14, Math.round(C.c[1] * 8)));

// ---------- La liane ----------
// partout : saute sans arrêt. dort : ne saute jamais.
export function sauter(graine, palier, secondes, a, { partout = false, dort = false } = {}) {
  const J = E.sauteur(graine, secondes, palier), film = []; let but = null, k = -1, i = 0;
  for (let s = 0; s < secondes; s += 0.02, i++) {
    J.avancer(s); const p = J.T[J.k];
    if (partout) J.sauter(s); else if (p && !dort) { if (k !== J.k) { k = J.k; const dur = p.genre === 'normal' ? 1 : 1.7; but = p.t - E.LIANE.air / 2 + bruit((0.07 + (1 - a) * 0.3) * dur) + (p.genre === 'vite' ? 1 : p.genre === 'lent' ? -1 : 0) * (1 - a) * 0.07; } if (s >= but && s < p.t) { J.sauter(s); but = 1e9; } }
    if (i % 5 === 0) film.push([J.sauts, J.auSol(s) ? 1 : J.abri ? 2 : 0, J.points, J.serie]);
  }
  return { n: J.points, b: J.bons, p: J.mieux, c: J.chutes, ms: J.ms, film };
}

export const compterMoutons = (T, a, palier) => Math.max(0, T.bon + Math.round(bruit((0.7 + (1 - a) * 3.4) * (0.9 + 0.65 * palier)) - (1 - a) * 0.8 * palier));

// ---------- Le grand barbouillage : les robots roulent en direct ----------
// Où aller : il imagine quelques trajets, tout droit ou en boucle, et garde celui qui rapporte le plus de carreaux par seconde. Plus il est habile, plus il en imagine.
// chasse : court après les pots. boucle : la part des trajets en boucle qu'il imagine. aveugle : prend le premier venu.
export function viserCour(b, G, k, pots, s, { chasse = true, boucle = 0.5, aveugle = false } = {}) {
  const { L, H } = E.COUR, n = aveugle ? 1 : 1 + Math.round(13 * b.a), aussi = () => (9 + Math.random() * 24) * (Math.random() < 0.5 ? 1 : -1); let m = -1e9, route = [[L / 2, H / 2]];
  const juger = (r) => { const g = G.slice(); let x = b.x, y = b.y, d = 0; for (const [p, q] of r) { d += Math.hypot(p - x, q - y); for (let z = 1, e = Math.ceil(Math.hypot(p - x, q - y) / 9); z <= e; z++) E.trainee(g, x + (p - x) * (z - 1) / e, y + (q - y) * (z - 1) / e, x + (p - x) * z / e, y + (q - y) * z / e, k); x = p; y = q; } const boucles = E.remplirBoucle(g, k).length; let v = 0; for (let i = 0; i < g.length; i++) if (g[i] === k && G[i] !== k) v++; return (v - boucles * 0.25) / (d + 3); }; // une boucle se fait parfois couper
  for (let i = 0; i < n;) {
    let r; if (Math.random() < boucle) { const l = aussi(), h = aussi() * 0.8, x = b.x + l, y = b.y + h; if (x < 3 || x > L - 3 || y < 3 || y > H - 3) { i += 0.2; continue; } r = Math.random() < 0.5 ? [[x, b.y], [x, y], [b.x, y], [b.x, b.y]] : [[b.x, y], [x, y], [x, b.y], [b.x, b.y]]; }
    else { const x = 3 + Math.random() * (L - 6), y = 3 + Math.random() * (H - 6), d = Math.hypot(x - b.x, y - b.y); if (d < 9 || d > 40) { i += 0.2; continue; } r = [[x, y]]; }
    i++; const v = aveugle ? 0 : juger(r); if (v > m) { m = v; route = r; }
  }
  if (chasse) for (const p of pots) if (Math.hypot(p.x - b.x, p.y - b.y) < 24 && Math.random() < 0.6) route = [[p.x, p.y]];
  b.route = route; b.jusque = s + 12;
}
// boost : 'jamais', 'toujours', ou, par défaut, pour traverser sa couleur et fermer une boucle.
export function roulerRobot(b, G, k, pots, s, dt, o) {
  while (b.route && b.route.length && Math.hypot(b.route[0][0] - b.x, b.route[0][1] - b.y) < 2.6) b.route.shift();
  if (!b.route || !b.route.length || s > b.jusque) viserCour(b, G, k, pots, s, o); const but = b.route[0];
  const R = { x: b.x, y: b.y, a: b.cap, jauge: b.jauge, boost: b.boost }, d = Math.hypot(but[0] - b.x, but[1] - b.y), q = (o && o.boost) || 'malin', veut = q === 'toujours' || (q === 'malin' && d > 7 && (b.boost || (R.jauge ?? 1) > 0.6) && (b.route.length === 1 || G[E.carreau(b.x + Math.cos(b.cap) * 5, b.y + Math.sin(b.cap) * 5)] === k)); for (let r = dt; r > 0.001; r -= 0.05) E.rouler(R, G, k, Math.atan2(but[1] - R.y, but[0] - R.x) + bruit((1 - b.a) * 0.9), Math.min(0.05, r), o && o.palier, veut);
  b.x = R.x; b.y = R.y; b.cap = R.a; b.jauge = R.jauge; b.boost = R.boost;
}
