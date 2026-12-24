// Colosse : ce que vaut chaque choix, mesuré sur des milliers de manches jouées par des joueurs IA.
// node outils/colosse-mesures.js [manches]
import { Monde, note, OBJETS } from '../lib/colosse-monde.js';
const N = +process.argv[2] || 200, moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 2) => x.toFixed(d).replace('.', ',');
export function manche(niveaux, colosse, plus = {}) { const m = new Monde({ colosse, duree: plus.duree || 80, joueurs: niveaux.map((niveau, id) => ({ id, niveau, voie: plus.voies ? plus.voies[id] : undefined })) }); if (plus.avant) plus.avant(m); while (!m.fini) { if (plus.pas) plus.pas(m); m.pas(0.05); if (plus.ev) for (const e of m.ev) plus.ev(e, m); m.ev = []; } return m; }
if (process.argv[1] && process.argv[1].endsWith('colosse-mesures.js')) {
  for (const c of [0, 1, 2]) for (const n of [2, 4, 8]) {
    const causes = {}; let regnes = 0, libre = 0, premier = [], sans = 0;
    for (let i = 0; i < N; i++) { let p = null; const m = manche(Array(n).fill(0.55), c, { ev: (e, w) => { if (e[0] === 'tombe') causes[e[2]] = (causes[e[2]] || 0) + 1; if (e[0] === 'couronne') { regnes++; if (p === null) p = w.t; } } }); if (p !== null) premier.push(p); libre += m.duree - m.g.reduce((s, g) => s + g.regne, 0); sans += m.g.filter((g) => !g.regnes).length / n; }
    console.log(`géant ${c}, ${n} joueurs : premier roi à ${f(moy(premier), 1)} s, ${f(regnes / N, 1)} règnes de ${f((80 * N - libre) / regnes, 1)} s, couronne libre ${f(libre / N / 80 * 100, 0)} %, sans règne ${f(sans / N * 100, 0)} %. Chutes par joueur : ${Object.entries(causes).map(([k, v]) => `${k} ${f(v / N / n, 1)}`).join(', ')}`);
  }
  for (const n of [2, 4, 8]) { let g = 0; const M = N * 3; for (let i = 0; i < M; i++) { const v = Array(n).fill(0.35); v[i % n] = 0.95; const m = manche(v, i % 3), x = m.g.map(note); g += x[i % n] === Math.max(...x); } console.log(`un habile parmi ${n - 1} moyens gagne ${f(g / M * 100, 0)} % des manches (hasard : ${f(100 / n, 0)} %)`); }
  for (const c of [0, 1, 2]) { const s = [0, 0, 0], k = [0, 0, 0]; for (let i = 0; i < N * 2; i++) { const m = manche(Array(3).fill(0.6), c, { voies: [0, 1, 2] }); m.g.forEach((g, j) => { s[j] += g.regne; k[j]++; }); } console.log(`géant ${c}, secondes de règne selon la voie préférée : ${s.map((x, j) => f(x / k[j], 1)).join(' / ')}`); }
  // Valeur d'un objet : le même joueur, avec cet objet en main toutes les 12 secondes, contre trois joueurs sans.
  for (const o of [null, ...OBJETS]) { let s = 0; for (let i = 0; i < N * 3; i++) { let t = 0; const m = manche(Array(4).fill(0.6), i % 3, { pas: (w) => { w.prochainObjet = 9; if (o && w.t > t) { t = w.t + 12; if (!w.g[0].objet) w.g[0].objet = o; } } }); s += m.g[0].regne; } console.log(`objet ${o || 'aucun'} : ${f(s / N / 3, 1)} s de règne`); }
}
