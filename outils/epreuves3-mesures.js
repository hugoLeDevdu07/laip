// L'équilibre de la troisième série d'épreuves, mesuré par des mains simulées. node outils/epreuves3-mesures.js [essais]
import { E, courirRobot, danser, degainer, monter, photographier } from '../lib/epreuves3-robots.js';
import { fileURLToPath } from 'node:url';
export const moy = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1);
const g = () => 1 + Math.floor(Math.random() * 1e9), fois = (n, f) => Array.from({ length: n }, f);
// Une basse-cour entière. mains : l'habileté de chacun ; options : { vole, charge, immobile } pour chacun.
export function courEntiere3(mains, palier = 0, options = [], secondes = 40, graine = g()) {
  const n = mains.length, F = E.cour(graine, n, palier), B = mains.map((a, i) => ({ a, ...E.nid(i, n), chocs: 0 })); let vols = 0;
  for (let s = 0; s < secondes; s += 0.1) B.map((b, i) => [Math.random(), b, i]).sort((p, q) => p[0] - q[0]).forEach(([, b, i]) => { /* les messages arrivent dans n’importe quel ordre */ courirRobot(b, F, i, s, 0.1, graine, palier, options[i]); const avant = F.poules.map((o) => o[0] === 2 ? o[1] : -1); for (const c of F.bouger(i, b.x, b.y, s)) { if (c[0] >= 100) { B[c[0] - 100].sonne = c[5] + E.COURSE.sonne; B[c[0] - 100].chocs++; } else if (c[1] === 1 && avant[c[0]] >= 0) vols++; } });
  return { points: B.map((_, i) => F.score(i)), vols, chocs: B.map((b) => b.chocs), libres: F.poules.filter((o) => o[0] === 0).length };
}
export const MAINS3 = { photo: (a, p, o) => photographier(g(), p, 40, a, o), bal: (a, p, o) => danser(g(), p, 40, a, o), gateau: (a, p, o) => monter(g(), p, 40, a, o), degaine: (a, p, o) => degainer(g(), p, a, o) };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const K = +process.argv[2] || 200, T = {}, ligne = (f) => Object.fromEntries([0, 1, 2].map((p) => { const r = fois(K, () => f(p).n), m = moy(r); return [`palier ${p}`, `${m.toFixed(0)} ± ${Math.sqrt(moy(r.map((x) => (x - m) ** 2))).toFixed(0)}`]; }));
  for (const f in MAINS3) for (const [q, a] of [['habile', 0.85], ['moyenne', 0.5], ['maladroite', 0.2]]) T[`${f}, main ${q}`] = ligne((p) => MAINS3[f](a, p));
  for (const [f, o] of [['photo', { hasard: true }], ['bal', { sansArret: true }], ['bal', { fige: true }], ['gateau', { aveugle: true }], ['degaine', { premier: true }], ['degaine', { dort: true }]]) T[`${f}, ${Object.keys(o)[0]}`] = ligne((p) => MAINS3[f](0.5, p, o));
  console.table(T); const G = fois(K, () => MAINS3.gateau(0.85, 0)), M = fois(K, () => MAINS3.gateau(0.5, 0)); console.log('Pièce montée, étages debout, habile et moyenne :', moy(G.map((x) => x.e)).toFixed(1), moy(M.map((x) => x.e)).toFixed(1), '; ratés', moy(G.map((x) => x.r)).toFixed(1), moy(M.map((x) => x.r)).toFixed(1)); console.log('Photo, parfaites :', [0.85, 0.5, 0.2].map((a) => moy(fois(K, () => MAINS3.photo(a, 0).p)).toFixed(1)).join(' / ')); console.log('Midi pile, durée :', moy(fois(K, () => E.duels(g(), 0).at(-1).fin)).toFixed(1), Math.max(...fois(K, () => E.duels(g(), 0).at(-1).fin)).toFixed(1));
  for (const n of [2, 3, 4, 6, 8, 12]) { const r = fois(Math.min(K, 60), () => courEntiere3(Array(n).fill(0.5))); console.log(`Poules à ${n} : ${moy(r.map((x) => moy(x.points))).toFixed(1)} chacun, ${moy(r.map((x) => x.vols)).toFixed(1)} vols, ${moy(r.map((x) => moy(x.chocs))).toFixed(1)} chocs chacun, ${moy(r.map((x) => x.libres)).toFixed(1)} libres ; par place ${fois(n, (_, i) => moy(r.map((x) => x.points[i])).toFixed(1)).join(' ')}`); }
  const duel = (o1, o2, m = [0.5, 0.5, 0.5, 0.5]) => { const r = fois(K, () => courEntiere3(m, 0, [o1, o2, o1, o2]).points); return [moy(r.map((x) => (x[0] + x[2]) / 2)).toFixed(1), moy(r.map((x) => (x[1] + x[3]) / 2)).toFixed(1)].join(' / '); };
  console.log('Poules, voler contre ne jamais voler :', duel({}, { vole: 'jamais' })); console.log('Poules, toujours voler contre au mieux :', duel({ vole: 'toujours' }, {})); for (const c of [1, 2, 3]) console.log(`Poules, rentrer dès ${c} contre au hasard :`, duel({ charge: c }, {})); console.log('Poules, habile contre maladroit :', duel({}, {}, [0.85, 0.2, 0.85, 0.2])); console.log('Poules, immobile contre moyen :', duel({ immobile: true }, {}));
}
