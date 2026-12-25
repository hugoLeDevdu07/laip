// Une partie d'un jeu créé dans l'atelier : attente → regles → cree → fin. Le jeu tourne dans le bac à sable ; ce salon l'anime et montre ses vues.
import { JEUX, Salon } from '../salon.js';
import { cle, decider } from '../paris.js';
import { Moteur } from './moteur.js';

// Garde-fou contre un jeu qui ne finirait jamais. Seul le temps joué compte : une longue partie choisie par la table va au bout, et une pause ne la raccourcit pas.
const DUREE_MAX = 75 * 60000;
export class SalonCree extends Salon {
  entrer(c) {
    if (!this.joueur(c.id)) {
      if (['regles', 'cree'].includes(this.phase)) throw new Error('Cette partie a déjà commencé. Attends la suivante.');
      if (this.fiche && this.fiche.adultes && !c.majeur) throw new Error('Ce jeu est réservé aux majeurs.');
      if (this.fiche && this.joueurs.length >= this.fiche.max) throw new Error(`Ce jeu se joue à ${this.fiche.max} au plus.`);
    }
    super.entrer(c);
  }
  demarrer() {
    if (this.phase !== 'attente') return;
    // Le créateur d'un jeu à l'essai a pu quitter la salle : le nouvel hôte n'y a pas droit seul, mais la table garde la fiche qu'on lui a ouverte.
    const f = this.pf.atelier.fiche(this.jeu, this.hote) || this.fiche; if (!f) throw new Error('Ce jeu n’est plus disponible.'); this.fiche = f;
    if (this.joueurs.length < f.min) throw new Error(`Il faut au moins ${f.min} joueurs. Ajoute des joueurs IA si besoin.`);
    if (this.joueurs.length > f.max) throw new Error(`Ce jeu se joue à ${f.max} au plus.`);
    if (f.adultes && this.humains().some((j) => !j.majeur)) throw new Error('Ce jeu est réservé aux majeurs.');
    Object.assign(this, { debut: Date.now(), vues: {}, verres: [], evenements: [], penalites: {}, decisions: {}, erreurJeu: null, vuesJSON: {} });
    this.moteur = new Moteur(true); const m = this.moteur;
    this.charge = m.charger(f.code.logique).then((r) => { this.cadence = r.cadence; }).catch((e) => { if (this.moteur === m) this.casser(e); });
    this.allerA('regles', Math.max(9, Math.min(90, 5 + (f.nom + f.regles.join(' ')).length / 13) + 12 * (f.besoins || []).length), this.jouer);
  }
  pret(id) { // chacun a lu les règles
    if (this.phase !== 'regles' || !this.joueur(id) || this.pause) return;
    this.prets.add(id); if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.jouer); } else this.change();
  }
  async jouer() {
    if (this.phase !== 'regles') return; const m = this.moteur; this.finA = null; clearTimeout(this.minuteur);
    await this.charge; if (this.moteur !== m || m.mort) return;
    try {
      const b = await m.appeler('creer', { graine: Math.floor(Math.random() * 2 ** 31), joueurs: this.joueurs.map((j) => ({ id: String(j.id), nom: j.nom, emoji: j.emoji, couleur: j.couleur, robot: j.bot })) });
      if (this.moteur !== m) return; this.phase = 'cree'; this.cle = ++this.numero; this.recevoir(b); this.change();
      this.horloge = Date.now(); this.joue = 0; this.vu = this.horloge; this.occupe = false; this.battement = setInterval(() => this.battre(m), Math.round(1000 / this.cadence));
    } catch (e) { if (this.moteur === m) this.casser(e); }
  }
  battre(m) {
    if (this.moteur !== m || this.phase !== 'cree') return clearInterval(this.battement);
    const t = Date.now(); if (this.pause) { this.horloge = this.vu = t; return; } this.joue += t - this.vu; this.vu = t; if (this.occupe) return;
    if (this.joue > DUREE_MAX) return this.conclure(true);
    const dt = Math.min(500, t - this.horloge); this.horloge = t; this.occupe = true;
    m.appeler('tic', { dt }).then((b) => { this.occupe = false; if (this.moteur === m) this.recevoir(b); }).catch((e) => { this.occupe = false; if (this.moteur === m) this.casser(e); });
  }
  action(id, a) {
    if (this.phase !== 'cree' || this.pause || !this.joueur(id) || a === undefined || JSON.stringify(a).length > 4000) return;
    const j = this.joueur(id), t = Date.now(); if (t - (j.actionA || 0) < 1000) { if (++j.actions > 40) return; } else { j.actionA = t; j.actions = 1; }
    const m = this.moteur;
    // En temps réel, l'image suivante part dans moins d'un dixième de seconde : on n'en envoie pas une de plus à tout le monde à chaque geste.
    const vif = this.cadence >= 8; return m.appeler('action', { id: String(id), a }).then((b) => { if (this.moteur === m) this.recevoir(b, vif); }).catch((e) => { if (this.moteur === m) this.casser(e); });
  }
  recevoir(b, discret) {
    if (this.phase !== 'cree') return;
    if (b.vues) this.vues = b.vues; let verres = false;
    for (const p of b.penalites) { // au plus une pénalité toutes les 20 secondes et dix par personne
      const j = this.joueurs.find((x) => String(x.id) === p.id), q = j && !j.bot && (this.penalites[j.id] ||= { n: 0, t: 0 }); if (!q || q.n >= 10 || Date.now() - q.t < 20000) continue;
      q.n++; q.t = Date.now(); j.serie = 0; this.penaliser(j, p.motif); verres = true;
    }
    for (const c of b.choix || []) { // soixante par personne et par partie : au-delà, le jeu note des gestes, pas des choix
      const j = this.joueurs.find((x) => String(x.id) === c.id); if (!j || j.bot || !c.quoi.trim() || (this.decisions[j.id] = (this.decisions[j.id] || 0) + 1) > 60) continue;
      const qui = (x) => { const k = this.joueurs.find((y) => String(y.id) === x); return k ? cle(k) : x; }; // un joueur désigné garde le même nom d'une partie à l'autre
      decider(this, j, `${this.fiche.jeu}:${c.quoi.trim()}`, [...new Set(c.options.map(qui))], qui(c.valeur));
    }
    if (b.fini) return this.conclure(false, b.scores);
    if (verres) this.change(); else if (!discret) this.pf.trame(this, (f) => this.trame(f.joueur));
  }
  // Un jeu créé ne code pas de réactions : LAIP montre la barre quand la vue du joueur porte un bilan. Dans du JSON, un guillemet de texte est échappé : ce motif ne peut être qu'un vrai champ.
  peutReagir(id) {
    if (this.phase !== 'cree') return this.phase === 'fin' && !!this.joueur(id);
    return !this.pause && !!this.joueur(id) && /"bilan":\{|"phase":"resultat"/.test(this.vues[String(id)] || '');
  }
  trame(id) { const moi = this.joueur(id); return { type: 'trame', salon: this.id, moi: moi ? String(id) : null, vue: this.vues[moi ? String(id) : 'tele'] || null, reagir: this.peutReagir(id) }; }
  casser(e) {
    console.log(`Jeu créé « ${this.fiche.nom} » : ${e.message}`); this.pf.atelier.plainte(this.fiche.jeu, e.message);
    this.erreurJeu = 'Le jeu a planté. Son créateur peut le faire réparer dans l’atelier.'; this.conclure(true);
  }
  async conclure(coupe, scores) {
    if (['fin', 'attente'].includes(this.phase) || this.conclut) return; this.conclut = true; clearInterval(this.battement); clearTimeout(this.minuteur);
    const m = this.moteur; if (!scores && m && !m.mort && this.phase === 'cree') scores = await m.appeler('scores', {}).then((r) => r.scores).catch(() => null);
    this.eteindre(); this.conclut = false;
    const s = (j) => (scores && scores[String(j.id)]) || 0, tri = [...this.joueurs].sort((a, b) => s(b) - s(a)); let place = 0;
    this.sansScore = !scores;
    this.classement = tri.map((j, i) => { if (!i || s(j) !== s(tri[i - 1])) place = i + 1; const c = { id: j.id, nom: j.nom, emoji: j.emoji, bot: j.bot, pos: Math.round(s(j) * 10) / 10, place, lecon: null }; if (!j.bot && scores) { j.profil.parties++; if (place === 1) j.profil.victoires++; } return c; });
    if (scores && this.joueurs.length) { this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: 1, regles: [], classement: this.classement }); }
    this.defi = null; this.allerA('fin', 900, this.fermer);
  }
  finir() { if (this.phase !== 'attente') return this.conclure(true); }
  eteindre() { clearInterval(this.battement); const m = this.moteur; this.moteur = null; if (m) m.fermer(); }
  fermer() { this.eteindre(); super.fermer(); }
  sortir(id) {
    const j = this.joueur(id); if (!j) return; this.joueurs = this.joueurs.filter((x) => x !== j); const h = this.humains(); if (!h.length) return this.fermer();
    if (this.hote === id) this.hote = (h.find((x) => x.connecte) || h[0]).id;
    if (this.phase === 'cree') { const m = this.moteur; m.appeler('depart', { id: String(id) }).then((b) => { if (this.moteur === m) this.recevoir(b); }).catch((e) => { if (this.moteur === m) this.casser(e); }); if (this.joueurs.length < Math.min(2, this.fiche.min)) this.conclure(true); }
    this.change();
  }
  presence(id, oui) {
    const j = this.joueur(id); if (!j || j.connecte === oui) return; j.connecte = oui;
    // Tout le monde a posé son téléphone : le jeu attend.
    if (this.phase === 'cree') { const vides = !this.humains().some((x) => x.connecte); if (vides && !this.pause) { this.pause = { auto: true }; } else if (oui && this.pause && this.pause.auto) this.pause = null; }
    this.change();
  }
  basculerPause() { if (this.phase === 'regles') return super.basculerPause.call(this); if (this.phase !== 'cree') return; this.pause = this.pause ? null : { main: true }; this.horloge = Date.now(); this.change(); }
  rejouer() { this.eteindre(); super.rejouer(); Object.assign(this, { vues: {}, erreurJeu: null, fiche: this.pf.atelier.fiche(this.jeu, this.hote) || this.fiche }); }
  resume() { const f = this.fiche; return { id: this.id, jeu: this.jeu, nomJeu: f.nom, icone: f.icone, ambianceJeu: f.ambiance, phase: this.phase, creeA: this.creeA, ouverte: this.phase === 'attente' && this.joueurs.length < Math.min(12, f.max), hote: this.nom(this.hote), joueurs: this.joueurs.map(({ nom, emoji }) => ({ nom, emoji })), ambiance: f.adultes ? 2 : this.options.ambiance }; }
  vue(id) {
    const moi = this.joueur(id), f = this.fiche;
    return { id: this.id, jeu: this.jeu, nomJeu: f.nom, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, cree: { id: f.jeu, version: f.version, nom: f.nom, icone: f.icone, accroche: f.accroche, ambiance: f.ambiance, regles: f.regles, min: f.min, max: f.max, duree: f.duree, createur: f.createur, adultes: f.adultes, social: f.social === true, besoins: f.besoins || [], vif: (this.cadence || 5) >= 8 },
      reste: this.phase === 'regles' && this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, humeur: this.phase === 'cree' && !(f.besoins || []).includes('micro') ? 'defi' : null, // un micro ouvert n'entendrait que la musique
       lecture: this.phase === 'regles' ? f.nom + '. ' + f.regles.join(' ') : this.phase === 'cree' ? '' : null,
      regles: [], evenements: [], verres: this.verres, offre: null, plafond: 10, parole: '', defi: null, resultat: null,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: 0, connecte: j.connecte, gorgees: j.gorgees, trinque: this.trinque(j), pret: !!(this.prets && this.prets.has(j.id)), portrait: j.bot ? 'joueur IA' : 'prêt à jouer' })),
      moi: moi ? { id, cartes: [] } : null, trame: this.phase === 'cree' ? this.trame(id) : null, classement: this.phase === 'fin' ? this.classement : null, erreurJeu: this.erreurJeu || null, sansScore: !!this.sansScore };
  }
}
export { JEUX };
