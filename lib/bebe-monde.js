// La nuit de Bébé Monstre, sans réseau ni écran : qui porte le bébé, son sommeil, les bruits de la maison, les crises et le lever du soleil.
// Les gestes sont mesurés sur les téléphones (public/bebe-corps.js). Ici, on borne ce qu'ils disent, on compte, et on décide. Tout se compte en secondes.
// Aucun tirage ne décide d'un gain : le hasard ne choisit que les soins proposés, et quel bruit tombe chez qui, à charge égale pour tous.
import '../public/bebe-regles.js';

const G = globalThis.BebeRegles, { borne, SOINS, BRUITS, BRUIT, PAS, NUIT, SOMMEILS, BERCE } = G;
export const DOUDOUS = 3;
// Ce que coûte une secousse : par seconde, pour chaque m/s² au-dessus de ce que le moment permet. 46 au plus : même secoué, il laisse deux secondes pour se rattraper.
export const SECOUSSE = { pente: 7, plafond: 46, passe: 4.2, souffle: 4.2, choix: 3.2, fait: 4.2, table: 0.9 }, CHUTE = 30;
export const VACARME = 7, ABANDON = 11, SALLE = 8, EXCITE = 1.35;       // par seconde : un bruit de la maison, plus personne ne le tient, la salle fait du bruit, un soin osé l'amuse un peu trop
export const BERCER = { corps: 6.3, voix: 0.55, porteur: 2, grogne: 0.14 }; // une table qui se balance juste rendort en 80 / 6,3 = 13 s la première fois ; en chantant aussi, en 8 s. Le berceau lui-même compte double.
// Chaque réveil le rend plus grognon : la première berceuse est facile, la cinquième demande presque deux fois plus. Un doudou perdu le console, et il redevient facile.
export const TABLE = { calme: 6, patience: 16 };
const LISTE = Object.keys(BRUITS);

