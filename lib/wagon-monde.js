// Une nuit du « Dernier Wagon », sans réseau : la course dans les wagons et sur les toits, le butin, le dirigeable, les wagons qui lâchent, l'inspecteur, les objets et les joueurs IA.
// Le train et l'horaire sont dans public/wagon-train.js, partagés avec les écrans. Tout se compte en secondes et en mètres.
import '../public/wagon-train.js';
const W = globalThis.WagonTrain, L = W.LONG;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const signe = (x) => (x < 0 ? -1 : 1);

export const COURSE = {
  vite: 6.2, poids: 0.028,       // un sac plein (10) ralentit de 28 % : le riche se fait rattraper
  cru: 0.74,                     // la grande bouteille se porte à deux bras
  echelle: 0.38,                 // monter ou descendre
  saut: 7.4, pesanteur: 19,      // en l'air 0,78 s, 1,4 m de haut
  ecart: 0.8, ecarte: 3.2,        // deux corps ne tiennent pas au même endroit : ils se repoussent doucement
  souffle: 3, reprise: 0.8,      // se cacher ou se plaquer : 3 s d'affilée au plus, puis il faut souffler
};
export const COUP = {
  elan: 0.2, vite: 15, portee: 1.25, // 3 m de bond, presque deux corps devant soi
  sonne: 0.85, recul: 9, abri: 2.1,  // la victime est sonnée, puis intouchable le temps de se relever
  part: 0.5, max: 5,                 // elle perd la moitié de son sac, cinq au plus : elle n'est jamais ruinée d'un coup
  attente: 2, rate: 0.4,           // frapper dans le vide coûte plus cher que se tenir prêt
};
// Le butin d'un coffre demande 2 à 3 secondes de secousses, immobile. En courant, on ramasse à peu près la même chose en 6 secondes, sans que toute la table arrive.
export const COFFRE = { coups: W.COUPS, valeur: 6, ferme: 24, max: 8 };
export const DIRIGEABLE = { annonce: 4, demi: 2.6, cadence: 0.2 };
export const CRU = { valeur: 6, avant: 10 };      // la bouteille apparaît dans le wagon condamné, dix secondes avant qu'il parte
export const COUPE = { alerte: 5, levier: 1.1, repos: 7, prime: 1, retour: 3.4 }; // 1 au coffre par rival emporté : il perd bien plus, mais décrocher ne doit pas remplacer le butin
export const INSPECTEUR = { depart: 8, pas: 2.7, course: 5.1, vue: 6, patience: 3.5, prise: 0.5 };
export const ESSAI = { duree: 50, sac: 3, reste: 2.5 }; // la répétition s'arrête 2,5 s après que le dernier humain a hissé une pièce
export const OBJETS = ['bouchon', 'aimant', 'moustache', 'dynamite', 'cafe'];
export const OBJET = { bouchon: { vite: 19, loin: 18 }, aimant: { duree: 4, rayon: 4 }, moustache: { duree: 3 }, dynamite: { meche: 1.5, rayon: 3.4, jet: 4 }, cafe: { duree: 6, fois: 1.6 }, rythme: 26 };

let NUM = 0;
export class Monde {
  constructor({ lieu = 0, graine, echelle = 1, joueurs, hasard = Math.random, essai = false }) {
    this.h = hasard; this.lieu = lieu; this.graine = graine ?? 1 + Math.floor(hasard() * 1e9); this.echelle = echelle; const n = joueurs.length;
    this.nuit = W.nuit(this.graine, lieu, n, echelle); this.N = this.nuit.N; this.duree = this.nuit.duree; this.t = 0; this.queue = 0; this.fini = false; this.ev = [];
    this.coupes = this.nuit.coupes.slice(); this.derniereCoupe = -9; this.dangers = this.nuit.dangers.slice(); this.danger = null; this.crus = this.coupes.filter((_, i) => i % 2 === this.coupes.length % 2 ^ 1).map((t) => t - CRU.avant);
    this.butin = []; this.vise = Math.round(4 + n * 1.5); this.prochainButin = 0; this.prochainObjet = 5; this.bouchons = []; this.meches = []; this.ballon = null; this.iBallon = 0; this.levier = null;
    this.coffres = this.nuit.wagons.flatMap((w, k) => (w.coffre ? [{ k, x: k * L + w.coffre, pv: COFFRE.coups, ferme: 0 }] : []));
    this.flic = { x: this.N * L - 1, dir: -1, la: false, retour: INSPECTEUR.depart, chasse: 0, cible: null, sonne: 0, repos: 0 };
    // Tout le monde part du milieu du train, mélangé et espacé pareil : personne n'a de meilleure place.
    const ordre = W.melanger(joueurs.map((_, i) => i), hasard), milieu = (this.N * L) / 2, large = this.N * L - 6;
    this.g = joueurs.map((j, i) => ({
      id: j.id, ia: j.ia || (() => true), niveau: j.niveau ?? 0.5, x: n > 1 ? milieu + (ordre[i] / (n - 1) - 0.5) * large * Math.min(1, n / 5) : milieu, e: 0, haut: 0, vh: 0, vx: 0, kx: 0, dir: 1, dx: 0, dy: 0, tient: false,
      sac: 0, cru: false, banque: 0, sonne: 0, abri: 0, elan: 0, recharge: 0, grimpe: 0, vers: 0, bas: false, souffle: COURSE.souffle, hors: 0, objet: null, aimant: 0, moustache: 0, cafe: 0, verse: 0, levier: 0, tapes: 0, saute: false, touche: 0,
      vols: 0, chutes: 0, coffres: 0, rafles: 0, emportes: 0, pris: 0, iaT: hasard() * 0.3, but: null, frappe: 0,
    }));
    for (let i = 0; i < this.vise; i++) this.poser();
    // La répétition : le même train, mais rien ne menace et le dirigeable attend. On y apprend à rafler, à monter et à hisser, rien d'autre.
    this.essai = essai; if (essai) { const k = Math.floor(this.N / 2); this.coupes = []; this.crus = []; this.dangers = []; this.prochainObjet = this.flic.retour = 1e9; for (const c of this.coffres) c.ferme = 1e5; this.duree = ESSAI.duree; this.nuit.dirigeables = [[0, 1e5]]; this.ballon = { k, x: k * L + 5.4, la: true }; }
  }
  de(id) { return this.g.find((g) => g.id === id); }
  get debut() { return this.queue * L; }
  get fond() { return this.N * L; }
  dehors(g) { return g.hors > 0; }
  libre(g) { return !(g.hors > 0) && !(g.sonne > 0) && !(g.grimpe > 0); }

