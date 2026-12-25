// Marathon : les mini-jeux à la suite, sans plateau, avec un classement général. Aucun mini-jeu n'est recopié ici : tout vient de DEFIS
// (défis de La Bête, y compris ceux qui s'y ajouteront) et des grands jeux de JEUX, joués en une manche à l'intérieur de la partie.
// Déroulé : programme → (intro → (depart → defi → manche)* → defi → resultat, ou grand → bilan)* avec une étape de temps en temps → fin
import { DEFIS, hasard, melanger } from './defis.js';
import { chance, cote } from './memoire.js';
import { JOKER, MARATHON, partage, SEUL } from './equilibre.js';
import { classer, JEUX, Salon } from './salon.js';

const TEMPO = +process.env.PARTY_TEMPO || 1;
// e : un nombre d'épreuves. t : un nombre de minutes.
export const LONGUEURS = { e5: { epreuves: 5 }, e10: { epreuves: 10 }, e20: { epreuves: 20 }, e40: { epreuves: 40 }, t30: { minutes: 30 }, t60: { minutes: 60 }, t120: { minutes: 120 } };
const CHOIX = ['surprise', 'nerveux', 'masques', 'perso'];
// « Selon le jeu » suit le nombre de manches prévu par chaque mini-jeu. « Plus longues » le double, cinq au plus.
export const MANCHES = { une: () => 1, jeu: (m) => m, longues: (m) => Math.min(5, m * 2) };
// Le Marathon est un combat : on n'y joue que les épreuves classées à la performance, plus celles-ci, où l'on se bat à coups de vote ou de mensonge.
// Tout ce qui peut faire gagner la table entière n'y a pas sa place (Je n'ai jamais, Tu préfères, Dilemme, Verdict, La Bête te lit, La Bête attaque), ni le Gage (un seul joue), ni le Destin (pur hasard).
const COMBATS = ['bluff', 'bombe', 'dessin', 'imposteur'];
const CONSIGNES = {
  bombe: 'Celui qui tient la bombe doit donner la bonne réponse pour s’en débarrasser. Quand elle explose, il perd 4 points et prend une pénalité. Les autres ne marquent rien.',
  bluff: 'Un joueur voit une carte de 1 à 10. De 1 à 5 elle est basse, de 6 à 10 elle est haute. Il annonce l’un ou l’autre, vrai ou faux. Qui voit juste gagne 4 points. Le menteur gagne d’autant plus qu’il trompe de monde, 4 points au plus. S’il ne trompe personne, il perd 4 points et les autres ne marquent rien.',
  imposteur: 'Tout le monde reçoit le même mot secret, sauf un. Chacun dit à voix haute un seul mot en rapport. Ensuite, on vote. Accuse le bon : 4 points. L’imposteur gagne 4 points s’il n’est pas démasqué. Si tout le monde l’accuse, il perd 4 points et les autres ne marquent rien.',
};
// Les grands jeux qui savent se jouer en une manche, avec leurs réglages. Un nouveau jeu s'ajoute avec JEUX[jeu].epreuve = { …réglages }.
const GRANDS = { evasion: { tours: 1 }, zombies: { tours: 1, mode: 'hasard', parcours: 'surprise' }, ascenseur: {} };
const ICONES = { evasion: '👻', zombies: '🧟', ascenseur: '🛗' }, SECONDES = { evasion: 110, zombies: 150, ascenseur: 175 };

export const minijeux = () => Object.keys(DEFIS).filter((f) => (DEFIS[f].perf && !DEFIS[f].collectif) || COMBATS.includes(f));
export const grands = () => Object.keys(JEUX).filter((k) => JEUX[k].classe && k !== 'marathon' && (Object.hasOwn(GRANDS, k) || JEUX[k].epreuve));
// Le score du grand jeu, dans son unité. L'ascenseur l'écrit déjà dans son bilan.
const valeur = (k, c) => (k === 'ascenseur' ? s1(c.pos, 'sauvé') : s1(c.pos, 'point'));
const estGrand = (k) => !Object.hasOwn(DEFIS, k);
const s1 = (n, mot) => `${n} ${mot}${Math.abs(n) > 1 ? 's' : ''}`;

