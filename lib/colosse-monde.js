// Une manche de Colosse, sans réseau : les grimpeurs, leur poigne, le géant et celui qui le conduit, les objets, et les joueurs IA.
// Les prises et le corps sont dans public/colosse-corps.js, partagés avec les écrans. Tout se compte en secondes et en mètres.
import '../public/colosse-corps.js';
const { PRISES, COURONNE, PORTEE, viser } = globalThis.ColosseCorps;

// La poigne, sur 100. Un bond coûte 6 + 1,2 par mètre, donc 8 à 10 : huit à dix bonds jusqu’à la couronne, d’une traite et presque à bout de forces,
// ou plus lentement en s'arrêtant sur une corniche. Doigt posé, on se cramponne et on souffle un peu ; doigt levé, on pend d'une main.
export const POIGNE = { bond: 6, metre: 1.2, cramponne: 5, pend: -7, corniche: 38, sol: 60, rattrape: 15 };
// La secousse. Doigt levé, on tombe. Doigt posé, elle coûte 11 par seconde, et jusqu'à 26 si le roi secoue vraiment fort : 18 à 42 en tout,
// donc jamais mortelle pour qui a gardé la moitié de ses forces.
export const SECOUSSE = { prevenir: 1, duree: 1.6, calme: 11, fort: 26, coups: 14, repos: 7 };
// La gifle : une voie s'allume, 1,5 s pour la quitter (deux bonds). Elle prend tout le monde sur la voie, cramponné ou non.
export const GIFLE = { prevenir: 1.5, duree: 0.45, repos: 4 };
// Un règne dure 16 s au plus, puis le géant se débarrasse de son roi. Personne ne garde donc la couronne plus d'un cinquième de la manche d'un coup.
export const REGNE = { max: 16, abri: 2 };
export const OBJETS = ['grappin', 'tonneau', 'gnole'];
const GRAVITE = 17, VITESSE_SOL = 9;
export const MAREE = { tous: 15, prevenir: 2.4, duree: 1.4, haut: 6.8, coute: 22 };
export const BRAISE = { tous: 8, prevenir: 1.8, duree: 2.4, part: 0.2 };
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

export class Monde {
  // joueurs : [{ id, ia: () => vrai si l'ordinateur joue à sa place, niveau: 0 à 1, voie }], colosse : 0 à 2
  constructor({ joueurs, colosse = 0, duree = 80, hasard = Math.random }) {
    Object.assign(this, { colosse, duree, h: hasard, t: 0, ev: [], fini: false, roi: null, regne: 0, geste: null, repos: { gifle: 3.5, secousse: 6 }, objets: [], prochainObjet: 5, tonneaux: [], vague: null, prochaineVague: 11, chaudes: null, prochaineBraise: 7, seul: 4, nTonneau: 0 });
    this.P = PRISES[colosse];
    const n = joueurs.length; // au sol, devant le ventre, dans un ordre tiré au sort
    const rangs = joueurs.map((_, i) => i).sort(() => hasard() - 0.5);
    this.g = joueurs.map((j, i) => ({ id: j.id, ia: j.ia || (() => true), niveau: j.niveau ?? 0.5, voie: j.voie, etat: 'sol', x: n > 1 ? -6.5 + 13 * rangs[i] / (n - 1) : 0, y: 0, p: -1, poigne: 100, doigt: false, dx: 0, dy: 0, cible: -1, stun: 0, objet: null, ivre: 0, regne: 0, haut: 0, regnes: 0, chutes: 0, jetes: 0, voies: [0, 0, 0], pense: hasard(), abri: 0 }));
  }
  de(id) { return this.g.find((g) => g.id === id); }
  sur(i) { return this.g.find((g) => (g.etat === 'prise' && g.p === i) || (g.etat === 'vol' && g.vers === i)); }
  chaude(i) { return !!this.chaudes && this.chaudes.l.includes(i); }
  // On ne peut pas viser la couronne tant que le roi vient de s'asseoir.
  libre(i) { return i !== COURONNE || !(this.roi && this.regne < REGNE.abri); }

