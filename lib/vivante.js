// La Table vivante : les téléphones posés sur la table forment un seul écran. Une bestiole le traverse, et on déplace les vrais téléphones pour lui faire des ponts.
// Ici : les traversées, les équipes, les étoiles, les records, les pénalités et ce que voient les écrans. Les ponts et les chutes sont dans vivante-monde.js, les lieux et la géométrie dans public/vivante-regles.js.
import { JEUX, Salon } from './salon.js';
import { melanger } from './defis.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { COEURS, mediane, Monde } from './vivante-monde.js';

const R = globalThis.VivanteRegles, TEMPO = +process.env.PARTY_TEMPO || 1, NIVEAUX = ['doux', 'normal', 'feroce'], MODES = ['auto', 'ensemble', 'duel'], TABLES = ['petite', 'grande', 'sol'], TOUCHES = ['', 'e', 's', 'c', 'f'];
const nb = (n, mot) => `${n} ${mot}${n >= 2 ? 's' : ''}`, dec = (x) => x.toFixed(1).replace('.', ','), espace = '\u00a0';
const ALONE = 'Il faut au moins deux téléphones. Pour essayer seul, ouvre aussi LAIP sur un ordinateur ou une tablette.';
const NEUF = { ponts: 0, temps: 0, meilleur: 0, fautes: 0, chutes: 0, renverse: 0, cachees: 0, justesse: 0, refaits: 0 };
// À deux équipes, la dernière traversée vaut deux points : une équipe menée de deux peut encore revenir, et c'est elle qui départage une égalité. À talent égal, chacune gagne une fois sur deux (outils/vivante-mesures.js).
export const POINTS = (rang, total) => (rang === total - 1 ? 2 : 1);
// Une médaille par façon d'aider. note : ce qui départage, ou null si elle n'a pas de sens pour ce joueur.
const MEDAILLES = [
  { icone: '⚡', nom: 'La main éclair', note: (b) => (b.meilleur ? -b.meilleur : null), dit: (b) => `un pont en ${dec(b.meilleur)}${espace}s` },
  { icone: '🌉', nom: 'Le maître des ponts', note: (b) => (b.ponts >= 3 ? b.ponts : null), dit: (b) => nb(b.ponts, 'pont') },
  { icone: '😅', nom: 'La dernière seconde', note: (b) => (b.justesse >= 2 ? b.justesse : null), dit: (b) => `${nb(b.justesse, 'fois')} au bord du vide` },
  { icone: '🦉', nom: 'Le garde du corps', note: (b) => (b.cachees >= 1 ? b.cachees : null), dit: (b) => `cachée ${nb(b.cachees, 'fois')}` },
  { icone: '🔧', nom: 'Le réparateur', note: (b) => (b.refaits >= 2 ? b.refaits : null), dit: (b) => `${nb(b.refaits, 'pont')} refaits` },
  { icone: '🫨', nom: 'La table qui tremble', note: (b) => (b.renverse >= 1 ? b.renverse : null), dit: (b) => `soulevée ${nb(b.renverse, 'fois')} trop tôt` },
];
const fois = (n) => (n > 1 ? `${n} fois` : 'une fois');

