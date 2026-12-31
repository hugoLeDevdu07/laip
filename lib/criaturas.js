// Criaturas : un bruit ridicule au micro devient un monstre. On attaque en refaisant le cri du sien, on se défend en l'imitant, et le meilleur cri mord l'autre.
// Ici : le déroulé, le bestiaire de chacun, les mutations, les pénalités et ce que voient les écrans. Les règles du combat sont dans criaturas-monde.js, le bruit dans public/criaturas-voix.js.
import { classer, JEUX, Salon } from './salon.js';
import { decider, deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { DEPART, FINALE, Monde, PART, PLAFOND, refaire } from './criaturas-monde.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 'courte', normal: 'normale', long: 'longue' };
export const GARDE = 6; // les monstres qu'un joueur garde d'une soirée à l'autre : au septième, celui qui n'a pas joué depuis le plus longtemps s'en va
export const GREFFE = 0.3; // la part du cri remplacée quand un monstre mute
const TEINTES = ['#ff6b57', '#46c9ff', '#ffc93d', '#b78bff', '#4fe391', '#ff78c4', '#ff9d3c', '#5f82ff', '#c4ee4c', '#2fd0bd', '#e9a37c', '#e05670'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130, kg = (x) => `${Math.round(x)}\u00a0${Math.round(x) > 1 ? 'kilos' : 'kilo'}`, de = (nom) => (/^[aeiouàâäéèêëîïôöûüœæ]/i.test(nom) ? 'd’' : 'de ') + nom, s1 = (n, mot) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`;

export class Criaturas extends Salon {
  plein() { if (this.joueurs.length >= JEUX.criaturas.max) throw new Error('Criaturas se joue à 10 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  // Le monstre prend la couleur de son joueur : deux joueurs IA n'ont donc jamais la même.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.humains().map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  vif() { return ['cri', 'echo'].includes(this.phase); }
  absent(j) { return !j || j.bot || !j.connecte; } // le PC joue à sa place
  // On peut souffler à tout moment, même au milieu d'un cri : il se refait à la reprise.
  basculerPause() {
    if (this.pause) { const { reste, suite, a } = this.pause; this.depuis += Date.now() - a; this.minuter(reste / 1000 / TEMPO, suite); }
    else if (!['attente', 'fin'].includes(this.phase)) { clearTimeout(this.minuteur); this.pause = { reste: Math.max(300, this.finA - Date.now()), suite: this.suite, a: Date.now() }; }
    this.change();
  }
  // Le bestiaire : relu à chaque partie, et nettoyé de ce qu'une vieille version aurait laissé.
  dossier(j) { const d = (j.profil.criaturas ||= { parties: 0, victoires: 0, monstres: [] }); if (!Array.isArray(d.monstres)) d.monstres = []; return d; }
  bestiaire(j) { return this.dossier(j).monstres.map((m) => ({ m, genes: G.valider(m.genes), cri: V.decoder(m.cri) })).filter((x) => x.genes && x.cri); }

  // ---------- naître ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut être au moins 2 monstres. Ajoute un joueur IA.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    Object.assign(this, { debut: Date.now(), manche: 0, monde: null, duel: null, naissance: null, nid: null, mutations: null, resultat: null, offre: null, verres: [], evenements: [], classement: null, meilleur: null, meute: null });
    for (const j of this.joueurs) Object.assign(j, { pos: DEPART, bete: null, prevu: null, refaits: 0, kiloAvant: DEPART });
    this.parole = 'Prépare ta voix.'; this.allerA('atelier', this.humains().some((j) => this.dossier(j).monstres.length) ? 40 : 50, this.accoucher);
  }
  // Un joueur IA d'abord, s'il y en a : il montre comment ça marche. Puis chacun son tour. Les autres joueurs IA naissent tous ensemble à la fin.
  accoucher() {
    const bots = this.joueurs.filter((j) => j.bot), demo = bots.shift(); this.file = [...(demo ? [demo.id] : []), ...this.humains().filter((j) => j.connecte).map((j) => j.id)]; this.troupe = [...bots.map((j) => j.id), ...this.humains().filter((j) => !j.connecte).map((j) => j.id)]; this.rang = 0; this.combien = this.file.length; this.suivant();
  }
  prises() { return this.joueurs.filter((j) => j.bete).map((j) => j.bete.genes.famille); }
  noms() { return this.joueurs.filter((j) => j.bete).map((j) => j.bete.genes.nom); }
  suivant() {
    let j = null; while (this.file.length && !(j = this.joueur(this.file.shift()))) { /* quelqu'un est parti */ } this.nid = null;
    if (!j) return this.meuteArrive(); this.rang++;
    const vieux = j.prevu && !j.bot && this.bestiaire(j).find((x) => x.m.id === j.prevu);
    if (vieux) { j.bete = this.reveiller(vieux); this.nid = { id: j.id, etape: 'retour', cri: vieux.m.cri, legende: G.legende(vieux.cri, vieux.genes) }; this.parole = `${j.bete.genes.nom} est de retour`; return this.allerA('naissance', 5.5 + V.duree(vieux.cri), this.suivant); }
    if (this.absent(j)) return this.inventer(j); this.nid = { id: j.id, etape: 'bruit' }; this.parole = `${j.nom}, fais un bruit ridicule`; this.allerA('naissance', 20, () => this.inventer(this.joueur(j.id)));
  }
  // Un joueur IA fait son bruit devant tout le monde. Quelqu'un qui n'ose pas en reçoit un aussi.
  inventer(j) {
    if (!j) return this.suivant(); let c; do c = G.inventer(Math.random); while (this.absent(j) && this.prises().includes(G.famille(V.traits(c))) && Math.random() < 0.7);
    this.nid = { id: j.id, etape: 'bruit', cri: V.coder(c), muet: !this.absent(j) }; this.parole = this.nid.muet ? `${j.nom} n’a pas osé` : `${j.nom} fait son bruit`; this.allerA('naissance', V.duree(c) + 1.1, () => this.eclore(this.joueur(j.id), c));
  }
  eclore(j, c) {
    if (!j) return this.suivant(); j.bete = null; const genes = G.naitre(c, { prises: this.prises(), noms: this.noms() }), code = V.coder(c); j.bete = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, genes, cri: V.decoder(code), code, neuf: true, soirees: 0 };
    this.nid = { id: j.id, etape: 'eclot', cri: code, legende: G.legende(c, genes), refaire: !this.absent(j) && !j.refaits }; this.parole = genes.nom; this.allerA('naissance', (this.absent(j) ? 5 : 6.5) + V.duree(c), this.suivant);
  }
  reveiller(x) { return { id: x.m.id, genes: x.genes, cri: x.cri, code: x.m.cri, soirees: x.m.soirees || 0, mutation: (x.m.mutations || []).at(-1) || null }; }
  meuteArrive() {
    const l = this.troupe.map((id) => this.joueur(id)).filter(Boolean); this.troupe = []; if (!l.length) return this.combattre();
    for (const j of l) { let c = null; for (let i = 0; i < 6 && (!c || this.prises().includes(G.famille(V.traits(c)))); i++) c = G.inventer(Math.random); const code = V.coder(c); j.bete = { id: 'm' + Math.random().toString(36).slice(2, 8), genes: G.naitre(c, { prises: this.prises(), noms: this.noms() }), cri: V.decoder(code), code, neuf: true, soirees: 0 }; }
    this.meute = l.map((j) => j.id); this.nid = null; this.parole = l.length > 1 ? 'Les autres arrivent' : `${l[0].bete.genes.nom} arrive`; this.allerA('meute', 4 + l.length * 0.7, this.combattre);
  }

  // ---------- se battre ----------
  combattre() {
    this.meute = this.nid = null; for (const j of this.humains()) if (j.bete) this.ranger(j); this.sauver();
    const l = this.joueurs.filter((j) => j.bete); if (l.length < 2) return this.finir();
    this.monde = new Monde({ duree: DUREES[this.options.duree] || 'normale', joueurs: l.map((j) => ({ id: j.id, monstre: { nom: j.bete.genes.nom, genes: j.bete.genes, cri: j.bete.cri }, maladresse: 1.3 - 0.55 * j.profil.traits.adresse.v })) }); this.ouvrirManche();
  }
  // Le monstre entre au bestiaire dès sa naissance : quitter la partie ne le perd pas.
  ranger(j) {
    const d = this.dossier(j), b = j.bete; let m = d.monstres.find((x) => x.id === b.id); if (!m) d.monstres.push((m = { id: b.id, ne: Date.now(), soirees: 0, combats: 0, gagnes: 0, mutations: [] })); Object.assign(m, { nom: b.genes.nom, genes: b.genes, cri: b.code, vu: Date.now() });
    if (d.monstres.length > GARDE) d.monstres = [...d.monstres].sort((x, y) => (y.vu || 0) - (x.vu || 0)).slice(0, GARDE); return m;
  }
  ouvrirManche() {
    this.verres = []; this.evenements = []; this.offre = null; this.duel = null; this.resultat = null; const m = this.monde; m.ouvrir(); this.manche = m.manche + 1; for (const j of this.joueurs) j.kiloAvant = j.pos;
    this.parole = m.finale() ? (this.manche < m.manches ? 'Avant-dernière manche' : 'Dernière manche') + ' : tout vaut une fois et demie' : 'Qui va manger qui ?'; this.allerA('choix', this.manche === 1 ? 34 : 24, this.fermerChoix); const cle = this.cle;
    for (const id of m.qui) { const j = this.joueur(id); if (this.absent(j)) this.plusTard((1200 + Math.random() * 4200) * TEMPO, () => this.proteger(() => { if (this.cle !== cle || !this.joueur(id) || m.choix[id]) return; m.auto(id, j.profil.traits.audace.v); this.toutChoisi(); this.change(); })); }
  }
  choisir(id, v) {
    const m = this.monde, j = this.joueur(id); if (this.phase !== 'choix' || !m || !j) return; const libres = m.qui.includes(id) ? m.libres(id) : [], cartes = m.cartes[id], cible = libres.find((x) => String(x) === String(v.cible)); if (cible === undefined || !m.choisir(id, cible, v.forme)) return;
    deciderQui(this, j, 'proie', libres.map((x) => this.joueur(x)).filter(Boolean), this.joueur(cible)); decider(this, j, 'mise', cartes.map((k) => (k === 'normal' ? 'simple' : V.FORMES[k].fois === 2 ? 'double' : 'moyenne')), v.forme === 'normal' ? 'simple' : V.FORMES[v.forme].fois === 2 ? 'double' : 'moyenne');
    apprendre(j.profil, 'audace', { 1: 0.2, 1.5: 0.6, 2: 0.95 }[V.FORMES[v.forme].fois]); this.toutChoisi(); this.change();
  }
  toutChoisi() { if (this.phase === 'choix' && this.monde.qui.every((id) => this.monde.choix[id])) this.minuter(0.9, this.fermerChoix); }
  fermerChoix() {
    const m = this.monde; for (const id of m.qui) { const c = m.choix[id]; if (c && !m.de_(c.cible)) delete m.choix[id]; if (!m.choix[id]) { const j = this.joueur(id); if (j) m.auto(id, j.profil.traits.audace.v); } } m.fermer(); this.rangDuel = -1; this.duelSuivant();
  }
  duelSuivant() {
    const m = this.monde; do this.rangDuel++; while (m.duels[this.rangDuel] && !(this.joueur(m.duels[this.rangDuel].a) && this.joueur(m.duels[this.rangDuel].b) && m.de_(m.duels[this.rangDuel].a) && m.de_(m.duels[this.rangDuel].b))); const d = this.duel = m.duels[this.rangDuel]; if (!d) return this.compter();
    d.code = V.coder(d.modele); d.codes = {}; d.votes = {}; d.tour = null; this.parole = `${this.monstre(d.a)} attaque ${this.monstre(d.b)}`;
    // Le monstre qui attaque pousse d'abord son cri : tout le monde sait ce qu'il faut refaire, celui qui se défend compris.
    this.allerA('face', 3 + V.duree(d.modele), () => this.faireCrier('a'));
  }
  monstre(id) { const j = this.joueur(id); return j && j.bete ? j.bete.genes.nom : '?'; }
  // C'est à toi. On pousse un bouton, on crie, on relâche : le temps part donc du vrai cri, et pas de la voix d'un voisin.
  faireCrier(cote) {
    const d = this.duel, id = d[cote], j = this.joueur(id); if (!j) return this.duelSuivant(); d.tour = id; this.parole = cote === 'a' ? `${j.nom}, refais ton cri` : `${j.nom}, imite-le`;
    const suite = cote === 'a' ? () => this.faireCrier('b') : this.ecouter; this.suiteCri = suite;
    if (this.absent(j)) { const c = refaire(d.modele, this.monde.de_(id).maladresse * (cote === 'a' ? 0.88 : 1) * Math.exp((Math.random() + Math.random() + Math.random() - 1.5) * 0.8), Math.random); d.codes[id] = V.coder(c); this.retenir(id, this.monde.noter(d, id, c), d.codes[id]); return this.allerA(cote === 'a' ? 'cri' : 'echo', V.duree(c) + 1, suite); }
    this.allerA(cote === 'a' ? 'cri' : 'echo', 9 + V.duree(d.modele), () => { this.monde.noter(d, id, null); this.parole = 'Pas un son.'; suite.call(this); });
  }
  recevoirCri(id, v) {
    const c = V.decoder(v.c); if (!c || this.pause) return;
    if (this.phase === 'naissance' && this.nid && this.nid.id === id && this.nid.etape === 'bruit' && !this.nid.cri) return this.eclore(this.joueur(id), V.duree(c) > V.LONG + 0.05 ? V.etirer(c, V.LONG / V.duree(c)) : c);
    const d = this.duel; if (!['cri', 'echo'].includes(this.phase) || !d || d.tour !== id || d.codes[id]) return; const r = this.monde.noter(d, id, c, v.doigt === true), j = this.joueur(id); d.codes[id] = v.c; apprendre(j.profil, 'adresse', r.note / 100);
    this.retenir(id, r, v.c); this.minuter(0.7, this.suiteCri); this.change();
  }
  // Le cri de la soirée : le mieux refait de tous, joueurs IA compris, pour ne jamais contredire le tableau de la fin.
  retenir(id, r, code) { if (!this.meilleur || r.note > this.meilleur.note) this.meilleur = { id, note: r.note, code, forme: this.duel.forme, bete: this.duel.a }; }
  // Qui l'a mieux fait ? Ceux qui n'ont pas crié votent, avant que l'oreille ne donne ses notes.
  jures() { const d = this.duel; return this.monde.j.map((x) => x.id).filter((id) => id !== d.a && id !== d.b && this.joueur(id)); }
  ecouter() {
    const l = this.jures(), h = l.map((id) => this.joueur(id)).filter((j) => !this.absent(j)), d = this.duel; this.parole = 'Qui l’a mieux fait ?'; d.tour = null; const ecart = d.notes[d.a].note - d.notes[d.b].note;
    for (const id of l) if (this.absent(this.joueur(id))) d.votes[id] = Math.random() < 1 / (1 + Math.exp(-ecart / 14)) ? d.a : d.b; this.allerA('vote', h.length ? 7 : 1.8, this.trancher);
  }
  voter(id, pour) {
    const d = this.duel; if (this.phase !== 'vote' || !d || !this.jures().includes(id) || d.votes[id] !== undefined) return; const c = [d.a, d.b].find((x) => String(x) === String(pour)); if (c === undefined) return; d.votes[id] = c; decider(this, this.joueur(id), 'oreille', ['premier', 'second'], c === d.a ? 'premier' : 'second');
    if (this.jures().every((x) => d.votes[x] !== undefined || this.absent(this.joueur(x)))) this.minuter(0.5, this.trancher); this.change();
  }
  trancher() {
    const d = this.duel, i = this.monde.juger(d, d.votes); for (const x of this.monde.j) { const j = this.joueur(x.id); if (j) j.pos = x.masse; }
    this.parole = i.gagnant ? `${this.monstre(i.gagnant)} mange ${kg(i.kilos)} ${de(this.monstre(i.perdant))}` : 'Égalité : chacun garde ses kilos'; this.allerA('verdict', i.gagnant ? 6 : 4, this.duelSuivant);
  }
  // Une manche finit par une seule pénalité : qui a perdu le plus de kilos, s'il est seul dans ce cas.
  compter() {
    this.duel = null; const l = this.joueurs.filter((j) => j.bete).map((j) => ({ j, d: Math.round((j.pos - j.kiloAvant) * 10) / 10 })), tri = [...l].sort((a, b) => a.d - b.d), pire = tri[0]; this.verres = []; this.evenements = [];
    if (pire && pire.d <= -5 && !(tri[1] && tri[1].d === pire.d)) this.penaliser(pire.j, `${pire.j.bete.genes.nom} a perdu ${kg(-pire.d)}`); const mieux = tri.at(-1); if (mieux && mieux.d > 0) mieux.j.serie = 0;
    this.resultat = { lignes: Object.fromEntries(l.map((x) => [x.j.id, { gain: x.d, ok: x.d >= 0 }])), pire: pire && pire.d < 0 ? pire.j.id : null, mieux: mieux && mieux.d > 0 ? mieux.j.id : null }; this.parole = mieux && mieux.d > 0 ? `${mieux.j.bete.genes.nom} prend ${kg(mieux.d)}` : 'Personne n’a rien pris';
    const encore = this.monde.suivante(); this.allerA('bilan', 9, encore ? this.ouvrirManche : this.muter);
  }

  // ---------- la fin de la soirée ----------
  // Chaque monstre garde un morceau de celui qu'il a le plus mangé : la fin de son cri, et un organe. C'est tout : il pèsera cent kilos la prochaine fois, comme les autres.
  muter() {
    this.verres = []; this.evenements = []; this.resultat = null; this.mutations = []; const places = classer(Object.fromEntries(this.monde.j.map((x) => [x.id, x.masse])));
    for (const j of this.humains()) {
      const x = this.monde.de_(j.id); if (!x || !j.bete) continue; const autre = this.monde.souvenir(j.id), m = this.ranger(j); m.soirees++; m.combats += x.attaques + x.defenses; m.gagnes += x.gagnes; j.bete.soirees = m.soirees; if (!autre) continue; const a = this.joueur(autre.id); if (!a || !a.bete) continue;
      const g = G.muter(j.bete.genes, a.bete.genes, this.teinte(a), Math.random), c = V.greffer(j.bete.cri, a.bete.cri, GREFFE), code = V.coder(c), texte = `${g.texte} et la fin du cri ${de(a.bete.genes.nom)}`;
      m.genes = g.genes; m.cri = code; m.mutations = [...(m.mutations || []), { quoi: g.quoi, texte, de: a.bete.genes.nom, quand: Date.now() }].slice(-8); this.mutations.push({ id: j.id, genes: g.genes, cri: code, texte, quoi: g.quoi, de: a.id, soirees: m.soirees });
    }
    const la = this.humains().filter((j) => j.connecte && j.bete), roi = this.monde.classement()[0], j = roi && this.joueur(roi.id); if (j && !j.bot && j.connecte && la.length >= 3 && Object.values(places).filter((p) => p === 1).length === 1) this.offre = { id: j.id };
    this.parole = j ? `${j.bete.genes.nom} règne sur l’arène, avec ${kg(j.pos)}` : 'L’arène se vide'; this.sauver(); this.allerA('mutation', 20 + Math.min(12, this.mutations.length * 2), this.finir);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'mutation' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c); o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  lecon(j) {
    const x = this.monde && this.monde.de_(j.id); if (!x || !j.bete) return 'a regardé les autres se manger'; const nom = j.bete.genes.nom, haut = Math.max(0, ...x.notes), proie = Object.entries(x.manges).sort((a, b) => b[1] - a[1])[0];
    if (haut >= 85) return `${nom} a fait un cri à ${haut} sur 100`; if (proie && proie[1] >= 25) return `${nom} a mangé ${kg(proie[1])} ${de(this.monstre(this.joueurs.find((y) => String(y.id) === proie[0])?.id))}`;
    if (x.miettes >= 6) return `a ramassé ${kg(x.miettes)} de miettes à l’oreille`; if (!x.gagnes) return `${nom} n’a mordu personne`; return `${nom} a gagné ${s1(x.gagnes, 'duel')}`;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); this.pause = null; this.oublierReprise(); this.offre = null; this.verres = []; this.duel = null; this.nid = null; this.meute = null;
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.bete ? Math.round(j.pos * 10) : -1])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = this.lecon(j), place = places[j.id]; if (!j.bot && j.bete) { const d = this.dossier(j); d.parties++; if (place === 1) d.victoires++; j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: Math.round(j.bete ? j.pos : 0), place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const p = this.classement[0], q = p && this.joueur(p.id); this.parole = q && q.bete ? `${q.bete.genes.nom} a mangé tout le monde` : 'L’arène est vide'; this.allerA('fin', 900, this.fermer);
  }
  rejouer() { if (this.phase === 'fin') { this.monde = this.mutations = this.meilleur = this.resultat = null; for (const j of this.joueurs) j.bete = j.prevu = null; } super.rejouer(); }

  // ---------- arrivées, départs, gestes ----------
  sortir(id) {
    const dedans = !['attente', 'fin'].includes(this.phase) && !!this.joueur(id), phase = this.phase, d = this.duel; if (this.offre && this.offre.id === id) this.offre = null; if (dedans && this.monde) this.monde.partir(id); super.sortir(id); if (!dedans || !this.humains().length || this.phase === 'fin') return;
    if (this.monde) { for (const x of this.monde.j) { const j = this.joueur(x.id); if (j) j.pos = x.masse; } if (this.monde.j.length < 2) return this.finir(); }
    if (phase === 'naissance' && this.nid && this.nid.id === id) this.suivant(); else if (phase === 'choix') this.toutChoisi(); else if (d && (d.a === id || d.b === id) && ['face', 'cri', 'echo', 'vote'].includes(phase)) this.duelSuivant(); else if (phase === 'vote' && this.jures().every((x) => d.votes[x] !== undefined)) this.minuter(0.5, this.trancher);
  }
  // On réagit aussi quand un monstre éclot et quand il mord. Pas celui qui choisit encore de garder le sien.
  momentsReaction() { return ['verdict', 'bilan', 'mutation', 'fin']; }
  peutReagir(id) { const n = this.nid; return super.peutReagir(id) || (this.phase === 'naissance' && !this.pause && !!this.joueur(id) && !!n && n.etape !== 'bruit' && n.id !== id); }
  presence(id, oui) { const j = this.joueur(id); if (!j || j.connecte === oui) return; j.connecte = oui; if (this.phase === 'atelier' && !this.pause) this.toutPret(); this.change(); }
  // Dans l'atelier : { a: 'prendre', m } un monstre d'une autre soirée, ou rien pour un nouveau ; puis « prêt ». { a: 'flux', d } le cri pendant qu'il sort, { a: 'cri', c } le cri entier, { a: 'choix' }, { a: 'vote' }, { a: 'refaire' }, { a: 'garder' }.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.pause) return; const j = this.joueur(id); if (!j) return;
    if (v.a === 'prendre' && this.phase === 'atelier') { j.prevu = typeof v.m === 'string' && this.dossier(j).monstres.some((m) => m.id === v.m) ? v.m : null; return this.change(); }
    if (v.a === 'cri') return this.recevoirCri(id, v);
    // Le cri part par petits bouts pendant qu'il sort : la télé fait bouger la gueule du monstre, ou gonfle la boue de l'œuf, sans attendre la fin.
    if (v.a === 'flux') { const actif = this.phase === 'naissance' ? this.nid && this.nid.etape === 'bruit' && this.nid.id : this.vif() && this.duel && this.duel.tour; if (actif === id && typeof v.d === 'string' && v.d.length <= 13 * 24 && /^[#-[\]-~]*$/.test(v.d) && Number.isInteger(v.n)) this.pf.evenement(this, { type: 'trame', k: this.cle, id, n: v.n, d: v.d }, this.social()); return; }
    if (v.a === 'choix') return this.choisir(id, v); if (v.a === 'vote') return this.voter(id, v.pour);
    if (v.a === 'refaire' && this.phase === 'naissance' && this.nid && this.nid.id === id && this.nid.etape === 'eclot' && !j.refaits) { j.refaits++; j.bete = null; this.nid = { id, etape: 'bruit', encore: true }; this.parole = `${j.nom} recommence`; return this.allerA('naissance', 18, () => this.inventer(this.joueur(id))); }
    if (v.a === 'garder' && this.phase === 'naissance' && this.nid && this.nid.id === id && this.nid.etape !== 'bruit' && !this.nid.garde) { this.nid.garde = true; this.nid.refaire = false; this.minuter(Math.max(0.3, 3.6 - (Date.now() - this.depuis) / 1000 / TEMPO), this.suivant); this.change(); }
  }
  toutPret() { if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); return true; } return false; }
  pret(id) { if (!['atelier', 'bilan', 'mutation'].includes(this.phase) || this.pause || !this.joueur(id) || (this.phase === 'mutation' && this.offre && !this.offre.cible)) return; this.prets.add(id); if (!this.toutPret()) this.change(); }

  // ---------- ce que voient les écrans ----------
  // Les notes d'un duel ne sortent qu'au verdict : un vote se fait à l'oreille.
  vueDuel(id) {
    const d = this.duel, v = this.phase === 'verdict'; if (!d) return null; return { n: this.rangDuel + 1, total: this.monde.duels.length, a: d.a, b: d.b, forme: d.forme, fois: d.fois, modele: d.code, tour: d.tour, codes: d.codes, jures: this.phase === 'vote' ? this.jures() : [], votes: Object.keys(d.votes).length, voix: v ? d.votes : null, monVote: id && d.votes[id] !== undefined ? d.votes[id] : null, issue: v ? d.issue : null, notes: v ? d.notes : null };
  }
  vue(id) {
    const moi = this.joueur(id), m = this.monde, p = this.phase, jeu = !['attente', 'fin'].includes(p), tv = !moi, places = m ? classer(Object.fromEntries(m.j.map((x) => [x.id, x.masse]))) : {};
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.criaturas.nom, min: 2, phase: p, cle: this.cle || 0, hote: this.hote, options: this.options, reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: m ? m.manches : 0, finale: !!m && m.finale() && ['choix', 'face', 'cri', 'echo', 'vote', 'verdict'].includes(p),
      parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })), micro: jeu,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, mouvement: j.bot || !!j.mouvement, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)), victoires: (j.profil.criaturas || {}).victoires || 0,
        monstre: j.bete && !(p === 'naissance' && this.nid && this.nid.id === j.id && this.nid.etape === 'bruit') ? { nom: j.bete.genes.nom, genes: j.bete.genes, soirees: j.bete.soirees, mutation: j.bete.mutation || null, ...(tv || j === moi ? { cri: j.bete.code } : {}) } : null, place: places[j.id] || null })),
      moi: moi ? { id, prevu: moi.prevu || null, monstres: ['attente', 'atelier'].includes(p) && !moi.bot ? this.bestiaire(moi).sort((a, b) => (b.m.vu || 0) - (a.m.vu || 0)).map((x) => ({ id: x.m.id, nom: x.genes.nom, genes: x.genes, cri: x.m.cri, soirees: x.m.soirees || 0, combats: x.m.combats || 0, gagnes: x.m.gagnes || 0, mutations: (x.m.mutations || []).map((y) => y.texte) })) : [] } : null,
      naissance: p === 'naissance' && this.nid ? { ...this.nid, rang: this.rang, combien: this.combien } : null, meute: p === 'meute' ? this.meute : null,
      choix: p === 'choix' && m ? { qui: m.qui, faits: m.qui.filter((x) => m.choix[x]), limite: m.limite, visees: Object.fromEntries(m.j.map((x) => [x.id, m.visees(x.id)])), part: [PART.mini, PART.maxi, PLAFOND], cartes: moi && m.qui.includes(id) ? m.cartes[id] : null, mien: moi ? m.choix[id] || null : null } : null,
      duel: this.vueDuel(id), resultat: p === 'bilan' ? this.resultat : null, mutations: p === 'mutation' ? this.mutations : null, meilleur: ['mutation', 'fin'].includes(p) ? this.meilleur : null, classement: p === 'fin' ? this.classement : null, fois: FINALE,
    };
  }
  humeur() { const p = this.phase; return p === 'atelier' || p === 'choix' || p === 'bilan' ? 'plateau' : ['naissance', 'meute'].includes(p) ? 'bete' : ['face', 'cri', 'echo', 'vote', 'verdict'].includes(p) ? 'defi' : p === 'mutation' || p === 'fin' ? 'fin' : null; }
  lecture() {
    const p = this.phase, d = this.duel, n = this.nid;
    if (p === 'atelier') return 'Fais un bruit ridicule, et il devient un monstre. Grave, il est lourd. Aigu, il a des ailes. Long, il a dix pattes.';
    if (p === 'naissance' && n) return n.etape === 'bruit' && !n.cri ? this.parole + '.' : ''; // à l'éclosion, l'écran parle lui-même, une fois le cri fini
    if (p === 'choix') return this.manche === 1 ? 'Choisis ta proie. Pour l’attaquer, tu refais ton cri. Elle devra t’imiter. Le meilleur cri mord l’autre.' : this.parole + '.';
    if (p === 'face' && d) return `${this.parole}${d.forme === 'normal' ? '' : `, ${V.FORMES[d.forme].nom.toLowerCase()}`}.`;
    if (p === 'verdict' || p === 'mutation') return this.parole + '.';
    if (p === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.parole}. ${b.length ? b.join(', ') + '.' : ''}`; }
    if (p === 'fin') return this.parole + '.'; return p === 'attente' ? null : '';
  }
}

JEUX.criaturas = {
  section: 'action', nom: 'Criaturas', icone: '🐸', accroche: 'Fais un bruit ridicule au micro : il devient un monstre. Grave, il est lourd ; aigu, il vole ; long, il a dix pattes. Vos monstres se battent avec vos vrais cris, et reviennent aux soirées suivantes, en ayant muté.', duree: 'De 2 à 10, 5 à 11 min', min: 2, max: 10, musique: 'surprise', familles: [], classe: Criaturas.prototype,
  regle: 'Ton bruit fait ton monstre, et son cri devient ton arme. Pour attaquer, refais-le ; ta proie doit l’imiter. Même cri pour les deux, une seule oreille pour juger : le meilleur mord l’autre et prend ses kilos. Une voix grave et une voix aiguë partent à égalité, et aucun bruit ne vaut mieux qu’un autre. Le plus lourd à la fin a gagné.',
};
