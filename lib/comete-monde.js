// Bowling Comète, la partie sans réseau : les pistes, les carreaux, la feuille de score et les joueurs IA. La physique est dans comete-physique.js.
import { demi, lancer, PISTE, triangle } from './comete-physique.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x)), nombre = (x, a, b, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? borne(x, a, b) : d);
export const REGLES = {
  viser: 40,                 // secondes pour lancer ; au-delà, le lancer est perdu (zéro quille : ne rien faire ne paie jamais)
  entree: 1.7, releve: 1.2,  // les quilles descendent : un nouveau carreau, ou la seconde boule
  bilan: 1.9, strike: 3.9,   // le temps de voir le résultat ; un strike a droit à son ralenti
  vitesse: [4.8, 9.6],       // en m/s, du geste le plus mou au plus fort
  angle: 0.052,              // la flèche va jusqu'à 3 degrés de chaque côté
  devie: 0.024,              // un bras qui part de travers dévie la boule de 1,4 degré au plus
  tremble: 0.0009,           // la main de tout le monde tremble de 0,05 degré : un ou deux centimètres au bout de la piste, moins que la poche d'un strike
};
// L'avalanche : le triangle grandit à chaque lancer, et la piste s'élargit avec lui. 10, 15, 21, 36 puis 55 quilles.
export const RANGS = [4, 5, 6, 8, 10];
export const quillesDe = (rangs) => rangs * (rangs + 1) / 2;

// ---------- la feuille de score ----------
// Une feuille est une liste de carreaux, un carreau est une liste de lancers. n : nombre de carreaux de la partie.
const somme = (l) => l.reduce((a, b) => a + b, 0);
// Le carreau est-il fini ? Au dernier, un strike ou un spare donne droit à trois boules.
export function complet(c, i, n, avalanche) { if (avalanche) return c.length === 1; if (i < n - 1) return c[0] === 10 || c.length === 2; return c.length === 3 || c.length === 2 && c[0] + c[1] < 10; }
// Les quilles sont-elles toutes à relever avant le lancer suivant ?
export function neuves(c, i, n) { if (!c.length) return true; if (i < n - 1) return false; return c.length === 1 ? c[0] === 10 : c[0] === 10 ? c[1] === 10 : c[0] + c[1] === 10; }
// Le total après chaque carreau, ou null tant que le bonus n'est pas connu. Un strike vaut 10 plus les deux boules suivantes, un spare 10 plus la suivante.
export function cumul(f, n, avalanche) {
  let t = 0; const r = []; if (avalanche) return f.map((c, i) => (c.length ? (t += c[0] * (c[0] === quillesDe(RANGS[i]) ? 2 : 1)) : null));
  for (let i = 0; i < f.length; i++) {
    const c = f[i], suite = f.slice(i + 1).flat(); let v = null;
    if (i === n - 1) v = complet(c, i, n) ? somme(c) : null; else if (c[0] === 10) v = suite.length >= 2 ? 10 + suite[0] + suite[1] : null; else if (c.length === 2) v = c[0] + c[1] < 10 ? c[0] + c[1] : suite.length ? 10 + suite[0] : null;
    if (v === null) { while (r.length < f.length) r.push(null); break; } r.push(t += v);
  } return r;
}
// Ce que l'on aurait en s'arrêtant là : les bonus encore inconnus comptent zéro. C'est le score affiché en cours de partie.
export function provisoire(f, n, avalanche) {
  if (avalanche) return cumul(f, n, true).reduce((a, x) => (x === null ? a : x), 0);
  return f.reduce((t, c, i) => { if (i === n - 1) return t + somme(c); const s = f.slice(i + 1).flat(); return t + somme(c) + (c[0] === 10 ? (s[0] || 0) + (s[1] || 0) : c.length === 2 && c[0] + c[1] === 10 ? s[0] || 0 : 0); }, 0);
}
export const strikes = (f, avalanche) => (avalanche ? f.filter((c, i) => c[0] === quillesDe(RANGS[i])).length : f.flatMap((c) => c.filter((x, i) => x === 10 && (i === 0 || c[i - 1] === 10 || c[i - 2] < 10 && c[i - 2] + c[i - 1] === 10))).length);
export const spares = (f) => f.filter((c) => c[0] < 10 && c[0] + c[1] === 10 || c.length === 3 && c[0] === 10 && c[1] < 10 && c[1] + c[2] === 10).length;
// Un split : la première quille est tombée et il reste au moins deux quilles séparées par un trou où passerait la boule.
export function split(places) {
  const l = Object.entries(places); if (l.length < 2 || l.some(([i]) => +i === 0)) return false; const vus = new Set([0]), file = [0];
  while (file.length) { const a = l[file.pop()][1]; l.forEach(([, b], i) => { if (!vus.has(i) && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.42) { vus.add(i); file.push(i); } }); } return vus.size < l.length;
}
// Le pronostic : avant la première boule d'un carreau, ceux qui attendent parient sur sa fin. Mesuré sur des joueurs de tous niveaux (outils/comete-mesures.js),
// un carreau finit en strike environ une fois sur quatre (24 %), en spare 38 fois sur cent et reste ouvert 38 fois sur cent : 0,24 × 4 = 0,96, 0,38 × 3 = 1,14, 0,38 × 2 = 0,76.
// Un débutant laisse plus souvent un carreau ouvert, un expert fait plus de strikes : répondre toujours pareil rapporte moins que connaître ses amis. Ces points ne touchent jamais au score du bowling.
export const VOYANT = { strike: 4, spare: 3, ouvert: 2 };

