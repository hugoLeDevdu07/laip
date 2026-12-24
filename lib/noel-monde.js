// Une tournée de « Minuit moins cinq », sans réseau : deux vols au-dessus des toits, coupés par deux épreuves, et les joueurs IA.
// La tournée elle-même est dans public/noel-piste.js, partagée avec les écrans. Tout se compte en secondes et en mètres.
import '../public/noel-piste.js';
const P = globalThis.NoelPiste;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

// Le score d'une tournée se compte en livraisons. Un joueur moyen en fait 7 à 10 en vol et 1,5 par épreuve.
export const VOL = {
  sac: 5, depart: 2,          // cinq paquets au plus dans le traîneau ; deux au départ, pour livrer dès la première rangée de toits
  prise: 1.7, ...P.VISE,      // à quelle distance on attrape un paquet, et on tombe dans une cheminée ; lâcher un peu trop tôt ou trop tard passe, la télé et le Wi-Fi ont du retard
  feu: 1.3,                   // une cheminée allumée ne prend le paquet que si on est bien au-dessus, et jamais quand une verte est à portée
  vite: 15, nerf: 9,          // le traîneau suit le doigt : 15 m/s de côté au plus, et il s'arrête sans glisser
  choc: 1.35, sonne: 0.9,     // un clocher coûte un paquet et presque une seconde sans tenir les rênes
};
// Une cheminée dorée vaut 2, mais le clocher d'à côté coûte un paquet (une livraison) et 0,9 s : celui qui vise mal une fois sur trois y perd son avantage.
export const POINTS = { cheminee: 1, dore: 2 };
// Une épreuve donne 5 livraisons au premier, 0 au dernier, 2,5 en moyenne quel que soit le nombre de joueurs : un quart du score d'une tournée.
export const EPREUVE = 5;
// Les boules de Noël. Chacune a son revers, et leur valeur est mesurée par outils/noel-mesures.js.
//  neige  : une boule de neige sur le traîneau le plus chargé en points parmi les plus proches. Prévenu 0,8 s avant, il l'évite en s'écartant.
//  piment : le renne passe devant tout le monde et traverse les clochers, mais il répond moins bien.
//  aimant : les paquets viennent tout seuls, mais on traîne à l'arrière.
//  vin    : chaque livraison compte une fois et demie, mais le renne zigzague.
//  cloche : une onde repousse tous ceux qui sont autour, et chacun perd un paquet. Seul dans son coin, elle ne fait rien.
export const OBJETS = ['neige', 'piment', 'aimant', 'vin', 'cloche'];
export const OBJET = { neige: { vol: 0.8, ecart: 2.4 }, piment: { t: 1.7, z: 1.6 }, aimant: { t: 7, r: 5.2, z: -0.4 }, vin: { t: 7, fois: 1.5, zig: 1.9 }, cloche: { r: 7 } };
// Pousser : le bouton lance le traîneau sur le rival le plus proche. Touché, il est projeté. On ne vole qu'à plus chargé que soi : un paquet change alors de traîneau.
// Le risque : le choc secoue aussi celui qui pousse, qui lâche les rênes un instant, plus longtemps s'il rate, et il faut attendre pour recommencer. Le rival peut fuir, ou pousser aussi : personne ne perd rien, sauf l'élan.
// Un traîneau projeté est tranquille quelques secondes, et sa poussée est prête : il peut se venger, mais on ne s'acharne pas sur lui.
export const POUSSE = { portee: 6.5, elan: 0.45, vite: 21, repos: 5, rate: 0.6, recul: 0.5, glisse: 0.4, loin: 13, calme: 3 };
// Un coup d'épaule : aller nettement plus vite que l'autre, de côté. Le plus lent perd un paquet, qui passe dans le traîneau du plus rapide.
export const EPAULE = { large: 1.9, long: 3.2, ecart: 9, repos: 4 };
// Le vent du bout du monde, prévenu 1,3 s avant. Il décale de deux mètres et demi celui qui ne corrige pas.
export const VENT = { tous: 8.5, prevenir: 1.3, duree: 2.4, force: 2.6 };
// Les fusées de la grande ville : l'endroit s'allume 1,5 s avant.
export const FUSEE = { tous: 3.4, prevenir: 1.5, rayon: 2.1 };
const CADENCE = 9; // coups par seconde au plus, en secouant comme en tapant : aucun téléphone, aucun pouce n'a d'avantage
export const SEUIL_PENCHE = 0.5;

