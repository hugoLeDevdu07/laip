// Une course de « Rayon Baston », sans réseau : des chariots, neuf épreuves, et les joueurs IA.
// Le magasin est dans public/baston-piste.js, partagé avec les écrans. Tout se compte en secondes et en mètres.
import '../public/baston-piste.js';
const P = globalThis.BastonPiste, borne = P.borne, L = P.LARGE;

// Tout ce qui fait gagner ou perdre s'écrit en mètres : à pleine vitesse, un mètre vaut 0,17 seconde. Il n'y a ni dé ni objet tiré au sort :
// chaque joueur rencontre les mêmes promos et les mêmes pièges, donc le hasard ne favorise personne. Mesuré par outils/baston-mesures.js.
export const REGLES = {
  base: 1.2, pousse: 4.6, coup: 0.22, oubli: 1.1, accel: 3.2, // cinq poussées par seconde suffisent pour être à fond : le poignet compte moins que la conduite
  robot: 20,                                                  // vingt secondes entre deux rayons sans en voir le bout : le téléphone est posé sur la table, et le robot nettoyeur pousse. Le plus maladroit des joueurs IA n'en met jamais plus de quatorze
  libre: 1.5, parMetre: 0.03, aspire: 0.26,                   // l'aspiration : dès 1,5 m de retard, 3 % de vitesse par mètre, 26 % au plus. Elle resserre, elle ne fait pas gagner : personne ne dépasse grâce à elle seule
  promo: 1.4, pile: 1.7, mamie: 2.2, flaque: 1.3, ballon: 1.4, tampon: 0.5,
  caisse: 3,                                                  // se tromper de caisse : une demi-seconde, autant qu'un détour raté
  // Le cri. Crier pour rien rapporte 1 m : la voix n'est jamais perdue. Bien placé, il prend 1,9 m à chacun de ceux qui bouchent le passage,
  // et les envoie voler deux mètres sur le côté (vole, en mètres par seconde, pendant dure). Le passage est libre, et rien d'autre n'est perdu : la main reprend la barre en l'air.
  // En échange, il faut 4,6 s pour retrouver sa voix, et la victime est tranquille 2,6 s : personne ne peut être bloqué par toute la table.
  cri: { gain: 1, recul: 1.9, vole: 4.4, dure: 0.4, portee: [4.5, 9], large: 1.5, recharge: 4.6, avance: 0.35, abri: 2.6, sprint: 1.7 }, // dans le sprint, la voix revient et porte 1,7 fois mieux : seuls ceux qui sont devant peuvent être touchés, donc c'est la chance des derniers
  file: 0.8,                                                  // à l'entrée d'une épreuve, chaque place vaut 0,8 m d'avance : arriver premier compte, sans plier la course
  baguette: { donne: 1.5, prend: 0.9, bras: 0.42, vent: 0.66, abri: 0.85 }, // taper dans le vide coûte un quart de seconde : on regarde avant de taper
  balai: { saute: 1.75, tombe: 0.4 },
  bouteille: { sol: 5, plein: 11, tot: 0.6 },                 // une bouteille pleine porte à 16 m, une bouteille à peine secouée à 5. Partir avant le signal en vide presque la moitié
  ballonAir: { metres: 8, pente: 1.25, eclate: 1 },           // un ballon à 90 % porte à 7 m, un ballon à 50 % à 3,4 : gros, c'est mieux, sauf s'il éclate, et il ne reste rien
  // Se faire prendre coûte toujours plus cher que se cacher : on reste planté tant qu'il regarde, puis une seconde de plus, trois mètres en arrière (3,3 s en tout).
  // Se cacher dès qu'il bouge coûte 2,7 s ; oser secouer jusqu'à la dernière seconde, 1,9 s. Caché, on garde son élan : on repart en trombe.
  vigile: { recul: 3, reste: 1 },
  scan: { joueur: 2.6, prend: 0.8, article: 1.4, doigt: 1.2 }, // courir après quelqu'un rapporte presque deux fois plus que viser la télé depuis le canapé ; au doigt, sans caméra, un peu moins que la télé
  bulle: 0.21, nez: 0.85,
};
const R = REGLES;
// Après le premier à la caisse, le temps laissé aux autres.
export const RESTE = 12;
const hum = (n, a, b) => a + (b - a) * n;

export class Monde {
  constructor({ joueurs, lieu = 0, epreuves, graine, hasard }) {
    this.t = 0; this.graine = graine || 1 + Math.floor(Math.random() * 2e9); this.h = hasard || Math.random; this.C = P.parcours(this.graine, lieu, epreuves); this.lieu = P.LIEUX[lieu]; this.epreuves = epreuves; this.lieuN = lieu;
    this.ev = []; this.fini = false; this.compte = null; this.O = {}; this.arrives = 0; this.tete = 0; this.meneur = null;
    this.E = this.C.segs.map(() => ({ premier: null, dernier: null, go: null, sorti: null, file: [], places: 0, prises: new Set() }));
    // Les places de départ sont tirées par la graine : l'ordre à table ne donne aucun avantage.
    const places = P.melange(joueurs.map((_, i) => i), P.suite(this.graine + 99));
    this.g = joueurs.map((j, n) => ({ id: j.id, n, niveau: j.niveau ?? 0.5, ia: j.ia || (() => true), s: 0, x: P.couloir(places[n], joueurs.length), vx: 0, p: 0, v: 0, e: 0, elan: 0, choc: 0, ph: 'rouler', k: 0, gorge: 1, crie: 0, coup: 0, glisse: 0, abri: 0, sur: 0, vol: 0, vus: {}, couloir: 0, a: 0, b: 0, temps: null, escorte: false, depuis: 0,
      st: { cris: 0, force: 0, pousses: 0, mamies: 0, piles: 0, promos: 0, coups: 0, recus: 0, pris: 0, bulles: 0, depasse: 0, eclats: 0, vitres: 0, scans: 0, chutes: 0 }, c: { but: 0, voir: 0, taux: 0 } }));
    this.caisse = 0; // 0 puis 1 : les caisses ouvertes changent une fois, voir P.ouvertes
    this.ordre = this.g.map((g) => g.n).sort((a, b) => this.g[a].x - this.g[b].x);
  }
  de(id) { return this.g.find((g) => g.id === id); }
  avancer(g, m) { g.elan += m * 1.5; }     // s'éteint au rythme de 1,5 par seconde : au total, m mètres
  reculer(g, m) { g.choc += m * 3; }       // un choc est deux fois plus bref
  seg(g) { return this.C.segs[g.k]; }

