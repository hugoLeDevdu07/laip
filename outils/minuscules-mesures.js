// L'équilibre de La Nuit des Minuscules, jouée par l'ordinateur dans un salon imaginaire : node outils/minuscules-mesures.js [parties]
import { Plan } from '../lib/ar-plan.js';
import { Minuscules, NUIT } from '../lib/ar-minuscules.js';

const moy = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), r2 = (x) => Math.round(x * 100) / 100, plan = Plan.temoin();
const liste = (n, p) => Array.from({ length: n }, (_, i) => ({ id: p + i, ia: true }));
// `essai(m, dt)` : ce que font en plus les joueurs du premier camp, pour comparer deux façons de jouer.
export function minuscules({ geants = [1, 1], petits = [1, 1], nuit = 'calme', n = 40, duree = 80, adresse, creer, essai } = {}) {
  const l = [[], []], gagne = [0, 0], compte = {}; let nuls = 0;
  for (let k = 0; k < n; k++) {
    const m = new Minuscules({ plan, nuit, duree, adresse, echange: k % 2 > 0, clans: [0, 1].map((c) => ({ geants: liste(geants[c], 'g' + c), petits: liste(petits[c], 'p' + c) })) }); if (creer) creer(m);
    while (!m.fini) { m.pas(0.1); for (const e of m.ev) compte[e[0]] = (compte[e[0]] || 0) + 1; m.ev = []; if (essai) essai(m, 0.1); }
    m.lumieres.forEach((v, c) => l[c].push(v)); if (m.lumieres[0] === m.lumieres[1]) nuls++; else gagne[m.lumieres[0] > m.lumieres[1] ? 0 : 1]++;
  }
  for (const k in compte) compte[k] = r2(compte[k] / n); return { lumieres: l.map((x) => r2(moy(x))), gagne: gagne.map((g) => r2(g / n)), nuls: r2(nuls / n), compte };
}
export const parTape = () => ({ blanche: NUIT.blanche.vaut / NUIT.blanche.coups, doree: NUIT.doree.vaut / NUIT.doree.coups });
if (process.argv[1] && process.argv[1].endsWith('minuscules-mesures.js')) {
  const n = +process.argv[2] || 100; console.log('Lumière par tape', parTape());
  for (const nuit of ['calme', 'lune', 'averse', 'chat', 'lunechat']) console.log(nuit, JSON.stringify(minuscules({ nuit, n })));
  for (const [g, p] of [[1, 2], [1, 3], [2, 1], [2, 2]]) console.log(`${g} géant(s) et ${p} Minuscule(s) par camp`, JSON.stringify(minuscules({ geants: [g, g], petits: [p, p], nuit: 'lune', n })));
  // Porter une seule lumière à la fois, ou remplir son sac : aucune des deux ne doit gagner à tous les coups.
  for (const sac of [1, 2, 3]) console.log(`Sac de ${sac} dans le premier camp`, JSON.stringify(minuscules({ petits: [2, 2], n: n * 2, essai: (m) => { for (const p of m.petits) if (p.clan === 0 && m.charge(p) >= sac && !p.dos) { p.pense = 1; if (!p.chemin) m.aller(p.id, m.nids[0].x, m.nids[0].z); } } }).lumieres));
  for (const a of [0.6, 0.75, 0.9, 1.1, 1.3]) console.log(`Adresse ${a} contre 1`, JSON.stringify(minuscules({ petits: [2, 2], nuit: 'lune', n, adresse: [a, 1] }).gagne));
}
