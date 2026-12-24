// Évasion : une manche dans la distillerie. Rien ici ne touche au réseau, on peut donc simuler des centaines de manches (outils/zombies-mesures.js).
import { celluleDe, centre, champ, creerLieu, dalles, droit, hasard, melanger, poserTapis, salleDe, voit } from './zombies-lieu.js';
import { EFFETS } from './zombies-niveaux.js';
const { avancer, bouger, libre, porter, COURSE } = globalThis.ZombiesCorps;

// Ce qu'on trouve dans les coffres. `vaut` : de combien de points un exemplaire ramassé augmente les chances d'évasion du groupe,
// mesuré en simulation (node outils/zombies-mesures.js objets). `poids`, la rareté, est l'inverse de cette valeur.
export const OBJETS = {
  bouteille: { nom: 'Bouteille vide', icone: '🍾', texte: 'Jetée devant toi. Le bruit attire les zombies, et elle sonne celui qu’elle touche.', poids: 4, vaut: 4 },
  fumee: { nom: 'Soupape', icone: '💨', texte: 'Un jet brûlant surprend les zombies tout proches, puis un nuage te cache.', poids: 6.5, vaut: 2.5 },
  gnole: { nom: 'Cuvée 13', icone: '🥃', texte: 'Pendant 4 secondes, tu sens comme eux : les zombies IA t’ignorent et tu cours sans fatigue. Puis 2 secondes de hoquet bruyant, sans courir.', poids: 6, vaut: 2.7 },
  flash: { nom: 'Lampe au magnésium', icone: '📸', texte: 'Éblouit les zombies proches qui te voient.', poids: 5, vaut: 3.4 },
  antidote: { nom: 'Antidote', icone: '💉', texte: 'Encaisse la prochaine morsure, tout seul.', poids: 2, vaut: 8.5 },
};
// Les quatre de l'équipe de nuit. Chacun a un sens plus fort et un autre plus faible.
export const PERSOS = [
  { nom: 'Le Contremaître', couleur: '#e0533d', texte: 'voit loin, entend mal', vue: 1.3, ouie: 0.7, allure: 1 },
  { nom: 'La Goûteuse', couleur: '#b06be0', texte: 'entend tout, voit mal', vue: 0.75, ouie: 1.45, allure: 1 },
  { nom: 'Le Livreur', couleur: '#e8a13a', texte: 'le plus rapide, mais ni bons yeux ni bonnes oreilles', vue: 0.85, ouie: 0.8, allure: 1.08 },
  { nom: 'La Veilleuse', couleur: '#4fb3c9', texte: 'revient toujours vers le tableau et la sortie', vue: 1, ouie: 1, allure: 0.97 },
  { nom: 'La Dame-Jeanne', couleur: '#5fae3f', texte: 'dort, tant que vous êtes discrets', vue: 1.7, ouie: 2, allure: 1.12, geante: true }, // un seul niveau, en plus des quatre autres
  { nom: 'Le Fléau', couleur: '#c2182f', texte: 'chasse seul, et vite', vue: 1.3, ouie: 1.3, allure: 1.45, fleau: true }, // un seul mode, à la place des quatre
];
export const REGLES = { marche: 2.3, course: 4.2, souffle: 5, repos: 5, zombie: 2.8, bond: 8.5, bondDuree: 0.32, bondAttente: 7, fouille: 1.4, relever: 2.2, terre: 24, bruitCourse: 4, bruitCoffre: 7, bruitFusible: 7, bruitBouteille: 8 };
// Une morsure vaut `prise` divisé par le nombre de fuyards : plus la proie est rare, plus elle compte.
// Points d'une manche : un fuyard et un zombie en gagnent autant en moyenne (node outils/zombies-mesures.js equilibre).
export const POINTS = { coffre: 10, fusible: 50, relever: 50, parade: 20, evade: 150, equipe: 50, prise: 450, chasse: 200, contamine: 0.5 };
export const FUSIBLES = (f) => (f <= 2 ? 2 : f <= 4 ? 3 : f <= 5 ? 4 : 5);

