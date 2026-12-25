// Une course de « Porcelaine », sans réseau : chacun sur sa piste, neuf épreuves, sept gestes, et les joueurs IA.
// Le parcours est dans public/porcelaine-piste.js, partagé avec les écrans. Tout se compte en secondes et en mètres.
import '../public/porcelaine-piste.js';
const P = globalThis.PorcelainePiste, borne = (x, a, b) => Math.max(a, Math.min(b, x));

// Aucun objet, aucun dé : la même piste pour tous, et le temps décide seul. Ce qui suit est mesuré par outils/porcelaine-mesures.js.
export const REGLES = {
  lire: 1.7,                   // devant chaque épreuve, le même arrêt pour tous : le temps de lire le geste et de régler le téléphone
  bris: 1.5, vide: 0.5, abri: 1.1,        // cassé : une seconde et demie pour se recoller à l'or, puis une seconde sans danger
  pitie: 3,                    // au troisième bris au même endroit, on se recolle de l'autre côté : 4,5 s perdues, plus que l'attente la plus longue (2 s), mais personne ne reste bloqué
  marche: 5.2, cadence: 5,     // marcher en secouant : pleine vitesse à cinq secousses par seconde. Au-delà, rien de plus : ce n'est pas une épreuve de force
  silence: 0.32,               // plus de secousse depuis 0,32 s : on s'arrête net
  saut: 0.8, haut: 1.7,        // un saut dure 0,8 s
  fil: 3, court: 1.6, chute: 0.9, // sur le fil : 3 m/s bien droit. Courir va 1,6 fois plus vite, mais le balancier part deux fois plus fort : rentable seulement pour qui tient bien
  glisse: 9.5, porte: 1.7, glisseMax: 16, // une porte passée accélère, une porte ratée freine d'autant
  poumon: 4.5, reprise: 2.2,   // 4,5 s de souffle, 2,2 s pour le reprendre : au doigt comme au micro, on avance par bouffées
  bulle: 4.7, plein: 2.4,      // passer au milieu de l'anneau donne un petit élan
  tour: 250,                   // tourner sur soi-même : 250 degrés par seconde comptent au plus, pour que personne ne tombe
  retard: 0.32,                // après l'ouverture de l'œil, le temps de réagir avant d'être vu
};
export const LIMITE = 240;     // au bout de quatre minutes, on s'arrête quoi qu'il arrive
const R = REGLES, PAR = { parfait: 0.11, bien: 0.27 };

export class Monde {
  // joueurs : [{ id, niveau, ia() }]. ia() dit si l'ordinateur tient ce joueur en ce moment.
  constructor({ graine = 1 + Math.floor(Math.random() * 2e9), epreuves = P.LIEUX[0].epreuves, joueurs, hasard = Math.random, reste = 90 }) {
    Object.assign(this, { graine, epreuves, h: hasard, t: 0, fini: false, ev: [], arrives: 0, compte: null, reste }); this.C = P.parcours(graine, epreuves);
    this.g = joueurs.map((j) => ({ id: j.id, niveau: j.niveau ?? 0.5, ia: j.ia || (() => true), s: 0, x: 0, y: 0, vy: 0, vx: 0, v: 0, k: -1, ph: 'marche', tp: 0, abri: 0, bris: 0, lieuBris: '', tas: 0, temps: null, place: 0, etapes: [], couru: 0, muet: 0, bot: {}, jeton: 3 })); for (const g of this.g) this.raz(g);
  }
  de(id) { return this.g.find((g) => g.id === id); }
  e(g) { return this.C.E[g.k]; }
  raz(g) { Object.assign(g, { x: 0, y: 0, vy: 0, vx: 0, v: 0, cad: 0, vu: 9, p: 0, b: 0, court: false, a: 0, va: 0, air: 1, vide: false, i: 0, t0: this.t, saut: 0, porte: 0, tombe: null, elan: 0, tour: 0, cumul: 0, pose: null, but: 0, coup: 0 }); }