  pas(dt) {
    if (this.fini) return; this.t += dt; this.tete = Math.max(...this.g.map((g) => g.s));
    for (const g of this.g) if (g.ia() && g.temps === null) this.penser(g, dt);
    for (const g of this.g) {
      for (const k of ['crie', 'coup', 'glisse', 'abri', 'sur']) if (g[k] > 0) g[k] -= dt;
      if (g.gorge < 1) g.gorge = Math.min(1, g.gorge + dt / R.cri.recharge * (this.lieu.voix || 1) * (this.seg(g) && this.seg(g).sprint ? R.cri.sprint : 1));
      if (g.presse && g.gorge >= 1) { if (this.t <= g.presse[1]) this.crier(g, g.presse[0]); g.presse = null; } // un cri lancé un tiers de seconde trop tôt part dès que la voix est revenue
      g.s0 = g.s;
      if (g.ph === 'rouler') this.rouler(g, dt); else if (g.ph === 'file') this.attendre(g, dt); else if (g.ph === 'epreuve') this.epreuve(g, dt); else { g.v += (0 - g.v) * Math.min(1, 1.6 * dt); g.s = Math.min(g.s + g.v * dt, this.C.fin + 9 - (g.place - 1) * 0.9); }
      g.elan *= Math.exp(-1.5 * dt); g.choc *= Math.exp(-3 * dt);
    }
    this.pousser(dt); this.ouvrir(); this.classer();
    if (this.compte !== null) { this.compte -= dt; if (this.compte <= 0) this.fini = true; }
    if (this.g.every((g) => g.temps !== null)) this.fini = true;
  }