// Les consignes des défis parlent de cases : ici, on marque des points.
const VERBES = { avance: 'gagne', avances: 'gagnes', avancent: 'gagnent', avancer: 'gagner', avancez: 'gagnez', recule: 'perd', recules: 'perds', reculent: 'perdent', reculer: 'perdre', reculez: 'perdez' };
export const enPoints = (t) => String(t)
  .replace(/restent sur place/g, 'ne marquent rien').replace(/reste sur place/g, 'ne marque rien')
  .replace(/\b(avance[srntz]*|recule[srntz]*) (?:de (\d+)|d’une)( cases?)?/g, (tout, v, n) => (VERBES[v] ? `${VERBES[v]} ${n ? s1(+n, 'point') : 'un point'}` : tout))
  .replace(/\b(avance[srntz]*|recule[srntz]*)\b/g, (v) => VERBES[v] || v)
  .replace(/, ou de (\d+) /g, ', ou $1 ').replace(/\bcases de gagnées/g, 'points de gagnés').replace(/\bcases de perdues/g, 'points de perdus').replace(/\bcase de perdue/g, 'point de perdu')
  .replace(/\bune case\b/g, 'un point').replace(/\bcases\b/g, 'points').replace(/\bcase\b/g, 'point');

export class Marathon extends Salon {
  get reglages() {
    return (this.serie ||= { longueur: 'e10', choix: 'surprise', ordre: 'hasard', manches: 'jeu', grands: false, jeux: [], ...(this.pf.db.reglage('marathon') || {}) });
  }
  regler(o) {
    const r = this.reglages, v = o.serie;
    if (this.phase === 'attente' && v && typeof v === 'object') {
      if (Object.hasOwn(LONGUEURS, v.longueur ?? '')) r.longueur = v.longueur;
      if (CHOIX.includes(v.choix)) r.choix = v.choix;
      if (['hasard', 'fixe'].includes(v.ordre)) r.ordre = v.ordre;
      if (Object.hasOwn(MANCHES, v.manches ?? '')) r.manches = v.manches;
      if (typeof v.grands === 'boolean') r.grands = v.grands;
      const tous = [...minijeux(), ...grands()];
      if (v.tout === true) r.jeux = minijeux(); if (v.tout === false) r.jeux = [];
      if (tous.includes(v.jeu)) r.jeux = r.jeux.includes(v.jeu) ? r.jeux.filter((x) => x !== v.jeu) : [...r.jeux, v.jeu];
      this.pf.db.reglage('marathon', r);
    }
    if (this.enfant) this.enfant.regler(this.sansPartie(o));
    super.regler(o);
  }
  // Pendant un grand jeu, seuls le son et le rythme se changent.
  sansPartie(o) { const { jeu, serie, ...reste } = o; return reste; }

  // ---------- le programme ----------
  jouable(k) {
    const n = this.joueurs.length;
    if (estGrand(k)) { const J = JEUX[k]; return !!J && n >= (J.min || 2) && n <= (J.max || 12); }
    return this.permet(k);
  }
  // Ce qui empêche un mini-jeu de sortir : le nombre de joueurs, ou des téléphones sans mouvement activé.
  attendMouvement(k) { return !estGrand(k) && !!DEFIS[k].mouvement && this.joueurs.length >= (DEFIS[k].min || 2) && this.humains().some((j) => j.connecte && !j.mouvement); }
  choisis() {
    const r = this.reglages, tous = minijeux();
    if (r.choix === 'perso') return r.jeux.filter((k) => (estGrand(k) ? grands().includes(k) : tous.includes(k)));
    return r.choix === 'surprise' ? tous : JEUX[r.choix === 'nerveux' ? 'blitz' : 'masques'].familles.filter((f) => tous.includes(f));
  }
  familles() { return minijeux().filter((f) => this.jouable(f)); }
  // Un sac dont on tire sans remise : tout le programme passe avant qu'un jeu revienne.
  suivant() {
    const r = this.reglages, liste = this.choisis().filter((k) => this.jouable(k) && !this.casses.has(k)), pool = liste.length ? liste : this.familles();
    if (r.choix === 'perso' && r.ordre === 'fixe') return pool[this.curseur++ % pool.length];
    const G = r.choix !== 'perso' && r.grands ? grands().filter((k) => this.jouable(k) && !this.casses.has(k)) : [];
    if (G.length && this.numeroEpreuve % MARATHON.bloc === MARATHON.grand) { // un grand jeu par tranche, au milieu
      if (!this.sacGrands.some((k) => G.includes(k))) this.sacGrands = melanger(G);
      return this.sacGrands.splice(this.sacGrands.findIndex((k) => G.includes(k)), 1)[0];
    }
    this.sac = this.sac.filter((k) => pool.includes(k));
    if (!this.sac.length) this.sac = melanger(pool);
    // On alterne si possible l'adresse et la parlote, et jamais deux fois de suite le même jeu.
    const genre = (k) => (JEUX.masques.familles.includes(k) ? 1 : 0), autres = this.sac.filter((k) => k !== this.derniere);
    const k = autres.find((x) => this.derniere && genre(x) !== genre(this.derniere)) || autres[0] || this.sac[0];
    this.sac.splice(this.sac.indexOf(k), 1); return k;
  }
  but() { return LONGUEURS[this.reglages.longueur]; }
  // Minutes de jeu, sans les pauses.
  ecoule() { return (Date.now() - this.debut - (this.gele || 0) - (this.pause || (this.enfant && this.enfant.pause) ? Date.now() - this.pauseA : 0)) / 60000 / TEMPO; }
  // Le dernier cinquième compte double.
  estFinale(n) {
    const b = this.but(); if (this.finaleA) return true;
    return b.epreuves ? n > b.epreuves - Math.max(1, Math.round(b.epreuves * MARATHON.finale)) : this.ecoule() >= b.minutes * (1 - MARATHON.finale);
  }
  finie() {
    const b = this.but(); if (b.epreuves) return this.faites >= b.epreuves;
    return this.ecoule() >= b.minutes && this.finaleA > 0 && this.faites >= this.finaleA; // toujours au moins une épreuve de finale
  }
  bloc() { return Math.floor((this.numeroEpreuve - 1) / MARATHON.bloc); }
  secondes(k) {
    if (estGrand(k)) return (SECONDES[k] || 180) + 25;
    const D = DEFIS[k], d = typeof D.duree === 'number' ? D.duree : 24, m = D.perf ? MANCHES[this.reglages.manches](D.manches || 1) : 1;
    return 10 + m * (d * 0.6 + 6 + (D.synchro ? 3 : 0)) + (D.duree2 || 0) * 0.6 + 12; // annonce, manches, résultat : on répond en général avant la fin du temps
  }
  estime() {
    const b = this.but(), l = this.choisis().filter((k) => this.jouable(k)), moy = (t) => (t.length ? t.reduce((a, k) => a + this.secondes(k), 0) / t.length : 60);
    if (b.minutes) return b.minutes;
    const G = this.reglages.choix !== 'perso' && this.reglages.grands ? Math.floor((b.epreuves + MARATHON.bloc - MARATHON.grand) / MARATHON.bloc) : 0;
    return Math.max(1, Math.round(((b.epreuves - G) * moy(l) + G * moy(grands())) / 60));
  }

