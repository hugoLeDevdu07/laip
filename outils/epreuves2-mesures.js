// L'équilibre de la deuxième série d'épreuves, mesuré par des mains simulées. node outils/epreuves2-mesures.js [essais]
import { E, compterMoutons, crepes, roulerRobot, sauter, toucher, viser } from '../lib/epreuves2-robots.js';
import { fileURLToPath } from 'node:url';
export const moy = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1);
const g = () => 1 + Math.floor(Math.random() * 1e9), fois = (n, f) => Array.from({ length: n }, f);
// Un stand entier. mains : l'habileté de chacun ; options : { aveugle, or, assiettes } pour chacun.
export function standEntier(mains, palier = 0, options = [], secondes = 40) {
  const G = E.galerie(g(), mains.length, palier), tombes = {}, B = mains.map((a, i) => ({ a, x: 80, y: 45, o: options[i] || {}, points: 0, tirs: 0, eu: {} })); let ors = 0;
  for (const b of B) viser(b, G, tombes, 0, b.o);
  for (let s = 0; s < secondes; s += 0.05) for (const b of B) {
    if (s < b.tir) continue; const c = b.cible; if (c) { b.x = c.x; b.y = c.y; b.tirs++; }
    if (c && E.debout(tombes, c, s) && toucher(b)) { tombes[c.i] = [0, s]; b.points = Math.max(0, b.points + E.CIBLES[c.quoi]); b.eu[c.quoi] = (b.eu[c.quoi] || 0) + 1; if (c.quoi === 'or') ors++; viser(b, G, tombes, s + (c.quoi === 'mouffette' ? E.TIR.pue : 0), b.o); } else viser(b, G, tombes, s, b.o);
  }
  return { points: B.map((b) => b.points), tirs: moy(B.map((b) => b.tirs)), eu: B.map((b) => b.eu), ors };
}
// Une cour entière, barbouillée par des robots. options : { chasse } dit s'il court après les pots.
export function courEntiere(mains, palier = 0, options = [], secondes = 40) {
  const n = mains.length, P = E.pots(g(), n), pris = {}, G = E.grille(); let boucles = 0; const eu = mains.map(() => 0), B = mains.map((a, i) => { const [x, y, cap] = E.departRouleau(i, n); return { a, x, y, cap }; });
  for (let s = 0; s < secondes; s += 0.1) B.forEach((b, i) => {
    const { x, y } = b; roulerRobot(b, G, i + 1, E.potsA(P, pris, s), s, 0.1, options[i]); const p = E.potsA(P, pris, s).find((q) => Math.hypot(q.x - b.x, q.y - b.y) < E.COUR.prend); if (p) { pris[p.i] = 1; eu[i]++; } boucles += E.barbouiller(G, x, y, b.x, b.y, i + 1, !!p, null, b.boost).length;
  });
  const c = E.compter(G); return { points: B.map((_, i) => c[i + 1] || 0), pots: eu, boucles };
}
export const MAINS2 = {
  crepe: { habile: (p) => crepes(g(), p, 40, 0.85), moyenne: (p) => crepes(g(), p, 40, 0.5), maladroite: (p) => crepes(g(), p, 40, 0.2), aveugle: (p) => crepes(g(), p, 40, 0.5, { aveugle: true }) },
  liane: { habile: (p) => sauter(g(), p, 40, 0.85), moyenne: (p) => sauter(g(), p, 40, 0.5), maladroite: (p) => sauter(g(), p, 40, 0.2), 'sans arrêt': (p) => sauter(g(), p, 40, 0.5, { partout: true }) },
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const K = +process.argv[2] || 200, T = {}, colonne = (f) => Object.fromEntries([0, 1, 2].map((p) => { const r = fois(K, () => f(p).n), m = moy(r); return [`palier ${p}`, `${m.toFixed(0)} ± ${Math.sqrt(moy(r.map((x) => (x - m) ** 2))).toFixed(0)}`]; }));
  for (const fam in MAINS2) for (const q in MAINS2[fam]) T[`${fam}, main ${q}`] = colonne(MAINS2[fam][q]);
  for (const n of [2, 4, 8, 12]) { T[`tir, ${n} moyens`] = colonne((p) => ({ n: moy(standEntier(Array(n).fill(0.5), p).points) })); }
  console.table(T);
  for (const a of [0.2, 0.5, 0.85]) console.log(`Crêpe, main ${a}, toujours bas / moyen / haut :`, [0, 1, 2].map((h) => { const r = fois(K * 2, () => crepes(g(), 0, 40, a, { haut: h })); return `${moy(r.map((x) => x.n)).toFixed(0)} (${moy(r.map((x) => x.k)).toFixed(1)} servies, ${moy(r.map((x) => x.r)).toFixed(1)} perdues)`; }).join(' | '));
  const duel = (f, o1, o2, m = [0.5, 0.5, 0.5, 0.5]) => { const r = fois(K, () => f(m, 0, [o1, o2, o1, o2]).points); return [moy(r.map((x) => (x[0] + x[2]) / 2)).toFixed(1), moy(r.map((x) => (x[1] + x[3]) / 2)).toFixed(1)].join(' / '); };
  console.log('Tir, viser le canard d’or contre l’ignorer :', duel(standEntier, {}, { or: false })); console.log('Tir, les assiettes contre les canards seuls :', duel(standEntier, {}, { assiettes: false })); console.log('Tir, choisir contre tirer sur tout :', duel(standEntier, {}, { aveugle: true }));
  const x = fois(K, () => standEntier([0.5, 0.5, 0.5, 0.5])); console.log('Tir : tirs par joueur', moy(x.map((r) => r.tirs)).toFixed(1), ', canards d’or pris', moy(x.map((r) => r.ors)).toFixed(1), 'sur 3');
  for (const n of [2, 4, 8, 12]) { const r = fois(Math.ceil(K / 4), () => courEntiere(Array(n).fill(0.5))); console.log(`Barbouillage à ${n} : ${moy(r.map((q) => moy(q.points))).toFixed(0)} carreaux chacun, ${moy(r.map((q) => moy(q.pots))).toFixed(1)} pots`); }
  console.log('Barbouillage, courir aux pots contre les ignorer :', duel(courEntiere, {}, { chasse: false }));
  for (const q of ['jamais', 'toujours']) console.log(`Barbouillage, boost au bon moment contre ${q} :`, duel(courEntiere, {}, { boost: q })); console.log('Barbouillage, boost toujours contre jamais :', duel(courEntiere, { boost: 'toujours' }, { boost: 'jamais' }));
  for (const [nom, f] of [['Tir', standEntier], ['Barbouillage', courEntiere]]) { const h = fois(K, () => f([0.85, 0.45, 0.45, 0.45]).points); console.log(nom + ', le plus habile gagne :', moy(h.map((p) => +(p[0] === Math.max(...p)))).toFixed(2)); }
  for (const p of [0, 1, 2]) { const r = fois(K, () => { const t = E.troupeau(g(), p); return { t, a: [0.2, 0.5, 0.85].map((a) => Math.abs(compterMoutons(t, a, p) - t.bon)) }; }); console.log(`Moutons, manche ${p + 1} : ${moy(r.map((q) => q.t.bon)).toFixed(1)} blancs sur ${moy(r.map((q) => q.t.betes.length)).toFixed(1)}, ${moy(r.map((q) => q.t.fin)).toFixed(1)} s, écart maladroit / moyen / habile ${[0, 1, 2].map((i) => moy(r.map((q) => q.a[i])).toFixed(1)).join(' / ')}`); }
}
