// Sumo Néon : logique côté serveur.
// Monde : ring de centre (0,0) et de rayon R. Chaque sumo est un disque de rayon 9. Les temps sont en millisecondes.

const RESULTAT = 6000, FIN_SURVIVANT = 1500;
// Compte à rebours : le temps de découvrir le lieu, d'entendre l'annonce et de trouver ses pouces.
const PRET = 4500;
// Une annonce reste au moins 1,6 s avant qu'une annonce secondaire la remplace : la voix a le temps de la finir.
// Les annonces importantes (début, glace, résultats) passent tout de suite ; une secondaire attend son tour.
const TENUE_ANNONCE = 1600;
// Combat de 60 s au plus, dernier acte à 30 s : le lieu se transforme, tout glisse et le bord se referme.
// Mesuré avec des robots (outils/sumo-mesures.js) : une manche dure 25 à 40 s selon le lieu et la table.
const COMBAT = 60000;
const MANCHES = 3;
// Multiplicateurs : une manche rapporte en moyenne (N−1)/2 points de place par joueur, plus les bonus.
// La dernière, ×2, vaut autant que les deux premières réunies : celui qui est mené garde une vraie chance.
const MULTS = [1, 1, 2];
const BASCULE = 30000;                                // début du dernier acte : « Néon glacé ! »
// Le ring de départ suit le nombre de joueurs : à deux, un grand ring vide se résume à se courir après.
const departR = (n) => (n <= 2 ? 98 : n <= 4 ? 104 : n <= 7 ? 110 : 118);
const PART_BASCULE = 0.62, R_FIN = 30;
const RAYON = 9, TIC = 1000 / 12;                     // TIC : pas de référence des frottements, sans lien avec la cadence
const MARCHE = 28, MARCHE_CHARGE = 14;                // u/s ; charger ralentit
const RECHARGE = 600, CHARGE_AUTO = 2000, GLISSE_DUREE = 1000;
const PARF_MIN = 1000, PARF_MAX = 1300;
// Vitesse de poussée = f × 62 u/s. Hors glace, une parfaite parcourt environ 41 u et transmet autant à sa cible :
// c'est assez pour sortir quelqu'un acculé au bord, pas pour éjecter d'un seul coup un sumo au milieu du ring.
// (À 95 u/s, une poussée parcourait 68 u : les manches finissaient en 18 s, avant la bascule.)
const VITESSE = 50;
const FROT = 0.85, FROT_GLACE = 0.93;                 // part de vitesse gardée à chaque tic de 1/12 s
// Une glisse a deux temps. L'ÉLAN (0,4 s, ou jusqu'au premier choc) freine comme une poussée normale :
// au moment de l'impact, glisse et parfaite se comparent à armes égales. Puis vient le DÉRAPAGE (le reste de la seconde),
// avec un frottement de 0,9 (0,97 sur la glace) et sans contrôle.
// Une glisse qui rate parcourt environ 57 u hors glace, contre 41 pour une parfaite ; sur la glace, environ 130 u : presque fatal.
const ELAN = 400;
const FROT_GLISSE = 0.9, FROT_GLISSE_GLACE = 0.97;
// Qui sort pendant sa propre glisse (ou dans la seconde qui suit) est sorti tout seul : un frôlement ne compte pas.
// Seul un vrai coup compte : au moins 15 u/s reçus, d'un sumo qui fonçait sur lui plus vite que lui sur l'autre.
const APRES_GLISSE = 1000, RECU_MIN = 15;
// Souffle d'esprit : 0,35 × 62 ≈ 22 u/s, soit un recul d'environ 11 u hors glace (25 u sur la glace).
// C'est une gêne, pas une éjection garantie : sa valeur moyenne reste bien inférieure à celle d'une poussée de vivant.
const SOUFFLE_FORCE = 0.35, SOUFFLE_RAYON = 25, SOUFFLE_VITESSE = 220, SOUFFLE_RECHARGE = 4000, SOUFFLE_PREMIER = 1500;
const MEMOIRE_CONTACT = 2000;
// Bonus d'éjection : +2 pour un sumo vivant, qui risque sa place en attaquant. +1 pour un esprit, qui ne risque plus rien.
const BONUS_EJECTION = 2, BONUS_SOUFFLE = 1;

// ---------- le contre ----------
// Le contre se pose AVANT le choc : 0,4 s pieds ancrés. Une vraie poussée reçue pendant ce temps (22 u/s au moins à l'impact)
// repart vers celui qui l'a donnée, un peu plus fort, et l'empêche de charger pendant 0,9 s. Raté, on titube 0,45 s, léger et immobile,
// et il faut attendre 2,6 s avant le suivant. Une petite poussée n'est pas renvoyée : c'est la feinte qui fait gâcher un contre.
const CONTRE_DUREE = 400, CONTRE_RATE = 450, CONTRE_PAUSE = 2600, CONTRE_SEUIL = 22, CONTRE_RENVOI = 1.15, CONTRE_MIN = 40, CONTRE_SONNE = 900;

// ---------- les lieux ----------
// Trois lieux sur cinq, tirés au sort sans répétition : un par manche. Chacun a deux dangers, sauf le volcan, dont le sol s'ouvre.
// tambours : ce qui tourne et renvoie ; bete : ce qui traverse ; vent : des bourrasques ; dalles : le sol qui s'effondre.
const LIEUX = [
  { nom: 'Toit néon', qui: 'le taureau', rebond: 'un bumper', tambours: true, bete: 'Taureau !', vent: false, dalles: false, final: 'Néon glacé !', mot: 'Manche M : le toit néon !' },
  { nom: 'Île aux cerisiers', qui: '', rebond: 'un tambour', tambours: true, bete: '', vent: true, dalles: false, final: 'Tapis de pétales !', mot: 'Manche M : l’île aux cerisiers !' },
  { nom: 'Volcan', qui: '', rebond: '', tambours: false, bete: '', vent: false, dalles: true, final: 'Sol vitrifié !', mot: 'Manche M : le volcan !' },
  { nom: 'Banquise', qui: 'le mammouth', rebond: '', tambours: false, bete: 'Mammouth !', vent: true, dalles: false, final: 'Grand gel !', mot: 'Manche M : la banquise !' },
  { nom: 'Lagon', qui: 'le crabe', rebond: 'une bouée', tambours: true, bete: 'Crabe géant !', vent: false, dalles: false, final: 'Marée haute !', mot: 'Manche M : le lagon !' },
];
// Vent : annoncé 1,5 s, il souffle 3,5 s dans une direction tirée au hasard, la même pour tous : son espérance est nulle, seul le placement compte.
// Une poussée va environ 1,8 fois plus loin dans son sens et 0,7 fois contre lui (1,3 et 0,8 au dernier acte, où tout glisse déjà).
// À pied, il emporte de 8 u/s, contre 28 pour la marche : on lui résiste toujours.
const VENT_ALERTE = 1500, VENT_DUREE = 3500, VENT_PREMIER = 6000, VENT_PAUSE = 5500, VENT_FORCE = 0.45, VENT_FORCE_GLACE = 0.25, VENT_POUSSE = 8;
// Dalles : le sol du volcan est pavé d'hexagones de 17 u. Tirés au hasard, ils rougissent 1,9 s (assez pour marcher 53 u, trois fois leur rayon),
// tombent 8 s, puis remontent. Jamais deux trous voisins : il reste toujours un passage. Fini au dernier acte.
const DALLE = 17, DALLE_ALERTE = 1900, DALLE_TROU = 8000, DALLE_PREMIER = 4500, DALLE_PAUSE = 4200;
const dallesParVague = (n) => (n <= 3 ? 2 : 3);
const DALLES = []; // les centres, du même pavage que l'écran
for (let q = -6; q <= 6; q++) for (let k = -6; k <= 6; k++) { const x = DALLE * 1.7320508 * (q + k / 2), y = DALLE * 1.5 * k; if (Math.hypot(x, y) < 118) DALLES.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }
// Un point au-dessus du vide : l'hexagone, un peu réduit pour que l'œil et la règle soient d'accord.
function dansDalle(dx, dy, marge) { const a = DALLE * 0.93 + (marge || 0), x = Math.abs(dx), y = Math.abs(dy); return x < a * 0.866 && y < a - x * 0.577; }

