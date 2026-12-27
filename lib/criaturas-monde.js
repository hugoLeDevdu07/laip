// Criaturas : les règles du combat, sans écran ni réseau. Qui attaque qui, avec quel cri, ce que valent deux cris, et combien de kilos changent de monstre.
// Pourquoi aucun bruit ne vaut mieux qu'un autre : dans un duel, les deux joueurs refont le MÊME cri, celui du monstre qui attaque, et la même oreille les note tous les deux.
// Le corps, l'âge et les mutations d'un monstre ne comptent jamais. Ils pèsent tous cent kilos au départ. Les mesures sont dans outils/criaturas-mesures.js.
import '../public/criaturas-voix.js';
import '../public/criaturas-genes.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, { borne } = V;
export const DEPART = 100;
// La part du plus léger des deux qui change de ventre : de 11 % quand ça se joue à rien, à 30 % quand il n'y a pas photo. Le plus léger, pour que personne ne gagne à s'acharner sur le plus petit.
export const PART = { mini: 0.11, maxi: 0.3, plein: 45 };
export const FINALE = 1.5, PLAFOND = 0.6; // la dernière manche ; jamais plus de 60 % de quelqu'un en une bouchée
export const EGAL = 2; // sous deux points d'écart, l'oreille ne sait pas : c'est le public qui tranche
export const MIETTES = { part: 0.24, maxi: 3 }; // ce que les spectateurs qui ont eu l'oreille juste ramassent, pris sur la bouchée du gagnant
// Combien de fois chacun attaque, selon la table et la longueur choisie. Tout le monde attaque autant.
const ATTAQUES = { courte: [0, 0, 3, 2, 2, 1], normale: [0, 0, 4, 3, 3, 2], longue: [0, 0, 6, 5, 4, 3] };
export const attaques = (n, duree) => (ATTAQUES[duree] || ATTAQUES.normale)[Math.min(5, n)];
// À partir de sept, une manche ne fait attaquer que la moitié de la table : sinon on attend trop longtemps son tour.
export const moities = (n) => (n >= 7 ? 2 : 1);

// Quelqu'un refait un cri. f : sa maladresse, 0 parfait, 1 une personne ordinaire, 2 une soirée bien avancée. C'est la main des joueurs IA, et celle des mesures.
export function refaire(M, f, de, voix) {
  const nor = () => Math.sqrt(-2 * Math.log(de() + 1e-9)) * Math.cos(6.2832 * de()), transpose = voix === undefined ? nor() * 5 : voix, med = V.traits(M).demi;
  const lent = (n, pas) => { const l = Array.from({ length: Math.ceil(n * V.PAS / pas) + 2 }, nor); return (i) => { const x = i * V.PAS / pas, a = Math.floor(x), u = x - a, s = u * u * (3 - 2 * u); return l[a] + (l[a + 1] - l[a]) * s; }; };
  const temps = Math.exp(nor() * 0.13 * f), n = borne(Math.round(M.n * temps), 6, Math.floor(V.LONGUEST / V.PAS)), A = V.vide(n), W = lent(n, 0.5), P1 = lent(n, 0.35), P2 = lent(n, 0.09), E = lent(n, 0.15), ampl = 1 + nor() * 0.16 * f, couleur = Array.from({ length: V.B }, () => nor() * 0.09 * f), net = nor() * 0.12 * f, lp = V.lisser(M.p, f > 0.6 ? 2 : 1), le = V.lisser(M.e, 1);
  for (let i = 0; i < n; i++) {
    const a = Math.round(borne(i / temps + W(i) * 0.075 * f / V.PAS, 0, M.n - 1)); A.p[i] = borne(med + (lp[a] - med) * ampl + transpose + P1(i) * 1.5 * f + P2(i) * 0.55 * f, 0, 61); A.e[i] = borne(le[a] + E(i) * 0.12 * f * (le[a] > 0.15 ? 1 : 0.3), 0, 1); A.v[i] = borne(M.v[a] + net + P2(i) * 0.12 * f, 0, 1);
    for (let k = 0; k < V.B; k++) A.b[i * V.B + k] = borne(M.b[a * V.B + k] + couleur[k] + P2(i) * 0.03, 0, 1);
  }
  A.force = 0.7 + de() * 0.3; return A;
}
export const registre = (forme) => (forme === 'aigu' ? 1 : forme === 'grave' ? -1 : 0);
// Au doigt, on ne dessine que la hauteur et la force : la matière du cri vient du modèle, donc la note garde 9 points sur 10.
export const AU_DOIGT = 0.9;

