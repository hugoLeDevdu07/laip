// Minuit moins cinq : le Père Noël a trop fêté le réveillon et ronfle. Les lutins, c'est-à-dire les joueurs, volent ses traîneaux et font la tournée.
// Ici : les tournées, les points, les pénalités et ce que voient les écrans. Le vol et les épreuves sont dans noel-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { Monde, note, OBJETS } from './noel-monde.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, VOLS = { court: 19, normal: 26, long: 34 }, NIVEAUX = { doux: 0.2, normal: 0.45, feroce: 0.85 };
const s1 = (n, mot) => `${String(n).replace('.', ',')} ${mot}${n >= 2 ? 's' : ''}`;
// Trois lieux, une règle de plus à chaque fois. Le dernier compte double, pour tout le monde : 4 points en moyenne au lieu de 2, la tête reste prenable.
export const LIEUX = [
  { nom: 'Le vieux village', heure: '23 h 15', regle: 'Volez bas, les cheminées n’attendent pas.', sel: '🏘️' },
  { nom: 'Le bout du monde', heure: '23 h 35', regle: 'Le vent se lève : quand il souffle, corrige ta route.', sel: '🌬️' },
  { nom: 'La grande ville', heure: '23 h 55', regle: 'Les fusées partent des toits. Quitte les ronds rouges.', sel: '🎆' },
];
// Le barème commun à LAIP (equilibre.js) : 4 points au premier, 0 au dernier, 2 en moyenne. Les ex æquo se partagent leurs places.
export const FOIS = [1, 1, 2];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;

