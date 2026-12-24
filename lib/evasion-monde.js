// Le monde du Labyrinthe (identifiant interne : evasion) : le labyrinthe, les déplacements, les chasseurs et les bonus. Aucune dépendance au réseau :
// on peut y jouer des centaines de manches par seconde en simulation (outils/evasion.test.js).
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // haut, droite, bas, gauche
const oppose = (d) => (d + 2) % 4, hasard = (l) => l[Math.floor(Math.random() * l.length)];

// La rareté d'un bonus suit ce qu'il vaut, mesuré sur 900 parties simulées par bonus : de combien un seul exemplaire ramassé
// augmente les chances d'évasion du groupe (`vaut`, en points de pourcentage). Rareté x valeur est à peu près constant : un bonus
// fort est rare, un bonus modeste est courant. Seul le cœur sort plus souvent que sa valeur, pour qu'un joueur pris n'attende pas trop.
// Pour refaire la mesure après un réglage : node outils/evasion-mesures.js bonus
export const BONUS = {
  turbo: { nom: 'Turbo', icone: '⚡', texte: 'File à toute allure', poids: 7, vaut: 1.8 },
  bouclier: { nom: 'Bouclier', icone: '🛡️', texte: 'Encaisse un contact et assomme le chasseur', poids: 2, vaut: 7.1 },
  gel: { nom: 'Coup de gel', icone: '❄️', texte: 'Fige tous les chasseurs', poids: 2, vaut: 7.4 },
  cape: { nom: 'Cape', icone: '👻', texte: 'Invisible et intouchable', poids: 2, vaut: 6.8 },
  portail: { nom: 'Portail', icone: '🌀', texte: 'T’envoie loin des chasseurs', poids: 3, vaut: 4.6 },
  appat: { nom: 'Appât', icone: '🍖', texte: 'Attire les chasseurs IA', poids: 3, vaut: 4.3 },
  revanche: { nom: 'Revanche', icone: '😈', texte: 'Tout le monde peut croquer les chasseurs', poids: 2, vaut: 7 },
  coeur: { nom: 'Cœur', icone: '❤️', texte: 'Libère un joueur pris', poids: 5, vaut: 9.7 }, // n'apparaît que si quelqu'un est pris
};
export const PERSOS = [
  { nom: 'La Traqueuse', couleur: '#ff5a5a', texte: 'va droit sur le fuyard le plus proche' },
  { nom: 'L’Embusquée', couleur: '#b48cff', texte: 'devine où tu vas tourner et t’y attend' },
  { nom: 'La Gardienne', couleur: '#8fc4ff', texte: 'rôde autour des clés et de la sortie' },
  { nom: 'La Fantasque', couleur: '#ffb14a', texte: 'imprévisible, même pour elle' },
];
// Un fuyard et un zombie gagnent autant en moyenne (environ 200 à 350 points par manche). Une prise vaut donc plus cher quand les
// proies sont rares et les zombies nombreux : prise x (zombies + 1) / fuyards.
export const POINTS = { piece: 5, cle: 40, liberer: 60, croquer: 20, prise: 200, evade: 300, rang: 25, victoire: 260 };
// L'équilibre visé : une chance sur deux de s'évader, quels que soient le nombre de fuyards, de zombies et de chasseuses.
// La pression règle la vitesse et la ruse des poursuivants. Cette formule résume un calage par simulation (une manche gagnée la fait
// monter, une manche perdue la fait descendre, jusqu'à se stabiliser). Vérification : node outils/evasion-mesures.js equilibre
export function pressionJuste(f, z, ia) {
  return Math.max(-1.15, Math.min(1.7, (z ? -1.08 : -1.22) + 0.737 * f - 0.055 * f * f - 0.642 * z + 0.07 * z * z - 0.036 * f * z + 0.338 * (4 - ia)));
}
const TAILLES = [[3, 15, 9], [5, 17, 10], [99, 21, 12]];

