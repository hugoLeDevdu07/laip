// La Guerre des comptoirs, un duel entier, sans réseau : deux bars face à face, une rue entre les deux, six époques.
// Chaque côté raisonne dans son propre sens : `p` est la distance parcourue depuis son bar, de 0 à LONGUEUR.
// Équilibre vérifié par outils/comptoirs-mesures.js : tout ce qui coûte ou rapporte est chiffré ici.
export const DUREE = 240; // secondes d'un duel normal
export const LONGUEUR = 44, ECART = 1.7, MAX_TROUPES = 9, MAX_FILE = 5;

// Le triangle : la fêtarde rattrape les lanceurs, les lanceurs usent le videur de loin, le videur arrête les fêtardes. Le fût ne sait que défoncer les portes.
// Valeurs de la première époque. pv et force (dégâts par seconde) sont réglés pour que, à dépense égale, chacun gagne un duel et perde l'autre.
export const TROUPES = {
  fetarde: { cout: 50, pv: 95, force: 30, vitesse: 5.4, portee: 3.2, cadence: 0.6, prepa: 1.3, bat: 'lanceur' },
  videur: { cout: 100, pv: 240, force: 33, vitesse: 2.9, portee: 3.2, cadence: 1.1, prepa: 2.4, bat: 'fetarde' },
  lanceur: { cout: 75, pv: 70, force: 23, vitesse: 3.3, portee: 7.5, cadence: 1.3, prepa: 1.9, bat: 'videur' },
  fut: { cout: 150, pv: 400, force: 18, vitesse: 2.6, portee: 3.2, cadence: 1.4, prepa: 3, porte: 105 }, // `porte` : force contre le bar
};
export const ROLES = Object.keys(TROUPES);
export const AVANTAGE = 1.6, FAIBLESSE = 0.6; // dégâts multipliés contre sa proie, et contre celui qui nous chasse

// Une époque multiplie les prix, les revenus et la puissance. La puissance monte un peu plus vite que les prix : changer d'époque vaut toujours le coup, sans être décisif.
export const EPOQUES = [
  { nom: 'Caverne', prix: 1, puissance: 1, revenu: 1, suivante: 200, coup: 120, attaque: 'Ruée de mammouths', noms: { fetarde: 'Tambourineuse', videur: 'Homme-gourdin', lanceur: 'Lanceuse d’os', fut: 'Mammouth à défenses' } },
  { nom: 'Banquet antique', prix: 1.4, puissance: 1.48, revenu: 1.4, suivante: 360, coup: 175, attaque: 'Averse d’amphores', noms: { fetarde: 'Bacchante', videur: 'Gladiateur', lanceur: 'Lanceuse d’olives', fut: 'Char à amphore' } },
  { nom: 'Taverne des pirates', prix: 2, puissance: 2.25, revenu: 2, suivante: 580, coup: 265, attaque: 'La vague du capitaine', noms: { fetarde: 'Flibustière', videur: 'Capitaine au crochet', lanceur: 'Canonnier de rhum', fut: 'Canon de bord' } },
  { nom: 'Saloon', prix: 2.8, puissance: 3.33, revenu: 2.8, suivante: 920, coup: 400, attaque: 'Tonneaux en cavale', noms: { fetarde: 'Danseuse de french cancan', videur: 'Shérif', lanceur: 'Lanceur de chopes', fut: 'Chariot de whisky' } },
  { nom: 'Discothèque', prix: 3.9, puissance: 4.92, revenu: 3.9, suivante: 1400, coup: 580, attaque: 'Fièvre du samedi soir', noms: { fetarde: 'Reine du patin', videur: 'Physio', lanceur: 'DJ lance-vinyles', fut: 'Boule à facettes' } },
  { nom: 'Bar orbital', prix: 5.5, puissance: 7.35, revenu: 5.5, suivante: null, coup: 850, attaque: 'Apesanteur générale', noms: { fetarde: 'Cyber-fêtarde', videur: 'Videur-robot', lanceur: 'Barman laser', fut: 'Fût à réaction' } },
];
export const DEPART = 160, REVENU = 12;          // pièces au départ, puis par seconde à la première époque
export const PRIME = 0.2;                          // un adversaire mis dehors rend un cinquième de son prix
export const RENOM = { gagne: 0.3, perdu: 0.3, temps: 1.5 }; // la renommée vient des bagarres, qu'on les gagne ou qu'on les perde : celui qui souffre avance aussi
export const SOLIDE = { bar: 1400 };                          // solidité d'un bar, multipliée par la puissance de l'époque (la part restante est conservée)
export const TIREUSE = { prix: [110, 170, 240], force: [20, 29, 38], portee: 13, contreFut: 0.45 }; // la défense du toit, trois niveaux ; trop chère pour tout prendre d'un coup au début, et un peu plus courte que la zone où l'on perd des clients
export const COUP = { degats: 100, attente: 22, mini: 0.6, maxi: 1.4 }; // dégâts à toute la rue, multipliés par la secousse (1 en moyenne)
// La terrasse : quand un adversaire est entré chez toi, tes clients s'en vont. `neutre` est la part de la rue, au milieu, où personne ne perd rien ;
// `fuite` est la part des clients perdue par seconde quand il est à ta porte. Entre les deux, la perte monte peu à peu.
export const TERRASSE = { neutre: 0.35, fuite: 0.022 };
// « Dernière commande » : à la fin du temps, plus de zone neutre, et les dégâts aux bars montent peu à peu, de 1 à `bar`. Le duel se conclut sans qu'un bar tombe d'un coup.
export const FIN = { part: 0.25, bar: 12, revenu: 1.4 };
// Sans limite de temps, seul un bar fermé arrête le duel. Pour qu'il finisse toujours, la nuit pèse peu à peu passé `calme` secondes : la zone neutre
// se resserre jusqu'à disparaître en `zone` secondes, et les dégâts aux bars gagnent une fois leur valeur toutes les `cran` secondes, sans plafond.
// Une rue vide depuis `vide` secondes ennuie tout le monde : les deux bars perdent des clients, `ennui` par seconde, jusqu'à ce que l'un des deux envoie quelqu'un.
export const LIBRE = { calme: 240, zone: 240, cran: 60, vide: 30, ennui: 0.01 };