// ---------- les joueurs IA ----------
// Où passe la boule au premier rang, pour un départ x et un angle a.
const arrivee = (x, a, v, e, rangs) => { const p = lancer({ x, a, v, e, rangs, quilles: [], seule: true }).passage; return p ? p[0] : (x + a * 20); };
function regler(cible, x, v, e, rangs) { let a = 0; for (let i = 0; i < 2; i++) a += (cible - arrivee(x, a, v, e, rangs)) / (PISTE.long - 0.17); return a; }
export function choisir(places, niveau, rangs, h = Math.random) {
  const l = Object.values(places), bruit = () => (h() + h() + h() - 1.5) / 0.5, large = demi(rangs) - 0.12, tout = l.length === quillesDe(rangs); let cible, e = 0;
  const v = REGLES.vitesse[0] + (REGLES.vitesse[1] - REGLES.vitesse[0]) * borne(0.45 + 0.35 * niveau + bruit() * 0.1 * (1.2 - niveau), 0, 1);
  if (tout && rangs === 4) { const c = h() < 0.8 ? 1 : -1; cible = c * 0.075; if (niveau > 0.45) { e = -c * (0.12 + 0.2 * niveau); cible = c * 0.085; } } // la poche, à côté de la première quille
  else if (tout) cible = 0.07;
  else { const t = [...l].sort((a, b) => b[1] - a[1])[0], m = l.reduce((s, q) => s + q[0], 0) / l.length - t[0]; cible = borne(t[0] - (Math.abs(m) > 0.02 ? Math.sign(m) * 0.06 : 0), -large - 0.04, large + 0.04); } // les restes : la quille de devant, du côté qui la pousse vers les autres
  const x = borne(tout ? (e ? -Math.sign(e) * 0.16 : cible) : cible * 0.6, -large, large), a = regler(cible, x, v, e, rangs), flou = 0.0125 - 0.0105 * niveau;
  return { x, a, v, e: e ? e + bruit() * 0.05 * (1.1 - niveau) : bruit() * 0.06 * (1 - niveau), d: bruit() * flou, h: h() < 0.12 * (1 - niveau) ? h() * 0.8 : 0 };
}

export class Monde {
  // joueurs : [{ id, niveau, ia: () => vrai si l'ordinateur lance pour lui }] ; calculer : le calcul des chocs fait à part (comete-ouvrier.js), sinon sur place
  constructor({ joueurs, carreaux = 10, ensemble = false, avalanche = false, hasard = Math.random, calculer = null }) {
    Object.assign(this, { hasard, calculer, ensemble, avalanche, n: avalanche ? RANGS.length : carreaux, t: 0, ev: [], fini: false, films: 0 });
    this.j = joueurs.map((j) => ({ ...j, f: [[]], paris: 0, juste: 0, voyant: 0, serie: 0, absent: 0, vides: 0, splits: 0, record: 0 }));
    this.pistes = (ensemble ? this.j : [this.j[0]]).map((j, i) => ({ i, j, etape: 'entree', t: 0, x: 0.1, a: 0, bras: 0, film: null, res: null, quilles: null, paris: {} })); for (const p of this.pistes) this.dresser(p, true);
  }
  de(id) { return this.j.find((j) => j.id === id); }
  piste(id) { return this.pistes.find((p) => p.j.id === id); }
  carreau(j) { return j.f.length - 1; }
  rangs(j) { return this.avalanche ? RANGS[Math.min(RANGS.length - 1, this.carreau(j))] : 4; }
  score(j) { return provisoire(j.f, this.n, this.avalanche); }
  // De nouvelles quilles, posées comme par une vraie machine : à un millimètre et demi près.
  dresser(p, tout) {
    p.rangs = this.rangs(p.j); const c = p.j.f[this.carreau(p.j)]; p.neuf = tout;
    if (tout) p.quilles = Object.fromEntries(triangle(p.rangs).map(([x, z], i) => [i, [x + (this.hasard() - 0.5) * 0.003, z + (this.hasard() - 0.5) * 0.003]]));
    p.large = demi(p.rangs) - 0.1;
    // Chacun retrouve la place et la visée de son dernier lancer, d'un carreau à l'autre.
    if (!c.length) { p.x = borne(p.j.x ?? 0.1, -p.large, p.large); p.a = p.j.a ?? 0; } p.boule = c.length; p.robot = null; p.attente = null; p.bras = 0;
  }
  etape(p, e) { p.etape = e; p.t = 0; this.ev.push(['etape', p.i, e]); }