// ---------- labyrinthe ----------
// Symétrique comme une borne d'arcade, sans cul-de-sac : il y a toujours une issue, sauf si on t'encercle.
export function creerCarte(L, H) {
  const N = L * H, ouvert = new Uint8Array(N), m = (L - 1) / 2;
  const miroir = (c) => c - (c % L) + (L - 1 - (c % L)), dMiroir = (d) => (d % 2 ? oppose(d) : d);
  const voisin = (c, d) => { const x = (c % L) + DIRS[d][0], y = Math.floor(c / L) + DIRS[d][1]; return x < 0 || y < 0 || x >= L || y >= H ? -1 : y * L + x; };
  const percer = (c, d) => { for (const [a, e] of [[c, d], [miroir(c), dMiroir(d)]]) { const v = voisin(a, e); ouvert[a] |= 1 << e; ouvert[v] |= 1 << oppose(e); } };
  const aGauche = (c, d) => { const v = voisin(c, d); return v >= 0 && v % L <= m ? v : -1; };
  const vus = new Set([m + Math.floor(H / 2) * L]), pile = [...vus];
  while (pile.length) {
    const c = pile[pile.length - 1], l = [0, 1, 2, 3].filter((d) => aGauche(c, d) >= 0 && !vus.has(aGauche(c, d)));
    if (!l.length) { pile.pop(); continue; }
    const d = hasard(l); percer(c, d); vus.add(voisin(c, d)); pile.push(voisin(c, d));
  }
  const sorties = (c) => [0, 1, 2, 3].filter((d) => ouvert[c] & (1 << d));
  // Percer ne doit pas créer de carré vide de quatre cases : on garderait des couloirs, pas des places.
  const creux = (c, d) => { const v = voisin(c, d); return [(d + 1) % 4, (d + 3) % 4].some((p) => { const cp = voisin(c, p); return cp >= 0 && ouvert[c] & (1 << p) && ouvert[v] & (1 << p) && ouvert[cp] & (1 << d); }); };
  for (let c = 0; c < N; c++) while (c % L <= m && sorties(c).length < 2) {
    const l = [0, 1, 2, 3].filter((d) => aGauche(c, d) >= 0 && !(ouvert[c] & (1 << d))), bons = l.filter((d) => !creux(c, d));
    percer(c, hasard(bons.length ? bons : l));
  }
  for (let k = 0; k < N * 0.09; k++) { const c = Math.floor(Math.random() * N), d = Math.floor(Math.random() * 4); if (c % L <= m && aGauche(c, d) >= 0 && !(ouvert[c] & (1 << d)) && !creux(c, d)) percer(c, d); }
  // Toutes les distances, une fois pour toutes : les chasseurs n'ont plus qu'à lire le tableau.
  const dist = new Uint8Array(N * N).fill(255);
  for (let s = 0; s < N; s++) {
    const f = [s]; dist[s * N + s] = 0;
    for (let i = 0; i < f.length; i++) for (const d of sorties(f[i])) { const v = voisin(f[i], d); if (dist[s * N + v] === 255) { dist[s * N + v] = dist[s * N + f[i]] + 1; f.push(v); } }
  }
  return { L, H, N, ouvert, sorties, voisin, d: (a, b) => dist[a * N + b] };
}

