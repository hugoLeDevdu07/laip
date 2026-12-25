// Évasion : s'échapper d'une distillerie dont l'équipe de nuit ne dort plus. Vue de dessus, déplacement libre, en temps réel.
// Ici : les camps, les manches, les points. Le lieu est dans zombies-lieu.js, la manche dans zombies-monde.js, les murs dans public/zombies-corps.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderTendance } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { Monde, OBJETS, PERSOS, REGLES } from './zombies-monde.js';
import { adapter, combien, manche, MODES, placesDe } from './zombies-modes.js';
import { EFFETS, folle, NIVEAUX as LIEUX, niveauDe, SALLES_DE } from './zombies-niveaux.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 120, normal: 180, long: 240 };
const HABILE = 0.5; // les joueurs IA jouent un peu mieux que les humains (0,6), pas parfaitement (0) : sinon ils gagnaient presque toujours
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const RECITS = ['La cuvée 13 a fermenté trop longtemps. L’équipe de nuit y a goûté.', 'Ils ont changé les meubles de place. Ils font ça, la nuit.', 'Quelqu’un a remis les fusibles dans les coffres. Quelqu’un de mort.', 'La vapeur monte. Elle cache tout le monde, eux compris.', 'Le jour approche, et ils ont encore soif.'];

export class Evasion extends Salon {
  // ---------- camps ----------
  // Le mode dit combien de zombies poursuivent. Chaque humain zombie remplace un zombie IA, et il reste toujours au moins 2 fuyards.
  placesZombies() { return placesDe(this.reglages.chasse, this.joueurs.length); }
  zombies() { return this.joueurs.filter((j) => j.camp === 'zombie'); }
  get reglages() { return (this.fuite ||= { mode: 'choix', tires: 1, chasse: 'equilibre', contagion: true, tours: 3, parcours: 'nuit', lieu: 'distillerie' }); }
  camper(id, camp, par) {
    if (this.phase !== 'attente') throw new Error('Les camps se choisissent avant le départ.');
    if (this.reglages.mode === 'hasard') throw new Error('Les camps seront tirés au sort.');
    if (par !== id && par !== this.hote) throw new Error('Seul l’hôte peut changer le camp des autres.');
    const j = this.joueur(id); if (!j || !['fuyard', 'zombie'].includes(camp) || (j.camp || 'fuyard') === camp) return;
    if (camp === 'zombie' && this.zombies().length >= this.placesZombies()) throw new Error(this.joueurs.length < 3 ? 'Il faut être au moins 3 pour avoir un zombie.' : `Dans ce mode, il y a ${s1(this.placesZombies(), 'place')} de zombie à ${this.joueurs.length} joueurs.`);
    j.camp = camp; this.change();
  }
  regler(o) {
    const r = this.reglages;
    if (this.phase === 'attente') {
      if (['choix', 'hasard'].includes(o.mode)) r.mode = o.mode;
      if ([1, 2, 3, 4].includes(o.tires)) r.tires = o.tires;
      if (typeof o.chasse === 'string' && Object.hasOwn(MODES, o.chasse)) { r.chasse = o.chasse; this.degager(); }
      if ([1, 3, 5, 6].includes(o.tours)) r.tours = o.tours;
      if (['nuit', 'surprise', 'folle', 'fixe'].includes(o.parcours)) r.parcours = o.parcours;
      if (LIEUX.some((n) => n.cle === o.lieu)) r.lieu = o.lieu;
      if (typeof o.contagion === 'boolean') r.contagion = o.contagion;
    }
    super.regler(o);
  }
  entrer(c) { if (!this.joueur(c.id) && this.joueurs.length >= JEUX.zombies.max) throw new Error('Évasion se joue à 8 au maximum.'); super.entrer(c); }
  ajouterBot(f) { if (this.joueurs.length >= JEUX.zombies.max) throw new Error('Évasion se joue à 8 au maximum.'); super.ajouterBot(f); }
  degager() { while (this.zombies().length > this.placesZombies()) this.zombies().pop().camp = 'fuyard'; }
  sortir(id) { if (this.monde) this.monde.partir(id); super.sortir(id); if (this.phase === 'attente') this.degager(); }
  // Téléphone coupé : l'ordinateur prend le relais, et le joueur récupère son personnage en revenant.
  presence(id, oui) { super.presence(id, oui); if (this.monde) this.monde.piloter(id, 0, 0); }
  // Au hasard, mais juste : ceux qui ont le moins été zombies passent d'abord, le sort départage.
  tirerCamps() {
    const n = Math.min(this.reglages.tires, this.placesZombies());
    const l = this.joueurs.map((j) => [j, (j.chasses || 0) + Math.random() * 0.9]).sort((a, b) => a[1] - b[1]); l.forEach(([j], i) => { j.camp = i < n ? 'zombie' : 'fuyard'; });
  }