export class Monde {
  // joueurs : [{ id, ia: () => vrai si l'ordinateur joue, niveau: 0 à 1 }], lieu : 0 à 2, longueur : secondes par vol
  constructor({ joueurs, lieu = 0, vol = 26, graine = Math.floor(Math.random() * 1e9), hasard = Math.random }) {
    const L = P.LIEUX[lieu], n = joueurs.length;
    Object.assign(this, { lieu, graine, h: hasard, t: 0, D: 0, v: 0, ev: [], fini: false, seg: 0, segA: 0, ep: null, vent: null, prochainVent: 5, fusees: [], prochaineFusee: 5, boules: [], nBoule: 0 });
    this.long = L.v.map((v) => Math.round(v * vol)); this.vols = this.long.map((l, k) => P.vol(graine, lieu, k, l, n)); this.O = this.vols[0]; this.pris = new Map(); this.bas = 0;
    const rangs = P.melanger(joueurs.map((_, i) => i), hasard);
    this.g = joueurs.map((j, i) => { const x = n > 1 ? -7.5 + 15 * rangs[i] / (n - 1) : 0; return { id: j.id, ia: j.ia || (() => true), niveau: j.niveau ?? 0.5, x, xt: x, vx: 0, z: 0, vz: 0, sac: VOL.depart, score: 0, livres: 0, rates: 0, chocs: 0, vols: 0, epreuves: 0, objet: null, piment: 0, aimant: 0, vin: 0, sonne: 0, abri: 0, repos: 0, recharge: 0, calme: 0, glisse: 0, sens: 0, elan: 0, sur: null, main: 0, e: null, pense: hasard() * 0.3, but: null, jeton: 3 }; });
    this.duree = this.mesurer();
  }
  // La durée exacte de la tournée, pour que la barre de temps arrive à zéro au bon moment.
  mesurer() { let t = 0; for (const k of [0, 1]) { let D = 0, v = 0; while (D < this.long[k] - 0.05) { v = this.allure(k, D, v, 0.05); D += v * 0.05; t += 0.05; } const e = P.EPREUVES[P.LIEUX[this.lieu].epreuves[k]]; t += e.avant + e.jeu + e.apres; } return t; }
  allure(k, D, v, dt) { const V = P.LIEUX[this.lieu].v[k] * (0.93 + 0.14 * D / this.long[k]); return Math.min(V, v + 14 * dt, Math.sqrt(2 * 13 * Math.max(0, this.long[k] - D)) + 0.6); }
  de(id) { return this.g.find((g) => g.id === id); }
  get vole() { return !this.ep; }

