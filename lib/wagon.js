// Le Dernier Wagon : des ratons laveurs cambriolent un train de nuit qui perd ses wagons un par un.
// Ici : les nuits, les points, les pénalités et ce que voient les écrans. La course et les coups sont dans wagon-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { COFFRE, COUP, COUPE, COURSE, ESSAI, Monde, note, OBJETS } from './wagon-monde.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 0.75, normal: 1, long: 1.25 }, NIVEAUX = { doux: 0.15, normal: 0.4, feroce: 0.85 }, DANGERS = ['tunnel', 'frein', 'vague'];
const s1 = (n, mot) => `${String(n).replace('.', ',')} ${mot}${n >= 2 ? 's' : ''}`;
// Trois lignes, un danger de plus à chaque fois. La dernière compte double, pour tout le monde : 4 points en moyenne au lieu de 2, la tête reste prenable.
export const LIEUX = [
  { nom: 'Le col des Aurores', heure: '22 h 10', regle: 'Tunnel en vue ? Plaque-toi sur le toit, ou descends.', sel: '🏔️' },
  { nom: 'Le canyon des Braises', heure: '23 h 20', regle: 'Quand les freins hurlent, baisse-toi. Sinon, tu t’envoles.', sel: '🌋' },
  { nom: 'La mer de Minuit', heure: '0 h 00', regle: 'Les vagues balaient les toits. Saute par-dessus.', sel: '🌊' },
];
// Le barème commun à LAIP (equilibre.js) : 4 points au premier, 0 au dernier, 2 en moyenne. Les ex æquo se partagent leurs places.
export const FOIS = [1, 1, 2];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;

