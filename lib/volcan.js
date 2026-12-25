// Pas chez moi ! : des chèvres vigneronnes sur les pentes d'un volcan. On creuse et on bâtit en secret pour envoyer la lave chez le voisin.
// Ici : les volcans, les tours, les points, les pénalités et ce que voient les écrans. L'île et la lave sont dans public/volcan-terre.js, les coups et les joueurs IA dans volcan-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { decider, deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { CARTES, Monde, PELLES, TOURS } from './volcan-monde.js';

const V = globalThis.VolcanTerre;
const TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 0.75, normal: 1, long: 1.4 }, NIVEAUX = { doux: 0.1, normal: 0.35, feroce: 0.9 };
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Trois volcans, une chose de plus à chaque fois. Le dernier compte double, pour tout le monde : 4 points en moyenne au lieu de 2, la tête reste prenable.
export const LIEUX = [
  { nom: 'L’île du Midi', regle: 'La lave descend toujours vers la case la plus basse. À vous de décider laquelle.', sel: '🌋' },
  { nom: 'Le mont des Lacs', regle: 'Une coulée qui tombe dans un lac s’arrête net. Mais le lac s’évapore.', sel: '💧' },
  { nom: 'La Nuit rouge', regle: 'Un tour sur deux, une deuxième bouche s’ouvre à mi-pente.', sel: '🌙' },
];
// Le barème commun à LAIP (equilibre.js) : 4 points au premier, 0 au dernier, 2 en moyenne. Les ex æquo se partagent leurs places.
export const FOIS = [1, 1, 2];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
const VIDE = () => ({ bouteilles: 0, brules: 0, envoyes: 0, gagnees: 0 });

