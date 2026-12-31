// Agents dormants : le moteur d'une nuit. Aucun réseau, aucune horloge : l'heure est donnée à chaque appel, et `this.e` se range tel quel en JSON.
// Une nuit vit à côté des parties. Chaque agent a une seule mission à la fois, choisie parmi trois. Il la fait, la déclare, reste trois minutes
// à découvert (« la planque »), puis un témoin confirme. À tout moment, un autre agent peut le dénoncer en retrouvant sa mission parmi cinq.
import { ecrire, piocher, reveillon, tirerPoids } from './agents-missions.js';

const TEMPO = +process.env.PARTY_TEMPO || 1;
export const MIN = 60000 * TEMPO; // une minute de la nuit
// L'équilibre est justifié et mesuré dans outils/agents-mesures.js.
export const VALEUR = { 1: 3, 2: 5, 3: 7 };
export const PTS = { juste: 3, faux: -2, appat: 1, abandon: -1, prime: 2, devine: 1, parjure: -2 };
export const DELAIS = { planque: 3, repos: 5, accuser: 5, trancher: 1, interception: 25, premiere: 18, gratuit: 30, vue: 60, choix: 1, rappel: 2, relance: 5 }; // en minutes
export const LISTE = 5, SANS_CIBLE = 0.4; // une dénonciation propose cinq missions ; quatre missions sur dix ne visent personne
export const LITIGES_MAX = 6, LITIGES_PAR_AGENT = 2;
const plafondPaire = (n) => (n >= 5 ? 2 : 3); // combien de fois on peut démasquer la même personne dans la nuit
const melange = (l, alea) => { const r = [...l]; for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; };

export class Nuit {
  constructor(etat, alea = Math.random) { this.e = etat; this.alea = alea; this.jeux = []; }
  static creer({ joueurs, hote, heures = 0, options = {}, vus = [] }, t, alea) {
    const n = new Nuit({ id: t.toString(36), debut: t, fin: heures ? t + heures * 60 * MIN : null, heures, hote, options: { ambiance: options.ambiance || 0, alcool: !!options.alcool }, etat: 'cours', finaleA: null, agents: {}, dossiers: [], accusations: [], journal: [], message: null, prochain: t + DELAIS.premiere * MIN, n: 0, vus: [...vus], joues: [] }, alea);
    for (const j of joueurs) n.inscrire(j, t);
    for (const j of joueurs) n.distribuer(j.id, t); // après tout le monde : il faut des cibles
    return n;
  }
  get ouverte() { return this.e.etat === 'cours'; }
  get finale() { return this.e.finaleA != null; }
  agent(id) { const a = this.e.agents[id]; return a && !a.parti ? a : null; }
  agents() { return Object.values(this.e.agents).filter((a) => !a.parti); }
  nom(id) { return (this.e.agents[id] || { nom: '?' }).nom; }
  mien(id) { const a = this.agent(id); if (!a) throw new Error('Tu n’es pas agent pour l’instant.'); return a; }
  enCours() { if (!this.ouverte) throw new Error('Les missions sont closes. Place à la révélation.'); }

  // ---------- arrivées et départs ----------
  inscrire(j, t) {
    const connu = this.e.agents[j.id];
    if (connu) { connu.parti = false; connu.vu = t; return connu; }
    const bas = this.agents().map((a) => this.total(a.id));
    return (this.e.agents[j.id] = { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, majeur: !!j.majeur, boit: !!j.boit, limite: j.limite || 0, entre: t, vu: t, parti: false, depart: bas.length ? Math.max(0, Math.min(...bas)) : 0, points: [], cartes: null, mission: null, repos: 0, cible: null, accuserA: 0, vues: [], avis: [] });
  }
  entrer(j, t) {
    this.enCours(); if (this.agent(j.id)) return; if (this.agents().length >= 12) throw new Error('Il y a déjà 12 agents.');
    if (this.e.options.ambiance === 2 && !j.majeur) throw new Error('Ces missions sont réservées aux majeurs.');
    this.inscrire(j, t); this.distribuer(j.id, t); this.noter({ k: 'entre', qui: j.id }, t);
  }
  partir(id, t) {
    const a = this.mien(id); a.parti = true; a.mission = a.cartes = null;
    for (const o of this.e.accusations) if (o.ok == null && (o.par === id || o.contre === id)) this.annulerAccusation(o);
    for (const d of this.e.dossiers) if (d.etat === 'attente' && d.temoin === id) this.temoinSuivant(d, 'muet');
    if (this.e.hote === id) { const r = this.agents(); if (r.length) this.e.hote = r[0].id; }
    this.noter({ k: 'part', qui: id }, t);
  }
  noter(x, t) { this.e.journal.push({ t, ...x }); if (this.e.journal.length > 60) this.e.journal.shift(); }
  avis(id, icone, texte, t, bon = null) { const a = this.e.agents[id]; if (!a) return; a.avis.push({ n: ++this.e.n, t, icone, texte, bon }); if (a.avis.length > 12) a.avis.shift(); }

