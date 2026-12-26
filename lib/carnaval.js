// Le Roi Carnaval : toute la table contre un géant de papier mâché qui fuit vers le Grand Trône, le monument où il fait la sieste. On gagne ou on perd ensemble.
// Ici : les quartiers, les flambeaux, les médailles, les pénalités et ce que voient les écrans. La conduite et les coups sont dans carnaval-monde.js.
import { JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { CAGE, GARDE, LIEN, Monde } from './carnaval-monde.js';

const R = globalThis.CarnavalRoute, TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 0.8, normal: 1, long: 1.25 }, NIVEAUX = { doux: 0.2, normal: 0.45, feroce: 0.75 };
const s1 = (n, mot) => `${String(n).replace('.', ',')} ${mot}${n >= 2 ? 's' : ''}`;
// Trois flambeaux pour toute la partie : on peut rater deux quartiers, pas trois. Mesuré avec des mains maladroites : le Roi tombe 9 fois sur 10 en normal, presque toujours en doux, une fois sur deux en féroce.
export const FLAMBEAUX = 3;
const RECITS = [
  ['Le canon s’éteint, la caisse crève\u00a0: son char part en morceaux.', 'Il a sauté du char. Il a… des échasses ?'],
  ['Ses échasses cassent comme des allumettes.', 'Sous le costume, il ne reste qu’une cage. Et un cœur qui brûle.'],
];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
const NEUF = { degats: 0, coups: 0, secours: 0, relais: 0, chocs: 0, baffes: 0, ensemble: 0 };
// Une médaille par façon d'aider : le jeu ne compte pas que les coups. Jamais de classement entre coéquipiers.
const MEDAILLES = [
  { k: 'degats', icone: '🥁', nom: 'Le plus gros cogneur', mini: 1, dit: (v) => `${Math.round(v)} de dégâts` },
  { k: 'secours', icone: '🔑', nom: 'L’ange gardien', mini: 1, dit: (v) => `${s1(v, 'copain')} libéré${v > 1 ? 's' : ''}` },
  { k: 'relais', icone: '💨', nom: 'La locomotive', mini: 4, dit: (v) => `${Math.round(v)} s en tête de file` },
  { k: 'baffes', icone: '🤹', nom: 'La terreur des Arlequins', mini: 1, dit: (v) => `${s1(v, 'Arlequin')} au tapis` },
  { k: 'ensemble', icone: '🤝', nom: 'Le plus synchro', mini: 2, dit: (v) => `${s1(v, 'coup')} ensemble` },
];