  // ---------- le butin ----------
  poser() {
    const pris = new Set(this.butin.filter((b) => b.place !== undefined).map((b) => b.place)), l = [];
    // Pas dans le wagon qui part dans moins de trois secondes, et jamais sous les pieds de quelqu'un.
    const de = this.queue + (this.coupes.length && this.coupes[0] - this.t < 3 ? 1 : 0);
    for (let k = de; k < this.N; k++) W.PLACES.forEach((p, i) => { const place = k * 10 + i, x = k * L + p; if (!pris.has(place) && !this.coffres.some((c) => Math.abs(c.x - x) < 0.7) && !this.g.some((g) => g.e === 0 && Math.abs(g.x - x) < 1.6)) l.push([place, x]); });
    if (!l.length) return; const [place, x] = l[Math.floor(this.h() * l.length)]; this.butin.push({ i: ++NUM % 1e5, x, e: 0, v: 1, q: Math.floor(this.h() * 6), place, t: Infinity, a: 0 });
  }
  lacher(x, e, n, a = null, large = 2.6) {
    for (let i = 0; i < n; i++) this.butin.push({ i: ++NUM % 1e5, x: borne(x + (this.h() * 2 - 1) * large, this.debut + 0.4, this.fond - 0.4), de: x, e, v: 1, q: Math.floor(this.h() * 6), t: 9, a: 0.45, sauf: a, saufT: 1.1 });
  }
  poserCru(x, e, neuf) { this.butin.push({ i: ++NUM % 1e5, x: borne(x, this.debut + 0.4, this.fond - 0.4), e, v: CRU.valeur, q: 9, t: neuf ? CRU.avant + 6 : 12, a: neuf ? 0 : 0.5 }); }
  // Ce que perd quelqu'un qu'on a sonné. Rien ne se crée : tout tombe par terre, et tout le monde peut le reprendre.
  perdre(g, part = COUP.part, vers = 0) { const n = Math.min(COUP.max, Math.ceil(g.sac * part)); g.sac -= n; if (n) this.lacher(g.x + vers * 2.2, g.e, n, g.id); if (g.cru) { g.cru = false; this.poserCru(g.x, g.e); } return n; }
  sonner(g, s, kx = 0) { g.sonne = s; g.kx = kx; g.elan = 0; g.levier = 0; g.bas = false; g.grimpe = 0; g.abri = s + COUP.abri; g.chutes++; }

