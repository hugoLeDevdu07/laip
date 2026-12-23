// Sumo Néon : logique côté serveur.
// Monde : ring de centre (0,0) et de rayon R. Chaque sumo est un disque de rayon 7. Les temps sont en millisecondes.

const PRET = 3000, RESULTAT = 5000, FIN_SURVIVANT = 1500;
// Combat de 65 s au plus, glace à 40 s. Mesuré avec des robots, de 2 à 12 joueurs : une manche dure 45 s environ,
// deux sur trois au moins vont jusqu'à la glace, une partie dure un peu moins de 3 minutes.
const COMBAT = 65000;
const MANCHES = 3;
// Multiplicateurs : une manche rapporte en moyenne (N−1)/2 points de place par joueur, plus les bonus.
// La dernière, ×2, vaut autant que les deux premières réunies : celui qui est mené garde une vraie chance.
const MULTS = [1, 1, 2];
const BASCULE = 40000;                                // début du dernier acte : « Néon glacé ! »
const R_DEPART = 100, R_BASCULE = 60, R_FIN = 28;
const RAYON = 7, TIC = 1000 / 12;
const MARCHE = 28, MARCHE_CHARGE = 14;                // u/s ; charger ralentit
const RECHARGE = 600, CHARGE_AUTO = 2000, GLISSE_DUREE = 1000;
const PARF_MIN = 1000, PARF_MAX = 1300;
// Vitesse de poussée = f × 62 u/s. Hors glace, une parfaite parcourt environ 41 u et transmet autant à sa cible :
// c'est assez pour sortir quelqu'un acculé au bord, pas pour éjecter d'un seul coup un sumo au milieu du ring.
// (À 95 u/s, une poussée parcourait 68 u : les manches finissaient en 18 s, avant la bascule.)
const VITESSE = 62;
const FROT = 0.85, FROT_GLACE = 0.93;                 // part de vitesse gardée à chaque tic de 1/12 s
// Une glisse a deux temps. L'ÉLAN (0,4 s, ou jusqu'au premier choc) freine comme une poussée normale :
// au moment de l'impact, glisse et parfaite se comparent à armes égales. Puis vient le DÉRAPAGE (le reste de la seconde),
// avec un frottement de 0,9 (0,97 sur la glace) et sans contrôle.
// Une glisse qui rate parcourt environ 57 u hors glace, contre 41 pour une parfaite ; sur la glace, environ 130 u : presque fatal.
const ELAN = 400;
const FROT_GLISSE = 0.9, FROT_GLISSE_GLACE = 0.97;
// Souffle d'esprit : 0,35 × 62 ≈ 22 u/s, soit un recul d'environ 11 u hors glace (25 u sur la glace).
// C'est une gêne, pas une éjection garantie : sa valeur moyenne reste bien inférieure à celle d'une poussée de vivant.
const SOUFFLE_FORCE = 0.35, SOUFFLE_RAYON = 25, SOUFFLE_VITESSE = 220, SOUFFLE_RECHARGE = 4000, SOUFFLE_PREMIER = 1500;
const MEMOIRE_CONTACT = 2000;
// Bonus d'éjection : +2 pour un sumo vivant, qui risque sa place en attaquant. +1 pour un esprit, qui ne risque plus rien.
const BONUS_EJECTION = 2, BONUS_SOUFFLE = 1;
const DEUX_PI = Math.PI * 2;
const borne = (x, a, b) => Math.min(b, Math.max(a, x));

function nomDe(ctx, id) {
  const n = ctx && ctx.nom ? ctx.nom(id) : '';
  return n || 'Quelqu’un';
}

// Force de la poussée selon la durée de charge c (ms).
function force(c) {
  // MONTÉE au carré : de 0,25 à 0,95. Lâcher tôt et souvent ne doit pas valoir la prise de risque d'une charge complète.
  if (c < PARF_MIN) { const q = c / PARF_MIN; return { f: 0.25 + 0.7 * q * q, glisse: false, type: 0 }; }
  if (c <= PARF_MAX) return { f: 1.3, glisse: false, type: 1 };              // PARFAITE : 80,6 u/s transmis, sans aucune dispersion
  // GLISSE : trop charger est une faute, pas un pari : on part de travers (±60°), sans l'appui de la parfaite, puis on dérape.
  // Mesuré à quatre, points par partie, moitié-moitié : parfaite 13,1 contre petite poussée 11,3 ; parfaite 15,0 contre glisse 9,2.
  // En duel : 7,6 contre 5,6 et 9,1 contre 3,8.
  return { f: 1.57, glisse: true, type: 2 };
}

