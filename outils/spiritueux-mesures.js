// L'équilibre de Spiritueux, mesuré : node outils/spiritueux-mesures.js [séances par ligne] [nombre de joueurs]
import { SEANCES, suspects, Table, tirerProies } from '../lib/spiritueux-monde.js';
import { compter } from '../lib/spiritueux-points.js';

// Des façons de jouer très différentes, pour vérifier qu'aucune n'écrase les autres.
export const STYLES = {
  brute: { force: 1, tot: 1, bluff: 0, flair: 0.5 }, rafale: { force: 1, tot: 1, bluff: 0, flair: 0.5, rafale: true }, constant: { force: 0.55, tot: 1, bluff: 0.1, flair: 0.5 },
  discret: { force: 0.3, tot: 1, bluff: 0.2, flair: 0.5 }, tardif: { force: 0.8, tot: 0.1, bluff: 0.1, flair: 0.5 }, bluffeur: { force: 0.75, tot: 0.8, bluff: 1, flair: 0.5 }, passif: { force: 0, tot: 0, bluff: 0, flair: 0.5 },
};
export const avecFlair = (f) => Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, { ...v, flair: f }]));
export function seance(n, pilotes, type, avant) {
  const ids = Array.from({ length: n }, (_, i) => 'j' + i), T = new Table({ ids, proies: tirerProies(ids, avant), type, pilotes }); while (!T.fini) T.pas(0.05);
  const accuse = Object.fromEntries(ids.map((id) => [id, T.peutAccuser(id) ? T.accuser(id, pilotes[id].flair, suspects(id, ids, T.proies)) : null])); return { T, accuse, bilan: compter({ ids, proies: T.proies, designe: T.fini, accuse }) };
}
export function mesurer(n, N, { type = null, styles = Object.keys(STYLES), flair = 0.5 } = {}) {
  const S = Object.fromEntries(styles.map((s) => [s, { n: 0, pts: 0, ecart: 0, voeu: 0, demasque: 0, designe: 0 }])); let temps = 0, trouve = 0, bougie = 0, retourne = 0; const types = type ? [type] : Object.keys(SEANCES);
  for (let k = 0; k < N; k++) {
    const p = {}; for (let i = 0; i < n; i++) p['j' + i] = { ...STYLES[styles[Math.floor(Math.random() * styles.length)]], flair }; const noms = Object.fromEntries(Object.entries(p).map(([id, x]) => [id, styles.find((s) => STYLES[s].force === x.force && STYLES[s].bluff === x.bluff && STYLES[s].tot === x.tot && STYLES[s].rafale === x.rafale)]));
    const { T, bilan: B } = seance(n, p, types[k % types.length]), tot = Object.values(B.lignes).reduce((a, l) => a + l.pts, 0); temps += T.t; bougie += T.raison === 'bougie'; retourne += +B.retourne;
    for (const id of T.ids) { const l = B.lignes[id], s = S[noms[id]]; s.n++; s.pts += l.pts; s.ecart += l.pts - (tot - l.pts) / (n - 1); s.voeu += T.proies[id] === T.fini; s.demasque += l.demasque; s.designe += T.fini === id; trouve += l.trouve; }
  }
  for (const s in S) for (const k of ['pts', 'ecart', 'voeu', 'demasque', 'designe']) S[s][k] /= Math.max(1, S[s].n);
  return { styles: S, temps: temps / N, trouve: trouve / N / n, bougie: bougie / N, retourne: retourne / N };
}
if (process.argv[1] && process.argv[1].endsWith('spiritueux-mesures.js')) {
  const N = +process.argv[2] || 1000, pc = (x) => (x * 100).toFixed(0).padStart(3) + ' %';
  for (const n of +process.argv[3] ? [+process.argv[3]] : [3, 4, 6, 8, 12]) {
    const m = mesurer(n, N); console.log(`\n${n} joueurs : ${m.temps.toFixed(0)} s par séance (bougie ${pc(m.bougie)}), chasseur trouvé ${pc(m.trouve)} (au hasard ${pc(1 / (n - 1))}), sort retourné ${pc(m.retourne)}`);
    for (const s in m.styles) { const x = m.styles[s]; console.log(`  ${s.padEnd(9)} points ${x.pts.toFixed(2)}, écart aux autres ${(x.ecart >= 0 ? '+' : '') + x.ecart.toFixed(2)}, proie désignée ${pc(x.voeu)}, démasqué ${pc(x.demasque)}, désigné ${pc(x.designe)}`); }
  }
  if (!+process.argv[3]) console.log('\nPar séance, à cinq :'); if (!+process.argv[3]) for (const t in SEANCES) { const m = mesurer(5, N / 2, { type: t }); console.log(`  ${t.padEnd(8)} ${m.temps.toFixed(0)} s, bougie ${pc(m.bougie)}, trouvé ${pc(m.trouve)}`); }
}
