// Les jeux en réalité augmentée : le vrai salon devient le terrain. Les iPhone avec l'application LAIP AR (dossier ios/) y marchent ; les autres joueurs
// ont un vrai rôle sur leur page habituelle, sur le plan de la pièce. Ici : le repère commun, le plan, les rôles, les manches et les points.
// Une manche de chaque jeu, sans réseau : ar-traque.js, ar-tresor.js, ar-lave.js. Le plan : ar-plan.js.
import { classer, JEUX, Salon } from './salon.js';
import { apprendre, portrait } from './memoire.js';
import { dist, Plan } from './ar-plan.js';
import { TRAQUE, Traque } from './ar-traque.js';
import { CHALEURS, Tresor, TRESOR } from './ar-tresor.js';
import { Lave, LAVE, PIERRES } from './ar-lave.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, ASSEZ = 4; // m² de sol dégagé pour commencer
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`, c = (x) => Math.round(x * 100), deg = (e) => Math.round(Math.atan2(e.dz, e.dx) * 57.3);
const PRUDENCE = 'On marche, on ne court pas. On ne monte sur rien. Verres et câbles hors du passage.';

export class SalonAR extends Salon {
  // Joue-t-il avec l'application ? Le PC le sait : elle ouvre sa propre connexion.
  enAR(j) { return !j.bot && !!this.pf.ar && this.pf.ar(j.id); }
  // Sans aucun iPhone, les joueurs IA marchent dans un salon imaginaire : tout le monde peut essayer.
  marcheurs() { const l = this.joueurs.filter((j) => this.enAR(j)); return l.length ? l : this.joueurs.filter((j) => j.bot); }
  entrer(x) { if (!this.joueur(x.id) && this.joueurs.length >= 8) throw new Error('Ce jeu se joue à 8 au maximum.'); super.entrer(x); }
  ajouterBot(f) { if (this.joueurs.length >= 8) throw new Error('Ce jeu se joue à 8 au maximum.'); super.ajouterBot(f); }
  regler(o) { if (o.replan && this.phase === 'attente') { this.plan = null; for (const j of this.joueurs) j.cale = false; } super.regler(o); }
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }

  // ---------- déroulé : calage → (annonce → jeu → bilan)* → fin ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    // Sans iPhone, les joueurs IA suffisent. Sinon la partie part quand même : le calage montre l'image à viser et attend l'application, que l'on peut ouvrir après.
    this.demo = this.joueurs.some((j) => j.bot) && !this.joueurs.some((j) => !j.bot && this.pf.arRecente && this.pf.arRecente(j.id));
    Object.assign(this, { debut: Date.now(), manche: 0, evenements: [], verres: [], classement: null, resultat: null, monde: null, cles: 0 });
    for (const j of this.joueurs) j.pos = 0;
    this.total = this.tours();
    if (this.demo) { this.plan = Plan.temoin(); return this.prochaine(); }
    this.plan ||= new Plan();
    if (this.pretAJouer()) return this.prochaine();
    this.parole = 'Visez l’image de la télé, puis montrez le sol et les meubles.'; clearTimeout(this.minuteur); this.finA = null; this.suite = null; this.allerA('calage');
  }
  // Personne n'a l'application sous la main : l'hôte peut finir le calage dans un salon imaginaire, avec un joueur IA pour y marcher.
  imaginer() {
    if (this.phase !== 'calage' || this.joueurs.some((j) => this.enAR(j))) return;
    if (!this.joueurs.some((j) => j.bot)) { this.phase = 'attente'; try { this.ajouterBot(null); } finally { this.phase = 'calage'; } }
    this.demo = true; this.plan = Plan.temoin(); this.proteger(this.prochaine);
  }
  pretAJouer() { const l = this.joueurs.filter((j) => this.enAR(j)); return l.length > 0 && l.every((j) => j.cale) && this.plan.surface() >= ASSEZ; }
  prochaine() {
    if (this.manche >= this.total || !this.joueurs.length) return this.finir();
    if (!this.demo && !this.joueurs.some((j) => this.enAR(j))) return this.finir(); // plus aucun iPhone dans la pièce
    this.manche++; this.resultat = null; this.verres = []; this.evenements = [];
    const l = this.marcheurs(); for (const j of this.joueurs) j.ar = l.includes(j);
    this.monde = this.creer(); this.pf.evenement(this, { type: 'trame', raz: true });
    this.parole = this.annonce(); this.allerA('annonce', this.manche === 1 ? 30 : 12, this.jouer);
  }
  jouer() { this.allerA('jeu'); clearTimeout(this.minuteur); this.finA = null; this.suite = null; this.lancerBoucle(); this.change(); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.3 / Math.min(1, TEMPO), (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(5, 100 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    const etape = m.etape; for (let r = dt; r > 1e-6 && !m.fini; r -= 0.1) m.pas(Math.min(0.1, r)); const ev = m.ev; m.ev = [];
    this.veiller(ev); this.pf.trame(this, (f) => this.trame(f.vue === 'tv' ? null : f.joueur, f.vue, ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); return this.compter(); }
    if (m.etape !== etape) this.change();
  }
  // Deux personnes qui marchent les yeux sur leur écran : on les prévient avant qu'elles se touchent.
  veiller(ev) {
    const l = this.joueurs.filter((j) => j.ar && !j.bot && j.pose && Date.now() - j.pose.t < 1500 * Math.max(1, TEMPO));
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const cle = l[a].id + '-' + l[b].id, d = dist(l[a].pose, l[b].pose); this.croise ||= {}; if (d < 0.8 && !this.croise[cle]) { this.croise[cle] = true; ev.push(['attention', l[a].id, l[b].id]); } else if (d > 1.2) this.croise[cle] = false; }
  }
  basculerPause() {
    if (this.phase === 'jeu') { if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { a: Date.now(), reste: null }; } }
    else if (['annonce', 'bilan'].includes(this.phase)) { if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; } }
    this.change();
  }
  pret(id) {
    if (this.pause || !this.joueur(id)) return;
    if (this.phase === 'calage') { if (!this.pretAJouer()) throw new Error(this.joueurs.some((j) => this.enAR(j) && !j.cale) ? 'Chaque iPhone doit d’abord viser l’image de la télé.' : `Il faut au moins ${ASSEZ} m² de sol dégagé sur le plan. Montre encore le sol.`); return this.proteger(this.prochaine); }
    if (!['annonce', 'bilan'].includes(this.phase)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // Ce qu'envoie l'application : { cale, lidar, gestes, serrures }, { geste: 'tape' ou 'cran' }, { plan: [case, valeur, …] }, { p: [x, y, z, dx, dy, dz], n, vu }. Hauteurs au-dessus du sol, en mètres.
  action(id, v) {
    const j = this.joueur(id); if (!v || typeof v !== 'object' || !j) return;
    if ('cale' in v) { j.cale = v.cale === true; j.gestes = v.gestes === true; j.serrures = v.serrures === true; j.lidar = v.lidar === true; return this.change(); }
    if (v.plan) {
      if (this.demo || !this.plan || !this.enAR(j) || !j.cale) return; const avant = this.plan.surface(); if (!this.plan.recevoir(v.plan)) throw new Error('Plan illisible.');
      if (this.phase === 'calage' && (this.plan.surface() !== avant || Date.now() - (this.planVu || 0) > 700)) { this.planVu = Date.now(); this.change(); } return;
    }
    if (v.imaginaire) { if (id === this.hote) this.imaginer(); return; }
    if (this.pause) return;
    if (Array.isArray(v.p)) {
      if (v.p.length !== 6 || !v.p.every(Number.isFinite) || Math.abs(v.p[0]) > 30 || Math.abs(v.p[2]) > 30) return; const cle = `${this.cle}`;
      if (j.nCle === cle && v.n <= j.nPose) return; j.nCle = cle; j.nPose = v.n; // deux requêtes peuvent se doubler sur le Wi-Fi
      j.pose = { x: v.p[0], z: v.p[2], t: Date.now() }; if (this.phase === 'jeu' && j.ar && this.monde) this.monde.placer(id, ...v.p, j.lidar ? (typeof v.vu === 'string' || Number.isInteger(v.vu) ? v.vu : null) : undefined); return;
    }
    // Une tape, ou un cran de rotation (« secoue » : les applications d'avant). Personne ne tape plus de douze fois par seconde.
    if (v.geste) { const t = Date.now(); if (this.phase === 'jeu' && j.ar && this.monde && ['tape', 'secoue', 'cran'].includes(v.geste) && t - (j.tGeste || 0) > 80 * Math.min(1, TEMPO)) { j.tGeste = t; this.monde.geste(id, v.geste); } return; }
    if (this.phase === 'jeu' && this.monde) this.commander(j, v);
  }

  // ---------- résultats ----------
  compter() {
    const lignes = this.peser(this.monde), places = classer(Object.fromEntries(this.joueurs.filter((j) => lignes[j.id]).map((j) => [j.id, lignes[j.id].points]))), pire = Math.max(...Object.values(places));
    this.verres = []; this.evenements = [];
    for (const j of this.joueurs) { const l = (lignes[j.id] ||= { texte: 'attendait la manche suivante', points: 0 }); if (!places[j.id]) continue; j.pos += l.points; l.place = places[j.id]; l.ok = l.place === 1; if (l.ok) j.serie = 0; if (l.place === pire && pire > 1 && !j.bot && j.connecte) this.penaliser(j, this.motif); }
    this.resultat = { titre: this.titre(this.monde), sousTitre: this.remarque || '', lignes }; this.parole = this.resultat.titre + '.'; this.sauver();
    this.allerA('bilan', this.manche >= this.total ? 12 : 16, this.prochaine);
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    if (this.phase === 'calage') { this.parole = ''; return this.allerA('attente'); } // rien n'a été joué : pas de podium
    clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.resultat = null; this.verres = [];
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const texte = j.bot ? null : `${s1(j.pos, 'point')} dans le vrai salon`;
      if (!j.bot) { j.profil.parties++; if (places[j.id] === 1 && this.joueurs.length > 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place: places[j.id], lecon: j.ar ? 'dans la pièce' : 'depuis le plan' };
    });
    this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const g = this.classement.filter((x) => x.place === 1).map((x) => x.nom); this.parole = g.length === this.joueurs.length && g.length > 1 ? 'Égalité parfaite' : `${g.join(' et ')} ${g.length > 1 ? 'gagnent' : 'gagne'}`;
    this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; if (this.demo) this.plan = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX[this.jeu].nom, min: 1, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, ar: true, demo: this.phase === 'attente' ? !this.joueurs.some((j) => this.enAR(j)) : !!this.demo, assez: ASSEZ, prudence: PRUDENCE, teles: this.pf.teles ? this.pf.teles(this) : 0,
      reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'jeu' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: this.total || this.tours(), parole: this.parole, regle: JEUX[this.jeu].regle,
      humeur: this.phase === 'jeu' ? 'defi' : ['annonce', 'calage'].includes(this.phase) ? 'bete' : null, lecture: this.lecture(), verres: this.verres, offre: null, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      plan: this.plan ? this.plan.vue() : null, pretAJouer: this.phase === 'calage' && this.pretAJouer(),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, appli: this.enAR(j), ar: ['annonce', 'jeu', 'bilan', 'fin'].includes(this.phase) ? !!j.ar : this.enAR(j), cale: !!j.cale, lidar: !!j.lidar, gorgees: j.gorgees, trinque: this.trinque(j), pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, ar: !!moi.ar } : null, monde: this.monde && ['annonce', 'jeu'].includes(this.phase) ? { ...this.details(id), trame: this.trame(id, null, []) } : null,
      resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
    };
  }
  lecture() {
    if (this.phase === 'annonce') return this.manche === 1 ? `${JEUX[this.jeu].nom}. ${JEUX[this.jeu].regle} ${PRUDENCE}` : `Manche ${this.manche}. ${this.parole}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => this.nom(v.id)); return `${this.resultat.titre}. ${b.length ? b.join(' et ') + (b.length > 1 ? ' boivent.' : ' boit.') : ''}`; }
    return this.phase === 'jeu' ? '' : this.phase === 'calage' ? this.parole : null;
  }
}

