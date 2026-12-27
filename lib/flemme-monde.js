// Une épreuve de « À bas la Flemme ! », sans réseau : ce que valent les gestes, la synchro, la riposte de la Flemme et les joueurs IA.
// Les mots, le programme et la loi de la pile sont dans public/flemme-regles.js, partagés avec les écrans. Tout se compte en secondes.
// Un geste au tempo porte l'heure à laquelle le téléphone l'a senti : un Wi-Fi lent ne fait rater personne.
import '../public/flemme-regles.js';
const R = globalThis.FlemmeRegles, { borne, doux } = R;

// Juger un geste au tempo. En normal, 0,2 s avant ou après : une main ordinaire se trompe de 0,06 à 0,12 s, une main de soirée un peu plus.
// Au troisième coup pour un même temps, on tape au hasard : ça ne compte plus.
export const JUGE = { fenetre: { doux: 0.24, normal: 0.2, feroce: 0.17 }, parfait: 0.07, portee: 0.42, trop: 3 };
// Le calage. La télé a 0,05 à 0,25 s de retard, le même pour toute la table : on l'apprend au milieu des gestes de chaque temps. Chacun garde en plus sa petite
// façon à soi, 0,07 s au plus. Au-delà, on n'est plus ensemble, et c'est bien ce que le jeu demande.
export const CALAGE = { debut: 0.08, mini: -0.12, maxi: 0.3, vite: 0.25, chauffe: 0.6, perso: 0.07, pas: 0.2 };
// Sans un geste pendant un effort, la Flemme gagne : le joueur s'endort sous le plaid, et tout le monde le voit. Le premier geste le réveille.
export const SOMMEIL = 6;

// Le gant. Chaque secousse souffle dedans, et il fuit : sa taille suit la puissance des deux dernières secondes. 1 = six secousses par seconde et par joueur.
// L'énergie d'un ressort monte au carré : un gant deux fois plus gros cogne quatre fois plus fort, donc on donne tout ensemble, à la fin.
// Battre son meilleur gant rapporte 25 % de plus. Se retenir au premier coup pour battre le suivant fait perdre plus que le bonus (voir les mesures).
export const GANT = { attend: 1, charge: 7, vole: 0.45, repos: 2.4, coups: 4, fuite: 2.2, plein: 6, max: 10, record: 1.25, degats: 30 };
// Le câble. On quitte le sol 0,16 s avant qu'il passe : c'est le milieu d'un petit saut de 10 à 15 cm. Il accélère de 4,5 % à chaque tour que deux joueurs sur trois passent.
export const CORDE = { depart: 2.6, lent: 1.6, vite: { doux: 1.05, normal: 0.92, feroce: 0.8 }, presse: 0.955, assez: 0.66, avance: 0.16, chauffe: 2, emmele: 1.7, degats: 4, ensemble: 2, serie: 0.1, seriemax: 5 };
// Le bâillement : deux souffles qui se poussent. Les voix s'ajoutent, et la force suit le carré, comme pour deux vraies ondes.
// doigt : ce que vaut un doigt posé, pour qui n'a pas de micro ou ne peut pas crier. C'est une voix moyenne : une table entière au doigt gagne à peu près autant qu'une table qui crie.
export const CRI = { respire: 2.5, crie: 4.4, avale: 2, endormi: 1.7, depart: 0.42, pousse: 0.5, souffles: [0.36, 0.42, 0.47, 0.5, 0.53, 0.55], niveau: { doux: 0.85, normal: 1, feroce: 1.12 }, degats: 6, gorge: 16, doigt: 0.63 };
// La pile : chacun tient debout pour soi, sur la même loi que le fil d'or de Porcelaine, et la pile monte selon la part des joueurs debout. Tous debout, elle monte deux fois plus vite.
// Tomber coûte 2,2 s accroché à la planche, puis une seconde à l'abri du vent. Un souffle s'annonce 1,15 s avant, dans un sens puis plutôt dans l'autre.
export const PILE = { droit: 0.5, tombe: 0.9, penche: 0.6, tous: 2, chute: 2.2, abri: 1, paliers: [1 / 3, 2 / 3, 1], annonce: 1.15, souffle: 1.2, rampe: 0.3, vent: { doux: 0.28, normal: 0.42, feroce: 0.54 }, repit: [1.5, 2.6] };
// Les oreillers : des phrases de quatre temps, sur deux côtés. À mi-parcours et à la fin, une rafale : là, on tape le plus vite possible, dix fois par seconde au plus.
export const OREILLERS = { depart: 3, vol: 1.5, lent: 1, vite: { doux: 0.78, normal: 0.66, feroce: 0.58 }, presse: 0.93, degats: 3, ensemble: 1.6, moitie: 0.5, rafale: 3.4, pose: 1, tape: 1.5, max: 10 };
const G = 1, D = 2, PHRASES = [
  [[[0, G], [2, D], [4, G], [6, D]], [[0, G], [2, G], [4, D], [6, D]], [[0, G], [2, G], [4, G], [6, D]]],
  [[[0, G], [1, G], [2, D], [4, D], [6, G]], [[0, G], [2, D], [3, D], [4, G], [6, D]], [[0, G], [2, G], [4, D], [5, D], [6, G]]],
  [[[0, G], [1, D], [2, G], [4, D], [5, G], [6, D]], [[0, G], [1, G], [2, D], [3, D], [4, G], [6, D]], [[0, G], [2, D], [3, G], [4, D], [5, G], [6, D]]],
];
// Le rideau : un frottement. Les tractions s'ajoutent seulement si elles tombent ensemble, et il en faut plus de la moitié au même instant pour que ça bouge.
export const RIDEAU = { depart: 3.2, lent: 2.4, vite: 1.9, presse: 0.975, traction: 0.1, colle: 0.51, glisse: 0.3, gain: 7.15, voix: 0.2, retire: 0.035, crans: 4 };
// Le HOU : le tambour accélère de 10 % à chaque coup, puis tout le monde donne tout. S'il lui reste des forces, une seconde vague, plus courte.
export const HOU = { depart: 2.8, vagues: [{ lent: 2.2, coups: 15 }, { lent: 1.3, coups: 9 }], presse: 0.9, vite: { doux: 0.7, normal: 0.6, feroce: 0.54 }, degats: 3, ensemble: 1.6, sprint: 5, tape: 1.6, max: 10 };

