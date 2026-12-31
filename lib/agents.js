// Agents dormants : un jeu caché sous toute la soirée. On recrute dans une salle d'attente ordinaire, puis chacun retourne jouer à autre chose :
// la nuit (lib/agents-nuit.js) continue à côté des parties, sans occuper de salon. La révélation, elle, est de nouveau une partie comme les autres.
import { classer, JEUX, Salon } from './salon.js';
import { compter, majuscule, MISSIONS } from './agents-missions.js';
import { MIN, Nuit } from './agents-nuit.js';

const TEMPO = +process.env.PARTY_TEMPO || 1;
const HEURES = [1, 2, 3, 0]; // 0 : jusqu'à ce que l'organisateur révèle
const PHASES = ['briefing', 'rideau', 'temoins', 'litige', 'verdict', 'dossier'];
const liste = (l) => l.join(', ').replace(/, ([^,]*)$/, ' et $1');
const nb = (n, mot, plur = mot + 's') => `${n} ${n > 1 ? plur : mot}`;

export class Agents extends Salon {
  get reglageNuit() { return (this.reglagesNuit ||= { heures: 2 }); }
  regler(o) { if (this.phase === 'attente' && HEURES.includes(o.heures)) this.reglageNuit.heures = o.heures; super.regler(o); }
  ajouterBot() { throw new Error('Les missions se jouent dans la vraie vie : pas de joueur IA ici.'); }
  trinque() { return false; }

