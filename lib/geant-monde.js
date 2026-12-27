// Une étape de « Un Seul Corps », sans réseau : la marche, les obstacles, l'équilibre, les bras, la voix, les chutes, et les membres tenus par l'ordinateur.
// Les mots, la rue et la loi de l'équilibre sont dans public/geant-regles.js, partagés avec les écrans. Tout se compte en secondes et en enjambées.
import '../public/geant-regles.js';
const R = globalThis.GeantRegles, { borne, PIED } = R;

// Ce que coûte une bêtise en équilibre. Le temps perdu est dans PIED : 0,85 s le pied dans les décombres, 1,2 s dans un trou.
export const SECOUSSE = { choc: 0.3, accroc: 0.34, reveil: 0.3, hic: { doux: 0.14, normal: 0.2, feroce: 0.28 } };
export const VENT = { force: { doux: 0.4, normal: 0.6, feroce: 0.8 }, annonce: 1.3, dure: 1.9 };
export const HOQUET = { doux: 26, normal: 18, feroce: 12, gonfle: 1.1 };
// Par terre : toute la table secoue. Deux secondes au moins, cinq si personne ne bouge. relax : ce qu'on souffle ensuite, sans vent ni hoquet.
export const TERRE = { mini: 2.2, seul: 5.5, secousses: 7, relax: 1.4 };
export const VOIX = { portee: 3, repos: 1.4 };
// Sans un geste pendant ce temps alors que c'est à lui, le membre d'un joueur bouge tout seul, jusqu'à ce qu'il revienne. Rien ne bloque la partie.
export const ABSENT = 8;
const JAMBES = ['jambeG', 'jambeD'];
const gauss = (h) => (h() + h() + h() + h() + h() + h() - 3) * 1.414; // écart type 1

// Une main plus ou moins habile, pour les joueurs IA et pour les essais. a : l'adresse, de 0 à 1. parle : les yeux se décident et crient. reagit : on entend et on bouge.
export const main = (a) => ({ parle: 0.26 + 0.24 * (1 - a), reagit: 0.2 + 0.28 * (1 - a), vise: 0.05 + 0.17 * (1 - a), flou: 0.04 + 0.13 * (1 - a), confond: 0.06 * (1 - a) * (1 - a), reve: 0.14 * (1 - a) * (1 - a), tremble: 0.03 + 0.1 * (1 - a) });

