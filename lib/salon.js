// Un salon = une partie, de la salle d'attente au podium. Machine à états pilotée par le serveur :
// attente → (tour → de → intro → (depart → defi → manche)* → defi → resultat → retour → mutation + regle, ou evenement)* → fin
// `depart` est le 3, 2, 1 des mini-jeux où tout le monde part ensemble (`synchro` dans defis.js) ; `retour` montre les pions qui avancent.
import { gout } from './reactions.js';
import { GESTES } from './gestes.js';
import { ATTENDS, DEFIS, hasard, melanger, palier } from './defis.js';
import { apprendre, apprendreFamille, chance, cote, lecon, portrait, profilVierge } from './memoire.js';
import { decider, deciderQui } from './paris.js';
import { FAMILLES, FOLIES, folie, gouter, grandir, observer, parole, regleAuHasard, tirer, validerRegle, vueBete } from './bete.js';
import { MINI_GAGES } from './contenu.js';
import { ATTAQUE, COUP_DE_POUCE, cases, DES, FREQUENCES, GAINS, MALUS, partage, PIPE } from './equilibre.js';
import { reglerSon, sonDuJeu } from './musique.js';

export const JEUX = {
  // Un seul jeu et trois modes : même plateau, même Bête, seuls les mini-jeux changent. Les identifiants restent ceux de l'historique.
  bete: { nom: 'La Bête', section: 'plateau', mode: { de: 'bete', nom: 'Complet', icone: '👹', texte: 'Tous les mini-jeux, mélangés.' }, accroche: 'Un plateau vivant, des dés, des cartes, plus de vingt mini-jeux, et une créature qui apprend à vous connaître. Trois modes : Complet, Blitz ou Masques.', familles: FAMILLES, duree: '10 à 35 min selon la longueur' },
  blitz: { nom: 'La Bête · Blitz', section: 'plateau', mode: { de: 'bete', nom: 'Blitz', icone: '⚡', texte: 'Que des défis nerveux : réflexe, adresse, capteurs, bombe.' }, accroche: 'Que des défis nerveux : réflexe, équilibre, bombe, coffre-fort, micro, caméra et combats contre la Bête.', familles: ['reflexe', 'secoue', 'seisme', 'clic', 'martele', 'equilibre', 'chrono', 'memoire', 'intrus', 'voix', 'couleur', 'boussole', 'coffre', 'boss', 'bombe', 'destin', 'cible', 'yeux', 'sommeil', 'ordres'], duree: '10 à 30 min selon la longueur' },
  masques: { nom: 'La Bête · Masques', section: 'plateau', mode: { de: 'bete', nom: 'Masques', icone: '🎭', texte: 'Bluff, imposteur, dessins, votes et culture.' }, accroche: 'Bluff, imposteur, dessins, votes et culture. On découvre qui ment bien.', familles: ['bluff', 'imposteur', 'dessin', 'dilemme', 'vote', 'jamais', 'prefere', 'lecture', 'culture', 'estimation', 'destin'], duree: '10 à 30 min selon la longueur' },
};
// Chaque carte vaut 2 à 3 cases bien jouée : un recul évité, un gain doublé, 6 au lieu d'un dé moyen, 2 cases volées ou infligées.
export const CARTES = {
  bouclier: { nom: 'Carapace', icone: '🛡️', texte: 'Annule ton prochain recul.' },
  double: { nom: 'Double ration', icone: '✌️', texte: 'Double ton prochain gain de défi.' },
  pipe: { nom: 'Dé pipé', icone: '🎲', texte: 'Ton prochain dé avance de 6 cases, à coup sûr.' },
  vol: { nom: 'Griffe', icone: '🪝', texte: 'Vole 2 cases à un joueur.', cible: true },
  brouillard: { nom: 'Brouillard', icone: '🌫️', texte: 'Trouble l’écran d’un joueur au prochain défi.', cible: true },
  morsure: { nom: 'Morsure', icone: '🦷', texte: 'Un joueur recule de 2 cases et prend une pénalité.', cible: true },
};
const PONTE = 9; // étendue des œufs derrière le meneur, en cases
const CASES = { court: 24, normal: 40, long: 60 };
const RYTHMES = { pose: 1.8, normal: 1.3, vif: 1 };
export const VOIX_DEFAUT = { timbre: 1, debit: 1 }; // timbre : numéro de la voix ; debit : 1 = naturel
export const EQUIPES = ['Corail', 'Menthe'];
// Ce que la Bête fait au plateau entre deux tours.
const CAPRICES = {
  seisme: { nom: 'Séisme', icone: '🌋', texte: 'La Bête s’ébroue. Les cases changent, tout le monde glisse, et les premiers dérapent plus souvent vers l’arrière.' },
  faim: { nom: 'Petite faim', icone: '👅', texte: 'La Bête déroule sa langue et ramène {nom} de trois cases.' },
  cadeau: { nom: 'Tendresse', icone: '🎁', texte: 'La Bête a pitié de {nom} : une carte et deux cases.' },
  tempete: { nom: 'Tourbillon', icone: '🌪️', texte: 'La Bête souffle. {nom} et {autre} échangent leurs places.' },
  oeufs: { nom: 'La ponte', icone: '🥚', texte: 'La Bête a pondu sur le plateau. Le premier qui passe sur un œuf gagne une carte ou un bouclier.' },
  tournee: { nom: 'La tournée', icone: '🍻', texte: 'La Bête lève son verre. Personne n’y échappe : tout le monde trinque.' },
};
// Face à la Bête on joue seul : des mini-jeux qu'on peut réussir ou rater sans adversaire.
const PIEGES = ['reflexe', 'secoue', 'seisme', 'clic', 'martele', 'equilibre', 'chrono', 'memoire', 'intrus', 'voix', 'boussole', 'coffre', 'culture', 'cible', 'yeux', 'sommeil', 'ordres', 'ile', 'peche', 'biere', 'ballon', 'gobelets', 'tir', 'crepe', 'liane', 'moutons', 'peinture', 'photo', 'bal', 'gateau', 'poules', 'degaine'];
const REGLES_MAX = 4, TEMPO = +process.env.PARTY_TEMPO || 1;
// Pour mettre au point un défi : PARTY_DEFIS=gage,bluff impose l'ordre des défis, d'une partie à la suivante, PARTY_FORMATS=duel,solo celui des formats.
const FORCER = process.env.PARTY_DEFIS ? process.env.PARTY_DEFIS.split(',').filter((f) => f in DEFIS) : null;
let aForcer = [];
function prochainForce(possibles) { // le premier de la liste qui peut se jouer ici ; les autres attendent leur tour, et la liste recommence une fois épuisée
  let i = aForcer.findIndex((f) => possibles.includes(f)); if (i < 0) { aForcer = [...FORCER]; i = Math.max(0, aForcer.findIndex((f) => possibles.includes(f))); }
  return aForcer.splice(i, 1)[0];
}
const FORMATS = process.env.PARTY_FORMATS ? process.env.PARTY_FORMATS.split(',') : null;
const DEPART = 3; // secondes
// Un mini-jeu `chrono` se joue jusqu'à la dernière seconde affichée. Le PC attend ensuite un peu : un téléphone peut avoir du retard.
const MARGE = 1.5; // secondes
const pluriel = (n, mot) => (n > 1 ? `${n} ${mot}s` : `une ${mot}`);
export const rang = (n) => (n === 1 ? '1er' : n + 'e');
// Places à partir de notes : deux notes égales partagent la même place.
export function classer(notes) {
  const v = Object.values(notes), places = {};
  for (const id in notes) places[id] = 1 + v.filter((x) => x > notes[id] + 1e-9).length;
  return places;
}
const BOTS = [
  ['Gaston', '🦔', { audace: 0.15, loyaute: 0.9, sincerite: 0.85 }], ['Vipère', '🐍', { loyaute: 0.08, sincerite: 0.1, mystere: 0.8 }],
  ['Turbo', '🐇', { vitesse: 0.95, audace: 0.9, culture: 0.25 }], ['Professeure Hibou', '🦉', { culture: 0.95, vitesse: 0.2, memoire: 0.9 }],
  ['Chaos', '🌀', { audace: 0.98, mystere: 0.98, adresse: 0.6 }],
];

export class Salon {
  constructor(id, plateforme, hote) {
    Object.assign(this, { id, pf: plateforme, hote: hote.id, jeu: 'bete', joueurs: [], phase: 'attente', numero: 0, manche: 0, regles: [], evenements: [], iaReserve: {}, parole: 'Qui ose entrer ?', arrivees: 0, oeufs: [], evt: null, verres: [], offre: null, attaques: [], faits: [], themesPoses: [] });
    // La voix et sa vitesse sont celles de la dernière partie : on ne les choisit qu'une fois.
    this.options = { duree: 'normal', ambiance: 0, alcool: false, corse: false, relief: true, rythme: 'normal', musique: true, voix: true, ecran: plateforme.db.reglage('ecran') === 'immersif' ? 'immersif' : 'social', cris: [0, 1, 2].includes(plateforme.db.reglage('cris')) ? plateforme.db.reglage('cris') : 1, ...sonDuJeu(plateforme.db, 'bete'), ...VOIX_DEFAUT, ...(plateforme.db.reglage('voix') || {}) };
    this.creeA = this.depuis = Date.now(); this.reglagesDesJeux = {}; this.communs = null; this.communs = new Set(Object.keys(this));
    this.entrer(hote);
  }

