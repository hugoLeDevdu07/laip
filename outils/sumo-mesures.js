// L'équilibre de Sumo Néon, mesuré avec des robots : node outils/sumo-mesures.js [parties par ligne] [nombre de joueurs]
import { readFileSync } from 'node:fs';

const code = readFileSync(process.env.SUMO || new URL('../lib/atelier/offerts/sumo-neon/logique.js', import.meta.url), 'utf8');
export const jeu = new Function(code + '\n;return jeu')();
function graine(n) { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Des façons de jouer : la durée de charge change, le reste (déplacement, esquive, visée) est le même pour tous.
export const CHARGES = { parfaite: (r) => 1030 + r() * 220, petite: (r) => 250 + r() * 200, moyenne: (r) => 600 + r() * 300, glisse: (r) => 1350 + r() * 400 };

// o.lieu : un seul lieu pour les trois manches. o.niveau(i) : l'adresse du robot i. o.sansContre(i) : ce joueur ne contre jamais.
// o.aveugle(i) : ce joueur ne regarde jamais les pièges du lieu.
// o.charge(i) : style du joueur i. o.bonus : { k, tous } donne le bonus k au joueur 0 toutes les `tous` ms. o.sans : pas de bonus au sol.
export function partie(n, g, o = {}) {
  const alea = graine(g), r2 = graine(g + 77), joueurs = Array.from({ length: n }, (_, i) => ({ id: String(i), nom: 'J' + i, robot: true })), motifs = [];
  const ctx = { alea, joueurs, maintenant: 0, nom: (i) => 'J' + i, entier: (a, b) => a + Math.floor(alea() * (b - a + 1)), melanger: (t) => { if (o.lieu !== undefined && typeof t[0] === 'number') return [o.lieu, o.lieu, o.lieu]; const r = t.slice(); for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; }, penaliser: () => motifs.push(1) };
  const e = jeu.creer(ctx), proch = {}, m = { manches: [], glace: 0, sorties: 0, decor: 0, trous: 0, contres: 0, seuls: 0, duels: 0, ramasses: 0 }; let avant = '', don = 0;
  while (!jeu.fini(e)) {
    ctx.maintenant += 50; const ph = e.phase, vivants = Object.keys(e.s).filter((i) => e.s[i].vivant), nb = vivants.reduce((a, i) => a + (e.s[i].nb || 0), 0);
    if (o.sans) { e.bonus = []; e.prochainB = 1e9; } if (o.nu) { e.tambours = false; e.prochainT = e.prochainV = e.prochainD = e.prochainE = e.prochainF = 1e9; e.mg = null; }
    if (o.bonus && ph === 'combat' && e.s[0].vivant && (don -= 50) <= 0) { don = o.bonus.tous; e.s[0].b = o.bonus.k; e.s[0].bt = o.bonus.k === 3 ? 9000 : 7000; }
    jeu.tic(e, 50, ctx);
    if (ph === 'combat') {
      for (const i of vivants) if (e.s[i] && !e.s[i].vivant) { m.sorties++; m.trous += e.s[i].trou; const rec = e.s[i].par; if (rec) m.duels++; else if (/ par /.test(e.s[i].mot)) m.decor++; else m.seuls++; }
      m.ramasses += Math.max(0, vivants.reduce((a, i) => a + ((e.s[i] && e.s[i].nb) || 0), 0) - nb);
      if (e.phase !== 'combat') { m.manches.push(e.tc); m.glace += e.glace; for (const i in e.s) m.contres += e.s[i].kc; }
    }
    for (const j of joueurs) if ((proch[j.id] || 0) <= ctx.maintenant) {
      proch[j.id] = ctx.maintenant + 350 + r2() * 900; ctx.niveau = o.niveau ? o.niveau(+j.id) : 0.5; const w = JSON.parse(JSON.stringify(jeu.vue(e, j.id, ctx))); if (o.aveugle && o.aveugle(+j.id)) { w.mg = w.pe = w.re = w.tr = w.vt = null; w.bg = []; w.fl = []; w.da = []; } const a = jeu.robot(w, j.id, ctx); if (!a || a.t === 'contre' && o.sansContre && o.sansContre(+j.id)) continue;
      if (a.t === 'charge' && o.charge) a.d = CHARGES[o.charge(+j.id)](r2); jeu.action(e, j.id, a, ctx);
    }
  }
  m.duree = ctx.maintenant; m.pts = joueurs.map((j) => jeu.scores(e, ctx)[j.id]); return m;
}
const moy = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
// Points par partie du style a contre le style b, moitié-moitié.
export function duel(n, N, a, b) { const A = [], B = []; for (let g = 1; g <= N; g++) { const f = (i) => ((i + g) % 2 ? a : b); partie(n, g * 31, { charge: f }).pts.forEach((p, i) => (f(i) === a ? A : B).push(p)); } return [moy(A), moy(B)]; }
// Ce que rapporte un bonus : points du joueur 0, qui le reçoit sans arrêt, moins la moyenne des autres. Zéro : il vaut autant que rien.
export function valeur(n, N, k) { const d = []; for (let g = 1; g <= N; g++) { const p = partie(n, g * 17, { sans: true, bonus: k ? { k, tous: 7000 } : null }).pts; d.push(p[0] - moy(p.slice(1))); } return moy(d); }

// Deux moitiés de table qui ne diffèrent que par une option : points par partie de l'une et de l'autre.
export function compare(n, N, f, o = {}) { const A = [], B = []; for (let g = 1; g <= N; g++) partie(n, g * 53, Object.assign({}, o, f((i) => (i + g) % 2 === 0))).pts.forEach((p, i) => ((i + g) % 2 ? B : A).push(p)); return [moy(A), moy(B)]; }
export const NOMS = ['Toit néon', 'Île aux cerisiers', 'Volcan', 'Banquise', 'Lagon', 'Fête foraine', 'Galion', 'Station orbitale', 'Comptoir à sushis'];

if (process.argv[1] && process.argv[1].endsWith('sumo-mesures.js')) {
  const N = +process.argv[2] || 150, x = (v) => v.toFixed(2);
  for (const n of +process.argv[3] ? [+process.argv[3]] : [2, 4, 8, 12]) {
    console.log(`\n${n} joueurs`);
    for (const lieu of (process.env.LIEUX ? process.env.LIEUX.split(',').map(Number) : NOMS.map((x, i) => i))) {
      const l = Array.from({ length: N }, (_, g) => partie(n, g * 13 + 1, { lieu })), S = (k) => l.reduce((a, m) => a + m[k], 0), pc = (k) => (S(k) / S('sorties') * 100).toFixed(0) + ' %';
      const [p, q] = compare(n, N, (a) => ({ charge: (i) => (a(i) ? 'parfaite' : 'petite') }), { lieu });
      const u = compare(n, N, (a) => ({ aveugle: (i) => !a(i) }), { lieu });
      console.log(`  ${NOMS[lieu]} : manche ${moy(l.flatMap((m) => m.manches.map((t) => t / 1000))).toFixed(0)} s, dernier acte ${(S('glace') / N / 3 * 100).toFixed(0)} %, sorties par un joueur ${pc('duels')}, décor ${pc('decor')}, seul ${pc('seuls')} (dans un trou ${pc('trous')}), contres réussis par manche ${x(S('contres') / N / 3)}, parfaite ${x(p)} contre petite ${x(q)}, regarde les pièges ${x(u[0])} contre jamais ${x(u[1])}`);
    }
    let c = compare(n, N * 2, (a) => ({ sansContre: (i) => !a(i), niveau: () => 0.8 })); console.log(`  sait contrer ${x(c[0])}, ne contre jamais ${x(c[1])}`);
    c = compare(n, N, (a) => ({ niveau: (i) => (a(i) ? 1 : 0.1) })); console.log(`  robot fort ${x(c[0])}, robot faible ${x(c[1])}`);
    for (const b of ['petite', 'moyenne', 'glisse']) { const [p, q] = duel(n, N, 'parfaite', b); console.log(`  parfaite ${x(p)} contre ${b} ${x(q)} (${((p / q - 1) * 100).toFixed(0)} %)`); }
    console.log('  bonus reçu sans arrêt, écart avec les autres : ' + [0, 1, 2, 3].map((k) => ['rien', 'Colosse', 'Éclair', 'Tournis'][k] + ' ' + x(valeur(n, N * 2, k))).join(', '));
  }
}