export class Monde {
  // joueurs : [{ id, adresse, ia() }] dans l'ordre de la table. etape : combien de fois on a déjà changé de membre. plafond : au-delà, quelqu'un porte le géant jusqu'à l'étape suivante.
  // essai : on se tient debout sur place, pour apprendre son membre.
  constructor({ lieu, niveau = 'normal', joueurs, etape = 0, graine = 1, plafond = 999, essai = false, hasard = Math.random }) {
    const role = R.distribuer(joueurs.map((j) => j.id), etape); this.lieu = lieu; this.L = R.LIEUX[lieu]; this.niveau = niveau; this.h = hasard; this.essai = essai; this.plafond = plafond; this.t = 0; this.fini = null; this.ev = [];
    this.g = joueurs.filter((j) => role[j.id]).map((j) => ({ id: j.id, ia: j.ia || (() => true), a: j.adresse ?? 0.5, m: main(j.adresse ?? 0.5), role: role[j.id], membres: R.ROLES[role[j.id]].membres, bouge: 0, u: 0, d: [0, 0], p: 0, b: 0.5, o: 1, pied: null, file: [], main: [0, 0], betises: 0, secousses: 0, parle: 0, oublis: 0 }));
    const tient = (k) => this.g.filter((g) => g.membres.includes(k)); this.qui = Object.fromEntries(Object.keys(R.MEMBRES).map((k) => [k, tient(k)]));
    this.tenus = { bras: this.qui.brasG.length ? (this.qui.brasG[0] === this.qui.brasD[0] ? 1 : 2) : 0, bouche: this.qui.bouche.length ? 1 : 0 };
    this.R = essai ? { long: 999, obs: [], hauts: [], pas: [] } : R.rue(graine, { lieu, niveau, ...this.tenus }); this.parti = {}; this.passe = {};
    this.pieds = [0, 1].map(() => ({ z: 0, h: 0, vise: 0, coince: 0, libre: true, depuis: 0 })); this.dernierPied = hasard() < 0.5 ? 0 : 1; this.vole = 0; this.tire = 0;
    this.a = 0; this.va = 0; this.abri = 2; this.bras = [0.5, 0.5]; this.cri = -9; this.etat = 'marche'; this.chute = null; this.chutes = 0; this.coqs = []; this.mange = 0;
    this.vent = null; this.ventA = this.L.vent ? this.L.vent * (0.7 + 0.5 * hasard()) : 1e9; this.hicA = HOQUET[niveau] * (0.8 + 0.5 * hasard()); this.gonfle = false;
    this.betises = []; this.guide = { i: null, etat: 'pense', a: 0.6, t: 0, vu: {} }; this.pasFaits = 0; this.trainVu = {};
  }
  get z() { return (this.pieds[0].z + this.pieds[1].z) / 2; }
  // Le temps de nuit déjà mangé par cette étape : les secondes qui passent, et les coqs.
  get nuit() { return this.t + this.mange; }
  de(id) { return this.g.find((g) => g.id === id); }
  dire(...e) { this.ev.push(e); }
  // Un joueur qui tient vraiment son membre : ni ordinateur, ni parti chercher à boire.
  // La bouche attend souvent longtemps, et c'est bien jouer : elle n'est absente qu'après deux foules écrasées sans un cri.
  vivant(g) { return !g.ia() && (g.role === 'bouche' ? g.oublis < 2 : this.t - g.bouge < ABSENT); }

  // ---------- ce que disent les téléphones ----------
  // { u } un genou, { g } et { d } les jambes au doigt, ensemble ou l'une après l'autre, { p } l'inclinaison, { b } un bras, { c } la voix, { o } les paupières, { s } des secousses. Le salon a déjà vérifié que ce sont des nombres.
  geste(g, v) {
    const actif = () => { g.bouge = this.t; };
    if (v.s !== undefined) { const k = borne(Math.floor(v.s), 0, 6); if (k > 0) { g.secousses += k; actif(); if (this.etat === 'terre') this.chute.force += k / (TERRE.secousses * Math.max(1, this.g.filter((x) => !x.ia()).length)); } }
    if (v.p !== undefined && g.membres.includes('bassin')) { const p = borne(v.p, -1, 1); if (Math.abs(p - g.p) > 0.02) actif(); g.p = p; }
    if (v.u !== undefined && g.role.startsWith('jambe')) { const u = borne(v.u, 0, 1); if (Math.abs(u - g.u) > 0.03) actif(); g.u = u; }
    if (v.g !== undefined || v.d !== undefined) { if (g.membres.includes('yeux')) { const n = [borne(v.g ?? g.d[0], 0, 1), borne(v.d ?? g.d[1], 0, 1)]; if (Math.abs(n[0] - g.d[0]) + Math.abs(n[1] - g.d[1]) > 0.03) { actif(); g.doigts = this.t; } g.d = n; } }
    if (v.b !== undefined && g.role.startsWith('bras')) { const b = borne(v.b, 0, 1); if (Math.abs(b - g.b) > 0.03) actif(); g.b = b; }
    if (v.o !== undefined && g.membres.includes('yeux')) { g.o = borne(v.o, 0, 1); if (g.o > 0.5) actif(); }
    if (v.c && g.membres.includes('bouche')) { g.oublis = 0; this.crier(g); }
  }

