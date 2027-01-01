// Criaturas : un bruit ridicule au micro devient un monstre. À chaque assaut, tout le monde refait le même cri en même temps, chacun sur sa proie, et le cri le plus ressemblant mord l'autre.
// Aucun vote : seule la ressemblance mesurée décide. Aucun tour : personne n'attend le sien, de la naissance au dernier assaut.
// Ici : le déroulé, le bestiaire de chacun, les mutations, les pénalités et ce que voient les écrans. Les règles de la mêlée sont dans criaturas-monde.js, le bruit dans public/criaturas-voix.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { DEPART, emprunte, FINALE, MAIGRE, Monde, PART, refaire } from './criaturas-monde.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, TEMPO = +process.env.PARTY_TEMPO || 1, DUREES = { court: 'courte', normal: 'normale', long: 'longue' };
export const GARDE = 6; // les monstres qu'un joueur garde d'une soirée à l'autre : au septième, celui qui n'a pas joué depuis le plus longtemps s'en va
export const ESSAIS = 4; // combien de bruits on peut essayer avant de garder son monstre
export const GREFFE = 0.3; // la part du cri remplacée quand un monstre mute
const TEINTES = ['#ff6b57', '#46c9ff', '#ffc93d', '#b78bff', '#4fe391', '#ff78c4', '#ff9d3c', '#5f82ff', '#c4ee4c', '#2fd0bd', '#e9a37c', '#e05670', '#f4efe2', '#9a6cff', '#a9b4c9', '#b98a4a'];
const ecart = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0), kg = (x) => `${Math.round(x)}\u00a0${Math.round(x) > 1 ? 'kilos' : 'kilo'}`, de = (nom) => (/^[aeiouàâäéèêëîïôöûüœæ]/i.test(nom) ? 'd’' : 'de ') + nom, s1 = (n, mot) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`;

// Le niveau d'un cri, en décibels, et celui que ce téléphone entend d'habitude quand son joueur crie : la médiane de ses derniers cris.
const niveau = (c) => c.force * 40 - 46, habitude = (l) => (l.length ? [...l].slice(-5).sort((a, b) => a - b)[Math.min(4, l.length - 1) >> 1] : null);
export const VAGUE = 1.5; // à l'écran, une vague de morsures toutes les secondes et demie

export class Criaturas extends Salon {
  plein() { if (this.joueurs.length >= JEUX.criaturas.max) throw new Error('Criaturas se joue à 10 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  // Le monstre prend la couleur de son joueur. Un joueur IA prend la première qui ne ressemble à aucune autre, ou la moins ressemblante, et la garde jusqu'à la fin, même si quelqu'un s'en va.
  teinte(j) {
    if (!j.bot) return j.couleur; if (j.teinte && this.phase !== 'attente') return j.teinte; const pris = this.humains().map((x) => x.couleur);
    for (const b of this.joueurs.filter((x) => x.bot)) { const loin = (c) => Math.min(...pris.map((p) => ecart(p, c)), 999), c = TEINTES.find((x) => loin(x) >= 110) || TEINTES.reduce((a, x) => (loin(x) > loin(a) ? x : a)); b.teinte = c; pris.push(c); } return j.teinte || j.couleur;
  }
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  vif() { return this.phase === 'cri' && this.attendus().length > 0; }
  absent(j) { return !j || j.bot || !j.connecte; } // le PC joue à sa place
  // On peut souffler à tout moment, même au milieu d'un cri : il se refait à la reprise, avec le temps qu'il faut. Un cri fini juste avant compte, même s'il arrive pendant la pause.
  basculerPause() {
    if (this.pause) {
      const { reste, suite, a } = this.pause, tous = this.phase === 'cri' && !this.attendus().length; this.depuis += Date.now() - a; this.minuter(tous ? 0.6 : reste / 1000 / TEMPO, tous ? this.mordre : suite); if (this.phase === 'atelier') this.toutPret();
    } else if (!['attente', 'fin'].includes(this.phase)) { clearTimeout(this.minuteur); this.pause = { reste: Math.max(300, this.refaisable() * 1000 * TEMPO, this.finA - Date.now()), suite: this.suite, a: Date.now() }; }
    this.change();
  }
  // La pause efface le cri commencé : les secondes qu'il faut au moins laisser pour le refaire.
  refaisable() { return this.phase === 'cri' && this.attendus().length ? 4 + V.duree(this.monde.a.modele) : this.phase === 'atelier' && this.humains().some((j) => j.connecte && !j.bete) ? 8 : 0; }
  // Le bestiaire : relu à chaque partie, et nettoyé de ce qu'une vieille version aurait laissé.
  dossier(j) { const d = (j.profil.criaturas ||= { parties: 0, victoires: 0, monstres: [] }); if (!Array.isArray(d.monstres)) d.monstres = []; return d; }
  bestiaire(j) { return this.dossier(j).monstres.map((m) => ({ m, genes: G.valider(m.genes), cri: V.decoder(m.cri) })).filter((x) => x.genes && x.cri); }

  // ---------- naître ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut être au moins 2 monstres. Ajoute un joueur IA.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    Object.assign(this, { debut: Date.now(), manche: 0, monde: null, parade: null, mutations: null, resultat: null, offre: null, verres: [], evenements: [], classement: null, meilleur: null });
    for (const j of this.joueurs) Object.assign(j, { pos: DEPART, bete: null, prevu: null, essais: 0, niveaux: [], kiloAvant: DEPART });
    this.parole = 'Fais un bruit ridicule.'; this.allerA('atelier', this.humains().some((j) => this.dossier(j).monstres.length) ? 80 : 70, this.defiler);
  }
  prises() { return this.joueurs.filter((j) => j.bete).map((j) => j.bete.genes.famille); }
  noms() { return this.joueurs.filter((j) => j.bete).map((j) => j.bete.genes.nom); }
  // Tout le monde naît en même temps, chacun sur son téléphone et à son rythme : un bruit, un monstre, et l'on garde ou l'on recommence.
  eclore(j, c) {
    j.bete = null; j.prevu = null; const code = V.coder(c), genes = G.naitre(c, { prises: this.prises(), noms: this.noms() }); j.bete = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, genes, cri: V.decoder(code), code, neuf: true, soirees: 0 };
  }
  // Un joueur IA, quelqu'un qui n'a pas osé ou qui n'est plus là : il reçoit un bruit au hasard, d'une famille encore libre si possible.
  inventer(j) { let c = null; for (let i = 0; i < 6 && (!c || this.prises().includes(G.famille(V.traits(c)))); i++) c = G.inventer(Math.random); this.eclore(j, c); }
  reveiller(x) { return { id: x.m.id, genes: x.genes, cri: x.cri, code: x.m.cri, soirees: x.m.soirees || 0, mutation: (x.m.mutations || []).at(-1) || null }; }
  prendre(j, m) {
    const x = typeof m === 'string' && this.bestiaire(j).find((y) => y.m.id === m); this.prets.delete(j.id); if (x) { if (!j.prevu) j.neuve = j.bete; j.prevu = m; j.bete = this.reveiller(x); } else if (j.prevu) { j.prevu = null; j.bete = j.neuve || null; }
  }
  // La parade : ils sortent de la boue l'un après l'autre, vite, et poussent leur cri. Tout le monde découvre tout le monde.
  defiler() {
    for (const j of this.joueurs) if (!j.bete) { j.offert = !j.bot; this.inventer(j); } const l = this.joueurs, pas = Math.max(1.9, Math.min(4.2, 20 / l.length));
    this.parade = { pas, ordre: l.map((j) => ({ id: j.id, cri: j.bete.code, retour: !j.bete.neuf, legende: G.legende(j.bete.cri, j.bete.genes) })) }; this.parole = 'Les voilà !'; this.allerA('parade', pas * l.length + 1.4, this.combattre);
  }

  // ---------- se battre ----------
  combattre() {
    this.parade = null; for (const j of this.humains()) if (j.bete) this.ranger(j); this.sauver();
    const l = this.joueurs.filter((j) => j.bete); if (l.length < 2) return this.finir();
    this.monde = new Monde({ duree: DUREES[this.options.duree] || 'normale', joueurs: l.map((j) => ({ id: j.id, monstre: { nom: j.bete.genes.nom, genes: j.bete.genes, cri: j.bete.cri }, maladresse: 1.3 - 0.55 * j.profil.traits.adresse.v })) }); this.ouvrirManche();
  }
  // Le monstre entre au bestiaire dès sa naissance : quitter la partie ne le perd pas.
  ranger(j) {
    const d = this.dossier(j), b = j.bete; let m = d.monstres.find((x) => x.id === b.id); if (!m) d.monstres.push((m = { id: b.id, ne: Date.now(), soirees: 0, combats: 0, gagnes: 0, mutations: [] })); Object.assign(m, { nom: b.genes.nom, genes: b.genes, cri: b.code, vu: Date.now() });
    if (d.monstres.length > GARDE) d.monstres = [...d.monstres].sort((x, y) => (y.vu || 0) - (x.vu || 0)).slice(0, GARDE); return m;
  }
  ouvrirManche() { this.verres = []; this.evenements = []; this.offre = null; this.resultat = null; for (const j of this.joueurs) j.kiloAvant = j.pos; this.ouvrirAssaut(); }
  // Tout le monde choisit sa proie en même temps. À deux, il n'y a rien à choisir : le cri part tout de suite.
  ouvrirAssaut() {
    const m = this.monde, a = m.ouvrir(); this.manche = m.mancheDe(m.rang); this.parole = a.finale ? 'Dernier assaut : tout vaut double' : 'Choisis ta proie'; if (m.tousChoisi()) return this.faireEcouter(); this.allerA('choix', m.rang ? 14 : 24, this.fermerChoix); const cle = this.cle;
    for (const x of m.j) { const j = this.joueur(x.id); if (this.absent(j)) this.plusTard((500 + Math.random() * 1800) * TEMPO, () => this.proteger(() => { if (this.cle !== cle || !this.joueur(x.id) || a.proies[x.id] !== undefined) return; m.auto(x.id); this.toutChoisi(); this.change(); })); }
  }
  choisir(id, v) {
    const m = this.monde, j = this.joueur(id); if (this.phase !== 'choix' || !m || !m.de_(id)) return; const libres = m.libres(id), cible = libres.find((x) => String(x) === String(v.cible)); if (cible === undefined || !m.choisir(id, cible)) return;
    deciderQui(this, j, 'proie', libres.map((x) => this.joueur(x)).filter(Boolean), this.joueur(cible)); this.toutChoisi(); this.change();
  }
  toutChoisi() { if (this.phase === 'choix' && this.monde.tousChoisi()) this.minuter(0.5, this.fermerChoix); }
  fermerChoix() { for (const x of this.monde.j) if (this.monde.a.proies[x.id] === undefined) this.monde.auto(x.id); this.faireEcouter(); }
  monstre(id) { const j = this.joueur(id); return j && j.bete ? j.bete.genes.nom : '?'; }
  // Le monstre qui mène pousse le cri que tout le monde va refaire.
  faireEcouter() {
    const m = this.monde, a = m.a; m.ronde(); a.code = V.coder(a.modele); a.codes = {}; a.noms = a.meneurs.map((id) => this.monstre(id)); this.parole = a.finale ? `Moitié ${a.noms[0]}, moitié ${a.noms[1]}` : `Le cri ${de(a.noms[0])}`; this.allerA('face', 2 + V.duree(a.modele), this.faireCrier);
  }
  // Tous en même temps. On pousse un bouton, on crie, on relâche : le temps part du vrai cri de chacun, pas de la voix d'un voisin.
  faireCrier() {
    const m = this.monde, a = m.a, d = V.duree(a.modele); this.parole = 'Criez tous !'; for (const x of m.j) if (this.absent(this.joueur(x.id))) this.doubler(x); this.allerA('cri', this.attendus().length ? 8.5 + d : 1.6 + d, this.mordre);
  }
  // Le PC crie pour un joueur IA, et pour qui n'est plus là. Son monstre ouvre la gueule, sans un son : les micros sont ouverts.
  doubler(x) { const a = this.monde.a, c = refaire(a.modele, x.maladresse * (a.meneurs.includes(x.id) ? 0.88 : 1) * Math.exp((Math.random() + Math.random() + Math.random() - 1.5) * 0.8), Math.random); a.codes[x.id] = V.coder(c); (a.doubles ||= {})[x.id] = Math.round(200 + Math.random() * 700); this.monde.noter(x.id, c); }
  attendus() { return this.monde.j.map((x) => this.joueur(x.id)).filter((j) => j && !this.absent(j) && !this.monde.a.codes[j.id]); }
  recevoirCri(id, v) {
    const c = V.decoder(v.c), j = this.joueur(id); if (!c || !j) return;
    if (this.phase === 'atelier') { if (j.essais >= ESSAIS || (j.bete && !j.prevu)) return; j.essais++; j.niveaux.push(niveau(c)); this.eclore(j, V.duree(c) > V.LONG + 0.05 ? V.etirer(c, V.LONG / V.duree(c)) : c); return this.change(); }
    const a = this.monde && this.monde.a; if (this.phase !== 'cri' || !a || a.codes[id] || !this.monde.de_(id)) return; a.codes[id] = v.c; const doigt = v.doigt === true; (a.recus ||= {})[id] = { cri: c, doigt, quand: Number.isFinite(v.t) ? Math.max(0, Math.min(36000, v.t)) : 0, dB: niveau(c), ref: doigt ? null : habitude(j.niveaux) };
    if (!this.pause && !this.attendus().length) this.minuter(0.6, this.mordre); this.change();
  }
  // Tous les cris sont là : le PC les mesure ensemble, et chacun mord ou se fait mordre.
  mordre() {
    const m = this.monde, a = m.a, R = a.recus || {}; a.empruntes = []; for (const x of m.j) {
      const j = this.joueur(x.id), r = R[x.id]; if (a.notes[x.id]) continue; if (!r) { if (this.absent(j)) this.doubler(x); else m.noter(x.id, null); continue; }
      const faux = !r.doigt && emprunte(r, Object.keys(R).filter((k) => k !== String(x.id) && !R[k].doigt).map((k) => R[k])); if (faux) a.empruntes.push(x.id); else if (!r.doigt) j.niveaux.push(r.dB); const n = m.noter(x.id, faux ? null : r.cri, r.doigt); if (!faux) apprendre(j.profil, 'adresse', n.note / 100);
    }
    m.juger(); for (const x of m.j) { const j = this.joueur(x.id); if (j) j.pos = x.masse; } const l = [...m.j].sort((p, q) => a.notes[q.id].juste - a.notes[p.id].juste), top = l[0]; a.meilleur = top && a.notes[top.id].note ? top.id : null;
    // Le cri de la soirée : le mieux refait de tous, joueurs IA compris, pour ne jamais contredire le tableau de la fin.
    if (top && a.codes[top.id] && (!this.meilleur || a.notes[top.id].note > this.meilleur.note)) this.meilleur = { id: top.id, note: a.notes[top.id].note, code: a.codes[top.id] };
    const gros = a.combats.filter((c) => c.kilos > 0).sort((p, q) => q.kilos - p.kilos)[0]; this.parole = gros ? `${this.monstre(gros.g)} mange ${kg(gros.kilos)} ${de(this.monstre(gros.p))}` : 'Personne ne mord'; this.allerA('verdict', 1.7 + VAGUE * a.vagues + 2.6, m.fermeManche() ? this.compter : this.ouvrirAssaut);
  }
  // Une manche finit par une seule pénalité : qui a perdu le plus de kilos, s'il est seul dans ce cas.
  compter() {
    const l = this.joueurs.filter((j) => j.bete).map((j) => ({ j, d: Math.round((j.pos - j.kiloAvant) * 10) / 10 })), tri = [...l].sort((a, b) => a.d - b.d), pire = tri[0]; this.verres = []; this.evenements = [];
    if (pire && pire.d <= -5 && !(tri[1] && tri[1].d === pire.d)) this.penaliser(pire.j, `${pire.j.bete.genes.nom} a perdu ${kg(-pire.d)}`); const mieux = tri.at(-1); if (mieux && mieux.d > 0) mieux.j.serie = 0;
    this.resultat = { lignes: Object.fromEntries(l.map((x) => [x.j.id, { gain: x.d, ok: x.d >= 0 }])), pire: pire && pire.d < 0 ? pire.j.id : null, mieux: mieux && mieux.d > 0 ? mieux.j.id : null }; this.parole = mieux && mieux.d > 0 ? `${mieux.j.bete.genes.nom} prend ${kg(mieux.d)}` : 'Personne n’a rien pris';
    this.allerA('bilan', 9, this.monde.encore() ? this.ouvrirManche : this.muter);
  }

  // ---------- la fin de la soirée ----------
  // Chaque monstre garde un morceau de celui qu'il a le plus mangé : la fin de son cri, et un organe. C'est tout : il pèsera cent kilos la prochaine fois, comme les autres.
  muter() {
    this.verres = []; this.evenements = []; this.resultat = null; this.mutations = []; const places = classer(Object.fromEntries(this.monde.j.map((x) => [x.id, x.masse])));
    for (const j of this.humains()) {
      const x = this.monde.de_(j.id); if (!x || !j.bete) continue; const autre = this.monde.souvenir(j.id), m = this.ranger(j); m.soirees++; m.combats += x.gagnes + x.perdus; m.gagnes += x.gagnes; j.bete.soirees = m.soirees; if (!autre) continue; const a = this.joueur(autre.id); if (!a || !a.bete) continue;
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
    if (!x.gagnes) return `${nom} n’a mordu personne`; return `${nom} a gagné ${s1(x.gagnes, 'combat')}`;
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); this.pause = null; this.oublierReprise(); this.offre = null; this.verres = []; this.parade = null;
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
    const dedans = !['attente', 'fin'].includes(this.phase) && !!this.joueur(id), phase = this.phase; if (this.offre && this.offre.id === id) this.offre = null; if (dedans && this.monde) this.monde.partir(id); super.sortir(id); if (!dedans || !this.humains().length || this.phase === 'fin') return;
    if (this.monde) { for (const x of this.monde.j) { const j = this.joueur(x.id); if (j) j.pos = x.masse; } if (this.monde.j.length < 2) return this.finir(); } if (this.pause) return;
    if (phase === 'choix') this.toutChoisi(); else if (phase === 'cri' && !this.attendus().length) this.minuter(0.6, this.mordre); else if (phase === 'atelier') this.toutPret();
  }
  // On réagit aussi pendant la parade, et quand ça mord.
  momentsReaction() { return ['parade', 'verdict', 'bilan', 'mutation', 'fin']; }
  presence(id, oui) { const j = this.joueur(id); if (!j || j.connecte === oui) return; j.connecte = oui; if (!this.pause) { if (this.phase === 'atelier') this.toutPret(); else if (this.phase === 'cri' && !oui && !this.attendus().length) this.minuter(0.6, this.mordre); } this.change(); }
  // { a: 'prendre', m } un monstre d'une autre soirée, ou rien pour un nouveau. { a: 'cri', c, t } un cri entier, et quand il a commencé. { a: 'refaire' } un autre bruit. { a: 'choix', cible }. { a: 'flux', d } le cri pendant qu'il sort.
  action(id, v) {
    if (!v || typeof v !== 'object') return; const j = this.joueur(id); if (!j) return; if (v.a === 'cri') return this.recevoirCri(id, v);
    if (this.pause) return; if (v.a === 'choix') return this.choisir(id, v);
    if (this.phase === 'atelier' && (v.a === 'prendre' || v.a === 'refaire')) { if (v.a === 'prendre') this.prendre(j, v.m); else { if (!j.bete || j.prevu || j.essais >= ESSAIS) return; j.bete = null; this.prets.delete(id); } return this.change(); }
    // Le cri part par petits bouts pendant qu'il sort : chaque monstre ouvre la gueule à l'écran, sans attendre la fin.
    if (v.a === 'flux') { const a = this.monde && this.monde.a; if (this.phase === 'cri' && a && !a.codes[id] && this.monde.de_(id) && typeof v.d === 'string' && v.d.length <= 13 * 24 && /^[#-[\]-~]*$/.test(v.d) && Number.isInteger(v.n)) this.pf.evenement(this, { type: 'trame', k: this.cle, id, n: v.n, d: v.d }, this.social()); }
  }
  toutPret() { if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); return true; } return false; }
  pret(id) { if (!['atelier', 'bilan', 'mutation'].includes(this.phase) || this.pause || !this.joueur(id) || (this.phase === 'atelier' && !this.joueur(id).bete) || (this.phase === 'mutation' && this.offre && !this.offre.cible)) return; this.prets.add(id); if (!this.toutPret()) this.change(); }

  // ---------- ce que voient les écrans ----------
  // Les notes ne sortent qu'au verdict, avec les morsures.
  vueAssaut() {
    const m = this.monde, a = m && m.a, p = this.phase, v = p === 'verdict'; if (!a || !['choix', 'face', 'cri', 'verdict'].includes(p)) return null;
    return { n: a.rang + 1, total: m.total, meneurs: a.meneurs, forme: a.forme, fois: a.fois, finale: a.finale, part: [PART.mini, PART.maxi], maigre: MAIGRE, limite: m.limite, faits: m.j.filter((x) => a.proies[x.id] !== undefined).map((x) => x.id), visees: Object.fromEntries(m.j.map((x) => [x.id, m.visees(x.id)])),
      ...(p === 'choix' ? {} : { proies: a.proies, ronde: a.ronde, modele: a.code, envoyes: Object.keys(a.codes), doubles: p === 'cri' ? Object.fromEntries(Object.entries(a.doubles || {}).map(([k, t]) => [k, { t, c: a.codes[k] }])) : null }), ...(v ? { notes: a.notes, combats: a.combats, vagues: a.vagues, avant: a.avant, empruntes: a.empruntes, meilleur: a.meilleur, cri: a.meilleur !== null ? a.codes[a.meilleur] : null } : {}) };
  }
  vue(id) {
    const moi = this.joueur(id), m = this.monde, p = this.phase, jeu = !['attente', 'fin'].includes(p), tv = !moi, places = m ? classer(Object.fromEntries(m.j.map((x) => [x.id, x.masse]))) : {}, a = m && m.a;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.criaturas.nom, min: 2, phase: p, cle: this.cle || 0, hote: this.hote, options: this.options, reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: m ? m.manches : 0,
      parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })), micro: jeu,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, mouvement: j.bot || !!j.mouvement, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)), victoires: (j.profil.criaturas || {}).victoires || 0,
        monstre: j.bete && (p !== 'atelier' || j === moi) ? { nom: j.bete.genes.nom, genes: j.bete.genes, soirees: j.bete.soirees, mutation: j.bete.mutation || null, ...(tv || j === moi ? { cri: j.bete.code } : {}) } : null, ne: p === 'atelier' && !!j.bete, place: places[j.id] || null })),
      moi: moi ? { id, prevu: moi.prevu || null, essais: Math.max(0, ESSAIS - (moi.essais || 0)), offert: !!moi.offert, legende: p === 'atelier' && moi.bete && !moi.prevu ? G.legende(moi.bete.cri, moi.bete.genes) : null, monstres: ['attente', 'atelier'].includes(p) && !moi.bot ? this.bestiaire(moi).sort((a, b) => (b.m.vu || 0) - (a.m.vu || 0)).map((x) => ({ id: x.m.id, nom: x.genes.nom, genes: x.genes, cri: x.m.cri, soirees: x.m.soirees || 0, combats: x.m.combats || 0, gagnes: x.m.gagnes || 0, mutations: (x.m.mutations || []).map((y) => y.texte) })) : [] } : null,
      parade: p === 'parade' ? this.parade : null, assaut: this.vueAssaut(), resultat: p === 'bilan' ? this.resultat : null, mutations: p === 'mutation' ? this.mutations : null, meilleur: ['mutation', 'fin'].includes(p) ? this.meilleur : null, classement: p === 'fin' ? this.classement : null, fois: FINALE, dernier: !!a && a.finale,
    };
  }
  humeur() { const p = this.phase; return p === 'atelier' || p === 'choix' || p === 'bilan' ? 'plateau' : p === 'parade' ? 'bete' : ['face', 'cri', 'verdict'].includes(p) ? 'defi' : p === 'mutation' || p === 'fin' ? 'fin' : null; }
  // La télé se tait pendant qu'on crie, et quand un monstre pousse son cri.
  lecture() {
    const p = this.phase, m = this.monde, a = m && m.a;
    if (p === 'atelier') return 'Tous ensemble : faites un bruit ridicule, et il devient un monstre. Grave, il est lourd. Aigu, il a des ailes. Long, il a dix pattes.';
    if (p === 'choix') return !a.rang ? 'Choisis ta proie. Un monstre va crier, et tout le monde refera son cri en même temps. Des deux, le plus ressemblant mord l’autre.' : a.finale ? this.parole + '.' : '';
    if (p === 'face') return a.finale ? 'Dernier assaut, tout vaut double !' : a.forme === 'normal' ? '' : `${V.FORMES[a.forme].nom} !`;
    if (p === 'verdict') return ''; if (p === 'mutation') return this.parole + '.';
    if (p === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.parole}. ${b.length ? b.join(', ') + '.' : ''}`; }
    if (p === 'fin') return this.parole + '.'; return p === 'attente' ? null : '';
  }
}

JEUX.criaturas = {
  section: 'action', nom: 'Criaturas', icone: '🐸', accroche: 'Fais un bruit ridicule au micro : il devient un monstre. Grave, il est lourd ; aigu, il vole ; long, il a dix pattes. Vos monstres se battent tous ensemble avec vos vrais cris, et reviennent aux soirées suivantes, en ayant muté.', duree: 'De 2 à 10, 4 à 11 min', min: 2, max: 10, musique: 'surprise', familles: [], classe: Criaturas.prototype,
  regle: 'Ton bruit fait ton monstre. À chaque assaut, tout le monde choisit sa proie, un monstre pousse son cri, et vous le refaites tous en même temps. Le jeu mesure la ressemblance : de deux monstres qui s’affrontent, le plus ressemblant mord l’autre et prend ses kilos. Voix grave ou aiguë, c’est pareil, et aucun bruit ne vaut mieux qu’un autre. Le plus lourd à la fin a gagné.',
};
