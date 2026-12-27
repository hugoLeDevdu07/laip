// Un Seul Corps : toute la table est un seul géant ivre qui rentre chez lui avant le lever du soleil. Chacun tient un membre, un seul joueur voit la route.
// Ici : les étapes, la nuit qui passe, qui tient quoi, la une du journal, les pénalités et ce que voient les écrans. La marche et les chutes sont dans geant-monde.js.
import { JEUX, Salon } from './salon.js';
import { apprendre, portrait } from './memoire.js';
import { Monde } from './geant-monde.js';

const R = globalThis.GeantRegles, TEMPO = +process.env.PARTY_TEMPO || 1, NIVEAUX = ['doux', 'normal', 'feroce'], max = 8;
const pl = (n, mot, plusieurs) => `${n}\u00a0${n >= 2 ? plusieurs || mot + 's' : mot}`, cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), liste = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
// La nuit, en secondes par étape, de 1 à 8 joueurs. Calée par outils/geant-mesures.js avec des mains maladroites, jamais avec des joueurs IA habiles :
// il rentre à temps plus de 19 fois sur 20 en doux, à peu près 4 fois sur 5 en normal, un peu plus d'une fois sur deux en féroce.
export const NUIT = { doux: [110, 120, 118, 118, 122, 108, 108, 108], normal: [105, 112, 112, 112, 119, 102, 101, 101], feroce: [97, 108, 108, 108, 114, 99, 96, 96] };
// Une étape ne mange jamais toute la nuit : au-delà de 1,35 fois sa part, une dépanneuse traîne le géant jusqu'à la suivante. Il reste donc toujours de quoi jouer
// la montagne, une demi-part au moins, et c'est là que tout se décide.
export const PART = { plafond: 1.35, reserve: 0.55 };
const NEUF = { pas: 0, casse: 0, betises: 0, droit: 0, chutes: 0, bras: 0, accrocs: 0, cris: 0, reveils: 0, secousses: 0, yeux: 0, guide: 0 };
// Une médaille par façon d'aider, et une pour rire. Jamais de classement : c'est un seul corps.
const MEDAILLES = [
  { icone: '👀', nom: 'L’œil de lynx', note: (b) => (b.yeux ? 20 - b.guide / b.yeux : null), dit: (b) => (b.guide ? `${pl(b.guide, 'chose cassée', 'choses cassées')} en guidant` : 'rien de cassé en guidant') },
  { icone: '🩰', nom: 'La danseuse', note: (b) => (b.pas >= 6 ? 1 - b.casse / b.pas : null), dit: (b) => `${b.pas} pas, ${b.casse ? `${b.casse} de travers` : 'aucun de travers'}` },
  { icone: '🗿', nom: 'Le roc', note: (b) => (b.droit >= 25 ? b.droit - 25 * b.chutes : null), dit: (b) => `droit ${Math.round(b.droit)}\u00a0s, ${b.chutes ? pl(b.chutes, 'chute') : 'sans tomber'}` },
  { icone: '🦾', nom: 'Le bras long', note: (b) => (b.bras >= 2 ? b.bras - b.accrocs : null), dit: (b) => `${pl(b.bras, 'obstacle')} évité${b.bras >= 2 ? 's' : ''}` },
  { icone: '📣', nom: 'La sirène', note: (b) => (b.cris >= 1 ? b.cris - b.reveils : null), dit: (b) => `${pl(b.cris, 'foule')} en fuite` },
  { icone: '🐘', nom: 'L’éléphant', note: (b) => (b.casse >= 4 ? b.casse : null), dit: (b) => `${b.casse} choses écrasées, tout seul` },
];
const FAUTES = { fesses: 'les deux jambes en l’air', ecart: 'un grand écart', cote: 'une chute de tout son long', reveil: 'la ville réveillée pour rien' };