  // ---------- les gestes ----------
  // k : secousses ; j : sauter ; c : taper à gauche (0) ou à droite (1), d : écart entre la tape et l'anneau, vu du téléphone ; p : penché, -1 à 1 ; r : courir sur le fil ;
  // x : où ce téléphone dessine sa figurine ; b : souffle ou voix, 0 à 1 ; w : degrés tournés depuis le dernier envoi, positifs vers la droite
  geste(g, v) {
    if (g.ph !== 'jeu') return; const E = this.e(g), T = E.type; g.muet = 0; if (Number.isFinite(v.x)) { g.xv = v.x; g.xt = this.t; }
    if (Number.isFinite(v.p)) g.p = borne(v.p, -1, 1); if (Number.isFinite(v.b)) g.b = borne(v.b, 0, 1); if (v.r === 0 || v.r === 1) g.court = v.r === 1;
    if (Number.isInteger(v.k) && v.k > 0 && (T === 'pendules' || T === 'tapis' || T === 'dragon')) for (let i = 0; i < Math.min(4, v.k); i++) if (g.jeton >= 1) { g.jeton--; g.cad += 2; g.vu = 0; }
    if (v.j === 1 && (T === 'pendules' || T === 'tapis') && g.saut <= 0 && !(g.tombe && g.tombe.t > 0.14)) { g.tombe = null; g.y = 0; // un doigt en retard d'un clin d'œil : le saut rattrape la chute
      g.saut = R.saut; this.ev.push(['saut', g.id]); }
    if ((v.c === 0 || v.c === 1) && T === 'bols') this.taper(g, E, v.c, v.d); if (Number.isFinite(v.w) && T === 'valse') g.cumul = borne(g.cumul + v.w, -140, 140);
  }
  taper(g, E, c, d) {
    if (g.saut > 0 || g.coup > 0) return; const b = E.O[g.i]; if (!b) return;
    // Le téléphone sait mieux que le Wi-Fi quand le doigt est tombé : on le croit s'il dit à peu près la même heure que nous.
    let q = this.t - g.t0 - P.ANNEAU; if (Number.isFinite(d) && Math.abs(d - q) < 0.3) q = d; const e = Math.abs(q);
    if (c !== b.c || e > PAR.bien) { g.coup = 0.6; g.t0 = this.t + 0.6 - 0.35; this.ev.push(['faux', g.id, c !== b.c ? 1 : 0]); return; }
    const p = e <= PAR.parfait; g.saut = g.long = p ? 0.3 : 0.48; g.but = b.s; g.de = g.s; g.dx = g.x; g.i++; g.serie = p ? (g.serie || 0) + 1 : 0; this.ev.push([p ? 'parfait' : 'bien', g.id, g.i, g.serie]);
  }

  // ---------- casser, recoller ----------
  // ou : où l'on repart. apres : où l'on repart quand la piste a pitié.
  // Dans le vide : on tombe pour de vrai, et on ne casse qu'en bas. Les pieds dépassent le bord avant de basculer.
  tomber(g, cause, cle, ou, apres, mur) { if (g.tombe) return; g.tombe = { t: 0, cause, cle, ou, apres, mur, de: g.a < 0 ? -1 : 1 }; g.vy = 0; g.saut = 0; g.abri = 0; this.ev.push(['chute', g.id, cause]); }
  chuter(g, E, dt) {
    const c = g.tombe; c.t += dt; g.vy -= 27 * dt; g.y += g.vy * dt; if (c.mur !== undefined) g.s = Math.min(E.d + c.mur, g.s + g.v * 0.7 * dt); else { g.a = borne(g.a + c.de * 2.4 * dt, -1.7, 1.7); g.x += c.de * 1.8 * dt; g.s += g.v * 0.5 * dt; }
    if (c.t >= R.vide - 1e-6) { this.casser(g, c.cause, c.cle, c.ou, c.apres); g.tp -= R.vide; g.s = E.d + borne(g.repart.s, 0, E.f - E.d - 0.2); g.y = g.x = 0; g.tombe = null; } // la même peine qu'un choc : une seconde et demie en tout
  }
  casser(g, cause, cle, ou, apres) {
    if (g.abri > 0 || g.ph !== 'jeu') return; const c = g.k + ':' + cle; g.tas = g.lieuBris === c ? g.tas + 1 : 1; g.lieuBris = c; const pitie = g.tas >= R.pitie; if (pitie) g.tas = 0;
    g.bris++; g.ph = 'bris'; g.tp = R.bris; g.repart = pitie ? apres : ou; g.v = 0; g.cad = 0; this.ev.push(['bris', g.id, cause, pitie ? 1 : 0]);
  }
  recoller(g) {
    const E = this.e(g), r = g.repart; g.ph = 'jeu'; g.abri = R.abri; g.s = E.d + borne(r.s, 0, E.f - E.d - 0.2); if (r.x !== undefined) g.x = r.x; if (r.y !== undefined) g.y = r.y; else if (E.type !== 'bulle') g.y = 0; g.vy = g.vx = g.saut = g.a = g.va = 0; g.v = r.v || 0; g.bot = {}; this.ev.push(['recolle', g.id]);
  }

