// Ce que fait un joueur IA pendant un mini-jeu, pour que la télé le montre comme un humain.
// Sa réponse est tirée au départ ; ses gestes en découlent, donc ce qu'on voit finit toujours sur le résultat affiché.
//   duree(rep, d, id) -> le moment où il répond, en ms depuis le départ (rien : le salon choisit)
//   geste(rep, d, id, t, fin, D, arene) -> ce que son téléphone enverrait à l'instant t, au même format que Direct.envoyer dans public/defis.js
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { GESTES_EPREUVES } from './epreuves.js';
import { GESTES_EPREUVES2 } from './epreuves2.js';
import { GESTES_EPREUVES3 } from './epreuves3.js';
const boite = vm.createContext({}); vm.runInContext(readFileSync(new URL('../public/attention.js', import.meta.url), 'utf8'), boite); // le même tirage que les écrans
const A = boite.Attention, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// Un petit hasard propre à chaque joueur, toujours le même pour un même moment.
// Le numéro d'un joueur IA est un mot (« b1 ») : on en fait un nombre.
const num = (id) => (typeof id === 'number' ? id : [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7));
const alea = (id, k) => { const x = Math.sin(num(id) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
// Un compteur qui monte par petites saccades, comme un pouce.
const saccade = (x, id) => borne(x + 0.02 * Math.sin(x * 40 + num(id)) * Math.sin(x * Math.PI));
const compter = (haut) => ({ geste(r, d, id, t) { const n = Math.floor(r.n * saccade(t / (d.public.secondes * 1000), id)); return [borne(n / haut), n]; } });
const viserJuste = { geste(r, d, id, t) { const p = d.prive[id], n = Math.floor(r.n * saccade(t / Math.max(500, Math.min(r.ms, 7900)), id)); return [borne(n / (p.cible + p.marge)), n]; } };
// Tenir une position p % du temps : on alterne dedans et dehors, et on rend la part déjà tenue.
function tenir(p, T, id, t) {
  const TOUR = 2.4, s = borne(t / 1000, 0, T), n = Math.max(1, Math.round(T / TOUR)), pas = T / n, k = Math.min(n - 1, Math.floor(s / pas)), x = (s - k * pas) / pas, part = p / 100;
  return { dedans: x < part, x: x < part ? x / part : (x - part) / (1 - part || 1), k, tenu: borne((k * part + Math.min(x, part)) * pas / T) };
}
const SCORES = { cible: 200, yeux: 90, ordres: 70 };

export const GESTES = {
  seisme: compter(75), clic: compter(120), secoue: viserJuste, martele: viserJuste,
  reflexe: { duree: (r, d, id) => (r.faux ? (d.prive[id].feintes[0] || d.prive[id].vert * 0.6) + 200 + alea(id, 1) * 200 : d.prive[id].vert + r.ms) },
  chrono: { duree: (r, d, id) => 900 + alea(id, 2) * 900 + r.ms, geste: (r, d, id, t) => (t > 900 + alea(id, 2) * 900 ? [1] : null) },
  memoire: {
    pas: (id) => 420 + alea(id, 3) * 420,
    // On ne refait la suite qu'après l'avoir vue en entier.
    duree(r, d, id) { const su = d.prive[id].suite, faux = r.suite.findIndex((x, i) => x !== su[i]); return 900 + su.length * 620 + 500 + (faux < 0 ? su.length : faux + 1) * this.pas(id); },
    geste(r, d, id, t) { const n = Math.floor((t - 900 - r.suite.length * 620 - 500) / this.pas(id)); return n > 0 ? [borne(n / r.suite.length)] : null; },
  },
  equilibre: { geste(r, d, id, t) {
    const e = tenir(r.p, d.public.secondes, id, t), a = t / 1000 * (0.9 + alea(id, 4)) + num(id), vague = Math.sin(e.x * Math.PI), l = e.dedans ? 0.12 + 0.3 * (1 - vague) + 0.05 * Math.sin(t / 300) : 0.52 + 0.32 * vague;
    return [Math.cos(a) * l, Math.sin(a) * l, e.tenu];
  } },
  voix: { geste(r, d, id, t) {
    const s = t / 1000, c = 0.5 + 0.3 * Math.sin(s * 0.9 + d.public.phase) + 0.1 * Math.sin(s * 2.3), e = tenir(r.p, d.public.secondes, id, t), sens = c > 0.5 ? -1 : 1, vague = Math.sin(e.x * Math.PI);
    return [borne(c + sens * (e.dedans ? 0.12 - 0.12 * vague : 0.17 + 0.22 * vague)), c, e.tenu];
  } },
  coffre: { geste(r, d, id, t) { const pas = (r.n === 3 ? r.ms : d.public.secondes * 1000) / 3, k = Math.min(3, Math.floor(t / pas)), n = Math.min(r.n, k), x = k > r.n - (r.n < 3 ? 0 : 1) ? 0.75 : t / pas - k; return [n / 3, n === 3 ? 1 : borne(0.35 + 0.65 * x + 0.12 * Math.sin(t / 420 + num(id)) * (1 - x))]; } },
  boussole: { geste(r, d, id, t, fin) { const x = borne((t - 900) / (fin - 1800)); return x ? [borne(r.deg * (x * x * (3 - 2 * x)) / 720)] : null; } },
  couleur: { duree: (r) => Math.min(15000, r.ms), geste(r, d, id, t, fin) { const reste = (fin - t) / 800; return [reste < 1 && r.ok ? borne(1 - reste) : borne(Math.sin(t / 700 + num(id)) * 0.55)]; } }, // la jauge monte et retombe, puis se remplit
  sommeil: { geste(r, d, id, t) {
    // Il court quand elle dort, s'arrête quand elle frémit, et se fait prendre r.f fois.
    const P = A.sommeil(d.public.graine, d.public.secondes, d.public.palier), s = t / 1000, fin = r.m >= 100 ? r.ms / 1000 : d.public.secondes, court = (x) => P.reduce((n, p) => n + (p.etat === 'dort' ? Math.max(0, Math.min(x, p.a) - p.de) : 0), 0);
    // Les fautes se répartissent sur les réveils. S'il y en a moins que de fautes, certains comptent double : la télé finit toujours sur le résultat.
    const ouverts = P.filter((p) => p.etat === 'ouvre' && p.de < fin), nets = ouverts.filter((p) => p.de < fin - 1 && p.de > 4), yeux = nets.length >= r.f ? nets : ouverts.length ? ouverts : [{ de: fin }];
    const f = yeux.reduce((n, p, i) => n + (p.de <= s ? Math.floor((i + 1) * r.f / yeux.length) - Math.floor(i * r.f / yeux.length) : 0), 0);
    const m = borne((r.m + r.f * A.FAUTE) * court(Math.min(s, fin)) / court(fin) - f * A.FAUTE, 0, A.METRES); return [m / A.METRES, Math.floor(m + 1e-6), f];
  } },
};
for (const fam in SCORES) GESTES[fam] = { geste(r, d, id, t, fin, D) {
  const mort = r.mort && t > fin * 0.7, x = borne(t / (r.mort ? fin * 0.7 : fin)), v = Math.floor(D.perf({ ...r, n: Math.floor(r.n * x + 1e-9), f: Math.floor((r.f || 0) * x + 1e-9), c: Math.floor((r.c || 0) * x + 1e-9), mort }) + 1e-9);
  return fam === 'yeux' ? [borne(v / SCORES[fam]), v, mort ? 1 : 0] : [borne(v / SCORES[fam]), v];
} };
GESTES.dessin = { geste: (r, d, id, t) => (d.public.etape === 'vote' ? null : [borne(t / 5000)]) };
Object.assign(GESTES, GESTES_EPREUVES, GESTES_EPREUVES2, GESTES_EPREUVES3);