  // ---------- déroulé ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    if (!this.choisis().length) throw new Error('Choisis au moins un jeu.');
    if (this.choisis().every((k) => this.attendMouvement(k))) throw new Error('Ces jeux se jouent en bougeant le téléphone : chacun doit activer le mouvement, ou ajoutes-en d’autres.');
    if (!this.choisis().some((k) => this.jouable(k))) throw new Error(`Aucun des jeux choisis ne se joue à ${this.joueurs.length}. Ajoutes-en d’autres.`);
    Object.assign(this, { nbCases: 0, plateau: [], oeufs: [], attaques: [], casses: new Set(), sac: [], sacGrands: [], curseur: 0, faites: 0, numeroEpreuve: 1, manche: 1, etapeA: 0, finaleA: 0, gele: 0, mises: new Set(), palmares: [], prix: null, derniere: null, debut: Date.now() });
    for (const j of this.joueurs) this.preparerJoueur(j);
    this.pf.ia.preparer(this);
    this.parole = 'Pas de plateau ce soir. Que des épreuves.';
    this.allerA('programme', this.lire(this.lecture('programme'), 12), this.prochainTour);
  }
  preparerJoueur(j, vedette = 0) { Object.assign(j, { vedette, jokerBloc: null, jokers: 0, jokerGain: 0, victoires: 0, pireRang: 1 }); }
  entrer(c) {
    const neuf = !this.joueur(c.id); super.entrer(c); const j = this.joueur(c.id);
    if (!neuf || this.phase === 'attente' || !this.debut) return;
    this.preparerJoueur(j, Math.min(...this.joueurs.filter((x) => x !== j).map((x) => x.vedette))); // en route, on part avec le score du dernier
    if (this.enfant) try { this.avantGrand.push(this.garder(j.profil)); this.enfant.entrer({ id: j.id, pseudo: j.nom, emoji: j.emoji, couleur: j.couleur, memoire: j.profil, majeur: j.majeur, boit: j.boit, limite: j.limite }); } catch { /* complet : il regarde et jouera la prochaine épreuve */ }
  }
  // Appelé après chaque résultat, et dès qu'une épreuve tombe à l'eau. Seules les épreuves allées au bout comptent.
  prochainTour() {
    clearTimeout(this.minuteur); clearTimeout(this.auto); this.fermerEnfant();
    this.defi = null; this.resultat = null; this.verres = []; this.offre = null; this.evenements = []; this.mises.clear();
    if (this.joueurs.length < 2 || this.finie()) return this.finir();
    const depart = !this.finaleA && this.estFinale(this.faites + 1), rond = this.faites % MARATHON.bloc === 0 && !this.finaleA && !this.estFinale(this.faites + 3); // pas deux étapes coup sur coup
    if (this.faites && this.etapeA !== this.faites && (depart || rond)) return this.etape(depart);
    this.lancerEpreuve();
  }
  // Une respiration : le classement, un joker neuf, et l'annonce de la finale.
  etape(finale) {
    this.etapeA = this.faites; this.etapeFinale = finale; this.numeroEpreuve = this.faites + 1;
    this.parole = finale ? 'Dernière ligne droite.' : this.options.alcool ? 'Un verre d’eau pour tout le monde, et on repart.' : 'On souffle, on regarde le tableau, on repart.';
    if (finale) this.effet({ cri: 'coeur', vibre: 'coeur' }); // un battement de cœur, une seule fois dans la partie
    this.allerA('etape', this.lire(this.lecture('etape'), 12), this.lancerEpreuve);
  }
  lancerEpreuve() {
    this.numeroEpreuve = this.manche = this.faites + 1;
    this.finale = this.estFinale(this.numeroEpreuve); if (this.finale && !this.finaleA) this.finaleA = this.numeroEpreuve;
    if (this.numeroEpreuve % 8 === 5) this.pf.ia.preparer(this);
    const k = this.suivant(); this.derniere = k; this.grand = estGrand(k) ? k : null;
    if (this.grand) return this.lancerGrand(k);
    this.annoncer(k);
  }
  // Toujours chacun pour soi, et tout le monde joue : ni équipes, ni duel, ni spectateur.
  choisirFormat() { return 'tous'; }
  objectifUtile() { return false; }
  consigne(D) { const f = Object.keys(CONSIGNES).find((k) => DEFIS[k] === D); return f ? CONSIGNES[f] : super.consigne(D); }
  annoncer(fam) {
    const D = DEFIS[fam], format = this.choisirFormat(D), ids = this.joueurs.map((j) => j.id);
    // La vedette (menteur, gage, première bombe) tourne : celui qui l'a été le moins, le sort départage.
    const la = this.joueurs.filter((j) => j.bot || j.connecte), pool = la.length ? la : this.joueurs, moins = Math.min(...pool.map((j) => j.vedette)), actif = hasard(pool.filter((j) => j.vedette === moins));
    this.actif = actif.id;
    this.defi = { fam, format, piege: false, participants: ids, equipes: null, manche: 1, total: D.perf ? MANCHES[this.reglages.manches](D.manches || 1) : 1, cumul: {}, reps: {}, paris: {}, plaisir: {} };
    this.creerDefi(actif);
    const p = this.defi.d.public, star = this.joueur(p.menteur ?? p.victime ?? p.porteur); if (star) star.vedette++;
    this.defi.cotes = Object.fromEntries(this.joueurs.map((x) => [x.id, cote(x.profil, fam)])); this.defi.chances = Object.fromEntries(this.joueurs.map((x) => [x.id, chance(x.profil, fam)]));
    const connu = (this.vues ||= new Set()).has(fam); this.vues.add(fam); this.defi.connu = true; // la consigne vient d'être lue
    this.parole = this.finale ? 'Compte double.' : '';
    this.allerA('intro', this.tempsEssai(D, this.lire(this.consigne(D), 7) * (connu ? 0.75 : 1)), this.partir);
    // Un joueur IA mise quand la Bête le voit gagner.
    if (this.miseOuverte()) for (const b of this.joueurs.filter((x) => x.bot)) if (this.defi.cotes[b.id] === 1 && Math.random() < 0.5) this.miser(b.id);
  }
  // Le joker ne vaut que là où l'on est classé : ailleurs, le gain dépend trop du hasard ou d'un aveu.
  miseOuverte() { return this.phase === 'intro' && !!this.defi && !!DEFIS[this.defi.fam].perf; }
  jokerLibre(j) { return j.jokerBloc !== this.bloc(); }
  miser(id) {
    const j = this.joueur(id); if (!j || !this.miseOuverte() || !this.defi.participants.includes(id) || !this.jokerLibre(j) || this.pause) return;
    if (!this.mises.delete(id)) this.mises.add(id);
    this.change();
  }
  // Personne ne doit marquer en même temps que toute la table : une égalité générale ne rapporte rien,
  // et quand un seul joueur est battu par tous les autres, c'est lui qui perd (même écart, voir SEUL dans equilibre.js).
  combattre(res) {
    const { fam, d } = this.defi, L = res.lignes, J = this.joueurs.filter((j) => L[j.id]); // pas ceux qui viennent d'arriver
    if (fam === 'imposteur') for (const j of J) L[j.id].gain = L[j.id].ok ? SEUL.imposteur : 0;
    if (fam === 'bombe') for (const j of J) L[j.id].gain = j.id === d.public.porteur ? SEUL.bombe : 0;
    const seul = fam === 'imposteur' ? d.secret.imp : fam === 'bluff' ? d.public.menteur : null, autres = J.filter((j) => j.id !== seul);
    if (seul !== null && L[seul] && this.joueur(seul) && autres.length > 1 && L[seul].gain === 0 && autres.every((j) => L[j.id].gain === SEUL[fam])) { for (const j of autres) L[j.id].gain = 0; L[seul].gain = -SEUL[fam]; }
    if (J.length > 1 && J.every((j) => L[j.id].gain > 0 && L[j.id].gain === L[J[0].id].gain)) { for (const j of J) L[j.id].gain = 0; res.titre = 'Égalité parfaite, aucun point'; return true; }
    const bas = Math.min(...J.map((j) => L[j.id].gain)); if (bas > 0) for (const j of J) if (L[j.id].gain === bas) L[j.id].gain = 0; // le dernier ne marque rien, même à plusieurs
  }
  bilanDuDefi(res) {
    super.bilanDuDefi(res); const nul = this.combattre(res); if (nul) this.mises.clear(); // rien n'a été joué : les jokers reviennent
    for (const id in res.lignes) {
      const l = res.lignes[id], j = this.joueurs.find((x) => String(x.id) === id); delete l.carte; delete l.surprise; if (!j) continue;
      l.base = l.gain;
      if (this.mises.has(j.id)) { l.gain = l.gain * JOKER.fois - JOKER.mise; l.joker = true; j.jokerBloc = this.bloc(); j.jokers++; }
      if (this.finale) l.gain *= MARATHON.double;
      if (l.joker) { j.jokerGain += l.gain - l.base * (this.finale ? MARATHON.double : 1); l.texte += `, joker (${l.base} × ${JOKER.fois} − ${JOKER.mise})`; }
    }
  }
  bouger(j, n) { j.pos += n; } // des points, sans plafond ni plancher : couper à zéro fausserait l'espérance du joker
  piocher() { return null; }
  muter() { this.prochainTour(); }
  caprice() { this.prochainTour(); }
  revenir() { this.prochainTour(); } // pas de plateau où faire avancer les pions
  compter(res) {
    super.compter(res); this.faites = this.numeroEpreuve;
    const L = this.resultat.lignes, D = DEFIS[this.defi.fam];
    const mieux = Math.max(...this.joueurs.map((j) => L[j.id].base || 0));
    this.noterEpreuve(D.nom, D.icone, mieux > 0 ? this.joueurs.filter((j) => L[j.id].place === 1) : [], mieux > 0 ? this.joueurs.filter((j) => L[j.id].base === mieux) : []);
  }
  // Une victoire ne se compte qu'aux épreuves classées. Le tableau des dernières épreuves, lui, nomme à défaut ceux qui ont le plus marqué.
  noterEpreuve(nom, icone, gagnants, mieux = gagnants) {
    for (const j of gagnants) j.victoires++;
    const l = gagnants.length ? gagnants : mieux; this.palmares.push({ nom, icone, tous: l.length === this.joueurs.length, gagnants: l.map((j) => j.id) });
    const r = this.rangs(); if (this.faites >= 3) for (const j of this.joueurs) j.pireRang = Math.max(j.pireRang, r[j.id]);
  }
  rangs() { return classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos]))); }
  // L'hôte saute une épreuve qui ne plaît pas ou qui coince : elle ne compte pas, et les jokers posés reviennent.
  passer() {
    if (!['intro', 'depart', 'defi', 'manche', 'grand'].includes(this.phase)) return;
    if (this.enfant) this.leverPause(this.enfant); this.leverPause(); this.prochainTour();
  }
  action(id, v) {
    if (v && v.passer === true) { if (id !== this.hote) throw new Error('Seul l’hôte peut passer une épreuve.'); return this.passer(); }
    if (this.enfant) return this.enfant.action && this.enfant.action(id, v);
    if (v && v.joker === true) this.miser(id);
  }

  // ---------- un grand jeu, le temps d'une épreuve ----------
  // Le grand jeu tourne dans son propre salon, invisible de la plateforme, avec les mêmes joueurs. À sa fin, on ne garde que son classement.
  lancerGrand(k) {
    const J = JEUX[k], pf = this.pf, moi = this, base = Object.create(pf);
    Object.assign(base, { diffuser: () => pf.diffuser(), teles: () => (pf.teles ? pf.teles(moi) : 0), fermerSalon() {}, evenement: (s, m, t) => pf.evenement(moi, m, t), trame: (s, m, g) => pf.trame(moi, m, g),
      bete: Object.create(pf.bete, { parties: { value: 0, writable: true } }), ia: Object.assign(Object.create(pf.ia), { bilan() {}, preparer() {}, inventer() {} }),
      db: Object.assign(Object.create(pf.db), { enregistrerPartie: () => 0, reglage: (c, v) => (v === undefined ? pf.db.reglage(c) : undefined) }) });
    const hote = this.joueur(this.hote), e = new Salon(this.id, base, { id: hote.id, pseudo: hote.nom, emoji: hote.emoji, couleur: hote.couleur, memoire: hote.profil, limite: 0 });
    // Une partie de marathon ne compte qu'une fois dans les profils, pas une fois par grand jeu.
    this.avantGrand = this.humains().map((j) => this.garder(j.profil));
    e.numero = this.numero; e.regler({ jeu: k });
    e.regler({ ...GRANDS[k], ...J.epreuve, duree: 'court' });
    const { duree, ...options } = this.options; Object.assign(e.options, options, { style: e.options.style, duree: 'court' });
    e.joueurs = [];
    for (const j of this.joueurs) e.ajouter({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, profil: j.profil, bot: j.bot, majeur: j.majeur, boit: j.boit, limite: j.limite, gorgees: j.gorgees, serie: j.serie, connecte: j.connecte });
    const aller = e.allerA; e.allerA = function (phase, ...reste) { if (phase !== 'fin') return aller.call(this, phase, ...reste); this.phase = 'fin'; clearTimeout(this.minuteur); if (moi.enfant === this) moi.recolter(); };
    // Le temps passé en pause dans le grand jeu ne compte pas dans la durée du marathon.
    const basculer = e.basculerPause; e.basculerPause = function () { const avant = !!this.pause; basculer.call(this); if (!avant && this.pause) moi.pauseA = Date.now(); if (avant && !this.pause) moi.gele += Date.now() - moi.pauseA; };
    this.leverPause(); this.enfant = e; this.phase = 'grand'; clearTimeout(this.minuteur); this.finA = null; this.cle = ++this.numero;
    try { e.demarrer(); } catch (x) { console.error('Grand jeu impossible :', k, x.message); this.casses.add(k); return this.prochainTour(); }
    this.change();
  }
  recolter() {
    const e = this.enfant, k = this.grand, C = e.classement || [], n = C.length, fois = MARATHON.double;
    for (const j of this.joueurs) { const x = e.joueur(j.id); if (x) { j.gorgees = x.gorgees; j.serie = x.serie; } }
    const verres = e.verres.filter((v) => this.joueur(v.id)), places = {}; for (const c of C) places[c.id] = c.place;
    this.fermerEnfant();
    const lignes = {};
    for (const j of this.joueurs) {
      const p = places[j.id], c = C.find((x) => x.id === j.id);
      // Les places à égalité se partagent la moyenne des points qu'elles occupent : tout le monde premier ne vaut pas 4 partout.
      const ex = C.filter((x) => x.place === p).length, base = p && p + ex <= n ? partage(p, ex, n) : 0; // les derniers, ou toute la table à égalité : rien
      lignes[j.id] = p ? { place: p, ok: p <= Math.ceil(n / 2), gain: Math.round(base * fois), base, texte: valeur(k, c) + (c.lecon ? ', ' + c.lecon : ''), dernier: p > 1 && p === Math.max(...Object.values(places)) } : { neutre: true, spectateur: true, ok: false, gain: 0, texte: 'a regardé' };
      j.pos += lignes[j.id].gain; lignes[j.id].total = lignes[j.id].gain;
    }
    const g = this.joueurs.filter((j) => places[j.id] === 1);
    if (e.pauseVoulue) this.pauseVoulue = e.pauseVoulue; // demandée au dernier moment : elle vaut pour le tableau qui suit
    Object.assign(this, { defi: null, verres, evenements: [], offre: null, resultat: { lignes, titre: g.length === this.joueurs.length ? 'Égalité parfaite' : g.map((j) => j.nom).join(', ').replace(/, ([^,]*)$/, ' et $1') + ' remporte' + (g.length > 1 ? 'nt' : '') + ' ' + JEUX[k].nom } });
    this.faites = this.numeroEpreuve; this.noterEpreuve(JEUX[k].nom, ICONES[k] || JEUX[k].icone || '🎮', g);
    this.parole = 'Un grand jeu compte double.'; this.sauver();
    this.allerA('bilan', 9 + this.joueurs.length * 0.6, this.prochainTour);
  }
  garder(p) { return [p, { parties: p.parties, victoires: p.victoires, journal: [...p.journal] }]; }
  fermerEnfant() {
    const e = this.enfant; if (!e) return; this.enfant = null;
    this.numero = Math.max(this.numero, e.numero) + 1; e.fermer(); e.phase = 'fin'; for (const [p, avant] of this.avantGrand) Object.assign(p, avant);
  }
  lancer() { /* pas de dé */ }
  jouerCarte() { /* pas de carte */ }
  repondre(id, r) { return this.enfant ? this.enfant.repondre(id, r) : super.repondre(id, r); }
  geste(id, v) { return this.enfant ? this.enfant.geste(id, v) : super.geste(id, v); }
  direct(id, v) { return this.enfant ? this.enfant.direct(id, v) : super.direct(id, v); }
  offrir(id, c) { return this.enfant ? this.enfant.offrir(id, c) : super.offrir(id, c); }
  echanger(id, n) { return this.enfant ? this.enfant.echanger(id, n) : super.echanger(id, n); }
  presence(id, oui) { if (this.enfant) this.enfant.presence(id, oui); super.presence(id, oui); }
  sortir(id) {
    const e = this.enfant; if (!e) { if (this.mises) this.mises.delete(id); return super.sortir(id); }
    this.joueurs = this.joueurs.filter((j) => j.id !== id); const h = this.humains();
    if (!h.length) { this.fermerEnfant(); return this.fermer(); }
    if (this.hote === id) this.hote = (h.find((x) => x.connecte) || h[0]).id;
    if (this.joueurs.length < 2) { this.fermerEnfant(); return this.finir(); }
    e.sortir(id); if (this.enfant) this.enfant.hote = this.hote; this.change();
  }

  // ---------- pause, « prêt », fin ----------
  basculerPause() {
    const avant = !!this.pause, moi = ['programme', 'etape', 'bilan'].includes(this.phase); if (!avant) this.pauseA = Date.now();
    if (!moi) super.basculerPause();
    if (avant && (moi || !this.pause)) this.gele += Date.now() - this.pauseA;
    if (!moi) return;
    if (avant) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); }
    else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    this.change();
  }
  // Pendant un grand jeu, c'est lui qui se met en pause, avec son propre décompte de reprise.
  demanderPause(id, voulu) { return this.enfant ? this.enfant.demanderPause(id, voulu) : super.demanderPause(id, voulu); }
  etatPause() { return this.enfant ? this.enfant.etatPause() : super.etatPause(); }
  leverPause(s = this) { if (!s.pause) return; this.gele += Date.now() - this.pauseA; s.pause = null; s.oublierReprise(); s.relancerHorloges(); }
  pret(id) {
    if (this.enfant) return this.enfant.pret(id);
    if (!['programme', 'etape', 'bilan'].includes(this.phase)) return super.pret(id);
    if (this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  prixDeLaSerie() {
    const max = (f, mini) => { const v = Math.max(...this.joueurs.map(f)); return v >= mini ? this.joueurs.filter((j) => f(j) === v) : []; }, noms = (l) => l.map((j) => j.id), prix = [], r = this.rangs();
    let l = max((j) => j.victoires, 1); if (l.length) prix.push({ icone: '🏅', ids: noms(l), texte: s1(l[0].victoires, 'épreuve') + ' gagnée' + (l[0].victoires > 1 ? 's' : '') });
    l = max((j) => j.jokerGain, 1); if (l.length) prix.push({ icone: '🃏', ids: noms(l), texte: `meilleur flair : ${s1(l[0].jokerGain, 'point')} grâce aux jokers` });
    l = max((j) => j.pireRang - r[j.id], 2); if (l.length) prix.push({ icone: '🚀', ids: noms(l), texte: `plus belle remontée : ${s1(l[0].pireRang - r[l[0].id], 'place')}` });
    return prix;
  }
  finir() {
    if (this.enfant) return this.enfant.finir(); // l'hôte arrête le grand jeu, pas le marathon
    this.prix = this.faites ? this.prixDeLaSerie() : []; this.manche = this.faites; this.leverPause();
    super.finir();
  }
  fermer() { this.fermerEnfant(); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.prix = null; this.etapeA = null; this.finale = false; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  lecture(phase = this.phase) {
    const b = this.but(), nom = (id) => this.nom(id), tete = () => { const r = this.rangs(); return this.joueurs.filter((j) => r[j.id] === 1).map((j) => nom(j.id)).join(' et '); };
    if (phase === 'programme') return `Marathon. ${b.epreuves ? s1(b.epreuves, 'épreuve') : s1(b.minutes, 'minute')} de mini-jeux. ${JEUX.marathon.regle}`;
    if (phase === 'etape') return `${this.parole} En tête : ${tete()}.`;
    if (phase === 'bilan') return this.resultat.titre + '. Un grand jeu compte double.';
    if (phase === 'defi' && this.defi && this.defi.fam === 'prefere') { const p = this.defi.d.public; return `Tu préfères : ${p.a}, ou ${p.b} ?`; }
    return this.parole || '';
  }
  regles1() { return [{ nom: 'Joker', texte: `Un par tranche de ${MARATHON.bloc} épreuves, à poser avant une épreuve classée. Il double ton résultat et coûte ${JOKER.mise} points.` }, { nom: 'Finale', texte: 'Le dernier cinquième compte double. Un grand jeu aussi.' }]; }
  peutReagir(id) { return this.enfant ? this.enfant.peutReagir(id) : super.peutReagir(id); }
  vue(id) {
    if (this.enfant) {
      for (const j of this.enfant.joueurs) { const x = this.joueur(j.id); if (x) Object.assign(j, { nom: x.nom, emoji: x.emoji, couleur: x.couleur }); } // un nom changé en route
      return { ...this.enfant.vue(id), id: this.id, hote: this.hote };
    }
    const v = super.vue(id), b = this.but(), enJeu = this.debut && this.phase !== 'attente', own = ['programme', 'etape', 'bilan'].includes(this.phase), moi = this.joueur(id);
    if (v.defi) Object.assign(v.defi, { consigne: enPoints(v.defi.consigne), enjeu: v.defi.enjeu && enPoints(v.defi.enjeu), direct: false });
    if (v.resultat && v.resultat.titre) v.resultat = { ...v.resultat, titre: enPoints(v.resultat.titre) };
    for (const j of v.joueurs) if (j.cote === 3) j.cote = 2; // la carte promise à qui déjoue les pronostics n'existe que sur le plateau
    v.regles = enJeu ? this.regles1() : []; v.plafond = this.plafond();
    v.humeur = own ? 'plateau' : null; v.lecture = own || (this.phase === 'defi' && this.defi.fam === 'prefere') ? this.lecture() : null;
    if (this.phase === 'bilan') v.resultat = this.resultat;
    v.marathon = { ...this.reglages, but: b.epreuves || null, minutes: b.minutes || null, estime: this.phase === 'attente' ? this.estime() : null, regle: JEUX.marathon.regle, bloc: MARATHON.bloc,
      finales: b.epreuves ? Math.max(1, Math.round(b.epreuves * MARATHON.finale)) : null,
      catalogue: this.phase === 'attente' ? [...minijeux().map((k) => ({ k, nom: DEFIS[k].nom, icone: DEFIS[k].icone, ok: this.jouable(k), mouvement: this.attendMouvement(k) })), ...grands().map((k) => ({ k, nom: JEUX[k].nom, icone: ICONES[k] || JEUX[k].icone || '🎮', grand: true, ok: this.jouable(k) }))] : null,
      numero: this.numeroEpreuve || 0, faites: this.faites || 0, reste: enJeu && b.minutes ? Math.max(0, Math.ceil(b.minutes - this.ecoule())) : null, finale: !!this.finale && this.phase !== 'etape', etapeFinale: this.phase === 'etape' && !!this.etapeFinale,
      part: !enJeu ? 0 : b.epreuves ? (this.faites || 0) / b.epreuves : Math.min(1, this.ecoule() / b.minutes),
      grand: this.phase === 'bilan' ? { nom: JEUX[this.grand].nom, icone: ICONES[this.grand] || JEUX[this.grand].icone || '🎮' } : null,
      mises: this.mises ? [...this.mises] : [], misable: this.miseOuverte(), jokerLibre: !!(moi && enJeu && this.jokerLibre(moi)), autreJoker: b.epreuves ? (this.bloc() + 1) * MARATHON.bloc < b.epreuves : !this.finale,
      palmares: this.palmares ? this.palmares.slice(-MARATHON.bloc) : [], prix: this.phase === 'fin' ? this.prix : null };
    return v;
  }
}

JEUX.marathon = {
  section: 'plateau', nom: 'Marathon', accroche: 'Que des combats, chacun pour soi. Choisis lesquels ou laisse faire le hasard, de 5 épreuves à une nuit de deux heures.', duree: 'De 2 à 12, 5 min à 2 h', min: 2, max: 12, musique: 'arcade', classe: Marathon.prototype,
  get familles() { return minijeux(); },
  regle: 'À chaque épreuve, le premier gagne 4 points et le dernier aucun. Avant une épreuve classée, tu peux poser ton joker : il double ton résultat, mais il coûte 2 points. La finale compte double.',
};
