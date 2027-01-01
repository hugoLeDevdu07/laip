// Criaturas : les règles de la mêlée, sans écran ni réseau. À chaque assaut, tout le monde refait le MÊME cri au même moment, chacun sur sa proie, et le PC mesure à quel point chaque cri ressemble au modèle.
// Personne ne vote, personne n'attend : de deux monstres qui s'affrontent, celui dont le cri ressemble le plus mord l'autre.
// Pourquoi aucun bruit ne vaut mieux qu'un autre : même cri, même oreille pour tous, et chaque monstre mène aussi souvent que les autres. Son corps, son âge et ses mutations ne comptent jamais. Tous pèsent cent kilos au départ. Les mesures sont dans outils/criaturas-mesures.js.
import '../public/criaturas-voix.js';
import '../public/criaturas-genes.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, { borne } = V;
export const DEPART = 100;
// La part du plus léger des deux qui change de ventre : de 5 % quand ça se joue à rien, à 20 % quand il n'y a pas photo. Le plus léger, pour que personne ne gagne à s'acharner sur le plus petit.
export const PART = { mini: 0.05, maxi: 0.2, plein: 40 };
export const FINALE = 2, PLAFOND = 0.5; // le dernier assaut ; jamais plus de la moitié de quelqu'un en un assaut, même mordu par trois
export const MAIGRE = 5; // la peau et les os : sous cinq kilos, il n'y a plus rien à manger. Un joueur muet toute la soirée maigrit, mais ne disparaît pas
// Combien de fois chaque monstre mène un assaut, selon la table et la longueur choisie. Autant pour tous : refaire le cri de son propre monstre est un peu plus facile. Un dernier assaut, sur un cri qui n'est à personne, finit la partie.
const TOURS = { courte: [0, 0, 2, 1, 1, 1, 1], normale: [0, 0, 3, 2, 2, 2, 1], longue: [0, 0, 5, 4, 3, 3, 2] };
export const tours = (n, duree) => (TOURS[duree] || TOURS.normale)[Math.min(6, n)];
export const assauts = (n, duree) => n * tours(n, duree) + 1;
// Une manche, c'est deux à six assauts, puis on souffle et on compte.
export const manches = (n, duree) => Math.max(n === 2 && duree !== 'courte' ? tours(n, duree) : 1, Math.ceil(assauts(n, duree) / 6));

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

// Dans une même pièce, un téléphone entend aussi les voisins. Qui appuie sans crier n'enverrait que leurs voix, et prendrait leur note.
// Deux signes, ensemble, trahissent ce silence : le même son au même instant que chez quelqu'un d'autre, et un son bien plus faible que d'habitude pour ce téléphone-là. Un souffle n'a pas de note à comparer : il faut alors qu'il soit vraiment plus faible.
// c : { cri, quand (secondes, début du cri dans l'assaut), dB (le niveau de ce cri), ref (son niveau habituel, ou null) }.
export function emprunte(c, autres) {
  if (!c.cri || c.ref === null || c.dB > c.ref - 6) return false; const l = [], A = c.cri; for (let i = 0; i < A.n; i++) if (A.e[i] > 0.4) l.push(i); const chante = l.filter((i) => A.v[i] > 0.32).length / l.length; if (l.length < 6 || (chante < 0.5 && c.dB > c.ref - 9)) return false;
  const pris = new Uint8Array(l.length); for (const o of autres) {
    if (!o.cri || (o.ref !== null && c.dB - c.ref > o.dB - o.ref - 6)) continue; const O = o.cri; let max = 0, garde = null;
    for (let d = -10; d <= 10; d++) { const dec = Math.round((c.quand - o.quand) / V.PAS) + d, k = l.map((i) => { const q = i + dec; if (q < 0 || q >= O.n || O.e[q] < 0.2) return false; const a = A.v[i] > 0.32, b = O.v[q] > 0.32, x = Math.abs(O.p[q] - A.p[i]); return a && b ? x < 0.9 : !a && !b && x < 4; }), n = k.filter(Boolean).length; if (n > max) { max = n; garde = k; } }
    if (garde) garde.forEach((x, i) => { if (x) pris[i] = 1; });
  }
  return pris.reduce((a, b) => a + b, 0) / l.length > 0.62;
}

