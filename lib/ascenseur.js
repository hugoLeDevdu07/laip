// L'ascenseur : dix étages à descendre, une seule commande, fermer la porte. Chaque téléphone joue sa propre descente, à la première personne.
// Les étages viennent de public/ascenseur-monde.js, partagé avec les écrans : le téléphone annonce à quel instant il a fermé, le serveur juge.
import { classer, JEUX, Salon } from './salon.js';
import { decider } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import '../public/ascenseur-monde.js';

const A = globalThis.AscenseurMonde, TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 150, normal: 240, long: 360 };
// Marge laissée au retardataire, en proportion du niveau normal (équilibre chiffré par outils/ascenseur-mesures.js).
const NIVEAUX = { doux: 1.35, normal: 1, feroce: 0.8 };
// Au niveau « doux », pas de pièges : le tirage est marqué « calme ».
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += Math.random(); return s - 6; };
const vierge = () => ({ a: 0, etage: A.HAUT, etat: 'attend', bord: 0, depuis: 0, sauves: 0, finies: 0, morts: 0, meilleur: 0, plusBas: A.HAUT, oses: 0, possibles: 0, frisson: null, tueurs: {}, dernier: null });

export class Ascenseur extends Salon {
  get reglages() { return (this.ascenseur ||= { niveau: 'adapte' }); }
  // Seul, pas de sonnerie : on descend autant qu'on veut et on vise son record.
  get libre() { return this.seul; }
  regler(o) {
    if (this.phase === 'attente' && (o.niveau in NIVEAUX || o.niveau === 'adapte')) this.reglages.niveau = o.niveau;
    super.regler(o);
  }
  entrer(c) {
    const neuf = !this.joueur(c.id); super.entrer(c);
    if (neuf && this.phase === 'jeu') { if (this.seul) this.sonner(); this.embarquer(this.joueur(c.id)); this.change(); }
  }
  // Un deuxième joueur rejoint une descente en solo : la partie devient une course, avec sa sonnerie.
  sonner() { this.seul = false; this.minuter(DUREES[this.options.duree], this.sonnerie); }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) { clearInterval(this.boucle); this.minuter(3, this.finir); } } }
  marge() {
    const n = this.reglages.niveau; if (n in NIVEAUX) return NIVEAUX[n];
    // Adapté : d'après la part de descentes que ces joueurs terminent, toutes soirées confondues. La même marge pour tous, sinon le classement ne voudrait rien dire.
    const v = this.humains().map((j) => { const p = j.profil.ascenseur; return p ? (p.finies + 2) / (p.finies + p.morts + 4) : 0.5; });
    const taux = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0.5;
    return Math.round(Math.max(0.8, Math.min(1.35, 1.1 + (0.55 - taux) * 0.8)) * 100) / 100;
  }
  // Les monstres qui ont déjà eu ces joueurs reviennent un peu plus souvent (trois fois au plus).
  poids() {
    const p = {}; for (const k in A.MONSTRES) { if (k === 'mannequin') continue; let n = 0; for (const j of this.humains()) n += (j.profil.ascenseur && j.profil.ascenseur.tueurs[k]) || 0; p[k] = Math.round(Math.min(3, 1 + n / Math.max(1, this.humains().length) * 0.4) * 100) / 100; }
    return p;
  }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 1; this.seul = this.joueurs.length === 1; this.verres = []; this.evenements = []; this.classement = null; this.prix = null;
    this.tirage = { graine: Math.floor(Math.random() * 2 ** 31), marge: this.marge(), poids: this.poids(), calme: this.reglages.niveau === 'doux' };
    for (const j of this.joueurs) Object.assign(j, { pos: 0, asc: vierge() });
    this.parole = 'Dixième étage. L’escalier est condamné.';
    this.allerA('annonce', this.seul ? 60 : 25, this.jouer);
  }
  jouer() {
    for (const j of this.joueurs) this.embarquer(j);
    if (this.seul) { clearTimeout(this.minuteur); this.finA = null; this.suite = null; this.allerA('jeu'); } else this.allerA('jeu', DUREES[this.options.duree], this.sonnerie);
    this.battreBots();
  }
  embarquer(j) { j.asc ||= vierge(); this.partir(j, j.asc.a + 1, 1200); }
  partir(j, a, delai = 0) { Object.assign(j.asc, { a, etage: A.HAUT, etat: 'porte', bord: 0, dernier: null, depuis: Date.now() + delai * TEMPO, debutEssai: Date.now(), horloge: 0, plan: null }); }
  // La sonnerie : ceux qui viennent de fermer la dernière porte ont une seconde pour que leur message arrive.
  sonnerie() { this.allerA('arret', 1.5, this.finir); }
  temps(j) { return (Date.now() - j.asc.depuis) / TEMPO; }

  // Le téléphone envoie { f: étage, a: essai, t: instant de l'appui }, { x: étage, a } si un monstre est entré, { go: essai } pour repartir du 10e.
  action(id, v) {
    const j = this.joueur(id), e = j && j.asc; if (!v || typeof v !== 'object' || !e || !['jeu', 'arret'].includes(this.phase)) return;
    if (this.pause) throw new Error('La partie est en pause.');
    if (v.go !== undefined) { if (v.go === e.a + 1 && ['mort', 'rdc'].includes(e.etat) && this.phase === 'jeu') { this.partir(j, v.go); this.change(); } return; }
    if (e.etat !== 'porte' || v.a !== e.a) return; // un message répété ou en retard : déjà compté
    if (v.x !== undefined) { if (v.x === e.etage) this.fermerPorte(j, 1e9); return; }
    if (v.f !== e.etage || !Number.isFinite(v.t) || v.t < 0) return;
    // Le téléphone tient sa propre horloge : on vérifie seulement qu'il n'a pas joué plus de temps qu'il ne s'en est écoulé.
    const horloge = e.horloge + v.t; if (horloge > (Date.now() - e.debutEssai) / TEMPO + 4000) throw new Error('Ton ascenseur va plus vite que le temps. On reprend à cet étage.');
    this.fermerPorte(j, Math.min(v.t, 1e6));
  }
  fermerPorte(j, t) {
    const e = j.asc, E = A.creerEtage(this.tirage, e.a, e.etage), b = A.bilan(E, t), p = j.bot ? null : (j.profil.ascenseur ||= { finies: 0, morts: 0, pic: 0, sauves: 0, tueurs: {} });
    e.dernier = { a: e.a, etage: e.etage, t: Math.round(Math.min(t, E.fin)), bord: b.bord, dehors: b.dehors, marge: Math.round(b.marge), mort: b.mort ? b.monstre : null, perdus: b.mort ? e.bord : 0 };
    // Le monstre monte avec celui qui a trop attendu : c'est le même choix, qui finit mal.
    if (p && (b.mort || b.possible)) decider(this, j, 'porte', ['ferme', 'attend'], b.mort || b.ose ? 'attend' : 'ferme', { etage: e.etage > 6 ? 'haut' : e.etage > 3 ? 'milieu' : 'bas', bord: e.bord });
    // pic : le record depuis les pièges (31 humains, dont 28 à garder au mieux si l'on compte bien les mordus). Les anciens champs « record » et « sommet », gagnés sur des descentes plus simples, seraient parfois imbattables. Le niveau doux n'en donne pas.
    if (b.mort) {
      e.etat = 'mort'; e.morts++; e.plusBas = Math.min(e.plusBas, e.etage); e.tueurs[b.monstre] = (e.tueurs[b.monstre] || 0) + 1; e.bord = 0; e.depuis = Date.now();
      if (p) { p.morts = p.morts * 0.97 + 1; p.tueurs[b.monstre] = (p.tueurs[b.monstre] || 0) + 1; apprendre(j.profil, 'adresse', 0.25); }
    } else {
      e.horloge += t + A.FERMETURE + A.DESCENTE; e.bord = Math.max(0, e.bord + b.bord);
      if (b.possible) { e.possibles++; e.oses += +b.ose; if (p) apprendre(j.profil, 'audace', b.ose ? 0.85 : 0.2); }
      if (e.frisson === null || b.marge < e.frisson) e.frisson = Math.round(b.marge);
      e.etage--; e.plusBas = Math.min(e.plusBas, e.etage); e.plan = null;
      if (!e.etage) {
        e.etat = 'rdc'; e.finies++; e.sauves += e.bord; j.pos = e.sauves; e.meilleur = Math.max(e.meilleur, e.bord); e.depuis = Date.now();
        if (p) { p.finies = p.finies * 0.97 + 1; p.sauves += e.bord; if (!this.tirage.calme) { e.nouveau = e.bord > (p.pic || 0); p.pic = Math.max(p.pic || 0, e.bord); } apprendre(j.profil, 'adresse', 0.9); }
      } else e.depuis = Date.now() + (A.FERMETURE + A.DESCENTE) * TEMPO;
    }
    if (p && e.etat !== 'porte') this.pf.db.memoriser(j.id, j.profil);
    this.change();
  }
  // ---------- joueurs IA ----------
  battreBots() {
    clearInterval(this.boucle);
    this.boucle = setInterval(() => this.proteger(() => {
      if (this.phase !== 'jeu') return clearInterval(this.boucle); if (this.pause) return;
      for (const j of this.joueurs) if (j.bot && j.asc) {
        const e = j.asc, t = this.temps(j);
        if (e.etat !== 'porte') { if (t > 3500) { this.partir(j, e.a + 1); this.change(); } continue; }
        const E = A.creerEtage(this.tirage, e.a, e.etage); e.plan ??= this.viser(j, E);
        if (t >= Math.min(e.plan, E.fin)) this.fermerPorte(j, e.plan >= E.fin ? 1e9 : e.plan);
      }
    }), Math.max(5, 100 * TEMPO));
  }
  // L'œil d'un joueur IA suit son adresse : il lit les indices, ou se fait avoir comme tout le monde.
  viser(j, E) {
    const T = j.profil.traits, h = A.humains(E).map((g) => g.t), der = h[h.length - 1], av = h[h.length - 2], m = E.tueur, voit = () => Math.random() < 0.3 + 0.5 * T.adresse.v, reflexe = () => 470 + gauss() * 110;
    const ose = Math.random() < T.audace.v * 1.1 - j.asc.bord * 0.012, erreur = gauss() * (250 - 90 * T.adresse.v) * (E.noir ? 1.3 : 1);
    let t = (!h.length ? E.fin - 1200 : ose || h.length < 2 ? (der + E.fin) / 2 : (av + der) / 2) - E.passe + erreur;
    if (m.faux && !voit()) t = Math.max(t, E.fin - m.mue + reflexe()); if (m.colle && !voit()) t = Math.max(t, m.colle + reflexe()); if (m.porte && !voit()) t = Math.max(t, E.fin - m.d + reflexe());
    if (m.statue && !voit() && Math.random() < 0.22) t = E.fin - A.NOIR + reflexe(); if (E.passe > A.PASSE && !voit()) t += (E.passe - A.PASSE) * 0.6;
    const p = E.gens.find((g) => g.passe); if (p && !voit()) t = Math.min(t, p.t - p.d * 0.36);
    return Math.max(200, Math.round(t));
  }

  // ---------- pause, départs, fin ----------
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) {
        const { reste, suite, a } = this.pause, duree = Date.now() - a; for (const j of this.joueurs) if (j.asc) { j.asc.depuis += duree; j.asc.debutEssai += duree; }
        if (reste === null) this.pause = null; else this.minuter(reste / 1000 / TEMPO, suite);
      } else { clearTimeout(this.minuteur); this.pause = { reste: this.finA ? Math.max(1000, this.finA - Date.now()) : null, suite: this.suite, a: Date.now() }; }
      return this.change();
    }
    if (this.phase === 'annonce') {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); }
      else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
      this.change();
    }
  }
  pret(id) {
    if (this.phase !== 'annonce' || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  prixDeLaSoiree() {
    const l = this.joueurs.filter((j) => j.asc), prix = [], max = (f) => l.reduce((m, j) => (f(j) > (m ? f(m) : 0) ? j : m), null);
    let j = max((x) => x.asc.meilleur); if (j) prix.push({ icone: '🏆', id: j.id, texte: `plus belle descente : ${s1(j.asc.meilleur, 'personne')} d’un coup` });
    j = l.filter((x) => x.asc.frisson !== null).sort((a, b) => a.asc.frisson - b.asc.frisson)[0]; if (j) prix.push({ icone: '😱', id: j.id, texte: `porte la plus juste : le monstre à ${(j.asc.frisson / 1000).toFixed(2).replace('.', ',')} s` });
    j = max((x) => x.asc.morts); if (j) { const t = Object.entries(j.asc.tueurs).sort((a, b) => b[1] - a[1])[0][0]; prix.push({ icone: '🚪', id: j.id, texte: `meilleur hôte : ${s1(j.asc.morts, 'monstre')} à bord, surtout ${A.MONSTRES[t].nom}` }); }
    return prix;
  }
  detail(e) { return e.finies || !e.a ? `${s1(e.finies, 'descente')} réussie${e.finies > 1 ? 's' : ''}` + (e.morts ? `, ${s1(e.morts, 'monstre')}` : '') : `jamais sorti, au mieux ${e.plusBas ? 'étage ' + e.plusBas : 'le rez-de-chaussée'}`; }
  lecon(e) {
    if (e.finies && !e.morts) return `a sauvé ${s1(e.sauves, 'personne')} sans laisser entrer un seul monstre`;
    if (e.finies) return `a sauvé ${s1(e.sauves, 'personne')}, et perdu ${s1(e.morts, 'cabine')}`;
    if (e.morts) return `tient la porte aux monstres : ${s1(e.morts, 'invité')} de trop`;
    return 'a regardé les étages passer';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = null;
    for (const j of this.joueurs) j.asc ||= vierge();
    // À égalité d'humains sauvés, être descendu plus bas départage ceux qui ne sont jamais sortis.
    const note = (j) => j.asc.sauves * 100 + (j.asc.finies ? 50 : A.HAUT - j.asc.plusBas), places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, note(j)])));
    const pire = Math.max(...Object.values(places)); this.verres = []; this.evenements = [];
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = j.bot ? null : this.lecon(j.asc), place = places[j.id];
      if (!j.bot) {
        j.profil.parties++; if (place === 1 && this.joueurs.length > 1) j.profil.victoires++;
        j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length);
        // Seul le dernier paie, et personne si tout le monde est à égalité : une pénalité par partie, jamais plus.
        if (place === pire && pire > 1 && j.connecte) this.penaliser(j, 'dernier au rez-de-chaussée');
      }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: this.detail(j.asc), meilleur: j.asc.meilleur, record: j.bot ? null : (j.profil.ascenseur || {}).pic || 0 };
    });
    this.prix = this.prixDeLaSoiree(); this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const g = this.classement.filter((c) => c.place === 1);
    this.parole = this.seul ? 'Terminus' : !g[0].pos ? 'Personne n’est sorti de cet immeuble' : `${g.map((c) => c.nom).join(', ').replace(/, ([^,]*)$/, ' et $1')} ${g.length > 1 ? 'sauvent' : 'sauve'} le plus de monde`;
    this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.prix = null; for (const j of this.joueurs) j.asc = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), gele = this.pause && this.phase === 'jeu' ? this.pause.a : Date.now(), enJeu = ['annonce', 'jeu', 'arret'].includes(this.phase);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.ascenseur.nom, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, ascenseur: this.reglages, seul: this.phase === 'attente' ? this.joueurs.length === 1 : !!this.seul,
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: 1, parole: this.parole,
      humeur: ['annonce', 'jeu', 'arret'].includes(this.phase) ? 'bete' : null, lecture: this.lecture(), verres: this.verres, offre: null, plafond: 10, regles: [], evenements: [], duree: DUREES[this.options.duree],
      tirage: enJeu ? this.tirage : null, prix: this.phase === 'fin' ? this.prix : null, classement: this.phase === 'fin' ? this.classement : null,
      joueurs: this.joueurs.map((j) => { const e = j.asc; return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, record: (j.profil.ascenseur || {}).pic || 0, gorgees: j.gorgees, trinque: this.trinque(j), pret: !!(this.prets && this.prets.has(j.id)),
        asc: e && e.a ? { a: e.a, etage: e.etage, etat: e.etat, bord: e.bord, depuis: Math.round((gele - e.depuis) / TEMPO), sauves: e.sauves, finies: e.finies, morts: e.morts, meilleur: e.meilleur, nouveau: !!e.nouveau, dernier: e.dernier } : null }; }),
      moi: moi ? { id } : null, resultat: null,
    };
  }
  lecture() {
    if (this.phase === 'annonce') return 'L’ascenseur. ' + JEUX.ascenseur.regle;
    if (this.phase === 'fin') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return this.parole + '.' + (b.length ? ` ${b.join(', ')}.` : ''); }
    return this.phase === 'attente' ? null : '';
  }
}

JEUX.ascenseur = {
  section: 'frissons', nom: 'L’ascenseur', accroche: 'Dix étages à descendre, des gens à sauver, et des choses qui ne sont pas des gens. Ferme la porte à temps.', duree: 'De 1 à 12, 3 à 6 min', min: 1, familles: [], classe: Ascenseur.prototype,
  regle: 'À chaque étage, la porte s’ouvre toute seule. Laisse entrer les humains, et ferme avant qu’un monstre monte. Mais regarde bien : des monstres se cachent, d’autres ne font que passer, et des humains portent des masques. Un monstre à bord, tout est perdu et tu repars du dixième.',
};