// Les votes du public. Chaque effet touche les deux camps de la même façon : le public met l'ambiance, il ne choisit pas le vainqueur.
export const TOURNEES = {
  happy: { nom: 'Happy hour', icone: '🍹', texte: 'Troupes à moitié prix', duree: 9 },
  mouille: { nom: 'Sol mouillé', icone: '🧽', texte: 'Tout le monde patine, à demi-vitesse', duree: 13 },
  panne: { nom: 'Panne de pression', icone: '🔧', texte: 'Les tireuses des toits ne marchent plus', duree: 15 },
  rouge: { nom: 'Coup de chaud', icone: '🌶️', texte: 'Tous les coups font une fois et demie plus mal', duree: 13 },
  pourboire: { nom: 'Pluie de pourboires', icone: '💰', texte: 'Les pièces tombent deux fois plus vite', duree: 11 },
  ardoise: { nom: 'L’ardoise', icone: '🧾', texte: 'Le perdant de ce duel prend une pénalité double', duree: 5 },
};
const VOTE = { premier: 26, tous: 36, duree: 10 };

export const prix = (camp, role, monde) => Math.round(TROUPES[role].cout * EPOQUES[camp.epoque].prix * (monde && monde.actif('happy') ? 0.5 : 1));

export class Monde {
  // rythme : une partie courte va plus vite, pour que les six époques aient le temps d'arriver.
  constructor({ duree = DUREE, libre = false, hasard = Math.random } = {}) {
    this.libre = libre; this.desert = 0; this.duree = libre ? DUREE : duree; this.rythme = Math.sqrt(DUREE / this.duree); this.hasard = hasard; this.t = 0; this.fini = null; this.vainqueur = null; this.ev = []; this.numero = 0; this.ardoise = false;
    this.camps = [0, 1].map((c) => ({ c, or: DEPART, renom: 0, epoque: 0, vie: 1, tireuse: 0, recharge: 0, coupA: 0, file: [], prepa: 0, troupes: [],
      bilan: { envoyes: { fetarde: 0, videur: 0, lanceur: 0, fut: 0 }, sortis: 0, coups: 0, secousse: 0, depense: 0, fuite: 0, epoques: [0] } }));
    this.vote = null; this.tournee = null; this.prochainVote = VOTE.premier * (duree < 180 ? 0.8 : 1); this.vus = [];
  }
  // Un double de ce monde, sans votes ni hasard, pour réfléchir à la suite.
  copie() { const m = Object.create(Monde.prototype); return Object.assign(m, this, { ev: [], hasard: () => 0.5, prochainVote: 1e9, vote: null, vus: [], camps: this.camps.map((c) => ({ ...c, file: c.file.slice(), troupes: c.troupes.map((u) => ({ ...u })), bilan: { ...c.bilan, envoyes: { ...c.bilan.envoyes } } })) }); }
  actif(k) { return !!this.tournee && this.tournee.id === k && this.t < this.tournee.fin; }
  // Où on se bat, vu du camp 0 : -1 devant son bar, 0 au milieu de la rue, 1 devant l'autre bar.
  get front() { const [a, b] = this.camps.map((c) => (c.troupes[0] ? c.troupes[0].p : 0)); return !this.camps[0].troupes.length && !this.camps[1].troupes.length ? 0 : (a - b) / LONGUEUR; }
  // Qui est entré chez qui : 0 dans la zone neutre, jusqu'à 1 quand le camp 0 est à la porte d'en face, -1 dans l'autre sens.
  // Seule compte la place du premier de la file : une troupe encore de son côté de la rue ne fait fuir personne.
  get nuit() { return this.libre ? Math.max(0, this.t - LIBRE.calme) : 0; }
  get ferveur() { if (this.libre) return 1 + this.nuit / LIBRE.cran; const x = (this.t / this.duree - 1 + FIN.part) / FIN.part; return x > 0 ? 1 + (FIN.bar - 1) * Math.min(1, x) : 1; }
  get neutre() { return this.tardif ? 0 : TERRASSE.neutre * Math.max(0, 1 - this.nuit / LIBRE.zone); }
  get invasion() { const z = this.neutre, [a, b] = this.camps.map((c) => (c.troupes[0] ? Math.max(0, (2 * c.troupes[0].p / LONGUEUR - 1 - z) / (1 - z)) : 0)); return a - b; }
  get tardif() { return !this.libre && this.t >= this.duree * (1 - FIN.part); }
  coutTireuse(c) { return c.tireuse >= 3 ? null : Math.round(TIREUSE.prix[c.tireuse] * EPOQUES[c.epoque].prix); }