  // ---------- le temps ----------
  pas(dt) {
    if (this.fini) return; this.t += dt;
    for (const g of this.g) {
      g.jeton = Math.min(4, g.jeton + 14 * dt); if (g.ph === 'fini') continue; g.abri = Math.max(0, g.abri - dt); g.muet += dt;
      if (g.ph === 'bris') { if ((g.tp -= dt) <= 0) this.recoller(g); continue; }
      if (g.ph === 'lire') { if ((g.tp -= dt) <= 0) { this.raz(g); g.ph = 'jeu'; g.y = this.e(g).type === 'bulle' ? 2.6 : 0; g.muet = 0; this.ev.push(['go', g.id, this.e(g).type]); } continue; }
      if (g.ph === 'marche') { this.marcher(g, dt); continue; }
      if (g.ia()) this.penser(g, dt); if (g.tombe) this.chuter(g, this.e(g), dt); else this[this.e(g).type](g, this.e(g), dt); if (g.ph === 'jeu' && g.s >= this.e(g).f - 1e-6) this.franchir(g);
    }
    const reste = this.g.filter((g) => g.ph !== 'fini'); if (this.compte !== null) this.compte -= dt;
    if (!reste.length || (this.compte !== null && this.compte <= 0) || this.t >= LIMITE) { this.fini = true; this.ev.push(['fin']); }
  }
  // Entre deux épreuves, la figurine trotte toute seule, à la même allure pour tous.
  marcher(g, dt) {
    const n = this.C.E[g.k + 1], but = n ? n.d : this.C.fin; g.v += (7.5 - g.v) * Math.min(1, dt * 6); g.s += g.v * dt; g.x -= g.x * Math.min(1, dt * 5); g.y -= g.y * Math.min(1, dt * 6); if (g.s < but) return;
    g.s = but; if (n) { g.k++; g.ph = 'lire'; g.tp = R.lire; g.v = 0; g.x = g.y = 0; g.a = 0; g.air = 1; g.i = 0; g.tour = 0; this.ev.push(['lire', g.id, n.type, g.k]); return; }
    g.ph = 'fini'; g.temps = this.t; g.v = 0; g.place = ++this.arrives; this.ev.push(['arrive', g.id, g.place, Math.round(this.t * 10) / 10]);
    if (g.place === 1 && this.g.length > 1) { this.compte = this.reste; this.ev.push(['compte', Math.round(this.reste)]); }
  }
  franchir(g) { const E = this.e(g); g.s = E.f; g.etapes.push(Math.round(this.t * 10) / 10); g.ph = 'marche'; g.v = Math.max(4, Math.min(9, g.v)); g.saut = 0; g.court = false; g.b = 0; this.ev.push(['passe', g.id, g.k, E.type]); }

  // Le téléphone dessine sa figurine un peu en avance sur nous. Quand les deux ne sont pas d'accord, le joueur a raison : ce qu'il a vu passer est passé.
  vu(g) { return g.xt > this.t - 0.3 && Math.abs(g.xv - g.x) < 1.4 ? g.xv : g.x; }

