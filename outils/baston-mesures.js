// Rayon Baston : ce que vaut chaque épreuve et chaque coup, mesuré sur des centaines de courses jouées par des joueurs IA plus ou moins adroits.
// node outils/baston-mesures.js [courses]
import { EPREUVES, Monde, note, REGLES } from '../lib/baston-monde.js';
const P = globalThis.BastonPiste, moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 1) => x.toFixed(d).replace('.', ','), hasardDe = (g) => () => ((g = (g * 48271) % 2147483647) - 1) / 2147483646;

// Une course entière. niveaux : l'adresse de chacun, de 0 à 1. avant(m) : pour priver un joueur d'un coup.
export function course(niveaux, { graine = 1, lieu = 0, epreuves = ['guirlande', 'vigile', 'ballon'], avant } = {}) {
  const m = new Monde({ graine, lieu, epreuves, hasard: hasardDe(graine * 7 + 13), joueurs: niveaux.map((n, i) => ({ id: i + 1, niveau: n })) }); if (avant) avant(m);
  const ev = []; let ouvert = 0; while (!m.fini && m.t < 400) { m.pas(0.05); for (const e of m.ev) ev.push([m.t, ...e]); m.ev = []; const s = m.g.map((g) => g.s).sort((a, b) => b - a); ouvert = Math.max(ouvert, m.arrives ? 0 : s[0] - s[1]); }
  return { m, ev, notes: m.g.map(note), temps: m.g.map((g) => g.temps), duree: m.t };
}
export function gagnant(r) { const M = Math.max(...r.notes); return r.notes.indexOf(M); }
export const tirage = (i, courses = 3) => P.programme(i * 101 + 7, courses);

if (process.argv[1] && process.argv[1].endsWith('baston-mesures.js')) {
  const N = +process.argv[2] || 200, egaux = (n) => Array(n).fill(0.5);
  console.log('Durée, dépassements, avance du premier à l’arrivée :');
  for (const n of [2, 4, 6, 8, 10]) { const l = []; for (let i = 0; i < N; i++) { const c = tirage(i)[i % 3]; l.push(course(egaux(n), { graine: i + 1, ...c })); } const e = l.map((r) => { const t = r.temps.filter((x) => x !== null).sort((a, b) => a - b); return t.length > 1 ? t[1] - t[0] : 12; }); console.log(`  à ${n} : ${f(moy(l.map((r) => r.duree)), 0)} s, ${f(moy(l.map((r) => r.m.depassements)), 0)} dépassements, ${f(moy(e))} s d’avance, ${f(100 * moy(l.map((r) => r.temps.filter((x) => x === null).length / n)))} % n’arrivent pas`); }
  console.log('L’adroit (0,8) contre des moyens (0,5) gagne :');
  for (const n of [2, 4, 8]) { let g = 0; for (let i = 0; i < N * 2; i++) { const p = i % n, niv = egaux(n); niv[p] = 0.8; if (gagnant(course(niv, { graine: i + 1, ...tirage(i)[i % 3] })) === p) g++; } console.log(`  à ${n} : ${f(100 * g / N / 2, 0)} % des courses (le hasard seul donnerait ${f(100 / n, 0)} %)`); }
  console.log('Chaque épreuve : du départ à la sortie, en secondes (adroit, moyen, maladroit), et l’écart entre le premier et le dernier sortis :');
  for (const q of Object.keys(EPREUVES)) {
    const T = {}, ec = []; for (const niv of [0.9, 0.5, 0.15]) { const l = []; for (let i = 0; i < Math.ceil(N / 4); i++) { const r = course([niv, niv, niv, niv], { graine: i + 1, epreuves: [q, q, q] }); for (const k of [1, 3, 5]) { const S = r.ev.filter((e) => e[1] === 'sort'), go = r.m.E[k].go, t = r.ev.filter((e) => e[1] === 'sort' && e[0] > go && e[0] < go + 30).map((e) => e[0] - go).slice(0, 4); l.push(...t); if (niv === 0.5) ec.push(Math.max(...t) - Math.min(...t)); void S; } } T[niv] = moy(l); } console.log(`  ${q.padEnd(11)} ${f(T[0.9])}  ${f(T[0.5])}  ${f(T[0.15])}   écart ${f(moy(ec))} s`);
  }
  console.log('Ce que rapporte chaque coup, en places gagnées sur quatre (0 = rien) :');
  const sans = { cri: (m) => { m.crier = function (g, k) { return g.n === m.prive ? false : Monde.prototype.crier.call(m, g, k); }; }, promo: (m) => { const v = m.rencontrer; m.rencontrer = function (g, o) { if (g.n === m.prive && o.q === 'promo') return; v.call(m, g, o); }; } };
  for (const q in sans) { const pl = []; for (let i = 0; i < N * 2; i++) { const p = i % 4, r = course(egaux(4), { graine: i + 1, ...tirage(i)[i % 3], avant: (m) => { m.prive = p; sans[q](m); } }); pl.push(1 + r.notes.filter((x) => x > r.notes[p]).length); } console.log(`  se passer de « ${q} » : ${f(moy(pl), 2)}e place en moyenne, au lieu de 2,5`); }
  console.log('Les places de départ, à 6 joueurs égaux (victoires en %) :'); const v = Array(6).fill(0); for (let i = 0; i < N * 3; i++) v[gagnant(course(egaux(6), { graine: i + 1, ...tirage(i)[i % 3] }))]++; console.log('  ' + v.map((x) => f(100 * x / N / 3, 0)).join(' '));
  const cri = []; for (let i = 0; i < N; i++) { const r = course(egaux(6), { graine: i + 1, ...tirage(i)[i % 3] }); cri.push(...r.ev.filter((e) => e[1] === 'cri').map((e) => e[4].length)); } console.log(`Un cri touche ${f(moy(cri), 2)} joueur, soit ${f(REGLES.cri.gain + moy(cri) * REGLES.cri.recul, 1)} m gagnés sur la table.`);
}