// ---------- monde ----------
let numero = Date.now() % 1e9; // un numéro par labyrinthe, pour qu'un écran ne mélange jamais deux terrains
export class Monde {
  // joueurs : [{ id, role: 'fuyard' | 'chasseur', ia: () => booléen, habitudes }]
  constructor({ joueurs, chasseursIA = 4, pression = 0.5, contagion = false, maladresse = 0.08, seuls = null }) {
    const fuyards = joueurs.filter((j) => j.role === 'fuyard').length, [, L, H] = TAILLES.find(([n]) => joueurs.length <= n);
    const k = this.carte = creerCarte(L, H);
    Object.assign(this, { n: ++numero, t: 0, pression, contagion, maladresse, seuls, ev: [], sauves: 0, appat: null, gel: 0, revanche: 0, prochainBonus: 5, fini: null });
    this.prime = Math.round(POINTS.prise * (joueurs.length - fuyards + 1) / fuyards / 5) * 5;
    this.repaire = (L - 1) / 2 + Math.floor(H / 2) * L;
    const coins = [0, L - 1, (H - 1) * L, H * L - 1], depart = this.depart = hasard(coins);
    const parDistance = (c) => [...Array(k.N).keys()].sort((a, b) => k.d(c, a) - k.d(c, b));
    const max = k.d(depart, parDistance(depart)[k.N - 1]);
    const bords = [];
    for (let c = 0; c < k.N; c++) for (let d = 0; d < 4; d++) if (k.voisin(c, d) < 0 && k.d(depart, c) >= max * 0.6) bords.push({ c, d });
    this.sortie = { ...hasard(bords), ouverte: false };
    // Les clés sortent deux ou trois à la fois ; ramasser l'une fait apparaître la suivante ailleurs.
    // Il y en a une de moins par zombie humain en surnombre : sinon deux fuyards contre quatre zombies n'ont qu'une chance sur quatre.
    this.cles = []; this.clesTotal = (fuyards < 4 ? fuyards + 3 : fuyards * 2) - Math.max(0, Math.min(2, joueurs.length - 2 * fuyards)); this.clesPrises = 0; const visibles = fuyards <= 4 ? 2 : 3;
    this.bonus = []; this.pieces = new Uint8Array(k.N).fill(1);
    const places = parDistance(depart), antre = parDistance(this.repaire); let nf = 0, nc = 0;
    this.entites = [];
    const base = (o) => ({ dir: 1, prog: 0, voeu: -1, bouge: false, etat: 'actif', points: 0, turbo: 0, cape: 0, immunite: 0, assomme: 0, recharge: 0, bouclier: false, objet: null, suite: -1, n: 0, prises: 0, croques: 0, cles: 0, liberes: 0, frissons: 0, virages: [0, 0, 0], ...o });
    for (const j of joueurs) {
      const c = j.role === 'fuyard' ? places[nf++] : antre[nc++];
      this.entites.push(base({ id: j.id, role: j.role, ia: j.ia, habitudes: j.habitudes || [1, 1, 1], c, assomme: j.role === 'fuyard' ? 0 : 2.5 }));
    }
    for (let i = 0; i < chasseursIA; i++) this.entites.push(base({ id: 'ia' + i, role: 'chasseur', monstre: true, perso: i % 4, ia: () => true, c: antre[nc++], assomme: 1.5 + i * 1.2 }));
    for (const e of this.entites) { this.pieces[e.c] = 0; e.dir = hasard(k.sorties(e.c)); }
    this.pieces[this.sortie.c] = 0; for (let i = 0; i < visibles; i++) this.poserCle();
    for (let i = 0; i < 3; i++) this.pondre();
  }

  fuyards() { return this.entites.filter((e) => e.role === 'fuyard' && e.etat === 'actif'); }
  chasseurs() { return this.entites.filter((e) => e.role === 'chasseur' && e.etat === 'actif'); }
  dire(type, e, ...x) { this.ev.push([type, e ? this.entites.indexOf(e) : -1, ...x]); }
  xy(e) { const L = this.carte.L, [dx, dy] = e.prog ? DIRS[e.dir] : [0, 0]; return [(e.c % L) + dx * e.prog, Math.floor(e.c / L) + dy * e.prog]; }
  sensDe(e) { return e.prog > 0.5 ? this.carte.voisin(e.c, e.dir) : e.c; } // la case où il est, à l'arrondi près