// ---------- ce qui se passe dans l'arène ----------
// Tambours : trois taikos tournent autour du centre et renvoient qui les touche. Selon le lieu, pendant toute la manche,
// glace comprise. Renvoi hors glace : 48 u/s × (1/12) / 0,15 ≈ 27 u ; sur la glace, 22 u/s × (1/12) / 0,07 ≈ 26 u :
// le même recul, la glace ne rend pas les tambours mortels. Leur orbite ne descend pas sous 18 u : le centre reste libre.
const TAMBOUR_R = 8, TAMBOUR_ORBITE = 0.5, TAMBOUR_ORBITE_MIN = 18, TAMBOUR_TOUR = 0.28, TAMBOUR_RENVOI = 48, TAMBOUR_RENVOI_GLACE = 22;
const orbite = (R) => Math.max(R * TAMBOUR_ORBITE, TAMBOUR_ORBITE_MIN);
// Taureau : un couloir rouge s'allume 1,6 s, puis il traverse. Le couloir est tiré au hasard, sans viser personne :
// chacun a la même probabilité d'être dessus. Selon le lieu : taureau, mammouth ou crabe.
const TAUREAU_ALERTE = 1600, TAUREAU_VITESSE = 170, TAUREAU_R = 10, TAUREAU_COUP = 88;
// Sur la glace, 88 u/s emportaient à 105 u : touché en plein centre, on sortait d'office en une demi-seconde.
// 24 u/s y font reculer d'environ 28 u, comme un tambour : au centre on reste, près du bord on sort.
const TAUREAU_COUP_GLACE = 24;
const TAUREAU_PREMIER = 7000, TAUREAU_PAUSE = 8500;
// Bonus à ramasser : ils ne donnent aucun point, chacun a un revers. Mesuré : le recevoir sans arrêt toute la partie
// change le score de -1,9 à +1,0 point sur 6 à 29 en moyenne (outils/sumo-mesures.js, robots qui ne corrigent pas le Tournis).
// Au-delà de 8 joueurs (`fou`), le Colosse serait trop fort dans la foule (+3,7 points) et le Tournis trop risqué (-4,0) :
// le Colosse n'y pèse rien de plus et pousse ×0,8, le Tournis y pousse ×1,35 au lieu de ×1,8.
//  1 Colosse : plus gros et plus lourd (masse ×1,15, rayon 12), mais lent (marche ×0,6) et poussée ×0,92.
//  2 Éclair : la charge avance 1,6 fois plus vite, donc la fenêtre blanche ne dure que 300 / 1,6 ≈ 190 ms au lieu de 300.
//    Rien d'autre : ni plus lourd, ni plus rapide à pied. Gain : une poussée plus tôt ; prix : un blanc plus dur à attraper.
//  3 Tournis : la prochaine poussée est énorme, mais la visée se balance de 50° de chaque côté. Elle repasse droit devant
//    à 1,15 s, au milieu du blanc : il faut lâcher à quelques centièmes près.
const BONUS = { 1: { t: 7000 }, 2: { t: 7000 }, 3: { t: 9000 } };
const BONUS_PREMIER = 5000, BONUS_VIE = 9000, BONUS_NAIT = 1000;
const bonusPause = (n) => (n <= 4 ? 8000 : n <= 8 ? 6000 : 4500);
const TOURNIS_ANGLE = 50 * Math.PI / 180, TOURNIS_RYTHME = 2 * Math.PI / 767, TOURNIS_FORCE = 1.8;
const rayon = (s) => (s.b === 1 ? 12 : RAYON);
const vitesseCharge = (s) => (s.b === 2 ? 1.6 : 1);
const DEUX_PI = Math.PI * 2;
const borne = (x, a, b) => Math.min(b, Math.max(a, x));

function nomDe(ctx, id) {
  const n = ctx && ctx.nom ? ctx.nom(id) : '';
  return n || 'Quelqu’un';
}

// L'heure du jeu, pour espacer les annonces.
function maintenant(ctx) { return ctx && typeof ctx.maintenant === 'number' && Number.isFinite(ctx.maintenant) ? ctx.maintenant : 0; }
// Une annonce importante passe tout de suite. Une secondaire attend que la précédente ait été lue ; si plusieurs attendent,
// seule la plus récente sera dite.
function dire(e, ctx, txt, fort) {
  const t = maintenant(ctx);
  if (fort || t - (typeof e.tAnn === 'number' ? e.tAnn : -1e9) >= TENUE_ANNONCE) { e.annonce = txt; e.tAnn = t; e.annAtt = ''; }
  else e.annAtt = txt;
}

// Force de la poussée selon la durée de charge c (ms).
function force(c) {
  // MONTÉE au carré : de 0,25 à 0,95. Lâcher tôt et souvent ne doit pas valoir la prise de risque d'une charge complète.
  if (c < PARF_MIN) { const q = c / PARF_MIN; return { f: 0.2 + 0.7 * q * q, glisse: false, type: 0 }; }
  if (c <= PARF_MAX) return { f: 1.45, glisse: false, type: 1 };              // PARFAITE : 80,6 u/s transmis, sans aucune dispersion
  // GLISSE : trop charger est une faute, pas un pari : on part de travers (±60°), sans l'appui de la parfaite, puis on dérape.
  // Mesuré à quatre, points par partie, moitié-moitié : parfaite 12,9 contre petite poussée 11,1 ; parfaite 14,7 contre glisse 9,0.
  // En duel : 7,3 contre 5,5 et 8,6 contre 3,8.
  return { f: 1.57, glisse: true, type: 2 };
}