export class Monde {
  // joueurs : [{ id, bot, vif, la() }]. vif : de 0 à 1, l'adresse d'un joueur IA. la() : son téléphone répond. Les joueurs IA n'ont pas de mains : ils gardent la maison, et ne portent jamais le bébé.
  constructor({ joueurs, berceau, soins, sommeil = 'normal', oreille = true, hasard = Math.random }) {
    this.j = joueurs.map((x) => ({ ...x, porte: 0, faits: 0, rates: 0, oses: 0, secoue: 0, calmes: 0, delais: 0, vacarmes: 0, berce: 0, crises: 0, coupable: 0, absent: false, dernier: -99 }));
    Object.assign(this, { berceau, N: { ...SOMMEILS[sommeil], gain: SOMMEILS[sommeil].gain * Math.pow(9 / soins, 0.6) }, oreille, alea: hasard, unite: NUIT / soins, nSoins: soins, sait: { gestes: false, tour: false, micro: false }, heure: 0, chapitre: 0, eveil: 0, doudous: DOUDOUS, reveils: [], sources: new Map(), bruits: [], nBruits: 0, t: 0, e: null, te: 0, fini: null, neuf: false, ev: [], tour: 0, agite: 0, agiteA: -9, salle: 0, salleA: -9, mains: 1, scores: new Map(), voix: 0, calme: 0, file: [], vus: [], final: null });
    // Une longue nuit a plus de soins, donc plus d'occasions de le réveiller : il est un peu moins chatouilleux, et les chances restent les mêmes. Mesuré dans outils/bebe-mesures.js.
    this.visage = G.visage(hasard); this.porteur = null; this.suivant = null;
    this.remplir(); this.attribuer(); this.prochainBruit = this.N.ecart[0] * 1.6;
  }
  de(id) { return this.j.find((x) => x.id === id); }
  porteurs() { const l = this.j.filter((x) => !x.bot && !x.absent); return l.length ? l : this.j.filter((x) => !x.bot); }
  tirer(l) { return l[Math.floor(this.alea() * l.length)]; }
  melanger(l) { const r = [...l]; for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(this.alea() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; }

  // ---------- l'ordre ----------
  // Un tour de table au hasard, puis un autre : chacun porte autant que les autres, jamais deux fois de suite.
  remplir() { while (this.file.length < 2) { const l = this.melanger(this.porteurs().map((x) => x.id)), fin = this.file.length ? this.file[this.file.length - 1] : this.porteur; if (!l.length) return; if (l.length > 1 && l[0] === fin) l.push(l.shift()); this.file.push(...l); } }
  suivre() { this.remplir(); return this.file[0] ?? null; }
  // Quelqu'un entre, part, ou revient : la file ne garde que ceux qui sont là.
  revoir() { this.file = this.file.filter((id) => this.porteurs().some((x) => x.id === id)); for (const x of this.porteurs()) if (!this.file.includes(x.id) && x.id !== this.porteur && x.porte < Math.max(1, Math.min(...this.porteurs().map((y) => y.porte)) + 1)) this.file.push(x.id); this.remplir(); if (!this.final) this.suivant = this.file[0] ?? null; }
  sortir(id) {
    this.j = this.j.filter((x) => x.id !== id); this.bruits = this.bruits.filter((b) => b.id !== id); this.file = this.file.filter((x) => x !== id); if (this.final) this.final = this.final.filter((x) => x !== id); if (!this.porteurs().length) return; this.revoir();
    if (this.berceau === id) this.berceau = null; if (this.suivant === id || this.vers === id) this.suivant = this.file[0] ?? null;
    if (this.porteur === id) { if (['choix', 'soin', 'souffle'].includes(this.e)) this.passer(); else this.porteur = null; } else if (this.e === 'passe' && this.vers === id) this.passer();
  }
  entrer(x) { if (this.de(x.id)) return; this.j.push({ ...x, porte: Math.min(...this.j.map((y) => y.porte)), faits: 0, rates: 0, oses: 0, secoue: 0, calmes: 0, delais: 0, vacarmes: 0, berce: 0, crises: 0, coupable: 0, absent: false, dernier: this.t }); this.attribuer(); this.revoir(); }

  // ---------- les moments ----------
  aller(e) { this.e = e; this.te = 0; this.neuf = true; this.agite = 0; this.salle = 0; }
  // Au coucher, le bébé est dans les mains de la personne à qui est le téléphone. La nuit commence toujours par un passage : c'est le geste du jeu.
  commencer() { this.fini = null; if (this.porteur === null) { const x = this.de(this.berceau); this.porteur = x && !x.bot ? x.id : null; if (this.file.length > 1 && this.file[0] === this.porteur) this.file.splice(1, 0, this.file.shift()); } this.passer(); }
  passer() {
    if (this.final) return this.passerFinal(); this.remplir(); this.vers = this.file.shift(); this.remplir(); this.suivant = this.file[0] ?? null; this.tour++; this.soin = null; this.cartes = null;
    // Une seule paire de mains : personne à qui le passer, on souffle un peu.
    const seul = this.vers === this.porteur || this.porteurs().length < 2; if (seul) this.porteur = this.vers; this.aller(seul ? 'souffle' : 'passe');
  }
  // Le grand tour : au petit matin, le bébé passe dans toutes les mains, puis se pose.
  passerFinal() { this.soin = null; this.cartes = null; const x = this.final.shift(); if (x === undefined) { this.vers = null; this.suivant = null; this.table = 0; return this.aller('table'); } this.vers = x; this.suivant = this.final[0] ?? null; this.aller('passe'); }
  pris() {
    const p = this.de(this.vers); if (p) { p.porte++; p.absent = false; } this.porteur = this.vers; this.ev.push(['pris', this.vers]);
    if (this.final) return this.passerFinal(); this.proposer();
  }
  // Un soin doux et un soin osé, parmi ce que ce téléphone sait mesurer, sans reprendre les derniers.
  proposer() {
    const une = (rang) => { const l = G.possibles(rang, this.sait), frais = l.filter((k) => !this.vus.includes(k)); return this.tirer(frais.length ? frais : l.filter((k) => k !== this.vus[this.vus.length - 1])); };
    this.cartes = [une('doux'), une('ose')]; this.aller('choix');
  }
  choisir(i) {
    if (this.e !== 'choix' || !this.cartes[i]) return; this.soin = this.cartes[i]; this.vus.push(this.soin); if (this.vus.length > 5) this.vus.shift();
    const l = this.soin === 'secret' ? G.SECRETS.slice(0, 1 + (this.ambiance || 0)).flat().filter((x) => !(this.dits ||= []).includes(x)) : []; if (l.length) { this.secret = this.tirer(l); this.dits.push(this.secret); } else this.secret = null;
    this.p = 0; this.eveil0 = this.eveil; this.aller('soin');
  }
  minutes(rang) { return this.unite * PAS[rang]; }
  finirSoin(ok) {
    const S = SOINS[this.soin], p = this.de(this.porteur), gain = this.minutes(ok ? S.rang : 'rate'); if (p) { if (ok) { p.faits++; if (S.rang === 'ose') p.oses++; } else p.rates++; }
    if (!ok) this.monter(9, 'geste', this.porteur, 'rate'); this.avancer(gain); this.bilan = { soin: this.soin, id: this.porteur, ok, gain: Math.round(gain), calme: this.eveil - this.eveil0 < 6 }; this.ev.push([ok ? 'fait' : 'rate', this.porteur, this.soin]); this.aller('fait');
  }
  avancer(m) { this.heure = Math.min(NUIT, this.heure + m); }
  // Après un soin ou une crise : la suite de la nuit, ou la fin d'un tiers.
  suite() {
    const c = Math.min(3, Math.floor(this.heure / (NUIT / 3) + 1e-6)); this.bilan = null;
    if (c > this.chapitre && !this.final) { this.chapitre = c; this.bruits = []; if (c < 3) { this.fini = 'chapitre'; this.attribuer(); this.prochainBruit = this.N.ecart[c] * 0.8; return; } const l = this.porteurs().map((x) => x.id), i = l.indexOf(this.porteur), t = i < 0 ? l : [...l.slice(i + 1), ...l.slice(0, i)]; this.final = t.slice(0, 8); if (l.length < 2) this.final = []; this.ev.push(['aube']); }
    this.passer();
  }
  // Qui garde quoi. Ça change à chaque tiers de la nuit.
  attribuer() { const l = this.melanger(LISTE); this.taches = {}; this.j.forEach((x, i) => { this.taches[x.id] = l[(i + this.chapitre) % l.length]; }); }

  // ---------- son sommeil ----------
  // Tout ce qui le dérange passe ici, avec sa cause : c'est elle qu'on nomme quand il ouvre un œil.
  monter(n, quoi, id, mot) { if (!(n > 0)) return; n *= this.N.gain; this.eveil = Math.min(100, this.eveil + n); this.trouble = this.t; const k = quoi + '|' + (id ?? ''), s = this.sources.get(k) || { quoi, id, n: 0, mot }; s.n += n; if (mot) s.mot = mot; this.sources.set(k, s); if (quoi === 'geste' && id !== null) { const p = this.de(id); if (p) p.secoue += n; } if (quoi === 'bruit') { const p = this.de(id); if (p) p.vacarmes += n; } }
  // Le calme efface tout dans la même proportion : ce qui vient d'arriver pèse donc plus que ce qui s'est passé il y a dix minutes.
  apaiser(n) { if (this.eveil <= 0) return; const k = Math.max(0, this.eveil - n) / this.eveil; this.eveil *= k; for (const s of this.sources.values()) s.n *= k; }
  geste() { return this.e === 'passe' && this.mains > 1 ? null : this.e === 'passe' && this.vers && this.pads === 'haut' ? this.vers : this.porteur; }
  remuer(dt) {
    const frais = this.t - this.agiteA < 0.35 ? this.agite : 0, seuil = this.e === 'soin' ? SOINS[this.soin].calme : SECOUSSE[this.e] ?? 4, trop = frais - seuil;
    if (frais > CHUTE) { this.agite = 0; return this.monter(110 / this.N.gain, 'geste', this.geste(), 'tombe'); }
    if (this.e === 'soin' && SOINS[this.soin].rang === 'ose') this.monter(EXCITE * dt, 'jeu', null, this.soin);
    if (trop > 0) this.monter(Math.min(SECOUSSE.plafond, trop * SECOUSSE.pente) * dt, 'geste', this.geste(), this.e === 'passe' ? 'passage' : 'secoue');
    if (this.e === 'passe' && this.mains === 0 && this.te > 1.5) { this.seul = (this.seul || 0) + dt; if (this.seul > 1.6) this.monter(ABANDON * dt, 'abandon', null); } else this.seul = 0;
    // Le bruit de la pièce ne compte ni pendant un vacarme de la maison, que tout le monde entend, ni pendant qu'on se passe le bébé.
    const vacarme = this.bruits.some((b) => b.t > BRUIT.prevenir) || this.t - (this.finBruit || -9) < 1.2; if (this.oreille && !vacarme && this.t - this.salleA < 0.35 && this.salle > 0.3 && (this.e === 'soin' && this.soin !== 'secret' || this.e === 'choix' || this.e === 'table')) this.monter(SALLE * this.salle * dt, 'salle', null);
  }
  // Une charge égale à toutes les tables : plus on est nombreux, plus il y a de bruits, et moins chacun dérange.
  charge() { return 1 + 0.12 * Math.max(0, Math.min(8, this.j.length - 4)); }
  gardiens() {
    const ok = this.j.filter((x) => (x.bot || x.la()) && x.id !== this.berceau && !this.bruits.some((b) => b.id === x.id)), prochain = this.e === 'passe' ? this.vers : this.suivant, libres = ok.filter((x) => x.id !== this.porteur && x.id !== prochain);
    // À deux ou trois, il n'y a pas toujours quelqu'un de libre : le téléphone posé sur la table sonne quand même, et n'importe qui peut le calmer.
    return libres.length ? libres : ok.filter((x) => x.id !== prochain).length ? ok.filter((x) => x.id !== prochain) : ok;
  }
  maison(dt) {
    for (const b of this.bruits) {
      const avant = b.t; b.t += dt; if (avant <= BRUIT.prevenir && b.t > BRUIT.prevenir) { this.ev.push(['vacarme', b.id, b.k]); this.neuf = true; }
      const j = this.de(b.id); if (j && j.bot && b.t > b.ia) { this.calmer(b.id, b.n); continue; }
      if (b.t > BRUIT.prevenir) this.monter(VACARME / this.charge() * dt, 'bruit', b.id, b.k);
    }
    const n = this.bruits.length; this.bruits = this.bruits.filter((b) => b.t < BRUIT.prevenir + BRUIT.crier); if (this.bruits.length < n) { this.finBruit = this.t; this.neuf = true; }
    if (!['choix', 'soin', 'passe', 'souffle'].includes(this.e) || this.final) return;
    this.prochainBruit -= dt; if (this.prochainBruit > 0 || this.bruits.length >= (this.chapitre > 1 ? 2 : 1) + (this.j.length > 7 ? 1 : 0)) return;
    this.prochainBruit = this.N.ecart[Math.min(2, this.chapitre)] / this.charge() * (0.7 + this.alea() * 0.6); const l = this.gardiens(); if (!l.length) return;
    const vieux = Math.min(...l.map((x) => x.dernier)), x = this.tirer(l.filter((y) => y.dernier <= vieux + 0.01)); x.dernier = this.t;
    this.bruits.push({ n: ++this.nBruits, id: x.id, k: this.taches[x.id], t: 0, ia: x.bot ? 1.5 + (1 - x.vif) * 2.6 + this.alea() * 2 : 0 }); this.ev.push(['bruit', x.id, this.taches[x.id]]); this.neuf = true;
  }
  calmer(id, n) { const b = this.bruits.find((x) => x.id === id && x.n === n); if (!b || b.t < 0.35) return; this.bruits = this.bruits.filter((x) => x !== b); if (b.t > BRUIT.prevenir) this.finBruit = this.t; const p = this.de(id); if (p) { p.calmes++; p.delais += b.t; } this.ev.push(['calme', id, b.k, b.t <= BRUIT.prevenir ? 1 : 0]); this.neuf = true; }

  // ---------- la crise ----------
  crier() {
    // Le coupable est celui qui a le plus pesé depuis le dernier réveil, s'il a pesé pour au moins trois dixièmes. Sinon, c'est toute la maison.
    const l = [...this.sources.values()].sort((a, b) => b.n - a.n), total = l.reduce((s, x) => s + x.n, 0), x = l[0] && l[0].n >= total * 0.3 ? l[0] : null, p = x && x.id !== null && x.id !== undefined ? this.de(x.id) : null;
    if (p) p.coupable++; this.reveils.push({ chapitre: this.chapitre, quoi: x ? x.quoi : 'maison', id: p ? p.id : null, mot: x ? x.mot : null, part: x ? x.n / total : 0 });
    this.sources.clear(); this.bruits = []; this.calme = 0; this.grogne = Math.min(6, (this.grogne ?? -1) + 1); this.scores.clear(); this.voix = 0; this.bilan = null; this.apres = null; this.repris = this.e === 'table' ? 'table' : null; this.ev.push(['oeil']); this.aller('crise');
  }
  bercer(dt) {
    if (this.te < BERCE.annonce) return; let s = 0, n = 0;
    for (const j of this.j) {
      const v = j.bot ? 0.45 + 0.35 * j.vif + 0.12 * Math.sin(this.t * 1.7 + j.vif * 9) : (this.scores.get(j.id) || { v: 0, t: -9 }), c = j.bot ? v : this.t - v.t < 1.2 ? v.v : 0, w = j.id === this.berceau ? BERCER.porteur : 1;
      if (!j.bot && !j.la() && j.id !== this.berceau) continue; s += c * w; n += w; j.berce += c * dt; j.crises += dt;
    }
    const corps = n ? s / n : 0, voix = this.t - (this.voixT || -9) < 1.2 ? this.voix : 0; this.corps = corps; this.calme = Math.min(100, this.calme + BERCER.corps * corps * (1 + BERCER.voix * voix) / (0.8 + BERCER.grogne * this.grogne) * dt);
  }
  finirCrise(ok) {
    this.eveil = ok ? 26 : 12; if (!ok) { this.doudous--; this.grogne -= 2; } this.avancer(this.minutes('crise')); this.apres = { ok, doudous: this.doudous }; this.ev.push([ok ? 'rendort' : 'hurle']); this.aller('apres');
  }

  pas(dt) {
    if (this.fini || !this.e) return; this.t += dt; this.te += dt; const e = this.e, avant = this.eveil;
    if (e === 'crise') { this.bercer(dt); if (this.calme >= 100) return this.finirCrise(true); if (this.te > BERCE.annonce + this.N.bercer) return this.finirCrise(false); return; }
    if (e === 'apres') { if (this.te > (this.apres.ok ? 3.4 : 4.6)) { if (this.doudous <= 0) { this.fini = 'perdu'; return; } if (this.repris === 'table') { this.table = 0; return this.aller('table'); } this.suite(); } return; }
    if (e === 'aube') { if (this.te > 5.5) this.fini = 'gagne'; return; }
    this.remuer(dt); this.maison(dt);
    if (this.eveil >= 100) return this.crier(); if (this.eveil === avant) this.apaiser(this.N.repos * (e === 'soin' ? (SOINS[this.soin].rang === 'doux' ? 2.4 : 0) : e === 'souffle' || e === 'fait' ? 1.6 : 1) * dt);
    if (e === 'souffle' && this.te > 2.6) return this.proposer(); if (e === 'choix' && this.te > 9) return this.choisir(0);
    if (e === 'soin') { if (this.p >= 1) return this.finirSoin(true); if (this.te > SOINS[this.soin].temps) return this.finirSoin(false); }
    if (e === 'fait' && this.te > 2.6) return this.suite(); if (e === 'table') this.poser(dt);
  }
  // Plus personne ne le touche, plus personne ne parle, six secondes. Un frémissement, et on recommence ; s'ils traînent, le soleil finit par le chatouiller.
  poser(dt) {
    if (this.te < 1.2) return; const bouge = this.t - this.agiteA < 0.35 && this.agite > SECOUSSE.table, parle = this.oreille && this.t - this.salleA < 0.35 && this.salle > 0.3; if (bouge || parle || this.mains > 0) this.table = Math.max(0, this.table - 2.5 * dt); else this.table += dt;
    if (this.table >= TABLE.calme) { this.heure = NUIT; this.eveil = 0; this.ev.push(['soleil']); return this.aller('aube'); } if (this.te > TABLE.patience) this.monter(5 * dt, 'soleil', null);
  }

  // ---------- ce que disent les téléphones ----------
  // Le berceau : a la vivacité la plus forte depuis le dernier envoi, m le bruit de la pièce, d le nombre de doigts posés, h la bande tenue (1 en bas, 2 en haut), p l'avancée du soin, f une maladresse et son poids, r et v pour bercer et chanter.
  berceauDit(v) {
    this.vu = this.t; if (v.a !== undefined) { this.agite = borne(v.a, 0, 60); this.agiteA = this.t; } if (v.m !== undefined) { this.salle = borne(v.m, 0, 1); this.salleA = this.t; } if (v.d !== undefined) this.mains = Math.floor(borne(v.d, 0, 5)); if (v.h !== undefined) this.pads = v.h === 2 ? 'haut' : 'bas';
    if (this.e === 'soin' && v.p !== undefined && v.s === this.tour) this.p = Math.min(borne(v.p, 0, 1), Math.max(0, this.te - 0.4) / SOINS[this.soin].mini);
    if (this.e === 'soin' && v.f !== undefined && v.s === this.tour && this.t - (this.fauteT || -9) > 0.25) { this.fauteT = this.t; this.monter(borne(v.f, 0, 16), 'geste', this.porteur, this.soin); this.ev.push(['faute', this.porteur]); }
    if (this.e === 'crise' && v.v !== undefined) { this.voix += (borne(v.v, 0, 1) - this.voix) * 0.5; this.voixT = this.t; }
    if (this.e === 'passe' && v.o === this.tour && this.te > 0.5) this.pris();
  }
  berceDit(id, r) { if (this.e === 'crise') this.scores.set(id, { v: borne(r, 0, 1), t: this.t }); }
  // Personne ne le prend : la personne n'est plus là. On ne la redemande qu'à son retour.
  absente() { if (this.e !== 'passe' || this.te < 6) return false; const x = this.de(this.vers); if (this.porteurs().length > 2 && x) x.absent = true; this.file = this.file.filter((id) => id !== this.vers || !x || !x.absent); this.passer(); return true; }
  trame(ev = []) {
    const r = (x) => Math.round(x * 100) / 100; return { e: this.e, n: this.tour, te: r(this.te), x: Math.round(this.eveil * 10) / 10, p: r(this.e === 'table' ? (this.table || 0) / TABLE.calme : this.p || 0), h: Math.round(this.heure), b: this.bruits.map((b) => [b.n, b.id, b.k, r(b.t)]), c: Math.round(this.calme * 10) / 10, co: r(this.corps || 0), v: r(this.voix), ...(this.e === 'crise' ? { s: Object.fromEntries([...this.scores].map(([id, x]) => [id, r(x.v)])) } : {}), ...(ev.length ? { ev } : {}) };
  }
}