  // ---------- commandes ----------
  // n : le numéro du geste, renvoyé au téléphone pour qu'il sache lesquels sont déjà pris en compte.
  diriger(id, d, n) { const e = this.entites.find((x) => x.id === id); if (e) { e.voeu = d; if (n) e.n = n; } }
  utiliser(id) {
    const e = this.entites.find((x) => x.id === id);
    if (!e || e.etat !== 'actif' || this.fini) return;
    if (e.role === 'chasseur') { if (e.recharge <= 0 && !this.fige(e)) { e.turbo = 0.9; e.recharge = 7; this.dire('bond', e); } return; }
    const o = e.objet; if (!o) return;
    e.objet = null; this.dire('usage', e, o);
    if (o === 'turbo') e.turbo = 6;
    if (o === 'cape') e.cape = 4;
    if (o === 'gel') this.gel = 2.5;
    if (o === 'revanche') { this.revanche = 5.5; for (const h of this.chasseurs()) if (h.monstre) { h.suite = -1; if (h.prog) this.retourner(h); } }
    if (o === 'appat') this.appat = { c: this.sensDe(e), reste: 9 };
    if (o === 'portail') {
      const h = this.chasseurs().map((x) => x.c), k = this.carte, loin = (c) => Math.min(20, ...h.map((x) => k.d(x, c)));
      const l = [...Array(k.N).keys()].filter((c) => c !== this.sortie.c).sort((a, b) => loin(b) - loin(a));
      e.c = hasard(l.slice(0, 8)); e.prog = 0; e.immunite = 1; this.ramasser(e);
    }
  }