  // ---------- les épreuves ----------
  avancer(g, dt) { // en secouant
    g.vu += dt; g.cad *= Math.exp(-2 * dt); const va = g.vu > R.silence ? 0 : R.marche * Math.min(1, g.cad / R.cadence); g.v += (va - g.v) * Math.min(1, dt * (va < g.v ? 16 : 9)); if (g.v < 0.05) g.v = 0;
  }
  tapis(g, E, dt) { this.pendules(g, E, dt); }
  pendules(g, E, dt) {
    this.avancer(g, dt); let v = g.v; if (g.saut > 0) { g.saut -= dt; const u = 1 - Math.max(0, g.saut) / R.saut; g.y = 4 * R.haut * u * (1 - u); v = Math.max(v, 4.2); if (g.saut <= 0) { g.saut = 0; g.y = 0; } }
    const s0 = g.s - E.d, t = this.t, sol = E.O.find((o) => o.q === 'tapis' && s0 >= o.s && s0 < o.f); if (g.saut <= 0) g.porte += ((sol ? sol.v : 0) - g.porte) * Math.min(1, dt * 14); let s = Math.max(0, s0 + (v + g.porte) * dt); if (sol && sol.v < 0 && v < 0.05) s = Math.max(s, sol.s - 0.05); // en l'air, on garde l'élan du tapis
    for (const o of E.O) {
      if (o.q === 'tampon') { const [, e] = P.tampon(o, t); if (e === 'pose' && s0 <= o.s - P.TAMPON.r + 0.01) s = Math.min(s, o.s - P.TAMPON.r); else if (e === 'tombe' && Math.abs(s - o.s) < P.TAMPON.r) { g.s = E.d + s; return this.casser(g, 'tampon', 'o' + o.s, { s: o.s - 2.4 }, { s: o.s + 1.6 }); } }
      if (o.q === 'boule' && Math.abs(s - o.s) < P.BOULE.long && Math.abs(P.boule(o, t)) < P.BOULE.r) { g.s = E.d + s; return this.casser(g, 'boule', 'o' + o.s, { s: o.s - 2.2 }, { s: o.s + 1.4 }); }
      if (o.q === 'trou' && g.y <= 0.02 && s > o.s + 0.4 && s < o.s + o.l - 0.3) { g.s = E.d + s; return this.tomber(g, 'trou', 'o' + o.s, { s: o.s - 1.3 }, { s: o.s + o.l + 0.6 }, o.s + o.l - 0.5); }
      if (o.q === 'rouleau' && g.y < 1 && s > o.s && s < o.f) for (const p of P.rouleaux(o, t)) if (Math.abs(p - s) < P.ROULEAU.r) { g.s = E.d + s; return this.casser(g, 'rouleau', 'o' + o.s, { s: Math.max(o.s - 0.6, s - 5) }, { s: o.f + 0.6 }); }
    }
    g.s = E.d + s;
  }
  dragon(g, E, dt) {
    this.avancer(g, dt); g.s += g.v * dt; const [, o, f] = P.oeil(this.C, this.t);
    if (g.v > 0.7 && this.t > o + R.retard && this.t < f) { const s = g.s - E.d; this.casser(g, 'dragon', 'd' + Math.floor(s / 6), { s: s - 3 }, { s: s + 3 }); }
  }
  bols(g, E, dt) {
    if (g.coup > 0) { g.coup = Math.max(0, g.coup - dt); return; }
    if (g.saut > 0) { g.saut -= dt; const b = E.O[g.i - 1], u = 1 - Math.max(0, g.saut) / g.long; g.s = g.de + (E.d + b.s - g.de) * u; g.x = g.dx + (b.x - g.dx) * u; g.y = 4 * 1.1 * u * (1 - u); if (g.saut <= 0) { g.saut = 0; g.y = 0; g.t0 = this.t; if (g.i >= E.O.length) g.s = E.f; } return; }
    if (this.t - g.t0 > P.ANNEAU + 0.45) { g.t0 = this.t; g.serie = 0; } // l'anneau se referme sans nous : il recommence
  }
  fil(g, E, dt) {
    const s = g.s - E.d; g.pose = null;
    for (const o of E.O) { const d = s - o.s; if (d > 0 && d < 5.5) { g.pose = o; if (!g.bot['v' + o.s]) { g.bot['v' + o.s] = 1; this.ev.push(['papillon', g.id, o.c]); } } }
    P.balancer(g, g.p, P.poussee(E, s, this.t), E.niv, g.court, dt); if (g.abri > 0 && Math.abs(g.a) > R.chute * 0.8) { g.a = Math.sign(g.a) * R.chute * 0.8; g.va = 0; } // recollé : le temps de se remettre droit
    g.v = R.fil * (g.court ? R.court : 1) * (1 - 0.4 * Math.min(1, Math.abs(g.a) / R.chute)); g.s += g.v * dt; if (g.court) g.couru += dt;
    if (Math.abs(g.a) > R.chute) { const n = Math.floor(s / 11) * 11; if (g.abri <= 0) this.tomber(g, 'fil', 'n' + n, { s: Math.max(n, s - 4) }, { s: n + 11 }); }
  }
  // Glisser et naviguer : la figurine va là où penche le téléphone, sans élan ni retard.
  cote(g, dt, large, vite) { const vx = borne((g.p * large - g.x) * 6, -vite, vite); g.vx += (vx - g.vx) * Math.min(1, dt * 12); g.x = borne(g.x + g.vx * dt, -large, large); }
  glisse(g, E, dt) {
    const s0 = g.s - E.d, base = R.glisse + E.niv * 0.5; g.v += (base - g.v) * Math.min(1, dt * (g.v < base ? 1.6 : 0.22)); this.cote(g, dt, 5, 8.5); const s = s0 + g.v * dt; g.s = E.d + s;
    for (; g.i < E.O.length && E.O[g.i].s <= s; g.i++) {
      const o = E.O[g.i], d = Math.min(Math.abs(o.x - g.x), 9), dv = Math.abs(o.x - this.vu(g)); if (o.q === 'porte') { const ok = Math.min(d, dv) < 1.55; g.v = borne(g.v + (ok ? R.porte : -R.porte), 6, R.glisseMax); g.serie = ok ? (g.serie || 0) + 1 : 0; this.ev.push([ok ? 'porte' : 'rate', g.id, g.i, g.serie]); }
      else if (Math.max(d, dv) < 0.95 && g.abri <= 0) { g.i++; return this.casser(g, 'vase', 'v' + o.s, { s: o.s + 0.8, v: 5, x: g.x }, { s: o.s + 0.8, v: 5, x: g.x }); }
    }
  }
  souffler(g, dt) { // les poumons : ils se vident en soufflant, se remplissent en se taisant. Vidés, il faut reprendre un tiers du souffle.
    const b = g.vide ? 0 : g.b > 0.12 ? g.b : 0; if (b) { g.air -= dt / R.poumon * (0.35 + 0.65 * b); if (g.air <= 0) { g.air = 0; g.vide = true; this.ev.push(['essouffle', g.id]); } } else if (g.b < 0.12 || g.vide) { g.air = Math.min(1, g.air + dt / R.reprise); if (g.air > 0.34) g.vide = false; } return b;
  }
  voile(g, E, dt) {
    const b = this.souffler(g, dt), s0 = g.s - E.d; g.v = Math.min(9, g.v + (b * 8 - g.v * 0.85) * dt); if (E.niv) g.derive = P.rafale(this.t * 0.8) * E.niv * 0.5; else g.derive = 0; const large = 4.6, vite = 1.2 + Math.min(1, g.v / 3) * 6.5, vx = borne((g.p * large - g.x) * 4, -vite, vite) + g.derive; g.vx += (vx - g.vx) * Math.min(1, dt * 7); g.x = borne(g.x + g.vx * dt, -large, large); let s = s0 + g.v * dt;
    for (const o of E.O) {
      if (o.q === 'courant') { if (s0 < o.s && s >= o.s && Math.abs(o.x - g.x) < 1.3) { g.v = Math.min(9, g.v + 3); this.ev.push(['courant', g.id]); } continue; }
      // Un sucre est solide : de face, il arrête la barque, qui glisse le long jusqu'à se dégager ; de côté, on le frôle. Jamais de retour en arrière.
      const c = P.heurte(o, s, g.x); if (!c || !P.heurte(o, s, this.vu(g), 0.15)) continue;
      if (c[0]) { if (g.abri <= 0) { g.bris++; g.v = 0; this.ev.push(['cogne', g.id]); } g.abri = 0.9; s = Math.max(Math.min(s, s0), Math.min(s, c[1])); g.v = Math.min(g.v, 1.5); g.vx = c[3] * 3; g.x = borne(g.x + c[3] * 3 * dt, -large, large); }
      else { g.x = borne(c[2], -large, large); g.v *= 1 - dt; }
    }
    g.s = E.d + s;
  }
  valse(g, E, dt) {
    const max = R.tour * dt, w = borne(g.cumul, -max, max), o = E.O[Math.min(3, Math.floor(g.tour / P.RONDE.tour + 1e-6))]; g.cumul -= w; g.cumul *= Math.exp(-3 * dt); const u = w * o.c; g.va = w / dt;
    if (u > 0) { const n = Math.floor(g.tour / P.RONDE.tour + 1e-6); g.tour = Math.min((n + 1) * P.RONDE.tour, g.tour + u); if (g.tour >= (n + 1) * P.RONDE.tour - 1e-6) { g.cumul = 0; this.ev.push(['tour', g.id, n + 1]); } }
    const L = E.f - E.d, s = g.tour / (4 * P.RONDE.tour) * L; g.v = (s - (g.s - E.d)) / dt; g.s = E.d + s; g.a = (g.a + w * Math.PI / 180) % (Math.PI * 2);
  }
  bulle(g, E, dt) {
    const s0 = g.s - E.d; g.elan = Math.max(0, g.elan - dt * 1.4); g.v = R.bulle + g.elan; g.vy += (g.b * 15 - 6 - g.vy * 2) * dt; g.y += g.vy * dt; if (g.y < 0.6) { g.y = 0.6; g.vy = Math.max(0, g.vy); } if (g.y > 7.4) { g.y = 7.4; g.vy = Math.min(0, g.vy); } const s = s0 + g.v * dt; g.s = E.d + s;
    for (const o of E.O) if (s0 < o.s && s >= o.s) { const d = Math.abs(g.y - o.y); if (d > o.o - 0.42) { if (g.abri <= 0) return this.casser(g, 'pique', 'p' + o.s, { s: o.s - 5.5, y: o.y }, { s: o.s + 0.8, y: o.y }); } else if (d < 0.5) { g.elan = R.plein; this.ev.push(['centre', g.id]); } else this.ev.push(['anneau', g.id]); }
  }

