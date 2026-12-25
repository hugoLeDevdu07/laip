// La Coquille d'Or, le plateau, sans réseau : les dés, les objets, les pas, le vol de la coquille, la lave et les choix des joueurs IA.
// L'île et son sentier sont dans public/coquille-ile.js, partagés avec les écrans.
import '../public/coquille-ile.js';
const I = globalThis.CoquilleIle, R = I.REGLES, borne = I.borne;
// La lave descend du sommet, de plus en plus vite : combien de cases elle gagne à la fin de chaque tour d'éruption. Elle épargne la plage (REGLES.rive).
export const LAVE = [0, 1, 2, 3, 4];
const coule = (k) => LAVE[Math.min(k, LAVE.length - 1)];

// La chance d'avancer d'au moins e cases avec deux dés, en moyenne : ce que craint le porteur.
const atteindre = (e) => [1, 1, 0.97, 0.9, 0.8, 0.68, 0.54, 0.4, 0.27, 0.16, 0.08, 0.03][e] || 0;

export class Plateau {
  // joueurs : [{ id }]. hasard : pour rejouer une partie à l'identique.
  constructor({ graine, joueurs, hasard = Math.random, rapide = false }) {
    this.graine = graine ?? 1 + Math.floor(Math.random() * 1e9); this.h = hasard; this.L = I.ile(this.graine); this.rapide = rapide;
    this.p = joueurs.map((j) => this.neuf(j.id)); this.porteur = null; this.tresor = I.N; this.lave = 99; this.tours = 0; this.bombes = []; this.abri = false; this.gagnant = null;
  }
  neuf(id) { return { id, i: 0, sac: [], masque: false, des: [], mult: 0, choix: null, perles: 0, vols: 0, chutes: 0, perdus: 0, court: 0 }; }
  de(id) { return this.p.find((x) => x.id === id); }
  get eruption() { return this.lave < 99; }
  tire(l) { return l[Math.floor(this.h() * l.length)]; }

  // ---------- les dés ----------
  // places : { id: place } du mini-jeu. Chacun lance le dé de bois, plus celui que sa place lui donne. En partie rapide, un deuxième dé de bois pour tous.
  distribuer(places) { const n = this.p.length; for (const g of this.p) { const d = I.des(places[g.id] ?? n, n); g.sorte = ['bois', ...(this.rapide ? ['bois'] : []), ...(d ? [d] : [])]; g.des = []; g.choix = null; g.lance = false; } }
  lancer(g) { if (g.lance) return; g.lance = true; g.des = g.sorte.map((s) => this.tire(I.DES[s])); }
  somme(g) { return g.des.reduce((a, b) => a + b, 0); }