  // ---------- déplacements ----------
  fige(e) { return e.assomme > 0 || (e.role === 'chasseur' && this.gel > 0); }
  vitesse(e) {
    if (e.role === 'fuyard') return 3.5 * (e.turbo > 0 ? 1.6 : 1);
    const colere = Math.min(0.35, this.t * 0.0025) + (this.sortie.ouverte ? 0.15 : 0);
    if (!e.monstre) return (3.35 + Math.max(-0.7, Math.min(0.5, (this.pression - 0.5) * 0.5)) + colere * 0.4) * (e.turbo > 0 ? 1.8 : 1) * (this.revanche > 0 ? 0.75 : 1);
    // Elles se mettent en train pendant douze secondes : le temps de comprendre où on est.
    return Math.min(3.45, 2.3 + this.pression * 1.2 + colere) * Math.min(1, 0.7 + this.t * 0.025) * (this.revanche > 0 ? 0.6 : 1);
  }
  retourner(e) { e.suite = -1; e.c = this.carte.voisin(e.c, e.dir); e.dir = oppose(e.dir); e.prog = 1 - e.prog; }
  passe(c, d) { return d >= 0 && !!(this.carte.ouvert[c] & (1 << d)); }
  avancer(e, dt) {
    let reste = this.vitesse(e) * dt; const auto = e.ia();
    if (!auto && e.prog > 0) {
      if (e.voeu === oppose(e.dir)) this.retourner(e);
      // Le doigt arrive un peu après le virage : on le laisse tourner quand même.
      else if (e.voeu !== e.dir && e.prog < 0.38 && this.passe(e.c, e.voeu)) { this.noterVirage(e, e.voeu); e.prog = 0; e.dir = e.voeu; e.virage = true; }
    }
    e.bouge = false;
    while (reste > 1e-9) {
      if (e.prog === 0) {
        if (auto) { const d = e.suite >= 0 && this.passe(e.c, e.suite) ? e.suite : e.role === 'fuyard' ? this.penserFuite(e) : this.penserChasse(e); e.suite = -1; if (d < 0) return; e.dir = d; }
        else if (e.virage) { /* virage déjà pris ci-dessus */ }
        else if (this.passe(e.c, e.voeu)) { this.noterVirage(e, e.voeu); e.dir = e.voeu; }
        else if (!this.passe(e.c, e.dir) || e.voeu < 0) return;
        else this.noterVirage(e, e.dir);
        e.virage = false;
      }
      const a = Math.min(reste, 1 - e.prog); e.prog += a; reste -= a; e.bouge = true;
      if (e.prog > 1 - 1e-9) { e.c = this.carte.voisin(e.c, e.dir); e.prog = 0; if (e.role === 'fuyard') { this.ramasser(e); if (e.etat !== 'actif') return; } }
    }
    // Une chasseuse choisit son virage un peu avant le carrefour : les téléphones peuvent la dessiner sans retard.
    if (e.monstre && e.suite < 0 && e.prog >= 0.6) { const c = e.c; e.c = this.carte.voisin(c, e.dir); e.suite = this.penserChasse(e); e.c = c; }
  }
  noterVirage(e, d) { // 0 à gauche, 1 tout droit, 2 à droite ; seulement s'il y avait un choix
    const rel = (d - e.dir + 5) % 4;
    if (rel < 3 && this.carte.sorties(e.c).filter((x) => x !== oppose(e.dir)).length > 1) e.virages[rel]++;
  }
  ramasser(e) {
    if (this.pieces[e.c]) { this.pieces[e.c] = 0; e.points += POINTS.piece; this.dire('piece', e, e.c); }
    if (this.cles.includes(e.c)) {
      this.cles = this.cles.filter((c) => c !== e.c); this.clesPrises++; e.points += POINTS.cle; e.cles++; this.dire('cle', e, e.c);
      if (this.clesPrises >= this.clesTotal) { this.sortie.ouverte = true; this.dire('porte', null); }
      else if (this.clesPrises + this.cles.length < this.clesTotal) this.poserCle();
    }
    const i = this.bonus.findIndex((b) => b.c === e.c);
    if (i >= 0) {
      const { type } = this.bonus[i], pris = this.entites.filter((y) => y.role === 'fuyard' && y.etat === 'pris');
      if (type === 'bouclier' ? !e.bouclier : type === 'coeur' ? pris.length : e.objet !== type) {
        this.bonus.splice(i, 1); this.dire('bonus', e, type);
        if (type === 'bouclier') e.bouclier = true;
        else if (type === 'coeur') { const l = hasard(pris); Object.assign(l, { etat: 'actif', c: e.c, prog: 0, dir: e.dir, voeu: -1, immunite: 3, bouclier: false }); e.liberes++; e.points += POINTS.liberer; this.dire('libre', l, this.entites.indexOf(e)); }
        else e.objet = type;
      }
    }
    if (e.c === this.sortie.c && this.sortie.ouverte) { e.etat = 'sauve'; this.sauves++; e.rang = this.sauves; e.points += POINTS.evade + Math.max(0, 4 - this.sauves) * POINTS.rang; this.dire('sauve', e); }
  }
  poserCle() { // loin des fuyards, des autres clés et de la sortie
    const k = this.carte, f = this.fuyards(), loin = (c) => Math.min(9, ...f.map((x) => k.d(c, x.c)), k.d(c, this.sortie.c) + 3, k.d(c, this.repaire) + 5, ...this.cles.map((x) => k.d(c, x))) + Math.random() * 3;
    const l = [...Array(k.N).keys()].filter((c) => !this.cles.includes(c) && c !== this.sortie.c && !this.bonus.some((b) => b.c === c)).map((c) => [loin(c), c]).sort((a, b) => b[0] - a[0]);
    this.cles.push(l[0][1]);
  }
  pondre() {
    const pris = this.entites.some((e) => e.role === 'fuyard' && e.etat === 'pris'), sac = [];
    for (const [t, b] of Object.entries(BONUS)) if (this.seuls && !this.seuls.includes(t)) continue; else if (t !== 'coeur' ? this.bonus.filter((x) => x.type === t).length < 2 : pris && !this.bonus.some((x) => x.type === t)) for (let i = 0; i < b.poids; i++) sac.push(t);
    if (!sac.length) return;
    const libre = (c) => c !== this.sortie.c && !this.cles.includes(c) && !this.bonus.some((x) => x.c === c) && !this.entites.some((e) => e.etat === 'actif' && this.carte.d(e.c, c) < 3);
    const l = [...Array(this.carte.N).keys()].filter(libre); if (!l.length) return;
    this.bonus.push({ type: hasard(sac), c: hasard(l) });
  }