// ---------- La Traque ----------
class SalonTraque extends SalonAR {
  get motif() { return 'dernier de la traque'; }
  tours() { return 3; }
  annonce() { return this.manche === 1 ? 'Quelque chose vient de passer sous la table.' : ['', 'La nuit tombe. Leurs yeux brillent.', 'La Bête est enragée.'][this.manche - 1] || 'Ils ont changé de cachette.'; }
  creer() {
    const de = (j) => ({ id: j.id, ia: j.bot, gestes: j.gestes }), P = this.joueurs.filter((j) => !j.ar), H = this.joueurs.filter((j) => j.ar);
    const m = new Traque({ plan: this.plan, chasseurs: H.map(de), petits: P.map(de), duree: { court: 60, normal: 90, long: 120 }[this.options.duree], ambiance: ['jour', 'nuit', 'rage'][(this.manche - 1) % 3] });
    m.tenue = Math.max(0.7, Math.min(3.2, m.tenue * (this.ajuste || 1))); return m;
  }
  commander(j, v) { if (!j.ar && Array.isArray(v.va) && v.va.every(Number.isFinite)) this.monde.aller(j.id, v.va[0], v.va[1]); }
  details() { const m = this.monde; return { chasseurs: m.chasseurs.map((x) => x.id), petits: m.petits.map((p) => [p.id, p.sorte, p.figurant ? 1 : 0]), tenue: m.tenue, duree: m.duree, ambiance: m.ambiance }; }
  // Un petit sous un meuble n'est montré qu'à son joueur, et aux iPhone, dont le lidar le cache derrière le vrai meuble.
  trame(id, vue, ev) {
    const m = this.monde, b = m.bete, i = (x) => m.chasseurs.findIndex((q) => q.id === x), j = this.joueur(id), ar = j && j.ar;
    return { type: 'trame', jeu: 'traque', m: this.manche, t: Math.round((m.duree - m.t) * 10) / 10, ev, c: m.chasseurs.map((x) => [c(x.x), c(x.y), c(x.z), deg(x), x.vise === null ? -1 : x.vise === 'or' ? -2 : m.petits.findIndex((p) => p.id === x.vise), Math.min(100, Math.round(x.charge / m.faut(x) * 100)), Math.ceil(x.bloque), x.points, x.pose ? 1 : 0, x.coince ? 1 : 0]),
      p: m.petits.map((p) => { const cache = m.cache(p), voile = p.etat === 'nid' || cache && !p.gratte && !ar && p.id !== id; return [voile ? -9999 : c(p.x), voile ? -9999 : c(p.z), p.etat === 'nid' ? 1 : 0, p.gratte ? 1 : 0, p.points, cache ? 1 : 0, Math.round(p.abri / 4.5 * 100), Math.ceil(p.attend)]; }),
      q: m.croquettes.map((q) => [q.n, c(q.x), c(q.z), q.or ? 1 : 0]), o: m.dore ? [c(m.dore.x), c(m.dore.z), Math.ceil(m.dore.reste)] : null, b: [c(b.x), c(b.z), { rode: 0, approche: 1, gronde: 2, sonne: 3 }[b.etat], b.proie ? i(b.proie) : -1, Math.round(b.t * 10) / 10, Math.min(100, Math.round(b.face * 200)), Math.max(0, Math.round(b.vie / (TRAQUE.vie + 3 * (m.chasseurs.length - 1)) * 100))] };
  }
  peser(m) {
    const l = {};
    for (const x of m.chasseurs) l[x.id] = { camp: 'chasseur', points: x.points, texte: [s1(x.prises, 'prise'), x.repousses && `Bête repoussée ${x.repousses} fois`, x.assommes && `Bête mise en fuite ${x.assommes} fois`, x.griffures && s1(x.griffures, 'coup') + ' de griffe'].filter(Boolean).join(', ') };
    for (const p of m.petits) if (!p.figurant) l[p.id] = { camp: 'petit', points: p.points, texte: `${s1(p.repas, 'croquette')}, attrapé ${p.prises} fois` };
    for (const x of m.chasseurs) { const j = this.joueur(x.id); if (j && !j.bot && x.repousses + x.griffures) apprendre(j.profil, 'vitesse', x.repousses / (x.repousses + x.griffures)); }
    // L'ordinateur estime d'avance le temps de visée ; la vraie table le corrige, manche après manche, pour que les deux camps restent à égalité.
    const moy = (q) => q.reduce((s, x) => s + x.points, 0) / Math.max(1, q.length), a = moy(m.chasseurs) + 2, b = moy(m.petits) + 2; this.ajuste = Math.max(0.6, Math.min(1.7, (this.ajuste || 1) * Math.max(0.75, Math.min(1.35, Math.sqrt(a / b)))));
    this.remarque = a > b * 1.2 ? 'Les petits courent en rond. Le filet sera un peu plus lent.' : b > a * 1.2 ? 'Les petits se régalent. Le filet sera un peu plus rapide.' : ''; return l;
  }
  titre(m) { const n = m.chasseurs.reduce((s, x) => s + x.prises, 0); return n ? `${s1(n, 'petit')} dans le filet` : 'Rien dans le filet'; }
}

