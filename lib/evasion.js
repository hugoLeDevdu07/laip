// Labyrinthe (identifiant interne « evasion », son premier nom, gardé pour l'historique) : un jeu en temps réel. Un labyrinthe, une seule sortie, des chasseurs IA, et des zombies humains si on est assez nombreux.
// Le salon garde ici les joueurs, les camps et les manches ; le labyrinthe lui-même vit dans evasion-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderTendance } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { BONUS, Monde, PERSOS, pressionJuste } from './evasion-monde.js';

const TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 90, normal: 150, long: 210 };
// Écart avec l'équilibre à une chance sur deux (voir pressionJuste).
// Cet équilibre est calé sur des joueurs IA qui se trompent une fois sur sept. Des humains se trompent plus souvent : à deux, avec une
// erreur sur trois, « normal » laisse environ 15 % de chances, « doux » 40 % et « tresdoux » 70 % (node outils/evasion-mesures.js niveaux).
const NIVEAUX = { tresdoux: -0.9, doux: -0.45, normal: 0, feroce: 0.45 };
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export class Evasion extends Salon {
  // ---------- camps ----------
  // Au plus 4 zombies humains, et toujours 2 fuyards au minimum.
  placesZombies() { return Math.max(0, Math.min(4, this.joueurs.length - 2)); }
  zombies() { return this.joueurs.filter((j) => j.camp === 'zombie'); }
  camper(id, camp, par) {
    if (this.phase !== 'attente') throw new Error('Les camps se choisissent avant le départ.');
    if (par !== id && par !== this.hote) throw new Error('Seul l’hôte peut changer le camp des autres.');
    const j = this.joueur(id); if (!j || !['fuyard', 'zombie'].includes(camp) || j.camp === camp) return;
    if (camp === 'zombie' && this.zombies().length >= this.placesZombies()) throw new Error(this.joueurs.length < 3 ? 'Il faut être au moins 3 pour avoir un zombie.' : 'Il faut garder au moins 2 fuyards, et 4 zombies au plus.');
    j.camp = camp; this.change();
  }
  get reglages() { return (this.evasion ||= { chasseurs: 4, niveau: 'adapte', contagion: false, tournent: false, tours: 3 }); }
  regler(o) {
    const r = this.reglages;
    if (this.phase === 'attente') {
      if ([0, 2, 3, 4].includes(o.chasseurs)) r.chasseurs = o.chasseurs;
      if (o.niveau in NIVEAUX || o.niveau === 'adapte') r.niveau = o.niveau;
      if ([1, 3, 5].includes(o.tours)) r.tours = o.tours;
      for (const k of ['contagion', 'tournent']) if (typeof o[k] === 'boolean') r[k] = o[k];
    }
    super.regler(o);
  }
  entrer(c) {
    if (!this.joueur(c.id) && this.joueurs.length >= JEUX.evasion.max) throw new Error('Le Labyrinthe se joue à 8 au maximum.');
    super.entrer(c);
  }
  ajouterBot(f) { if (this.joueurs.length >= JEUX.evasion.max) throw new Error('Le Labyrinthe se joue à 8 au maximum.'); super.ajouterBot(f); }
  sortir(id) {
    if (this.monde) this.monde.partir(id);
    super.sortir(id);
    if (this.phase === 'attente') while (this.zombies().length > this.placesZombies()) this.zombies().pop().camp = 'fuyard';
  }
  presence(id, oui) {
    const j = this.joueur(id); super.presence(id, oui);
    // Téléphone coupé : l'ordinateur prend le relais, et le joueur récupère son personnage en revenant.
    if (j && this.monde && !oui) this.monde.diriger(id, -1);
  }

  // ---------- déroulé ----------
  // Une erreur pendant la manche arrête la boucle, puis le salon passe à la manche suivante.
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.zombies().length > this.placesZombies()) throw new Error('Trop de zombies : il faut au moins 2 fuyards.');
    this.debut = Date.now(); this.manche = 0; this.nbCases = 0; this.score = {};
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { evasions: 0, prises: 0, pris: 0, cles: 0, liberes: 0, croques: 0 } });
    this.prochaine();
  }
  pression(ia) {
    const z = this.zombies().length; return pressionJuste(this.joueurs.length - z, z, ia) + this.ecart();
  }
  ecart() {
    const r = this.reglages.niveau; if (r in NIVEAUX) return NIVEAUX[r];
    // Adapté : on part doucement, d'après ce que les joueurs ont réussi lors des soirées passées, puis on suit la partie.
    const h = this.humains().filter((j) => j.camp !== 'zombie'), v = h.map((j) => { const e = j.profil.evasion; return e ? (e.reussites + 2) / (e.manches + 4) : 0.5; });
    const base = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0.5;
    return Math.max(-1.1, Math.min(0.7, -0.4 + (base - 0.5) * 1.4 + (this.elan || 0)));
  }
  prochaine() {
    if (this.joueurs.length < 2 || this.manche >= this.reglages.tours) return this.finir();
    this.manche++; this.evenements = []; this.verres = []; this.resultat = null;
    if (this.manche > 1 && this.reglages.tournent && this.zombies().length) { // les zombies passent la main aux suivants
      const camps = this.joueurs.map((j) => j.camp), n = this.zombies().length; this.joueurs.forEach((j, i) => { j.camp = camps[(i - n + camps.length * 4) % camps.length]; });
    }
    while (this.zombies().length > this.placesZombies()) this.zombies().pop().camp = 'fuyard';
    // Il faut au moins trois poursuivants, zombies compris, pour que la manche ait un enjeu.
    const ia = Math.max(this.reglages.chasseurs, 3 - this.zombies().length);
    this.monde = new Monde({ chasseursIA: ia, pression: this.pression(ia), contagion: this.reglages.contagion,
      joueurs: this.joueurs.map((j) => ({ id: j.id, role: j.camp === 'zombie' ? 'chasseur' : 'fuyard', ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; }, habitudes: j.profil.evasion && j.profil.evasion.virages })) });
    this.pf.evenement(this, { type: 'trame', raz: true });
    this.parole = this.manche === 1 ? `${s1(this.monde.clesTotal, 'clé')} à trouver, une seule sortie. Courez.` : 'Nouveau labyrinthe. Je me souviens de vos virages.';
    this.allerA('annonce', this.manche === 1 ? 9 : 6, this.jouer);
  }
  jouer() {
    this.allerA('jeu', DUREES[this.options.duree], () => { this.monde.conclure(true); this.battre(0); });
    this.lancerBoucle();
  }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    // Sous Windows, une minuterie de 50 ms peut en durer 62 : on avance du temps réellement écoulé.
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = [];
    this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); clearTimeout(this.minuteur); const cle = this.cle; this.minuteur = setTimeout(() => { if (this.cle === cle) this.proteger(this.compter); }, 1400 * TEMPO); this.phase = 'arret'; this.finA = null; return this.change(); }
    // L'état complet ne repart que si un camp, une vie ou la porte a changé ; le reste passe par les trames.
    if (ev.some(([t]) => ['pris', 'libre', 'sauve', 'porte'].includes(t))) this.change();
  }
  // Tout ce qui bouge, vingt fois par seconde, le plus court possible.
  trame(ev = []) {
    const m = this.monde, a = (x) => Math.round(x * 100);
    return { type: 'trame', m: m.n, t: Math.round(m.t * 1000), ev, c: m.cles, p: m.clesPrises, b: m.bonus.map((b) => [b.c, b.type]), a: m.appat ? m.appat.c : -1, g: a(m.gel), r: a(m.revanche),
      e: m.entites.map((e) => { const [x, y] = m.xy(e); return [a(x), a(y), e.dir, { actif: 0, pris: 1, sauve: 2, parti: 3 }[e.etat], (e.turbo > 0) | (e.bouclier << 1) | (e.cape > 0) << 2 | (e.assomme > 0) << 3 | (e.immunite > 0) << 4 | (e.role === 'chasseur') << 5, e.objet || 0, e.points, Math.ceil(e.recharge),
        e.monstre ? e.suite : e.voeu, e.etat !== 'actif' || m.fige(e) ? 0 : a(m.vitesse(e)), e.n, +!!(!e.monstre && e.ia())]; }) };
  }
  basculerPause() {
    if (this.phase === 'jeu' || (this.pause && this.pause.jeu)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); this.lancerBoucle(); }
      else { clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = { jeu: true, reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
      return this.change();
    }
    if (['annonce', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); }
      else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
      this.change();
    }
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // Ce qu'envoie la manette : { d, n } change de direction, { u } utilise le bonus ou bondit, { camp, id } choisit un camp.
  action(id, v) {
    if (!v || typeof v !== 'object' || !this.joueur(id)) return;
    if (v.camp) return this.camper(v.id === undefined ? id : v.id, v.camp, id);
    if (this.phase !== 'jeu' || this.pause) return;
    const j = this.joueur(id);
    if ([0, 1, 2, 3].includes(v.d) && Number.isInteger(v.n)) {
      // Deux requêtes peuvent se doubler sur le Wi-Fi : seule la plus récente compte.
      if (j.nManche === this.cle && v.n <= j.nGeste) return;
      j.nManche = this.cle; j.nGeste = v.n; this.monde.diriger(id, v.d, v.n);
    }
    if (v.u) this.monde.utiliser(id);
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, evasion = m.fini === 'evasion', lignes = {};
    // Avant de compter : le rang noté est celui que chacun voyait pendant la manche.
    for (const j of this.joueurs) { const e = m.entites.find((x) => x.id === j.id); if (e && j.camp !== 'zombie' && j.connecte) deciderTendance(this, j, 'virage', { gauche: e.virages[0], droite: e.virages[2] }); }
    for (const j of this.joueurs) {
      const e = m.entites.find((x) => x.id === j.id); if (!e) { lignes[j.id] = { texte: 'attendait la manche suivante', points: 0 }; continue; }
      const b = j.bilan ||= { evasions: 0, prises: 0, pris: 0, cles: 0, liberes: 0, croques: 0 }, fuyard = j.camp !== 'zombie', sauve = e.etat === 'sauve';
      b.evasions += +sauve; b.prises += e.prises; b.pris += e.captures || 0; b.cles += e.cles; b.liberes += e.liberes; b.croques += e.croques; b.frissons = (b.frissons || 0) + e.frissons; b.chasses = (b.chasses || 0) + !fuyard;
      j.pos += e.points;
      const faits = [e.cles && s1(e.cles, 'clé'), e.liberes && s1(e.liberes, 'libéré'), e.croques && s1(e.croques, 'chasseur') + ' croqué' + (e.croques > 1 ? 's' : ''), e.prises && s1(e.prises, 'prise')].filter(Boolean).join(', ');
      lignes[j.id] = { camp: fuyard ? 'fuyard' : 'zombie', ok: fuyard ? sauve : !evasion, points: e.points, texte: (fuyard ? sauve ? 'évadé' + (e.rang === 1 ? ' en premier' : '') : e.contamine ? 'contaminé' : 'attrapé' : evasion ? 'proies envolées' : 'chasse réussie') + (faits ? ' · ' + faits : '') };
      if (!j.bot && fuyard) {
        const p = j.profil.evasion ||= { manches: 0, reussites: 0, virages: [1, 1, 1] };
        p.manches = p.manches * 0.96 + 1; p.reussites = p.reussites * 0.96 + sauve;
        p.virages = p.virages.map((x, i) => Math.round((x * 0.9 + e.virages[i]) * 100) / 100);
        apprendre(j.profil, 'audace', Math.min(1, e.frissons / Math.max(4, m.t) * 4)); apprendre(j.profil, 'adresse', sauve ? 0.9 : Math.min(0.6, m.t / 120)); if (m.entites.some((x) => x.captures)) apprendre(j.profil, 'loyaute', e.liberes ? 1 : 0.4);
      }
    }
    // Le camp perdant paie : gorgées si l'hôte et le joueur l'ont accepté, mini-gage sinon.
    const places = classer(Object.fromEntries(this.joueurs.filter((j) => lignes[j.id].camp).map((j) => [j.id, lignes[j.id].points])));
    for (const id in places) lignes[id].place = places[id];
    this.evenements = []; this.verres = [];
    for (const j of this.joueurs) { const l = lignes[j.id]; if (l.camp && l.ok) j.serie = 0; if (l.camp && !l.ok && !j.bot && j.connecte) this.penaliser(j, l.camp === 'zombie' ? 'les proies ont filé' : 'attrapé'); }
    this.elan = Math.max(-0.5, Math.min(0.5, (this.elan || 0) + (evasion ? 0.18 : -0.18)));
    const fuyards = this.joueurs.filter((j) => lignes[j.id].camp === 'fuyard');
    this.resultat = { fini: m.fini, gagne: evasion, titre: evasion ? (m.sauves >= fuyards.length ? 'Évasion totale' : `${s1(m.sauves, 'évadé')} sur ${fuyards.length}`) : m.fini === 'temps' ? 'La porte s’est scellée' : 'Personne ne sort d’ici',
      sousTitre: this.remarque(), lignes };
    this.parole = this.resultat.titre + '.';
    this.sauver();
    this.allerA('bilan', this.manche >= this.reglages.tours ? 12 : 14, this.prochaine);
  }
  // Ce que les chasseuses ont vraiment retenu : l'Embusquée s'en sert à la manche suivante.
  remarque() {
    const l = this.humains().map((j) => { const p = j.profil.evasion; if (!p) return null; const [g, , d] = p.virages, n = g + d; return n < 6 ? null : { nom: j.nom, cote: g > d ? 'à gauche' : 'à droite', part: Math.round(Math.max(g, d) / n * 100) }; }).filter((x) => x && x.part >= 58).sort((a, b) => b.part - a.part);
    if (l.length) return `L’Embusquée a remarqué que ${l[0].nom} tourne ${l[0].cote} ${l[0].part} fois sur 100.`;
    return this.monde.fini === 'evasion' ? 'Les chasseuses courront plus vite la prochaine fois.' : 'Les chasseuses vous laisseront un peu plus d’air.';
  }
  lecon(j) {
    const b = j.bilan || {};
    if (b.liberes) return `n’abandonne personne : ${s1(b.liberes, 'libération')}`;
    if (b.prises) return `a attrapé ${s1(b.prises, 'fuyard')}`;
    if (b.evasions && !b.pris) return 'est insaisissable, jamais attrapé';
    if (b.evasions) return `s’est évadé ${b.evasions} fois`;
    if (b.cles) return `a trouvé ${s1(b.cles, 'clé')}, mais pas la sortie`;
    if (b.chasses) return 'a hanté les couloirs sans attraper personne';
    if (b.frissons >= 2) return `a senti le souffle des chasseuses pendant ${Math.round(b.frissons)} secondes`;
    return 'cherche encore la première clé';
  }
  finir() {
    clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null;
    const tri = [...this.joueurs].sort((a, b) => b.pos - a.pos); let place = 0;
    this.classement = tri.map((j, i) => {
      if (!i || j.pos !== tri[i - 1].pos) place = i + 1;
      const l = j.bot ? null : this.lecon(j);
      if (!j.bot) {
        j.profil.parties++; if (place === 1) j.profil.victoires++;
        j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length);
      }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    this.resultat = null; this.verres = []; this.parole = `${this.classement.filter((c) => c.place === 1).map((c) => c.nom).join(' et ')} gagne la partie !`;
    this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.elan = 0; this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const m = this.monde, moi = this.joueur(id), r = this.reglages;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.evasion.nom, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, evasion: r,
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: r.tours, parole: this.parole,
      humeur: this.phase === 'jeu' ? 'defi' : this.phase === 'annonce' ? 'bete' : null, lecture: this.lecture(),
      places: this.placesZombies(), verres: this.verres, offre: null, plafond: 10, regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, camp: j.camp || 'fuyard', gorgees: j.gorgees, trinque: this.trinque(j), pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, camp: moi.camp || 'fuyard' } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: m && ['annonce', 'jeu', 'arret'].includes(this.phase) ? { n: m.n, L: m.carte.L, H: m.carte.H, murs: [...m.carte.ouvert].map((x) => x.toString(16)).join(''), pieces: [...m.pieces].join(''), sortie: m.sortie, cles: m.clesTotal, duree: DUREES[this.options.duree], bonus: BONUS, persos: PERSOS.map(({ nom, couleur, texte }) => ({ nom, couleur, texte })),
        entites: m.entites.map((e) => ({ id: e.id, monstre: !!e.monstre, perso: e.perso })), trame: this.trame() } : null,
    };
  }
  lecture() {
    if (this.phase === 'annonce') return this.manche === 1 ? 'Le Labyrinthe. ' + JEUX.evasion.regle : `Manche ${this.manche}. ${this.parole}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => this.nom(v.id)); return `${this.resultat.titre}. ${b.length ? b.join(' et ') + (b.length > 1 ? ' boivent' : ' boit') + ' une gorgée. ' : ''}${this.resultat.sousTitre}`; }
    return this.phase === 'jeu' || this.phase === 'arret' ? '' : null;
  }
}

JEUX.evasion = {
  section: 'frissons', nom: 'Labyrinthe', accroche: 'Des clés à trouver, une seule sortie, quatre chasseuses IA. Filez, ou devenez le zombie.', duree: 'De 2 à 8, 3 à 10 min', max: 8, familles: [], classe: Evasion.prototype,
  regle: 'Ramassez toutes les clés pour ouvrir la sortie, puis courez-y. Un seul contact et vous êtes pris. Si tout le monde est pris, c’est perdu.',
};
