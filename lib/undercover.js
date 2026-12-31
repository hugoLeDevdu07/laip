// Undercover, version LAIP : des imposteurs se sont glissés parmi les civils. Chacun reçoit un mot en secret ; les imposteurs ont un mot voisin
// et ne le savent pas. En option, Mr. White n'a pas de mot du tout, et le sait. Un indice chacun, un débat, un vote.
// Les règles chiffrées sont dans undercover-regles.js, les mots dans undercover-mots.js, les consignes de la Bête dans undercover-caprices.js.
// Secret : un mot ou un rôle ne sort d'ici que par vue(), et seulement vers le téléphone concerné, jusqu'à la fin de la manche.
import { classer, JEUX, Salon } from './salon.js';
import { hasard, melanger } from './defis.js';
import { tirer } from './bete.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { PAIRES, THEMES } from './undercover-mots.js';
import { DESSINES, ECRITS, ORAUX, PASSE_PARTOUT, VAGUES, surLesLettres } from './undercover-caprices.js';
import { lireTraits } from './gribouille.js';
import { DU_THEME, idee, illustrer, plier, saitMontrer } from './pictos.js';
import { repete } from './francais.js';
import { chanceDeDeviner, cible, composition, depouiller, gainCamp, gains, GAINS, lisser, manches, MAX_WHITES, maxInfiltres, memeMot, MIN_WHITE, poidsEcart, resserrer, tirerInfiltres, toursAvantVote, toursPrevus, trahit, vainqueur, votesASurvivre } from './undercover-regles.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, PHASES = ['mots', 'indice', 'dessin', 'expo', 'debat', 'vote', 'depart', 'devine', 'bilan'];
export const ROLES = { civil: 'un civil', imposteur: 'un imposteur', white: 'Mr. White' };
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const liste = (l) => l.join(', ').replace(/, ([^,]*)$/, ' et $1');
export class Undercover extends Salon {
  // imposteurs : 0 = d'office. places : 0 = libre, sinon le nombre exact de joueurs à table. consignes : toutes, sans celles sur les lettres, ou aucune (le jeu classique).
  get reglages() { return (this.table ||= { indices: 'ecrit', theme: 'tout', mots: 'adapte', imposteurs: 0, whites: 0, places: 0, consignes: 'toutes' }); }
  regler(o) {
    const r = this.reglages;
    if (this.phase === 'attente') {
      if (['voix', 'ecrit', 'dessin'].includes(o.indices)) r.indices = o.indices;
      if (o.theme === 'tout' || THEMES.includes(o.theme)) r.theme = o.theme;
      if (['adapte', 'loin', 'proches', 'jumeaux'].includes(o.mots)) r.mots = o.mots;
      if (['toutes', 'sansLettres', 'aucune'].includes(o.consignes)) r.consignes = o.consignes;
      const entier = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
      if (o.places === 0 || entier(o.places, 3, 12)) { if (o.places && o.places < this.humains().length) throw new Error(`Vous êtes déjà ${this.humains().length} à table.`); r.places = o.places; }
      // Le dernier choix l'emporte : trop d'infiltrés pour cette table, et c'est l'autre camp d'infiltrés qui se réduit.
      const max = maxInfiltres(this.tableVisee());
      if (entier(o.imposteurs, 0, 5)) { r.imposteurs = Math.min(o.imposteurs, max); if (o.imposteurs) r.whites = Math.min(r.whites, Math.max(0, max - r.imposteurs)); }
      if (entier(o.whites, 0, MAX_WHITES)) { r.whites = Math.min(o.whites, Math.max(1, max - 1)); if (r.imposteurs) r.imposteurs = Math.max(1, Math.min(r.imposteurs, max - r.whites)); }
    }
    super.regler(o);
    if (r.theme !== 'tout' && !this.themes().includes(r.theme)) { r.theme = 'tout'; this.change(); }
  }
  get dessine() { return this.reglages.indices === 'dessin'; }
  // La difficulté apprise à l'écrit ne vaut pas pour les dessins : chacun son réglage, gardé par le PC. Un dessin est plus flou, on y commence donc avec des mots un peu plus éloignés.
  get cleSerre() { return this.dessine ? 'serreDessin' : 'serre'; }
  memoireMots() { return { vus: [], serre: 0, serreDessin: -0.4, ...(this.pf.db.reglage('undercover') || {}) }; }
  themes() { return THEMES.filter((t) => PAIRES.some((p) => p.theme === t && p.niveau <= this.options.ambiance)); }

