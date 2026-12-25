// La Coquille d'Or, les mini-jeux, sans réseau : la physique, les règles et les joueurs IA. Les lieux et les mesures sont dans public/coquille-jeux.js.
// Tout le monde joue en même temps et à la même épreuve. note(g) fait la place, et elle seule ; texte(g) dit la même chose avec des mots.
import '../public/coquille-ile.js';
import '../public/coquille-jeux.js';
const I = globalThis.CoquilleIle, J = globalThis.CoquilleJeux, borne = I.borne, PI = Math.PI, PAS = 1 / 40, c2 = (x) => Math.round(x * 100);
const num = (x, a, b) => (typeof x === 'number' && Number.isFinite(x) ? borne(x, a, b) : null), pl = (n, m) => `${n} ${m}${n >= 2 || n <= -2 ? 's' : ''}`, dix = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
export const CORPS = { r: 0.55, v: 4.9, a: 42, saut: 6.6, g: 18, charge: 10.5, dure: 0.24, repos: 1.15, sonne: 0.75 };

// Ce que le joueur voyait en appuyant : l'écran a un peu de retard sur le PC. On juge son geste à l'heure de son image, dans la limite de 0,3 s.
const retard = (t, h) => { const x = num(h, 0, 1e6); return x === null ? 0 : borne(t - x, 0, 0.3); };

class Jeu {
  // joueurs : [{ id, niveau, ia() }]
  constructor({ joueurs, graine, hasard = Math.random }) {
    this.graine = graine ?? 1 + Math.floor(Math.random() * 1e9); this.h = hasard; this.t = 0; this.reste = 0; this.fini = false; this.ev = []; this.n = joueurs.length; this.duree = J.JEUX[this.type].duree; this.sorties = 0;
    this.g = joueurs.map((j, k) => ({ id: j.id, k, niveau: j.niveau ?? 0.5, ia: j.ia || (() => true), mx: 0, mz: 0, a: false, vif: true, temps: null, score: 0, bot: { t: 0, x: 0, z: 0, d: (this.h() - 0.5) } })); const l = I.melanger(this.g.map((g) => g.k), this.h); for (const g of this.g) g.place = l[g.k]; this.tourne = this.h() * PI * 2; this.ouvrir();
  }
  get type() { return this.constructor.type; }
  ouvrir() {} de(id) { return this.g.find((g) => g.id === id); }
  geste(g, v) { if (!v || typeof v !== 'object' || this.fini) return; this.recevoir(g, v); }
  recevoir(g, v) { const x = num(v.x, -1, 1), z = num(v.z, -1, 1); if (x !== null && z !== null) { const l = Math.max(1, Math.hypot(x, z)); g.mx = x / l; g.mz = z / l; } if (v.a === 1) g.a = true; }
  pas(dt) { for (this.reste += dt; this.reste >= PAS - 1e-9 && !this.fini; this.reste -= PAS) { this.t += PAS; for (const g of this.g) if (g.vif && g.ia()) this.penser(g, PAS); this.battre(PAS); for (const g of this.g) g.a = false; if (this.t >= this.duree) this.fini = true; } }
  // Un robot décide quelques fois par seconde, jamais à chaque image : plus il est adroit, plus il est vif et précis.
  penser(g, dt) { if ((g.bot.t -= dt) > 0) return; g.bot.t = I.mix(0.32, 0.1, g.niveau) * (0.7 + this.h() * 0.6); this.jouer(g); }
  bruit(g, x) { return (this.h() + this.h() - 1) * x * (1.25 - g.niveau); }
  note(g) { return g.score; } trame() { return { g: this.g.map((g) => this.un(g)), ...this.plus() }; } plus() { return {}; }
  // Éliminé : son temps est sa note. Le jeu s'arrête quand il n'en reste qu'un.
  sortir(g, par = null) { if (!g.vif) return; g.vif = false; g.temps = this.t; this.sorties++; this.ev.push(['dehors', g.id, par]); }
  survie() { if (this.n > 1 && this.g.filter((g) => g.vif).length < 2 && this.finA === undefined) this.finA = this.t + 1.1; if (this.finA !== undefined && this.t >= this.finA) this.fini = true; }
}

