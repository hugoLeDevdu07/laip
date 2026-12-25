// Le Trésor : quelqu'un cache un coffre dans le vrai salon, et un faux coffre plein de dents. Les autres cherchent, avec un détecteur sur l'iPhone,
// ou en creusant sur le plan depuis leur téléphone. Tout se juge au temps mis pour trouver.
// Un fantôme brouille les détecteurs là où le cacheur l'envoie : près du coffre il le protège, mais il le trahit aussi. Deux parchemins montrent la direction du vrai.
import { dist, INCONNU, MEUBLE, MUR, SOL } from './ar-plan.js';
import { partage } from './equilibre.js';

export const TRESOR = {
  ouvrir: 1, main: 1.2, angle: 16,  // rester une seconde à portée de main, le téléphone vers le coffre
  apparait: 1.7,                    // le coffre se montre à cette distance : avant, seul le détecteur parle
  pelle: 0.7, rate: 3, piege: 5,   // au plan : rayon d'un coup de pelle, attente après un trou vide, attente quand le faux coffre mord
  machoire: 9, lache: 0.16, secousse: 0.25, // à l'iPhone : cinq tapes forcent un coffre (une seconde aussi) ; on tape pour qu'il lâche : à cinq tapes par seconde, 9 / (1 + 5 × 0,16) = 5 secondes, comme `piege`. `secousse` : les applications d'avant
  effort: { coups: 0.2, sable: 0.2, roue: 0.34 }, // trois serrures, la même pour les deux coffres et pour tous : cinq tapes, cinq tapes dans le sable, ou trois crans en tournant le téléphone
  fantome: 1.3, allure: 0.9, arrivee: 5, peurs: 4, fuite: 8, voix: 2.5, // il brouille à 1,3 m ; quatre tapes à moins de 2,5 m le font fuir huit secondes
  parchemin: 0.8, ecart: 18,        // on lit un parchemin à cette distance ; sa flèche se trompe de 18 degrés au plus
  plafond: 1.3,                     // jamais plus haut : personne ne doit grimper
};
export const CHALEURS = [0.9, 1.7, 2.6, 3.8]; // brûlant, chaud, tiède, froid, puis glacial
export const BROUILLE = 5; // un fantôme passe : le détecteur ne dit plus rien
// On ne secoue plus : cela décale le repère de la caméra. Les applications d'avant l'envoient encore pour le sable.
const GESTES = { coups: ['tape'], sable: ['tape', 'secoue'], roue: ['cran'] };
export const chaleur = (d) => { const k = CHALEURS.findIndex((v) => d <= v); return k < 0 ? 4 : k; };
// Chercheurs : les points de leur place (4 au premier, 0 au dernier, 2 en moyenne), et rien pour qui n'a pas trouvé. Seul contre le coffre : selon le temps.
// Cacheur : 0 si on trouve tout de suite, 4 s'il tient tout le temps, et 2 quand chacun met son temps habituel (`HABITUDE`, mesuré par outils/ar-mesures.js).
export const HABITUDE = { iphone: 15, plan: 23 };
const tenu = (t, duree, ar) => 4 * (Math.min(duree, t ?? duree) / duree) ** (Math.log(0.5) / Math.log((ar ? HABITUDE.iphone : HABITUDE.plan) / duree));
export function compterTresor(temps, duree, iphones = []) {
  const ids = Object.keys(temps), pts = {}, trouve = ids.filter((i) => temps[i] !== null);
  for (const i of ids) { if (temps[i] === null) { pts[i] = 0; continue; } if (ids.length === 1) { pts[i] = Math.max(1, Math.round(4 * (1 - temps[i] / duree))); continue; } const place = 1 + trouve.filter((k) => temps[k] < temps[i]).length, ex = trouve.filter((k) => temps[k] === temps[i]).length; pts[i] = Math.max(1, Math.round(partage(place, ex, ids.length))); }
  return { pts, cacheur: Math.round(ids.reduce((s, i) => s + tenu(temps[i], duree, iphones.includes(i)), 0) / Math.max(1, ids.length)) };
}