  // ---------- joueurs ----------
  joueur(id) { return this.joueurs.find((j) => j.id === id); }
  nom(id) { const j = this.joueur(id); return j ? j.nom : '?'; }
  humains() { return this.joueurs.filter((j) => !j.bot); }
  ajouter(j) {
    const pos = this.phase === 'attente' ? 0 : Math.min(...this.joueurs.map((x) => x.pos));
    this.joueurs.push({ pos, cartes: [], bouclier: false, double: false, pipe: false, brouillard: false, gorgees: 0, serie: 0, connecte: true, bot: false, limite: 0,
      stats: { sage: 0, normal: 0, fou: 0, joues: 0, reussis: 0, premiers: 0, lus: 0, trahisons: 0 }, avant: structuredClone(j.profil), ...j });
  }
  entrer(c) {
    if (this.joueur(c.id)) { this.joueur(c.id).connecte = true; return; }
    if (this.joueurs.length >= 12) throw new Error('La partie est pleine (12 joueurs).');
    if (this.options.ambiance === 2 && !c.majeur) throw new Error('Cette partie est réservée aux majeurs.');
    if (this.phase === 'fin') throw new Error('Cette partie est terminée.');
    this.ajouter({ id: c.id, nom: c.pseudo, emoji: c.emoji, couleur: c.couleur, profil: c.memoire, majeur: c.majeur, boit: c.boit, limite: c.majeur ? c.limite : Math.min(1, c.limite) });
  }
  ajouterBot(fantome) {
    if (this.joueurs.length >= 12) throw new Error('La partie est pleine (12 joueurs).');
    if (this.phase !== 'attente') throw new Error('Les joueurs IA s’ajoutent avant le départ.');
    const id = 'b' + (this.numero++) + Math.random().toString(36).slice(2, 5);
    if (fantome) {
      if (this.joueurs.some((j) => j.id === fantome.id || j.fantomeDe === fantome.id)) throw new Error('Ce joueur est déjà là.');
      return this.ajouter({ id, bot: true, fantomeDe: fantome.id, nom: 'Double de ' + fantome.pseudo, emoji: fantome.emoji, couleur: fantome.couleur, profil: structuredClone(fantome.memoire) });
    }
    const libres = BOTS.filter(([n]) => !this.joueurs.some((j) => j.nom === n));
    if (!libres.length) throw new Error('Toutes les créatures sont déjà là.');
    const [nom, emoji, t] = hasard(libres), profil = profilVierge();
    for (const k in t) profil.traits[k] = { v: t[k], n: 8 };
    this.ajouter({ id, bot: true, nom, emoji, couleur: '#8fa39b', profil });
  }
  sortir(id) {
    const j = this.joueur(id); if (!j) return;
    // Le tour suivant se compte à partir de la place du joueur actif : sans ce calage, un départ ferait sauter le tour de quelqu'un.
    const place = this.joueurs.indexOf(j); if (place <= this.ordre) this.ordre--;
    this.joueurs = this.joueurs.filter((x) => x !== j);
    const h = this.humains();
    if (!h.length) return this.fermer();
    if (this.hote === id) this.hote = (h.find((x) => x.connecte) || h[0]).id;
    if (!['attente', 'fin'].includes(this.phase)) {
      if (this.joueurs.length < 2) return this.finir();
      // Un défi qui reposait sur ce joueur, ou son propre tour : on passe à la suite.
      const f = this.defi, d = f && f.d.public;
      if (this.actif === id && ['tour', 'de'].includes(this.phase)) return this.prochainTour();
      if (['intro', 'depart', 'defi', 'manche'].includes(this.phase) && f.participants.includes(id)) {
        if (d.menteur === id || d.victime === id || ['solo', 'duel'].includes(f.format) || (f.d.secret && f.d.secret.imp === id)) return this.prochainTour();
        this.passerBombe(id);
      }
      if (this.phase === 'defi') this.peutEtreFini();
    }
    this.change();
  }
  presence(id, oui) {
    const j = this.joueur(id); if (!j || j.connecte === oui) return;
    j.connecte = oui;
    if (!oui && this.phase === 'defi') this.passerBombe(id);
    if (this.phase === 'defi') this.peutEtreFini();
    this.change();
  }

  passerBombe(id) {
    const p = this.defi && this.defi.d.public; if (!p || p.porteur !== id) return;
    const reste = this.joueursDuDefi().filter((j) => j.id !== id && (j.bot || j.connecte)); if (reste.length) p.porteur = hasard(reste).id;
  }