// ---------- les jeux où l'on se déplace : un corps rond, qui marche, saute, charge et roule quand on le bouscule ----------
class Arene extends Jeu {
  ouvrir() { const r = this.depart(); this.g.forEach((g, k) => { const a = g.place / this.n * PI * 2 + this.tourne; void k; Object.assign(g, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0, vx: 0, vz: 0, vy: 0, sol: true, sonne: 0, charge: 0, repos: 0, face: a + PI, par: null, parA: -9, mis: 0 }); }); this.monter(); }
  depart() { return 3; } monter() {} vitesse() { return CORPS.v; } derive() { return [0, 0]; } sauteur() { return false; }
  corps(g, dt) {
    const [dx, dz] = this.derive(g); g.repos = Math.max(0, g.repos - dt); g.sonne = Math.max(0, g.sonne - dt);
    if (g.a && !g.sonne && g.vif) { if (this.sauteur()) { if (g.sol) { g.vy = CORPS.saut; g.sol = false; this.ev.push(['saut', g.id]); } else g.tamp = this.t; } else if (!g.repos) { const l = Math.hypot(g.mx, g.mz), a = l > 0.2 ? Math.atan2(g.mx, g.mz) : g.face; g.face = a; g.charge = CORPS.dure; g.repos = CORPS.repos; g.vx = Math.sin(a) * CORPS.charge; g.vz = Math.cos(a) * CORPS.charge; this.ev.push(['charge', g.id]); } }
    if (this.sauteur() && g.sol && g.tamp > this.t - 0.12 && !g.sonne) { g.tamp = -9; g.vy = CORPS.saut; g.sol = false; this.ev.push(['saut', g.id]); } // un saut demandé un rien trop tôt part à l'atterrissage
    if (g.charge > 0) g.charge -= dt; else if (g.sonne > 0) { const f = Math.exp(-dt * 1.9); g.vx *= f; g.vz *= f; } else { const V = this.vitesse(g), ax = g.mx * V - g.vx, az = g.mz * V - g.vz, l = Math.hypot(ax, az), m = CORPS.a * (g.sol ? 1 : 0.55) * dt, k = l > m ? m / l : 1; g.vx += ax * k; g.vz += az * k; if (Math.hypot(g.mx, g.mz) > 0.2) g.face = Math.atan2(g.mx, g.mz); }
    g.x += (g.vx + dx) * dt; g.z += (g.vz + dz) * dt; if (!g.sol || g.y > 0) { g.vy -= CORPS.g * dt; g.y += g.vy * dt; if (g.y <= 0 && this.porte(g)) { g.y = 0; g.vy = 0; g.sol = true; } } else if (!this.porte(g)) { g.sol = false; }
  }
  porte() { return true; }
  chocs() {
    const G = this.g.filter((g) => g.vif && g.y > -0.4); for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const a = G[i], b = G[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3, m = CORPS.r * 2; if (d >= m || Math.abs(a.y - b.y) > 0.9) continue; const nx = dx / d, nz = dz / d, e = (m - d) / 2; a.x -= nx * e; a.z -= nz * e; b.x += nx * e; b.z += nz * e; this.contact(a, b);
      const va = a.vx * nx + a.vz * nz, vb = b.vx * nx + b.vz * nz; if (va - vb <= 0) continue;
      const A = a.charge > 0, B = b.charge > 0; if (A && B) { this.cogner(a, -nx, -nz, 6.5, 0.45, b); this.cogner(b, nx, nz, 6.5, 0.45, a); } else if (A) { this.cogner(b, nx, nz, this.force, CORPS.sonne * this.force / 9.2, a); a.vx *= 0.15; a.vz *= 0.15; a.charge = 0; } else if (B) { this.cogner(a, -nx, -nz, this.force, CORPS.sonne * this.force / 9.2, b); b.vx *= 0.15; b.vz *= 0.15; b.charge = 0; }
      else { const p = (va - vb) * 0.62; a.vx -= p * nx; a.vz -= p * nz; b.vx += p * nx; b.vz += p * nz; }
    }
  }
  contact() {} get force() { return 9.2; }
  cogner(g, nx, nz, v, t, par) { g.vx = nx * v; g.vz = nz * v; g.sonne = Math.max(g.sonne, t); g.charge = 0; g.par = par ? par.id : null; g.parA = this.t; if (par) { par.mis++; this.ev.push(['choc', par.id, g.id]); this.cogne(g, par); } } cogne() {}
  auteur(g) { return this.t - g.parA < 2.2 ? g.par : null; }
  un(g) { return [c2(g.x), c2(g.z), c2(g.y), c2(g.face), (g.vif ? 1 : 0) | (g.sonne > 0 ? 2 : 0) | (g.charge > 0 ? 4 : 0) | (g.repos > 0 ? 8 : 0), Math.round(g.score * 10)]; }
  vers(g, x, z, f = 1) { const dx = x - g.x, dz = z - g.z, l = Math.hypot(dx, dz); g.mx = l > 0.15 ? dx / l * f : 0; g.mz = l > 0.15 ? dz / l * f : 0; return l; }
}
class Radeau extends Arene {
  static type = 'radeau'; get force() { return 7.6; } depart() { return J.MAREE.r(this.n) * 0.55; }
  monter() { this.r = J.MAREE.r(this.n); this.ix = this.iz = this.wx = this.wz = 0; this.vague = null; this.prochaine = 7; }
  derive(g) { return g.y < 0 ? [0, 0] : [this.ix * 13, this.iz * 13]; } porte(g) { return Math.hypot(g.x, g.z) <= this.r + 0.12 && g.y > -0.35; }
  battre(dt) {
    this.r = J.rayonRadeau(this.n, this.t); let sx = 0, sz = 0, n = 0; for (const g of this.g) if (g.vif && g.sol) { sx += g.x; sz += g.z; n++; } const f = 0.052 / Math.sqrt(Math.max(1, this.n)) * (5 / this.r), t = this.t, houle = 0.035 + Math.min(0.12, t * 0.0032); let cx = sx * f + Math.sin(t * 0.83) * houle, cz = sz * f + Math.cos(t * 0.67 + 1) * houle;
    // La grosse vague : annoncée 1,3 s avant, elle soulève un bord.
    if (!this.vague && t >= this.prochaine) { const a = this.h() * PI * 2; this.vague = { a, t0: t + 1.3 }; this.ev.push(['vague', c2(a)]); } if (this.vague) { const u = (t - this.vague.t0) / 1.5; if (u >= 1) { this.vague = null; this.prochaine = t + Math.max(3, 6.5 - t * 0.1); } else if (u > 0) { const k = Math.sin(u * PI) * (0.24 + Math.min(0.14, t * 0.004)); cx -= Math.sin(this.vague.a) * k; cz -= Math.cos(this.vague.a) * k; } }
    const m = 0.42, l = Math.hypot(cx, cz); if (l > m) { cx *= m / l; cz *= m / l; } this.wx += ((cx - this.ix) * 30 - this.wx * 7) * dt; this.wz += ((cz - this.iz) * 30 - this.wz * 7) * dt; this.ix += this.wx * dt; this.iz += this.wz * dt;
    for (const g of this.g) if (g.vif || g.y > -6) { this.corps(g, dt); if (g.vif && g.y < -0.8) this.sortir(g, this.auteur(g)); } this.chocs(); this.survie();
  }
  jouer(g) {
    const d = Math.hypot(g.x, g.z), b = this.vague && this.t > this.vague.t0 - 1.1 * g.niveau ? 0.24 : 0; let px = this.ix, pz = this.iz; if (b) { px -= Math.sin(this.vague.a) * b; pz -= Math.cos(this.vague.a) * b; } let x = -px * 6 + this.bruit(g, 2.6) + Math.sin(g.k * 2.4) * 0.6, z = -pz * 6 + this.bruit(g, 2.6) + Math.cos(g.k * 2.4) * 0.6; const m = this.r * 0.45 / Math.max(this.r * 0.45, Math.hypot(x, z)); x *= m; z *= m; this.vers(g, x, z, borne(d / this.r * 1.6 + Math.hypot(px, pz) * 4, 0.25, 1));
    const o = this.g.filter((x) => x !== g && x.vif && x.sol).map((x) => ({ x, d: Math.hypot(x.x - g.x, x.z - g.z), b: Math.hypot(x.x, x.z) })).filter((x) => x.d < 2.3 && x.b > d - 0.3).sort((a, b) => a.d - b.d)[0]; if (o && !g.repos && d < this.r * (1 - g.niveau * 0.35) && this.h() < 0.25 + g.niveau * 0.45) { this.vers(g, o.x.x + o.x.vx * 0.12 + this.bruit(g, 0.8), o.x.z + o.x.vz * 0.12 + this.bruit(g, 0.8)); const fx = g.x + g.mx * 2.4, fz = g.z + g.mz * 2.4; if (Math.hypot(fx, fz) < this.r - 0.2 || this.h() > g.niveau) g.a = true; }
  }
  // À bord jusqu'au bout : ceux qui ont fait tomber le plus de monde passent devant.
  note(g) { return g.vif ? 1000 + g.mis * 0.1 : g.temps; } texte(g) { return g.vif ? 'à bord jusqu’au bout' + (g.mis ? `, ${pl(g.mis, 'choc')}` : '') : `à l’eau après ${dix(g.temps)} s`; }
  plus() { return { r: c2(this.r), i: [Math.round(this.ix * 1000), Math.round(this.iz * 1000)], v: this.vague ? [c2(this.vague.a), c2(this.t - this.vague.t0)] : 0 }; }
}
class Dalles extends Arene {
  static type = 'dalles'; depart() { return J.HEX.pas * (this.n <= 3 ? 2 : this.n <= 5 ? 3 : 4); } sauteur() { return true; } vitesse() { return 4.5; }
  monter() { this.D = J.dalles(this.n).map(([q, r, x, z]) => ({ q, r, x, z, t: 0, vie: 2, pied: 0 })); this.carte = new Map(this.D.map((d) => [d.q + ',' + d.r, d])); this.suite = 9; }
  sous(g) { return this.carte.get(J.hexagone(g.x, g.z).join()); } porte(g) { const d = this.sous(g); return !!d && d.t < J.HEX.trouble && g.y > -0.45; }
  battre(dt) {
    for (const d of this.D) if (d.t > 0 && d.t < 9) d.t += dt; for (const g of this.g) { if (g.vif || g.y > -7) { const s = this.sous(g); this.corps(g, dt); if (g.vif && g.sol && this.t > 0.7 && s && !s.t) { if (g.dalle !== s) { s.vie--; s.pied = 0; } s.pied += dt; if (s.vie <= 0 || s.pied > J.HEX.reste) { s.t = dt; this.ev.push(['tremble', this.D.indexOf(s)]); } } if (g.sol) g.dalle = s; if (g.vif && g.y < -1.2) this.sortir(g, this.auteur(g)); } } this.chocs();
    if (this.t > this.suite) { this.suite = this.t + Math.max(0.12, 0.75 - this.t * 0.02); const l = this.D.filter((d) => !d.t); if (l.length) l[Math.floor(this.h() * l.length)].t = -0.0001 + 0.0002; } this.survie();
  }
  jouer(g) {
    const s = this.sous(g), B = g.bot.but; if (!g.sol) return; if (B && B.t < 0.35 && Math.hypot(B.x - g.x, B.z - g.z) > 0.45) { this.vers(g, B.x, B.z); return; } const V = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], libre = (q, r) => { const d = this.carte.get(q + ',' + r); return !!d && d.t < 0.12; }, [q, r] = J.hexagone(g.x, g.z); let mieux = null;
    for (const [a, b] of V) for (const k of [1, 2]) { const x = q + a * k, y = r + b * k; if (!libre(x, y)) continue; const n = V.reduce((m, [c, d]) => m + +libre(x + c, y + d), 0), v = n + this.carte.get(x + ',' + y).vie * 1.5 + (k === 1 ? 1.2 : libre(q + a, r + b) ? -2 : 0) + this.bruit(g, 4) - this.g.filter((o) => o !== g && o.vif && Math.hypot(o.x - this.carte.get(x + ',' + y).x, o.z - this.carte.get(x + ',' + y).z) < 1.6).length * 2; if (!mieux || v > mieux.v) mieux = { v, d: this.carte.get(x + ',' + y), k }; }
    if (!mieux) { if (s && s.t > 0.35) g.a = true; return; } g.bot.but = mieux.d; this.vers(g, mieux.d.x, mieux.d.z);
  }
  // Un trou juste devant, ou la dalle qui lâche : on saute, si l'on a le réflexe. Un seul essai par dalle.
  penser(g, dt) { super.penser(g, dt); const s = this.sous(g), d = this.carte.get(J.hexagone(g.x + g.mx * 0.5, g.z + g.mz * 0.5).join()); if (g.sol && s && (!d || d.t > J.HEX.trouble - 0.12 || s.t > J.HEX.trouble - 0.2) && g.reflexe !== s) { g.reflexe = s; if (this.h() < 0.62 + g.niveau * 0.36) g.a = true; } }
  note(g) { return g.vif ? 1000 : g.temps; } texte(g) { return g.vif ? 'debout jusqu’au bout' : `tombe après ${dix(g.temps)} s`; }
  plus() { return { d: this.D.map((d) => (d.t === 0 ? 2 - d.vie : d.t < J.HEX.trouble ? 2 : 3)).join('') }; }
}
class Tronc extends Arene {
  static type = 'tronc'; depart() { return 3.7; } sauteur() { return true; } vitesse() { return 3.6; }
  monter() { this.B = [{ a: 0.2 + PI / this.n, w: 0, n: 0 }]; this.sens = this.h() < 0.5 ? 1 : -1; this.bascule = 15 + this.h() * 4; } porte(g) { return Math.hypot(g.x, g.z) <= J.TRONC.r + 0.1 && g.y > -0.4; }
  battre(dt) {
    const t = this.t, w = (1.5 + t * 0.074) * this.sens; if (this.B.length < 2 && t > 13) { this.B.push({ a: this.B[0].a + PI, w: this.B[0].w }); this.ev.push(['deuxieme']); }
    if (t > this.bascule) { this.bascule = t + 9 + this.h() * 4; this.sens *= -1; this.ev.push(['demitour']); } for (const b of this.B) { b.w += borne(w - b.w, -2.6 * dt, 2.6 * dt); b.p = b.a; b.a += b.w * dt; }
    for (const g of this.g) { if (!g.vif && g.y < -7) continue; this.corps(g, dt); if (!g.vif) continue; const d = Math.hypot(g.x, g.z); if (d < J.TRONC.axe + CORPS.r) { const k = (J.TRONC.axe + CORPS.r) / (d || 1); g.x *= k; g.z *= k; }
      if (g.y < -1.2) { this.sortir(g, null); continue; } if (g.y > J.TRONC.haut || g.y < -0.3 || g.sonne > 0) continue; const a = Math.atan2(g.x, g.z), l = (J.TRONC.epais + CORPS.r * 0.45) / Math.max(1, d);
      for (const b of this.B) for (const k of [0]) { void k; let e = (a - b.a) % (PI * 2); if (e > PI) e -= PI * 2; if (e < -PI) e += PI * 2; if (Math.abs(e) < l) { const s = Math.sign(b.w) || 1, vt = Math.abs(b.w) * d * 1.15 + 2.4; g.vx = Math.cos(a) * s * vt + Math.sin(a) * 4.4; g.vz = -Math.sin(a) * s * vt + Math.cos(a) * 4.4; g.vy = 4; g.sol = false; g.sonne = 0.9; g.touches = (g.touches || 0) + 1; this.ev.push(['tronc', g.id]); break; } } }
    this.chocs(); this.survie();
  }
  jouer(g) { const d = Math.hypot(g.x, g.z) || 1, r = 3.4 + this.bruit(g, 1), k = borne((r - d) * 0.6, -1, 1); g.mx = g.x / d * k; g.mz = g.z / d * k; }
  // Le saut se décide à chaque instant, avec une petite erreur propre à chaque passage.
  penser(g, dt) { super.penser(g, dt); if (!g.sol || g.sonne) return; const a = Math.atan2(g.x, g.z), b = g.bot; for (const B of this.B) { if (Math.abs(B.w) < 0.3) continue; let e = ((a - B.a) * Math.sign(B.w)) % (PI * 2); if (e < 0) e += PI * 2; const t = e / Math.abs(B.w), n = Math.floor((a - B.a) / (PI * 2)) + ':' + Math.floor(this.t * 1.3); if (b.n !== n) { b.n = n; b.e = this.bruit(g, 0.36); } if (t < 0.36 + b.e) { g.a = true; return; } } }
  note(g) { return g.vif ? 1000 - (g.touches || 0) : g.temps; } texte(g) { return g.vif ? 'debout jusqu’au bout' : `balayé après ${dix(g.temps)} s`; }
  plus() { return { b: this.B.map((b) => [c2(b.a), c2(b.w)]) }; }
}
class Noix extends Arene {
  static type = 'noix'; depart() { return 3; } monter() { this.O = []; this.num = 0; this.prochain = 0.4; this.or = 7; }
  poser(q, x, z, y, v) { this.O.push({ i: ++this.num, q, x, z, y, vy: 0, vx: (v || [0, 0])[0], vz: (v || [0, 0])[1], attend: y > 5 ? J.NOIX.chute - 0.75 : 0, vie: 0, sol: 0 }); }
  battre(dt) {
    const { l, p } = J.NOIX, t = this.t; if (t > this.prochain && t < this.duree - 2) { this.prochain = t + 1 / (0.8 + this.n * 0.34 + t * 0.03); const or = t > this.or; if (or) this.or = t + 7; this.poser(or ? 'or' : this.h() < 0.24 + t * 0.006 ? 'braise' : 'noix', (this.h() * 2 - 1) * (l - 0.6), (this.h() * 2 - 1) * (p - 0.6), 11); }
    for (const o of this.O) { if (o.attend > 0) { o.attend -= dt; continue; } o.vie += dt; o.vy -= 26 * dt; o.y += o.vy * dt; o.x += o.vx * dt; o.z += o.vz * dt; if (o.y < 0.38) { o.y = 0.38; if (o.vy < -2.5) { o.vy *= -0.42; o.vx += (this.h() - 0.5) * 2.4; o.vz += (this.h() - 0.5) * 2.4; if (!o.sol) this.ev.push(['tombe', o.q, c2(o.x), c2(o.z)]); } else o.vy = 0; o.sol += dt; const f = Math.exp(-dt * 1.6); o.vx *= f; o.vz *= f; } if (Math.abs(o.x) > l - 0.4) { o.x = borne(o.x, 0.4 - l, l - 0.4); o.vx *= -0.6; } if (Math.abs(o.z) > p - 0.4) { o.z = borne(o.z, 0.4 - p, p - 0.4); o.vz *= -0.6; } }
    for (const g of this.g) { this.corps(g, dt); if (Math.abs(g.x) > l - CORPS.r) { g.x = borne(g.x, CORPS.r - l, l - CORPS.r); g.vx *= -0.4; } if (Math.abs(g.z) > p - CORPS.r) { g.z = borne(g.z, CORPS.r - p, p - CORPS.r); g.vz *= -0.4; } } this.chocs();
    // Le premier qui touche l'a ; à deux au même instant, le plus proche.
    this.O = this.O.filter((o) => { if (o.vie > (o.q === 'braise' ? 3 : 5)) return false; if (o.attend > 0 || o.y > 1.5 || o.lacheur && o.vie < 0.45) return true; const g = this.g.filter((x) => x.sonne <= 0).map((x) => ({ x, d: Math.hypot(x.x - o.x, x.z - o.z) })).filter((x) => x.d < CORPS.r + 0.42).sort((a, b) => a.d - b.d)[0]; if (!g) return true; const q = o.q === 'or' ? 3 : o.q === 'noix' ? 1 : -2; g.x.score = Math.max(0, g.x.score + q); this.ev.push(['prend', g.x.id, o.q]); if (q < 0) { const a = Math.atan2(g.x.x - o.x, g.x.z - o.z); g.x.vx = Math.sin(a) * 6; g.x.vz = Math.cos(a) * 6; g.x.sonne = 0.8; } return false; });
  }
  cogne(g) { if (g.score >= 1) { g.score--; const a = this.h() * PI * 2; this.poser('noix', g.x, g.z, 1.6, [Math.sin(a) * 3, Math.cos(a) * 3]); this.O.at(-1).lacheur = 1; this.O.at(-1).vy = 4; } }
  jouer(g) {
    const vus = this.O.filter((o) => this.h() < 0.55 + g.niveau * 0.45), bons = vus.filter((o) => o.q !== 'braise').map((o) => ({ o, d: Math.hypot(o.x - g.x, o.z - g.z) - (o.q === 'or' ? 4 : 0) + this.bruit(g, 3) + 2 * this.g.filter((x) => x !== g && Math.hypot(x.x - o.x, x.z - o.z) < Math.hypot(o.x - g.x, o.z - g.z)).length })).sort((a, b) => a.d - b.d)[0]; if (bons) this.vers(g, bons.o.x, bons.o.z); else this.vers(g, Math.sin(g.k * 2.4) * 3, Math.cos(g.k * 2.4) * 2, 0.6);
    const f = vus.filter((o) => o.q === 'braise' && o.y < 9).map((o) => ({ o, d: Math.hypot(o.x - g.x - g.mx, o.z - g.z - g.mz) })).sort((a, b) => a.d - b.d)[0]; if (f && f.d < 1.4 && this.h() < 0.3 + g.niveau * 0.7) { const a = Math.atan2(g.x - f.o.x, g.z - f.o.z) + 0.7; g.mx = Math.sin(a); g.mz = Math.cos(a); return; }
    const v = this.g.filter((x) => x !== g && x.score >= 1).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z)).find((x) => Math.hypot(x.x - g.x, x.z - g.z) < 2); if (v && !g.repos && this.h() < 0.15 + g.niveau * 0.3) { this.vers(g, v.x, v.z); g.a = true; }
  }
  texte(g) { return pl(g.score, 'noix').replace('noixs', 'noix'); }
  plus() { return { o: this.O.map((o) => [o.i, 'noix or braise'.split(' ').indexOf(o.q), c2(o.x), c2(o.z), c2(o.attend > 0 ? 11 : o.y), c2(Math.max(0, o.attend))]) }; }
}
class Braise extends Arene {
  static type = 'braise'; depart() { return 4; } monter() { for (const g of this.g) Object.assign(g, { tenu: 0, boum: 0, libre: 0 }); this.B = []; const k = Math.ceil(this.n / 3), l = I.melanger(this.g, this.h); for (let i = 0; i < k; i++) this.B.push({ a: l[i].id, reste: 8 + i * 1.7, total: 8 + i * 1.7, de: null, depuis: 0 }); }
  vitesse(g) { return this.tient(g) ? 5.5 : 4.7; } tient(g) { return this.B.find((b) => b.a === g.id); }
  battre(dt) {
    for (const g of this.g) { this.corps(g, dt); const d = Math.hypot(g.x, g.z), m = J.BRAISE.r - CORPS.r; if (d > m) { g.x *= m / d; g.z *= m / d; const n = (g.vx * g.x + g.vz * g.z) / (d * d); if (n > 0) { g.vx -= 1.5 * n * g.x; g.vz -= 1.5 * n * g.z; } } }
    for (const b of this.B) { b.depuis += dt; b.reste -= dt; const g = this.de(b.a); if (b.pause > 0) { b.pause -= dt; b.reste += dt; if (b.pause <= 0) { b.a = this.mieux().id; b.depuis = 0; b.de = null; this.ev.push(['donne', null, b.a]); } continue; } if (g) g.tenu += dt; if (b.reste <= 0 && g) { g.boum++; g.vy = 7; g.sol = false; g.y = 0.05; g.sonne = 1.3; this.ev.push(['boum', g.id]); for (const o of this.g) if (o !== g) { const x = o.x - g.x, z = o.z - g.z, d = Math.hypot(x, z) || 1; if (d < 2.6) { o.vx = x / d * 7; o.vz = z / d * 7; o.sonne = 0.5; } } b.a = null; b.pause = 1.2; b.total = b.reste = Math.max(5, 8 - this.t * 0.09); } } this.chocs();
  }
  // Après une explosion, la braise suivante va à celui qui s'est le moins brûlé jusque-là : la tête se défend.
  mieux() { return this.g.filter((g) => !this.tient(g)).sort((a, b) => a.tenu + a.boum * 4 - b.tenu - b.boum * 4 || a.k - b.k)[0]; }
  contact(a, b) { for (const [x, y] of [[a, b], [b, a]]) { const m = this.tient(x); if (!m || this.tient(y) || m.depuis < 0.25 || (m.de === y.id && m.depuis < 1.1)) continue; m.de = x.id; m.a = y.id; m.depuis = 0; y.sonne = Math.max(y.sonne, 0.35); this.ev.push(['donne', x.id, y.id]); return; } }
  jouer(g) {
    const m = this.tient(g); if (m) { const o = this.g.filter((x) => x !== g && !this.tient(x) && !(m.de === x.id && m.depuis < 1)).map((x) => ({ x, d: Math.hypot(x.x - g.x, x.z - g.z) + this.bruit(g, 1.5) })).sort((a, b) => a.d - b.d)[0]; if (o) { this.vers(g, o.x.x + o.x.vx * 0.22 * g.niveau, o.x.z + o.x.vz * 0.22 * g.niveau); if (o.d < 2.6 && !g.repos && this.h() < 0.3 + g.niveau * 0.5) g.a = true; } return; }
    let x = -g.x * 0.09, z = -g.z * 0.09; for (const b of this.B) { const p = this.de(b.a); if (!p) continue; const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz) || 1, f = d < 5.5 ? (5.5 - d) / 2 : 0; x += dx / d * f + dz / d * f * 0.45 * (g.bot.d > 0 ? 1 : -1); z += dz / d * f - dx / d * f * 0.45 * (g.bot.d > 0 ? 1 : -1); if (d < 1.9 && !g.repos && this.h() < g.niveau * 0.4) g.a = true; } x += this.bruit(g, 2); z += this.bruit(g, 2); const l = Math.hypot(x, z); g.mx = l > 0.3 ? x / l : 0; g.mz = l > 0.3 ? z / l : 0;
  }
  // Chaque seconde avec la braise coûte un, chaque explosion quatre.
  note(g) { return -Math.round((g.tenu + g.boum * 4) * 10) / 10; } texte(g) { return `brûlé ${dix(g.tenu + g.boum * 4)} s` + (g.boum ? `, dont ${pl(g.boum, 'explosion')}` : ''); }
  un(g) { const l = super.un(g); l[5] = Math.round((g.tenu + g.boum * 4) * 10); return l; } plus() { return { b: this.B.map((b) => [b.a === null ? -1 : this.g.findIndex((g) => g.id === b.a), c2(borne(b.reste / b.total, 0, 1))]) }; }
}