  // ---------- entre deux épreuves ----------
  rouler(g, dt) {
    const S = this.seg(g), suivante = this.E[g.k + 1]; g.e *= Math.exp(-R.oubli * dt);
    // Le robot nettoyeur pousse celui dont l'épreuve a commencé sans lui, et celui qui n'avance plus : sur un tapis rouge, un téléphone oublié reculerait pour toujours et la course ne finirait jamais.
    g.escorte = !!(suivante && suivante.go !== null) || this.t - g.depuis > R.robot;
    let vise = (R.base + R.pousse * g.e) * (1 + Math.min(R.aspire, Math.max(0, this.tete - g.s - R.libre) * R.parMetre)); if (g.coup > 0) vise *= 0.6; if (g.escorte) vise = Math.max(vise, 9);
    g.v += (vise - g.v) * Math.min(1, R.accel * dt); let porte = 0;
    for (const o of S.O) if (o.q === 'tapis' && g.s >= o.s && g.s < o.f) porte = P.voie(o, g.x);
    if (g.vol > 0) { g.vol -= dt; g.x += g.vx * dt; if (Math.abs(g.x) > L) { g.x = borne(g.x, -L, L); g.vx *= -0.35; } } // projeté par un cri : il ne touche plus le sol, et rebondit sur le rayon
    else [g.x, g.vx] = P.braquer(g.x, g.vx, g.glisse > 0 ? g.x / L : borne(g.p, -1, 1), dt, this.lieu.glace);
    g.s = Math.max(S.d - 0.5, g.s + Math.max(-2.5, g.v + g.elan - g.choc + porte) * dt);
    if (!g.escorte) for (const o of S.O) this.rencontrer(g, o);
    if (S.sprint) this.payer(g, S);
    if (S.sprint) { if (g.s >= S.f) this.arriver(g, S); } else if (g.s >= S.f - 0.6) this.entrer(g);
  }
  rencontrer(g, o) {
    if (o.q === 'tapis' || o.s < g.s0 - 0.8 || o.s > g.s + 0.8) return; const t = this.t, etat = this.O[o.i];
    if (o.q === 'promo') { if (!g.vus[o.i] && o.s <= g.s && Math.abs(o.x - g.x) < o.r + 0.25) { g.vus[o.i] = 1; g.st.promos++; this.avancer(g, R.promo); this.ev.push(['promo', g.n, o.i]); } return; }
    if (g.sur > 0) return;
    if (o.q === 'pile' && !etat && Math.abs(o.x - g.x) < o.r + 0.4) { this.O[o.i] = [1, t]; g.sur = 0.7; g.st.piles++; this.reculer(g, R.pile); this.ev.push(['pile', g.n, o.i]); }
    if (o.q === 'mamie' && !(etat && t < etat[1]) && Math.abs(P.mamie(o, t) - g.x) < o.r + 0.4) { g.sur = 1.6; g.coup = 0.5; g.st.mamies++; this.reculer(g, R.mamie); this.ev.push(['mamie', g.n, o.i]); }
    if (o.q === 'flaque' && Math.abs(o.x - g.x) < o.r) { g.sur = 1.5; g.glisse = 0.9; g.st.chutes++; this.reculer(g, R.flaque); this.ev.push(['flaque', g.n, o.i]); }
    if (o.q === 'ballon' && Math.abs(P.ballon(o, t) - g.x) < o.r + 0.4) { const c = g.x >= P.ballon(o, t) ? 1 : -1; g.sur = 1.5; g.vx = c * 9; g.st.chutes++; this.reculer(g, R.ballon); this.ev.push(['rebond', g.n, o.i, c]); }
  }
  // Le bout du sprint. Entre deux guichets, on ne change plus d'allée. Une caisse fermée se force, mais ça coûte.
  payer(g, S) {
    if (!this.caisse && g.s > (S.d + S.f) / 2) { this.caisse = 1; this.ev.push(['caisses', P.ouvertes(S, this.g.length, 1)]); }
    if (g.s < S.f - P.GUICHET) return; const c = P.allee(g.x), milieu = (c - 2) * P.CAISSE; g.x += (borne(g.x, milieu - 0.35, milieu + 0.35) - g.x) * 0.5;
    if (!g.vus.caisse) { g.vus.caisse = 1; if (!P.ouvertes(S, this.g.length, this.caisse).includes(c)) { g.st.fermees = 1; this.reculer(g, R.caisse); this.ev.push(['ferme', g.n, c]); } }
  }
  // « PARDON ! » k, de 0 à 1 : plus on crie fort, plus ça porte loin. La force du coup, elle, ne change pas : une petite voix se défend aussi.
  crier(g, k) {
    if (g.ph !== 'rouler' || g.gorge < 1 || g.temps !== null) return false; k = borne(k, 0, 1); const c = R.cri, loin = (c.portee[0] + (c.portee[1] - c.portee[0]) * k) * (this.seg(g).sprint ? c.sprint : 1), touches = [];
    g.gorge = 0; g.crie = 0.9; g.st.cris++; g.st.force = Math.max(g.st.force, k); this.avancer(g, c.gain);
    for (const o of this.g) if (o !== g && o.ph === 'rouler' && o.abri <= 0 && o.s > g.s && o.s - g.s < loin && Math.abs(o.x - g.x) < c.large) { this.reculer(o, c.recul); o.vx = (o.x === g.x ? (g.x > 0 ? -1 : 1) : o.x > g.x ? 1 : -1) * c.vole; o.vol = c.dure; o.abri = c.abri; o.coup = 0.4; o.st.recus++; g.st.pousses++; touches.push(o.n); }
    for (const o of this.seg(g).O) if (o.q === 'mamie' && o.s > g.s - 0.5 && o.s - g.s < loin && Math.abs(P.mamie(o, this.t) - g.x) < 2.8) { this.O[o.i] = [2, this.t + 2.8]; this.ev.push(['oust', g.n, o.i]); }
    this.ev.push(['cri', g.n, Math.round(k * 100), touches]); return true;
  }
  // Deux chariots ne se traversent pas. Rentrer dans un voisin de côté le ralentit un peu.
  pousser(dt) {
    const l = this.g.filter((g) => g.ph === 'rouler' && !g.escorte);
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k], ds = a.s - b.s, dx = a.x - b.x; if (Math.abs(ds) >= 1.35 || Math.abs(dx) >= 0.95) continue;
      if (Math.abs(dx) < 0.62 && Math.abs(ds) > 0.55) { const [av, ar] = ds > 0 ? [a, b] : [b, a]; ar.s = Math.max(ar.s0, Math.min(ar.s, av.s - 1.35)); continue; } // derrière : bouché, il faut crier ou contourner
      const c = dx === 0 ? (a.n < b.n ? -1 : 1) : Math.sign(dx), ecart = (0.95 - Math.abs(dx)) / 2, choc = Math.abs(a.vx - b.vx); a.x = borne(a.x + c * ecart, -L, L); b.x = borne(b.x - c * ecart, -L, L);
      const cle = a.n + '.' + b.n; if (choc > 3.4 && this.t - (this.chocs?.[cle] ?? -9) > 0.8) { (this.chocs ||= {})[cle] = this.t; const [f, v] = Math.abs(a.vx) > Math.abs(b.vx) ? [a, b] : [b, a]; v.vx += Math.sign(f.vx) * 4; f.vx *= 0.3; if (v.abri <= 0) this.reculer(v, R.tampon); this.ev.push(['tampon', f.n, v.n]); }
    }
  }
  arriver(g, S) {
    const v = Math.max(1, g.v + g.elan - g.choc); g.temps = Math.max(0.1, this.t - (g.s - S.f) / v); g.place = ++this.arrives; g.ph = 'fini'; g.v = Math.min(7, v); g.elan = g.choc = 0; if (this.compte === null) this.compte = RESTE;
    this.ev.push(['arrive', g.n, g.place, Math.round(g.temps * 100) / 100]);
  }

  // ---------- la file d'attente, puis l'épreuve ----------
  entrer(g) {
    const E = this.E[g.k + 1], n = this.g.length; g.k++; g.rang = E.places++; E.dernier = this.t; if (E.premier === null) { E.premier = this.t; this.ev.push(['rayon', g.n, g.k, this.seg(g).q]); }
    let c = 0; for (let i = 0; i < n; i++) if (!E.prises.has(i) && (E.prises.has(c) || Math.abs(P.couloir(i, n) - g.x) < Math.abs(P.couloir(c, n) - g.x))) c = i; E.prises.add(c); g.couloir = c; // la place libre la plus proche
    Object.assign(g, { ph: 'file', glisse: 0, coup: 0, vol: 0, elan: 0, choc: 0, e: 0, a: 0, b: 0, escorte: false }); if (E.go !== null) this.commencer(g);
  }
  attendre(g, dt) { const S = this.seg(g), but = S.d - 0.6 - R.file * Math.min(g.rang, 7); g.s += (but - g.s) * Math.min(1, 5 * dt); g.x += (P.couloir(g.couloir, this.g.length) - g.x) * Math.min(1, 6 * dt); g.v = 0; g.vx = 0; }
  // Le rideau s'ouvre pour tous au même moment : le temps de lire, et cinq secondes au plus pour attendre les retardataires.
  ouvrir() {
    this.C.segs.forEach((S, k) => {
      const E = this.E[k]; if (S.type !== 'epreuve' || E.premier === null || E.go !== null) return; const tous = E.places === this.g.length;
      if (this.t >= Math.max(E.premier + P.LIRE, tous ? E.dernier + 0.35 : E.premier + 5)) { E.go = this.t; this.ev.push(['go', k, S.q]); for (const g of this.g) if (g.k === k && g.ph === 'file') this.commencer(g); }
    });
  }
  commencer(g) { const S = this.seg(g); g.s = Math.min(g.s, S.d - 0.6 - R.file * Math.min(g.rang, 7)); g.ph = 'epreuve'; g.stun = 0; g.sur = 0; g.abri = 0; g.c.quand = 0; EPREUVES[S.q].init(this, g, S); }
  epreuve(g, dt) {
    const S = this.seg(g), E = this.E[g.k], T = this.t - E.go, max = P.EPREUVES[S.q].max; g.x += (P.couloir(g.couloir, this.g.length) - g.x) * Math.min(1, 5 * dt); if (g.stun > 0) g.stun -= dt;
    // Dès que le premier est sorti, les autres sont poussés de plus en plus fort, et dans le même ordre : personne ne reste enfermé.
    const esc = Math.min(7, Math.max(E.sorti === null ? 0 : (this.t - E.sorti) * 2.2, T > max ? 2 + (T - max) * 2.5 : 0)); g.escorte = esc > 3;
    const v = EPREUVES[S.q].pas(this, g, dt, T, S, esc) || 0; g.v = v; g.s = Math.max(S.d - 6.4, g.s + (v + g.elan - g.choc + (S.q === 'vitrine' ? 0 : esc)) * dt);
    if (g.s >= S.f) { E.sorties = (E.sorties || 0) + 1; if (E.sorti === null) E.sorti = this.t; this.ev.push(['sort', g.n, E.sorties, S.q]); Object.assign(g, { ph: 'rouler', k: g.k + 1, e: 0.55, v: 3.4, a: 0, b: 0, cache: false, sur: 0.8, abri: 1.2, p: g.ia() ? g.x / L : g.p, elan: Math.min(3, g.elan), choc: 0, stun: 0, escorte: false, depuis: this.t }); g.c.voir = 0; }
  }

  // Un geste venu d'un téléphone. Voir la liste dans Baston.action.
  geste(g, v) {
    const f = (x) => typeof x === 'number' && Number.isFinite(x); if (g.temps !== null) return;
    if (f(v.p)) g.p = borne(v.p, -1, 1);
    if (g.ph === 'rouler') { if (f(v.k)) g.e = Math.min(1, g.e + R.coup * borne(Math.floor(v.k), 0, 4)); if (f(v.c) && !this.crier(g, v.c)) g.presse = [v.c, this.t + R.cri.avance]; }
    if (g.ph === 'epreuve') EPREUVES[this.seg(g).q].geste(this, g, v, this.t - this.E[g.k].go, this.seg(g), f);
  }

  // Qui double qui. Un petit écart est exigé, sinon deux chariots côte à côte se doubleraient vingt fois par seconde.
  classer() {
    const o = this.ordre, G = this.g, s = (n) => (G[n].temps !== null ? 1e6 - G[n].temps : G[n].s); let n = 0;
    for (let i = 1; i < o.length; i++) for (let k = i; k > 0 && s(o[k]) > s(o[k - 1]) + 0.3; k--) { [o[k], o[k - 1]] = [o[k - 1], o[k]]; G[o[k - 1]].st.depasse++; n++; }
    this.depassements = (this.depassements || 0) + n; if (o[0] !== this.meneur && this.tete > 4) { if (this.meneur !== null) this.ev.push(['tete', o[0], this.meneur]); this.meneur = o[0]; }
  }

  // ---------- les joueurs IA ----------
  // Des mains humaines : elles poussent plus ou moins vite, voient les pièges avec un temps de retard, visent un peu à côté, et crient quand on les gêne.
  // Chacun a ses gestes préférés : la forme change d'une épreuve à l'autre, comme à une vraie table.
  forme(g) { if (g.c.k !== g.k) { g.c.k = g.k; g.c.n = borne(g.niveau + (this.h() + this.h() - 1) * 0.45, 0, 1); } return g.c.n; }
  penser(g, dt) {
    const c = g.c, n = this.forme(g), h = this.h; if (g.ph === 'epreuve') { const S = this.seg(g); EPREUVES[S.q].ia(this, g, dt, this.t - this.E[g.k].go, S); return; } if (g.ph !== 'rouler') return;
    this.secouer(g, dt, hum(n, 3.6, 6.4), (k) => { g.e = Math.min(1, g.e + R.coup * k); });
    c.voir -= dt; if (c.voir <= 0) { c.voir = hum(n, 0.6, 0.26) * (0.8 + h() * 0.4); c.but = this.viser(g); }
    g.p += (c.but / L - g.p) * Math.min(1, hum(n, 4, 8) * dt);
    if (g.gorge >= 1) { const S = this.seg(g), devant = this.g.some((o) => o !== g && o.ph === 'rouler' && o.abri <= 0 && o.s > g.s && o.s - g.s < (this.seg(g).sprint ? 9 : 5.5) && Math.abs(o.x - g.x) < 1.35) || S.O.some((o) => o.q === 'mamie' && o.s > g.s && o.s - g.s < 5 && Math.abs(P.mamie(o, this.t) - g.x) < 1.2 && !(this.O[o.i] && this.O[o.i][1] > this.t)); c.seul = devant ? 0 : (c.seul || 0) + dt; if (h() < dt * (devant ? hum(n, 1.4, 4) : c.seul > 2.5 ? 0.8 : 0)) this.crier(g, 0.35 + h() * 0.6); }
  }
  secouer(g, dt, rythme, f) { const c = g.c; c.humeur = (c.humeur ?? 1) + ((0.8 + this.h() * 0.4) - (c.humeur ?? 1)) * Math.min(1, dt); c.taux += rythme * c.humeur * dt; if (c.taux >= 1) { const k = Math.floor(c.taux); c.taux -= k; f(k); } }
  viser(g) {
    const S = this.seg(g), n = this.forme(g), h = this.h, dans = 4 + 7 * n; let mieux = g.x, note = -1e9;
    const caisses = S.sprint && g.s > S.f - 22 ? P.ouvertes(S, this.g.length, this.caisse).map((c) => (c - 2) * P.CAISSE) : null;
    for (let x = -4.2; x <= 4.21; x += 0.7) {
      let v = -Math.abs(x - g.x) * 0.14 + h() * (1 - n) * 0.8; if (caisses) v -= Math.max(0, Math.min(...caisses.map((c) => Math.abs(c - x))) - 0.5) * 1.6;
      for (const o of S.O) {
        const d = (o.q === 'tapis' ? Math.max(o.s, g.s) : o.s) - g.s; if (d < -0.5 || d > dans) continue; const dt2 = d / Math.max(2.5, g.v), poids = 1 / (1 + d * 0.12);
        if (o.q === 'promo') { if (!g.vus[o.i] && Math.abs(o.x - x) < o.r) v += R.promo * poids; }
        else if (o.q === 'tapis') { if (g.s < o.f) v += P.voie(o, x) * 0.7 * poids; }
        else if (!(this.O[o.i] && (o.q === 'pile' || this.O[o.i][1] > this.t))) { const ox = o.q === 'mamie' ? P.mamie(o, this.t + dt2) : o.q === 'ballon' ? P.ballon(o, this.t + dt2) : o.x, e = Math.abs(ox - x) - o.r - 0.4; if (e < 0.35) v -= R[o.q] * poids * (e < 0 ? 1.4 : 0.6); }
      }
      for (const o of this.g) if (o !== g && o.ph === 'rouler' && o.s > g.s && o.s - g.s < 2.6 && Math.abs(o.x - x) < 0.9) v -= g.gorge >= 1 ? 0.15 : 0.7;
      if (v > note) { note = v; mieux = x; }
    }
    return borne(mieux + (h() - 0.5) * 1.6 * (1 - n), -L, L);
  }
}

