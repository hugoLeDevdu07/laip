// L'Île qui écoute, l'équilibre : des nuits entières avec des mains maladroites qui parlent trop. node outils/dinos-mesures.js [parties par ligne] [niveau] [joueurs] [jamais ou toujours : l'usage du pistolet]
import { Monde } from '../lib/dinos-monde.js';
import { bobines } from '../lib/dinos.js';

const N = +process.argv[2] || 40, I = globalThis.DinosIle;
// Une vraie tablée : des mains lentes, et des mots qui échappent une ou deux fois par minute à chacun.
export function chapitre(ch, n, niveau, g, blesses = 0, tete = 0.35, bavard = 1.6, tir, balles, hasard = Math.random) {
  const m = new Monde({ chapitre: ch, niveau, graine: g, hasard, joueurs: Array.from({ length: n }, (_, i) => ({ id: i + 1, ia: () => true, adresse: Math.max(0.05, Math.min(0.95, tete + (hasard() - 0.5) * 0.5)), bavard, plaies: Array.isArray(blesses) ? blesses[i] || 0 : i < blesses ? 1 : 0, balles: balles && balles[i] })) }); for (const g of m.g) g.tir = tir; let chutes = 0, chasses = 0, pris = 0; const par = {};
  while (!m.fini) { m.pas(0.05); for (const e of m.ev) { if (e[0] === 'terre') chutes++; if (e[0] === 'chasse') chasses++; if (e[0] === 'croque') { pris++; const q = m.b[e[3]].e; par[q] = (par[q] || 0) + 1; } if (e[0] === 'perdu') par.perdu = (par.perdu || 0) + 1; } m.ev = []; } return { ok: m.fini === 'passe', t: m.t, chutes, chasses, pris, m, par, tirs: m.g.reduce((s, g) => s + g.dos.tirs, 0) };
}
if (process.argv[1].endsWith('dinos-mesures.js')) {
  const TIR = process.argv[5], qui = {}; let tirs = 0; const seul = process.argv[3], tables = process.argv[4] ? [+process.argv[4]] : [1, 2, 4, 8];
  for (const niveau of seul ? [seul] : ['doux', 'normal', 'feroce']) for (const n of tables) {
    const P = I.CHAPITRES.map(() => ({ ok: 0, n: 0, t: 0, chutes: 0, chasses: 0, pris: 0 })); let gagne = 0, temps = 0, k = Math.max(5, Math.round(N / Math.sqrt(n)));
    for (let p = 0; p < k; p++) { let reste = bobines(niveau, n), ch = 0, mal = [], bal = Array(n).fill(n === 1 ? 3 : 2); while (ch < 5) { const r = chapitre(ch, n, niveau, Math.floor(Math.random() * 1e9), mal, 0.35, 1.6, TIR, bal), c = P[ch]; if (r.ok) { bal = r.m.g.map((g) => g.balles); mal = r.m.g.map((g) => (g.plaies > 1 || g.etat !== 'sorti' ? 1 : 0)); } else mal = []; for (const q in r.par) qui[q] = (qui[q] || 0) + r.par[q]; tirs += r.tirs; c.n++; c.ok += r.ok; c.t += r.t; c.chutes += r.chutes; c.chasses += r.chasses; c.pris += r.pris; temps += r.t; if (r.ok) ch++; else if (--reste < 0) break; } if (ch === 5) gagne++; }
    console.log(`${niveau.padEnd(7)} ${n} joueurs : ${Math.round(gagne / k * 100)} % s'échappent, ${(temps / k / 60).toFixed(1)} min de jeu | ` + P.map((c, i) => `${I.CHAPITRES[i].id} ${Math.round(c.ok / (c.n || 1) * 100)}% ${Math.round(c.t / (c.n || 1))}s ${(c.chasses / (c.n || 1)).toFixed(1)}ch ${(c.pris / (c.n || 1)).toFixed(1)}pr`).join(' | '), '|', Object.entries(qui).map(([q, v]) => q + ' ' + (v / k).toFixed(1)).join(', '), 'par nuit, tirs', (tirs / k).toFixed(1)); for (const q in qui) delete qui[q]; tirs = 0;
  }
}