  // ---------- la tête des chasseurs ----------
  penserChasse(e) {
    const k = this.carte, choix = k.sorties(e.c).filter((d) => d !== oppose(e.dir)), l = choix.length ? choix : k.sorties(e.c);
    const proies = this.fuyards().filter((f) => f.cape <= 0).sort((a, b) => k.d(e.c, a.c) - k.d(e.c, b.c));
    if (this.revanche > 0 && proies.length) return l.sort((a, b) => k.d(k.voisin(e.c, b), proies[0].c) - k.d(k.voisin(e.c, a), proies[0].c))[0];
    if (this.appat && k.d(e.c, this.appat.c) < 12) { if (e.c === this.appat.c) return -1; return this.vers(e, l, this.appat.c); }
    if (l.length > 1 && Math.random() < Math.max(0, 0.24 * (1 - this.pression))) return hasard(l);
    const cible = this.viser(e, proies);
    return this.vers(e, l, cible === e.c ? hasard(proies.length ? proies : [e]).c : cible);
  }
  vers(e, l, but) { const k = this.carte; return [...l].sort((a, b) => k.d(k.voisin(e.c, a), but) - k.d(k.voisin(e.c, b), but))[0]; }
  viser(e, proies) {
    const k = this.carte, p = proies[0], pres = p ? k.d(e.c, p.c) : 99;
    const errer = () => { if (e.but === undefined || k.d(e.c, e.but) < 2) e.but = Math.floor(Math.random() * k.N); return e.but; };
    // Un répit régulier, comme dans les vieilles bornes : elles se dispersent quelques secondes.
    if (!p || ((this.t + e.perso * 1.5) % 20 > 15.5 && pres > 2 && e.monstre)) return errer();
    if (e.perso === 1) { const autre = proies[1] && k.d(e.c, proies[1].c) < pres + 5 ? proies[1] : p; return pres < 3 ? p.c : this.deviner(autre, 4); }
    if (e.perso === 2) {
      if (pres < 5) return p.c;
      const r = this.sortie.ouverte ? [this.sortie.c] : [...this.cles];
      const but = r.sort((a, b) => k.d(a, p.c) - k.d(b, p.c))[0]; return k.d(e.c, but) < 3 ? this.deviner(p, 3) : but;
    }
    if (e.perso === 3) return pres < 4 ? p.c : errer();
    return p.c;
  }
  // Où sera ce fuyard dans n cases, s'il tourne comme d'habitude ? Les habitudes viennent de toutes ses parties.
  deviner(f, n) {
    let c = f.c, d = f.dir; const k = this.carte, h = f.habitudes.map((x, i) => x + f.virages[i] * 2);
    for (let i = 0; i < n; i++) {
      const l = [0, 1, 2].map((r) => ({ d: (d + r + 3) % 4, p: h[r] })).filter((x) => this.passe(c, x.d));
      d = l.length ? l.sort((a, b) => b.p - a.p)[0].d : oppose(d); if (!this.passe(c, d)) break; c = k.voisin(c, d);
    }
    return c;
  }