// ---------- les neuf épreuves ----------
// init, geste (le téléphone), pas (rend la vitesse, en mètres par seconde), ia (des gestes de joueur, avec leurs maladresses).
// g.a et g.b : ce que les écrans doivent montrer.
const rien = () => {};
export const EPREUVES = {
  // Tourner sur soi-même : 90 degrés font un mètre. À la moitié, on change de sens. Ce que l'on détourne, il faut d'abord le refaire (130 degrés au plus) :
  // agiter le poignet ramène toujours au même point, et n'avance pas.
  guirlande: {
    init(m, g) { g.tour = 0; g.a = 0; g.dette = 0; g.sens0 = 0; },
    geste(m, g, v, T, S, f) { if (f(v.w)) g.tour = borne(g.tour + borne(v.w, -400, 400), -900, 900); },
    pas(m, g, dt, T, S) { const w = borne(g.tour, -560 * dt, 560 * dt); g.tour -= w; g.a = (g.a + w + 3600) % 360; g.b = P.sensGuirlande(S, g.s); if (g.b !== g.sens0 && g.sens0) { m.ev.push(['tourne', g.n, g.b]); g.dette = 0; } g.sens0 = g.b; g.dette = Math.min(130, g.dette - w * g.b); if (g.dette >= 0) return 0; const v = -g.dette / 90 / dt; g.dette = 0; return v; },
    ia(m, g, dt, T, S) { const s = P.sensGuirlande(S, g.s), c = g.c; if (c.sens !== s) { c.sens = s; c.quand = T + hum(m.forme(g), 0.75, 0.3); } if (T < c.quand) return; c.humeur = (c.humeur ?? 1) + ((0.75 + m.h() * 0.5) - (c.humeur ?? 1)) * dt * 2; g.tour += s * hum(m.forme(g), 185, 320) * c.humeur * dt; },
  },
  baguettes: {
    init(m, g) { g.bras = 0; },
    voisin(m, g, S, c) { let v = null; for (const o of m.g) if (o !== g && o.ph === 'epreuve' && o.k === g.k && Math.sign(o.couloir - g.couloir) === c && Math.abs(o.s - g.s) < 6 && (!v || Math.abs(o.couloir - g.couloir) < Math.abs(v.couloir - g.couloir))) v = o; return v; },
    geste(m, g, v, T, S, f) { if (f(v.g) && v.g) this.frapper(m, g, S, Math.sign(v.g)); },
    frapper(m, g, S, c) {
      if (g.bras > 0 || g.stun > 0) return; const B = R.baguette, o = this.voisin(m, g, S, c); g.a = c; g.b = (g.b + 1) % 100;
      if (!o || o.abri > 0) { g.bras = B.vent; m.ev.push(['vent', g.n, c, o ? 1 : 0]); return; } // 1 : il est là, mais il voit encore des étoiles
      g.bras = B.bras; m.avancer(g, B.donne); m.reculer(o, B.prend); o.stun = 0.35; o.abri = B.abri; g.st.coups++; o.st.recus++; m.ev.push(['bing', g.n, o.n, c]);
    },
    pas(m, g, dt) { g.bras -= dt; return g.stun > 0 ? 0 : 1; },
    ia(m, g, dt, T, S) { const c = g.c, n = m.forme(g); c.quand -= dt; if (c.quand > 0) return; c.quand = hum(n, 0.72, 0.34) * (0.7 + m.h() * 0.6); const G = [-1, 1].filter((q) => { const o = this.voisin(m, g, S, q); return o && o.abri <= 0.12; }); if (!G.length) { if (m.h() < 0.4 * (1 - n)) this.frapper(m, g, S, m.h() < 0.5 ? -1 : 1); return; } let q = G[Math.floor(m.h() * G.length)]; if (m.h() < 0.28 * (1 - n)) q = -q; this.frapper(m, g, S, q); },
  },
  // Le balai passe à la hauteur de chacun : il faut avoir décollé. Un saut dure 0,62 s, et l'on attend le Wi-Fi 0,16 s avant de juger.
  serpillere: {
    init(m, g) { g.saut = -1; g.passe = 0; g.vole = false; g.hop = -9; },
    geste(m, g, v, T, S, f) { if (f(v.j)) this.sauter(m, g); },
    sauter(m, g) { if (g.stun > 0 || g.saut >= 0) return; g.saut = 0; g.hop = m.t; m.ev.push(['hop', g.n]); },
    pas(m, g, dt, T, S, esc) {
      if (g.saut >= 0) { g.saut += dt; if (g.saut > 0.8) g.saut = -1; } g.vole = g.saut >= 0 && g.saut < 0.62; g.a = g.saut < 0 ? 0 : Math.round(g.saut * 100);
      if (g.passe < S.passes.length) { const tc = P.passage(S, g.passe, g.s), ok = g.saut >= 0 && g.saut - (T - tc) <= 0.62; if (T >= tc && (ok && g.saut <= 0.62 || T >= tc + 0.16)) { g.passe++; if (ok) { m.avancer(g, R.balai.saute); m.ev.push(['ouf', g.n]); } else if (esc < 3) { m.reculer(g, R.balai.tombe); g.stun = 0.75; g.st.chutes++; m.ev.push(['tombe', g.n, m.t - g.hop < 1 ? 1 : 0]); } } } // 1 : sauté trop tôt
      return g.stun > 0 ? 0 : 1;
    },
    ia(m, g, dt, T, S) { const c = g.c, n = m.forme(g); if (g.passe >= S.passes.length) return; if (c.passe !== g.passe) { c.passe = g.passe; c.quand = m.h() < 0.13 * (1 - n) ? 0.4 : -0.3 + (m.h() + m.h() - 1) * hum(n, 0.42, 0.2); } if (T >= P.passage(S, g.passe, g.s) + c.quand) { c.quand = 1e9; this.sauter(m, g); } },
  },
  // Secouer pour faire monter la pression, de moins en moins vite. Au signal, retourner le téléphone : le chariot part comme une fusée.
  champagne: {
    init(m, g) { g.mousse = 0; g.reste = 0; g.parti = false; g.tot = 0; g.attendu = false; },
    geste(m, g, v, T, S, f) { if (f(v.k) && !g.parti) this.mousser(g, borne(Math.floor(v.k), 0, 4)); if (f(v.r)) this.renverser(m, g, T, S); },
    mousser(g, k) { for (let i = 0; i < k; i++) g.mousse += (1 - g.mousse) * 0.045; },
    renverser(m, g, T, S) {
      if (g.parti || g.tot > 0) return; if (T < S.signal) { g.mousse *= R.bouteille.tot; g.tot = 0.9; m.ev.push(['tot', g.n]); return; }
      g.parti = true; g.reste = R.bouteille.sol + R.bouteille.plein * g.mousse; m.ev.push(['pop', g.n, Math.round(g.mousse * 100)]);
    },
    pas(m, g, dt, T, S) {
      if (g.tot > 0) g.tot -= dt; g.a = Math.round(g.mousse * 100); g.b = g.parti ? 2 : T >= S.signal ? 1 : 0; if (!g.parti) { if (T > S.signal + 2) { g.mousse *= 0.75; this.renverser(m, g, T, S); } return 0.15; }
      if (g.reste > 0) { const v = Math.min(12, 3 + g.reste * 1.6); g.reste -= v * dt; return v; } return 2.6;
    },
    ia(m, g, dt, T, S) { const c = g.c, n = m.forme(g); if (!g.parti && T < S.signal) m.secouer(g, dt, hum(n, 4, 8), (k) => this.mousser(g, k)); if (c.pop !== m.E[g.k]) { c.pop = m.E[g.k]; c.quand = S.signal + (m.h() < 0.09 * (1 - n) ? -0.3 : hum(n, 0.85, 0.38) + m.h() * 0.25); } if (T >= c.quand && !g.parti) { this.renverser(m, g, T, S); c.quand = S.signal + 0.5; } },
  },
  // Gonfler, lâcher, partir. Trop gros, il éclate.
  ballon: {
    init(m, g) { g.air = 0; g.vol = 0; g.muet = 0; g.reste = 0; g.vuA = 0; },
    geste(m, g, v, T, S, f) { if (f(v.b)) { g.air = borne(v.b, 0, 1); g.vuA = m.t; } },
    pas(m, g, dt) {
      const B = R.ballonAir; if (!g.ia() && m.t - g.vuA > 0.9) g.air = 0; g.a = Math.round(g.vol * 100); g.b = g.reste > 0 ? 1 : 0; if (g.stun > 0) return 0;
      if (g.reste > 0) { const v = 3 + g.reste * 1.5; g.reste -= v * dt; return v; }
      if (g.air > 0.1) { g.muet = 0; g.vol += P.gonfle(g.air) * dt; if (g.vol > B.eclate) { g.vol = 0; g.stun = 1; g.st.eclats++; m.ev.push(['pan', g.n]); } return 0.3; }
      g.muet += dt; if (g.vol > 0.08 && g.muet > 0.2) { g.reste = B.metres * Math.pow(g.vol, B.pente); m.ev.push(['prout', g.n, Math.round(g.vol * 100)]); g.vol = 0; } return 0.3;
    },
    ia(m, g, dt, T) { const c = g.c, n = m.forme(g); if (g.reste > 0 || g.stun > 0) { g.air = 0; c.quand = T + hum(n, 0.55, 0.2) * (0.6 + m.h() * 0.8); c.vise = hum(n, 0.66, 0.9) + (m.h() - 0.5) * hum(n, 0.5, 0.16); return; } if (!c.vise) c.vise = 0.75; if (T < c.quand) return; if (g.vol < c.vise) g.air = hum(n, 0.6, 1); else g.air = 0; },
  },
  // Trois vitres. Plus le cri est aigu, plus vite elles se fendent.
  vitrine: {
    init(m, g) { g.air = 0; g.aigu = 0; g.fel = 0; g.vi = 0; g.vuA = 0; },
    geste(m, g, v, T, S, f) { if (f(v.b)) { g.air = borne(v.b, 0, 1); g.aigu = f(v.a) ? borne(v.a, 0, 1) : 0; g.vuA = m.t; } },
    pas(m, g, dt, T, S, esc) {
      if (!g.ia() && m.t - g.vuA > 0.9) g.air = 0; g.a = Math.round(Math.min(1, g.fel) * 100); g.b = g.vi; const V = S.vitres[g.vi]; if (V === undefined || g.s < V - 1) return 5.5 + esc * 0.6;
      g.fel += (g.air * (0.25 + 0.45 * g.aigu) + esc * 0.35) * dt; if (g.fel >= 1) { g.fel = 0; g.vi++; g.st.vitres++; m.ev.push(['vitre', g.n, g.vi - 1]); } g.elan = 0; return 0;
    },
    ia(m, g, dt, T) { const c = g.c, n = m.forme(g); if (c.souffle === undefined || T < 0.1) { c.souffle = T + hum(n, 0.7, 0.25); c.on = false; } if (T >= c.souffle) { c.on = !c.on; c.souffle = T + (c.on ? hum(n, 1.6, 2.8) : 0.45 + m.h() * 0.4); c.note = borne(hum(n, 0.25, 0.8) + (m.h() - 0.5) * 0.4, 0, 1); } g.air = c.on ? hum(n, 0.65, 1) : 0; g.aigu = c.note || 0; },
  },
  // Le vigile. Dos tourné, on fonce ; il se retourne, on cache le téléphone, et l'élan se garde.
  vigile: {
    init(m, g) { g.cache = false; g.e = 0; g.vu = -1; },
    geste(m, g, v, T, S, f) { if (f(v.o)) g.cache = v.o === 1; if (f(v.k) && !g.cache && g.stun <= 0) g.e = Math.min(1, g.e + R.coup * borne(Math.floor(v.k), 0, 4)); },
    pas(m, g, dt, T, S, esc) {
      if (!g.cache) g.e *= Math.exp(-R.oubli * dt); g.a = g.cache ? 1 : 0; const i = S.yeux.findIndex((y) => T >= y[1] + 0.35 && T < y[2]);
      if (i >= 0 && i !== g.vu && esc < 3) { if (!g.cache) { g.vu = i; m.reculer(g, R.vigile.recul); g.stun = S.yeux[i][2] - T + R.vigile.reste; g.e = 0; g.st.pris++; m.ev.push(['pris', g.n]); } }
      return g.stun > 0 || g.cache ? 0 : 0.3 + 2.9 * g.e;
    },
    ia(m, g, dt, T, S) {
      const c = g.c, n = m.forme(g); if (!g.cache) m.secouer(g, dt, hum(n, 3.6, 6.4), (k) => { g.e = Math.min(1, g.e + R.coup * k); });
      const i = S.yeux.findIndex((y) => T < y[2]); if (i < 0) { g.cache = false; return; } if (c.oeil !== S.yeux[i]) { c.oeil = S.yeux[i]; c.quand = S.yeux[i][0] + hum(n, 0.95, 0.5) + m.h() * hum(n, 0.6, 0.3); c.sort = i ? S.yeux[i - 1][2] + hum(n, 0.6, 0.25) + m.h() * 0.2 : 0; } g.cache = T >= c.quand || T < c.sort && i > 0 && T < S.yeux[i][0];
    },
  },
  // Le lecteur de codes-barres. Celui d'un joueur vaut plus cher qu'un article de la télé.
  scan: {
    init(m, g) { g.lecteur = 0; g.lus = {}; },
    geste(m, g, v, T, S, f) { if (f(v.q)) this.lire(m, g, v.q, T, S); else if (f(v.d) && g.lecteur <= 0) { g.lecteur = 1.2; g.st.scans++; m.avancer(g, R.scan.doigt); m.ev.push(['bip', g.n, -1, -1]); } },
    lire(m, g, code, T, S) {
      if (g.lecteur > 0 || (g.lus[code] || 0) > m.t) return; const o = code < 12 ? m.g[code] : null;
      if (o) { if (o === g || o.ph !== 'epreuve' || o.k !== g.k) return; g.lus[code] = m.t + 3; g.lecteur = 0.8; m.avancer(g, R.scan.joueur); g.st.scans++; if (o.abri <= 0) { o.abri = 1.5; m.reculer(o, R.scan.prend); o.st.recus++; } m.ev.push(['bip', g.n, o.n]); return; }
      const T2 = P.articles(S, T); if (!T2.includes(code) && !(T % 3.4 < 0.9 && P.articles(S, T - 1).includes(code))) return; g.lus[code] = m.t + 6; g.lecteur = 0.8; g.st.scans++; m.avancer(g, R.scan.article); m.ev.push(['bip', g.n, -1, code]);
    },
    pas(m, g, dt) { g.lecteur -= dt; g.a = g.lecteur > 0.4 ? 1 : 0; return 0.7; },
    ia(m, g, dt, T, S) { const c = g.c, n = m.forme(g); if (!c.quand) c.quand = 1 + m.h() * hum(n, 2, 1); if (T < c.quand) return; c.quand = T + hum(n, 2.3, 1.25) * (0.6 + m.h() * 0.8); const l = m.g.filter((o) => o !== g && o.ph === 'epreuve' && o.k === g.k && !((g.lus[o.n] || 0) > m.t)); if (l.length && m.h() < 0.62) return this.lire(m, g, l[Math.floor(m.h() * l.length)].n, T, S); const a = P.articles(S, T).filter((q) => !((g.lus[q] || 0) > m.t)); if (a.length) this.lire(m, g, a[Math.floor(m.h() * a.length)], T, S); },
  },
  // Le papier bulle : tous les doigts, puis le nez. Au plus 13 bulles par seconde, 3,2 avec le nez : au-delà, ce n'est plus une main ni un nez.
  bulles: {
    init(m, g) { g.jetons = 4; g.nez = 1; g.du = 0; },
    geste(m, g, v, T, S, f) { const nez = this.auNez(T); if (f(v.m) && !nez) this.crever(g, borne(Math.floor(v.m), 0, 10)); if (f(v.z) && nez) this.nez(m, g); },
    auNez: (T) => T >= P.NEZ[0] && T < P.NEZ[1],
    crever(g, k) { k = Math.min(k, Math.floor(g.jetons)); g.jetons -= k; g.du += k * R.bulle; g.st.bulles += k; },
    nez(m, g) { if (g.nez < 1) return; g.nez -= 1; g.du += R.nez; g.st.bulles++; m.ev.push(['nez', g.n]); },
    pas(m, g, dt, T) { g.jetons = Math.min(9, g.jetons + 13 * dt); g.nez = Math.min(1.5, g.nez + 3.2 * dt); g.a = this.auNez(T) ? 1 : 0; const v = Math.min(4.5, g.du * 6); g.du -= v * dt; return v; },
    ia(m, g, dt, T) { const n = m.forme(g), nez = this.auNez(T); if (g.c.nez !== nez) { g.c.nez = nez; g.c.quand = T + hum(n, 0.9, 0.45); } if (T < g.c.quand) return; m.secouer(g, dt, nez ? hum(n, 1.1, 2.1) : hum(n, 5.5, 9.5), (k) => { if (nez) this.nez(m, g); else this.crever(g, k); }); },
  },
};
for (const q in EPREUVES) for (const k of ['init', 'geste', 'ia']) EPREUVES[q][k] ||= rien;

// La note d'une course : le temps pour ceux qui ont passé la caisse, le chemin fait pour les autres.
export const note = (g) => (g.temps !== null ? 1e7 - Math.round(g.temps * 100) : Math.floor(g.s * 10));