// ---------- les courses ----------
class Course extends Jeu {
  // Le premier arrivé laisse huit secondes aux autres.
  arrivee(g) { if (g.temps !== null || g.s < this.long) return; g.temps = this.t - (g.s - this.long) / Math.max(1, g.v); g.rang = ++this.arrives || (this.arrives = 1); g.vif = false; this.ev.push(['arrive', g.id, this.g.filter((x) => x.temps !== null).length]); if (this.finA === undefined) this.finA = this.t + 8; }
  fermer() { if (this.g.every((g) => g.temps !== null)) this.finA = Math.min(this.finA, this.t + 0.9); if (this.finA !== undefined && this.t >= this.finA) this.fini = true; }
  note(g) { return g.temps !== null ? 1000 - Math.round(g.temps * 100) / 100 : Math.floor(g.s); } texte(g) { return g.temps !== null ? `arrivé en ${g.temps.toFixed(2).replace('.', ',')} s` : `à ${Math.max(1, Math.ceil(this.long - g.s))} m de l’arrivée`; }
}
class Pirogue extends Course {
  static type = 'pirogue'; ouvrir() { this.long = J.RIVIERE.long; this.O = J.riviere(this.graine); this.g.forEach((g) => Object.assign(g, { s: 0, x: J.place(g.place, this.n, Math.min(4.6, 0.8 * this.n)), a: 0, va: 0, v: 0, vx: 0, coup: 0, cote: 0, choque: 0 })); }
  recevoir(g, v) { if (v.c === 0 || v.c === 1) (g.file ||= []).push(v.c); if (g.file && g.file.length > 2) g.file.shift(); }
  // Un coup de rame : il pousse, et il tourne la pointe du côté opposé. Deux coups du même côté poussent moins : ramer, c'est alterner.
  ramer(g, c) { if (g.coup > 0 || g.temps !== null) return false; g.v += c === g.cote ? 0.62 : 0.86; g.va += c ? -1.05 : 1.05; g.cote = c; g.coup = 0.15; this.ev.push(['rame', g.id, c]); return true; }
  battre(dt) {
    for (const g of this.g) {
      g.coup -= dt; g.choque = Math.max(0, g.choque - dt); if (g.file && g.file.length && g.coup <= 0) this.ramer(g, g.file.shift()); const fl = 1.5 + 0.5 * Math.cos(g.x / J.RIVIERE.l * 1.4); g.v *= Math.exp(-dt * 0.82); g.va *= Math.exp(-dt * 3.4); g.a = borne(g.a + g.va * dt - g.a * 0.75 * dt, -1.1, 1.1); g.vx *= Math.exp(-dt * 3);
      if (g.temps !== null) { g.v *= Math.exp(-dt * 1.5); g.s += g.v * dt * 0.5; continue; } g.s = Math.max(0, g.s + (Math.cos(g.a) * g.v + fl) * dt); g.x += (Math.sin(g.a) * g.v + g.vx) * dt; const L = J.RIVIERE.l - 0.6; if (Math.abs(g.x) > L) { g.x = borne(g.x, -L, L); g.v *= Math.exp(-dt * 2.4); g.vx = -Math.sign(g.x) * 1.4; g.a *= 0.9; }
      for (const o of this.O) { const dx = g.x - o.x, ds = g.s - o.s, d = Math.hypot(dx, ds); if (o.q === 'courant') { if (d < o.r + 0.5 && o.s > (g.pris ?? -1)) { g.pris = o.s; g.v += 3.4; this.ev.push(['courant', g.id]); } continue; } const m = o.r + 0.62; if (d < m && d > 1e-4) { const nx = dx / d, ns = ds / d; g.x = o.x + nx * m; g.s = o.s + ns * m; const vn = Math.sin(g.a) * g.v * nx + (Math.cos(g.a) * g.v + fl) * ns; if (vn < 0) { if (!g.choque) this.ev.push(['roc', g.id]); g.choque = 0.5; g.v *= 0.35; } g.vx += (nx || 0.3) * 2.2; } } // on glisse autour du rocher, on ne reste jamais collé
      this.arrivee(g);
    }
    for (const a of this.g) for (const b of this.g) if (a.k < b.k && a.temps === null && b.temps === null) { const dx = b.x - a.x, ds = b.s - a.s, d = Math.hypot(dx, ds * 0.62) || 1e-3; if (d < 1.05) { const e = (1.05 - d) / 2, nx = dx / d, ns = ds * 0.62 / d; a.x -= nx * e; b.x += nx * e; a.s = Math.max(0, a.s - ns * e); b.s = Math.max(0, b.s + ns * e); a.vx -= nx * 0.5; b.vx += nx * 0.5; } } this.fermer();
  }
  penser(g, dt) { if ((g.bot.t -= dt) > 0) return; g.bot.t = 1 / I.mix(2.7, 5.2, g.niveau) * (0.8 + this.h() * 0.4); const o = this.O.filter((x) => x.q === 'roc' && x.s > g.s - 0.5 && x.s < g.s + 9 && Math.abs(x.x - g.x) < x.r + 1.2).sort((a, b) => a.s - b.s)[0], c = this.O.find((x) => x.q === 'courant' && x.s > g.s && x.s < g.s + 12); let x = c ? c.x : g.x * 0.6; if (o && (!c || o.s < c.s)) x = o.x + (g.x + 0.01 > o.x && o.x + o.r < 4.2 || o.x - o.r < -4.2 ? 1 : -1) * (o.r + 1.3); const v = borne((x - g.x) * 0.26, -0.7, 0.7) + this.bruit(g, 0.25), e = v - g.a - g.va * 0.2; this.ramer(g, Math.abs(e) < 0.16 ? 1 - g.cote : e > 0 ? 0 : 1); }
  un(g) { return [c2(g.x), c2(g.s), c2(g.a), Math.round(g.v * 10), g.cote | (g.temps !== null ? 2 : 0) | (g.choque > 0 ? 4 : 0) | (g.coup > 0 ? 8 : 0), g.temps === null ? 0 : c2(g.temps)]; }
}
class Luge extends Course {
  static type = 'luge'; ouvrir() { this.long = J.PENTE.long; this.O = J.pente(this.graine); this.g.forEach((g) => Object.assign(g, { s: 0, x: J.place(g.place, this.n, Math.min(4, 0.6 * this.n)), v: 3, vx: 0, p: 0, sonne: 0, tour: 0 })); }
  recevoir(g, v) { const p = num(v.p, -1, 1); if (p !== null) g.p = p; }
  battre(dt) {
    for (const g of this.g) {
      if (g.temps !== null) { g.v *= Math.exp(-dt * 1.6); g.s += g.v * dt; continue; } g.sonne = Math.max(0, g.sonne - dt); const L = J.PENTE.l - 0.55; g.v += (13.2 - g.v) * (g.v > 13.2 ? 0.55 : 0.75) * dt; if (!g.sonne) g.vx += borne(g.p * 7.6 - g.vx, -34 * dt, 34 * dt); else g.vx *= Math.exp(-dt * 2); g.v -= Math.abs(g.vx) * 0.09 * dt; g.s += g.v * dt; g.x += g.vx * dt; if (Math.abs(g.x) > L) { g.x = borne(g.x, -L, L); g.vx *= -0.35; g.v *= Math.exp(-dt * 0.9); }
      for (const o of this.O) { const dx = g.x - o.x, ds = g.s - o.s; if (Math.abs(ds) > 2) continue; const d = Math.hypot(dx, ds); if (o.q === 'fleche') { if (Math.abs(dx) < o.r + 0.2 && Math.abs(ds) < 0.6 && o.s > (g.pris ?? -1)) { g.pris = o.s; g.v = Math.min(20, g.v + 4.6); this.ev.push(['fleche', g.id]); } } else if (d < o.r + 0.5) { const m = o.r + 0.5, nx = dx / (d || 1), ns = ds / (d || 1); g.x = o.x + nx * m; g.s = o.s + ns * m; if (ns < -0.2) { g.v *= 1 - 0.72 * -ns; if (!g.sonne) this.ev.push(['roc', g.id]); g.sonne = 0.45; } g.vx += (nx >= 0 ? 1 : -1) * 4.5; } } this.arrivee(g);
    }
    for (const a of this.g) for (const b of this.g) if (a.k < b.k && a.temps === null && b.temps === null) { const dx = b.x - a.x, ds = b.s - a.s, d = Math.hypot(dx, ds) || 1e-3; if (d < 1.08) { const nx = dx / d, ns = ds / d, e = (1.08 - d) / 2; a.x -= nx * e; b.x += nx * e; a.s -= ns * e; b.s += ns * e; const r = (a.vx - b.vx) * nx + (a.v - b.v) * ns; if (r > 0) { const i = r * 0.85; a.vx -= i * nx; b.vx += i * nx; a.v = Math.max(2, a.v - i * ns); b.v = Math.max(2, b.v + i * ns); if (r > 2.5) this.ev.push(['choc', a.id, b.id]); } } } this.fermer();
  }
  jouer(g) { const v = Math.max(5, g.v), loin = g.s + v * I.mix(0.6, 1.5, g.niveau), O = this.O.filter((x) => x.s > g.s - 0.5 && x.s < loin); let mieux = null; for (let x = -4.2; x <= 4.21; x += 0.6) { let c = Math.abs(x - g.x) * 0.3 + Math.abs(x) * 0.05 + this.bruit(g, 0.6); for (const o of O) { const d = Math.abs(o.x - x), t = (o.s - g.s) / v, ici = Math.abs(o.x - (g.x + borne(x - g.x, -6 * t, 6 * t))); if (o.q === 'roc') { if (ici < o.r + 0.75) c += 6 / (0.5 + t); } else if (d < o.r) c -= 1.8; } if (!mieux || c < mieux.c) mieux = { c, x }; } g.p = borne((mieux.x - g.x) * 0.6 - g.vx * 0.05 + this.bruit(g, 0.4), -1, 1); }
  un(g) { return [c2(g.x), c2(g.s), c2(g.vx), Math.round(g.v * 10), (g.sonne > 0 ? 1 : 0) | (g.temps !== null ? 2 : 0), g.temps === null ? 0 : c2(g.temps)]; }
}