export class Tresor {
  constructor({ plan, cacheur, chercheurs, duree = 50, cache = 40, serrure = 'coups' }) {
    Object.assign(this, { plan, cacheur, duree, serrure, dureeCache: cache, t: 0, etape: 'cache', ev: [], fini: false, coffre: null, faux: null, trous: [], parchemins: [], fantome: { x: 0, z: 0, va: null, la: false, attend: TRESOR.arrivee, peur: 0, pense: 0 } });
    this.chercheurs = chercheurs.map((c) => ({ ...plan.auHasard(), id: c.id, ia: !!c.ia, ar: !!c.ar, gestes: !!c.gestes, serrures: !!c.serrures, coups: 0, lus: [], force: null, y: 1.4, dx: 0, dy: -0.3, dz: 1, tP: -9, pose: !!c.ia, tient: 0, bloque: 0, trouve: null, mordu: false, traces: [], tT: 0 }));
    this.porteur = { x: 0, z: 1.5, y: 1.4, dx: 0, dy: -0.3, dz: 1, pose: false };
    if (!cacheur || cacheur.ia) this.auto = 2.5;
  }
  chercheur(id) { return this.chercheurs.find((c) => c.id === id); }
  placer(id, x, y, z, dx, dy, dz) { const c = this.cacheur && this.cacheur.id === id ? this.porteur : this.chercheur(id); if (c) Object.assign(c, { x, y, z, dx, dy, dz, tP: this.t, pose: true }); }
// Une application d'avant les serrures n'a que les tapes.
  serrureDe(c) { return c.serrures ? this.serrure : 'coups'; }
  geste(id, g) {
    const c = this.chercheur(id); if (!c || !c.gestes || this.etape !== 'cherche' || c.trouve !== null) return;
    if (c.bloque) { c.bloque = Math.max(0, c.bloque - ({ tape: TRESOR.lache, secoue: TRESOR.secousse }[g] || 0)); return; }
    if (GESTES[this.serrureDe(c)].includes(g)) c.coups = Math.min(3, c.coups + 1); if (g === 'tape' && !c.force && this.voitFantome(c)) this.effrayer(c, 1);
  }
  voitFantome(c) { const f = this.fantome; return f.la && dist(f, c) <= TRESOR.voix && !this.plan.mur(c, f) && this.regarde(c, { x: f.x, y: 0.75, z: f.z }, 24); }
  effrayer(c, n) { const f = this.fantome; f.peur += n; if (f.peur < TRESOR.peurs) return this.ev.push(['bouh', c.id]); Object.assign(f, { la: false, attend: TRESOR.fuite, peur: 0, va: null }); this.ev.push(['fuit', c.id]); }
  brouille(p) { return this.fantome.la && dist(this.fantome, p) <= TRESOR.fantome; }
  // Le cacheur dirige le fantôme, depuis la pièce ou depuis le plan.
  hanter(id, x, z) { if (this.etape === 'cherche' && this.cacheur && this.cacheur.id === id && this.plan.codeEn(x, z) !== INCONNU) this.fantome.va = { x, z }; }
  // Il survole les meubles bas et contourne les murs, comme tout le monde.
  vole(i) { return this.plan.marche(i) && this.plan.haut[i] <= 6; }
  flotter(dt) {
    const f = this.fantome; if (!f.la) { f.attend -= dt; if (f.attend > 0) return; const p = this.plan.auHasard((c) => dist(c, this.coffre) > 1.5); Object.assign(f, { x: p.x, z: p.z, la: true, va: null, chemin: null, pense: 0 }); this.ev.push(['fantome']); }
    // L'ordinateur le poste une fois sur deux près du vrai coffre : sa présence n'apprend rien de sûr.
    if (this.auto !== undefined && (f.pense -= dt) <= 0) { f.pense = 5 + Math.random() * 4; f.va = Math.random() < 0.5 ? { x: this.coffre.x + Math.random() - 0.5, z: this.coffre.z + Math.random() - 0.5 } : this.plan.auHasard(); }
    const ok = (i) => this.vole(i); this.plan.tenir(f, ok); if (f.va && (f.vers !== f.va || !f.chemin)) { f.vers = f.va; f.chemin = this.plan.chemin(f, f.va, ok); if (!f.chemin) f.va = null; }
    let a = TRESOR.allure * dt; while (f.va && a > 0) { const q = f.chemin[0], d = dist(f, q); if (d <= a) { f.x = q.x; f.z = q.z; a -= d; f.chemin.shift(); if (!f.chemin.length) f.va = f.chemin = null; } else { f.x += (q.x - f.x) / d * a; f.z += (q.z - f.z) / d * a; a = 0; } }
    f.peur = Math.max(0, f.peur - dt * 0.5);
  }
  // Chacun peut lire chaque parchemin une fois : le premier arrivé ne prive pas les autres.
  lire(c, p) { const n = this.parchemins.findIndex((q, i) => !c.lus.some((l) => l.n === i) && dist(q, p) <= TRESOR.parchemin); if (n < 0) return false; const q = this.parchemins[n]; c.lus.push({ n, x: q.x, z: q.z, a: q.a, t: this.t }); this.ev.push(['lu', c.id]); return true; }
  // Où l'on a le droit de poser : une case connue, pas dans un mur, à hauteur de main. Renvoie le point, ou la raison du refus.
  valable(x, z, y) {
    const c = this.plan.codeEn(x, z); if (![x, z].every(Number.isFinite)) return 'Vise le sol ou un meuble.'; if (c === INCONNU) return 'Cet endroit n’est pas sur le plan.'; if (c === MUR) return 'Pas dans un mur.';
    const h = Number.isFinite(y) ? Math.max(0, y) : this.plan.hauteur(x, z); if (h > TRESOR.plafond) return 'Trop haut : personne ne doit grimper.';
    if (this.coffre && dist(this.coffre, { x, z }) < 1) return 'Trop près du vrai coffre : au moins un mètre.';
    return { x, y: h, z };
  }
  poser(id, x, z, y) {
    if (this.etape !== 'cache' || !this.cacheur || this.cacheur.id !== id) return null; const p = this.valable(x, z, y); if (typeof p === 'string') return p;
    if (!this.coffre) { this.coffre = p; this.ev.push(['pose', 1]); } else { this.faux = p; this.ev.push(['pose', 2]); this.ouvrirLaChasse(); } return null;
  }
  completer() { for (const k of ['coffre', 'faux']) if (!this[k]) { let p = 'x'; for (let e = 0; e < 200 && typeof p === 'string'; e++) { const i = Math.floor(Math.random() * this.plan.code.length); if (!this.plan.passe(i)) continue; const c = this.plan.centre(i); if (e < 100 && this.chercheurs.some((x) => x.ar && x.pose && dist(x, c) < 2)) continue; // pas aux pieds d'un chercheur
      p = this.atteignable(c) ? this.valable(c.x, c.z) : 'x'; } this[k] = typeof p === 'string' ? { ...this.plan.auHasard((c) => !this.coffre || dist(c, this.coffre) > 1), y: 0 } : p; } }
  atteignable(c) { return this.plan.libres().some((i) => dist(this.plan.centre(i), c) < TRESOR.main * 0.7 && !this.plan.mur(this.plan.centre(i), c)); }
  ouvrirLaChasse() { this.completer(); this.etape = 'cherche'; this.t = 0;
    for (let k = 0; k < 2; k++) { const p = this.plan.auHasard((c) => dist(c, this.coffre) > 1.8 && dist(c, this.faux) > 1 && this.parchemins.every((q) => dist(q, c) > 1.5)); this.parchemins.push({ x: p.x, z: p.z, a: Math.atan2(this.coffre.x - p.x, this.coffre.z - p.z) + (Math.random() * 2 - 1) * TRESOR.ecart / 57.3 }); }
     for (const c of this.chercheurs) c.tP = c.pose && !c.ia ? 0 : -9; this.ev.push(['chasse']); }
  proche(p) { return Math.min(dist(p, this.coffre), dist(p, this.faux)); }
  pas(dt) {
    if (this.fini) return; this.t += dt;
    if (this.etape === 'cache') { if (this.auto !== undefined && this.t > this.auto || this.t >= this.dureeCache) this.ouvrirLaChasse(); return; }
    this.flotter(dt);
    for (const c of this.chercheurs) {
      c.bloque = Math.max(0, c.bloque - dt); if (c.trouve !== null) continue;
      if (!c.ar) { if (c.ia) this.creuserIA(c, dt); continue; }
      if (c.ia) this.marcherIA(c, dt); if (!c.pose) continue;
      if (this.t - c.tT > 0.8) { c.tT = this.t; c.traces.push([Math.round(c.x * 100), Math.round(c.z * 100), this.brouille(c) ? BROUILLE : chaleur(this.proche(c))]); if (c.traces.length > 60) c.traces.shift(); }
      if (!c.force) this.lire(c, c);
      if (c.bloque) { c.tient = 0; c.coups = 0; c.force = null; continue; }
      const k = [this.coffre, c.mordu ? null : this.faux].filter(Boolean).find((q) => dist(q, c) <= TRESOR.main && this.regarde(c, q) && !this.plan.mur(c, q)) || (c.gestes && c.force && dist(c.force, c) <= TRESOR.main ? c.force : null);
      // Taper ou tourner le téléphone fait perdre la visée : tant qu'on reste devant le coffre, la serrure tient. Sinon l'effort se perd peu à peu.
      if (!k || c.force && c.force !== k) { c.tient = c.gestes && !k ? Math.max(0, c.tient - dt * 0.7) : 0; c.coups = 0; if (k || !c.tient) c.force = null; continue; }
      c.force = k; c.tient += c.gestes ? c.coups * TRESOR.effort[this.serrureDe(c)] : dt; c.coups = 0; if (c.tient >= TRESOR.ouvrir - 1e-6) { c.tient = 0; c.force = null; this.ouvrir(c, k); }
    }
    if (this.t >= this.duree || this.chercheurs.every((c) => c.trouve !== null)) { this.fini = true; }
  }
  regarde(c, q, large = TRESOR.angle) { const v = [q.x - c.x, q.y + 0.15 - c.y, q.z - c.z], d = Math.hypot(...v) || 1; return Math.acos(Math.max(-1, Math.min(1, (v[0] * c.dx + v[1] * c.dy + v[2] * c.dz) / d))) * 57.3 < large + 14 * Math.max(0, 1 - d); }
  ouvrir(c, k) {
    if (k === this.faux) { c.mordu = true; c.bloque = c.gestes ? TRESOR.machoire : TRESOR.piege; this.ev.push(['mordu', c.id]); return; }
    c.trouve = Math.round(this.t * 10) / 10; this.ev.push(['trouve', c.id, this.chercheurs.filter((x) => x.trouve !== null).length]);
  }
  // Un coup de pelle sur le plan. Un trou vide dit tout de même s'il fait chaud : on peut chercher sans iPhone.
  creuser(id, x, z) {
    const c = this.chercheur(id); if (this.etape !== 'cherche' || !c || c.ar || c.trouve !== null || c.bloque || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const p = { x, z }; if (dist(p, this.coffre) <= TRESOR.pelle) return this.ouvrir(c, this.coffre); if (!c.mordu && dist(p, this.faux) <= TRESOR.pelle) return this.ouvrir(c, this.faux);
    if (this.fantome.la && dist(p, this.fantome) <= TRESOR.pelle) this.effrayer(c, TRESOR.peurs); this.lire(c, p);
    c.bloque = TRESOR.rate; const k = this.brouille(p) ? BROUILLE : chaleur(this.proche(p)); this.trous.push([Math.round(x * 100), Math.round(z * 100), k, c.id]); this.ev.push(['trou', c.id, k]);
  }
  bilan() { return compterTresor(Object.fromEntries(this.chercheurs.map((c) => [c.id, c.trouve])), this.duree, this.chercheurs.filter((c) => c.ar).map((c) => String(c.id))); }

  // ---------- l'ordinateur ----------
  // Tous les indices connus : chaque endroit où l'on a mesuré une chaleur élimine une partie de la pièce.
  soupcons(c) {
    // Un marcheur ne se souvient que de ses dernières mesures ; celui qui regarde le plan les voit toutes.
    const l = c.ar ? c.traces.slice(-5) : [...this.trous, ...this.chercheurs.filter((x) => x.ar).flatMap((x) => x.traces)], ok = [];
    for (let i = 0; i < this.plan.code.length; i++) if ([SOL, MEUBLE].includes(this.plan.code[i]) && this.plan.haut[i] / 10 <= TRESOR.plafond) { const p = this.plan.centre(i); let faux = 0; for (const [x, z, k] of l) { const d = dist(p, { x: x / 100, z: z / 100 }); if (k > 0 && d < CHALEURS[k - 1] - 0.15) faux++; } if (!faux && !(c.mordu && dist(p, this.faux) < 0.8) && c.lus.every((q) => dist(p, q) < 0.3 || Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - q.x, p.z - q.z) - q.a), Math.cos(Math.atan2(p.x - q.x, p.z - q.z) - q.a))) < 0.45)) ok.push(p); }
    return ok;
  }
  creuserIA(c, dt) { if (c.bloque) { c.reflechit = 1 + Math.random() * 2; return; } c.reflechit = (c.reflechit ?? 3 + Math.random() * 4) - dt; if (c.reflechit > 0) return; const l = this.soupcons(c), q = this.nonLu(c), p = q && l.length > 20 && Math.random() < 0.5 ? q : l[Math.floor(Math.random() * l.length)] || this.plan.auHasard(); this.creuser(c.id, p.x, p.z); }
  nonLu(c) { return this.parchemins.filter((q, i) => !c.lus.some((l) => l.n === i)).sort((a, b) => dist(a, c) - dist(b, c))[0]; }
  marcherIA(c, dt) {
    c.tP = this.t; if (c.bloque) return; const vu = [c.mordu ? null : this.faux, this.coffre].filter((q) => q && dist(q, c) < TRESOR.apparait).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (!c.chemin || vu && !c.sur) { const l = vu ? null : this.soupcons(c), q = !vu && this.nonLu(c), but = vu || (q && dist(q, c) < 2.5 && l.length > 20 ? q : null) || l[Math.floor(Math.random() * l.length)] || this.plan.auHasard(); c.sur = !!vu; if (!vu && Math.random() < 0.6) c.arret = 1 + Math.random() * 3; const z = new Set(this.plan.libres()); c.chemin = this.plan.chemin(c, but, (i) => z.has(i)); }
    c.arret = Math.max(0, (c.arret || 0) - dt); let r = c.arret ? 0 : 0.55 * dt; while (c.chemin && c.chemin.length && r > 0) { const q = c.chemin[0], d = dist(c, q); if (d <= r) { c.x = q.x; c.z = q.z; r -= d; c.chemin.shift(); } else { c.x += (q.x - c.x) / d * r; c.z += (q.z - c.z) / d * r; r = 0; } } if (c.chemin && !c.chemin.length) { c.chemin = null; c.sur = false; }
    const q = vu || (c.chemin && c.chemin[2]) || null; if (q) { const v = [q.x - c.x, (q.y ?? 0.5) - c.y, q.z - c.z], d = Math.hypot(...v) || 1; c.dx += (v[0] / d - c.dx) * 0.3; c.dy += (v[1] / d - c.dy) * 0.3; c.dz += (v[2] / d - c.dz) * 0.3; const n = Math.hypot(c.dx, c.dy, c.dz) || 1; c.dx /= n; c.dy /= n; c.dz /= n; }
  }
}