export class Monde {
  // joueurs : [{ id, monstre: { nom, genes, cri }, maladresse }] ; cri : un cri décodé.
  constructor({ joueurs, duree = 'normale', alea = Math.random }) {
    this.de = alea; this.j = joueurs.map((x) => ({ ...x, masse: DEPART, gagnes: 0, perdus: 0, notes: [], manges: {}, perdu: 0 })); const n = this.j.length, ordre = this.melanger(this.j.map((x) => x.id));
    this.plan = []; for (let t = 0; t < tours(n, duree); t++) for (const id of ordre) this.plan.push(id); this.plan.push(null); // null : le cri de personne
    this.manches = manches(n, duree); this.rang = -1; this.a = null; this.vues = [];
  }
  de_(id) { return this.j.find((x) => x.id === id); }
  melanger(l) { const m = [...l]; for (let i = m.length - 1; i > 0; i--) { const k = Math.floor(this.de() * (i + 1)); [m[i], m[k]] = [m[k], m[i]]; } return m; }
  get total() { return this.plan.length; }
  // La manche d'un assaut, et si cet assaut la termine.
  mancheDe(r) { return Math.min(this.manches, Math.floor(r * this.manches / this.total) + 1); }
  fermeManche() { return this.rang >= this.total - 1 || this.mancheDe(this.rang + 1) !== this.mancheDe(this.rang); }
  classement() { return [...this.j].sort((a, b) => b.masse - a.masse || b.gagnes - a.gagnes); }

