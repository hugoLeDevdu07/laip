// Colosse : un géant vivant à escalader. Le premier en haut prend la couronne et le conduit : il gifle une voie, il secoue son téléphone et le géant tremble.
// Ici : les manches, les points, les pénalités et ce que voient les écrans. La grimpe elle-même est dans colosse-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui, deciderTendance } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { BRAISE, GIFLE, MAREE, Monde, note, OBJETS, REGNE, SECOUSSE } from './colosse-monde.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 60, normal: 80, long: 110 }, NIVEAUX = { doux: 0.25, normal: 0.55, feroce: 0.95 };
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`, sec = (x) => x.toFixed(1).replace('.', ',') + ' s';
// Trois géants, trois lieux, et une règle de plus à chaque fois. Le dernier compte double, pour tout le monde : 4 points en moyenne au lieu de 2, la tête reste prenable.
export const GEANTS = [
  { nom: 'Vieux-Mousse', lieu: 'La vallée, à l’aube', regle: 'Il dort depuis mille ans. Vous venez de le réveiller.', sel: null },
  { nom: 'Dame Marée', lieu: 'Le large, en pleine tempête', regle: 'La vague arrache ceux qui pendent en bas. Doigt posé, tu tiens. Au sol, elle te porte.', sel: '🌊' },
  { nom: 'Père Braise', lieu: 'Le volcan, à la nuit', regle: 'Une prise qui rougit va brûler. Saute ailleurs.', sel: '🔥' },
];
// Le barème commun à LAIP (equilibre.js) : 4 points au premier, 0 au dernier, 2 en moyenne. Les ex æquo se partagent leurs places.
export const FOIS = [1, 1, 2];
const TEINTES = ['#ff6a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
const ETATS = ['sol', 'prise', 'vol', 'chute', 'roi'];

export class Colosse extends Salon {
  get reglages() { return (this.colosse ||= { niveau: 'normal', tours: 3 }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3].includes(o.tours)) r.tours = o.tours; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.colosse.max) throw new Error('Colosse se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.monde) { const g = this.monde.de(id); if (g) { g.ia = () => true; g.parti = true; } } if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); }
  dossier(j) { return (j.profil.colosse ||= { manches: 0, gagnees: 0, record: 0, voies: [0, 0, 0] }); }
  voieDe(j) { const v = j && !j.bot && j.profil.colosse ? j.profil.colosse.voies : null, t = v ? v[0] + v[1] + v[2] : 0; if (t < 12) return undefined; const k = v.indexOf(Math.max(...v)); return v[k] / t > 0.42 ? k : undefined; }

  // Les joueurs IA sont tous gris ailleurs : ici, chacun prend une couleur que personne ne porte, pour se repérer sur le géant.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.ordre = this.reglages.tours === 1 ? [Math.floor(Math.random() * 3)] : [0, 1, 2];
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { regne: 0, regnes: 0, jetes: 0, chutes: 0, haut: 0, gagnees: 0 } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null;
    if (this.joueurs.length < 2 || this.manche >= this.ordre.length) return this.finir();
    this.geant = this.ordre[this.manche++]; const force = NIVEAUX[this.reglages.niveau], duree = DUREES[this.options.duree];
    this.monde = new Monde({ colosse: this.geant, duree, joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0, Math.min(1, force + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.4, voie: this.voieDe(j), ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true }); this.parole = this.souvenir() || GEANTS[this.geant].regle; this.coef = this.reglages.tours === 1 ? 1 : FOIS[this.manche - 1];
    this.allerA('annonce', this.manche === 1 ? 26 : 13, this.compterAvant);
  }
  // Ce que le géant a retenu : il guette vraiment ces voies-là quand personne ne le conduit (Monde.guetter).
  souvenir() { const l = this.humains().map((j) => ({ j, v: this.voieDe(j) })).filter((x) => x.v !== undefined); if (!l.length) return null; const { j, v } = l[Math.floor(Math.random() * l.length)]; return `Il se souvient : ${j.nom} passe presque toujours par ${['le bras gauche', 'le ventre', 'le bras droit'][v]}.`; }
  compterAvant() { this.allerA('decompte', 3.6, this.jouer); }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = Date.now() + this.monde.duree * 1000 * TEMPO; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 4, this.compter); }
  }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret : tout le monde voit le géant lever la main.
  trame(ev = []) {
    const m = this.monde, c = (x) => Math.round(x * 100), s = m.geste;
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), ev,
      j: m.g.map((g) => [ETATS.indexOf(g.etat), c(g.x), c(Math.max(0, g.y)), g.p, g.etat === 'vol' ? g.vers : -1, Math.round(Math.max(0, g.poigne)), (g.doigt ? 1 : 0) | (g.stun > 0 ? 2 : 0) | (g.ivre > 0 ? 4 : 0) | (g.etat === 'chute' && g.sauve > 0 ? 8 : 0), g.objet ? OBJETS.indexOf(g.objet) + 1 : 0, Math.round(g.regne * 10), g.cible, g.etat === 'vol' ? c(Math.min(1, g.u)) : 0, g.etat === 'vol' ? g.de : -1, Math.round(g.haut * 10)]),
      r: m.roi ? m.g.indexOf(m.roi) : -1, k: Math.round(m.regne * 10), g: s ? [s.type === 'gifle' ? 1 : 2, s.zone, s.main, c(s.t), s.coups] : null, w: [c(m.repos.gifle), c(m.repos.secousse)],
      o: m.objets.map((o) => [o.p, OBJETS.indexOf(o.type)]), b: m.tonneaux.map((b) => [b.n, c(b.x), c(b.y)]), v: m.vague ? c(m.vague.t) : -1, h: m.chaudes ? [c(m.chaudes.t), m.chaudes.l] : null };
  }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.finA = Date.now() + this.pause.reste; this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: Math.max(500, (this.monde.duree - this.monde.t) * 1000 * TEMPO) }; }
    } else if (['annonce', 'decompte', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { n, d: 1 } pose le doigt ; { n, a: [x, y] } vise ; { n, l: [x, y] } lâche et bondit ; { n, u: 1 } utilise l'objet ; { n, g: 0 à 2 } gifle une voie ; { n, s: 1 } secousse ; { n, k: coups } la secoue plus fort.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.phase !== 'jeu' || this.pause || !this.monde) return; const j = this.joueur(id), m = this.monde, g = m.de(id); if (!j || !g) return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : un geste du doigt plus vieux que le dernier reçu ne compte plus.
    if (v.d || Array.isArray(v.a) || Array.isArray(v.l)) { if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) return; j.cleGeste = this.cle; j.nGeste = v.n; }
    if (v.d) { g.doigt = false; m.poser(g); }
    else if (Array.isArray(v.a)) { if (!g.doigt) m.poser(g); m.orienter(g, +v.a[0], +v.a[1]); }
    else if (Array.isArray(v.l)) { if (!g.doigt) m.poser(g); m.orienter(g, +v.l[0], +v.l[1]); m.lacher(g); }
    else if (v.u) m.utiliser(g); else if ([0, 1, 2].includes(v.g)) m.ordonner(g, v.g); else if (v.s) m.ordonner(g, 'secousse');
    if (Number.isInteger(v.k)) for (let i = 0; i < Math.min(4, v.k); i++) m.coup(g);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, L = {}, ici = this.joueurs.filter((j) => m.de(j.id)), notes = Object.fromEntries(ici.map((j) => [j.id, note(m.de(j.id))])), places = classer(notes), n = ici.length, fois = this.coef, egaux = Math.min(...Object.values(notes)) === Math.max(...Object.values(notes));
    this.verres = []; this.evenements = []; this.offre = null; const meilleur = Math.max(...ici.map((j) => m.de(j.id).haut)), couronne = 18;
    // Avant de compter : le rang noté est celui que chacun voyait pendant la manche.
    for (const j of ici) { const v = m.de(j.id).voies; if (j.connecte) deciderTendance(this, j, 'voie', { v0: v[0], v1: v[1], v2: v[2] }, { geant: String(this.geant) }); }
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'grimpera au prochain géant', points: 0, place: 99, neutre: true }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, pts = egaux ? 0 : Math.round(partage(p, ex, n) * 10) / 10 * fois; j.pos = Math.round((j.pos + pts) * 10) / 10;
      const b = (j.bilan ||= { regne: 0, regnes: 0, jetes: 0, chutes: 0, haut: 0, gagnees: 0 }); b.regne += g.regne; b.regnes += g.regnes; b.jetes += g.jetes; b.chutes += g.chutes; b.haut = Math.max(b.haut, g.haut); b.gagnees += p === 1 && !egaux;
      L[j.id] = { ok: p === 1 && !egaux, place: p, dernier: p > 1 && p + ex - 1 === n, points: pts, regne: Math.round(g.regne * 10) / 10, texte: g.regne ? `${sec(g.regne)} de règne` + (g.regnes > 1 ? `, en ${g.regnes} fois` : '') : g.haut <= 0 ? 'jamais décollé du sol' : `monté à ${Math.min(99, Math.round(g.haut / couronne * 100))} %, sans couronne` };
      if (!j.bot) {
        const d = this.dossier(j); d.manches++; d.gagnees += +(p === 1 && !egaux); d.record = Math.max(d.record, Math.round(g.regne * 10) / 10); d.voies = d.voies.map((x, i) => Math.round((x * 0.85 + g.voies[i]) * 100) / 100);
        apprendre(j.profil, 'adresse', 1 - (p - 1) / Math.max(1, n - 1)); apprendre(j.profil, 'audace', Math.min(1, g.jetes / 4)); if (p === 1 && !egaux) j.serie = 0;
      }
    }
    // Une seule pénalité par manche : le dernier du classement, s'il est seul à cette place.
    const der = ici.filter((j) => places[j.id] === n); if (der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], L[der[0].id].regne ? 'le règne le plus court' : 'jamais couronné, et le moins haut');
    const rois = ici.filter((j) => places[j.id] === 1), r = !egaux && rois.length === 1 ? rois[0] : null, x = r ? m.de(r.id) : null; void meilleur;
    if (r && !r.bot && r.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: r.id };
    const jeteur = [...ici].sort((a, b) => m.de(b.id).jetes - m.de(a.id).jetes)[0], chute = [...ici].sort((a, b) => m.de(b.id).chutes - m.de(a.id).chutes)[0];
    this.resultat = { geant: this.geant, fois, titre: egaux ? 'Personne n’a dompté le géant' : r ? x.regne ? `${r.nom} a dompté ${GEANTS[this.geant].nom}` : `${r.nom} a grimpé le plus haut` : `${rois.map((j) => j.nom).join(' et ')} à égalité`,
      sousTitre: m.de(jeteur.id).jetes >= 3 ? `${jeteur.nom} a décroché ${s1(m.de(jeteur.id).jetes, 'grimpeur')}. Il faudra lui en reparler.` : m.de(chute.id).chutes >= 4 ? `${chute.nom} connaît maintenant le sol par cœur : ${m.de(chute.id).chutes} chutes.` : 'Le géant se rendort. Pas pour longtemps.', lignes: L };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 18, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const b = j.bilan || {}; if (b.regne >= 40) return `a régné ${Math.round(b.regne)} secondes, un vrai tyran`; if (b.jetes >= 6) return `a décroché ${s1(b.jetes, 'grimpeur')} sans un regret`;
    if (b.regnes) return `a porté la couronne ${b.regnes} fois, ${Math.round(b.regne)} secondes en tout`; if (b.chutes >= 6) return `est tombé ${b.chutes} fois et s’est toujours relevé`; return 'a vu la couronne de loin';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // À égalité de points, le temps de règne de toute la partie départage.
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos * 1e5 + Math.round((j.bilan ? j.bilan.regne : 0) * 10)])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'règnent' : 'règne'} sur les géants`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'decompte', 'jeu', 'arret', 'bilan'].includes(this.phase);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.colosse.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, colosse: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.ordre && this.phase !== 'attente' ? this.ordre.length : r.tours, parole: this.parole, humeur: this.phase === 'annonce' ? 'bete' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? 'defi' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, record: (j.profil.colosse || {}).record || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: scene ? { geant: this.geant, ...GEANTS[this.geant], fois: this.coef, duree: m.duree, grimpeurs: m.g.map((g) => g.id), regles: { GIFLE, SECOUSSE, REGNE, MAREE, BRAISE }, trame: this.trame() } : null, dernier: this.geant ?? 0,
    };
  }
  lecture() {
    if (this.phase === 'annonce') return this.manche === 1 ? `${GEANTS[this.geant].nom}. ${JEUX.colosse.regle}` : `${GEANTS[this.geant].nom}. ${GEANTS[this.geant].regle}${this.coef > 1 ? ' Cette manche compte double.' : ''}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.colosse = {
  section: 'action', nom: 'Colosse', icone: '👑', accroche: 'Grimpez sur un géant vivant et volez la couronne. Celui qui la porte conduit le géant : il secoue son téléphone, et tout le monde s’accroche.', duree: 'De 2 à 8, 6 à 9 min', min: 2, max: 8, musique: 'surprise', familles: [], epreuve: { tours: 1 }, classe: Colosse.prototype,
  regle: 'Glisse le doigt vers une prise et lâche : tu bondis. Garde le doigt posé et tu te cramponnes. Quand une voie rougit, quitte-la, la gifle arrive. Quand le géant tremble, ne lâche surtout pas. Tout en haut, la couronne : tu conduis le géant et tu fais tomber les autres. Le règne le plus long gagne.',
};
