// Porcelaine : la nuit, le service à thé s'éveille et ses figurines font la course. On court, on tombe, on se recolle à l'or.
// Ici : les courses, les points, les pénalités et ce que voient les écrans. Les épreuves sont dans porcelaine-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { Monde, note } from './porcelaine-monde.js';
const P = globalThis.PorcelainePiste;

const TEMPO = +process.env.PARTY_TEMPO || 1, NIVEAUX = { doux: 0.15, normal: 0.42, feroce: 0.85 };
// Après le premier arrivé, le temps laissé aux autres. Au bout : les plus lents mesurés finissent 25 s après les plus rapides, 90 s laissent donc le temps de rater beaucoup.
const RESTE = { bout: 90, court: 40 }, SEULS = 8; // s'il ne reste que des joueurs IA sur la piste, on ne les attend pas plus de 8 s
const s1 = (n, mot) => `${String(n).replace('.', ',')} ${mot}${n >= 2 ? 's' : ''}`;
export const chrono = (t) => `${t >= 60 ? Math.floor(t / 60) + ' min ' : ''}${String(Math.floor(t % 60)).padStart(t >= 60 ? 2 : 1, '0')},${Math.floor(t * 10 % 10)} s`;
// Le barème commun à LAIP (equilibre.js) : 4 points au premier, 0 au dernier, 2 en moyenne. Les ex æquo se partagent leurs places. La dernière course compte double, pour tous.
export const FOIS = [1, 1, 2];
const PHASES = ['marche', 'lire', 'jeu', 'bris', 'fini'];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;