  // ---------- points ----------
  gagner(id, k, pts, t, plus) { const a = this.e.agents[id]; if (a) a.points.push({ k, pts, t, ...plus }); }
  total(id) { const a = this.e.agents[id]; return a ? a.depart + a.points.reduce((s, p) => s + p.pts, 0) : 0; }
  double() { return this.finale ? 2 : 1; }
  valeur(d) { return (VALEUR[d.n] + (d.interceptee ? PTS.prime : 0)) * (d.fois || 1); }

  // ---------- tirer des missions ----------
  presents(t) { return this.agents().filter((a) => t - a.vu < DELAIS.vue * MIN); }
  // La cible la moins visée en ce moment, jamais deux fois de suite la même s'il y a le choix.
  choisirCible(id, t, sauf = []) {
    const vises = {}; for (const a of this.agents()) if (a.mission && a.mission.cible) vises[a.mission.cible] = (vises[a.mission.cible] || 0) + 1;
    let l = this.presents(t).filter((a) => a.id !== id); if (!l.length) l = this.agents().filter((a) => a.id !== id);
    for (const s of [sauf, [this.e.agents[id].cible]]) { const r = l.filter((a) => !s.includes(a.id)); if (r.length) l = r; }
    return l.length ? tirerPoids(l, (a) => 1 / (1 + 2 * (vises[a.id] || 0)), this.alea) : null;
  }
  // Un mineur à la table, et plus personne ne reçoit de mission de séduction : elles parlent de toute la pièce, pas seulement de la cible.
  tonPour(gens) { return this.agents().some((a) => !a.majeur) ? 0 : Math.min(this.e.options.ambiance, ...gens.map((a) => a.limite)); }
  // Une mission écrite pour cet agent. `cible` : quelqu'un, ou null pour une mission qui ne vise personne.
  ecrireMission(id, n, cible, t, sauf) {
    const a = this.e.agents[id], agents = this.agents().length, ton = this.tonPour(cible ? [a, cible] : this.agents());
    // De temps en temps, une mission que LAIP vérifie seul : faire lancer un jeu par quelqu'un d'autre.
    if (!cible && n === 2 && agents >= 4 && this.jeux.length && this.alea() < 0.12) { const l = this.jeux.filter((j) => !sauf.has('jeu-' + j.id)); if (l.length) { const j = l[Math.floor(this.alea() * l.length)]; return { ref: 'jeu-' + j.id, genre: 'jeu', n, cible: null, jeu: j.id, texte: `faire lancer une partie de ${j.nom} par quelqu’un d’autre`, vu: `faire lancer une partie de ${j.nom} par quelqu’un d’autre`, aide: 'LAIP le verra tout seul, tu n’as rien à déclarer.' }; } }
    const m = piocher({ n, avecCible: !!cible, ton, alcool: this.e.options.alcool && a.majeur && (cible ? cible.boit && cible.majeur : this.agents().every((x) => x.majeur)), fete: reveillon(t), vus: new Set(this.e.vus), sauf, alea: this.alea });
    return m && { ref: m.id, genre: m.genre, n, cible: cible ? cible.id : null, texte: ecrire(m.texte, { nom: cible ? cible.nom : '', agents }), vu: ecrire(m.texte, { nom: cible ? cible.nom : '', agents, agent: false }), aide: m.aide };
  }
  // Trois cartes, une par niveau. Deux visent quelqu'un quatre fois sur cinq, une seule sinon : six missions sur dix en moyenne.
  distribuer(id, t) {
    const a = this.e.agents[id], enJeu = new Set(a.vues); if (a.parti || !this.ouverte) return;
    for (const b of this.agents()) if (b !== a) for (const m of [b.mission, ...(b.cartes || [])]) if (m) enJeu.add(m.ref); // jamais la même que quelqu'un d'autre
    const libres = melange([1, 2, 3], this.alea).slice(0, this.alea() < 1 - (SANS_CIBLE * 3 - 1) ? 1 : 2), pris = [];
    a.cartes = [1, 2, 3].map((n) => {
      const c = libres.includes(n) ? null : this.choisirCible(id, t, pris); if (c) pris.push(c.id);
      const m = this.ecrireMission(id, n, c, t, enJeu) || this.ecrireMission(id, n, c, t, new Set()); enJeu.add(m.ref); a.vues.push(m.ref); return m;
    });
    a.mission = null; a.choixFin = null; a.rappels = 0; a.rappelA = t + DELAIS.rappel * MIN; if (a.vues.length > 150) a.vues.splice(0, a.vues.length - 150);
    this.e.vus.push(...a.cartes.map((m) => m.ref)); if (this.e.vus.length > 260) this.e.vus.splice(0, this.e.vus.length - 260);
  }
  choisir(id, i, t) {
    this.enCours(); const a = this.mien(id), m = a.cartes && a.cartes[i]; if (!m) throw new Error(a.mission && a.mission.auto ? 'Trop tard : LAIP vient de choisir pour toi.' : 'Cette mission n’est plus là.');
    a.cartes = null; a.choixFin = null; a.cible = m.cible || a.cible; a.mission = { ...m, cle: ++this.e.n, depuis: t, etat: 'active', finPlanque: null, accuses: [], interceptee: false, gens: [] };
    a.mission.liste = this.faireListe(id, a.mission, t);
  }
  // Sans limite, certains gardaient leurs trois cartes toute la soirée : aucune mission, donc rien à découvrir chez eux. La première carte lue lance
  // une minute, assez pour lire les trois (quatorze mots chacune au plus, ou presque) et se décider.
  lire(id, t) { const a = this.mien(id); if (!this.ouverte || !a.cartes || a.choixFin != null) return false; a.choixFin = t + DELAIS.choix * MIN; return true; }
  // À zéro, la plus facile des trois. Choisir reste toujours au moins aussi bon : c'est le niveau qui rapporte le moins à l'heure (outils/agents-mesures.js),
  // et en changer coûte le point habituel, donc laisser filer le temps ne sert pas à retirer trois cartes.
  choisirPour(a, t) { this.choisir(a.id, 0, t); a.mission.auto = true; this.avis(a.id, '⌛', 'Temps écoulé : LAIP a choisi pour toi, la plus facile des trois.', t); }