export class Wagon extends Salon {
  get reglages() { return (this.express ||= { niveau: 'normal', tours: 3 }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3].includes(o.tours)) r.tours = o.tours; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.wagon.max) throw new Error('Le Dernier Wagon se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); } // son raton continue, conduit par l'ordinateur
  dossier(j) { return (j.profil.wagon ||= { nuits: 0, gagnees: 0, record: 0 }); }
  // Les joueurs IA sont tous gris ailleurs : ici, chacun prend une couleur que personne ne porte.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.ordre = this.reglages.tours === 1 ? [Math.floor(Math.random() * 3)] : [0, 1, 2];
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { score: 0, vols: 0, chutes: 0, coffres: 0, emportes: 0, gagnees: 0 } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null; this.essai = false;
    if (this.joueurs.length < 2 || this.manche >= this.ordre.length) return this.finir();
    this.lieu = this.ordre[this.manche++]; this.embarquer(); this.parole = LIEUX[this.lieu].regle; this.coef = this.reglages.tours === 1 ? 1 : FOIS[this.manche - 1];
    // Quelqu'un n'a jamais hissé une pièce ? La première nuit commence par une répétition.
    this.repetition = this.manche === 1 && this.humains().some((j) => j.connecte && !this.dossier(j).appris);
    this.allerA('annonce', this.manche === 1 ? 28 : 13, this.repetition ? this.repeter : this.compterAvant);
  }
  embarquer(essai = false, graine) {
    const force = NIVEAUX[this.reglages.niveau]; this.essai = essai;
    this.monde = new Monde({ lieu: this.lieu, graine, essai, echelle: DUREES[this.options.duree], joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.05, Math.min(1, force + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.3, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true });
  }
  repeter() { this.appris = 0; this.embarquer(true, this.monde.graine); this.jouer(); }
  // Fini dès que chaque humain a hissé une pièce, ou s'ils veulent tous passer. Qui a réussi n'y revient plus.
  finirEssai() {
    clearInterval(this.boucle); this.repetition = false; for (const j of this.humains()) { const g = this.monde.de(j.id); if (g && g.banque > 0) this.dossier(j).appris = true; } this.sauver(); this.allerA('arret', 3, this.compterAvant);
  }
  compterAvant() { if (this.essai) this.embarquer(false, this.monde.graine); this.allerA('decompte', 3.6, this.jouer); }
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
    if (this.essai) { const l = this.humains().filter((j) => j.connecte && m.de(j.id)); if (l.every((j) => m.de(j.id).banque > 0) && !this.appris) this.appris = m.t; if (m.fini || (this.appris && m.t > this.appris + ESSAI.reste)) this.finirEssai(); return; }
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 2.6, this.compter); }
  }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret : le train est le même pour tous, et chacun le refait à partir de la graine.
  trame(ev = []) {
    const m = this.monde, d = (x) => Math.round(x * 10), c = (x) => Math.round(x * 100), i = (id) => m.g.findIndex((g) => g.id === id), B = m.ballon, h = m.nuit.dirigeables[m.iBallon], r = m.danger, f = m.flic;
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), ev, q: m.queue, c: m.coupes.length ? d(Math.max(0, m.coupes[0] - m.t)) : -1, l: +m.levierPret(),
      // Chaque joueur : x, hauteur, étage, vitesse, sac, coffre, états, objet, attente du coup, souffle, levier, échelle.
      j: m.g.map((g) => [c(g.x), c(g.haut), g.e, d(g.vx + g.kx), g.sac, g.banque, (g.dir > 0 ? 1 : 0) | (g.bas ? 2 : 0) | (g.sonne > 0 ? 4 : 0) | (g.abri > 0 && !(g.sonne > 0) ? 8 : 0) | (g.hors > 0 ? 16 : 0) | (g.cru ? 32 : 0) | (g.aimant > 0 ? 64 : 0) | (g.moustache > 0 ? 128 : 0) | (g.cafe > 0 ? 256 : 0) | (g.elan > 0 ? 512 : 0) | (g.verse > 0 ? 1024 : 0), g.objet ? OBJETS.indexOf(g.objet) + 1 : 0, d(g.recharge), d(g.souffle), c(g.levier / COUPE.levier), c(g.grimpe / COURSE.echelle)]),
      b: m.butin.flatMap((b) => [b.i, d(b.x), b.e, b.q]), d: B ? [B.k, d(B.x), +B.la, d(Math.max(0, (B.la ? h[1] : h[0]) - m.t))] : null, r: r ? [DANGERS.indexOf(r.q), c(r.t), d(r.x)] : null,
      f: f.la ? [c(f.x), f.dir, f.sonne > 0 ? 2 : f.cible ? 1 : 0, f.cible ? i(f.cible) : -1] : null, o: m.bouchons.map((b) => [b.i, d(b.x), b.e, b.dir, c(b.haut)]), x: m.meches.map((b) => [b.i, d(b.x), b.e, c(b.t), d(b.de)]), k: m.coffres.map((q) => [q.pv, d(q.ferme)]) };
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
    const essai = this.essai && this.phase === 'jeu'; if ((!essai && !['annonce', 'bilan'].includes(this.phase)) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { if (essai) return this.finirEssai(); clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { x, y : -1 à 1, n } dirige, { b: 1 } bouscule, { o: 1 } se sert de l'objet, { k: n } force le coffre (secousses ou tapes), { h: 0 ou 1 } tient le levier.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.phase !== 'jeu' || this.pause || !this.monde) return; const m = this.monde, g = m.de(id), j = this.joueur(id); if (!g || !j) return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : une direction plus vieille que la dernière reçue ne compte plus.
    if (typeof v.x === 'number' || typeof v.y === 'number' || v.h === 0 || v.h === 1) { if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) return; j.cleGeste = this.cle; j.nGeste = v.n; m.diriger(g, v.x, v.y); if (v.h !== undefined) m.tenir(g, v.h === 1); }
    if (v.b === 1) m.frapper(g); if (v.o === 1) m.utiliser(g); if (typeof v.k === 'number') m.taper(g, v.k);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, L = {}, ici = this.joueurs.filter((j) => m.de(j.id)), notes = Object.fromEntries(ici.map((j) => [j.id, note(m.de(j.id))])), places = classer(notes), n = ici.length, fois = this.coef, V = Object.values(notes), egaux = Math.min(...V) === Math.max(...V);
    this.verres = []; this.evenements = []; this.offre = null;
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'monte à bord au prochain départ', points: 0, place: 99, neutre: true }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, pts = egaux ? 0 : Math.round(partage(p, ex, n) * 10) / 10 * fois, sc = note(g); j.pos = Math.round((j.pos + pts) * 10) / 10;
      const b = (j.bilan ||= { score: 0, vols: 0, chutes: 0, coffres: 0, emportes: 0, gagnees: 0 }); b.score += sc; for (const k of ['vols', 'chutes', 'coffres', 'emportes']) b[k] += g[k]; b.gagnees += p === 1 && !egaux;
      L[j.id] = { ok: p === 1 && !egaux, place: p, dernier: p > 1 && p + ex - 1 === n, points: pts, score: sc, texte: `${s1(sc, 'pièce')} hissée${sc >= 2 ? 's' : ''}${g.vols ? `, ${g.vols} arrachée${g.vols > 1 ? 's' : ''} aux autres` : ''}` };
      if (!j.bot) { const d = this.dossier(j); d.nuits++; d.gagnees += +(p === 1 && !egaux); d.record = Math.max(d.record, sc); apprendre(j.profil, 'adresse', 1 - (p - 1) / Math.max(1, n - 1)); apprendre(j.profil, 'audace', Math.min(1, g.vols / 4)); if (p === 1 && !egaux) j.serie = 0; }
    }
    // Une seule pénalité par nuit : le dernier du classement, s'il est seul à cette place.
    const der = ici.filter((j) => places[j.id] === n); if (der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], 'le raton le plus fauché de la nuit');
    const rois = ici.filter((j) => places[j.id] === 1), r = !egaux && rois.length === 1 ? rois[0] : null;
    if (r && !r.bot && r.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: r.id };
    const max = (k) => [...ici].sort((a, b) => m.de(b.id)[k] - m.de(a.id)[k])[0], em = max('emportes'), vo = max('vols'), ch = max('chutes'), co = max('coffres'), v = (j, k) => m.de(j.id)[k];
    this.resultat = { lieu: this.lieu, fois, titre: egaux ? 'Tout le monde repart les poches vides' : r ? `${r.nom} dévalise le train` : `${rois.map((j) => j.nom).join(' et ')} se partagent le train`,
      sousTitre: v(em, 'emportes') >= 1 ? `${em.nom} a décroché un wagon avec ${v(em, 'emportes') > 1 ? v(em, 'emportes') + ' passagers' : 'quelqu’un'} dedans. Bon voyage.` : v(vo, 'vols') >= 30 ? `${vo.nom} a fait tomber ${s1(v(vo, 'vols'), 'pièce')} des poches des autres.` : v(ch, 'chutes') >= 9 ? `${ch.nom} a mordu le plancher ${v(ch, 'chutes')} fois.` : v(co, 'coffres') >= 2 ? `${co.nom} a ouvert ${v(co, 'coffres')} coffres à la seule force du poignet.` : 'L’inspecteur fait son rapport : « Rien vu. »', lignes: L };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 18, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const b = j.bilan || {}; if (b.emportes >= 2) return `a décroché ${b.emportes} rivaux en pleine nuit`; if (b.coffres >= 5) return `a ouvert ${b.coffres} coffres`; if (b.vols >= 40) return `a vidé les poches des autres, ${b.vols} pièces`;
    if (b.chutes >= 22) return `a embrassé le plancher ${b.chutes} fois`; return `a hissé ${s1(b.score || 0, 'pièce')} au dirigeable`;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = []; this.essai = this.repetition = false;
    // À égalité de points, le butin de toute la partie départage.
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos * 1e5 + Math.round((j.bilan ? j.bilan.score : 0))])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'partent' : 'part'} avec le magot`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'decompte', 'jeu', 'arret', 'bilan'].includes(this.phase);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.wagon.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, wagon: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.ordre && this.phase !== 'attente' ? this.ordre.length : r.tours, parole: this.parole, humeur: this.phase === 'annonce' ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? 'defi' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, record: (j.profil.wagon || {}).record || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: scene ? { lieu: this.lieu, ...LIEUX[this.lieu], fois: this.coef, duree: m.duree, graine: m.graine, echelle: m.echelle, ratons: m.g.map((g) => g.id), essai: this.essai, repetition: !!this.repetition, trame: this.trame() } : null, dernier: this.lieu ?? 0,
    };
  }
  lecture() {
    const l = LIEUX[this.lieu];
    if (this.essai) return this.phase === 'jeu' ? 'Répétition, rien ne compte. Rafle trois pièces, monte sur le toit, et reste sous la lumière du dirigeable.' : 'Répétition terminée. Maintenant, ça compte !';
    if (this.phase === 'annonce') return this.manche === 1 ? JEUX.wagon.regle : `${l.heure.replace(' h ', ' heures ')}. ${l.nom}. ${l.regle}${this.coef > 1 ? ' Cette nuit compte double.' : ''}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

// Ce que la manette et les règles affichent, tiré des mêmes nombres que le moteur.
export const REGLES = { coups: COFFRE.coups, attente: COUP.attente, souffle: COURSE.souffle };

JEUX.wagon = {
  section: 'action', nom: 'Le Dernier Wagon', icone: '🦝', accroche: 'Des ratons laveurs dévalisent un train de nuit. Rafle l’or, monte sur le toit, hisse-le dans le dirigeable : le plus riche gagne. En route, on se bouscule, et on décroche le dernier wagon avec les copains dedans.', duree: 'De 2 à 8, 7 à 9 min', min: 2, max: 8, musique: 'express', familles: [], epreuve: { tours: 1 }, classe: Wagon.prototype,
  regle: 'Le but : hisser le plus d’or possible dans le dirigeable. Un, rafle ce qui brille dans les wagons. Deux, monte sur le toit. Trois, reste sous la lumière du dirigeable : ton sac se vide, et cet or est à toi pour de bon. Bouscule les autres, ils lâcheront la moitié de leur sac. Et ne traîne pas dans le dernier wagon : il se décroche.',
};