export class Porcelaine extends Salon {
  get reglages() { return (this.porcelaine ||= { niveau: 'normal', tours: 3, temps: 'bout' }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3].includes(o.tours)) r.tours = o.tours; if (Object.hasOwn(RESTE, o.temps ?? '')) r.temps = o.temps; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.porcelaine.max) throw new Error('Porcelaine se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); } // sa figurine continue, menée par l'ordinateur
  dossier(j) { return (j.profil.porcelaine ||= { courses: 0, gagnees: 0, record: 0 }); }
  // Les joueurs IA sont tous gris ailleurs : ici, chacun prend une couleur que personne ne porte.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.ordre = this.reglages.tours === 1 ? [Math.floor(Math.random() * 3)] : [0, 1, 2];
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { note: 0, bris: 0, portes: 0, parfaits: 0, gagnees: 0 } });
    this.prochaine();
  }
  epreuves() { return this.reglages.tours === 1 ? P.UNIQUE : P.LIEUX[this.lieu].epreuves; }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null;
    if (this.joueurs.length < 2 || this.manche >= this.ordre.length) return this.finir();
    this.lieu = this.ordre[this.manche++]; const force = NIVEAUX[this.reglages.niveau];
    this.monde = new Monde({ epreuves: this.epreuves(), reste: RESTE[this.reglages.temps], joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.05, Math.min(1, force + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.3, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true }); this.comptes = {}; this.parole = this.regleLieu(); this.coef = this.reglages.tours === 1 ? 1 : FOIS[this.manche - 1];
    this.allerA('annonce', this.manche === 1 ? 28 : this.epreuves().some((e) => e[0] === 'voile' || e[0] === 'bulle') ? 26 : 16, this.compterAvant);
  }
  regleLieu() { return this.reglages.tours === 1 ? 'Une seule course : secouer, souffler, tenir en équilibre, glisser.' : P.LIEUX[this.lieu].regle; }
  compterAvant() { this.allerA('decompte', 3.6, this.jouer); }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const enPiste = m.g.filter((g) => g.ph !== 'fini'); if (m.compte > SEULS && enPiste.every((g) => g.ia())) { m.compte = SEULS; m.ev.push(['compte', SEULS]); }
    const ev = m.ev; m.ev = []; for (const e of ev) if (['porte', 'parfait', 'centre', 'courant'].includes(e[0])) { const c = (this.comptes[e[1]] ||= {}); c[e[0]] = (c[e[0]] || 0) + 1; }
    this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 2.6, this.compter); }
  }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret : le parcours est le même pour tous, et chaque écran le refait à partir de la graine.
  // aux : ce qui se lit sur l'épreuve en cours, l'heure de l'anneau (bols), le souffle (voile), les degrés tournés (valse), le reste du saut (pendules) ou la vitesse verticale (bulle).
  trame(ev = []) {
    const m = this.monde, c = (x) => Math.round(x * 100);
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), ev, c: m.compte === null ? null : Math.max(0, Math.ceil(m.compte)), j: m.g.map((g) => {
      const T = g.k < 0 ? '' : m.C.E[g.k].type; return [Math.floor(g.s * 100), c(g.x), c(g.y), Math.round((g.v + (T === 'tapis' ? g.porte : 0)) * 10), PHASES.indexOf(g.ph), g.k, c(T === 'tapis' ? g.v : g.a), T === 'bols' ? c(g.t0) : T === 'voile' ? c(g.air) : T === 'valse' ? Math.floor(g.tour) : T === 'bulle' ? c(g.vy) : T === 'fil' ? c(g.va) : c(g.saut), c(Math.max(0, g.tp)), g.bris, (g.abri > 0 ? 1 : 0) | (g.court ? 2 : 0) | (g.vide ? 4 : 0) | (g.pose ? 8 : 0) | (g.coup > 0 ? 16 : 0) | (g.b > 0.12 ? 32 : 0) | (g.tombe ? 64 : 0), g.i, c(g.p), g.temps === null ? 0 : Math.round(g.temps * 100)];
    }) };
  }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: null }; }
    } else if (['annonce', 'decompte', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // Un geste par épreuve : { k } secousses, { j } sauter, { c, d } taper à gauche ou à droite, { p } pencher, { r } courir, { b } souffler, { w } tourner. Voir Monde.geste.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.phase !== 'jeu' || this.pause || !this.monde) return; const m = this.monde, g = m.de(id), j = this.joueur(id); if (!g || !j) return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : une mesure plus vieille que la dernière reçue ne compte plus. Un geste compté (secousse, saut, tape, degrés) compte toujours.
    if (['p', 'b', 'r'].some((k) => v[k] !== undefined)) { if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) v = { ...v, p: undefined, b: undefined, r: undefined }; else { j.cleGeste = this.cle; j.nGeste = v.n; } }
    m.geste(g, v);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, L = {}, ici = this.joueurs.filter((j) => m.de(j.id)), notes = Object.fromEntries(ici.map((j) => [j.id, note(m.de(j.id), m.C)])), places = classer(notes), n = ici.length, fois = this.coef, V = Object.values(notes), egaux = Math.min(...V) === Math.max(...V);
    this.verres = []; this.evenements = []; this.offre = null; const tete = Math.min(...ici.map((j) => m.de(j.id).temps ?? 1e9));
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'prend le départ à la prochaine course', points: 0, place: 99, neutre: true }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, pts = egaux ? 0 : Math.round(partage(p, ex, n) * 10) / 10 * fois, k = this.comptes[j.id] || {}; j.pos = Math.round((j.pos + pts) * 10) / 10;
      const b = (j.bilan ||= { note: 0, bris: 0, portes: 0, parfaits: 0, gagnees: 0 }); b.note += notes[j.id]; b.bris += g.bris; b.portes += k.porte || 0; b.parfaits += (k.parfait || 0) + (k.centre || 0); b.gagnees += p === 1 && !egaux;
      const pc = Math.floor(g.s / m.C.fin * 100); L[j.id] = { ok: p === 1 && !egaux, place: p, dernier: p > 1 && p + ex - 1 === n, points: pts, bris: g.bris, temps: g.temps, score: g.temps === null ? `${pc} %` : chrono(g.temps), texte: `${g.temps === null ? `${pc} % du parcours` : p === 1 ? chrono(g.temps) : `${chrono(g.temps)}, à ${chrono(g.temps - tete)}`}, ${g.bris ? s1(g.bris, 'casse') : 'intact'}` };
      if (!j.bot) { const d = this.dossier(j); d.courses++; d.gagnees += +(p === 1 && !egaux); if (g.temps !== null && this.reglages.tours === 3) { const r = (d.temps ||= {}); r[this.lieu] = Math.min(r[this.lieu] || 1e9, Math.round(g.temps * 10) / 10); } apprendre(j.profil, 'adresse', 1 - (p - 1) / Math.max(1, n - 1)); if (this.epreuves().some((e) => e[0] === 'fil')) apprendre(j.profil, 'audace', Math.min(1, g.couru / 5)); if (p === 1 && !egaux) j.serie = 0; }
    }
    // Une seule pénalité par course : le dernier du classement, s'il est seul à cette place.
    const der = ici.filter((j) => places[j.id] === n); if (der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], 'la dernière tasse du service');
    const rois = ici.filter((j) => places[j.id] === 1), r = !egaux && rois.length === 1 ? rois[0] : null;
    if (r && !r.bot && r.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: r.id };
    const br = [...ici].sort((a, b) => m.de(b.id).bris - m.de(a.id).bris)[0], net = ici.filter((j) => !m.de(j.id).bris), T = ici.map((j) => m.de(j.id).temps).filter((x) => x !== null).sort((a, b) => a - b);
    this.resultat = { lieu: this.lieu, fois, titre: egaux ? 'Tout le service à égalité' : r ? `${r.nom} gagne la course` : `${rois.map((j) => j.nom).join(' et ')} à égalité`,
      sousTitre: T.length > 1 && T[1] - T[0] < 1 ? `Une seconde de moins, et c’était l’inverse.` : m.de(br.id).bris >= 3 ? `${br.nom} s’est cassé ${m.de(br.id).bris} fois. Il y a maintenant plus d’or que de porcelaine.` : net.length === 1 ? `${net[0].nom} finit sans une fêlure.` : 'Chaque fêlure d’or raconte une chute.', lignes: L };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 18, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const b = j.bilan || {}; if (b.bris >= 8) return `s’est cassé ${b.bris} fois, et vaut son poids d’or`; if (!b.bris) return 'a traversé tout le service sans une fêlure';
    if (b.portes >= 9) return `a glissé dans ${b.portes} portes d’or`; if (b.parfaits >= 10) return `a frappé ${b.parfaits} fois pile au bon moment`; return `finit avec ${s1(b.bris, 'cicatrice')} d’or`;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // À égalité de points, les temps cumulés de toutes les courses départagent.
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, Math.round(j.pos * 10) * 1e8 + (j.bilan ? j.bilan.note : 0)])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'entrent' : 'entre'} dans la vitrine`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'decompte', 'jeu', 'arret', 'bilan'].includes(this.phase);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.porcelaine.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, porcelaine: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, total: this.ordre && this.phase !== 'attente' ? this.ordre.length : r.tours, parole: this.parole, humeur: this.phase === 'annonce' ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? 'defi' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      micro: !!scene && m.epreuves.some((e) => e[0] === 'voile' || e[0] === 'bulle'), // tant qu'il sert, le téléphone garde son micro ouvert (Essai.suivre)
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: scene ? { lieu: this.lieu, cle: P.LIEUX[this.lieu].cle, nom: P.LIEUX[this.lieu].nom, regle: this.regleLieu(), fois: this.coef, graine: m.graine, epreuves: m.epreuves, figurines: m.g.map((g) => g.id), record: moi && this.reglages.tours === 3 ? ((moi.profil.porcelaine || {}).temps || {})[this.lieu] || null : null, trame: this.trame() } : null, dernier: this.lieu ?? 0,
    };
  }
  lecture() {
    const l = P.LIEUX[this.lieu];
    if (this.phase === 'annonce') return this.manche === 1 ? JEUX.porcelaine.regle : `${l.nom}. ${this.regleLieu()}${this.coef > 1 ? ' Cette course compte double.' : ''}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.porcelaine = { section: 'action',
  nom: 'Porcelaine', icone: '🫖', accroche: 'La nuit, le service à thé s’éveille. Des figurines de porcelaine font la course entre les tasses : on secoue, on penche, on souffle, on chante, on tourne. On se casse, on se recolle à l’or, on repart.', duree: 'De 2 à 8, 7 à 9 min', min: 2, max: 8, musique: 'porcelaine', familles: [], epreuve: { tours: 1 }, classe: Porcelaine.prototype,
  regle: 'Chacun sa piste, et le premier au gong gagne. Secoue ton téléphone pour avancer, arrête-toi pour laisser passer les boules, tape pour sauter. Ensuite, chaque épreuve a son geste : pencher, souffler, chanter, tourner sur soi-même. Il est annoncé juste avant. Si tu te casses, on te recolle à l’or, et tu repars.',
};