  // ---------- un fuyard joué par l'ordinateur ----------
  penserFuite(e) {
    const k = this.carte; if (Math.random() < this.maladresse) return hasard(k.sorties(e.c));
    const H = this.chasseurs().filter((h) => !this.fige(h) || h.assomme > 0), chasse = this.revanche > 1.2;
    const pres = Math.min(99, ...H.map((h) => k.d(h.c, e.c)));
    if (e.objet && pres <= 3 && !chasse && Math.random() < 0.6) this.utiliser(e.id);
    const amis = this.fuyards().filter((f) => f !== e);
    const buts = this.sortie.ouverte ? [[this.sortie.c, 0]] : this.cles.map((c) => [c, amis.some((a) => k.d(a.c, c) < k.d(e.c, c)) ? 7 : 0]);
    for (const b of this.bonus) buts.push([b.c, b.type === 'coeur' ? 1 : 5]);
    if (chasse && pres < 6) for (const h of H) buts.push([h.c, -4]);
    let mieux = -1, note = -1e9;
    for (const d of k.sorties(e.c)) {
      const v = k.voisin(e.c, d); let n = -Math.min(...buts.map(([c, p]) => k.d(v, c) + p)) + (this.pieces[v] ? 0.4 : 0) - (d === oppose(e.dir) ? 0.9 : 0) + Math.random() * 0.5;
      if (!chasse && e.cape <= 0 && !(this.gel > 1)) for (const h of H) { const x = k.d(h.c, v); if (x < 6) n -= Math.pow(6 - x, 2) * 0.75; if (h.prog && k.voisin(h.c, h.dir) === v) n -= 14; }
      if (n > note) { note = n; mieux = d; }
    }
    return mieux;
  }

  // ---------- un pas de temps ----------
  pas(dt) {
    if (this.fini) return;
    this.t += dt; this.gel = Math.max(0, this.gel - dt); this.revanche = Math.max(0, this.revanche - dt);
    if (this.appat && (this.appat.reste -= dt) <= 0) this.appat = null;
    if ((this.prochainBonus -= dt) <= 0) { this.prochainBonus = 6; if (this.bonus.length < 3) this.pondre(); }
    for (const e of this.entites) {
      for (const m of ['turbo', 'cape', 'immunite', 'assomme', 'recharge']) if (e[m] > 0) e[m] = Math.max(0, e[m] - dt);
      if (e.etat === 'actif' && !this.fige(e)) this.avancer(e, dt); else e.bouge = false;
    }
    for (const f of this.fuyards()) {
      const [x, y] = this.xy(f); let frisson = false;
      for (const h of this.chasseurs()) {
        const [a, b] = this.xy(h), d = Math.hypot(a - x, b - y); if (d < 1.6 && !this.fige(h)) frisson = true;
        // Deux couloirs voisins sont séparés par un mur : il faut être vraiment dessus.
        if (d > 0.55 || h.assomme > 0 || f.cape > 0 || f.immunite > 0 || f.etat !== 'actif') continue;
        if (this.revanche > 0) { h.c = this.repaire; h.prog = 0; h.suite = -1; h.assomme = 4; f.croques++; f.points += POINTS.croquer; this.dire('croque', f, this.entites.indexOf(h)); continue; }
        if (this.gel > 0) continue;
        if (f.bouclier) { f.bouclier = false; f.immunite = 1.2; h.assomme = 2.5; this.dire('pare', f); continue; }
        h.prises++; h.points += this.prime; this.attraper(f, h);
      }
      if (frisson) f.frissons += dt;
    }
    if (!this.fuyards().length) this.conclure();
  }
  attraper(f, h) {
    f.etat = 'pris'; f.objet = null; f.bouclier = false; f.captures = (f.captures || 0) + 1; this.dire('pris', f, h ? this.entites.indexOf(h) : -1);
    if (this.contagion && h) Object.assign(f, { role: 'chasseur', contamine: true, etat: 'actif', assomme: 3, voeu: -1, perso: 0, recharge: 3 });
  }
  partir(id) { const e = this.entites.find((x) => x.id === id); if (e) { e.etat = 'parti'; if (!this.fini && !this.fuyards().length) this.conclure(); } }
  conclure(temps) {
    if (this.fini) return;
    if (temps) for (const f of this.fuyards()) this.attraper(f, null);
    this.fini = this.sauves ? 'evasion' : temps ? 'temps' : 'pris';
    // Le score doit dire qui a gagné : les zombies vainqueurs touchent leur prime, les fuyards tous pris perdent la moitié du butin.
    if (!this.sauves) for (const e of this.entites) if (!e.monstre) { if (e.role === 'chasseur' && !e.contamine) e.points += POINTS.victoire; else e.points = Math.floor(e.points / 2); }
  }
}
