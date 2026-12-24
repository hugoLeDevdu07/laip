// L'équilibre des trois jeux en réalité augmentée, joués par l'ordinateur dans un salon imaginaire : node outils/ar-mesures.js [parties]
import { Plan } from '../lib/ar-plan.js';
import { Traque } from '../lib/ar-traque.js';
import { Tresor } from '../lib/ar-tresor.js';
import { JUSTE, Lave, PIERRES, VAGUES, VISEES } from '../lib/ar-lave.js';

const moy = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), r2 = (x) => Math.round(x * 100) / 100, plan = Plan.temoin();
const liste = (n, p, plus = {}) => Array.from({ length: n }, (_, i) => ({ id: p + i, ia: true, ...plus }));
// `doigts` : les chasseurs tapent et secouent comme un humain, 0,35 s de réaction puis quatre secousses par seconde.
export function traque(ch, pe, n = 40, duree = 90, tenir, doigts = false, ambiance = 'jour') {
  const C = [], P = [], charges = [0, 0], pas = 0.1;
  for (let k = 0; k < n; k++) { const m = new Traque({ plan, chasseurs: liste(ch, 'c', { gestes: doigts }), petits: liste(pe, 'p'), duree, tenir, ambiance }); while (!m.fini) { m.pas(pas); if (doigts) for (const c of m.chasseurs) { c.pret = c.vise !== null && c.charge >= m.faut(c) ? (c.pret || 0) + pas : 0; if (c.pret > 0.35) m.geste(c.id, 'tape'); c.choc = c.coince ? (c.choc || 0) + pas : 0; if (c.choc > 0.6 && Math.random() < 4 * pas) m.geste(c.id, 'secoue'); } } C.push(...m.chasseurs.map((c) => c.points)); P.push(...m.petits.map((p) => p.points)); for (const c of m.chasseurs) { charges[0] += c.repousses; charges[1] += c.griffures; } }
  return { chasseur: r2(moy(C)), petit: r2(moy(P)), parades: r2(charges[0] / Math.max(1, charges[0] + charges[1])) };
}
export function tresor(ar, web, n = 60, duree = 50) {
  const A = [], W = [], H = [], T = [], TA = [], TW = [];
  for (let k = 0; k < n; k++) { const m = new Tresor({ plan, cacheur: null, duree, chercheurs: [...liste(ar, 'a', { ar: true }), ...liste(web, 'w')] }); while (!m.fini) m.pas(0.1); const b = m.bilan(); H.push(b.cacheur); for (const c of m.chercheurs) { (c.ar ? A : W).push(b.pts[c.id]); T.push(+(c.trouve !== null)); (c.ar ? TA : TW).push(c.trouve ?? m.duree); } }
  return { iphone: r2(moy(A)), plan: r2(moy(W)), cacheur: r2(moy(H)), trouve: r2(moy(T)), secondes: [r2(moy(TA)), r2(moy(TW))] };
}
// Une vague double compte pour deux : on ramène tout au point de base.
const poids = (m) => m.programme.reduce((s, k) => s + VAGUES[k], 0);
export function lave(n = 400) {
  // Ce que rapporte chaque façon de marcher, face au volcan de l'ordinateur ; puis ce que gagne un volcan qui joue l'équilibre.
  const F = { hasard: () => Math.floor(Math.random() * 3), deux: () => 0, trois: () => 1, six: () => 2 }, l = {};
  for (const f in F) { const M = [], V = []; for (let k = 0; k < n; k++) { const m = new Lave({ plan, marcheurs: liste(1, 'm'), volcans: liste(1, 'v') }); while (!m.fini) { m.pas(0.1); if (m.etape === 'visee') m.marcheurs[0].va = F[f](); if (m.etape === 'marche' && m.t < 0.05) m.marcheurs[0].va = F[f](); } M.push(m.marcheurs[0].points / poids(m)); V.push(m.volcans[0].points / poids(m)); } l[f] = { marcheur: r2(moy(M)), volcan: r2(moy(V)) }; }
  return l;
}
export const theorie = () => ({ pierres: PIERRES.map((v, i) => v * (1 - VISEES[i])), volcan: JUSTE / 3 });
if (process.argv[1] && process.argv[1].endsWith('ar-mesures.js')) {
  const n = +process.argv[2] || 40; console.log('Lave, espérance de chaque pierre et du volcan', theorie()); console.log('Lave, par vague', lave(n * 5));
  for (const [a, b] of [[1, 1], [1, 2], [1, 4], [2, 2], [2, 4], [3, 3], [3, 1], [2, 1], [1, 6], [3, 5]]) console.log(`Traque, ${a} chasseur(s) et ${b} petit(s)`, traque(a, b, n), 'aux doigts', traque(a, b, n, 90, undefined, true), 'enragée', traque(a, b, n, 90, undefined, true, 'rage'));
  for (const [a, b] of [[1, 0], [0, 1], [1, 1], [2, 0], [1, 3], [2, 2], [3, 3]]) console.log(`Trésor, ${a} iPhone et ${b} au plan`, tresor(a, b, n * 2));
}