  // ---------- les gestes en vol ----------
  diriger(g, x) { if (Number.isFinite(x)) g.xt = borne(x, -1, 1) * P.DEMI; }
  lacher(g) {
    if (!this.vole || g.sonne > 0 || g.main > 0) return; if (g.sac < 1) { this.ev.push(['vide', g.id]); g.main = 0.4; return; } g.main = 0.22;
    const s = this.D + g.z; let m = null, d = 1e9;
    for (const o of this.proches(s - this.v * VOL.apres, s + this.v * VOL.avant)) { if (!['cheminee', 'dore', 'feu'].includes(o.type) || this.pris.has(o.i)) continue; const e = Math.abs(o.x - g.x), feu = o.type === 'feu'; if (e <= (feu ? VOL.feu : VOL.toit)) { const q = e + Math.abs(o.s - s) * 0.4 + (feu ? 50 : 0); if (q < d) { d = q; m = o; } } }
    g.sac--;
    if (!m) { g.rates++; this.ev.push(['rate', g.id]); return; }
    if (m.type === 'feu') { g.rates++; this.ev.push(['brule', g.id, m.i]); return; }
    const n = POINTS[m.type] * (g.vin > 0 ? OBJET.vin.fois : 1); this.pris.set(m.i, g.id); g.score += n; g.livres++; this.ev.push(['livre', g.id, m.i, n]);
  }
  utiliser(g) {
    if (!g.objet || !this.vole || g.sonne > 0) return; const o = g.objet; g.objet = null;
    if (o === 'neige') { const v = this.g.filter((q) => q !== g && Math.abs(q.x - g.x) < 9).sort((a, b) => b.score - a.score)[0] || this.g.filter((q) => q !== g).sort((a, b) => b.score - a.score)[0]; if (!v) return; this.boules.push({ n: ++this.nBoule, par: g.id, sur: v.id, x: v.x, t: 0 }); this.ev.push(['lance', g.id, v.id]); return; }
    if (o === 'cloche') { this.ev.push([o, g.id]); for (const q of this.g) if (q !== g && Math.abs(q.x - g.x) < OBJET.cloche.r && q.calme <= 0 && q.piment <= 0) { const perd = q.sac > 0; if (perd) q.sac--; this.projeter(q, q.x === g.x ? (this.h() < 0.5 ? -1 : 1) : Math.sign(q.x - g.x)); this.ev.push(['souffle', q.id, g.id, perd ? 1 : 0]); } return; }
    g[o] = OBJET[o].t; this.ev.push([o, g.id]);
  }
  // Le rival à portée le plus proche, celui sur qui « pousser » se jette.
  rival(g) { let m = null, d = POUSSE.portee; for (const q of this.g) { const e = Math.abs(q.x - g.x); if (q !== g && e < d && Math.abs(q.z - g.z) < EPAULE.long && q.calme <= 0 && q.piment <= 0) { d = e; m = q; } } return m; }
  pousser(g) {
    if (!this.vole || g.recharge > 0 || g.sonne > 0 || g.glisse > 0) return; const q = this.rival(g); if (!q) { this.ev.push(['seul', g.id]); return; }
    g.recharge = POUSSE.repos; g.elan = POUSSE.elan; g.sur = q.id; this.ev.push(['elan', g.id, q.id]);
  }
  projeter(g, sens) { g.glisse = POUSSE.glisse; g.sens = sens; g.calme = POUSSE.calme; g.elan = 0; g.recharge = 0; }
  heurter(g, q) {
    const sens = Math.sign(q.x - g.x) || (this.h() < 0.5 ? -1 : 1); g.elan = 0; g.repos = q.repos = EPAULE.repos;
    if (q.elan > 0 && q.sur === g.id) { q.elan = 0; g.vx = -sens * 12; q.vx = sens * 12; this.ev.push(['contre', g.id, q.id]); return; }
    const vole = q.sac > g.sac; if (vole) { q.sac--; g.sac++; g.vols++; } g.vx *= 0.15; g.sonne = Math.max(g.sonne, POUSSE.recul); this.projeter(q, sens); this.ev.push(['pousse', g.id, q.id, vole ? 1 : 0]);
  }
  *proches(a, b) { for (let i = this.bas; i < this.O.length; i++) { const o = this.O[i]; if (o.s > b) { if (o.s > b + 20) return; continue; } if (o.s >= a) yield o; } }
  frapper(g, cause, par) {
    if (g.abri > 0) return; const perd = g.sac > 0; if (perd) g.sac--; g.sonne = cause === 'neige' ? 0.7 : VOL.sonne; g.abri = 1.9; g.chocs++; g.vz -= 6; this.ev.push(['choc', g.id, cause, par ?? null, perd ? 1 : 0]);
  }

