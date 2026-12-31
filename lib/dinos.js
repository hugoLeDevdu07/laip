// L'Île qui écoute : un avion tombe sur une île déserte, la nuit, et l'île n'est pas déserte. On s'en échappe ensemble, en cinq chapitres, micro ouvert.
// Ici : les chapitres, la bobine qu'on rembobine quand tout le monde est tombé, les médailles, les pénalités et ce que voient les écrans. Les bêtes et les quêtes sont dans dinos-monde.js.
import { JEUX, Salon } from './salon.js';
import { apprendre, portrait } from './memoire.js';
import { Monde } from './dinos-monde.js';

const I = globalThis.DinosIle, TEMPO = +process.env.PARTY_TEMPO || 1, max = 8, SURSAUTS = ['oui', 'non'];
const pl = (n, mot, plusieurs) => `${n}\u00a0${n >= 2 ? plusieurs || mot + 's' : mot}`;
// Combien de fois la cassette se rembobine quand tout le monde est tombé. Calé par outils/dinos-mesures.js avec des joueurs maladroits et bavards.
export const BANDES = { doux: 2, normal: 1, feroce: 1 };
// Seul, personne ne vous relève : une bobine de plus.
export const bobines = (niveau, joueurs) => BANDES[niveau] + (joueurs === 1 ? 1 : 0);
const NEUF = { bruit: 0, attire: 0, voix: 0, releves: 0, poses: 0, pas: 0, chute: 0, pris: 0, fige: 0, tirs: 0, touches: 0, soins: 0, parle: 0 };
// Une médaille par façon d'aider, et deux pour rire. Jamais de classement : on s'échappe ensemble.
const MEDAILLES = [
  { icone: '🩹', nom: 'Le secouriste', note: (b) => (b.releves ? b.releves : null), dit: (b) => `${pl(b.releves, 'blessé')} remis debout` },
  { icone: '🎒', nom: 'Le porteur', note: (b) => (b.poses >= 2 ? b.poses : null), dit: (b) => `${b.poses} objets rapportés` },
  { icone: '🤫', nom: 'L’ombre', note: (b) => (b.pas > 60 ? 100 - b.bruit / b.pas * 100 : null), dit: (b) => `${Math.round(b.pas)}\u00a0m presque sans bruit` },
  { icone: '🗿', nom: 'La statue', note: (b) => (b.fige >= 4 ? b.fige : null), dit: (b) => `${Math.round(b.fige)}\u00a0s sans bouger, une bête à côté` },
  { icone: '🔫', nom: 'Le sang-froid', note: (b) => (b.touches ? b.touches / b.tirs + b.touches / 10 : null), dit: (b) => `${pl(b.touches, 'balle')} au but sur ${b.tirs}` },
  { icone: '📣', nom: 'Le mégaphone', note: (b) => (b.voix >= 2 ? b.voix : null), dit: (b) => `entendu ${b.voix} fois par les bêtes` },
  { icone: '🦴', nom: 'L’os à ronger', note: (b) => (b.pris + b.chute >= 2 ? b.pris + b.chute : null), dit: (b) => `mordu ${pl(b.pris + b.chute, 'fois', 'fois')}` },
];