// Les forces de la Flemme dans chaque épreuve, à 1, 2, 3, 4, 6, 8 et 12 joueurs. Calées par outils/flemme-mesures.js avec des mains maladroites, jamais avec des joueurs IA parfaits.
const TAILLES = [1, 2, 3, 4, 6, 8, 12];
export const FORCES = {
  doux: { gant: [33, 35, 37, 39, 41, 42, 44], corde: [88, 129, 114, 140, 125, 118, 106], cri: [29, 32, 33, 38, 39, 40, 41], tour: [53, 51, 52, 49, 47, 45, 42],
    oreillers: [129, 124, 118, 113, 107, 105, 103], rideau: [12.5, 7.8, 7.6, 6.8, 5.8, 5.9, 5.9], hou: [114, 109, 107, 107, 104, 101, 95] },
  normal: { gant: [36, 39, 42, 43, 44, 44, 46], corde: [112, 150, 118, 138, 131, 119, 108], cri: [35, 40, 41, 42, 43, 44, 44], tour: [62, 60, 59, 55, 51, 49, 44],
    oreillers: [150, 138, 127, 124, 113, 113, 108], rideau: [14.6, 9.7, 9.1, 8.1, 7.5, 7, 7], hou: [121, 117, 111, 108, 101, 97, 92] },
  feroce: { gant: [43, 47, 47, 48, 48, 49, 49], corde: [120, 135, 109, 127, 116, 104, 103], cri: [43, 44, 45, 47, 46, 46, 47], tour: [68, 63, 59, 56, 53, 50, 45],
    oreillers: [158, 143, 127, 124, 113, 109, 105], rideau: [15.2, 10.7, 9.9, 9, 8.3, 7.9, 7.6], hou: [122, 115, 108, 104, 98, 94, 90] },
};
export function forceDe(e, n, niveau = 'normal') { const F = FORCES[niveau][e]; let i = 0; while (i < TAILLES.length - 2 && n > TAILLES[i + 1]) i++; const u = borne((n - TAILLES[i]) / (TAILLES[i + 1] - TAILLES[i]), 0, 1); return F[i] + (F[i + 1] - F[i]) * u; }

const gauss = (h) => (h() + h() + h() + h() + h() + h() - 3) * 1.414; // écart type 1

export class Monde {
  // reste : la part des forces qu'elle garde (moins de 1 quand on y retourne). cales : les retards appris dans une épreuve d'avant. tele : le retard de l'écran que voient les joueurs IA. tour : 1 quand une épreuve revient, plus rapide.
  constructor({ epreuve, joueurs, niveau = 'normal', hasard = Math.random, reste = 1, tour = 0, cales = null, tele = 0.1 }) {
    const n = joueurs.length; this.retard = borne((cales && cales.retard) ?? CALAGE.debut, CALAGE.mini, CALAGE.maxi); this.epreuve = epreuve; this.J = JEU[epreuve]; this.n = n; this.niveau = niveau; this.h = hasard; this.tour = tour; this.t = 0; this.duree = R.EPREUVES[epreuve].duree; this.fini = null; this.ev = []; this.tele = tele;
    this.force = forceDe(epreuve, n, niveau) * (tour ? 1.06 : 1); this.pv0 = borne(reste, 0.02, 1); this.pris = 0; this.fenetre = JUGE.fenetre[niveau]; this.temps = []; this.num = 0; this.actif = false; this.mode = ''; this.mt = 0;
    this.g = joueurs.map((j) => ({
      id: j.id, ia: j.ia || (() => true), v: j.niveau ?? 0.5, cale: borne((cales && cales[j.id]) || 0, -CALAGE.perso, CALAGE.perso), p: 0, c: 0, inerte: 0, dort: false, siestes: 0, tG: -9, seau: 0,
      degats: 0, gestes: 0, secousses: 0, serieS: 0, justes: 0, parfaits: 0, rates: 0, ecarts: 0, ensemble: 0, suite: 0, mieux: 0, cri: 0, voix: 0, droit: 0, travers: 0, fautes: 0, ref: 0,
      plans: new Map(), biais: (j.biais ?? (hasard() - 0.5) * 0.12), rythme: 0, lag: 0.24 + hasard() * 0.18, main: 0, memoire: [], tremble: 0, humeur: hasard(),
    }));
    this.J.debut(this);
  }
  de(id) { return this.g.find((g) => g.id === id); }
  // Ce qu'on a appris du retard de la télé et de chacun : à rendre à l'épreuve suivante.
  get cales() { const o = { retard: this.retard }; for (const g of this.g) o[g.id] = g.cale; return o; }
  get pv() { return borne(this.pv0 - this.pris / this.force, 0, 1); }