  // ---------- ce que demande un joueur ; vrai si c'est fait ----------
  former(i, role) {
    const c = this.camps[i], T = Object.hasOwn(TROUPES, role) && TROUPES[role]; if (this.fini || !T || c.file.length >= MAX_FILE || c.troupes.length + c.file.length >= MAX_TROUPES) return false;
    const p = prix(c, role, this); if (c.or < p) return false;
    c.or -= p; c.bilan.depense += p; c.file.push({ role, epoque: c.epoque, paye: p }); return true;
  }
  annuler(i) { const c = this.camps[i], q = !this.fini && c.file.length ? c.file.pop() : null; if (!q) return false; c.or += q.paye; c.bilan.depense -= q.paye; if (!c.file.length) c.prepa = 0; return true; }
  renforcer(i) { const c = this.camps[i], p = this.coutTireuse(c); if (this.fini || p === null || c.or < p) return false; c.or -= p; c.bilan.depense += p; c.tireuse++; this.ev.push(['tireuse', i, c.tireuse]); return true; }
  evoluer(i) {
    const c = this.camps[i], s = EPOQUES[c.epoque].suivante; if (this.fini || !s || c.renom < s) return false;
    c.renom -= s; c.epoque++; c.bilan.epoques.push(Math.round(this.t)); this.ev.push(['epoque', i, c.epoque]); return true;
  }
  // `secousse` : 0 à 1, la force avec laquelle le joueur a secoué son téléphone (ou tapoté). 0,5 en moyenne, donc une puissance de 1.
  frapper(i, secousse = 0.5) {
    const c = this.camps[i], E = EPOQUES[c.epoque]; if (this.fini || c.renom < E.coup || this.t < c.coupA) return false;
    const f = COUP.mini + (COUP.maxi - COUP.mini) * Math.max(0, Math.min(1, +secousse || 0)); c.renom -= E.coup; c.coupA = this.t + COUP.attente; c.bilan.coups++; c.bilan.secousse = Math.max(c.bilan.secousse, f);
    this.ev.push(['coup', i, c.epoque, Math.round(f * 100)]);
    for (const u of this.camps[1 - i].troupes) this.blesser(u, COUP.degats * E.puissance * f, i);
    return true;
  }
  voter(choix, qui) { if (this.vote && [0, 1].includes(choix)) { this.vote.voix[qui] = choix; return true; } return false; }