// Masse : on est ancré pendant une charge maîtrisée, instable quand on charge trop ou qu'on dérape.
// Pendant l'élan d'une glisse, on pèse 1 comme après une parfaite : sinon la glisse perdrait près de 20 % au choc
// (0,7 contre 1 donne 2 × 0,7 / 1,7 = 0,82 de la vitesse transmise) et ne serait jamais un bon pari.
function masse(s) {
  if (s.gl > 0) return s.el > 0 ? 1 : 0.7;
  if (s.fort > 0) return 1.8;                                                 // poussée parfaite : le corps entier suit, la cible recule de 2 × 1,8 / 2,8 = 1,29 fois plus
  if (s.c > PARF_MAX) return 0.7;
  if (s.c >= 300) return 1.5;
  return 1;
}

function demarrer(s) { s.vise = 0; s.c = 0; s.veut = false; s.n++; }

function lancer(e, s, ctx) {
  const fo = force(s.c);
  let ang = Math.atan2(s.oy, s.ox);
  if (fo.glisse) { ang += (ctx.alea() * 2 - 1) * Math.PI / 3; s.gl = GLISSE_DUREE; s.el = ELAN; } else s.el = 0;
  s.fort = fo.type === 1 ? ELAN : 0;
  s.vx = Math.cos(ang) * fo.f * VITESSE;
  s.vy = Math.sin(ang) * fo.f * VITESSE;
  s.c = -1; s.cd = RECHARGE; s.veut = false; s.der = fo.type;
}

// Un robot qui charge garde sa cible à l'œil, comme un pouce sur le manche, mais tourne à 3 radians par seconde au plus.
function suivre(e, s, id, h) {
  let c = null, dm = 1e9;
  for (const k in e.s) { const o = e.s[k]; if (k === id || !o.vivant) continue; const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < dm) { dm = d; c = o; } }
  if (!c) return;
  const a = Math.atan2(s.oy, s.ox); let d = Math.atan2(c.y - s.y, c.x - s.x) - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const b = a + borne(d, -3 * h / 1000, 3 * h / 1000);
  s.ox = Math.cos(b); s.oy = Math.sin(b); s.dx = s.ox; s.dy = s.oy;
}

function placer(e, ctx) {
  const anc = e.s || {};
  const ids = ctx.melanger(ctx.joueurs.map((j) => j.id)); // ordre des places tiré au hasard à chaque manche
  const n = ids.length, decal = ctx.alea() * DEUX_PI;
  e.s = {};
  ids.forEach((id, i) => {
    const a = decal + i / Math.max(1, n) * DEUX_PI, r = 0.6 * R_DEPART, p = anc[id];
    e.s[id] = {
      x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, ox: -Math.cos(a), oy: -Math.sin(a),
      dx: p ? p.dx : 0, dy: p ? p.dy : 0, c: -1, cd: 0, veut: false, vise: 0, fort: 0, gl: 0, el: 0, der: -1, n: 0,
      vivant: true, sortie: -1, ct: null, tct: -1e9, ctE: false, ej: 0, ejE: 0, k: 0,
      a: a, scd: 0, par: null,
    };
  });
  e.ondes = []; e.res = []; e.R = R_DEPART; e.glace = false; e.tc = 0; e.t = 0; e.finDans = -1; e.sorties = 0;
  e.phase = 'pret';
  e.annonce = e.manche === MANCHES ? 'Dernière manche : points doublés !' : 'Manche ' + e.manche + ' : en place !';
}