  // ---------- les joueurs IA : des yeux, des mains, un retard et des erreurs selon leur niveau ----------
  penser(g, dt) {
    const B = g.bot, h = this.h, mou = 1 - g.niveau, E = this.e(g), s = g.s - E.d, t = this.t; B.t = (B.t ?? h() * 0.2) - dt; const T = E.type;
    if (T === 'pendules' || T === 'tapis' || T === 'dragon') {
      B.k = (B.k ?? 0) - dt; let va = true;
      if (T === 'dragon') { const [r, o, f] = P.oeil(this.C, t); if (B.w !== r) { B.w = r; B.peur = r + 0.15 + mou * 0.9 * h() + (h() < mou * 0.28 ? 0.8 : 0); B.ose = f + 0.12 + mou * 0.5 * h(); } va = t < B.peur || t > B.ose; if (t < r) va = true; }
      else for (const o of E.O) {
        const c = 'e' + o.s; B[c] ??= (h() - 0.5) * mou * 0.75; const d = o.s - s, err = B[c];
        // S'arrêter prend du temps (le silence, puis l'élan) : on décide deux mètres avant la boule, et on repart de l'arrêt en visant l'heure où l'on passera.
        if (o.q === 'boule' && d > 1.05 && d < 3.4 && g.saut <= 0) { const part = g.v < 2 ? 0.3 : 0.05, va2 = T === 'tapis' ? R.marche * Math.min(1, (3.6 + g.niveau * 2.2) / R.cadence) + Math.min(0, g.porte) : 4.7, t1 = t + part + (d - 0.95) / va2, t2 = t + part + (d + 0.95) / va2; let bon = true; for (let q = t1 - 0.08; q <= t2 + 0.1; q += 0.06) if (Math.abs(P.boule(o, q + err * 0.6)) < P.BOULE.r + 0.15 - mou * 0.1) bon = false; if (!bon) va = false; }
        if (o.q === 'tampon' && d > 0 && d < 2.8) { const v = 4.6, t1 = t + Math.max(0, d - 1.2) / v + 0.1, t2 = t + (d + 1.2) / v + 0.15; for (let q = t1; q <= t2; q += 0.06) if (P.tampon(o, q + err * 0.5)[1] !== 'leve') { if (d > 1.3) va = false; } }
        if (o.q === 'trou' && g.saut <= 0 && d < 0.55 + err * 1.5 && d > -0.24) this.geste(g, { j: 1 });
        if (o.q === 'rouleau' && g.saut <= 0 && s > o.s - 1.5 && s < o.f) for (const p of P.roulis(o, t).reste < 0.35 ? [...P.rouleaux(o, t), o.f + 1] : P.rouleaux(o, t)) if (p > s && p - s < 3.5 + err * 3.4 && p - s > 0.5) { this.geste(g, { j: 1 }); break; }
      }
      if (va && B.k <= 0) { B.k = 1 / (3.7 + g.niveau * 2.2) * (0.85 + h() * 0.3); this.geste(g, { k: 1 }); } return;
    }
    if (T === 'bols') { if (g.saut > 0 || g.coup > 0) { B.b = null; return; } if (B.b == null || B.t0 !== g.t0) { B.t0 = g.t0; B.b = g.t0 + P.ANNEAU + (h() + h() + h() - 1.5) * (0.06 + mou * 0.32); B.c = h() < mou * 0.09 ? 1 : 0; } const o = E.O[g.i]; if (o && t >= B.b) { this.geste(g, { c: B.c ? 1 - o.c : o.c }); B.b = 1e9; } return; }
    if (T === 'fil') { if (B.t <= 0) { B.t = 0.1 + mou * 0.2; const [a, v] = B.vu || [0, 0]; B.vu = [g.a, g.va]; g.p = borne(-(a * 1.7 + v * 0.3) + (h() - 0.5) * (0.15 + mou * 2), -1, 1); g.court = B.ose !== undefined ? B.ose && Math.abs(g.a) < 0.3 : false; B.ose ??= h() < 0.2 + g.niveau * 0.5; } return; }
    if (T === 'glisse' || T === 'voile') {
      if (T === 'voile') { if (g.air < 0.06 + mou * 0.1 * h()) B.pause = 1; if (g.air > 0.8 + h() * 0.2) B.pause = 0; g.b = B.pause || g.vide ? 0 : 0.75 + 0.25 * g.niveau; }
      if (B.t > 0) return; B.t = 0.12 + mou * 0.22; let x = g.x; const loin = T === 'glisse' ? 13 : 9, L = E.O.filter((o) => o.s > s - 0.3 && o.s < s + loin);
      if (T === 'glisse') { const p = L.find((o) => o.q === 'porte'), v = L.find((o) => o.q === 'vase'); if (p) x = p.x; if (v && (!p || v.s < p.s) && v.s - s < 7) { const cote = Math.abs(g.x - v.x) > 0.3 ? g.x >= v.x : x >= v.x; x = cote ? Math.max(x, v.x + 1.7) : Math.min(x, v.x - 1.7); } B.but = x + (h() - 0.5) * mou * 3.4; }
      else { const c = L.find((o) => o.q === 'courant'); x = c ? c.x : g.x * 0.7; for (const o of L.filter((q) => q.q === 'sucre' && q.s - s < 6.5)) if (Math.abs(o.x - x) < 2) x = o.x + (o.x > 1.6 ? -2.5 : o.x < -1.6 ? 2.5 : g.x > o.x ? 2.5 : -2.5); B.but = x + (h() - 0.5) * mou * 2; }
      g.p = borne(B.but / (T === 'glisse' ? 5 : 4.6), -1, 1); return;
    }
    if (T === 'valse') { const o = E.O[Math.min(3, Math.floor(g.tour / P.RONDE.tour + 1e-6))]; if (B.o !== o) { B.o = o; B.att = 0.25 + mou * 0.6 + h() * 0.25; } B.att -= dt; if (B.att <= 0) g.cumul += o.c * (150 + 120 * g.niveau) * dt; return; }
    if (T === 'bulle') { if (B.t <= 0) { B.t = 0.09 + mou * 0.17; const o = E.O.find((q) => q.s > s - 0.2), y = (o ? o.y : 3.6) + (B['h' + (o ? o.s : 0)] ??= (h() - 0.5) * mou * 1.5); g.b = g.y + g.vy * 0.28 < y ? 0.7 + h() * 0.3 : 0.05; } }
  }
}
// La note d'une course : les arrivés d'abord, du plus rapide au plus lent, puis les autres selon la distance parcourue.
export const note = (g, C) => (g.temps !== null ? 1e6 - Math.round(g.temps * 100) : Math.round(g.s / C.fin * 1000));