  // ---------- recrutement ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.pf.agents && this.pf.agents.nuit) throw new Error('Des agents sont déjà en mission. Rejoins-les depuis ton dossier secret.');
    if (this.humains().length < 3) throw new Error('Il faut au moins 3 agents, tous bien réels.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.joueurs = this.humains(); this.debut = Date.now(); this.verres = []; this.affaire = null; this.parole = 'Personne ne doit savoir.';
    this.allerA('briefing', 75, this.partirEnMission);
  }
  // Le salon se ferme et tout le monde revient à l'accueil : les missions tournent sans lui.
  partirEnMission() { if (this.pf.agents) this.pf.agents.commencer(this); this.fermer(); }
  pret(id) {
    if (!['briefing', 'rideau', 'verdict', 'dossier'].includes(this.phase) || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  basculerPause() {
    if (!PHASES.includes(this.phase)) return;
    if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); }
    else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(200, this.finA - Date.now()), suite: this.suite }; }
    this.change();
  }

  // ---------- révélation ----------
  reveler(nuit) {
    this.affaire = { nuit, l: [], i: -1, votes: {}, issue: null, ordre: [], k: -1 }; this.debut = nuit.e.debut; this.verres = []; this.evenements = [];
    this.parole = 'Les masques tombent.'; this.allerA('rideau', this.lire('', 7), this.temoins);
  }
  aRepondre(id) { return this.affaire.nuit.questions(id); }
  temoins() {
    if (!this.humains().some((j) => j.connecte && this.aRepondre(j.id).length)) return this.ouvrirLitiges();
    this.parole = 'Derniers témoignages.'; this.allerA('temoins', 45, this.ouvrirLitiges);
  }
  ouvrirLitiges() { const f = this.affaire; f.l = f.nuit.litiges(Date.now()); this.pf.agents && this.pf.agents.sauver(); this.litigeSuivant(); }
  litigeSuivant() {
    const f = this.affaire, d = f.l[++f.i]; f.votes = {}; f.issue = null;
    if (!d) { this.preparerDossiers(); return this.dossierSuivant(); }
    if (!this.jures(d).length) { f.nuit.juger(d, 0, 0, Date.now()); return this.litigeSuivant(); }
    this.parole = 'La table tranche.'; this.allerA('litige', this.lire(d.vu, 6) + 12, this.trancherLitige);
  }
  jures(d) { return this.humains().filter((j) => j.connecte && j.id !== d.agent && j.id !== d.par); }
  trancherLitige() {
    const f = this.affaire, d = f.l[f.i], v = Object.entries(f.votes).filter(([id]) => this.joueur(+id) || this.joueur(id)).map(([, x]) => x), oui = v.filter(Boolean).length, non = v.length - oui, avant = f.nuit.total(d.agent);
    f.nuit.juger(d, oui, non, Date.now()); f.issue = { etat: d.etat, oui, non, pts: f.nuit.total(d.agent) - avant, parjure: d.etat === 'cru' && d.rep === 'non' && d.cible === d.par ? f.nuit.nom(d.par) : null };
    this.parole = { cru: 'La table y croit.', pascru: 'La table n’en croit pas un mot.', moitie: 'La table hésite.' }[d.etat]; this.allerA('verdict', this.lire('', 5), this.litigeSuivant);
  }
  preparerDossiers() { const f = this.affaire, n = f.nuit; f.ordre = n.agents().sort((a, b) => n.total(a.id) - n.total(b.id) || a.entre - b.entre).map((a) => a.id); f.k = -1; }
  dossierSuivant() {
    const f = this.affaire; if (++f.k >= f.ordre.length) return this.finir();
    const D = this.dossier(f.ordre[f.k]); this.parole = `Dossier ${f.k + 1} sur ${f.ordre.length}.`; this.allerA('dossier', this.lire(D.lignes.map((x) => x.vu).join(' '), 6), this.dossierSuivant);
  }
  // Tout ce qu'un agent a vraiment fait. Les plus belles missions d'abord s'il y en a trop pour l'écran.
  dossier(id) {
    const n = this.affaire.nuit, a = n.e.agents[id], b = n.bilan(id), SCEAU = { oui: '✅', cru: '⚖️', moitie: '⚖️', pascru: '🤥', ecarte: '🤥', demasque: '🔦', abandon: '🏳️' };
    const l = n.e.dossiers.filter((d) => d.agent === id && d.etat !== 'abandon').map((d) => ({ icone: SCEAU[d.etat] || '·', etat: d.etat, vu: majuscule(d.vu), par: d.etat === 'demasque' ? n.nom(d.par) : null, pts: a.points.filter((p) => p.cle === d.cle && ['mission', 'menteur'].includes(p.k)).reduce((s, p) => s + p.pts, 0) }));
    const garde = new Set([...l].sort((x, y) => (y.etat === 'demasque') - (x.etat === 'demasque') || y.pts - x.pts).slice(0, 6));
    return { id, nom: a.nom, emoji: a.emoji, couleur: a.couleur, total: n.total(id), bilan: b, lignes: l.filter((x) => garde.has(x)), autres: l.length - garde.size, autresPts: l.filter((x) => !garde.has(x)).reduce((s, x) => s + x.pts, 0), reste: n.total(id) - l.reduce((s, x) => s + x.pts, 0) };
  }
  action(id, v) {
    const j = this.joueur(id), f = this.affaire; if (!j || !f || this.pause || !v) return;
    if (this.phase === 'temoins' && v.cle) { f.nuit.temoigner(id, v.cle, v.rep, Date.now()); if (this.pf.agents) this.pf.agents.sauver(); if (!this.humains().some((x) => x.connecte && this.aRepondre(x.id).length)) { clearTimeout(this.minuteur); return this.proteger(this.suite); } return this.change(); }
    if (this.phase === 'litige' && typeof v.croit === 'boolean' && this.jures(f.l[f.i]).includes(j)) { f.votes[id] = v.croit; this.verifierVotes(); this.change(); }
  }
  verifierVotes() { const f = this.affaire; if (this.phase === 'litige' && !this.pause && this.jures(f.l[f.i]).every((j) => j.id in f.votes)) { clearTimeout(this.minuteur); this.proteger(this.trancherLitige); } }
  presence(id, oui) { super.presence(id, oui); if (this.affaire) this.verifierVotes(); }
  sortir(id) { super.sortir(id); if (this.affaire && this.joueurs.length) this.verifierVotes(); }

  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    clearTimeout(this.minuteur); this.oublierReprise(); this.pause = null;
    if (!this.affaire) { this.phase = 'attente'; this.finA = null; this.cle = ++this.numero; return this.change(); } // arrêté pendant le briefing : retour à la salle d'attente
    const n = this.affaire.nuit, t = Date.now(); for (const d of n.litiges(t)) n.regler(d, d.rep === 'non' ? 'ecarte' : 'moitie', t); // arrêtée avant la fin : la table n'a pas pu trancher
    const places = classer(Object.fromEntries(n.agents().map((a) => [a.id, n.total(a.id)])));
    this.classement = n.agents().sort((a, b) => places[a.id] - places[b.id]).map((a) => {
      const place = places[a.id], b = n.bilan(a.id), j = this.joueur(a.id), c = j ? null : this.pf.db.joueur(a.id), profil = j ? j.profil : c && c.memoire;
      const l = [nb(b.reussies, 'mission réussie', 'missions réussies'), b.justes && nb(b.justes, 'bonne dénonciation', 'bonnes dénonciations'), b.demasque && nb(b.demasque, 'flagrant délit', 'flagrants délits')].filter(Boolean).join(', ');
      if (j) j.pos = n.total(a.id);
      if (profil) { profil.parties++; if (place === 1) profil.victoires++; profil.journal.unshift({ quand: t, texte: l, jeu: 'agents' }); profil.journal.length = Math.min(20, profil.journal.length); if (!j) this.pf.db.memoriser(a.id, profil); }
      return { id: a.id, nom: a.nom, emoji: a.emoji, couleur: a.couleur, bot: false, pos: n.total(a.id), place, lecon: l };
    });
    this.prix = this.titres(n); this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: 'agents', debut: n.e.debut, manches: n.e.dossiers.length, regles: [], classement: this.classement });
    const g = this.classement.filter((c) => c.place === 1).map((c) => c.nom); this.parole = `${liste(g)} ${g.length > 1 ? 'remportent' : 'remporte'} la mission`;
    if (this.pf.agents) this.pf.agents.finie(n);
    this.allerA('fin', 900, this.fermer);
  }
  titres(n) {
    const l = n.agents().map((a) => ({ a, b: n.bilan(a.id), dupe: n.e.dossiers.filter((d) => d.cible === a.id && ['oui', 'cru'].includes(d.etat)).length })), prix = [];
    const dire = (icone, nom, note, mini, texte) => { const m = Math.max(...l.map(note)); if (m >= mini) { const x = l.filter((y) => note(y) === m); if (x.length <= 2) prix.push({ icone, nom, ids: x.map((y) => y.a.id), noms: x.map((y) => y.a.nom), texte: texte(m) }); } };
    dire('👻', 'Fantôme', (x) => (x.b.demasque ? 0 : x.b.reussies), 2, (m) => `${m} missions, jamais de flagrant délit`);
    dire('🦅', 'Œil de lynx', (x) => x.b.justes, 1, (m) => nb(m, 'mission percée', 'missions percées'));
    dire('🐦', 'Pigeon de la soirée', (x) => x.dupe, 2, (m) => `${m} missions réussies sur son dos`);
    dire('🫣', 'Parano', (x) => x.b.faux, 2, (m) => `${m} fausses dénonciations`);
    dire('🎣', 'Bel appât', (x) => x.b.appats, 2, (m) => `${m} dénonciations pour rien`);
    return prix.slice(0, 4);
  }
  rejouer() { if (this.phase === 'fin') { this.affaire = null; this.prix = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  momentsReaction() { return ['rideau', 'verdict', 'dossier', 'fin']; }
  vue(id) {
    const moi = this.joueur(id), f = this.affaire, n = f && f.nuit, d = f && ['litige', 'verdict'].includes(this.phase) ? f.l[f.i] : null, A = this.pf.agents;
    return {
      id: this.id, jeu: 'agents', nomJeu: JEUX.agents.nom, min: 3, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, heures: this.reglageNuit.heures, missions: compter(), dejaEnMission: !!(A && A.nuit && !f),
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: 0, total: 0, parole: this.parole, lecture: this.lecture(d), humeur: PHASES.includes(this.phase) ? 'plateau' : null,
      verres: [], offre: null, plafond: 0, regles: [], evenements: [], resultat: null, prix: this.phase === 'fin' ? this.prix : null, classement: this.phase === 'fin' ? this.classement : null,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: this.phase === 'fin' ? j.pos : 0, connecte: j.connecte, portrait: '', gorgees: 0, pret: !!(this.prets && this.prets.has(j.id)), repondu: this.phase === 'litige' ? j.id in f.votes : false })),
      litige: d ? { n: f.i + 1, sur: f.l.length, agent: this.carte(d.agent), cible: d.cible ? this.carte(d.cible) : null, temoin: d.rep === 'non' ? this.carte(d.par) : null, rep: d.rep, vu: d.vu, pts: n.valeur(d), jures: this.jures(d).length, votes: Object.keys(f.votes).length, issue: this.phase === 'verdict' ? f.issue : null } : null,
      temoinsRestants: this.phase === 'temoins' ? n.enAttente().length : 0,
      dossier: this.phase === 'dossier' ? { ...this.dossier(f.ordre[f.k]), n: f.k + 1, sur: f.ordre.length } : null,
      moi: moi ? { id, questions: this.phase === 'temoins' ? this.aRepondre(id).map((q) => ({ cle: q.cle, vu: q.vu, cible: q.cible === id, il: Math.floor((Date.now() - q.t) / MIN) })) : [], jure: !!(d && this.phase === 'litige' && this.jures(d).includes(moi)), vote: d ? f.votes[id] ?? null : null, enCause: !!(d && (d.agent === id || d.par === id)) } : null,
    };
  }
  carte(id) { const a = this.affaire.nuit.e.agents[id]; return a ? { id, nom: a.nom, emoji: a.emoji, couleur: a.couleur } : null; }
  // La voix ne lit que ce qui est déjà public : le briefing, puis la révélation. Aucune mission en cours ne passe par ici.
  lecture(d) {
    const f = this.affaire;
    if (this.phase === 'briefing') return 'Agents dormants. ' + JEUX.agents.regle;
    if (this.phase === 'rideau') return 'Les masques tombent.';
    if (this.phase === 'litige') return `${f.nuit.nom(d.agent)} affirme avoir réussi. ${majuscule(d.vu)}. Vous y croyez ?`;
    if (this.phase === 'verdict') return this.parole;
    if (this.phase === 'dossier') { const D = this.dossier(f.ordre[f.k]); return `${D.nom}. ${nb(D.bilan.reussies, 'mission réussie', 'missions réussies')}. ${nb(D.total, 'point')}.`; }
    if (this.phase === 'fin') return this.parole + '.';
    return this.phase === 'attente' ? null : '';
  }
}