function eliminer(e, id, ctx) {
  const s = e.s[id];
  s.vivant = false; s.sortie = e.sorties++; s.c = -1; s.veut = false; s.gl = 0; s.el = 0; s.vx = 0; s.vy = 0;
  s.a = Math.atan2(s.y, s.x); s.scd = SOUFFLE_PREMIER;
  const recent = s.ct !== null && e.tc - s.tct <= MEMOIRE_CONTACT;
  const auteur = recent && s.ct !== id && e.s[s.ct] ? s.ct : null;
  if (auteur) {
    const A = e.s[auteur];
    if (s.ctE) A.ejE++; else A.ej++;
    s.par = auteur;
    e.annonce = s.ctE ? nomDe(ctx, auteur) + ' souffle ' + nomDe(ctx, id) + ' dehors !' : nomDe(ctx, auteur) + ' éjecte ' + nomDe(ctx, id) + ' !';
  } else {
    s.par = null;
    e.annonce = nomDe(ctx, id) + ' glisse hors du ring !';
  }
  if (!recent && e.penal[id] !== e.manche && typeof ctx.penaliser === 'function') {
    const j = ctx.joueurs.find((x) => x.id === id);
    if (j && !j.robot) { e.penal[id] = e.manche; ctx.penaliser(id, 'Sorti tout seul du ring'); }
  }
}

function conclure(e, ctx) {
  const ids = ctx.joueurs.map((j) => j.id).filter((id) => e.s[id]);
  const N = ids.length, mult = MULTS[e.manche - 1] || 1;
  const d = (id) => Math.hypot(e.s[id].x, e.s[id].y);
  const viv = ids.filter((id) => e.s[id].vivant).sort((a, b) => d(a) - d(b));
  const morts = ids.filter((id) => !e.s[id].vivant).sort((a, b) => e.s[b].sortie - e.s[a].sortie);
  const ordre = viv.concat(morts);
  e.res = ordre.map((id, i) => {
    const s = e.s[id], place = i + 1;
    const base = N - place;                                       // classement : de N−1 points (1er) à 0 (dernier), moyenne (N−1)/2
    const bonus = BONUS_EJECTION * s.ej + BONUS_SOUFFLE * s.ejE;
    const gain = (base + bonus) * mult;
    e.points[id] = (e.points[id] || 0) + gain;
    return { id: id, place: place, base: base, ej: s.ej, ejE: s.ejE, gain: gain, vivant: s.vivant, par: s.par };
  });
  for (const id of ids) { const s = e.s[id]; s.c = -1; s.veut = false; }
  e.ondes = []; e.phase = 'resultat'; e.t = 0; e.finDans = -1;
  e.annonce = ordre.length ? nomDe(ctx, ordre[0]) + (mult > 1 ? ' gagne la manche double !' : ' gagne la manche !') : 'Manche terminée !';
}

