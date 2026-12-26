// Un quartier du « Roi Carnaval », sans réseau : la conduite, la farandole, les coups, le Roi et ses attaques, les Arlequins et les joueurs IA.
// La route et la conduite sont dans public/carnaval-route.js, partagées avec les écrans. Tout se compte en secondes et en mètres.
import '../public/carnaval-route.js';
const R = globalThis.CarnavalRoute, borne = R.borne, signe = (x) => (x < 0 ? -1 : 1);

// L'élan : de 0 à 100. C'est la seule réserve, elle sert à tout.
export const ELAN = {
  seul: 5,            // par seconde, tout seul au vent : 20 s pour être plein
  roue: 12, rang: 2,  // dans la roue d'un copain, et 2 de plus par rang jusqu'au quatrième : 6 à 8 s
  tete: 3,            // le premier gagne 3 de plus par suiveur, trois au plus : il finit au niveau de ses suiveurs
  mini: 25,           // de quoi foncer
  lampion: 3, secours: 20, arlequin: 15,
};
// Un coup : 100 d'élan font 10 dégâts, 50 en font 3,4 et 25 en font 1,3. Attendre rapporte plus par point d'élan, mais un choc en fait perdre 40 %, et le Roi ne reste pas ouvert.
// Mesuré : frapper dès 25, dès 50 ou dès 75 se vaut à peu près ; attendre toujours le plein rapporte moins. Le bon moment, c'est quand il s'ouvre et que les autres sont prêts.
export const force = (e) => (e / 100) * (0.35 + 0.65 * (e / 100)) * 10;
export const COUP = { vite: 44, aimant: 1.3, armure: 0.2, recul: 27, abri: 1, ensemble: 1.6, bonus: 0.2, max: 2, casse: 0.85 };
export const CHOC = { duree: 1.05, recul: 13, perte: 0.4, abri: 1.5, seme: 2, domino: 0.32, axe: 1.25 };
// La poursuite. Chaque caisse a une allure, de 0 (manche lâché) à 1 (à fond), un peu plus dans une file, bien plus en turbo. Le Roi court à `roi` m/s : si la moyenne de la table roule moins vite que lui, il s'éloigne.
// À fond et seul, on lui reprend 3 m/s ; en file, 4,5 ; un turbo vaut 5 à 6 m de plus pour celui qui le lance. Frotter dans un virage fait repasser sous l'allure du Roi.
export const FUITE = { vite: 6.4, roi: { doux: 3.1, normal: 3.4, feroce: 3.6 }, file: 1.22, prix: 25, turbo: 0.95, duree: 1, debut: 38, avance: 60, max: 85, monte: 1.7, baisse: 2.4 };
// La route de la poursuite : une ligne droite avec un barrage, un virage, et on recommence. Jamais les deux à la fois. `annonce` : ce que l'écran a pour prévenir.
export const TOURNANT = { droit: 2.9, dure: 3.3, rampe: 0.55, annonce: 1.6, lampions: 8 };
export const LIEN = { vise: 0.85, fige: 0.6, rayon: 1.7, noeuds: 14, max: 6, tapes: 8 };
export const PIED = { avertit: 1.35, large: 1.75, plante: 3.6 };
export const OBUS = { avertit: 1.35, rayon: 1.75 };
export const FEU = { avertit: 1.4, vite: 11, trou: 2.2 };
export const CAGE = { fenetre: 2.6, ouverte: 6, fois: 1.5 };
export const ARLEQUIN = { vite: 4.6, portee: 2, arme: 0.8, vie: 15, bouscule: 5.5 };
export const TONNEAU = { avertit: 0.55, vite: 12, large: 1.05 };
// Un joueur qui ne touche plus à rien (il est parti remplir un verre) : après `DORT` secondes, il ne freine plus la table et le Roi se règle sur ceux qui roulent. Sa caisse, elle, n'avance pas toute seule.
export const DORT = 4;
// Les forces du Roi : ce que chaque joueur doit lui enlever dans un quartier. Réglé par outils/carnaval-mesures.js avec des mains maladroites, pas avec des joueurs IA parfaits.
export const FORCES = { joueurs: [1, 2, 3, 4, 5, 6, 7, 8], quartiers: [[14, 40, 55, 66, 74, 85, 91, 98], [13, 46, 60, 72, 81, 89, 94, 101], [17, 34, 78, 110, 122, 139, 146, 156]], niveau: { doux: 0.85, normal: 1, feroce: 1.08 } };
export const GARDE = 1 / 3; // après un échec, on recommence le quartier, et le Roi garde un tiers de ses blessures
const CADENCE = { doux: 1.25, normal: 1, feroce: 0.88 };

