// Mesure l'équilibre de La Guerre des comptoirs sur des duels simulés.
// node outils/comptoirs-mesures.js triangle|strategies|niveaux|durees|libre|choix|tout [parties]
import { pathToFileURL } from 'node:url';
import { COUP, DUREE, EPOQUES, LONGUEUR, Monde, Patron, ROLES, simuler, TROUPES } from '../lib/comptoirs-monde.js';

// À dépense égale, qui reste debout ? Deux files qui se rencontrent au milieu, sans revenus. Rend la part de budget restante du gagnant, signée.
export function rencontre(a, b, budget = 600, n = 20) {
  let s = 0; for (let k = 0; k < n; k++) {
    const m = new Monde({ duree: 210 }); for (const [i, r] of [[0, a], [1, b]]) { const T = TROUPES[r], N = Math.round(budget / T.cout); for (let q = 0; q < N; q++) m.camps[i].troupes.push({ n: ++m.numero, role: r, epoque: 0, p: 14 - q * 1.7, pv: T.pv, max: T.pv, force: T.force, attend: 0, coups: 0, touche: -9 }); m.camps[i].or = -1e9; }
    m.prochainVote = 1e9; while (!m.fini && m.camps[0].troupes.length && m.camps[1].troupes.length) m.pas(0.05); const v = (c) => c.troupes.reduce((x, u) => x + TROUPES[u.role].cout * u.pv / u.max, 0); s += (v(m.camps[0]) - v(m.camps[1])) / budget;
  } return s / n;
}
// Des façons de jouer figées, pour vérifier qu'aucune ne gagne contre toutes.
const epoque = (m, i) => { const c = m.camps[i], E = EPOQUES[c.epoque]; if (E.suivante && c.renom >= E.suivante) m.evoluer(i); };
const coup = (m, i, seuil) => { const c = m.camps[1 - i]; if (c.troupes.length >= seuil) m.frapper(i, 0.5); };
const suite = (l) => (m, i, P) => { epoque(m, i); if (!EPOQUES[m.camps[i].epoque].suivante) coup(m, i, 4); P.k ??= 0; if (m.former(i, l[P.k % l.length])) P.k++; };
export const STRATEGIES = {
  'que des fêtardes': suite(['fetarde']), 'que des videurs': suite(['videur']), 'que des lanceurs': suite(['lanceur']), 'que des fûts': suite(['fut']),
  'videur puis lanceurs': suite(['videur', 'lanceur', 'lanceur']), 'fêtardes et fût': suite(['fetarde', 'fetarde', 'fut']), 'un de chaque': suite(['videur', 'lanceur', 'fetarde', 'fut']),
  'tout sur le toit': (m, i, P) => { if (m.camps[i].tireuse < 3) { epoque(m, i); m.renforcer(i); return; } suite(['videur', 'lanceur', 'fut'])(m, i, P); },
  'coups sans évoluer': (m, i, P) => { const c = m.camps[i]; coup(m, i, 3); if (m.t > m.duree * 0.6) epoque(m, i); P.k ??= 0; if (m.former(i, ['videur', 'lanceur', 'fetarde'][P.k % 3])) P.k++; },
  'économe puis vague': (m, i, P) => { epoque(m, i); const c = m.camps[i], d = m.camps[1 - i].troupes[0]; P.v = c.or > 420 * EPOQUES[c.epoque].prix || P.v && c.or > 80 * EPOQUES[c.epoque].prix; P.k ??= 0; if ((P.v || d && d.p > 28) && m.former(i, ['videur', 'lanceur', 'fut'][P.k % 3])) P.k++; },
  'réfléchi': null,
};
const patron = (m, i, nom, niveau = 0.75) => { const plan = STRATEGIES[nom], P = new Patron(m, i, { niveau, plan }); return P; };
export function duel(a, b, n = 40, duree = DUREE) { let g = 0; for (let k = 0; k < n; k++) { const m = new Monde({ duree }); simuler(m, [patron(m, 0, a), patron(m, 1, b)]); g += m.vainqueur === null ? 0.5 : m.vainqueur === 0 ? 1 : 0; } return g / n; }
export function niveaux(a, b, n = 60, duree = DUREE, libre = false) { const r = { a: 0, nul: 0, bar: 0, t: 0, epoques: EPOQUES.slice(1).map(() => []), coups: 0, ecart: 0, tetes: 0 }; for (let k = 0; k < n; k++) { const m = new Monde({ duree, libre }), P = [new Patron(m, 0, { niveau: a }), new Patron(m, 1, { niveau: b })]; let tete = null; while (!m.fini) { P.reverse(); for (const p of P) p.pas(0.1); m.pas(0.1); m.ev = []; const d = m.camps[0].vie - m.camps[1].vie, q = Math.abs(d) < 0.05 ? tete : d > 0 ? 0 : 1; if (tete !== null && q !== tete) r.tetes++; tete = q; } r.a += m.vainqueur === 0; r.nul += m.vainqueur === null; r.bar += m.fini === 'bar'; r.t += m.t; r.ecart += Math.abs(m.camps[0].vie - m.camps[1].vie); for (const c of m.camps) { r.coups += c.bilan.coups / 2; c.bilan.epoques.slice(1).forEach((x, e) => r.epoques[e].push(x)); } } for (const k of ['a', 'nul', 'bar', 't', 'coups', 'ecart', 'tetes']) r[k] /= n; r.epoques = r.epoques.map((l) => [Math.round(l.reduce((x, y) => x + y, 0) / (l.length || 1)), +(l.length / n / 2).toFixed(2)]); return r; }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const quoi = process.argv[2] || 'tout', N = +process.argv[3] || 40, pc = (x) => String(Math.round(x * 100)).padStart(4);
  if (['triangle', 'tout'].includes(quoi)) { console.log('À dépense égale (part du budget restante, + si la ligne gagne)'); for (const a of ROLES) console.log(a.padEnd(9), ROLES.map((b) => pc(rencontre(a, b))).join(' ')); }
  if (['strategies', 'tout'].includes(quoi)) { const l = Object.keys(STRATEGIES); console.log('\nVictoires de la ligne contre la colonne, en %'); for (const a of l) { const v = l.map((b) => duel(a, b, N)); console.log(a.padEnd(22), v.map(pc).join(' '), '  moyenne', pc(v.reduce((x, y) => x + y, 0) / l.length), '  pire', pc(Math.min(...v))); } }
  if (['niveaux', 'tout'].includes(quoi)) { console.log('\nNiveaux de patron IA'); for (const [a, b] of [[0.6, 0.6], [0.9, 0.9], [0.9, 0.6], [0.6, 0.3], [0.9, 0.3], [0.6, 0]]) console.log(a, 'contre', b, JSON.stringify(niveaux(a, b, N * 2))); }
  if (['choix', 'tout'].includes(quoi)) { // se priver d'une chose, ou en abuser, contre un patron du même niveau : autour de 50 partout, un peu moins quand on se prive
    const b = { niveau: 0.8 }, l = { 'sans tireuse': { ...b, essai: { sansToit: 1 } }, 'sans coup': { ...b, essai: { sansCoup: 1 } }, 'goût fêtardes': { ...b, gouts: { fetarde: 1 } }, 'goût videurs': { ...b, gouts: { videur: 1 } }, 'goût lanceurs': { ...b, gouts: { lanceur: 1 } }, 'goût fûts': { ...b, gouts: { fut: 1 } }, 'même jeu': b };
    console.log('\nVictoires en se privant ou en abusant, en %'); for (const k in l) { let g = 0; for (let i = 0; i < N * 2; i++) { const m = new Monde({}); simuler(m, [new Patron(m, 0, l[k]), new Patron(m, 1, b)]); g += m.vainqueur === null ? 0.5 : +(m.vainqueur === 0); } console.log(k.padEnd(16), pc(g / N / 2)); }
  }
  if (['durees', 'tout'].includes(quoi)) { console.log('\nDurées'); for (const d of [160, 240, 330]) console.log(d, JSON.stringify(niveaux(0.7, 0.7, N * 2, d))); }
  if (['libre', 'tout'].includes(quoi)) { // sans limite de temps, chaque duel doit finir, même entre deux joueurs qui n'osent pas avancer
    const prudent = (m, i, P) => { epoque(m, i); if (m.camps[i].tireuse < 3) return m.renforcer(i); const d = m.camps[1 - i].troupes[0]; if (d && d.p > LONGUEUR / 2) { P.k ??= 0; if (m.former(i, ['videur', 'lanceur', 'fetarde'][P.k % 3])) P.k++; } };
    const l = { 'même niveau': null, 'économes': STRATEGIES['économe puis vague'], 'tout sur le toit': STRATEGIES['tout sur le toit'], 'qui n’envoient que pour se défendre': prudent, 'qui ne font rien': () => {} };
    console.log('\nSans limite de temps, durée en secondes'); for (const k in l) { const t = []; let nuls = 0; for (let i = 0; i < N; i++) { const m = new Monde({ libre: true }); simuler(m, [0, 1].map((c) => new Patron(m, c, { niveau: 0.7, plan: l[k] }))); t.push(m.t); nuls += m.vainqueur === null; } t.sort((a, b) => a - b); console.log(k.padEnd(36), 'médiane', Math.round(t[N >> 1]), ' neuf sur dix sous', Math.round(t[Math.floor(N * 0.9)]), ' au pire', Math.round(t[N - 1]), ' nuls', nuls); }
  }
}