  // ---------- la liste des cinq ----------
  // Rien dans la liste ne doit trahir la vraie. Avec s missions ciblées sur cinq, la vraie doit être ciblée s fois sur cinq : on tire donc la forme
  // de la liste (deux ciblées, ou quatre par paires) selon ce qu'est la vraie, puis on place les autres autour. Tous les accusateurs voient la même.
  faireListe(id, vraie, t, impose = null, autres = []) {
    const q = SANS_CIBLE, x = (q - 0.2) / 0.4, deuxCiblees = (impose && !impose.cible && !vraie.cible) || this.alea() < (vraie.cible ? (0.4 * x) / (1 - q) : (0.6 * x) / q);
    const pool = melange(this.agents().filter((a) => a.id !== id).map((a) => a.id), this.alea), tete = [vraie.cible, impose && impose.cible].filter(Boolean);
    const gens = [...new Set([...tete, ...pool])].slice(0, 2), sauf = new Set([...this.e.agents[id].vues, vraie.ref, ...autres]);
    const forme = deuxCiblees && new Set(tete).size < 2 ? [gens[0], gens[0], null, null, null] : [gens[0], gens[0], gens[1] || gens[0], gens[1] || gens[0], null];
    const l = [{ vu: vraie.vu, ref: vraie.ref, cle: vraie.cle }]; forme.splice(forme.indexOf(vraie.cible || null), 1);
    if (impose) { const k = forme.indexOf(impose.cible || null); if (k >= 0) { l.push({ vu: impose.vu, ref: impose.ref }); forme.splice(k, 1); sauf.add(impose.ref); } }
    for (const c of forme) {
      const cible = c && this.e.agents[c], n = 1 + Math.floor(this.alea() * 3), m = this.ecrireMission(id, n, cible, t, sauf) || this.ecrireMission(id, n, cible, t, new Set([vraie.ref]));
      sauf.add(m.ref); l.push({ vu: m.vu, ref: m.ref });
    }
    return melange(l, this.alea).map((o) => ({ vu: o.vu, ref: o.ref, vraie: o.cle != null }));
  }