  // ---------- les commandes ----------
  diriger(g, x, y) { if (Number.isFinite(x)) g.dx = borne(x, -1, 1); if (Number.isFinite(y)) { const h = y > 0.55; if (h && !(g.dy > 0.55)) g.saute = true; g.dy = borne(y, -1, 1); } }
  frapper(g) {
    if (!this.libre(g) || g.recharge > 0 || g.elan > 0 || g.bas) return; g.elan = COUP.elan; g.recharge = COUP.attente; g.levier = 0; g.touche = 0; if (Math.abs(g.dx) > 0.3) g.dir = signe(g.dx); this.ev.push(['elan', g.id]);
  }
  tenir(g, v) { g.tient = !!v; if (!v) g.levier = 0; }
  taper(g, k) {
    if (!this.libre(g) || g.e !== 0) return; const c = this.coffrePres(g); if (!c) return;
    k = Math.min(borne(Math.floor(k) || 0, 0, 6), Math.floor(g.tapes)); if (k <= 0) return; g.tapes -= k; c.pv -= k; this.ev.push(['tape', g.id]); if (c.pv <= 0) this.ouvrir(c, g);
  }
  coffrePres(g) { return this.coffres.find((c) => !c.ferme && Math.abs(c.x - g.x) < 1.1 && c.k >= this.queue); }
  ouvrir(c, g) { c.pv = COFFRE.coups; c.ferme = COFFRE.ferme; if (g) g.coffres++; this.lacher(c.x, 0, COFFRE.valeur, null, 2.2); this.ev.push(['coffre', g ? g.id : 0, Math.round(c.x * 10) / 10]); }
  // Le levier est entre le dernier wagon et le suivant. On le tire depuis le bon côté : devant.
  levierPret() { return this.coupes.length > 0 && this.t - this.derniereCoupe > COUPE.repos && this.t > COUPE.repos; }
  auLevier(g) { const x = (this.queue + 1) * L; return this.levierPret() && g.e === 0 && g.x >= x && g.x < x + 1.3; }
  utiliser(g) {
    if (!g.objet || !this.libre(g)) return; const q = g.objet; g.objet = null; this.ev.push(['sert', g.id, q]);
    if (q === 'bouchon') this.bouchons.push({ i: ++NUM % 1e5, x: g.x + g.dir * 0.6, e: g.e, haut: g.haut, dir: g.dir, par: g.id, d: 0, vus: new Set() });
    if (q === 'dynamite') this.meches.push({ i: ++NUM % 1e5, de: Math.round(g.x * 10) / 10, x: borne(g.x + g.dir * OBJET.dynamite.jet, this.debut + 0.5, this.fond - 0.5), e: g.e, t: OBJET.dynamite.meche, par: g.id });
    if (q === 'aimant' || q === 'moustache' || q === 'cafe') g[q] = OBJET[q].duree;
  }