  // ---------- les gestes ----------
  poser(g) {
    if (g.doigt) return; g.doigt = true; g.dx = g.dy = 0;
    if (g.etat === 'chute' && g.sauve > 0 && g.vy < 0) { // une main qui se referme au bon moment
      g.sauve--; const i = this.proche(g.x, g.y, 1.35);
      if (i >= 0 && g.poigne > 5) { g.poigne = Math.max(4, g.poigne - POIGNE.rattrape); this.accrocher(g, i); this.ev.push(['rattrape', g.id, i]); }
    }
  }
  proche(x, y, r) { let m = -1, d = r; for (const p of this.P) { if (p.i === COURONNE || this.sur(p.i) || this.chaude(p.i)) continue; const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; m = p.i; } } return m; }
  orienter(g, dx, dy) { if (g.doigt && Number.isFinite(dx) && Number.isFinite(dy)) { g.dx = borne(dx, -1, 1); g.dy = borne(dy, -1, 1); } }
  lacher(g) { if (!g.doigt) return; g.doigt = false; if (Math.hypot(g.dx, g.dy) >= 0.12 && g.stun <= 0) this.bondir(g); g.dx = g.dy = 0; }
  // La direction, tordue par la gnôle.
  tire(g) { if (g.ivre <= 0) return [g.dx, g.dy]; const a = Math.sin(this.t * 2.6 + (g.graine || 0)) * 0.62, c = Math.cos(a), s = Math.sin(a); return [g.dx * c - g.dy * s, g.dx * s + g.dy * c]; }
  visee(g) { const [dx, dy] = this.tire(g), y = g.etat === 'sol' ? 0.6 : g.y; return viser(this.colosse, g.x, y, dx, dy, (i) => this.libre(i), g.etat === 'prise' ? g.p : -1); }
  bondir(g) {
    if (g.etat !== 'prise' && g.etat !== 'sol') return;
    const i = this.visee(g);
    if (i < 0) {
      // Viser le haut sans rien à portée : il court sous la prise basse la plus proche, du côté visé, et saute tout seul en arrivant.
      if (g.etat === 'sol' && g.dy > 0.25) { let m = null, d = 1e9; for (const p of this.P) { if (p.i === COURONNE || p.y > 3.6 || this.chaude(p.i)) continue; const e = Math.abs(p.x - g.x) + (Math.sign(p.x - g.x) === Math.sign(g.dx) || Math.abs(g.dx) < 0.15 ? 0 : 6 * Math.abs(g.dx)); if (e < d) { d = e; m = p; } } if (m) { g.marche = m.x; g.elan = m.i; } return; }
      if (g.etat === 'sol' && Math.abs(g.dx) > 0.15) g.marche = borne(g.x + Math.sign(g.dx) * (1.5 + 3 * Math.abs(g.dx)), -14, 14); return;
    }
    this.sauter(g, i);
  }
  sauter(g, i) {
    const p = this.P[i], d = Math.hypot(p.x - g.x, p.y - g.y); g.elan = null; if (g.etat === 'prise') g.poigne = Math.max(0, g.poigne - POIGNE.bond - POIGNE.metre * d);
    Object.assign(g, { etat: 'vol', x0: g.x, y0: g.y, de: g.p, vers: i, u: 0, T: 0.3 + d * 0.07, p: -1, marche: null }); this.ev.push(['bond', g.id, i]);
  }
  accrocher(g, i) {
    const p = this.P[i]; Object.assign(g, { etat: 'prise', p: i, x: p.x, y: p.y, vers: -1, de: -1 }); if (g.y > g.haut) g.haut = g.y; g.voies[p.zone]++;
    const o = this.objets.find((q) => q.p === i); if (o && !g.objet) { g.objet = o.type; this.objets = this.objets.filter((q) => q !== o); this.ev.push(['objet', g.id, o.type]); }
  }
  arriver(g) {
    const i = g.vers;
    if (i === COURONNE) return this.libre(i) ? this.couronner(g) : this.tomber(g, 'abri');
    if (this.chaude(i) && this.chaudes.t >= BRAISE.prevenir) { this.accrocher(g, i); return this.tomber(g, 'braise'); }
    const autre = this.g.find((q) => q !== g && q.etat === 'prise' && q.p === i); this.accrocher(g, i);
    if (autre) { g.jetes++; this.ev.push(['pousse', g.id, autre.id]); this.tomber(autre, 'pousse', g.id); }
  }
  // cause : 'pousse', 'secousse', 'gifle', 'force' (à bout de poigne), 'braise', 'vague', 'tonneau', 'roi', 'abri'. Jeté : impossible de se rattraper.
  tomber(g, cause, par) {
    if (g.etat === 'sol' || g.etat === 'chute') return; const jete = ['gifle', 'roi', 'vague'].includes(cause), cote = g.x < 0 || (g.x === 0 && this.h() < 0.5) ? -1 : 1;
    Object.assign(g, { etat: 'chute', p: -1, vers: -1, vy: jete ? 7 : cause === 'pousse' ? 2 : 0, vx: jete ? cote * (2 + this.h() * 3) : 0, sauve: jete ? 0 : 2, cause, doigt: g.doigt && jete }); g.chutes++; this.ev.push(['tombe', g.id, cause, par ?? null]);
  }
  couronner(g) {
    const r = this.roi; if (r) { r.etat = 'roi2'; this.tomber(r, 'roi', g.id); }
    const p = this.P[COURONNE]; Object.assign(g, { etat: 'roi', p: COURONNE, x: p.x, y: p.y, vers: -1, poigne: 100, ivre: 0 }); g.haut = p.y; g.regnes++; this.roi = g; this.regne = 0; this.repos = { gifle: 1.2, secousse: 3 };
    this.ev.push(['couronne', g.id, r ? r.id : null]);
  }
  // Les ordres du roi. n : la voie à gifler, ou 'secousse'. Un seul geste à la fois : une gifle ne tombe jamais pendant une secousse.
  ordonner(g, n) {
    if (this.roi !== g || this.geste) return false;
    if (n === 'secousse') { if (this.repos.secousse > 0) return false; this.lancer('secousse', -1); this.repos.secousse = SECOUSSE.repos; return true; }
    if (![0, 1, 2].includes(n) || this.repos.gifle > 0) return false; this.lancer('gifle', n); this.repos.gifle = GIFLE.repos; return true;
  }
  coup(g) { const s = this.geste; if (this.roi === g && s && s.type === 'secousse') s.coups = Math.min(SECOUSSE.coups, s.coups + 1); }
  lancer(type, zone) {
    let main = zone === 0 ? 1 : zone === 2 ? 0 : this.g.filter((g) => g.etat === 'prise' && this.P[g.p].zone === 0).length <= this.g.filter((g) => g.etat === 'prise' && this.P[g.p].zone === 2).length ? 0 : 1;
    this.geste = { type, zone, main, t: 0, coups: 0, fait: false, auto: !this.roi }; this.ev.push([type, zone, this.roi ? this.roi.id : null]);
  }
  // Un objet par grimpeur, un seul à la fois. Leur valeur est mesurée par outils/colosse-mesures.js.
  utiliser(g) {
    if (!g.objet || g.stun > 0 || !['prise', 'vol'].includes(g.etat)) return; const o = g.objet;
    if (o === 'gnole') { g.poigne = 100; g.ivre = 6; g.graine = this.h() * 6; this.ev.push(['gnole', g.id]); }
    if (o === 'tonneau') { if (g.etat !== 'prise') return; this.tonneaux.push({ n: ++this.nTonneau, x: g.x, y: g.y - 0.8, vy: 0, par: g.id }); this.ev.push(['tonneau', g.id]); }
    if (o === 'grappin') {
      if (g.etat !== 'prise') return; const v = this.g.filter((q) => q !== g && q.etat === 'prise' && q.y > g.y + 0.5).sort((a, b) => a.y - b.y)[0];
      if (v) { const a = g.p, b = v.p; this.accrocher(g, b); this.accrocher(v, a); this.ev.push(['echange', g.id, v.id]); }
      else { const i = this.P[g.p].voisins.filter((k) => k !== COURONNE && !this.sur(k) && !this.chaude(k)).sort((a, b) => this.P[b].y - this.P[a].y)[0]; if (i === undefined || this.P[i].y <= g.y) return; g.objet = null; this.accrocher(g, i); this.ev.push(['hisse', g.id, i]); }
      g.poigne = Math.max(5, g.poigne - 36);
    }
    if (g.objet === o) g.objet = null;
  }

  // ---------- le temps ----------
  pas(dt) {
    if (this.fini) return; this.t += dt;
    for (const k in this.repos) this.repos[k] = Math.max(0, this.repos[k] - dt);
    this.colere(dt); this.saison(dt); this.semer(dt); this.rouler(dt);
    for (const g of this.g) { if (g.ia()) this.penser(g, dt); this.avancer(g, dt); }
    if (this.roi) {
      this.regne += dt; this.roi.regne += dt;
      if (this.regne >= REGNE.max) { const r = this.roi; this.roi = null; r.etat = 'roi2'; this.ev.push(['lasse', r.id]); this.tomber(r, 'roi'); this.seul = 3; }
    }
    if (this.t >= this.duree) { this.fini = true; this.ev.push(['fin']); }
  }
  avancer(g, dt) {
    g.stun = Math.max(0, g.stun - dt); g.ivre = Math.max(0, g.ivre - dt);
    g.cible = g.doigt && g.stun <= 0 && ['prise', 'sol'].includes(g.etat) ? this.visee(g) : -1;
    if (g.etat === 'sol') { g.poigne = Math.min(100, g.poigne + POIGNE.sol * dt); if (g.marche != null) { const d = g.marche - g.x, v = VITESSE_SOL * dt; if (Math.abs(d) <= v) { g.x = g.marche; g.marche = null; if (g.elan != null && g.stun <= 0) return this.sauter(g, g.elan); } else g.x += Math.sign(d) * v; } return; }
    if (g.etat === 'vol') { g.u += dt / g.T; const p = this.P[g.vers], u = Math.min(1, g.u); g.x = g.x0 + (p.x - g.x0) * u; g.y = g.y0 + (p.y - g.y0) * u; if (g.u >= 1) this.arriver(g); return; }
    if (g.etat === 'chute') {
      g.vy = Math.max(-15, g.vy - GRAVITE * dt); g.y += g.vy * dt; g.x = borne(g.x + g.vx * dt, -15, 15);
      if (g.y <= 0) { Object.assign(g, { etat: 'sol', y: 0, stun: 0.9, doigt: false, marche: null, elan: null, poigne: Math.max(g.poigne, 45) }); this.ev.push(['sol', g.id]); } return;
    }
    if (g.etat !== 'prise') return;
    const p = this.P[g.p], s = this.geste, secoue = s && s.type === 'secousse' && s.t >= SECOUSSE.prevenir;
    if (secoue && g.ivre <= 0) { if (!g.doigt) return this.tomber(g, 'secousse', this.roi && this.roi.id); g.poigne -= (SECOUSSE.calme + (SECOUSSE.fort - SECOUSSE.calme) * s.coups / SECOUSSE.coups) * dt; }
    else g.poigne += (p.r ? POIGNE.corniche : g.doigt ? POIGNE.cramponne : POIGNE.pend) * dt;
    g.poigne = Math.min(100, g.poigne); if (g.poigne <= 0) { g.poigne = 0; this.tomber(g, 'force'); }
  }
  // La colère du géant : ce que le roi lui a demandé, ou la sienne quand la couronne est libre.
  colere(dt) {
    const s = this.geste;
    if (!s) {
      if (!this.roi) { this.seul -= dt; if (this.seul <= 0) { this.seul = 4.5 + this.h() * 2; if (this.h() < 0.38 && this.repos.secousse <= 0) { this.lancer('secousse', -1); this.geste.coups = 4; this.repos.secousse = SECOUSSE.repos; } else this.lancer('gifle', this.guetter()); } }
      return;
    }
    s.t += dt; const G = s.type === 'gifle' ? GIFLE : SECOUSSE;
    if (s.type === 'gifle' && !s.fait && s.t >= G.prevenir) { s.fait = true; let n = 0; for (const g of this.g) if ((g.etat === 'prise' && this.P[g.p].zone === s.zone) || (g.etat === 'vol' && this.P[g.vers].zone === s.zone && g.vers !== COURONNE && Math.abs(g.x) > 5 === (s.zone !== 1))) { n++; this.tomber(g, 'gifle', this.roi && this.roi.id); } this.ev.push(['claque', s.zone, n]); }
    if (s.type === 'secousse' && !s.fait && s.t >= G.prevenir) { s.fait = true; this.ev.push(['tremble', s.coups]); }
    if (s.t >= G.prevenir + G.duree) this.geste = null;
  }
  // Sans roi, le géant surveille la voie que chacun préfère, d'après ses habitudes et sa place.
  guetter() { const v = [0.4, 0.4, 0.4]; for (const g of this.g) if (g.etat === 'prise') v[this.P[g.p].zone] += 0.4 + g.y / 18 + (g.voie === this.P[g.p].zone ? 0.6 : 0); let r = this.h() * (v[0] + v[1] + v[2]); return (r -= v[0]) < 0 ? 0 : (r -= v[1]) < 0 ? 1 : 2; }
  saison(dt) {
    if (this.colosse === 1) {
      if (this.vague) {
        const w = this.vague; w.t += dt; // la vague arrache ceux qui pendent, coûte aux autres, et soulève ceux qui sont encore au sol
        if (!w.fait && w.t >= MAREE.prevenir) {
          w.fait = true; this.ev.push(['vague']);
          for (const g of this.g) {
            if (g.etat === 'prise' && g.y < MAREE.haut) { if (g.doigt) { g.poigne -= MAREE.coute; if (g.poigne <= 0) { g.poigne = 0; this.tomber(g, 'vague'); } } else this.tomber(g, 'vague'); }
            else if (g.etat === 'sol') { const i = this.P.filter((p) => p.y > 3 && p.y < MAREE.haut + 1 && !this.sur(p.i)).sort((a, b) => Math.abs(a.x - g.x) - Math.abs(b.x - g.x))[0]; if (i && Math.abs(i.x - g.x) < 6) { g.stun = 0; this.accrocher(g, i.i); this.ev.push(['porte', g.id, i.i]); } }
          }
        }
        if (w.t >= MAREE.prevenir + MAREE.duree) this.vague = null;
      } else if ((this.prochaineVague -= dt) <= 0) { this.vague = { t: 0 }; this.prochaineVague = MAREE.tous; this.ev.push(['maree']); }
    }
    if (this.colosse === 2) {
      if (this.chaudes) { const c = this.chaudes, avant = c.t; c.t += dt; if (avant < BRAISE.prevenir && c.t >= BRAISE.prevenir) this.ev.push(['brule']); if (c.t >= BRAISE.prevenir) for (const g of this.g) if (g.etat === 'prise' && c.l.includes(g.p)) this.tomber(g, 'braise'); if (c.t >= BRAISE.prevenir + BRAISE.duree) this.chaudes = null; }
      else if ((this.prochaineBraise -= dt) <= 0) { this.prochaineBraise = BRAISE.tous; this.chaudes = { t: 0, l: this.P.filter((p) => p.i !== COURONNE && !p.r && this.h() < BRAISE.part).map((p) => p.i) }; }
    }
  }
  semer(dt) {
    if ((this.prochainObjet -= dt) > 0) return; this.prochainObjet = 6 - Math.min(2.5, this.g.length * 0.35); if (this.objets.length >= 2 + Math.floor(this.g.length / 4)) return;
    const l = this.P.filter((p) => p.y > 3.5 && p.y < 13 && !this.sur(p.i) && !this.objets.some((o) => o.p === p.i)); if (l.length) this.objets.push({ p: l[Math.floor(this.h() * l.length)].i, type: OBJETS[Math.floor(this.h() * 3)] });
  }
  rouler(dt) {
    for (const b of this.tonneaux) { b.vy = Math.max(-9, b.vy - 7 * dt); b.y += b.vy * dt; const g = this.g.find((q) => q.id !== b.par && ['prise', 'vol'].includes(q.etat) && Math.abs(q.x - b.x) < 1.7 && Math.abs(q.y - b.y) < 0.9); if (g) { b.y = -9; this.de(b.par) && this.de(b.par).jetes++; this.ev.push(['boum', b.n, g.id, b.par]); this.tomber(g, 'tonneau', b.par); } }
    this.tonneaux = this.tonneaux.filter((b) => b.y > 0);
  }

  // ---------- les joueurs IA ----------
  // niveau 0 : lent, oublie de se cramponner, voit mal les gifles. niveau 1 : vif et prudent. Ils passent par les mêmes gestes qu'un doigt.
  penser(g, dt) {
    if (g.etat === 'roi') { if (!g.doigt) g.doigt = true; this.regner(g, dt); return; }
    if (g.etat === 'chute') { g.pense = 0.25; if (g.sauve && g.vy < -4 && !g.essaye) { g.essaye = true; if (this.h() < 0.25 + 0.4 * g.niveau) { g.doigt = false; this.poser(g); } } return; }
    g.essaye = false; if (g.stun > 0 || g.etat === 'vol') return; g.pense -= dt; if (g.pense > 0) return;
    const n = g.niveau, s = this.geste, P = this.P, lent = 0.52 - 0.27 * n, ici = g.etat === 'prise' ? P[g.p] : null; g.pense = lent * (0.7 + this.h() * 0.6);
    if (s && s.type === 'secousse' && ici) { if (!g.doigt && this.h() < 0.5 + 0.5 * n) this.poser(g); if (s.t > SECOUSSE.prevenir - 0.45 || this.h() < n) { g.pense = 0.12; return; } }
    if (!g.doigt) this.poser(g);
    const danger = s && s.type === 'gifle' && !s.fait && this.h() < 0.45 + 0.55 * n ? s.zone : -1, brule = (i) => this.chaude(i) && this.h() < 0.5 + 0.5 * n;
    if (ici && this.vague && !this.vague.fait && ici.y < MAREE.haut && this.vague.t > 1.2) return;
    const fuir = ici && (ici.zone === danger || brule(g.p)); if (!fuir && ici && ici.r && g.poigne < 55 + 35 * n) return; if (!fuir && ici && g.poigne < 13) return;
    if (g.objet && ici && this.h() < 0.35) { if (g.objet === 'gnole' ? g.poigne < 45 : g.objet === 'tonneau' ? this.g.some((q) => q !== g && q.etat === 'prise' && q.y < g.y - 1 && Math.abs(q.x - g.x) < 1.7) : !this.roi || this.g.some((q) => q !== g && q.etat === 'prise' && q.y > g.y + 4)) { g.doigt = false; this.utiliser(g); return; } }
    const choix = (ici ? ici.voisins : P.filter((p) => p.y < 4.2 && Math.hypot(p.x - g.x, p.y - 0.6) <= PORTEE).map((p) => p.i)).filter((i) => this.libre(i));
    if (!choix.length) { g.marche = borne(g.x + (this.h() < 0.5 ? -4 : 4), -13, 13); return; }
    let mieux = -1, note = 1e9; for (const i of choix) {
      const p = P[i], occ = this.g.find((q) => q !== g && q.etat === 'prise' && q.p === i); let v = p.loin * 3 + Math.hypot(p.x - g.x, p.y - g.y) * 0.25 + this.h() * (3.2 - 2.4 * n);
      if (p.zone === danger && i !== COURONNE) v += 14; if (brule(i)) v += 12; if (occ) v -= occ === this.roi ? 0 : 0.8; if (p.r && g.poigne < 50) v -= 5; if (g.voie === p.zone && p.y < 9) v -= 1.2; if (this.objets.some((o) => o.p === i) && !g.objet) v -= 1.5; if (v < note) { note = v; mieux = i; }
    }
    if (ici && !fuir && P[mieux].loin > ici.loin + 1) return;
    const p = P[mieux], y0 = ici ? g.y : 0.6, d = Math.hypot(p.x - g.x, p.y - y0), l = borne((d - 1.3) / 2.2, 0.15, 1), tremble = (1 - n) * 0.35, a = Math.atan2(p.y - y0, p.x - g.x) + (this.h() - 0.5) * tremble; this.orienter(g, Math.cos(a) * l, Math.sin(a) * l); this.lacher(g); g.doigt = true; if (this.h() > 0.45 + 0.5 * n) g.doigt = false;
  }
  regner(g, dt) {
    g.pense -= dt; const s = this.geste; if (s && s.type === 'secousse' && this.h() < dt * (4 + 6 * g.niveau)) this.coup(g); if (g.pense > 0) return; g.pense = 0.5 - 0.25 * g.niveau;
    if (s) return; const l = this.g.filter((q) => q !== g && q.etat === 'prise'), v = [0, 0, 0]; for (const q of l) v[this.P[q.p].zone] += 1 + q.y / 6; const z = v.indexOf(Math.max(...v)), haut = l.some((q) => q.y > 12);
    if (l.length && this.repos.secousse <= 0 && (haut || l.length > 1) && this.h() < 0.6) return this.ordonner(g, 'secousse'); if (v[z] > 1.6 - 0.8 * g.niveau) this.ordonner(g, this.h() < 0.6 + 0.4 * g.niveau ? z : Math.floor(this.h() * 3));
  }
}
// Le classement d'une manche : d'abord le temps passé couronné, puis le point le plus haut atteint.
export const note = (g) => Math.round(g.regne * 10) * 1000 + Math.round(g.haut * 10);