// ---------- Le Trésor ----------
class SalonTresor extends SalonAR {
  get motif() { return 'dernier au trésor'; }
  // Chacun cache une fois. Seul, c'est la Bête qui cache, trois fois.
  tours() { return this.joueurs.length < 2 ? 3 : this.joueurs.length; }
  creer() { const j = this.cacheur = this.joueurs.length < 2 ? null : this.joueurs[(this.manche - 1) % this.joueurs.length]; return new Tresor({ plan: this.plan, cacheur: j && { id: j.id, ia: j.bot }, chercheurs: this.joueurs.filter((x) => x !== j).map((x) => ({ id: x.id, ia: x.bot, ar: x.ar, gestes: x.gestes, serrures: x.serrures })), duree: { court: 40, normal: 50, long: 65 }[this.options.duree], serrure: this.serrure }); }
  get serrure() { return ['coups', 'sable', 'roue'][(this.manche - 1) % 3]; }
  annonce() { return `${this.cacheur ? this.cacheur.nom : 'La Bête'} cache le trésor${{ coups: '', sable: ' dans le sable', roue: ' au fond d’une crypte' }[this.serrure]}. Les autres se retournent.`; }
  commander(j, v) {
    const m = this.monde; if (Array.isArray(v.cache)) { const e = m.poser(j.id, v.cache[0], v.cache[1], j.ar ? v.cache[2] : undefined); if (e) throw new Error(e); return this.change(); }
    if (Array.isArray(v.hante) && v.hante.every(Number.isFinite)) m.hanter(j.id, v.hante[0], v.hante[1]);
    if (Array.isArray(v.creuse)) m.creuser(j.id, v.creuse[0], v.creuse[1]);
  }
  details(id) { const m = this.monde; return { cacheur: m.cacheur ? m.cacheur.id : null, chercheurs: m.chercheurs.map((x) => [x.id, x.ar ? 1 : 0]), etape: m.etape, duree: m.duree, dureeCache: m.dureeCache, apparait: TRESOR.apparait, pelle: TRESOR.pelle, serrure: m.serrure, brouille: TRESOR.fantome, moi: id === (m.cacheur || {}).id ? 'cache' : 'cherche' }; }
  trame(id, vue, ev) {
    const m = this.monde, cache = m.etape === 'cache', moi = id === undefined || id === null ? null : m.chercheur(id), tout = !!m.cacheur && id === m.cacheur.id || !!moi && moi.trouve !== null, q = (p, n) => [c(p.x), c(p.y), c(p.z), n];
    const T = { type: 'trame', jeu: 'tresor', m: this.manche, e: cache ? 0 : 1, t: Math.max(0, Math.round(((cache ? m.dureeCache : m.duree) - m.t) * 10) / 10), ev, k: m.chercheurs.map((x) => [x.ar && x.pose && !cache ? c(x.x) : -9999, x.ar && x.pose && !cache ? c(x.z) : -9999, deg(x), x.trouve, Math.ceil(x.bloque), x.ar && x.traces.length ? x.traces[x.traces.length - 1][2] : -1]), n: (m.coffre ? 1 : 0) + (m.faux ? 1 : 0) };
    // Le fantôme et les parchemins se voient partout ; ce que dit un parchemin, seul son lecteur le sait.
    T.g = !cache && m.fantome.la ? [c(m.fantome.x), c(m.fantome.z), Math.min(100, Math.round(m.fantome.peur / TRESOR.peurs * 100))] : null; T.i = cache ? [] : m.parchemins.filter((p, n) => !moi || !moi.lus.some((l) => l.n === n)).map((p) => [c(p.x), c(p.z)]); if (moi) T.d = moi.lus.map((l) => [c(l.x), c(l.z), Math.round(l.a * 57.3), Math.round((m.t - l.t) * 10)]);
    if (!moi || !moi.ar) { T.r = cache ? [] : m.chercheurs.flatMap((x) => (x.ar ? x.traces : [])); T.o = m.trous; }
    // Où sont les coffres : le secret du cacheur, et de ceux qui ont fini. Un chercheur à l'iPhone ne les voit qu'en approchant, sans savoir lequel mord.
    if (tout) T.x = [m.coffre && q(m.coffre, 1), m.faux && q(m.faux, 2)].filter(Boolean);
    else if (moi && moi.ar && !cache) { const l = [m.coffre, moi.mordu ? null : m.faux].filter(Boolean); T.x = l.filter((p) => dist(p, moi) <= TRESOR.apparait && !m.plan.mur(moi, p)).map((p) => q(p, 0)).sort((a, b) => a[0] - b[0]); const d = moi.pose ? Math.min(...l.map((p) => dist(p, moi))) : 9; T.h = Math.round(Math.max(0, 1 - d / (CHALEURS[3] + 0.6)) * 100); T.l = Math.round(moi.tient / TRESOR.ouvrir * 100); T.f = moi.force ? 1 : 0; T.b = moi.serrures && m.brouille(moi) ? 1 : 0; if (T.b) T.h = 0; T.s = moi.serrures && m.voitFantome(moi) ? 1 : 0; }
    return T;
  }
  peser(m) {
    const b = m.bilan(), l = {}, tri = [...m.chercheurs].sort((x, y) => (x.trouve ?? 999) - (y.trouve ?? 999));
    for (const x of tri) l[x.id] = { camp: 'cherche', points: b.pts[x.id], texte: (x.trouve === null ? 'n’a rien trouvé' : `trouvé en ${String(x.trouve).replace('.', ',')} s`) + (x.mordu ? ', mordu par le faux coffre' : '') };
    if (m.cacheur) l[m.cacheur.id] = { camp: 'cache', points: b.cacheur, texte: 'a caché le trésor' }; this.remarque = m.cacheur ? '' : 'C’est la Bête qui l’avait caché.'; return l;
  }
  titre(m) { const n = m.chercheurs.filter((x) => x.trouve !== null).length; return n ? `Trésor trouvé par ${n === m.chercheurs.length ? 'tout le monde' : n + ' sur ' + m.chercheurs.length}` : 'Le trésor est resté caché'; }
}

