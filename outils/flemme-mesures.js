// À bas la Flemme ! : la difficulté, et ce que vaut chaque façon de jouer. node outils/flemme-mesures.js [parties] [caler | force | choix | partie]
// La difficulté se règle avec des mains maladroites, jamais avec les joueurs IA de la partie.
import { CRI, FORCES, GANT, Monde } from '../lib/flemme-monde.js';
import '../public/flemme-corps.js';
const R = globalThis.FlemmeRegles, moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 1) => x.toFixed(d).replace('.', ','), pc = (x) => f(x * 100, 0) + ' %';
// Une épreuve entière. mains : l'adresse de chacun, de 0 à 1. avant(m) et pas(m) changent une habitude ; ev(e, m) écoute.
export function epreuve(e, mains, o = {}) {
  const m = new Monde({ epreuve: e, niveau: o.niveau, hasard: o.hasard, reste: o.reste, tour: o.tour, cales: o.cales, joueurs: mains.map((v, i) => ({ id: i + 1, niveau: v, ia: o.ia ? () => o.ia(i) : undefined })) }); if (o.avant) o.avant(m);
  while (!m.fini && m.t < 200) { if (o.pas) o.pas(m); m.pas(0.05); if (o.ev) for (const x of m.ev) o.ev(x, m); m.ev = []; } return m;
}
// Une table ordinaire en soirée : des mains entre 0,1 et 0,7. Pour l'équilibre, entre 0 et 0,4 : debout sur un pied, on tombe plus que dans un calcul.
export const table = (n, h = Math.random, e = '') => Array.from({ length: n }, () => (e === 'tour' ? h() * 0.4 : 0.1 + h() * 0.6));
// Un combat entier : trois cafés, et la Flemme garde tous les coups déjà reçus quand on y retourne.
export function combat(n, o = {}) {
  const h = o.hasard || Math.random, v = o.mains || table(n, h), P = R.programme(o.taille || 'normal', h); let cafes = 3, i = 0, reste = 1, t = 0, essais = 0, cales = null; const rates = {};
  while (i < P.length && cafes > 0) { const m = epreuve(P[i][0], P[i][0] === 'tour' ? v.map((x) => (x - 0.1) * 0.67) : v, { niveau: o.niveau, hasard: h, reste, tour: P[i][1], cales, ia: o.ia }); essais++; t += m.t; cales = m.cales; if (m.fini === 'gagne') { i++; reste = 1; } else { cafes--; reste = m.pv; rates[P[i][0]] = (rates[P[i][0]] || 0) + 1; } }
  return { gagne: i === P.length, t, essais, cafes, rates, epreuves: i };
}
// Une table qui crie au doigt : on le pose 0,25 à 0,65 s après le début du bâillement, et on en oublie un sur vingt. toujours : on ne le lève jamais.
export function auDoigt(toujours = false) {
  return { ia: () => false, avant: (m) => { for (const g of m.g) Object.assign(g, { poumons: globalThis.FlemmeCorps.Souffle(), cycle: -1, pose: 0 }); }, pas: (m) => { for (const g of m.g) {
    if (g.cycle !== m.cycle) { g.cycle = m.cycle; g.pose = m.h() < 0.05 ? 99 : 0.25 + m.h() * 0.4; } m.geste(g, { c: CRI.doigt * g.poumons(toujours || (m.mode === 'crie' && m.mt > g.pose), 0.05) }); } } };
}
// Ce qu'on vise du premier coup. En normal, le gant passe presque toujours, et le reste quatre fois sur cinq : trois cafés laissent alors gagner neuf tables sur dix.
export const BUTS = { doux: { gant: 0.98, reste: 0.97 }, normal: { gant: 0.92, reste: 0.82 }, feroce: { gant: 0.75, reste: 0.63 } };