  // ---------- les choix ----------
  mur() { const l = this.lave; return (j) => this.L[j].d >= l; }
  // S'arrête-t-on en route ? Au sommet, au bateau, sur la coquille, ou sur celui qui la porte (duel), s'il n'est pas à l'abri.
  arret(g, abri = this.abri) {
    const c = this.porteur && this.porteur !== g.id && !abri ? this.de(this.porteur).i : -1, t = this.porteur ? -1 : this.tresor;
    return (j) => j === t || j === c || (this.eruption && j === 0 && this.porteur === g.id);
  }
  // On se sert d'un seul dé, d'un autre, ou de tous : { pas: '0' premier dé, '1' deuxième, 't' tous }. C'est là que l'on choisit vraiment où l'on s'arrête.
  comptes(g, plus = 0) { const r = {}; g.des.forEach((d, i) => { r[i] = d + plus; }); if (g.des.length > 1) r.t = this.somme(g) + plus; return r; }
  options(g, plus = 0) { const r = [], C = this.comptes(g, plus); for (const k of ['t', ...g.des.keys()]) if (C[k] !== undefined) for (const o of this.trajets(g, C[k])) if (!r.some((x) => x.c.join() === o.c.join())) r.push({ ...o, des: String(k) }); return r; }
  trajets(g, pas) {
    const r = []; for (const sens of !this.eruption ? [1] : this.porteur === g.id ? [-1] : [-1, 1]) for (const o of I.voies(this.L, g.i, sens, pas, this.arret(g), this.mur())) if (o.c.length > 1 || !r.length || o.c[0] === this.cible(g)) if (!r.some((x) => x.c.join() === o.c.join())) r.push({ sens, voies: o.v, c: o.c });
    // Rester sur place n'est proposé que si l'on ne peut rien faire d'autre, ou pour attaquer un porteur déjà là.
    return r.length > 1 ? r.filter((o) => o.c.length > 1 || o.c[0] === this.cible(g)) : r;
  }
  cible(g) { return this.porteur && this.porteur !== g.id && !this.abri ? this.de(this.porteur).i : -1; }
  // Où l'on finit vraiment, case spéciale comprise. Une case spéciale n'en déclenche jamais une autre.
  finit(g, c, sens) {
    const i = c[c.length - 1], q = this.L[i].q; if (i === this.cible(g)) return i;
    if (q === 'vert') { const s = this.arret(g); return I.chemin(this.L, i, sens, R.effet, '', (j) => j !== i && s(j), this.mur()).at(-1); } if (q === 'rouge') return this.recul(g, i, sens, c, R.effet); return i;
  }
  // Reculer : on refait son chemin à l'envers, puis on continue par le grand sentier.
  recul(g, i, sens, c, n) { const r = [...c].reverse().slice(1, n + 1); let j = r.length ? r.at(-1) : i; if (r.length < n) j = I.chemin(this.L, j, -sens, n - r.length, '', null, this.mur()).at(-1); return j; }
  // Qui la noix peut-elle toucher ? Un rival à portée, compté en pas jusqu'au bateau.
  portee(g) { return this.p.filter((x) => x !== g && x.i > 0 && x.i !== I.N && Math.abs(this.L[x.i].d - this.L[g.i].d) <= R.portee); }
  choisir(g, v) {
    if (!v || typeof v !== 'object') return false; const objet = g.sac.includes(v.objet) ? v.objet : null, cible = objet === 'noix' ? this.portee(g).find((x) => x.id === v.cible) : null; if (objet === 'noix' && !cible) return false;
    const l = this.options(g, objet === 'grappin' ? R.grappin : 0), o = l.find((x) => x.sens === v.sens && x.voies === v.voies && x.des === v.des) || null; if (!o) return false; g.choix = { sens: o.sens, voies: o.voies, des: o.des, objet, cible: cible ? cible.id : null }; return true;
  }
  defaut(g) { const o = this.options(g)[0]; g.choix = { sens: o.sens, voies: o.voies, des: o.des, objet: null, cible: null }; }