// Masse : on est ancré pendant une charge maîtrisée, instable quand on charge trop ou qu'on dérape.
// Pendant l'élan d'une glisse, on pèse 1 comme après une parfaite : sinon la glisse perdrait près de 20 % au choc
// (0,7 contre 1 donne 2 × 0,7 / 1,7 = 0,82 de la vitesse transmise) et ne serait jamais un bon pari.
// Seul le Colosse change la masse (×1,15) : l'Éclair ne pèse rien de plus.
function masse(s) { return masseNue(s) * (s.b === 1 ? (s.fou ? 1 : 1.15) : 1); }
function masseNue(s) {
  if (s.pr > 0) return 0.6;                                                    // contre raté : en déséquilibre
  if (s.gl > 0) return s.el > 0 ? 1 : 0.7;
  if (s.fort > 0) return 1.8;                                                 // poussée parfaite : le corps entier suit, la cible recule de 2 × 1,8 / 2,8 = 1,29 fois plus
  if (s.c > PARF_MAX) return 0.7;
  if (s.c >= 300) return 1.5;
  return 1;
}

function demarrer(s) { s.vise = 0; s.c = 0; s.veut = false; s.n++; }

// La direction visée. Avec le Tournis, elle se balance : c'est ce que l'écran montre, et c'est là que part la poussée.
function visee(s) { return Math.atan2(s.oy, s.ox) + (s.b === 3 && s.c >= 0 ? TOURNIS_ANGLE * Math.sin(s.c * TOURNIS_RYTHME) : 0); }

// Deux vrais choix à chaque poussée : qui viser (l'adversaire le plus dans l'axe, à 35° près), et lâcher tôt ou charger à fond.
// Les huit premières poussées de la manche suffisent à LAIP pour apprendre. Aucun effet sur le jeu.
const VISEE = 35 * Math.PI / 180, CHARGE_LONGUE = 700, A_NOTER = 8;
function noter(e, s, ang, ctx) {
  if (typeof ctx.noterChoix !== 'function' || (s.not = (s.not || 0) + 1) > A_NOTER) return;
  const id = Object.keys(e.s).find((k) => e.s[k] === s), autres = Object.keys(e.s).filter((k) => k !== id && e.s[k].vivant);
  ctx.noterChoix(id, 'charge', ['courte', 'à fond'], s.c < CHARGE_LONGUE ? 'courte' : 'à fond');
  let cible = null, mieux = VISEE;
  for (const k of autres) { const o = e.s[k], d = Math.atan2(o.y - s.y, o.x - s.x) - ang, x = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (x < mieux) { mieux = x; cible = k; } }
  if (cible && autres.length > 1) ctx.noterChoix(id, 'qui pousser', autres, cible);
}

function lancer(e, s, ctx) {
  const fo = force(s.c);
  let ang = visee(s);
  noter(e, s, ang, ctx);
  if (s.b === 3) { fo.f *= TOURNIS_FORCE * (s.fou ? 0.75 : 1); s.b = 0; s.bt = 0; } else if (s.b === 1) fo.f *= s.fou ? 0.8 : 0.92;
  if (fo.glisse) {
    ang += (ctx.alea() * 2 - 1) * Math.PI / 3; s.gl = GLISSE_DUREE; s.el = ELAN;
    // Une glisse est une faute personnelle : les contacts d'avant ne comptent plus.
    s.tgl = e.tc; s.ct = null; s.tct = -1e9; s.ctE = false;
  } else s.el = 0;
  s.fort = fo.type === 1 ? ELAN : 0;
  s.vx = Math.cos(ang) * fo.f * VITESSE;
  s.vy = Math.sin(ang) * fo.f * VITESSE;
  s.c = -1; s.cd = RECHARGE; s.veut = false; s.der = fo.type;
}

// Pendant sa glisse et la seconde qui suit, un sumo est seul responsable de sa trajectoire.
function enDerapage(e, s) { return e.tc - (typeof s.tgl === 'number' ? s.tgl : -1e9) <= GLISSE_DUREE + APRES_GLISSE; }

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
  const n = ids.length, decal = ctx.alea() * DEUX_PI, R0 = departR(n);
  e.s = {};
  ids.forEach((id, i) => {
    const a = decal + i / Math.max(1, n) * DEUX_PI, r = 0.62 * R0, p = anc[id];
    e.s[id] = {
      x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, ox: -Math.cos(a), oy: -Math.sin(a),
      // La direction du manche passe d'une manche à l'autre : un pouce resté posé continue de marcher.
      // Un pouce levé pendant les résultats a bien remis le manche à zéro, car « dir » est accepté à tout moment.
      dx: p ? p.dx : 0, dy: p ? p.dy : 0, c: -1, cd: 0, veut: false, vise: 0, fort: 0, gl: 0, el: 0, der: -1, n: 0, tgl: -1e9,
      vivant: true, fou: ctx.joueurs.length > 8 ? 1 : 0, sortie: -1, ct: null, tct: -1e9, ctE: false, ej: 0, ejE: 0, k: 0,
      a: a, scd: 0, par: null, b: 0, bt: 0, tenv: -1e9, pt: 0,
      qd: p ? p.qd : 0, ql: p ? p.ql : 0, pa: 0, pr: 0, pc: 0, kc: 0, son: 0, trou: 0,
    };
  });
  e.ondes = []; e.res = []; e.R0 = R0; e.R = R0; e.glace = false; e.tc = 0; e.t = 0; e.finDans = -1; e.tFin = 0; e.sorties = 0;
  const L = LIEUX[e.lieu = e.lieux[e.manche - 1]];
  e.tambours = L.tambours; e.angT = decal; e.ptT = 0;
  e.taureau = null; e.prochainT = L.bete ? TAUREAU_PREMIER : 1e9;
  e.vent = null; e.prochainV = L.vent ? VENT_PREMIER : 1e9; e.dal = []; e.prochainD = L.dalles ? DALLE_PREMIER : 1e9;
  e.bonus = []; e.prochainB = BONUS_PREMIER; e.nB = 0;
  e.phase = 'depart'; e.bilan = null;
  // Des annonces courtes : la voix les finit avant le « Poussez ! ».
  dire(e, ctx, L.mot.replace('Manche M', e.manche === MANCHES ? 'Points doublés' : 'Manche ' + e.manche), true);
}

