// Une traversée de « La Table vivante », sans réseau : la chaîne de téléphones, les ponts tendus à deux doigts, la bestiole qui avance, et ce qui lui arrive.
// La géométrie et les lieux sont dans public/vivante-regles.js, partagés avec les écrans. Tout se compte en secondes.
// Une piste, c'est une bestiole et les téléphones de son équipe. Tous ensemble : une piste. Deux équipes : deux pistes, avec les mêmes surprises aux mêmes endroits.
import '../public/vivante-regles.js';
const R = globalThis.VivanteRegles, { borne } = R;

// Trois téléphones à la fois sur la table : celui où elle est, et deux d'avance. Un quatrième la ferait déborder (voir placer).
export const AVANCE = 2;
// Les deux doigts restent posés ensemble un instant : un simple frôlement ne tend pas de pont. Un doigt dont on n'a plus de nouvelles depuis deux secondes est parti.
export const PONT = { tenir: 0.12, oubli: 2 };
// Au bord du vide, elle vacille : un pont tendu là la sauve encore. Puis elle tombe, remonte toute seule, et attend le pont sans retomber.
export const BORD = { vacille: { doux: 1.6, normal: 1.2, feroce: 0.9 }, chute: 2.6, saut: 0.45 };
// Elle se cale sur la table : elle met, pour traverser un téléphone, le temps qu'il faut à ces gens-là pour tendre un pont, fois une marge. Une table lente a donc le même suspense qu'une table vive.
// marge[niveau] : à deux téléphones, puis à trois et plus. À deux, rien ne se prépare d'avance, il faut donc plus de marge. À trois, sous 1, elle rattrape peu à peu l'avance prise au départ :
// c'est ce qui fait le suspense des derniers ponts. Mesuré avec outils/vivante-mesures.js. debut : la première traversée est plus douce.
export const MARGE = { doux: [1.5, 1], normal: [1.2, 0.78], feroce: [1.03, 0.64], debut: 1.12 };
export const RYTHME = { depart: 5, mini: 2.2, maxi: 11, garde: 12, trop: 20 };
export const LIMITES = { vite: 0.5, lent: 2 }; // ce que la marge de la table peut faire au pas de la bestiole
// Le hibou : elle se fige 2,4 s et la table souffle d'autant ; pas de main, et elle court une fois et demie plus vite sur deux téléphones. Sauvée : 2,4 s de gagnées pour une main occupée. Ratée : environ 3,3 s de perdues, 2,4 de gagnées.
export const HIBOU = { alerte: 2.4, panique: 1.5, sur: 2 };
export const TRAINE = 1.5; // le dernier petit passe une seconde et demie après sa mère
// Le vent arrache le pont juste devant elle, et elle se cramponne pendant qu'il souffle : il reste donc toujours au moins 2,3 s pour y remettre deux doigts, ce qui en prend 1 à 2,5.
// Attendre un pont lointain ne marchait pas : une table ordinaire n'a presque jamais deux ponts d'avance, et le vent ne soufflait qu'une traversée sur dix (mesuré).
export const VENT = { souffle: 2.3 };
export const SOL = { glace: 1.5, neige: 0.75 }; // 1/1,5 + 1/0,75 = 2 : une plaque de glace et une congère se compensent exactement
// Un bonbon : elle mange le temps de trois quarts de téléphone, puis court un cinquième plus vite sur les trois suivants, ce qui reprend 3 x (1 - 1/1,2) = 0,5 téléphone.
// Tout est dans le moment. Mesuré : donné au hasard, il coûte 0,2 cœur à deux joueurs et n'apporte rien à quatre ; gardé pour le bord du vide, il rapporte 0,2 à 0,3 cœur.
export const BONBON = { nombre: 2, temps: 0.75, vite: 1.2, sur: 3 };
export const COEURS = 3;
// Deux équipes : pas de cœurs. Chaque pont d'avance fait courir plus vite, une chute coûte cinq secondes. La première rentrée gagne.
export const DUEL = { elan: 0.35, marge: 0.95, remonte: 2.4 };
// Personne ne répond : on appelle quelqu'un d'autre après 9 s de chute, ou 25 s pendant qu'on apprend. Une table partie boire un verre ne bloque pas la partie.
export const PATIENCE = { change: 9, dort: 25, abandon: 50, sieste: 180, duree: 260 };
export const ponts = (rang, n) => Math.max(8 + rang, n);