  // ---------- la mission ----------
  gratuit(a, t) { const m = a.mission, c = m && m.cible && this.e.agents[m.cible]; return !!m && (m.interceptee || t - m.depuis > DELAIS.gratuit * MIN || !!(c && (c.parti || t - c.vu > DELAIS.vue * MIN))); }
  abandonner(id, t) {
    this.enCours(); const a = this.mien(id), m = a.mission; if (!m || m.etat !== 'active') throw new Error('Tu n’as pas de mission à changer.');
    if (!this.gratuit(a, t)) this.gagner(id, 'abandon', PTS.abandon * this.double(), t, { cle: m.cle });
    this.ranger(a, 'abandon', t); this.distribuer(id, t);
  }
  // Mission déclarée : trois minutes à découvert avant d'être à l'abri.
  declarer(id, gens, t) {
    this.enCours(); const a = this.mien(id), m = a.mission; if (!m || m.etat !== 'active') throw new Error('Tu n’as pas de mission à déclarer.');
    if (m.jeu) throw new Error('LAIP valide cette mission tout seul, quand la partie démarre.');
    if (!m.cible) {
      m.gens = [...new Set(Array.isArray(gens) ? gens : [])].filter((x) => x !== id && this.agent(x)); const autres = this.agents().length - 1;
      if (m.gens.length < Math.min(2, autres)) throw new Error('Coche au moins deux personnes qui étaient là.');
    }
    m.etat = 'planque'; m.finPlanque = t + DELAIS.planque * MIN; m.declareeA = t; m.fois = this.double();
  }
  // Un jeu vient d'être lancé : la mission de quelqu'un vient peut-être de réussir.
  partieLancee(jeu, hote, t) {
    if (!this.ouverte) return; this.e.joues.push(jeu);
    for (const a of this.agents()) { const m = a.mission; if (m && m.etat === 'active' && m.jeu === jeu && a.id !== hote) { m.etat = 'planque'; m.finPlanque = t + DELAIS.planque * MIN; m.declareeA = t; m.fois = this.double(); this.avis(a.id, '🎯', 'La partie est lancée : mission accomplie. Reste discret trois minutes.', t, true); } }
  }
  // Range la mission en cours dans les dossiers de la nuit.
  ranger(a, etat, t, plus = {}) {
    const m = a.mission, d = { cle: m.cle, agent: a.id, ref: m.ref, genre: m.genre, n: m.n, vu: m.vu, cible: m.cible, interceptee: m.interceptee, fois: m.fois || this.double(), depuis: m.depuis, t: m.declareeA || t, etat, temoin: null, reste: [], rep: null, ...plus };
    this.e.dossiers.push(d); a.mission = null; return d;
  }
  auCoffre(a, t) {
    const m = a.mission, d = this.ranger(a, 'attente', t);
    if (m.jeu) this.regler(d, 'oui', t); else { d.reste = m.cible ? [m.cible] : melange(m.gens, this.alea); this.temoinSuivant(d, 'muet'); }
    this.distribuer(a.id, t);
  }
  temoinSuivant(d, rep) { d.temoin = null; while (d.reste.length && !d.temoin) { const x = d.reste.shift(); if (this.agent(x)) d.temoin = x; } if (!d.temoin) { d.etat = 'litige'; d.rep = rep; } }
  regler(d, etat, t) {
    d.etat = etat; const v = this.valeur(d);
    if (etat === 'oui' || etat === 'cru') this.gagner(d.agent, 'mission', v, t, { cle: d.cle });
    if (etat === 'moitie') this.gagner(d.agent, 'mission', Math.floor(v / 2), t, { cle: d.cle });
    if (etat === 'pascru') this.gagner(d.agent, 'menteur', -VALEUR[d.n] * d.fois, t, { cle: d.cle });
  }
  // ---------- les témoins ----------
  temoigner(id, cle, rep, t) {
    const d = this.e.dossiers.find((x) => x.cle === cle && x.temoin === id && x.etat === 'attente'); if (!d) throw new Error('Cette question n’attend plus de réponse.');
    if (!['oui', 'non', 'sais'].includes(rep)) throw new Error('Réponse inconnue.');
    if (rep === 'oui') { d.par = id; d.temoin = null; this.regler(d, 'oui', t); if (d.cible === id) d.devine = { ouverte: true }; this.avis(d.agent, '✅', `Ton témoin confirme : +${this.valeur(d)}.`, t, true); return; }
    if (rep === 'sais') return this.temoinSuivant(d, 'sais');
    d.par = id; d.temoin = null; d.etat = 'litige'; d.rep = 'non'; this.avis(d.agent, '⚖️', 'Ton témoin dit non. La table tranchera à la révélation.', t, false);
  }
  deviner(id, cle, qui, t) {
    const d = this.e.dossiers.find((x) => x.cle === cle && x.cible === id && x.devine && x.devine.ouverte); if (!d) throw new Error('Trop tard pour deviner.');
    if (qui != null && (!this.e.agents[qui] || qui === id)) throw new Error('Choisis un agent.');
    const ok = qui == null ? null : qui === d.agent; d.devine = { qui: qui ?? null, ok }; if (ok != null) this.gagner(id, 'devine', ok ? PTS.devine : -PTS.devine, t, { cle });
    return { ok, agent: ok ? d.agent : null };
  }