function eliminer(e, id, ctx) {
  const s = e.s[id];
  s.vivant = false; s.sortie = e.sorties++; s.c = -1; s.veut = false; s.gl = 0; s.el = 0; s.fx = s.vx; s.fy = s.vy; s.vx = 0; s.vy = 0; s.b = 0; s.bt = 0;
  s.a = Math.atan2(s.y, s.x); s.scd = SOUFFLE_PREMIER;
  const recent = s.ct !== null && e.tc - s.tct <= MEMOIRE_CONTACT;
  const decor = e.tc - s.tenv <= MEMOIRE_CONTACT; // renvoyé par un tambour ou par le taureau : ce n'est pas une faute
  const auteur = recent && s.ct !== id && e.s[s.ct] ? s.ct : null;
  if (auteur) {
    const A = e.s[auteur];
    if (s.ctE) A.ejE++; else A.ej++;
    s.par = auteur;
    s.mot = s.trou ? 'Jeté dans la lave par ' + nomDe(ctx, auteur) : s.ctE ? 'Soufflé dehors par ' + nomDe(ctx, auteur) : 'Éjecté par ' + nomDe(ctx, auteur);
    dire(e, ctx, s.ctE ? nomDe(ctx, auteur) + ' souffle ' + nomDe(ctx, id) + ' dehors !' : nomDe(ctx, auteur) + ' éjecte ' + nomDe(ctx, id) + ' !');
  } else {
    s.par = null;
    s.mot = s.trou ? 'Tombé dans la lave' : decor ? (e.tc - (typeof s.tb === 'number' ? s.tb : -1e9) <= MEMOIRE_CONTACT ? 'Percuté par ' + LIEUX[e.lieu].qui : 'Renvoyé dehors par ' + LIEUX[e.lieu].rebond) : 'Tu as passé le bord tout seul';
    dire(e, ctx, nomDe(ctx, id) + (s.trou ? ' tombe dans la lave !' : decor ? ' part dans le décor !' : ' glisse dehors !'));
  }
  if (!recent && !decor && e.penal[id] !== e.manche && typeof ctx.penaliser === 'function') {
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
  // Points bruts : la place, plus les éjections. Le moins bon total de la manche sert de zéro : le dernier ne marque rien,
  // et comme on retire la même chose à tout le monde, ni l'ordre ni les écarts ne changent.
  const brut = (id, i) => N - 1 - i + BONUS_EJECTION * e.s[id].ej + BONUS_SOUFFLE * e.s[id].ejE, bas = Math.min.apply(null, ordre.map(brut));
  e.res = ordre.map((id, i) => {
    const s = e.s[id], gain = (brut(id, i) - bas) * mult;         // rang : l'ordre des sorties, 1 pour le dernier debout
    e.points[id] = (e.points[id] || 0) + gain;
    return { id: id, rang: i + 1, place: 0, ej: s.ej, ejE: s.ejE, mot: s.mot || '', gain: gain, vivant: s.vivant, par: s.par };
  });
  // Le classement affiché suit les points de la manche ; à égalité, on partage la place.
  e.res.sort((a, b) => b.gain - a.gain || a.rang - b.rang);
  e.res.forEach((r) => { r.place = 1 + e.res.filter((x) => x.gain > r.gain).length; });
  const pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : ''), vivs = e.res.filter((r) => r.vivant).length;
  e.lignes = e.res.map((r) => {
    const m = [r.vivant ? (vivs === 1 ? 'dernier debout' : r.rang === 1 ? 'au plus près du centre' : 'encore debout, plus loin du centre') : r.mot.charAt(0).toLowerCase() + r.mot.slice(1)];
    if (r.ej) m.push(pl(r.ej, 'éjection')); if (r.ejE) m.push(pl(r.ejE, 'souffle')); if (e.s[r.id].kc) m.push(pl(e.s[r.id].kc, 'contre'));
    return { id: r.id, place: r.place, valeur: m.join(', '), gain: r.gain };
  });
  for (const id of ids) { const s = e.s[id]; s.c = -1; s.veut = false; s.pa = 0; s.pr = 0; }
  e.ondes = []; e.vent = null; e.phase = 'resultat'; e.t = 0; e.finDans = -1;
  const tete = e.res.filter((r) => r.place === 1).map((r) => nomDe(ctx, r.id));
  dire(e, ctx, !tete.length ? 'Manche terminée !' : tete.length > 1 ? 'Égalité : ' + tete.join(' et ') + ' !' : tete[0] + (mult > 1 ? ' gagne la manche double !' : ' gagne la manche !'), true);
  e.bilan = { manche: e.manche, titre: e.annonce, rappel: { q: LIEUX[e.lieu].nom, r: (mult > 1 ? 'points doublés' : '1 point par place, 2 par éjection') + ', 0 au dernier' }, lignes: e.lignes };
}

