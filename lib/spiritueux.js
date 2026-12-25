// Spiritueux : une séance de spiritisme autour d'un verre retourné. Tout le monde le pousse en même temps, en secret, vers sa proie.
// Le verre désigne quelqu'un, puis chacun cherche qui le visait. La table est dans spiritueux-monde.js, les points dans spiritueux-points.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { tirer } from './bete.js';
import { DUREE, SEANCES, suspects, SUSPECTS, Table, tirerProies } from './spiritueux-monde.js';
import { compter, DEFI, FLAIR, prixVoeu } from './spiritueux-points.js';
import { DEFIS_ESPRIT, QUESTIONS } from './spiritueux-contenu.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, SOMMAIRE = { court: 4, normal: 6, long: 9 }, PAS = 0.05;
const RYTHME = { pose: 1.4, normal: 1, vif: 0.8 }, MODES = ['questions', 'defis', 'mixte'];
const vierge = () => ({ pts: 0, voeux: 0, flair: 0, demasque: 0, designe: 0, defis: 0, force: 0, seances: 0 });
// Les joueurs IA ont tous la même couleur ailleurs. Ici, le film trace la poussée de chacun : il faut pouvoir les distinguer.
const TEINTES = ['#b9e36b', '#f58fb0', '#6fd3e0', '#ffb27a', '#b8a4ff', '#e8b55c', '#7fc4ff', '#c9ced6', '#5fb8a5', '#ff8fd0', '#d8c48a'];
// Ce que l'esprit retient de chacun, d'une soirée à l'autre. Il le répète à la table au moment d'accuser.
export function habitude(p) {
  const e = p && p.spiritueux; if (!e || e.n < 3) return null; const l = [];
  if (e.force > 0.42) l.push('pousse fort'); else if (e.force < 0.24) l.push('pousse en douce'); if (e.tot > 0.58) l.push('part tôt'); else if (e.tot < 0.34) l.push('attend la fin'); if (e.demasque > 0.55) l.push('se fait souvent prendre'); else if (e.demasque < 0.2) l.push('passe inaperçu');
  return l.length ? 'D’habitude, ' + l.slice(0, 2).join(' et ') : 'D’habitude, imprévisible';
}