function pas(e, h, ctx, ids) {
  e.tc += h;
  const T = e.tc;
  if (T < BASCULE) e.R = R_DEPART - (R_DEPART - R_BASCULE) * T / BASCULE;
  else {
    if (!e.glace) { e.glace = true; e.annonce = 'Néon glacé !'; }
    e.R = Math.max(R_FIN, R_BASCULE - (R_BASCULE - R_FIN) * (T - BASCULE) / (COMBAT - BASCULE));
  }
  const fr = e.glace ? FROT_GLACE : FROT, frG = e.glace ? FROT_GLISSE_GLACE : FROT_GLISSE;
  const vivants = [];
  for (const id of ids) {
    const s = e.s[id];
    if (!s.vivant) {
      // Esprit : tourne sur le bord. Le manche indique où se placer, sinon il dérive doucement.
      s.scd = Math.max(0, s.scd - h);
      if (Math.hypot(s.dx, s.dy) > 0.3) {
        let dA = Math.atan2(s.dy, s.dx) - s.a;
        dA = Math.atan2(Math.sin(dA), Math.cos(dA));
        const m = 2.4 * h / 1000;
        s.a += borne(dA, -m, m);
      } else s.a += 0.3 * h / 1000;
      s.a = Math.atan2(Math.sin(s.a), Math.cos(s.a));
      continue;
    }
    vivants.push(id);
    s.cd = Math.max(0, s.cd - h);
    s.gl = Math.max(0, s.gl - h);
    s.fort = Math.max(0, (s.fort || 0) - h);
    s.el = s.gl > 0 ? Math.max(0, s.el - h) : 0;
    if (s.c < 0 && s.veut && s.cd <= 0 && s.gl <= 0) demarrer(s);
    if (s.c >= 0 && s.vise) suivre(e, s, id, h);
    if (s.c >= 0) { s.c += h; if (s.c >= (s.vise || CHARGE_AUTO)) lancer(e, s, ctx); }
    if (s.gl <= 0) {
      const v = s.c >= 0 ? MARCHE_CHARGE : MARCHE;
      s.x += s.dx * v * h / 1000; s.y += s.dy * v * h / 1000;
    }
    s.x += s.vx * h / 1000; s.y += s.vy * h / 1000;
    const f = Math.pow(s.gl > 0 && s.el <= 0 ? frG : fr, h / TIC); // l'élan freine comme une parfaite, le dérapage beaucoup moins
    s.vx *= f; s.vy *= f;
  }
  // Chocs élastiques pondérés par la masse
  for (let i = 0; i < vivants.length; i++) {
    for (let k = i + 1; k < vivants.length; k++) {
      const a = e.s[vivants[i]], b = e.s[vivants[k]];
      let nx = a.x - b.x, ny = a.y - b.y;
      const d = Math.hypot(nx, ny);
      if (d >= 2 * RAYON) continue;
      if (d < 0.001) { const an = ctx.alea() * DEUX_PI; nx = Math.cos(an); ny = Math.sin(an); } else { nx /= d; ny /= d; }
      const ma = masse(a), mb = masse(b), chev = 2 * RAYON - d;
      a.x += nx * chev * mb / (ma + mb); a.y += ny * chev * mb / (ma + mb);
      b.x -= nx * chev * ma / (ma + mb); b.y -= ny * chev * ma / (ma + mb);
      const vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vr < 0) {
        const j = -2 * vr / (1 / ma + 1 / mb);
        a.vx += j / ma * nx; a.vy += j / ma * ny;
        b.vx -= j / mb * nx; b.vy -= j / mb * ny;
        if (-vr > 25) { a.k++; b.k++; e.chocs++; }
      }
      // Le premier choc met fin à l'élan d'une glisse : le dérapage commence.
      if (a.gl > 0) a.el = 0;
      if (b.gl > 0) b.el = 0;
      a.ct = vivants[k]; a.tct = e.tc; a.ctE = false;
      b.ct = vivants[i]; b.tct = e.tc; b.ctE = false;
    }
  }
  // Souffles des esprits : une onde traverse le ring en partant du bord
  for (const o of e.ondes) {
    const m = SOUFFLE_VITESSE * h / 1000;
    o.x += o.dx * m; o.y += o.dy * m; o.d += m;
    for (const id of vivants) {
      if (o.hit.indexOf(id) >= 0 || id === o.p) continue;
      const s = e.s[id];
      if (Math.hypot(s.x - o.x, s.y - o.y) < SOUFFLE_RAYON + RAYON) {
        o.hit.push(id);
        const ms = masse(s);
        s.vx += o.dx * SOUFFLE_FORCE * VITESSE / ms; s.vy += o.dy * SOUFFLE_FORCE * VITESSE / ms;
        s.ct = o.p; s.tct = e.tc; s.ctE = true; s.k++;
      }
    }
  }
  e.ondes = e.ondes.filter((o) => o.d < o.lim);
  // Sorties : la plus lointaine est considérée comme sortie la première
  const dist = (id) => Math.hypot(e.s[id].x, e.s[id].y);
  const sortants = vivants.filter((id) => dist(id) > e.R).sort((p, q) => dist(q) - dist(p));
  for (const id of sortants) eliminer(e, id, ctx);
  // Fin de manche : un seul survivant (ou aucun), ou temps écoulé
  const nb = ids.filter((id) => e.s[id].vivant).length, seuil = ids.length >= 2 ? 1 : 0;
  if (nb <= seuil && e.finDans < 0) e.finDans = FIN_SURVIVANT;
  if (e.finDans > 0) { e.finDans -= h; if (e.finDans <= 0) { conclure(e, ctx); return; } }
  if (e.tc >= COMBAT) conclure(e, ctx);
}