export class Carnaval extends Salon {
  get reglages() { return (this.defile ||= { niveau: 'normal', tours: 3 }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3].includes(o.tours)) r.tours = o.tours; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.carnaval.max) throw new Error('Le Roi Carnaval se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); } // sa caisse continue, conduite par l'ordinateur
  dossier(j) { return (j.profil.carnaval ||= { chasses: 0, victoires: 0, degats: 0 }); }
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.essais = 0; this.programme = this.reglages.tours === 1 ? [Math.floor(Math.random() * 3)] : [0, 1, 2]; this.flambeaux = this.reglages.tours === 1 ? 1 : FLAMBEAUX; this.blessures = null; this.temps = 0; this.vaincu = false; this.couronne = 0;
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { ...NEUF } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null;
    if (this.joueurs.length < 2 || this.vaincu || this.flambeaux <= 0) return this.finir();
    this.quartier = this.programme[this.manche]; this.essais++; this.preparer(); this.parole = R.QUARTIERS[this.quartier].regle;
    this.allerA('annonce', this.essais === 1 ? 28 : 12, () => this.allerA('decompte', 3.6, this.jouer));
  }
  preparer() {
    const f = NIVEAUX[this.reglages.niveau];
    this.monde = new Monde({ quartier: this.quartier, niveau: this.reglages.niveau, echelle: DUREES[this.options.duree], blessures: this.blessures, joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.05, Math.min(1, f + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.3, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true });
  }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = Date.now() + this.monde.duree * 1000 * TEMPO; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu', 'brasier', 'apotheose'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (!m.fini) return; clearInterval(this.boucle); const dernier = m.fini === 'gagne' && this.manche === this.programme.length - 1;
    // Le dernier coup est porté : on brûle le Roi, comme le veut la tradition. Tout le monde secoue ou tapote, et personne ne peut rater.
    // Sa chute dure 6 s, le bûcher 11 s, puis il éclate en confettis et sa couronne tombe sur le meilleur cogneur. Raté : 8 s pour le voir s'endormir sur son trône.
    if (!dernier) return this.allerA('arret', m.fini === 'gagne' ? 6.5 : 8.5, this.compter);
    this.braises = 0; this.couronne = [...m.g].map((g) => ({ id: g.id, d: g.degats + ((this.joueur(g.id) || {}).bilan || NEUF).degats })).sort((a, b) => b.d - a.d)[0].id;
    this.allerA('arret', 6.5, () => this.allerA('brasier', 11, () => this.allerA('apotheose', 10, this.compter)));
  }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret : toute la table joue ensemble.
  trame(ev = []) {
    const m = this.monde, d = (x) => Math.round(x * 10), c = (x) => Math.round(x * 100), i = (g) => (g ? m.g.indexOf(g) : -1);
    return { type: 'trame', m: this.essais, t: Math.round(m.t * 1000), ev, a: d(m.avance), o: m.mode === 'course' ? 1 : 0, r: c(m.roiX), v: d(m.vitesse),
      // La route : le virage en cours (à droite s'il est positif), le sens du prochain, et dans combien de centièmes il commence.
      c: m.tournant ? [c(m.courbe), m.tournant.s, Math.round(-m.tournant.t * 100)] : [0, 0, 999],
      // Chaque caisse : x, z, vitesses, élan, états, qui elle suit, longueur de la file, nœuds, allure.
      j: m.g.map((g) => [c(g.x), c(g.z), d(g.vx), d(g.vz), Math.round(g.elan), (g.fonce > 0 ? 1 : 0) | (g.choc > 0 ? 2 : 0) | (g.lie > 0 ? 4 : 0) | (g.abri > 0 && !(g.choc > 0) ? 8 : 0) | (g.seme > 0 ? 16 : 0) | (g.recule > 0 ? 32 : 0) | (g.turbo > 0 ? 64 : 0) | (g.frotte ? 128 : 0), i(g.chef), g.file, g.lie > 0 ? Math.ceil(g.lie) : 0, c(g.allure)]),
      // Chaque point du Roi : ce qui lui reste sur 1000, et dixièmes de seconde d'ouverture.
      p: m.points.flatMap((p) => [Math.ceil(p.pv / p.max * 1000), m.quartier === 0 ? +(p.ouvert > 0) * 10 : d(p.ouvert)]), k: m.quartier === 2 ? [m.cage.filter((x) => m.t - x.t < CAGE.fenetre).length, m.ensemble()] : null,
      b: m.obus.flatMap((b) => [b.i, d(b.x), d(b.z), c(b.t), b.de]), u: m.roulants.flatMap((b) => [b.i, b.q, d(b.x), d(b.z), c(Math.max(0, b.t))]), l: m.liens.flatMap((b) => [b.i, i(b.g), d(b.x), d(b.z), c(b.t)]), e: m.pieds.flatMap((b) => [b.i, c(b.t)]), f: m.feux.flatMap((b) => [b.i, d(b.x), d(b.z), c(Math.max(0, b.t))]), h: m.arlequins.flatMap((b) => [b.i, d(b.x), d(b.z), c(Math.max(0, b.saute)), c(b.arme), b.dir]), n: m.lampions.flatMap((b) => [b.i, d(b.x), d(b.z)]) };
  }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.finA = Date.now() + this.pause.reste; this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: Math.max(500, (this.monde.duree - this.monde.t) * 1000 * TEMPO) }; }
    } else if (['annonce', 'decompte', 'bilan', 'brasier'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { x, y : -1 à 1, n } conduit, { b: 1 } fonce, { k: n } secoue ou tapote : se libérer des serpentins, ou attiser le feu à la fin.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.pause || !this.monde) return; const m = this.monde, g = m.de(id), j = this.joueur(id); if (!g || !j) return;
    if (this.phase === 'brasier') { if (typeof v.k === 'number') { const k = Math.min(6, Math.max(0, Math.floor(v.k) || 0)); this.braises = Math.min(9999, this.braises + k); this.pf.evenement(this, { type: 'trame', m: this.essais, feu: this.braises, ev: [['attise', id, k]] }); } return; }
    if (this.phase !== 'jeu') return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : une direction plus vieille que la dernière reçue ne compte plus.
    if (typeof v.x === 'number' || typeof v.y === 'number') { if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) return; j.cleGeste = this.cle; j.nGeste = v.n; m.diriger(g, v.x, v.y); }
    if (v.b === 1) m.foncer(g); if (typeof v.k === 'number') m.taper(g, v.k);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, gagne = m.fini === 'gagne', ici = this.joueurs.filter((j) => m.de(j.id)), L = {}, dernier = this.manche === this.programme.length - 1; this.verres = []; this.evenements = []; this.offre = null; this.temps += m.t;
    const med = MEDAILLES.map((M) => { const l = [...ici].sort((a, b) => m.de(b.id)[M.k] - m.de(a.id)[M.k]), a = l[0], v = a ? m.de(a.id)[M.k] : 0; return a && v >= M.mini ? { id: a.id, icone: M.icone, nom: M.nom, dit: M.dit(v) } : null; }).filter(Boolean);
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'prend une caisse au prochain départ', neutre: true, points: 0 }; continue; } const b = (j.bilan ||= { ...NEUF }); for (const k in NEUF) b[k] += g[k];
      L[j.id] = { ok: gagne, place: 0, points: 0, degats: Math.round(g.degats), texte: [`${s1(g.coups, 'coup')}`, g.secours ? `${s1(g.secours, 'copain')} libéré${g.secours > 1 ? 's' : ''}` : '', g.baffes ? s1(g.baffes, 'Arlequin') : ''].filter(Boolean).join(', '), medailles: med.filter((x) => x.id === j.id).map((x) => x.icone) };
      if (!j.bot) { const d = this.dossier(j); d.degats += Math.round(g.degats); apprendre(j.profil, 'adresse', Math.max(0, 1 - g.chocs / 12)); apprendre(j.profil, 'loyaute', Math.min(1, 0.35 + g.secours * 0.25 + Math.min(0.4, g.relais / 40))); }
    }
    // Une seule pénalité par quartier, pour une faute précise : qui a pris le plus de coups, s'il est seul dans ce cas.
    const tri = [...ici].sort((a, b) => m.de(b.id).chocs - m.de(a.id).chocs), pire = tri[0], pn = pire ? m.de(pire.id).chocs : 0; if (pire && !pire.bot && pire.connecte && pn >= 2 && (tri.length < 2 || m.de(tri[1].id).chocs < pn)) this.penaliser(pire, `la caisse la plus cabossée, ${pn}\u00a0chocs`);
    const roi = med.find((x) => x.icone === '🥁'), rj = roi && this.joueur(roi.id); if (gagne && dernier && rj && !rj.bot && rj.connecte && this.humains().filter((j) => j.connecte).length >= 3) this.offre = { id: rj.id };
    if (gagne) { this.blessures = null; if (dernier) this.vaincu = true; } else { this.flambeaux--; this.blessures = m.points.map((p) => 1 - (1 - p.pv / p.max) * GARDE); }
    const Q = R.QUARTIERS[this.quartier], reste = Math.max(1, Math.round(m.reste * 100));
    this.resultat = { gagne, dernier, quartier: this.quartier, flambeaux: this.flambeaux, total: this.programme.length === 1 ? 1 : FLAMBEAUX, reste: gagne ? 0 : reste, secondes: Math.round(m.t), medailles: med, lignes: L,
      titre: gagne ? (dernier ? 'Le Roi Carnaval est en cendres !' : RECITS[this.quartier][0]) : 'Il ronfle sur le Grand Trône', sousTitre: gagne ? (dernier ? `Brûlé en ${s1(Math.round(this.temps / 6) / 10, 'minute')} de poursuite. La fête est à vous.` : RECITS[this.quartier][1]) : this.flambeaux > 0 ? `Il lui restait ${reste} % de ses forces. Un flambeau s’éteint, on recommence, et il garde un tiers de ses blessures.` : `Il lui restait ${reste} % de ses forces. Il dort comme un roi, et la fête est finie.`, nom: Q.nom };
    if (gagne) this.manche++; this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', gagne ? 14 : 16, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  // Ce que chacun a fait de plus que les autres : on compare à la moyenne de la table, pour que tout le monde n'ait pas la même phrase.
  lecon(j) {
    const b = j.bilan || NEUF, moyenne = (k) => this.joueurs.reduce((s, x) => s + (x.bilan || NEUF)[k], 0) / this.joueurs.length;
    const l = [['degats', `a cogné pour ${Math.round(b.degats)} de dégâts`, 1], ['secours', `a libéré ${s1(b.secours, 'copain')} des serpentins`, 1], ['relais', `a tiré la farandole pendant ${Math.round(b.relais)} s`, 2], ['baffes', `a mis ${s1(b.baffes, 'Arlequin')} au tapis`, 1], ['ensemble', `a frappé ${b.ensemble} fois avec les autres`, 2]].filter((x) => b[x[0]] >= x[2]).sort((x, y) => b[y[0]] / moyenne(y[0]) - b[x[0]] / moyenne(x[0]));
    return l.length ? l[0][1] : 'a regardé le défilé';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // Un jeu d'équipe : tout le monde gagne, ou personne.
    const place = this.vaincu ? 1 : 2;
    this.classement = this.joueurs.map((j) => {
      const l = this.lecon(j); j.pos = this.vaincu ? 1 : 0; if (!j.bot) { const d = this.dossier(j); d.chasses++; if (this.vaincu) d.victoires++; j.profil.parties++; if (this.vaincu) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.essais, regles: [], classement: this.classement });
    this.resultat = null; this.parole = this.vaincu ? 'Le Roi est brûlé, vive la fête' : 'Le Roi dort sur le Grand Trône'; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'decompte', 'jeu', 'arret', 'brasier', 'apotheose', 'bilan'].includes(this.phase), Q = R.QUARTIERS[this.quartier ?? 0];
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.carnaval.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, carnaval: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, essai: this.essais || 0, total: this.programme && this.phase !== 'attente' ? this.programme.length : r.tours, parole: this.parole, humeur: this.phase === 'annonce' ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? (m && this.quartier === 2 ? 'bete' : 'defi') : ['brasier', 'apotheose'].includes(this.phase) ? 'fin' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, victoires: (j.profil.carnaval || {}).victoires || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null, vaincu: this.phase === 'fin' ? this.vaincu : null, flambeaux: this.flambeaux ?? FLAMBEAUX, couronne: ['apotheose', 'bilan', 'fin'].includes(this.phase) ? this.couronne || 0 : 0,
      monde: scene ? { quartier: this.quartier, nom: Q.nom, roi: Q.roi, regle: Q.regle, duree: m.duree, caisses: m.g.map((g) => g.id), reprise: !!this.blessures && this.phase !== 'bilan', noeuds: LIEN.noeuds, trame: this.trame() } : null, dernier: this.quartier ?? 0,
    };
  }
  lecture() {
    const Q = R.QUARTIERS[this.quartier ?? 0];
    if (this.phase === 'annonce') return this.essais === 1 ? JEUX.carnaval.regle : `${Q.nom}. ${Q.regle}`;
    if (this.phase === 'brasier') return 'Brûlez-le ! Secouez tous vos téléphones !';
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre} ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.carnaval = {
  section: 'ensemble', nom: 'Le Roi Carnaval', icone: '🤴', accroche: 'Toute la table dévale la ville en caisses à savon, aux trousses d’un géant de papier mâché. Roulez dans la roue des copains, foncez ensemble, et brûlez-le avant qu’il n’aille dormir sur son trône.', duree: 'De 2 à 8, 7 à 10 min', min: 2, max: 8, musique: 'carnaval', familles: [], classe: Carnaval.prototype,
  regle: 'Tous ensemble contre le Roi. Un, pousse le manche pour avancer : si tu lâches, tu t’arrêtes, et le Roi s’échappe. Dans les virages, penche vers l’intérieur. Deux, l’or montre où frapper : mets-toi sur la bande dorée, et fonce. Le rouge, c’est le danger. Trois, roule derrière un copain pour remplir ton élan, et frappez en même temps. S’il atteint le Grand Trône, il s’endort, et c’est perdu.',
};