// ---------- Sol en lave ----------
class SalonLave extends SalonAR {
  get motif() { return 'le plus grillé'; }
  tours() { return 1; }
  annonce() { return 'Le sol tiédit. Très vite.'; }
  creer() {
    return new Lave({ plan: this.plan, vagues: { court: 8, normal: 10, long: 14 }[this.options.duree], volcans: this.joueurs.filter((j) => !j.ar).map((j) => ({ id: j.id, ia: j.bot })),
      marcheurs: this.joueurs.filter((j) => j.ar).map((j) => ({ id: j.id, ia: j.bot, habitude: j.bot ? undefined : [...((j.profil.lave || {}).habitude || [0, 0, 0])] })) });
  }
  commander(j, v) { if (!j.ar && Number.isInteger(v.pierre)) { this.monde.viser(j.id, v.pierre); this.change(); } }
  details() { const m = this.monde; return { marcheurs: m.marcheurs.map((x) => x.id), volcans: m.volcans.map((x) => x.id), valeurs: PIERRES, vagues: m.vagues, rayon: LAVE.rayon, trop: LAVE.trop }; }
  trame(id, vue, ev) {
    const m = this.monde, D = { visee: LAVE.visee, marche: LAVE.marche, lave: LAVE.lave }[m.etape], fin = m.etape === 'lave', v = m.volcan(id);
    return { type: 'trame', jeu: 'lave', m: this.manche, k: m.sorte, f: m.fois, e: { visee: 0, marche: 1, lave: 2 }[m.etape], g: m.semees, t: m.vague ? Math.max(0, Math.round((D - m.t) * 10) / 10) : 0, ev,
      w: m.marcheurs.map((x) => [c(x.x), c(x.z), deg(x), x.pose ? 1 : 0, x.points, x.court ? 1 : 0, x.pierres.map((p) => [c(p.x), c(p.z), p.v]), fin && x.res ? [x.res.quoi, x.res.points, x.res.saute ?? -1, x.res.sur ?? -1] : null, x.id === id && x.ancre !== null ? x.ancre : -1]),
      v: m.volcans.map((x) => [x.points, x.contre ? m.marcheurs.findIndex((q) => q.id === x.contre) : -1, x.vise !== null ? 1 : 0, fin && x.res ? [x.res.quoi, x.res.points, x.vise ?? -1] : null]), s: v && v.vise !== null ? v.vise : -1 };
  }
  peser(m) {
    const l = {};
    for (const x of m.marcheurs) { l[x.id] = { camp: 'marcheur', points: x.points, texte: `au sec ${x.secs} fois sur ${m.vagues}` }; const j = this.joueur(x.id); if (j && !j.bot) { j.profil.lave = { habitude: x.habitude }; const n = x.choix.reduce((a, b) => a + b, 0); if (n) apprendre(j.profil, 'audace', (x.choix[2] + x.choix[1] * 0.4) / n); } }
    for (const v of m.volcans) l[v.id] = { camp: 'volcan', points: v.points, texte: `a deviné ${s1(v.justes, 'fois')}`.replace('foiss', 'fois') };
    const g = m.marcheurs.map((x) => { const n = x.choix.reduce((a, b) => a + b, 0), k = x.choix.indexOf(Math.max(...x.choix)); return { x, k, u: n ? x.choix[k] / n : 0 }; }).sort((a, b) => b.u - a.u)[0];
    this.remarque = g && g.u > 0.5 ? `${this.nom(g.x.id)} aime la pierre à ${PIERRES[g.k]}. La lave s’en souviendra.` : ''; return l;
  }
  titre(m) { const n = m.marcheurs.reduce((s, x) => s + x.secs, 0); return n > m.marcheurs.length * m.vagues / 2 ? 'Le salon a tenu bon' : 'Ça sent le roussi'; }
}