  // ---------- les gestes des épreuves ----------
  // k : coups (secousses ou tapes), q : 's' ou 't' ; c : côté ; b : souffle 0 à 1 ; p : penché, -1 à 1
  geste(g, v) {
    const E = this.ep; if (!E || E.phase !== 'jeu' || !g.e) return; const e = g.e;
    if (Number.isFinite(v.b)) e.b = borne(v.b, 0, 1); if (Number.isFinite(v.p)) e.p = borne(v.p, -1, 1);
    if ((v.c === 0 || v.c === 1) && E.type === 'cheminee' && this.jeton(g)) this.taper(g, v.c);
    if (Number.isInteger(v.k) && v.k > 0) for (let i = 0; i < Math.min(6, v.k); i++) if (this.jeton(g)) this.coup(g, v.q === 's' ? 's' : 't');
  }
  jeton(g) { if (g.jeton < 1) return false; g.jeton--; return true; }
  taper(g, c) { const e = g.e; if (c === this.ep.cotes[e.i]) { e.i++; e.p1++; if (e.p1 % 12 === 0) this.ev.push(['tombe', g.id]); } else { e.p1 = Math.max(0, e.p1 - 2); e.faux++; this.ev.push(['faux', g.id]); } }
  coup(g, q) {
    const E = this.ep, e = g.e;
    if (E.type === 'givre') { e.p1++; if (e.p1 % 22 === 0) this.ev.push(['craque', g.id]); }
    if (E.type === 'chat') { const [, o, f] = this.oeil(); if (this.ouvert(0.28)) { if (e.puni !== o) { e.puni = o; e.p1 = Math.max(0, e.p1 - 6); e.fige = f; e.faux++; this.ev.push(['vu', g.id]); } } else if (q === 't' && E.t >= e.fige) { e.p1 += 0.5; if (e.p1 % 5 === 0) this.ev.push(['croque', g.id]); } }
    if (E.type === 'sapin') { const a = this.ordre(); if (!a || e.fait === a.i) return; const veut = a.o === 'secoue' ? 's' : a.o === 'tape' ? 't' : null; if (veut === q) { e.n++; if (e.n >= 7) this.monter(g, a); } else if (a.t > 0.5 && e.puni !== a.i) { e.puni = a.i; e.p1 = Math.max(0, e.p1 - 0.5); e.faux++; this.ev.push(['faux', g.id]); if (a.o === 'stop') e.fait = a.i; } }
  }
  monter(g, a) { const e = g.e; e.fait = a.i; e.p1 += a.o === 'stop' ? 1.4 : 1 + 0.8 * (1 - a.t / P.ORDRE); this.ev.push(['monte', g.id]); }
  // L'ordre en cours du grand sapin : { i, o, t : depuis combien de temps }.
  ordre() { const E = this.ep, i = Math.floor(E.t / P.ORDRE); return i < E.ordres.length ? { i, o: E.ordres[i], t: E.t - i * P.ORDRE } : null; }
  oeil() { return this.ep.chat.find((c) => this.ep.t < c[2]) || [1e9, 1e9, 1e9]; }
  ouvert(marge = 0) { const [, o, f] = this.oeil(); return this.ep.t >= o + marge && this.ep.t < f; }