  // ---------- joueurs ----------
  table_() { return this.joueurs.filter((j) => j.u); }            // ceux qui ont reçu un rôle dans cette manche
  vivants() { return this.joueurs.filter((j) => j.u && j.u.vivant); }
  la(j) { return j.bot || j.connecte; }
  trouver(cle) { return this.joueurs.find((j) => String(j.id) === String(cle)); }
  // Une suite à retardement : elle attend pendant une pause, et s'oublie si la partie est passée à autre chose.
  bientot(ms, f) { const cle = this.cle; this.plusTard(ms * TEMPO, () => { if (this.cle === cle) this.proteger(f); }); }
  // Une erreur ne doit jamais figer la soirée : on repart sur une manche neuve.
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  // Le nombre de joueurs choisi par l'hôte : les places vides vont à des joueurs IA, qui se lèvent dès qu'un humain arrive.
  tableVisee() { return Math.max(3, this.reglages.places || this.joueurs.length); }
  robotDeTrop() { const l = this.joueurs.filter((j) => j.bot); return l.filter((j) => !j.fantomeDe).at(-1) || l.at(-1); }
  ajuster() {
    const r = this.reglages, H = this.humains().length; if (!r.places || this.ajuste || !H) return;
    const P = (r.places = Math.max(r.places, H)); // du monde est arrivé pendant un autre jeu
    this.ajuste = true;
    try {
      while (this.joueurs.length > P && this.robotDeTrop()) super.sortir(this.robotDeTrop().id);
      if (this.phase === 'attente') while (this.joueurs.length < P) super.ajouterBot(null);
    } catch { /* plus de créature libre : il manque du monde, l'écran le dit */ } finally { this.ajuste = false; }
  }
  change() { if (this.phase === 'attente') this.ajuster(); super.change(); }
  entrer(c) {
    const P = this.reglages.places;
    if (P && !this.joueur(c.id) && this.humains().length >= P) throw new Error(`Cette table est réglée pour ${P} joueurs. L’hôte peut l’agrandir.`);
    super.entrer(c); if (this.phase === 'attente') this.ajuster(); // en pleine partie, le joueur IA de trop se lève à la manche suivante
  }
  ajouterBot(f) { const r = this.reglages; if (r.places && this.joueurs.length >= r.places && r.places < 12) r.places++; super.ajouterBot(f); }
  resume() { const r = super.resume(), P = this.reglages.places; return P ? { ...r, ouverte: r.ouverte && this.humains().length < P } : r; }
  sortir(id) {
    // L'hôte retire un joueur IA : il veut une table plus petite, pas un remplaçant.
    const r = this.reglages, x = this.joueur(id); if (this.phase === 'attente' && r.places && x && x.bot && !this.ajuste) r.places = Math.max(3, this.joueurs.length - 1);
    const j = this.joueur(id), enJeu = j && PHASES.includes(this.phase), u = enJeu && j.u; super.sortir(id);
    if (!u || !this.pf.salons.has(this.id) || !PHASES.includes(this.phase)) return;
    if (this.votes) { delete this.votes[id]; for (const v in this.votes) if (this.votes[v] === id) delete this.votes[v]; for (const v in this.paris) if (this.paris[v] === id) delete this.paris[v]; }
    if (this.cibles) this.cibles = this.cibles.filter((x) => x !== id);
    if (this.phase === 'bilan' || this.phase === 'depart') return;
    if (this.phase === 'devine') { if (this.part === id) this.apres(); return; }
    if (!u.vivant) return;
    const camp = vainqueur(this.vivants().map((x) => x.u.role)); if (camp) return this.conclure(camp, `${j.nom} a quitté la table`);
    if (this.phase === 'indice' && this.parleur === id) return this.suivant();
    if (this.phase === 'expo' && this.parleur === id) return this.montrer();
    if (this.phase === 'dessin') return this.dessinsFinis();
    if (this.phase === 'vote') this.voteFini(); else this.change();
  }
  presence(id, oui) {
    super.presence(id, oui); if (oui || this.pause) return;
    if (this.phase === 'indice' && this.parleur === id && this.finA - Date.now() > 8000 * TEMPO) { this.minuter(8, this.muet); this.change(); }
    if (this.phase === 'vote') this.voteFini(); if (this.phase === 'dessin') this.dessinsFinis();
  }

