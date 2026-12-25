// Pas chez moi ! : une île, sans réseau. Les coups secrets, l'éruption, la récolte, le coupable de chaque brûlure, et les joueurs IA.
import '../public/volcan-terre.js';
const V = globalThis.VolcanTerre;
export const { TOURS, PELLES } = V;
// Par tour : un pied à planter, deux coups de pelle, et une carte de temps en temps.
const genre = (q) => (q === 0 ? 0 : q < 3 ? 1 : 2), PLACES = [1, V.PELLES, 1];
const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

export const CARTES = { 3: 'bouchon', 4: 'procession', 5: 'cuvee' };
const SEUIL = 7;
export class Monde {
  // joueurs : [{ id, niveau : 0 à 1 }]
  constructor({ lieu = 0, graine = Math.floor(Math.random() * 1e9), joueurs, hasard = Math.random }) {
    Object.assign(this, { lieu, graine, hasard, tour: 0, fini: false });
    this.T = V.creer(graine, joueurs.length, lieu);
    this.g = joueurs.map((j, p) => ({ id: j.id, p, niveau: j.niveau ?? 0.5, bouteilles: 0, plantes: 0, brules: 0, envoyes: 0, carte: null, coups: [] }));
  }
  de(id) { return this.g.find((g) => g.id === id); }
  // Les coups d'un joueur pour ce tour. Ils remplacent les précédents ; ce qui n'est pas permis est ignoré.
  jouer(id, coups) {
    const g = this.de(id); if (!g || this.fini || !Array.isArray(coups)) return false; const l = [];
    for (const k of coups) { if (!V.permis(this.T, g.p, k, this.tour)) continue; const q = genre(k[0]); if (q === 2 && g.carte !== null) continue; if (l.filter((x) => genre(x[0]) === q).length < PLACES[q]) l.push([k[0], k[1]]); }
    g.coups = l; return true;
  }
  // Tout le monde pioche en même temps, le volcan crache, puis on récolte ce qui a survécu.
  resoudre() {
    const T0 = this.T, T = V.copier(T0), tour = this.tour; for (const g of this.g) { V.poser(T, g.p, g.coups); for (const k of g.coups) { if (!k[0]) g.plantes++; if (k[0] > 2) { g.carte = k[0]; g.quand = tour; } } } V.tasser(T);
    const pris = Object.assign(V.copier(T), { bouche: T.bouche, sacre: T.sacre, cuvee: T.cuvee, saute: T.saute }), c = V.couler(T, tour, true), rec = V.recolte(T), brules = [];
    // Le coupable : sans les coups de cette personne, ce pied serait-il encore debout ? On rejoue la coulée sans elle, et on regarde.
    const sans = this.g.map((g) => { if (!c.brule.length || !g.coups.some((k) => k[0])) return null; const X = V.copier(T0); for (const o of this.g) V.poser(X, o.p, o === g ? o.coups.filter((k) => !k[0]) : o.coups); V.tasser(X); return V.couler(X, tour).touche; });
    for (const x of c.brule) { const v = this.g[V.maitre(T, x)]; v.brules++; const par = this.g.filter((g) => g !== v && sans[g.p] && !sans[g.p][x]); for (const g of par) g.envoyes++; brules.push({ c: x, a: v.id, par: par.map((g) => g.id) }); }
    const gains = {}; for (const g of this.g) { g.bouteilles += rec[g.p]; gains[g.id] = rec[g.p]; }
    this.bilan = { tour, coups: this.g.map((g) => g.coups), brules, gains, passe: c.passe }; this.avant = T0; this.pris = pris; this.T = V.copier(T); this.tour++; this.fini = this.tour >= TOURS; for (const g of this.g) g.coups = []; return this.bilan;
  }