  // ---------- le temps ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; for (const g of this.g) g.jeton = Math.min(3, g.jeton + CADENCE * dt);
    if (this.ep) this.eprouver(dt); else this.voler(dt);
  }
  voler(dt) {
    this.v = this.allure(this.seg, this.D, this.v, dt); this.D += this.v * dt; this.segA += dt; while (this.bas < this.O.length && this.O[this.bas].s < this.D - 14) this.bas++;
    const freine = this.D > this.long[this.seg] - 24;
    if (this.lieu === 1) this.souffler(dt, freine); if (this.lieu === 2) this.eclater(dt, freine);
    for (const g of P.melanger(this.g, this.h)) { if (g.ia()) this.penser(g, dt); this.avancer(g, dt); }
    this.serrer(); this.ramasser(); this.boulesDeNeige(dt);
    if (this.D >= this.long[this.seg] - 0.05) this.ouvrir();
  }
  souffler(dt, freine) {
    if (this.vent) { this.vent.t += dt; if (this.vent.t > VENT.prevenir + VENT.duree) this.vent = null; } else if (!freine && (this.prochainVent -= dt) <= 0) { this.prochainVent = VENT.tous - VENT.prevenir - VENT.duree; this.vent = { sens: this.h() < 0.5 ? -1 : 1, t: 0 }; this.ev.push(['vent', this.vent.sens]); }
  }
  eclater(dt, freine) {
    if (!freine && (this.prochaineFusee -= dt) <= 0) { this.prochaineFusee = FUSEE.tous * (0.7 + 0.5 * this.h()); const v = P.VOIES[Math.floor(this.h() * 7)]; this.fusees.push({ x: v, s: Math.round((this.D + this.v * FUSEE.prevenir) * 10) / 10, t: 0 }); }
    for (const f of this.fusees) { f.t += dt; if (f.t >= FUSEE.prevenir && !f.ok) { f.ok = true; this.ev.push(['fusee', f.x, f.s]); for (const g of this.g) if (Math.abs(g.x - f.x) < FUSEE.rayon && g.piment <= 0) this.frapper(g, 'fusee'); } } this.fusees = this.fusees.filter((f) => f.t < FUSEE.prevenir + 0.2);
  }
  avancer(g, dt) {
    for (const k of ['piment', 'aimant', 'vin', 'sonne', 'abri', 'repos', 'main', 'recharge', 'calme', 'glisse']) g[k] = Math.max(0, g[k] - dt);
    const w = this.vent, pousse = w && w.t > VENT.prevenir && g.piment <= 0 ? w.sens * VENT.force * Math.min(1, (w.t - VENT.prevenir) / 0.4) : 0;
    let but = g.xt + pousse + (g.vin > 0 ? Math.sin(this.t * 3.1 + g.z) * OBJET.vin.zig : 0), nerf = g.piment > 0 ? VOL.nerf * 0.55 : VOL.nerf; const veut = g.sonne > 0 ? 0 : borne((borne(but, -P.DEMI, P.DEMI) - g.x) * nerf, -VOL.vite, VOL.vite); let file = veut;
    if (g.glisse > 0) file = g.sens * POUSSE.loin; else if (g.elan > 0) { const q = this.de(g.sur); g.elan -= dt; if (q) file = (Math.sign(q.x - g.x) || 1) * POUSSE.vite; if (g.elan <= 0 || !q) { g.elan = 0; g.sonne = Math.max(g.sonne, POUSSE.rate); this.ev.push(['loupe', g.id]); } }
    g.vx += (file - g.vx) * Math.min(1, dt * 14);
    g.x = borne(g.x + g.vx * dt, -P.DEMI, P.DEMI); const zt = g.piment > 0 ? OBJET.piment.z : g.aimant > 0 ? OBJET.aimant.z : 0; g.vz += ((zt - g.z) * 5 - g.vz * 3.6) * dt; g.z = borne(g.z + g.vz * dt, -6, 6.5);
  }
  // Deux traîneaux ne se traversent pas. Le plus rapide de côté vole un paquet au plus lent.
  serrer() {
    const G = this.g; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const a = G[i], b = G[j], dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) >= EPAULE.large || Math.abs(dz) >= EPAULE.long) continue; if (a.elan > 0 && a.sur === b.id) this.heurter(a, b); else if (b.elan > 0 && b.sur === a.id) this.heurter(b, a); const sens = dx > 0 || (dx === 0 && this.h() < 0.5) ? 1 : -1, trop = (EPAULE.large - Math.abs(dx)) / 2;
      const va = a.vx * sens, vb = -b.vx * sens; if (a.repos <= 0 && b.repos <= 0 && Math.abs(va - vb) > EPAULE.ecart && Math.max(va, vb) > EPAULE.ecart) {
        const f = va > vb ? a : b, q = f === a ? b : a; a.repos = b.repos = EPAULE.repos; if (q.abri <= 0 && q.calme <= 0 && q.piment <= 0) { const vole = q.sac > 0; if (vole) { q.sac--; if (f.sac < VOL.sac) f.sac++; f.vols++; } q.vx = (q === b ? sens : -sens) * 11; f.vx *= 0.2; this.ev.push(['epaule', f.id, q.id, vole ? 1 : 0]); }
      }
      a.x = borne(a.x - sens * trop, -P.DEMI, P.DEMI); b.x = borne(b.x + sens * trop, -P.DEMI, P.DEMI); const p = (dz > 0 || (dz === 0 && this.h() < 0.5) ? 1 : -1) * 0.05; a.z -= p; b.z += p;
    }
  }
  ramasser() {
    // Le premier qui passe prend. Au même instant : le plus proche, puis le sort.
    const ordre = P.melanger(this.g, this.h), avant = this.D - this.v * 0.05;
    for (const o of this.proches(this.D - 9, this.D + 9)) {
      if (this.pris.has(o.i) || ['cheminee', 'dore', 'feu'].includes(o.type)) continue; let m = null, d = 1e9;
      for (const g of ordre) {
        const s = this.D + g.z, e = Math.abs(o.x - g.x); if (o.type === 'clocher') { if (s >= o.s - 0.8 && avant + g.z < o.s + 0.8 && e < VOL.choc && g.piment <= 0) this.frapper(g, 'clocher'); continue; }
        const r = g.aimant > 0 && o.type === 'cadeau' ? OBJET.aimant.r : VOL.prise; if (Math.abs(o.s - s) > (g.aimant > 0 ? 3.5 : Math.max(1.1, this.v * 0.06)) || e > r || (o.type === 'cadeau' ? g.sac >= VOL.sac : !!g.objet)) continue; if (e < d - 0.05) { d = e; m = g; }
      }
      if (!m) continue; this.pris.set(o.i, m.id); if (o.type === 'cadeau') m.sac++; else m.objet = OBJETS[Math.floor(this.h() * OBJETS.length)]; this.ev.push([o.type === 'cadeau' ? 'prend' : 'objet', m.id, o.i, m.objet]);
    }
  }
  boulesDeNeige(dt) { for (const b of this.boules) { b.t += dt; if (b.t < OBJET.neige.vol) continue; b.fini = true; const g = this.de(b.sur); if (!g) continue; if (Math.abs(g.x - b.x) < OBJET.neige.ecart && g.piment <= 0) this.frapper(g, 'neige', b.par); else this.ev.push(['esquive', g.id, b.par]); } this.boules = this.boules.filter((b) => !b.fini); }

  // ---------- les épreuves ----------
  ouvrir() {
    const type = P.LIEUX[this.lieu].epreuves[this.seg], g = this.graine + this.seg; this.v = 0; this.vent = null; this.fusees = []; this.boules = [];
    this.ep = { type, phase: 'avant', t: 0, d: P.EPREUVES[type], cotes: P.cotes(g), chat: P.chat(g, P.EPREUVES[type].jeu), ordres: P.ordres(g), raf: 1.5, gains: null };
    for (const q of this.g) { Object.assign(q, { piment: 0, aimant: 0, vin: 0, sonne: 0, glisse: 0, elan: 0, recharge: 0, calme: 0, z: 0, vz: 0, vx: 0, e: { p1: 0, i: 0, b: 0, p: 0, g: 0.25, a: 0, va: 0, n: 0, fige: 0, faux: 0, puni: -1, fait: -1, tenu: 0, max: 0, tic: this.h() * 0.3, soif: 0 } }); }
    this.ev.push(['epreuve', type]);
  }
  eprouver(dt) {
    const E = this.ep; E.t += dt;
    if (E.phase === 'avant') { if (E.t >= E.d.avant) { E.phase = 'jeu'; E.t = 0; this.ev.push(['go', E.type]); } return; }
    if (E.phase === 'apres') { if (E.t >= E.d.apres) this.reprendre(); return; }
    const penche = Math.sin(E.t * 0.9) * 0.35 + Math.sin(E.t * 2.3 + 1) * 0.25;
    for (const g of this.g) {
      if (g.ia()) this.gesticuler(g, dt); const e = g.e;
      // Le nez : souffler le chauffe, il refroidit seul. Bien rouge, il éclaire ; trop, le renne éternue.
      if (E.type === 'nez') { e.fige = Math.max(0, e.fige - dt); if (e.fige <= 0) e.g = borne(e.g + (e.b * 1.05 - 0.34) * dt, 0, 1); if (e.g >= 0.97) { e.g = 0.12; e.fige = 1; e.faux++; this.ev.push(['atchoum', g.id]); } e.p1 += dt * (e.g > 0.55 ? 1 : e.g * 0.45); }
      // La pile : un paquet de plus toutes les 0,9 s, et elle penche de plus en plus vite. Tombée, elle repart de zéro ; on garde sa meilleure hauteur, plus un dixième de paquet par seconde debout.
      // Réglé sur une main qui réagit en 0,4 s et qui tremble : elle fait tomber la pile une fois en douze secondes, et finit loin devant celui qui ne bouge pas.
      if (E.type === 'pile') { e.fige = Math.max(0, e.fige - dt); if (e.fige <= 0) { e.n += dt / 0.9; const k = 1 + e.n * 0.28; e.va += (e.a * k + penche * 0.9 * (1 + e.n * 0.3) + e.p * 3.6 - e.va * 1.7) * dt; e.a += e.va * dt; e.tenu += dt; if (Math.abs(e.a) > 0.9) { this.ev.push(['ecroule', g.id, Math.floor(e.n)]); e.n = 0; e.a = e.va = 0; e.fige = 1.1; e.faux++; } e.max = Math.max(e.max, e.n); e.p1 = Math.floor(e.max) + e.tenu * 0.1; } }
      if (E.type === 'sapin') { const a = this.ordre(); if (a) { if (e.i !== a.i) { e.i = a.i; e.n = 0; } if (e.fait !== a.i) { if (a.o === 'stop') { if (a.t > P.ORDRE - 0.12) this.monter(g, a); } else if (a.o === 'gauche' || a.o === 'droite') { const p = a.o === 'gauche' ? -e.p : e.p; e.n = p > SEUIL_PENCHE ? e.n + dt / 0.35 * 7 : 0; if (e.n >= 7) this.monter(g, a); } } } }
    }
    if (E.t >= E.d.jeu) this.classer();
  }
  classer() {
    const E = this.ep, n = this.g.length, note = (g) => Math.round(g.e.p1 * 10) / 10; E.phase = 'apres'; E.t = 0; E.gains = {};
    // Les ex æquo se partagent les gains de leurs places : la moyenne reste 2,5. Si personne n'a rien fait, personne ne gagne rien.
    for (const g of this.g) { const mieux = this.g.filter((q) => note(q) > note(g)).length, ex = this.g.filter((q) => note(q) === note(g)).length, place = mieux + (ex - 1) / 2, x = n < 2 ? EPREUVE / 2 : ex === n && note(g) <= 0 ? 0 : Math.round(EPREUVE * (1 - place / (n - 1)) * 10) / 10; g.score += x; g.epreuves += x; E.gains[g.id] = [mieux + 1, x, note(g)]; }
    this.ev.push(['classe', E.type]);
  }
  reprendre() {
    for (const g of this.g) g.e = null; this.ep = null; if (++this.seg > 1) { this.fini = true; this.ev.push(['fin']); return; }
    this.O = this.vols[this.seg]; this.pris = new Map(); this.bas = 0; this.D = 0; this.v = 0; this.prochainVent = 4; this.prochaineFusee = 3; for (const g of this.g) g.abri = 0; this.ev.push(['envol']);
  }

  // ---------- les joueurs IA : des yeux, des mains, et des erreurs selon leur niveau ----------
  penser(g, dt) {
    const s = this.D + g.z, mou = 1 - g.niveau;
    if ((g.pense -= dt) <= 0) {
      g.pense = 0.16 + mou * 0.3 * this.h(); let m = null, q = 0.05;
      for (const o of this.proches(s + this.v * 0.12, s + this.v * (1 + g.niveau * 0.5))) {
        if (this.pris.has(o.i)) continue; let u = o.type === 'cadeau' ? (g.sac >= VOL.sac ? 0 : g.sac < 2 ? 1.3 : 0.8) : o.type === 'cheminee' ? (g.sac ? 1.1 : 0) : o.type === 'dore' ? (g.sac ? 1.7 : 0) : o.type === 'boule' ? (g.objet ? 0 : 0.9) : 0; if (!u) continue;
        const temps = (o.s - s) / this.v, chemin = Math.abs(o.x - g.x); if (chemin > temps * 13 + 1) continue; u -= chemin * 0.045 + temps * 0.25; for (const r of this.g) if (r !== g && Math.abs(r.x - o.x) + 0.6 < chemin) u -= 0.3 * g.niveau; if (g.but === o) u += 0.25; if (u > q) { q = u; m = o; }
      }
      g.but = m; let x = m ? m.x + (this.h() - 0.5) * 2 * mou * 2.6 : g.x + (this.h() - 0.5) * 3;
      if (this.h() > mou * 0.5) for (const o of this.proches(s - 0.8, s + this.v * 0.8)) if (o.type === 'clocher' && (Math.abs(o.x - x) < 1.9 || (o.x - x) * (o.x - g.x) < 0)) { const c = o.x > 8 ? -1 : o.x < -8 ? 1 : g.x >= o.x ? 1 : -1; x = o.x + c * 2.2; break; }
      if (this.h() > mou * 0.7) for (const f of this.fusees) if (Math.abs(f.x - x) < 2.4) x = f.x + (g.x > f.x && f.x < 7 ? 2.8 : f.x < -7 ? 2.8 : -2.8); if (this.h() > mou * 0.7) for (const b of this.boules) if (b.sur === g.id && b.t > 0.25) x = b.x + (b.x > 0 ? -3.2 : 3.2);
      g.xt = borne(x, -P.DEMI, P.DEMI); if (g.objet && this.h() < 0.1 && (g.objet !== 'cloche' || this.g.some((r) => r !== g && Math.abs(r.x - g.x) < OBJET.cloche.r))) this.utiliser(g);
      if (g.recharge <= 0) { const r = this.rival(g), vise = this.g.some((q) => q.elan > 0 && q.sur === g.id); if (vise ? this.h() < 0.15 + g.niveau * 0.4 : r && this.h() < (r.sac > g.sac ? 0.05 + g.niveau * 0.13 : 0.02)) this.pousser(g); }
    }
    if (g.sac > 0 && g.main <= 0) for (const o of this.proches(s - this.v * 0.15, s + this.v * 0.3)) { if (this.pris.has(o.i) || !['cheminee', 'dore'].includes(o.type) || Math.abs(o.x - g.x) > VOL.toit + mou * 0.35) continue; const vise = (this.h() - 0.4) * mou * this.v * 0.35; if (o.s - s < this.v * 0.1 + vise) { this.lacher(g); break; } }
    if (g.sac > 0 && this.h() < mou * 0.05 * dt) this.lacher(g);
  }
  gesticuler(g, dt) {
    const E = this.ep, e = g.e, N = g.niveau, h = this.h; e.tic -= dt;
    if (E.type === 'nez') { if (e.tic <= 0) { e.tic = 0.15 + (1 - N) * 0.35; const vise = 0.74 + (h() - 0.5) * (1 - N) * 0.55; e.b = e.g < vise ? 0.75 + h() * 0.25 : 0; } return; }
    if (E.type === 'pile') { if (e.tic <= 0) { e.tic = 0.14 + (1 - N) * 0.22; const [a, v] = e.vu || [0, 0]; e.vu = [e.a, e.va]; e.p = borne(-(a * 2 + v) + (h() - 0.5) * (1 - N) * 3, -1, 1); } return; }
    if (E.type === 'sapin') { const a = this.ordre(); if (!a) return; if (a.t < 0.45 + (1 - N) * 0.5) { e.p = 0; return; } if (a.o === 'gauche' || a.o === 'droite') { e.p = a.o === 'gauche' ? -0.9 : 0.9; return; } e.p = 0; if (a.o === 'stop') { if (e.tic <= 0) { e.tic = 0.5; if (h() < (1 - N) * 0.12) this.geste(g, { k: 1, q: 't' }); } return; } if (e.tic <= 0) { e.tic = 0.13 + (1 - N) * 0.09; this.geste(g, { k: 1, q: a.o === 'secoue' ? 's' : 't' }); } return; }
    if (e.tic > 0) return;
    if (E.type === 'givre') { e.tic = 0.11 + (1 - N) * 0.09 + h() * 0.03; this.geste(g, { k: 1, q: 's' }); }
    if (E.type === 'cheminee') { e.tic = 0.16 + (1 - N) * 0.16 + h() * 0.05; const c = E.cotes[e.i]; this.geste(g, { c: h() < 0.03 + (1 - N) * 0.1 ? 1 - c : c }); }
    if (E.type === 'chat') { e.tic = 0.13 + (1 - N) * 0.08; const [r, o, f] = this.oeil(), craint = E.t > r + 0.12 + (1 - N) * (e.puni === o ? 0 : 2 * (e.peur ??= h())) && E.t < f + (1 - N) * 0.5; if (E.t > f) e.peur = null; if (craint || (e.soif = Math.max(0, e.soif - e.tic)) > 0) return; this.geste(g, { k: 1, q: 't' }); }
  }
}
// La note d'une tournée : les livraisons. À égalité, rien ne départage : on partage.
export const note = (g) => Math.round(g.score * 10) / 10;