  // ---------- dénoncer ----------
  accuser(id, contre, t) {
    this.enCours(); const a = this.mien(id), b = this.agent(contre); if (!b || a === b) throw new Error('Choisis un autre agent.');
    if (this.accusation(id)) throw new Error('Finis d’abord ta dénonciation.');
    if (t < a.accuserA) throw new Error('Laisse passer un peu de temps avant de dénoncer encore.');
    if (this.e.accusations.filter((o) => o.par === id && o.contre === contre && o.ok && !o.trop).length >= plafondPaire(this.agents().length)) throw new Error(`Tu as assez percé ${b.nom} pour cette fois. Cherche ailleurs.`);
    const m = b.mission; if (!m) throw new Error(`${b.nom} n’a pas de mission à découvrir en ce moment. Tu ne perds rien.`);
    if (m.accuses.includes(id)) throw new Error(`Tu as déjà tenté ta chance sur la mission de ${b.nom}. Attends sa prochaine.`);
    m.accuses.push(id); this.e.accusations.push({ par: id, contre, cle: m.cle, liste: m.liste, t, fin: t + DELAIS.trancher * MIN, fois: this.double(), ok: null });
  }
  accusation(id) { return this.e.accusations.find((o) => o.par === id && o.ok == null) || null; }
  // La mission choisie sur le téléphone, avant même d'être validée : si la minute se termine, c'est elle qui compte.
  viser(id, i) { const o = this.accusation(id); if (o && o.liste[i]) o.vise = i; }
  annulerAccusation(o) { this.e.accusations = this.e.accusations.filter((x) => x !== o); }
  trancher(id, i, t) {
    const o = this.accusation(id); if (!o) throw new Error('Le temps est écoulé.');
    const b = this.e.agents[o.contre], a = this.e.agents[id], juste = !!(o.liste[i] && o.liste[i].vraie); a.accuserA = t + DELAIS.accuser * MIN; o.choix = i ?? null;
    if (!juste) {
      o.ok = false; this.gagner(id, 'faux', PTS.faux * o.fois, t); this.gagner(b.id, 'appat', PTS.appat * o.fois, t);
      this.avis(b.id, '🎣', `Fausse dénonciation de ${a.nom} : +${PTS.appat * o.fois} pour toi.`, t, true);
      return { ok: false, pts: PTS.faux * o.fois };
    }
    o.ok = true; const encore = b.mission && b.mission.cle === o.cle; if (!encore) { o.trop = true; return { ok: true, tard: true, pts: 0 }; } // quelqu'un d'autre a été plus rapide
    this.gagner(id, 'juste', PTS.juste * o.fois, t); const d = this.ranger(b, 'demasque', t, { par: id });
    b.repos = t + DELAIS.repos * MIN; b.cartes = null; this.noter({ k: 'demasque', par: id, contre: b.id, vu: d.vu }, t); this.avis(b.id, '🔦', `${a.nom} a percé ta mission. La prochaine arrive dans ${DELAIS.repos} minutes.`, t, false);
    return { ok: true, pts: PTS.juste * o.fois };
  }