  // ---------- une image ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; for (const g of this.g) if (g.ia()) g.bouge = -99; else if (g.bouge < 0) g.bouge = this.t; this.abri = Math.max(0, this.abri - dt);
    this.commander(dt); if (this.etat === 'terre') return this.relever(dt);
    this.meteo(dt); this.marcher(dt); if (this.etat !== 'marche') return; this.equilibre(dt); this.lever(dt); this.trains();
    if (this.essai) return; if (this.z >= this.R.long) { this.fini = 'arrive'; this.dire('arrive'); } else if (this.nuit >= this.plafond) { this.fini = 'porte'; this.dire('porte'); }
  }
  // Une bêtise : à qui la faute, et ce qui a cassé. Les yeux en prennent la moitié : ils avaient qu'à mieux guider.
  betise(membre, type) {
    this.betises.push({ m: membre, t: type }); this.chanter(); for (const g of this.qui[membre]) g.betises += 1; if (membre !== 'yeux' && membre !== 'bassin') for (const y of this.qui.yeux) if (!this.qui[membre].includes(y)) y.betises += 0.5;
  }
  chanter() { const C = R.COQ; this.coqs = this.coqs.filter((x) => this.t - x < C.echo); this.coqs.push(this.t); const s = C.base + C.plus * Math.min(C.max, this.coqs.length); this.mange += s; this.dire('coq', s); }
  secouer(s, force) { if (this.abri > 0 && this.abri < 90) force *= 0.4; this.a = borne(this.a + s * force, -0.98, 0.98); }

  // ---------- la marche ----------
  marcher(dt) {
    const P = this.pieds; let enAir = 0;
    for (let i = 0; i < 2; i++) {
      const p = P[i], q = P[1 - i]; if (p.coince > 0) { p.coince -= dt; p.vise = 0; if (p.coince <= 0) p.libre = true; }
      if (!p.libre && p.vise < 0.1 && p.coince <= 0) p.libre = true; const vise = p.libre && p.coince <= 0 ? p.vise : 0, avant = p.h;
      p.h = vise > p.h ? Math.min(vise, p.h + PIED.monte * dt) : Math.max(vise, p.h - PIED.descend * dt); if (vise < 0.08 && p.h < PIED.sol) p.h = 0;
      if (avant <= PIED.sol && p.h > PIED.sol) { p.depuis = this.t; this.dernierPied = i; this.dire('leve', i); }
      if (p.h > PIED.sol) {
        enAir++; if (!this.essai) p.z = Math.min(Math.max(p.z, q.z + PIED.ecart), p.z + R.vitesse(p.h) * dt); this.heurter(i);
      } else if (avant > PIED.sol) this.poser(i);
    }
    this.vole = enAir === 2 ? this.vole + dt : 0; if (this.vole > PIED.fesses) return this.tomber('fesses', JAMBES[this.dernierPied]);
    const loin = Math.abs(P[0].z - P[1].z) >= PIED.ecart - 0.01 && enAir > 0; this.tire = loin ? this.tire + dt : 0; if (this.tire > PIED.dechire) this.tomber('ecart', JAMBES[P[0].h > P[1].h ? 0 : 1]);
  }
  // En vol : le pied tape dans ce qui est plus haut que lui. S'il descend, il l'aplatit.
  heurter(i) {
    const p = this.pieds[i]; if (this.t - p.depuis < 0.12) return;
    for (const o of this.R.obs) {
      if (this.parti[o.id] || (o.c !== 2 && o.c !== i) || p.h >= o.h || o.h === 0) continue; if (o.t === 'train') continue; // les trains arrivent par le côté : voir plus bas
      const [a, b] = R.place(o, this.t); if (p.z > a - 0.05 && p.z < b + 0.05) return this.casser(i, o, p.vise < 0.1 ? 'ecrase' : 'choc');
    }
  }
  poser(i) {
    const p = this.pieds[i]; p.h = 0; this.pasFaits++; if (this.essai) return this.dire('pose', i); const o = R.sous(this.R, i, p.z, this.t, this.parti);
    if (!o || o.t === 'train') return this.dire('pose', i, +p.z.toFixed(2)); this.casser(i, o, 'ecrase');
  }
  casser(i, o, comment) {
    const p = this.pieds[i], T = R.TYPES[o.t], foule = o.t === 'foule' || o.t === 'moutons'; this.parti[o.id] = comment; p.h = 0; p.coince = T.trou ? PIED.trou : PIED.choc; p.libre = false; this.guide.etat = 'pense'; this.guide.a = this.t + 0.5;
    if (foule) for (const g of this.qui.bouche) g.oublis++; this.secouer(i ? 1 : -1, T.glisse || SECOUSSE.choc); this.betise(foule && this.tenus.bouche ? 'bouche' : JAMBES[i], o.t); this.dire(comment, i, o.id, +p.z.toFixed(2));
  }
  trains() {
    for (const o of this.R.obs) if (o.t === 'train') {
      const u = R.train(o, this.t); if (u.passe === null) { this.trainVu[o.id] = false; continue; } if (this.trainVu[o.id]) continue;
      for (let i = 0; i < 2; i++) {
        const p = this.pieds[i]; if (p.h >= o.h || p.z + PIED.long <= o.a + 0.06 || p.z - PIED.long >= o.b - 0.06) continue;
        this.trainVu[o.id] = true; const q = this.pieds[1 - i].z, avant = o.a - PIED.long - 0.02; p.z = Math.abs(avant - q) <= PIED.ecart ? avant : o.b + PIED.long + 0.02; p.h = 0; p.coince = PIED.trou; p.libre = false; this.guide.etat = 'pense'; this.guide.a = this.t + 0.5;
        this.secouer(i ? 1 : -1, SECOUSSE.choc); this.betise(JAMBES[i], 'train'); this.dire('train', i, o.id, +p.z.toFixed(2)); break;
      }
    }
  }

  // ---------- l'équilibre, les bras, la voix ----------
  meteo(dt) {
    if (this.essai) return;
    if (this.vent) { this.vent.t += dt; if (this.vent.t > VENT.annonce + VENT.dure) { this.vent = null; this.ventA = this.t + this.L.vent * (0.7 + 0.6 * this.h()); } }
    else if (this.t >= this.ventA) { this.vent = { t: 0, s: this.h() < 0.5 ? -1 : 1 }; this.dire('vent', this.vent.s); }
    if (!this.gonfle && this.t >= this.hicA - HOQUET.gonfle) { this.gonfle = true; this.dire('gonfle'); }
    if (this.t >= this.hicA) { this.gonfle = false; this.hicA = this.t + HOQUET[this.niveau] * (0.75 + 0.5 * this.h()); const s = this.a > 0.05 ? 1 : this.a < -0.05 ? -1 : this.h() < 0.5 ? -1 : 1; this.secouer(s, SECOUSSE.hic[this.niveau]); this.dire('hic', s); }
  }
  souffle() { const v = this.vent; return !v || v.t < VENT.annonce ? 0 : v.s * VENT.force[this.niveau] * Math.min(1, (v.t - VENT.annonce) / 0.4, (VENT.annonce + VENT.dure - v.t) / 0.4); }
  stable() { return this.tenus.bras ? (R.balancier(this.bras[0]) + R.balancier(this.bras[1])) / 2 : 0.6; }
  equilibre(dt) {
    const P = this.pieds, jambe = (P[1].h - P[0].h) * R.DEBOUT.jambe, b = this.qui.bassin[0]; let f = this.souffle();
    // Sans rien, il finit toujours par pencher d'un côté : une petite houle d'ivrogne.
    f += Math.sin(this.t * 0.9 + 1.3) * 0.1 + Math.sin(this.t * 0.37) * 0.12; if (this.abri > 0) f = 0;
    [this.a, this.va] = R.pencher(this.a, this.va, f + jambe / R.DEBOUT.vent * 1, b ? b.pente || 0 : 0, this.stable(), dt); if (this.essai) this.a = borne(this.a, -0.8, 0.8); else if (Math.abs(this.a) >= R.DEBOUT.tombe) this.tomber('cote', 'bassin');
  }
  lever(dt) {
    for (const o of this.R.hauts) {
      if (this.passe[o.id] || this.z < o.z) continue; let rate = -1;
      for (let c = 0; c < 2; c++) if (o.c === 2 || o.c === c) if (o.pose === 'haut' ? this.bras[c] < R.BRAS.haut - R.BRAS.marge : this.bras[c] > R.BRAS.bas + R.BRAS.marge) rate = c;
      this.passe[o.id] = rate < 0 ? 'bien' : 'rate'; if (rate < 0) { this.dire('passe', o.c, o.id); continue; }
      this.secouer(rate ? 1 : -1, SECOUSSE.accroc); this.betise(rate ? 'brasD' : 'brasG', o.t); this.dire('accroc', rate, o.id); for (const p of this.pieds) if (p.h <= PIED.sol) p.coince = Math.max(p.coince, 0.5);
    }
  }
  crier(g) {
    if (this.t - this.cri < VOIX.repos || this.etat !== 'marche') return; this.cri = this.t; if (this.essai) return this.dire('cri', 0);
    const la = Math.max(this.pieds[0].z, this.pieds[1].z), o = this.R.obs.find((x) => (x.t === 'foule' || x.t === 'moutons') && !this.parti[x.id] && x.b > la - 0.3 && x.a - la < VOIX.portee);
    if (o) { this.parti[o.id] = 'fuite'; g.bons = (g.bons || 0) + 1; return this.dire('cri', 1, o.id); }
    this.secouer(this.a < 0 ? -1 : 1, SECOUSSE.reveil); this.betise('bouche', 'reveil'); this.dire('cri', -1);
  }

  // ---------- par terre ----------
  tomber(genre, membre) {
    if (this.essai) { this.vole = this.tire = 0; for (const p of this.pieds) { p.h = 0; p.libre = false; } return; }
    this.etat = 'terre'; this.chutes++; this.chute = { genre, cote: genre === 'cote' ? Math.sign(this.a) : 0, force: 0, t: 0 }; this.betise(membre, genre); this.vole = this.tire = 0; this.vent = null; this.ventA = Math.max(this.ventA, this.t + 6); this.hicA = Math.max(this.hicA, this.t + 7); this.gonfle = false;
    for (let i = 0; i < 2; i++) { const p = this.pieds[i]; p.h = 0; p.libre = false; const o = R.sous(this.R, i, p.z, this.t, this.parti); if (o && o.t !== 'train') { this.parti[o.id] = 'ecrase'; this.dire('sous', i, o.id); } }
    this.dire('tombe', genre, this.chute.cote);
  }
  relever(dt) {
    const c = this.chute; c.t += dt; c.force += dt / TERRE.seul; for (const g of this.g) if (g.ia()) c.force += dt * 0.45 / this.g.length; // un ordinateur pousse comme un joueur mou
    if (c.force < 1 || c.t < TERRE.mini) return; this.etat = 'marche'; this.chute = null; this.a = this.va = 0; this.abri = TERRE.relax; this.guide.etat = 'pense'; this.guide.a = this.t + 0.6; for (const g of this.g) g.file = []; this.dire('debout');
  }

  // ---------- qui commande quoi ----------
  // Un joueur présent tient son membre. Sinon l'ordinateur le tient : guidé par les yeux du joueur au doigt, ou par ses propres yeux.
  commander(dt) {
    const oeil = this.qui.yeux.find((y) => this.vivant(y)), libres = [];
    for (let i = 0; i < 2; i++) {
      const g = this.qui[JAMBES[i]][0], p = this.pieds[i];
      // La jambe d'un joueur immobile : l'ordinateur la prend quand c'est à elle de bouger, et la garde jusqu'à ce que le pied soit reposé. La rendre en l'air la ferait retomber, puis repartir, sans fin.
      const absent = !g.ia() && !this.vivant(g); p.relais = absent && (this.tour(i) || !!p.relais && p.h > PIED.sol);
      if (g.role === 'tout') { if (this.vivant(g)) { p.vise = g.d[i]; continue; } } else if (this.vivant(g) || absent && !p.relais) {
        if (absent && p.h <= PIED.sol) p.vise = 0; else if (g.role !== 'jambes') p.vise = g.u; else { if (g.u < 0.08) g.pied = null; else if (g.pied === null) g.pied = Math.abs(this.pieds[0].z - this.pieds[1].z) < 0.02 ? 1 - this.dernierPied : this.pieds[0].z < this.pieds[1].z ? 0 : 1; p.vise = g.pied === i ? g.u : 0; } continue;
      } else if (oeil && this.t - (oeil.doigts || 0) < ABSENT) { p.vise = oeil.d[i]; continue; }
      libres.push(i);
    }
    if (this.essai) this.gigoter(libres); else this.penser();
    for (const i of libres) { const g = this.qui[JAMBES[i]][0]; this.pieds[i].vise = this.obeir(g, i, dt); }
    const b = this.qui.bassin[0]; if (!this.vivant(b)) { this.tenir(b, dt); } else b.pente = b.p;
    if (!this.tenus.bras) for (let c = 0; c < 2; c++) this.bras[c] += (0.42 + 0.1 * Math.sin(this.t * 1.7 + c * 2) + 0.25 * Math.abs(this.a) - this.bras[c]) * Math.min(1, dt * 5);
    else for (let c = 0; c < 2; c++) { const g = this.qui[c ? 'brasD' : 'brasG'][0], v = this.vivant(g) ? g.b : this.brasIA(g, c); this.bras[c] += borne(v - this.bras[c], -R.BRAS.suit * dt, R.BRAS.suit * dt); }
    if (this.tenus.bouche && !this.essai) { const g = this.qui.bouche[0]; if (!this.vivant(g)) this.boucheIA(g); }
  }
  // Ce que crie l'ordinateur s'écrit sur les écrans, mais seulement quand il a vraiment les yeux : sinon on lirait la réponse au lieu d'écouter le joueur qui voit la route.
  souffler(...o) { if (!this.vivant(this.yeuxDe())) this.dire('ordre', ...o); }
  // Est-ce à cette jambe de bouger ? Elle est derrière, et rien ne la coince.
  tour(i) { const p = this.pieds[i], q = this.pieds[1 - i]; return this.etat === 'marche' && p.h <= PIED.sol && q.h <= PIED.sol && p.coince <= 0 && p.z <= q.z + 0.02; }

  // Les yeux de l'ordinateur : choisir le pied, l'endroit et la hauteur, puis crier « lève » et « pose » au bon moment. Un joueur les lit sur son téléphone, un membre IA les entend.
  yeuxDe() { return this.qui.yeux.find((y) => !this.vivant(y)) || this.qui.yeux[0]; }
  chercher(i) {
    const p = this.pieds[i], q = this.pieds[1 - i]; let mieux = null;
    for (let z = Math.max(p.z + 0.3, q.z - 0.2); z <= q.z + PIED.ecart - 0.12; z += 0.05) {
      let haut = 0.3; const v = R.vitesse(0.55), quand = this.t + (z - p.z) / v + 0.9; if (R.sous(this.R, i, z, quand, this.parti)) continue;
      for (const o of this.R.obs) if (!this.parti[o.id] && (o.c === 2 || o.c === i)) { const [a, b] = R.place(o, quand); if (b > p.z - 0.1 && a < z) haut = Math.max(haut, o.t === 'train' && R.train(o, this.t).libre > (z - p.z) / v + 1.2 ? 0.3 : o.h + 0.16); if (o.t === 'train' && z > o.a - 0.2 && z < o.b + 0.2) haut = 9; }
      if (haut > 1.1) continue; haut = Math.min(1, haut); let marge = 0.24; for (const s of [-1, 1]) for (let m = 0.05; m <= 0.2; m += 0.05) if (R.sous(this.R, i, z + s * m, quand, this.parti)) { marge = Math.min(marge, m); break; }
      const note = -Math.abs(z - q.z - 0.7) + marge * 4 - (haut > 0.5 ? 0.05 : 0); if (!mieux || note > mieux.note) mieux = { note, z, haut };
    }
    return mieux;
  }
  ordre(i, quoi, u) { const y = this.yeuxDe(), m = y.m, h = this.h; let k = i; if (h() < m.confond) k = 1 - i; const g = this.qui[JAMBES[k]][0], seul = g === y; this.souffler(JAMBES[k], quoi, u); g.file.push({ q: this.t + (seul ? 0.12 : m.parle * (0.8 + 0.4 * h())) + g.m.reagit * (0.8 + 0.4 * h()) + (h() < g.m.reve ? 0.3 + 0.5 * h() : 0), k, u: quoi === 'pose' ? 0 : borne(u + Math.abs(gauss(h)) * g.m.flou, 0.2, 1) }); g.attendu = (seul ? 0.12 : m.parle) + g.m.reagit; }
  penser() {
    const G = this.guide, P = this.pieds, t = this.t; if (this.etat !== 'marche' || t < G.a) return; const y = this.yeuxDe(), h = this.h;
    // Une jambe en l'air que personne n'a demandée : on la fait poser avant tout.
    for (let i = 0; i < 2; i++) if (P[i].h > PIED.sol && G.i !== i && t - P[i].depuis > 0.25 && t - (G.vu[i] || -9) > 1) { G.vu[i] = t; this.ordre(i, 'pose', 0); }
    if (G.etat === 'pense') {
      if (P[0].h > PIED.sol || P[1].h > PIED.sol) return; const i = Math.abs(P[0].z - P[1].z) < 0.02 ? 1 - this.dernierPied : P[0].z < P[1].z ? 0 : 1; if (P[i].coince > 0.2) return; const c = this.chercher(i);
      if (!c) { G.a = t + 0.25; G.t += 0.25; if (G.t < 9) return; } G.t = 0; const but = c || { z: P[1 - i].z + 0.7, haut: 1 };
      Object.assign(G, { i, etat: 'vol', cible: but.z + gauss(h) * y.m.vise * 0.3, haut: but.haut, dit: t, retard: gauss(h) * y.m.vise }); return this.ordre(i, 'leve', but.haut);
    }
    const p = P[G.i], g = this.qui[JAMBES[G.i]][0]; if (p.h <= PIED.sol) { if (t - G.dit > 2.4) { G.etat = 'pense'; G.i = null; } return; }
    if (G.etat === 'vol') { const avance = 0.1 + (this.vivant(g) ? R.AVANCE.voix - 0.05 : (g.attendu || 0.6) * 0.92 + 0.12) + G.retard; if (p.z + R.vitesse(p.h) * avance >= G.cible) { this.ordre(G.i, 'pose', 0); G.etat = 'pose'; G.dit = t; } }
    else if (G.etat === 'pose' && t - G.dit > 1.3) { G.dit = t; this.ordre(G.i, 'pose', 0); }
  }
  // Une main de l'ordinateur sur une jambe : elle entend l'ordre un peu après, et lève à la vitesse d'un vrai genou.
  obeir(g, i, dt) {
    while (g.file.length && g.file[0].q <= this.t) { const o = g.file.shift(); g.but ||= [0, 0]; g.but[o.k] = o.u; if (o.u === 0 && this.guide.i === o.k && this.guide.etat === 'pose') { this.guide.etat = 'pense'; this.guide.i = null; this.guide.a = this.t + 0.22 + 0.25 * this.h(); } }
    if (!this.pieds[i].libre && g.but) g.but[i] = 0; const v = (g.but || [0, 0])[i]; g.main[i] += borne(v - g.main[i], -5 * dt, 4 * dt); return g.main[i] < 0.05 ? 0 : g.main[i];
  }
  gigoter(libres) { for (const i of libres) { const g = this.qui[JAMBES[i]][0]; g.but ||= [0, 0]; g.but[i] = Math.sin(this.t * 1.3 + i * Math.PI) > 0.45 ? 0.6 : 0; } }
  // Le bassin de l'ordinateur penche à l'opposé, un tiers de seconde trop tard.
  tenir(g, dt) {
    const h = this.h; g.vus ||= []; g.vus.push([this.t, this.a, this.va]); const retard = 0.19 + 0.15 * (1 - g.a); while (g.vus.length > 1 && g.vus[1][0] <= this.t - retard) g.vus.shift(); g.bruit = (g.bruit || 0) * 0.94 + gauss(h) * g.m.tremble * 0.34;
    const v = borne(-(1.05 * g.vus[0][1] + 0.34 * g.vus[0][2]) + g.bruit, -1, 1); g.pente = (g.pente || 0) + borne(v - (g.pente || 0), -4 * dt, 4 * dt);
  }
  brasIA(g, c) {
    const o = this.R.hauts.find((x) => !this.passe[x.id] && (x.c === 2 || x.c === c) && x.z - this.z < 0.5), veut = !o ? 0.5 : o.pose === 'haut' ? 0.88 : 0.08; g.voit ||= [null, null]; const s = g.voit[c];
    if (!s || s.v !== veut) g.voit[c] = { v: veut, q: this.t + this.yeuxDe().m.parle + g.m.reagit * (0.8 + 0.5 * this.h()) + (this.h() < g.m.reve ? 0.8 : 0), e: gauss(this.h) * g.m.flou, avant: s ? s.fait ?? 0.5 : 0.5 }; const w = g.voit[c]; if (o && !w.dit) { w.dit = true; this.souffler(c ? 'brasD' : 'brasG', o.pose, 0); }
    if (this.t >= w.q) w.fait = borne(w.v + w.e, 0, 1); return w.fait ?? w.avant;
  }
  boucheIA(g) {
    const la = Math.max(this.pieds[0].z, this.pieds[1].z), o = this.R.obs.find((x) => (x.t === 'foule' || x.t === 'moutons') && !this.parti[x.id] && x.b > la && x.a - la < 1.5); if (!o) { g.vu = null; return; }
    if (!g.vu || g.vu.id !== o.id) { g.vu = { id: o.id, q: this.t + this.yeuxDe().m.parle + g.m.reagit + 0.5 * this.h() + (this.h() < g.m.reve ? 1.5 : 0) }; this.souffler('bouche', 'crie', 0); } if (this.t >= g.vu.q) this.crier(g);
  }

  // ---------- ce que voient les écrans ----------
  trame(ev = []) {
    const f = (x, d = 3) => +x.toFixed(d), v = this.vent;
    return { t: f(this.t, 2), f: this.pieds.map((p) => [f(p.z), f(p.h, 2), p.coince > 0 ? 1 : 0]), a: f(this.a), v: f(this.va, 2), b: this.bras.map((x) => f(x, 2)), o: f(Math.min(...this.qui.yeux.map((y) => (this.vivant(y) ? y.o : 1))), 2), w: v ? [v.s, f(v.t, 1)] : 0, c: f(Math.max(0, this.t - this.cri), 1), k: this.gonfle ? 1 : 0, e: this.etat === 'terre' ? [this.chute.genre, this.chute.cote, f(Math.min(1, this.chute.force), 2)] : 0, ev };
  }
}
