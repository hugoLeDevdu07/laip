// L'équilibre de Grillé !, mesuré : ce que rapporte chaque mini-jeu à celui qui répond au hasard, à celui qui connaît un peu les autres,
// et à celui qui est sur le gril ; puis des parties entières pour compter les gorgées. Lancer : node outils/toz-mesures.js
import { fileURLToPath } from 'node:url';
import * as R from '../lib/toz/regles.js';

const pile = (p = 0.5) => Math.random() < p, un = (n) => Math.floor(Math.random() * n);
const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += Math.random(); return s - 6; };
const pese = (w) => { let r = Math.random() * w.reduce((a, b) => a + b, 0); return w.findIndex((x) => (r -= x) <= 0); };
// savoir : la part des réponses des autres que ce joueur connaît vraiment (0 = au hasard).
const MODELES = {
  jamais(n, savoir) { const p = 0.15 + Math.random() * 0.7, l = Array.from({ length: n - 1 }, () => pile(p)), vrai = l.filter(Boolean).length; const vu = l.reduce((s, x) => s + (pile(savoir) ? +x : 0.5), 0); return { devin: R.devinerNombre(Math.round(vu + (Math.random() - 0.5) * 0.01), vrai, n) }; },
  prefere(n, savoir) { const p = 0.25 + Math.random() * 0.5, l = Array.from({ length: n - 1 }, () => pile(p)), a = l.filter(Boolean).length; let s = 0; for (const x of l) if (pile(savoir)) s += x ? 1 : -1; return { devin: R.devinerMajorite(s > 0 || (s === 0 && pile()) ? 'a' : 'b', a, n - 1 - a) }; },
  // Chaque question fait penser à certains plus qu'à d'autres. Au hasard : on vote pour n'importe qui. Sinon, au feeling, comme les autres.
  pourrait(n, savoir) { const w = Array.from({ length: n }, () => -Math.log(1 - Math.random())), v = Array.from({ length: n - 1 }, () => pese(w)); return { devin: R.devinerElu(savoir ? pese(w) : un(n), v, n) }; },
  toimoi(n, savoir) { const d = pile(), dit = pile(savoir) ? d : pile(); return { devin: R.pileOuFace(dit === d), gril: R.pileOuFace(d) }; },
  thermo(n, savoir) { const note = Math.max(0, Math.min(10, Math.round(5.3 + gauss() * 2.3))), un1 = () => R.devinerNote(Math.max(0, Math.min(10, Math.round(savoir ? note * savoir + 5.3 * (1 - savoir) + gauss() * 1.5 : 5 + gauss() * 0.8))), note), l = Array.from({ length: n - 1 }, un1); return { devin: l[0], gril: R.moyenneDe(l) }; },
  pipeau(n, savoir) { const vrai = pile(), l = Array.from({ length: n - 1 }, () => (pile(savoir) ? vrai : pile())), d = l.filter((x) => x !== vrai).length; return { devin: R.pileOuFace(l[0] === vrai), gril: R.conteur(d, n - 1) }; },
  av(n, savoir) { const action = pile(), valide = pile(2 / 3); return { devin: R.pileOuFace(pile(savoir) || pile()), gril: action ? (valide ? R.ACTION.validee : R.ACTION.ratee) : R.VERITE }; },
};
const MIN = { pourrait: 3, toimoi: 3, thermo: 3 };
export function mesurer(mini, n, savoir = 0, tirages = 40000) {
  if (n < (MIN[mini] || 2)) return null; let d = 0, g = 0, b = 0, aGril = false;
  for (let i = 0; i < tirages; i++) { const x = MODELES[mini](n, savoir); d += x.devin; b += R.braise(x.devin); if ('gril' in x) { g += x.gril; aGril = true; } }
  return { devin: d / tirages, braise: b / tirages, gril: aGril ? g / tirages : null };
}
export const MINIS_MESURES = Object.keys(MODELES);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = (x) => (x === null ? '   - ' : x.toFixed(2).replace('.', ',').padStart(5));
  console.log('Points moyens par manche (devin au hasard / devin qui connaît à 40 % / joueur sur le gril / braise au hasard)');
  for (const k of MINIS_MESURES) console.log(k.padEnd(9), [2, 3, 4, 5, 6, 8, 12].map((n) => { const a = mesurer(k, n), s = mesurer(k, n, 0.4); return a ? `${n} j. ${f(a.devin)} ${f(s.devin)} ${f(a.gril)} ${f(a.braise)}` : `${n} j.  -`; }).join(' | '));
}