  // ---------- un assaut ----------
  // Le cri à refaire : celui du monstre qui mène, tel quel ou déformé. Le programme tire la déformation, la même pour tous : elle grossit la bouchée autant que la perte, jamais les chances.
  // Le dernier cri n'est à personne : le début de celui du plus lourd, la fin de celui du plus léger.
  ouvrir() {
    this.rang++; const id = this.plan[this.rang], fin = id === null, l = this.classement(), x = fin ? l[0] : this.de_(id), y = fin ? l.at(-1) : null, forme = fin || !this.rang ? 'normal' : this.piocher(x), cri = fin ? V.greffer(x.monstre.cri, y.monstre.cri, 0.4) : x.monstre.cri;
    this.a = { rang: this.rang, meneurs: fin ? [x.id, y.id] : [x.id], finale: fin, forme, fois: fin ? FINALE : V.FORMES[forme].fois, modele: forme === 'normal' ? cri : V.deformer(cri, forme), proies: {}, notes: {}, cris: {}, combats: null };
    this.limite = this.j.length >= 4 ? 2 : 9; if (this.j.length === 2) for (const q of this.j) this.a.proies[q.id] = this.j.find((z) => z !== q).id; return this.a;
  }
  piocher(x) {
    const r = this.de(), fois = r < 0.4 ? 1 : r < 0.75 ? 1.5 : 2; if (fois === 1) return 'normal'; const c = x.monstre.cri, t = V.traits(c), l = Object.keys(V.FORMES).filter((k) => V.FORMES[k].fois === fois && (!V.FORMES[k].ok || V.FORMES[k].ok(c, t))), neuves = l.filter((k) => !this.vues.includes(k)), p = neuves.length ? neuves : l; if (!p.length) return 'normal';
    const k = p[Math.floor(this.de() * p.length)]; this.vues = [...this.vues, k].slice(-4); return k;
  }
  // Jamais plus de deux attaquants sur le même : la table ne s'acharne pas sur un seul.
  visees(id) { return Object.values(this.a.proies).filter((c) => c === id).length; }
  libres(id) { const l = this.j.filter((x) => x.id !== id && this.visees(x.id) < this.limite); return (l.length ? l : this.j.filter((x) => x.id !== id)).map((x) => x.id); }
  choisir(id, cible) { if (!this.de_(id) || this.a.proies[id] !== undefined || !this.libres(id).includes(cible)) return false; this.a.proies[id] = cible; return true; }
  // Un joueur IA, ou quelqu'un qui n'a pas choisi : une proie plutôt lourde.
  auto(id) { const l = this.libres(id), poids = l.map((c) => Math.pow(this.de_(c).masse, 1.5)); let r = this.de() * poids.reduce((a, b) => a + b, 0), k = 0; while (k < l.length - 1 && (r -= poids[k]) > 0) k++; if (l.length) this.choisir(id, l[k]); }
  tousChoisi() { return this.j.every((x) => this.a.proies[x.id] !== undefined); }
  noter(id, cri, doigt) {
    const r = cri ? V.comparer(this.a.modele, cri, registre(this.a.forme)) : { note: 0, juste: 0, melodie: 0, rythme: 0, matiere: 0 }; if (doigt) { r.juste *= AU_DOIGT; r.note = Math.round(r.juste); }
    this.a.notes[id] = r; this.a.cris[id] = cri; return r;
  }
  part(ecart) { return (PART.mini + (PART.maxi - PART.mini) * Math.min(1, Math.abs(ecart) / PART.plein)); }
  // Tous les combats de l'assaut se règlent d'un coup, sur le poids de chacun avant l'assaut. Les kilos passent d'un ventre à l'autre : le poids total de l'arène ne change jamais.
  juger() {
    const A = this.a, vus = new Set(), l = []; A.avant = Object.fromEntries(this.j.map((x) => [x.id, x.masse])); for (const x of this.j) if (!A.notes[x.id]) this.noter(x.id, null);
    for (const x of this.j) {
      const y = this.de_(A.proies[x.id]); if (!y) continue; const cle = [this.j.indexOf(x), this.j.indexOf(y)].sort((a, b) => a - b).join(); if (vus.has(cle)) continue; vus.add(cle);
      const d = A.notes[x.id].juste - A.notes[y.id].juste, mutuel = A.proies[y.id] === x.id; if (Math.abs(d) < 0.05) { l.push({ a: x.id, b: y.id, mutuel, g: null, p: null, kilos: 0, ecart: 0 }); continue; }
      const [g, p] = d > 0 ? [x, y] : [y, x]; l.push({ a: x.id, b: y.id, mutuel, g: g.id, p: p.id, ecart: Math.abs(d), kilos: Math.max(1, Math.round(this.part(d) * Math.min(x.masse, y.masse) * A.fois)) });
    }
    // Mordu par plusieurs : on ne perd jamais plus que le plafond, partagé entre eux selon leurs bouchées, et on garde toujours la peau et les os.
    for (const x of this.j) { const m = l.filter((c) => c.p === x.id), tout = m.reduce((a, c) => a + c.kilos, 0), max = Math.max(0, Math.min(x.masse * PLAFOND, x.masse - MAIGRE)); if (tout > max) for (const c of m) { const k = c.kilos * max / tout; c.kilos = k >= 1 ? Math.floor(k) : Math.floor(k * 10 + 1e-6) / 10; } }
    for (const c of l) if (c.g !== null) { const g = this.de_(c.g), p = this.de_(c.p); g.masse = r1(g.masse + c.kilos); p.masse = r1(p.masse - c.kilos); p.perdu += c.kilos; g.gagnes++; p.perdus++; g.manges[p.id] = r1((g.manges[p.id] || 0) + c.kilos); }
    for (const x of this.j) x.notes.push(A.notes[x.id].note); this.vagues(l); A.combats = l; return l;
  }
  // À l'écran, tout le monde se mord en même temps, sauf qu'un monstre n'a qu'une gueule : ses combats se suivent. La plus grosse bouchée finit l'assaut.
  vagues(l) { const pris = []; for (const c of [...l].sort((a, b) => b.kilos - a.kilos)) { let v = 0; while (pris[v] && (pris[v].has(c.a) || pris[v].has(c.b))) v++; (pris[v] ||= new Set()).add(c.a).add(c.b); c.vague = v; } for (const c of l) c.vague = pris.length - 1 - c.vague; this.a.vagues = pris.length; }
  // La ronde : qui se bat contre qui se tient à côté, tant que c'est possible.
  ronde() {
    const l = this.j.map((x) => x.id), n = l.length, P = this.a.proies, cout = (o) => { let s = 0; o.forEach((id, i) => { const k = o.indexOf(P[id]); if (k >= 0) { const d = Math.abs(k - i); s += Math.min(d, n - d); } }); return s; }; let mieux = cout(l), bouge = n > 3;
    while (bouge) { bouge = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { [l[i], l[j]] = [l[j], l[i]]; const c = cout(l); if (c < mieux) { mieux = c; bouge = true; } else [l[i], l[j]] = [l[j], l[i]]; } } return (this.a.ronde = l);
  }
  encore() { return this.rang < this.total - 1; }
  // Quelqu'un s'en va : son monstre aussi, ses tours de meneur avec, et ce qu'il pesait se partage entre les autres.
  partir(id) {
    const i = this.j.findIndex((x) => x.id === id); if (i < 0) return; const [x] = this.j.splice(i, 1); for (const y of this.j) y.masse = r1(y.masse + x.masse / Math.max(1, this.j.length));
    this.plan = this.plan.filter((y, r) => r <= this.rang || y !== id); const A = this.a; if (A && !A.combats) { delete A.proies[id]; for (const k of Object.keys(A.proies)) if (A.proies[k] === id) delete A.proies[k]; if (this.j.length === 2) for (const q of this.j) A.proies[q.id] = this.j.find((z) => z !== q).id; if (A.ronde) A.ronde = A.ronde.filter((y) => y !== id); }
  }
  // Celui que chaque monstre a le plus mangé : c'est de lui qu'il garde un morceau. À défaut, celui qui l'a battu ; à défaut, son voisin.
  souvenir(id) { const x = this.de_(id), l = Object.entries(x.manges).filter(([k]) => this.j.some((y) => String(y.id) === k)).sort((a, b) => b[1] - a[1]); if (l.length) return this.j.find((y) => String(y.id) === l[0][0]); const m = this.j.filter((y) => y.manges[id]).sort((a, b) => b.manges[id] - a.manges[id])[0]; return m || this.j.find((y) => y.id !== id) || null; }
}
const r1 = (x) => Math.round(x * 10) / 10;