export class Monde {
  // joueurs : [{ id, monstre: { nom, genes, cri }, maladresse }] ; cri : un cri décodé.
  constructor({ joueurs, duree = 'normale', alea = Math.random }) {
    this.de = alea; this.j = joueurs.map((x) => ({ ...x, masse: DEPART, attaques: 0, defenses: 0, gagnes: 0, notes: [], miettes: 0, manges: {}, perdu: 0 }));
    const n = this.j.length; this.chacun = attaques(n, duree); this.moitie = moities(n); this.manches = this.chacun * this.moitie; this.manche = 0; this.duels = []; this.ordre = this.melanger(this.j.map((x) => x.id));
  }
  de_(id) { return this.j.find((x) => x.id === id); }
  melanger(l) { const m = [...l]; for (let i = m.length - 1; i > 0; i--) { const k = Math.floor(this.de() * (i + 1)); [m[i], m[k]] = [m[k], m[i]]; } return m; }
  // La dernière fois que chacun attaque, tout vaut une fois et demie : on peut remonter jusqu'au bout.
  finale() { return this.manches > this.moitie && this.manche >= this.manches - this.moitie; } // une partie d'un seul tour n'a pas de fin à part
  // ---------- choisir ----------
  ouvrir() {
    const n = this.j.length, m = this.manche % this.moitie; this.choix = {}; this.qui = this.ordre.filter((_, i) => this.moitie === 1 || (i % 2 === m)).filter((id) => this.de_(id) && this.de_(id).attaques < this.chacun); this.limite = n === 2 ? 9 : this.moitie > 1 ? 1 : 2; this.debut = Object.fromEntries(this.j.map((x) => [x.id, x.masse])); this.cartes = {};
    for (const id of this.qui) this.cartes[id] = this.piocher(id);
  }
  // Tel quel, et deux façons de le déformer que ce cri permet. Une à mise et demie, une à mise double.
  piocher(id) {
    const x = this.de_(id), t = V.traits(x.monstre.cri), l = Object.keys(V.FORMES).filter((k) => k !== 'normal' && (!V.FORMES[k].ok || V.FORMES[k].ok(x.monstre.cri, t)) && (x.vues || []).indexOf(k) < 0), parmi = (f) => { const c = l.filter((k) => V.FORMES[k].fois === f); return c.length ? c[Math.floor(this.de() * c.length)] : null; };
    const a = parmi(1.5), b = parmi(2), r = ['normal', a, b].filter(Boolean); x.vues = r.slice(1); return r;
  }
  visees(id) { return Object.values(this.choix).filter((c) => c.cible === id).length; }
  libres(id) { const l = this.j.filter((x) => x.id !== id && this.visees(x.id) < this.limite); return (l.length ? l : this.j.filter((x) => x.id !== id)).map((x) => x.id); }
  choisir(id, cible, forme) {
    if (!this.qui.includes(id) || this.choix[id] || !this.cartes[id].includes(forme) || !this.libres(id).includes(cible)) return false;
    this.choix[id] = { cible, forme }; return true;
  }
  // Un joueur IA, ou quelqu'un qui n'a pas choisi : une proie plutôt lourde, et de l'audace selon son caractère.
  auto(id, audace = 0.5) {
    const l = this.libres(id), poids = l.map((c) => Math.pow(this.de_(c).masse, 1.5)), cartes = this.cartes[id]; let r = this.de() * poids.reduce((a, b) => a + b, 0), k = 0; while (k < l.length - 1 && (r -= poids[k]) > 0) k++;
    const forme = this.de() < 0.65 - audace * 0.45 ? 'normal' : cartes[1 + Math.floor(this.de() * (cartes.length - 1))] || 'normal'; this.choisir(id, l[k], cartes.includes(forme) ? forme : 'normal');
  }
  // Les duels de la manche, du plus léger au plus lourd : le plus gros morceau finit la manche.
  fermer() {
    const l = this.qui.filter((id) => this.de_(id) && this.choix[id] && this.de_(this.choix[id].cible)).sort((a, b) => this.de_(a).masse - this.de_(b).masse || this.ordre.indexOf(a) - this.ordre.indexOf(b));
    this.duels = l.map((id) => { const { cible, forme } = this.choix[id], c = this.de_(id).monstre.cri; this.de_(id).attaques++; this.de_(cible).defenses++; return { a: id, b: cible, forme, fois: V.FORMES[forme].fois * (this.finale() ? FINALE : 1), modele: forme === 'normal' ? c : V.deformer(c, forme), notes: {}, cris: {} }; });
    return this.duels;
  }
  // ---------- se battre ----------
  noter(duel, id, cri, doigt) {
    const r = cri ? V.comparer(duel.modele, cri, registre(duel.forme)) : { note: 0, melodie: 0, rythme: 0, matiere: 0 }; if (doigt) r.note = Math.round(r.note * AU_DOIGT);
    duel.notes[id] = r; duel.cris[id] = cri; const x = this.de_(id); if (x) x.notes.push(r.note); return r;
  }
  part(ecart, fois) { return Math.min(PLAFOND, (PART.mini + (PART.maxi - PART.mini) * Math.min(1, Math.abs(ecart) / PART.plein)) * fois); }
  // votes : { spectateur: a ou b }. Un spectateur qui a l'oreille juste ramasse des miettes, prises sur la bouchée : le poids total de l'arène ne change jamais.
  juger(duel, votes = {}) {
    const a = this.de_(duel.a), b = this.de_(duel.b), na = duel.notes[duel.a].note, nb = duel.notes[duel.b].note, d = na - nb; let g = null, public_ = false;
    if (Math.abs(d) >= EGAL) g = d > 0 ? a : b; else { const v = Object.values(votes), va = v.filter((x) => x === duel.a).length, vb = v.length - va; if (va !== vb) { g = va > vb ? a : b; public_ = true; } }
    if (!g || (na === 0 && nb === 0)) return (duel.issue = { gagnant: null, perdant: null, kilos: 0, ecart: Math.abs(d), miettes: {}, justes: [] });
    const p = g === a ? b : a, kilos = Math.max(1, Math.round(this.part(d, duel.fois) * Math.min(a.masse, b.masse))), justes = this.j.filter((x) => votes[x.id] === g.id).map((x) => x.id), chacun = justes.length ? Math.min(MIETTES.maxi, Math.floor(kilos * MIETTES.part / justes.length * 10) / 10) : 0, miettes = {};
    p.masse = r1(p.masse - kilos); p.perdu += kilos; for (const k of justes) { const x = this.de_(k); x.masse = r1(x.masse + chacun); x.miettes = r1(x.miettes + chacun); miettes[k] = chacun; } g.masse = r1(g.masse + kilos - chacun * justes.length); g.gagnes++; g.manges[p.id] = r1((g.manges[p.id] || 0) + kilos);
    return (duel.issue = { gagnant: g.id, perdant: p.id, kilos, ecart: Math.abs(d), miettes, justes, public: public_ });
  }
  suivante() { this.manche++; return this.manche < this.manches; }
  // Quelqu'un s'en va : son monstre aussi, et ce qu'il pesait se partage entre les autres.
  partir(id) { const i = this.j.findIndex((x) => x.id === id); if (i < 0) return; const [x] = this.j.splice(i, 1); for (const y of this.j) y.masse = r1(y.masse + x.masse / Math.max(1, this.j.length)); this.ordre = this.ordre.filter((y) => y !== id); this.qui = (this.qui || []).filter((y) => y !== id); }
  classement() { return [...this.j].sort((a, b) => b.masse - a.masse || b.gagnes - a.gagnes); }
  // Celui que chaque monstre a le plus mangé : c'est de lui qu'il garde un morceau. À défaut, celui qui l'a battu ; à défaut, son voisin.
  souvenir(id) { const x = this.de_(id), l = Object.entries(x.manges).filter(([k]) => this.j.some((y) => String(y.id) === k)).sort((a, b) => b[1] - a[1]); if (l.length) return this.j.find((y) => String(y.id) === l[0][0]); const m = this.j.filter((y) => y.manges[id]).sort((a, b) => b.manges[id] - a.manges[id])[0]; return m || this.j.find((y) => y.id !== id) || null; }
}
const r1 = (x) => Math.round(x * 10) / 10;