function pas(e, h, ctx, ids) {
  e.tc += h;
  const T = e.tc;
  const RB = e.R0 * PART_BASCULE;
  if (T < BASCULE) e.R = e.R0 - (e.R0 - RB) * T / BASCULE;
  else {
    // Les tambours continuent sur la glace : seule la glisse et le bord changent.
    if (!e.glace) { e.glace = true; e.prochainD = 1e9; for (const d of e.dal) d[1] = Math.max(d[1], d[1] < DALLE_ALERTE ? 1e9 : DALLE_ALERTE + DALLE_TROU); dire(e, ctx, LIEUX[e.lieu].final, true); }
    e.R = Math.max(R_FIN, RB - (RB - R_FIN) * (T - BASCULE) / (COMBAT - BASCULE));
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
    s.pc = Math.max(0, s.pc - h); s.pr = Math.max(0, s.pr - h);
    if (s.pa > 0) { s.pa -= h; if (s.pa <= 0) { s.pa = 0; s.pr = CONTRE_RATE; } }
    const ancre = s.pa > 0 || s.pr > 0;
    if (s.c < 0 && s.veut && s.cd <= 0 && s.gl <= 0 && !ancre) demarrer(s);
    if (s.c >= 0 && s.vise) suivre(e, s, id, h);
    if (s.bt > 0) { s.bt -= h; if (s.bt <= 0) { s.bt = 0; s.b = 0; } }
    if (s.c >= 0) { s.c += h * vitesseCharge(s); if (s.c >= (s.vise || CHARGE_AUTO)) lancer(e, s, ctx); }
    if (s.gl <= 0 && !ancre) {
      const v = (s.c >= 0 ? MARCHE_CHARGE : MARCHE) * (s.b === 1 ? 0.6 : 1);
      s.x += s.dx * v * h / 1000; s.y += s.dy * v * h / 1000;
    }
    s.x += s.vx * h / 1000; s.y += s.vy * h / 1000;
    let souffle = 1; // le vent allonge les poussées dans son sens et raccourcit les autres
    if (e.vent && e.vent.t > VENT_ALERTE) {
      const wx = Math.cos(e.vent.a), wy = Math.sin(e.vent.a), vit = Math.hypot(s.vx, s.vy), p = VENT_POUSSE * (s.c >= 300 || ancre ? 0.4 : 1) * h / 1000;
      s.x += wx * p; s.y += wy * p;
      if (vit > 8) souffle = 1 - (e.glace ? VENT_FORCE_GLACE : VENT_FORCE) * (s.vx * wx + s.vy * wy) / vit;
    }
    const f = Math.pow(s.gl > 0 && s.el <= 0 ? frG : fr, h / TIC * souffle); // l'élan freine comme une parfaite, le dérapage beaucoup moins
    s.vx *= f; s.vy *= f;
  }
  // Chocs élastiques pondérés par la masse
  for (let i = 0; i < vivants.length; i++) {
    for (let k = i + 1; k < vivants.length; k++) {
      const a = e.s[vivants[i]], b = e.s[vivants[k]];
      let nx = a.x - b.x, ny = a.y - b.y;
      const d = Math.hypot(nx, ny);
      const dr = rayon(a) + rayon(b);
      if (d >= dr) continue;
      if (d < 0.001) { const an = ctx.alea() * DEUX_PI; nx = Math.cos(an); ny = Math.sin(an); } else { nx /= d; ny /= d; }
      const ma = masse(a), mb = masse(b), chev = dr - d;
      // Qui fonce sur qui : vitesse de a vers b, et de b vers a.
      const ua = -(a.vx * nx + a.vy * ny), ub = b.vx * nx + b.vy * ny;
      if (a.pa > 0 && ub > CONTRE_SEUIL && contrer(e, a, b, vivants[i], -nx, -ny, ub)) continue;
      if (b.pa > 0 && ua > CONTRE_SEUIL && contrer(e, b, a, vivants[k], nx, ny, ua)) continue;
      a.x += nx * chev * mb / (ma + mb); a.y += ny * chev * mb / (ma + mb);
      b.x -= nx * chev * ma / (ma + mb); b.y -= ny * chev * ma / (ma + mb);
      const vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      let recuA = 0, recuB = 0;
      if (vr < 0) {
        const j = -2 * vr / (1 / ma + 1 / mb);
        recuA = j / ma; recuB = j / mb;
        a.vx += j / ma * nx; a.vy += j / ma * ny;
        b.vx -= j / mb * nx; b.vy -= j / mb * ny;
        if (-vr > 25) { a.k++; b.k++; e.chocs++; }
      }
      // Le premier choc met fin à l'élan d'une glisse : le dérapage commence.
      if (a.gl > 0) a.el = 0;
      if (b.gl > 0) b.el = 0;
      // Un contact désigne l'auteur d'une éjection. Pendant son propre dérapage, un sumo n'est « poussé » que par un vrai coup :
      // un frôlement ne transforme pas une faute personnelle en éjection.
      if (!enDerapage(e, a) || (recuA >= RECU_MIN && ub >= ua)) { a.ct = vivants[k]; a.tct = e.tc; a.ctE = false; }
      if (!enDerapage(e, b) || (recuB >= RECU_MIN && ua >= ub)) { b.ct = vivants[i]; b.tct = e.tc; b.ctE = false; }
    }
  }
  arene(e, h, ctx, vivants);
  // Souffles des esprits : une onde traverse le ring en partant du bord
  for (const o of e.ondes) {
    const m = SOUFFLE_VITESSE * h / 1000;
    o.x += o.dx * m; o.y += o.dy * m; o.d += m;
    for (const id of vivants) {
      if (o.hit.indexOf(id) >= 0 || id === o.p) continue;
      const s = e.s[id];
      if (Math.hypot(s.x - o.x, s.y - o.y) < SOUFFLE_RAYON + rayon(s)) {
        o.hit.push(id); if (s.pa > 0) continue;
        const ms = masse(s);
        s.vx += o.dx * SOUFFLE_FORCE * VITESSE / ms; s.vy += o.dy * SOUFFLE_FORCE * VITESSE / ms;
        s.ct = o.p; s.tct = e.tc; s.ctE = true; s.k++;
      }
    }
  }
  e.ondes = e.ondes.filter((o) => o.d < o.lim);
  // Sorties : la plus lointaine est considérée comme sortie la première
  const dist = (id) => Math.hypot(e.s[id].x, e.s[id].y);
  const sortants = vivants.filter((id) => e.s[id].vivant && dist(id) > e.R).sort((p, q) => dist(q) - dist(p));
  for (const id of sortants) eliminer(e, id, ctx);
  // Fin de manche : un seul survivant (ou aucun), ou temps écoulé
  const nb = ids.filter((id) => e.s[id].vivant).length, seuil = ids.length >= 2 ? 1 : 0;
  if (nb <= seuil && e.finDans < 0) { e.finDans = FIN_SURVIVANT; e.tFin = e.tc; }
  if (e.finDans > 0) { e.finDans -= h; if (e.finDans <= 0) { conclure(e, ctx); return; } }
  if (e.tc >= COMBAT) conclure(e, ctx);
}

