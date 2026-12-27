// Mesure « Un Seul Corps » avec des mains maladroites : node outils/geant-mesures.js [parties] [caler] [doux|normal|feroce : seulement ce niveau] [ruses : seulement les points 2 et 3]
// 1. La nuit qu'il faut par étape, de 1 à 8 joueurs. « caler » rend les nombres de NUIT (lib/geant.js) pour les victoires visées.
// 2. Ce que valent les raccourcis : foncer sans écouter les yeux, lever au hasard, lâcher le bassin, ne rien faire. 3. Qui trinque, membre par membre.
import { Monde } from '../lib/geant-monde.js';
import { NUIT, PART } from '../lib/geant.js';
const R = globalThis.GeantRegles, N = +process.argv[2] || 60, CALER = process.argv.includes('caler'), VISE = { doux: 0.965, normal: 0.82, feroce: 0.56 }, moy = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), pc = (x) => `${Math.round(x * 100)} %`.padStart(6);
// Une main de soirée : entre très maladroite et ordinaire. Un joueur IA ordinaire vaut 0,5.
export const soiree = () => -0.6 + 0.75 * Math.random();
export function etape(n, niveau, lieu, tour, { mains = soiree, triche = null, plafond = 999 } = {}) {
  const m = new Monde({ lieu, niveau, etape: tour, graine: Math.floor(Math.random() * 1e9), plafond, joueurs: Array.from({ length: n }, (_, i) => ({ id: i + 1, adresse: mains(i) })) }); if (triche) triche(m);
  while (!m.fini) { m.pas(0.05); m.ev = []; } return m;
}
// Une partie : quatre étapes, avec les mêmes plafonds que le salon. Rend vrai s'il rentre à temps.
export function partie(nuits, part) { let nuit = part * nuits.length; for (let k = 0; k < nuits.length; k++) { const reste = nuits.length - 1 - k, limite = reste ? Math.min(PART.plafond * part, nuit - PART.reserve * part * reste) : nuit; if (!reste) return nuits[k] < limite; nuit -= Math.min(nuits[k], limite); } }
export function tirage(n, niveau, combien, o) { return Array.from({ length: combien }, () => { const P = R.programme('normal', Math.random), a = Array.from({ length: n }, () => (o && o.mains ? o.mains() : soiree())); return P.map((lieu, k) => etape(n, niveau, lieu, k, { ...o, mains: (i) => a[i] })); }); }
// Foncer, c'est marcher sans écouter les yeux : les bras restent tendus et la bouche se tait, puisque personne ne dit ce qui arrive.
const F = (haut) => (m) => { m.brasIA = () => 0.5; m.boucheIA = () => {}; const vol = 1.3 / R.vitesse(haut), tour = 2 * (vol + 0.25); m.penser = () => {}; m.obeir = (g, i) => ((m.t / tour + i / 2) % 1 < (vol - 0.1) / tour && m.pieds[i].libre ? haut : 0); };
const TRICHES = { 'foncer, jambes hautes': F(0.85), 'foncer, jambes basses': F(0.5), 'lever au hasard': (m) => { const s = [0, 0], b = [0, 0]; m.penser = () => {}; m.obeir = (g, i) => { if (m.t > s[i]) { s[i] = m.t + 0.4 + 2.2 * Math.random(); b[i] = b[i] ? 0 : 0.3 + 0.7 * Math.random(); } return m.pieds[i].libre ? b[i] : 0; }; }, 'lâcher le bassin': (m) => { m.tenir = (g) => { g.pente = 0; }; }, 'ne rien faire': (m) => { m.commander = () => {}; } };

if (process.argv[1].endsWith('geant-mesures.js')) {
  const seul = ['doux', 'normal', 'feroce'].filter((x) => process.argv.includes(x)), ruses = process.argv.includes('ruses');
  for (const niveau of ruses ? [] : seul.length ? seul : ['doux', 'normal', 'feroce']) {
    console.log(`\n${niveau} : victoires, secondes de jeu par étape, choses cassées et chutes par étape`); const cale = [];
    for (let n = 1; n <= 8; n++) {
      const T = tirage(n, niveau, N), M = T.flat(), nuits = T.map((l) => l.map((m) => m.nuit)), gagne = (p) => nuits.filter((x) => partie(x, p)).length / nuits.length; let part = NUIT[niveau][n - 1];
      if (CALER) { let a = 40, b = 200; for (let k = 0; k < 24; k++) { part = (a + b) / 2; if (gagne(part) < VISE[niveau]) a = part; else b = part; } cale.push(Math.round(part)); }
      console.log(`  à ${n} : ${pc(gagne(part))}  ${moy(M.map((m) => m.t)).toFixed(0)} s, nuit ${moy(M.map((m) => m.nuit)).toFixed(0)} s sur ${part.toFixed(0)}, ${moy(M.map((m) => m.betises.filter((b) => R.TYPES[b.t]).length)).toFixed(1)} casses, ${moy(M.map((m) => m.chutes)).toFixed(2)} chutes`);
    }
    if (CALER) console.log(`  ${niveau}: [${cale.join(', ')}]`);
  }
  if (seul.length) process.exit(0);
  for (const n of [4, 8]) {
    console.log(`\nRaccourcis, à ${n}, en normal, avec un bassin et des jambes sans aucun retard :`);
    for (const [nom, triche] of Object.entries(TRICHES)) { const T = tirage(n, 'normal', Math.ceil(N / 2), { mains: () => 0.5, triche, plafond: 400 }), M = T.flat(); console.log(`  ${nom.padEnd(24)} ${pc(T.filter((l) => partie(l.map((m) => m.nuit), NUIT.normal[n - 1])).length / T.length)} de victoires, nuit ${moy(M.map((m) => m.nuit)).toFixed(0)} s, ${moy(M.map((m) => m.betises.length)).toFixed(1)} bêtises`); }
  }
  console.log('\nPénalités : combien par étape, et pour qui, en normal :');
  for (const n of [2, 3, 4, 6, 8]) { const Q = {}; let p = 0; const M = tirage(n, 'normal', N).flat(); for (const m of M) { const l = [...m.g].sort((a, b) => b.betises - a.betises); if (l[0].betises >= (l[0].role === 'jambes' ? 4 : 2) && l[0].betises > l[1].betises) { p++; Q[l[0].role] = (Q[l[0].role] || 0) + 1; } } console.log(`  à ${n} : ${(p / M.length).toFixed(2)} par étape. ${Object.entries(Q).sort((a, b) => b[1] - a[1]).map(([r, k]) => `${r} ${pc(k / p).trim()}`).join(', ')}`); }
}