// ---------- les perles ----------
class Apnee extends Jeu {
  static type = 'apnee'; ouvrir() { this.g.forEach((g) => Object.assign(g, { x: J.place(g.place, this.n, 7), y: 0, vx: 0, vy: 0, air: 1, sac: [], sonne: 0, charge: 0, repos: 0, but: null })); this.num = 0; this.O = []; for (let i = 0; i < 9 + this.n * 2; i++) this.perle(i % 9 < 4 ? 1 : i % 9 < 7 ? 2 : 4, true); this.M = Array.from({ length: 3 + Math.floor(this.n / 3) }, (_, i) => ({ x: this.h() * 16 - 8, y: -2.6 - (i + 0.5) / 4 * 6.5, s: i % 2 ? 1 : -1, v: 0.8 + this.h() * 0.7, f: this.h() * 6 })); }
  perle(v, tout) { const [a, b] = { 1: [-2, -4], 2: [-5, -7], 4: [-8.6, -10] }[v]; this.O.push({ i: ++this.num, v, x: (this.h() * 2 - 1) * 8.6, y: I.mix(a, b, this.h()), nait: tout ? 0 : 2 }); }
  poids(g) { return g.sac.reduce((a, b) => a + b, 0); }
  battre(dt) {
    for (const m of this.M) { m.x += m.s * m.v * dt; if (Math.abs(m.x) > 8.8) m.s = -Math.sign(m.x); } for (const o of this.O) o.nait = Math.max(0, o.nait - dt);
    for (const g of this.g) {
      g.sonne = Math.max(0, g.sonne - dt); g.repos = Math.max(0, g.repos - dt); g.charge = Math.max(0, g.charge - dt); if (g.a && !g.repos && !g.sonne) { const l = Math.hypot(g.mx, g.mz); if (l > 0.2) { g.vx = g.mx / l * 8; g.vy = -g.mz / l * 8; g.charge = 0.22; g.repos = 1.3; g.air = Math.max(0.01, g.air - 0.05); this.ev.push(['charge', g.id]); } }
      // L'eau freine, et porte un peu vers le haut. Un sac plein ralentit.
      const V = 4.1 * (1 - Math.min(0.35, this.poids(g) * 0.03)), nage = g.sonne > 0 || g.charge > 0 ? 0 : 1, f = Math.exp(-dt * (g.charge > 0 ? 1.5 : 3.6)); g.vx = g.vx * f + (nage ? g.mx * V * (1 - f) * 1.02 : 0); g.vy = g.vy * f + (nage ? -g.mz * V * (1 - f) * 1.02 : 0) + (g.noye ? 9 : 0.5) * dt * (g.y < -0.1 ? 1 : 0);
      g.x = borne(g.x + g.vx * dt, -9, 9); g.y += g.vy * dt; if (g.y > 0) { g.y = 0; g.vy = Math.min(0, g.vy); } if (g.y < J.FOND.bas + 0.4) { g.y = J.FOND.bas + 0.4; g.vy = Math.max(0, g.vy); }
      if (g.y > -0.35) { g.noye = false; if (g.sac.length) { const p = this.poids(g); g.score += p; g.sac = []; this.ev.push(['garde', g.id, p]); } g.air = Math.min(1, g.air + dt * 2.6); } else { const a = g.air; g.air -= dt / 9.5; if (a > 0.28 && g.air <= 0.28) this.ev.push(['souffle', g.id]); }
      if (g.air <= 0 && !g.noye) { g.noye = true; g.air = 0; g.sonne = Math.max(1.2, -g.y / 4); this.perdre(g, 9); this.ev.push(['noye', g.id]); } if (g.noye) g.air = 0.02;
      if (g.sonne > 0) continue; for (const m of this.M) if (Math.hypot(m.x - g.x, this.yM(m) - g.y) < 1.02) { g.sonne = 0.9; const a = Math.atan2(g.x - m.x, g.y - this.yM(m)); g.vx = Math.sin(a) * 5; g.vy = Math.cos(a) * 5; this.perdre(g, Math.ceil(g.sac.length / 2)); this.ev.push(['meduse', g.id]); break; }
      for (const o of this.O) if (!o.nait && !o.pris && g.sac.length < 6 && Math.hypot(o.x - g.x, o.y - g.y) < 0.85) { o.pris = 1; g.sac.push(o.v); this.ev.push(['perle', g.id, o.v]); }
    }
    for (const a of this.g) for (const b of this.g) if (a !== b && a.charge > 0 && Math.hypot(a.x - b.x, a.y - b.y) < 1.1 && b.sonne <= 0 && b.y < -0.4) { b.sonne = 0.6; b.vx = a.vx; b.vy = a.vy; a.charge = 0; this.perdre(b, 1); this.ev.push(['choc', a.id, b.id]); }
    const pris = this.O.filter((o) => o.pris); this.O = this.O.filter((o) => !o.pris); for (const o of pris) if (!o.tombe) this.perle(o.v); for (const o of this.O) if (o.tombe) o.tombe += dt; this.O = this.O.filter((o) => !(o.tombe > 5));
  }
  perdre(g, n) { while (n-- > 0 && g.sac.length) { const v = g.sac.pop(); this.O.push({ i: ++this.num, v, x: borne(g.x + (this.h() - 0.5) * 2, -8.6, 8.6), y: Math.max(J.FOND.bas + 0.4, g.y - 0.6), nait: 0.5, tombe: 0.01 }); } }
  yM(m) { return m.y + Math.sin(this.t * 1.1 + m.f) * 0.5; }
  jouer(g) {
    const marge = I.mix(0.16, 0.05, g.niveau) + g.bot.d * 0.1, retour = -g.y / 3.4 / 9.5 + marge, temps = this.duree - this.t, rentre = g.sac.length && (g.air < retour || temps < -g.y / 3.4 + 1.2 || this.poids(g) >= 7 || g.sac.length >= 5); let x, y; if (rentre || g.y > -0.4 && g.air < 0.9) { x = g.x; y = 0.4; } else { const o = this.O.filter((o) => !o.nait).map((o) => { const d = Math.hypot(o.x - g.x, o.y - g.y), total = d / 3.7 - o.y / 3.4; return { o, v: g.air * 9.5 < total + marge * 9.5 || temps < total + 0.5 ? -9 : o.v / (d / 3.7 + (g.sac.length ? 0 : 1.2) - o.y * 0.12) + this.bruit(g, 1.5) }; }).sort((a, b) => b.v - a.v)[0]; if (o && o.v > -5) { x = o.o.x; y = o.o.y; } else { x = g.x; y = 0.4; } }
    let dx = x - g.x, dy = y - g.y; for (const m of this.M) { const mx = g.x - m.x, my = g.y - this.yM(m), d = Math.hypot(mx, my); if (d < 2.3 && this.h() < 0.3 + g.niveau * 0.7) { dx += mx / d * 3; dy += my / d * 3; } } const l = Math.hypot(dx, dy) || 1; g.mx = dx / l; g.mz = -dy / l;
  }
  texte(g) { return g.score ? `${pl(g.score, 'point')} de perles` : 'rien remonté'; }
  un(g) { return [c2(g.x), c2(g.y), c2(g.vx), c2(g.vy), (g.sonne > 0 ? 1 : 0) | (g.noye ? 2 : 0) | (g.charge > 0 ? 4 : 0), g.score * 10, c2(g.air), this.poids(g), g.sac.length]; } plus() { return { o: this.O.filter((o) => o.nait < 0.4).map((o) => [o.i, o.v, c2(o.x), c2(o.y)]), me: this.M.map((m) => [c2(m.x), c2(this.yM(m))]) }; }
}