  pas(dt) {
    if (this.fini) return; this.t += dt; this.mt += dt;
    for (const g of this.g) { g.seau = Math.max(0, g.seau - dt * 10); if (g.ia()) this.J.robot(this, g, dt); if (this.actif) { g.inerte += dt; if (!g.dort && g.inerte > SOMMEIL) { g.dort = true; g.siestes++; g.fautes++; this.ev.push(['dort', g.id]); } } }
    this.J.pas(this, dt);
    if (!this.fini && this.pv <= 0) this.fini = 'gagne'; if (!this.fini && this.t >= this.duree) this.fini = 'perdu';
  }
  // « Tous ensemble », c'est tous ceux qui sont réveillés. Un dormeur ne bloque pas les autres, mais sa part manque.
  eveilles() { let n = 0; for (const g of this.g) if (!g.dort) n++; return n; }
  bouge(g) { g.inerte = 0; if (g.dort) { g.dort = false; this.ev.push(['reveil', g.id]); } }
  // Les dégâts d'un coup, partagés selon ce que chacun y a mis.
  blesser(d, part) { this.pris += d; let s = 0; const l = this.g.map((g) => { const x = Math.max(0, part(g)); s += x; return x; }); if (s > 0) this.g.forEach((g, i) => { g.degats += d * l[i] / s; }); return d; }

  // ---------- ce que disent les téléphones ----------
  // Des secousses ou des tapes, par paquets. Au-delà de dix par seconde, ce n'est plus un humain : l'excédent ne compte pas.
  secouer(g, k) { k = Math.floor(k); if (!(k > 0)) return 0; k = Math.min(k, 6, Math.max(0, Math.floor(6 - g.seau))); if (!k) return 0; g.seau += k; g.gestes += k; this.bouge(g); return k; }
  // Un geste au tempo, à l'heure t du téléphone. c : le côté, s'il y en a un.
  frapper(g, t, c = 0) {
    t = borne(Number.isFinite(t) ? t : this.t, this.t - 0.8, this.t + 0.08); this.bouge(g); g.gestes++; g.tG = t; const a = this.J.ideal || 0; let b = null, e = 9;
    for (const x of this.temps) { if (x.juge) continue; const d = t - x.t - a - this.retard - g.cale; if (Math.abs(d) < Math.abs(e)) { e = d; b = x; } }
    if (!b || Math.abs(e) > JUGE.portee) { this.ev.push(['vide', g.id]); return; }
    const v = b.j.get(g) || { n: 0, e: 9, brut: 0, ok: false, faux: false }; b.j.set(g, v); v.n++; if (v.faux) return;
    if (b.c && b.c !== c) { v.faux = true; v.ok = false; this.ev.push(['faux', g.id, 'cote']); return; }
    if (v.n >= JUGE.trop) { v.faux = true; v.ok = false; this.ev.push(['faux', g.id, 'fou']); return; }
    if (Math.abs(e) >= Math.abs(v.e)) return; const avant = v.ok; v.e = e; v.brut = e + g.cale; v.ok = Math.abs(e) <= this.fenetre;
    if (v.ok && !avant) this.ev.push(['juste', g.id, Math.abs(e) <= JUGE.parfait ? 1 : 0, b.i]); else if (!v.ok) this.ev.push(['faux', g.id, e < 0 ? 'tot' : 'tard']);
  }
  incliner(g, p) { if (!Number.isFinite(p)) return; p = borne(p, -1, 1); if (Math.abs(p - g.ref) > 0.05) { g.ref = p; this.bouge(g); } g.p = p; }
  crier(g, c) { if (!Number.isFinite(c)) return; g.c = borne(c, 0, 1); if (g.c > 0.2) this.bouge(g); if (g.c > g.cri) { g.cri = g.c; if (this.epreuve === 'cri') g.mieux = Math.round(g.c * 100); } }
  geste(g, v) { if (v.m === 1) this.mollir(g); else this.J.geste(this, g, v); }
  // Il bouge, mais son téléphone n'a rien reconnu : il ne dort pas, et la télé lui dit quoi faire. Ça ne fait mal à personne.
  mollir(g) { if (this.t - (g.mouA ?? -9) < 1.5) return; g.mouA = this.t; this.bouge(g); this.ev.push(['mou', g.id]); }
  // Ce que chacun fait en ce moment, dans l'unité de l'épreuve (voir `mesure` dans flemme-regles.js). Le meilleur est dans g.mieux : c'est lui qu'on compare au record.
  mesure(g) { return this.epreuve === 'gant' ? g.serieS : this.epreuve === 'cri' ? Math.round(g.c * 100) : this.epreuve === 'tour' ? Math.floor(g.tient) : g.suite; }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret : toute la table joue ensemble.
  trame(ev = []) {
    const J = this.J; return { t: Math.round(this.t * 1000), pv: Math.round(this.pv * 1000), ev, x: J.trame(this),
      // Chaque joueur : ses gestes, sa voix ou son équilibre, dort ou IA, ce qu'il fait en ce moment.
      j: this.g.map((g) => [g.gestes % 1000, J.joueur ? J.joueur(this, g) : Math.round(g.c * 100), (g.dort ? 1 : 0) | (g.ia() ? 2 : 0), this.mesure(g)]),
      // Les temps à venir : numéro, heure, côté, écart depuis le précédent, tour de chauffe.
      b: this.temps.filter((b) => this.t - b.t < 0.4).map((b) => [b.i, Math.round(b.t * 1000), b.c, Math.round(b.T * 1000), b.chauffe ? 1 : 0]) };
  }