export class Dinos extends Salon {
  get reglages() { return (this.ile ||= { niveau: 'normal', sursauts: 'oui' }); }
  regler(o) { if (this.phase === 'attente') { if (o.niveau in BANDES) this.reglages.niveau = o.niveau; if (SURSAUTS.includes(o.sursauts)) this.reglages.sursauts = o.sursauts; } super.regler(o); }
  plein() { if (this.joueurs.length >= max) throw new Error('L’Île qui écoute se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  // Un joueur qui part : l'ordinateur mène son personnage jusqu'à la fin du chapitre. Le dernier de la table continue seul.
  sortir(id) {
    if (['attente', 'fin'].includes(this.phase) || this.joueurs.length !== 2 || this.humains().length !== 2 || !this.joueur(id)) return super.sortir(id);
    this.joueurs = this.joueurs.filter((x) => x.id !== id); this.hote = this.joueurs[0].id; this.change();
  }
  dossier(j) { return (j.profil.dinos ||= { nuits: 0, evasions: 0 }); }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.issue = null; this.bandes = this.bandesTotal = bobines(this.reglages.niveau, this.joueurs.length); this.rembobine = 0; this.duree = 0; this.balles = {}; this.programme = I.VERSIONS[this.options.duree] || I.VERSIONS.normal; this.blesses = {};
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { ...NEUF } }); this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; if (!this.joueurs.length || this.issue) return this.finir();
    this.graine = Math.floor(Math.random() * 1e9); this.poser(); this.parole = this.C.titre;
    this.allerA('annonce', this.manche ? 26 : 60, () => this.allerA('decompte', 3.6, this.jouer));
  }
  get C() { return I.CHAPITRES[this.programme ? this.programme[this.manche] : 0]; }
  poser() {
    this.monde = new Monde({ chapitre: this.programme[this.manche], niveau: this.reglages.niveau, graine: this.graine, joueurs: this.joueurs.map((j) => ({ id: j.id, plaies: this.blesses[j.id] || 0, balles: this.balles[j.id] ?? (this.joueurs.length === 1 ? 3 : 2), bavard: j.bot ? 0.25 : 0, adresse: j.bot ? Math.max(0.3, Math.min(0.9, 0.6 + (j.profil.traits.adresse.v - 0.5) * 0.4)) : 0.6, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte || Date.now() - (x.gesteA || 0) > 75000 * TEMPO; } })) });
    for (const j of this.joueurs) j.gesteA = Date.now() + 20000; this.sursautA = 26 + Math.random() * 20; this.pf.evenement(this, { type: 'trame', raz: true });
  }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; for (const j of this.joueurs) j.gesteA = Date.now(); this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu', 'arret', 'bobine', 'evasion', 'perdu'].includes(this.phase); }
  lancerBoucle() { clearInterval(this.boucle); this.dernier = performance.now(); this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO)); }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle); for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r)); this.effrayer(m); const ev = m.ev; m.ev = []; for (const e of ev) if (e[0] === 'entendu') { const g = m.de(e[1]); g.dos.voix = (g.dos.voix || 0) + 1; }
    this.pf.trame(this, this.trame(m, ev), ev.length > 0); if (!m.fini) return; clearInterval(this.boucle); this.duree += m.t; this.allerA('arret', m.fini === 'passe' ? 2.4 : 3.4, m.fini === 'passe' ? this.compter : this.tomber);
  }
  // Un petit sursaut de temps en temps, quand tout est calme, pour une personne à la fois. Il fait toujours un grand bruit, qui couvre donc le cri du joueur.
  effrayer(m) {
    if (this.reglages.sursauts !== 'oui' || m.t < this.sursautA || m.fini) return; const l = m.debout().filter((g) => !g.auto && m.danger(g) > 16); if (!l.length) { this.sursautA = m.t + 6; return; }
    const g = l[Math.floor(Math.random() * l.length)]; m.masque = Math.max(m.masque, m.t + 2.2); m.dire('sursaut', g.id, Math.floor(Math.random() * 4)); this.sursautA = m.t + 45 + Math.random() * 40;
  }
  trame(m, ev = []) { return { type: 'trame', m: this.manche, w: this.rembobine, ...m.trame(ev) }; }
  // Tous à terre : la cassette se rembobine au début du chapitre, dans un lieu un peu différent. Plus de bobine : on ne retrouvera que le caméscope.
  tomber() {
    this.additionner(); if (this.bandes <= 0) { this.issue = 'perdu'; this.parole = 'Fin de la bande'; return this.allerA('perdu', 11, this.cloturer); }
    this.bandes--; this.rembobine++; this.blesses = {}; this.graine = Math.floor(Math.random() * 1e9); this.parole = 'On rembobine'; this.allerA('bobine', 6, () => { this.poser(); this.allerA('decompte', 3.6, this.jouer); });
  }
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; for (const j of this.joueurs) j.gesteA = Date.now(); this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: 0 }; } }
    else if (['annonce', 'decompte', 'bilan', 'bobine', 'evasion', 'perdu'].includes(this.phase)) { if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; } } this.change();
  }
  pret(id) { if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id); if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change(); }
  // Les gestes d'un téléphone : voir Monde.geste. n numérote la marche : une plus vieille que la dernière reçue ne compte plus.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.pause || this.phase !== 'jeu' || !this.monde) return; const j = this.joueur(id), g = this.monde.de(id); if (!j || !g) return; for (const k in v) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) return;
    if (v.vif || v.sec || v.jet || v.act) j.gesteA = Date.now(); if (v.n !== undefined) { if (j.cleGeste === this.cle && v.n <= j.nGeste) return; j.cleGeste = this.cle; j.nGeste = v.n; } this.monde.geste(g, v);
  }

  // ---------- résultats ----------
  additionner() { for (const g of this.monde.g) { const j = this.joueur(g.id); if (!j) continue; j.bilan ||= { ...NEUF }; for (const k in NEUF) j.bilan[k] += g.dos[k] || 0; } }
  // Une seule pénalité par chapitre : la voix que les bêtes ont suivie le plus souvent, deux fois au moins, et seulement si elle est seule en tête.
  punir() { const l = this.monde.g.filter((g) => { const j = this.joueur(g.id); return j && !j.bot && j.connecte; }).sort((a, b) => (b.dos.voix || 0) - (a.dos.voix || 0)); if (l.length < 2 || (l[0].dos.voix || 0) < 2 || (l[1].dos.voix || 0) >= l[0].dos.voix) return; this.penaliser(this.joueur(l[0].id), `les bêtes ont suivi ta voix ${l[0].dos.voix} fois`); }
  compter() {
    const m = this.monde, C = this.C, L = {}; this.additionner(); this.blesses = {}; const perdus = m.g.filter((g) => g.etat !== 'sorti'); for (const g of m.g) { this.balles[g.id] = g.balles; if (g.plaies > 1 || g.etat !== 'sorti') this.blesses[g.id] = 1; } // entre deux chapitres on souffle : une seule blessure reste aux plus touchés
    for (const j of this.joueurs) { const g = m.de(j.id); if (!g) { L[j.id] = { neutre: true, texte: 'entre au prochain chapitre' }; continue; } const d = g.dos; L[j.id] = { ok: g.etat === 'sorti', texte: g.etat !== 'sorti' ? 'traîné par les autres, blessé' : d.releves ? `a relevé ${pl(d.releves, 'blessé')}` : d.voix >= 2 ? `entendu ${d.voix} fois par les bêtes` : d.pris || d.chute ? `mordu ${pl(d.pris + d.chute, 'fois', 'fois')}, toujours là` : d.poses ? `a rapporté ${pl(d.poses, 'objet')}` : 'est passé sans un bruit' }; if (!j.bot && !g.auto) apprendre(j.profil, 'adresse', Math.max(0, 1 - (d.pris + d.chute) / 4)); }
    if (this.manche === this.programme.length - 1) { this.issue = 'gagne'; this.lignes = L; this.parole = 'Vous vous êtes échappés'; return this.allerA('evasion', 14, this.cloturer); }
    this.punir(); this.manche++; const s = Math.round(m.t); this.resultat = { chapitre: C.nom, manche: this.manche - 1, lignes: L, ok: true, secondes: s, titre: perdus.length ? 'Passés de justesse' : 'Tout le monde est passé', sousTitre: `${C.nom} : ${Math.floor(s / 60)}\u00a0min ${String(s % 60).padStart(2, '0')}. Prochain chapitre : ${this.C.titre.charAt(0).toLowerCase() + this.C.titre.slice(1)}.` };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 14, this.prochaine);
  }
  cloturer() {
    const gagne = this.issue === 'gagne', ici = this.joueurs.filter((j) => j.bilan), medailles = [], deja = (j) => medailles.filter((x) => x.id === j.id).length; this.verres = []; this.evenements = [];
    for (const M of MEDAILLES) { const l = ici.map((j) => [M.note(j.bilan), j]).filter((x) => x[0] !== null).sort((a, b) => b[0] - a[0] || deja(a[1]) - deja(b[1])); if (l.length) medailles.push({ id: l[0][1].id, icone: M.icone, nom: M.nom, dit: M.dit(l[0][1].bilan) }); }
    const G = this.pf.db.reglage('dinos') || {}, cle = `${this.programme.length} ${this.reglages.niveau}`, s = Math.round(this.duree), avant = G[cle], record = gagne && (avant === undefined || s < avant); if (record) this.pf.db.reglage('dinos', { ...G, [cle]: s }); const dit = (x) => `${Math.floor(x / 60)}\u00a0min ${String(x % 60).padStart(2, '0')}`;
    this.resultat = { final: true, gagne, medailles, duree: dit(s), record: record && avant !== undefined ? dit(avant) : null, meilleur: !record && avant !== undefined ? dit(avant) : null, chapitre: this.C.nom, atteint: this.manche + (gagne ? 1 : 0), rembobine: this.rembobine, lignes: Object.fromEntries(this.joueurs.map((j) => [j.id, { neutre: !j.bilan, ok: gagne, texte: this.lecon(j) }])),
      titre: gagne ? 'Échappés de l’île' : 'La cassette s’arrête ici', sousTitre: gagne ? `L’hélicoptère a décollé après ${dit(s)} de nuit.` : `Un pêcheur a retrouvé le caméscope sur la plage. Dernière image : ${this.C.nom.toLowerCase()}.` };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 30, this.prochaine);
  }
  lecon(j) {
    const b = j.bilan || NEUF, l = [[0.5, this.issue === 'gagne' ? 'a survécu à la nuit' : 'n’a pas quitté l’île']]; if (b.releves) l.push([b.releves * 3, `a relevé ${pl(b.releves, 'blessé')}`]); if (b.poses) l.push([b.poses * 1.4, `a rapporté ${pl(b.poses, 'objet')}`]); if (b.voix >= 2) l.push([b.voix, `entendu ${b.voix} fois par les bêtes`]); if (b.pris + b.chute >= 2) l.push([(b.pris + b.chute) * 1.1, `mordu ${b.pris + b.chute} fois`]); if (b.fige >= 5) l.push([b.fige / 4, `${Math.round(b.fige)}\u00a0s immobile devant une bête`]); if (b.pas > 60 && b.bruit / b.pas < 0.01) l.push([3, 'une vraie ombre']); if (b.touches) l.push([b.touches * 2, `${pl(b.touches, 'balle')} au but`]); if (b.soins) l.push([1, 's’est recousu tout seul']);
    return l.sort((x, y) => y[0] - x[0])[0][1];
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = []; const gagne = this.issue === 'gagne';
    this.classement = this.joueurs.map((j) => { const l = this.lecon(j); j.pos = gagne ? 1 : 0; if (!j.bot) { const d = this.dossier(j); d.nuits++; if (gagne) d.evasions++; j.profil.parties++; if (gagne) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); } return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place: gagne ? 1 : 2, lecon: l }; });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche + 1, regles: [], classement: this.classement }); this.resultat = null; this.parole = gagne ? 'Échappés de l’île' : 'Restés sur l’île'; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; this.issue = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, p = this.phase, scene = !['attente', 'fin'].includes(p) && !!m, C = this.C;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.dinos.nom, min: 1, phase: p, cle: this.cle || 0, hote: this.hote, options: this.options, dinos: this.reglages, reste: this.pause ? this.pause.reste : this.finA && p !== 'arret' && p !== 'jeu' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.programme && p !== 'attente' ? this.programme.length : (I.VERSIONS[this.options.duree] || I.VERSIONS.normal).length, parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: null, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      micro: scene, // le micro reste ouvert toute la nuit
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, evasions: (j.profil.dinos || {}).evasions || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id } : null, resultat: p === 'bilan' ? this.resultat : null, classement: p === 'fin' ? this.classement : null, gagne: p === 'fin' ? this.issue === 'gagne' : null, bandes: this.programme && p !== 'attente' ? { reste: this.bandes, total: this.bandesTotal } : null, issue: scene ? this.issue : null,
      monde: scene ? { ch: m.ch, graine: m.graine, n: m.g.length, ids: m.g.map((g) => g.id), w: this.rembobine, duree: Math.round(this.duree + m.t), trame: this.trame(m) } : null, chapitre: scene ? { nom: C.nom, titre: C.titre, mot: C.mot, but: C.but, regle: C.regle } : null,
    };
  }
  // Le jeu joue lui-même toute sa musique (dinos-sons.js) : elle suit les bêtes, et se tait quand il faut écouter.
  humeur() { return ['annonce', 'decompte', 'jeu', 'arret', 'bobine', 'evasion', 'perdu', 'bilan'].includes(this.phase) ? 'silence' : null; }
  lecture() {
    const p = this.phase, C = this.C, r = this.resultat; if (p === 'annonce') return `${this.manche ? '' : 'Vous êtes les seuls survivants. '}${C.titre}. ${C.mot} ${C.but} ${C.regle}`; if (p === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${r.titre}. ${b.length ? b.join(', ') + '. ' : ''}${r.final ? r.sousTitre : ''}`; }
    if (p === 'bobine') return 'Tout le monde est tombé. On rembobine.'; if (p === 'fin') return this.parole + '.'; return p === 'attente' ? null : '';
  }
}

JEUX.dinos = {
  section: 'frissons', nom: 'L’Île qui écoute', icone: '🦖', accroche: 'Votre avion s’est écrasé sur une île déserte, et la nuit, elle n’est pas déserte. Échappez-vous ensemble, caméscope au poing. Micro ouvert : les dinosaures entendent vraiment ce que tu dis.', duree: 'De 1 à 8, 10 à 25 min', min: 1, max, musique: 'horreur', familles: [], classe: Dinos.prototype,
  regle: 'Fouillez, réparez, et échappez-vous de l’île ensemble. Ton micro reste ouvert : si tu parles près d’un dinosaure, il vient te chercher. Accroupis-toi dans les fougères pour te cacher, et profite du tonnerre, qui couvre tout. Un raptor te tient ? Secoue ton téléphone. Blessé, tu boites ; à la troisième blessure, tu es perdu jusqu’au chapitre suivant. Tu as un pistolet et deux balles, mais toute l’île entend le coup. Si tout le monde tombe, la cassette se rembobine.',
};