// ---------- la fronde ----------
class Fronde extends Jeu {
  static type = 'fronde'; ouvrir() { this.g.forEach((g) => Object.assign(g, { x: J.place(g.place, this.n, Math.min(8, 1.35 * this.n)), az: 0, f: 0.5, tend: false, repos: 0, tirs: 0, touches: 0 })); this.num = 0; this.P = []; const l = [1, 1, 2, 2, 3, 1, 2, 3, 1, 2, 3]; this.C = l.slice(0, 5 + Math.ceil(this.n * 0.75)).map((v) => this.cible(v)); this.oiseau = 5; this.pelican = 3; }
  cible(v) { return { i: ++this.num, v, z: { 1: 7.5, 2: 12.5, 3: 18 }[v] + this.h() * 2.6, x0: (this.h() * 2 - 1) * 5.5, a: 1 + this.h() * (1 + v * 0.7), w: 0.5 + this.h() * 0.5, f: this.h() * 6, r: 1.05, plonge: 0 }; }
  xC(c, t = this.t) { return c.dir ? c.x0 + c.dir * c.va * (t - c.t0) : c.x0 + Math.sin(t * c.w + c.f) * c.a; }
  recevoir(g, v) { const a = num(v.az, -0.95, 0.95), f = num(v.f, 0, 1); if (a !== null) g.az = a; if (f !== null) g.f = f; g.tend = v.t === 1; if (v.a === 1) this.tirer(g); }
  tirer(g) { if (g.repos > 0 || this.fini) return; g.repos = J.TIR.recharge; g.tend = false; g.tirs++; const v = J.vitesse(g.f), h = v * Math.cos(J.TIR.site); this.P.push({ i: ++this.num, k: g.k, x: g.x, z: 0, y: 1, vx: Math.sin(g.az) * h, vz: Math.cos(g.az) * h, vy: v * Math.sin(J.TIR.site) }); this.ev.push(['tir', g.id]); }
  battre(dt) {
    const t = this.t; for (const g of this.g) g.repos = Math.max(0, g.repos - dt); if (t > this.oiseau) { this.oiseau = t + 8; const d = this.h() < 0.5 ? 1 : -1; this.C.push({ i: ++this.num, v: 5, z: 15 + this.h() * 4, x0: -d * 14, dir: d, va: 4.2, t0: t, y: 2.4, r: 1.15, plonge: 0 }); } if (t > this.pelican) { this.pelican = t + 6; const d = this.h() < 0.5 ? 1 : -1; this.C.push({ i: ++this.num, v: -2, z: 6 + this.h() * 9, x0: -d * 14, dir: d, va: 2.6, t0: t, y: 0, r: 1.15, plonge: 0 }); }
    for (const c of this.C) if (c.plonge > 0) { c.plonge -= dt; if (c.plonge <= 0) { if (c.dir) c.mort = 1; else Object.assign(c, this.cible(c.v)); } } this.C = this.C.filter((c) => !c.mort && !(c.dir && Math.abs(this.xC(c)) > 15));
    this.P = this.P.filter((p) => {
      p.vy -= J.TIR.g * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; const c = this.C.find((c) => c.plonge <= 0 && Math.hypot(this.xC(c) - p.x, c.z - p.z) < c.r + 0.2 && p.y < (c.y || 0) + 2.1 && p.y > (c.y || 0) - 0.4);
      if (c) { const g = this.g[p.k]; g.score = Math.max(0, g.score + c.v); g.touches++; c.plonge = 1.6; this.ev.push(['touche', g.id, c.v, c2(this.xC(c)), c2(c.z)]); return false; } if (p.y <= 0) { this.ev.push(['plouf', this.g[p.k].id, c2(p.x), c2(p.z)]); return false; } return true;
    });
  }
  jouer(g) { if (g.repos > 0) return; const b = g.bot; if (!b.c || !this.C.includes(b.c) || b.c.plonge > 0) { b.c = this.C.filter((c) => c.v > 0 && c.plonge <= 0).map((c) => ({ c, v: c.v * (0.6 + this.h() * 0.8) - (c.v >= 3 ? (1 - g.niveau) * 2 : 0) })).sort((x, y) => y.v - x.v)[0]?.c; b.pret = this.t + I.mix(1, 0.4, g.niveau); return; } if (this.t < b.pret) { g.tend = true; return; } const c = b.c; let T = 1.2, x = 0, f = 0.5; for (let i = 0; i < 4; i++) { x = this.xC(c, this.t + T) - g.x; const d = Math.hypot(x, c.z), v = Math.sqrt(d * J.TIR.g / Math.sin(2 * J.TIR.site)) - 0.35; f = (v - J.TIR.v0) / J.TIR.dv; T = d / (v * Math.cos(J.TIR.site)); } g.az = Math.atan2(x, c.z) + this.bruit(g, 0.13); g.f = borne(f + this.bruit(g, 0.12), 0, 1); this.tirer(g); b.c = null; }
  texte(g) { return `${pl(g.score, 'point')}, ${g.touches} sur ${g.tirs}`; }
  un(g) { return [c2(g.x), c2(g.az), c2(g.f), g.tend ? 1 : 0, g.repos > 0 ? 1 : 0, g.score * 10]; } plus() { return { c: this.C.map((c) => [c.i, c.v, c2(this.xC(c)), c2(c.z), c2(c.y || 0), c2(c.plonge)]), p: this.P.map((p) => [p.i, p.k, c2(p.x), c2(p.z), c2(p.y)]) }; }
}

