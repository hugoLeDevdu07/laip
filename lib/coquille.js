// La Coquille d'Or : des bernard-l'ermite grimpent un volcan pour sa coquille d'or, puis la redescendent jusqu'au bateau pendant l'éruption.
// Ici : le déroulé d'une partie, les délais, les choix et ce que voient les écrans. Le plateau est dans coquille-plateau.js, les mini-jeux dans coquille-jeux.js.
import { classer, JEUX, Salon } from './salon.js';
import { decider } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { Plateau } from './coquille-plateau.js';
import { creer } from './coquille-jeux.js';
const I = globalThis.CoquilleIle, J = globalThis.CoquilleJeux;

const TEMPO = +process.env.PARTY_TEMPO || 1, NIVEAUX = { doux: 0.2, normal: 0.5, feroce: 0.85 }, MAX = 8;
// Le temps d'une étape, en secondes. On passe à la suite dès que tout le monde a fini.
const TEMPS = { annonce: 40, regle: 22, rappel: 8, duel: 9, decompte: 3.6, arret: 1.9, notes: 9, lancer: 12, roule: 2.1, choix: 24, choixVite: 16 };
// Ce que dure chaque scène du film d'un tour, en secondes. pas : par case ; le reste d'un bloc.
const SCENES = { pas: 0.3, noix: 1.3, masque: 1, recul: 1, grappin: 0.8, duel: 1.3, tresor: 2.4, embarque: 2.6, coffre: 1.2, plein: 0.8, geyser: 1.3, rouge: 1.4, vol: 2, repousse: 1.5, bombe: 1.1, lave: 2.2, brule: 1.4, lache: 1.3, roule: 1.1 }, SOMMET = 8.5;
const TEINTES = ['#ff5a4d', '#2fb8e8', '#ffc233', '#a878ff', '#46c96b', '#ff78b8', '#f6f0e0', '#4f6df0', '#b6dd3a', '#d98a4a', '#2fa89a', '#d0405f'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
const s1 = (n, mot) => `${n} ${mot}${n >= 2 ? 's' : ''}`;

export class Coquille extends Salon {
  get reglages() { return (this.coquille ||= { niveau: 'normal', allure: 'normale' }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if (['normale', 'rapide'].includes(o.allure)) r.allure = o.allure; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= MAX) throw new Error('La Coquille d’Or se joue à 8 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); } // arrivé en route, on prend le départ au tour suivant
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { super.sortir(id); this.verifier(); }
  presence(id, oui) { super.presence(id, oui); if (!oui) this.verifier(); }
  dossier(j) { return (j.profil.coquille ||= { parties: 0, gagnees: 0, vols: 0 }); }
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }
  // L'ordinateur joue pour les joueurs IA, et pour un humain parti ou déconnecté.
  auto(id) { const j = this.joueur(id); return !j || j.bot || !j.connecte; }
  niveau(id) { const j = this.joueur(id), f = NIVEAUX[this.reglages.niveau]; return j && j.bot ? Math.max(0.05, Math.min(1, f + (j.profil.traits.adresse.v - 0.5) * 0.25)) : 0.4; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.tour); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    this.debut = Date.now(); this.manche = 0; this.numeroJeu = 0; this.sacJeux = []; this.vus = {}; this.film = null; this.moteur = null; this.resultat = null; this.duel = null; this.verres = []; this.evenements = [];
    this.P = new Plateau({ joueurs: this.joueurs, rapide: this.reglages.allure === 'rapide' }); for (const j of this.joueurs) { j.pos = 0; j.bilan = { premiers: 0, duels: 0, tours: 0 }; }
    this.pf.evenement(this, { type: 'trame', raz: true }); this.parole = 'Une coquille d’or dort au sommet du volcan.'; this.allerA('annonce', TEMPS.annonce, this.tour);
  }
  // Les arrivés prennent place à côté du dernier, les partis s'effacent ; s'ils portaient la coquille, elle reste là.
  recenser() {
    const P = this.P; for (const g of [...P.p]) if (!this.joueur(g.id)) { if (P.porteur === g.id) { P.porteur = null; P.tresor = Math.max(1, g.i); } P.p.splice(P.p.indexOf(g), 1); }
    for (const j of this.joueurs) if (!P.de(j.id)) { const g = P.neuf(j.id); g.i = P.p.length ? P.p.map((x) => x.i).sort((a, b) => P.L[a].d - P.L[b].d)[0] : 0; g.perles = Math.min(...P.p.map((x) => x.perles), 1e9) % 1e9; P.p.push(g); j.pos = g.perles; j.bilan = { premiers: 0, duels: 0, tours: 0 }; }
  }
  tour() {
    clearInterval(this.boucle); this.moteur = null; this.duel = null; this.resultat = null; this.film = null; if (this.joueurs.length < 2 || this.P.gagnant) return this.finir();
    this.recenser(); this.manche++; if (!this.sacJeux.length) { const l = I.melanger(J.ORDRE, Math.random); if (l[0] === this.dernierJeu) l.push(l.shift()); this.sacJeux = l; }
    this.preparer(this.sacJeux.shift(), this.P.p.map((g) => g.id));
  }
  // Un mini-jeu, ou le duel : la règle d'abord, plus longue la première fois.
  preparer(type, ids) {
    clearInterval(this.boucle); this.numeroJeu++; this.dernierJeu = type; this.type = type; this.graine = 1 + Math.floor(Math.random() * 1e9); this.moteur = creer(type, { graine: this.graine, joueurs: ids.map((id) => ({ id, niveau: this.niveau(id), ia: () => this.auto(id) })) });
    const neuf = !this.vus[type]; this.vus[type] = true; this.neuf = neuf; this.pf.evenement(this, { type: 'trame', raz: true }); this.allerA('consigne', type === 'corde' ? (neuf ? TEMPS.duel + 5 : TEMPS.duel - 3) : neuf ? TEMPS.regle : TEMPS.rappel, this.compterAvant);
  }
  compterAvant() { this.allerA('decompte', TEMPS.decompte, this.jouer); }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.moteur; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    m.pas(dt); const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', TEMPS.arret, this.duel ? this.finDuel : this.compter); }
  }
  trame(ev = []) { const m = this.moteur; return { type: 'trame', m: this.numeroJeu, t: Math.round(m.t * 1000), ev, ...m.trame() }; }

  // ---------- les places, les perles et les dés ----------
  compter() {
    const m = this.moteur, P = this.P, ici = m.g.filter((g) => P.de(g.id) && this.joueur(g.id)), notes = Object.fromEntries(ici.map((g) => [g.id, m.note(g)])), places = classer(notes), n = ici.length, L = {};
    P.distribuer(places); for (const g of ici) {
      const j = this.joueur(g.id), p = places[g.id], ex = ici.filter((x) => places[x.id] === p).length, pts = Math.round(partage(p, ex, n) * 10) / 10, q = P.de(g.id); q.perles = Math.round((q.perles + pts) * 10) / 10; j.pos = q.perles; if (p === 1 && ex < n) j.bilan.premiers++;
      L[g.id] = { place: p, points: pts, texte: m.texte(g), sorte: q.sorte }; if (!j.bot) apprendre(j.profil, 'adresse', 1 - (p - 1) / Math.max(1, n - 1));
    }
    const rois = ici.filter((g) => places[g.id] === 1).map((g) => this.nom(g.id)); this.places = places;
    this.resultat = { type: this.type, titre: rois.length === n && n > 1 ? 'Tout le monde à égalité' : rois.length > 1 ? `${rois.slice(0, -1).join(', ')} et ${rois.at(-1)} à égalité` : `${rois[0]} l’emporte`, lignes: L }; this.allerA('notes', TEMPS.notes, this.lancers);
  }
  lancers() {
    this.moteur = null; this.jets = {}; this.allerA('lancer', TEMPS.lancer, this.toutLancer);
    this.P.p.forEach((g, i) => { if (this.auto(g.id)) this.selon(400 + i * 170 + Math.random() * 900, 'lancer', () => this.jeter(g.id, 0.3 + Math.random() * 0.7)); });
  }
  // Un robot agit après un court délai, si l'étape n'a pas changé entre-temps. L'attente s'arrête avec la pause.
  selon(ms, phase, f) { const c = this.cle; this.plusTard(ms * TEMPO, () => { if (this.cle === c && this.phase === phase) this.proteger(f); }); }
  jeter(id, force = 0.6) { const g = this.P.de(id); if (!g || g.lance || this.phase !== 'lancer') return; this.P.lancer(g); this.jets[id] = { f: Math.round(force * 100) / 100, g: 1 + Math.floor(Math.random() * 1e6) }; this.verifier(); this.change(); }
  toutLancer() { for (const g of this.P.p) if (!g.lance) { this.P.lancer(g); this.jets[g.id] = { f: 0.5, g: 1 + Math.floor(Math.random() * 1e6) }; } this.roule = true; this.minuter(TEMPS.roule, this.choisir); this.change(); }
  choisir() {
    this.roule = false; for (const g of this.P.p) g.choix = null; this.allerA('choix', this.manche <= 2 || this.P.eruption && !this.vus.descente ? TEMPS.choix : TEMPS.choixVite, this.marcher); if (this.P.eruption) this.vus.descente = true;
    this.P.p.forEach((g, i) => { if (this.auto(g.id)) this.selon(900 + i * 200 + Math.random() * 1600, 'choix', () => { this.P.decider(g, this.niveau(g.id)); this.verifier(); this.change(); }); });
  }
  // Tout le monde a fini ? On n'attend jamais un joueur parti ou déconnecté.
  verifier() {
    if (this.pause || !this.P || this.roule) return; const P = this.P.p.filter((g) => this.joueur(g.id));
    if (this.phase === 'lancer' && P.every((g) => g.lance || this.absent(g.id))) this.proteger(this.toutLancer); if (this.phase === 'choix' && !this.enRoute && P.every((g) => g.choix || this.absent(g.id))) { this.enRoute = true; this.minuter(0.7, this.marcher); }
  }
  absent(id) { const j = this.joueur(id); return !j || (!j.bot && !j.connecte); }

  // ---------- la marche ----------
  // Tous les pas du tour se calculent d'un coup, puis se regardent comme un film. Un duel le coupe : on le joue pour de vrai, puis le film reprend.
  marcher() {
    this.enRoute = false; this.roule = false; const P = this.P; for (const g of P.p) if (!g.choix) { if (this.absent(g.id)) P.decider(g, 0.4); else P.defaut(g); }
    for (const g of P.p) this.parier(g); this.file = [...P.p].sort((a, b) => (this.places[a.id] ?? 99) - (this.places[b.id] ?? 99)).map((g) => g.id); this.filmer([]);
  }
  parier(g) {
    const j = this.joueur(g.id), c = g.choix, eruption = this.P.eruption ? 'éruption' : 'montée'; if (!j || j.bot || !c || this.absent(g.id)) return;
    if (g.des.length > 1) decider(this, j, 'tirage', ['tous', 'un seul'], c.des === 't' ? 'tous' : 'un seul', { moment: eruption }); if (c.voies) { decider(this, j, 'voie', ['sentier', 'raccourci'], c.voies[0] === '1' ? 'raccourci' : 'sentier', { moment: eruption }); apprendre(j.profil, 'audace', c.voies[0] === '1' ? 0.8 : 0.3); }
  }
  // Ce que montrent les écrans avant la première scène du film.
  photo() { const P = this.P; return { p: P.p.map((g) => ({ id: g.id, i: g.i, sac: [...g.sac], masque: g.masque })), porteur: P.porteur, tresor: P.tresor, lave: P.lave, bombes: [...P.bombes] }; }
  filmer(debut, avant = this.photo()) {
    const P = this.P, listes = debut.length ? [debut] : []; let duel = false; while (this.file.length && !P.gagnant && !duel) { const g = P.de(this.file.shift()); if (!g) continue; const F = P.bouger(g); listes.push(F); duel = F.at(-1).q === 'duel'; } const apres = duel || P.gagnant ? [] : P.finTour();
    const ev = []; let fin = 0.5, dernier = 0, seul = true; for (const F of listes) {
      const calme = !F.some((e) => ['noix', 'tresor', 'duel', 'vol', 'repousse', 'embarque'].includes(e.q)); let a = calme && !seul ? Math.max(dernier + (P.eruption ? 1.5 : 0.75), fin - 3.2) : fin; dernier = a; seul = !calme; for (const e of F) { const d = this.duree(e); ev.push({ ...e, a, d }); a += d; } fin = Math.max(fin, a + 0.15); // tout le monde marche presque en même temps ; une noix, un duel ou la coquille ont l'écran pour eux seuls
    }
    let a = fin + 0.2; for (const e of apres) { const d = this.duree(e); ev.push({ ...e, a, d }); a += e.q === 'bombe' ? 0.35 : d; if (e.q !== 'bombe') fin = Math.max(fin, a); else fin = Math.max(fin, a + d); if (e.q === 'lave') a = Math.max(a, fin); }
    for (const e of ev) { e.a = Math.round(e.a * 100) / 100; e.d = Math.round(e.d * 100) / 100; } this.film = { avant, ev, duree: fin + 0.7, duel }; this.allerA('marche', this.film.duree, duel ? this.annoncerDuel : this.tour);
  }
  duree(e) { return e.q === 'pas' ? 0.25 + SCENES.pas * (e.c.length - 1) : e.q === 'tresor' && e.premier ? SOMMET : ['geyser', 'rouge', 'recul', 'repousse', 'brule'].includes(e.q) ? Math.max(SCENES[e.q], 0.6 + 0.16 * (e.c || []).length) : SCENES[e.q]; }
  annoncerDuel() {
    const a = this.P.assaut, d = a && this.P.porteur; if (!a || !d) return this.tour(); this.avantDuel = this.photo(); this.duel = { id: a.id, contre: d }; if (!this.joueur(a.id) || !this.joueur(d)) return this.regler2(this.joueur(a.id) ? a.id : d); this.preparer('corde', [a.id, d]);
  }
  finDuel() { this.regler2(this.moteur.gagnant); }
  regler2(gagnant) { const j = this.joueur(gagnant); if (j) j.bilan.duels++; const F = this.P.duel(gagnant); this.moteur = null; this.duel = null; this.filmer(F, this.avantDuel); }

  // ---------- la pause et ce que font les joueurs ----------
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: null }; } }
    else if (['annonce', 'consigne', 'decompte', 'notes', 'lancer', 'choix', 'marche'].includes(this.phase)) { if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(this.phase === 'marche' ? 50 : 1000, this.finA - Date.now()), suite: this.suite }; } }
    this.change(); if (!this.pause) this.verifier();
  }
  pret(id) {
    if (!['annonce', 'consigne', 'notes'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // Pendant un mini-jeu : son geste. Au lancer : { f: force }. Au choix : { sens, voies, des, objet, cible }.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.pause || !this.joueur(id)) return;
    if (this.phase === 'jeu' && this.moteur) {
      const m = this.moteur, g = m.de(id), j = this.joueur(id); if (!g) return;
      // Deux requêtes peuvent se doubler sur le Wi-Fi : une position plus vieille que la dernière reçue ne compte plus. Un bouton compte toujours.
      if (Number.isInteger(v.n)) { if (j.cleGeste === this.cle && v.n <= j.nGeste) { if (v.a !== 1 && v.c === undefined) return; v = { a: v.a, c: v.c, ...(m.type === 'fronde' ? { az: v.az, f: v.f } : {}) }; } else { j.cleGeste = this.cle; j.nGeste = v.n; } } m.geste(g, v); return;
    }
    if (this.phase === 'lancer') return this.jeter(id, typeof v.f === 'number' && v.f >= 0 && v.f <= 1 ? v.f : 0.6);
    if (this.phase === 'choix' && !this.enRoute) { const g = this.P.de(id); if (g && this.P.choisir(g, v)) { this.verifier(); this.change(); } }
  }
  momentsReaction() { return ['notes', 'fin']; }

  // ---------- la fin ----------
  lecon(j) {
    const g = this.P.de(j.id), b = j.bilan || {}; if (!g) return 'a débarqué en route'; if (this.P.gagnant === j.id) return g.vols ? `gagne après ${s1(g.vols, 'vol')} de coquille` : 'gagne sans jamais voler personne';
    if (g.perdus >= 2) return `a perdu la coquille ${g.perdus} fois`; if (g.perdus) return 'a perdu la coquille d’or'; if (g.chutes >= 6) return `a dévalé la pente ${g.chutes} fois`; if (b.premiers >= 3) return `a gagné ${s1(b.premiers, 'mini-jeu').replace('jeus', 'jeux')}`; return g.court ? `a pris ${s1(g.court, 'raccourci')}` : 'a tout fait par le grand sentier';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.moteur = null; this.pause = null; this.oublierReprise(); this.film = null; const P = this.P, or = P.gagnant && this.joueur(P.gagnant) ? P.gagnant : null;
    // Celui qui embarque la coquille gagne. Les autres se classent aux perles des mini-jeux.
    const perles = (j) => (P.de(j.id) || { perles: 0 }).perles, places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, (j.id === or ? 1e6 : 0) + perles(j)])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot) { const d = this.dossier(j), g = P.de(j.id); d.parties++; d.gagnees += +(j.id === or); d.vols += g ? g.vols : 0; j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: perles(j), place, or: j.id === or, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    this.parole = or ? `${this.nom(or)} embarque la coquille d’or` : 'La coquille reste sur l’île'; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.moteur = null; this.P = null; this.film = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), P = this.phase !== 'attente' ? this.P : null, m = this.moteur, r = this.reglages, g = P && P.de(id), scene = m && ['consigne', 'decompte', 'jeu', 'arret'].includes(this.phase), reste = this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.coquille.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, coquille: r, reste, pause: !!this.pause,
      manche: this.manche, total: 0, parole: this.parole, humeur: ['consigne', 'decompte', 'jeu', 'arret'].includes(this.phase) ? 'defi' : P && this.phase !== 'fin' ? P.eruption ? 'bete' : 'plateau' : null, lecture: this.lecture(), verres: [], offre: null, plafond: this.plafond(), regles: [], evenements: [],
      joueurs: this.joueurs.map((j) => { const q = P && P.de(j.id); return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: 0, trinque: false, fois: 1, pret: !!(this.prets && this.prets.has(j.id)), choisi: !!(q && q.choix), sac: q ? q.sac : [], masque: !!(q && q.masque), sorte: q ? q.sorte : null, des: q && q.lance ? q.des : null, jet: q && q.lance && this.jets ? this.jets[j.id] || null : null }; }),
      moi: moi ? { id } : null, resultat: this.phase === 'notes' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null, duel: this.duel,
      ile: P ? { graine: P.graine, eruption: P.eruption, ...this.photo(), places: this.places || null } : null, film: this.phase === 'marche' ? { ...this.film, ecoule: Math.max(0, this.film.duree * 1000 - (reste || 0) / TEMPO) } : null,
      choix: this.phase === 'choix' && g ? { fait: g.choix ? { des: g.choix.des, sens: g.choix.sens, voies: g.choix.voies, objet: g.choix.objet } : null, base: this.voir(g, 0), grappin: g.sac.includes('grappin') ? this.voir(g, I.REGLES.grappin) : null, cibles: g.sac.includes('noix') ? P.portee(g).map((x) => x.id) : [] } : null,
      monde: scene ? { type: this.type, graine: this.graine, cle: this.numeroJeu, neuf: !!this.neuf, joueurs: m.g.map((x) => x.id), trame: this.trame() } : null,
    };
  }
  // Où mène chaque choix possible : le chemin, puis la case où l'on finit vraiment.
  voir(g, plus) { return this.P.options(g, plus).map((o) => ({ sens: o.sens, voies: o.voies, des: o.des, c: o.c, fin: this.P.finit(g, o.c, o.sens) })); }
  lecture() {
    if (this.phase === 'annonce') return JEUX.coquille.regle; if (this.phase === 'consigne') { const G = J.JEUX[this.type]; return this.duel ? `Duel ! ${this.nom(this.duel.id)} contre ${this.nom(this.duel.contre)}. ${this.neuf ? G.regle : ''}` : `${G.nom}. ${this.neuf ? G.regle : G.court + '.'}`; }
    if (this.phase === 'notes') return this.resultat.titre + '.'; if (this.phase === 'fin') return this.parole + '.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.coquille = { section: 'plateau',
  nom: 'La Coquille d’Or', icone: '🌋', accroche: 'Un volcan, une coquille d’or au sommet, un bateau sur la plage. On grimpe à coups de dés et de mini-jeux, puis le volcan se réveille : il faut redescendre avec le trésor, et tout le monde le veut.', duree: 'De 2 à 8, 20 à 30 min', min: 2, max: MAX, musique: 'tropical', familles: [], classe: Coquille.prototype,
  regle: 'Celui qui met la coquille d’or dans le bateau gagne. À chaque tour, un mini-jeu : mieux tu finis, meilleurs sont tes dés. Tu lances, tu choisis quels dés utiliser, et tu grimpes. Le premier au sommet prend la coquille, et réveille le volcan. Il doit la redescendre jusqu’au bateau. Rattrape-le pour un duel : si tu gagnes, elle est à toi.',
};