if (process.argv[1] && process.argv[1].endsWith('flemme-mesures.js')) {
  const N = +process.argv[2] || 200, seul = process.argv[3], LES = Object.keys(R.EPREUVES);
  // Cherche les forces qui laissent gagner BUTS des tables maladroites du premier coup. À recopier dans FORCES.
  if (seul === 'caler') for (const niveau of process.argv[5] ? [process.argv[5]] : ['doux', 'normal', 'feroce']) for (const e of process.argv[4] ? [process.argv[4]] : LES) {
    const F = FORCES[niveau][e], but = BUTS[niveau][e] || BUTS[niveau].reste, L = []; [1, 2, 3, 4, 6, 8, 12].forEach((n, i) => { let a = 1, b = 400; for (let k = 0; k < 10; k++) { const c = Math.sqrt(a * b); F[i] = c; if (i < 6) F[i + 1] = c; let g = 0; for (let x = 0; x < N; x++) g += epreuve(e, table(n, Math.random, e), { niveau }).fini === 'gagne'; if (g / N > but) a = c; else b = c; } const v = Math.sqrt(a * b); F[i] = v; L.push(+v.toFixed(v < 20 ? 1 : 0)); }); console.log(`${niveau} ${e}: [${L.join(', ')}],`);
  }
  if (!seul || seul === 'force') for (const e of LES) for (const niveau of ['doux', 'normal', 'feroce']) {
    console.log(`${e}, ${niveau} : ` + [1, 2, 4, 8, 12].map((n) => { const M = [], c = {}; for (let i = 0; i < N; i++) M.push(epreuve(e, table(n, Math.random, e), { niveau, ev: (x) => { c[x[0]] = (c[x[0]] || 0) + 1; } })); const g = M.filter((m) => m.fini === 'gagne'); return `${n} j. ${pc(g.length / N)} en ${f(moy(g.map((m) => m.t)), 0)} s` + (process.argv[4] ? ` (reste ${pc(moy(M.filter((m) => m.fini !== 'gagne').map((m) => m.pv)))}, ${Object.entries(c).map(([k, v]) => k + ' ' + f(v / N)).join(' ')})` : ''); }).join(' ; '));
  }
  if (!seul || seul === 'choix') {
    // Ce que vaut une façon de jouer, à quatre, en normal : la part des tables qui gagnent du premier coup, et les dégâts par minute.
    const dit = (nom, e, o = {}, mains = null) => { const M = []; for (let i = 0; i < N; i++) M.push(epreuve(e, mains ? mains() : table(4, Math.random, e), o)); console.log(`${R.EPREUVES[e].nom}, ${nom} : gagné ${pc(moy(M.map((m) => +(m.fini === 'gagne'))))}, ${f(moy(M.map((m) => m.pris / m.force / m.t * 60)), 2)} Flemme par minute`); };
    const rien = { ia: () => false };
    for (const e of LES) { dit('table ordinaire', e); dit('ne rien faire', e, rien); dit('un seul sur quatre joue', e, { ia: (i) => i === 0 }); }
    // Le gant : se retenir au premier coup pour battre son record ensuite, ou ne donner qu'à la fin.
    dit('se retenir aux deux premiers coups', 'gant', { avant: (m) => { const s = m.J.geste; m.geste = function (g, v) { if (m.coup < 2 && m.h() < 0.45) return; s.call(m.J, m, g, v); }; } }); dit('ne secouer que les trois dernières secondes', 'gant', { avant: (m) => { const s = m.J.geste; m.geste = function (g, v) { if (m.mt < GANT.charge - 3) return; s.call(m.J, m, g, v); }; } }); dit('les trois premières secondes seulement', 'gant', { avant: (m) => { const s = m.J.geste; m.geste = function (g, v) { if (m.mt > 3) return; s.call(m.J, m, g, v); }; } });
    // Taper ou sauter au hasard, à toutes les vitesses : ça ne doit jamais valoir un vrai geste.
    for (const e of ['corde', 'oreillers', 'rideau', 'hou']) for (const cadence of [1, 2, 3, 5]) { const t = {}; dit(`au hasard, ${cadence} fois par seconde`, e, { ...rien, pas: (m) => { for (const g of m.g) if (m.h() < cadence * 0.05) { if (e === 'corde') m.geste(g, { j: m.t * 1000 }); else m.geste(g, { t: m.t * 1000, c: e === 'oreillers' ? 1 + Math.floor(m.h() * 2) : undefined }); } void t; } }); }
    dit('taper des deux côtés à chaque oreiller', 'oreillers', { ...rien, pas: (m) => { for (const g of m.g) for (const b of m.temps) if (!g.plans.has(b.i) && m.t >= b.t + 0.08) { g.plans.set(b.i, 1); m.geste(g, { t: m.t * 1000, c: 1 }); m.geste(g, { t: m.t * 1000, c: 2 }); } } });
    dit('crier sans arrêt', 'cri', { ...rien, pas: (m) => { for (const g of m.g) m.geste(g, { c: 0.55 }); } }); dit('crier au doigt', 'cri', auDoigt()); dit('au doigt, sans jamais le lever', 'cri', auDoigt(true));
    dit('chacun son tour au rideau', 'rideau', { avant: (m) => { m.g.forEach((g, i) => { g.biais = (i % 2) * 0.32 - 0.05; }); } });
    dit('pencher au hasard', 'tour', { ...rien, pas: (m) => { for (const g of m.g) if (m.h() < 0.1) m.geste(g, { p: m.h() * 2 - 1 }); } });
  }
  if (!seul || seul === 'partie') for (const niveau of ['doux', 'normal', 'feroce']) for (const n of [1, 2, 4, 8, 12]) { const L = [], c = {}; for (let i = 0; i < N; i++) { const r = combat(n, { niveau }); L.push(r); for (const k in r.rates) c[k] = (c[k] || 0) + r.rates[k]; } console.log(`${niveau}, ${n} joueurs : Flemme vaincue ${pc(moy(L.map((r) => +r.gagne)))}, ${f(moy(L.map((r) => r.t)) / 60)} min d’effort, ${f(moy(L.map((r) => 3 - r.cafes)))} café perdu. Ratées : ${Object.entries(c).map(([k, v]) => k + ' ' + f(v / N, 2)).join(', ')}`); }
}