// ---------- le totem ----------
class Totem extends Jeu {
  static type = 'totem'; ouvrir() { for (const g of this.g) Object.assign(g, { B: [0], tete: { q: 'grue', t: 0 }, attente: 0, parfaits: 0, pire: 0, haut: 0 }); }
  recevoir(g, v) { if (v.a === 1) { g.a = true; g.retard = retard(this.t, v.h); } }
  battre(dt) {
    for (const g of this.g) {
      const T = g.tete; g.haut = g.B.length - 1; if (g.attente > 0) { g.attente -= dt; if (g.attente <= 0) g.tete = { q: 'grue', t: (g.depart = (g.depart || 0) + 1.3) }; continue; } if (T.q === 'grue') { T.t += dt; if (g.a) { g.tete = { q: 'chute', x: J.grue(Math.max(0, T.t - (g.retard || 0)), g.haut), vx: 0, y: J.TOTEM.chute, vy: 0 }; g.retard = 0; this.ev.push(['lache', g.id]); } continue; }
      T.vy -= J.TOTEM.g * dt; T.y += T.vy * dt; if (T.rate) { T.x += T.rate * 2.4 * dt; if (T.y < -5) { g.attente = 0.35; } continue; } if (T.y > 0) continue; const d = T.x - g.B.at(-1);
      if (Math.abs(d) > J.TOTEM.l * 0.6) { if (Math.abs(d) < J.TOTEM.l) { T.rate = Math.sign(d); T.vy = 3; } else T.rate = Math.sign(d) * 0.2; this.ev.push(['rate', g.id]); continue; } const net = Math.abs(d) < J.TOTEM.parfait; g.B.push(net ? g.B.at(-1) : T.x); if (net) g.parfaits++; this.ev.push(['pose', g.id, net ? 1 : 0]); g.attente = 0.45; this.tenir(g);
    }
  }
  // L'équilibre, pour de vrai : au-dessus de chaque tête, le centre de gravité de tout ce qu'elle porte doit rester au-dessus d'elle.
  tenir(g) { let s = 0, n = 0; g.pire = 0; for (let k = g.B.length - 1; k > 0; k--) { s += g.B[k]; n++; const e = s / n - g.B[k - 1]; if (Math.abs(e) > J.TOTEM.l / 2) { const tombe = g.B.length - k; g.B.length = k; this.ev.push(['ecroule', g.id, tombe, Math.sign(e)]); g.attente = 1; return this.tenir(g); } if (Math.abs(e) > Math.abs(g.pire)) g.pire = e; } }
  penser(g) { if (g.tete.q !== 'grue' || g.attente > 0) return; const T = g.tete, k = g.B.length - 1, b = g.bot, x = J.grue(T.t, k), y = J.grue(T.t + PAS, k); let vise = g.B.at(-1); if (Math.abs(g.pire) > 0.35 && this.h() < 2) vise -= Math.sign(g.pire) * 0.35 * g.niveau; if (b.n !== k || b.e === undefined) { b.n = k; b.e = this.bruit(g, 0.95); b.apres = T.t + 0.25 + (1 - g.niveau) * 0.5; } if (T.t > b.apres && (x - vise - b.e) * (y - vise - b.e) <= 0) { g.a = true; b.e = undefined; } }
  // La hauteur d'abord ; à hauteur égale, le nombre de poses parfaites.
  note(g) { return g.B.length - 1 + Math.min(0.9, g.parfaits * 0.01); } texte(g) { return `${pl(g.B.length - 1, 'tête')}` + (g.parfaits ? `, ${pl(g.parfaits, 'parfaite')}` : ''); }
  un(g) { const T = g.tete; return [g.attente > 0 ? 2 : T.q === 'grue' ? 0 : T.rate ? 3 : 1, c2(T.q === 'grue' ? T.t : T.x), c2(T.q === 'grue' ? 0 : T.y), c2(g.pire), 0, (g.B.length - 1) * 10, ...g.B.map(c2)]; }
}