// ---------- la nuit, à côté des parties ----------
export function creerAgents(pf) {
  const db = pf.db; let nuit = null, vuA = 0;
  const e = db.reglage('agents-nuit');
  // Une nuit oubliée depuis plus de quatorze heures ne revient pas hanter la soirée suivante.
  if (e && e.agents && Date.now() - (e.closeA || Math.max(e.debut, e.fin || 0, ...Object.values(e.agents).map((a) => a.vu))) < 14 * 3600e3) { nuit = new Nuit(e); nuit.reprendre(Date.now()); }
  const sauver = () => db.reglage('agents-nuit', nuit ? nuit.e : null), dehors = (s) => !s || ['attente', 'fin'].includes(s.phase);
  const change = () => { sauver(); pf.diffuser(); };
  const connectes = () => (pf.connectes ? pf.connectes() : []), salonDuJoueur = (id) => [...pf.salons.values()].find((s) => s.joueur(id));
  const revelation = () => [...pf.salons.values()].some((s) => s.affaire && s.phase !== 'fin');
  const calme = (s) => dehors(s) || !!s.pause || s.momentsReaction().includes(s.phase);
  // Les jeux que l'on peut faire lancer : ceux qui n'ont pas encore servi ce soir, jouables à autant.
  const jeux = () => Object.entries(JEUX).filter(([id, j]) => id !== 'agents' && j.section !== 'piece' && (!j.mode || j.mode.de === id) && !nuit.e.joues.includes(id) && (j.min || 2) <= nuit.agents().length).map(([id, j]) => ({ id, nom: j.nom }));
  const preparer = () => { if (nuit) nuit.jeux = jeux(); };
  // La même chose, au même moment, à tous les agents : personne ne se trahit en regardant son téléphone. Chaque écran attend que sa partie laisse la place.
  function envoyer(m) {
    const l = `data: ${JSON.stringify({ type: 'agents', ...m })}\n\n`;
    for (const f of pf.flux) if (f.rep && (f.vue === 'tv' || f.vue === 'tel' && nuit && nuit.agent(f.joueur))) f.rep.write(l);
  }
  function battre() {
    if (!nuit) return; const t = Date.now(); let c = false;
    for (const id of connectes()) { const a = nuit.agent(id); if (a) a.vu = t; }
    preparer(); const occupes = new Set(nuit.agents().filter((a) => !calme(salonDuJoueur(a.id))).map((a) => a.id)), r = nuit.battre(t, occupes); c = r.change;
    for (const d of r.dits) envoyer(d);
    if (c || t - vuA > 60000) { vuA = t; sauver(); } if (c) pf.diffuser();
  }
  const horloge = setInterval(() => { try { battre(); } catch (x) { console.error('Agents dormants :', x); } }, Math.max(50, 1000 * TEMPO)); horloge.unref();
  const api = {
    get nuit() { return nuit; }, battre, sauver, arreter: () => clearInterval(horloge),
    commencer(s) {
      nuit = Nuit.creer({ joueurs: s.humains(), hote: s.hote, heures: s.reglageNuit.heures, options: s.options, vus: db.reglage('agents-vus') || [] }, Date.now()); preparer(); change(); return nuit;
    },
    // La fin d'une nuit : on retient ce qui est sorti, et comment chaque mission s'est vraiment passée, pour régler les niveaux plus tard.
    finie(n) {
      db.reglage('agents-vus', n.e.vus.slice(-200)); const st = db.reglage('agents-stats') || {};
      for (const d of n.e.dossiers) { const x = (st[d.ref] ||= { n: 0, ok: 0, pris: 0, laisse: 0, min: 0 }); x.n++; if (['oui', 'cru', 'moitie'].includes(d.etat)) { x.ok++; x.min += Math.round((d.t - d.depuis) / MIN); } if (d.etat === 'demasque') x.pris++; if (d.etat === 'abandon') x.laisse++; }
      db.reglage('agents-stats', st); if (nuit === n) nuit = null; change();
    },
    partieLancee(s) { if (nuit && s.jeu !== 'agents' && s.phase !== 'attente') { nuit.partieLancee(s.jeu, s.hote, Date.now()); change(); } },
    renommer(id, n) { const a = nuit && nuit.e.agents[id]; if (a) { Object.assign(a, n.nom ? { nom: n.nom, emoji: n.emoji, couleur: n.couleur } : {}); for (const k of ['majeur', 'boit', 'limite']) if (k in n) a[k] = n[k]; sauver(); } },
    oublier(id) { if (nuit && nuit.agent(id)) { nuit.partir(id, Date.now()); if (!nuit.agents().length) nuit = null; change(); } },
    agir(id, b) {
      const t = Date.now(), n = nuit; if (!n) throw new Error('Aucun agent n’est en mission.');
      if (b.type !== 'entrer') n.mien(id); preparer(); let r = {};
      const chef = () => { if (n.e.hote !== id && connectes().includes(n.e.hote)) throw new Error(`Seul l’organisateur peut faire ça : ${n.nom(n.e.hote)}.`); };
      switch (b.type) {
        case 'entrer': { const j = db.joueur(id); n.entrer({ id, nom: j.pseudo, emoji: j.emoji, couleur: j.couleur, majeur: j.majeur, boit: j.boit, limite: j.limite }, t); break; }
        case 'partir': n.partir(id, t); if (!n.agents().length) nuit = null; break;
        case 'retirer': chef(); if (b.qui !== id && n.agent(b.qui)) n.partir(b.qui, t); break;
        case 'lire': if (!n.lire(id, t)) return r; break; // sa première carte : la minute commence
        case 'choisir': n.choisir(id, b.i | 0, t); break;
        case 'changer': n.abandonner(id, t); break;
        case 'fait': n.declarer(id, b.gens, t); break;
        case 'temoin': n.temoigner(id, b.cle, b.rep, t); break;
        case 'deviner': r = n.deviner(id, b.cle, b.qui, t); break;
        case 'accuser': n.accuser(id, b.qui, t); break;
        case 'viser': n.viser(id, b.i | 0); sauver(); return r; // rien ne change pour les autres
        case 'trancher': r = n.trancher(id, b.i | 0, t); break;
        case 'finale': chef(); n.annoncerFinale(t, 20); envoyer({ k: 'finale' }); break;
        case 'reveler': chef(); api.reveler(id, t); break;
        case 'annuler': chef(); nuit = null; break;
        default: throw new Error('Action inconnue.');
      }
      change(); return r;
    },
    empechement() { // un agent joue encore : on ne l'arrache pas à sa partie
      for (const a of nuit.agents()) { const s = salonDuJoueur(a.id); if (s && !dehors(s) && s.joueur(a.id).connecte) return s.resume().nomJeu; } return null;
    },
    reveler(id, t) {
      if (revelation()) throw new Error('La révélation a déjà commencé.');
      const occupe = api.empechement(); if (occupe) throw new Error(`Finissez d’abord la partie de ${occupe}.`);
      nuit.clore(t); const gens = nuit.agents().map((a) => db.joueur(a.id)).filter(Boolean), chef = gens.find((j) => j.id === id) || gens[0], la = connectes();
      for (const j of gens) { const s = salonDuJoueur(j.id); if (s) s.sortir(j.id); }
      const s = new Salon(Math.random().toString(36).slice(2, 7), pf, chef); s.regler({ jeu: 'agents' }); for (const j of gens) if (j !== chef) s.entrer(j);
      s.options.ambiance = nuit.e.options.ambiance; for (const j of s.joueurs) j.connecte = la.includes(j.id);
      pf.salons.set(s.id, s); sauver(); s.reveler(nuit); return s;
    },
    // `f` : un écran. La télé et les invités qui ne jouent pas ne reçoivent que des nombres.
    vue(f) {
      if (!nuit) return null; const t = Date.now(), p = { revelation: revelation() }; if (f.vue === 'tv') return { ...nuit.publique(t), ...p };
      const v = nuit.vue(f.joueur, t); return { ...v, ...p, empechement: v.moi ? api.empechement() : null };
    },
  };
  return api;
}

JEUX.agents = {
  section: 'bluff', nom: 'Agents dormants', accroche: `Un jeu caché sous toute la soirée. Ton téléphone te confie des missions secrètes à accomplir dans la vraie vie, pendant que vous jouez à autre chose. ${Math.floor(MISSIONS.length / 50) * 50} missions, et des dénonciations qui coûtent cher.`, duree: 'De 3 à 12, toute la soirée, en plus des autres jeux', min: 3, max: 12, familles: [], musique: 'bluff', classe: Agents.prototype,
  regle: 'Accomplis tes missions sans te faire remarquer. Et si quelqu’un devient bizarre, retrouve sa mission.',
};