  // ---------- le message intercepté ----------
  // Tout le monde lit trois missions, dont une seule est vraie. L'agent concerné gagne une prime s'il la réussit quand même, ou peut en changer sans frais.
  // Chaque autre agent reçoit l'une des deux fausses dans sa liste : retrouver une phrase du message dans une liste ne prouve donc rien.
  intercepter(t) {
    const vises = this.presents(t).filter((a) => a.mission && a.mission.etat === 'active' && !a.mission.interceptee && !a.mission.accuses.length && !a.mission.jeu && t - a.mission.depuis > 4 * MIN);
    if (this.agents().length < 4 || vises.length < 2) return null;
    const x = vises[Math.floor(this.alea() * vises.length)], m = x.mission, sauf = new Set([m.ref, ...x.vues, ...m.liste.map((y) => y.ref)]), fausses = []; // rien qui soit déjà dans sa propre liste
    while (fausses.length < 2) {
      const porteur = melange(this.agents().filter((a) => a !== x), this.alea)[0], cible = this.alea() < SANS_CIBLE ? null : this.choisirCible(porteur.id, t, fausses.map((f) => f.cible));
      const f = this.ecrireMission(porteur.id, 1 + Math.floor(this.alea() * 3), cible && fausses.some((y) => y.cible === cible.id) ? null : cible, t, sauf); sauf.add(f.ref); fausses.push(f);
    }
    m.interceptee = true;
    for (const a of this.agents()) if (a !== x && a.mission && !a.mission.accuses.length) { const f = melange(fausses, this.alea).find((y) => y.cible !== a.id); if (f) a.mission.liste = this.faireListe(a.id, a.mission, t, f, [m.ref, ...fausses.map((y) => y.ref)]); }
    this.e.message = { t, textes: melange([m, ...fausses], this.alea).map((y) => y.vu) }; this.noter({ k: 'message' }, t);
    return this.e.message;
  }