  // ---------- mécanique ----------
  // Le temps de lire un texte à l'écran, selon le rythme choisi par l'hôte.
  lire(texte, mini = 5) { return Math.max(mini, 3 + texte.length / 15) * RYTHMES[this.options.rythme]; }
  change() { this.pf.diffuser(); }
  minuter(secondes, suite) {
    clearTimeout(this.minuteur);
    this.suite = suite; this.finA = Date.now() + secondes * 1000 * TEMPO; if (this.pause) { this.pause = null; this.oublierReprise(); this.relancerHorloges(); }
    this.minuteur = setTimeout(() => this.proteger(suite), secondes * 1000 * TEMPO);
  }
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (this.phase !== 'fin' && this.phase !== 'attente') this.minuter(3, this.prochainTour); } }
  allerA(phase, secondes, suite) {
    this.phase = phase; this.depuis = Date.now(); this.cle = ++this.numero; this.prets = new Set(); if (secondes) this.minuter(secondes, suite); this.change();
    if (this.pauseVoulue) setTimeout(() => { const id = this.pauseVoulue; this.pauseVoulue = null; if (id && !this.pause) this.demanderPause(id, true); }, 30);
  }

  // ---------- pause ----------
  // N'importe quel joueur met en pause ou reprend, dans tous les jeux. Chaque jeu fige son moteur dans basculerPause ;
  // le décompte de reprise, le nom affiché et la pause demandée au mauvais moment (« dès que possible ») sont gérés ici.
  demanderPause(id, voulu) {
    if (['attente', 'fin'].includes(this.phase) || !this.joueur(id)) return;
    const oui = typeof voulu === 'boolean' ? voulu : !this.pause || !!this.repriseA;
    if (oui) {
      if (this.repriseA) { this.oublierReprise(); return this.change(); }
      if (this.pause && !this.pause.auto) return;
      if (this.pause) { this.pause = { ...this.pause, auto: false }; } else this.basculerPause();
      if (this.pause) { this.pausePar = id; this.figerHorloges(); } else { this.pauseVoulue = id; this.pf.evenement(this, { type: 'annonce', texte: 'Pause demandée, dans un instant.' }); }
      return this.change();
    }
    this.pauseVoulue = null; if (!this.pause || this.repriseA) return;
    if (!this.vif()) return this.finirPause();
    const ms = 2700 * TEMPO; this.repriseA = Date.now() + ms; clearTimeout(this.reprise);
    this.reprise = setTimeout(() => { this.repriseA = null; if (this.pause) this.proteger(this.finirPause); }, ms); this.change();
  }
  finirPause() { this.basculerPause(); this.pausePar = null; if (!this.pause) this.relancerHorloges(); }
  oublierReprise() { clearTimeout(this.reprise); this.repriseA = null; }
  // Une phase où l'on joue avec ses mains : la reprise y est annoncée par un 3, 2, 1.
  vif() { return ['defi', 'jeu', 'cree'].includes(this.phase); }
  etatPause() { return this.pause ? { pausePar: this.pausePar && this.joueur(this.pausePar) ? this.nom(this.pausePar) : null, reprise: this.repriseA ? Math.max(1, this.repriseA - Date.now()) : null } : {}; }
  // Comme setTimeout, mais s'arrête pendant la pause. À utiliser pour tout ce qui se passe pendant un défi.
  plusTard(ms, f) {
    const o = { reste: ms, f }; (this.horloges ||= new Set()).add(o);
    o.lancer = () => { if (o.m) return; o.t = Date.now(); o.m = setTimeout(() => { this.horloges.delete(o); f(); }, o.reste); }; if (!this.pause) o.lancer(); return o;
  }
  figerHorloges() { for (const o of this.horloges || []) if (o.m) { clearTimeout(o.m); o.m = null; o.reste = Math.max(0, o.reste - (Date.now() - o.t)); } }
  relancerHorloges() { for (const o of this.horloges || []) o.lancer(); }
  basculerPause() {
    if (this.pause) {
      const { reste, suite, a } = this.pause, duree = Date.now() - a, d = this.defi && this.defi.d;
      this.minuter(reste / 1000 / TEMPO, suite);
      if (this.phase === 'defi') { this.debutDefi += duree; if (d && d.gele) d.gele += duree; if (suite === this.juger) this.peutEtreFini(); }
    } else if (['tour', 'de', 'intro', 'depart', 'defi', 'manche', 'resultat', 'retour', 'evenement', 'mutation', 'regle'].includes(this.phase)) {
      clearTimeout(this.minuteur); this.pause = { reste: Math.max(200, this.finA - Date.now()), suite: this.suite, a: Date.now() };
    }
    this.change();
  }
  // Un cri, une vibration ou une apparition sur les écrans de la partie. Modes d'emploi et noms : docs/DEVELOPPEMENT.md, « Effets et pause ».
  // effet({ cri: 'rugissement', vibre: 'peur', surgit: 'bete', texte: 'Raté', pour: [id] }) ; sans « pour », c'est pour tout le monde.
  effet(o) { this.pf.evenement(this, { type: 'effet', ...o }); }
  pret(id) {
    if (!['intro', 'manche', 'resultat', 'retour', 'evenement', 'regle'].includes(this.phase) || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  fermer() { clearTimeout(this.minuteur); this.oublierReprise(); for (const o of this.horloges || []) clearTimeout(o.m); this.pf.fermerSalon(this); }

  // Pioche en évitant ce qui a été vu récemment, toutes soirées confondues.
  inedit(liste, poids, cle) {
    const vus = this.pf.bete.vus;
    let neufs = liste.filter((x) => !vus.includes(cle(x)));
    if (!neufs.length) { const c = liste.map(cle); this.pf.bete.vus = vus.filter((v) => !c.includes(v)); neufs = liste; }
    const i = +tirer(Object.fromEntries(neufs.map((x, k) => [k, Math.pow(3, poids(x))])));
    this.pf.bete.vus.push(cle(neufs[i]));
    if (this.pf.bete.vus.length > 400) this.pf.bete.vus.shift();
    return neufs[i];
  }
  reserve(genre, filtre = () => true) {
    const r = this.iaReserve[genre] || [], i = r.findIndex(filtre);
    return i < 0 ? null : { ...r.splice(i, 1)[0], ia: true };
  }

  // Un mini-jeu se joue-t-il à cette table ? Assez de monde, et des capteurs activés partout s'il faut bouger le téléphone.
  permet(f) {
    const D = DEFIS[f], la = this.humains().filter((j) => j.connecte);
    return this.joueurs.length >= (D.min || 2) && la.length >= (D.humains || 0) && (!D.mouvement || la.every((j) => j.mouvement));
  }
  mouvement(id, v) { const j = this.joueur(id); if (j && !!j.mouvement !== (v === true)) { j.mouvement = v === true; this.change(); } }
  familles() {
    return JEUX[this.jeu].familles.filter((f) => this.permet(f));
  }
  peindre(depuis) {
    const g = this.pf.bete.gouts, poids = {};
    for (const f of this.familles()) poids[f] = (g[f] || 1.2) * (FREQUENCES.familles[f] || 1) * (this.options.alcool && ['jamais', 'prefere', 'gage'].includes(f) ? 1.8 : 1); // une famille récente n'a pas encore de goût noté
    for (let i = depuis; i < this.nbCases; i++) {
      const p = { ...poids }; delete p[this.plateau[i - 1]]; delete p[this.plateau[i - 2]];
      this.plateau[i] = tirer(p);
    }
  }
  bouger(j, n, raison) {
    if (!n) return;
    if (n < 0 && j.bouclier) { j.bouclier = false; this.noter(j, 'son bouclier encaisse le recul'); return; }
    if (j.arrivee) return; // arrivé au cœur : plus rien ne le déloge
    const avant = j.pos;
    j.pos = Math.max(0, Math.min(this.nbCases, j.pos + n));
    if (raison) this.noter(j, `${raison} : ${n > 0 ? '+' : '−'}${Math.abs(n)}`);
    if (j.pos >= this.nbCases && !j.arrivee) j.arrivee = ++this.arrivees;
    for (const o of this.oeufs.filter((x) => x > avant && x <= j.pos)) {
      this.oeufs = this.oeufs.filter((x) => x !== o);
      if (Math.random() < 0.6 && this.piocher(j)) this.noter(j, 'casse un œuf : une carte'); else { j.bouclier = true; this.noter(j, 'casse un œuf : un bouclier'); }
    }
    if (n > 0 && this.joueurs.some((x) => x !== j && x.pos > avant && x.pos < j.pos)) this.declencher('depasse', j);
  }
  noter(j, texte, verre = false) { this.evenements.push({ id: j.id, texte, verre }); }
  piocher(j) { if (j.cartes.length < 3) { const c = hasard(Object.keys(CARTES)); j.cartes.push(c); return c; } return null; }
  plafond() { return MALUS[this.options.corse ? 'corse' : 'normal'].plafond; }
  trinque(j) { return this.options.alcool && j.boit && j.majeur && j.gorgees < this.plafond(); }
  // Une pénalité : une gorgée pour les volontaires, un mini-gage pour les autres. Elle s'affiche en grand sur le téléphone et la télé.
  // En mode corsé, elle se multiplie : ×1, puis ×2 et ×3 tant qu'on n'a pas gagné un mini-jeu. `fois` double celles de la Bête.
  penaliser(j, motif = '', fois = 1) {
    const M = MALUS[this.options.corse ? 'corse' : 'normal'], serie = Math.min(M.serie, 1 + j.serie); j.serie++;
    if (j.bot) return this.noter(j, 'pénalité encaissée sans broncher');
    const boit = this.trinque(j), voulu = Math.min(M.max, serie * fois), n = boit ? Math.min(voulu, this.plafond() - j.gorgees) : Math.min(2, voulu);
    const texte = boit ? pluriel(n, 'gorgée') : melanger(MINI_GAGES).slice(0, n).join(' Puis : ');
    if (boit) j.gorgees += n;
    this.verres.push({ n: ++this.numero, id: j.id, boit, texte, motif, compte: j.gorgees, nombre: n, serie });
    this.noter(j, texte, true);
  }
  // Une gorgée se refuse toujours : elle devient un mini-gage et sort du compte.
  echanger(id, n) {
    const v = this.verres.find((x) => x.n === n && x.id === id && x.boit), j = this.joueur(id);
    if (!v || !j) return;
    j.gorgees -= v.nombre; v.boit = false; v.nombre = 1; v.texte = hasard(MINI_GAGES); v.n = ++this.numero; this.change();
  }
  // Le vainqueur d'un mini-jeu distribue une pénalité à qui il veut.
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id);
    if (!o || o.id !== id || o.cible || this.phase !== 'resultat' || !c || c === j) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }

  // Applique les règles inventées. Une règle n'en déclenche jamais une autre : pas de boucle possible.
  declencher(evt, j) {
    if (this.enRegle) return;
    this.enRegle = true;
    try {
      for (const r of this.regles) {
        if (r.quand !== evt) continue;
        const tri = melanger(this.joueurs).sort((a, b) => b.pos - a.pos), tete = tri[0], der = tri[tri.length - 1]; // à égalité, au hasard et non selon l'ordre d'arrivée
        if (r.filtre === 'si_en_tete' && j.pos < tete.pos) continue;
        if (r.filtre === 'si_dernier' && j.pos > der.pos) continue;
        const i = this.joueurs.indexOf(j);
        const cibles = { lui: [j], hasard: [hasard(this.joueurs)], tete: [tete], dernier: [der], voisin: [this.joueurs[(i + 1) % this.joueurs.length]], tous: [...this.joueurs] }[r.cible];
        r.servie = (r.servie || 0) + 1;
        for (const c of cibles) {
          if (r.effet === 'avance') this.bouger(c, r.valeur, r.nom);
          if (r.effet === 'recule') this.bouger(c, -r.valeur, r.nom);
          if (r.effet === 'vole' && c !== j) { this.bouger(c, -r.valeur, r.nom); this.bouger(j, r.valeur, r.nom); }
          if (r.effet === 'carte' && this.piocher(c)) this.noter(c, `${r.nom} : une carte`);
          if (r.effet === 'bouclier') { c.bouclier = true; this.noter(c, `${r.nom} : un bouclier`); }
          if (r.effet === 'penalite') this.penaliser(c);
        }
      }
    } finally { this.enRegle = false; }
  }

  // ---------- déroulé ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < (JEUX[this.jeu].min || 2)) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.nbCases = CASES[this.options.duree]; this.folie = null; this.vuA = 0; this.toursJoues = 0; this.plateau = []; this.oeufs = []; this.attaques = []; this.peindre(0);
    this.debut = Date.now(); this.ordre = -1;
    this.pf.ia.preparer(this);
    this.prochainTour();
  }
  prochainTour() {
    this.oublierAuto();
    this.defi = null; this.resultat = null; this.evt = null; this.verres = []; this.offre = null;
    if (this.joueurs.length < 2 || this.arrivees || this.manche >= 80) return this.finir();
    this.manche++;
    this.ordre = (this.ordre + 1) % this.joueurs.length;
    const j = this.joueurs[this.ordre];
    this.actif = j.id; this.evenements = []; this.lance = null; this.piege = null; this.attaquer();
    this.parole = this.options.alcool && this.manche % 6 === 0 ? parole('eau') : parole('tour', j.nom);
    if (this.manche % 8 === 5) this.pf.ia.preparer(this);
    // La mutation tombe à la fin de ce tour : l'IA la prépare maintenant, avec ce qui vient de se passer, et pas trois tours à l'avance.
    if (this.manche % 3 === 0) this.pf.ia.inventer(this);
    this.allerA('tour', j.bot ? 3 : j.connecte ? 24 * RYTHMES[this.options.rythme] : 4, () => this.lancer(j.id, j.bot ? this.deDuBot(j) : 'normal', !j.bot));
  }
  // La Bête plante ses griffes sur une case au hasard, devant ou parmi les joueurs. Une seule marque à la fois, qui reste un tour de table.
  attaquer() {
    this.attaques = this.attaques.filter((a) => this.manche - a.manche < this.joueurs.length && a.manche > 0); if (this.attaques.length) return;
    const pos = this.joueurs.map((j) => j.pos), de = Math.min(...pos) + 1, a = Math.min(this.nbCases - 1, Math.max(...pos) + ATTAQUE.portee);
    const libres = Array.from({ length: Math.max(0, a - de + 1) }, (_, i) => de + i).filter((c) => !pos.includes(c) && !this.oeufs.includes(c) && !this.attaques.some((x) => x.c === c));
    if (libres.length) this.attaques.push({ c: hasard(libres), manche: this.manche });
  }
  deDuBot(j) { const a = j.profil.traits.audace.v + (Math.random() - 0.5) * 0.5; return a < 0.3 ? 'sage' : a < 0.65 ? 'normal' : 'fou'; }
  lancer(id, de, auto = false) {
    if (this.phase !== 'tour' || this.actif !== id || !(de in DES) || this.pause) return;
    const j = this.joueur(id), faces = DES[de], n = j.pipe ? PIPE : hasard(faces), v = Math.abs(n), max = !j.pipe && n === Math.max(...faces);
    if (!auto && !j.pipe) decider(this, j, 'de', Object.keys(DES), de, { arrivee: this.nbCases - 1 - j.pos <= 6 ? 'proche' : 'loin', serie: j.serie || 0 }); // avec le dé pipé, le choix ne change rien
    j.pipe = false;
    if (!auto) { j.stats[de]++; apprendre(j.profil, 'audace', { sage: 0.1, normal: 0.5, fou: 0.95 }[de]); }
    this.lance = { de, faces: faces.length, valeur: v, deplacement: n, max };
    this.bouger(j, n);
    if (!n) this.penaliser(j, 'zéro au dé fou');
    if (de === 'fou') this.declencher('de_fou', j);
    this.declencher(v % 2 ? 'de_impair' : 'de_pair', j);
    if (max) this.declencher('de_max', j);
    const griffe = !j.arrivee && this.attaques.find((x) => x.c === j.pos);
    if (griffe) { this.attaques = this.attaques.filter((x) => x !== griffe); this.piege = j.id; }
    this.allerA('de', 3.4 + Math.abs(n) * 0.28 + (griffe ? 1.5 : 0), this.annoncer);
  }
  // Social : on regarde la télé et le téléphone sert de manette. Il faut donc une télé branchée sur cette partie ; sinon, tout reste sur le téléphone.
  social() { return this.options.ecran === 'social' && !!this.pf.teles && this.pf.teles(this) > 0; }
  // Un défi garde le mode qu'il avait à sa création : ses temps et ses records en dépendent.
  creerDefi(actif) { const f = this.defi; f.social = this.social() && !DEFIS[f.fam].surTelephone; f.d = DEFIS[f.fam].creer(this.arene(), actif); f.d.social = f.social; }
  // Le salon vu par un défi : seulement les joueurs qui y participent.
  joueursDuDefi() { return this.joueurs.filter((j) => this.defi.participants.includes(j.id)); }
  arene() { const a = Object.create(this); a.joueurs = this.joueursDuDefi(); a.tous = this.joueurs; return a; }
  choisirFormat(D, j) {
    if (!D.formats) return D.collectif ? 'collectif' : 'tous';
    const n = this.joueurs.length, la = j.bot || j.connecte;
    const force = FORMATS && FORMATS[(this.manche - 1) % FORMATS.length]; if (force && D.formats.includes(force)) return force;
    if (this.manche <= 2 || this.manche - (this.dernierRare || -99) <= FREQUENCES.repos) return 'tous';
    const poids = { ...FREQUENCES.poids }; if (n < 4) delete poids.equipes; if (n < 3 || !la) { delete poids.duel; delete poids.solo; }
    for (const f in poids) if (!D.formats.includes(f)) delete poids[f];
    return tirer(poids);
  }
  annoncer() {
    const j = this.joueur(this.actif), piege = this.piege === j.id, possibles = this.familles().filter((f) => !piege || PIEGES.includes(f));
    if (piege && possibles.length < 3) possibles.push(...PIEGES.filter((f) => f !== 'voix' && !possibles.includes(f) && this.permet(f))); // Masques n'a presque pas de défi solo
    let fam = this.plateau[Math.min(j.pos, this.nbCases - 1)];
    if (!possibles.includes(fam) || fam === this.derniere) fam = hasard(possibles.filter((f) => f !== this.derniere));
    if (FORCER && !piege) fam = prochainForce(possibles);
    this.derniere = fam; this.parole = ''; // « À toi, Léa » ne doit pas rester affiché pendant le mini-jeu de quelqu'un d'autre
    const D = DEFIS[fam], format = piege ? 'solo' : this.choisirFormat(D, j), tous = this.joueurs.map((x) => x.id);
    let participants = tous, equipes = null;
    if (format === 'solo') participants = [j.id];
    if (format === 'duel') { const autres = this.joueurs.filter((x) => x !== j && (x.bot || x.connecte)), hum = autres.filter((x) => !x.bot); participants = [j.id, hasard(hum.length && Math.random() < 0.75 ? hum : autres).id]; }
    if (format === 'equipes') { const m = melanger(tous); equipes = [m.filter((_, i) => i % 2 === 0), m.filter((_, i) => i % 2)]; }
    this.defi = { fam, format, piege, participants, equipes, manche: 1, total: format === 'solo' ? 1 : D.manches || 1, cumul: {}, reps: {}, paris: {}, plaisir: {} };
    if (format !== 'tous') this.dernierRare = this.manche;
    this.creerDefi(j);
    this.defi.cotes = Object.fromEntries(this.joueurs.map((x) => [x.id, cote(x.profil, fam)]));
    this.defi.chances = Object.fromEntries(this.joueurs.map((x) => [x.id, chance(x.profil, fam)])); // ce que la Bête attendait, avant de voir
    const connu = this.vues && this.vues.has(fam); (this.vues ||= new Set()).add(fam); this.defi.connu = connu;
    if (D.direct) return this.jouerDefi(); // la question se suffit : on répond tout de suite, la consigne reste au-dessus
    this.allerA('intro', this.tempsEssai(D, this.lire(this.consigne(D), 6) * (connu ? 0.7 : 1)), this.partir);
    for (const b of this.joueurs.filter((x) => x.bot && !participants.includes(x.id))) this.parier(b.id, format === 'duel' ? hasard(participants) : Math.random() < 0.6 ? 'oui' : 'non');
  }
  // Ce qu'on joue, en une phrase, d'après les chiffres qui serviront à payer. Les défis sans classement le disent dans leur consigne.
  enjeu() {
    const f = this.defi, D = DEFIS[f.fam], G = GAINS, c = (n) => `${Math.abs(n)} case${Math.abs(n) > 1 ? 's' : ''}`;
    if (f.format === 'solo') { const [g, p] = (f.piege ? G.piege : G.solo)[f.cotes[f.participants[0]]]; return `Réussi : ${c(g)} gagnée${g > 1 ? 's' : ''}. Raté : ${c(p)} perdue${p < -1 ? 's' : ''}${f.piege ? ' et une pénalité double' : ''}.`; }
    if (!D.formats) return null;
    if (f.format === 'collectif') return `Si la moitié réussit, tout le monde avance de ${c(G.collectif.gagne)}. Sinon, tout le monde recule d’${G.collectif.perd === -1 ? 'une case' : c(G.collectif.perd)}.`;
    if (f.format === 'equipes') return `L’équipe gagnante avance de ${c(G.equipes.gagne)}, l’autre reste sur place.`;
    if (f.format === 'duel') return `Le gagnant avance de ${c(G.duel.gagne)}, l’autre reste sur place.`;
    return `Le premier avance de ${c(cases(1, this.joueurs.length))}, le dernier reste sur place.`;
  }
  // Avant une manche plus dure que la première : ce qui va changer. Null si les manches se valent.
  monte(D, manche) { const f = this.defi; if (!D.monte || !f || f.total < 2 || manche < 2 || manche > f.total) return null; const p = palier({ defi: { manche, total: f.total } }); return typeof D.monte === 'function' ? D.monte(p) : D.monte; }
  consigne(D) { if (D.consigneTele && this.defi && this.defi.social) return D.consigneTele; return typeof D.consigne === 'function' ? D.consigne(this.options) : D.consigne; }
  // Ceux qui regardent un solo ou un duel parient sur son issue.
  parier(id, v) {
    const f = this.defi;
    if (this.phase !== 'intro' || !['solo', 'duel'].includes(f.format) || f.participants.includes(id) || !this.joueur(id)) return;
    if (!(f.format === 'solo' ? ['oui', 'non'] : f.participants).includes(v)) return;
    f.paris[id] = v; this.change();
  }
  // Autoriser le micro ou la caméra prend du temps : on attend jusqu'à 35 secondes, ou moins si tout le monde est prêt.
  tempsEssai(D, t) { return ['micro', 'camera'].includes(D.essai) && this.joueursDuDefi().some((j) => !j.bot && j.connecte) ? Math.max(35, t) : t; }
  // Trois, deux, un : les mini-jeux où la vitesse compte partent en même temps sur tous les téléphones.
  partir() { if (DEFIS[this.defi.fam].synchro) this.allerA('depart', DEPART, this.jouerDefi); else this.jouerDefi(); }
  jouerDefi() {
    const f = this.defi, { d } = f, D = DEFIS[f.fam], etape2 = f.etape === 2;
    this.debutDefi = Date.now(); f.reps = {};
    const duree = etape2 ? D.duree2 : typeof D.duree === 'function' ? D.duree(d) : D.duree;
    const lecture = D.direct && !f.connu ? this.lire(this.consigne(D), 0) : 0;
    this.allerA('defi', D.chrono ? d.public.secondes + MARGE : D.tempsCache ? duree : lecture + duree * Math.max(1, RYTHMES[this.options.rythme] * 0.9), this.juger);
    const cle = this.cle, encore = () => this.phase === 'defi' && this.cle === cle, joues = [];
    for (const j of this.joueursDuDefi().filter((x) => x.bot)) {
      const G = etape2 ? null : GESTES[f.fam], prevu = D.arrive || (G && f.fam !== 'dessin') ? D.bot(j, d, this.arene()) : null, chrono = D.chrono ? (prevu && D.arrive && D.arrive(prevu)) ?? d.public.secondes * 1000 + Math.random() * 400 : 0;
      const juge = D.botDelai && !etape2 && d.public.victime !== j.id, quand = (G && G.duree && G.duree(prevu, d, j.id)) || chrono || (juge ? D.botDelai : 1800) + Math.random() * 3500;
      const essayer = () => this.proteger(() => {
        if (!encore() || f.reps[j.id] || !this.joueur(j.id)) return;
        if (D.attend && !D.attend(d, j.id)) { this.plusTard(900 * TEMPO, essayer); return; }
        const rep = prevu || D.bot(j, d, this.arene());
        if (rep === ATTENDS) this.plusTard(700 * TEMPO, essayer); else this.repondre(j.id, rep);
      });
      this.plusTard(quand * TEMPO, essayer);
      if (G && G.geste) joues.push({ j, G, prevu, quand });
    }
    // La télé voit les joueurs IA jouer en direct, comme les humains. Leur dernier geste est leur résultat.
    if (joues.length && (this.pf.teles || D.partage)) {
      const montrer = setInterval(() => {
        if (!encore()) return clearInterval(montrer); if (this.pause || (!D.partage && !this.pf.teles(this))) return; const t = (Date.now() - this.debutDefi) / TEMPO;
        for (const x of joues) { if (x.fini) continue; x.fini = t >= x.quand; const v = x.G.geste(x.prevu, d, x.j.id, Math.min(t, x.quand), x.quand, D, D.partage ? this.arene() : null); if (v) this.pf.evenement(this, { type: 'direct', id: x.j.id, v }, !D.partage); }
      }, 140);
    }
    if (D.auto) this.auto = this.plusTard(D.auto.apres * 1000 * TEMPO, () => { if (encore()) this.proteger(() => D.auto.agir(this, d)); });
    if (D.botGeste) {
      const battre = setInterval(() => {
        if (!encore()) return clearInterval(battre); if (this.pause) return;
        this.proteger(() => { for (const j of this.joueursDuDefi().filter((x) => x.bot)) D.botGeste(this.arene(), d, j); });
        if (!this.terrasse()) this.change();
      }, 1100 * TEMPO);
    }
  }
  oublierAuto() { if (this.auto) { clearTimeout(this.auto.m); this.horloges.delete(this.auto); this.auto = null; } }
  repondre(id, brut) {
    if (this.phase !== 'defi' || this.pause || !brut || typeof brut !== 'object' || !this.joueur(id) || !this.defi.participants.includes(id) || this.defi.reps[id]) return false;
    const { fam, d, reps } = this.defi, D = DEFIS[fam], s = this.arene(), r = D.lire(brut, d, id, s);
    if (!r) return false;
    reps[id] = { ...r, t: Date.now() - this.debutDefi };
    if (D.recu) D.recu(s, d, id, r);
    if (!this.peutEtreFini()) this.change();
    return true;
  }
  // Une action répétée pendant le défi : passer la bombe, frapper la Bête.
  geste(id, v) {
    if (this.phase !== 'defi' || this.pause || !v || typeof v !== 'object' || !this.joueur(id) || !this.defi.participants.includes(id)) return;
    const D = DEFIS[this.defi.fam];
    if (!D.geste || !D.geste(this.arene(), this.defi.d, id, v) || this.terrasse()) return; if (!D.calme) return this.change();
    // Une épreuve où tout le monde touche sans arrêt : plusieurs gestes partent dans le même envoi.
    const f = this.defi; f.attend ||= setTimeout(() => { f.attend = null; if (this.defi === f && this.phase === 'defi') this.change(); }, D.calme);
  }
  terrasse() { // la Bête n'a plus de vie : inutile d'attendre la fin du temps
    if (this.phase !== 'defi' || this.defi.d.public.pv !== 0 || this.defi.fini) return false;
    this.defi.fini = true; this.minuter(1, this.juger); this.change(); return true;
  }
  // Ce que fait la main du joueur en ce moment, pour l'animer sur la télé. Rien n'est gardé, sauf par une famille qui a `recoit` ; `partage` l'envoie aussi aux téléphones.
  direct(id, v) {
    const j = this.joueur(id), t = Date.now();
    if (!j || this.phase !== 'defi' || this.pause || !this.defi.participants.includes(id) || t - (j.vuA || 0) < 70) return;
    if (!Array.isArray(v) || !v.length || v.length > 5 || !v.every((x) => typeof x === 'number' && Math.abs(x) <= 1000)) return;
    j.vuA = t; const D = DEFIS[this.defi.fam]; if (D.recoit && !(v = v.length > 2 && D.recoit(this.arene(), this.defi.d, id, v))) return;
    this.pf.evenement(this, { type: 'direct', id, v }, !D.partage);
  }
  peutEtreFini() {
    const { d, reps, fini } = this.defi, refus = d.public.accepte === false;
    if (this.pause || fini || (!refus && this.joueursDuDefi().some((j) => !reps[j.id] && (j.bot || j.connecte)))) return false;
    clearTimeout(this.minuteur); this.oublierAuto();
    const cle = this.cle;
    this.minuteur = setTimeout(() => { if (this.cle === cle) this.proteger(this.juger); }, 900 * TEMPO);
    this.finA = Date.now() + 900; this.change();
    return true;
  }
  juger() {
    const f = this.defi, { fam, d, reps } = f, D = DEFIS[fam], s = this.arene();
    this.oublierAuto();
    if (D.etape2 && !f.etape) {
      f.etape = 2; f.avant = reps;
      if (D.etape2(s, d, reps)) return this.jouerDefi();
    }
    const res = D.juger(s, d, reps);
    // La question ou la cible de chaque manche, avec sa réponse : le résultat final les montre toutes.
    if (res.rappel) (f.rappels ||= []).push(res.rappel);
    res.rappels = f.manche < f.total ? (res.rappel ? [res.rappel] : []) : f.rappels || [];
    // Classement de la manche, d'après la performance seule. Le handicap de chacun ne joue que sur son objectif personnel.
    const notes = D.perf ? Object.fromEntries(s.joueurs.map((j) => [j.id, reps[j.id] ? Math.max(0, D.perf(reps[j.id], d, j.id)) : 0])) : null, places = notes && classer(notes);
    for (const j of s.joueurs) {
      const c = (f.cumul[j.id] ||= { ok: [], places: [], brefs: [], pts: 0, perf: 0, joue: false }), l = res.lignes[j.id], r = reps[j.id];
      c.ok.push(!!l.ok); if (r || (f.avant && f.avant[j.id])) c.joue = true;
      if (notes) {
        const p = notes[j.id] > 0 ? places[j.id] : null;
        l.objectif = !!l.ok; l.place = ['solo', 'collectif'].includes(f.format) ? null : p; c.places.push(p); c.brefs.push(l.bref || 'rien'); if (!this.objectifUtile(j)) l.texte = l.texte.replace(/ \((?:objectif|moyenne) [^)]*\)$/, ''); c.perf += notes[j.id]; if (p) c.pts += s.joueurs.length - p + 1;
      }
    }
    if (f.manche < f.total) {
      this.resultat = { ...res, partiel: true };
      for (const id in res.lignes) Object.assign(res.lignes[id], { total: null, ok: !!res.lignes[id].ok });
      this.evenements = [];
      return this.allerA('manche', this.lire(res.titre + (this.monte(D, f.manche + 1) || ''), 5), this.mancheSuivante);
    }
    this.compter(res);
  }
  mancheSuivante() {
    const f = this.defi, actif = this.joueur(this.actif) || this.joueurs[0];
    f.manche++; f.reps = {}; this.creerDefi(actif); this.resultat = null;
    this.partir();
  }
  // L'objectif personnel ne s'affiche que là où il compte : seul, ensemble, ou quand il rapporte une carte. Ailleurs, à côté d'un classement, il embrouille.
  objectifUtile(j) { const f = this.defi; return ['solo', 'collectif'].includes(f.format) || (f.format === 'tous' && f.cotes[j.id] === 3); }
  // Additionne les manches, puis applique la règle du format : chacun pour soi, collectif, équipes, duel ou solo.
  bilanDuDefi(res) {
    const f = this.defi, joueurs = this.joueursDuDefi(), L = res.lignes, C = f.cumul, n = f.total, taille = joueurs.length;
    if (!DEFIS[f.fam].perf) return;
    // La note finale : les places obtenues à chaque manche, puis la performance pour départager.
    const note = (id) => (C[id].pts ? C[id].pts * 1e4 + Math.min(9e3, C[id].perf) : 0);
    const places = classer(Object.fromEntries(joueurs.map((j) => [j.id, note(j.id)])));
    for (const j of joueurs) {
      const l = L[j.id], c = C[j.id], k = c.ok.filter(Boolean).length;
      l.place = note(j.id) ? places[j.id] : null; l.objectif = k * 2 >= n; l.ok = !!l.place && l.place <= Math.ceil(taille / 2);
      l.gain = l.place ? Math.round(partage(l.place, joueurs.filter((x) => note(x.id) && places[x.id] === l.place).length, taille)) : 0;
      if (n > 1 && ['solo', 'collectif'].includes(f.format)) { l.manches = c.ok; l.texte = `${c.brefs.join(' · ')} (objectif atteint ${k} fois sur ${n})`; }
      else if (n > 1) { // la place et la performance de chaque manche ; à égalité de places, on dit ce qui départage
        l.manches = c.places; l.texte = c.brefs.join(' · ');
        if (l.place && joueurs.some((x) => x !== j && C[x.id].pts === c.pts && places[x.id] !== l.place)) l.texte += ' (départage au score)';
      }
    }
    const premiers = joueurs.filter((j) => L[j.id].place === 1);
    if (n > 1) res.titre = premiers.length ? `${premiers.map((j) => j.nom).join(' et ')} remporte${premiers.length > 1 ? 'nt' : ''} le mini-jeu` : 'Personne ne s’en sort vraiment';
    if (f.format === 'tous') {
      // La Bête n'y croyait pas, et l'objectif personnel est battu : une carte, sans toucher au classement.
      for (const j of joueurs) if (L[j.id].objectif && f.cotes[j.id] === 3) { L[j.id].carte = true; L[j.id].surprise = true; }
      const pire = Math.max(...joueurs.map((j) => L[j.id].place || taille + 1));
      for (const j of joueurs) L[j.id].dernier = taille > 1 && (L[j.id].place || taille + 1) === pire && L[j.id].place !== 1;
    }
    if (f.format === 'collectif') {
      const k = joueurs.filter((j) => L[j.id].objectif).length, but = Math.ceil(taille / 2), ok = k >= but;
      for (const j of joueurs) Object.assign(L[j.id], { gain: ok ? GAINS.collectif.gagne : GAINS.collectif.perd, ok: L[j.id].objectif, place: null, dernier: !ok });
      res.titre = ok ? `Défi collectif réussi, à ${k} sur ${taille}` : `Défi collectif raté : ${k} réussite${k > 1 ? 's' : ''}, il en fallait ${but}`;
    }
    if (f.format === 'equipes') {
      const notes = f.equipes.map((e) => { const m = e.filter((i) => C[i] && this.joueur(i)); return m.length ? m.reduce((t, i) => t + note(i), 0) / m.length : 0; });
      const g = Math.abs(notes[0] - notes[1]) < 1e-6 ? -1 : notes[0] > notes[1] ? 0 : 1;
      f.equipes.forEach((e, k) => { for (const i of e) if (L[i]) Object.assign(L[i], { gain: g < 0 ? GAINS.equipes.egalite : k === g ? GAINS.equipes.gagne : GAINS.equipes.perd, ok: g < 0 || k === g, place: null, equipe: k, dernier: g >= 0 && k !== g }); });
      f.gagnant = g; res.titre = g < 0 ? 'Égalité parfaite entre les équipes' : `L’équipe ${EQUIPES[g]} l’emporte`;
    }
    if (f.format === 'duel') {
      const [a, b] = joueurs, g = !b ? a : Math.abs(note(a.id) - note(b.id)) < 1e-6 ? null : note(a.id) > note(b.id) ? a : b;
      for (const j of joueurs) Object.assign(L[j.id], { gain: !g ? GAINS.duel.egalite : j === g ? GAINS.duel.gagne : GAINS.duel.perd, ok: !g || j === g, place: !g ? null : j === g ? 1 : 2, dernier: !!g && j !== g });
      f.gagnant = g ? g.id : null; res.titre = g ? `${g.nom} gagne le duel` : 'Duel nul, match à rejouer un jour';
    }
    if (f.format === 'solo') {
      const j = joueurs[0], ok = L[j.id].objectif; Object.assign(L[j.id], { gain: (f.piege ? GAINS.piege : GAINS.solo)[f.cotes[j.id]][ok ? 0 : 1], ok, place: null, dernier: !ok }); f.gagnant = ok ? 'oui' : 'non';
      if (f.piege) { L[j.id].penalite = ok ? 0 : 2; L[j.id].motif = 'la Bête t’a croqué'; res.titre = ok ? `${j.nom} échappe aux griffes de la Bête` : `La Bête croque ${j.nom}`; }
      else res.titre = ok ? `${j.nom} l’a fait, seul contre tous` : `${j.nom} a échoué sous vos yeux`;
    }
  }
  // Le meilleur et le moins bon d'un mini-jeu. En équipes ou en collectif, c'est la performance qui les désigne, pas l'ordre d'arrivée dans la partie.
  extremes(res) {
    const f = this.defi, D = DEFIS[f.fam], C = f.cumul, L = res.lignes, joue = this.joueursDuDefi().filter((j) => C[j.id] && C[j.id].joue && !L[j.id].neutre);
    const note = (j) => (D.perf ? C[j.id].pts * 1e4 + Math.min(9e3, C[j.id].perf) : L[j.id].gain);
    const parmi = (t, sens) => { const m = Math.max(...t.map((j) => sens * note(j))), x = t.filter((j) => sens * note(j) === m); return D.perf ? hasard(x) : x.length === 1 ? x[0] : null; };
    const hauts = joue.filter((j) => (L[j.id].place ? L[j.id].place === 1 : L[j.id].ok)), bas = joue.filter((j) => (L[j.id].dernier === undefined ? !L[j.id].ok : L[j.id].dernier));
    return { meilleur: hauts.length ? parmi(hauts, 1) : null, pire: bas.length ? parmi(bas, -1) : null };
  }
  // Les performances surprenantes, contre ce que la Bête attendait. Ce sont elles, et non l'ordre des joueurs, qui nourrissent ses commentaires.
  retenir(res, avant) {
    const f = this.defi, nomJeu = DEFIS[f.fam].nom, n = this.joueurs.length, rangs = (p) => classer(Object.fromEntries(this.joueurs.map((j) => [j.id, p(j)])));
    const dire = (j, force, texte, bon) => this.faits.push({ id: j.id, manche: this.manche, force, texte, bon });
    for (const j of this.joueursDuDefi()) {
      const l = res.lignes[j.id], c = f.chances ? f.chances[j.id] : 0.5; if (l.neutre || !f.cumul[j.id].joue) continue;
      j.stats.suite = l.ok ? Math.max(1, (j.stats.suite || 0) + 1) : Math.min(-1, (j.stats.suite || 0) - 1);
      const gagne = l.place === 1 || (l.ok && f.format === 'solo');
      if (gagne && c < 0.45) dire(j, 1.6 - c, `{nom} a gagné « ${nomJeu} » alors que je lui donnais ${Math.round(c * 100)} % de chances.`, true);
      if (l.dernier && c > 0.6) dire(j, 0.6 + c, `{nom} finit dernier à « ${nomJeu} », son point fort : je lui donnais ${Math.round(c * 100)} % de chances.`, false);
      if (j.stats.suite >= 3) dire(j, 0.6 + j.stats.suite * 0.2, `{nom} vient de réussir ${j.stats.suite} mini-jeux de suite.`, true);
      if (j.stats.suite <= -3) dire(j, 0.5 - j.stats.suite * 0.2, `{nom} vient de rater ${-j.stats.suite} mini-jeux de suite.`, false);
    }
    if (n > 2) { const a = rangs((j) => avant[j.id]), b = rangs((j) => j.pos); for (const j of this.joueurs) { const g = a[j.id] - b[j.id]; if (g >= 2) dire(j, 0.6 + g * 0.3, `{nom} bondit de la place ${a[j.id]} à la place ${b[j.id]} en un seul mini-jeu.`, true); } }
    if (this.faits.length > 60) this.faits.splice(0, this.faits.length - 60);
  }
  compter(res) {
    const f = this.defi, { fam } = f;
    this.bilanDuDefi(res);
    for (const j of this.joueurs) if (!res.lignes[j.id]) {
      const p = f.paris[j.id], bon = p !== undefined && p === f.gagnant;
      res.lignes[j.id] = { neutre: true, spectateur: true, ok: bon, gain: bon ? GAINS.pari : 0, texte: p === undefined ? 'a regardé' : bon ? 'avait parié juste' : 'a perdu son pari' };
    }
    this.evenements = []; this.verres = []; this.offre = null;
    const avant = Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos])), joue = (j) => f.cumul[j.id] && f.cumul[j.id].joue;
    for (const j of this.joueurs) {
      const l = res.lignes[j.id]; if (!l.spectateur) j.brouillard = false;
      if (l.gain > 0 && !l.spectateur && j.double) { l.gain *= 2; j.double = false; l.double = true; }
      if (!l.neutre && joue(j)) {
        j.stats.joues++; if (l.ok) j.stats.reussis++;
        apprendreFamille(j.profil, fam, l.objectif === undefined ? l.ok : l.objectif);
      }
    }
    const { meilleur, pire } = this.extremes(res);
    // Si plusieurs joueurs touchent au but en même temps, celui qui va le plus loin passe devant, puis le mieux classé du mini-jeu.
    const G = (j) => res.lignes[j.id].gain, ordre = [...this.joueurs].sort((a, b) => b.pos + G(b) - a.pos - G(a) || G(b) - G(a));
    let devant = null;
    for (const j of ordre) {
      const l = res.lignes[j.id], elan = avant[j.id] + l.gain;
      this.bouger(j, l.gain);
      if (j.arrivee && devant && devant.elan === elan && devant.gain === l.gain) j.arrivee = devant.arrivee;
      if (j.arrivee) devant = { elan, gain: l.gain, arrivee: j.arrivee };
      if (l.carte) { const c = this.piocher(j); this.noter(j, (l.surprise ? 'déjoue les pronostics : ' : '') + (c ? 'pioche ' + CARTES[c].nom : 'a déjà la main pleine')); }
      if (l.bouclier) j.bouclier = true;
      if (l.penalite) this.penaliser(j, l.motif, l.penalite);
      else if ((this.options.alcool || this.options.corse) && l.dernier && (j.bot || j.connecte)) this.penaliser(j, f.format === 'tous' ? 'dernier du mini-jeu' : 'défi perdu');
    }
    const apres = Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos]));
    for (const j of this.joueurs) {
      const l = res.lignes[j.id];
      if (l.neutre || !joue(j)) continue;
      this.declencher(l.ok ? 'gagne' : 'perd', j);
      if (l.evt) this.declencher(l.evt, j);
    }
    for (const j of this.joueurs) { const l = res.lignes[j.id]; if (!l.spectateur && joue(j) && (j === meilleur || l.place === 1 || (l.ok && ['solo', 'equipes', 'collectif'].includes(f.format)))) j.serie = 0; } // gagner remet son multiplicateur à ×1
    if (meilleur) { meilleur.stats.premiers++; this.declencher('premier_defi', meilleur); }
    if (pire) this.declencher('dernier_defi', pire);
    for (const j of this.joueurs) { const l = res.lignes[j.id]; l.total = j.pos - avant[j.id]; l.regles = j.pos - apres[j.id]; }
    if ((this.options.alcool || this.options.corse) && meilleur && ['tous', 'duel'].includes(f.format) && (this.options.corse || this.manche % 2 === 0) && this.humains().some((j) => j !== meilleur && j.connecte)) this.offre = { id: meilleur.id, cible: null };
    this.retenir(res, avant);
    this.resultat = res;
    this.parole = parole('resultat');
    const actifs = this.humains().filter((j) => j.connecte && f.participants.includes(j.id)).length;
    if (actifs) gouter(this.pf.bete, fam, (this.humains().filter(joue).length / actifs - 0.8) * 0.8);
    this.sauver();
    this.allerA('resultat', (6 + this.joueurs.length * 0.6 + (this.offre ? 3 : 0)) * RYTHMES[this.options.rythme], this.revenir);
    if (this.offre && meilleur.bot) setTimeout(() => this.offrir(meilleur.id, hasard(this.humains()).id), 2500 * TEMPO);
  }

  // Retour au plateau : les pions marchent, sous les yeux de tous, jusqu'à leur nouvelle case.
  // Un geste venu d'un téléphone vraiment ouvert (serveur.js). La Bête ne grandit que des tours où quelqu'un était là : ce tour-ci, ou le précédent si on a seulement regardé.
  present() { this.vuA = this.manche; }
  compterPresence() { if (this.vuA >= Math.max(1, this.manche - 1) && this.humains().some((j) => j.connecte)) this.toursJoues = (this.toursJoues || 0) + 1; }
  revenir() {
    this.compterPresence();
    const suite = this.arrivees ? this.prochainTour : this.manche % 3 === 0 ? this.muter : this.manche % 3 === 2 ? this.caprice : this.prochainTour, pas = Math.max(0, ...this.joueurs.map((j) => Math.abs((this.resultat.lignes[j.id] || {}).total || 0)));
    this.parole = '';
    if (!pas) return suite.call(this);
    this.allerA('retour', 1.8 + Math.min(12, pas) * 0.24, suite);
  }

  // Un événement de la Bête : elle agit sur le plateau, sans prévenir.
  caprice() {
    const tri = melanger(this.joueurs).sort((a, b) => b.pos - a.pos), tete = tri[0], der = tri[tri.length - 1], choix = ['seisme'];
    const libres = Array.from({ length: Math.max(0, this.nbCases - der.pos - 2) }, (_, i) => der.pos + 1 + i).filter((i) => !this.oeufs.includes(i));
    const paires = tri.flatMap((a, i) => tri.slice(i + 1).filter((b) => a.pos !== b.pos && a.pos - b.pos <= this.nbCases * 0.3).map((b) => [a, b]));
    if (tete.pos >= 4 && tete.pos > tri[1].pos) choix.push('faim');
    if (der.pos < tete.pos) choix.push('cadeau');
    if (paires.length) choix.push('tempete');
    // La ponte récompense ceux qui poursuivent : quatre œufs juste derrière le meneur, jamais plus de PONTE cases. Groupe serré : la suite tombe juste devant lui.
    const nid = [...libres.filter((i) => i > tete.pos - PONTE && i < tete.pos), ...libres.filter((i) => i > tete.pos)];
    if (nid.length >= 4 && this.oeufs.length < 3) choix.push('oeufs');
    if (this.options.alcool) choix.push('tournee', 'tournee');
    const neufs = choix.filter((c) => c !== this.dernierCaprice), etire = Math.min(1, (tete.pos - der.pos) / (this.nbCases * COUP_DE_POUCE.etire)), poids = {};
    for (const c of neufs.length ? neufs : choix) poids[c] = (poids[c] || 0) + (['faim', 'cadeau'].includes(c) ? 1 + etire : 1);
    const type = tirer(poids), C = CAPRICES[type];
    this.dernierCaprice = type; this.evenements = []; this.verres = []; this.offre = null;
    let ids = [], texte = C.texte;
    if (type === 'seisme') {
      this.peindre(Math.min(this.nbCases, tete.pos + 1)); ids = this.joueurs.map((j) => j.id);
      const milieu = this.joueurs.reduce((t, j) => t + j.pos, 0) / this.joueurs.length, glisse = this.joueurs.map((j) => {
        const e = Math.max(-1, Math.min(1, (j.pos - milieu) / (this.nbCases * COUP_DE_POUCE.plein)));
        return hasard([1, 2]) * (Math.random() < 0.5 + COUP_DE_POUCE.penche * e ? -1 : 1);
      });
      this.joueurs.forEach((j, i) => this.bouger(j, Math.min(glisse[i], this.nbCases - 1 - j.pos), 'glisse'));
    }
    if (type === 'faim') { ids = [tete.id]; const protege = tete.bouclier; this.bouger(tete, -3, 'avalé puis recraché'); texte = protege ? `La Bête déroule sa langue vers ${tete.nom}, et se casse une dent sur sa carapace.` : texte.replace('{nom}', tete.nom); }
    if (type === 'cadeau') { ids = [der.id]; texte = texte.replace('{nom}', der.nom); this.piocher(der); this.bouger(der, 2, 'cadeau de la Bête'); }
    if (type === 'tempete') { const [a, b] = hasard(paires); ids = [a.id, b.id]; texte = texte.replace('{nom}', a.nom).replace('{autre}', b.nom); [a.pos, b.pos] = [b.pos, a.pos]; }
    if (type === 'tournee') { ids = this.joueurs.map((j) => j.id); for (const j of this.joueurs) if (j.bot || j.connecte) this.penaliser(j, 'la tournée de la Bête'); }
    if (type === 'oeufs') { const derriere = nid.filter((i) => i < tete.pos); const p = derriere.length > 4 ? melanger(derriere).slice(0, 4) : nid.slice(0, 4); this.oeufs.push(...p); }
    this.evt = { type, nom: C.nom, icone: C.icone, texte, ids };
    this.parole = parole('evenement');
    this.allerA('evenement', this.lire(texte, 7), this.prochainTour);
  }
  // Les moments où chaque téléphone montre la barre de réactions : la fin d'un défi, d'une manche ou de la partie. Un jeu redéfinit la liste si ses étapes ont d'autres noms.
  momentsReaction() { return ['resultat', 'manche', 'bilan', 'fin']; }
  peutReagir(id) { return !this.pause && !!this.joueur(id) && this.momentsReaction().includes(this.phase); }
  reagir(id, emoji) {
    const j = this.joueur(id); if (!j) return;
    // Six réactions au plus toutes les trois secondes par personne : assez pour s'amuser, pas pour noyer la télé.
    const t = Date.now(); if (t - (j.reagiA || 0) > 3000) { j.reagiA = t; j.reagi = 0; } if (++j.reagi > 6) return;
    if (this.defi && ['intro', 'defi', 'resultat'].includes(this.phase) && !this.defi.plaisir[id]) {
      const p = gout(emoji);
      if (p) { this.defi.plaisir[id] = p; gouter(this.pf.bete, this.defi.fam, p); }
    }
    this.pf.evenement(this, { type: 'reaction', emoji, nom: j.nom });
  }

  muter() {
    const o = observer(this.joueurs, this.nbCases, this.faits.filter((x) => this.manche - x.manche < 3));
    const prete = this.iaReserve.mutation, ia = prete && this.manche - prete.manche <= 1 && prete.sujets.every((i) => this.joueur(i)) ? prete : null; this.iaReserve.mutation = null;
    for (const i of ia ? ia.sujets : o.sujets) { const j = this.joueur(i); if (j) j.commente = (j.commente || 0) + 1; } // la prochaine fois, la Bête parlera de quelqu'un d'autre
    // L'IA a préparé cette mutation en coulisses. Sinon, la Bête se débrouille avec son instinct.
    const choix = ia ? ia.regles.map((r) => ({ ...r })) : [regleAuHasard(o.regle), regleAuHasard(this.options.alcool && Math.random() < 0.5 ? { effet: 'penalite' } : {})];
    if (choix[1].texte === choix[0].texte) choix[1] = regleAuHasard({ quand: 'gagne', cible: 'dernier', effet: 'avance' });
    this.mutation = { observation: ia ? ia.observation : o.texte, choix, votes: {}, ia: !!ia };
    this.parole = this.mutation.observation;
    this.allerA('mutation', this.lire(this.mutation.observation + choix[0].texte + choix[1].texte, 18), this.adopter);
    for (const j of this.joueurs.filter((x) => x.bot)) this.plusTard((2000 + Math.random() * 4000) * TEMPO, () => this.voter(j.id, Math.random() < 0.5 ? 0 : 1));
  }
  voter(id, c) {
    if (this.phase !== 'mutation' || ![0, 1].includes(c) || !this.joueur(id) || this.pause) return;
    this.mutation.votes[id] = c;
    if (this.joueurs.every((j) => this.mutation.votes[j.id] !== undefined || (!j.bot && !j.connecte))) { clearTimeout(this.minuteur); this.minuter(0.8, this.adopter); }
    this.change();
  }
  adopter() {
    const v = Object.values(this.mutation.votes), un = v.filter((x) => x === 1).length;
    const r = this.mutation.choix[un * 2 > v.length ? 1 : un * 2 === v.length ? Math.floor(Math.random() * 2) : 0];
    this.regles.push(r); this.nouvelle = r; this.morte = this.regles.length > REGLES_MAX ? this.regles.shift() : null;
    const tete = Math.max(...this.joueurs.map((j) => j.pos));
    this.peindre(Math.min(this.nbCases, tete + 1));
    this.pf.bete.regles++; const avant = vueBete(this.pf.bete); this.pousse = this.toursJoues ? grandir(this.pf.bete, this.toursJoues / 3) : null; this.toursJoues = 0; const apres = vueBete(this.pf.bete); this.jauge = { de: apres.stade > avant.stade ? 0 : avant.avance, a: apres.avance, suivant: apres.suivant }; this.folie = folie(this.foliesVues ||= []); this.sauver(); this.parole = '';
    this.allerA('regle', this.lire(r.texte + FOLIES[this.folie][1] + (this.pousse ? 'Il lui pousse pour toujours un organe de plus.' : ''), 7), this.prochainTour);
  }

  jouerCarte(id, i, cibleId) {
    const j = this.joueur(id), c = j && j.cartes[i], C = CARTES[c];
    if (!C || !['tour', 'intro', 'manche', 'resultat', 'retour', 'evenement'].includes(this.phase)) return;
    const cible = C.cible ? this.joueur(cibleId) : null;
    if (C.cible && (!cible || cible === j)) return;
    j.cartes.splice(i, 1); deciderQui(this, j, 'griffe', this.joueurs.filter((x) => x !== j), cible, { carte: c });
    if (c === 'bouclier') j.bouclier = true;
    if (c === 'double') j.double = true;
    if (c === 'pipe') j.pipe = true;
    if (c === 'brouillard') cible.brouillard = true;
    if (c === 'morsure') { this.bouger(cible, -2, 'Morsure'); this.penaliser(cible, `morsure de ${j.nom}`); }
    if (c === 'vol') { this.bouger(cible, -2, 'Griffe'); this.bouger(j, 2, 'Griffe'); }
    this.pf.evenement(this, { type: 'carte', icone: C.icone, nom: j.nom, carte: C.nom, cible: cible ? cible.nom : null, detail: c === 'morsure' ? this.evenements[this.evenements.length - 1].texte : null });
    this.change();
  }

  sauver() {
    for (const j of this.humains()) this.pf.db.memoriser(j.id, j.profil);
    this.pf.db.reglage('bete', this.pf.bete);
  }
  finir() {
    clearTimeout(this.minuteur); this.oublierReprise(); this.oublierAuto();
    const tri = [...this.joueurs].sort((a, b) => b.pos - a.pos || (a.arrivee || 99) - (b.arrivee || 99));
    let place = 0;
    this.classement = tri.map((j, i) => {
      if (!i || j.pos !== tri[i - 1].pos || j.arrivee !== tri[i - 1].arrivee) place = i + 1;
      const l = j.bot ? null : lecon(j.avant, j.profil);
      if (!j.bot) {
        j.profil.parties++; if (place === 1) j.profil.victoires++;
        j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length);
      }
      return { id: j.id, nom: j.nom, emoji: j.emoji, bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: this.regles.map(({ nom, texte }) => ({ nom, texte })), classement: this.classement });
    this.parole = parole('fin');
    this.defi = null;
    this.allerA('fin', 900, this.fermer);
    this.pf.ia.bilan(this);
  }
  rejouer() {
    if (this.phase !== 'fin') return;
    clearTimeout(this.minuteur);
    Object.assign(this, { phase: 'attente', depuis: Date.now(), attaques: [], faits: [], piege: null, manche: 0, vuA: 0, regles: [], evenements: [], arrivees: 0, classement: null, mutation: null, nouvelle: null, iaReserve: {}, vues: null, oeufs: [], evt: null, verres: [], offre: null, defi: null, dernierRare: null, parole: 'Encore ? Avec plaisir.', finA: null });
    this.joueurs = this.joueurs.filter((j) => j.bot || j.connecte);
    for (const j of this.joueurs) Object.assign(j, { pos: 0, arrivee: 0, cartes: [], bouclier: false, double: false, pipe: false, brouillard: false, gorgees: 0, serie: 0, avant: structuredClone(j.profil), stats: { sage: 0, normal: 0, fou: 0, joues: 0, reussis: 0, premiers: 0, lus: 0, trahisons: 0 } });
    this.cle = ++this.numero; this.change();
  }
  // Le salon garde ses joueurs et ses options, jamais les données du jeu d'avant : un champ nommé comme une méthode du suivant la cacherait
  // (« consigne », laissé par Undercover, empêchait les défis de La Bête de partir). Les réglages de chaque jeu l'attendent ; le plan de la pièce sert à tous les jeux en réalité augmentée.
  oublierJeu(suivant) {
    clearTimeout(this.minuteur); this.oublierReprise(); clearInterval(this.boucle); for (const o of this.horloges || []) clearTimeout(o.m);
    const r = this.reglages || this.toz, garde = {};
    for (const k of Object.keys(this)) {
      if (this.communs.has(k)) continue;
      if (r && this[k] === r) garde[k] = r;
      if (k !== 'cle' && (k !== 'plan' || k in suivant)) delete this[k];
    }
    this.reglagesDesJeux[this.jeu] = garde;
  }
  regler(o) {
    // Le rythme, la musique et la voix se changent à tout moment ; le reste, avant le départ.
    if (o.rythme in RYTHMES) this.options.rythme = o.rythme;
    if (typeof o.musique === 'boolean') this.options.musique = o.musique;
    if (typeof o.voix === 'boolean') this.options.voix = o.voix;
    if (['social', 'immersif'].includes(o.ecran)) { this.options.ecran = o.ecran; this.pf.db.reglage('ecran', o.ecran); }
    if (typeof o.relief === 'boolean') this.options.relief = o.relief;
    if ([0, 1, 2].includes(o.cris)) { this.options.cris = o.cris; this.pf.db.reglage('cris', o.cris); }
    if (Number.isInteger(o.timbre) && o.timbre >= -1 && o.timbre < 10) this.options.timbre = o.timbre;
    if ([0.85, 1, 1.15].includes(o.debit)) this.options.debit = o.debit;
    if ('timbre' in o || 'debit' in o) this.pf.db.reglage('voix', { timbre: this.options.timbre, debit: this.options.debit });
    reglerSon(this.pf.db, this.jeu, this.options, o);
    if (this.phase !== 'attente') return this.change();
    const J = Object.hasOwn(JEUX, o.jeu ?? '') ? JEUX[o.jeu] : o.jeu && this.pf.atelier && this.pf.atelier.fiche(o.jeu, this.hote);
    if (J) {
      if (J.max && this.joueurs.length > J.max) throw new Error(`${J.nom} se joue à ${J.max} au maximum.`);
      if (J.adultes && this.humains().some((j) => !j.majeur)) throw new Error(`${J.nom} est réservé aux majeurs.`);
      // Un jeu peut apporter sa propre classe (voir evasion.js et atelier/salon-cree.js) : le salon change alors de moteur, pas de joueurs.
      if (o.jeu !== this.jeu) this.options.style = sonDuJeu(this.pf.db, o.jeu, J).style;
      const neuf = o.jeu !== this.jeu; if (neuf) { this.oublierJeu(J.classe || Salon.prototype); this.depuis = Date.now(); }
      this.jeu = o.jeu; this.fiche = J.jeu ? J : null; Object.setPrototypeOf(this, J.classe || Salon.prototype); if (neuf) Object.assign(this, this.reglagesDesJeux[o.jeu]);
    }
    if (o.duree in CASES) this.options.duree = o.duree;
    if ([0, 1, 2].includes(o.ambiance)) {
      if (o.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur n’a pas confirmé être majeur : pas d’ambiance +18.');
      this.options.ambiance = o.ambiance;
    }
    if (typeof o.alcool === 'boolean') this.options.alcool = o.alcool;
    if (typeof o.corse === 'boolean') this.options.corse = o.corse;
    this.change();
  }

  // ---------- ce que chaque écran a le droit de voir ----------
  // Ce que voit l'accueil. `ouverte` : un nouveau venu peut encore entrer.
  resume() { return { id: this.id, jeu: this.jeu, nomJeu: JEUX[this.jeu].nom, phase: this.phase, creeA: this.creeA, ouverte: this.phase !== 'fin' && this.joueurs.length < Math.min(12, JEUX[this.jeu].max || 12), hote: this.nom(this.hote), joueurs: this.joueurs.map(({ nom, emoji }) => ({ nom, emoji })), ambiance: this.options.ambiance }; }
  vue(id) {
    const moi = this.joueur(id), f = this.defi, D = f && DEFIS[f.fam], jugee = ['resultat', 'manche', 'retour'].includes(this.phase), cache = this.phase === 'defi' && D.tempsCache, marge = this.phase === 'defi' && D.chrono ? MARGE * 1000 * TEMPO : 0;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX[this.jeu].nom, min: JEUX[this.jeu].min || 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options,
      reste: cache ? null : this.pause ? Math.max(0, this.pause.reste - marge) : this.finA ? Math.max(0, this.finA - marge - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, nbCases: this.nbCases, plateau: this.plateau, actif: this.actif, parole: this.parole, lance: this.lance, folie: this.folie || null, oeufs: this.oeufs, evt: this.evt, verres: this.verres, offre: this.offre, plafond: this.plafond(), attaques: this.attaques.map((a) => a.c), piege: this.piege,
      regles: this.regles.map(({ nom, texte }) => ({ nom, texte })), evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, mouvement: j.bot || !!j.mouvement, cartes: j.cartes.length, bouclier: j.bouclier, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(MALUS.corse.serie, 1 + j.serie) : 1,
        portrait: portrait(j.profil).titre, repondu: !!(f && f.reps[j.id]), pret: !!(this.prets && this.prets.has(j.id)), cote: f ? f.cotes[j.id] : null })),
      moi: moi ? { id, mouvement: !!moi.mouvement, pos: moi.pos, cartes: moi.cartes, double: moi.double, pipe: moi.pipe, bouclier: moi.bouclier, brouillard: moi.brouillard, plaisir: f ? f.plaisir[id] || 0 : 0 } : null,
      defi: f ? { fam: f.fam, nom: D.nom, icone: D.icone, consigne: this.consigne(D), monte: this.monte(D, f.manche + (this.phase === 'manche' ? 1 : 0)), enjeu: this.enjeu(), piege: !!f.piege, direct: !!D.direct, geste: !!D.synchro, essai: D.essai || null, chrono: !!D.chrono, social: !!f.social, ecoule: this.phase === 'defi' ? Math.max(0, (this.pause ? this.pause.a : Date.now()) - this.debutDefi) : 0, format: D.formats || D.collectif ? f.format : null, manche: f.manche, total: f.total, participants: f.participants, equipes: f.equipes, joue: f.participants.includes(id), pari: f.paris[id] || null, parieurs: Object.keys(f.paris).length,
        cumul: Object.fromEntries(Object.entries(f.cumul).map(([i, c]) => [i, c.ok])), public: ['intro', 'depart'].includes(this.phase) ? {} : f.d.public, prive: moi && !['intro', 'depart'].includes(this.phase) ? f.d.prive[id] || null : null, rep: moi ? f.reps[id] || null : null } : null,
      resultat: jugee ? this.resultat : null,
      mutation: this.phase === 'mutation' ? { ...this.mutation, choix: this.mutation.choix.map(({ nom, texte }) => ({ nom, texte })) } : null,
      nouvelle: this.phase === 'regle' ? { regle: this.nouvelle, morte: this.morte, ia: this.mutation.ia, folie: FOLIES[this.folie], pousse: this.pousse, jauge: this.jauge } : null,
      classement: this.phase === 'fin' ? this.classement : null, arrivee: !!this.arrivees,
    };
  }
}
export { validerRegle };
