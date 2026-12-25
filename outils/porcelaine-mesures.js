// Porcelaine : ce que vaut chaque épreuve, mesuré sur des centaines de courses jouées par des joueurs IA plus ou moins adroits.
// node outils/porcelaine-mesures.js [courses]
import { Monde, note } from '../lib/porcelaine-monde.js';
const P = globalThis.PorcelainePiste, moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 1) => x.toFixed(d).replace('.', ',');
export function course(niveaux, epreuves, plus = {}) { const m = new Monde({ epreuves, joueurs: niveaux.map((niveau, id) => ({ id, niveau })), ...plus.options }); if (plus.avant) plus.avant(m); while (!m.fini) { if (plus.pas) plus.pas(m); m.pas(0.05); if (plus.ev) for (const e of m.ev) plus.ev(e, m); m.ev = []; } return m; }
if (process.argv[1] && process.argv[1].endsWith('porcelaine-mesures.js')) {
  const N = +process.argv[2] || 100, COURSES = [...P.LIEUX.map((l) => [l.nom, l.epreuves]), ['Course unique', P.UNIQUE]];
  for (const [nom, E] of COURSES) for (const n of [0.15, 0.5, 0.9]) {
    const d = E.map(() => []), b = E.map(() => 0), T = []; for (let i = 0; i < N; i++) { const debut = {}; const m = course([n], E, { ev: (e, w) => { if (e[0] === 'go') debut[w.g[0].k] = w.t; if (e[0] === 'passe') d[e[2]].push(w.t - debut[e[2]]); if (e[0] === 'bris' || e[0] === 'cogne' || e[0] === 'faux') b[w.g[0].k]++; } }); T.push(m.g[0].temps ?? 240); }
    console.log(`${nom}, niveau ${f(n, 2)} : ${f(moy(T))} s. ${E.map((e, i) => `${e[0]} ${f(moy(d[i]))} s, ${f(b[i] / N)} faute`).join(' ; ')}`);
  }
  for (const n of [2, 4, 8]) { let g = 0, fini = 0, k = 0; const M = N * 2; for (let i = 0; i < M; i++) { const v = Array(n).fill(0.4); v[i % n] = 0.85; const m = course(v, COURSES[i % 3][1]), x = m.g.map((q) => note(q, m.C)); g += x[i % n] === Math.max(...x); for (const q of m.g) { k++; fini += q.temps !== null; } } console.log(`un habile parmi ${n - 1} moyens gagne ${f(g / M * 100, 0)} % des courses (${f(100 / n, 0)} % au hasard) ; ${f(fini / k * 100, 0)} % arrivent`); }
  // Courir sur le fil : un vrai pari ? Le même joueur, avec et sans.
  for (const n of [0.15, 0.4, 0.65, 0.9]) { const r = [0, 1].map((c) => { const l = []; for (let i = 0; i < N * 3; i++) { let a = 0, z = 0; course([n], [['fil', i % 3]], { pas: (m) => { m.g[0].bot.ose = !!c; }, ev: (e, m) => { if (e[0] === 'go') a = m.t; if (e[0] === 'passe') z = m.t; } }); l.push(z - a); } return moy(l); }); console.log(`fil, niveau ${f(n, 2)} : ${f(r[0])} s en marchant, ${f(r[1])} s en courant`); }
}