const jeu = {
  cadence: 12,

  creer(ctx) {
    const e = { phase: 'pret', manche: 1, t: 0, tc: 0, R: R_DEPART, glace: false, s: {}, ondes: [], points: {}, res: [], annonce: '', sorties: 0, finDans: -1, chocs: 0, penal: {} };
    ctx.joueurs.forEach((j) => { e.points[j.id] = 0; });
    placer(e, ctx);
    return e;
  },

  action(e, id, a, ctx) {
    const s = e.s ? e.s[id] : null;
    if (!s || !a || typeof a !== 'object' || typeof a.t !== 'string') return;
    if (e.phase !== 'pret' && e.phase !== 'combat') return;
    if (a.t === 'dir') {
      if (typeof a.x !== 'number' || typeof a.y !== 'number' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return;
      let x = borne(a.x, -1, 1), y = borne(a.y, -1, 1);
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      s.dx = x; s.dy = y;
      if (l > 0.15 && s.vivant && s.gl <= 0) { s.ox = x / Math.max(l, 1e-6) * Math.min(1, l) / Math.min(1, l); s.oy = y / Math.max(l, 1e-6) * Math.min(1, l) / Math.min(1, l); }
      return;
    }
    if (e.phase === 'pret') {
      // Pendant le compte à rebours, appuyer sur POUSSE arme la charge : elle démarre au « Poussez ! » si le doigt est resté posé.
      if (a.t === 'charge' && s.vivant) s.veut = true;
      else if (a.t === 'lacher') s.veut = false;
      return;
    }
    if (a.t === 'charge') {
      if (!s.vivant || s.c >= 0) return;
      if (s.cd > 0 || s.gl > 0) { s.veut = true; return; }
      demarrer(s);
      // Un robot ne décide que toutes les demi-secondes environ : il annonce la durée qu'il vise, avec ses propres erreurs.
      if (typeof a.d === 'number' && ctx.joueurs.some((j) => j.id === id && j.robot)) s.vise = borne(a.d, 200, CHARGE_AUTO);
    } else if (a.t === 'lacher') {
      s.veut = false;
      if (s.vivant && s.c >= 0) lancer(e, s, ctx);
    } else if (a.t === 'souffle') {
      if (s.vivant || s.scd > 0) return;
      const r = e.R + 9, cx = Math.cos(s.a), cy = Math.sin(s.a);
      e.ondes.push({ x: cx * r, y: cy * r, dx: -cx, dy: -cy, d: 0, lim: 2 * r + 30, p: id, hit: [] });
      s.scd = SOUFFLE_RECHARGE;
    }
  },

  tic(e, dt, ctx) {
    dt = borne(Number(dt) || 0, 0, 1000);
    if (e.phase === 'fin') return;
    e.t += dt;
    if (e.phase === 'pret') {
      if (e.t >= PRET) { e.phase = 'combat'; e.t = 0; e.tc = 0; e.annonce = 'Poussez !'; }
      return;
    }
    if (e.phase === 'combat') {
      const ids = ctx.joueurs.map((j) => j.id).filter((id) => e.s[id]);
      let reste = dt;
      while (reste > 0 && e.phase === 'combat') { const h = Math.min(50, reste); pas(e, h, ctx, ids); reste -= h; }
      return;
    }
    if (e.phase === 'resultat' && e.t >= RESULTAT) {
      if (e.manche >= MANCHES) e.phase = 'fin';
      else { e.manche++; placer(e, ctx); }
    }
  },

  vue(e, id, ctx) {
    const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
    const s = {}, points = {}, R = e.R;
    let survivants = 0;
    for (const j of ctx.joueurs) {
      points[j.id] = e.points[j.id] || 0;
      const p = e.s[j.id];
      if (!p) continue;
      if (p.vivant) {
        survivants++;
        s[j.id] = { x: r1(p.x), y: r1(p.y), v: true, c: Math.round(p.c), g: p.gl > 0, ox: r2(p.ox), oy: r2(p.oy), vx: Math.round(p.vx), vy: Math.round(p.vy), k: p.k };
      } else {
        s[j.id] = { x: r1(Math.cos(p.a) * (R + 9)), y: r1(Math.sin(p.a) * (R + 9)), v: false, c: -1, g: false, ox: r2(-Math.cos(p.a)), oy: r2(-Math.sin(p.a)), vx: 0, vy: 0, k: p.k };
      }
    }
    let reste = 0, total = 1;
    if (e.phase === 'pret') { reste = PRET - e.t; total = PRET; }
    else if (e.phase === 'combat') { reste = COMBAT - e.tc; if (e.finDans > 0) reste = Math.min(reste, e.finDans); total = COMBAT; }
    else if (e.phase === 'resultat') { reste = RESULTAT - e.t; total = RESULTAT; }
    const v = {
      phase: e.phase, manche: e.manche, manches: MANCHES, mult: MULTS[e.manche - 1] || 1,
      reste: Math.max(0, Math.round(reste)), total: total,
      R: r1(R), glace: e.glace, s: s, survivants: survivants,
      ondes: e.ondes.map((o) => ({ x: r1(o.x), y: r1(o.y) })),
      points: points, res: e.res, annonce: e.annonce, chocs: e.chocs, moi: null,
    };
    const p = id ? e.s[id] : null;
    if (p) v.moi = { vivant: p.vivant, c: Math.round(p.c), cd: Math.round(p.cd), scd: Math.round(p.scd), gl: Math.round(p.gl), n: p.n, der: p.der, ej: p.ej, ejE: p.ejE, k: p.k, par: p.par, veut: !!p.veut };
    return v;
  },

  robot(v, id, ctx) {
    if (!v || v.phase !== 'combat' || !v.s || !v.s[id] || !v.moi) return null;
    const me = v.s[id], R = v.R || 100, m = v.moi;
    const bruit = (ctx.alea() * 2 - 1) * Math.PI / 9; // ±20°
    const vers = (ang) => ({ t: 'dir', x: Math.round(Math.cos(ang) * 100) / 100, y: Math.round(Math.sin(ang) * 100) / 100 });
    if (!me.v) {
      if (m.scd <= 0 && ctx.alea() < 0.3) return { t: 'souffle' };
      let cible = null, loin = -1;
      for (const k in v.s) { const o = v.s[k]; if (!o.v) continue; const d = Math.hypot(o.x, o.y); if (d > loin) { loin = d; cible = o; } }
      if (!cible) return null;
      return vers(Math.atan2(-cible.y, -cible.x) + bruit); // se placer en face pour souffler à travers le ring
    }
    let cible = null, dmin = 1e9;
    for (const k in v.s) {
      if (k === id) continue;
      const o = v.s[k];
      if (!o.v) continue;
      const d = Math.hypot(o.x - me.x, o.y - me.y);
      if (d < dmin) { dmin = d; cible = o; }
    }
    const dc = Math.hypot(me.x, me.y);
    if (me.c < 0 && dc > 0.75 * R) return vers(Math.atan2(-me.y, -me.x) + bruit);
    if (!cible) return dc > 10 ? vers(Math.atan2(-me.y, -me.x) + bruit) : { t: 'dir', x: 0, y: 0 };
    const ang = Math.atan2(cible.y - me.y, cible.x - me.x);
    const aligne = me.ox * Math.cos(ang) + me.oy * Math.sin(ang);
    // Un robot évite en général de charger quand sa poussée le jetterait lui-même dehors (il oublie parfois).
    const portee = v.glace ? 70 : 40;
    const sur = Math.hypot(me.x + me.ox * portee, me.y + me.oy * portee) < 0.95 * R || ctx.alea() < 0.15;
    if (me.c < 0 && !me.g && m.cd <= 0 && dmin < 30 && aligne > 0.85 && sur && ctx.alea() < 0.7) {
      const h = ctx.alea(); // 6 fois sur 10 parfaite, 3 fois trop courte, 1 fois trop longue
      return { t: 'charge', d: Math.round(h < 0.6 ? 1020 + ctx.alea() * 230 : h < 0.9 ? 500 + ctx.alea() * 450 : 1350 + ctx.alea() * 400) };
    }
    return vers(ang + bruit);
  },

  fini(e) { return e.phase === 'fin'; },

  scores(e, ctx) {
    const out = {};
    for (const j of ctx.joueurs) out[j.id] = e.points[j.id] || 0;
    return out;
  },

  depart(e, id) {
    if (e.s && e.s[id]) delete e.s[id];
  },
};