export class Monde {
  // joueurs : [{ id, role: 'fuyard' | 'chasseur', ia: () => bool }] ; pression : ce qui rend les zombies plus ou moins dangereux
  constructor({ joueurs, chasseursIA = 4, pression = 0, contagion = true, oreille = 0, seuls = null, adresse = 0, effets = [], renforts = null, fleau = false, antidotes = null, pointsZombie = 1 }) {
    const f = joueurs.filter((j) => j.role === 'fuyard').length;
    this.fusibles = FUSIBLES(f); this.proies = Math.max(1, f); this.places = 0; this.pression = pression; this.contagion = contagion; this.oreille = oreille; this.adresse = adresse;
    const contenu = Array(this.fusibles).fill('fusible'), cadeaux = f + 2;
    const types = seuls || Object.keys(OBJETS), tirer = () => { let r = Math.random() * types.reduce((a, t) => a + OBJETS[t].poids, 0); return types.find((t) => (r -= OBJETS[t].poids) <= 0) || types[0]; };
    for (let i = 0; i < cadeaux; i++) contenu.push(types.length ? tirer() : 'vide'); contenu.push('piege', 'piege');
    const [L, H] = joueurs.length <= 4 ? [26, 15] : [31, 17];
    this.effets = new Set(effets); this.renforts = renforts; this.fleau = fleau; this.pointsZombie = pointsZombie; const cadeau = antidotes ?? f <= 3; const a = (x) => this.effets.has(x);
    this.lieu = creerLieu(L, H, contenu.length, a('tapis') ? EFFETS.tapis.long : 0); melanger(contenu); this.coffres = this.lieu.coffres.map((c, i) => ({ ...c, contient: contenu[i], ouvert: false, reste: REGLES.fouille }));
    Object.assign(this, { t: 0, ev: [], fini: null, ouverture: 0, sol: [], nuages: this.lieu.vapeurs.map((v) => ({ ...v, fin: 1e9 })), sauves: 0 });
    // les nouveautés du niveau
    this.orage = a('orage') ? { p: 0, reste: 6 + Math.random() * 4 } : null; this.sombre = a('panne'); this.allumees = new Set();
    this.tapis = a('tapis') ? poserTapis(this.lieu, EFFETS.tapis.long) : []; this.sens = 1; this.bascule = EFFETS.tapis.sens;
    this.bouches = a('conduits') ? this.poserBouches() : []; this.jauge = 0;
    this.danger = new Int32Array(this.lieu.pas.length); this.dangerA = -1;
    const base = { vx: 0, vy: 0, jx: 0, jy: 0, a: 0, souffle: 1, essouffle: false, etat: 'actif', points: 0, objet: null, fusible: false, sonne: 0, immunite: 0, ivre: 0, mal: 0, bond: 0, recharge: 0, court: false, n: 0, nA: 0, chrono: 0, soin: 0, penseA: 0, cible: null, but: null, bilan: { fusibles: 0, coffres: 0, releves: 0, prises: 0, chutes: 0, parades: 0, course: 0, marche: 0, frissons: 0 } };
    const neuf = (o) => ({ ...base, ...o, bilan: { ...base.bilan }, penseA: Math.random() * 0.4 });
    this.entites = joueurs.map((j) => neuf({ id: j.id, role: j.role, ia: j.ia, humain: true, dit: j.role, gauche: j.gauche || 0 }));
    if (fleau) for (const e of this.entites) if (e.role === 'chasseur') e.fleau = true;
    const attendus = renforts ? Math.max(0, renforts.max - chasseursIA - joueurs.filter((j) => j.role === 'chasseur').length) : 0; // déjà dans la liste, mais pas encore là
    for (let i = 0; i < chasseursIA + attendus; i++) this.entites.push(neuf({ id: 'z' + i, role: 'chasseur', ia: () => true, perso: fleau ? 5 : i % 4, humain: false, fleau, etat: i < chasseursIA ? 'actif' : 'attendu' })); this.arriveeA = renforts ? renforts.chaque : 1e9;
    if (a('dame')) this.entites.push(neuf({ id: 'dame', role: 'chasseur', ia: () => true, perso: 4, humain: false, dort: true }));
    // En petit groupe, chacun part avec un antidote : sinon la première erreur finit la manche.
    // les fuyards ensemble, les zombies loin d'eux et loin les uns des autres
    const [dx, dy] = this.lieu.depart; let i = 0;
    for (const e of this.entites) if (e.role === 'fuyard') { const a = i / f * 6.283, r = f > 1 ? 0.95 : 0; e.x = dx + Math.cos(a) * r; e.y = dy + Math.sin(a) * r * 0.7; i++; if (cadeau) e.objet = 'antidote'; if (!libre(this.lieu, e.x, e.y)) [e.x, e.y] = centre(this.lieu, celluleDe(this.lieu, e.x, e.y)); }
    const D = this.loinDe = champ(this.lieu, celluleDe(this.lieu, dx, dy)), pris = [];
    for (const e of this.entites) if (e.dort) { const [d] = dalles(this.lieu, 40, 0.5, 0.7).sort((p, q) => Math.hypot(p.x - L / 2, p.y - H / 2) - Math.hypot(q.x - L / 2, q.y - H / 2)); [e.x, e.y] = d ? [d.x, d.y] : centre(this.lieu, hasard(this.lieu.cellules)); e.a = Math.random() * 6.28; } else if (e.role === 'chasseur') { let m = null, sm = -1; for (let k = 0; k < 40; k++) { const c = hasard(this.lieu.cellules), [x, y] = centre(this.lieu, c); if (D[c] < 90) continue; const s = Math.min(6, ...pris.map((q) => Math.hypot(q[0] - x, q[1] - y))) + Math.random(); if (s > sm) { sm = s; m = [x, y]; } } [e.x, e.y] = m || centre(this.lieu, hasard(this.lieu.cellules)); pris.push([e.x, e.y]); e.sonne = 2.5; e.a = Math.random() * 6.28; }
  }
  trouver(id) { return this.entites.find((e) => e.id === id); }
  fuyards() { return this.entites.filter((e) => e.role === 'fuyard' && e.etat === 'actif'); }
  chasseurs() { return this.entites.filter((e) => e.role === 'chasseur' && e.etat === 'actif' && !e.dort); }
  dire(...x) { this.ev.push(x); }
  index(e) { return this.entites.indexOf(e); }
  cache(e) { return this.nuages.some((v) => (v.x - e.x) ** 2 + (v.y - e.y) ** 2 < (v.r - 0.15) ** 2); }

  // La vapeur cache ce qui est dedans, et aussi ce qui est derrière.
  trouble(z, e) { const x = e.x - z.x, y = e.y - z.y, q = x * x + y * y || 1; return this.nuages.some((v) => { const u = Math.max(0, Math.min(1, ((v.x - z.x) * x + (v.y - z.y) * y) / q)); return (z.x + x * u - v.x) ** 2 + (z.y + y * u - v.y) ** 2 < (v.r * (u >= 1 ? 0.93 : 0.75)) ** 2; }); }

