// Équilibre de l'ascenseur : que valent l'attente et la prudence, et combien de descentes finissent mal ? Lancer : node outils/ascenseur-mesures.js
// Joueur simulé, maladroit : il vise un instant et le rate (loi normale, écart « sigma » en ms), et ne lit les indices qu'une partie du temps (« oeil », de 0 à 1).
import '../public/ascenseur-monde.js';
const A = globalThis.AscenseurMonde;
const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += Math.random(); return s - 6; };
export const REFLEXE = 480; // voir, comprendre, appuyer

// Où viser : avant le retardataire (prudent), ou entre lui et le monstre (osé). La porte grippée se ferme plus tôt.
export function viser(E, ose) {
  const h = A.humains(E).map((g) => g.t), der = h[h.length - 1], avant = h[h.length - 2];
  if (!h.length) return Math.max(300, E.fin - 1600 - E.passe);
  return (ose || h.length < 2 ? (der + E.fin) / 2 : (avant + der) / 2) - E.passe;
}
export const STRATEGIES = {
  presse: () => false,                                                     // part avec le premier venu, pour gagner du temps
  prudent: () => false,
  gourmand: () => true,
  // Le malin compare : +1 si ça passe, tout perdre si ça rate. Il ose tant que la cabine est assez vide.
  malin: (E, bord, sigma, oeil) => { const der = A.humains(E).at(-1); if (!der) return true; const p = 1 / (1 + Math.exp(1.7 * (E.fin - der.t) / 2 / sigma)) + (1 - oeil) * 0.09; return p * (bord + 8) < 1 - 2 * p; },
};
// L'instant réel de l'appui. Qui ne lit pas l'indice d'un piège le découvre trop tard ou trop tôt.
export function instant(E, but, { sigma = 170, oeil = 0.4, ose = false } = {}) {
  const m = E.tueur, vu = () => Math.random() < oeil, s = E.noir ? sigma * 1.35 : sigma, reflexe = () => REFLEXE + gauss() * 110; let t = but + gauss() * s;
  if (m.faux && !vu()) t = Math.max(t, E.fin - m.mue + reflexe());                          // il attendait que l'« humain » monte
  if (m.colle && !vu()) t = Math.max(t, m.colle + reflexe() - 60);                          // il laisse monter le dernier humain et découvre qui le suit
  if (m.porte && !vu()) t = Math.max(t, E.fin - m.d + reflexe());                           // la porte de côté : la surprise
  if (m.statue && !vu() && Math.random() < 0.22) t = Math.max(t, E.fin - A.NOIR + reflexe()); // il a cru avoir encore une coupure d'avance
  if (E.passe > A.PASSE && !vu() && Math.random() < 0.45) t += E.passe - A.PASSE;           // il a oublié que la porte était grippée
  const p = E.gens.find((g) => g.passe); if (p && !vu() && Math.random() < 0.6) t = Math.min(t, p.t - p.d * 0.36 + gauss() * 200); // il ferme au nez d'un monstre qui ne venait pas
  const f = E.gens.find((g) => g.masque && g.t < E.fin); if (f && !vu() && Math.random() < 0.6) t = Math.min(t, f.t - A.PASSE - 350 + gauss() * 150); // il ferme au nez d'un fêtard
  const b = E.gens.find((g) => g.mordu); if (b && vu()) { const derriere = A.humains(E).filter((g) => g.t > b.t).length - (ose ? 0 : 1); if (derriere <= A.MORSURE) t = Math.min(t, b.t - E.passe - 280 + gauss() * s * 0.6); }
  return Math.max(0, t);
}
export function descente(strategie, { sigma = 170, oeil = 0.4, marge = 1, calme = false, essai = 1, graine = Math.floor(Math.random() * 2 ** 31), morts } = {}) {
  let bord = 0, temps = 0;
  for (let e = A.HAUT; e > 0; e--) {
    const E = A.creerEtage({ graine, marge, calme }, essai, e), premier = A.humains(E)[0], ose = STRATEGIES[strategie](E, bord, sigma, oeil), but = strategie === 'presse' && premier ? Math.min(premier.t, viser(E, false)) : viser(E, ose), t = instant(E, but, { sigma, oeil, ose }), b = A.bilan(E, t);
    temps += (b.mort ? E.fin + 3000 : t + A.FERMETURE + A.DESCENTE) / 1000;
    if (b.mort) { const k = E.venue + (E.passe > A.PASSE ? ' grippée' : ''); if (morts) morts[k] = (morts[k] || 0) + 1; return { ok: false, bord: 0, etage: e, temps }; }
    bord = Math.max(0, bord + b.bord);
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
  for (const [nom, marge, calme] of [['doux', 1.35, true], ['normal', 1], ['feroce', 0.8]]) for (const [joueur, sigma, oeil] of [['débutant', 230, 0.15], ['habitué', 170, 0.45], ['expert', 130, 0.8]]) {
    const l = {}, morts = {}; for (const s in STRATEGIES) { const m = mesurer(s, { sigma, oeil, marge, calme, morts }, 2500); let p = 0, zero = 0; for (let i = 0; i < 700; i++) { const x = partie(s, 240, { sigma, oeil, marge, calme }).m; p += x; zero += !x; } l[s] = { 'réussite %': Math.round(m.reussite * 100), 'humains par descente': +m.moyenne.toFixed(1), 'si réussie': +m.siReussie.toFixed(1), 'secondes': Math.round(m.temps), 'par minute': +(m.moyenne / m.temps * 60).toFixed(1), 'score en 4 min': +(p / 700).toFixed(1), 'zéro en 4 min %': Math.round(zero / 7) }; }
    console.log(`${nom}, ${joueur}`, morts); console.table(l);
  }
}