  // ---------- ce que font les mains ----------
  // { x, a } se placer et viser, de -1 à 1 ; { b } le bras, pour animer le personnage ; { l: { f, e, d, h } } lancer : force, effet, déviation, lâcher tardif.
  geste(id, v) {
    const p = this.piste(id); if (!p || !['entree', 'viser'].includes(p.etape) || !v || typeof v !== 'object') return; p.j.absent = 0;
    if (v.x !== undefined) p.x = nombre(v.x, -1, 1, p.x / p.large) * p.large; if (v.a !== undefined) p.a = nombre(v.a, -1, 1, p.a / REGLES.angle) * REGLES.angle; p.j.x = p.x; p.j.a = p.a; if (v.b !== undefined) p.bras = nombre(v.b, -1, 1);
    if (v.l && typeof v.l === 'object') { const l = v.l, o = { x: p.x, a: p.a, v: REGLES.vitesse[0] + (REGLES.vitesse[1] - REGLES.vitesse[0]) * nombre(l.f, 0, 1), e: nombre(l.e, -1, 1), d: nombre(l.d, -1, 1) * REGLES.devie, h: nombre(l.h, 0, 1) }; if (p.etape === 'viser') this.lacher(p, o); else p.attente = o; } // lancée pendant que les quilles descendent, elle part dès qu'elles sont posées
  }
  // Deviner la fin du carreau de l'autre, avant sa première boule.
  parier(id, q) { const p = this.pistes[0], j = this.de(id); if (this.ensemble || this.avalanche || !Object.hasOwn(VOYANT, q ?? '') || p.j.id === id || p.boule || !['entree', 'viser'].includes(p.etape) || p.paris[id]) return false; p.paris[id] = q; if (j) j.paris++; return true; }