  // ---------- un déplacement ----------
  // Rend le film : une liste de { q, id, … } dans l'ordre. S'arrête sur { q: 'duel' } ; duel(gagnant) donne la suite.
  bouger(g) {
    const F = [], L = this.L; if (!g.choix) this.defaut(g); const c = g.choix;
    if (c.objet) { g.sac.splice(g.sac.indexOf(c.objet), 1); if (c.objet === 'noix') { const x = this.de(c.cible); if (x) { F.push({ q: 'noix', id: g.id, sur: x.id }); this.frapper(x, F, 'noix'); } } else F.push({ q: 'grappin', id: g.id }); }
    if (!this.eruption) c.sens = 1; // la carte a pu changer depuis le choix : une noix, un vol. On garde le sens et l'embranchement voulus.
    else if (this.porteur === g.id) c.sens = -1;
    const chemin = I.chemin(L, g.i, c.sens, this.comptes(g, c.objet === 'grappin' ? R.grappin : 0)[c.des] ?? this.somme(g), c.voies, this.arret(g), this.mur()); if (chemin.some((j) => L[j].br >= 0)) g.court++;
    F.push({ q: 'pas', id: g.id, c: chemin }); this.arriver(g, chemin, c.sens, F, true); return F;
  }
  arriver(g, chemin, sens, F, effets) {
    const L = this.L, i = chemin.at(-1); g.i = i; if (this.porteur && this.porteur !== g.id && !this.abri && i === this.de(this.porteur).i) { this.assaut = { id: g.id, chemin, sens }; F.push({ q: 'duel', id: g.id, contre: this.porteur }); return; }
    if (!this.porteur && i === this.tresor) return this.prendre(g, F); if (this.porteur === g.id && i === 0) { this.gagnant = g.id; F.push({ q: 'embarque', id: g.id }); return; } if (!effets) return;
    const q = L[i].q; if (q === 'coffre') return this.fouiller(g, F);
    if (q === 'vert') { const s = this.arret(g), c = I.chemin(L, i, sens, R.effet, '', (j) => j !== i && s(j), this.mur()); F.push({ q: 'geyser', id: g.id, c }); return this.arriver(g, c, sens, F, false); }
    if (q === 'rouge') { if (g.masque) { g.masque = false; F.push({ q: 'masque', id: g.id }); return; } const j = this.recul(g, i, sens, chemin, R.effet); F.push({ q: 'rouge', id: g.id, c: this.relier(i, j, -sens, chemin) }); g.chutes++; this.arriver(g, [i, j], -sens, F, false); }
  }
  relier(i, j, sens, chemin) { const k = chemin.indexOf(j); if (k >= 0) return chemin.slice(k).reverse(); const l = [...chemin].reverse(), s = I.chemin(this.L, l.at(-1), sens, 9, '', (x) => x === j); return [...l, ...s.slice(1)]; }
  fouiller(g, F) { if (g.sac.length >= R.sac) return F.push({ q: 'plein', id: g.id }); let l = Object.keys(I.OBJETS); if (g.masque) l = l.filter((x) => x !== 'masque'); const o = this.tire(l); if (o === 'masque') g.masque = true; else g.sac.push(o); F.push({ q: 'coffre', id: g.id, o }); }
  prendre(g, F) { const premier = this.lave >= 99; this.porteur = g.id; this.tresor = null; this.abri = true; g.perdus += 0; F.push({ q: 'tresor', id: g.id, premier }); if (premier) { this.lave = this.L[I.N].d + 1; this.tours = 0; } }
  // Une noix ou une bombe : trois cases en arrière, vers le bas pendant la montée, vers le sommet pendant l'éruption. Jamais dans la lave.
  frapper(x, F, par) {
    if (x.masque) { x.masque = false; F.push({ q: 'masque', id: x.id }); return; } const sens = this.eruption ? 1 : -1, c = I.chemin(this.L, x.i, sens, R.noix, '', null, this.mur()); x.i = c.at(-1); x.chutes++; F.push({ q: 'recul', id: x.id, c, par });
  }
  // Le duel. Le voleur gagne : il part avec la coquille, et personne ne l'attaque plus de ce tour. Il perd : trois cases en arrière.
  duel(gagnant) {
    const F = [], a = this.assaut, g = this.de(a.id), d = this.de(this.porteur); this.assaut = null; this.abri = true;
    if (gagnant === g.id) { this.porteur = g.id; g.vols++; d.perdus++; F.push({ q: 'vol', id: g.id, contre: d.id }); if (g.i === 0) { this.gagnant = g.id; F.push({ q: 'embarque', id: g.id }); } }
    else { const j = this.recul(g, g.i, a.sens, a.chemin, R.effet); F.push({ q: 'repousse', id: g.id, par: d.id, c: this.relier(g.i, j, -a.sens, a.chemin) }); g.i = j; }
    return F;
  }

