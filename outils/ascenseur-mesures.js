// Équilibre de l'ascenseur : que valent l'attente et la prudence ? Lancer : node outils/ascenseur-mesures.js
// Joueur simulé : il vise un instant et le rate de quelques dizaines à centaines de millisecondes (loi normale, écart « sigma »).
import '../public/ascenseur-monde.js';
const A = globalThis.AscenseurMonde;
const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += Math.random(); return s - 6; };

// Où viser : avant le retardataire (prudent), ou entre lui et le monstre (osé).
export function viser(E, ose) {
  const h = E.gens.filter((g) => !g.monstre && g.t < E.fin).map((g) => g.t), der = h[h.length - 1], avant = h[h.length - 2];
  if (!h.length) return Math.max(300, E.fin - 1900);                       // un monstre seul : on ferme dès qu'on l'a reconnu
  return (ose || h.length < 2 ? (der + E.fin) / 2 : (avant + der) / 2) - A.PASSE;
}
export const STRATEGIES = {
  presse: () => false,                                                     // part avec le premier venu, pour gagner du temps
  prudent: () => false,
  gourmand: () => true,
  // Le malin compare : +1 si ça passe, tout perdre si ça rate. Il ose tant que la cabine est assez vide.
  malin: (E, bord, sigma) => { const h = E.gens.filter((g) => !g.monstre && g.t < E.fin), der = h[h.length - 1]; if (!der) return true; const p = 1 / (1 + Math.exp(1.7 * (E.fin - der.t) / 2 / sigma)); return p * (bord + 8) < 1 - 2 * p; },
};
// Un faux humain : soit on l'a reconnu à son ombre (part « oeil »), soit on réagit à la mue, en 480 ms environ.
export function instant(E, but, sigma, oeil) {
  const m = E.gens.find((g) => g.monstre); if (!m.faux || Math.random() < oeil) return but + gauss() * sigma;
  return Math.max(but + gauss() * sigma, E.fin - m.mue + 480 + gauss() * 120);
}
export function descente(strategie, { sigma = 170, oeil = 0.4, marge = 1, essai = 1, graine = Math.floor(Math.random() * 2 ** 31) } = {}) {
  let bord = 0, temps = 0;
  for (let e = A.HAUT; e > 0; e--) {
    const E = A.creerEtage({ graine, marge }, essai, e), premier = E.gens[0].t, t = Math.max(0, instant(E, strategie === 'presse' && !E.gens[0].monstre ? Math.min(premier, viser(E, false)) : viser(E, STRATEGIES[strategie](E, bord, sigma)), sigma, oeil)), b = A.bilan(E, t);
    temps += (b.mort ? E.fin + 3000 : t + A.FERMETURE + A.DESCENTE) / 1000;
    if (b.mort) return { ok: false, bord: 0, etage: e, temps };
    bord += b.bord;
  }
  return { ok: true, bord, etage: 0, temps };
}
// Une partie : on enchaîne les descentes jusqu'à la sonnerie, tous les humains arrivés au rez-de-chaussée comptent.
export function partie(strategie, duree, o) { let t = 0, m = 0, n = 0; for (;;) { const d = descente(strategie, o); t += d.temps; if (t > duree) return { m, n }; n++; m += d.bord; } }
export function mesurer(strategie, o = {}, n = 4000) {
  let ok = 0, tot = 0, v = 0, t = 0; for (let i = 0; i < n; i++) { const d = descente(strategie, o); ok += d.ok; tot += d.bord; v += d.ok ? d.bord : 0; t += d.temps; }
  return { reussite: ok / n, moyenne: tot / n, siReussie: v / Math.max(1, ok), temps: t / n };
}
if (process.argv[1] && process.argv[1].endsWith('ascenseur-mesures.js')) {
  for (const marge of [1.25, 1, 0.8]) for (const sigma of [120, 170, 230]) {
    const l = {}; for (const s in STRATEGIES) { const m = mesurer(s, { sigma, marge }); let p = 0; for (let i = 0; i < 1500; i++) p += partie(s, 240, { sigma, marge }).m; l[s] = { 'réussite %': Math.round(m.reussite * 100), 'humains par descente': +m.moyenne.toFixed(1), 'si réussie': +m.siReussie.toFixed(1), 'secondes': Math.round(m.temps), 'score en 4 min': +(p / 1500).toFixed(1) }; }
    console.log(`marge ${marge}, précision ${sigma} ms`); console.table(l);
  }
}
