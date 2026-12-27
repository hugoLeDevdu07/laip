// Des tables maladroites jouent à « La Table vivante » : combien de cœurs, combien de temps, qui gagne. À relancer après tout réglage de lib/vivante-monde.js.
// Usage : node outils/vivante-mesures.js [parties par ligne]
// Une main simulée réagit en 0,5 à 1 s, pose son téléphone en 1,3 à 3 s, trouve les deux portes en 0,4 à 1 s, et se trompe une fois sur douze. Les premières fois, elle est plus lente.
import { pathToFileURL } from 'node:url';
import { Monde, COEURS } from '../lib/vivante-monde.js';
const R = globalThis.VivanteRegles, { suite } = R, moy = (l) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length);
export { suite, moy };

const PAS = 0.05;
export function gauss(h) { return Math.sqrt(-2 * Math.log(1 - h())) * Math.cos(2 * Math.PI * h()); }
// Une table : un talent par personne (1 : ordinaire, plus grand : plus lent), et ce qu'elle a déjà appris.
export function table(n, h, talent = 1) { return Array.from({ length: n }, (_, i) => ({ id: i + 1, talent: talent * Math.exp(gauss(h) * 0.16), appris: 0, occupe: 0 })); }
// Fait jouer une équipe pendant un pas. o : { lent, bonbon(piste) → vrai pour en donner un, aveugle : personne ne couvre }
export function mains(m, p, gens, T, h, o = {}) {
  const t = m.t, qui = (id) => gens.find((g) => g.id === id), libre = (sauf) => gens.filter((g) => g.id !== sauf && g.occupe <= t && p.de(g.id) && p.de(g.id).la);
  for (const n of p.chaine) {
    if (n.lien || n.k <= p.i || !p.de(n.id).la) continue; const a = p.noeud(n.k - 1), cle = `${p.no}:${n.k}:${n.id}:${n.deja ? 'r' + p.de(n.id).refaits : n.g}`; if (!a) continue;
    if (!T[cle]) { // qui s'en charge, et quand les deux doigts seront posés
      const g = qui(n.id), lent = g.talent * (o.lent || 1) * (1 + 0.7 * Math.max(0, 1 - g.appris / 3)); if (!n.deja && g.occupe > t) continue; let d;
      if (n.deja) { const x = libre()[0]; if (!x) continue; d = (0.7 + h() * 0.9 + 0.4 + h() * 0.6) * x.talent; x.occupe = t + d; } else {
        d = (0.5 + h() * 0.5 + 1.9 * Math.exp(gauss(h) * 0.35) + 0.4 + h() * 0.6 + (gens.length === 2 ? 0.4 : 0)) * lent; if (h() < 0.08) d += 1.5 + h() * 2.5; if (n.leurre) d += 0.3 + (h() < 0.25 ? 1.4 : 0); g.occupe = t + d; g.appris++;
      }
      T[cle] = t + d;
    }
    if (t >= T[cle]) { m.sentir(n.id, { bouge: true, penche: false }); m.toucher(a.id, 's', true); m.toucher(n.id, 'e', true); }
  }
  if (p.hibou && !o.aveugle) { const cle = `h${p.no}:${p.i}`, n = p.noeud(p.i); if (!T[cle]) { const x = libre()[0]; if (x) { T[cle] = t + (0.6 + h() * 0.9) * x.talent; x.occupe = T[cle] + 0.6; } } else if (t >= T[cle]) m.toucher(n.id, 'c', true); }
  if (o.bonbon && p.bonbons && p.etat === 'marche' && o.bonbon(p, m)) m.bonbon(p.noeud(p.i).id);
}
// Une traversée entière. Rend le monde, une fois fini.
export function traverser(o) {
  const h = o.hasard, m = new Monde({ lieu: o.lieu || 'nappe', rang: o.rang || 0, niveau: o.niveau || 'normal', table: o.table || 'grande', equipes: o.gens.map((l) => l.map((g) => ({ id: g.id, w: 390, h: 660 }))), durees: o.durees || [], fois: o.fois || {}, hasard: h, premiere: !!o.premiere }), T = {}; m.mini = m.pistes.map(() => 9); for (const l of o.gens) for (const g of l) g.occupe = 0;
  for (let i = 0; i < 400 / PAS && !m.fini; i++) { m.pistes.forEach((p, k) => mains(m, p, o.gens[k], T, h, o)); m.pas(PAS); if (o.voir) o.voir(m); m.ev = []; } return m;
}
// Une partie : les lieux à la suite, avec le rythme de la table qui se précise.
export function partie(n, o = {}) {
  const h = o.hasard || suite(1), gens = o.gens || [table(n, h, o.talent)], durees = [], fois = {}, l = o.lieux || R.programme(o.duree || 'normal', h);
  return l.map((lieu, rang) => { const m = traverser({ ...o, hasard: h, gens, lieu, rang, durees, fois, premiere: rang === 0 }); for (const p of m.pistes) for (const g of p.tels) fois[g.id] = g.fois; return m; });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const N = +process.argv[2] || 60, p100 = (x) => String(Math.round(x * 100)).padStart(3), f = (x) => x.toFixed(1).padStart(5);
  for (const niveau of ['doux', 'normal', 'feroce']) for (const n of [2, 3, 4, 5, 8, 12]) {
    const l = []; for (let i = 0; i < N; i++) l.push(...partie(n, { niveau, hasard: suite(i * 77 + n) }).map((m, rang) => ({ m, rang })));
    const arr = l.filter((x) => x.m.fini === 'gagne'), c = (x) => (x.m.fini === 'gagne' ? x.m.pistes[0].coeurs : 0);
    console.log(niveau.padEnd(7), String(n).padStart(2), 'joueurs : rentrée', p100(arr.length / l.length), '%  cœurs', f(moy(l.map(c))), '/', COEURS, ' durée', f(moy(l.map((x) => x.m.t))), 's  pont', f(moy(l.map((x) => x.m.M))), 's  pas', f(moy(l.map((x) => x.m.pas0))), ' par rang', [0, 1, 2, 3, 4].map((r) => p100(moy(l.filter((x) => x.rang === r).map((x) => +(x.m.fini === 'gagne'))))).join(' '));
  }
  for (const lieu of Object.keys(R.LIEUX)) console.log(lieu.padEnd(9), [2, 3, 5].map((n) => { const l = []; for (let i = 0; i < N * 2; i++) l.push(partie(n, { lieux: ['nappe', lieu, lieu], hasard: suite(i * 31 + n) })[2]); return `${n} : ${p100(moy(l.map((m) => +(m.fini === 'gagne'))))} % ${f(moy(l.map((m) => (m.fini === 'gagne' ? m.pistes[0].coeurs : 0))))} cœurs ${f(moy(l.map((m) => m.t)))} s`; }).join('   '));
}
