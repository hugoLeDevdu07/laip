// Que vaut le devin de lib/paris.js sur des joueurs simulés ? node outils/paris-mesures.js [joueurs par style]
import { predire } from '../lib/memoire.js';
import { compter, pronostic, verdict } from '../lib/paris.js';
const N = +process.argv[2] || 150, R = Math.random, r3 = () => Math.floor(R() * 3), O = ['0', '1', '2'], RANGS = ['tête', 'milieu', 'queue'];
const STYLES = {
  'au hasard': r3, 'un favori à 50 %': () => (R() < 0.5 ? 0 : 1 + Math.floor(R() * 2)),
  'ne répète presque jamais': (d) => (d === undefined || R() < 0.1 ? r3() : (d + 1 + Math.floor(R() * 2)) % 3),
  'selon son rang, à 70 %': (d, rang) => (R() < 0.7 ? RANGS.indexOf(rang) : r3()),
};
const table = [];
for (const [nom, f] of Object.entries(STYLES)) {
  const T = [[0, 20], [20, 60], [60, 100]], ok = T.map(() => 0), vieux = T.map(() => 0); const dits = { hasard: 0, habitude: 0, anticipe: 0 };
  for (let k = 0; k < N; k++) {
    const h = [], p = { choix: [] }, notes = [];
    for (let i = 0; i < 100; i++) {
      const contexte = { rang: RANGS[r3()] }, c = f(p.choix.at(-1), contexte.rang), t = T.findIndex(([a, b]) => i >= a && i < b), pari = pronostic(h, O, contexte).choix;
      ok[t] += pari === String(c); notes.push({ joueur: k, quoi: 'x', options: O, choix: String(c), pari, hasard: 1 / 3 }); vieux[t] += predire(p).choix === c; h.push({ choix: String(c), options: O, contexte }); p.choix.push(c);
    }
    dits[verdict(compter(notes)[0])]++;
  }
  const pc = (x, t) => Math.round(100 * x / N / (T[t][1] - T[t][0]));
  table.push({ joueur: nom, 'choix 1 à 20': pc(ok[0], 0), '21 à 60': pc(ok[1], 1), '61 à 100': pc(ok[2], 2), 'ancien devin, 61 à 100': pc(vieux[2], 2), 'verdict hasard %': Math.round(100 * dits.hasard / N), 'habitude %': Math.round(100 * dits.habitude / N), 'anticipe %': Math.round(100 * dits.anticipe / N) });
}
console.table(table);