let NUM = 0; const num = () => (NUM = (NUM + 1) % 100000);
export class Monde {
  // blessures : la part de ses forces que le Roi a déjà perdue dans ce quartier, si l'on y revient après un échec.
  constructor({ quartier = 0, joueurs, niveau = 'normal', echelle = 1, hasard = Math.random, blessures = null }) {
    const Q = R.QUARTIERS[quartier], n = joueurs.length; this.h = hasard; this.quartier = quartier; this.Q = Q; this.n = n; this.niveau = niveau; this.t = 0; this.duree = Math.round(Q.duree * echelle); this.fini = null; this.ev = [];
    this.cadence = CADENCE[niveau]; this.total = FORCES.quartiers[quartier][n - 1] * n * (FORCES.niveau[niveau] - (niveau === 'feroce' ? 0.006 * Math.max(0, n - 2) : 0)) * echelle; // à huit, le hasard se compense : la même marge y pèse plus lourd
    this.points = Q.points.map((p, i) => { const max = this.total * p.part; return { x: p.x, w: p.w, max, pv: max * (blessures ? borne(blessures[i], 0, 1) : 1), ouvert: 0 }; });
    if (blessures) for (const p of this.points) if (p.pv <= 0) p.pv = 0;
    this.mode = 'course'; this.avance = FUITE.debut; this.modeT = 0; this.fuites = 0; this.roiX = 0; this.cage = []; this.coeur = 0; this.coups = []; this.prochaine = 2; this.derniere = ''; this.courbe = 0; this.tournant = null; this.vitesse = 13;
    this.obus = []; this.roulants = []; this.liens = []; this.pieds = []; this.feux = []; this.arlequins = []; this.lampions = []; this.pose = 0;
    this.ouvrirPoints();
    const ordre = joueurs.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(hasard() * (i + 1)); [ordre[i], ordre[k]] = [ordre[k], ordre[i]]; }
    this.g = joueurs.map((j, i) => ({
      id: j.id, ia: j.ia || (() => true), v: j.niveau ?? 0.5, gauche: !!j.gauche, x: n > 1 ? (ordre[i] / (n - 1) - 0.5) * Math.min(11, n * 2.4) : 0, z: 19 + (ordre[i] % 2) * 4, vx: 0, vz: 0, dx: 0, dy: 0, elan: 20,
      chef: null, suiveur: null, rang: 0, file: 1, fonce: 0, puissance: 0, casse: 0, choc: 0, abri: 1.5, allure: 0, frotte: 0, seme: 0, lie: 0, lieT: 0, tapes: 0, recule: 0, domino: 0, dominoDe: null, turbo: 0, dort: 0,
      degats: 0, coups: 0, secours: 0, relais: 0, chocs: 0, baffes: 0, ensemble: 0, iaT: hasard() * 0.3, but: 0, butZ: 18, seuil: 55 + hasard() * 45, vus: new Map(), bouge: 0,
    }));
  }
  de(id) { return this.g.find((g) => g.id === id); }
  get pv() { return this.points.reduce((s, p) => s + p.pv, 0); }
  get reste() { return this.pv / this.total; }
  libre(g) { return !(g.choc > 0) && !(g.lie > 0) && !(g.seme > 0) && !(g.fonce > 0) && !(g.recule > 0); }
  touchable(g) { return !(g.abri > 0) && !(g.seme > 0) && !(g.fonce > 0) && !(g.choc > 0); }

  // ---------- les commandes ----------
  // Combien roulent vraiment, et combien de fois un coup compte quand il en manque : le Roi vaut alors ce qu'il vaudrait pour eux seuls.
  actifs() { return this.g.reduce((s, g) => s + (g.dort < DORT), 0); }
  renfort() { const a = Math.max(1, this.actifs()), F = FORCES.quartiers[this.quartier]; return a === this.n ? 1 : F[this.n - 1] * this.n / (F[a - 1] * a); }
  ensemble() { return R.ensemble(Math.max(1, this.actifs())); }
  diriger(g, x, y) { if (Number.isFinite(x)) g.dx = borne(x, -1, 1); if (Number.isFinite(y)) g.dy = borne(y, -1, 1); }
  foncer(g) {
    if (!this.libre(g) || g.elan < ELAN.mini) { if (this.libre(g)) this.ev.push(['court', g.id]); return; }
    if (this.mode === 'course') { if (g.turbo > 0) return; g.elan -= FUITE.prix; g.turbo = FUITE.duree; g.abri = Math.max(g.abri, FUITE.duree); this.ev.push(['turbo', g.id]); return; }
    if (g.z > R.CONDUITE.portee) { this.ev.push(['loin', g.id]); return; } // il faut pousser pour rester à portée
    g.puissance = g.elan; g.elan = 0; g.fonce = 1; g.casse = 0; g.chef = null; this.ev.push(['fonce', g.id, Math.round(g.puissance)]);
  }
  taper(g, k) { if (!(g.lie > 0)) return; k = Math.min(borne(Math.floor(k) || 0, 0, 6), Math.floor(g.tapes)); if (k <= 0) return; g.tapes -= k; g.lie -= k; this.ev.push(['tire', g.id]); if (g.lie <= 0) this.delier(g, null); }
  delier(g, par) { g.lie = 0; g.abri = Math.max(g.abri, 1); if (par) { par.secours++; par.elan = Math.min(100, par.elan + ELAN.secours); } this.ev.push(['libre', g.id, par ? par.id : 0]); }

  // ---------- un pas ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; this.modeT += dt; if (this.t >= this.duree) { this.fini = 'perdu'; this.ev.push(['repos']); return; }
    for (const g of this.g) if (g.ia()) this.penser(g, dt);
    this.farandole(); for (const g of this.g) this.bouger(g, dt); this.serrer(dt); this.secourir(); this.leRoi(dt); this.dangers(dt);
  }
  // Qui roule dans la roue de qui. Du premier au dernier : chacun prend la place libre la plus proche devant lui.
  farandole() {
    for (const g of this.g) g.suiveur = null; const l = this.g.filter((g) => !(g.seme > 0) && !(g.fonce > 0) && !(g.recule > 0)).sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1)), avant = new Map(this.g.map((g) => [g, g.chef])); for (const g of this.g) { g.chef = null; g.rang = 0; g.file = 1; }
    l.forEach((g, i) => { if (g.choc > 0 || g.lie > 0) return; let m = null, d0 = R.ROUE.loin; for (let k = 0; k < i; k++) { const c = l[k], d = g.z - c.z; if (c.suiveur || c.lie > 0 || d < R.ROUE.pres || d > d0 || Math.abs(g.x - c.x) > (avant.get(g) === c ? R.ROUE.tient : R.ROUE.axe)) continue; d0 = d; m = c; } if (m) { g.chef = m; m.suiveur = g; g.rang = m.rang + 1; if (this.t - (g.vuChefA ?? -9) > 2) this.ev.push(['roue', g.id, m.id]); g.vuChefA = this.t; // annoncé une fois, pas à chaque écart
      } });
    for (const g of l) if (!g.chef && g.suiveur) { let n = 1, x = g; while (x.suiveur) { x = x.suiveur; n++; } g.file = n; x = g; while (x.suiveur) { x = x.suiveur; x.file = n; } }
  }
  bouger(g, dt) {
    if (g.dx || g.dy || g.fonce > 0) g.dort = 0; else if (!(g.choc > 0 || g.lie > 0 || g.seme > 0)) { const avant = g.dort; g.dort += dt; if (avant < DORT && g.dort >= DORT && this.actifs()) this.ev.push(['dort', g.id]); }
    for (const k of ['abri', 'turbo']) if (g[k] > 0) g[k] = Math.max(0, g[k] - dt); g.tapes = Math.min(4, g.tapes + LIEN.tapes * dt);
    if (g.seme > 0) { g.seme -= dt; if (g.seme <= 0) { g.seme = 0; g.z = R.ARRIERE - 1; g.x = borne(g.x, -5, 5); g.vx = g.vz = 0; g.abri = CHOC.abri; this.ev.push(['revient', g.id]); } return; }
    if (g.fonce > 0) { // droit devant, avec un coup de pouce vers le point ouvert le plus proche
      const p = this.cible(g.x, COUP.aimant); if (p) g.x += borne(p.x - g.x, -14 * dt, 14 * dt); g.z -= COUP.vite * dt; if (g.z <= 1.2) this.frapper(g); return;
    }
    if (g.recule > 0) { g.recule -= dt; g.z = Math.min(R.ARRIERE - 4, g.z + COUP.recul * dt * borne(g.recule / 0.4, 0.35, 1)); g.x += g.dx * 5 * dt; g.x = borne(g.x, -R.LARGE + R.BORD, R.LARGE - R.BORD); if (g.recule <= 0) { g.recule = 0; g.vx = g.vz = 0; } return; }
    if (g.choc > 0) { g.choc = Math.max(0, g.choc - dt); g.z += CHOC.recul * dt * (g.choc / CHOC.duree); g.vx *= Math.exp(-dt * 4); g.x = borne(g.x + g.vx * dt, -R.LARGE + R.BORD, R.LARGE - R.BORD); if (g.z > R.SEME) { g.seme = CHOC.seme; g.choc = 0; g.z = R.SEME + 3; this.ev.push(['seme', g.id]); } return; }
    if (g.lie > 0) { g.lieT += dt; g.z = Math.min(R.ARRIERE, g.z + 0.8 * dt); if (g.lieT > LIEN.max) this.delier(g, null); return; }
    const course = this.mode === 'course', c = course ? this.courbe : 0, gaz = g.dy > 0.2 ? g.dy : 0; R.conduire(g, g.dx, g.dy, dt, g.chef, c);
    if (course) { const f = R.frotte(g.x, c); if (f && !g.frotte) this.ev.push(['frotte', g.id]); g.frotte = f ? 1 : 0; const but = g.turbo > 0 ? 1 + FUITE.turbo : gaz * (g.chef || g.suiveur ? FUITE.file : 1) * (f ? R.VIRAGE.frotte : 1), v = (but > g.allure ? g.turbo > 0 ? 7 : FUITE.monte : FUITE.baisse) * dt; g.allure += borne(but - g.allure, -v, v); } else g.frotte = 0;
    const suivi = g.suiveur ? Math.min(3, g.file - 1) : 0;
    g.elan = Math.min(100, g.elan + dt * (g.chef ? ELAN.roue + ELAN.rang * Math.min(3, g.rang - 1) : (gaz ? ELAN.seul : 0) + ELAN.tete * suivi)); // manche lâché, l'élan ne monte pas
    if (!g.chef && g.suiveur) g.relais += dt;
    if (g.domino > 0) { g.domino -= dt; if (g.domino <= 0) { const c = this.de(g.dominoDe); if (c && Math.abs(c.x - g.x) < CHOC.axe && g.z - c.z > -2 && g.z - c.z < 6 && this.touchable(g)) this.toucher(g, 'domino', c); } }
  }
  // Deux caisses ne tiennent pas au même endroit : elles s'écartent en douceur, sans jamais se faire de mal.
  serrer(dt) {
    const l = this.g.filter((g) => !(g.seme > 0) && !(g.fonce > 0)); for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) { const a = l[i], b = l[k], dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) >= R.CONDUITE.ecart || Math.abs(dz) >= R.CONDUITE.long) continue; const f = (R.CONDUITE.ecart - Math.abs(dx)) * Math.min(1, dt * 9) / 2, s = dx || (a.id < b.id ? 1 : -1), m = R.LARGE - R.BORD; if (Math.abs(dz) > 1.4 || Math.abs(dx) < 0.8) { // presque dans l'axe : l'un des deux passe derrière, et prend la roue
        const signe = (x) => (x ? (x < 0 ? -1 : 1) : a.id < b.id ? 1 : -1); const q = (R.CONDUITE.long - Math.abs(dz)) * Math.min(1, dt * 7) / 2; a.z -= signe(dz) * q; b.z += signe(dz) * q; } else { a.x = borne(a.x - signe(s) * f, -m, m); b.x = borne(b.x + signe(s) * f, -m, m); } }
  }
  secourir() { for (const g of this.g) if (g.lie > 0 && g.lieT > 0.35) for (const a of this.g) if (a !== g && !(a.lie > 0) && !(a.seme > 0) && !(a.choc > 0) && Math.abs(a.x - g.x) < 2.1 && Math.abs(a.z - g.z) < 2.9) { this.delier(g, a); break; } }

  // ---------- prendre un coup ----------
  toucher(g, q, par = null, dur = 1) {
    if (!this.touchable(g)) return false; if (g.lie > 0) { g.lie = 0; } g.choc = CHOC.duree * dur; g.elan *= 1 - CHOC.perte * dur; g.vx = (this.h() - 0.5) * 7; g.abri = 0; g.chocs++; g.domino = 0; g.abri = g.choc + CHOC.abri; this.ev.push(['choc', g.id, q, par ? par.id : 0]);
    // Le carambolage : celui qui suit a un tiers de seconde pour s'écarter. C'est le prix de la farandole.
    const s = g.suiveur; if (s && !(s.domino > 0)) { s.domino = CHOC.domino; s.dominoDe = g.id; } return true;
  }

  // ---------- frapper le Roi ----------
  cible(x, plus = 0) { let m = null, d0 = 99; for (const p of this.points) if (p.ouvert > 0 && p.pv > 0) { const d = Math.abs(p.x - x); if (d < p.w + plus && d < d0) { d0 = d; m = p; } } return m; }
  frapper(g) {
    g.fonce = 0; g.recule = 0.62; g.abri = COUP.abri; g.z = 1.2; g.coups++; if (this.mode !== 'bagarre' || this.fini) return; const p = this.cible(g.x, 0.35), f = force(g.puissance) * COUP.casse ** g.casse; // chaque obstacle enfoncé en route coûte 15 % du coup
    this.coups = this.coups.filter((c) => this.t - c.t < COUP.ensemble && c.id !== g.id); this.coups.push({ id: g.id, t: this.t }); const k = this.coups.length, fois = Math.min(COUP.max, 1 + COUP.bonus * (k - 1)); if (k > 1) for (const c of this.coups) { const x = this.de(c.id); if (x) x.ensemble++; }
    if (this.quartier === 2 && !(this.coeur > 0)) { // la cage : il faut frapper à plusieurs, peu importe la force
      this.cage = this.cage.filter((c) => this.t - c.t < CAGE.fenetre && c.id !== g.id); this.cage.push({ id: g.id, t: this.t }); const il = this.ensemble(); this.ev.push(['cage', g.id, this.cage.length, il]);
      if (this.cage.length >= il) { this.coeur = CAGE.ouverte; this.cage = []; this.ouvrirPoints(); this.ev.push(['coeur']); for (const x of this.g) x.elan = Math.min(100, x.elan + 35); } else this.blesser(g, this.points[0], f * COUP.armure * fois, k); return;
    }
    if (!p) { const q = this.points.filter((x) => x.pv > 0).sort((a, b) => Math.abs(a.x - g.x) - Math.abs(b.x - g.x))[0]; this.ev.push(['cuirasse', g.id]); if (q && q.pv > f * COUP.armure) this.blesser(g, q, f * COUP.armure, 1); return; }
    this.blesser(g, p, f * fois * (this.quartier === 2 ? CAGE.fois : 1), k);
  }
  blesser(g, p, d, k) {
    d = Math.min(d * this.renfort(), p.pv); p.pv = Math.max(0, p.pv - d); if (p.pv < 0.05) p.pv = 0; g.degats += d; const i = this.points.indexOf(p); this.ev.push(['coup', g.id, i, Math.round(d * 10) / 10, k]);
    if (this.pv <= 0) { this.fini = 'gagne'; this.ev.push(['vaincu', g.id]); return; }
    if (!p.pv) { this.ev.push(['brise', i, g.id]); p.ouvert = 0; this.ouvrirPoints(); }
    // Il s'enfuit quand il perd un morceau : au premier canon, puis au second ; à la deuxième échasse ; à la moitié de son cœur.
    const morts = this.points.filter((x) => !x.pv).length, fuir = [morts > this.fuites, morts >= 2 && !this.fuites, this.reste < 0.5 && !this.fuites][this.quartier]; if (fuir) this.fuir();
  }
  ouvrirPoints() { const P = this.points; if (this.quartier === 0) { P[0].ouvert = +(P[0].pv > 0); P[1].ouvert = +(P[1].pv > 0); P[2].ouvert = +(P[0].pv <= 0 && P[1].pv <= 0); } if (this.quartier === 2) P[0].ouvert = this.coeur; }
  fuir() { this.fuites++; this.mode = 'course'; this.modeT = 0; this.avance = FUITE.avance; this.obus = []; this.feux = []; this.liens = []; this.pieds = []; this.arlequins = []; this.roulants = []; this.coeur = 0; this.cage = []; this.tournant = null; for (const g of this.g) g.allure = Math.min(g.allure, 0.3); if (this.quartier === 1) for (const p of this.points) p.ouvert = 0; this.ouvrirPoints(); for (const g of this.g) { if (g.fonce > 0) { g.fonce = 0; g.recule = 0.5; g.abri = 1; g.elan = g.puissance; } if (g.lie > 0) this.delier(g, null); } this.ev.push(['fuite', this.fuites]); }

  // ---------- le Roi ----------
  leRoi(dt) {
    if (this.fini) return;
    if (this.mode === 'course') {
      let s = 0; for (const g of this.g) { if (g.choc > 0 || g.seme > 0 || g.lie > 0) g.allure = Math.max(0, g.allure - 4 * dt); if (g.dort < DORT) s += g.allure; } s /= Math.max(1, this.actifs()); this.vitesse += (11 + 11 * Math.min(1.4, s) - this.vitesse) * Math.min(1, dt * 2.5);
      this.avance = borne(this.avance + (FUITE.roi[this.niveau] - FUITE.vite * s) * dt, 0, FUITE.max); this.tourner(dt);
      if (this.avance <= 0 && this.modeT > 1.5) { this.mode = 'bagarre'; this.modeT = 0; this.courbe = 0; this.tournant = null; this.roulants = []; this.prochaine = this.t + 1.6; for (const g of this.g) { g.allure = 0; g.frotte = 0; } this.ev.push(['rattrape']); } return;
    }
    this.vitesse += (13 - this.vitesse) * Math.min(1, dt * 2);
    if (this.quartier === 2) { if (this.coeur > 0) { this.coeur = Math.max(0, this.coeur - dt); if (!this.coeur) this.ev.push(['referme']); this.ouvrirPoints(); } this.points[0].x = this.roiX = Math.sin(this.t * 0.55) * 4; } else this.roiX = 0;
    for (const p of this.points) if (this.quartier === 1 && p.ouvert > 0) { p.ouvert = Math.max(0, p.ouvert - dt); }
    // Une seule chose à la fois : tant que la dernière attaque court encore, ou qu'une échasse est plantée, il n'en lance pas d'autre.
    if (this.occupe()) this.prochaine = Math.max(this.prochaine, this.t + 0.8 * this.cadence); else if (this.t >= this.prochaine) this.attaquer();
  }
  occupe() { return this.obus.length > 0 || this.roulants.some((o) => o.z < 30) || this.liens.length > 0 || this.pieds.length > 0 || this.feux.some((f) => f.z < 28) || (this.quartier === 1 && this.points.some((p) => p.ouvert > 0)); }
  // La route de la poursuite, un virage après l'autre. s : 1 à droite, -1 à gauche.
  tourner(dt) {
    let v = this.tournant; if (!v) { v = this.tournant = { s: this.h() < 0.5 ? -1 : 1, t: -TOURNANT.droit * 0.8, mur: true, lampions: false }; this.sens = v.s; }
    v.t += dt; const D = TOURNANT.dure, r = TOURNANT.rampe; this.courbe = v.t <= 0 || v.t >= D ? 0 : v.s * Math.min(1, v.t / r, (D - v.t) / r);
    if (!v.lampions && v.t > -1.5) { v.lampions = true; this.guirlande(v.s); } // ils dessinent la bonne ligne, à la corde
    if (!v.mur && this.avance > 7) { v.mur = true; this.barrage(); } // lancé à la sortie d'un virage, il arrive au milieu de la ligne droite
    if (v.t >= D) this.tournant = { s: this.h() < 0.7 ? -v.s : v.s, t: -TOURNANT.droit, mur: false, lampions: false };
  }
  attaquer() {
    const q = this.quartier, n = this.n, h = this.h, use = 1 - this.reste, P = this.points; let l;
    // Chaque quartier n'a que deux ou trois dangers, toujours les mêmes : on les apprend, puis on joue.
    if (q === 0) { const c = [0, 1].filter((i) => P[i].pv > 0); l = [['tonneaux', 1], [c.length ? 'canons' : 'tambour', 1.4]]; }
    if (q === 1) l = [['pied', 5], ['troupe', this.arlequins.length ? 0 : 1], ['serpentin', 1.1]];
    if (q === 2) l = [['feu', 1.3], ['fusees', 1]];
    l = l.filter((x) => x[1] > 0 && (x[0] !== this.derniere || h() < 0.25)); if (!l.length) l = [['pied', 1]].filter(() => q === 1).concat(q === 1 ? [] : [[q ? 'feu' : 'tonneaux', 1]]); let s = l.reduce((a, x) => a + x[1], 0) * h(), c = l[0]; for (const x of l) { s -= x[1]; if (s <= 0) { c = x; break; } } this.derniere = c[0];
    const attente = { tonneaux: 2.2, canons: 2, tambour: 2, serpentin: 1.6, pied: 1.6, troupe: 2.6, feu: 2.4, fusees: 2.2 }[c[0]]; this.prochaine = this.t + attente * this.cadence * (1 - 0.18 * use); this[c[0]](); this.ev.push(['attaque', c[0]]);
  }
  vivants() { return this.g.filter((g) => !(g.seme > 0)); }
  auHasard(l) { return l[Math.floor(this.h() * l.length)]; }
  bombe(x, z, retard = 0, de = 0) { this.obus.push({ i: num(), x: borne(x, -6.3, 6.3), z: borne(z, 6, 28), t: OBUS.avertit + retard, de }); }
  obusVers(n, de) { const v = this.vivants(); for (let i = 0; i < n; i++) { const g = v.length && this.h() < 0.6 ? this.auHasard(v) : null; this.bombe(g ? g.x + (this.h() - 0.5) * 2 : (this.h() - 0.5) * 12, g ? g.z + (this.h() - 0.5) * 3 : 8 + this.h() * 18, i * 0.16, de()); } }
  // Un canon éteint ne tire plus : en crever un allège tout de suite la suite.
  canons() { const c = [0, 1].filter((i) => this.points[i].pv > 0); this.obusVers(Math.min(4, c.length + Math.ceil(this.n / 4)), () => this.auHasard(c)); }
  tambour() { const x0 = (this.h() - 0.5) * 9; for (let i = 0; i < 2; i++) for (const s of [-1, 1]) this.bombe(x0 + s * (1.2 + i * 2.6), 9 + i * 8, i * 0.4, 2); }
  fusees() { const d = this.h() < 0.5 ? -1 : 1, z = 9 + this.h() * 12, k = 4 + (this.n > 4 ? 1 : 0); for (let i = 0; i < k; i++) this.bombe(d * (-6 + i * 3), z + Math.sin(i * 1.1) * 3, i * 0.24, 2); }
  tonneaux() { // une rangée, avec un passage franc de 3,6 m au moins
    const t = (this.h() - 0.5) * 9, rangs = this.quartier === 0 && this.reste < 0.5 ? 2 : 1; for (let r = 0; r < rangs; r++) { const g = r ? borne(t + (this.h() < 0.5 ? -4 : 4), -4.6, 4.6) : t; for (let x = -6.2; x < 6.4; x += 2.45) if (Math.abs(x - g) > 1.8 + TONNEAU.large) this.roulants.push({ i: num(), q: 0, x: x + (this.h() - 0.5) * 0.3, z: 0.5, v: TONNEAU.vite, w: TONNEAU.large, t: TONNEAU.avertit + r * 0.95 }); }
  }
  serpentin() { const v = this.vivants().filter((g) => !(g.lie > 0) && !this.liens.some((l) => l.g === g)); if (!v.length) return; for (let i = 0, k = 1; i < k; i++) { const g = v.splice(Math.floor(this.h() * v.length), 1)[0]; this.liens.push({ i: num(), g, x: g.x, z: g.z, t: LIEN.vise + LIEN.fige }); this.ev.push(['vise', g.id]); } }
  pied() { const l = this.points.map((p, i) => i).filter((i) => this.points[i].pv > 0); if (!l.length) return; let i = this.auHasard(l); if (l.length > 1 && i === this.dernierPied) i = this.auHasard(l.filter((x) => x !== i)); this.dernierPied = i; this.pieds.push({ i, t: PIED.avertit }); this.ev.push(['leve', i]); }
  feu() { let g = (this.h() - 0.5) * 10; const v = this.vivants(); if (v.length && this.h() < 0.5) g = borne(this.auHasard(v).x + (this.h() < 0.5 ? -4.5 : 4.5), -5, 5); this.feux.push({ i: num(), x: g, z: 0, t: FEU.avertit, vus: new Set() }); if (this.reste < 0.4) this.feux.push({ i: num(), x: borne(g + (g > 0 ? -5 : 5), -5, 5), z: 0, t: FEU.avertit + 1.15, vus: new Set() }); }
  troupe() { for (let i = 0, k = this.n > 4 ? 2 : 1; i < k; i++) this.arlequins.push({ i: num(), x: (this.h() - 0.5) * 11, z: 9 + this.h() * 9, but: null, arme: 0, vie: ARLEQUIN.vie, saute: 0.8, dir: 1, repos: 0 }); }
  // ---------- la poursuite : un barrage par ligne droite, et des lampions à la corde de chaque virage ----------
  barrage() { const g = this.trou = borne((this.trou || 0) + (this.h() < 0.5 ? -1 : 1) * (3 + this.h() * 3), -4.6, 4.6), large = 2.3; for (let x = -6; x < 6.4; x += 3) if (Math.abs(x - g) > large + 1.35) this.roulants.push({ i: num(), q: 1, x, z: -30, w: 1.35, t: 0 }); }
  guirlande(s) { const k = TOURNANT.lampions; for (let i = 0; i < k; i++) { const u = i / (k - 1); this.lampions.push({ i: num(), x: s * R.VIRAGE.corde * Math.sin((0.18 + 0.64 * u) * Math.PI), z: -26 - i * 7, vus: new Set() }); } }

  // ---------- ce qui tombe, roule et brûle ----------
  dangers(dt) {
    if (this.fini) return;
    for (const b of this.obus) if ((b.t -= dt) <= 0) { this.ev.push(['boum', Math.round(b.x * 10) / 10, Math.round(b.z * 10) / 10]); for (const g of this.g) if (Math.hypot(g.x - b.x, (g.z - b.z) * 0.85) < OBUS.rayon + 0.35) this.toucher(g, 'obus'); for (const a of this.arlequins) if (Math.hypot(a.x - b.x, a.z - b.z) < OBUS.rayon) a.vie = -1; } this.obus = this.obus.filter((b) => b.t > 0);
    for (const o of this.roulants) {
      if (o.t > 0) { o.t -= dt; continue; } const z0 = o.z, v = o.q ? this.vitesse : o.v; o.z += v * dt;
      for (const g of this.g) { if (g.seme > 0 || Math.abs(g.x - o.x) > o.w + 0.7) continue; if (g.fonce > 0) { if (g.z <= o.z + 1 && g.z + COUP.vite * dt >= z0 - 1) { o.fait = 1; g.casse++; this.ev.push(['fracasse', g.id, Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, o.q]); break; } continue; } if (g.z < z0 - 1.1 || g.z > o.z + 1.1) continue; if (g.turbo > 0) { o.fait = 1; this.ev.push(['fracasse', g.id, Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, o.q]); break; } if (this.toucher(g, o.q ? 'etal' : 'tonneau')) { o.fait = 1; break; } }
    } this.roulants = this.roulants.filter((o) => !o.fait && o.z < 40);
    // Un lampion reste pour tout le monde : à huit comme à deux, la bonne ligne rapporte la même chose à chacun.
    for (const l of this.lampions) { const z0 = l.z; l.z += this.vitesse * dt; for (const g of this.g) if (!l.vus.has(g.id) && !(g.seme > 0) && !(g.choc > 0) && !(g.lie > 0) && g.z > z0 - 1.2 && g.z < l.z + 1.2 && Math.abs(g.x - l.x) < 1.7) { l.vus.add(g.id); g.elan = Math.min(100, g.elan + ELAN.lampion); this.ev.push(['lampion', g.id, l.i]); } } this.lampions = this.lampions.filter((l) => l.z < 38);
    for (const l of this.liens) { l.t -= dt; if (l.t > LIEN.fige) { l.x += (l.g.x - l.x) * Math.min(1, dt * 9); l.z += (l.g.z - l.z) * Math.min(1, dt * 9); } if (l.t <= 0) { let pris = null; for (const g of this.g) if (!pris && this.touchable(g) && !(g.lie > 0) && Math.hypot(g.x - l.x, (g.z - l.z) * 0.8) < LIEN.rayon) pris = g; if (pris) { pris.lie = LIEN.noeuds; pris.lieT = 0; pris.vx = pris.vz = 0; this.ev.push(['lie', pris.id]); } else this.ev.push(['manque', Math.round(l.x * 10) / 10, Math.round(l.z * 10) / 10]); } } this.liens = this.liens.filter((l) => l.t > 0 && !(l.g.seme > 0));
    for (const p of this.pieds) if ((p.t -= dt) <= 0) { const P = this.points[p.i]; for (const g of this.g) if (Math.abs(g.x - P.x) < PIED.large + 0.3) this.toucher(g, 'pied'); for (const a of this.arlequins) if (Math.abs(a.x - P.x) < PIED.large) a.vie = -1; if (P.pv > 0) P.ouvert = PIED.plante; this.ev.push(['ecrase', p.i]); } this.pieds = this.pieds.filter((p) => p.t > 0);
    for (const f of this.feux) { if (f.t > 0) { f.t -= dt; continue; } const z0 = f.z; f.z += FEU.vite * dt; for (const g of this.g) if (!f.vus.has(g.id) && !(g.seme > 0) && g.z >= z0 - 0.6 && g.z <= f.z + 0.6) { f.vus.add(g.id); if (Math.abs(g.x - f.x) > FEU.trou + 0.1) this.toucher(g, 'feu'); } } this.feux = this.feux.filter((f) => f.z < 36);
    this.lesArlequins(dt);
  }
  // Un Arlequin court sur quelqu'un, lève sa batte, puis frappe. On le bouscule de côté, on lui fonce dedans, ou on s'écarte.
  lesArlequins(dt) {
    for (const a of this.arlequins) {
      if (a.saute > 0) { a.saute -= dt; continue; } a.vie -= dt; if (a.vie <= 0) continue; a.repos = Math.max(0, a.repos - dt); let c = a.but && this.de(a.but); if (!c || c.seme > 0 || c.abri > 1 || c.fonce > 0) { c = null; let d0 = 99; for (const g of this.g) if (!(g.seme > 0) && !(g.fonce > 0) && !(g.abri > 0.5)) { const d = Math.hypot(g.x - a.x, g.z - a.z); if (d < d0) { d0 = d; c = g; } } a.but = c && c.id; }
      for (const g of this.g) if (!(g.seme > 0) && Math.abs(g.x - a.x) < 1.6 && Math.abs(g.z - a.z) < 1.9) { const v = g.vx * signe(a.x - g.x); if (g.fonce > 0 || g.turbo > 0 || (v > ARLEQUIN.bouscule && !(g.choc > 0) && !(g.lie > 0) && !(g.recule > 0))) { a.vie = 0; if (g.fonce > 0) g.casse++; g.baffes++; g.elan = Math.min(100, g.elan + ELAN.arlequin); this.ev.push(['baffe', g.id, Math.round(a.x * 10) / 10, Math.round(a.z * 10) / 10, signe(a.x - g.x)]); break; } }
      if (a.vie <= 0) continue; if (a.arme > 0) { a.arme -= dt; if (a.arme <= 0) { a.arme = 0; a.repos = 1.7; this.ev.push(['batte', a.i]); for (const g of this.g) if (Math.hypot(g.x - a.x, (g.z - a.z) * 0.9) < ARLEQUIN.portee + 0.35) this.toucher(g, 'arlequin', null, 0.7); } continue; }
      if (!c) continue; const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz); if (d < ARLEQUIN.portee && !a.repos && this.touchable(c)) { a.arme = ARLEQUIN.arme; this.ev.push(['arme', a.i]); } else if (d > 1.3) { const v = ARLEQUIN.vite * (a.repos ? 0.35 : 1) * dt; a.x = borne(a.x + dx / d * v, -6.7, 6.7); a.z = borne(a.z + dz / d * v, 5, 29); if (Math.abs(dx) > 0.3) a.dir = signe(dx); }
    } this.arlequins = this.arlequins.filter((a) => a.vie > 0);
  }

  // ---------- les joueurs IA ----------
  // Ils regardent la route comme une personne : ils ne voient pas tout, réagissent avec du retard, et visent une ligne sûre. `gauche` : une main humaine de fin de soirée, pour régler la difficulté.
  voit(g, o) { let r = g.vus.get(o); if (r === undefined) { r = this.h() < (g.gauche ? 0.42 : 0.7) + g.v * 0.3 ? this.t + (g.gauche ? 0.45 : 0.26) + (1 - g.v) * 0.4 * this.h() : 1e9; g.vus.set(o, r); if (g.vus.size > 90) g.vus = new Map([...g.vus].slice(-40)); } return this.t >= r; }
  peril(g, x) {
    let c = 0; const z = g.z, T = Math.abs(x - g.x) / 9; for (const b of this.obus) if (this.voit(g, b) && Math.hypot(x - b.x, (z - b.z) * 0.85) < OBUS.rayon + 0.9) c += 6 - b.t;
    for (const o of this.roulants) if (o.z < z + 1 && this.voit(g, o) && Math.abs(x - o.x) < o.w + 1.05) { const d = (z - o.z) / (o.q ? this.vitesse : o.v) + Math.max(0, o.t); if (d < 1.9) c += 6 + (d < T ? 2 : 0); }
    for (const p of this.pieds) if (this.voit(g, p) && Math.abs(x - this.points[p.i].x) < PIED.large + 0.6) c += 7; for (const l of this.liens) if (l.t < LIEN.fige + 0.15 && this.voit(g, l) && Math.hypot(x - l.x, (z - l.z) * 0.8) < LIEN.rayon + 0.5) c += 6;
    for (const f of this.feux) if (f.z < z && this.voit(g, f)) { const d = (z - f.z) / FEU.vite + Math.max(0, f.t); if (d < 2.4) c += Math.max(0, Math.abs(x - f.x) - FEU.trou + 0.7) * 3 + (Math.abs(x - f.x) > FEU.trou - 0.5 ? 6 : 0); }
    for (const a of this.arlequins) if (a.arme > 0 && this.voit(g, a) && Math.hypot(x - a.x, z - a.z) < ARLEQUIN.portee + 0.8) c += 4; return c;
  }
  penser(g, dt) {
    if (g.lie > 0) { if (this.h() < dt * (2.2 + g.v * 4)) this.taper(g, 1); return; } if (!this.libre(g)) { g.dx = 0; return; }
    if ((g.iaT -= dt) > 0) { this.piloter(g); return; } const v = g.v, h = this.h; g.iaT = (g.gauche ? 0.2 : 0.12) + (1 - v) * 0.25 * h();
    let x = g.x, z = 9 + (1 - v) * 5 + (Math.abs(g.id) % 3) * 1.5, serre = 0; const autres = this.g.filter((a) => a !== g && !(a.seme > 0));
    // Où aller quand rien ne menace : libérer quelqu'un, frapper, sinon prendre une roue.
    const lie = autres.filter((a) => a.lie > 0).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]; const ouverts = this.points.filter((p) => p.ouvert > 0.35 && p.pv > 0), cage = this.quartier === 2 && !(this.coeur > 0); let frappe = null;
    if (this.mode === 'bagarre' && g.elan >= ELAN.mini) {
      if (cage) { const prets = this.g.filter((a) => a.elan >= 40 && this.libre(a)).length; if (this.cage.length && this.cage[0].id !== g.id && !this.cage.some((c) => c.id === g.id)) { if (g.elan >= ELAN.mini && h() < 0.35 + v * 0.6) frappe = this.points[0]; } else if (g.elan >= 45 && prets >= this.ensemble() && h() < 0.1 + v * 0.16) frappe = this.points[0]; }
      else if (ouverts.length) { const p = ouverts.sort((a, b) => Math.abs(a.x - g.x) + a.pv / a.max * 2 - Math.abs(b.x - g.x) - b.pv / b.max * 2)[0], presse = this.quartier ? p.ouvert < 2.4 : false; if (g.elan >= (this.quartier === 1 ? 30 + v * 15 : this.quartier === 2 ? 35 : g.seuil) || presse && g.elan >= 32) frappe = p; }
    }
    if (lie && Math.hypot(lie.x - g.x, lie.z - g.z) < 9 && h() < (g.gauche ? 0.45 : 0.6) + v * 0.4) { x = lie.x; z = lie.z; serre = 1; }
    else if (frappe) { x = frappe.x + (h() - 0.5) * (1 - v) * 1.4; z = g.z; if (Math.abs(g.x - frappe.x) < frappe.w * (cage ? 9 : 0.95) && this.peril(g, g.x) < 9) { if (h() < 0.45 + v * 0.5) { this.foncer(g); g.seuil = 50 + h() * 50; return; } } }
    else { // la roue la plus proche ; le plus en avant fait le vent, à sa place
      const arl = this.arlequins.filter((a) => !(a.saute > 0) && Math.abs(a.x - g.x) < 5 && Math.abs(a.z - g.z) < 2.2)[0]; if (arl && this.voit(g, arl) && h() < 0.3 + v * 0.6) { x = arl.x + signe(arl.x - g.x) * 3; z = arl.z; serre = 1; g.force = 0.5; }
      else { const devant = autres.filter((a) => this.libre(a) && !this.suit(a, g) && (!a.suiveur || a.suiveur === g) && a.z < g.z + 3.5).sort((a, b) => Math.hypot(a.x - g.x, (a.z - g.z + 3) * 0.7) - Math.hypot(b.x - g.x, (b.z - g.z + 3) * 0.7))[0]; if (devant && h() < (g.gauche ? 0.72 : 0.85) + v * 0.15) { x = devant.x; z = devant.z + R.ROUE.place; } else { x = g.x * 0.9; z = 10; } }
      if (this.mode === 'course') { // la corde du virage qui vient, puis le turbo quand la réserve est belle
        const V = this.tournant; z = 9; if (V && V.t > -0.9 + (1 - v) * 1.1 && V.t < TOURNANT.dure - 0.4) x = V.s * (R.VIRAGE.corde - (1 - v) * 1.6 * h()) + (g.chef ? 0 : (h() - 0.5) * 1.4); if (g.elan > (g.gauche ? 55 : 40) && !g.frotte && h() < 0.08 + v * 0.14) this.foncer(g);
      }
    }
    // Puis la ligne la plus sûre autour de ce but.
    g.lache = g.gauche && h() < 0.03 * (1.4 - v) ? 0.8 : Math.max(0, (g.lache || 0) - g.iaT); // une main de fin de soirée oublie parfois de pousser
    if (serre) { g.but = x; } else { let m = x, c0 = 1e9; for (let i = 0; i <= 14; i++) { const c = i === 14 ? borne(x, -6.4, 6.4) : -6.4 + i * 0.985, k = this.peril(g, c) + Math.abs(c - x) * 0.42 + Math.abs(c - g.x) * 0.1; if (k < c0) { c0 = k; m = c; } } g.but = m + (h() - 0.5) * (1 - v) * (g.gauche ? 1.8 : 0.9); } g.butZ = z; this.piloter(g);
  }
  suit(a, g) { for (let c = a.chef, i = 0; c && i < 9; c = c.chef, i++) if (c === g) return true; return false; }
  piloter(g) {
    const gaz = g.lache > 0 ? 0 : borne((R.ARRIERE - g.butZ) / (R.ARRIERE - R.CONDUITE.pres), 0.25, 1); g.dy = gaz; if (g.force > 0) { g.force -= 0.05; g.dx = signe(g.but - g.x); return; }
    const dx = g.but - g.x; g.dx = Math.abs(dx) < 0.3 ? 0 : borne(dx * 0.75, -1, 1); if (this.mode === 'course' && this.courbe) g.dx = borne(g.dx + this.courbe * R.VIRAGE.derive / R.CONDUITE.cote * (g.gauche ? 0.45 + g.v * 0.45 : 0.9), -1, 1);
  }
}