export class Volcan extends Salon {
  get reglages() { return (this.express ||= { niveau: 'normal', tours: 3 }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3].includes(o.tours)) r.tours = o.tours; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.volcan.max) throw new Error('Pas chez moi ! se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); if (this.phase === 'choix') this.verifier(); } // ses vignes restent, soignées par l'ordinateur
  dossier(j) { return (j.profil.volcan ||= { iles: 0, gagnees: 0, record: 0 }); }
  // Les joueurs IA sont tous gris ailleurs : ici, chacun prend une couleur que personne ne porte.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.ordre = this.reglages.tours === 1 ? [Math.floor(Math.random() * 3)] : [0, 1, 2];
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: VIDE() });
    this.prochaine();
  }
  prochaine() {
    this.oublierIA(); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null; this.film = null; this.chronique = '';
    if (this.joueurs.length < 2 || this.manche >= this.ordre.length) return this.finir();
    this.lieu = this.ordre[this.manche++]; this.coef = this.reglages.tours === 1 ? 1 : FOIS[this.manche - 1];
    // Les places changent à chaque volcan : on n'a pas toujours les mêmes voisins.
    const l = [...this.joueurs]; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
    const force = NIVEAUX[this.reglages.niveau]; this.monde = new Monde({ lieu: this.lieu, joueurs: l.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.05, Math.min(1, force + (j.profil.traits.memoire.v - 0.5) * 0.2)) : 0.35 })) });
    this.parole = LIEUX[this.lieu].regle; this.allerA('annonce', this.manche === 1 ? 32 : 14, this.choisir);
  }
  choisir() {
    const m = this.monde; if (m.fini) return this.compter(); this.oublierIA(); this.film = null; this.passes = new Set();
    this.parole = m.tour === TOURS - 1 ? 'Dernière éruption !' : 'Où la lave va-t-elle passer ?';
    this.allerA('choix', (m.tour === 0 ? 50 : 34) * DUREES[this.options.duree], this.cracher);
    // Les joueurs IA réfléchissent l'un après l'autre, pour ne jamais retenir les écrans.
    for (const [i, j] of this.joueurs.filter((x) => x.bot && m.de(x.id)).entries()) this.reflexions.push(this.plusTard((900 + i * 650 + Math.random() * 900) * TEMPO, () => { if (this.phase !== 'choix' || this.monde !== m) return; this.proteger(() => { m.jouer(j.id, m.penser(m.de(j.id).p)); this.passes.add(j.id); this.verifier(); this.change(); }); }));
  }
  oublierIA() { for (const o of this.reflexions || []) { clearTimeout(o.m); this.horloges?.delete(o); } this.reflexions = []; }
  attendus() { return this.joueurs.filter((j) => this.monde && this.monde.de(j.id) && (j.bot || j.connecte)); }
  verifier() {
    if (this.phase !== 'choix' || this.pause || !this.monde) return; const l = this.attendus();
    if (l.every((j) => this.passes.has(j.id)) && this.suite === this.cracher && this.finA - Date.now() > 900 * TEMPO) this.minuter(0.6, this.cracher);
  }
  pret(id) {
    if (this.phase === 'choix') { if (this.pause || !this.monde.de(id)) return; this.passes.add(id); this.verifier(); return this.change(); }
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  presence(id, oui) { super.presence(id, oui); this.verifier(); }
  // { c: [[quoi, case], …], n } : tous les coups de ce tour, à la place des précédents. Rien n'est montré aux autres avant l'éruption.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.phase !== 'choix' || this.pause || !this.monde || !Array.isArray(v.c) || v.t !== this.monde.tour) return; const j = this.joueur(id); if (!j) return;
    // Deux envois peuvent se doubler sur le Wi-Fi : un choix plus vieux que le dernier reçu ne compte plus.
    if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) return; j.cleGeste = this.cle; j.nGeste = v.n;
    if (this.monde.jouer(id, v.c) && this.passes.delete(id)) this.change();
  }
  cracher() {
    const m = this.monde; this.oublierIA();
    for (const g of m.g) { const j = this.joueur(g.id); if ((!j || j.bot || !j.connecte) && !g.coups.length) m.jouer(g.id, m.penser(g.p, 0.35)); if (j && !j.bot) this.noterChoix(j, g); }
    const b = m.resoudre(); this.film = { ...b, avant: this.etatIle(m.avant), pris: this.etatIle(m.pris) }; this.chronique = this.raconter(b); this.parole = '';
    this.allerA('eruption', V.film(b).total, this.choisir);
  }
  // Ce que la Bête retient : la carte jouée, et chez qui l'on va creuser.
  noterChoix(j, g) {
    const c = g.coups.find((k) => k[0] > 2), T = this.monde.T, a = g.coups.find((k) => (k[0] === 1 || k[0] === 2) && V.maitre(T, k[1]) !== g.p);
    if (c) decider(this, j, 'volcan-carte', Object.values(CARTES), CARTES[c[0]], { tour: String(this.monde.tour + 1) });
    if (a) { const vise = this.joueur(this.monde.g[V.maitre(T, a[1])].id); if (vise && this.joueurs.length > 2) deciderQui(this, j, 'volcan-viser', this.joueurs.filter((x) => x !== j && this.monde.de(x.id)), vise); }
  }
  // Le tour en une phrase, avec le vrai coupable.
  raconter(b) {
    const par = {}; for (const x of b.brules) for (const p of x.par) { const k = p + '>' + x.a; par[k] = (par[k] || 0) + 1; } const l = Object.entries(par).sort((x, y) => y[1] - x[1])[0];
    if (l) { const [p, a] = l[0].split('>').map((x) => this.nomDe(x)); return `${p} a envoyé la lave chez ${a} : ${s1(l[1], 'pied')} en cendres.`; }
    const v = {}; for (const x of b.brules) v[x.a] = (v[x.a] || 0) + 1; const w = Object.entries(v).sort((x, y) => y[1] - x[1])[0]; if (w) return `${this.nomDe(w[0])} perd ${s1(w[1], 'pied')}. Personne n’y est pour rien, sauf le volcan.`;
    return 'Pas un pied de brûlé. Le volcan est vexé.';
  }
  nomDe(cle) { const j = this.joueurs.find((x) => String(x.id) === String(cle)); return j ? j.nom : 'Quelqu’un'; }
  etatIle(T) { return { h: T.h, v: T.vigne, n: T.noir, l: T.lac }; }
  basculerPause() {
    if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); this.verifier(); }
    else if (['annonce', 'choix', 'eruption', 'bilan'].includes(this.phase)) { clearTimeout(this.minuteur); this.pause = { reste: Math.max(800, this.finA - Date.now()), suite: this.suite }; }
    this.change();
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, L = {}, ici = this.joueurs.filter((j) => m.de(j.id)), notes = Object.fromEntries(ici.map((j) => [j.id, m.de(j.id).bouteilles])), places = classer(notes), n = ici.length, fois = this.coef, N = Object.values(notes), egaux = Math.min(...N) === Math.max(...N);
    this.film = null; this.verres = []; this.evenements = []; this.offre = null;
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'débarque au prochain volcan', points: 0, place: 99, neutre: true }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, pts = egaux ? 0 : Math.round(partage(p, ex, n) * 10) / 10 * fois; j.pos = Math.round((j.pos + pts) * 10) / 10;
      const b = (j.bilan ||= VIDE()); for (const k of ['bouteilles', 'brules', 'envoyes']) b[k] += g[k]; b.gagnees += +(p === 1 && !egaux);
      L[j.id] = { ok: p === 1 && !egaux, place: p, dernier: p > 1 && p + ex - 1 === n, points: pts, score: g.bouteilles, texte: `${s1(g.bouteilles, 'bouteille')}${g.envoyes ? `, a brûlé ${s1(g.envoyes, 'pied')}` : ''}` };
      if (!j.bot) { const d = this.dossier(j); d.iles++; d.gagnees += +(p === 1 && !egaux); d.record = Math.max(d.record, g.bouteilles); apprendre(j.profil, 'loyaute', Math.max(0, 1 - g.envoyes / 5)); if (p === 1 && !egaux) j.serie = 0; }
    }
    // Une seule pénalité par volcan : le dernier du classement, s'il est seul à cette place.
    const der = ici.filter((j) => places[j.id] === n); if (der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], 'la cave la plus vide de l’île');
    const rois = ici.filter((j) => places[j.id] === 1), r = !egaux && rois.length === 1 ? rois[0] : null;
    if (r && !r.bot && r.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: r.id };
    const max = (k) => [...ici].sort((a, b) => m.de(b.id)[k] - m.de(a.id)[k])[0], en = max('envoyes'), br = max('brules'), v = (j, k) => m.de(j.id)[k];
    this.resultat = { lieu: this.lieu, fois, titre: egaux ? 'Toutes les caves se valent' : r ? `${r.nom} remplit sa cave` : `${rois.map((j) => j.nom).join(' et ')} trinquent ensemble`,
      sousTitre: v(en, 'envoyes') >= 2 ? `${en.nom} a fait brûler ${v(en, 'envoyes')} pieds chez les autres. Quel voisinage.` : v(br, 'brules') >= 3 ? `${br.nom} a vu partir ${v(br, 'brules')} pieds en fumée.` : 'Le volcan n’a presque rien eu à se mettre sous la dent.', lignes: L };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 20, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const b = j.bilan || VIDE(); if (b.envoyes >= 5) return `a fait brûler ${b.envoyes} pieds chez les autres`; if (b.brules >= 10) return `a perdu ${b.brules} pieds dans la lave, sans se décourager`;
    return `a rempli ${s1(b.bouteilles, 'bouteille')}`;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); this.oublierIA(); this.monde = null; this.film = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // À égalité de points, les bouteilles de toute la partie départagent.
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos * 1e5 + (j.bilan ? j.bilan.bouteilles : 0)])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'règnent' : 'règne'} sur les volcans`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { this.oublierIA(); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, g = m && moi && m.de(id);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.volcan.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, volcan: r, reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.ordre && this.phase !== 'attente' ? this.ordre.length : r.tours, parole: this.parole, humeur: { annonce: 'plateau', choix: 'plateau', eruption: 'defi' }[this.phase] || null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, record: (j.profil.volcan || {}).record || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: this.phase === 'choix' ? this.passes.has(j.id) : !!(this.prets && this.prets.has(j.id)) })),
      // Les coups de ce tour ne partent que vers leur auteur. Les autres voient seulement qui a fini.
      moi: moi ? { id, coups: g && this.phase === 'choix' ? g.coups : null } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: m && this.phase !== 'fin' ? { lieu: this.lieu, ...LIEUX[this.lieu], fois: this.coef, graine: m.graine, tour: Math.min(m.tour, TOURS - 1), tours: TOURS, terres: m.g.map((x) => x.id), cave: m.g.map((x) => x.bouteilles), cartes: m.g.map((x) => x.carte), ile: this.etatIle(m.T), film: this.film, chronique: this.phase === 'choix' ? this.chronique : '' } : null, dernier: this.lieu ?? 0,
    };
  }
  lecture() {
    const l = LIEUX[this.lieu];
    if (this.phase === 'annonce') return this.manche === 1 ? JEUX.volcan.regle : `${l.nom}. ${l.regle}${this.coef > 1 ? ' Ce volcan compte double.' : ''}`;
    if (this.phase === 'choix') return this.monde.tour ? `${this.chronique}${this.monde.tour === TOURS - 1 ? ' Dernière éruption !' : ''}` : '';
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}
export { PELLES };

JEUX.volcan = {
  section: 'strategie', nom: 'Pas chez moi !', icone: '🌋', accroche: 'Tu as des vignes sur un volcan, et tes voisins aussi. À chaque éruption, on creuse et on bâtit en secret pour que la lave passe chez quelqu’un d’autre. Puis tout se révèle d’un coup.', duree: 'De 2 à 8, 12 à 15 min', min: 2, max: 8, musique: 'tropical', familles: [], epreuve: { tours: 1 }, classe: Volcan.prototype,
  regle: 'Le volcan va cracher, et la lave descend toujours vers la case la plus basse. À chaque tour, en secret, plante un pied de vigne chez toi, puis donne deux coups de pelle où tu veux : un mur, ou un fossé. Ton téléphone montre où la lave passerait. Mais les autres creusent aussi ! Ce qui survit remplit ta cave. La terre brûlée donne deux fois plus. La cave la plus pleine gagne.',
};