  // ---------- le temps ----------
  // LAIP redémarre : une minute entamée ne s'est pas écoulée pendant qu'il était éteint.
  reprendre(t) {
    const mini = t + MIN / 3; for (const o of this.e.accusations) if (o.ok == null) o.fin = Math.max(o.fin, mini);
    for (const a of this.agents()) if (a.cartes && a.choixFin != null) a.choixFin = Math.max(a.choixFin, mini);
  }
  tempsEcoule(o, t) {
    const la = o.vise != null, r = this.trancher(o.par, la ? o.vise : null, t), nom = this.nom(o.contre), perdu = '−' + -r.pts;
    this.avis(o.par, '⌛', !la ? `Trop tard pour choisir : ${perdu}.` : r.tard ? `Temps écoulé : ton choix était juste, mais quelqu’un avait déjà percé la mission de ${nom}.` : r.ok ? `Temps écoulé, ton choix a compté : la mission de ${nom} est percée, +${r.pts}.` : `Temps écoulé, ton choix a compté, et il était faux : ${perdu}.`, t, r.ok);
  }
  // `occupes` : ceux qui jouent avec leurs mains en ce moment. Leur dénonciation les attend. Rend ce qui doit être annoncé à tous.
  battre(t, occupes = new Set()) {
    const dits = [], e = this.e; let change = false; if (!this.ouverte) return { dits, change };
    for (const o of e.accusations) if (o.ok == null) { if (occupes.has(o.par)) o.fin = Math.max(o.fin, t + DELAIS.trancher * MIN / 3); else if (t >= o.fin) { this.tempsEcoule(o, t); change = true; } }
    for (const a of this.agents()) {
      const m = a.mission;
      if (m && m.etat === 'planque' && t >= m.finPlanque && !e.accusations.some((o) => o.ok == null && o.cle === m.cle)) { this.auCoffre(a, t); change = true; }
      if (!a.mission && !a.cartes && t >= a.repos) { this.distribuer(a.id, t); change = true; }
      if (a.cartes && a.choixFin != null) { if (occupes.has(a.id)) a.choixFin = Math.max(a.choixFin, t + DELAIS.choix * MIN / 3); else if (t >= a.choixFin) { this.choisirPour(a, t); change = true; } }
      else if (a.cartes) { // aucune carte lue : un rappel sur son téléphone, puis un autre toutes les cinq minutes. Une nuit commencée avant que ce rappel existe n'en a pas encore l'heure.
        a.rappelA ??= t + DELAIS.rappel * MIN; if (t >= a.rappelA && !occupes.has(a.id)) { a.rappels = (a.rappels || 0) + 1; a.rappelA = t + DELAIS.relance * MIN; change = true; }
      }
    }
    if (e.fin && !this.finale && t >= e.fin - this.dureeFinale() * MIN) { e.finaleA = t; this.noter({ k: 'finale' }, t); dits.push({ k: 'finale' }); change = true; }
    if (e.fin && t >= e.fin) { this.clore(t); dits.push({ k: 'close' }); return { dits, change: true }; }
    if (!this.finale && t >= e.prochain) { e.prochain = t + DELAIS.interception * MIN; const m = this.intercepter(t); dits.push(m ? { k: 'message', textes: m.textes } : { k: 'rappel' }); change = true; }
    return { dits, change };
  }
  dureeFinale() { return this.e.heures === 1 ? 10 : 20; }
  annoncerFinale(t, minutes = 20) { this.enCours(); if (this.finale) throw new Error('La dernière ligne droite a déjà commencé.'); this.e.fin = t + minutes * MIN; this.e.finaleA = t; this.noter({ k: 'finale' }, t); }
  clore(t) {
    if (!this.ouverte) return;
    for (const o of this.e.accusations.filter((x) => x.ok == null)) this.annulerAccusation(o);
    this.e.etat = 'close'; this.e.closeA = t;
    for (const a of this.agents()) { if (a.mission && a.mission.etat === 'planque') this.auCoffre(a, t); a.cartes = null; }
  }

  // ---------- après la clôture ----------
  questions(id) { return this.e.dossiers.filter((d) => d.etat === 'attente' && d.temoin === id); }
  enAttente() { return this.e.dossiers.filter((d) => d.etat === 'attente'); }
  // Un témoin qui ne répond pas laisse la table décider. Elle juge six affaires au plus, deux par agent, les plus chères d'abord. Pour les autres,
  // un témoin muet laisse le bénéfice du doute (la moitié des points), mais un « non » ne rapporte rien : sinon mentir à la chaîne paierait.
  litiges(t) {
    for (const d of this.enAttente()) { d.temoin = null; d.etat = 'litige'; d.rep = 'muet'; }
    const l = this.e.dossiers.filter((d) => d.etat === 'litige').sort((a, b) => this.valeur(b) - this.valeur(a)), juges = [], par = {};
    for (const d of l) { if (juges.length < LITIGES_MAX && (par[d.agent] || 0) < LITIGES_PAR_AGENT) { par[d.agent] = (par[d.agent] || 0) + 1; juges.push(d); } else this.regler(d, d.rep === 'non' ? 'ecarte' : 'moitie', t); }
    return juges;
  }
  juger(d, oui, non, t) {
    if (oui === non) { this.regler(d, 'moitie', t); return d.etat; }
    this.regler(d, oui > non ? 'cru' : 'pascru', t);
    if (oui > non && d.rep === 'non' && d.cible === d.par) this.gagner(d.par, 'parjure', PTS.parjure, t, { cle: d.cle });
    return d.etat;
  }
  bilan(id) {
    const l = this.e.dossiers.filter((d) => d.agent === id), acc = this.e.accusations.filter((o) => o.par === id && o.ok != null && !o.trop);
    return { reussies: l.filter((d) => ['oui', 'cru', 'moitie'].includes(d.etat)).length, demasque: l.filter((d) => d.etat === 'demasque').length, justes: acc.filter((o) => o.ok).length, faux: acc.filter((o) => !o.ok).length, appats: this.e.accusations.filter((o) => o.contre === id && o.ok === false).length };
  }