// d vient de se jeter sur c, qui avait posé son contre : tout repart vers d. (nx, ny) va de c vers d.
function contrer(e, c, d, idc, nx, ny, u) {
  const v = Math.max(CONTRE_MIN, u * CONTRE_RENVOI), tx = -ny, ty = nx, vt = (d.vx * tx + d.vy * ty) * 0.4;
  d.vx = nx * v + tx * vt; d.vy = ny * v + ty * vt; d.gl = 0; d.el = 0; d.fort = 0; d.c = -1; d.veut = false; d.cd = Math.max(d.cd, CONTRE_SONNE); d.son = e.tc + CONTRE_SONNE;
  d.ct = idc; d.tct = e.tc; d.ctE = false; d.tgl = -1e9; d.k++;
  c.vx = c.vy = 0; c.pa = 0; c.pr = 0; c.kc++; c.k++; e.chocs++;
  return true;
}
// Les hexagones qui rougissent, tombent et remontent.
function dalles(e, h, ctx, vivants) {
  if (e.tc >= e.prochainD && e.finDans < 0) {
    e.prochainD = e.tc + DALLE_PAUSE;
    for (let i = dallesParVague(ctx.joueurs.length); i > 0; i--) {
      const libres = [];
      DALLES.forEach((p, n) => { if (Math.hypot(p[0], p[1]) < e.R - 6 && !e.dal.some((d) => Math.hypot(DALLES[d[0]][0] - p[0], DALLES[d[0]][1] - p[1]) < DALLE * 1.8)) libres.push(n); });
      if (libres.length) e.dal.push([libres[Math.floor(ctx.alea() * libres.length)], 0]);
    }
  }
  for (const d of e.dal) d[1] += h;
  e.dal = e.dal.filter((d) => d[1] < DALLE_ALERTE + DALLE_TROU);
  for (const d of e.dal) if (d[1] >= DALLE_ALERTE) for (const id of vivants) { const s = e.s[id], p = DALLES[d[0]]; if (s.vivant && dansDalle(s.x - p[0], s.y - p[1])) { s.trou = 1; eliminer(e, id, ctx); } }
}
function vent(e, h, ctx) {
  if (e.tc >= e.prochainV && !e.vent && e.finDans < 0) { e.vent = { a: ctx.alea() * DEUX_PI, t: 0 }; dire(e, ctx, 'Le vent se lève !'); }
  if (!e.vent) return;
  e.vent.t += h; if (e.vent.t >= VENT_ALERTE + VENT_DUREE) { e.vent = null; e.prochainV = e.tc + VENT_PAUSE; }
}
// Tambours, taureau et bonus.
function arene(e, h, ctx, vivants) {
  vent(e, h, ctx); dalles(e, h, ctx, vivants);
  if (e.tambours) {
    e.angT += TAMBOUR_TOUR * h / 1000;
    const orb = orbite(e.R), renvoi = e.glace ? TAMBOUR_RENVOI_GLACE : TAMBOUR_RENVOI;
    for (const id of vivants) {
      const s = e.s[id];
      for (let i = 0; i < 3; i++) {
        const a = e.angT + i * DEUX_PI / 3, tx = Math.cos(a) * orb, ty = Math.sin(a) * orb;
        let nx = s.x - tx, ny = s.y - ty; const d = Math.hypot(nx, ny), dr = rayon(s) + TAMBOUR_R;
        if (d >= dr || d < 0.001) continue;
        nx /= d; ny /= d; s.x = tx + nx * dr; s.y = ty + ny * dr;
        const vn = s.vx * nx + s.vy * ny, voulu = Math.max(renvoi / masse(s), -vn * 0.9);
        if (vn < voulu) { s.vx += (voulu - vn) * nx; s.vy += (voulu - vn) * ny; }
        s.tenv = e.tc; s.k++; e.ptT = e.ptT + 1; e.dT = i; if (s.gl > 0) s.el = 0;
      }
    }
  }
  if (!e.taureau && e.tc >= e.prochainT && e.finDans < 0) {
    // Un couloir au hasard, qui passe à moins d'un demi-rayon du centre.
    const a = ctx.alea() * DEUX_PI, ec = (ctx.alea() * 2 - 1) * 0.5 * e.R, L = e.R + 40;
    e.taureau = { dx: Math.cos(a), dy: Math.sin(a), px: -Math.sin(a) * ec, py: Math.cos(a) * ec, L: L, d: -L, t: TAUREAU_ALERTE, hit: [] };
    dire(e, ctx, LIEUX[e.lieu].bete);
  }
  const o = e.taureau;
  if (o) {
    if (o.t > 0) o.t -= h;
    else {
      o.d += TAUREAU_VITESSE * h / 1000;
      const bx = o.px + o.dx * o.d, by = o.py + o.dy * o.d;
      for (const id of vivants) {
        if (o.hit.indexOf(id) >= 0) continue;
        const s = e.s[id], rx = s.x - bx, ry = s.y - by;
        if (Math.hypot(rx, ry) >= TAUREAU_R + rayon(s)) continue;
        o.hit.push(id);
        if (s.pa > 0) { s.pa = 0; s.kc++; s.k++; continue; } // un contre bien posé tient même face à la bête
        // Il écarte sur le côté autant qu'il emporte devant lui.
        let cote = -rx * o.dy + ry * o.dx; cote = cote >= 0 ? 1 : -1;
        const m = masse(s), coup = e.glace ? TAUREAU_COUP_GLACE : TAUREAU_COUP, vx = (o.dx * 0.7 - o.dy * cote * 0.7) * coup / m, vy = (o.dy * 0.7 + o.dx * cote * 0.7) * coup / m;
        s.vx = vx; s.vy = vy; s.c = -1; s.veut = false; s.tenv = e.tc; s.k++; s.pt++; s.tb = e.tc;
      }
      if (o.d > o.L) { e.taureau = null; e.prochainT = e.tc + TAUREAU_PAUSE; }
    }
  }
  if (e.tc >= e.prochainB && e.finDans < 0) {
    e.prochainB = e.tc + bonusPause(ctx.joueurs.length);
    if (e.bonus.length < 3) {
      // Aussi loin que possible de tout le monde : personne n'est servi d'office.
      let mieux = null, dm = -1;
      for (let i = 0; i < 8; i++) {
        const a = ctx.alea() * DEUX_PI, r = Math.sqrt(ctx.alea()) * 0.7 * e.R, x = Math.cos(a) * r, y = Math.sin(a) * r;
        let d = 1e9; for (const id of vivants) d = Math.min(d, Math.hypot(e.s[id].x - x, e.s[id].y - y));
        if (e.dal.some((q) => dansDalle(DALLES[q[0]][0] - x, DALLES[q[0]][1] - y, 6))) d = -0.5;
        if (d > dm) { dm = d; mieux = { x: x, y: y }; }
      }
      e.bonus.push({ n: ++e.nB, k: ctx.entier(1, 3), x: mieux.x, y: mieux.y, t: 0 });
    }
  }
  for (const b of e.bonus) {
    b.t += h; if (b.t < BONUS_NAIT) continue;
    if (Math.hypot(b.x, b.y) > e.R - 4 || e.dal.some((q) => q[1] >= DALLE_ALERTE && dansDalle(DALLES[q[0]][0] - b.x, DALLES[q[0]][1] - b.y))) b.t = 1e9;
    for (const id of vivants) {
      const s = e.s[id];
      if (b.t > BONUS_VIE || Math.hypot(s.x - b.x, s.y - b.y) >= rayon(s) + 5) continue;
      donner(s, b.k); b.t = 1e9;
    }
  }
  e.bonus = e.bonus.filter((b) => b.t <= BONUS_VIE);
}
function donner(s, k) { s.b = k; s.bt = BONUS[k].t; s.nb = (s.nb || 0) + 1; }

// Le Wi-Fi peut livrer deux gestes dans le désordre : chaque geste porte son heure (q), un geste plus vieux que le dernier reçu est ignoré.
const heure = (a) => (typeof a.q === 'number' && Number.isFinite(a.q) ? a.q : 0);