  // ---------- un instant de jeu ----------
  blesser(u, d, auteur) { u.pv -= d; u.touche = this.t; if (u.pv <= 0) u.par = auteur; }
  pas(dt) {
    if (this.fini) return; this.t += dt; const d = dt * this.rythme;
    this.tourner(); if (this.libre) this.veiller(dt);
    for (const c of this.camps) {
      const E = EPOQUES[c.epoque];
      c.or += REVENU * E.revenu * d * (this.actif('pourboire') ? 2 : 1) * (this.tardif ? FIN.revenu : 1); c.renom += RENOM.temps * E.revenu * d;
      if (c.file.length) { c.prepa += d; const q = c.file[0], T = TROUPES[q.role]; if (c.prepa >= T.prepa && !c.troupes.some((u) => u.p < ECART)) { c.prepa = 0; c.file.shift(); const f = EPOQUES[q.epoque].puissance; c.bilan.envoyes[q.role]++; c.troupes.push({ n: ++this.numero, role: q.role, epoque: q.epoque, p: 0, pv: T.pv * f, max: T.pv * f, force: T.force * f, attend: 0, coups: 0, bouge: true, touche: -9 }); } }
    }
    for (const c of this.camps) c.troupes.sort((a, b) => b.p - a.p);
    // On avance d'abord, on frappe ensuite, et les coups des deux camps partent ensemble : jouer à gauche ou à droite revient au même.
    const face = [1, 0].map((o) => { const v = this.camps[o].troupes[0]; return v ? LONGUEUR - v.p : LONGUEUR; });
    for (const c of this.camps) {
      let devant = Infinity; const v = d * (this.actif('mouille') ? 0.5 : 1);
      for (const u of c.troupes) {
        const T = TROUPES[u.role], but = Math.min(devant - ECART, face[c.c] - Math.min(T.portee, T.portee > 5 ? T.portee * 0.92 : 1.6), LONGUEUR - 1.2), avance = Math.min(T.vitesse * v, but - u.p);
        u.bouge = avance > 1e-3; if (u.bouge) u.p += avance; devant = u.p;
      }
    }
    const coups = [], chaud = this.actif('rouge') ? 1.5 : 1;
    for (const c of this.camps) {
      const adv = this.camps[1 - c.c];
      for (const u of c.troupes) {
        u.attend -= d; if (u.attend > 0) continue;
        const T = TROUPES[u.role], cible = adv.troupes.reduce((m, x) => { const e = LONGUEUR - x.p - u.p; return e <= T.portee && (!m || e < m[0]) ? [e, x] : m; }, null), f = u.force * T.cadence * chaud * (0.9 + this.hasard() * 0.2);
        if (cible) { coups.push([cible[1], f * (T.bat === cible[1].role ? AVANTAGE : TROUPES[cible[1].role].bat === u.role ? FAIBLESSE : 1), c.c]); u.attend = T.cadence; u.coups++; }
        else if (LONGUEUR - u.p <= T.portee) { const g = (T.porte ? f * T.porte / T.force : f) * this.ferveur; coups.push([adv, g, c.c]); u.attend = T.cadence; u.coups++; }
      }
      if (c.tireuse && !this.actif('panne')) {
        c.recharge -= d; const x = adv.troupes[0];
        if (c.recharge <= 0 && x && LONGUEUR - x.p <= TIREUSE.portee) { c.recharge = 0.8; coups.push([x, TIREUSE.force[c.tireuse - 1] * EPOQUES[c.epoque].puissance * 0.8 * chaud * (x.role === 'fut' ? TIREUSE.contreFut : 1), c.c]); this.ev.push(['jet', c.c, x.n]); }
      }
    }
    for (const [x, f, auteur] of coups) { if (x.troupes) x.vie -= f / (SOLIDE.bar * EPOQUES[x.epoque].puissance); else this.blesser(x, f, auteur); }
    const f = this.invasion; if (f) { const c = this.camps[f > 0 ? 1 : 0], x = Math.abs(f) * TERRASSE.fuite * d * this.ferveur; c.vie -= x; c.bilan.fuite += x; }
    for (const c of this.camps) {
      const morts = c.troupes.filter((u) => u.pv <= 0); if (!morts.length) continue; const adv = this.camps[1 - c.c];
      for (const u of morts) { const v = TROUPES[u.role].cout * EPOQUES[u.epoque].prix; adv.or += v * PRIME; adv.renom += v * RENOM.gagne; c.renom += v * RENOM.perdu; adv.bilan.sortis++; this.ev.push(['dehors', c.c, u.n, u.role, u.epoque, Math.round(u.p * 10) / 10]); }
      c.troupes = c.troupes.filter((u) => u.pv > 0);
    }
    const [a, b] = this.camps; if (a.vie <= 0 || b.vie <= 0) return this.finir('bar'); if (!this.libre && this.t >= this.duree) this.finir('temps');
  }
  // Sans limite de temps : annoncer que la nuit avance, et vider les deux bars quand plus personne n'envoie rien.
  veiller(dt) {
    if (this.t >= LIBRE.calme && this.t - dt < LIBRE.calme) this.ev.push(['nuit']);
    this.desert = this.camps.some((c) => c.troupes.length) ? 0 : this.desert + dt; if (this.desert < LIBRE.vide) return;
    if (this.desert - dt < LIBRE.vide) this.ev.push(['deserte']); for (const c of this.camps) c.vie -= LIBRE.ennui * this.ferveur * dt;
  }
  finir(raison) { const [a, b] = this.camps.map((c) => Math.max(0, Math.round(c.vie * 100))); for (const c of this.camps) c.vie = Math.max(0, c.vie); this.fini = raison; this.vote = null; this.vainqueur = a === b ? null : a > b ? 0 : 1; this.ev.push(['fin', this.vainqueur]); }
  tourner() {
    if (this.vote && this.t >= this.vote.fin) {
      const v = Object.values(this.vote.voix), un = v.filter((x) => x === 1).length, zero = v.length - un, id = this.vote.choix[un === zero ? Math.floor(this.hasard() * 2) : un > zero ? 1 : 0];
      this.vote = null; this.tournee = { id, fin: this.t + TOURNEES[id].duree }; if (id === 'ardoise') this.ardoise = true; this.ev.push(['tournee', id]);
    }
    if (!this.vote && this.t >= this.prochainVote && (this.libre || this.t < this.duree - 25)) {
      const l = Object.keys(TOURNEES).filter((k) => !this.vus.includes(k)).sort(() => this.hasard() - 0.5).slice(0, 2); if (l.length < 2) { this.vus = this.ardoise ? ['ardoise'] : []; return; }
      this.vus.push(...l); this.vote = { choix: l, voix: {}, fin: this.t + VOTE.duree }; this.prochainVote = this.t + VOTE.tous * (this.duree < 180 ? 0.8 : 1); this.ev.push(['vote']);
    }
  }
}

