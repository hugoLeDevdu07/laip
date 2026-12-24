// L'équilibre des épreuves de la nuit, mesuré par des mains simulées : habile, moyenne, pressée, et une qui joue sans regarder.
// node outils/epreuves-mesures.js [essais]
import { E, pecher, place, planifier, servir, voler } from '../lib/epreuves-robots.js';
import { fileURLToPath } from 'node:url';
export const moy = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1);
const g = () => 1 + Math.floor(Math.random() * 1e9);
export const MAINS = {
  peche: { habile: (p) => pecher(g(), p, 40, 0.85), moyenne: (p) => pecher(g(), p, 40, 0.5), 'pressée': (p) => pecher(g(), p, 40, 0.5, { ferreTout: true }), aveugle: (p) => pecher(g(), p, 40, 0.5, { ferreTout: true, presse: true }) },
  biere: { habile: (p) => servir(g(), p, 40, 0.85), moyenne: (p) => servir(g(), p, 40, 0.5), 'pressée': (p) => servir(g(), p, 40, 0.5, { droit: true }), aveugle: (p) => servir(g(), p, 40, 0.5, { droit: true, bacle: true }) },
  ballon: { habile: (p) => voler(g(), p, 30, 0.85), moyenne: (p) => voler(g(), p, 30, 0.5), 'pressée': (p) => voler(g(), p, 30, 0.2), aveugle: (p) => voler(g(), p, 30, 0.5, { aveugle: true }) },
};
// Une île entière, disputée par des robots. Rend les points de chacun, et qui a eu le grand coffre.
export function ileEntiere(mains, palier = 0, options = [], secondes = 42) {
  const n = mains.length, I = E.ile(g(), n, palier), pris = {}, B = mains.map((a, i) => { const [x, y] = E.depart(i, n); return { a, x, y, o: options[i] || {}, points: 0, barils: 0, ...(options[i] && 'grand' in options[i] ? { grand: options[i].grand } : {}) }; });
  for (const b of B) planifier(b, I, pris, 0, b.o); let as = -1;
  for (let t = 0; t < secondes; t += 0.1) for (const b of B) {
    if (t < (b.sonne || 0)) continue; if (b.cible && b.cible.i in pris) { planifier(b, I, pris, t, b.o); continue; }
    if (t >= E.ILE.grandA && b.grand !== false && !b.vuGrand && !(-1 in pris)) { b.vuGrand = true; planifier(b, I, pris, t, b.o); continue; }
    if (b.cible && t < b.t2) continue; const o = b.cible;
    if (o) { pris[o.i] = 1; b.points = Math.max(0, b.points + E.ENFOUIS[o.quoi].points); if (o.i === -1) as = B.indexOf(b); if (o.quoi === 'baril') { b.barils++; b.x = o.x; b.y = o.y; b.cible = null; b.sonne = t + E.ILE.sonne; continue; } }
    planifier(b, I, pris, t, b.o);
  }
  return { points: B.map((b) => b.points), barils: B.map((b) => b.barils), as, trouves: Object.keys(pris).length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const K = +process.argv[2] || 300, T = {}, ligne = (f) => Object.fromEntries([0, 1, 2].map((p) => { const r = Array.from({ length: K }, () => f(p).n), m = moy(r); return [`palier ${p}`, `${m.toFixed(0)} ± ${Math.sqrt(moy(r.map((x) => (x - m) ** 2))).toFixed(0)}`]; }));
  for (const fam in MAINS) for (const q in MAINS[fam]) T[`${fam}, main ${q}`] = ligne(MAINS[fam][q]);
  for (const n of [2, 4, 8, 12]) T[`ile, ${n} joueurs moyens`] = Object.fromEntries([0, 1, 2].map((p) => [`palier ${p}`, moy(Array.from({ length: 300 }, () => moy(ileEntiere(Array(n).fill(0.5), p).points))).toFixed(0)]));
  console.table(T);
  const v = (o, a = 0.5) => { const r = Array.from({ length: K * 2 }, () => voler(g(), 0, 30, a, o)); return `${moy(r.map((x) => x.n)).toFixed(1)} points, ${moy(r.map((x) => x.c)).toFixed(1)} éclairs, ${moy(r.map((x) => x.r)).toFixed(1)} rubis`; };
  for (const a of [0.3, 0.5, 0.8]) console.log(`Montgolfières, main ${a} : toujours la fente ${v({ prudent: 0 }, a)} | toujours la route large ${v({ prudent: 1 }, a)}`);
  const duel = (o1, o2, m = [0.5, 0.5, 0.5, 0.5]) => { const r = Array.from({ length: K * 2 }, () => ileEntiere(m, 0, [o1, o2, o1, o2])); return [moy(r.map((x) => (x.points[0] + x.points[2]) / 2)).toFixed(1), moy(r.map((x) => (x.points[1] + x.points[3]) / 2)).toFixed(1)]; };
  console.log('Île, courir au grand coffre contre l’ignorer (2 contre 2) :', duel({ grand: true }, { grand: false }).join(' / '));
  console.log('Île, éviter les barils contre tout creuser :', duel({ fuit: true }, { fuit: false }).join(' / '));
  const h = Array.from({ length: K }, () => ileEntiere([0.85, 0.45, 0.45, 0.45]).points); console.log('Île, le plus habile gagne :', moy(h.map((p) => +(p[0] === Math.max(...p)))).toFixed(2), ', points', moy(h.map((p) => p[0])).toFixed(0), 'contre', moy(h.map((p) => p[1])).toFixed(0));
  const p = Array.from({ length: K }, () => pecher(g(), 0, 40, 0.5)), b = Array.from({ length: K }, () => servir(g(), 0, 40, 0.5)); console.log(`Pêche : ${moy(p.map((x) => x.k)).toFixed(1)} poissons par joueur. Pression : ${moy(b.map((x) => x.v)).toFixed(1)} verres, ${(moy(b.map((x) => x.n)) / moy(b.map((x) => x.v))).toFixed(1)} points par verre`);
}
