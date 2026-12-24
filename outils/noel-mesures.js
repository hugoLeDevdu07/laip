// Minuit moins cinq : ce que vaut chaque choix, mesuré sur des milliers de tournées jouées par des joueurs IA plus ou moins adroits.
// node outils/noel-mesures.js [tournées]
import { Monde, note, OBJETS } from '../lib/noel-monde.js';
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 2) => x.toFixed(d).replace('.', ',');
export function tournee(niveaux, lieu, plus = {}) { const m = new Monde({ lieu, vol: plus.vol || 26, joueurs: niveaux.map((niveau, id) => ({ id, niveau })) }); if (plus.avant) plus.avant(m); while (!m.fini) { if (plus.pas) plus.pas(m); m.pas(0.05); if (plus.ev) for (const e of m.ev) plus.ev(e, m); m.ev = []; } return m; }
if (process.argv[1] && process.argv[1].endsWith('noel-mesures.js')) {
  const N = +process.argv[2] || 200;
  for (const l of [0, 1, 2]) for (const n of [2, 4, 8]) {
    const c = {}, G = []; let d = 0; for (let i = 0; i < N; i++) { const m = tournee(Array(n).fill(0.45), l, { ev: (e) => { const k = e[0] === 'choc' ? 'choc ' + e[2] : e[0]; c[k] = (c[k] || 0) + 1; } }); d = m.duree; G.push(...m.g); }
    console.log(`lieu ${l}, ${n} joueurs, ${f(d, 0)} s : ${f(moy(G.map(note)), 1)} livraisons, dont ${f(moy(G.map((g) => g.epreuves)), 1)} aux épreuves. Par joueur : ${['livre', 'rate', 'brule', 'prend', 'vide', 'objet', 'epaule', 'elan', 'pousse', 'contre', 'loupe', 'choc clocher', 'choc neige', 'choc fusee', 'esquive'].map((k) => k + ' ' + f((c[k] || 0) / N / n, 1)).join(', ')}`);
  }
  for (const n of [2, 4, 8]) { let g = 0; const M = N * 3; for (let i = 0; i < M; i++) { const v = Array(n).fill(0.35); v[i % n] = 0.9; const x = tournee(v, i % 3).g.map(note); g += x[i % n] === Math.max(...x); } console.log(`un habile parmi ${n - 1} moyens gagne ${f(g / M * 100, 0)} % des tournées (${f(100 / n, 0)} % au hasard)`); }
  // La valeur d'un objet : le même joueur en reçoit un toutes les 9 secondes de vol, contre trois joueurs qui n'en ont pas.
  for (const o of [null, ...OBJETS]) { const s = [], a = []; for (let i = 0; i < N * 6; i++) { let t = 0, k = 0; const m = tournee(Array(4).fill(0.5), i % 3, { pas: (w) => { for (const g of w.g.slice(1)) g.objet = null; if (w.ep) return; if (w.t > t) { t = w.t + 9; if (o) { w.g[0].objet = o; w.utiliser(w.g[0]); k++; } } w.g[0].objet = null; } }); s.push((note(m.g[0]) - moy(m.g.slice(1).map(note))) / Math.max(1, k)); a.push(note(m.g[0])); } console.log(`objet ${o || 'aucun'} : ${f(moy(s))} livraison d'avance par objet, ${f(moy(a), 1)} en tout`); }
  // Les épreuves : l'habile finit-il devant, et ne rien faire finit-il dernier ?
  for (const l of [0, 1, 2]) for (const k of [0, 1]) { const p = { 0.9: [], 0.5: [], 0.2: [] }, s = { 0.9: [], 0.5: [], 0.2: [] }; let muet = 0; for (let i = 0; i < N; i++) tournee([0.9, 0.5, 0.2, 0.5], l, { avant: (m) => { m.g[3].ia = () => false; }, ev: (e, m) => { if (e[0] !== 'classe' || m.seg !== k) return; m.g.slice(0, 3).forEach((g) => { p[g.niveau].push(m.ep.gains[g.id][0]); s[g.niveau].push(m.ep.gains[g.id][2]); }); muet += m.ep.gains[3][0] === 4; } }); console.log(`épreuve ${['givre', 'cheminee', 'nez', 'pile', 'chat', 'sapin'][l * 2 + k]} : place moyenne habile ${f(moy(p[0.9]))}, moyen ${f(moy(p[0.5]))}, maladroit ${f(moy(p[0.2]))} ; notes ${[0.9, 0.5, 0.2].map((x) => f(moy(s[x]), 1)).join(' / ')} ; qui ne fait rien finit dernier ${f(muet / N * 100, 0)} %`); }
}