  // ---------- le tempo ----------
  poser(t, T, c = 0, chauffe = false) { const b = { i: ++this.num, t, T, c, chauffe, juge: false, j: new Map() }; this.temps.push(b); return b; }
  // Le milieu des gestes d'un temps donne le retard de la télé, et l'écart de chacun à ce milieu, sa façon à soi.
  caler(b) {
    const l = []; for (const [g, v] of b.j) if (!v.faux && v.e < 9) l.push([v.brut, g]); if (!l.length) return; l.sort((x, y) => x[0] - y[0]); const k = l.length >> 1, mil = l.length % 2 ? l[k][0] : (l[k - 1][0] + l[k][0]) / 2, q = b.chauffe ? CALAGE.chauffe : CALAGE.vite;
    this.retard = borne(this.retard + borne(mil, -CALAGE.pas, CALAGE.pas) * q, CALAGE.mini, CALAGE.maxi); if (this.n > 1) for (const [x, g] of l) g.cale = borne(g.cale + (x - mil - g.cale) * q, -CALAGE.perso, CALAGE.perso);
  }
  // Les temps que plus personne ne peut attraper, ou que tout le monde a déjà eus.
  juger() {
    const l = [], a = this.J.ideal || 0, retard = this.retard + CALAGE.perso;
    for (const b of this.temps) { if (b.juge) continue; let tous = this.t >= b.t; if (tous) for (const g of this.g) { const v = b.j.get(g); if (!v || !(v.ok || v.faux)) { tous = false; break; } } if (tous || this.t >= b.t + a + retard + this.fenetre + 0.07) { b.juge = true; l.push(b); } }
    this.temps = this.temps.filter((b) => !b.juge || this.t - b.t < 0.5);
    for (const b of l) {
      this.caler(b); b.bons = this.g.filter((g) => (b.j.get(g) || {}).ok); b.rates = this.g.filter((g) => !b.bons.includes(g)); b.tous = b.bons.length > 0 && b.bons.length >= this.eveilles(); if (b.chauffe) continue;
      for (const g of b.bons) { const e = Math.abs(b.j.get(g).e); g.justes++; g.suite++; g.mieux = Math.max(g.mieux, g.suite); g.ecarts += e; if (e <= JUGE.parfait) g.parfaits++; if (b.tous && this.n > 1) g.ensemble++; } for (const g of b.rates) { g.rates++; g.fautes++; g.suite = 0; }
    }
    return l;
  }
}

// ---------- les joueurs IA, et les mains maladroites des mesures ----------
// v : l'adresse, de 0 à 1. L'écart au tempo va de 0,15 s à 0,05 s, et l'on oublie un temps sur dix à presque jamais.
const ecart = (v) => 0.15 - 0.1 * v, oubli = (v) => 0.1 - 0.085 * v, distrait = (v) => 0.08 - 0.07 * v;
function robotTempo(m, g) {
  for (const b of m.temps) if (!b.juge && !g.plans.has(b.i) && b.t - m.t < 0.9) g.plans.set(b.i, m.h() < oubli(g.v) ? null : b.t + (m.J.ideal || 0) + m.tele + g.biais + gauss(m.h) * ecart(g.v));
  for (const [i, t] of g.plans) { if (t === null || m.t < t) continue; g.plans.set(i, null); const b = m.temps.find((x) => x.i === i); m.frapper(g, t, b && b.c ? (m.h() < distrait(g.v) ? 3 - b.c : b.c) : 0); }
  if (g.plans.size > 40) g.plans.delete(g.plans.keys().next().value);
}
// Secouer : de 3,2 à 6,6 fois par seconde, un peu moins quand le bras fatigue, et 0,3 s pour s'y mettre.
function robotSecousses(m, g, dt, depuis) { const f = depuis < 0.3 + g.humeur * 0.3 ? 0 : (3.2 + 3.4 * g.v) * (1 - 0.14 * doux((depuis - 3) / 4)) * (0.85 + 0.3 * m.h()); g.rythme += f * dt; if (g.rythme >= 1) { g.rythme -= 1; m.geste(g, { s: 1 }); } }