  // ---------- ce que voient les écrans ----------
  // Rien ici ne dit qui fait quoi : le nombre d'agents, les missions déjà à l'abri, et ceux qui se sont fait prendre.
  publique(t) {
    const e = this.e, l = [...e.journal].reverse().filter((x) => x.k === 'demasque').slice(0, 3).map((x) => ({ par: this.nom(x.par), contre: this.nom(x.contre), vu: x.vu, il: Math.floor((t - x.t) / MIN) }));
    return { id: e.id, etat: e.etat, hote: e.hote, nomHote: this.nom(e.hote), n: this.agents().length, reussies: e.dossiers.filter((d) => !['demasque', 'abandon'].includes(d.etat)).length, demasques: e.dossiers.filter((d) => d.etat === 'demasque').length, reste: e.fin && this.ouverte ? Math.max(0, e.fin - t) : null, finale: this.finale, prises: l,
      message: e.message && t - e.message.t < 12 * MIN && this.ouverte ? { textes: e.message.textes, il: Math.floor((t - e.message.t) / MIN) } : null, ambiance: e.options.ambiance };
  }
  vue(id, t) {
    const p = this.publique(t), a = this.agent(id); if (!a) return { ...p, moi: null, connu: !!this.e.agents[id] };
    const m = a.mission, o = this.accusation(id), f = this.double(), gain = (n) => VALEUR[n] * f, att = this.e.dossiers.filter((d) => d.agent === id && ['attente', 'litige'].includes(d.etat));
    const nomCible = (x) => (x ? { id: x, nom: this.nom(x), emoji: (this.e.agents[x] || {}).emoji } : null);
    return { ...p, agents: this.agents().map((x) => ({ id: x.id, nom: x.nom, emoji: x.emoji, couleur: x.couleur, moi: x.id === id })),
      moi: {
        points: this.total(id), attente: att.length, litiges: att.filter((d) => d.etat === 'litige').length, bilan: this.bilan(id),
        mission: m ? { cle: m.cle, texte: m.texte, aide: m.aide, n: m.n, pts: VALEUR[m.n] * (m.fois || f), prime: m.interceptee ? PTS.prime * (m.fois || f) : 0, cible: nomCible(m.cible), jeu: !!m.jeu, etat: m.etat, reste: m.finPlanque ? Math.max(0, m.finPlanque - t) : null, interceptee: m.interceptee, gratuit: this.gratuit(a, t), auto: !!m.auto } : null,
        cartes: a.cartes ? a.cartes.map((c) => ({ texte: c.texte, aide: c.aide, n: c.n, pts: gain(c.n), cible: nomCible(c.cible) })) : null, choix: a.cartes ? { duree: DELAIS.choix * MIN, reste: a.choixFin == null ? null : Math.max(0, a.choixFin - t), rappels: a.rappels || 0 } : null, repos: !m && !a.cartes && this.ouverte ? Math.max(0, a.repos - t) : null,
        questions: this.questions(id).map((d) => ({ cle: d.cle, vu: d.vu, cible: d.cible === id, il: Math.floor((t - d.t) / MIN) })), devine: this.e.dossiers.filter((d) => d.cible === id && d.devine && d.devine.ouverte).map((d) => ({ cle: d.cle, vu: d.vu })),
        accusation: o ? { contre: nomCible(o.contre), liste: o.liste.map((x) => x.vu), vise: o.vise ?? null, double: o.fois > 1, reste: Math.max(0, o.fin - t) } : null, accuserDans: Math.max(0, a.accuserA - t), avis: a.avis.slice(-5).reverse().map((x) => ({ ...x, il: Math.floor((t - x.t) / MIN) })), dernierAvis: a.avis.length ? a.avis[a.avis.length - 1].n : 0,
      } };
  }
}