  // ---------- un pas ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; if (this.t >= this.duree) { this.fini = true; this.ev.push(['fin']); return; }
    for (const g of this.g) if (g.ia()) this.penser(g, dt);
    this.horaire(dt); for (const g of this.g) this.bouger(g, dt); this.serrer(dt); this.coups(); this.ramasser(dt); this.verser(dt); this.police(dt); this.projectiles(dt);
  }
  bouger(g, dt) {
    for (const k of ['abri', 'recharge', 'aimant', 'moustache', 'cafe']) if (g[k] > 0) g[k] = Math.max(0, g[k] - dt); g.tapes = Math.min(4, g.tapes + COFFRE.max * dt);
    if (g.hors > 0) { g.hors -= dt; if (g.hors <= 0) { g.hors = 0; g.e = 1; g.haut = 5; g.vh = 0; g.x = borne(this.debut + (this.fond - this.debut) * (0.35 + this.h() * 0.5), this.debut + 1, this.fond - 1); g.vx = g.kx = 0; g.abri = 1.6; g.sonne = 0; this.ev.push(['revient', g.id]); } g.saute = false; return; }
    if (g.sonne > 0) g.sonne = Math.max(0, g.sonne - dt);
    if (g.e === 1 || g.haut > 0) { g.vh -= COURSE.pesanteur * dt; g.haut += g.vh * dt; if (g.haut <= 0) { g.haut = 0; g.vh = 0; } }
    if (g.grimpe > 0) { g.grimpe -= dt; g.vx = 0; if (g.grimpe <= 0) { g.grimpe = 0; g.e = g.vers; g.haut = 0; g.vh = 0; } g.saute = false; return; }
    let cible = 0; const peut = !(g.sonne > 0);
    if (peut) {
      const bas = g.dy < -0.5, haut = g.dy > 0.5, k = borne(W.wagonDe(g.x), this.queue, this.N - 1); let ech = W.echelle(k), dx = Math.abs(g.dx) > 0.18 ? g.dx : 0;
      if (g.e === 0 && haut) { // en haut : on file à l'échelle la plus proche, et on monte
        for (const q of [k - 1, k + 1]) if (q >= this.queue && q < this.N && Math.abs(W.echelle(q) - g.x) < Math.abs(ech - g.x)) ech = W.echelle(q); if (Math.abs(ech - g.x) < 0.55) { this.grimper(g, ech, 1); return; } dx = signe(ech - g.x) * Math.max(0.8, Math.abs(g.dx));
      }
      if (g.e === 1 && bas && Math.abs(ech - g.x) < 0.8 && g.haut === 0) { this.grimper(g, ech, 0); return; }
      if (g.e === 1 && g.saute && g.haut === 0 && !g.bas) { g.vh = COURSE.saut; g.haut = 0.01; this.ev.push(['saute', g.id]); }
      // Se plaquer sur le toit, se cacher dans une malle : à l'abri des coups, mais on ne ramasse rien et on ne court plus.
      const veut = bas && g.haut === 0 && Math.abs(dx) < 0.45 && !(g.elan > 0); if (veut && (g.bas || g.souffle > COURSE.reprise)) { if (!g.bas) this.ev.push(['bas', g.id]); g.bas = true; } else g.bas = false;
      if (g.bas) { g.souffle -= dt; if (g.souffle <= 0) { g.souffle = 0; g.bas = false; } } else g.souffle = Math.min(COURSE.souffle, g.souffle + dt * 0.8);
      if (g.elan > 0) { g.elan -= dt; cible = g.dir * COUP.vite; g.vx = cible; if (g.elan <= 0) { g.elan = 0; g.vx = g.dir * COURSE.vite; if (!g.touche) { g.sonne = COUP.rate; this.ev.push(['loupe', g.id]); } } }
      else { cible = dx * COURSE.vite * (1 - COURSE.poids * g.sac) * (g.cru ? COURSE.cru : 1) * (g.cafe > 0 ? OBJET.cafe.fois : 1); if (g.bas) cible = 0; if (dx) g.dir = signe(dx); }
      if (g.tient && this.auLevier(g) && !g.bas && Math.abs(dx) < 0.3) { g.levier += dt; if (g.levier >= COUPE.levier) this.couper(g); } else g.levier = 0;
    }
    g.saute = false; g.vx += (cible - g.vx) * Math.min(1, dt * (g.haut > 0 ? 7 : 15)); g.kx *= Math.exp(-dt * 4.2); if (Math.abs(g.kx) < 0.2) g.kx = 0; g.x += (g.vx * (peut ? 1 : 0) + g.kx) * dt;
    // Derrière, le train s'arrête. Un coup vous fait passer par-dessus bord ; en marchant, on s'arrête au bord.
    if (g.x < this.debut + 0.35) { if (g.sonne > 0 && g.kx < -1.5 && g.e === 1) this.sortir(g, 'tombe'); else { g.x = this.debut + 0.35; g.kx = 0; } } if (g.x > this.fond - 0.35) { g.x = this.fond - 0.35; g.kx = 0; }
  }
  grimper(g, x, vers) { g.x = x; g.vx = g.kx = 0; g.vers = vers; g.grimpe = COURSE.echelle; g.bas = false; g.levier = 0; g.elan = 0; this.ev.push(['grimpe', g.id, vers]); }
  sortir(g, q) { const n = g.sac + (g.cru ? CRU.valeur : 0); g.sac = 0; g.cru = false; g.hors = COUPE.retour; g.sonne = 0; g.elan = 0; g.grimpe = 0; g.levier = 0; g.bas = false; g.haut = 0; g.chutes++; this.ev.push([q, g.id, n]); }

  // Les corps se poussent : sous le dirigeable, la place se défend. Le sac pèse, donc le plus chargé cède moins.
  serrer(dt) {
    const l = this.g.filter((g) => this.libre(g) && !(g.elan > 0) && !g.bas && !(g.levier > 0) && !(g.moustache > 0)).sort((a, b) => a.x - b.x || a.id - b.id);
    for (let i = 1; i < l.length; i++) for (let k = i - 1; k >= 0 && l[i].x - l[k].x < COURSE.ecart; k--) {
      const a = l[k], b = l[i]; if (a.e !== b.e || Math.abs(a.haut - b.haut) > 0.9) continue; const f = COURSE.ecarte * dt * (1 - (b.x - a.x) / COURSE.ecart), pa = 1 + a.sac * 0.08, pb = 1 + b.sac * 0.08;
      a.x = Math.max(this.debut + 0.35, a.x - f * pb / (pa + pb) * 2); b.x = Math.min(this.fond - 0.35, b.x + f * pa / (pa + pb) * 2);
    }
  }
  // Un bond touche le premier devant soi. Plaqué, caché, déguisé ou tout juste relevé : rien.
  coups() {
    const touches = [];
    for (const g of this.g) if (g.elan > 0 && !g.touche) {
      let but = null; for (const b of this.g) { if (b === g || b.hors > 0 || b.grimpe > 0 || b.e !== g.e || b.abri > 0 || Math.abs(b.haut - g.haut) > 1.1) continue; const d = (b.x - g.x) * g.dir; if (d > -0.4 && d < COUP.portee && (!but || Math.abs(b.x - g.x) < Math.abs(but.x - g.x))) but = b; }
      if (but) touches.push([g, but]); else if (g.e === 0 && this.flic.la && !(this.flic.sonne > 0) && Math.abs(this.flic.x - g.x) < COUP.portee) { g.touche = 1; this.flic.sonne = 1.6; this.flic.repos = 0; this.flic.colere = g.id; this.ev.push(['flic', g.id]); }
    }
    for (const [g, b] of touches) {
      if (g.sonne > 0) continue; g.touche = 1;
      if (b.bas || b.moustache > 0) { g.elan = 0; g.sonne = COUP.rate; this.ev.push(['pare', g.id, b.id]); continue; }
      if (touches.some(([a, c]) => a === b && c === g)) { if (g.id < b.id || !b.touche) { g.elan = b.elan = 0; b.touche = 1; g.sonne = b.sonne = 0.35; g.kx = -g.dir * 6; b.kx = g.dir * 6; g.abri = b.abri = 0.5; this.ev.push(['contre', g.id, b.id]); } continue; }
      const n = this.perdre(b); this.sonner(b, COUP.sonne, g.dir * COUP.recul); g.vols += n; g.vx = g.dir * 3; g.elan = 0; this.ev.push(['choc', g.id, b.id, n]);
    }
  }
  ramasser(dt) {
    for (const b of this.butin) {
      b.t -= dt; if (b.a > 0) { b.a -= dt; continue; } if (b.saufT > 0) b.saufT -= dt;
      if (b.q < 9 && b.q !== 8) for (const g of this.g) if (g.aimant > 0 && !(g.hors > 0) && g.e === b.e && Math.abs(g.x - b.x) < OBJET.aimant.rayon && g.sac < W.SAC) { b.x += signe(g.x - b.x) * Math.min(Math.abs(g.x - b.x), 9 * dt); b.place = undefined; if (b.t === Infinity) b.t = 9; }
      let pris = null, d0 = 0.75; for (const g of this.g) { if (!this.libre(g) || g.bas || g.e !== b.e || g.haut > 1 || (b.sauf === g.id && b.saufT > 0)) continue; if (b.q === 8 ? g.objet : b.q === 9 ? g.cru : g.sac >= W.SAC) continue; const d = Math.abs(g.x - b.x) + this.h() * 0.02; if (d < d0) { d0 = d; pris = g; } }
      if (!pris) continue; b.t = -1; b.fait = 1; if (b.q === 8) { pris.objet = OBJETS[Math.floor(this.h() * OBJETS.length)]; this.ev.push(['objet', pris.id, pris.objet]); } else if (b.q === 9) { pris.cru = true; this.ev.push(['cru', pris.id]); } else { pris.sac += b.v; pris.pris++; this.ev.push(['prend', pris.id, pris.sac]); }
    }
    this.butin = this.butin.filter((b) => b.t > 0);
    if (this.t > this.prochainButin) { this.prochainButin = this.t + 5.2 / this.vise; if (this.butin.filter((b) => b.place !== undefined).length < this.vise) this.poser(); }
    // Un cadeau par joueur et par nuit environ, là où personne n'est : sur un toit ou dans un wagon.
    if (this.t > this.prochainObjet) { this.prochainObjet = this.t + OBJET.rythme * this.echelle / Math.max(2, this.g.length); if (this.butin.filter((b) => b.q === 8).length < 2) { const de = this.queue + (this.coupes.length > 0 ? 1 : 0), x = (de + this.h() * (this.N - de)) * L; this.butin.push({ i: ++NUM % 1e5, x: borne(x, this.debut + 1, this.fond - 1), e: this.h() < 0.6 ? 1 : 0, v: 0, q: 8, t: 14, a: 0 }); } }
  }
  // Le dirigeable avale le sac de qui se tient debout dessous, une pièce à la fois. À plat ventre, on est à l'abri, mais on ne verse rien.
  verser(dt) {
    const b = this.ballon; if (!b || !b.la) return;
    for (const g of this.g) {
      if (!this.libre(g) || g.e !== 1 || g.bas || g.haut > 0.6 || Math.abs(g.x - b.x) > DIRIGEABLE.demi || !(g.sac || g.cru)) { g.verse = 0; continue; }
      g.verse += dt; if (g.cru && g.verse >= 0.7) { g.cru = false; g.verse = 0; g.banque += CRU.valeur; this.ev.push(['verse', g.id, CRU.valeur]); } else if (!g.cru && g.verse >= DIRIGEABLE.cadence) { g.verse -= DIRIGEABLE.cadence; g.sac--; g.banque++; this.ev.push(['verse', g.id, 1]); }
    }
  }

  // ---------- ce qui arrive à l'heure ----------
  horaire(dt) {
    const T = this.nuit, t = this.t;
    if (this.crus.length && t >= this.crus[0]) { this.crus.shift(); if (this.coupes.length) { this.poserCru(this.queue * L + 1.2 + this.h() * 2, 0, true); this.ev.push(['grandcru', this.queue]); } }
    if (this.coupes.length) { const r = this.coupes[0] - t; if (r <= COUPE.alerte && this.alerte !== this.queue) { this.alerte = this.queue; this.ev.push(['alerte', this.queue]); } if (r <= 0) this.couper(null); }
    for (const c of this.coffres) if (c.ferme > 0) c.ferme = Math.max(0, c.ferme - dt);
    // Le dirigeable annonce son wagon d'avance, et ne choisit jamais celui qui va lâcher.
    const d = T.dirigeables[this.iBallon]; if (d) {
      if (!this.ballon && t >= d[0] - DIRIGEABLE.annonce) { const bientot = this.coupes.length && this.coupes[0] < d[1] ? 1 : 0, de = Math.min(this.N - 1, this.queue + bientot + (this.coupes.length > bientot ? 1 : 0)); this.ballon = { k: de + Math.floor(this.h() * (this.N - de)), la: false }; this.ballon.x = this.ballon.k * L + (this.h() < 0.5 ? 2.6 : 5.4); this.ev.push(['ballon', this.ballon.k, +(this.iBallon === T.dirigeables.length - 1)]); }
      if (this.ballon && !this.ballon.la && t >= d[0]) { this.ballon.la = true; this.ev.push(['laba']); } if (t >= d[1]) { this.ballon = null; this.iBallon++; this.ev.push(['part']); }
    }
    this.risque(dt);
  }
  couper(par) {
    const k = this.queue, x = (k + 1) * L, emportes = []; this.coupes.shift(); this.derniereCoupe = this.t; this.queue++;
    for (const g of this.g) if (!(g.hors > 0) && g.x < x) { emportes.push(g.id); this.sortir(g, 'emporte'); }
    if (par) { par.levier = 0; par.tient = false; const p = emportes.length * COUPE.prime; par.banque += p; par.emportes += emportes.length; if (emportes.length) par.rafles++; }
    this.butin = this.butin.filter((b) => b.x >= x); this.meches = this.meches.filter((b) => b.x >= x); const f = this.flic; if (f.la && f.x < x) { f.la = false; f.retour = 9; f.chasse = 0; f.cible = null; this.ev.push(['adieu']); }
    this.ev.push(['coupe', k, par ? par.id : 0, emportes]); if (this.crus.length && this.crus.length > this.coupes.length) this.crus.shift();
  }
  risque(dt) {
    const d = this.dangers[0]; if (!this.danger && d && this.t >= d.t - W.DANGERS[d.q].avant) { this.dangers.shift(); this.danger = { q: d.q, t: -W.DANGERS[d.q].avant, x: this.fond + 14, vus: new Set() }; this.ev.push(['danger', d.q]); }
    const r = this.danger; if (!r) return; const D = W.DANGERS[r.q]; r.t += dt; if (r.t < 0) return;
    if (r.q === 'frein') {
      if (!r.fait) { r.fait = true; this.ev.push(['frein']); for (const b of this.butin) if (b.e === 0 && b.q < 8 && b.place === undefined) b.x = borne(b.x + 2.5, this.debut, this.fond - 0.4); for (const g of this.g) if (!(g.hors > 0) && !g.bas && !(g.abri > 0) && !(g.grimpe > 0)) { const n = this.perdre(g, 0.34); this.sonner(g, 0.9, 13); this.ev.push(['valse', g.id, n]); } }
      if (r.t > 1.6) this.danger = null; return;
    }
    r.x = this.fond + 4 - r.t * D.v; if (r.t === dt || !r.dit) { r.dit = true; this.ev.push([r.q]); }
    for (const g of this.g) {
      if (g.hors > 0 || g.e !== 1 || r.vus.has(g.id) || g.grimpe > 0) continue; const dedans = r.q === 'tunnel' ? g.x > r.x && g.x < r.x + D.long : Math.abs(g.x - r.x) < 0.75; if (!dedans) continue;
      if (r.q === 'tunnel' ? g.bas || g.abri > 0 : g.haut > 0.42 || g.abri > 0) continue; r.vus.add(g.id); const n = this.perdre(g, 0.34); this.sonner(g, 1, r.q === 'tunnel' ? -7 : -10); this.ev.push(['valse', g.id, n]);
    }
    if (r.x + D.long < this.debut - 3) this.danger = null;
  }

  // ---------- l'inspecteur ----------
  police(dt) {
    const f = this.flic; if (!f.la) { f.retour -= dt; if (f.retour <= 0) { f.la = true; f.x = this.fond - 0.6; f.dir = -1; f.sonne = f.repos = 0; this.ev.push(['police']); } return; }
    if (f.sonne > 0) { f.sonne -= dt; return; } f.repos = Math.max(0, f.repos - dt); const vus = (g) => !(g.hors > 0) && g.e === 0 && !g.bas && !(g.moustache > 0) && !(g.abri > 0) && !(g.grimpe > 0);
    let c = f.cible && this.de(f.cible); if (c && (!vus(c) || (f.chasse -= dt) <= 0 || Math.abs(c.x - f.x) > INSPECTEUR.vue + 2)) { c = null; f.cible = null; f.repos = 1.4; this.ev.push(['perdu']); }
    // Il ne poursuit que ceux qui ont volé quelque chose, et le sac le plus plein d'abord.
    if (!c && !f.repos) { let s0 = 0; for (const g of this.g) { const d = (g.x - f.x) * f.dir; if (!vus(g) || d < -0.8 || d > INSPECTEUR.vue) continue; const s = g.sac + (g.cru ? 8 : 0) + (f.colere === g.id ? 6 : 0) - d * 0.3; if (g.sac + (g.cru ? 1 : 0) + (f.colere === g.id ? 1 : 0) > 0 && s > s0) { s0 = s; c = g; } } if (c) { f.cible = c.id; f.chasse = INSPECTEUR.patience; f.colere = 0; this.ev.push(['chasse', c.id]); } }
    if (c) { f.dir = signe(c.x - f.x); f.x += f.dir * INSPECTEUR.course * dt; if (Math.abs(c.x - f.x) < INSPECTEUR.prise + 0.15) { const n = Math.ceil(c.sac / 2); c.sac -= n; if (c.cru) { c.cru = false; this.poserCru(c.x, 0); } this.sonner(c, 1.1, f.dir * 8); f.cible = null; f.repos = 2.2; this.ev.push(['arrete', c.id, n]); } }
    else { f.x += f.dir * INSPECTEUR.pas * dt; }
    if (f.x < this.debut + 0.8) { f.x = this.debut + 0.8; f.dir = 1; } if (f.x > this.fond - 0.6) { f.x = this.fond - 0.6; f.dir = -1; }
  }
  projectiles(dt) {
    for (const b of this.bouchons) {
      const x0 = b.x; b.x += b.dir * OBJET.bouchon.vite * dt; b.d += OBJET.bouchon.vite * dt;
      // Il traverse tout le monde, une fois chacun, et ramène le butin vers celui qui l'a tiré.
      for (const c of this.g) {
        if (c.id === b.par || b.vus.has(c.id) || c.hors > 0 || c.e !== b.e || c.bas || c.grimpe > 0 || c.abri > 0 || Math.abs(c.haut - b.haut) > 1.1 || (c.x - x0) * b.dir < -0.3 || (c.x - b.x) * b.dir > 0.4) continue; b.vus.add(c.id);
        if (c.moustache > 0) { this.ev.push(['pare', b.par, c.id]); continue; } const n = this.perdre(c, COUP.part, -b.dir), a = this.de(b.par); if (a) a.vols += n; this.sonner(c, COUP.sonne, -b.dir * 4); this.ev.push(['choc', b.par, c.id, n]);
      }
      if (b.e === 0 && this.flic.la && (this.flic.x - x0) * b.dir > -0.3 && (this.flic.x - b.x) * b.dir < 0.4) { b.d = 99; this.flic.sonne = 2.2; this.ev.push(['flic', b.par]); }
    }
    this.bouchons = this.bouchons.filter((b) => b.d < OBJET.bouchon.loin && b.x > this.debut - 1 && b.x < this.fond + 1);
    for (const m of this.meches) if ((m.t -= dt) <= 0) {
      const v = []; for (const g of this.g) if (!(g.hors > 0) && !(g.abri > 0) && !(g.grimpe > 0) && !g.bas && Math.abs(g.x - m.x) < OBJET.dynamite.rayon) { const n = this.perdre(g, 0.7, signe((m.de ?? m.x) - m.x || 1)); if (g.id !== m.par) { const a = this.de(m.par); if (a) a.vols += n; } this.sonner(g, 1.05, signe(g.x - m.x || 1) * 10); v.push([g.id, n]); }
      for (const c of this.coffres) if (!c.ferme && c.k >= this.queue && Math.abs(c.x - m.x) < OBJET.dynamite.rayon) this.ouvrir(c, this.de(m.par)); if (this.flic.la && Math.abs(this.flic.x - m.x) < OBJET.dynamite.rayon) this.flic.sonne = 2.4; this.ev.push(['boum', Math.round(m.x * 10) / 10, m.e, v]);
    }
    this.meches = this.meches.filter((m) => m.t > 0);
  }

  // ---------- les joueurs IA ----------
  // Ils voient ce que voit la table, réfléchissent par à-coups, et se trompent d'autant plus souvent qu'ils sont faibles.
  penser(g, dt) {
    if (g.hors > 0) return; const v = g.niveau, h = this.h; if (g.taper !== undefined && (g.taper -= dt) <= 0) g.taper = undefined;
    const but = g.but; if (but && but.q === 'coffre' && g.e === 0 && this.coffrePres(g)) { g.dx = 0; if (h() < dt * (3 + v * 6)) this.taper(g, 1); }
    // Un coup part au moment où un rival est à portée : le robot faible hésite.
    const r = this.danger; if (r && r.ia === undefined) r.ia = {}; if (r && !(g.id in r.ia)) r.ia[g.id] = h() < 0.42 + v * 0.55 ? 0.08 + h() * 0.12 : null;
    if (r && r.ia[g.id] !== null && !(g.sonne > 0)) {
      const D = W.DANGERS[r.q], delai = r.q === 'frein' ? -r.t : r.t < 0 ? -r.t + (this.fond + 4 - g.x) / D.v : (r.x - g.x) / D.v;
      if (r.q === 'frein' && r.t < 0.1 && delai < 0.45) { g.dx = 0; this.diriger(g, 0, -1); return; }
      if (g.e === 1 && r.q === 'tunnel' && delai < 0.7 && g.x < r.x + D.long + 1) { this.diriger(g, 0, -1); return; }
      if (g.e === 1 && r.q === 'vague' && delai > 0 && delai < 0.24 + r.ia[g.id] * 0.4 && g.haut === 0) { g.dy = 0; this.diriger(g, g.dx, 1); return; }
      if (g.e === 1 && r.q === 'vague' && g.haut > 0) return;
    }
    const f = this.flic; if (g.e === 0 && f.la && f.cible === g.id && Math.abs(f.x - g.x) < 2.6 && !(f.sonne > 0)) { if (g.cache === undefined) g.cache = h(); if (g.cache < 0.25 + v * 0.45 && g.souffle > 1) { this.diriger(g, 0, -1); return; } if (g.cache < 0.5 + v * 0.4 && !(g.recharge > 0) && Math.abs(f.x - g.x) < 1.6) { g.dir = signe(f.x - g.x); g.dx = 0; this.frapper(g); return; } } else g.cache = undefined;
    if ((g.iaT -= dt) > 0) return; g.iaT = 0.12 + (1 - v) * 0.3 * (0.5 + h());
    if (g.objet && h() < 0.25 + v * 0.3) this.jouerObjet(g);
    if (!this.essai) for (const b of this.g) if (b !== g && !(b.hors > 0) && b.e === g.e && !(b.abri > 0) && !b.bas && !(g.recharge > 0) && g.haut === 0) { const d = b.x - g.x; if (Math.abs(d) < 2.4 && (b.sac + (b.cru ? 5 : 0) >= 2 + (g.sac > 6 ? 3 : 0)) && h() < 0.12 + v * 0.5) { g.dx = 0; g.dir = signe(d); this.frapper(g); return; } }
    g.but = this.choisir(g); this.aller(g, g.but);
  }
  jouerObjet(g) {
    const q = g.objet, b = this.g.filter((x) => x !== g && !(x.hors > 0) && !(x.abri > 0)); if (q === 'bouchon') { const c = b.find((x) => x.e === g.e && Math.abs(x.x - g.x) < 11 && x.sac > 1); if (!c) return; g.dir = signe(c.x - g.x); g.dx = 0; }
    if (q === 'dynamite') { const c = b.find((x) => x.e === g.e && x.sac > 1 && Math.abs(Math.abs(x.x - g.x) - OBJET.dynamite.jet) < 2); if (!c) return; g.dir = signe(c.x - g.x); g.dx = 0; }
    if (q === 'aimant' && (g.e !== 0 || g.sac > 7)) return; this.utiliser(g);
  }
  choisir(g) {
    const h = this.h, v = g.niveau, b = this.ballon, reste = this.coupes.length ? this.coupes[0] - this.t : 99, bord = (this.queue + 1) * L, valeur = g.sac + (g.cru ? CRU.valeur : 0), trajet = (x, e) => Math.abs(x - g.x) / COURSE.vite + (e !== g.e ? 1.1 : 0);
    if (reste < 1.6 + v * 2.2 + (bord - g.x) / 5 && g.x < bord + 0.6) return { q: 'quitter', x: bord + 2.5, e: g.e };
    // Décrocher le wagon quand un rival s'y attarde.
    if (this.levierPret() && g.e === 0 && g.x >= bord && g.x < bord + 5 && this.g.some((x) => x !== g && !(x.hors > 0) && x.x < bord - 1.5) && h() < 0.25 + v * 0.7) return { q: 'levier', x: bord + 0.6, e: 0 };
    if (b && valeur > 0) { const d = this.nuit.dirigeables[this.iBallon], j = d ? d[1] - this.t : 0, a = d ? d[0] - this.t : 0, w = trajet(b.x, 1); if (valeur >= (b.la ? 1 : 4 - v * 2) && w < j && (a < w + 1.2 + v || valeur >= 8)) return { q: 'verser', x: b.x + (((this.g.indexOf(g) * 7) % 5) - 2) * 0.5, e: 1 }; }
    let m = null, s0 = -1; const noter = (q, x, e, val) => { if (x < bord && reste < trajet(x, e) + 2.2) return; const s = val / (0.7 + trajet(x, e)) * (0.75 + h() * 0.5); if (s > s0) { s0 = s; m = { q, x, e }; } };
    for (const l of this.butin) { if (l.q === 8) { if (!g.objet) noter('objet', l.x, l.e, 1.3); } else if (l.q === 9) { if (!g.cru) noter('cru', l.x, l.e, 4 * (0.4 + v)); } else if (g.sac < W.SAC) noter('butin', l.x, l.e, 1); }
    for (const c of this.coffres) if (!c.ferme && c.k >= this.queue && g.sac < 8) noter('coffre', c.x, 0, 2.6 + v); for (const r of this.g) if (r !== g && !(r.hors > 0) && r.sac >= 4) noter('rival', r.x, r.e, r.sac * 0.22 * (0.4 + v));
    return m || { q: 'attendre', x: this.debut + (this.fond - this.debut) * 0.65, e: 0 };
  }
  aller(g, b) {
    if (!b) return; const d = b.x - g.x; g.tient = false;
    if (b.e !== g.e) { if (b.e === 1) { this.diriger(g, 0, 1); g.saute = false; } else { let e = W.echelle(borne(W.wagonDe(g.x), this.queue, this.N - 1)); if (Math.abs(e - g.x) < 0.7) this.diriger(g, 0, -1); else this.diriger(g, signe(e - g.x), 0); } return; }
    if (b.q === 'levier' && Math.abs(d) < 0.55) { this.diriger(g, 0, 0); g.tient = true; return; } this.diriger(g, Math.abs(d) < (b.q === 'coffre' ? 0.7 : 0.25) ? 0 : borne(d * 1.2, -1, 1) || signe(d), 0); if (Math.abs(g.dx) < 0.35 && g.dx) g.dx = signe(g.dx) * 0.35;
  }
}
export const note = (g) => g.banque;