export const mediane = (l) => { const t = [...l].sort((a, b) => a - b), m = t.length >> 1; return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
// Le temps que met cette table à tendre un pont. On part d'une idée, vite remplacée par ce qu'on mesure.
export function rythme(durees) { const l = durees.slice(-RYTHME.garde); while (l.length < 3) l.push(RYTHME.depart); return borne(mediane(l), RYTHME.mini, RYTHME.maxi); }

const NEUF = () => ({ ponts: 0, temps: 0, meilleur: 0, fautes: 0, chutes: 0, renverse: 0, cachees: 0, justesse: 0, refaits: 0 });

class Piste {
  constructor(m, numero, tels) {
    this.m = m; this.no = numero; this.tels = tels; this.chaine = []; this.base = 0; this.i = 0; this.u = 0.5; this.etat = 'dort'; this.reste = 0; this.panique = 0; this.bonbons = BONBON.nombre; this.gavee = 0; this.coeurs = COEURS; this.hibou = null; this.rafale = 0; this.vents = 0; this.traine = null; this.passes = new Set(); this.appelA = 0; this.attente = 0; this.sommeil = 0; this.seul = false; this.secours = false; this.chutes = 0; this.fini = null; this.arriveeA = null;
    this.premier();
  }
  de(id) { return this.tels.find((g) => g.id === id); }
  la() { return this.tels.filter((g) => g.la); }
  noeud(k) { return this.chaine[k - this.base]; }
  get dernier() { return this.chaine[this.chaine.length - 1]; }
  // Le numéro du dernier téléphone relié sans trou depuis elle, moins le sien : les ponts d'avance.
  avance() { let k = this.i; while (this.noeud(k + 1) && this.noeud(k + 1).lien) k++; return k - this.i; }
  surTable(id) { return this.chaine.some((n) => n.id === id && n.k >= this.i) || (this.traine && this.traine.id === id); }
  dehors(ev, ...x) { this.m.ev.push([ev, this.no, ...x]); }
  // Le moins appelé d'abord, puis celui qui attend depuis le plus longtemps : tout le monde sert, et chacun peut voir venir son tour.
  file() { return this.la().filter((g) => !this.surTable(g.id)).sort((a, b) => a.fois - b.fois || a.appelA - b.appelA || a.ordre - b.ordre); }
  creer(g, k, t) { const n = { k, id: g.id, x: t.x, y: t.y, r: t.r, w: g.w, h: g.h, e: t.e ?? null, s: null, g: 1 + Math.floor(this.m.h() * 1e6), lien: false, tient: 0, deja: false, sol: this.m.sols[k] || '', leurre: null, fin: k === this.m.ponts }; g.fois++; g.appelA = this.m.t; g.bouge = !g.capte; g.rappel = -9; for (const x of ['e', 's', 'c', 'f']) g.tenu[x] = -9; return n; }
  // Le premier téléphone, au milieu de la table. Sert aussi quand celui qui la portait s'éteint : elle attend alors le premier pont.
  premier() {
    this.chaine = []; this.traine = null; const g = this.file()[0]; if (!g) return false; const k = this.i; this.base = k; this.chaine = [Object.assign(this.creer(g, k, { x: 0, y: 0, r: 0 }), { lien: true, deja: true })]; this.u = 0.5; this.etat = 'dort'; this.hibou = null; this.rafale = 0; this.sommeil = 0; this.reste = this.m.reveil(); return true;
  }
  // Appeler le suivant dès qu'une place se libère. On ne demande qu'une chose à la fois : pas de nouvel appel tant que le dernier n'est pas relié.
  appeler() {
    const d = this.dernier; if (!d || !d.lien || d.fin || this.avance() >= AVANCE) return; const g = this.file()[0]; if (!g) return;
    this.poser(d, g); this.appelA = this.m.t; this.dehors('appel', g.id, d.id);
  }
  poser(d, g, eviter) {
    const autres = this.chaine.filter((n) => n.k >= this.i && n !== d), t = R.placer(d, g.w, g.h, autres, this.m.table, this.m.h, eviter); d.s = t.s; const n = this.creer(g, d.k + 1, t); this.chaine.push(n);
    if (this.m.lieu.leurre) { const l = [R.D, R.B, R.G].filter((c) => c !== n.e); n.leurre = [l[Math.floor(this.m.h() * l.length)], (n.k + 1 + Math.floor(this.m.h() * 3)) % 4]; } return n;
  }
  // La place manque : on demande une autre disposition. Rien à perdre, rien à gagner : le temps, lui, continue.
  changer(id) {
    const n = this.dernier, d = this.noeud(n.k - 1), g = this.de(id); if (!d || n.lien || n.deja || (n.id !== id && d.id !== id) || this.m.t - (this.changeA || -9) < 1.2) return; const b = this.de(n.id), bouge = b.bouge; this.changeA = this.m.t;
    this.chaine.pop(); b.fois--; this.poser(d, b, [d.s, n.e]); b.bouge = bouge; if (g) this.dehors('change', n.id);
  }
  // Un pont tient quand un doigt est sur chaque porte en même temps. Un téléphone qui sent ses mouvements doit en plus avoir vraiment bougé, et ne pas être en l'air.
  relier(dt) {
    for (const n of this.chaine) {
      if (n.lien || n.k <= this.i) continue; const a = this.noeud(n.k - 1), ga = a && this.de(a.id), gb = this.de(n.id); if (!ga || !gb) continue; const t = this.m.t, la = (x, c) => t - x.tenu[c] < PONT.oubli, deux = la(ga, 's') && la(gb, 'e');
      if (!deux) { n.tient = 0; continue; } if (gb.penche || ga.penche) { this.gronder(gb, 'plat'); continue; } if (!gb.bouge && !n.deja) { this.gronder(gb, 'bouge'); continue; }
      n.tient += dt; if (n.tient < PONT.tenir) continue; n.lien = true; n.leurre = null; const d = t - this.appelA;
      if (!n.deja) { n.deja = true; gb.ponts++; gb.temps += d; if (!gb.meilleur || d < gb.meilleur) gb.meilleur = d; if (d < RYTHME.trop) this.m.durees.push(d); this.dehors('pont', n.id, a.id, Math.round(d * 10) / 10); } else { gb.refaits++; this.dehors('refait', n.id, a.id); }
    }
  }
  gronder(g, quoi) { if (this.m.t - g.rappel < 1.5) return; g.rappel = this.m.t; this.dehors(quoi, g.id); }
  // Combien de secondes elle met pour traverser le téléphone où elle est.
  duree() {
    const n = this.noeud(this.i), m = this.m; let v = 1; if (n.sol) v *= SOL[n.sol]; if (this.panique > 0) v *= HIBOU.panique; if (this.gavee > 0) v *= BONBON.vite; v *= 1 + 0.12 * Math.max(0, this.i / m.ponts - 0.4); // le dernier tiers presse un peu
    if (m.duel) v *= 1 + DUEL.elan * this.avance(); return m.pas0 / v;
  }
  marcher(dt) {
    const n = this.noeud(this.i), suivant = this.noeud(this.i + 1), g = this.de(n.id);
    if (this.traine && (this.traine.reste -= dt) <= 0) { this.dehors('part', this.traine.id); this.traine = null; }
    if (['marche', 'vacille', 'mange'].includes(this.etat) && g.penche && !g.pardon) return this.tomber('renverse', g);
    if (this.traine && this.de(this.traine.id).penche && this.etat !== 'tombe') { const x = this.de(this.traine.id); this.traine = null; return this.tomber('petit', x); }
    if (g.pardon && !g.penche) g.pardon = false;
    switch (this.etat) {
      case 'dort': {
        // La toute première fois, elle dort jusqu'à ce que deux ponts soient tendus : on apprend le geste sans rien risquer, et la table donne son rythme.
        const la = this.avance(), assez = n.fin || (!this.m.premiere && !this.secours) || la >= Math.min(this.secours ? 1 : AVANCE, Math.max(1, this.la().length - 1));
        if (!assez) { this.sommeil += dt; this.reste = Math.max(this.reste, 1.2); if (suivant && !suivant.lien && this.m.t - this.appelA > PATIENCE.dort) this.remplacer(suivant); return; } if ((this.reste -= dt) > 0) return; this.etat = 'marche'; this.secours = false; this.attente = 0; this.m.caler(); this.dehors('reveil', n.id); return;
      }
      case 'marche': {
        if (this.hibou) return this.guetter(dt, g); if (this.rafale > 0) { this.rafale -= dt; return; } this.surprises(n);
        if (this.hibou || this.rafale > 0) return; if (n.s === null && !n.fin && this.u >= 0.5) { this.attente += dt; return; } // aucun téléphone libre : elle tourne en rond, ce n'est la faute de personne
        this.u += dt / this.duree(); if (n.fin && this.u >= 0.5) { this.u = 0.5; this.etat = 'arrive'; this.fini = 'gagne'; this.arriveeA = this.m.t; this.dehors('arrive', n.id); return; }
        if (this.u < 1) return; this.u = 1; if (suivant && suivant.lien) return this.sauter(); this.etat = 'vacille'; this.reste = BORD.vacille[this.m.niveau]; this.dehors('vacille', suivant ? suivant.id : 0, n.id); return;
      }
      case 'vacille':
        if (suivant && suivant.lien) { const x = this.de(suivant.id); x.justesse++; this.dehors('sauvee', suivant.id); return this.sauter(); }
        if ((this.reste -= dt) <= 0) this.tomber('vide', suivant && this.de(suivant.id)); return;
      case 'tombe':
        if ((this.reste -= dt) > 0) return; if (this.fini) return; if (this.cause !== 'vide') { if (g.penche) { this.reste = 0.2; return; } this.etat = 'marche'; } else { this.etat = 'attend'; this.attente = 0; } this.dehors('remonte', n.id); return;
      case 'attend': this.attente += dt; if (suivant && suivant.lien) return this.sauter(); if (this.attente > PATIENCE.change && suivant && this.m.t - this.appelA > PATIENCE.change) this.remplacer(suivant); return;
      case 'mange': if ((this.reste -= dt) <= 0) { this.etat = 'marche'; this.gavee = BONBON.sur + 1; } return;
      case 'saute':
        this.reste += dt; if (this.reste < BORD.saut) return; this.i++; this.u = 0; this.etat = 'marche'; this.panique = Math.max(0, this.panique - 1); this.gavee = Math.max(0, this.gavee - 1); this.attente = 0;
        if (this.m.lieu.famille) this.traine = { id: n.id, reste: TRAINE }; else this.dehors('part', n.id);
    }
  }
  sauter() { this.etat = 'saute'; this.reste = 0; this.dehors('saute', this.noeud(this.i + 1).id); }
  // Personne ne bouge depuis trop longtemps : quelqu'un d'autre prend la place, si quelqu'un est libre.
  remplacer(n) { if (n.deja) return; const g = this.file()[0]; if (!g) return; const d = this.noeud(n.k - 1); this.chaine.pop(); this.poser(d, g); this.appelA = this.m.t; this.dehors('appel', g.id, d.id); }
  // g : le téléphone précis qui manquait, ou qu'on a soulevé. S'il tenait déjà sa porte, il ne manquait pas : c'est l'autre porte que personne n'a touchée. Une chute coûte un cœur ; à deux équipes, du temps.
  tomber(cause, g) {
    if (cause === 'vide' && g && this.m.t - g.tenu.e < PONT.oubli) g = null;
    this.cause = cause; this.etat = 'tombe'; this.hibou = null; this.rafale = 0; this.reste = BORD.chute + (this.m.duel ? DUEL.remonte : 0); this.chutes++; if (g) { g.fautes += cause === 'vide' ? 1 : 2; if (cause === 'vide') g.chutes++; else { g.renverse++; g.pardon = true; } }
    if (!this.m.duel) this.coeurs--; this.dehors('tombe', g ? g.id : 0, cause, this.coeurs); if (!this.m.duel && this.coeurs <= 0) this.fini = 'perdu';
  }
  // Les surprises du lieu : prévues d'avance, au même téléphone pour les deux équipes.
  surprises(n) {
    const m = this.m, f = m.prevu, cle = (x) => x + n.k; if (n.fin) return;
    if (f.hibou.has(n.k) && !this.passes.has(cle('h')) && this.u >= 0.22 && this.u < 0.6) { this.passes.add(cle('h')); this.hibou = { reste: HIBOU.alerte }; this.dehors('hibou', n.id); return; }
    // Un coup de vent prévu attend le premier pont tendu, sur ce téléphone ou sur un suivant.
    const x = this.noeud(n.k + 1); if (f.vent.has(n.k) && !this.passes.has(cle('v'))) { this.passes.add(cle('v')); this.vents++; } if (!this.vents || !x || !x.lien || this.u < 0.1) return;
    this.vents--; x.lien = false; x.tient = 0; this.rafale = VENT.souffle; for (const [id, c] of [[n.id, 's'], [x.id, 'e']]) this.de(id).tenu[c] = -9; this.dehors('vent', x.id, n.id);
  }
  guetter(dt, g) {
    if ((this.hibou.reste -= dt) > 0) return; this.hibou = null;
    if (this.m.t - g.tenu.c < PONT.oubli) { g.cachees++; this.dehors('cachee', g.id); } else { this.panique = HIBOU.sur; this.dehors('vue', g.id); }
  }
  // Un téléphone déjà relié qu'on soulève : ses deux ponts lâchent.
  deplacer(id) { const n = this.chaine.find((x) => x.id === id && x.k > this.i); if (!n) return; const s = this.noeud(n.k + 1); let y = false; for (const x of [n, s]) if (x && x.lien) { x.lien = false; x.tient = 0; y = true; } if (y) this.dehors('deplace', id); }
  bonbon(id) { const n = this.noeud(this.i); if (!n || n.id !== id || this.etat !== 'marche' || this.hibou || this.rafale > 0 || this.bonbons <= 0 || n.fin) return false; this.bonbons--; this.etat = 'mange'; this.reste = BONBON.temps * this.m.pas0; this.dehors('mange', id, this.bonbons); return true; }
  // Un téléphone s'éteint : ce qui était posé après lui est à refaire. S'il la portait, elle recommence du milieu de la table, au même endroit de son voyage, et sans perdre de cœur.
  partir(id) {
    if (this.traine && this.traine.id === id) this.traine = null; const n = this.chaine.find((x) => x.id === id && x.k >= this.i); if (!n || this.fini) return;
    if (n.k === this.i) { this.secours = true; if (!this.premier()) { this.chaine = []; this.etat = 'dort'; } this.dehors('repeche', this.chaine.length ? this.chaine[0].id : 0); return; }
    this.chaine = this.chaine.filter((x) => x.k < n.k); this.dernier.s = null; if (this.u > 0.5 && ['marche', 'vacille', 'attend'].includes(this.etat) && this.dernier.k === this.i) { this.u = 0.5; this.etat = 'marche'; }
  }
  pas(dt) {
    if (this.fini) { if (this.etat === 'tombe') this.reste -= dt; return; }
    if (this.la().length < 2) { this.seul = true; this.attente += dt; return; } if (this.seul) { this.seul = false; this.attente = 0; } if (!this.chaine.length) { this.secours = true; this.premier(); }
    this.appeler(); this.relier(dt); this.marcher(dt);
  }
  trop() { return this.attente > PATIENCE.abandon || this.sommeil > PATIENCE.sieste || this.m.t - this.sommeil > PATIENCE.duree; }
  // Où elle en est, en un seul nombre : le numéro du téléphone, puis la marche (jusqu'à R.PAS), puis le saut.
  compte() { return this.i + (this.etat === 'saute' ? R.PAS + (1 - R.PAS) * borne(this.reste / BORD.saut, 0, 1) : this.u * R.PAS); }
  trame() {
    const t = this.m.t, la = (id, c) => { const g = this.de(id); return g && t - g.tenu[c] < PONT.oubli ? 1 : 0; };
    return { p: Math.round(this.compte() * 10000), e: this.etat, r: Math.round(Math.max(0, this.etat === 'saute' ? 0 : this.reste) * 100), c: this.coeurs, b: this.bonbons, a: this.avance(), h: this.hibou ? Math.round(this.hibou.reste * 100) : -1, y: this.rafale > 0 ? Math.round(this.rafale * 100) : -1, v: this.panique > 0 ? 1 : 0, g: this.gavee, t: this.traine ? Math.round(this.traine.reste * 100) : -1, f: this.file().map((g) => g.id), s: this.seul ? 1 : 0, w: this.fini || 0,
      n: this.chaine.filter((n) => n.k >= this.i - 1).map((n) => [n.k, n.id, n.e, n.s, Math.round(n.x), Math.round(n.y), n.r, n.w, n.h, n.g, n.lien ? 1 : 0, la(n.id, 'e') | la(n.id, 's') << 1 | la(n.id, 'c') << 2 | (n.deja ? 8 : 0), n.sol, n.leurre ? n.leurre[0] : -1, n.leurre ? n.leurre[1] : 0, n.fin ? 1 : 0]) };
  }
}

export class Monde {
  // equipes : [[{ id, w, h, capte }…]…]. durees : les temps de pont mesurés jusqu'ici, partagés d'une traversée à l'autre. rang : 0 pour la première.
  constructor({ lieu, rang = 0, niveau = 'normal', table = 'grande', equipes, durees = [], fois = {}, hasard = Math.random, premiere = false }) {
    this.nomLieu = lieu; this.lieu = R.LIEUX[lieu]; this.rang = rang; this.niveau = niveau; this.table = table; this.h = hasard; this.durees = durees; this.premiere = premiere; this.duel = equipes.length > 1; this.t = 0; this.ev = []; this.fini = null; this.gagnant = null;
    this.ponts = ponts(rang, Math.max(...equipes.map((l) => l.length))); this.sols = this.semer(); this.prevu = this.prevoir(); this.caler(Math.min(...equipes.map((l) => l.length)));
    this.pistes = equipes.map((l, i) => new Piste(this, i, l.map((g, o) => ({ id: g.id, w: borne(Math.round(+g.w) || 390, 280, 1100), h: borne(Math.round(+g.h) || 660, 380, 1400), la: g.la !== false, capte: !!g.capte, fois: fois[g.id] || 0, ordre: o, appelA: -1, bouge: true, penche: false, tenu: { e: -9, s: -9, c: -9, f: -9 }, rappel: -9, ...NEUF() }))));
  }
  // La glace et la neige vont toujours par deux : sur une traversée, elle ne va ni plus vite ni plus lentement qu'ailleurs.
  semer() { const s = Array(this.ponts + 1).fill(''); if (this.lieu.sol) for (let k = 1; k + 1 < this.ponts; k += 3) { const g = this.h() < 0.5; s[k] = g ? 'glace' : 'neige'; s[k + 1] = g ? 'neige' : 'glace'; } return s; }
  prevoir() {
    const f = { hibou: new Set(), vent: new Set() }, n = this.ponts, tirer = (combien, s, autre) => { for (let i = 0; i < combien; i++) { const a = 2 + Math.floor((n - 4) * i / combien), b = 2 + Math.floor((n - 4) * (i + 1) / combien), l = []; for (let k = a; k < b; k++) if (!autre.has(k)) l.push(k); if (l.length) s.add(l[Math.floor(this.h() * l.length)]); } };
    tirer(this.lieu.hibou || 0, f.hibou, f.vent); tirer(this.lieu.vent || 0, f.vent, f.hibou); return f;
  }
  // Son pas pour cette traversée, d'après ce que cette table sait faire.
  caler(n = Math.min(...this.pistes.map((p) => p.la().length))) {
    this.M = rythme(this.durees); const k = this.duel ? DUEL.marge * (n <= 2 ? 1.2 : 1) : MARGE[this.niveau][n <= 2 ? 0 : 1];
    this.pas0 = this.M * borne(k * (this.premiere ? MARGE.debut + 0.03 * (this.ponts - 8) : 1 - 0.02 * this.rang) * (this.lieu.pas || 1), LIMITES.vite, LIMITES.lent) + (this.lieu.famille && n <= 2 ? TRAINE : 0);
  }
  reveil() { return this.premiere ? 1.2 : 1 + this.M * 1.1; }
  piste(id) { return this.pistes.find((p) => p.de(id)); }
  de(id) { const p = this.piste(id); return p && p.de(id); }
  // Un doigt posé ou levé. quoi : 'e' la porte d'entrée, 's' celle de sortie, 'c' le milieu, 'f' la fausse porte.
  toucher(id, quoi, oui) { const p = this.piste(id), g = p && p.de(id); if (!g || !(quoi in g.tenu)) return; const neuf = this.t - g.tenu[quoi] >= PONT.oubli; g.tenu[quoi] = oui ? this.t : -9; if (oui && neuf && quoi === 'f') { const n = p.chaine.find((x) => x.id === id && x.leurre); if (n) p.dehors('faux', id); } }
  // Ce que sent un téléphone. bouge : il a changé de place. penche : il est franchement en l'air.
  sentir(id, { bouge, penche }) {
    const p = this.piste(id), g = p && p.de(id); if (!g) return; if (!g.capte) { g.capte = true; } if (bouge) g.bouge = true; if (penche === undefined || penche === g.penche) return; g.penche = penche; if (penche) { g.bouge = true; p.deplacer(id); }
  }
  bonbon(id) { const p = this.piste(id); return !!p && p.bonbon(id); }
  changer(id) { const p = this.piste(id); if (p && p.chaine.length) p.changer(id); }
  presence(id, oui) { const p = this.piste(id), g = p && p.de(id); if (!g || g.la === oui) return; g.la = oui; if (!oui) p.partir(id); }
  taille(id, w, h) { const g = this.de(id); if (g) { g.w = borne(Math.round(+w) || g.w, 280, 1100); g.h = borne(Math.round(+h) || g.h, 380, 1400); } }
  pas(dt) {
    if (this.fini) return; this.t += dt; for (const p of this.pistes) p.pas(dt);
    if (!this.duel) { const p = this.pistes[0]; if (p.fini) this.fini = p.fini; else if (p.trop()) { p.fini = this.fini = 'perdu'; p.dehors('perdue'); } return; }
    const a = this.pistes.filter((p) => p.fini === 'gagne'); if (a.length) { this.fini = 'gagne'; this.gagnant = a.length > 1 ? null : a[0].no; } // ensemble à un pas près : égalité
    else if (this.pistes.every((p) => p.trop() || p.la().length < 2)) { this.fini = 'temps'; const l = this.pistes.map((p) => p.compte()); this.gagnant = l[0] === l[1] ? null : l[0] > l[1] ? 0 : 1; }
    else { const p = this.pistes.findIndex((x) => x.la().length < 2); if (p >= 0 && (this.pistes[p].vide = (this.pistes[p].vide || 0) + dt) > 20) { this.fini = 'temps'; this.gagnant = 1 - p; } }
  }
  trame(ev = []) { return { t: Math.round(this.t * 1000), p: this.pistes.map((p) => p.trame()), ev }; }
}
