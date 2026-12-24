// Que vaut le devin de lib/paris.js sur des joueurs simulés ? node outils/paris-mesures.js [joueurs par style]
import { predire } from '../lib/memoire.js';
import { pronostic, verdict } from '../lib/paris.js';
const N = +process.argv[2] || 150, R = Math.random, r3 = () => Math.floor(R() * 3), O = ['0', '1', '2'], RANGS = ['tête', 'milieu', 'queue'];
const STYLES = {
  'au hasard': r3, 'un favori à 50 %': () => (R() < 0.5 ? 0 : 1 + Math.floor(R() * 2)),
  'ne répète presque jamais': (d) => (d === undefined || R() < 0.1 ? r3() : (d + 1 + Math.floor(R() * 2)) % 3),
  'selon son rang, à 70 %': (d, rang) => (R() < 0.7 ? RANGS.indexOf(rang) : r3()),
};
const table = [];
for (const [nom, f] of Object.entries(STYLES)) {
  const T = [[0, 20], [20, 60], [60, 100]], ok = T.map(() => 0), vieux = T.map(() => 0); let mieux = 0;
  for (let k = 0; k < N; k++) {
    const h = [], p = { choix: [] }; let justes = 0;
    for (let i = 0; i < 100; i++) {
      const contexte = { rang: RANGS[r3()] }, c = f(p.choix.at(-1), contexte.rang), t = T.findIndex(([a, b]) => i >= a && i < b), juste = pronostic(h, O, contexte).choix === String(c);
      ok[t] += juste; justes += juste; vieux[t] += predire(p).choix === c; h.push({ choix: String(c), options: O, contexte }); p.choix.push(c);
    }
    mieux += verdict({ n: 100, justes, attendu: 100 / 3, variance: 200 / 9 }) === 'mieux';
  }
  const pc = (x, t) => Math.round(100 * x / N / (T[t][1] - T[t][0]));
  table.push({ joueur: nom, 'choix 1 à 20': pc(ok[0], 0), '21 à 60': pc(ok[1], 1), '61 à 100': pc(ok[2], 2), 'ancien devin, 61 à 100': pc(vieux[2], 2), 'dit « mieux que le hasard » %': Math.round(100 * mieux / N) });
}
console.table(table);