export class Vivante extends Salon {
  get reglages() { return (this.bestiole ||= { niveau: 'normal', mode: 'auto', table: 'grande' }); }
  regler(o) {
    if (this.phase === 'attente') { const r = this.reglages; if (NIVEAUX.includes(o.niveau)) r.niveau = o.niveau; if (MODES.includes(o.mode)) r.mode = o.mode; if (TABLES.includes(o.table)) r.table = o.table; } super.regler(o);
  }
  // Un joueur IA n'a pas de téléphone à poser : il ne peut pas être une case de la table.
  ajouterBot() { throw new Error('Un joueur IA n’a pas de téléphone à poser sur la table\u00a0: ce jeu se joue entre vrais téléphones.'); }
  la() { return this.humains().filter((j) => j.connecte); }
  duel(n = this.humains().length) { const m = this.reglages.mode; return n >= 4 && (m === 'duel' || (m === 'auto' && n >= 6)); }
  dossier(j) { return (j.profil.vivante ||= { voyages: 0, rentrees: 0, ponts: 0, meilleur: 0 }); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; if (this.monde) this.monde.presence(id, false); super.sortir(id); }
  presence(id, oui) {
    const j = this.joueur(id), change = j && j.connecte !== oui; super.presence(id, oui); if (!change) return; if (this.monde) this.monde.presence(id, oui);
    if (this.manque && this.la().length >= 2 && !this.pause) this.prochaine();
  }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie\u00a0:', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return; this.joueurs = this.humains(); // ceux d'un autre jeu, restés dans la salle
    if (this.la().length < 2) throw new Error(ALONE);
    if (this.options.ambiance === 2 && this.joueurs.some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent\u00a0: choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.durees = []; this.appels = {}; this.etoiles = []; this.points = [0, 0]; this.temps = 0; this.monde = null; this.manque = false;
    this.programme = R.programme(this.options.duree, Math.random); this.camps = this.duel(this.la().length) ? Object.fromEntries(melanger(this.la()).map((j, i) => [j.id, i % 2])) : null;
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { ...NEUF } }); this.prochaine();
  }
  // À deux équipes, chacune garde les siens. Un nouveau venu, ou un trou, va du côté qui en a le moins.
  equipes() {
    const l = this.la().map((j) => j.id); if (!this.camps) return [l];
    for (const id of l) if (!(id in this.camps)) { const n = [0, 1].map((c) => l.filter((x) => this.camps[x] === c).length); this.camps[id] = n[0] <= n[1] ? 0 : 1; }
    for (;;) { const e = [0, 1].map((c) => l.filter((x) => this.camps[x] === c)), g = e[0].length > e[1].length ? 0 : 1; if (e[g].length - e[1 - g].length < 2) return e; this.camps[e[g][e[g].length - 1]] = 1 - g; }
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null; this.manque = false;
    if (this.manche >= this.programme.length) return this.cloturer();
    const e = this.equipes(), assez = e.every((l) => l.length >= 2);
    if (!assez && this.camps && this.manche) return this.cloturer(); // une équipe n'a plus de quoi faire un pont
    if (!assez) { this.camps = null; if (this.la().length < 2) { this.manque = true; this.parole = 'Il manque des téléphones.'; return this.allerA('annonce', 90, this.finir); } }
    this.preparer(assez ? e : [this.la().map((j) => j.id)]); this.parole = this.monde.lieu.regle;
    // La première fois, il faut le temps d'autoriser les capteurs, de lire, et de poser le premier téléphone.
    this.allerA('annonce', this.manche ? 26 : 60, () => this.allerA('decompte', 3.6, this.jouer));
  }
  preparer(equipes) {
    this.monde = new Monde({ lieu: this.programme[this.manche], rang: this.manche, niveau: this.reglages.niveau, table: this.reglages.table, durees: this.durees, fois: this.appels, premiere: this.manche === 0,
      equipes: equipes.map((l) => l.map((id) => { const j = this.joueur(id), p = j.page || {}; return { id, w: p.w, h: p.h, capte: !!j.sent }; })) });
    this.pf.evenement(this, { type: 'trame', raz: true });
  }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0); if (!m.fini) return; clearInterval(this.boucle); this.allerA('arret', 3.4, this.compter);
  }
  trame(ev = []) { return { type: 'trame', m: this.manche, ...this.monde.trame(ev) }; }
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: null }; } }
    else if (['annonce', 'decompte', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || this.manque || !this.joueur(id)) return; this.prets.add(id);
    if (this.la().every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { w, h } la taille de la page. { p, o, n } un doigt : la porte (1 entrée, 2 sortie, 3 le milieu, 4 la fausse), posé ou levé, et son numéro. { m, l } le téléphone a bougé, il est en l'air. { b } un bonbon. { c } une autre place.
  action(id, v) {
    if (!v || typeof v !== 'object') return; const j = this.joueur(id); if (!j) return; for (const k in v) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) return;
    if (v.w && v.h) { j.page = { w: v.w, h: v.h }; if (this.monde) this.monde.taille(id, v.w, v.h); return; }
    if (v.m !== undefined) j.sent = true; const m = this.monde; if (this.phase !== 'jeu' || !m || this.pause) return;
    if (v.m !== undefined) return m.sentir(id, { bouge: v.m === 1, penche: v.l === undefined ? undefined : v.l === 1 });
    if (v.p) { // deux requêtes peuvent se doubler sur le Wi-Fi : un doigt levé ne doit pas passer après le suivant
      const q = TOUCHES[v.p]; if (!q) return; j.doigts ||= {}; if (j.cleDoigt !== this.cle) { j.cleDoigt = this.cle; j.doigts = {}; } if (v.n !== undefined) { if (v.n < (j.doigts[q] ?? -1)) return; j.doigts[q] = v.n; } return m.toucher(id, q, v.o === 1);
    }
    if (v.b === 1) m.bonbon(id); else if (v.c === 1) m.changer(id);
  }

  // ---------- résultats ----------
  // Une seule pénalité par traversée, pour une faute précise : le téléphone qui manquait quand elle est tombée, ou celui qu'on a soulevé avec elle dessus. À égalité de fautes, personne.
  punir(tels) {
    const l = tels.filter((g) => { const j = this.joueur(g.id); return j && j.connecte; }).sort((a, b) => b.fautes - a.fautes), g = l[0]; if (!g || !g.fautes || (l[1] && l[1].fautes === g.fautes)) return;
    this.penaliser(this.joueur(g.id), g.renverse ? 'téléphone soulevé avec elle dessus' : `téléphone en retard ${fois(g.chutes)}`);
  }
  compter() {
    const m = this.monde, r = this.manche, total = this.programme.length, L = {}; this.verres = []; this.evenements = []; this.offre = null; this.temps += m.t;
    for (const p of m.pistes) for (const g of p.tels) {
      this.appels[g.id] = g.fois; const j = this.joueur(g.id); if (!j) continue; const b = (j.bilan ||= { ...NEUF }), d = this.dossier(j); for (const k of ['ponts', 'temps', 'fautes', 'chutes', 'renverse', 'cachees', 'justesse', 'refaits']) b[k] += g[k];
      const avant = d.meilleur; if (g.meilleur && (!b.meilleur || g.meilleur < b.meilleur)) b.meilleur = g.meilleur; if (g.meilleur && (!avant || g.meilleur < avant)) d.meilleur = Math.round(g.meilleur * 10) / 10; d.ponts += g.ponts;
      if (g.ponts) { apprendre(j.profil, 'vitesse', 1.25 - g.temps / g.ponts / (2 * m.M)); apprendre(j.profil, 'adresse', g.fautes ? 0.25 : 0.75); }
      L[g.id] = { ok: this.camps ? m.gagnant === p.no : m.fini === 'gagne', neutre: !g.fois, ponts: g.ponts, meilleur: g.meilleur ? Math.round(g.meilleur * 10) / 10 : 0, record: !!avant && !!g.meilleur && g.meilleur < avant - 0.05, fautes: g.fautes };
    }
    for (const j of this.joueurs) if (!L[j.id]) L[j.id] = { neutre: true };
    const commun = { manche: r, lieu: m.nomLieu, secondes: Math.round(m.t), pont: Math.round((m.durees.length ? mediane(m.durees.slice(-9)) : m.M) * 10) / 10, lignes: L };
    if (this.camps) {
      const g = m.gagnant, x = POINTS(r, total), B = R.BETES, dit = g === null ? 'Ex aequo\u00a0!' : `${B[g].nom} rentre la première !`, reste = g === null ? 0 : m.ponts - m.pistes[1 - g].i; if (g !== null) { this.points[g] += x; this.punir(m.pistes[1 - g].tels); }
      this.resultat = { ...commun, duel: true, gagnant: g, points: [...this.points], vaut: x, gagne: true, titre: dit, sousTitre: g === null ? 'Elles passent la porte ensemble\u00a0: pas de point.' : `${B[1 - g].nom} était ${reste > 0 ? `encore à ${nb(reste, 'pont')} de sa maison` : 'déjà sur le dernier téléphone'}. ${x > 1 ? 'Deux points, c’était la dernière.' : 'Un point.'}` };
    } else {
      const p = m.pistes[0], e = m.fini === 'gagne' ? p.coeurs : 0; this.etoiles.push(e); this.punir(p.tels);
      this.resultat = { ...commun, gagne: e > 0, etoiles: e, toutes: [...this.etoiles], fait: p.i, sur: m.ponts, titre: e === COEURS ? 'Rentrée sans une égratignure\u00a0!' : e ? 'La voilà chez elle\u00a0!' : 'Elle a fait demi-tour', sousTitre: e === COEURS ? 'Pas une chute. Trois étoiles.' : e ? `${nb(COEURS - e, 'chute')} en route. ${e === 1 ? 'Une étoile' : 'Deux étoiles'}.` : `Trois chutes, à ${nb(Math.max(1, m.ponts - p.i), 'pont')} de sa maison. Pas d’étoile ici, mais le voyage continue.` };
    }
    this.manche++; this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 14, this.prochaine);
  }
  // Tous ensemble, on gagne si elle est rentrée plus d'une fois sur deux. À deux équipes, aux points ; à égalité, la dernière traversée départage.
  issue() {
    if (!this.camps) return this.etoiles.filter((e) => e > 0).length * 2 > this.programme.length ? 'gagne' : 'perdu'; const [a, b] = this.points, d = this.resultat && this.resultat.duel ? this.resultat.gagnant : this.dernierGagnant ?? null; return a === b ? d : a > b ? 0 : 1;
  }
  cloturer() {
    clearInterval(this.boucle); const ici = this.joueurs.filter((j) => j.bilan), rentrees = this.etoiles.filter((e) => e > 0).length, total = this.programme.length, somme = this.etoiles.reduce((s, e) => s + e, 0); this.monde = null; this.verres = []; this.evenements = []; this.offre = null;
    this.sort = this.issue(); const medailles = MEDAILLES.map((M) => { const l = ici.map((j) => [M.note(j.bilan), j]).filter((x) => x[0] !== null).sort((a, b) => b[0] - a[0]); return l.length ? { id: l[0][1].id, icone: M.icone, nom: M.nom, dit: M.dit(l[0][1].bilan) } : null; }).filter(Boolean).slice(0, 5);
    const commun = { final: true, medailles, secondes: Math.round(this.temps), ponts: ici.reduce((s, j) => s + j.bilan.ponts, 0), pont: Math.round((this.durees.length ? mediane(this.durees) : 0) * 10) / 10, lignes: Object.fromEntries(this.joueurs.map((j) => [j.id, { neutre: !j.bilan, ok: this.camps ? this.sort !== null && this.camps[j.id] === this.sort : this.sort === 'gagne', texte: this.lecon(j) }])) };
    if (this.camps) {
      const g = this.sort, B = R.BETES; if (g !== null) for (const j of this.joueurs) if (j.connecte && this.camps[j.id] === 1 - g) this.penaliser(j, `${B[1 - g].nom} est rentrée après ${B[g].nom}`);
      this.resultat = { ...commun, duel: true, gagnant: g, points: [...this.points], titre: g === null ? 'Égalité parfaite' : `L’équipe ${B[g].nom} gagne !`, sousTitre: `${this.points[0]} à ${this.points[1]}. ${nb(commun.ponts, 'pont')} tendus sur cette table.` };
    } else {
      const D = this.pf.db.reglage('vivante') || {}, cle = `${this.options.duree} ${this.reglages.niveau} ${this.la().length <= 2 ? 2 : 3}`, avant = D[cle] || 0; if (somme > avant) this.pf.db.reglage('vivante', { ...D, [cle]: somme });
      const as = this.sort === 'gagne' && this.la().length >= 3 ? ici.filter((j) => j.connecte && j.bilan.ponts >= 2).sort((a, b) => a.bilan.temps / a.bilan.ponts - b.bilan.temps / b.bilan.ponts)[0] : null; if (as) this.offre = { id: as.id };
      this.resultat = { ...commun, gagne: this.sort === 'gagne', etoiles: somme, maxi: total * COEURS, toutes: [...this.etoiles], record: somme > avant && avant > 0 ? { avant } : null, meilleur: somme <= avant ? avant : null, titre: this.sort === 'gagne' ? 'Myrtille est rentrée\u00a0!' : 'Myrtille dort dehors', sousTitre: `${nb(somme, 'étoile')} sur ${total * COEURS}. Rentrée ${rentrees} fois sur ${total}, ${nb(commun.ponts, 'pont')} tendus.` };
    }
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 24, this.finir);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j), c); o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const b = j.bilan || NEUF; if (b.renverse >= 2) return `a soulevé son téléphone ${b.renverse} fois trop tôt`; if (b.justesse >= 2) return `a sauvé la bestiole ${b.justesse} fois au bord du vide`;
    return b.ponts ? `a tendu ${nb(b.ponts, 'pont')}, le plus rapide en ${dec(b.meilleur)}${espace}s` : 'a tenu la table';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); const complet = this.resultat && this.resultat.final; if (!complet && this.resultat && this.resultat.duel) this.dernierGagnant = this.resultat.gagnant;
    const s = complet ? this.sort : this.issue(); this.sort = s; this.monde = null; this.pause = null; this.manque = false; this.oublierReprise(); this.offre = null; this.verres = [];
    const gagne = (j) => (this.camps ? s === null || this.camps[j.id] === s : s === 'gagne');
    this.classement = this.joueurs.map((j) => {
      const g = gagne(j), l = this.lecon(j), d = this.dossier(j); j.pos = g ? 1 : 0; d.voyages++; if (g) d.rentrees++; j.profil.parties++; if (g) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length);
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: false, pos: j.pos, place: g ? 1 : 2, equipe: this.camps ? this.camps[j.id] ?? 0 : null, lecon: l };
    }).sort((a, b) => a.place - b.place);
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    this.parole = this.camps ? (s === null ? 'Égalité parfaite' : `L’équipe ${R.BETES[s].nom} gagne`) : s === 'gagne' ? 'Myrtille est rentrée' : 'Myrtille dort dehors'; this.fini = { sort: s, etoiles: [...this.etoiles], points: [...this.points], total: this.programme.length }; this.resultat = null; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; this.camps = null; this.fini = null; this.dernierGagnant = null; for (const j of this.joueurs) j.bilan = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = !!m && !['attente', 'fin'].includes(this.phase), d = moi ? this.dossier(moi) : null, joue = this.phase !== 'attente';
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.vivante.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, vivante: { ...r, duel: this.duel() }, reste: this.pause ? this.pause.reste : this.finA && !['jeu', 'arret'].includes(this.phase) ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche || 0, total: this.programme && joue ? this.programme.length : R.DUREES[this.options.duree], parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })), manque: !!this.manque,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, mouvement: j.bot || !!j.mouvement, portrait: portrait(j.profil).titre, equipe: joue && this.camps ? this.camps[j.id] ?? null : null, record: (j.profil.vivante || {}).meilleur || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, record: d.meilleur, mouvement: !!moi.mouvement, equipe: joue && this.camps ? this.camps[id] ?? null : null } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null, issue: this.phase === 'fin' ? this.fini : null,
      programme: this.programme && joue ? this.programme : null, etoiles: joue ? this.etoiles || [] : [], points: joue && this.camps ? this.points : null,
      monde: scene ? { lieu: m.nomLieu, rang: m.rang, ponts: m.ponts, duel: m.duel, premiere: m.premiere, vaut: POINTS(m.rang, this.programme.length), equipes: m.pistes.map((p) => p.tels.map((g) => g.id)), premiers: m.pistes.map((p) => (p.chaine[0] ? p.chaine[0].id : null)), fini: m.fini, gagnant: m.gagnant, trame: this.trame() } : null,
    };
  }
  humeur() { const p = this.phase; return ['decompte', 'jeu', 'arret'].includes(p) ? (this.manche === this.programme.length - 1 ? 'fin' : 'defi') : p === 'annonce' ? 'plateau' : p === 'bilan' && this.resultat && this.resultat.final ? 'fin' : p === 'bilan' ? 'plateau' : null; }
  lecture() {
    const p = this.phase, r = this.resultat; if (p === 'annonce' && this.manque) return this.parole;
    if (p === 'annonce') { const L = this.monde.lieu, noms = this.monde.pistes.map((x) => (x.chaine[0] ? this.nom(x.chaine[0].id) : '')); return `${L.nom}. ${L.regle} Posez ${noms.length > 1 ? `les téléphones de ${noms.join(' et de ')}` : `le téléphone de ${noms[0]}`} au milieu de la table.`; }
    if (p === 'bilan' && r) { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${r.titre} ${b.length ? b.join(', ') + '. ' : ''}${r.sousTitre}`; }
    if (p === 'fin') return this.parole + '.'; return p === 'attente' ? null : '';
  }
}

JEUX.vivante = {
  section: 'ensemble', nom: 'La Table vivante', icone: '🐾', accroche: 'Vos téléphones posés sur la table forment un seul écran. Une bestiole court de l’un à l’autre\u00a0: déplacez-les pour de vrai, et tendez-lui un pont avant qu’elle tombe.', duree: 'De 2 à 12, 5 à 12 min', min: 2, max: 12, musique: 'maison', familles: [], classe: Vivante.prototype,
  regle: 'Myrtille traverse la table de téléphone en téléphone. Quand ton nom s’affiche, pose ton téléphone porte contre porte avec le dernier, en laissant trois doigts entre les deux. Puis un doigt sur chaque porte, en même temps\u00a0: le pont se tend. Quand elle quitte un téléphone, il est libre. Ne soulève jamais celui où elle marche.',
};