export class Geant extends Salon {
  get reglages() { return (this.ivresse ||= { niveau: 'normal' }); }
  regler(o) { if (this.phase === 'attente' && NIVEAUX.includes(o.niveau)) this.reglages.niveau = o.niveau; super.regler(o); }
  plein() { if (this.joueurs.length >= max) throw new Error('Un Seul Corps se joue à 8 au maximum : le géant n’a pas plus de membres.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  // Un membre qui part : l'ordinateur le tient jusqu'à la fin de l'étape. Le dernier de la table continue tout seul, le géant ne s'arrête pas en chemin.
  sortir(id) {
    if (['attente', 'fin'].includes(this.phase) || this.joueurs.length !== 2 || this.humains().length !== 2 || !this.joueur(id)) return super.sortir(id);
    this.joueurs = this.joueurs.filter((x) => x.id !== id); this.hote = this.joueurs[0].id; this.change();
  }
  dossier(j) { return (j.profil.geant ||= { marches: 0, rentres: 0 }); }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.depart = Math.floor(Math.random() * 8); this.issue = null; this.degats = {}; this.journal = null; this.programme = R.programme(this.options.duree, Math.random);
    this.part = NUIT[this.reglages.niveau][Math.min(max, this.joueurs.length) - 1]; this.nuit = this.nuitTotale = this.part * this.programme.length;
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { ...NEUF } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = this.repet = null;
    if (!this.joueurs.length || this.issue) return this.finir();
    this.lieu = this.programme[this.manche]; const L = R.LIEUX[this.lieu], reste = this.programme.length - 1 - this.manche;
    const joueurs = this.joueurs.map((j) => ({ id: j.id, adresse: j.bot ? Math.max(0.2, Math.min(0.75, 0.48 + (j.profil.traits.adresse.v - 0.5) * 0.4)) : 0.35, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } }));
    const commun = { lieu: this.lieu, niveau: this.reglages.niveau, etape: this.depart + this.manche, joueurs };
    this.limite = reste ? Math.min(PART.plafond * this.part, Math.max(0, this.nuit - PART.reserve * this.part * reste)) : this.nuit;
    this.monde = new Monde({ ...commun, graine: Math.floor(Math.random() * 1e9), plafond: this.limite }); this.repet = new Monde({ ...commun, essai: true });
    this.parole = L.mot; this.pf.evenement(this, { type: 'trame', raz: true });
    // La première fois, il faut le temps d'autoriser les capteurs et de se lever. Ensuite, faire le geste de son nouveau membre suffit pour dire « prêt ».
    this.allerA('annonce', this.manche ? 30 : 50, () => { clearInterval(this.boucle); this.repet = null; this.allerA('decompte', 3.6, this.jouer); }); this.lancerBoucle();
  }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu', 'arret', 'maison', 'pierre'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.phase === 'annonce' ? this.repet : this.phase === 'jeu' ? this.monde : null; if (!m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r)); const ev = m.ev; m.ev = []; if (m === this.monde) this.compterGestes(ev);
    this.pf.trame(this, this.trame(m, ev), ev.length > 0); if (m !== this.monde || !m.fini) return; clearInterval(this.boucle); this.allerA('arret', 3.2, this.compter);
  }
  trame(m, ev = []) { return { type: 'trame', m: this.manche, n: +m.nuit.toFixed(2), ...m.trame(ev) }; }
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: 0 }; } }
    else if (['annonce', 'decompte', 'bilan', 'maison', 'pierre'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); if (this.phase === 'annonce') this.lancerBoucle(); } else { clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { u } un genou, { g, d } les jambes au doigt, { p } l'inclinaison, { b } un bras, { c } un cri, { o } les paupières, { s } des secousses. n : le numéro du geste, un plus vieux que le dernier reçu ne compte plus.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.pause) return; const j = this.joueur(id), m = this.phase === 'annonce' ? this.repet : this.phase === 'jeu' ? this.monde : null; if (!j || !m) return;
    for (const k in v) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) return; const g = m.de(id); if (!g) return;
    if (v.n !== undefined) { if (j.cleGeste === this.cle && v.n <= j.nGeste) return; j.cleGeste = this.cle; j.nGeste = v.n; } m.geste(g, v);
  }

  // ---------- résultats ----------
  // Ce que chaque membre a fait de bien, au fil de l'étape.
  compterGestes(ev) {
    const m = this.monde, plus = (membre, k, n = 1) => { for (const g of m.qui[membre]) { const j = this.joueur(g.id); if (j) (j.bilan ||= { ...NEUF })[k] += n; } }, J = ['jambeG', 'jambeD'], B = ['brasG', 'brasD'];
    for (const [e, a, b] of ev) {
      if (e === 'pose') plus(J[a], 'pas'); if (e === 'choc' || e === 'ecrase' || e === 'train') { plus(J[a], 'pas'); plus(J[a], 'casse'); plus('yeux', 'guide'); }
      if (e === 'passe') for (let c = 0; c < 2; c++) if (a === 2 || a === c) plus(B[c], 'bras', a === 2 && m.tenus.bras === 1 ? 0.5 : 1); if (e === 'accroc') { plus(B[a], 'accrocs'); plus('yeux', 'guide'); } if (e === 'cri') { if (a === 1) plus('bouche', 'cris'); if (a === -1) plus('bouche', 'reveils'); } if (e === 'tombe' && a === 'cote') plus('bassin', 'chutes'); void b;
    }
  }
  relever() {
    const m = this.monde, L = {}; this.nuit = Math.max(0, this.nuit - Math.min(m.nuit, this.limite)); for (const b of m.betises) this.degats[b.t] = (this.degats[b.t] || 0) + 1;
    for (const g of m.qui.bassin) { const j = this.joueur(g.id); if (j) (j.bilan ||= { ...NEUF }).droit += m.t; } for (const g of m.qui.yeux) { const j = this.joueur(g.id); if (j) (j.bilan ||= { ...NEUF }).yeux++; }
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { neutre: true, texte: 'entre à la prochaine étape' }; continue; } j.bilan ||= { ...NEUF }; j.bilan.betises += g.betises; j.bilan.secousses += g.secousses;
      L[j.id] = { ok: m.fini === 'arrive', role: g.role, betises: Math.round(g.betises), texte: g.betises >= 0.5 ? pl(Math.round(g.betises), 'bêtise') : 'rien à se reprocher' }; if (!j.bot && !g.ia()) apprendre(j.profil, 'adresse', Math.max(0, 1 - g.betises / 6));
    }
    return L;
  }
  // Une seule pénalité par étape, pour une seule personne : le membre qui a fait le plus de bêtises, deux au moins (quatre pour qui tient les deux jambes), s'il est seul en tête. Les yeux portent la moitié de
  // chaque bêtise qu'ils ont laissée passer : ils ne trinquent que si tous les membres se sont trompés autour d'eux.
  punir() {
    const m = this.monde, l = m.g.filter((g) => { const j = this.joueur(g.id); return j && !j.bot && j.connecte; }).sort((a, b) => b.betises - a.betises); if (l.length < 2 || l[0].betises < (l[0].role === 'jambes' ? 4 : 2) || l[1].betises >= l[0].betises) return;
    const g = l[0], b = m.betises.filter((x) => g.membres.includes(x.m)), N = {}; for (const x of b) N[x.t] = (N[x.t] || 0) + 1; const pire = Object.entries(N).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([t, n]) => this.casse(t, n));
    this.penaliser(this.joueur(g.id), g.membres.includes('yeux') && b.length < 2 ? `${R.ROLES[g.role].nom.toLowerCase()} ont tout laissé passer` : `${R.ROLES[g.role].nom.toLowerCase()} : ${liste(pire)}`);
  }
  casse(t, n) { const T = R.TYPES[t]; return T ? pl(n, T.nom, T.pluriel) : n > 1 ? `${n} fois ${FAUTES[t].replace(/^(une?|la|les) /, '')}` : FAUTES[t]; }
  compter() {
    const m = this.monde, L = this.relever(), dernier = this.manche === this.programme.length - 1, porte = m.fini === 'porte', ici = {}; for (const b of m.betises) if (R.TYPES[b.t]) ici[b.t] = (ici[b.t] || 0) + 1; this.verres = []; this.evenements = [];
    const casses = Object.values(ici).reduce((s, x) => s + x, 0), quoi = Object.entries(ici).sort((a, b) => b[1] - a[1]);
    if (dernier) { this.issue = porte || this.nuit <= 0 ? 'perdu' : 'gagne'; this.lignes = L; return this.allerA(this.issue === 'gagne' ? 'maison' : 'pierre', 15, this.cloturer); }
    this.punir(); this.manche++;
    this.resultat = { lieu: this.lieu, manche: this.manche - 1, porte, casses, chutes: m.chutes, quoi: quoi.slice(0, 4).map(([t, n]) => [t, n, this.casse(t, n)]), secondes: Math.round(m.t), nuit: Math.round(this.nuit), mange: Math.round(m.mange), lignes: L, ok: !porte,
      titre: porte ? 'La dépanneuse l’a traîné' : casses === 0 ? 'Pas une tuile cassée !' : casses <= 2 ? 'Presque sans bruit' : casses <= 5 ? 'Ça a fait du bruit' : `Plus rien ne tient debout`,
      sousTitre: porte ? 'Trop long. Il rattrape la route sur les fesses.' : casses ? `${cap(liste(quoi.slice(0, 3).map(([t, n]) => this.casse(t, n))))}. Les coqs ont mangé ${Math.round(m.mange)}\u00a0secondes de nuit.` : 'Aucun coq n’a chanté. La nuit vous dit merci.' };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 14, this.prochaine);
  }
  // La une du journal, le lendemain matin.
  cloturer() {
    const gagne = this.issue === 'gagne', ici = this.joueurs.filter((j) => j.bilan), D = Object.entries(this.degats).filter(([t]) => R.TYPES[t]).sort((a, b) => b[1] - a[1]), casses = D.reduce((s, x) => s + x[1], 0), par = casses / this.programme.length; this.evenements = []; this.verres = [];
    // À égalité, la médaille va à qui en a le moins, puis à qui a fait le moins de bêtises : une nuit parfaite ne laisse personne les mains vides.
    const medailles = [], deja = (j) => medailles.filter((x) => x.id === j.id).length;
    for (const M of MEDAILLES) { const l = ici.map((j) => [M.note(j.bilan), j]).filter((x) => x[0] !== null).sort((a, b) => b[0] - a[0] || deja(a[1]) - deja(b[1]) || a[1].bilan.betises - b[1].bilan.betises); if (l.length) medailles.push({ id: l[0][1].id, icone: M.icone, nom: M.nom, dit: M.dit(l[0][1].bilan) }); }
    const G = this.pf.db.reglage('geant') || {}, cle = `${this.options.duree} ${this.reglages.niveau}`, avant = G[cle], record = gagne && (avant === undefined || casses < avant); if (record) this.pf.db.reglage('geant', { ...G, [cle]: casses });
    const pire = [...ici].sort((a, b) => b.bilan.casse - a.bilan.casse)[0], vivants = [['chat', 'chat vexé', 'chats vexés'], ['mouton', 'mouton décoiffé', 'moutons décoiffés'], ['mouette', 'mouette outrée', 'mouettes outrées'], ['marmotte', 'marmotte réveillée', 'marmottes réveillées']].filter(([t]) => this.degats[t]).map(([t, a, b]) => pl(this.degats[t], a, b));
    this.resultat = { final: true, gagne, casses, chutes: (this.degats.cote || 0) + (this.degats.fesses || 0) + (this.degats.ecart || 0), medailles, record: record && avant !== undefined ? avant : null, meilleur: !record && avant !== undefined ? avant : null, reste: Math.round(this.nuit), liste: D.slice(0, 6).map(([t, n]) => [t, n, this.casse(t, n)]),
      une: gagne ? (casses === 0 ? 'Le géant fantôme' : par <= 1.5 ? 'Sur la pointe des pieds' : par <= 4 ? 'Il est rentré. La ville, moins.' : 'La ville est à refaire') : 'Une nouvelle statue domine la vallée',
      chapeau: gagne ? (casses === 0 ? 'Personne ne l’a vu, personne ne l’a entendu. Seul indice : une très forte odeur de bière.' : `Un géant ivre traverse la région et s’endort chez lui ${this.nuit < 12 ? 'à la dernière seconde' : `${Math.round(this.nuit)} secondes avant l’aube`}.`) : 'Le soleil l’a surpris à deux pas de chez lui. L’office du tourisme se frotte les mains.',
      breves: [vivants.length ? `Aucun blessé : ${liste(vivants)}, rien de plus.` : 'Aucun blessé : tout le monde a sauté à temps.', pire && pire.bilan.casse >= 3 ? `On recherche ${pire.nom}, vu avec ${pl(pire.bilan.casse, 'bâtiment')} sous le pied.` : null].filter(Boolean),
      lignes: Object.fromEntries(this.joueurs.map((j) => [j.id, { neutre: !j.bilan, ok: gagne, texte: this.lecon(j) }])), titre: gagne ? 'Il est rentré !' : 'Changé en pierre' };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 30, this.prochaine);
  }
  lecon(j) {
    const b = j.bilan || NEUF, l = [];
    if (b.cris >= 2) l.push([b.cris * 1.2, `a fait fuir ${pl(b.cris, 'foule')}`]); if (b.pas >= 6 && b.casse <= b.pas * 0.15) l.push([4, `a fait ${b.pas} pas de danseuse`]); if (b.casse >= 3) l.push([b.casse, `a écrasé ${b.casse} choses`]); if (b.bras >= 3) l.push([b.bras, `a sauvé ${Math.round(b.bras)} fils et balcons`]);
    if (b.droit >= 30 && !b.chutes) l.push([3.5, 'n’est jamais tombé']); if (b.chutes >= 2) l.push([b.chutes * 1.5, `est tombé ${b.chutes} fois`]); if (b.yeux) l.push([2, b.guide ? `a guidé le géant, ${b.guide} choses y sont restées` : 'a guidé sans rien casser']); if (b.secousses >= 20) l.push([2.5, 'a relevé tout le monde']);
    if (b.pas) l.push([1, `a fait ${b.pas} pas`]); if (b.bras >= 1) l.push([1.1, `a sauvé ${pl(Math.round(b.bras), 'fil ou balcon', 'fils et balcons')}`]); if (b.cris) l.push([1.2, 'a fait fuir une foule']); if (b.droit >= 10) l.push([1.3, `a tenu le géant debout ${Math.round(b.droit)}\u00a0secondes`]);
    return l.length ? l.sort((x, y) => y[0] - x[0])[0][1].replace(', 1 choses y sont restées', ', une chose y est restée') : 'a suivi le mouvement';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = this.repet = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    const gagne = this.issue === 'gagne'; // un seul corps : tout le monde gagne, ou personne
    this.classement = this.joueurs.map((j) => {
      const l = this.lecon(j); j.pos = gagne ? 1 : 0; if (!j.bot) { const d = this.dossier(j); d.marches++; if (gagne) d.rentres++; j.profil.parties++; if (gagne) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place: gagne ? 1 : 2, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche + 1, regles: [], classement: this.classement });
    this.resultat = null; this.parole = gagne ? 'Il est rentré' : 'Changé en pierre'; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = this.repet = null; this.resultat = null; this.issue = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = !['attente', 'fin'].includes(this.phase) && !!m, ids = this.joueurs.map((j) => j.id), suivants = this.phase === 'bilan' && !this.issue ? R.distribuer(ids.slice(0, max), this.depart + this.manche) : null, g = moi && m && m.de(id), role = g && g.role;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.geant.nom, min: 1, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, geant: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' && this.phase !== 'jeu' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.programme && this.phase !== 'attente' ? this.programme.length : R.ETAPES[this.options.duree] || 4, parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: null, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      // Le micro reste ouvert de l'annonce à la fin de l'étape, pour la bouche et pour les yeux.
      micro: scene && !!role && R.ROLES[role].membres.some((x) => x === 'bouche' || x === 'yeux') && ['annonce', 'decompte', 'jeu', 'arret'].includes(this.phase),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, rentres: (j.profil.geant || {}).rentres || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null, gagne: this.phase === 'fin' ? this.issue === 'gagne' : null, suivants,
      programme: this.programme && this.phase !== 'attente' ? this.programme : null, nuit: this.programme && this.phase !== 'attente' ? { reste: +(this.nuit || 0).toFixed(1), total: this.nuitTotale } : null, issue: ['maison', 'pierre'].includes(this.phase) || this.phase === 'bilan' ? this.issue : null, degats: ['maison', 'pierre'].includes(this.phase) ? this.degats : null,
      monde: scene ? { lieu: m.lieu, niveau: m.niveau, roles: Object.fromEntries(m.g.map((x) => [x.id, x.role])), long: m.R.long, obs: m.R.obs, hauts: m.R.hauts, parti: m.parti, passe: m.passe, fini: m.fini, plafond: +(this.limite || 0).toFixed(1), trame: this.trame(this.phase === 'annonce' && this.repet ? this.repet : m) } : null,
    };
  }
  // Tranquille quand on apprend, tendue quand on marche, et de plus en plus vers l'aube.
  humeur() { const p = this.phase; return p === 'annonce' || (p === 'bilan' && !this.issue) ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(p) ? (this.manche === (this.programme || []).length - 1 ? 'fin' : 'defi') : p === 'pierre' || (p === 'bilan' && this.issue === 'perdu') ? 'bete' : p === 'maison' || p === 'bilan' ? 'fin' : null; }
  lecture() {
    const p = this.phase, L = R.LIEUX[this.lieu] || R.LIEUX.village;
    if (p === 'annonce') return this.manche ? `${L.nom}. ${L.mot} Tout le monde a changé de membre : regardez vos téléphones.` : `Vous êtes tous le même géant. Il a trop bu, et il doit rentrer avant le lever du soleil. ${this.joueurs.length > 1 ? 'Chacun tient un membre, et les yeux voient seuls la route.' : ''}`;
    if (p === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`), r = this.resultat; return r.final ? `À la une ce matin : ${r.une}. ${r.chapeau}` : `${r.titre}. ${b.length ? b.join(', ') + '. ' : ''}${r.sousTitre}`; }
    if (p === 'maison') return 'Il est rentré ! Doucement, les marches…'; if (p === 'pierre') return 'Trop tard. Le soleil se lève.'; if (p === 'fin') return this.parole + '.'; return p === 'attente' ? null : '';
  }
}

JEUX.geant = {
  section: 'ensemble', nom: 'Un Seul Corps', icone: '🦶', accroche: 'Vous êtes tous le même géant ivre. Chacun tient une jambe, un bras, le bassin ou la voix, et un seul joueur voit la route : à lui de guider les autres en criant.', duree: 'De 1 à 8, 6 à 10 min', min: 1, max, musique: 'taverne', familles: [], classe: Geant.prototype,
  regle: 'Un géant ivre doit rentrer chez lui avant le lever du soleil, sinon il se change en pierre. Chaque joueur tient un membre : lève le genou pour lever sa jambe, lève le bras pour lever son bras, penche ton téléphone pour le garder droit, crie pour faire fuir la foule. Un seul joueur a les yeux, et lui seul voit la route. Chaque chose cassée réveille un coq, et l’aube avance. À chaque étape, tout le monde change de membre.',
};
