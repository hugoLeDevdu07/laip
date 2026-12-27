// Bébé Monstre : un seul téléphone passe de main en main, et un monstre dort dedans. On gagne ou on perd ensemble.
// Ici : le berceau, les trois tiers de la nuit, les pénalités, les médailles et ce que voient les écrans. La nuit elle-même est dans bebe-monde.js, les gestes dans public/bebe-corps.js.
import { JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { Monde, DOUDOUS } from './bebe-monde.js';

const G = globalThis.BebeRegles, TEMPO = +process.env.PARTY_TEMPO || 1, SILENCE = 4500; // sans nouvelles du berceau pendant ce temps, en millisecondes, la nuit s'arrête et l'attend
const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Une médaille par façon d'aider, jamais de classement entre parents. note : ce qui départage, ou null si elle n'a pas de sens pour ce joueur.
const MEDAILLES = [
  { icone: '🍼', nom: 'La super nounou', note: (x) => (x.faits >= 1 ? x.faits + x.oses * 0.1 : null), dit: (x) => pl(x.faits, 'soin') + (x.faits > 1 ? ' réussis' : ' réussi') },
  { icone: '🧤', nom: 'Les mains de velours', note: (x) => (x.porte >= 2 && x.secoue < 40 * x.porte ? -x.secoue / x.porte : null), dit: () => 'le bébé n’a rien senti' },
  { icone: '⚡', nom: 'Le gardien de nuit', note: (x) => (x.calmes >= 2 ? -x.delais / x.calmes : null), dit: (x) => `${pl(x.calmes, 'bruit')} calmé${x.calmes > 1 ? 's' : ''} en ${(x.delais / x.calmes).toFixed(1).replace('.', ',')}\u00a0s` },
  { icone: '🌙', nom: 'La berceuse', note: (x) => (x.crises >= 8 && x.berce / x.crises > 0.35 ? x.berce / x.crises : null), dit: (x) => `${Math.round(x.berce / x.crises * 100)}\u00a0% dans le rythme` },
];

export class Bebe extends Salon {
  get reglages() { return (this.dodo ||= { sommeil: 'normal', oreille: true, berceau: null }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(G.SOMMEILS, o.sommeil ?? '')) r.sommeil = o.sommeil; if (o.berceau !== undefined && this.humains().some((j) => j.id === o.berceau)) r.berceau = o.berceau; }
    if (typeof o.oreille === 'boolean') { r.oreille = o.oreille; if (this.monde) this.monde.oreille = o.oreille; } super.regler(o);
  }
  // Le téléphone qui sert de berceau : celui qu'on a choisi, sinon celui de l'hôte.
  aQui() { const h = this.humains(), v = h.find((j) => j.id === this.reglages.berceau && j.connecte); return (v || h.find((j) => j.id === this.hote && j.connecte) || h.find((j) => j.connecte) || h[0] || {}).id ?? null; }
  dossier(j) { return (j.profil.bebe ||= { nuits: 0, gagnees: 0 }); }
  pourLeMonde(j) { return { id: j.id, bot: j.bot, vif: j.bot ? Math.max(0.2, Math.min(0.75, 0.45 + (j.profil.traits.adresse.v - 0.5) * 0.5)) : 0.5, la: () => { const x = this.joueur(j.id); return !!x && (x.bot || x.connecte); } }; }
  entrer(c) { const neuf = !this.joueur(c.id); super.entrer(c); if (this.monde && neuf) this.monde.entrer(this.pourLeMonde(this.joueur(c.id))); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; if (this.monde && this.joueur(id)) this.monde.sortir(id); super.sortir(id); }
  presence(id, oui) { super.presence(id, oui); const x = oui && this.monde && this.monde.de(id); if (x && x.absent) { x.absent = false; this.monde.revoir(); } }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return; if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    const n = this.humains().length; this.debut = Date.now(); this.manche = 0; this.issue = null; this.offre = null; this.resultat = null; this.evenements = []; this.verres = []; this.egare = false;
    this.monde = new Monde({ joueurs: this.joueurs.map((j) => this.pourLeMonde(j)), berceau: this.aQui(), soins: G.soins(this.options.duree, n), sommeil: this.reglages.sommeil, oreille: this.reglages.oreille }); this.monde.ambiance = this.options.ambiance;
    for (const j of this.joueurs) j.pos = 0; this.parole = `${this.monde.visage.nom} s’est endormi. Ne le réveillez pas.`; this.allerA('annonce', 75, this.coucher);
  }
  coucher() { if (!this.monde.porteurs().length) return this.finir(); this.verres = []; this.offre = null; this.resultat = null; clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.monde.commencer(); this.vuA = Date.now(); this.egare = false; this.eVu = null; this.allerA('jeu'); this.lancerBoucle(); }
  lancerBoucle() { clearInterval(this.boucle); this.dernier = performance.now(); this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO)); }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    // Le berceau ne répond plus : écran éteint, appel, page fermée. Le bébé attend, et un autre téléphone peut prendre la suite.
    const b = this.joueur(m.berceau), perdu = !b || !b.connecte || Date.now() - this.vuA > SILENCE * Math.max(1, TEMPO); if (perdu !== this.egare) { this.egare = perdu; this.egareA = Date.now(); this.change(); } if (perdu) { if (!this.humains().some((j) => j.connecte) && Date.now() - this.egareA > 240000) this.finir(); return; }
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0); if (m.neuf) { m.neuf = false; const k = `${m.e} ${m.tour} ${m.reveils.length}`; if (k !== this.eVu) { this.eVu = k; this.cle = ++this.numero; } this.change(); }
    if (m.fini) { clearInterval(this.boucle); if (m.fini === 'chapitre') this.compter(); else this.cloturer(); }
  }
  trame(ev) { return { type: 'trame', ...this.monde.trame(ev) }; }
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; this.vuA = Date.now(); this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: 0 }; } }
    else if (['annonce', 'bilan'].includes(this.phase)) { if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; } }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    // Entre deux tiers de la nuit, le téléphone d'un joueur est dans la poche ou dans les mains d'un autre : le berceau suffit.
    if (this.phase === 'bilan' && !this.issue && id === this.monde.berceau || this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // Tout est en nombres. Le berceau, à moi seul : { b: 1, … } (voir berceauDit), { k: 1, g, t, m } ce qu'il sait mesurer, { c, s } la carte choisie, { z: 1 } la personne attendue n'est pas là.
  // Les autres : { r } comme il berce, { n } le bruit calmé. Tous : { q: 1 } mon téléphone devient le berceau.
  action(id, v) {
    const j = this.joueur(id), m = this.monde; if (!v || typeof v !== 'object' || !j || !m) return; for (const k in v) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) return;
    if (v.q === 1) { if (!j.bot && (this.phase === 'annonce' && !this.prets.has(m.berceau) || this.phase === 'jeu' && this.egare)) { m.berceau = id; m.sait = { gestes: false, tour: false, micro: false }; this.reglages.berceau = id; this.vuA = Date.now() + 4000; if (['choix', 'soin'].includes(m.e)) { m.proposer(); this.eVu = null; } this.change(); } return; }
    if (this.pause) return; const berceau = id === m.berceau;
    if (berceau && v.k === 1) { m.sait = { gestes: v.g === 1, tour: v.t === 1, micro: v.m === 1 }; return; }
    if (this.phase !== 'jeu') return; if (berceau) this.vuA = Math.max(this.vuA, Date.now());
    if (v.r !== undefined) { m.berceDit(id, v.r); if (v.v !== undefined && berceau) m.berceauDit({ v: v.v }); return; } if (v.n !== undefined) { m.calmer(id, v.n); return; } if (!berceau || this.egare) return;
    // Deux envois peuvent se doubler sur le Wi-Fi : le plus vieux ne compte plus.
    if (v.i !== undefined) { if (v.i <= (this.iVu || 0) && this.iVu - v.i < 1e6) return; this.iVu = v.i; }
    if (v.b === 1) { m.berceauDit(v); return; } if (v.c !== undefined && v.s === m.tour) { m.choisir(v.c === 1 ? 1 : 0); return; } if (v.z === 1) m.absente();
  }

  // ---------- résultats ----------
  // Une pénalité au plus par tiers de la nuit, pour une faute précise et une personne précise : qui a le plus pesé dans un réveil. La salle entière, le soleil ou un peu de tout ne coûtent rien à personne.
  punir() {
    const l = this.monde.reveils.filter((x) => !x.puni && x.id !== null && this.joueur(x.id) && !this.joueur(x.id).bot).sort((a, b) => b.part - a.part); for (const x of this.monde.reveils) x.puni = true;
    if (l.length && this.humains().length > 1) this.penaliser(this.joueur(l[0].id), G.motif(l[0]));
  }
  causes(chapitre) { return this.monde.reveils.filter((x) => chapitre === undefined || x.chapitre === chapitre).slice(-5).map((x) => ({ texte: G.cause(x, x.id !== null && this.joueur(x.id) ? this.nom(x.id) : null), id: x.id })); }
  compter() {
    const m = this.monde, c = m.chapitre - 1, n = m.reveils.filter((x) => x.chapitre === c).length; this.verres = []; this.evenements = []; this.offre = null; this.manche = m.chapitre; this.punir();
    this.resultat = { chapitre: c, reveils: n, causes: this.causes(c), doudous: m.doudous, suite: G.CHAPITRES[m.chapitre], titre: n ? `Il est ${G.CHAPITRES[c].a} : ${pl(n, 'réveil')}` : `Il est ${G.CHAPITRES[c].a}, et il n’a rien entendu`, sousTitre: m.doudous === DOUDOUS ? 'Ses trois doudous sont là.' : m.doudous === 1 ? 'Il ne lui reste qu’un doudou.' : 'Il lui reste deux doudous.', lignes: Object.fromEntries(this.joueurs.map((j) => [j.id, { ok: !m.reveils.some((x) => x.chapitre === c && x.id === j.id), neutre: !n }])) };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 16, this.coucher);
  }
  cloturer() {
    const m = this.monde, gagne = m.fini === 'gagne', ici = m.j.filter((x) => this.joueur(x.id)), humains = this.humains().filter((j) => j.connecte); this.issue = m.fini; this.verres = []; this.evenements = []; this.offre = null; this.manche = 3; this.punir();
    const medailles = MEDAILLES.map((M) => { const l = ici.map((x) => [M.note(x), x]).filter((x) => x[0] !== null).sort((a, b) => b[0] - a[0]); return l.length ? { id: l[0][1].id, icone: M.icone, nom: M.nom, dit: M.dit(l[0][1]) } : null; }).filter(Boolean), as = medailles[0] && this.joueur(medailles[0].id);
    if (gagne && as && !as.bot && as.connecte && humains.length >= 3) this.offre = { id: as.id };
    const D = this.pf.db.reglage('bebe') || {}, cleT = `${this.options.duree} ${this.reglages.sommeil}`, avant = D[cleT], n = m.reveils.length, record = gagne && (avant === undefined || n < avant.n); if (record) this.pf.db.reglage('bebe', { ...D, [cleT]: { n } });
    for (const x of ici) { const j = this.joueur(x.id); if (!j.bot && x.faits + x.rates > 1) apprendre(j.profil, 'adresse', x.faits / (x.faits + x.rates)); }
    this.resultat = { final: true, gagne, doudous: m.doudous, reveils: n, medailles, causes: this.causes(), record: record && avant ? avant.n : null, meilleur: !record && avant ? avant.n : null, heure: Math.round(m.heure), lignes: Object.fromEntries(this.joueurs.map((j) => [j.id, { ok: gagne, texte: this.lecon(j) }])),
      titre: gagne ? (n ? 'Bonjour, petit monstre !' : 'Une nuit parfaite !') : 'Il est bien réveillé', sousTitre: gagne ? `${n ? pl(n, 'réveil') : 'Pas un seul réveil'}, ${m.doudous === DOUDOUS ? 'et ses trois doudous sont là' : m.doudous === 2 ? 'et il lui reste deux doudous' : 'et il lui reste un doudou'}.` : `Il était ${G.heure(m.heure)}. Plus de doudou pour le consoler : personne ne dormira cette nuit.` };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 26, this.finir);
  }
  lecon(j) { const x = this.monde && this.monde.de(j.id); if (!x) return 'a dormi dans la voiture'; if (x.coupable > 1) return `a réveillé le bébé ${x.coupable} fois`; const l = [[x.faits, `a réussi ${pl(x.faits, 'soin')}`, 1], [x.calmes * 0.8, `a calmé ${pl(x.calmes, 'bruit')}`, 1], [x.crises > 8 ? x.berce / x.crises * 3 : 0, 'a bercé comme la lune', 1.8]].filter((y) => y[0] >= y[2]).sort((a, b) => b[0] - a[0]); return l.length ? l[0][1] : x.coupable ? 'a réveillé le bébé une fois' : 'a veillé en silence'; }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c); o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = null; this.oublierReprise(); this.offre = null; this.verres = []; const gagne = this.issue === 'gagne';
    // Un jeu d'équipe : tout le monde gagne, ou personne.
    this.classement = this.joueurs.map((j) => {
      const l = this.lecon(j); j.pos = gagne ? 1 : 0; if (!j.bot) { const d = this.dossier(j); d.nuits++; if (gagne) d.gagnees++; j.profil.parties++; if (gagne) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place: gagne ? 1 : 2, lecon: l };
    });
    this.dormeur = this.monde ? this.monde.visage : null; this.monde = null; this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    this.resultat = null; this.parole = gagne ? 'Tout le monde a gagné' : 'Le bébé a gagné'; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; this.issue = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, p = this.phase, scene = !!m && !['attente', 'fin'].includes(p), b = m ? m.berceau : null, jeu = p === 'jeu';
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.bebe.nom, min: 2, phase: p, cle: this.cle || 0, hote: this.hote, options: this.options, bebe: { sommeil: this.reglages.sommeil, oreille: this.reglages.oreille, berceau: m ? b : this.aQui() }, reste: jeu ? null : this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: 3, parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      micro: scene && id === b, // le berceau seul écoute, et rien ne sort de ce téléphone
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, mouvement: j.bot || !!j.mouvement, portrait: portrait(j.profil).titre, gagnees: (j.profil.bebe || {}).gagnees || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, mouvement: !!moi.mouvement } : null, resultat: p === 'bilan' ? this.resultat : null, classement: p === 'fin' ? this.classement : null, sauve: p === 'fin' || p === 'bilan' && this.issue ? this.issue === 'gagne' : null, dormeur: p === 'fin' ? this.dormeur : null,
      monde: scene ? { visage: m.visage, berceau: b, egare: jeu && this.egare, e: m.e, tour: m.tour, porteur: m.porteur, vers: m.vers ?? null, suivant: m.suivant, aube: !!m.final, soin: m.soin || null, cartes: m.e === 'choix' ? m.cartes.map((k) => ({ k, gain: Math.round(m.minutes(G.SOINS[k].rang) / 5) * 5 })) : null, secret: id === b && m.e === 'soin' ? m.secret : null, bilan: m.bilan || null, apres: m.e === 'apres' ? { ...m.apres } : null, cause: ['crise', 'apres'].includes(m.e) && m.reveils.length ? this.causes().pop().texte : null, taches: m.taches, bruits: m.bruits.map((x) => ({ n: x.n, id: x.id, k: x.k })), chapitre: Math.min(2, m.chapitre), doudous: m.doudous, reveils: m.reveils.length, bercer: m.N.bercer, trame: this.trame() } : null,
    };
  }
  humeur() { const p = this.phase, m = this.monde; return p === 'bilan' && this.issue ? (this.issue === 'gagne' ? 'fin' : 'bete') : p === 'jeu' ? (m && m.e === 'aube' ? 'fin' : m && m.chapitre > 1 ? 'plateau' : 'attente') : p === 'annonce' || p === 'bilan' ? 'attente' : null; }
  // La voix dit à qui passer le bébé : les mains sont occupées, et personne ne regarde son téléphone.
  lecture() {
    const p = this.phase, m = this.monde, r = this.resultat; if (p === 'attente') return null; if (p === 'fin') return this.parole + '.'; if (!m) return '';
    if (p === 'annonce') return `${m.visage.nom} dort dans le téléphone ${G.de(this.nom(m.berceau))}. Passez-le de main en main, sans le réveiller.`;
    if (p === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${r.titre}. ${b.length ? b.join(', ') + '. ' : ''}${r.final ? r.sousTitre : ''}`; }
    if (p !== 'jeu') return ''; if (m.e === 'passe') return m.final && m.final.length >= m.porteurs().length - 2 && m.te < 1 ? `Le soleil se lève. Un dernier câlin chacun ! ${this.nom(m.vers)}.` : `${this.nom(m.vers)} !`; if (m.e === 'crise') return 'Il ouvre un œil ! Tous debout, on berce et on chante !'; if (m.e === 'table') return 'Posez-le sur la table, et plus un bruit.'; return '';
  }
}

JEUX.bebe = {
  section: 'ensemble', nom: 'Bébé Monstre', icone: '🍼', accroche: 'Un seul téléphone passe de main en main, et un monstre dort dedans. Faites-lui faire son rot, bercez-le, faites taire la maison. S’il ouvre un œil, levez-vous tous et chantez.', duree: 'De 2 à 12, 6 à 10 min', min: 2, max: 12, musique: 'porcelaine', familles: [], classe: Bebe.prototype,
  regle: 'Tous ensemble, de 22 h à 7 h. Un seul téléphone sert de berceau : on se le passe doucement, et qui le tient lui donne un soin. Les autres gardent la maison : leur chien, leur réveil ou leur porte peuvent se mettre à faire du bruit. S’il ouvre un œil, tout le monde se lève, le berce au rythme de la lune et chante. Il a trois doudous : une berceuse ratée en coûte un.',
};