// ---------- un patron joué par l'ordinateur ----------
// niveau : 0 (distrait) à 1 (redoutable). gouts : ses troupes préférées. connu : ce que la Bête sait des habitudes d'en face (part de chaque troupe).
const vaut = (c) => c.troupes.reduce((s, u) => s + TROUPES[u.role].cout * EPOQUES[u.epoque].prix * u.pv / u.max, 0);
export class Patron {
  constructor(monde, i, { niveau = 0.6, gouts = {}, connu = null, plan = null, essai = {} } = {}) { Object.assign(this, { essai, m: monde, i, niveau, gouts, connu, plan, pense: 0.5, envie: null }); }
  pas(dt) { this.pense -= dt * this.m.rythme; if (this.pense > 0 || this.m.fini) return; this.pense = 0.35 + (1 - this.niveau) * 1.9 * (0.6 + this.m.hasard() * 0.8); this.agir(); }
  // Quelle troupe ensuite ? On répond à ce qui est dans la rue, sinon à ce que l'autre envoie d'habitude.
  choisir() {
    const m = this.m, moi = m.camps[this.i], lui = m.camps[1 - this.i], vu = { fetarde: 0, videur: 0, lanceur: 0, fut: 0 }, p = {};
    for (const u of lui.troupes) vu[u.role] += TROUPES[u.role].cout;
    if (this.connu) for (const r in vu) vu[r] += 90 * (this.connu[r] || 0); const total = Object.values(vu).reduce((a, b) => a + b, 0) || 1;
    for (const r of ['fetarde', 'videur', 'lanceur']) p[r] = 0.35 + (this.gouts[r] || 0) + this.niveau * 3.2 * vu[TROUPES[r].bat] / total;
    const mienne = moi.troupes.concat(moi.file), devant = mienne.filter((u) => u.role === 'videur').length; if (!devant) p.lanceur *= 0.5; if (vu.fut) p.fetarde += this.niveau * vu.fut / total;
    p.fut = (vaut(moi) > vaut(lui) * 1.15 + 60 * EPOQUES[moi.epoque].prix && mienne.filter((u) => u.role === 'fut').length < 2 ? 0.4 + this.niveau * 1.3 : 0.04) + (this.gouts.fut || 0);
    let s = Object.values(p).reduce((a, b) => a + b, 0) * m.hasard(); for (const r in p) if ((s -= p[r]) <= 0) return r; return 'videur';
  }
  // Un bon patron imagine la suite, sans voir la file d'attente d'en face : il joue chaque choix dans sa tête, quelques secondes, et garde celui qui finit le mieux.
  imaginer() {
    const m = this.m, i = this.i, notes = {}; for (const r of ROLES) { const c = m.copie(), moi = c.camps[i], lui = c.camps[1 - i]; lui.file = []; if (moi.or < prix(moi, r, c)) moi.or = prix(moi, r, c); if (!c.former(i, r)) return null; const v0 = moi.vie - lui.vie; for (let t = 0; t < 16; t += 0.25) c.pas(0.25); const e = EPOQUES[moi.epoque].prix; notes[r] = (moi.vie - lui.vie - v0) * 900 + (vaut(moi) - vaut(lui)) / e + c.front * (i ? -1 : 1) * 300 - prix(moi, r) / e * 0.8; }
    return Object.keys(notes).reduce((a, b) => (notes[b] > notes[a] ? b : a));
  }
  agir() {
    const m = this.m, i = this.i, moi = m.camps[i], lui = m.camps[1 - i], E = EPOQUES[moi.epoque], menace = lui.troupes.length ? lui.troupes[0].p / LONGUEUR : 0, gros = vaut(lui);
    if (this.plan) return this.plan(m, i, this);
    if (E.suivante && moi.renom >= E.suivante) m.evoluer(i);
    // Le coup de comptoir retarde l'époque suivante : seulement si la rue est pleine, ou si le bar est en danger.
    const plein = gros > 290 * E.prix, danger = menace > 0.72 && gros > 170 * E.prix; if ((plein && (!E.suivante || m.hasard() < 0.35) || danger) && !this.essai.sansCoup && m.t >= moi.coupA && m.hasard() < 0.35 + this.niveau * 0.6) m.frapper(i, 0.3 + this.niveau * 0.35 + m.hasard() * 0.15);
    // La tireuse, oui, mais en gardant de quoi envoyer quelqu'un : tout mettre sur le toit quand on est envahi fait perdre.
    const pt = m.coutTireuse(moi); if (pt !== null && !this.essai.sansToit && moi.or >= pt && (menace > 0.55 && moi.or >= pt + TROUPES.fetarde.cout * E.prix && moi.tireuse < 2 && m.hasard() < 0.5 || moi.or > pt * 5)) return m.renforcer(i);
    if (this.niveau > 0.55 && m.vote && m.vote.choix.includes('happy') && moi.or < 200 * E.prix && menace < 0.4 && m.hasard() < 0.4) return;
    if (!this.envie || menace > 0.5 && this.niveau > 0.4 && m.hasard() < 0.5) this.envie = (m.hasard() < this.niveau * 1.15 && this.imaginer()) || this.choisir();
    if (m.former(i, this.envie)) this.envie = null; else if (moi.or > 300 * E.prix) this.envie = null;
  }
}
// Un duel entre deux ordinateurs, joué d'un trait.
export function simuler(monde, patrons, pas = 0.1) { let k = 0; while (!monde.fini) { const o = k++ % 2 ? [...patrons].reverse() : patrons; for (const p of o) p.pas(pas); // chacun son tour de réfléchir en premier
    monde.pas(pas); if (monde.ev.length > 50) monde.ev = []; } return monde; }