  // ---------- déroulé ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 3) throw new Error('Il faut être au moins 3. Ajoute un joueur IA.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.total = manches(this.joueurs.length, this.options.duree); this.prix = null;
    for (const j of this.joueurs) Object.assign(j, { pos: 0, u: null, bilanU: null });
    this.prochaine();
  }
  prochaine() {
    this.ajuster();
    const l = this.joueurs.filter((j) => this.la(j));
    if (this.manche >= this.total || l.length < 3) return this.finir();
    this.manche++; this.tour = 0; this.blancs = 0; this.scrutins = 0; this.votes = null; this.paris = null; this.cibles = null; this.part = null; this.resultat = null; this.verres = []; this.evenements = []; this.caprice = null; this.consigne = null; this.avis = {}; this.capricesVus ||= [];
    this.nb = l.length; const c = (this.compo = composition(this.nb, this.reglages)), P = (this.paire = this.piocherPaire()), inverse = Math.random() < 0.5;
    this.mots = { civil: inverse ? P.b : P.a, imposteur: inverse ? P.a : P.b, white: null };
    this.indicesDe = { civil: inverse ? P.ib : P.ia, imposteur: inverse ? P.ia : P.ib };
    // Les rôles tournent, d'une manche à l'autre et d'une partie à l'autre de la soirée, avec assez de hasard pour ne rien trahir.
    const infiltres = this.tournerRoles(l, c.imposteurs + c.whites), role = (id) => { const k = infiltres.indexOf(id); return k < 0 ? 'civil' : k < c.whites ? 'white' : 'imposteur'; };
    for (const j of this.joueurs) j.u = null;
    l.forEach((j) => { j.u = { role: role(j.id), vivant: true, indices: [], flair: 0, survie: 0, fantome: 0, recues: 0 }; j.bilanU ||= { flair: 0, inf: 0, infG: 0, survie: 0, victime: 0 }; });
    // Mr. White ne parle jamais le premier : il n'aurait rien à écouter.
    this.ordre = melanger(l.map((j) => j.id)); const b = this.ordre.findIndex((id) => this.joueur(id).u.role !== 'white'); this.ordre = [...this.ordre.slice(b), ...this.ordre.slice(0, b)];
    this.parole = this.manche === 1 ? `${c.imposteurs > 1 ? 'Des imposteurs se sont glissés' : 'Un imposteur s’est glissé'} parmi vous.` : `Manche ${this.manche}. Les visages ont encore changé.`;
    this.allerA('mots', this.lire('', this.manche === 1 ? 40 : 20), this.nouveauTour);
  }
  // Le PC se rappelle la soirée, même après un redémarrage ; au bout de douze heures sans jouer, un joueur repart de zéro.
  tournerRoles(l, combien) {
    const t = Date.now(), garde = Object.fromEntries(Object.entries(this.pf.db.reglage('undercover-roles') || {}).filter(([, x]) => t - x.t < 12 * 3600e3)), retards = Object.fromEntries(l.map((j) => [j.id, garde[j.id] ? garde[j.id].r : 0]));
    const pris = melanger(tirerInfiltres(l.map((j) => j.id), retards, combien)); for (const j of l) garde[j.id] = { r: Math.round(retards[j.id] * 1000) / 1000, t };
    this.pf.db.reglage('undercover-roles', garde); return pris;
  }
  // Une paire jamais vue sur ce PC, plus ou moins serrée selon la table, avec un penchant pour le ton de la soirée.
  piocherPaire() {
    const m = this.memoireMots(), r = this.reglages, A = this.options.ambiance, cle = (p) => `${p.a}|${p.b}`;
    const serre = { loin: -1.4, proches: 0, jumeaux: 1.4 }[r.mots] ?? m[this.cleSerre], permises = PAIRES.filter((p) => p.niveau <= A && (r.theme === 'tout' || p.theme === r.theme));
    let l = permises.filter((p) => !m.vus.includes(cle(p)));
    if (!l.length) { const c = new Set(permises.map(cle)); m.vus = m.vus.filter((v) => !c.has(v)); l = permises; }
    const p = l[+tirer(Object.fromEntries(l.map((x, i) => [i, poidsEcart(serre, x.ecart) * (r.theme === 'tout' && x.niveau ? (x.niveau === 2 ? 4 : 2) : 1)])))];
    m.vus.push(cle(p)); this.pf.db.reglage('undercover', m); return p;
  }
  nouveauTour() {
    this.tour++; this.votes = null; this.paris = null; this.cibles = null; this.part = null; this.detail = null;
    if (this.tour > 1 && this.reglages.consignes !== 'aucune') { const c = this.piocherCaprice(); this.consigne = c; this.caprice = c ? c.t : null; }
    // Chaque tour commence une place plus loin.
    const n = this.ordre.length, d = (this.tour - 1) % n; this.file = [...this.ordre.slice(d), ...this.ordre.slice(0, d)]; this.debutTour = true; if (this.phase !== 'indice') this.dernierIndice = null; // deux tours à la suite : la voix lit encore le dernier indice du premier
    if (this.dessine) this.dessinerTous(); else this.suivant();
  }
  // En dessin, tout le monde dessine en même temps : personne n'attend, et personne ne copie. Puis les dessins se montrent un par un.
  // Mr. White n'a pas de mot : son téléphone lui montre les dessins déjà finis, et rien ne dit à la table qui a fini.
  dessinerTous() {
    this.parleur = null; this.rendus = {}; const s = (this.consigne && this.consigne.secondes) || 0;
    this.allerA('dessin', s ? s + 3 : this.lire('', 60), this.exposer); // trois secondes pour lire la consigne
    for (const j of this.vivants().filter((x) => x.bot)) this.bientot(s ? 5000 + Math.random() * (s - 8) * 1000 : (j.u.role === 'white' ? 14000 : 6000) + Math.random() * 14000, () => { if (j.u && j.u.vivant) { this.rendus[j.id] = this.dessinDuBot(j); this.dessinsFinis(); } });
  }
  dessinsFinis() {
    if (this.vivants().some((j) => this.la(j) && !this.rendus[j.id])) return this.change();
    if (this.clos !== this.cle) { this.clos = this.cle; this.minuter(1, this.exposer); } this.change();
  }
  exposer() { this.montrer(); }
  montrer() {
    let j = null; while (this.file.length && !(j && j.u && j.u.vivant)) j = this.joueur(this.file.shift());
    if (!j || !j.u || !j.u.vivant) return this.tour < toursAvantVote(this.nb) ? this.nouveauTour() : this.debattre();
    const r = this.rendus[j.id] || {}; j.u.indices.push({ tour: this.tour, texte: r.sujet || null, idee: r.idee || null, dit: false, dessin: r.traits || [] }); this.parleur = j.id;
    this.allerA('expo', this.vivants().length > 7 ? 3.6 : 5, this.montrer);
  }
  // L'idée d'un joueur IA, puis son coup de crayon. Il ne dessine jamais l'un des deux mots.
  dessinDuBot(j) {
    const M = [this.mots.civil, this.mots.imposteur], pris = [...this.table_().flatMap((x) => x.u.indices.map((i) => i.idee)), ...Object.values(this.rendus).map((r) => r.idee)], montrables = (l) => l.filter((t) => saitMontrer(t, M)), libres = (l) => montrables(l).filter((t) => !pris.includes(idee(t)));
    const vagues = libres(j.u.role === 'white' ? PAIRES.filter((p) => p.theme === this.paire.theme && p !== this.paire && p.niveau <= this.options.ambiance).flatMap((p) => p.deux) : this.paire.deux), precis = j.u.role === 'white' ? [] : libres(this.indicesDe[j.u.role]);
    const l = precis.length && (!vagues.length || Math.random() < 0.4 + 0.15 * (this.tour - 1)) ? precis : vagues, neufs = DU_THEME[this.paire.theme].filter((n) => !pris.includes(n) && !M.some((m) => idee(m) === n)), talent = 0.4 + Math.random() * 0.55;
    // À court d'idées neuves : quelque chose du thème, puis une idée déjà vue, comme à une vraie table.
    const reste = l.length || neufs.length ? l : montrables(j.u.role === 'white' ? [] : [...this.paire.deux, ...this.indicesDe[j.u.role]]), sujet = reste.length ? hasard(reste) : null, nom = sujet ? null : hasard(neufs.length ? neufs : DU_THEME[this.paire.theme]);
    return { sujet, idee: sujet ? idee(sujet) : nom, traits: this.dedoubler(plier(illustrer(sujet || '', { talent, nom }), this.consigne)) };
  }
  dedoubler(traits) { return this.consigne && this.consigne.miroir ? [...traits, ...traits.map((t) => ({ c: t.c, p: t.p.map((v, i) => (i % 2 ? v : 300 - v)) }))] : traits; }
  // À l'écrit, seulement des consignes que le PC sait vérifier et que les joueurs IA encore à table sauront tenir.
  // La consigne est lue à toute la table : elle ne contient jamais l'un des deux mots secrets (« grand-mère » dans « Ce que ta grand-mère en dirait »).
  piocherCaprice() {
    const muette = (c) => !trahit(c.t, this.mots.civil) && !trahit(c.t, this.mots.imposteur);
    if (this.dessine) { const D = DESSINES.filter(muette); let l = D.filter((c) => !this.capricesVus.includes(c.id)); if (!l.length) { this.capricesVus = this.capricesVus.filter((v) => !D.some((c) => c.id === v)); l = D; } const c = hasard(l); this.capricesVus.push(c.id); return c; }
    const ecrit = this.reglages.indices === 'ecrit', robots = this.vivants().filter((j) => j.bot).length, cle = (c) => c.id || c.t;
    const ok = (ecrit ? ECRITS : ORAUX).filter((c) => muette(c) && (this.reglages.consignes !== 'sansLettres' || !surLesLettres(c)) && (c.n || 0) <= this.options.ambiance && (!c.ok || !robots || this.passePartout(c).length >= robots * 2));
    // Une fois sur trois environ, une contrainte de lettre. Sinon une autre consigne ; aucune ne revient avant que sa famille soit épuisée.
    const lettre = Math.random() < 0.35, famille = ok.filter((c) => !!c.lettre === lettre), dispo = famille.length ? famille : ok;
    let l = dispo.filter((c) => !this.capricesVus.includes(cle(c))); if (!l.length) { this.capricesVus = this.capricesVus.filter((v) => !dispo.some((c) => cle(c) === v)); l = dispo; }
    const c = l.length ? hasard(l) : null; if (c) this.capricesVus.push(cle(c)); return c;
  }
  // Ce qui a déjà été dit dans la manche, et par qui : { par, mot, avant } si ce texte répète quelqu'un.
  dejaDit(texte) { for (const j of this.table_()) for (const i of j.u.indices) { const mot = i.texte && repete(texte, i.texte); if (mot) return { par: j, mot, avant: i.texte }; } return null; }
  vend(t, mot) { return trahit(t, mot) || !!repete(t, mot); }
  libre(t) { return !this.vend(t, this.mots.civil) && !this.vend(t, this.mots.imposteur) && !this.dejaDit(t); }
  passePartout(c = null) { return (c && c.ok ? PASSE_PARTOUT.filter((t) => c.ok(t)) : PASSE_PARTOUT.slice(0, VAGUES)).filter((t) => this.libre(t)); }
  suivant() {
    let j = null; while (this.file.length && !(j && j.u && j.u.vivant)) j = this.joueur(this.file.shift());
    if (!j || !j.u || !j.u.vivant) return this.tour < toursAvantVote(this.nb) ? this.nouveauTour() : this.debattre();
    this.parleur = j.id;
    this.allerA('indice', j.bot ? 20 : !j.connecte ? 8 : this.lire('', this.reglages.indices === 'ecrit' ? (this.caprice ? 65 : 50) : 35), this.muet);
    if (j.bot) this.bientot(2600 + Math.random() * 2200, () => this.noterIndice(j, this.indiceDuBot(j)));
  }
  muet() { const j = this.joueur(this.parleur); if (j && j.u) this.noterIndice(j, null); else this.suivant(); }
  noterIndice(j, texte, dit) { j.u.indices.push({ tour: this.tour, texte, dit: !!dit }); this.dernierIndice = { id: j.id, texte, dit: !!dit, bot: j.bot }; this.debutTour = false; this.suivant(); }
  debattre() {
    this.parleur = null; const h = this.humainsAuDebat().length; if (this.dessine) this.demanderAvis();
    this.allerA('debat', h ? this.lire('', 45 + 5 * this.vivants().length) : 4, this.voter_);
  }
  // Les joueurs IA savent ce que les autres joueurs IA ont voulu dessiner. Les dessins des humains, Claude les regarde pendant le débat ; s'il tarde ou manque, ils votent sans.
  demanderAvis() {
    const ia = this.pf.ia, l = this.vivants().filter((j) => !j.bot && j.u.indices.length && j.u.indices.at(-1).dessin.length), avis = this.avis; if (!l.length || !ia || !ia.regarder || !this.vivants().some((j) => j.bot && j.u.role !== 'white')) return;
    const vus = l.map((j) => j.u.indices.at(-1)); ia.regarder([this.mots.civil, this.mots.imposteur], vus.map((i) => i.dessin)).then((n) => { if (n && this.avis === avis) n.forEach(([civil, imposteur], k) => { vus[k].avis = { civil, imposteur }; }); }, () => {});
  }
  humainsAuDebat() { return this.vivants().filter((j) => !j.bot && j.connecte); }
  voter_(cibles = null) {
    this.votes = {}; this.paris = cibles ? this.paris : {}; this.cibles = cibles; const tour = cibles ? 2 : 1;
    this.allerA('vote', this.lire('', tour === 2 ? 20 : 30), this.clore);
    for (const j of this.vivants().filter((x) => x.bot)) this.bientot(1500 + Math.random() * 4000, () => { if (!j.u || !j.u.vivant) return; const v = this.voteDuBot(j); if (v !== undefined) { this.votes[j.id] = v; if (!this.voteFini()) this.change(); } });
  }
  eligibles(id) { return this.vivants().filter((j) => j.id !== id && (!this.cibles || this.cibles.includes(j.id))).map((j) => j.id); }
  voteFini() {
    if (this.phase !== 'vote' || this.vivants().some((j) => this.la(j) && this.votes[j.id] === undefined && this.eligibles(j.id).length)) return false;
    if (!this.clos || this.clos !== this.cle) { this.clos = this.cle; this.minuter(1.2, this.clore); } this.change(); return true; // un dernier instant pour changer d'avis
  }
  clore() {
    const r = depouiller(this.votes), tete = r.tete.map((c) => this.trouver(c)).filter(Boolean);
    if (tete.length > 1 && !this.cibles) return this.voter_(tete.map((j) => j.id));
    const j = tete.length === 1 ? tete[0] : null; this.detail = Object.fromEntries(Object.entries(this.votes));
    for (const id in this.votes) { const x = this.trouver(id); if (x && x.u) deciderQui(this, x, 'accuser', this.eligibles(x.id).map((i) => this.joueur(i)), this.joueur(this.votes[id]), { epreuve: 'undercover', role: x.u.role === 'civil' ? 'civil' : 'infiltré' }); }
    for (const id in this.votes) { const v = this.trouver(id), c = this.joueur(this.votes[id]); if (!v || !v.u || !c || !c.u) continue; c.u.recues++; if (v.u.role === 'civil' && c.u.role !== 'civil') { v.u.flair++; v.bilanU.flair++; } if (v.u.role === 'civil' && !v.bot) this.apprendreFlair(v, c.u.role !== 'civil'); }
    if (j) for (const id in this.paris) { const f = this.trouver(id); if (f && f.u && !f.u.vivant && this.paris[id] === j.id) f.u.fantome++; }
    this.part = j ? j.id : null; this.scrutins++;
    if (!j) { this.blancs++; this.parole = this.blancs >= 2 ? 'Encore personne. La table a trop hésité.' : 'Personne ne quitte la table.'; return this.allerA('depart', 8, this.apres); }
    j.u.vivant = false; if (j.u.role === 'civil') { j.bilanU.victime++; if (!j.bot) apprendre(j.profil, 'popularite', 0.85); }
    this.parole = `${j.nom} était ${ROLES[j.u.role]}.`;
    this.allerA('depart', 9, j.u.role === 'white' ? this.laisserDeviner : this.apres);
    // Le rôle se retourne après un temps de suspense. Chaque imposteur démasqué a droit à la grande apparition, sur tous les écrans.
    const montre = { imposteur: { surgit: 'bete', cri: 'rugissement', vibre: 'peur', texte: 'Imposteur !' }, white: { surgit: 'spectre', cri: 'strident', vibre: 'peur', texte: 'Mr. White !' }, civil: { cri: 'impact', vibre: 'choc' } }[j.u.role];
    this.effet({ cri: 'coeur', vibre: 'coeur' }); this.bientot(1300, () => this.effet(montre));
  }
  laisserDeviner() {
    const j = this.joueur(this.part); if (!j || !this.la(j)) return this.apres();
    this.parole = 'Mr. White a une dernière chance : trouver le mot des civils.'; this.allerA('devine', this.lire('', 40), this.apres);
    if (j.bot) this.bientot(5000, () => { if (Math.random() < chanceDeDeviner(this.tour)) this.conclure('infiltres', `${j.nom} a deviné le mot`, true); else this.apres(); });
  }
  apres() {
    const camp = this.blancs >= 2 && this.part === null ? 'infiltres' : vainqueur(this.vivants().map((j) => j.u.role));
    if (this.part !== null) for (const j of this.vivants()) if (j.u.role !== 'civil') { j.u.survie++; j.bilanU.survie++; }
    const limite = votesASurvivre(this.nb, this.compo); if (!camp && limite && this.scrutins >= limite) return this.conclure('infiltres', this.vivants().filter((j) => j.u.role !== 'civil').length > 1 ? `Des imposteurs ont survécu à ${limite} votes` : `Un imposteur a survécu à ${limite} votes`);
    if (camp) return this.conclure(camp, this.blancs >= 2 && this.part === null ? 'Deux votes sans départ' : camp === 'civils' ? 'Plus un seul imposteur' : 'Les imposteurs sont assez nombreux pour bloquer tous les votes');
    this.nouveauTour();
  }

  // ---------- ce que font les joueurs ----------
  // { dit } : j'ai donné mon indice à voix haute. { indice } : je l'écris. { vote } : j'accuse, ou je parie si je suis éliminé. { devine } : Mr. White tente un mot.
  action(id, v) {
    const j = this.joueur(id); if (!j || !v || typeof v !== 'object' || !PHASES.includes(this.phase)) return;
    if (this.pause) throw new Error('La partie est en pause.');
    if (v.dit && this.phase === 'indice' && this.parleur === id && this.reglages.indices === 'voix') return this.noterIndice(j, null, true);
    if (typeof v.indice === 'string' && this.phase === 'indice' && this.parleur === id && this.reglages.indices === 'ecrit') {
      const t = v.indice.replace(/\s+/g, ' ').trim(); if (!t || t.length > 40) throw new Error('Ton indice doit faire de 1 à 40 caractères.');
      if (j.u.role !== 'white' && this.vend(t, this.mots[j.u.role])) throw new Error('Trop proche de ton mot secret. Trouve autre chose.');
      if (this.caprice && this.consigne.ok && !this.consigne.ok(t)) throw new Error(this.consigne.non(t));
      const deja = this.dejaDit(t); if (deja) throw new Error(`« ${deja.mot} » : ${deja.par === j ? 'tu l’as' : `${deja.par.nom} l’a`} déjà dit${lisser(deja.mot) === lisser(deja.avant) ? '' : ` (« ${deja.avant} »)`}. Trouve un autre mot.`);
      return this.noterIndice(j, t);
    }
    if (Array.isArray(v.dessin) && this.phase === 'dessin' && j.u && j.u.vivant && !this.rendus[id]) {
      const t = lireTraits(v.dessin, 1600), c = this.consigne || {}; if (!t || !t.length) throw new Error('Ton dessin est vide ou illisible.');
      if ((c.traits && t.length > c.traits) || (c.encre !== undefined && t.some((x) => x.c !== c.encre))) throw new Error(`La Bête exige : ${c.t}.`);
      this.rendus[id] = { traits: this.dedoubler(t) }; return this.dessinsFinis();
    }
    if (v.vote !== undefined && this.phase === 'vote' && j.u) {
      if (!this.eligibles(id).includes(v.vote)) return;
      if (j.u.vivant) { this.votes[id] = v.vote; if (this.voteFini()) return; } else if (!this.cibles) this.paris[id] = v.vote;
      return this.change();
    }
    if (typeof v.devine === 'string' && this.phase === 'devine' && this.part === id) {
      const t = v.devine.trim().slice(0, 40); if (!t) return; this.tentative = t;
      if (memeMot(t, this.mots.civil, this.mots.imposteur)) return this.conclure('infiltres', `${j.nom} a deviné le mot`, true);
      this.parole = 'Raté.'; return this.apres();
    }
  }
  pret(id) {
    const j = this.joueur(id); if (!['mots', 'debat', 'bilan'].includes(this.phase) || this.pause || !j) return;
    this.prets.add(id); const attendus = this.phase === 'debat' ? this.humainsAuDebat() : this.humains().filter((x) => x.connecte && (x.u || this.phase === 'bilan'));
    if (attendus.length && attendus.every((x) => this.prets.has(x.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  basculerPause() {
    if (!PHASES.includes(this.phase)) return;
    if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); }
    else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(200, this.finA - Date.now()), suite: this.suite }; }
    this.change();
  }

  // ---------- joueurs IA ----------
  // Un joueur IA ne connaît que son mot. Il reste vague au début, puis ose un indice plus précis pour se faire reconnaître.
  indiceDuBot(j) {
    const c = this.tour > 1 ? this.consigne : null, libres = (l) => l.filter((t) => (!c || !c.ok || c.ok(t)) && this.libre(t)), secours = this.passePartout(c);
    if (j.u.role === 'white') { // il n'a que le thème : il invente quelque chose de plausible
      const l = libres(PAIRES.filter((p) => p.theme === this.paire.theme && p !== this.paire && p.niveau <= this.options.ambiance).flatMap((p) => p.deux)); return hasard(l.length ? l : secours);
    }
    const vagues = libres(this.paire.deux), precis = libres(this.indicesDe[j.u.role]), ose = Math.random() < 0.25 + 0.2 * (this.tour - 1) + 0.2 * (j.profil.traits.audace.v - 0.5);
    const l = (ose && precis.length) || !vagues.length ? precis : vagues; return hasard(l.length ? l : secours) || null; // à court d'idées : muet
  }
  // Pour voter, il compare à son propre mot les indices qu'il peut lire. Ceux dits à voix haute, il ne les entend pas :
  // un léger penchant remplace son oreille (un infiltré lui paraît une fois et demie plus louche), comme à une table ordinaire.
  voteDuBot(j) {
    const l = this.eligibles(j.id); if (!l.length) return undefined; if (j.u.role === 'white') return hasard(l);
    const autre = j.u.role === 'civil' ? 'imposteur' : 'civil', dans = (t, liste_) => liste_.some((x) => lisser(x) === lisser(t)), poids = {};
    for (const id of l) {
      const c = this.joueur(id); let w = 1;
      for (const i of c.u.indices) w *= i.dessin && !i.texte ? (!i.dessin.length ? 1.4 : i.avis ? Math.exp((i.avis[autre] - i.avis[j.u.role]) * 0.13) : c.bot || c.u.role === j.u.role ? 1 : 1.5) : !i.texte ? (i.dit ? (c.u.role === j.u.role ? 1 : 1.5) : 1.4) : dans(i.texte, this.indicesDe[j.u.role]) ? 0.4 : dans(i.texte, this.indicesDe[autre]) ? 3.5 : dans(i.texte, this.paire.deux) ? 0.9 : i.tour > 1 ? 1.1 : 1.6; // sous un caprice, un indice à côté du mot n'a rien de louche
      poids[id] = w * w;
    }
    const c = tirer(poids); return l.find((id) => String(id) === String(c));
  }

  // ---------- fin de manche ----------
  apprendreFlair(j, juste) { const p = (j.profil.undercover ||= { votes: 0, justes: 0, inf: 0, infG: 0 }); p.votes++; p.justes += +juste; }
  conclure(camp, raison, trouve = false) {
    this.parleur = null; const lignes = {}, civilsGagnent = camp === 'civils';
    if (trouve) this.trouve = true;
    for (const j of this.table_()) {
      const u = j.u, gain = gainCamp(u.role, camp, this.nb, this.compo), points = gain + u.flair * GAINS.flair + u.survie * GAINS.survie + u.fantome * GAINS.fantome, inf = u.role !== 'civil';
      j.pos += points; const detail = [gain && `${gain} pour la victoire`, u.flair && `${u.flair} de flair`, u.survie && `${u.survie} de survie`, u.fantome && `${u.fantome} de fantôme`].filter(Boolean).join(', ');
      lignes[j.id] = { role: u.role, ok: gain > 0, points, texte: ROLES[u.role] + (detail ? ' · ' + detail : '') };
      if (inf) { j.bilanU.inf++; j.bilanU.infG += +(gain > 0); }
      if (!j.bot && inf) { const p = (j.profil.undercover ||= { votes: 0, justes: 0, inf: 0, infG: 0 }); p.inf++; p.infG += +(gain > 0); apprendre(j.profil, 'sincerite', u.vivant ? 0.1 : 0.7); }
    }
    this.evenements = []; this.verres = [];
    // Le camp perdant paie, une pénalité par manche. Gagner remet le compteur des pénalités corsées à zéro.
    for (const j of this.table_()) { const l = lignes[j.id]; if (l.ok) j.serie = 0; else if (!j.bot && j.connecte) this.penaliser(j, l.role === 'civil' ? 'les imposteurs t’ont eu' : 'imposteur démasqué'); }
    if (this.reglages.mots === 'adapte' && this.humains().length > 1) { const m = this.memoireMots(), k = this.cleSerre; m[k] = resserrer(m[k], this.nb, civilsGagnent, this.compo); this.pf.db.reglage('undercover', m); }
    this.resultat = { camp, raison, trouve, titre: civilsGagnent ? 'Les civils gagnent' : 'Les imposteurs gagnent', mots: { civil: this.mots.civil, imposteur: this.mots.imposteur }, tentative: this.tentative || null, remarque: this.remarque(), lignes };
    this.tentative = null; this.parole = this.resultat.titre + '.'; this.sauver();
    this.allerA('bilan', this.lire('', 22), this.prochaine); if (!civilsGagnent) this.effet({ cri: 'rire' });
  }
  // Ce que la Bête a retenu de quelqu'un, toutes soirées confondues.
  remarque() {
    const l = this.humains().map((j) => [j, j.profil.undercover]).filter(([j, p]) => p && j.u), menteur = l.filter(([, p]) => p.inf >= 3).sort((a, b) => b[1].infG / b[1].inf - a[1].infG / a[1].inf)[0], flair = l.filter(([, p]) => p.votes >= 6).sort((a, b) => b[1].justes / b[1].votes - a[1].justes / a[1].votes)[0];
    const phrases = []; if (menteur && menteur[1].infG) phrases.push(`${menteur[0].nom} a gagné ${menteur[1].infG} fois sur ${menteur[1].inf} en imposteur. Je prends des notes.`);
    if (flair) phrases.push(`${flair[0].nom} accuse juste ${Math.round(flair[1].justes / flair[1].votes * 100)} % du temps. Méfiez-vous.`);
    return phrases.length ? hasard(phrases) : null;
  }
  prixDeLaSoiree() {
    const l = this.joueurs.filter((j) => j.bilanU), prix = [], premier = (f) => l.reduce((m, j) => (f(j) > (m ? f(m) : 0) ? j : m), null); let j;
    if ((j = premier((x) => x.bilanU.flair))) prix.push({ icone: '🔎', id: j.id, texte: `meilleur flair : ${s1(j.bilanU.flair, 'accusation')} juste${j.bilanU.flair > 1 ? 's' : ''}` });
    if ((j = premier((x) => x.bilanU.survie))) prix.push({ icone: '🎭', id: j.id, texte: `meilleure couverture : ${s1(j.bilanU.survie, 'vote')} traversé${j.bilanU.survie > 1 ? 's' : ''} en imposteur` });
    if ((j = premier((x) => x.bilanU.victime))) prix.push({ icone: '🐑', id: j.id, texte: `tête de coupable : éliminé ${j.bilanU.victime} fois pour rien` });
    return prix;
  }
  lecon(j) {
    const b = j.bilanU; if (!b) return 'a regardé les autres mentir';
    if (b.infG) return `a trompé toute la table ${b.infG} fois`; if (b.flair >= 3) return `a flairé les imposteurs ${b.flair} fois`; if (b.victime) return 'a une tête de coupable, à tort';
    return b.inf ? 'ment encore trop mal pour la Bête' : 'est resté du côté des civils';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    clearTimeout(this.minuteur); this.oublierReprise(); this.pause = null; this.verres = []; this.evenements = []; this.resultat = null;
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = j.bot ? null : this.lecon(j), place = places[j.id];
      if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.prix = this.prixDeLaSoiree(); this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const g = this.classement.filter((c) => c.place === 1).map((c) => c.nom); this.parole = `${liste(g)} ${g.length > 1 ? 'gagnent' : 'gagne'} la soirée !`;
    for (const j of this.joueurs) j.u = null; this.mots = null;
    this.allerA('fin', 900, this.fermer);
  }
  rejouer() { if (this.phase === 'fin') { this.prix = null; this.caprice = null; for (const j of this.joueurs) j.u = j.bilanU = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  minutes(n, c) { const T = toursPrevus(n, c); let s = 45, v = n; for (let t = 0; t < T; t++) { s += Math.min(1, T - t) * (this.dessine ? v * 6 + 135 : v * 13 + 85); v = Math.max(2, v - 1); } return Math.max(5, Math.round(s * manches(n, this.options.duree) / 60 / 5) * 5); }
  momentsReaction() { return ['depart', 'bilan', 'fin']; }
  vue(id) {
    const moi = this.joueur(id), u = moi && moi.u, enJeu = PHASES.includes(this.phase), fini = this.phase === 'bilan', n = Math.max(3, Math.min(12, this.phase === 'attente' ? this.joueurs.length : this.nb || 3)), depart = this.phase === 'depart', c = enJeu ? this.compo : composition(n, this.reglages), max = maxInfiltres(this.tableVisee());
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.undercover.nom, min: 3, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, table: this.reglages, themes: this.phase === 'attente' ? this.themes() : null,
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: this.phase === 'attente' ? manches(n, this.options.duree) : this.total, minutes: this.phase === 'attente' ? this.minutes(n, c) : null, parole: this.parole,
      humeur: { mots: 'plateau', indice: 'plateau', dessin: 'plateau', expo: 'plateau', debat: 'defi', vote: 'defi', depart: 'white', devine: 'white', bilan: 'plateau' }[this.phase] || null, lecture: this.lecture(), verres: this.verres, offre: null, plafond: this.plafond(), regles: [], evenements: [],
      roles: c, chances: cible(n, c), limite: votesASurvivre(n, c), choix: this.phase === 'attente' ? { max, whites: Math.min(MAX_WHITES, Math.max(1, max - 1)), minWhite: MIN_WHITE, humains: this.humains().length } : null, avantVote: toursAvantVote(n), gains: { ...GAINS, ...gains(n, c) }, scrutins: enJeu ? this.scrutins || 0 : 0, tour: enJeu ? this.tour : 0, caprice: enJeu ? this.caprice : null, verifie: enJeu && !!this.caprice && this.reglages.indices !== 'voix', regle: enJeu && this.dessine && this.consigne ? this.consigne : null, rendus: this.phase === 'dessin' ? [this.vivants().filter((j) => this.rendus[j.id]).length, this.vivants().filter((j) => this.la(j) || this.rendus[j.id]).length] : null, parleur: ['indice', 'expo'].includes(this.phase) ? this.parleur : null, ordre: enJeu ? this.ordre : [], blancs: this.blancs || 0,
      part: ['depart', 'devine'].includes(this.phase) ? this.part : null, detail: depart ? this.detail : null, cibles: this.phase === 'vote' ? this.cibles : null,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1,
        pret: !!(this.prets && this.prets.has(j.id)), joue: !!j.u, vivant: !!(j.u && j.u.vivant), role: j.u && (!j.u.vivant || fini) ? j.u.role : null, indices: j.u ? j.u.indices.map(({ tour, texte, dit, dessin }) => (dessin ? { tour, dessin } : { tour, texte, dit })) : [], aVote: this.phase === 'vote' && !!this.votes && this.votes[j.id] !== undefined })),
      // Seul le téléphone du joueur reçoit son mot. On ne lui dit pas s'il est un imposteur : à lui de le comprendre.
      moi: moi ? { id, joue: !!u, vivant: !!(u && u.vivant), mot: u && u.role !== 'white' && enJeu ? this.mots[u.role] : null, white: !!u && u.role === 'white', theme: u && u.role === 'white' && enJeu ? this.paire.theme : null, vote: this.phase === 'vote' ? (u && u.vivant ? this.votes[id] : this.paris[id]) ?? null : null,
        dessin: this.phase === 'dessin' && this.rendus[id] ? this.rendus[id].traits : null, epaule: this.phase === 'dessin' && u && u.role === 'white' && u.vivant ? Object.entries(this.rendus).filter(([k]) => k !== String(id)).map(([, r]) => r.traits) : null } : null,
      resultat: fini ? this.resultat : null, prix: this.phase === 'fin' ? this.prix : null, classement: this.phase === 'fin' ? this.classement : null,
    };
  }
  // La voix ne lit jamais un mot secret, même à la fin. Des indices, elle ne lit que ceux des joueurs IA, choisis dans la base.
  lecture() {
    const nom = (id) => this.nom(id), d = this.dernierIndice, avant = d && d.bot && d.texte ? `${nom(d.id)} dit : ${d.texte}. ` : '';
    switch (this.phase) {
      case 'attente': return null;
      case 'mots': return this.manche === 1 ? `Undercover. ${JEUX.undercover.regle}${this.compo.whites > 1 ? ' Les Mr. White, eux, n’ont pas de mot du tout.' : this.compo.whites ? ' Mr. White, lui, n’a pas de mot du tout.' : ''} Regardez votre mot, sans le montrer.` : `Manche ${this.manche}. Regardez votre nouveau mot.`;
      case 'indice': { return `${avant}${this.debutTour && this.caprice ? `La Bête exige : ${this.caprice}. ` : ''}À toi, ${nom(this.parleur)}.`; }
      case 'dessin': return `${this.caprice ? `La Bête exige : ${this.caprice}. ` : ''}Dessinez votre indice.`;
      case 'expo': return `Le dessin de ${nom(this.parleur)}.`;
      case 'debat': return `${avant}Qui sonne faux ? Débattez.`;
      case 'vote': return this.cibles ? `Égalité entre ${liste(this.cibles.map(nom))}. On revote.` : 'Votez. Qui n’est pas des nôtres ?';
      case 'depart': case 'devine': return this.parole;
      case 'bilan': { const b = this.verres.filter((v) => v.boit).map((v) => nom(v.id)), r = this.resultat; return `${r.titre}. ${r.raison}.${b.length ? ` ${liste(b)} ${b.length > 1 ? 'boivent' : 'boit'}.` : ''}${r.remarque ? ' ' + r.remarque : ''}`; }
      case 'fin': return this.parole;
      default: return '';
    }
  }
}

JEUX.undercover = {
  section: 'bluff', nom: 'Undercover', accroche: 'Tout le monde a un mot secret, presque le même. Les imposteurs en ont un autre, et ne le savent pas. Parle assez pour rassurer, pas assez pour te trahir.', duree: 'De 3 à 12, 10 à 40 min', min: 3, max: 12, musique: 'bluff', familles: [], classe: Undercover.prototype,
  regle: 'Les civils ont tous le même mot. Les imposteurs ont un mot voisin, et ne le savent pas. Donnez chacun un indice, débattez, puis votez.',
};