export class Spiritueux extends Salon {
  get reglages() { return (this.spiritueux ||= { esprit: 'mixte' }); }
  regler(o) { if (this.phase === 'attente' && MODES.includes(o.esprit)) this.reglages.esprit = o.esprit; super.regler(o); }
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) { clearInterval(this.boucle); this.minuter(3, this.finir); } } }
  teinte(j) { return j.bot && !j.fantomeDe ? TEINTES[this.joueurs.filter((x) => x.bot).indexOf(j) % TEINTES.length] : j.couleur; }
  rythme() { return RYTHME[this.options.rythme] || 1; }

  // ---------- arrivées et départs ----------
  entrer(c) { const neuf = !this.joueur(c.id); super.entrer(c); if (neuf && this.joueur(c.id)) this.joueur(c.id).sp = vierge(); }
  sortir(id) {
    const assis = this.table && this.table.ids.includes(id); super.sortir(id); if (!this.humains().length || ['attente', 'fin'].includes(this.phase)) return;
    if (this.joueurs.length < 3) return this.finir();
    // Une ronde de vœux ne tient plus s'il manque quelqu'un : on refait la séance, avec la même question.
    if (assis && ['voeu', 'seance', 'chute', 'accuse'].includes(this.phase)) { this.parole = 'Une chaise vide. On recommence.'; this.attabler(); }
    else if (this.phase === 'epreuve') { if (this.epreuve.id === id) this.suivante(); else this.compterVoix(); }
  }
  presence(id, oui) {
    const j = this.joueur(id); if (!j || j.connecte === oui) return; j.connecte = oui; if (this.table && this.table.j[id]) { this.table.j[id].actif = oui || j.bot; if (!oui) this.table.j[id].u = [0, 0]; }
    if (this.phase === 'accuse') this.toutDit(); if (this.phase === 'epreuve') this.compterVoix(); this.change();
  }

  // ---------- déroulé ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 3) throw new Error('Il faut être au moins 3 autour de la table. Ajoute des joueurs IA.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    Object.assign(this, { debut: Date.now(), manche: 0, total: SOMMAIRE[this.options.duree], verres: [], evenements: [], classement: null, prix: null, proies: {}, taux: [], bilan: null, epreuve: null, derniereSeance: null, seances: {} });
    for (const j of this.joueurs) { j.pos = 0; j.sp = vierge(); }
    this.souffler(); this.parole = 'Posez un doigt sur le verre.'; this.allerA('annonce', 45 * this.rythme(), this.suivante);
  }
  souffler() { if (this.pf.ia && this.pf.ia.esprit) Promise.resolve(this.pf.ia.esprit(this, this.humains().map((j) => habitude(j.profil)).filter(Boolean).slice(0, 4).join(' ; '))).catch(console.error); }
  // L'esprit choisit la séance d'après la table : si l'on se démasque trop bien, il brouille ; si personne ne trouve, il aide à voir.
  choisirSeance() {
    if (this.manche === 1) return 'simple'; const t = this.taux.length ? this.taux.reduce((a, b) => a + b, 0) / this.taux.length : 0.4, p = { simple: 1, nuit: 1.2, transe: 1.2, miroir: 1.2, dernier: 1.2 };
    if (t > 0.5) { p.nuit *= 2.2; p.dernier *= 2.2; } if (t < 0.32) { p.transe *= 2; p.simple *= 1.8; } if (this.derniereSeance !== 'simple') delete p[this.derniereSeance];
    for (const x in p) p[x] *= 0.3 ** (this.seances[x] || 0); return tirer(p); // déjà vue, une séance revient moins : une partie longue montre presque toujours les cinq
  }
  suivante() {
    if (this.manche >= this.total) return this.finir();
    this.manche++; this.verres = []; this.offre = null; this.epreuve = null; this.bilan = null; this.fois = this.manche === this.total ? 2 : 1;
    this.type = this.derniereSeance = this.choisirSeance(); this.seances[this.type] = (this.seances[this.type] || 0) + 1; const m = this.reglages.esprit, defi = m === 'defis' || (m === 'mixte' && this.manche % 2 === 0);
    // Le défi peut tomber sur n'importe qui : il respecte la limite du plus réservé. Il est annoncé avant, c'est l'enjeu.
    const niveau = Math.min(this.options.ambiance, ...(defi ? this.humains().map((j) => j.limite) : [])), ia = !defi && this.reserve('esprit');
    this.sujet = ia ? { defi: false, texte: ia.texte, ia: true } : { defi, texte: this.inedit((defi ? DEFIS_ESPRIT : QUESTIONS).filter((x) => x[0] <= niveau), (x) => 1 + x[0], (x) => x[1])[1] };
    if (this.manche % 4 === 0) this.souffler(); this.parole = defi ? 'L’esprit veut un spectacle.' : 'L’esprit va répondre.'; this.attabler();
  }
  pilote(j) {
    const T = j.profil.traits, e = j.profil.spiritueux, f = Math.min(1, 0.15 + 0.4 * T.culture.v + 0.35 * T.memoire.v);
    return e && e.n >= 3 ? { force: Math.max(0.3, Math.min(1, e.force * 1.8)), tot: e.tot, bluff: T.mystere.v, flair: e.flair, rafale: e.force > 0.35 } : { force: 0.4 + 0.5 * T.audace.v, tot: T.vitesse.v, bluff: T.mystere.v, flair: f, rafale: T.audace.v > 0.6 };
  }
  attabler() {
    clearInterval(this.boucle); const ids = this.joueurs.map((j) => j.id); this.proies = tirerProies(ids, this.proies); this.accuse = {}; this.suspects = {}; this.bilan = null;
    this.table = new Table({ ids, proies: this.proies, type: this.type, pilotes: Object.fromEntries(this.joueurs.filter((j) => j.bot).map((j) => [j.id, this.pilote(j)])) });
    for (const j of this.joueurs) this.table.j[j.id].actif = j.bot || j.connecte;
    this.allerA('voeu', Math.max(14, 9 + this.sujet.texte.length / 14) * this.rythme(), this.pousserLeVerre);
  }
  pousserLeVerre() {
    clearTimeout(this.minuteur); this.finA = null; this.suite = null; this.allerA('seance'); let avant = Date.now(), reste = 0; const T = this.table; clearInterval(this.boucle);
    this.boucle = setInterval(() => this.proteger(() => {
      const t = Date.now(), dt = Math.min(200, t - avant) / 1000 / TEMPO; avant = t; if (this.phase !== 'seance' || T !== this.table) return clearInterval(this.boucle); if (this.pause) return;
      const gel = T.gel; reste += dt; while (reste >= PAS && !T.fini) { reste -= PAS; T.pas(PAS); } this.montrer(gel !== T.gel || !!T.fini); if (T.fini) { clearInterval(this.boucle); this.tomber(); }
    }), 50);
  }
  image(id) {
    const T = this.table, v = T.visible(), a = (x) => Math.round(x * 1000) / 1000, l = v || !T.vuJauges ? T.ids.map((x) => T.j[x].jauge) : T.vuJauges, m = id && T.j[id];
    return { t: a(T.t), x: v ? a(T.x) : null, y: v ? a(T.y) : null, n: v ? T.net.map(a) : null, b: T.ids.map((x) => Math.round(T.j[x].souffle * 40) / 40), g: l.map((x) => Math.round(x / T.plein * 100) / 100), gel: T.gel ? T.gel.ids : [], fini: T.fini, moi: m ? { s: a(m.souffle), c: Math.round(T.chaleur(id) * 50) / 50, e: T.peutAccuser(id) } : null };
  }
  montrer(garder) { this.pf.trame(this, (f) => ({ type: 'trame', m: this.cle, ...this.image(f.vue === 'tv' ? null : f.joueur) }), garder); }
  action(id, v) {
    if (this.phase !== 'seance' || this.pause || !v || typeof v !== 'object' || !this.table.j[id]) return;
    if (Array.isArray(v.u) && v.u.length === 2 && v.u.every((x) => typeof x === 'number')) this.table.pousser(id, v.u[0], v.u[1]);
    if (v.s) this.table.secouer(id);
  }
  tomber() { this.parole = `Le verre s’arrête devant ${this.nom(this.table.fini)}.`; this.allerA('chute', 4, this.demanderQui);
    // L'esprit bondit sur le téléphone de la personne désignée, et d'elle seule. L'écran sonore crie avec elle, les autres téléphones chuchotent.
    this.effet({ cri: 'cri', surgit: 'spectre', pour: [this.table.fini] });
    this.effet({ cri: 'murmure', vibre: 'choc', pour: this.humains().map((j) => j.id).filter((id) => id !== this.table.fini) }); }

  // Qui te visait ? Quatre suspects au plus, le bon parmi eux. Le dernier au score a un suspect de moins : la mémoire de l'esprit va aux perdants.
  demanderQui() {
    const T = this.table, notes = this.joueurs.map((j) => j.sp.pts), pire = Math.min(...notes), aide = this.manche > 1 && pire < Math.max(...notes);
    for (const id of T.ids) { const j = this.joueur(id), n = Math.min(SUSPECTS, T.ids.length - 1); this.suspects[id] = suspects(id, T.ids, this.proies, aide && j && j.sp.pts === pire && n > 2 ? n - 1 : n); }
    this.parole = 'Quelqu’un t’a visé. Qui ?'; this.allerA('accuse', 28 * this.rythme(), this.reveler); const cle = this.cle;
    for (const j of this.joueurs.filter((x) => x.bot)) this.plusTard((1500 + Math.random() * 5000) * TEMPO, () => this.proteger(() => { if (this.cle === cle && this.joueur(j.id)) this.accuser(j.id, T.peutAccuser(j.id) ? T.accuser(j.id, this.pilote(j).flair, this.suspects[j.id]) : null, true); }));
    this.toutDit();
  }
  accuser(id, cible, bot = false) {
    if (this.phase !== 'accuse' || this.pause || id in this.accuse || !this.table.j[id]) return; const ok = this.table.peutAccuser(id);
    if (ok ? !this.suspects[id].includes(cible) : !bot) return; this.accuse[id] = ok ? cible : null; if (!this.toutDit()) this.change();
  }
  repondre(id, rep) {
    if (!rep || typeof rep !== 'object') return false; if (this.phase === 'accuse') return this.accuser(id, rep.accuse); if (this.phase !== 'epreuve' || this.pause) return;
    const e = this.epreuve; if (id === e.id) { if (rep.refuse) this.verdict(false, true); return; } if (typeof rep.bravo !== 'boolean' || !this.joueur(id) || id in e.voix) return; e.voix[id] = rep.bravo; this.compterVoix(); this.change();
  }
  toutDit() {
    if (this.joueurs.some((j) => this.table.j[j.id] && !(j.id in this.accuse) && (j.bot || (j.connecte && this.table.peutAccuser(j.id))))) return false;
    if (!this.pause) this.minuter(0.8, this.reveler); return true;
  }
  reveler() {
    const T = this.table, B = this.bilan = compter({ ids: T.ids, proies: this.proies, designe: T.fini, accuse: this.accuse, fois: this.fois }), duree = Math.max(5, T.t); this.verres = []; this.offre = null; this.evenements = [];
    // Avant de compter : le rang noté est celui que chacun voyait pendant la manche.
    for (const j of this.joueurs) if (this.accuse[j.id]) deciderQui(this, j, 'accuser', this.suspects[j.id].map((i) => this.joueur(i)).filter(Boolean), this.joueur(this.accuse[j.id]), { epreuve: 'spiritueux' });
    for (const j of this.joueurs) {
      const l = B.lignes[j.id], s = j.sp; if (!l) continue; const m = T.j[j.id], f = m.effort / duree;
      s.pts += l.pts; j.pos = s.pts; s.voeux += +(l.voeu && !l.demasque); s.flair += +l.trouve; s.demasque += +l.demasque; s.designe += +(T.fini === j.id); s.force += f; s.seances++; if (l.pts) j.serie = 0;
      if (!j.bot && j.connecte) {
        const e = (j.profil.spiritueux ||= { n: 0, force: 0.35, tot: 0.5, demasque: 0.4, flair: 0.4 }), k = Math.max(0.12, 1 / (++e.n + 1)), g = (c, v) => { e[c] += (v - e[c]) * k; };
        if (T.peutAccuser(j.id)) { g('force', f); g('tot', Math.min(1, m.debut / m.effort / Math.max(1, 24 / duree))); } g('demasque', +l.demasque); g('flair', +l.trouve); apprendre(j.profil, 'audace', Math.min(1, f * 1.8)); apprendre(j.profil, 'mystere', l.demasque ? 0.1 : 0.75);
      }
    }
    const n = T.ids.filter((id) => this.accuse[id]); if (n.length) { this.taux.push(n.filter((id) => B.lignes[id].trouve).length / n.length); this.taux = this.taux.slice(-3); }
    const p = this.joueur(B.paie), nom = this.nom(T.fini); this.parole = B.retourne ? `${nom} a démasqué ${this.nom(B.coupable)}. Le sort se retourne !` : `Le verre a choisi ${nom}`;
    B.sieges = T.ids.map((id) => { const j = this.joueur(id); return { id, nom: j ? j.nom : '?', emoji: j ? j.emoji : '👤', couleur: j ? this.teinte(j) : '#8fa39b' }; }); B.trace = T.trace; B.miroir = this.type === 'miroir';
    B.epreuve = this.sujet.defi && !!p && !p.bot && p.connecte; if (p && !B.epreuve && (p.bot || p.connecte)) this.penaliser(p, B.retourne ? `démasqué par ${nom}` : 'désigné par le verre');
    // Corsé : celui qui a réussi son coup sans se faire prendre distribue en plus une pénalité.
    const c = this.joueur(B.coupable); if (this.options.corse && c && !B.retourne && this.humains().some((j) => j !== c && j.connecte)) { this.offre = { id: c.id, cible: null }; if (c.bot) { const m = this.manche; this.plusTard(7000 * TEMPO, () => this.proteger(() => { const h = this.humains(); if (this.manche === m && h.length) this.offrir(c.id, h[Math.floor(Math.random() * h.length)].id); })); } }
    this.sauver(); this.allerA('resultat', (15 + T.n * 0.8 + (this.offre ? 3 : 0)) * this.rythme(), B.epreuve ? this.eprouver : this.suivante);
  }
  eprouver() {
    const j = this.joueur(this.bilan.paie); if (!j || !j.connecte) return this.suivante(); this.verres = []; this.offre = null;
    this.epreuve = { id: j.id, voix: {}, ok: null, refuse: false }; this.parole = `${j.nom}, l’esprit attend.`; this.allerA('epreuve', 75 * this.rythme(), this.verdict); const cle = this.cle;
    for (const b of this.joueurs.filter((x) => x.bot)) this.plusTard((22000 + Math.random() * 9000) * TEMPO, () => this.proteger(() => { if (this.cle === cle && !(b.id in this.epreuve.voix)) { this.epreuve.voix[b.id] = Math.random() < 0.75; this.compterVoix(); this.change(); } }));
  }
  compterVoix() { const e = this.epreuve; if (this.pause || e.ok !== null || this.joueurs.some((j) => j.id !== e.id && !(j.id in e.voix) && (j.bot || j.connecte))) return; this.minuter(0.8, this.verdict); }
  // Sans aucune voix, le doute profite à celui qui s'est lancé.
  verdict(force, refuse = false) {
    if (this.phase !== 'epreuve') return; const e = this.epreuve, v = Object.values(e.voix), ok = !refuse && v.filter(Boolean).length * 2 >= v.length, j = this.joueur(e.id); e.ok = ok; e.refuse = refuse; e.pts = ok ? DEFI : 0;
    if (j) { if (ok) { j.sp.pts += DEFI; j.sp.defis++; j.pos = j.sp.pts; j.serie = 0; } else this.penaliser(j, refuse ? 'défi refusé' : 'l’esprit n’est pas convaincu'); }
    this.parole = ok ? `${this.nom(e.id)} a dompté l’esprit` : refuse ? `${this.nom(e.id)} refuse` : 'L’esprit reste sur sa faim'; this.sauver(); this.allerA('verdict', 8 * this.rythme(), this.suivante);
  }

  // ---------- pause, fin ----------
  vif() { return this.phase === 'seance'; }
  basculerPause() {
    if (['attente', 'fin'].includes(this.phase)) return;
    if (this.phase === 'seance') { this.pause = this.pause ? null : { reste: null, suite: null }; return this.change(); }
    if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'voeu', 'resultat', 'verdict'].includes(this.phase) || this.pause || !this.joueur(id) || (this.offre && this.offre.id === id && !this.offre.cible)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  recompenses() {
    const l = [], max = (f) => this.joueurs.reduce((m, j) => (f(j) > (m ? f(m) : 0) ? j : m), null), x = (n) => `${n} fois`; let j;
    if ((j = max((a) => a.sp.voeux))) l.push({ icone: '🎭', id: j.id, texte: `marionnettiste : a placé le verre ${x(j.sp.voeux)} sans se faire prendre` });
    if ((j = max((a) => a.sp.flair))) l.push({ icone: '🔮', id: j.id, texte: `troisième œil : a trouvé qui le visait ${x(j.sp.flair)}` });
    if ((j = max((a) => a.sp.designe))) l.push({ icone: '🧲', id: j.id, texte: `aimant à esprits : désigné ${x(j.sp.designe)}` });
    if ((j = max((a) => (a.sp.demasque > 1 ? a.sp.demasque : 0)))) l.push({ icone: '🔦', id: j.id, texte: `main lourde : démasqué ${x(j.sp.demasque)}` }); return l;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); this.oublierReprise(); clearInterval(this.boucle); this.pause = null; this.verres = []; this.offre = null; for (const j of this.joueurs) j.sp ||= vierge();
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.sp.pts])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const s = j.sp, place = places[j.id], l = `${s.voeux ? `vœu exaucé ${s.voeux} fois` : 'aucun vœu exaucé'}, ${s.flair ? `chasseur trouvé ${s.flair} fois` : 'chasseur jamais trouvé'}`;
      if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: `à la table des esprits : ${l}`, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: s.pts, place, lecon: l };
    });
    this.prix = this.recompenses(); this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const g = this.classement.filter((c) => c.place === 1).map((c) => c.nom); this.parole = `${g.join(', ').replace(/, ([^,]*)$/, ' et $1')} ${g.length > 1 ? 'parlent' : 'parle'} aux esprits mieux que personne`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { Object.assign(this, { prix: null, table: null, bilan: null, epreuve: null, sujet: null }); for (const j of this.joueurs) j.sp = vierge(); } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  momentsReaction() { return ['resultat', 'verdict', 'fin']; }
  vue(id) {
    const moi = this.joueur(id), T = this.table, p = this.phase, assis = !!(T && T.j[id]), enJeu = !['attente', 'annonce', 'fin'].includes(p), n = T ? T.ids.length : this.joueurs.length;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.spiritueux.nom, min: 3, phase: p, cle: this.cle || 0, hote: this.hote, options: this.options, spiritueux: this.reglages, reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: p === 'attente' ? SOMMAIRE[this.options.duree] : this.total, parole: this.parole, humeur: { annonce: 'bete', voeu: 'bete', seance: 'defi', chute: 'bete', accuse: 'plateau', resultat: 'plateau', epreuve: 'plateau', verdict: 'plateau' }[p] || null, lecture: this.lecture(),
      verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: [], prixVoeu: prixVoeu(n), flair: FLAIR, defi1: DEFI, fois: this.fois || 1, duree: DUREE,
      table: enJeu ? T.ids : null, seance: enJeu ? { type: this.type, ...SEANCES[this.type] } : null, sujet: enJeu ? this.sujet : null, trame: enJeu && ['seance', 'chute', 'accuse'].includes(p) ? this.image(id) : null, designe: T && ['chute', 'accuse', 'resultat', 'epreuve', 'verdict'].includes(p) ? T.fini : null,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, habitude: habitude(j.profil), gorgees: j.gorgees, trinque: this.trinque(j), pts: j.sp ? j.sp.pts : 0, fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)),
        repondu: p === 'accuse' ? j.id in this.accuse : p === 'epreuve' ? j.id in this.epreuve.voix : false })),
      moi: moi ? { id, assis, proie: assis && enJeu ? this.proies[id] : null, suspects: assis && p === 'accuse' && T.peutAccuser(id) ? this.suspects[id] : null, aide: assis && p === 'accuse' && (this.suspects[id] || []).length < Math.min(SUSPECTS, n - 1), accuse: assis && p === 'accuse' ? this.accuse[id] : undefined, voix: p === 'epreuve' ? this.epreuve.voix[id] : undefined } : null,
      bilan: ['resultat', 'epreuve', 'verdict'].includes(p) ? { ...this.bilan, trace: p === 'resultat' ? this.bilan.trace : null } : null, epreuve: ['epreuve', 'verdict'].includes(p) ? { id: this.epreuve.id, ok: this.epreuve.ok, refuse: this.epreuve.refuse } : null, classement: p === 'fin' ? this.classement : null, prix: p === 'fin' ? this.prix : null, resultat: null,
    };
  }
  boire() { const l = this.verres.map((v) => (v.boit ? `${this.nom(v.id)} boit ${v.texte}` : `Gage pour ${this.nom(v.id)} : ${v.texte}`)); return l.length ? ' ' + l.join('. ') + '.' : ''; }
  lecture() {
    const S = SEANCES[this.type];
    switch (this.phase) {
      case 'attente': return null;
      case 'annonce': return 'Spiritueux. ' + JEUX.spiritueux.regle;
      case 'voeu': return `${this.manche === this.total ? 'Dernière séance, tout compte double. ' : ''}${S.nom}. ${this.manche > 1 && this.type !== 'simple' ? S.texte + ' ' : ''}${this.sujet.defi ? 'La personne désignée devra faire ceci. ' : ''}${this.sujet.texte}`;
      case 'chute': return this.nom(this.table.fini) + ' !';
      case 'accuse': return 'Quelqu’un vous a visé. Qui ?';
      case 'resultat': return this.parole + '.' + (this.bilan.epreuve ? '' : this.boire());
      case 'epreuve': return `${this.nom(this.epreuve.id)}. ${this.sujet.texte}`;
      case 'verdict': return this.parole + '.' + this.boire();
      case 'fin': return this.parole + '.';
      default: return '';
    }
  }
}

JEUX.spiritueux = {
  section: 'bluff', nom: 'Spiritueux', accroche: 'Une séance de spiritisme autour d’un verre retourné. Tout le monde le pousse en même temps, en secret. Il désigne quelqu’un. Reste à savoir qui l’a poussé.', duree: 'De 3 à 12, 8 à 20 min', min: 3, familles: [], classe: Spiritueux.prototype, musique: 'bluff',
  regle: 'Tout le monde pousse le même verre, chacun depuis son téléphone. Tu as une proie secrète : amène le verre devant elle. Mais quelqu’un t’a choisi comme proie, toi aussi. À la fin, dis qui te visait. Si la personne désignée démasque son chasseur, c’est lui qui paie.',
};