  // ---------- la fin du tour ----------
  // Les bombes marquées tombent, la lave descend, de nouvelles marques apparaissent. Rend le film, vide pendant la montée.
  finTour() {
    const F = []; this.abri = false; if (!this.eruption || this.gagnant) return F; const D = (i) => this.L[i].d;
    for (const b of this.bombes) { F.push({ q: 'bombe', c: b }); for (const g of this.p) if (g.i === b) this.frapper(g, F, 'bombe'); }
    const avant = this.lave; this.lave = Math.max(R.rive, Math.min(this.L[I.N].d + 1, this.lave) - coule(this.tours++)); F.push({ q: 'lave', de: avant, vers: this.lave });
    // Rattrapé : la lave te jette deux cases plus bas. Le porteur y perd la coquille, qui roule plus loin.
    for (const g of this.p) if (D(g.i) >= this.lave) { const c = [g.i]; while (D(c.at(-1)) > Math.max(0, this.lave - 2)) c.push(this.L[c.at(-1)].b[0]); g.i = c.at(-1); g.chutes++; F.push({ q: 'brule', id: g.id, c }); if (this.porteur === g.id) { this.porteur = null; g.perdus++; const t = I.chemin(this.L, g.i, -1, R.roule, ''); this.tresor = Math.max(1, t.at(-1)); F.push({ q: 'lache', id: g.id, c: t }); } }
    if (!this.porteur && D(this.tresor) >= this.lave) { const c = [this.tresor]; while (D(c.at(-1)) >= this.lave) c.push(this.L[c.at(-1)].b[0]); this.tresor = c.at(-1); F.push({ q: 'roule', c }); }
    this.marquer(); return F;
  }
  // Trois cases marquées, là où l'on risque de s'arrêter : entre le plus haut des joueurs et le bas du sentier. On les voit avant de choisir son chemin.
  marquer() {
    const haut = Math.max(...this.p.map((g) => this.L[g.i].d)), l = this.L.filter((c) => c.d > 1 && c.d < Math.min(this.lave - 1, haut + 2) && c.q === 'sable' && c.i !== this.tresor && !this.p.some((g) => g.i === c.i)).map((c) => c.i); this.bombes = I.melanger(l, this.h).slice(0, R.bombes);
  }

  // ---------- les joueurs IA ----------
  // Une valeur en cases : le chemin gagné, ce que valent les objets, et pendant l'éruption, la distance au porteur.
  valeur(g, i, x = {}) {
    const L = this.L, d = (j) => L[j].d; let v = 0; if (!this.eruption) return d(i) + (x.coffre ? 1.6 : 0) + (i === I.N ? 6 : 0);
    if (this.porteur === g.id) { v = -d(i); for (const o of this.p) if (o !== g) v -= 5 * atteindre(Math.abs(d(o.i) - d(i))); if (this.bombes.includes(i)) v -= 5; if (d(i) >= this.lave - coule(this.tours)) v -= 9; if (i === 0) v += 99; return v; }
    const but = this.porteur ? this.de(this.porteur).i : this.tresor, e = d(i) - d(but); // rester un peu plus bas que lui : c'est par là qu'il passera
    if (i === but) return 30; v = -Math.abs(e + 4) * 1 + (x.coffre ? 1.2 : 0); if (this.bombes.includes(i)) v -= 3; if (d(i) >= this.lave - coule(this.tours)) v -= 3; return v;
  }
  decider(g, niveau = 0.5) {
    let mieux = null; const essais = [[null, 0]]; if (g.sac.includes('grappin')) essais.push(['grappin', R.grappin]);
    for (const [objet, plus] of essais) for (const o of this.options(g, plus)) { const i = this.finit(g, o.c, o.sens), fin = o.c.at(-1), v = this.valeur(g, i, { coffre: this.L[fin].q === 'coffre' && g.sac.length < R.sac }) - (objet ? (this.eruption ? 2 : 2.8) : 0) + (this.h() - 0.5) * 7 * (1 - niveau); if (!mieux || v > mieux.v) mieux = { v, objet, o }; }
    let { objet } = mieux, cible = null; if (!objet && g.sac.includes('noix')) { const l = this.portee(g).filter((x) => !x.masque), t = this.porteur && this.porteur !== g.id ? l.find((x) => x.id === this.porteur) : l.sort((a, b) => this.L[b.i].d - this.L[a.i].d)[0]; if (t && (this.eruption || this.L[t.i].d > this.L[g.i].d) && this.h() < 0.5 + niveau * 0.4) { objet = 'noix'; cible = t.id; } }
    g.choix = { sens: mieux.o.sens, voies: mieux.o.voies, des: mieux.o.des, objet, cible };
  }
  // Le classement : celui qui embarque la coquille, puis les perles gagnées aux mini-jeux.
  classement() { return [...this.p].sort((a, b) => (b.id === this.gagnant) - (a.id === this.gagnant) || b.perles - a.perles); }
}