  lacher(p, o) {
    const tremble = (this.hasard() + this.hasard() + this.hasard() - 1.5) / 0.5 * REGLES.tremble, ids = Object.keys(p.quilles), j = p.j, n = ++this.films, coup = { x: o.x, a: o.a + o.d + tremble, v: o.v, e: o.e, h: o.h, rangs: p.rangs, quilles: ids.map((i) => p.quilles[i]) };
    if (!this.calculer) { this.compter(p, o, ids, n, lancer(coup)); this.etape(p, 'roule'); this.ev.push(['film', p.i, p.film]); }
    else { // la boule part tout de suite avec son seul trajet ; la chute des quilles arrive bien avant qu'elle ne les touche
      const { film } = lancer({ ...coup, quilles: [], seule: true }); p.film = { ...film, i: [], n, impact: null, verdict: null, duree: film.duree + 400 }; p.res = null; this.etape(p, 'roule'); this.ev.push(['film', p.i, p.film]);
      this.calculer(coup, (r) => { if (p.j !== j || p.etape !== 'roule' || !p.film || p.film.n !== n) return; this.compter(p, o, ids, n, r); this.ev.push(['film', p.i, p.film]); });
    } p.bras = 0;
  }
  // Ce que ce lancer a fait tomber.
  compter(p, o, ids, n, r) {
    r.film.i = ids.map(Number); r.film.n = n; p.film = r.film; const places = Object.fromEntries(Object.entries(r.places).map(([k, q]) => [ids[k], q])), c = p.j.f[this.carreau(p.j)], tombe = ids.length - Object.keys(places).length, tout = !Object.keys(places).length;
    p.res = { n: tombe, places, strike: tout && p.neuf, spare: tout && !p.neuf, rigole: r.film.rigole && !tombe, split: !tout && p.neuf && !this.avalanche && split(places), v: Math.round(o.v * 3.6), e: Math.round(o.e * 100), d: Math.round(o.d / REGLES.devie * 100), h: Math.round(o.h * 100), rang: c.length };
  }
  passer(p) { p.film = null; p.res = { n: 0, places: p.quilles, passe: true, rang: p.boule }; p.j.absent++; this.noter(p); }
  noter(p) {
    const j = p.j, i = this.carreau(j), c = j.f[i], r = p.res; c.push(r.n); if (r.strike) { j.serie++; j.record = Math.max(j.record, j.serie); } else if (c.length === 1 || p.neuf) j.serie = 0; if (r.split) j.splits++; r.serie = j.serie; r.fin = complet(c, i, this.n, this.avalanche); r.vide = r.fin && !somme(c); if (r.vide) j.vides++;
    if (r.fin && !this.ensemble) { const vrai = c[0] === 10 ? 'strike' : c[0] + c[1] === 10 ? 'spare' : 'ouvert'; r.justes = []; for (const [id, q] of Object.entries(p.paris)) if (q === vrai) { const g = this.j.find((x) => String(x.id) === id); if (g) { g.voyant += VOYANT[q]; g.juste++; r.justes.push(g.id); } } }
    this.etape(p, 'bilan'); this.ev.push(['resultat', p.i, { id: j.id, n: r.n, strike: !!r.strike, spare: !!r.spare, split: !!r.split, rigole: !!r.rigole, passe: !!r.passe, serie: r.serie, fin: r.fin, vide: r.vide, justes: r.justes || [] }]);
  }
  suivant(p) {
    const j = p.j, i = this.carreau(j), c = j.f[i];
    if (!p.res.fin) { p.quilles = p.res.places; this.dresser(p, neuves(c, i, this.n)); return this.etape(p, 'entree'); }
    p.paris = {}; if (this.ensemble) { if (i + 1 >= this.n) return this.etape(p, 'fini'); j.f.push([]); } else {
      const reste = this.j.filter((x) => x.f.length < this.n || !complet(x.f[this.n - 1], this.n - 1, this.n, this.avalanche)); if (!reste.length) return this.etape(p, 'fini');
      const k = this.j.indexOf(j), ordre = [...this.j.slice(k + 1), ...this.j.slice(0, k + 1)].filter((x) => reste.includes(x)), q = ordre.sort((a, b) => this.finis(a) - this.finis(b))[0]; if (this.finis(q) === q.f.length) q.f.push([]); p.j = q;
    } this.dresser(p, true); this.etape(p, 'entree');
  }
  finis(j) { return j.f.filter((c, i) => complet(c, i, this.n, this.avalanche)).length; }
  // Quelqu'un s'en va : sa feuille disparaît, et sa piste passe au suivant.
  retirer(id) {
    const j = this.de(id), p = this.piste(id); if (!j) return; this.j = this.j.filter((x) => x !== j); if (this.ensemble) { if (p) this.etape(p, 'fini'); return; }
    if (!p || !this.j.length) return; const q = [...this.j].sort((a, b) => this.finis(a) - this.finis(b))[0]; if (this.finis(q) >= this.n) return this.etape(p, 'fini'); if (this.finis(q) === q.f.length) q.f.push([]); p.j = q; p.paris = {}; p.film = null; this.dresser(p, true); this.etape(p, 'entree');
  }

  // ---------- le temps ----------
  robot(p) { return p.j.ia() || p.j.absent >= 2; } // après deux lancers oubliés, l'ordinateur prend le relais jusqu'au prochain geste
  jouerRobot(p, dt) {
    const r = p.robot || (p.robot = { ...choisir(p.quilles, p.j.niveau, p.rangs, this.hasard), quand: p.t + 1.5 + this.hasard() * 0.9 }), k = Math.min(1, dt * 4.5); p.x += (r.x - p.x) * k; p.a += (borne(r.a, -REGLES.angle, REGLES.angle) - p.a) * k;
    const u = p.t - r.quand; p.bras = u < 0 ? 0 : u < 0.5 ? -Math.sin(u / 0.5 * Math.PI / 2) : Math.min(1, -1 + (u - 0.5) / 0.26 * 2); if (u >= 0.72) this.lacher(p, { ...r, x: r.x, a: borne(r.a, -REGLES.angle, REGLES.angle) });
  }
  pas(dt) {
    if (this.fini) return; this.t += dt;
    for (const p of this.pistes) {
      if (p.etape === 'fini') continue; p.t += dt;
      if (p.etape === 'entree' && p.t >= (p.neuf ? REGLES.entree : REGLES.releve)) { this.etape(p, 'viser'); if (p.attente) this.lacher(p, p.attente); }
      else if (p.etape === 'viser') { if (this.robot(p)) this.jouerRobot(p, dt); else if (p.t >= REGLES.viser) this.passer(p); }
      else if (p.etape === 'roule' && p.film.verdict !== null && p.t >= p.film.verdict / 1000) this.noter(p);
      else if (p.etape === 'bilan' && p.t >= (p.res.strike && !this.ensemble ? REGLES.strike : REGLES.bilan)) this.suivant(p);
    }
    if (this.pistes.every((p) => p.etape === 'fini')) this.fini = true;
  }
}
