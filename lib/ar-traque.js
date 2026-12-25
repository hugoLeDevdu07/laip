// La Traque : la Bête et ses petits se cachent dans le vrai salon. Les chasseurs ont un iPhone et LAIP AR ; les autres joueurs dirigent chacun un petit
// depuis leur téléphone, sur le plan de la pièce. Une manche, sans réseau. Tout se mesure en mètres et en secondes.
import { dist, MEUBLE } from './ar-plan.js';

// Les points se compensent (outils/ar-mesures.js) : un chasseur et un petit marquent autant en moyenne.
export const TRAQUE = {
  prise: 1, volee: 1,          // attraper un petit : +1 pour le chasseur, −1 pour le petit
  croquette: 1,                // une croquette mangée
  repousse: 1, griffe: 1,      // la Bête charge : +1 si on lui fait face, −1 sinon. Une chance sur deux, donc 0 en moyenne.
  or: 2,                       // une fois par manche, un petit doré pour les chasseurs et une croquette dorée pour les petits : la même prime des deux côtés
  sonne: 4.5, vie: 7, portion: 2, assomme: 1, // la Bête repoussée reste sonnée : on tape dessus, et chacun de ceux qui l'ont touchée deux fois gagne 1 point si elle s'enfuit à temps
  portee: 2.8, rate: 0.34,     // jusqu'où porte le filet, et de combien on peut viser à côté
  vitesse: 0.8, bete: 0.8,     // allure d'un petit et de la Bête
  reflexe: 0.2, coince: 5, demele: 0.13, secousse: 0.35, // au doigt : le temps de réaction rendu au chasseur, le filet coincé après une griffe, et ce que gagne une tape. À cinq tapes par seconde : 5 / (1 + 5 × 0,13) = 3 secondes, comme `bloque` sans les gestes. `secousse` : les applications d'avant.
  abri: 4.5, nid: 4, manger: 1.1, semis: 6.5, alerte: 3, bloque: 3, recharge: 4,
};
// Combien de secondes garder le petit au centre du viseur. Plus il y a de chasseurs par petit, plus c'est long : sinon les petits n'auraient aucune chance.
export const tenue = (chasseurs, petits) => Math.round((0.95 + 0.85 * Math.sqrt(chasseurs / Math.max(1, petits))) * 100) / 100;
const angle = (h, c) => { const dx = c.x - h.x, dy = c.y - h.y, dz = c.z - h.z, d = Math.hypot(dx, dy, dz) || 1; return Math.acos(Math.max(-1, Math.min(1, (dx * h.dx + dy * h.dy + dz * h.dz) / d))) * 57.3; };