  // Le lieu de la manche. « nuit » : dans l'ordre, et la partie suivante reprend où l'on s'était arrêté. « surprise » : au sort,
  // sans revoir un lieu avant d'avoir vu les autres. « folle » : deux nouveautés ensemble. « fixe » : toujours le même.
  choisirLieu() {
    const r = this.reglages; if (r.parcours === 'fixe') return niveauDe(r.lieu); if (r.parcours === 'folle') return folle(this.lieu && this.lieu.cle);
    if (r.parcours === 'nuit') { this.etape = ((this.etape ?? -1) + 1) % LIEUX.length; return LIEUX[this.etape]; }
    if (!this.sac || !this.sac.length) this.sac = LIEUX.filter((n) => !this.lieu || n.cle !== this.lieu.cle).map((n) => n.cle); return niveauDe(this.sac.splice(Math.floor(Math.random() * this.sac.length), 1)[0]);
  }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.reglages.mode === 'choix') this.degager();
    this.debut = Date.now(); this.manche = 0; this.nbCases = 0;
    for (const j of this.joueurs) Object.assign(j, { pos: 0, chasses: 0, total: { evades: 0, prises: 0, chutes: 0, fusibles: 0, releves: 0 } });
    this.prochaine();
  }
  // La première manche part de ce que chacun a réussi les autres soirs. Ensuite, c'est le groupe qui compte (adapter, dans zombies-modes.js).
  ajuste() {
    if (!this.suivi) { const v = this.humains().map((j) => (j.profil.zombies && j.profil.zombies.forme) || 0); this.suivi = { elan: v.length ? Math.max(-1.8, Math.min(1.1, v.reduce((a, b) => a + b, 0) / v.length * 3)) : 0, retrait: 0 }; }
    return this.suivi;
  }
  // Des joueurs qui courent partout rendent les zombies meilleurs de l'oreille et moins bons des yeux, et l'inverse pour les discrets.
  oreille() {
    const v = this.humains().filter((j) => j.camp !== 'zombie' && j.profil.zombies && j.profil.zombies.pas > 20).map((j) => j.profil.zombies.course);
    return v.length ? Math.max(-0.25, Math.min(0.25, (v.reduce((a, b) => a + b, 0) / v.length - 0.45) * 0.8)) : 0;
  }
  prochaine() {
    if (this.joueurs.length < 2 || this.manche >= this.reglages.tours) return this.finir();
    this.manche++; this.evenements = []; this.verres = []; this.resultat = null;
    if (this.reglages.mode === 'hasard') this.tirerCamps(); else this.degager();
    for (const j of this.joueurs) { j.camp ||= 'fuyard'; if (j.camp === 'zombie') j.chasses = (j.chasses || 0) + 1; }
    const z = this.zombies().length, { elan, retrait } = this.ajuste(), cle = this.reglages.chasse;
    const lieu = (this.lieu = this.choisirLieu());
    const reglage = manche(cle, this.joueurs.length - z, z, lieu.effets, elan, retrait); this.variante = { cle, nom: MODES[cle].nom, icone: MODES[cle].icone, texte: this.annonce(reglage, z) };
    this.monde = new Monde({ ...reglage, contagion: this.reglages.contagion, oreille: this.oreille(),
      joueurs: this.joueurs.map((j) => ({ id: j.id, role: j.camp === 'zombie' ? 'chasseur' : 'fuyard', gauche: HABILE, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true });
    this.recit = lieu.effets.length ? [lieu.texte, lieu.texte2].filter(Boolean).join(' ') : this.manche === 1 ? RECITS[0] : RECITS[1 + Math.floor(Math.random() * (RECITS.length - 1))]; this.parole = this.recit;
    this.allerA('annonce', this.manche === 1 ? 14 : lieu.effets.length > 1 ? 14 : 11, this.jouer);
  }
  annonce(o, z) {
    const n = combien(o, z), N = ['', 'Un zombie', 'Deux zombies', 'Trois zombies', 'Quatre zombies'][n];
    if (o.fleau) return 'Un seul poursuivant, presque aussi rapide que vous. Il bondit sans cesse.';
    if (o.renforts) return `${['', 'Un seul zombie', 'Deux zombies'][o.chasseursIA + z]} au début, puis un de plus toutes les ${o.renforts.chaque} secondes, jusqu’à ${['', '', 'deux', 'trois', 'quatre'][n]}.`;
    return `${N} dans la place.${o.antidotes ? ' Chaque fuyard part avec un antidote.' : ''}`;
  }
  jouer() { this.allerA('jeu', DUREES[this.options.duree], () => { this.monde.conclure(true); this.battre(0); }); this.lancerBoucle(); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    // Un joueur dont on n'a plus de nouvelles depuis plus d'une seconde s'arrête au lieu de filer tout droit.
    for (const e of m.entites) if (e.humain && !e.ia() && (e.jx || e.jy) && m.t - e.nA > 1.2) e.jx = e.jy = 0;
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev.map((v) => v.map((x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x))); m.ev = [];
    this.envoyer(ev);
    if (m.fini) { clearInterval(this.boucle); clearTimeout(this.minuteur); const cle = this.cle; this.minuteur = setTimeout(() => { if (this.cle === cle) this.proteger(this.compter); }, 1800 * TEMPO); this.phase = 'arret'; this.finA = null; return this.change(); }
    if (ev.some(([t]) => ['mordu', 'releve', 'sauve', 'change', 'perdu', 'ouverte'].includes(t))) this.change();
  }
  // Un fuyard dans la vapeur est invisible. S'il y a des zombies humains, on ne montre donc sa place ni à eux ni à la télé.
  espion(joueur) {
    const m = this.monde; if (!m.entites.some((e) => e.humain && e.role === 'chasseur' && !e.ia())) return false;
    const e = joueur && m.trouver(joueur); return !e || e.role === 'chasseur';
  }
  // Dans le noir, un zombie humain ne voit que ceux qui courent et ceux qu'il frôle. La télé, elle, montre tout.
  devine(z, e) { return this.monde.noir(e) && !e.court && Math.hypot(z.x - e.x, z.y - e.y) > EFFETS.panne.devine; }
  // Les vingt images par seconde. Chaque écran reçoit en plus ce qu'il faut pour bouger son propre joueur sans attendre.
  trame(joueur, ev = [], commun) {
    const m = this.monde, a = (x) => Math.round(x * 100), espion = this.espion(joueur), moi = joueur && m.trouver(joueur);
    commun ||= this.commun();
    return { ...commun, ev, e: espion ? commun.e.map((l, i) => (m.entites[i].role === 'fuyard' && l[3] === 0 && (commun.caches[i] || moi && this.devine(moi, m.entites[i])) ? [-1, -1, ...l.slice(2)] : l)) : commun.e, caches: undefined,
      moi: moi ? { x: Math.round(moi.x * 1000) / 1000, y: Math.round(moi.y * 1000) / 1000, n: moi.n, d: Math.round((m.t - moi.nA) * 1000 * TEMPO), v: moi.bond > 0 || moi.ia() ? null : m.vitesses(moi).map((v) => a(v) / 100), s: a(moi.souffle) } : null };
  }
  commun() {
    const m = this.monde, a = (x) => Math.round(x * 100);
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), p: m.places, o: a(m.ouverture), c: m.coffres.map((c) => (c.ouvert ? '1' : '0')).join(''), f: m.coffres.map((c, i) => [i, c]).filter(([, c]) => !c.ouvert && c.reste < REGLES.fouille - 0.05).map(([i, c]) => [i, a(1 - c.reste / REGLES.fouille)]), l: m.sol.map((s) => [a(s.x), a(s.y)]), b: m.nuages.filter((n) => n.fin < 1e8).map((n) => [a(n.x), a(n.y), a(n.r)]),
      x: m.effets.size ? { o: m.orage ? m.orage.p : undefined, k: m.tapis.length ? [m.sens, m.bascule < EFFETS.tapis.previent ? 1 : 0] : undefined, h: m.bouches.length ? m.bouches.map((b) => Math.ceil(Math.max(0, b.ferme || 0))) : undefined, l: m.sombre ? [...m.allumees] : undefined, g: m.effets.has('dame') ? a(m.jauge) : undefined } : undefined,
      caches: m.entites.map((e) => m.cache(e)),
      e: m.entites.map((e) => [a(e.x), a(e.y), Math.round(e.a * 57.3), { actif: 0, terre: 1, sauve: 2, parti: 3, perdu: 4, attendu: 5 }[e.etat],
        (e.role === 'chasseur') | (e.court ? 2 : 0) | (e.fusible ? 4 : 0) | (e.sonne > 0 ? 8 : 0) | (e.immunite > 0 ? 16 : 0) | (e.ivre > 0 ? 32 : 0) | (e.mal > 0 ? 64 : 0) | (e.bond > 0 ? 128 : 0) | (e.mode === 'alerte' ? 256 : e.mode === 'chasse' ? 512 : 0) | (e.bouge ? 1024 : 0) | (e.dort ? 2048 : 0),
        e.objet || 0, e.points, e.etat === 'terre' ? a(e.soin) : Math.ceil(e.recharge), e.etat === 'terre' ? a(e.chrono / REGLES.terre) : 0]) };
  }
  envoyer(ev) { const c = this.commun(); this.pf.trame(this, (f) => this.trame(f.vue === 'tv' ? null : f.joueur, ev, c), ev.some(([t]) => !['bruit', 'repere'].includes(t))); }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); this.lancerBoucle(); }
      else { clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    } else if (['annonce', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); }
      else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // La manette envoie { x, y, n } (le joystick, de -100 à 100, et un numéro d'ordre), { u } pour le bouton, { camp, id } avant le départ.
  action(id, v) {
    if (!v || typeof v !== 'object' || !this.joueur(id)) return;
    if (v.camp) return this.camper(v.id === undefined ? id : v.id, v.camp, id);
    if (this.phase !== 'jeu' || this.pause) return;
    const j = this.joueur(id);
    if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isInteger(v.n)) {
      if (j.nManche === this.cle && v.n <= j.nGeste) return; // deux requêtes peuvent se doubler sur le Wi-Fi
      j.nManche = this.cle; j.nGeste = v.n; this.monde.piloter(id, Math.max(-100, Math.min(100, v.x)) / 100, Math.max(-100, Math.min(100, v.y)) / 100, v.n);
    }
    if (v.u) this.monde.utiliser(id);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, F = m.entites.filter((e) => e.dit === 'fuyard'), part = F.length ? m.sauves / F.length : 0, cible = MODES[this.variante.cle].cible, lignes = {}; // les zombies ont réussi leur chasse si pas plus de fuyards que prévu ne sortent
    const vrais = F.filter((e) => { const j = this.joueur(e.id); return j && !j.bot && j.connecte; }), partie = vrais.length ? vrais.filter((e) => e.etat === 'sauve').length / vrais.length : null;
    // Avant de compter : le rang noté est celui que chacun voyait pendant la manche.
    for (const j of this.joueurs) { const e = m.trouver(j.id); if (e && e.dit === 'fuyard' && j.connecte && e.bilan.course + e.bilan.marche > 5) deciderTendance(this, j, 'allure', { court: e.bilan.course, marche: e.bilan.marche }); }
    for (const j of this.joueurs) {
      const e = m.trouver(j.id); if (!e) { lignes[j.id] = { texte: 'attendait la manche suivante', points: 0 }; continue; }
      const b = e.bilan, t = (j.total ||= { evades: 0, prises: 0, chutes: 0, fusibles: 0, releves: 0 }), fuyard = e.dit === 'fuyard', sauve = e.etat === 'sauve', change = fuyard && e.role === 'chasseur';
      t.evades += +sauve; t.prises += b.prises; t.chutes += b.chutes; t.fusibles += b.fusibles; t.releves += b.releves; j.pos += e.points;
      const faits = [b.fusibles && s1(b.fusibles, 'fusible'), b.releves && s1(b.releves, 'relevé'), b.parades && s1(b.parades, 'morsure') + ' parée' + (b.parades > 1 ? 's' : ''), b.prises && s1(b.prises, 'morsure')].filter(Boolean).join(', ');
      lignes[j.id] = { camp: fuyard ? 'fuyard' : 'zombie', ok: fuyard ? sauve : part <= cible, points: e.points, texte: (fuyard ? (sauve ? 'dehors' + (e.rang === 1 ? ' en premier' : '') : change ? 'passé chez les zombies' : 'resté dedans') : part <= cible ? 'chasse réussie' : 'les proies ont filé') + (faits ? ' · ' + faits : '') };
      if (!j.bot && fuyard) {
        const p = (j.profil.zombies ||= { manches: 0, evades: 0, course: 0.45, pas: 0 }), pas = b.course + b.marche;
        p.manches = p.manches * 0.96 + 1; p.evades = p.evades * 0.96 + sauve; p.forme = (p.forme || 0) + (sauve - cible - (p.forme || 0)) * 0.2; if (pas > 5) { p.course += (b.course / pas - p.course) * 0.35; p.pas += pas; }
        apprendre(j.profil, 'audace', Math.min(1, b.frissons / Math.max(8, m.t) * 4)); apprendre(j.profil, 'adresse', sauve ? 0.9 : Math.min(0.6, m.t / 150)); if (b.releves || m.entites.some((x) => x !== e && x.bilan.chutes)) apprendre(j.profil, 'loyaute', b.releves ? 1 : 0.4);
      }
    }
    const places = classer(Object.fromEntries(this.joueurs.filter((j) => lignes[j.id].camp).map((j) => [j.id, lignes[j.id].points])));
    for (const id in places) lignes[id].place = places[id];
    this.evenements = []; this.verres = [];
    for (const j of this.joueurs) { const l = lignes[j.id]; if (l.camp && l.ok) j.serie = 0; if (l.camp && !l.ok && !j.bot && j.connecte) this.penaliser(j, l.camp === 'zombie' ? 'les proies ont filé' : 'resté dans la distillerie'); }
    this.consigne = this.suivre(partie, F.length);
    this.resultat = { fini: m.fini, gagne: m.sauves > 0, titre: m.sauves ? (m.sauves >= F.length ? 'Évasion totale' : `${s1(m.sauves, 'évadé')} sur ${F.length}`) : m.fini === 'temps' ? 'L’aube s’est levée sans vous' : 'La distillerie vous garde', sousTitre: this.remarque(), lignes };
    this.parole = this.resultat.titre + '.'; this.sauver();
    this.allerA('bilan', this.manche >= this.reglages.tours ? 12 : 15, this.prochaine);
  }
  // Règle la manche suivante, et dit ce qui change vraiment.
  suivre(partie, f) {
    if (partie === null) return 'L’équipe de nuit garde le rythme.';
    const { cle } = this.variante, z = this.zombies().length, avant = this.ajuste(), n = combien(manche(cle, f, z, [], 0, avant.retrait), z); this.suivi = adapter(avant, partie, cle, n - z > 0); const apres = combien(manche(cle, f, z, [], 0, this.suivi.retrait), z);
    if (apres < n) return `${PERSOS[(n - z - 1) % 4].nom} est rentré se coucher : un zombie de moins la prochaine fois.`;
    if (apres > n) return `${PERSOS[(apres - z - 1) % 4].nom} reprend son poste : un zombie de plus la prochaine fois.`;
    const d = this.suivi.elan - avant.elan; return d > 0.3 ? 'L’équipe de nuit sera plus vive la prochaine fois.' : d < -0.3 ? 'L’équipe de nuit a trop bu, elle sera un peu plus lente.' : 'L’équipe de nuit garde le rythme.';
  }
  remarque() {
    const o = this.oreille(), l = this.humains().filter((j) => j.profil.zombies && j.profil.zombies.pas > 20).sort((a, b) => Math.abs(b.profil.zombies.course - 0.45) - Math.abs(a.profil.zombies.course - 0.45))[0];
    if (!/rentré|reprend/.test(this.consigne) && l && o > 0.06 && l.profil.zombies.course > 0.45) return `${l.nom} court ${Math.round(l.profil.zombies.course * 100)} % du temps. L’équipe de nuit tend l’oreille.`;
    if (!/rentré|reprend/.test(this.consigne) && l && o < -0.06 && l.profil.zombies.course < 0.45) return `${l.nom} marche à pas de loup. L’équipe de nuit ouvre les yeux.`;
    return this.consigne;
  }
  lecon(j) {
    const t = j.total || {};
    if (t.releves) return `ne laisse personne par terre : ${s1(t.releves, 'relevé')}`;
    if (t.prises) return `a mordu ${t.prises} fois`;
    if (t.evades && !t.chutes) return 'est sorti sans une égratignure';
    if (t.evades) return `s’est échappé ${t.evades} fois`;
    if (t.fusibles) return `a rallumé la lumière, ${s1(t.fusibles, 'fusible')}`;
    if (j.chasses) return 'a erré toute la nuit sans mordre personne';
    return 'dort encore à la distillerie';
  }
  finir() {
    clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null;
    const tri = [...this.joueurs].sort((a, b) => b.pos - a.pos); let place = 0;
    this.classement = tri.map((j, i) => {
      if (!i || j.pos !== tri[i - 1].pos) place = i + 1; const l = j.bot ? null : this.lecon(j);
      if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    this.resultat = null; this.verres = []; this.parole = `${this.classement.filter((c) => c.place === 1).map((c) => c.nom).join(' et ')} gagne la nuit !`;
    this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); if (this.phase === 'attente') { if (this.reglages.mode === 'hasard') for (const j of this.joueurs) j.camp = 'fuyard'; this.degager(); } }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const m = this.monde, moi = this.joueur(id), r = this.reglages, P = m && m.lieu;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.zombies.nom, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, fuite: r,
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: r.tours, parole: this.parole, recit: this.recit,
      humeur: this.phase === 'annonce' ? 'bete' : this.phase === 'jeu' ? (m.ouverture > 0 || m.entites.some((e) => e.etat === 'terre') ? 'defi' : 'plateau') : null, lecture: this.lecture(),
      places: this.placesZombies(), verres: this.verres, offre: null, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, camp: j.camp || 'fuyard', gorgees: j.gorgees, trinque: this.trinque(j), pret: !!(this.prets && this.prets.has(j.id)) })),
      modes: Object.entries(MODES).map(([cle, { nom, icone, texte }]) => ({ cle, nom, icone, texte })),
      lieux: LIEUX.map(({ cle, nom, icone }) => ({ cle, nom, icone })), suite: (((this.etape ?? -1) + 1) % LIEUX.length), moi: moi ? { id, camp: moi.camp || 'fuyard' } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: m && ['annonce', 'jeu', 'arret'].includes(this.phase) ? { L: P.L, H: P.H, fusibles: m.fusibles, objets: OBJETS, contagion: r.contagion, variante: this.variante,
        niveau: { ...this.lieu, rang: LIEUX.findIndex((n) => n.cle === this.lieu.cle) + 1, sur: LIEUX.length }, persos: PERSOS.map(({ nom, couleur, texte, geante, fleau }) => ({ nom, couleur, texte, geante, fleau })), entites: m.entites.map((e) => ({ id: e.id, humain: e.humain, perso: e.perso, fleau: e.fleau || undefined })),
        plan: this.plan(), trame: this.trame(id) } : null,
    };
  }
  plan() {
    const m = this.monde, P = m.lieu; if (this.planDe === m) return this.planVu; this.planDe = m; let hex = ''; for (let i = 0; i < P.opaque.length; i += 4) hex += (P.opaque[i] | P.opaque[i + 1] << 1 | P.opaque[i + 2] << 2 | P.opaque[i + 3] << 3).toString(16);
    return (this.planVu = { salles: P.salles.map((s) => [s.x, s.y, s.l, s.h, (SALLES_DE[(this.lieu.effets || [])[0]] || {})[s.genre] || s.nom, s.sol, s.genre]), tapis: m.tapis, vTapis: EFFETS.tapis.vitesse, bouches: m.bouches.map((b, i) => [b.x, b.y, Math.floor(Math.min(i, b.vers) / 2)]), murs: P.murs, objets: P.objets.filter((o) => o.t !== 'coffre').map((o) => [o.t, ...o.R, o.cote]), solides: P.solides, coffres: m.coffres.map((c) => [c.x, c.y, c.cote]), tableau: [P.tableau.x, P.tableau.y, P.tableau.cote], porte: [P.sortie.x, P.sortie.y, P.sortie.l, P.sortie.h, P.sortie.g ? 1 : 0], vapeurs: P.vapeurs.map((v) => [v.x, v.y, v.r]), opaque: hex, l: P.l, vues: m.entites.map((e) => (e.humain ? 0 : Math.round(m.portee(e) * 100) / 100)) });
  }
  lecture() {
    if (this.phase === 'annonce') return this.manche === 1 ? `${this.lieu.nom}. ${this.recit} ${JEUX.zombies.regle}` : `Manche ${this.manche}. ${this.lieu.nom}. ${this.recit}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => this.nom(v.id)); return `${this.resultat.titre}. ${b.length ? b.join(' et ') + (b.length > 1 ? ' boivent. ' : ' boit. ') : ''}${this.resultat.sousTitre}`; }
    return this.phase === 'jeu' || this.phase === 'arret' ? '' : null;
  }
}

JEUX.zombies = {
  section: 'frissons', nom: 'Évasion', accroche: 'Enfermés de nuit dans une distillerie, avec une équipe qui ne dort plus. Rallumez la grille, faites-vous discrets, sortez vivants.', duree: 'De 2 à 8, 5 à 15 min', min: 2, max: 8, musique: 'horreur', familles: [], classe: Evasion.prototype,
  regle: 'Fouillez les coffres pour trouver les fusibles, portez-les au tableau électrique, puis sortez par la grille. Courir fait du bruit, marcher non. Un ami mordu peut être relevé, si vous arrivez à temps. Chaque lieu a sa surprise, annoncée avant d’y entrer.',
};