  // ---------- joueurs IA ----------
  // Ce que vaut l'île pour un joueur après l'éruption : ses bouteilles et celles que ses pieds donneront encore, moins la moyenne des autres.
  // Un pied sur deux environ ne verra pas la fin : les récoltes à venir comptent de moins en moins.
  valeur(T, p, restent) { const r = V.recolte(T), plus = T.cuvee[p] ? V.CUVEE * T.vigne.reduce((a, v, c) => a + (v && V.maitre(T, c) === p ? 1 : 0), 0) : T.saute[p] ? V.SAUTE : 0; r[p] -= plus; let k = 1, s = 1; for (let i = 0; i < restent; i++) { k *= 0.72; s += k; } return plus + s * (r[p] - moyenne(r.filter((_, i) => i !== p))); }
  essayer(p, coups, autres, tour = this.tour) { const T = V.copier(this.T); autres.forEach((l, i) => { if (i !== p) V.poser(T, i, l); }); V.poser(T, p, coups); V.tasser(T); V.couler(T, tour); return this.valeur(T, p, TOURS - 1 - tour); }
  candidats(p, large = 1) {
    const T = this.T, S = T.S, h = this.hasard, X = V.copier(T), u = V.couler(X, this.tour).touche, t = [], l = []; for (let c = 0; c < u.length; c++) if (u[c]) t.push(c);
    for (let c = S; c < T.h.length; c++) if (V.plantable(T, c, p) && h() < large) l.push([0, c]);
    // On ne creuse et on ne bâtit utilement que sur le passage de la lave ou juste à côté, chez soi et chez ses voisins.
    const pres = new Set(); for (const c of t) { const m = V.maitre(T, c), d = Math.min((m - p + T.n) % T.n, (p - m + T.n) % T.n); if (d > 1) continue; pres.add(c); for (const v of T.V[c]) if (v >= 0) pres.add(v); }
    for (const c of pres) if (V.anneau(T, c) < 5 && h() < large) l.push([1, c], [2, c]);
    return l;
  }
  // Réfléchir : essayer chaque coup contre quelques suites possibles, garder le meilleur, puis le second coup avec le premier.
  // Un joueur doux n'imagine pas les autres, regarde peu de coups et se trompe ; un joueur féroce prévoit ce qu'ils vont faire.
  penser(p, niveau = this.g[p].niveau, force) {
    const h = this.hasard, n = this.g.length, vide = this.g.map(() => []); let scenes = [vide];
    if (niveau >= 0.3 && force === undefined) { const k = niveau > 0.7 ? 4 : 2, vu = niveau > 0.7 ? 0.6 : 0.1; scenes = Array.from({ length: k }, () => this.g.map((_, i) => { const m = V.maitre(this.T, p * this.T.w), d = Math.min((i - m + n) % n, (m - i + n) % n); return i === p || d > 2 ? [] : this.penser(i, vu, 1); })); }
    const cand = this.candidats(p, force ? 0.15 + niveau * 0.7 : 0.25 + 0.75 * niveau), bruit = (1 - niveau) * 1.6, coups = [];
    const note = (l) => { let s = 0; for (const a of scenes) s += this.essayer(p, l, a); return s / scenes.length; };
    for (let k = 0; k < 1 + PELLES; k++) {
      let b = null, bv = -1e9; for (const c of cand) { if ((this.filtre && this.filtre(p, c) === false) || coups.filter((x) => !x[0] === !c[0]).length >= (c[0] ? PELLES : 1)) continue; const s = note([...coups, c]) + (h() - 0.5) * bruit; if (s > bv) { bv = s; b = c; } }
      if (b) coups.push(b);
    }
    // Les meilleurs reviennent une fois sur leur premier choix, maintenant qu'ils connaissent le reste.
    if (niveau > 0.7) for (let k = 0; k < coups.length; k++) { let bv = note(coups); for (const c of cand) { if (genre(c[0]) !== genre(coups[k][0]) || (this.filtre && this.filtre(p, c) === false)) continue; const l = coups.slice(); l[k] = c; const s = note(l); if (s > bv + 0.01) { bv = s; coups[k] = c; } } }
    // La carte : jouée quand elle rapporte assez, ou au dernier tour. Le seuil baisse au fil des tours.
    if (this.g[p].carte === null && force === undefined) {
      const T = this.T, avant = note(coups), l = [[5, 0]]; for (let i = 0; i < n; i++) l.push([3, i * T.w + T.bouches[this.tour]]); for (let c = T.S; c < T.h.length; c++) if (V.maitre(T, c) === p) l.push([4, c]);
      let b = null, bv = this.tour === TOURS - 1 ? 0 : SEUIL * (1 - this.tour / TOURS); for (const c of l) { if (this.carteForcee !== undefined && c[0] !== this.carteForcee) continue; if (h() > 0.3 + niveau) continue; const s = note([...coups, c]) - avant + (h() - 0.5) * bruit; if (s > bv) { bv = s; b = c; } } if (b) { coups.push(b); this.gainCarte?.(b[0], bv, this.tour); }
    }
    return coups;
  }
}
