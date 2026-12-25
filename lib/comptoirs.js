// La Guerre des comptoirs : deux bars rivaux se font face, d'une époque à l'autre. Un duel à la fois ; les autres parient et votent les tournées.
// Ici : le programme des duels, les paris, les points et les pénalités. Le duel lui-même est dans comptoirs-monde.js.
import { melanger } from './defis.js';
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui, deciderTendance } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { EPOQUES, LONGUEUR, MAX_FILE, MAX_TROUPES, Monde, Patron, prix, ROLES, simuler, TERRASSE, TOURNEES, TROUPES } from './comptoirs-monde.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 160, normal: 240, long: 330 };
const NIVEAUX = { doux: 0.15, normal: 0.5, feroce: 1 };
// Un duel distribue 40 points à deux joueurs, soit 20 en moyenne. Un pari juste rend 10 divisé par la chance estimée du bar choisi :
// parier sur le favori ou sur l'outsider vaut donc 10 points en moyenne, moitié moins que jouer.
export const POINTS = { gagne: 40, nul: 20, perd: 0 };
export const chance = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
export const cote = (p) => Math.max(10, Math.min(100, Math.round(10 / p)));
const FORCE_IA = (n) => 815 + 370 * n; // calé sur les duels simulés : le niveau 0,9 bat le niveau 0,3 environ quatre fois sur cinq
const BETE = { id: 'bete', nom: 'La Bête', emoji: '👁️', couleur: '#ff6a4d', bot: true };
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export class Comptoirs extends Salon {
  get reglages() { return (this.guerre ||= { niveau: 'adapte', manches: 3, passages: 1, libre: false }); }
  regler(o) {
    const r = this.reglages;
    if (this.phase === 'attente') {
      if (Object.hasOwn(NIVEAUX, o.niveau ?? '') || o.niveau === 'adapte') r.niveau = o.niveau;
      if ([1, 3, 5].includes(o.manches)) r.manches = o.manches;
      if ([1, 2].includes(o.passages)) r.passages = o.passages;
      if (o.duree === 'libre' || Object.hasOwn(DUREES, o.duree ?? '')) r.libre = o.duree === 'libre'; // sans limite de temps : propre à ce jeu, donc hors des options communes
    }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.comptoirs.max) throw new Error('La Guerre des comptoirs se joue à 8 au maximum.'); }
  entrer(c) {
    const neuf = !this.joueur(c.id); if (neuf) this.plein(); super.entrer(c);
    // Arrivé en plein tournoi : on affronte la Bête à la fin, autant de fois que les autres jouent.
    if (neuf && this.programme && !['attente', 'fin'].includes(this.phase)) { if (!this.serie) for (let i = 0; i < this.passages; i++) this.programme.push([c.id, null]); this.change(); }
  }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  // Celui qui part laisse son bar à l'ordinateur, et la Bête prend sa place dans les duels suivants.
  sortir(id) {
    if (this.programme) this.programme = this.programme.map((d, i) => (i < this.manche ? d : d.map((x) => (x === id ? null : x)))).filter((d) => d[0] || d[1]);
    if (this.duel) for (const c of this.duel.camps) if (c.id === id) { c.parti = true; c.id = 'parti'; }
    if (this.offre && this.offre.id === id) this.offre = null;
    super.sortir(id);
  }

  // ---------- programme ----------
  // Seul : contre la Bête. À deux : une série. À trois et plus : tout le monde joue le même nombre de duels.
  dresser() {
    const ids = melanger(this.joueurs.map((j) => j.id)), n = ids.length, r = this.reglages; this.serie = n < 3; this.passages = this.serie ? r.manches : r.passages;
    if (n === 1) return Array.from({ length: r.manches }, () => [ids[0], null]);
    if (n === 2) return Array.from({ length: r.manches }, (_, i) => (i % 2 ? [ids[1], ids[0]] : [ids[0], ids[1]]));
    if (r.passages === 1) { const l = []; for (let i = 0; i < n; i += 2) l.push([ids[i], ids[i + 1] || null]); return l; }
    const l = ids.map((id, i) => [id, ids[(i + 1) % n]]), pairs = l.filter((_, i) => i % 2 === 0), impairs = l.filter((_, i) => i % 2); return pairs.concat(impairs); // une ronde : chacun joue deux fois, rarement de suite
  }
  // La série s'arrête quand l'autre ne peut plus revenir. Les nuls comptent comme joués.
  pliee() { if (!this.serie || !this.programme || this.passages < 2) return false; const g = this.victoires || [0, 0], reste = this.programme.length - this.manche; return Math.abs(g[0] - g[1]) > reste; }

  // ---------- les patrons ----------
  camp(id) {
    if (!id) return { ...BETE }; const j = this.joueur(id);
    return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot };
  }
  dossier(j) { return (j.profil.comptoirs ||= { duels: 0, gagnes: 0, elo: 1000, niveau: 0.35, roles: {} }); }
  niveauIA(face) {
    const r = this.reglages.niveau; if (Object.hasOwn(NIVEAUX, r)) return NIVEAUX[r];
    const j = face && this.joueur(face.id); return j && !j.bot ? this.dossier(j).niveau : 0.5;
  }
  elo(c, face) { const j = this.joueur(c.id); return j && !j.bot ? this.dossier(j).elo : FORCE_IA(this.niveauIA(face)); }
  // Les goûts d'un patron IA viennent de son caractère : le casse-cou envoie des fêtardes, le prudent des videurs.
  patron(i) {
    const { camps } = this.duel, c = camps[i], face = camps[1 - i], j = this.joueur(c.id), T = j ? j.profil.traits : null, humain = this.joueur(face.id);
    const gouts = T ? { fetarde: Math.max(0, T.audace.v - 0.45) * 1.1, videur: Math.max(0, 0.55 - T.audace.v) * 1.1, lanceur: Math.max(0, T.culture.v - 0.45) * 0.9, fut: Math.max(0, 0.4 - T.loyaute.v) * 0.8 } : {};
    let connu = null; if (humain && !humain.bot && this.reglages.niveau !== 'doux') { const d = this.dossier(humain); if (d.duels >= 2) connu = d.roles; }
    return new Patron(this.monde, i, { niveau: j && !j.bot || c.parti ? 0.5 : this.niveauIA(face), gouts, connu });
  }
  pilote(i) { const c = this.duel.camps[i], j = this.joueur(c.id); return !!j && !j.bot && j.connecte; }
  public_() { return this.humains().filter((j) => j.connecte && !this.duel.camps.some((c) => c.id === j.id)); }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.victoires = [0, 0]; this.programme = this.dresser(); this.verres = []; this.evenements = []; this.offre = null;
    for (const j of this.joueurs) Object.assign(j, { pos: 0, total: { duels: 0, gagnes: 0, paris: 0, justes: 0, sortis: 0 } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null; this.duel = null;
    if (!this.joueurs.length || this.manche >= this.programme.length || this.pliee()) return this.finir();
    const d = this.programme[this.manche++]; this.duel = { camps: d.map((id) => this.camp(id)), paris: {} };
    const [a, b] = this.duel.camps, p = chance(this.elo(a, b), this.elo(b, a)); this.duel.chances = [p, 1 - p]; this.duel.cotes = [cote(p), cote(1 - p)];
    this.monde = new Monde({ duree: DUREES[this.options.duree], libre: this.reglages.libre }); this.pf.evenement(this, { type: 'trame', raz: true });
    if (a.bot && b.bot) { this.patrons = [this.patron(0), this.patron(1)]; simuler(this.monde, this.patrons); this.duel.coulisses = true; return this.compter(); } // personne n'a envie de regarder deux ordinateurs
    this.parole = this.reputation();
    for (const j of this.joueurs) if (j.bot && !d.includes(j.id)) this.duel.paris[j.id] = Math.random() < p ? 0 : 1;
    this.allerA('annonce', this.manche === 1 ? 45 : 22, this.compterAvant);
  }
  // Ce que la Bête a retenu du joueur, glissé dans la présentation.
  reputation() {
    const h = this.duel.camps.map((c) => this.joueur(c.id)).filter((j) => j && !j.bot && this.dossier(j).duels >= 2); if (!h.length) return `${this.duel.camps[0].nom} contre ${this.duel.camps[1].nom}. La rue retient son souffle.`;
    const j = h[Math.floor(Math.random() * h.length)], [r, v] = Object.entries(this.dossier(j).roles).sort((x, y) => y[1] - x[1])[0] || [];
    return r ? `La Bête se souvient : ${j.nom} envoie ${{ fetarde: 'des fêtardes', videur: 'des videurs', lanceur: 'des lanceurs', fut: 'des fûts' }[r]} ${Math.round(v * 100)} % du temps.` : `${j.nom} revient défendre son bar.`;
  }
  compterAvant() { this.patrons = [this.patron(0), this.patron(1)]; this.allerA('decompte', 3.6, this.jouer); }
  jouer() { this.dernierePhase = false; this.pause = null; this.suite = null; clearTimeout(this.minuteur); this.finA = this.monde.libre ? null : Date.now() + this.monde.duree * 1000 * TEMPO; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now(); this.tic = 0; this.boites = [];
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (const i of this.manche % 2 ? [0, 1] : [1, 0]) if (!this.pilote(i)) this.patrons[i].pas(dt);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    this.boites.push(...m.ev); m.ev = [];
    if (this.tic++ % 2 && !m.fini) return; // dix images par seconde suffisent : les écrans glissent d'une à l'autre
    const ev = this.boites; this.boites = []; const c = this.commun(); this.pf.trame(this, (f) => this.trame(f.vue === 'tv' ? null : f.joueur, ev, c), ev.some(([t]) => t !== 'jet'));
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 3.2, this.compter); return; }
    if (m.tardif !== this.dernierePhase) { this.dernierePhase = m.tardif; if (m.tardif) this.boites.push(['tardif']); this.finA = Date.now() + (m.duree - m.t) * 1000 * TEMPO; this.change(); }
  }
  commun() {
    const m = this.monde;
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), f: Math.round(m.front * 100), z: Math.round(m.invasion * 100), c: m.camps.map((c) => [Math.max(0, Math.round(c.vie * 1000)), c.epoque, c.tireuse]),
      u: m.camps.flatMap((c) => c.troupes.map((u) => [u.n, c.c, ROLES.indexOf(u.role), u.epoque, Math.round(u.p * 10), Math.max(1, Math.round(u.pv / u.max * 100)), +u.bouge, u.coups])),
      v: m.vote ? [m.vote.choix[0], m.vote.choix[1], Object.values(m.vote.voix).filter((x) => x === 0).length, Object.values(m.vote.voix).filter((x) => x === 1).length, Math.round((m.vote.fin - m.t) * 10)] : null,
      o: m.tournee && m.t < m.tournee.fin ? [m.tournee.id, Math.round((m.tournee.fin - m.t) * 10), Math.round(TOURNEES[m.tournee.id].duree * 10)] : null, l: m.tardif ? 1 : 0, n: Math.round(m.neutre * 1000) };
  }
  // Les pièces, la renommée et la file ne partent qu'à leur propriétaire.
  trame(joueur, ev = [], commun = this.commun()) {
    const i = joueur ? this.duel.camps.findIndex((c) => c.id === joueur) : -1, m = this.monde; if (i < 0) return { ...commun, ev, moi: null };
    const c = m.camps[i], T = c.file[0] && TROUPES[c.file[0].role];
    return { ...commun, ev, moi: { o: Math.floor(c.or), r: Math.floor(c.renom), q: c.file.map((q) => ROLES.indexOf(q.role)), a: T ? Math.min(100, Math.round(c.prepa / T.prepa * 100)) : 0, w: Math.max(0, Math.ceil(c.coupA - m.t)), p: ROLES.map((r) => prix(c, r, m)), d: m.coutTireuse(c), n: c.troupes.length + c.file.length } };
  }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.finA = this.monde.libre ? null : Date.now() + this.pause.reste; this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: this.monde.libre ? null : Math.max(1000, this.finA - Date.now()) }; }
    } else if (['annonce', 'decompte', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { t: troupe }, { x: 1 } annule la dernière commande, { d: 1 } la tireuse, { e: 1 } l'époque, { c: 0 à 1 } le coup de comptoir ; { pari: 0 ou 1 }, { vote: 0 ou 1 } pour le public.
  action(id, v) {
    if (!v || typeof v !== 'object' || !this.joueur(id) || !this.duel) return;
    const i = this.duel.camps.findIndex((c) => c.id === id);
    if (this.pause) return;
    if (v.pari !== undefined) { if (i < 0 && this.phase === 'annonce' && [0, 1].includes(v.pari)) { this.duel.paris[id] = v.pari; this.change(); } return; }
    if (this.phase !== 'jeu') return; const m = this.monde;
    if (v.vote !== undefined) { if (i < 0) m.voter(v.vote, id); return; }
    if (i < 0) return;
    if (typeof v.t === 'string' && ROLES.includes(v.t)) m.former(i, v.t); else if (v.x) m.annuler(i); else if (v.d) m.renforcer(i); else if (v.e) m.evoluer(i); else if (Number.isFinite(v.c)) m.frapper(i, v.c);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, { camps, paris, cotes, chances } = this.duel, g = m.vainqueur, lignes = {}, nul = g === null; this.verres = []; this.evenements = []; this.offre = null;
    // Avant de compter : le rang noté est celui que chacun voyait pendant la manche.
    camps.forEach((c, i) => { const j = this.joueur(c.id), v = m.camps[i].bilan.envoyes; if (j && j.connecte && Object.values(v).reduce((x, y) => x + y, 0) >= 4) deciderTendance(this, j, 'troupe', Object.fromEntries(ROLES.map((r) => [r, v[r] || 0])), { face: camps[1 - i].bot ? 'ia' : String(camps[1 - i].id) }); });
    camps.forEach((c, i) => {
      const j = this.joueur(c.id), b = m.camps[i].bilan; c.vie = Math.round(m.camps[i].vie * 100); if (!j) return;
      const gagne = g === i, pts = nul ? POINTS.nul : gagne ? POINTS.gagne : POINTS.perd; j.pos += pts; j.total ||= { duels: 0, gagnes: 0, paris: 0, justes: 0, sortis: 0 }; j.total.duels++; j.total.gagnes += +gagne; j.total.sortis += b.sortis;
      lignes[j.id] = { role: 'duel', ok: gagne, points: pts, texte: `${s1(b.sortis, 'client')} mis dehors, ${EPOQUES[m.camps[i].epoque].nom.toLowerCase()}` };
      if (!j.bot) {
        const d = this.dossier(j), n = Object.values(b.envoyes).reduce((x, y) => x + y, 0), v = nul ? 0.5 : +gagne; d.elo = Math.round(d.elo + 32 * (v - chances[i])); d.duels++; d.gagnes += +gagne;
        if (n >= 4) for (const r of ROLES) d.roles[r] = Math.round(((d.roles[r] ?? b.envoyes[r] / n) * 0.6 + b.envoyes[r] / n * 0.4) * 1000) / 1000;
        if (camps[1 - i].bot) d.niveau = Math.max(0, Math.min(1, d.niveau + (v - 0.5) * (0.12 + 0.16 * Math.abs(m.camps[0].vie - m.camps[1].vie)))); // plus la victoire est nette, plus la Bête monte d'un cran
        if (n >= 4) apprendre(j.profil, 'audace', Math.min(1, (b.envoyes.fetarde * 1.3 + b.envoyes.fut) / n)); apprendre(j.profil, 'adresse', v * 0.8 + 0.1); if (m.camps[i].epoque) apprendre(j.profil, 'vitesse', Math.max(0.1, Math.min(0.9, 1.4 - b.epoques[1] / (m.duree * 0.24))));
        if (gagne) j.serie = 0; else if (!nul && j.connecte) this.penaliser(j, m.ardoise ? 'bar fermé, et l’ardoise à payer' : 'son bar a fermé', m.ardoise ? 2 : 1);
      }
    });
    for (const id in paris) {
      const j = this.joueur(isNaN(id) ? id : +id); if (!j) continue; const ok = !nul && paris[id] === g, pts = ok ? cotes[g] : 0; j.pos += pts; j.total ||= { duels: 0, gagnes: 0, paris: 0, justes: 0, sortis: 0 }; j.total.paris++; j.total.justes += +ok;
      lignes[j.id] = { role: 'pari', ok, points: pts, texte: `avait parié sur ${camps[paris[id]].nom}` };
      if (!ok && !nul && this.options.corse && !j.bot && j.connecte) this.penaliser(j, 'mauvais pari');
    }
    if (this.serie && !nul) { const k = this.programme[0].indexOf(camps[g].id === 'bete' ? null : camps[g].id); if (k >= 0) this.victoires[k]++; }
    const v = !nul && this.joueur(camps[g].id); if (v && !v.bot && v.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: v.id };
    this.resultat = { gagnant: g, fini: m.fini, t: Math.round(m.t), titre: nul ? 'Égalité parfaite' : `${camps[g].nom} garde la rue`, sousTitre: this.recit(), lignes, coulisses: !!this.duel.coulisses };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', this.duel.coulisses ? 8 : 20, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  recit() {
    const m = this.monde, g = m.vainqueur, { camps } = this.duel; if (g === null) return 'Même clientèle des deux côtés de la rue. On remet ça ?';
    const v = m.camps[g], p = m.camps[1 - g]; if (v.epoque < p.epoque) return `Avec une époque de retard, en plus.`;
    if (m.fini === 'bar' && m.t < m.duree * 0.6) return `Rideau en ${Math.floor(m.t / 60) ? Math.floor(m.t / 60) + ' min ' : ''}${Math.round(m.t % 60)} s. ${camps[1 - g].nom} n’a pas vu passer la soirée.`;
    if (v.vie < 0.2) return `Il ne lui restait que ${Math.max(1, Math.round(v.vie * 100))} % de ses clients.`;
    return m.fini === 'bar' ? `Le bar d’en face a baissé le rideau.` : `${Math.round(v.vie * 100)} % de clients restés, contre ${Math.round(p.vie * 100)} %.`;
  }
  lecon(j) {
    const t = j.total || {}; if (t.gagnes && t.gagnes === t.duels) return `a fermé tous les bars d’en face, ${s1(t.sortis, 'client')} mis dehors`; if (t.gagnes) return `a gagné ${s1(t.gagnes, 'duel')} sur ${t.duels}`;
    if (t.justes) return `perd son bar mais lit bien le jeu : ${s1(t.justes, 'pari')} juste${t.justes > 1 ? 's' : ''}`; if (t.duels && j.pos) return 'a tenu tête au bar d’en face, sans le fermer'; return t.duels ? 'a offert sa clientèle au bar d’en face' : 'a regardé la rue depuis le trottoir';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.duel = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    const seul = this.joueurs.length === 1, g = this.victoires || [0, 0], moi = this.joueurs[0], k = seul && this.programme ? this.programme[0].indexOf(moi.id) : 0, bat = seul && g[k] > g[1 - k], places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const place = seul && !bat ? 2 : places[j.id], l = j.bot ? null : this.lecon(j);
      if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: l || (j.total ? `${s1(j.total.gagnes, 'duel')} gagné${j.total.gagnes > 1 ? 's' : ''} sur ${j.total.duels}` : '') };
    });
    if (seul && !bat && g[k] <= g[1 - k]) this.classement.unshift({ ...BETE, pos: g[1 - k] * POINTS.gagne, place: g[k] === g[1 - k] ? 2 : 1, lecon: 'connaît tes habitudes' });
    this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = v.length ? `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'règnent' : 'règne'} sur la rue de la Soif` : 'La rue de la Soif n’a pas de maître';
    this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.duel = null; this.resultat = null; this.programme = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), d = this.duel, i = d ? d.camps.findIndex((c) => c.id === id) : -1, m = this.monde;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.comptoirs.nom, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, guerre: this.reglages, nb: this.joueurs.length,
      reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: this.programme ? this.programme.length : 0, serieJeu: !!this.serie, victoires: this.serie && this.programme && d ? d.camps.map((c) => this.victoires[this.programme[0].indexOf(c.id === 'bete' ? null : c.id)] || 0) : null, parole: this.parole,
      humeur: this.phase === 'annonce' ? 'bete' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? (m && m.tardif ? 'defi' : 'plateau') : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, elo: (j.profil.comptoirs || {}).elo || null, bilan: j.profil.comptoirs ? [j.profil.comptoirs.gagnes, j.profil.comptoirs.duels] : null, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, camp: i } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      duel: d ? { camps: d.camps.map((c) => { const { nom, emoji, couleur } = this.joueur(c.id) || c; return { id: c.id, nom, emoji, couleur, bot: !!c.bot, vie: c.vie }; }), cotes: d.cotes, chances: d.chances.map((x) => Math.round(x * 100)), paris: d.paris, duree: m ? m.duree : 0, public: this.public_().length, suivant: this.programme && this.programme[this.manche] && !this.pliee() ? this.programme[this.manche].map((x) => this.camp(x).nom) : null } : null,
      fiche: d ? { L: LONGUEUR, neutre: TERRASSE.neutre, file: MAX_FILE, max: MAX_TROUPES, epoques: EPOQUES.map((e) => ({ nom: e.nom, suivante: e.suivante, coup: e.coup, attaque: e.attaque, noms: e.noms })), tournees: TOURNEES } : null,
      trame: m && ['decompte', 'jeu', 'arret'].includes(this.phase) ? this.trame(id) : null,
    };
  }
  lecture() {
    const d = this.duel; if (this.phase === 'annonce') return `${this.manche === 1 ? JEUX.comptoirs.regle + ' ' : ''}Duel ${this.manche}. ${this.parole}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return d && this.phase !== 'attente' ? '' : null;
  }
}

JEUX.comptoirs = {
  section: 'strategie', nom: 'La Guerre des comptoirs', accroche: 'Deux bars se disputent la même rue depuis l’Antiquité. Envoie tes habitués vider celui d’en face, change d’époque, et pendant ce temps les autres parient.', duree: 'De 1 à 8, 3 à 5 min par duel, ou sans limite', min: 1, max: 8, musique: 'funk', familles: [], classe: Comptoirs.prototype,
  regle: 'Envoie tes habitués dans la rue. La fêtarde bat le lanceur, le lanceur bat le videur, le videur bat la fêtarde, et le fût défonce la porte. Au milieu de la rue, personne ne perd rien. Si l’adversaire entre chez toi, tes clients s’en vont.',
};
