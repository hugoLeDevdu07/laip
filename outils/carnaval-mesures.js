// Le Roi Carnaval : la difficulté, et ce que vaut chaque choix. node outils/carnaval-mesures.js [parties]
// La difficulté se règle avec des mains maladroites (`gauche`), jamais avec les joueurs IA de la partie.
import { FORCES, GARDE, Monde } from '../lib/carnaval-monde.js';
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 1) => x.toFixed(d).replace('.', ','), pc = (x) => f(x * 100, 0) + ' %';
export function chasse(mains, quartier, o = {}) { const m = new Monde({ quartier, niveau: o.niveau, echelle: o.echelle, hasard: o.hasard, blessures: o.blessures, joueurs: mains.map((v, i) => ({ id: i + 1, niveau: v, gauche: o.gauche !== false, ia: o.ia ? () => o.ia(i) : undefined })) }); if (o.avant) o.avant(m); while (!m.fini) { if (o.pas) o.pas(m); m.pas(0.05); if (o.ev) for (const e of m.ev) o.ev(e, m); m.ev = []; } return m; }
// Une table ordinaire : des mains entre 0,1 et 0,7.
export const table = (n, h = Math.random) => Array.from({ length: n }, () => 0.1 + h() * 0.6);
if (process.argv[1] && process.argv[1].endsWith('carnaval-mesures.js')) {
  const N = +process.argv[2] || 200, seul = process.argv[3];
  // Cherche les forces du Roi qui laissent gagner `but` des tables maladroites du premier coup. À recopier dans FORCES.
  if (seul === 'caler') { for (const q of process.argv[4] ? [+process.argv[4]] : [0, 1, 2]) { const but = [0.66, 0.6, 0.54][q], L = []; for (let n = 1; n <= 8; n++) { let a = 8, b = 150; for (let k = 0; k < 8; k++) { const c = (a + b) / 2; FORCES.quartiers[q][n - 1] = c; let g = 0; for (let i = 0; i < N; i++) g += chasse(table(n), q).fini === 'gagne'; if (g / N > but) a = c; else b = c; } L.push(Math.round((a + b) * 5) / 10); FORCES.quartiers[q][n - 1] = (a + b) / 2; } console.log(q, JSON.stringify(L)); } }
  if (!seul || seul === 'force') for (const q of [0, 1, 2]) for (const n of [2, 3, 4, 5, 6, 8]) {
    const c = {}, M = []; for (let i = 0; i < N; i++) M.push(chasse(table(n), q, { ev: (e) => { const k = e[0] === 'choc' ? 'choc-' + e[2] : e[0]; c[k] = (c[k] || 0) + 1; } }));
    const g = M.filter((m) => m.fini === 'gagne'); console.log(`quartier ${q}, ${n} joueurs : gagné ${pc(g.length / N)}, en ${f(moy(g.map((m) => m.t)))} s sur ${M[0].duree}, reste ${pc(moy(M.filter((m) => m.fini !== 'gagne').map((m) => m.reste)))} sinon. Par joueur : ` + ['fonce', 'coup', 'cuirasse', 'roue', 'choc-obus', 'choc-tonneau', 'choc-etal', 'choc-pied', 'choc-feu', 'choc-arlequin', 'choc-domino', 'lie', 'libre', 'baffe', 'lampion', 'turbo', 'seme'].map((k) => k + ' ' + f((c[k] || 0) / N / n)).join(', '));
  }
  if (!seul || seul === 'choix') {
    // Ce que vaut une façon de jouer : la même table, où un joueur sur deux change d'habitude. En dégâts par joueur et par quartier, et en parties gagnées.
    const force = (nom, plus) => { const r = [], G = []; for (let i = 0; i < N * 3; i++) { const m = chasse(table(4), i % 3, plus); r.push(moy(m.g.map((g) => g.degats)) / m.t * 60); G.push(m.fini === 'gagne'); } console.log(`${nom} : ${f(moy(r))} dégâts par joueur et par minute, gagné ${pc(moy(G))}`); };
    force('table ordinaire'); force('jamais de farandole', { avant: (m) => { m.farandole = function () { for (const g of this.g) { g.chef = g.suiveur = null; g.rang = 0; g.file = 1; } }; } });
    for (const s of [25, 50, 75, 98]) force(`frapper dès ${s} d’élan`, { pas: (m) => { for (const g of m.g) g.seuil = s; }, avant: (m) => { const o = m.foncer; m.foncer = function (g) { if (this.mode === 'bagarre' && g.elan < s) return; o.call(this, g); }; } });
    force('ne jamais libérer personne', { avant: (m) => { m.secourir = () => {}; } }); force('garder son élan pendant la fuite', { avant: (m) => { const o = m.foncer; m.foncer = function (g) { if (this.mode !== 'course') o.call(this, g); }; } }); force('ne rien faire du tout', { ia: () => false }); force('sans carambolage (mesure de son prix)', { avant: (m) => { const o = m.toucher; m.toucher = function (g, q, p, d) { return q === 'domino' ? false : o.call(this, g, q, p, d); }; } });
  }
  if (!seul || seul === 'partie') { // Une chasse entière : trois quartiers, deux flambeaux de secours, le Roi garde un tiers de ses blessures.
    for (const niveau of ['doux', 'normal', 'feroce']) for (const n of [2, 4, 8]) { let g = 0; const T = [], K = []; for (let i = 0; i < N; i++) { const v = table(n); let q = 0, fl = 3, b = null, t = 0; while (q < 3 && fl > 0) { const m = chasse(v, q, { niveau, blessures: b }); t += m.t; if (m.fini === 'gagne') { q++; b = null; } else { fl--; b = m.points.map((p) => 1 - (1 - p.pv / p.max) * GARDE); } } g += q === 3; T.push(t / 60); K.push(3 - fl); } console.log(`${niveau}, ${n} joueurs : Roi vaincu ${pc(g / N)}, ${f(moy(T))} min de jeu, ${f(moy(K))} échec par partie`); }
  }
}