export class Noel extends Salon {
  get reglages() { return (this.noel ||= { niveau: 'normal', tours: 3 }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3].includes(o.tours)) r.tours = o.tours; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.noel.max) throw new Error('Minuit moins cinq se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); } // son traîneau continue, conduit par l'ordinateur
  dossier(j) { return (j.profil.noel ||= { tournees: 0, gagnees: 0, record: 0 }); }
  // Les joueurs IA sont tous gris ailleurs : ici, chacun prend une couleur que personne ne porte.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.ordre = this.reglages.tours === 1 ? [Math.floor(Math.random() * 3)] : [0, 1, 2];
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { score: 0, livres: 0, vols: 0, chocs: 0, rates: 0, gagnees: 0 } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null;
    if (this.joueurs.length < 2 || this.manche >= this.ordre.length) return this.finir();
    this.lieu = this.ordre[this.manche++]; const force = NIVEAUX[this.reglages.niveau];
    this.monde = new Monde({ lieu: this.lieu, vol: VOLS[this.options.duree], joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.05, Math.min(1, force + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.3, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true }); this.parole = LIEUX[this.lieu].regle; this.coef = this.reglages.tours === 1 ? 1 : FOIS[this.manche - 1];
    this.allerA('annonce', this.manche === 1 ? 28 : 13, this.compterAvant);
  }
  compterAvant() { this.allerA('decompte', 3.6, this.jouer); }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = Date.now() + this.monde.duree * 1000 * TEMPO; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 2.6, this.compter); }
  }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret : la tournée est la même pour tous, et chacun la refait à partir de la graine.
  trame(ev = []) {
    const m = this.monde, c = (x) => Math.round(x * 100), E = m.ep, i = (id) => m.g.findIndex((g) => g.id === id), ids = [];
    for (const o of m.O) if (m.pris.has(o.i) && o.s > m.D - 16 && o.s < m.D + 30) ids.push(o.i);
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), D: c(m.D), V: c(m.v), s: m.seg, ev, p: ids,
      j: m.g.map((g) => [c(g.x), c(g.z), g.sac, Math.round(g.score * 10), g.objet ? OBJETS.indexOf(g.objet) + 1 : 0, (g.piment > 0 ? 1 : 0) | (g.aimant > 0 ? 2 : 0) | (g.vin > 0 ? 4 : 0) | (g.sonne > 0 ? 8 : 0) | (g.abri > 0 ? 16 : 0) | (g.elan > 0 ? 32 : 0) | (g.calme > 0 ? 64 : 0), Math.round(g.vx * 10), Math.round(g.recharge * 10)]),
      w: m.vent ? [m.vent.sens, c(m.vent.t)] : null, f: m.fusees.map((f) => [f.x, f.s, c(f.t)]), b: m.boules.map((b) => [b.n, i(b.par), i(b.sur), c(b.x), c(b.t)]),
      e: E ? { y: E.type, p: ['avant', 'jeu', 'apres'].indexOf(E.phase), t: c(E.t), g: E.gains && m.g.map((g) => E.gains[g.id]), j: m.g.map((g) => [Math.round(g.e.p1 * 10), c(E.type === 'pile' ? g.e.a : g.e.g), Math.round(g.e.n * 10), g.e.fige > (E.type === 'chat' ? E.t : 0) ? 1 : 0, E.type === 'sapin' ? g.e.fait : g.e.i, c(g.e.p)]) } : null };
  }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.finA = Date.now() + this.pause.reste; this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: Math.max(500, (this.monde.duree - this.monde.t) * 1000 * TEMPO) }; }
    } else if (['annonce', 'decompte', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // En vol : { x: -1 à 1 } dirige, { l: 1 } lâche un paquet, { o: 1 } se sert de l'objet, { a: 1 } pousse le rival le plus proche. En épreuve : voir Monde.geste.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.phase !== 'jeu' || this.pause || !this.monde) return; const m = this.monde, g = m.de(id), j = this.joueur(id); if (!g || !j) return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : une direction plus vieille que la dernière reçue ne compte plus.
    if (typeof v.x === 'number' || typeof v.p === 'number' || typeof v.b === 'number') { if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) return; j.cleGeste = this.cle; j.nGeste = v.n; }
    if (m.vole) { if (typeof v.x === 'number') m.diriger(g, v.x); if (v.l === 1) m.lacher(g); if (v.o === 1) m.utiliser(g); if (v.a === 1) m.pousser(g); } else m.geste(g, v);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, L = {}, ici = this.joueurs.filter((j) => m.de(j.id)), notes = Object.fromEntries(ici.map((j) => [j.id, note(m.de(j.id))])), places = classer(notes), n = ici.length, fois = this.coef, V = Object.values(notes), egaux = Math.min(...V) === Math.max(...V);
    this.verres = []; this.evenements = []; this.offre = null;
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'décolle à la prochaine tournée', points: 0, place: 99, neutre: true }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, pts = egaux ? 0 : Math.round(partage(p, ex, n) * 10) / 10 * fois, sc = note(g); j.pos = Math.round((j.pos + pts) * 10) / 10;
      const b = (j.bilan ||= { score: 0, livres: 0, vols: 0, chocs: 0, rates: 0, gagnees: 0 }); b.score += sc; for (const k of ['livres', 'vols', 'chocs', 'rates']) b[k] += g[k]; b.gagnees += p === 1 && !egaux;
      L[j.id] = { ok: p === 1 && !egaux, place: p, dernier: p > 1 && p + ex - 1 === n, points: pts, score: sc, texte: `${s1(sc, 'livraison')}, dont ${String(Math.round(g.epreuves * 10) / 10).replace('.', ',')} aux épreuves` };
      if (!j.bot) { const d = this.dossier(j); d.tournees++; d.gagnees += +(p === 1 && !egaux); d.record = Math.max(d.record, sc); apprendre(j.profil, 'adresse', 1 - (p - 1) / Math.max(1, n - 1)); apprendre(j.profil, 'audace', Math.min(1, g.vols / 4)); if (p === 1 && !egaux) j.serie = 0; }
    }
    // Une seule pénalité par tournée : le dernier du classement, s'il est seul à cette place.
    const der = ici.filter((j) => places[j.id] === n); if (der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], 'le traîneau le plus lent de la nuit');
    const rois = ici.filter((j) => places[j.id] === 1), r = !egaux && rois.length === 1 ? rois[0] : null;
    if (r && !r.bot && r.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: r.id };
    const max = (k) => [...ici].sort((a, b) => m.de(b.id)[k] - m.de(a.id)[k])[0], vo = max('vols'), ch = max('chocs'), ra = max('rates');
    this.resultat = { lieu: this.lieu, fois, titre: egaux ? 'Match nul sous la neige' : r ? `${r.nom} rafle la tournée` : `${rois.map((j) => j.nom).join(' et ')} à égalité`,
      sousTitre: m.de(vo.id).vols >= 3 ? `${vo.nom} a volé ${s1(m.de(vo.id).vols, 'paquet')} aux copains. Joyeux Noël quand même.` : m.de(ch.id).chocs >= 4 ? `${ch.nom} a embrassé ${s1(m.de(ch.id).chocs, 'obstacle')}. Le renne demande une mutation.` : m.de(ra.id).rates >= 4 ? `${ra.nom} a semé ${s1(m.de(ra.id).rates, 'paquet')} dans la neige.` : 'Le Père Noël n’a rien vu. Il ronfle.', lignes: L };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 18, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const b = j.bilan || {}; if (b.vols >= 6) return `a volé ${s1(b.vols, 'paquet')} en pleine nuit de Noël`; if (b.chocs >= 10) return `connaît ${b.chocs} clochers personnellement`;
    if (b.livres >= 25) return `a livré ${s1(b.livres, 'paquet')}, sans une pause`; if (b.rates >= 8) return `a offert ${s1(b.rates, 'paquet')} à la neige`; return `a livré ${s1(b.livres || 0, 'paquet')} avant minuit`;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // À égalité de points, le nombre de livraisons de toute la partie départage.
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos * 1e5 + Math.round((j.bilan ? j.bilan.score : 0) * 10)])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'sauvent' : 'sauve'} Noël`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'decompte', 'jeu', 'arret', 'bilan'].includes(this.phase);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.noel.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, noel: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.ordre && this.phase !== 'attente' ? this.ordre.length : r.tours, parole: this.parole, humeur: this.phase === 'annonce' ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? 'defi' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, record: (j.profil.noel || {}).record || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      micro: !!scene && this.lieu === 1, // le nez du renne : le téléphone garde son micro ouvert (Essai.suivre)
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: scene ? { lieu: this.lieu, ...LIEUX[this.lieu], fois: this.coef, duree: m.duree, graine: m.graine, long: m.long, lutins: m.g.map((g) => g.id), trame: this.trame() } : null, dernier: this.lieu ?? 0,
    };
  }
  lecture() {
    const l = LIEUX[this.lieu];
    if (this.phase === 'annonce') return this.manche === 1 ? JEUX.noel.regle : `${l.heure.replace(' h ', ' heures ')}. ${l.nom}. ${l.regle}${this.coef > 1 ? ' Cette tournée compte double.' : ''}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.noel = {
  section: 'action', nom: 'Minuit moins cinq', icone: '🎅', accroche: 'Le Père Noël ronfle et rien n’est livré. Volez ses traîneaux, visez les cheminées, chipez les paquets des autres. On penche, on secoue, on souffle, et surtout on ne réveille pas le chat.', duree: 'De 2 à 8, 7 à 9 min', min: 2, max: 8, musique: 'noel', familles: [], epreuve: { tours: 1 }, classe: Noel.prototype,
  regle: 'Le Père Noël ronfle, et rien n’est livré. À vous de jouer, les lutins ! Penche ton téléphone, ou glisse le doigt, pour diriger ton traîneau. Attrape les paquets, puis lâche-les au-dessus des cheminées qui brillent. Rouge, ça brûle. Pousse un rival plus chargé que toi, et tu lui voles un paquet. En route, des épreuves : secouer, taper, souffler. Le plus de livraisons gagne.',
};
