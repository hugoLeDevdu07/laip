// À bas la Flemme ! : toute la table contre un canapé géant qui veut l'endormir. Seul le corps des joueurs lui fait mal. On gagne ou on perd ensemble.
// Ici : le programme, les cafés, « je suis prêt », les records, les médailles, les pénalités et ce que voient les écrans. Les gestes et les dégâts sont dans flemme-monde.js.
import { JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { Monde } from './flemme-monde.js';

const R = globalThis.FlemmeRegles, TEMPO = +process.env.PARTY_TEMPO || 1, LEVELS = ['doux', 'normal', 'feroce'];
const s1 = (n, mot) => `${String(n).replace('.', ',')} ${mot}${Math.abs(n) >= 2 ? 's' : ''}`, fin = (x, d = 1) => x.toFixed(d).replace('.', ',');
// Trois cafés pour toute la table. Une épreuve ratée en coûte un, on y retourne tout de suite, et la Flemme garde tous ses bleus : la deuxième fois passe presque toujours.
// Mesuré avec des mains maladroites, un combat normal : elle tombe à peu près 17 fois sur 20 ; toujours ou presque en doux, un peu plus d'une fois sur deux en féroce.
export const CAFES = 3;
// Un effort vigoureux brûle environ 9 kcal par minute pour 70 kg (8 MET). Une clémentine en apporte à peu près 35.
const KCAL = 9, CLEMENTINE = 35;
// Quand on ne boit pas, ici, le gage est sportif. Ils se font tous sur place, sans rien casser.
const GAGES = ['Fais cinq squats. La table compte à voix haute.', 'Tiens dix secondes en flamant rose, sur un pied.', 'Fais cinq sauts en étoile.', 'Tiens dix secondes la chaise, le dos contre un mur.', 'Fais trois pompes. Sur les genoux, ça compte.', 'Cours sur place dix secondes, genoux hauts.', 'Lève les bras et garde-les en l’air jusqu’à la prochaine épreuve.', 'Touche tes pieds cinq fois sans plier les genoux.'];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
const NEUF = { degats: 0, secousses: 0, sauts: 0, cri: 0, voix: 0, droit: 0, chutes: 0, justes: 0, parfaits: 0, rates: 0, ecarts: 0, ensemble: 0, siestes: 0, records: 0 };
// Une médaille par façon d'aider, jamais de classement entre coéquipiers. note : ce qui départage, ou null si la médaille n'a pas de sens pour ce joueur.
const MEDAILLES = [
  { icone: '💪', nom: 'Les bras d’acier', note: (b) => (b.secousses >= 40 ? b.secousses : null), dit: (b) => `${b.secousses} secousses` },
  { icone: '🦘', nom: 'Le ressort', note: (b) => (b.sauts >= 8 ? b.sauts : null), dit: (b) => `${b.sauts} sauts réussis` },
  { icone: '📣', nom: 'La sirène', note: (b) => (b.cri >= 0.4 ? b.cri : null), dit: (b) => `${Math.round(b.cri * 100)}\u00a0% de voix` },
  { icone: '🎯', nom: 'Le métronome', note: (b) => (b.justes >= 15 ? -b.ecarts / b.justes : null), dit: (b) => `au tempo à ${fin(b.ecarts / b.justes, 2)}\u00a0s près` },
  { icone: '🗿', nom: 'Le roc', note: (b) => (b.droit >= 8 ? b.droit - 4 * b.chutes : null), dit: (b) => (b.chutes ? `droit ${Math.round(b.droit)}\u00a0s, ${s1(b.chutes, 'chute')}` : `droit ${Math.round(b.droit)}\u00a0s, sans tomber`) },
  { icone: '🤝', nom: 'À l’unisson', note: (b) => (b.ensemble >= 4 ? b.ensemble : null), dit: (b) => `${b.ensemble} gestes avec toute la table` },
];

export class Flemme extends Salon {
  get reglages() { return (this.sieste ||= { niveau: 'normal' }); }
  regler(o) { if (this.phase === 'attente' && LEVELS.includes(o.niveau)) this.reglages.niveau = o.niveau; super.regler(o); }
  plein() { if (this.joueurs.length >= JEUX.flemme.max) throw new Error('À bas la Flemme ! se joue à 12 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; super.sortir(id); } // l'ordinateur finit l'épreuve à sa place
  dossier(j) { return (j.profil.flemme ||= { combats: 0, victoires: 0, records: {} }); }
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }
  // Une gorgée pour les volontaires, un gage de sport pour les autres.
  gageSportif(v) { if (v && !v.boit) { const l = GAGES.filter((x) => x !== this.dernierGage); v.texte = this.dernierGage = l[Math.floor(Math.random() * l.length)]; v.nombre = 1; } }
  penaliser(j, motif = '', fois = 1) { const n = this.verres.length; super.penaliser(j, motif, fois); this.gageSportif(this.verres[n]); }
  echanger(id, n) { super.echanger(id, n); const v = this.verres.find((x) => x.id === id && x.n === this.numero); if (v && !v.boit) { this.gageSportif(v); this.change(); } }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.finir); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.essais = 0; this.cafes = CAFES; this.issue = null; this.restes = 1; this.cales = null; this.temps = 0; this.marques = []; this.saut = null; this.plumes = 0;
    this.programme = R.programme(this.options.duree, Math.random);
    for (const j of this.joueurs) Object.assign(j, { pos: 0, bilan: { ...NEUF } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null;
    if (!this.joueurs.length || this.issue) return this.finir();
    [this.epreuve, this.tour] = this.programme[this.manche]; this.essais++; this.preparer(); this.parole = R.EPREUVES[this.epreuve].tele;
    // La première fois, il faut le temps d'autoriser les capteurs et de pousser la table basse. Ensuite, refaire le geste suffit pour dire « prêt ».
    this.allerA('annonce', this.essais === 1 ? 45 : 24, () => this.allerA('decompte', 3.6, this.jouer));
  }
  preparer() {
    this.monde = new Monde({ epreuve: this.epreuve, tour: this.tour, niveau: this.reglages.niveau, reste: this.restes, cales: this.cales, joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.15, Math.min(0.75, 0.42 + (j.profil.traits.adresse.v - 0.5) * 0.4)) : 0.35, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true });
  }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = Date.now() + this.monde.duree * 1000 * TEMPO; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu', 'grace', 'mort'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r));
    const ev = m.ev; m.ev = []; this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (!m.fini) return; clearInterval(this.boucle);
    if (m.fini === 'gagne' && this.manche === this.programme.length - 1) { this.noterEpreuve(); this.allerA('arret', 3, this.achever); } else this.allerA('arret', 3, this.compter);
  }
  trame(ev = []) { return { type: 'trame', m: this.essais, ...this.monde.trame(ev) }; }
  crierA(ev, plus) { this.pf.evenement(this, { type: 'trame', m: this.essais, geste: 1, ev, ...plus }); }
  // Elle ne tient plus qu'à un fil. Trois, deux, un : tout le monde saute en même temps, et personne ne peut rater. Le compte est affiché par les écrans.
  achever() { this.saut = { ids: [] }; this.allerA('grace', 8.6, this.tuer); }
  tuer() { this.plumes = 0; this.issue = 'gagne'; this.allerA('mort', 17, this.cloturer); }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.finA = Date.now() + this.pause.reste; this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: Math.max(500, (this.monde.duree - this.monde.t) * 1000 * TEMPO) }; }
    } else if (['annonce', 'decompte', 'bilan', 'grace', 'mort', 'dodo'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // En jeu : { s } secousses, { j } un saut, { t, c } un geste au tempo et son côté, { c, n } la voix, { p, n } l'inclinaison, { m: 1 } il bouge sans rien d'assez franc. Les heures sont celles de l'épreuve, en millisecondes.
  // Avant : { e: 1 } essaie le geste, et la télé le montre. À la fin : { j: 1 } le dernier saut, { s } fait voler les plumes.
  action(id, v) {
    if (!v || typeof v !== 'object' || this.pause) return; const j = this.joueur(id), t = Date.now(); if (!j) return; for (const k in v) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) return;
    if (this.phase === 'annonce') { if (v.e === 1 && t - (j.vuE || 0) > 180) { j.vuE = t; this.crierA([['essai', id]]); } return; }
    if (this.phase === 'grace') {
      if (!v.j || this.finA - t > 2600 * TEMPO || this.saut.ids.includes(id)) return; this.saut.ids.push(id); this.crierA([['saute', id]]);
      // Toute la table est en l'air : le choc tombe quand les vrais pieds retouchent le sol, sans attendre la fin du compte.
      if (this.humains().filter((x) => x.connecte).every((x) => this.saut.ids.includes(x.id))) this.minuter(0.08, this.tuer); return;
    }
    if (this.phase === 'mort') { const k = Math.min(6, Math.max(0, Math.floor(v.s) || 0)); if (k) { this.plumes = Math.min(99999, this.plumes + k); this.crierA([['plumes', id, k]], { plumes: this.plumes }); } return; }
    if (this.phase !== 'jeu' || !this.monde) return; const g = this.monde.de(id); if (!g) return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : une voix ou une inclinaison plus vieille que la dernière reçue ne compte plus.
    if (v.n !== undefined) { if (j.cleGeste === this.cle && v.n <= j.nGeste) return; j.cleGeste = this.cle; j.nGeste = v.n; }
    this.monde.geste(g, v);
  }

  // ---------- résultats ----------
  // Ce que chacun a donné dans l'épreuve : ses totaux, et son record s'il l'a battu. La première fois, c'est une marque à battre, pas un record.
  noterEpreuve() {
    const m = this.monde, e = this.epreuve, L = {}; this.temps += m.t; this.cales = m.cales;
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { neutre: true, texte: 'entre à la prochaine épreuve' }; continue; } const b = (j.bilan ||= { ...NEUF }), d = j.bot ? null : this.dossier(j), avant = d ? d.records[e] || 0 : 0, record = !!d && avant > 0 && g.mieux > avant;
      b.degats += g.degats / m.force; b.cri = Math.max(b.cri, g.cri); if (e === 'corde') b.sauts += g.justes; for (const k of ['secousses', 'voix', 'droit', 'justes', 'parfaits', 'rates', 'ecarts', 'ensemble', 'siestes']) b[k] += g[k]; b.chutes += g.chutes || 0;
      if (d && g.mieux > avant) d.records[e] = g.mieux; if (record) { b.records++; this.marques.push({ id: j.id, epreuve: e, valeur: g.mieux, avant }); }
      L[j.id] = { ok: m.fini === 'gagne', mieux: g.mieux, avant, record, part: Math.round(g.degats / Math.max(1e-6, m.g.reduce((s, x) => s + x.degats, 0)) * 100), dort: g.siestes > 0 };
      if (d) { const n = g.justes + g.rates; if (n >= 6) apprendre(j.profil, 'adresse', g.justes / n); apprendre(j.profil, 'loyaute', g.siestes ? 0.3 : 0.75); }
    }
    this.lignes = L; return L;
  }
  // Une seule pénalité, pour une faute précise et une personne précise : qui s'est endormi, ou, si l'épreuve est ratée, qui a commis le plus de fautes, s'il est seul dans ce cas.
  punir(gagne) {
    const m = this.monde, l = this.joueurs.filter((j) => !j.bot && j.connecte && m.de(j.id)).map((j) => m.de(j.id)), seul = (k, mini) => { const t = [...l].sort((a, b) => b[k] - a[k]); return t.length && t[0][k] >= mini && (t.length < 2 || t[1][k] < t[0][k]) ? t[0] : null; };
    const d = l.length > 1 ? seul('siestes', 1) : null, f = !gagne && l.length > 1 ? seul('fautes', 3) : null, g = d || f; if (!g) return;
    this.penaliser(this.joueur(g.id), d ? 'sieste en plein effort' : this.epreuve === 'tour' ? `${s1(g.chutes, 'chute')} de la pile` : `${s1(g.fautes, 'geste')} à côté du tempo`);
  }
  compter() {
    const m = this.monde, gagne = m.fini === 'gagne', E = R.EPREUVES[this.epreuve]; this.verres = []; this.evenements = []; this.offre = null; const L = this.noterEpreuve();
    this.restes = gagne ? 1 : Math.max(0.02, m.pv); if (!gagne) this.cafes--; this.punir(gagne);
    const tri = [...m.g].sort((a, b) => b.degats - a.degats), as = tri[0] && this.joueur(tri[0].id), reste = Math.max(1, Math.round(m.pv * 100)), neufs = this.joueurs.filter((j) => L[j.id].record).map((j) => j.id);
    this.resultat = { gagne, epreuve: this.epreuve, manche: this.manche, cafes: this.cafes, secondes: Math.round(m.t), reste: gagne ? 0 : reste, as: gagne && as && m.g.length > 1 ? as.id : null, neufs, lignes: L,
      titre: gagne ? E.gagne : this.cafes > 0 ? 'Elle vous a endormis' : 'Toute la table dort',
      sousTitre: gagne ? E.suite : this.cafes > 0 ? `Il lui restait ${reste}\u00a0% à perdre ici. Un café, et on y retourne : elle garde tous ses bleus.` : `Il lui restait ${reste}\u00a0% à perdre ici, et il n’y a plus de café.` };
    if (gagne) this.manche++; this.parole = this.resultat.titre; this.sauver();
    if (this.cafes <= 0) { this.issue = 'perdu'; return this.allerA('dodo', 8, this.cloturer); }
    this.allerA('bilan', gagne ? 11 : 12, this.prochaine);
  }
  // Le dernier bilan : les médailles, ce que la table a donné, et combien elle a brûlé.
  cloturer() {
    const gagne = this.issue === 'gagne', ici = this.joueurs.filter((j) => j.bilan), n = ici.length, somme = (k) => ici.reduce((s, j) => s + j.bilan[k], 0); this.evenements = []; this.verres = gagne ? [] : this.verres; this.offre = null;
    const medailles = MEDAILLES.map((M) => { const l = ici.map((j) => [M.note(j.bilan), j]).filter((x) => x[0] !== null).sort((a, b) => b[0] - a[0]); return l.length ? { id: l[0][1].id, icone: M.icone, nom: M.nom, dit: M.dit(l[0][1].bilan) } : null; }).filter(Boolean);
    const cogneurs = [...ici].sort((a, b) => b.bilan.degats - a.bilan.degats), as = cogneurs[0], la = this.humains().filter((j) => j.connecte); if (gagne && as && !as.bot && as.connecte && la.length >= 3) this.offre = { id: as.id };
    const minutes = this.temps / 60, bougent = la.filter((j) => j.mouvement).length >= Math.max(1, la.length / 2), kcal = Math.round(minutes * KCAL), fois = kcal / CLEMENTINE, D = this.pf.db.reglage('flemme') || {}, cleT = `${this.options.duree} ${this.reglages.niveau}`, avant = D[cleT], secondes = Math.round(this.temps), record = gagne && (!avant || secondes < avant.s);
    if (record) this.pf.db.reglage('flemme', { ...D, [cleT]: { s: secondes, n } });
    this.resultat = { final: true, gagne, cafes: this.cafes, medailles, marques: this.marques.slice(-6), secondes, saut: gagne ? { n: this.saut.ids.length + ici.filter((j) => j.bot).length, total: n } : null, plumes: this.plumes, temps: record && avant ? { avant: avant.s } : null, meilleur: avant && !record ? avant.s : null,
      total: { secousses: somme('secousses'), sauts: somme('sauts'), justes: somme('justes'), siestes: somme('siestes') }, kcal: bougent && kcal >= 5 ? kcal : 0,
      lignes: Object.fromEntries(this.joueurs.map((j) => [j.id, { neutre: !j.bilan, ok: gagne, part: Math.round((j.bilan || NEUF).degats / Math.max(1e-6, somme('degats')) * 100), texte: this.lecon(j) }])),
      titre: gagne ? 'La Flemme est à plat !' : 'La Flemme a gagné', sousTitre: gagne ? (bougent && kcal >= 5 ? `Environ ${kcal} kcal chacun : ${fois < 1.35 ? 'une clémentine' : fois < 1.8 ? 'une clémentine et demie' : `${Math.round(fois)} clémentines`}, bien méritée${fois >= 1.8 ? 's' : ''}.` : `Abattue en ${this.duree(secondes)} d’effort.`) : `${s1(this.manche, 'épreuve')} sur ${this.programme.length} : elle vous borde, et elle éteint la lumière.` };
    this.parole = this.resultat.titre; this.sauver(); this.allerA('bilan', 24, this.prochaine);
  }
  duree(s) { return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`; }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  // Ce que chacun a fait de plus que les autres : on compare à la moyenne de la table, pour que tout le monde n'ait pas la même phrase.
  lecon(j) {
    const b = j.bilan || NEUF, moyenne = (k) => this.joueurs.reduce((s, x) => s + (x.bilan || NEUF)[k], 0) / Math.max(1, this.joueurs.length);
    const l = [['secousses', `a secoué ${b.secousses} fois`, 30], ['sauts', `a sauté juste ${b.sauts} fois`, 5], ['cri', `a crié à ${Math.round(b.cri * 100)}\u00a0%`, 0.35], ['droit', `a tenu droit ${Math.round(b.droit)}\u00a0s`, 8], ['ensemble', `a été synchro ${b.ensemble} fois`, 4], ['justes', `a tenu le tempo ${b.justes} fois`, 6]].filter((x) => b[x[0]] >= x[2]).sort((x, y) => b[y[0]] / moyenne(y[0]) - b[x[0]] / moyenne(x[0]));
    return b.siestes >= 3 ? `a piqué ${b.siestes} siestes` : l.length ? l[0][1] : b.siestes ? 'a bien dormi' : 'a regardé les autres';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = [];
    // Un jeu d'équipe : tout le monde gagne, ou personne.
    const gagne = this.issue === 'gagne';
    this.classement = this.joueurs.map((j) => {
      const l = this.lecon(j); j.pos = gagne ? 1 : 0; if (!j.bot) { const d = this.dossier(j); d.combats++; if (gagne) d.victoires++; j.profil.parties++; if (gagne) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place: gagne ? 1 : 2, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.essais, regles: [], classement: this.classement });
    this.resultat = null; this.parole = gagne ? 'La Flemme est à plat' : 'La Flemme a gagné'; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; this.issue = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const moi = this.joueur(id), m = this.monde, r = this.reglages, scene = !['attente', 'fin'].includes(this.phase) && !!m, E = R.EPREUVES[this.epreuve] || R.EPREUVES.gant, d = moi && !moi.bot ? this.dossier(moi) : null;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.flemme.nom, min: 1, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, flemme: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause,
      manche: this.manche, essai: this.essais || 0, total: this.programme && this.phase !== 'attente' ? this.programme.length : 6, parole: this.parole, humeur: this.humeur(), lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      // Le micro reste ouvert de l'annonce à la fin de l'épreuve, sinon le téléphone le referme.
      micro: scene && !!E.micro && ['annonce', 'decompte', 'jeu', 'arret'].includes(this.phase),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, mouvement: j.bot || !!j.mouvement, portrait: portrait(j.profil).titre, victoires: (j.profil.flemme || {}).victoires || 0, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      moi: moi ? { id, records: d ? d.records : {}, mouvement: !!moi.mouvement } : null, resultat: ['bilan', 'dodo'].includes(this.phase) ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null, vaincue: this.phase === 'fin' ? this.issue === 'gagne' : null, cafes: this.cafes ?? CAFES, programme: this.programme && this.phase !== 'attente' ? this.programme.map((x) => x[0]) : null, saut: this.phase === 'mort' ? this.saut.ids.length : null,
      monde: scene ? { epreuve: this.epreuve, tour: this.tour, duree: m.duree, joueurs: m.g.map((g) => g.id), reprise: m.pv0 < 1, pv0: m.pv0, fini: m.fini, issue: this.issue, trame: this.trame() } : null,
    };
  }
  // Calme quand on souffle, tendu quand on bouge, et de plus en plus fort jusqu'au soleil.
  humeur() { const p = this.phase; return p === 'annonce' || (p === 'bilan' && !this.issue) ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(p) ? (this.epreuve === 'hou' ? 'fin' : 'defi') : p === 'dodo' || (p === 'bilan' && this.issue === 'perdu') ? 'bete' : p === 'grace' || p === 'mort' || p === 'bilan' ? 'fin' : null; }
  lecture() {
    const E = R.EPREUVES[this.epreuve] || R.EPREUVES.gant, p = this.phase;
    if (p === 'annonce') return this.essais === 1 ? `La Flemme veut endormir toute la table, et seuls vos muscles lui font mal. ${E.nom}. ${E.tele}` : this.restes < 1 ? `On y retourne ! ${E.nom}. ${E.tele}` : `${E.nom}. ${E.tele}`;
    if (p === 'grace') return 'Elle ne tient plus qu’à un fil. Tout le monde s’accroupit !';
    if (p === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre}`; }
    if (p === 'fin') return this.parole + '.'; return p === 'attente' ? null : '';
  }
}

JEUX.flemme = {
  section: 'ensemble', nom: 'À bas la Flemme !', icone: '🛋️', accroche: 'Un canapé géant veut endormir toute la table. Seuls vos muscles lui font mal : secouez, sautez, criez, tapez, tenez l’équilibre, tirez, et surtout, tous en même temps.', duree: 'De 1 à 12, 6 à 10 min', min: 1, max: 12, musique: 'cardio', familles: [], classe: Flemme.prototype,
  regle: 'Tous ensemble contre la Flemme, un canapé géant qui veut vous endormir. À chaque épreuve, une partie du corps : les bras, les jambes, la voix, l’équilibre. Plus vous êtes nombreux à bouger au même instant, plus elle prend cher. Une épreuve ratée coûte un café. Il y en a trois. Faites de la place, enlevez vos chaussons qui glissent, et serrez bien vos téléphones.',
};