const duree = (d) => `De 1 à 8, ${d}. iPhone avec LAIP AR`;
JEUX.traque = {
  section: 'piece', nom: 'La Traque', accroche: 'La Bête et ses petits se cachent dans ton vrai salon. Les iPhone les chassent, les autres les dirigent sur le plan de la pièce.', duree: duree('6 min'), min: 1, max: 8, musique: 'horreur', familles: [], classe: SalonTraque.prototype,
  regle: 'Chasseurs : gardez un petit dans le cercle, puis tapez l’écran pour lancer le filet. Si la Bête gronde, regardez-la en face, elle recule. Petits : mangez les croquettes, et cachez-vous sous les meubles, mais pas trop longtemps.',
};
JEUX.tresor = {
  section: 'piece', nom: 'Le Trésor', accroche: 'Quelqu’un cache un coffre dans la vraie pièce. Les iPhone cherchent au détecteur, les autres creusent sur le plan. Un des deux coffres mord.', duree: duree('2 min par joueur'), min: 1, max: 8, musique: 'tropical', familles: [], classe: SalonTresor.prototype,
  regle: 'Un joueur cache deux coffres : un vrai, et un faux plein de dents. Au détecteur ou à la pelle, trouvez le vrai avant les autres. Le cacheur dirige un fantôme qui brouille les détecteurs : tapez pour le chasser. Les parchemins montrent la bonne direction. Si un coffre vous mord, tapez vite pour qu’il lâche. Les coffres sont toujours à portée de main.',
};
JEUX.lave = {
  section: 'piece', nom: 'Sol en lave', accroche: 'Ton vrai sol fond. Trois pierres, une seule va sauter. Marche sur la bonne, pendant que les volcans devinent où tu vas.', duree: duree('3 min'), min: 1, max: 8, musique: 'arcade', familles: [], classe: SalonLave.prototype,
  regle: 'À chaque vague, trois pierres : 2, 3 et 6 points. Marchez sur celle de votre choix avant la fin du décompte. Une des trois saute, choisie en secret par les volcans. Si ce n’est pas la vôtre, vous gagnez son chiffre. Courir ne rapporte rien.',
};