  // ---------- commandes ----------
  piloter(id, x, y, n = 0) { const e = this.trouver(id); if (!e) return; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } e.jx = x; e.jy = y; e.n = n; e.nA = this.t; }
  // Les deux allures du moment. Le téléphone s'en sert pour bouger son joueur sans attendre.
  vitesses(e) {
    if (e.etat !== 'actif' || e.sonne > 0 || this.t < 0) return [0, 0];
    if (e.role === 'chasseur') { const v = REGLES.zombie * (e.fleau ? 1.42 : 1) * (e.humain ? 1 + Math.max(-0.2, Math.min(0.2, this.pression * 0.07)) : 1); return e.fleau ? [Math.min(4.05, v), Math.min(4.05, v)] : [v, v]; } // le Fléau reste un peu moins rapide qu'un coureur (4,2)
    const k = (e.fusible ? 0.9 : 1) ; return [REGLES.marche * k, (e.ivre > 0 ? 5.2 : e.essouffle || e.mal > 0 ? REGLES.marche : REGLES.course) * k];
  }
  utiliser(id) {
    const e = this.trouver(id); if (!e || e.etat !== 'actif' || e.sonne > 0 || this.fini) return;
    if (e.role === 'chasseur') { if (e.recharge <= 0) { e.bond = REGLES.bondDuree; e.recharge = REGLES.bondAttente * (e.fleau ? 0.5 : 1); this.dire('bond', this.index(e)); this.gronder(e.x, e.y, 9); } return; }
    const o = e.objet; if (!o || o === 'antidote') return; e.objet = null; this.dire('usage', this.index(e), o);
    if (o === 'gnole') { e.ivre = 4; e.essouffle = false; e.souffle = 1; }
    if (o === 'fumee') { this.nuages.push({ x: e.x, y: e.y, r: 2.4, fin: this.t + 9 }); for (const z of this.chasseurs()) if (Math.hypot(z.x - e.x, z.y - e.y) < 3 && voit(this.lieu, e.x, e.y, z.x, z.y)) this.sonner(z, 1.6); }
    if (o === 'flash') for (const z of this.chasseurs()) if (Math.hypot(z.x - e.x, z.y - e.y) < 5 && voit(this.lieu, e.x, e.y, z.x, z.y)) this.sonner(z, 2.6);
    if (o === 'bouteille') { // vole jusqu'à 7 m, s'arrête au mur ou sur un zombie
      let x = e.x, y = e.y, k = 0, touche = null; const ux = Math.cos(e.a), uy = Math.sin(e.a);
      for (; k < 7; k += 0.2) { const a = x + ux * 0.2, b = y + uy * 0.2; if (a < 0.4 || b < 0.4 || a > this.lieu.L - 0.4 || b > this.lieu.H - 0.4 || !voit(this.lieu, x, y, a + ux * 0.2, b + uy * 0.2)) break; x = a; y = b; touche = this.chasseurs().find((z) => Math.hypot(z.x - x, z.y - y) < 0.7); if (touche) break; }
      if (touche) this.sonner(touche, 3); this.dire('casse', this.index(e), x, y); this.bruit(x, y, REGLES.bruitBouteille, true);
    }
  }
  sonner(z, s) { z.sonne = Math.max(z.sonne, s); z.cible = null; z.mode = 'rode'; z.but = null; this.dire('sonne', this.index(z)); }
  bruit(x, y, r, fort) {
    if (this.orage && this.orage.p === 3) { if (!fort) return; r *= EFFETS.orage.bruit; } // le tonnerre couvre les pas, et presque tout le reste
    this.gronder(x, y, r); this.dire('bruit', -1, x, y, r);
    for (const z of this.chasseurs()) {
      if (!z.ia() || z.sonne > 0) continue; const p = PERSOS[z.perso] || { ouie: 1 }, d = Math.hypot(z.x - x, z.y - y); if (d > r * p.ouie * (1 + this.oreille) * (1 + this.pression * 0.06)) continue;
      if (z.mode === 'chasse' && z.cible && !(fort && d < 6)) continue;
      const f = d * 0.12; z.mode = 'alerte'; z.cible = null; z.but = celluleDe(this.lieu, x + (Math.random() - 0.5) * f, y + (Math.random() - 0.5) * f); z.modeA = this.t + 9; z.champ = null;
    }
  }

  // ---------- les nouveautés des niveaux (réglages dans zombies-niveaux.js) ----------
  animer(dt) {
    if (this.t >= this.arriveeA) { this.arriveeA = this.t + this.renforts.chaque; this.arriver(); }
    const o = this.orage; if (o && (o.reste -= dt) <= 0) { const R = EFFETS.orage; o.p = (o.p + 1) % 4; o.reste = [R.calme[0] + Math.random() * (R.calme[1] - R.calme[0]), R.gronde, R.eclair, R.tonnerre][o.p]; this.dire('orage', -1, o.p); }
    if (this.tapis.length && (this.bascule -= dt) <= 0) { this.bascule = EFFETS.tapis.sens; this.sens = -this.sens; this.dire('sens', -1); }
    for (const b of this.bouches) if (b.ferme > 0) b.ferme -= dt;
    const d = this.effets.has('dame') && this.entites.find((e) => e.perso === 4 && !e.humain); if (!d) return;
    if (d.dort) { this.jauge = Math.max(0, this.jauge - EFFETS.dame.baisse * dt); return; }
    this.jauge = Math.max(0, d.veille / EFFETS.dame.veille); if ((d.veille -= dt) <= 0) { Object.assign(d, { dort: true, mode: 'rode', cible: null, but: null, champ: null, jx: 0, jy: 0, bouge: false, sonne: 0 }); this.jauge = 0; this.dire('dodo', this.index(d)); }
  }
  // Un renfort entre là où personne n'est : à 7 mètres au moins de chaque fuyard, et hors de leur vue si possible.
  arriver() {
    const z = this.entites.find((e) => e.etat === 'attendu'); if (!z) { this.arriveeA = 1e9; return; } const P = this.lieu, F = this.fuyards(); let m = null, sm = -1e9;
    for (let k = 0; k < 60; k++) { const [x, y] = centre(P, hasard(P.cellules)), d = Math.min(20, ...F.map((e) => Math.hypot(e.x - x, e.y - y))), s = (d < 7 ? d - 20 : 0) - (F.some((e) => voit(P, x, y, e.x, e.y)) ? 5 : 0) + Math.random(); if (s > sm) { sm = s; m = [x, y]; } }
    Object.assign(z, { x: m[0], y: m[1], etat: 'actif', sonne: 1.5, a: Math.random() * 6.28 }); this.dire('renfort', this.index(z), z.x, z.y);
  }
  // Tout bruit remplit la jauge selon sa portée. On divise par la taille de l'équipe : à huit, on a droit à plus de vacarme en tout.
  gronder(x, y, r) {
    if (!this.effets.has('dame')) return; const d = this.entites.find((e) => e.perso === 4 && !e.humain); if (!d || !d.dort) return;
    this.jauge += (r / 4) ** 1.6 * 0.075 / Math.sqrt(this.proies / 2); if (this.jauge < 1) return;
    this.jauge = 1; Object.assign(d, { dort: false, veille: EFFETS.dame.veille + EFFETS.dame.sursaut, sonne: EFFETS.dame.sursaut, mode: 'alerte', cible: null, but: celluleDe(this.lieu, x, y), modeA: this.t + 9, champ: null }); this.dire('reveil', this.index(d));
  }
  rouler(e, dt) { for (const t of this.tapis) if (porter(this.lieu, e, [t], EFFETS.tapis.vitesse * this.sens * t[5], dt)) return; }
  poserBouches() {
    const n = EFFETS.conduits.paires, l = dalles(this.lieu, n * 2, 6), r = []; if (l.length < n * 2) return [];
    while (l.length) { const a = l.shift(), b = l.sort((p, q) => Math.hypot(q.x - a.x, q.y - a.y) - Math.hypot(p.x - a.x, p.y - a.y)).shift(); r.push({ ...a, vers: r.length + 1 }, { ...b, vers: r.length }); } return r;
  }
  aspirer(e, dt) {
    const i = this.bouches.findIndex((b) => !(b.ferme > 0) && Math.hypot(b.x - e.x, b.y - e.y) < 0.55), b = this.bouches[i];
    if (!b || e.fusible || e.sonne > 0) { e.tube = 0; return; } if ((e.tube = (e.tube || 0) + dt) < EFFETS.conduits.attente) return;
    const s = this.bouches[b.vers]; e.tube = 0; b.ferme = s.ferme = EFFETS.conduits.ferme; this.dire('tube', this.index(e), b.x, b.y, s.x, s.y); e.x = s.x; e.y = s.y; e.but = null; e.fuiteA = 0; e.champ = null;
    for (const z of this.chasseurs()) if (z.cible === e && z.ia()) { z.cible = null; z.mode = 'alerte'; z.but = b.c; z.modeA = this.t + 5; } this.bruit(s.x, s.y, EFFETS.conduits.bruit, true);
  }
  // Chaque fusible rend le courant à une part des salles, les plus proches du tableau d'abord.
  rallumer() {
    if (!this.sombre) return; const P = this.lieu, n = Math.ceil(P.salles.length * this.places / this.fusibles), d = (s) => Math.hypot(s.x + s.l / 2 - P.tableau.x, s.y + s.h / 2 - P.tableau.y);
    this.allumees = new Set([...P.salles.keys()].sort((a, b) => d(P.salles[a]) - d(P.salles[b])).slice(0, n)); this.dire('lumiere', -1);
  }
  partir(id) { const e = this.trouver(id); if (e) { this.lacher(e); e.etat = 'parti'; } }
  lacher(e) { if (e.fusible) { e.fusible = false; this.sol.push({ x: e.x, y: e.y }); } }

  // ---------- un pas de temps ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; const P = this.lieu; this.animer(dt);
    if (this.places >= this.fusibles && this.ouverture < 1) { this.ouverture = Math.min(1, this.ouverture + dt / 4); if (this.ouverture === 1) this.dire('ouverte', -1); }
    if (this.nuages.some((v) => v.fin < this.t)) this.nuages = this.nuages.filter((v) => v.fin >= this.t);
    for (const e of this.entites) {
      if (e.etat === 'sauve' || e.etat === 'parti' || e.etat === 'perdu' || e.etat === 'attendu' || e.dort) continue;
      if (this.tapis.length) this.rouler(e, dt);
      for (const k of ['sonne', 'immunite', 'bond', 'recharge', 'mal']) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt);
      if (e.ivre > 0 && (e.ivre -= dt) <= 0) { e.ivre = 0; e.mal = 2; this.dire('mal', this.index(e)); this.bruit(e.x, e.y, 5); }
      if (e.etat === 'terre') { this.aTerre(e, dt); continue; }
      if (e.ia()) { if (this.t >= e.penseA) { e.penseA = this.t + 0.18 + Math.random() * 0.12; (e.role === 'chasseur' ? this.penserZombie : this.penserFuyard).call(this, e); } this.suivre(e); }
      const [m, c] = this.vitesses(e); let vite = false; const ax = e.x, ay = e.y;
      if (e.bond > 0) bouger(P, e, Math.cos(e.a) * REGLES.bond * dt, Math.sin(e.a) * REGLES.bond * dt);
      else if (e.role === 'chasseur' && e.ia()) { const v = m ? this.allure(e) : 0; bouger(P, e, e.jx * v * dt, e.jy * v * dt); }
      else if (m) vite = avancer(P, e, e.jx, e.jy, m, c, dt);
      if (Math.hypot(e.jx, e.jy) > 0.12 && e.bond <= 0) e.a = Math.atan2(e.jy, e.jx);
      const d = Math.hypot(e.x - ax, e.y - ay); e.bouge = d > 0.1 * dt;
      if (e.role === 'fuyard') {
        const court = vite && c > m * 1.05 && e.bouge; e.court = court; if (court) e.bilan.course += dt; else if (e.bouge) e.bilan.marche += dt;
        if (court && !(e.ivre > 0)) { e.souffle -= dt / REGLES.souffle; if (e.souffle <= 0) { e.souffle = 0; e.essouffle = true; } } else { e.souffle = Math.min(1, e.souffle + dt / REGLES.repos * (e.bouge ? 1 : 1.5)); if (e.essouffle && e.souffle > 0.35) e.essouffle = false; }
        if (court) { e.pasBruit = (e.pasBruit || 0) - dt; if (e.pasBruit <= 0 && !(e.ivre > 0)) { e.pasBruit = 0.45; this.bruit(e.x, e.y, REGLES.bruitCourse); } }
        this.toucher(e, dt);
      }
      if (this.bouches.length && e.etat === 'actif' && (e.role === 'fuyard' || !e.ia())) this.aspirer(e, dt);
    }
    // Deux zombies ne se superposent pas : ils s'écartent, sans traverser les murs.
    const Z = this.chasseurs(); for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) { const a = Z[i], b = Z[j], x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y); if (d < 0.6 && d > 0.001) { const k = Math.min(0.04, (0.6 - d) / 2); bouger(P, a, -x / d * k, -y / d * k); bouger(P, b, x / d * k, y / d * k); } }
    for (const z of Z) if (z.sonne <= 0) for (const e of this.entites) if (e.role === 'fuyard' && e.etat === 'actif') { const d = Math.hypot(e.x - z.x, e.y - z.y); if (d < 2.6) e.bilan.frissons += dt; if (d < (z.perso === 4 ? 0.9 : 0.66) && e.immunite <= 0 && !(e.ivre > 0 && z.ia()) && voit(P, e.x, e.y, z.x, z.y)) { this.mordre(z, e); if (z.sonne > 0) break; } }
    if (!this.fini && !this.fuyards().length) this.conclure();
  }
  mordre(z, e) {
    const i = this.index(e);
    if (e.objet === 'antidote') { e.objet = null; e.immunite = 2.5; e.points += POINTS.parade; e.bilan.parades++; this.dire('pare', i, this.index(z)); return this.sonner(z, 3); }
    this.lacher(e); Object.assign(e, { etat: 'terre', chrono: REGLES.terre, soin: 0, ivre: 0, mal: 0, jx: 0, jy: 0, court: false }); e.bilan.chutes++;
    z.points += Math.round(POINTS.prise / this.proies / 5 * (z.dit === 'fuyard' ? POINTS.contamine : this.pointsZombie)) * 5; z.bilan.prises++; z.sonne = z.fleau ? 1 : 2.2; z.cible = null; z.mode = 'rode'; z.but = null; this.dire('mordu', i, this.index(z));
  }
  aTerre(e, dt) {
    const aide = this.entites.find((x) => x.role === 'fuyard' && x.etat === 'actif' && Math.hypot(x.x - e.x, x.y - e.y) < 1.05);
    if (aide) { e.soin += dt / REGLES.relever; if (e.soin >= 1) { e.etat = 'actif'; e.immunite = 2.5; e.souffle = 1; e.essouffle = false; aide.points += Math.round(POINTS.relever / (1 + (aide.bilan.releves))); aide.bilan.releves++; this.dire('releve', this.index(e), this.index(aide)); } return; }
    e.soin = Math.max(0, e.soin - dt / 3); e.chrono -= dt; if (e.chrono > 0) return;
    if (this.contagion) { Object.assign(e, { etat: 'actif', role: 'chasseur', fleau: false, objet: null, sonne: 1.5, recharge: 3, mode: 'rode', cible: null, but: null, champ: null }); this.dire('change', this.index(e)); } else { e.etat = 'perdu'; this.dire('perdu', this.index(e)); }
  }
  // Ce qu'un fuyard fait sans appuyer sur rien : fouiller, ramasser, brancher, sortir.
  toucher(e, dt) {
    const P = this.lieu, i = this.index(e);
    for (let k = 0; k < this.sol.length; k++) if (!e.fusible && Math.hypot(this.sol[k].x - e.x, this.sol[k].y - e.y) < 0.75) { this.sol.splice(k, 1); e.fusible = true; this.dire('fusible', i); }
    for (const c of this.coffres) {
      const pres = !c.ouvert && Math.hypot(c.x - e.x, c.y - e.y) < 1.05; if (!pres) continue;
      if (c.contient === 'fusible' && e.fusible && c.vu) continue;
      c.reste -= dt; c.touche = this.t; if (c.reste > 0) break;
      if (c.contient === 'fusible' && e.fusible) { c.vu = true; c.reste = 0; this.sol.push({ x: e.x, y: e.y }); c.ouvert = true; }
      else if (c.contient === 'fusible') { c.ouvert = true; e.fusible = true; this.dire('fusible', i); }
      else if (c.contient === 'piege') { c.ouvert = true; this.dire('piege', i, c.x, c.y); this.bruit(c.x, c.y, REGLES.bruitCoffre, true); }
      else if (c.contient === 'vide') c.ouvert = true;
      else { c.ouvert = true; if (!e.objet) e.objet = c.contient; else { const autre = this.fuyards().filter((x) => !x.objet).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (autre) { autre.objet = c.contient; this.dire('donne', this.index(autre), c.contient); } } this.objetsPris = (this.objetsPris || 0) + 1; this.dire('objet', i, c.contient); }
      e.points += POINTS.coffre; e.bilan.coffres++; this.dire('coffre', i, this.coffres.indexOf(c)); break;
    }
    for (const c of this.coffres) if (!c.ouvert && c.reste < REGLES.fouille && this.t - (c.touche || 0) > 0.5) c.reste = Math.min(REGLES.fouille, c.reste + dt);
    if (e.fusible && Math.hypot(P.tableau.x - e.x, P.tableau.y - e.y) < 1.15) { e.fusible = false; this.places++; this.rallumer(); e.points += POINTS.fusible; e.bilan.fusibles++; this.dire('branche', i, this.places); this.bruit(P.tableau.x, P.tableau.y, this.places === this.fusibles ? 11 : REGLES.bruitFusible, true); }
    if (this.ouverture === 1 && Math.hypot(P.porte.x - e.x, (P.porte.y - e.y) * 0.8) < 0.85) { e.etat = 'sauve'; e.rang = ++this.sauves; e.points += POINTS.evade; this.dire('sauve', i); }
  }
  conclure(temps) {
    if (this.fini) return; if (temps) for (const e of this.entites) if (e.role === 'fuyard' && e.etat !== 'sauve' && e.etat !== 'parti') e.etat = 'perdu';
    this.fini = this.sauves ? 'evasion' : temps ? 'temps' : 'pris';
    // Le camp partage le résultat : chaque évadé rapporte à tous les fuyards de départ, chaque fuyard resté dedans à tous les zombies de départ.
    const F = this.entites.filter((e) => e.dit === 'fuyard'), part = F.length ? this.sauves / F.length : 0;
    for (const e of this.entites) if (e.humain && e.etat !== 'parti') e.points += Math.round(e.dit === 'fuyard' ? POINTS.equipe * part : POINTS.chasse * this.pointsZombie * (1 - part));
    this.dire('fini', -1, this.fini);
  }

  // ---------- les zombies ----------
  allure(z) {
    const p = (PERSOS[z.perso] || { allure: 1 }).allure, k = this.pression;
    if (this.tapis.length && z.mode === 'rode') return p * (1.7 + 0.1 * k); // sinon une ronde n'avancerait pas à contresens
    if (z.fleau) return Math.min(4.05, p * (z.mode === 'chasse' ? 2.65 + 0.22 * k : z.mode === 'alerte' ? 1.9 + 0.15 * k : 1.2 + 0.1 * k));
    return p * (z.mode === 'chasse' ? 2.65 + 0.22 * k : z.mode === 'alerte' ? 1.9 + 0.15 * k : 1.2 + 0.1 * k);
  }
  // Jusqu'où ce zombie voit ce fuyard-là : l'éclair éclaire tout, la panne cache qui marche et trahit qui court.
  visible(e) { return (this.orage && this.orage.p === 2 ? EFFETS.orage.vue : 1) * (this.noir(e) ? (e.court ? EFFETS.panne.course : EFFETS.panne.marche) : 1); }
  noir(e) { return this.sombre && !this.allumees.has(salleDe(this.lieu, e.x, e.y)); }
  portee(z) { return 4.5 * (PERSOS[z.perso] || { vue: 1 }).vue * (1 + this.pression * 0.1) * (1 - this.oreille * 0.6); }
  penserZombie(z) {
    const P = this.lieu; let v = null, dv = 1e9; const R = this.portee(z);
    for (const e of this.fuyards()) {
      if (e.ivre > 0) continue; const d = Math.hypot(e.x - z.x, e.y - z.y); if (d > R * this.visible(e) || d >= dv || (d > 1.4 && this.trouble(z, e))) continue;
      const ecart = Math.abs(((Math.atan2(e.y - z.y, e.x - z.x) - z.a + 9.4248) % 6.2832) - 3.1416);
      if (d > 1.7 && ecart > (z.mode === 'chasse' ? 1.4 : 0.96)) continue;
      if (voit(P, z.x, z.y, e.x, e.y)) { v = e; dv = d; }
    }
    if (v) { if (z.mode !== 'chasse') this.dire('repere', this.index(z)); z.mode = 'chasse'; z.cible = v; z.vuA = this.t; z.but = celluleDe(P, v.x, v.y); }
    else if (z.mode === 'chasse') { // il va au dernier endroit où il a vu sa proie, avec un court instinct
      if (z.cible && z.cible.etat === 'actif' && z.cible.role === 'fuyard' && !(z.cible.ivre > 0) && !this.trouble(z, z.cible) && this.t - z.vuA < 0.7 + this.pression * 0.25) z.but = celluleDe(P, z.cible.x, z.cible.y);
      if (this.t - z.vuA > 3 || celluleDe(P, z.x, z.y) === z.but) { z.mode = 'alerte'; z.cible = null; z.fouilles = 2; z.modeA = this.t + 6; z.but = this.autour(z, 3); }
    } else if (z.mode === 'alerte') { if (this.t > z.modeA) { z.mode = 'rode'; z.but = null; } else if (celluleDe(P, z.x, z.y) === z.but || !z.but) { if ((z.fouilles = (z.fouilles ?? 2) - 1) < 0) { z.mode = 'rode'; z.but = null; } else z.but = this.autour(z, 3); } }
    if (z.mode !== 'chasse' && z.mode !== 'alerte') {
      z.mode = 'rode'; z.fouilles = 2; if (!z.but || celluleDe(P, z.x, z.y) === z.but || this.t > (z.rondeA || 0)) {
        z.rondeA = this.t + 14; const garde = z.perso === 3 && Math.random() < 0.55; // la Veilleuse revient à son poste
        z.but = garde ? this.autour(this.places >= this.fusibles - 1 && Math.random() < 0.7 ? P.porte : P.tableau, 3) : hasard(P.cellules);
      }
    }
    if ((z.humain || z.fleau) && z.mode === 'chasse' && z.recharge <= 0 && v && dv < 2.7 && dv > 1 && droit(P, z.x, z.y, v.x, v.y)) { z.a = Math.atan2(v.y - z.y, v.x - z.x); this.utiliser(z.id); }
  }
  autour(o, r) { const P = this.lieu; for (let k = 0; k < 12; k++) { const x = o.x + (Math.random() - 0.5) * 2 * r, y = o.y + (Math.random() - 0.5) * 2 * r; if (x > 0.5 && y > 0.5 && x < P.L - 0.5 && y < P.H - 0.5 && voit(P, o.x, o.y, x, y)) return celluleDe(P, x, y); } return hasard(P.cellules); }

  // ---------- les fuyards joués par l'ordinateur ----------
  // gauche (0 à 1) : à 1, il joue comme une vraie personne en soirée. Il ne devine pas les zombies qu'il ne voit pas, réagit avec
  // un temps de retard, court sans raison, hésite, oublie son objet et l'ami à terre. Sert à régler la difficulté, pas aux joueurs IA.
  apercu(e) { // les zombies qu'une personne remarque : ceux qui sont à l'écran ; plus loin, il faudrait regarder le petit plan
    return this.chasseurs().filter((z) => Math.abs(z.x - e.x) < 5 && Math.abs(z.y - e.y) < 6.5);
  }
  peur(e) { // carte du danger, refaite trois fois par seconde
    if (e && e.gauche) { const D = new Int32Array(this.danger.length); this.craindre(D, this.apercu(e)); this.menace = champ(this.lieu, this.chasseurs().map((z) => celluleDe(this.lieu, z.x, z.y))); this.dangerA = -1; return D; }
    if (this.t - this.dangerA < 0.3 && this.dangerA >= 0) return this.danger; this.dangerA = this.t; const D = this.danger; D.fill(0); this.menace = champ(this.lieu, this.chasseurs().map((z) => celluleDe(this.lieu, z.x, z.y)));
    return this.craindre(D, this.chasseurs());
  }
  craindre(D, Z) {
    const l = this.lieu.l; for (const z of Z) { const cx = Math.floor(z.x * 2), cy = Math.floor(z.y * 2); for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= l || y * l + x >= D.length) continue; const d = Math.hypot(i, j) / 2; if (d < 4.5) { const devant = i * Math.cos(z.a) + j * Math.sin(z.a) > 0 ? 1.4 : 0.7; D[y * l + x] += Math.round((4.5 - d) * 6 * devant * (z.sonne > 1 ? 0.3 : 1)); } } }
    return D;
  }
  penserFuyard(e) {
    const P = this.lieu, g = e.gauche || 0;
    if (g) {
      e.penseA = this.t + 0.3 + Math.random() * 0.5 * g; const vu = this.apercu(e).some((x) => x.sonne < 1 && Math.hypot(x.x - e.x, x.y - e.y) < 4.5);
      if (vu && !e.alarme) { e.alarme = true; e.reagitA = this.t + (0.25 + Math.random() * 0.6) * g; } else if (!vu) e.alarme = false;
      if (e.alarme && this.t < e.reagitA) return; // il ne l'a pas encore vu venir
      if (this.t > (e.humeurA || 0)) { e.humeurA = this.t + 1.5 + Math.random() * 3; e.court2 = Math.random() < 0.4 * g; e.hesite = Math.random() < 0.1 * g; e.distrait = Math.random() < 0.35 * g; }
      if (e.hesite && !e.alarme) { e.but = null; return; }
    } let z = null, dz = 1e9; for (const x of this.chasseurs()) { const d = Math.hypot(x.x - e.x, x.y - e.y); if (d < dz && x.sonne < 1 && (d < 2 || voit(P, x.x, x.y, e.x, e.y))) { z = x; dz = d; } }
    const chasse = z && (z.humain ? dz < 5.5 : dz < 2.8 || (z.mode === 'chasse' && z.cible === e && dz < 6.5)), tableau = P.tableau.c;
    e.presse = !!e.court2;
    if (z && e.objet && (chasse || dz < 2.5) && Math.random() < (0.45 + this.adresse) * (1 - 0.75 * g)) {
      if (e.objet === 'flash' && dz < 4) this.utiliser(e.id);
      else if (e.objet === 'fumee' && dz < 2.7) this.utiliser(e.id);
      else if (e.objet === 'gnole' && dz < 2.8) this.utiliser(e.id);
      else if (e.objet === 'bouteille' && dz < 5 && droit(P, e.x, e.y, z.x, z.y)) { e.a = Math.atan2(z.y - e.y, z.x - e.x) + (Math.random() - 0.5) * 0.25; this.utiliser(e.id); }
    }
    if (this.ouverture > 0) { e.but = P.porte.c; e.presse = true; e.peureux = !!chasse; return; }
    if (chasse) {
      e.presse = true; if (e.fusible && Math.hypot(P.tableau.x - e.x, P.tableau.y - e.y) < 5) { e.but = tableau; return; }
      if (this.t < (e.fuiteA || 0) && e.fuite && celluleDe(P, e.x, e.y) !== e.fuite) { e.but = e.fuite; return; }
      if (!e.fusible) for (const b of this.bouches) if (!(b.ferme > 0) && Math.hypot(b.x - e.x, b.y - e.y) < 5 && Math.hypot(b.x - z.x, b.y - z.y) > Math.hypot(b.x - e.x, b.y - e.y) * 0.75 + 1 && droit(P, e.x, e.y, b.x, b.y)) { e.fuite = e.but = b.c; e.fuiteA = this.t + 0.6; return; }
      // On fuit là où l'on arrive nettement avant les zombies, hors de leur vue si possible.
      const D = champ(P, celluleDe(P, e.x, e.y), this.peur(e), 320), N = this.menace; let m = null, sm = -1e9;
      for (let k = 0; k < 70; k++) { const c = hasard(P.cellules); if (D[c] > 300 || D[c] < 25) continue; const [x, y] = centre(P, c), s = Math.min(110, N[c]) - D[c] * 0.45 + (voit(P, z.x, z.y, x, y) ? 0 : 18) + (this.nuages.some((n) => Math.hypot(n.x - x, n.y - y) < n.r - 0.4) ? 25 : 0); if (s > sm) { sm = s; m = c; } }
      e.fuite = e.but = m || hasard(P.cellules); e.fuiteA = this.t + 1; return;
    }
    // Le tonnerre roule : on en profite pour courir sans bruit, en gardant un peu de souffle.
    if (this.orage && this.orage.p === 3 && e.souffle > 0.3) e.presse = true;
    if (e.fusible) { e.but = tableau; return; }
    const D = champ(P, celluleDe(P, e.x, e.y), this.peur(e)), F = this.fuyards();
    const visee = (x) => F.some((o) => o !== e && o.vise === x); let m = null, sm = 1e9;
    for (const x of this.entites) if (x.etat === 'terre' && x.role === 'fuyard' && !visee(x) && !(g && e.distrait)) { const s = D[celluleDe(P, x.x, x.y)] - 60; if (s < sm) { sm = s; m = { x: x.x, y: x.y, q: x }; } }
    for (const s of this.sol) if (!visee(s)) { const d = D[celluleDe(P, s.x, s.y)] - 40; if (d < sm) { sm = d; m = { ...s, q: s }; } }
    if (this.places + this.sol.length + F.filter((x) => x.fusible).length < this.fusibles) for (const c of this.coffres) if (!c.ouvert) { const d = D[c.c] + (visee(c) ? 70 : 0) - (e.vise === c ? 15 : 0); if (d < sm) { sm = d; m = { c: c.c, q: c }; } }
    e.vise = m ? m.q : null; const but = m ? m.c ?? celluleDe(P, m.x, m.y) : null;
    // Plus rien à faire : on attend près du tableau, à couvert.
    if (but === null) { if (!e.but || this.t > (e.fuiteA || 0)) { e.but = this.autour(P.tableau, 4); e.fuiteA = this.t + 4; } } else e.but = but;
  }
  // Vers son but, par la case la plus lointaine qu'on peut rejoindre tout droit.
  suivre(e) {
    if (!e.but && e.but !== 0) { e.jx = e.jy = 0; return; } const P = this.lieu, ici = celluleDe(P, e.x, e.y);
    if (e.cible && e.mode === 'chasse' && !(e.cible.ivre > 0) && this.t - e.vuA < 0.4 && droit(P, e.x, e.y, e.cible.x, e.cible.y)) { const x = e.cible.x - e.x, y = e.cible.y - e.y, d = Math.hypot(x, y) || 1; e.jx = x / d; e.jy = y / d; return; }
    if (e.champBut !== e.but || !e.champ || (e.role === 'fuyard' && this.t - e.champA > 0.5)) { e.champ = champ(P, e.but, e.role === 'fuyard' ? this.peur(e) : null); e.champBut = e.but; e.champA = this.t; e.pointA = -1; }
    if (ici === e.but) { const [x, y] = centre(P, ici), d = Math.hypot(x - e.x, y - e.y); e.jx = d > 0.1 ? (x - e.x) / d * 0.5 : 0; e.jy = d > 0.1 ? (y - e.y) / d * 0.5 : 0; return; }
    if (this.t >= (e.pointA ?? -1)) { let c = ici, bon = ici; for (let k = 0; k < 7; k++) { const v = P.vois[c]; let m = c; for (let i = 0; i < v.length; i += 2) if (e.champ[v[i]] < e.champ[m]) m = v[i]; if (m === c) break; c = m; const [x, y] = centre(P, c); if (k && !droit(P, e.x, e.y, x, y)) break; bon = c; } e.point = centre(P, bon); e.pointA = this.t + 0.1; }
    const x = e.point[0] - e.x, y = e.point[1] - e.y, d = Math.hypot(x, y) || 1, v = e.role === 'chasseur' ? 1 : e.presse && (!e.essouffle) && e.souffle > 0.05 ? 1 : COURSE - 0.02; e.jx = x / d * v; e.jy = y / d * v;
  }
}