const jeu = {
  cadence: 20,

  creer(ctx) {
    const e = { phase: 'depart', manche: 1, t: 0, tc: 0, R: 100, glace: false, s: {}, ondes: [], points: {}, res: [], annonce: '', annAtt: '', tAnn: -1e9, sorties: 0, finDans: -1, tFin: 0, chocs: 0, penal: {}, lieu: 0, lieux: ctx.melanger(LIEUX.map((l, i) => i)).slice(0, MANCHES), bilan: null };
    ctx.joueurs.forEach((j) => { e.points[j.id] = 0; });
    placer(e, ctx);
    return e;
  },

  action(e, id, a, ctx) {
    const s = e.s ? e.s[id] : null;
    if (!s || !a || typeof a !== 'object' || typeof a.t !== 'string') return;
    if (a.t === 'dir') {
      // Le manche est suivi à tout moment, même pendant les résultats : un pouce levé entre deux manches
      // remet bien la marche à zéro, au lieu de laisser le sumo partir tout seul à la manche suivante.
      if (typeof a.x !== 'number' || typeof a.y !== 'number' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return;
      const q = heure(a); if (q) { if (q < s.qd) return; s.qd = q; }
      let x = borne(a.x, -1, 1), y = borne(a.y, -1, 1);
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      s.dx = x; s.dy = y;
      const ln = Math.hypot(x, y);
      if (l > 0.15 && s.vivant && s.gl <= 0 && ln > 0) { s.ox = x / ln; s.oy = y / ln; }
      return;
    }
    if (e.phase !== 'depart' && e.phase !== 'combat') return;
    if (a.t === 'charge' || a.t === 'lacher' || a.t === 'contre') { const q = heure(a); if (q) { if (q < s.ql) return; s.ql = q; } }
    if (e.phase === 'depart') {
      // Pendant le compte à rebours, appuyer sur POUSSE arme la charge : elle démarre au « Poussez ! » si le doigt est resté posé.
      if (a.t === 'charge' && s.vivant) s.veut = true;
      else if (a.t === 'lacher') s.veut = false;
      return;
    }
    if (a.t === 'charge') {
      if (!s.vivant || s.c >= 0) return;
      if (s.cd > 0 || s.gl > 0 || s.pa > 0 || s.pr > 0) { s.veut = true; return; }
      demarrer(s);
      // Un robot ne décide que toutes les demi-secondes environ : il annonce la durée qu'il vise, avec ses propres erreurs.
      if (typeof a.d === 'number' && Number.isFinite(a.d) && ctx.joueurs.some((j) => j.id === id && j.robot)) s.vise = borne(a.d, 200, CHARGE_AUTO);
    } else if (a.t === 'lacher') {
      s.veut = false;
      // L'écran connaît la charge que le joueur voyait en lâchant : on la suit si elle est à moins d'un quart de seconde de la nôtre.
      if (s.vivant && s.c >= 0) { if (typeof a.c === 'number' && Number.isFinite(a.c) && Math.abs(a.c - s.c) <= 250) s.c = Math.max(0, a.c); lancer(e, s, ctx); }
    } else if (a.t === 'contre') {
      // Pas de contre en pleine charge ni en glissade : il se décide avant.
      if (!s.vivant || s.c >= 0 || s.gl > 0 || s.pc > 0 || e.tc < s.son) return;
      s.veut = false; s.pa = CONTRE_DUREE; s.pr = 0; s.pc = CONTRE_PAUSE; s.vx *= 0.3; s.vy *= 0.3;
    } else if (a.t === 'souffle') {
      if (e.phase !== 'combat' || s.vivant || s.scd > 0) return;
      const r = e.R + 9, cx = Math.cos(s.a), cy = Math.sin(s.a);
      e.ondes.push({ x: cx * r, y: cy * r, dx: -cx, dy: -cy, d: 0, lim: 2 * r + 30, p: id, hit: [] });
      s.scd = SOUFFLE_RECHARGE;
    }
  },

  tic(e, dt, ctx) {
    dt = borne(Number(dt) || 0, 0, 1000);
    if (e.phase === 'fin') return;
    // Une annonce secondaire en attente passe dès que la précédente a eu le temps d'être lue.
    if (e.annAtt && maintenant(ctx) - (typeof e.tAnn === 'number' ? e.tAnn : -1e9) >= TENUE_ANNONCE) { e.annonce = e.annAtt; e.annAtt = ''; e.tAnn = maintenant(ctx); }
    e.t += dt;
    if (e.phase === 'depart') {
      if (e.t >= PRET) { e.phase = 'combat'; e.t = 0; e.tc = 0; dire(e, ctx, 'Poussez !', true); }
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
        s[j.id] = { x: r1(p.x), y: r1(p.y), v: true, c: Math.round(p.c), g: p.gl > 0, ox: r2(p.ox), oy: r2(p.oy), vx: Math.round(p.vx), vy: Math.round(p.vy), k: p.k, f: p.fort > 0 ? 1 : 0, b: p.b, m: Math.hypot(p.dx, p.dy) > 0.2 ? 1 : 0, p: p.pa > 0 ? 1 : p.pr > 0 ? 2 : e.tc < p.son ? 3 : 0, kc: p.kc };
      } else {
        s[j.id] = { x: r1(Math.cos(p.a) * (R + 9)), y: r1(Math.sin(p.a) * (R + 9)), v: false, c: -1, g: false, ox: r2(-Math.cos(p.a)), oy: r2(-Math.sin(p.a)), vx: Math.round(p.fx || 0), vy: Math.round(p.fy || 0), k: p.k, f: 0, b: 0, m: 0, p: 0, kc: p.kc, tr: p.trou };
      }
    }
    // La barre de temps ne fait jamais de bond pendant un combat : quand il ne reste qu'un sumo, elle s'arrête
    // là où elle était, au lieu de plonger d'un coup à presque rien puis de se remplir pour les résultats.
    let reste = 0, total = 1;
    if (e.phase === 'depart') { reste = PRET - e.t; total = PRET; }
    else if (e.phase === 'combat') { reste = COMBAT - (e.finDans > 0 ? e.tFin : e.tc); total = COMBAT; }
    else if (e.phase === 'resultat') { reste = RESULTAT - e.t; total = RESULTAT; }
    const v = {
      phase: e.phase, manche: e.manche, manches: MANCHES, mult: MULTS[e.manche - 1] || 1,
      reste: Math.max(0, Math.round(reste)), total: total,
      h: Math.round(ctx.maintenant), R: r1(R), R0: e.R0, glace: e.glace, s: s,
      tb: e.tambours ? Math.round(e.angT * 1000) / 1000 : null, pT: e.ptT, dT: e.dT || 0,
      tr: e.taureau ? { px: r1(e.taureau.px), py: r1(e.taureau.py), dx: r2(e.taureau.dx), dy: r2(e.taureau.dy), d: r1(e.taureau.d), t: Math.max(0, Math.round(e.taureau.t)), L: r1(e.taureau.L) } : null,
      bo: e.bonus.map((b) => ({ n: b.n, k: b.k, x: r1(b.x), y: r1(b.y), t: Math.round(b.t) })), survivants: survivants,
      lieu: e.lieu, lieux: e.lieux, nom: LIEUX[e.lieu].nom, bilan: e.phase === 'resultat' || e.phase === 'fin' ? e.bilan : null,
      vt: e.vent ? { a: r2(e.vent.a), t: Math.round(e.vent.t) } : null, da: e.dal.map((d) => [DALLES[d[0]][0], DALLES[d[0]][1], Math.round(d[1])]),
      ondes: e.ondes.map((o) => ({ x: r1(o.x), y: r1(o.y) })),
      points: points, annonce: e.annonce, chocs: e.chocs, moi: null,
    };
    const p = id ? e.s[id] : null;
    // m : le serveur croit que mon manche est poussé. L'écran s'en sert pour corriger un manche resté bloqué.
    if (p) v.moi = { vivant: p.vivant, c: Math.round(p.c), cd: Math.round(p.cd), scd: Math.round(p.scd), gl: Math.round(p.gl), n: p.n, der: p.der, ej: p.ej, ejE: p.ejE, k: p.k, par: p.par, mot: p.mot || '', veut: !!p.veut, b: p.b, bt: Math.round(p.bt), nb: p.nb || 0, pt: p.pt, pc: Math.round(p.pc), p: p.pa > 0 ? 1 : p.pr > 0 ? 2 : e.tc < p.son ? 3 : 0, kc: p.kc, m: Math.hypot(p.dx, p.dy) > 0.15 ? 1 : 0 };
    return v;
  },

  // Un robot fort lâche au blanc, contourne les trous, profite du vent, vise ceux qui sont près du bord et voit venir les poussées.
  robot(v, id, ctx) {
    if (!v || v.phase !== 'combat' || !v.s || !v.s[id] || !v.moi) return null;
    const me = v.s[id], R = v.R || 100, m = v.moi, niv = typeof ctx.niveau === 'number' ? borne(ctx.niveau, 0, 1) : 0.5;
    const bruit = (ctx.alea() * 2 - 1) * Math.PI / 9 * (1.6 - 1.2 * niv);
    const trous = (v.da || []).filter((d) => d[2] >= DALLE_ALERTE || ctx.alea() < 0.45 + 0.55 * niv);
    const vide = (x, y, marge) => trous.some((d) => dansDalle(x - d[0], y - d[1], marge));
    const vers = (ang) => {
      if (trous.length) for (const t of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) if (![9, 18, 27].some((d) => vide(me.x + Math.cos(ang + t) * d, me.y + Math.sin(ang + t) * d, 5))) { ang += t; break; }
      return { t: 'dir', x: Math.round(Math.cos(ang) * 100) / 100, y: Math.round(Math.sin(ang) * 100) / 100 };
    };
    if (!me.v) {
      if (m.scd <= 0 && ctx.alea() < 0.3) return { t: 'souffle' };
      let cible = null, loin = -1;
      for (const k in v.s) { const o = v.s[k]; if (!o.v) continue; const d = Math.hypot(o.x, o.y); if (d > loin) { loin = d; cible = o; } }
      if (!cible) return null;
      const a = Math.atan2(-cible.y, -cible.x) + bruit; // se placer en face pour souffler à travers le ring
      return { t: 'dir', x: Math.round(Math.cos(a) * 100) / 100, y: Math.round(Math.sin(a) * 100) / 100 };
    }
    let cible = null, dmin = 1e9, note = 1e9, menace = false;
    for (const k in v.s) {
      if (k === id) continue;
      const o = v.s[k];
      if (!o.v) continue;
      const d = Math.hypot(o.x - me.x, o.y - me.y), n = d - niv * 0.12 * Math.hypot(o.x, o.y); // le plus proche, et pour un fort, plutôt au bord
      if (n < note) { note = n; dmin = d; cible = o; }
      if (o.c > 850 && o.c < 1300 && d < 38 && ((me.x - o.x) * o.ox + (me.y - o.y) * o.oy) / Math.max(1, d) > 0.88) menace = true;
    }
    if (menace && me.c < 0 && m.pc <= 0 && !me.g && ctx.alea() < 0.05 + 0.4 * niv) return { t: 'contre' };
    const dc = Math.hypot(me.x, me.y);
    // Une dalle rougit sous mes pieds : je file par le bord le plus proche.
    for (const d of trous) if (me.c < 0 && dansDalle(me.x - d[0], me.y - d[1], 5)) { const a = Math.hypot(me.x - d[0], me.y - d[1]) > 3 ? Math.atan2(me.y - d[1], me.x - d[0]) : Math.atan2(-me.y, -me.x); return { t: 'dir', x: Math.round(Math.cos(a) * 100) / 100, y: Math.round(Math.sin(a) * 100) / 100 }; }
    // Le couloir de la bête : un robot s'écarte le plus souvent, du côté du centre s'il est près du bord.
    if (v.tr && me.c < 0 && ctx.alea() < 0.5 + 0.45 * niv) {
      const rx = me.x - v.tr.px, ry = me.y - v.tr.py, e1 = -rx * v.tr.dy + ry * v.tr.dx;
      if (Math.abs(e1) < 24) { const c = dc > 0.6 * R ? (me.x * v.tr.dy - me.y * v.tr.dx >= 0 ? 1 : -1) : (e1 >= 0 ? 1 : -1); return vers(Math.atan2(v.tr.dx * c, -v.tr.dy * c)); }
    }
    if (me.c < 0 && dc > (0.8 - 0.1 * niv) * R) return vers(Math.atan2(-me.y, -me.x) + bruit);
    if (me.c < 0 && !me.b && v.bo) {
      let g = null, dg = Math.min(45, dmin * 1.3);
      for (const b of v.bo) { const d = Math.hypot(b.x - me.x, b.y - me.y); if (d < dg) { dg = d; g = b; } }
      if (g && ctx.alea() < 0.7) return vers(Math.atan2(g.y - me.y, g.x - me.x) + bruit / 2);
    }
    if (!cible) return dc > 10 ? vers(Math.atan2(-me.y, -me.x) + bruit) : { t: 'dir', x: 0, y: 0 };
    const ang = Math.atan2(cible.y - me.y, cible.x - me.x);
    const aligne = me.ox * Math.cos(ang) + me.oy * Math.sin(ang);
    // Un robot évite en général de charger quand sa poussée le jetterait lui-même dehors ou dans un trou (il oublie parfois).
    const souffle = v.vt ? 1 + 0.5 * (me.ox * Math.cos(v.vt.a) + me.oy * Math.sin(v.vt.a)) : 1, portee = (v.glace ? 70 : 40) * souffle;
    const sur = Math.hypot(me.x + me.ox * portee, me.y + me.oy * portee) < 0.95 * R && ![14, 24, 34].some((d) => vide(me.x + me.ox * d, me.y + me.oy * d, 0)) || ctx.alea() < 0.3 - 0.25 * niv;
    if (me.c < 0 && !me.g && m.cd <= 0 && dmin < 30 && aligne > 0.85 && sur && ctx.alea() < 0.7) {
      const h = ctx.alea(), juste = 0.25 + 0.65 * niv; // la part de poussées lâchées au blanc ; sinon trop courte, trois fois sur quatre
      return { t: 'charge', d: Math.round(h < juste ? 1020 + ctx.alea() * 230 : h < 1 - (1 - juste) / 4 ? 500 + ctx.alea() * 450 : 1350 + ctx.alea() * 400) };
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