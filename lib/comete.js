// Bowling Comète : une piste laquée au bout du ciel, des planètes pour boules. Le téléphone est la main : on balance le bras et on lâche.
// Ici : les réglages, le déroulé, les pénalités et ce que voient les écrans. La partie est dans comete-monde.js, la physique dans comete-physique.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { calculer } from './comete-ouvrier.js';
import { cumul, Monde, quillesDe, RANGS, REGLES, spares, strikes, VOYANT } from './comete-monde.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, NIVEAUX = { doux: 0.12, normal: 0.45, feroce: 0.85 };
export const LIEUX = [
  { cle: 'observatoire', nom: 'L’Observatoire' }, { cle: 'anneau', nom: 'L’Anneau' }, { cle: 'aurore', nom: 'L’Aurore' },
];
// Un carreau dure 16 à 20 secondes. Chacun son tour, on garde des parties de 5 à 8 minutes : dix carreaux à deux, cinq jusqu'à cinq joueurs, trois au-delà. Tous ensemble, dix pour tous.
export const carreauxPour = (n, ensemble) => (ensemble || n <= 2 ? 10 : n <= 5 ? 5 : 3);
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
const pose = (Q) => Object.fromEntries(Object.entries(Q).map(([i, [x, z]]) => [i, [Math.round(x * 1000), Math.round(z * 1000)]]));