// ---------- le duel : deux bernard-l'ermite et une coquille ----------
export class Corde extends Jeu {
  static type = 'corde'; // joueurs[0] attaque, joueurs[1] porte la coquille et part avec un pas d'avance.
  ouvrir() { this.p = -J.CORDE.avance; this.v = 0; for (const g of this.g) Object.assign(g, { gele: 0, bons: 0 }); }
  recevoir(g, v) { if (v.a === 1) { g.a = true; g.retard = retard(this.t, v.h); } }
  battre(dt) {
    this.g.forEach((g, k) => { const s = k ? -1 : 1; g.gele = Math.max(0, g.gele - dt); if (!g.a || g.gele) return; const e = Math.abs(J.aiguille(this.t - (g.retard || 0))); g.retard = 0; if (e < J.CORDE.zone) { const f = 1 - e / J.CORDE.zone * 0.55; this.v += s * f * 2.25; g.gele = 0.34; g.bons++; this.ev.push(['tire', g.id, c2(f)]); } else { this.v -= s * 0.6; g.gele = 0.55; this.ev.push(['glisse', g.id]); } });
    this.v *= Math.exp(-dt * 3.4); this.p = borne(this.p + this.v * dt, -1, 1); if (Math.abs(this.p) >= 1 && this.finA === undefined) { this.finA = this.t; this.fini = true; }
  }
  penser(g) { const b = g.bot, x = J.aiguille(this.t); if (g.gele) { b.e = undefined; return; } if (b.e === undefined) { b.e = this.bruit(g, 0.55); b.x = x; b.saute = this.h() < 0.3 * (1 - g.niveau); } if ((x - b.e) * (b.x - b.e) <= 0 && x !== b.x) { if (b.saute) b.saute = false; else g.a = true; b.e = undefined; } b.x = x; }
  get gagnant() { return this.p > 0 ? this.g[0].id : this.g[1].id; } note(g) { return g.k ? -this.p : this.p; } texte(g) { return pl(g.bons, 'bonne traction').replace('bonne tractions', 'bonnes tractions'); }
  un(g) { return [c2(g.gele), g.bons]; } plus() { return { p: c2(this.p) }; }
}
export const CLASSES = Object.fromEntries([Radeau, Dalles, Tronc, Noix, Braise, Pirogue, Luge, Apnee, Fronde, Totem, Corde].map((C) => [C.type, C]));
export const creer = (type, o) => new CLASSES[type](o);