// ---------- les sept épreuves ----------
const JEU = {
  gant: {
    debut(m) { m.duree = GANT.attend + GANT.coups * (GANT.charge + GANT.vole + GANT.repos); m.x = 0; m.mieux = 0; m.coup = 0; m.mode = 'attend'; },
    pas(m, dt) {
      m.actif = m.mode === 'charge';
      if (m.mode === 'attend' && m.mt >= GANT.attend) this.charger(m);
      else if (m.mode === 'charge') { m.x *= Math.exp(-dt / GANT.fuite); if (m.mt >= GANT.charge) { m.mode = 'vole'; m.mt = 0; m.coup++; m.ev.push(['part', m.coup, Math.round(m.x * 100)]); } }
      else if (m.mode === 'vole' && m.mt >= GANT.vole) {
        const record = m.coup > 1 && m.x > m.mieux * 1.02, d = m.blesser(GANT.degats * m.x * m.x * (record ? GANT.record : 1), (g) => g.serieS); m.ev.push(['choc', Math.round(m.x * 100), +d.toFixed(1), record ? 1 : 0]); m.mieux = Math.max(m.mieux, m.x); m.mode = 'repos'; m.mt = 0; for (const g of m.g) g.mieux = Math.max(g.mieux, g.serieS);
      } else if (m.mode === 'repos') { m.x *= Math.exp(-dt * 3); if (m.coup >= GANT.coups && m.mt > 0.9 && m.pv > 0) m.fini = 'perdu'; else if (m.mt >= GANT.repos) this.charger(m); }
    },
    charger(m) { m.mode = 'charge'; m.mt = 0; m.x = 0; for (const g of m.g) g.serieS = 0; m.ev.push(['charge', m.coup + 1]); },
    geste(m, g, v) { if (typeof v.s !== 'number' || m.mode !== 'charge') return; const k = m.secouer(g, v.s); if (!k) return; g.secousses += k; g.serieS += k; m.x += k / (m.n * GANT.plein * GANT.fuite); },
    robot(m, g, dt) { if (m.mode === 'charge') robotSecousses(m, g, dt, m.mt); },
    trame: (m) => [['attend', 'charge', 'vole', 'repos'].indexOf(m.mode), Math.round(m.mt * 100), Math.round(m.x * 100), Math.round(m.mieux * 100), m.coup],
  },

  corde: {
    ideal: -CORDE.avance,
    debut(m) { m.T = m.tour ? 1.3 : CORDE.lent; m.serie = 0; m.record = 0; m.noeud = 0; let t = CORDE.depart; for (let i = 0; i < CORDE.chauffe; i++, t += m.T) m.poser(t, m.T, 0, true); m.poser(t, m.T); m.mode = 'tourne'; },
    pas(m) {
      if (m.mode === 'noeud') { m.actif = false; if (m.mt < CORDE.emmele) return; m.mode = 'tourne'; m.mt = 0; m.poser(m.t + m.T, m.T); m.ev.push(['repart']); }
      m.actif = m.t > CORDE.depart - 0.8;
      for (const b of m.juger()) {
        const k = b.bons.length, part = k / m.n, rates = b.rates.map((g) => g.id); if (b.chauffe) { m.ev.push(['chauffe', k, rates]); continue; }
        if (b.tous) { m.serie++; m.record = Math.max(m.record, m.serie); } else m.serie = 0; if (part >= CORDE.assez) m.T = Math.max(CORDE.vite[m.niveau], m.T * CORDE.presse);
        const d = k ? m.blesser(CORDE.degats * part * (b.tous ? CORDE.ensemble * (1 + CORDE.serie * Math.min(CORDE.seriemax, m.serie - 1)) : 1), (g) => (b.bons.includes(g) ? 1 : 0)) : 0;
        m.ev.push(['tour', k, +d.toFixed(1), m.serie, rates]);
        if (part < 0.5) { m.temps = []; for (const g of m.g) g.plans.clear(); m.mode = 'noeud'; m.mt = 0; m.T = Math.min(m.tour ? 1.3 : CORDE.lent, m.T * 1.2); m.ev.push(['emmele', rates]); return; }
      }
      const l = m.temps[m.temps.length - 1]; if (!l || l.t < m.t + 1.9) m.poser((l ? l.t : m.t) + m.T, m.T);
    },
    geste(m, g, v) { if (typeof v.j === 'number') m.frapper(g, v.j / 1000); },
    robot(m, g) { robotTempo(m, g); },
    trame: (m) => [m.mode === 'noeud' ? 1 : 0, Math.round(m.mt * 100), m.serie, m.record, Math.round(m.T * 1000)],
  },

  cri: {
    debut(m) { m.f = CRI.depart; m.cycle = 0; m.mode = 'respire'; m.S = 0; m.Smax = 0; },
    pas(m, dt) {
      let S = 0; for (const g of m.g) S += g.c; S /= m.n; m.S += (S - m.S) * Math.min(1, dt * 9); if (m.S > m.Smax) m.Smax = m.S; m.actif = m.mode === 'crie';
      const aller = (q) => { m.mode = q; m.mt = 0; };
      if (m.mode === 'respire') { m.f += (CRI.depart - m.f) * Math.min(1, dt * 2.2); for (const g of m.g) if (g.c > 0.45) { g.travers += dt; } if (m.mt >= CRI.respire) { aller('crie'); m.ev.push(['baille', m.cycle]); } }
      else if (m.mode === 'crie') {
        const B = CRI.souffles[Math.min(CRI.souffles.length - 1, m.cycle + m.tour)] * CRI.niveau[m.niveau]; m.f += (m.S - B) * CRI.pousse * dt; if (m.S > 0.03) m.blesser(CRI.degats * m.S * m.S * dt, (g) => g.c * g.c); for (const g of m.g) if (g.c > 0.25) g.voix += dt;
        if (m.f >= 1) { m.f = 1; const d = m.blesser(CRI.gorge, (g) => 0.2 + g.c); m.ev.push(['avale', +d.toFixed(1)]); aller('avale'); } else if (m.f <= 0.03) { m.f = 0.03; m.ev.push(['endormis']); aller('endormi'); } else if (m.mt >= CRI.crie) { m.cycle++; m.ev.push(['respire']); aller('respire'); }
      } else if (m.mt >= CRI[m.mode]) { m.cycle++; m.ev.push(['respire']); aller('respire'); }
    },
    geste(m, g, v) { if (typeof v.c === 'number') m.crier(g, v.c); },
    robot(m, g, dt) { const t = m.mt - 0.25 - g.lag - g.humeur * 0.15, but = m.mode === 'crie' && t > 0 ? (0.45 + 0.5 * g.v) * (1 - 0.1 * Math.max(0, t - 2.4)) * (0.9 + 0.2 * m.h()) : 0; m.crier(g, g.c + (but - g.c) * Math.min(1, dt * 8)); },
    trame: (m) => [['respire', 'crie', 'avale', 'endormi'].indexOf(m.mode), Math.round(m.mt * 100), Math.round(m.f * 100), Math.round(m.S * 100), m.cycle],
  },

  tour: {
    debut(m) { m.vent = null; m.prochain = 3.6; m.cote = m.h() < 0.5 ? -1 : 1; m.mode = 'monte'; m.palier = PILE.paliers.filter((p) => 1 - m.pv0 >= p - 1e-9).length; m.chutes = 0; for (const g of m.g) { g.a = 0; g.va = 0; g.bas = 0; g.abri = 0; g.chutes = 0; g.tient = 0; } },
    souffle(m) { const v = m.vent; if (!v || m.t < v.t) return 0; const u = m.t - v.t; return v.d * PILE.vent[m.niveau] * doux(u / PILE.rampe) * doux((PILE.souffle - u) / PILE.rampe); },
    pas(m, dt) {
      m.actif = m.t > 1.5; const h = 1 - m.pv;
      if (!m.vent && m.t >= m.prochain) { m.cote = m.h() < 0.3 ? m.cote : -m.cote; m.vent = { t: m.t + PILE.annonce, d: m.cote }; m.ev.push(['souffle', m.cote]); }
      if (m.vent && m.t > m.vent.t + PILE.souffle) { m.vent = null; const [a, b] = PILE.repit; m.prochain = m.t + (a + (b - a) * m.h()) * (m.tour ? 0.7 : 1) * (1 - 0.3 * h); }
      const f = this.souffle(m); let s = 0, debout = 0;
      for (const g of m.g) {
        if (g.bas > 0) { g.bas -= dt; if (g.bas <= 0) { g.bas = 0; g.abri = PILE.abri; m.ev.push(['remonte', g.id]); } continue; }
        g.abri = Math.max(0, g.abri - dt); R.balancer(g, g.p, g.abri ? 0 : f, h, dt);
        if (Math.abs(g.a) >= PILE.tombe) { m.ev.push(['tombe', g.id, g.a < 0 ? -1 : 1]); g.a = 0; g.va = 0; g.bas = PILE.chute; g.tient = 0; g.chutes++; g.fautes++; m.chutes++; continue; }
        g.haut = g.dort ? 0 : Math.abs(g.a) < PILE.droit ? 1 : PILE.penche; if (!g.dort) { debout++; s += g.haut; if (g.haut === 1) g.droit += dt; else g.travers += dt; g.tient += dt; g.mieux = Math.max(g.mieux, Math.floor(g.tient)); }
      }
      m.debout = debout; const tous = debout > 0 && debout === m.eveilles(); if (s) m.blesser(dt * s / m.n * (tous ? PILE.tous : 1), (g) => (g.bas > 0 || g.dort ? 0 : g.haut));
      while (m.palier < 3 && 1 - m.pv >= PILE.paliers[m.palier] - 1e-9) { m.palier++; m.ev.push(['palier', m.palier]); }
    },
    geste(m, g, v) { if (typeof v.p === 'number') m.incliner(g, v.p); },
    // Une main de soirée : 0,3 à 0,8 s de retard, le temps de voir la télé et de pencher tout le corps. Elle corrige trop ou pas assez, elle tremble, et elle part souvent trop tôt quand le vent s'annonce.
    robot(m, g, dt) {
      const w = 1 - g.v; g.memoire.push([g.a, g.va, this.souffle(m)]); const q = g.memoire[Math.max(0, g.memoire.length - 1 - Math.round((g.lag + 0.35 * w) / dt))]; if (g.memoire.length > 40) g.memoire.shift();
      const tot = m.vent && m.t < m.vent.t && m.vent.t - m.t < 0.5 * w * g.humeur ? -m.vent.d * 0.3 : 0; g.tremble += (m.h() - 0.5) * (0.4 - 0.28 * g.v) - g.tremble * 0.08;
      const but = borne(-(q[0] * (1.35 + 0.9 * w * g.humeur) + q[1] * 0.3 * g.v + q[2] * 0.6 * g.v) + tot + g.tremble, -1, 1); g.main += (but - g.main) * 0.4; m.incliner(g, g.bas > 0 ? 0 : g.main);
    },
    joueur: (m, g) => (g.bas > 0 ? 200 + Math.round(g.bas * 10) : Math.round(g.a * 100)),
    trame: (m) => [0, 0, m.palier, m.vent ? m.vent.d : 0, m.vent ? Math.round((m.vent.t - m.t) * 100) : 0, Math.round(JEU.tour.souffle(m) * 100)],
  },

  oreillers: {
    debut(m) { m.T = (m.tour ? 0.85 : 1) * OREILLERS.lent; m.phrase = 0; m.suite = OREILLERS.depart; m.rafales = []; m.mode = 'phrase'; this.preparer(m); },
    // Deux phrases simples, une moyenne, une rafale, puis de plus en plus serré. La deuxième rafale tombe vers la fin.
    preparer(m) {
      while (m.suite < m.t + 3.2) {
        if (m.phrase === 3 || m.phrase === 7) { m.rafales.push({ d: m.suite + 0.3, f: m.suite + 0.3 + OREILLERS.rafale }); m.suite += OREILLERS.rafale + OREILLERS.pose; m.phrase++; continue; }
        const dur = m.phrase < 2 ? 0 : m.phrase < 5 ? 1 : 2, L = PHRASES[dur], l = L[Math.floor(m.h() * L.length)], miroir = m.h() < 0.5, u = m.T / 2; let avant = m.suite - m.T;
        for (const [k, c] of l) { const t = m.suite + k * u; m.poser(t, t - avant, miroir ? 3 - c : c, m.phrase === 0 && k < 4); avant = t; } m.suite += 8 * u + (m.phrase < 2 ? u : 0); m.phrase++; m.T = Math.max(OREILLERS.vite[m.niveau], m.T * OREILLERS.presse);
      }
    },
    pas(m) {
      this.preparer(m); const r = m.rafales.find((x) => m.t < x.f); const dedans = !!r && m.t >= r.d; if (dedans && m.mode !== 'rafale') { m.mode = 'rafale'; m.mt = 0; m.ev.push(['rafale']); } if (!dedans && m.mode === 'rafale') { m.mode = 'phrase'; m.mt = 0; m.ev.push(['calme']); }
      m.actif = dedans || m.temps.some((b) => Math.abs(b.t - m.t) < 0.7);
      for (const b of m.juger()) {
        const k = b.bons.length, part = k / m.n, rates = b.rates.map((g) => g.id); if (b.chauffe) { m.ev.push(['oreiller', b.i, b.c, k, 0, rates]); continue; }
        const d = k ? m.blesser(OREILLERS.degats * part * (b.tous ? OREILLERS.ensemble : 1) * (part < OREILLERS.moitie ? 0.5 : 1), (g) => (b.bons.includes(g) ? 1 : 0)) : 0; m.ev.push(['oreiller', b.i, b.c, k, +d.toFixed(1), rates]);
      }
    },
    geste(m, g, v) { if (v.c !== G && v.c !== D) return; if (m.mode === 'rafale') { const k = m.secouer(g, 1); if (k) { g.secousses++; g.tG = m.t; m.blesser(OREILLERS.tape / m.n * 0.25, (x) => (x === g ? 1 : 0)); m.ev.push(['tape', g.id, v.c]); } return; } if (typeof v.t === 'number') m.frapper(g, v.t / 1000, v.c); },
    robot(m, g, dt) { if (m.mode === 'rafale') { g.rythme += (m.mt < 0.35 ? 0 : 3.4 + 3.6 * g.v) * dt; if (g.rythme >= 1) { g.rythme -= 1; m.geste(g, { c: 1 + (g.gestes % 2) }); } } robotTempo(m, g); },
    trame: (m) => { const r = m.rafales.find((x) => m.t < x.f); return [m.mode === 'rafale' ? 1 : 0, Math.round(m.mt * 100), r ? Math.round((r.d - m.t) * 100) : 9999, r ? Math.round((r.f - m.t) * 100) : 9999]; },
  },

  rideau: {
    debut(m) { m.T = m.tour ? 2 : RIDEAU.lent; m.poser(RIDEAU.depart, m.T, 0, true); m.poser(RIDEAU.depart + m.T, m.T); m.mode = 'tire'; m.dernier = 0; m.cran = Math.floor((1 - m.pv0) * RIDEAU.crans + 1e-9); },
    pas(m, dt) {
      m.actif = m.t > RIDEAU.depart - 0.6;
      for (const b of m.juger()) {
        const l = m.g.map((g) => { const v = b.j.get(g); return v && !v.faux && v.e < 9 ? { g, e: v.e, s: 1 + (g.c > 0.4 ? RIDEAU.voix : 0) } : null; }).filter(Boolean), pas = 0.02; let bouge = false, x = 0, haut = 0;
        for (let t = -0.55; t <= 0.55; t += pas) { let F = 0; for (const o of l) F += Math.exp(-((t - o.e) ** 2) / (2 * RIDEAU.traction ** 2)); F /= m.n; haut = Math.max(haut, F); if (!bouge && F >= RIDEAU.colle) bouge = true; if (bouge) { if (F < RIDEAU.glisse) bouge = false; else x += (F - RIDEAU.glisse) * pas * RIDEAU.gain; } }
        x *= l.reduce((a, o) => a + o.s, 0) / Math.max(1, l.length); // crier tire plus fort, mais ne décide jamais seul si le rideau bouge
        const k = b.bons.length, rates = b.rates.map((g) => g.id); if (b.chauffe) { m.ev.push(['hisse', k, 0, Math.round(haut * 100), rates, 1]); continue; }
        if (x > 0) m.blesser(x, (g) => { const o = l.find((y) => y.g === g); return o ? o.s : 0; }); m.dernier = m.t; m.ev.push(['hisse', k, +x.toFixed(2), Math.round(haut * 100), rates, 0]); m.cran = Math.max(m.cran, Math.floor((1 - m.pv) * RIDEAU.crans + 1e-9));
      }
      // Entre deux tractions, elle le retire un peu. Jamais plus loin que le dernier quart gagné.
      if (m.t > RIDEAU.depart + 1 && m.t - m.dernier > 0.5) { const sol = (m.pv0 - (1 - m.cran / RIDEAU.crans)) * m.force; m.pris = Math.max(Math.min(m.pris, sol), m.pris - RIDEAU.retire * dt); }
      const l = m.temps[m.temps.length - 1]; if (l.t < m.t + 2.6) { m.T = Math.max(RIDEAU.vite, m.T * RIDEAU.presse); m.poser(l.t + m.T, m.T); }
    },
    geste(m, g, v) { if (typeof v.c === 'number') m.crier(g, v.c); if (typeof v.t === 'number') m.frapper(g, v.t / 1000); },
    robot(m, g) { robotTempo(m, g); g.c = g.humeur < 0.6 && m.t - g.tG < 0.5 ? 0.7 : 0; },
    trame: (m) => [0, 0, Math.round(m.T * 1000), Math.round((1 - m.pv) * 1000)],
  },

  hou: {
    debut(m) { m.vague = 0; m.mode = 'tambour'; this.battre(m, HOU.depart); },
    battre(m, t) { const V = HOU.vagues[Math.min(m.vague, HOU.vagues.length - 1)]; let T = V.lent; for (let i = 0; i < V.coups; i++) { m.poser(t, T, 0, !m.vague && i === 0); T = Math.max(HOU.vite[m.niveau], T * HOU.presse); t += T; } m.elan = t + 0.1; },
    pas(m, dt) {
      m.actif = m.mode === 'sprint' || m.temps.some((b) => Math.abs(b.t - m.t) < 1);
      for (const b of m.juger()) { const k = b.bons.length, part = k / m.n, rates = b.rates.map((g) => g.id); if (b.chauffe) { m.ev.push(['hou', k, 0, rates, b.i]); continue; } const d = k ? m.blesser(HOU.degats * part * (b.tous ? HOU.ensemble : 1), (g) => (b.bons.includes(g) ? 1 + (g.c > 0.4 ? 0.3 : 0) : 0)) : 0; m.ev.push(['hou', k, +d.toFixed(1), rates, b.i]); }
      if (m.mode === 'tambour' && m.t >= m.elan) { m.mode = 'sprint'; m.mt = 0; m.ev.push(['sprint']); }
      else if (m.mode === 'sprint') { let S = 0; for (const g of m.g) S += g.c; if (S > 0) m.blesser(0.8 * S / m.n * dt, (g) => g.c); if (m.mt >= HOU.sprint) { m.mode = 'tambour'; m.mt = 0; m.vague++; this.battre(m, m.t + 1.6); m.ev.push(['souffle2']); } }
    },
    geste(m, g, v) { if (typeof v.c === 'number') m.crier(g, v.c); if (m.mode === 'sprint') { if (typeof v.s === 'number') { const k = m.secouer(g, v.s); if (k) { g.secousses += k; g.tG = m.t; m.blesser(k * HOU.tape * 0.25 / m.n, (x) => (x === g ? 1 : 0)); } } return; } if (typeof v.t === 'number') m.frapper(g, v.t / 1000); },
    robot(m, g, dt) { if (m.mode === 'sprint') robotSecousses(m, g, dt, m.mt); robotTempo(m, g); g.c = m.mode === 'sprint' ? 0.45 + 0.4 * g.v : g.humeur < 0.7 && m.t - g.tG < 0.35 ? 0.75 : 0; },
    trame: (m) => [m.mode === 'sprint' ? 1 : 0, Math.round(m.mt * 100), m.vague, Math.round((m.elan - m.t) * 100)],
  },
};
export { JEU };
