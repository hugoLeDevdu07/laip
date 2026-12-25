// Pas chez moi ! : ce que vaut chaque choix, mesuré sur des îles entières jouées par des joueurs IA.
// node outils/volcan-mesures.js [ile|talent|styles|cartes|suspense] [îles] [joueurs]
import { Monde, TOURS } from '../lib/volcan-monde.js';
const V = globalThis.VolcanTerre, moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 1) => x.toFixed(d).replace('.', ','), pc = (x) => Math.round(x * 100) + ' %';
// niveaux : un par joueur. plus : { filtre(p, coup), carte : { p, q }, tour(m) }
export function ile(niveaux, lieu, graine, plus = {}) {
  const m = new Monde({ lieu, graine, hasard: plus.hasard || Math.random, joueurs: niveaux.map((niveau, i) => ({ id: i + 1, niveau })) }); m.filtre = plus.filtre; if (plus.gainCarte) m.gainCarte = plus.gainCarte;
  while (!m.fini) { for (const g of m.g) { m.carteForcee = plus.carte && plus.carte.p === g.p ? plus.carte.q : undefined; m.jouer(g.id, m.penser(g.p)); } m.resoudre(); if (plus.tour) plus.tour(m); }
  return m;
}
export const part = (m, p) => { const v = m.g.map((g) => g.bouteilles), x = Math.max(...v); return v[p] === x ? 1 / v.filter((y) => y === x).length : 0; };
export const STYLES = {
  'comme les autres': null,
  'ne creuse jamais': (p, c) => c[0] !== 1 && c[0] !== 2,
  'que des murs': (p, c) => c[0] !== 2,
  'que des fossés': (p, c) => c[0] !== 1,
  'que chez soi': (p, c, m) => c[0] === 0 || c[0] > 2 || V.maitre(m.T, c[1]) === p,
  'que chez les autres': (p, c, m) => c[0] === 0 || c[0] > 2 || V.maitre(m.T, c[1]) !== p,
  'plante tout en haut': (p, c, m) => c[0] !== 0 || V.anneau(m.T, c[1]) < 3,
  'plante tout en bas': (p, c, m) => c[0] !== 0 || V.anneau(m.T, c[1]) > 2,
};
if (process.argv[1] && process.argv[1].endsWith('volcan-mesures.js')) {
  const quoi = process.argv[2] || 'ile', N = +process.argv[3] || 40, tailles = (process.argv[4] || '2,4,8').split(',').map(Number);
  for (const n of tailles) {
    if (quoi === 'ile') for (const l of [0, 1, 2]) {
      let br = 0, par = 0, mur = 0, fosse = 0; const t = Array(TOURS).fill(0), b = [], e = [];
      for (let i = 1; i <= N; i++) { const m = ile(Array(n).fill(0.5), l, i * 7, { tour: (x) => { br += x.bilan.brules.length; t[x.tour - 1] += x.bilan.brules.length / n / N; par += x.bilan.brules.filter((y) => y.par.length).length; for (const k of x.bilan.coups.flat()) { mur += k[0] === 1; fosse += k[0] === 2; } } }), s = m.g.map((g) => g.bouteilles); b.push(...s); e.push(Math.max(...s) - Math.min(...s)); }
      console.log(`${n} joueurs, ${V.LIEUX[l].nom} : ${f(moy(b), 0)} bouteilles (${Math.min(...b)} à ${Math.max(...b)}, écart ${f(moy(e), 0)}) ; ${f(br / N / n)} pieds brûlés sur 9, dont ${pc(par / br)} à cause d’un autre ; par tour ${t.map((x) => f(x)).join(' ')} ; ${f(mur / N / n)} murs, ${f(fosse / N / n)} fossés`);
    }
    if (quoi === 'talent') for (const [a, b] of [[0.9, 0.4], [0.9, 0.1], [0.5, 0.1]]) { let w = 0; for (let i = 0; i < N; i++) { const v = Array(n).fill(b); v[i % n] = a; w += part(ile(v, i % 3, i * 13 + 1), i % n); } console.log(`${n} joueurs, un ${a} parmi des ${b} : ${pc(w / N)} des îles (${pc(1 / n)} au hasard)`); }
    if (quoi === 'styles') for (const s in STYLES) { let w = 0; const F = STYLES[s]; for (let i = 0; i < N; i++) { let m0 = null; const p0 = i % n, m = new Monde({ lieu: i % 3, graine: i * 17 + 5, joueurs: Array.from({ length: n }, (_, k) => ({ id: k + 1, niveau: 0.5 })) }); m0 = m; let moi = -1; m.filtre = F ? (p, c) => (moi === p0 && p === p0 ? F(p, c, m0) : true) : undefined; while (!m.fini) { for (const g of m.g) { moi = g.p; m.jouer(g.id, m.penser(g.p)); } m.resoudre(); } w += part(m, p0); } console.log(`${n} joueurs, un qui joue « ${s} » : ${pc(w / N)} (${pc(1 / n)} attendu)`); }
    if (quoi === 'cartes') {
      const G = { 3: [], 4: [], 5: [] }, nom = { 3: 'bouchon', 4: 'procession', 5: 'grande cuvée', 9: 'aucune' }; for (let i = 1; i <= N; i++) ile(Array(n).fill(0.6), i % 3, i * 5, { gainCarte: (c, v) => G[c].push(v) });
      console.log(`${n} joueurs, cartes choisies : ` + [3, 4, 5].map((c) => `${nom[c]} ${G[c].length} fois, ${f(moy(G[c]))} bouteilles`).join(' ; '));
      for (const c of [3, 4, 5, 9]) { let w = 0; for (let i = 0; i < N; i++) w += part(ile(Array(n).fill(0.6), i % 3, i * 11 + 3, { carte: { p: i % n, q: c } }), i % n); console.log(`${n} joueurs, un qui n’a que « ${nom[c]} » : ${pc(w / N)} (${pc(1 / n)} attendu)`); }
    }
    if (quoi === 'suspense') { let mi = 0, av = 0; for (let i = 0; i < N; i++) { const s = []; const m = ile(Array(n).fill(0.5), i % 3, i * 19 + 2, { tour: (x) => s.push(x.g.map((g) => g.bouteilles)) }), g = (l) => l.indexOf(Math.max(...l)); mi += g(s[2]) === g(s[5]); av += g(s[4]) === g(s[5]); } console.log(`${n} joueurs : le meneur après 3 tours gagne ${pc(mi / N)} des îles, après 5 tours ${pc(av / N)}`); }
  }
}