export class Traque {
  constructor({ plan, chasseurs, petits, duree = 90, tenir, ambiance = 'jour' }) {
    Object.assign(this, { plan, duree, t: 0, ev: [], fini: false, croquettes: [], n: 0, semis: 0, ambiance, dore: null, doreA: duree * (0.3 + Math.random() * 0.2) });
    this.chasseurs = chasseurs.map((c) => ({ ...plan.auHasard(), id: c.id, ia: !!c.ia, y: 1.4, dx: 0, dy: -0.3, dz: 1, points: 0, prises: 0, repousses: 0, griffures: 0, gestes: !!c.gestes, coince: false, vise: null, charge: 0, bloque: 0, vu: undefined, tP: -9, pose: !!c.ia }));
    // Sans joueur pour les diriger, l'ordinateur anime un petit de plus que de chasseurs : ils ne sont pas classés.
    const l = petits.length ? petits : Array.from({ length: this.chasseurs.length + 1 }, (_, i) => ({ id: 'p' + i, ia: true, figurant: true }));
    this.petits = l.map((p, i) => ({ ...plan.auHasard(), id: p.id, ia: !!p.ia, figurant: !!p.figurant, sorte: i, y: 0.15, points: 0, prises: 0, repas: 0, etat: 'libre', chemin: null, abri: 0, gratte: false, mange: 0, attend: 0 }));
    this.bete = { ...plan.auHasard(), y: 0.5, etat: 'rode', chemin: null, t: 6 + Math.random() * 4, proie: null, face: 0, vie: 0, coups: {} };
    this.tenue = tenir || tenue(this.chasseurs.length, this.petits.length); while (this.croquettes.length < this.petits.length + 1) this.semer();
  }
  semer(or) { const p = this.plan.auHasard((c) => this.petits.every((q) => dist(q, c) > 1.4) && this.croquettes.every((q) => dist(q, c) > 0.8)); this.croquettes.push({ n: ++this.n, or: !!or, ...p }); }
  chasseur(id) { return this.chasseurs.find((c) => c.id === id); }
  petit(id) { return this.petits.find((c) => c.id === id); }
  // L'iPhone dit où il est et où il regarde ; `vu` : le petit qu'il voit au bout du viseur, d'après son lidar (undefined s'il n'en a pas).
  placer(id, x, y, z, dx, dy, dz, vu) { const c = this.chasseur(id); if (c) Object.assign(c, { x, y, z, dx, dy, dz, vu, tP: this.t, pose: true }); }
  // Avec une application qui connaît les gestes : une tape lance le filet quand le cercle est plein, et le démêle après une griffe. Jamais de secousse : elle décale le repère de la caméra.
  // Le cercle se remplit plus vite, du temps qu'il faut pour réagir ; le filet coincé dure plus longtemps, du temps qu'on gagne à taper.
  faut(c) { const t = this.tenue * (c.vise === 'or' ? 1.4 : 1); return c.gestes ? Math.max(0.4, t - TRAQUE.reflexe) : t; }
  cible(id) { return id === 'or' ? this.dore : this.petit(id); }
  cibles() { return this.dore ? [this.dore, ...this.petits] : this.petits; }
  // Un coup sur la Bête sonnée, si on la vise.
  frapper(c) { const b = this.bete; if (b.etat !== 'sonne' || c.bloque || this.plan.mur(c, b) || dist(b, c) > 5 || angle(c, { x: b.x, y: 0.5, z: b.z }) > 26) return false; b.vie--; b.coups[c.id] = (b.coups[c.id] || 0) + 1; this.ev.push(['coup', c.id]); return true; }
  geste(id, g) { const c = this.chasseur(id); if (!c || !c.gestes) return; if (c.coince) { c.bloque = Math.max(0, c.bloque - ({ tape: TRAQUE.demele, secoue: TRAQUE.secousse }[g] || 0)); return; } if (g === 'tape' && !c.bloque && !this.frapper(c) && c.vise !== null && c.charge >= this.faut(c)) this.prendre(c, this.cible(c.vise)); }
  aller(id, x, z) { const p = this.petit(id); if (!p || p.etat !== 'libre') return; p.chemin = this.route(p, { x, z }); }
  // Les petits longent les murs sans y entrer ; la Bête, plus large, garde ses distances et ne passe pas sous les meubles.
  route(p, vers) { return this.plan.chemin(p, vers, (i) => this.plan.marche(i)); }
  routeBete(vers) { return this.plan.chemin(this.bete, vers, (i) => this.plan.large(i)); }
  cache(p) { return this.plan.codeEn(p.x, p.z) === MEUBLE; }
  marcher(e, v, dt) { let r = v * dt; while (e.chemin && e.chemin.length && r > 0) { const c = e.chemin[0], d = dist(e, c); if (d <= r) { e.x = c.x; e.z = c.z; r -= d; e.chemin.shift(); } else { e.x += (c.x - e.x) / d * r; e.z += (c.z - e.z) / d * r; r = 0; } } if (e.chemin && !e.chemin.length) e.chemin = null; }
  // Le viseur est-il sur ce petit ? La distance, l'écart, et rien entre les deux.
  dansLeFilet(c, p) {
    const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); if (d > TRAQUE.portee || d < 0.25) return false;
    if (angle(c, p) > Math.max(6, Math.atan(TRAQUE.rate / d) * 57.3)) return false;
    if (this.plan.mur(c, p)) return false; // ni le lidar ni un petit qui gratte ne font voir à travers un mur
    return p.gratte || (c.vu !== undefined ? c.vu === p.id : !this.cache(p) && this.plan.voit(c, p));
  }
  pas(dt) {
    if (this.fini) return; this.t += dt; if (this.t >= this.duree) { this.fini = true; return; }
    for (const p of this.cibles()) this.plan.tenir(p, (i) => this.plan.marche(i)); this.plan.tenir(this.bete, (i) => this.plan.large(i));
    for (const c of this.chasseurs) if (c.ia) this.penserChasseur(c, dt);
    for (const p of this.petits) this.vivre(p, dt);
    for (const c of this.chasseurs) this.viser(c, dt);
    this.roder(dt); this.dorer(dt);
    // Les croquettes tombent à un rythme fixe par petit : à plusieurs on se les dispute, sans que la moyenne change.
    this.semis += dt * this.petits.length / TRAQUE.semis; if (this.semis >= 1) { this.semis--; if (this.croquettes.length < this.petits.length + 3) this.semer(); }
  }
  // Le petit doré traverse la pièce une fois, vite, sans jamais se cacher. La croquette dorée tombe en même temps.
  dorer(dt) {
    if (this.doreA !== null && this.t >= this.doreA) { this.doreA = null; this.dore = { ...this.plan.auHasard((c) => this.chasseurs.every((h) => dist(h, c) > 1.8)), id: 'or', y: 0.15, etat: 'libre', chemin: null, reste: 15 }; this.semer(true); this.ev.push(['or']); }
    const p = this.dore; if (!p) return; p.reste -= dt; if (p.reste <= 0) { this.dore = null; return; }
    if (!p.chemin) { const i = new Set(this.plan.libres()); p.chemin = this.plan.chemin(p, this.plan.auHasard(), (k) => i.has(k)); } this.marcher(p, TRAQUE.vitesse * 1.35, dt);
  }
  vivre(p, dt) {
    if (p.etat === 'nid') { p.attend -= dt; if (p.attend <= 0) { Object.assign(p, this.plan.auHasard((c) => this.chasseurs.every((h) => dist(h, c) > 2)), { etat: 'libre', chemin: null, abri: 0, gratte: false }); this.ev.push(['sort', p.id]); } return; }
    if (p.ia) this.penserPetit(p, dt); this.marcher(p, TRAQUE.vitesse, dt);
    // Sous un meuble on est à l'abri, mais pas longtemps : après, ça gratte, et tout le monde le voit à travers.
    if (this.cache(p)) { p.abri += dt; if (p.abri > TRAQUE.abri && !p.gratte) { p.gratte = true; this.ev.push(['gratte', p.id]); } } else { p.abri = Math.max(0, p.abri - dt * 1.5); if (p.abri < TRAQUE.abri / 2) p.gratte = false; }
    const q = this.croquettes.find((x) => dist(x, p) < 0.28);
    if (q) { p.mange += dt; if (p.mange >= TRAQUE.manger) { p.mange = 0; p.points += q.or ? TRAQUE.or : TRAQUE.croquette; p.repas++; this.croquettes.splice(this.croquettes.indexOf(q), 1); this.ev.push(['miam', p.id]); } } else p.mange = 0;
  }
  viser(c, dt) {
    c.bloque = Math.max(0, c.bloque - dt); if (!c.bloque) c.coince = false; if (!c.pose || c.bloque || this.t - c.tP > 1.5 && !c.ia) { c.vise = null; c.charge = 0; return; }
    const l = this.cibles().filter((p) => p.etat === 'libre' && this.dansLeFilet(c, p)).sort((a, b) => (b.id === c.vise) - (a.id === c.vise) || angle(c, a) - angle(c, b)), p = l[0];
    if (!p) { c.charge = Math.max(0, c.charge - dt * 1.5); if (!c.charge) c.vise = null; return; }
    if (c.vise !== p.id) { c.vise = p.id; c.charge = 0; } c.charge = Math.min(c.charge + dt, this.faut(c) + 0.3);
    if (c.charge >= this.faut(c) && !c.gestes) this.prendre(c, p);
  }
  prendre(c, p) {
    if (!p || p.etat !== 'libre') return;
    c.charge = 0; c.vise = null; c.bloque = TRAQUE.recharge; if (p === this.dore) { c.points += TRAQUE.or; c.prises++; this.dore = null; this.ev.push(['prisor', c.id]); return; } c.points += TRAQUE.prise; c.prises++; p.points = Math.max(0, p.points - TRAQUE.volee); p.prises++; Object.assign(p, { etat: 'nid', attend: TRAQUE.nid, chemin: null, mange: 0 }); this.ev.push(['pris', p.id, c.id]);
  }
  // La Bête s'en prend au meneur. Elle gronde d'abord : il suffit de se tourner vers elle, sans bouger les pieds.
  roder(dt) {
    const b = this.bete; b.t -= dt;
    if (b.etat === 'rode') {
      if (b.t <= 0) { const l = this.chasseurs.filter((c) => c.pose && !c.bloque); if (!l.length) { b.t = 2; return; } const m = Math.max(...l.map((c) => c.points)), k = l.filter((c) => c.points >= m - 1); b.proie = k[Math.floor(Math.random() * k.length)].id; b.etat = 'approche'; b.t = 7; b.chemin = null; }
      else if (!b.chemin) b.chemin = this.routeBete(this.plan.auHasard((p) => this.plan.large(this.plan.case(p.x, p.z))));
      return this.marcher(b, TRAQUE.bete * 0.6, dt);
    }
    // Sonnée, elle ne bouge plus. Les joueurs IA et les applications sans gestes tapent tout seuls, deux fois par seconde.
    if (b.etat === 'sonne') {
      for (const c of this.chasseurs) if ((c.ia || !c.gestes) && Math.random() < 2 * dt) this.frapper(c);
      if (b.vie <= 0) { for (const c of this.chasseurs) if ((b.coups[c.id] || 0) >= TRAQUE.portion) { c.points += TRAQUE.assomme; c.assommes = (c.assommes || 0) + 1; } this.ev.push(['assomme', ...this.chasseurs.filter((c) => (b.coups[c.id] || 0) >= TRAQUE.portion).map((c) => c.id)]); } else if (b.t > 0) return;
      return this.repartir();
    }
    const c = this.chasseur(b.proie); if (!c || !c.pose) { b.etat = 'rode'; b.t = 3; return; }
    if (b.etat === 'approche') {
      // Dans le dos si possible, à bonne distance : jamais collée au joueur.
      if (!b.chemin) { const but = this.plan.auHasard((p) => { const d = dist(p, c); return d > 1.3 && d < 2.6 && this.plan.large(this.plan.case(p.x, p.z)) && (p.x - c.x) * c.dx + (p.z - c.z) * c.dz < 0 && !this.plan.mur(p, c); }); b.chemin = this.routeBete(but); if (!b.chemin) return this.renoncer(); }
      this.marcher(b, TRAQUE.bete * 1.8, dt); if (!b.chemin || b.t <= 0) { if (this.plan.mur(b, c)) return this.renoncer(); b.etat = 'gronde'; b.t = TRAQUE.alerte; b.face = 0; b.chemin = null; this.ev.push(['gronde', c.id]); } return;
    }
    // Un joueur passé derrière un mur pendant qu'elle gronde : ni griffe ni point.
    if (this.plan.mur(b, c)) { if (b.t <= 0) this.renoncer(); return; }
    if (angle(c, { x: b.x, y: 0.6, z: b.z }) < 24) b.face += dt;
    if (b.face >= 0.5) { c.points += TRAQUE.repousse; c.repousses++; this.ev.push(['repousse', c.id]); Object.assign(b, { etat: 'sonne', t: TRAQUE.sonne, vie: TRAQUE.vie + 3 * (this.chasseurs.length - 1), coups: {}, chemin: null }); return; }
    else if (b.t <= 0) { c.points = Math.max(0, c.points - TRAQUE.griffe); c.griffures++; c.coince = c.gestes; c.bloque = c.gestes ? TRAQUE.coince : TRAQUE.bloque; this.ev.push(['griffe', c.id]); }
    else return;
    this.repartir();
  }
  // Un mur la sépare de sa proie : pas de griffe à travers. Elle tentera sa chance ailleurs.
  renoncer() { Object.assign(this.bete, { etat: 'rode', proie: null, chemin: null, t: 3 }); }
  // Enragée, elle revient deux fois plus vite.
  repartir() { Object.assign(this.bete, { etat: 'rode', proie: null, t: (9 + Math.random() * 6) * (this.ambiance === 'rage' ? 0.5 : 1) }); }

  // ---------- l'ordinateur ----------
  penserPetit(p, dt) {
    p.pense = (p.pense || 0) - dt; if (p.pense > 0) return; p.pense = 0.35 + Math.random() * 0.4;
    const vise = this.chasseurs.some((c) => c.vise === p.id && c.charge > 0.15);
    if (vise && !this.cache(p) && Math.random() < 0.85) { const i = this.plan.proche(p.x, p.z, (k) => this.plan.code[k] === MEUBLE && this.plan.passe(k), 14); if (i >= 0) { p.chemin = this.route(p, this.plan.centre(i)); p.pense = 1; return; } }
    if (this.cache(p) && !p.gratte && !p.chemin && p.abri < 2.5 && this.chasseurs.some((c) => dist(c, p) < 2.5)) return;
    if (p.mange || p.chemin && !vise) return;
    const l = this.croquettes.map((q) => ({ q, v: dist(p, q) + this.chasseurs.reduce((s, c) => s + Math.max(0, 1.8 - dist(c, q)), 0) + Math.random() })).sort((a, b) => a.v - b.v)[0]; if (l) p.chemin = this.route(p, l.q);
  }
  // Un chasseur imaginaire : il marche doucement, tourne la tête à une vitesse humaine, et vise avec un léger tremblement.
  penserChasseur(c, dt) {
    c.tP = this.t; c.pense = (c.pense || 0) - dt; const B = this.bete, menace = B.etat === 'gronde' && B.proie === c.id;
    if (menace && c.sent === undefined) c.sent = Math.random() < 0.55 ? 0.5 + Math.random() * 0.5 : 9; if (!menace) c.sent = undefined; else c.sent -= dt;
    const sonnee = B.etat === 'sonne' && dist(B, c) < 5, vues = this.cibles().filter((p) => p.etat === 'libre' && (p.gratte || !this.cache(p) && this.plan.voit(c, p) || p.id === 'or') && dist(p, c) < 5).sort((a, b) => dist(a, c) - dist(b, c)); let but = this.cible(c.but);
    if (c.pense <= 0 || !but || but.etat !== 'libre') { c.pense = 1 + Math.random(); but = vues[0] || null; c.but = but && but.id; if (!but && !c.chemin) c.chemin = this.plan.chemin(c, this.plan.auHasard(), (i) => this.libre(i)); }
    if (but && dist(but, c) > 2.2) { if (!c.chemin || Math.random() < dt) c.chemin = this.plan.chemin(c, but, (i) => this.libre(i)); } else if (but) c.chemin = null;
    this.marcher(c, 0.7, dt); const cible = sonnee || menace && c.sent <= 0 ? { x: B.x, y: 0.6, z: B.z } : but && vues.includes(but) ? but : c.chemin && c.chemin.length ? { ...c.chemin[Math.min(3, c.chemin.length - 1)], y: 0.8 } : null; if (!cible) return;
    const d = Math.hypot(cible.x - c.x, cible.y - c.y, cible.z - c.z) || 1, v = [cible.x - c.x, cible.y - c.y, cible.z - c.z].map((q) => q / d + (Math.random() - 0.5) * 0.12), a = angle(c, cible), u = Math.min(1, 130 * dt / Math.max(1, a)); // 130° par seconde
    c.dx += (v[0] - c.dx) * u; c.dy += (v[1] - c.dy) * u; c.dz += (v[2] - c.dz) * u; const n = Math.hypot(c.dx, c.dy, c.dz) || 1; c.dx /= n; c.dy /= n; c.dz /= n;
  }
  libre(i) { if (this.debout !== this.plan.version) { this.debout = this.plan.version; this.sols = new Set(this.plan.libres()); } return this.sols.has(i); }
}