export class Comete extends Salon {
  get reglages() { return (this.comete ||= { niveau: 'normal', mode: 'classique', carreaux: 0, ordre: 'tour', lieu: 'surprise' }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') {
      if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if (['classique', 'avalanche'].includes(o.mode)) r.mode = o.mode; if ([0, 3, 5, 10].includes(o.carreaux)) r.carreaux = o.carreaux;
      if (['tour', 'ensemble'].includes(o.ordre)) r.ordre = o.ordre; if (o.lieu === 'surprise' || LIEUX.some((l) => l.cle === o.lieu)) r.lieu = o.lieu;
    }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.comete.max) throw new Error('Bowling Comète se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  // On joue aussi seul : quand quelqu'un part, sa feuille disparaît et les autres continuent.
  sortir(id) {
    if (['attente', 'fin'].includes(this.phase) || !this.joueur(id)) return super.sortir(id); if (this.offre && this.offre.id === id) this.offre = null;
    this.joueurs = this.joueurs.filter((j) => j.id !== id); const h = this.humains(); if (!h.length) return this.fermer(); if (this.hote === id) this.hote = (h.find((j) => j.connecte) || h[0]).id;
    if (this.monde && ['annonce', 'jeu'].includes(this.phase)) this.monde.retirer(id); if (this.monde && !this.monde.j.length) return this.finir(); this.change();
  }
  dossier(j) { return (j.profil.comete ||= { parties: 0, gagnees: 0, record: 0, strikes: 0, serie: 0 }); }
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    const r = this.reglages, force = NIVEAUX[r.niveau]; this.debut = Date.now(); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null;
    this.lieu = r.lieu === 'surprise' ? LIEUX[Math.floor(Math.random() * LIEUX.length)] : LIEUX.find((l) => l.cle === r.lieu);
    for (const j of this.joueurs) { j.pos = 0; j.bilan = null; }
    // Tous sur la même piste, l'ordre est tiré au sort : commencer ou finir ne change ni la piste ni les quilles.
    const ordre = [...this.joueurs]; if (r.ordre === 'tour') for (let i = ordre.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [ordre[i], ordre[k]] = [ordre[k], ordre[i]]; }
    this.monde = new Monde({ calculer, ensemble: r.ordre === 'ensemble', avalanche: r.mode === 'avalanche', carreaux: r.carreaux || carreauxPour(ordre.length, r.ordre === 'ensemble'),
      joueurs: ordre.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0, Math.min(1, force + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.3, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.manche = 1; this.pf.evenement(this, { type: 'trame', raz: true }); this.parole = this.regle(); this.allerA('annonce', 60, this.jouer);
  }
  regle() {
    const m = this.monde; return m.avalanche ? `Cinq lancers. À chaque fois, le triangle grandit : ${RANGS.map(quillesDe).join(', ').replace(/, (\d+)$/, ' puis $1')} quilles. Un strike compte double.`
      : `${s1(m.n, 'carreau').replace('carreaus', 'carreaux')}, deux boules par carreau. Un strike rapporte aussi les deux boules suivantes, un spare la suivante.`;
  }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.monde.ev = []; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return this.phase === 'jeu'; }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    this.livrer(); if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 1.6, this.compter); }
  }
  // Les événements partent avec ce qu'il faut pour les dessiner : la place des quilles quand elles descendent, la feuille quand un lancer est compté.
  livrer() {
    const m = this.monde, ev = m.ev; m.ev = []; let voir = false;
    for (const e of ev) {
      const p = m.pistes[e[1]];
      if (e[0] === 'etape') { e.push(p.j.id); if (e[2] === 'entree') { e.push(pose(p.quilles), p.neuf ? 1 : 0, this.feuille(p.j), Math.round(p.x * 1000), Math.round(p.a * 1e5)); /* avec le carreau qui s'ouvre */ if (p.neuf && !m.ensemble && this.verres.length) { this.verres = []; voir = true; } } }
      if (e[0] === 'resultat') { const j = this.joueur(e[2].id), g = m.de(e[2].id); if (g) e.push(this.feuille(g)); if (j && g) { j.pos = m.score(g); if (e[2].vide && !m.ensemble && !m.avalanche && !j.bot && j.connecte) { this.penaliser(j, 'un carreau sans une seule quille'); voir = true; } } }
    }
    this.pf.trame(this, this.trame(ev), ev.length > 0); if (voir) this.change();
  }
  feuille(g) { const m = this.monde; return { f: g.f, c: cumul(g.f, m.n, m.avalanche), s: m.score(g), serie: g.serie }; }
  // Vingt fois par seconde : où en est chaque piste. Le lancer lui-même part une seule fois, en entier : chaque écran le rejoue à sa cadence, sans dépendre du Wi-Fi.
  trame(ev = []) {
    const m = this.monde; return { type: 'trame', t: Math.round(m.t * 1000), ev, p: m.pistes.map((p) => [p.j.id, p.etape, Math.round(p.t * 1000), Math.round(p.x * 1000), Math.round(p.a * 1e5), Math.round(p.bras * 100), p.boule, p.etape === 'viser' && !m.robot(p) ? Math.max(0, Math.ceil(REGLES.viser - p.t)) : null, p.film ? p.film.n : 0]) };
  }
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: null }; } }
    else if (['annonce', 'bilan'].includes(this.phase)) { if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; } }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // { x, a } se placer et viser, { b } le bras, { l } lancer (voir Monde.geste), { q } le pronostic de ceux qui attendent.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.phase !== 'jeu' || this.pause || !this.monde || !this.joueur(id)) return; const m = this.monde;
    if (v.q !== undefined) { if (m.parier(id, v.q)) this.pf.trame(this, this.trame([['pari', id]]), true); return; }
    // Deux requêtes peuvent se doubler sur le Wi-Fi : un réglage plus vieux que le dernier reçu ne compte plus. Un lancer compte toujours.
    const j = this.joueur(id); if (Number.isInteger(v.n)) { if (j.cleGeste === this.cle && v.n <= j.nGeste) { if (!v.l) return; } else { j.cleGeste = this.cle; j.nGeste = v.n; } }
    m.geste(id, v); if (m.ev.length) this.livrer(); // le lancer part tout de suite, sans attendre le prochain battement
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, ici = m.j.filter((g) => this.joueur(g.id)), n = ici.length, dit = {}; if (!n) return this.finir();
    // Le classement est celui des scores affichés. À égalité, le plus de strikes ; sinon, la place se partage.
    const places = classer(Object.fromEntries(ici.map((g) => [g.id, m.score(g) * 100 + strikes(g.f, m.avalanche)]))), L = {}; this.verres = []; this.evenements = []; this.offre = null;
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'joue à la prochaine partie', place: 99, neutre: true, score: null }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, st = strikes(g.f, m.avalanche), sp = m.avalanche ? 0 : spares(g.f), s = m.score(g), d = j.bot ? null : this.dossier(j); j.pos = s;
      const plein = m.n === 10 && !m.avalanche, record = !!d && plein && s > d.record && d.parties > 0; j.bilan = { score: s, strikes: st, spares: sp, serie: g.record, vides: g.vides, splits: g.splits, voyant: g.voyant, juste: g.juste, paris: g.paris, record };
      if (d) { d.parties++; d.strikes += st; d.serie = Math.max(d.serie, g.record); if (plein) d.record = Math.max(d.record, s); if (n > 1) { d.gagnees += +(p === 1); apprendre(j.profil, 'adresse', 1 - (p - 1) / (n - 1)); if (p === 1 && ex < n) j.serie = 0; } }
      L[j.id] = { ok: p === 1 && ex < n || n === 1, place: p, dernier: p > 1 && p + ex - 1 === n, score: s, record, texte: `${s1(st, 'strike')}${m.avalanche ? '' : `, ${s1(sp, 'spare')}`}`, voyant: g.voyant, feuille: this.feuille(g) };
    }
    // Une pénalité pour le dernier, s'il est seul à cette place.
    const der = ici.filter((g) => places[g.id] === n).map((g) => this.joueur(g.id)); if (n > 1 && der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], 'la dernière planète du système');
    // Le meilleur voyant offre une pénalité : c'est ce que rapportent les pronostics, et rien d'autre.
    const la = this.humains().filter((j) => j.connecte && m.de(j.id)), haut = Math.max(0, ...la.map((j) => m.de(j.id).voyant)), V = la.filter((j) => m.de(j.id).voyant === haut); if (haut && V.length === 1 && la.length >= 3) this.offre = { id: V[0].id };
    const T = [...ici].sort((a, b) => places[a.id] - places[b.id]), nom = (g) => this.nom(g.id), rois = T.filter((g) => places[g.id] === 1), serie = [...ici].sort((a, b) => b.record - a.record)[0], rec = this.joueurs.find((j) => L[j.id].record), ecart = n > 1 && rois.length === 1 ? m.score(T[0]) - m.score(T[1]) : null;
    this.resultat = { lignes: L, titre: n === 1 ? `${nom(T[0])} : ${s1(m.score(T[0]), 'point')}` : rois.length === n ? 'Égalité parfaite' : `${rois.map(nom).join(' et ')} ${rois.length > 1 ? 'gagnent' : 'gagne'} avec ${s1(m.score(T[0]), 'point')}`,
      sousTitre: !m.avalanche && m.n === 10 && m.score(T[0]) === 300 ? 'Douze strikes, 300 points : la partie parfaite.' : rec ? `Nouveau record pour ${rec.nom} : ${L[rec.id].score}.` : serie.record >= 3 ? `${nom(serie)} a enchaîné ${serie.record} strikes.` : ecart !== null && ecart <= 5 ? ecart ? `${s1(ecart, 'point')} d’écart : une quille aurait tout changé.` : 'Même score : les strikes ont tranché.' : 'Les quilles sont retournées à la poussière d’étoiles.' };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 24, this.finir);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}, qui avait tout prédit`); this.change();
  }
  lecon(j) {
    const b = j.bilan; if (!b) return 'a regardé passer les comètes'; if (b.serie >= 3) return `a enchaîné ${b.serie} strikes`; if (b.vides >= 2) return `a laissé ${b.vides} carreaux intacts`; if (b.strikes >= 2) return `finit avec ${b.strikes} strikes`;
    if (b.juste >= 3) return `a vu juste ${b.juste} fois sur ${b.paris}`; if (b.spares >= 3) return `a rattrapé ${b.spares} spares`; if (b.splits) return 'est tombé sur un split'; return b.strikes ? 'a décroché son strike' : 'cherche encore son strike';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // Arrêtée en route, la partie se classe sur les scores du moment.
    const m = this.monde, places = classer(Object.fromEntries(this.joueurs.map((j) => { const g = m && m.de(j.id); if (g) j.pos = m.score(g); return [j.id, g ? m.score(g) * 100 + strikes(g.f, m.avalanche) : -1]; })));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: `${l} (${s1(j.pos, 'point')})`, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.monde = null; this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: 1, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'décrochent' : 'décroche'} la comète`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'jeu', 'arret', 'bilan'].includes(this.phase), d = moi && !moi.bot ? moi.profil.comete : null;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.comete.nom, min: 1, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, comete: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: 1, parole: this.parole, humeur: ['annonce', 'jeu', 'arret'].includes(this.phase) ? 'plateau' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, record: d ? d.record : 0 } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null, dernierLieu: this.lieu ? this.lieu.cle : 'observatoire',
      monde: scene ? { lieu: this.lieu.cle, nom: this.lieu.nom, regle: this.regle(), n: m.n, avalanche: m.avalanche, ensemble: m.ensemble, ordre: m.j.map((g) => g.id), feuilles: Object.fromEntries(m.j.map((g) => [g.id, this.feuille(g)])), quilles: m.pistes.map((p) => [pose(p.etape === 'bilan' && p.res ? p.res.places : p.quilles), p.neuf ? 1 : 0]), trame: this.trame(),
        // Qui recharge sa page au milieu d'un lancer le voit finir. À plusieurs pistes, il attend le suivant : huit films seraient trop lourds.
        film: m.pistes.length === 1 && m.pistes[0].etape === 'roule' ? m.pistes[0].film : null, voyant: VOYANT, paris: m.ensemble || m.avalanche ? null : Object.keys(m.pistes[0].paris).map((x) => +x || x), pari: m.pistes[0].paris[id] || null } : null,
    };
  }
  lecture() {
    if (this.phase === 'annonce') return `Bowling Comète. ${this.regle()} Serre bien ton téléphone, prends de la place, et balance doucement.`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.comete = { section: 'action',
  nom: 'Bowling Comète', icone: '🎳', accroche: 'Une piste laquée au bout du ciel, des planètes pour boules et des quilles d’ivoire. Ton téléphone est ta main : tu balances le bras, tu lâches, et la physique fait le reste.', duree: 'De 1 à 8, 5 à 8 min', min: 1, max: 8, musique: 'funk', familles: [], epreuve: { carreaux: 3, ordre: 'ensemble', mode: 'classique' }, classe: Comete.prototype,
  regle: 'Place-toi, vise, garde le pouce posé sur la boule, balance le bras et lève le pouce au moment de lancer. Tourner le poignet donne de l’effet. Dix quilles d’un coup, c’est un strike, et les deux boules suivantes comptent double. Serre bien ton téléphone, et balance doucement : forcer n’ajoute rien.',
};
