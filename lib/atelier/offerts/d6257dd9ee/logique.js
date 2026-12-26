// Sprint Hurlant : on court en CRIANT dans le micro. Plus la voix est forte, plus on avance, tant qu'il reste du souffle.
// La piste est un immeuble de trois étages vu en coupe. On crie le long d'un étage, puis on grimpe une longue échelle (30 à 35 m)
// en tapotant GAUCHE / DROITE ou en secouant : 3 à 4 s de défoulement où la voix se repose et le souffle remonte (0,3/s × 3,3 s ≈ 1).
// On saute pour frapper le bouton du plafond qui coupe la barrière électrique : pour soi, et quelques instants pour ceux qui suivent.
// Juste après l'avoir franchie, un second saut la REBRANCHE en surtension pendant 2 s : qui arrive dessus est électrocuté, même s'il a coupé.
// On se tait quand l'Œil s'ouvre. La pile turbo attrapée au plafond se garde en réserve : on la déclenche quand on veut, sur un bouton à part.
// f : longueurs des étages, e : longueur de chaque échelle, h : barrières, o : Œil, b : piles turbo au plafond, c : début de la côte.
// Pont fragile (24 m) : jusqu'à 0,55 de voix (8,6 m/s) il tient. Au-dessus de 0,6 il craque ; 0,5 s cumulée et la planche cède :
// 8 m de recul et 1 s par terre, ≈ −16 m, autant qu'une électrocution. Après deux chutes il tient : −32 m suffisent, personne n'y reste coincé. Le ton est libre sur le pont : une voix basse se mesure mal.
// Hurler tout du long ne passe jamais (7 m gagnés, 8 perdus) ; le passer à voix basse prend 2,8 s au lieu de 1,7 s, pareil pour tous.
// Secousse : la même pour tous, au même instant, annoncée 2 s avant. En l'air (saut de 0,4 s avant à 0,15 s après), elle te pousse
// de 4 m, juste ce que le saut a coûté : gain nul. Au sol : 0,9 s par terre, ≈ −9 m. Accroché à l'échelle ou dans la côte : rien.
// Mégaphone : il se garde comme la pile, une seule place pour les deux. Déclenché, il écoute 1 s : plus on hurle, plus il porte
// (10 à 30 m devant). Qui est touché s'arrête 1 s ≈ −8 m, puis ne craint plus rien 4 s. Il ne sert à rien au premier.
// Il vaut le turbo réussi (+12 m) dès deux coureurs touchés, moins pour un seul : c'est l'objet de ceux qui remontent.
// Total : 3 étages + 2 échelles = L. Rien sur les échelles ; sur un étage, les fenêtres du bouton (h − 12 à h − 3), de la surtension
// (h + 1 à h + 8) et des piles (b − 8 à b + 1) ne se chevauchent jamais : chaque saut n'a qu'un sens.
// Douze lieux en trois familles de quatre : courts (300 m), moyens (360 m) et longs (400 m, avec la pente finale).
// Toute la table court au même endroit : un lieu plus dur l'est pour chacun, il ne change donc pas le classement attendu.
// q : pont fragile, à voix basse ; bt : 1 pile turbo, 2 mégaphone ; s : secousses, écart en ms.
// La table choisit 3, 5 ou 8 courses à la suite (PLANS : la famille de chaque course). Aucun lieu ne revient dans une partie. La dernière
// est toujours un lieu long et compte 1,5 fois : 43 %, 27 % puis 18 % du total, une dernière chance sans effacer les précédentes.
// Entre deux courses, la pause « prêts ? » : le temps de boire, de respirer et de lire le lieu suivant. Elle finit dès que tous les humains
// ont touché « Je suis prêt », ou après PRET (un absent ne bloque personne). Ni point ni avance : le départ reste le même pour tous.
// Pente finale (60 m, lieux longs) : secouer seul avance à 7 m/s au plus, crier seul aussi (dans le bon ton, et le souffle s'use). Les deux
// s'ajoutent, avec un boost de la moitié du plus faible des deux : 17,5 m/s au plus. Rien à tirer au sort et ouvert à tous : qui fait
// les deux met environ deux fois et demie moins de temps, qui n'en fait qu'un arrive quand même.
// Chrono (d) : une table de voix moyennes court à 4 ou 5 m/s, pauses et chocs compris. 300 m en 75 s, 360 m en 105 s, 400 m en 110 s
// la laissent finir ; une table rapide ne le voit pas, car l'arrivée du premier lance les 20 dernières secondes.
const PISTES = [
  { nom: 'Le Grand Hôtel', f: [80, 80, 80], e: 30, L: 300, h: [30, 62, 132, 245, 278], o: null, b: [152], bt: [1], q: [160, 184], c: 0, s: 0, d: 75000 },
  { nom: 'Le Temple perdu', f: [80, 80, 80], e: 30, L: 300, h: [28, 128, 160, 240, 285], o: null, b: [268], bt: [1], q: [46, 70], c: 0, s: 0, d: 75000 },
  { nom: 'La Centrale', f: [100, 100, 100], e: 30, L: 360, h: [30, 65, 90, 145, 220, 285, 325], o: [155, 205], b: [50, 303], bt: [1, 2], q: null, c: 0, s: 0, d: 105000 },
  { nom: 'L’Abysse', f: [100, 100, 100], e: 30, L: 360, h: [32, 70, 90, 150, 185, 278, 340], o: [288, 326], b: [50, 168], bt: [2, 1], q: null, c: 0, s: 0, d: 105000 },
  { nom: 'Le Sommet', f: [110, 110, 110], e: 35, L: 400, h: [30, 60, 100, 160, 245, 305, 338], o: [175, 225], b: [80, 322], bt: [1, 2], q: null, c: 340, s: 11000, d: 110000 },
  { nom: 'Le Volcan', f: [110, 110, 110], e: 35, L: 400, h: [32, 74, 96, 160, 200, 235, 305, 335], o: null, b: [52, 183], bt: [1, 2], q: null, c: 342, s: 8500, d: 110000 },
  { nom: 'La Confiserie', f: [80, 80, 80], e: 30, L: 300, h: [32, 64, 130, 164, 278], o: null, b: [50], bt: [1], q: [236, 260], c: 0, s: 0, d: 75000 },
  { nom: 'Le Château hanté', f: [100, 100, 100], e: 30, L: 360, h: [30, 86, 150, 190, 222, 282, 342], o: [294, 326], b: [170, 269], bt: [2, 1], q: [44, 68], c: 0, s: 0, d: 110000 },
  { nom: 'La Fête foraine', f: [80, 80, 80], e: 30, L: 300, h: [30, 66, 128, 246, 282], o: null, b: [48, 264], bt: [2, 1], q: [146, 170], c: 0, s: 0, d: 80000 },
  { nom: 'La Station spatiale', f: [100, 100, 100], e: 30, L: 360, h: [34, 66, 90, 146, 216, 284, 322], o: [160, 200], b: [52, 304], bt: [1, 2], q: null, c: 0, s: 11000, d: 110000 },
  { nom: 'La Vallée des dinos', f: [110, 110, 110], e: 35, L: 400, h: [30, 62, 98, 160, 196, 238, 306, 336], o: null, b: [80, 218], bt: [2, 1], q: null, c: 344, s: 7500, d: 110000 },
  { nom: 'La Cité néon', f: [110, 110, 110], e: 35, L: 400, h: [32, 70, 100, 162, 242, 308, 337], o: null, b: [52, 180], bt: [1, 2], q: [198, 222], c: 344, s: 0, d: 110000 },
];
// La famille des lieux (0 courts, 1 moyens, 2 longs) et le programme de chaque longueur de partie.
const FAMILLES = [[0, 1, 6, 8], [2, 3, 7, 9], [4, 5, 10, 11]], PLANS = { 3: [0, 1, 2], 5: [0, 1, 2, 1, 2], 8: [0, 1, 2, 0, 1, 2, 1, 2] }, PRET = 15000;
// Tirage sans remise dans chaque famille : tous les lieux d'une famille ont la même chance.
function programme(ctx, n) { const F = FAMILLES.map((l) => ctx.melanger(l)); return PLANS[n].map((k) => F[k].pop()); }
const derniere = (e) => e.m === e.n - 1;
// Ceux que la pause attend encore : les humains pas prêts (ou les robots, s'ils jouent entre eux).
const attendus = (e, js) => { const hum = js.filter((j) => !j.robot); return (hum.length ? hum : js).filter((j) => !e.prets[j.id]).map((j) => j.id); };
const consigne = (p) => p.c && p.s ? 'Quand ça tremble, sautez tous ensemble !' : p.q && p.o ? 'Voix basse sur le pont, et silence sous l’Œil !' : p.o && p.s ? 'Silence sous l’Œil, et sautez quand ça tremble !' : p.o ? 'Attrapez le mégaphone, et silence sous l’Œil !' : p.q ? 'Voix basse sur le pont !' : 'Criez pour courir !';
const annonce = (e) => (derniere(e) ? 'Dernière course, elle compte 1,5 fois : ' : 'Course ' + (e.m + 1) + ' sur ' + e.n + ' : ') + piste(e).nom + '. ';
const piste = (e) => PISTES[e.l[e.m]];
// Le ton demandé change pour toute la table en même temps : grave (-1), aigu (1), ou « AAAAH » libre (0) : tout cri compte.
// Il est mesuré par rapport au milieu de la voix de chacun, trouvé pendant l'échauffement : aucune voix n'est avantagée.
// Bon ton : pleine vitesse. Mauvais ton : 40 %. Note illisible : 70 %. Une seconde de tolérance après chaque changement.
// Se tromper sur un tiers de la course coûte ≈ 20 % du temps, autant que deux électrocutions : écouter paie, sans condamner.
const ECHAUF = 8000, TOLER = 1000, PREVIENS = 1300;
const SEG = [[1, 2000], [2, 1000], [3, 2000], [1, 3000], [2, 1000], [3, 1500]], CYC = 10500, DEP = 3000, ARR = 1500, VOIR = 6000;
// Courant coupé pour tous : 2,5 s après un CLAC, et encore 1,2 s après le passage de celui qui a frappé.
// Qui frappe paie le saut (0,4 s ≈ 4 m) ; qui le suit de près l'économise : ≈ +4 m par barrière au plus pour le suiveur.
const PONT = 500, SEC = 2000, HAUT = 1000;
const COUPE = 2500, APRES = 1200;
// Un portail est ouvert ou fermé pour toute la table à la fois : ce que l'écran dessine (hc, hs) est ce qui décide de la décharge.
// - Qui a coupé le courant, ou arrive à moins de 12 m d'un portail ouvert, le TIENT ouvert jusqu'à ce que son corps en soit sorti (h + 5 m).
// - Rallumer un portail tenu ouvert l'arme seulement (hp) : la surtension part dès que plus personne ne le tient. Pendant ce temps il reste
//   dessiné ouvert, et seuls ceux qui sont déjà à moins de 6,5 m peuvent encore le tenir : les autres ont le temps de le voir rougir.
// - La décharge part où le corps touche le rideau dessiné, à h − 2,5 m. L'électrocuté fait sauter le portail en se relevant, pour tous.
const TOUCHE = 2.5, SORTI = 5, TENIR = 12, TENIR_ARME = 6.5;
function portails(e, js, dd) {
  const p = piste(e), H = p.h.map(() => false);
  for (const j of js) { const v = e.v[j.id]; if (hors(v)) continue; const i = v.hi;
    if (v.cut && (v.cut !== 2 || v.st <= 0)) { H[i] = true; if (v.cut === 2) e.hs[i] = 0; }
    if (i > 0 && v.x < p.h[i - 1] + SORTI) H[i - 1] = true; }
  for (let i = 0; i < p.h.length; i++) {
    e.hc[i] = Math.max(0, e.hc[i] - dd); e.hs[i] = Math.max(0, e.hs[i] - dd);
    if (e.aide) { e.hs[i] = e.hp[i] = 0; e.hc[i] = COUPE; }
    else if (H[i]) e.hc[i] = Math.max(e.hc[i], 300);
    else if (e.hp[i]) { e.hp[i] = 0; e.hc[i] = 0; e.hq[i] = ''; e.hs[i] = SURT; }
  }
}
// Surtension (l'attaque) : un saut de 0,4 s ≈ −4 m pour celui qui rallume. Pendant 2 s, le bouton est bloqué et la barrière ne s'ouvre plus.
// Elle ne prend que ceux qui étaient encore loin : ils la voient rouge et ralentissent (≈ 1 s en moyenne, −5 à −8 m),
// ou foncent et sont électrocutés (1,5 s ≈ −12 à −15 m). Rentable si un poursuivant arrive 1 à 2 s derrière, −4 m pour rien sinon.
const SURT = 2000;
// Sans limite de temps, au choix de la table avant la partie : la manche attend tout le monde, mais personne ne peut la bloquer.
// BLOQUE sans avancer de 3 m : la course de ce joueur s'arrête où il est (absent, téléphone éteint). Une fois le premier arrivé, chacun
// peut s'arrêter lui-même ; 20 s plus tard (POUCE), barrières ouvertes et vitesse × 1,5 pour tous ceux qui courent encore : même aide pour
// tous, donc même classement attendu. PLAFOND : 4 min par manche, un garde-fou que l'on ne doit jamais voir.
const CHOIX = 18000, DERNIER = 20000, BLOQUE = 30000, PERDU = 60000, POUCE = 20000, PLAFOND = 240000;
// L'heure où la course de ce joueur s'arrête s'il n'avance plus : patient tant que personne n'est arrivé, 30 s ensuite.
function limite(e, v) { const d = Math.max(v.mt0, e.t0); return Math.min(d + PERDU, e.fin1 ? Math.max(d, e.fin1) + BLOQUE : 1e15); }
const hors = (v) => v.arr || v.ab;
const echelle = (p, x) => { let a = 0; for (let k = 0; k < p.f.length - 1; k++) { a += p.f[k]; if (x >= a && x < a + p.e) return true; a += p.e; } return false; };
const zone = (p, x) => p.c && x >= p.c ? 'c' : echelle(p, x) ? 'e' : p.o && x >= p.o[0] && x < p.o[1] ? 'o' : p.q && x >= p.q[0] && x < p.q[1] ? 'f' : 'p';
// Voix f (0 à 1) → vitesse. Sous 0,25 (murmure, voisin qu'on entend) : rien. Voix posée 0,4 ≈ 6,3 m/s ; cri 0,8 ≈ 12,5 m/s ; 0,9 et plus : 14 m/s.
const vit = (f) => f < 0.25 ? 0 : Math.min(14, 4 + (f - 0.25) * 10 / 0.65);
// Souffle (0 à 1) : crier le vide de 0,06 + 0,14 × f par seconde (un cri à fond tient 5 s), le silence et les échelles le rendent à 0,3/s.
// Vitesse moyenne en alternant cri et repos : à fond 14 × 0,3 / 0,5 = 8,4 m/s ; voix posée 0,5 : 7,8 × 0,3 / 0,43 = 5,5 m/s.
// Plus fort reste plus rapide, mais personne ne crie une minute. À zéro : essoufflé 1,2 s (sans faute). Le secours au doigt suit la même règle.
const fmt = (n) => n.toFixed(1).replace('.', ',');
// Tirage fixe par (partie, joueur, danger) : un robot décide une fois par danger, quel que soit le nombre d'appels (brassage fmix32).
const hache = (s) => {
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
function oeil(v, t) {
  if (v.o0 < 0) return [0, 0, 0, 0];
  const k = t - v.o0; let r = k % CYC;
  for (let i = 0; i < 6; i++) { if (r < SEG[i][1]) return [SEG[i][0], SEG[i][1] - r, Math.floor(k / CYC) * 6 + i, r]; r -= SEG[i][1]; }
  return [1, 0, 0, 0];
}
function vider(v, r, c, taux, dt) { v[c] = Math.min(2, v[c] + taux * dt / 1000); const k = Math.min(Math.floor(v[r]), Math.floor(v[c])); v[r] -= k; v[c] -= k; return k; }
// Le ton suivant, tiré au hasard et toujours différent du précédent : après un grave ou un aigu, le « AAAAH » libre sort 42 fois sur 100 ;
// après un AAAAH, grave ou aigu à pile ou face. Sur la durée : 0,42 / 1,42 = 30 % de AAAAH, 35 % de grave, 35 % d'aigu. Le même pour toute la table.
function tirer(ctx, g) { const u = ctx.alea(); return g === 0 ? (u < 0.5 ? -1 : 1) : g === 9 ? (u < 0.3 ? 0 : u < 0.65 ? -1 : 1) : u < 0.42 ? 0 : -g; }
// Le ton demandé à l'instant t de la course : [ton, ms avant le changement, ton suivant, ms depuis le changement, numéro].
function ton(e, t) {
  let a = 0; for (let i = 0; i < e.tons.length; i++) { const s = e.tons[i]; if (t < a + s[1]) return [s[0], a + s[1] - t, e.tons[i + 1] ? e.tons[i + 1][0] : 0, t - a, i]; a += s[1]; }
  return [0, 0, 0, 0, 99];
}
// Deux vrais choix, notés pour LAIP, sans effet sur le jeu : lâcher le turbo dès qu'on l'a ou le garder (limite : 3 s),
// et rallumer la barrière qu'on vient de passer ou laisser passer les autres.
// « laisse passer » : seulement si on a pu la rallumer pendant 0,3 s au moins (ni étourdi, ni en saut, barrière pas déjà en surtension).
const GARDE = 3000, OCCASION = 300;
function guetter(e, id, dt, ctx) {
  const v = e.v[id], i = v.hi - 1, h = piste(e).h[i]; if (h === undefined) return;
  if (v.gi !== i) { v.gi = i; v.go = 0; v.gf = false; }
  if (v.gf) return;
  if (v.su === i) { v.gf = true; return; } // rallumée : déjà noté dans action
  if (v.x > h + 8) { v.gf = true; if (v.go >= OCCASION && typeof ctx.noterChoix === 'function') ctx.noterChoix(id, 'surtension', ['pose', 'laisse passer'], 'laisse passer'); return; }
  if (v.x > h && v.st <= 0 && v.ld <= 0 && !(e.hs[i] > 0) && !e.hp[i]) v.go += dt;
}
const jeu = {
  cadence: 20,
  creer(ctx) {
    const e = { m: 0, phase: 'depart', finA: 0, t0: 0, fin1: 0, v: {}, points: {}, bilan: null, ann: '', oa: false, ca: false, gr: ctx.entier(1, 999999), n: 3, l: programme(ctx, 3), se: [], si: 0, hc: [], hq: [], hs: [], hz: [] };
    ctx.joueurs.forEach((j) => { e.points[j.id] = 0; });
    jeu.manche(e, ctx, 0);
    // Échauffement : chacun crie une fois grave, une fois aigu. Le téléphone garde le milieu des deux pour toute la partie.
    e.phase = 'choix'; e.finA = ctx.maintenant + CHOIX; e.libre = false; e.votes = {}; e.vn = {}; e.ann = 'Combien de courses, et avec ou sans chrono ? Votez !'; return e;
  },
  manche(e, ctx, m) {
    e.m = m; e.phase = 'depart'; e.finA = ctx.maintenant + DEP; e.fin1 = 0; e.oa = false; e.ca = false; e.aide = false; e.bilan = null; e.v = {};
    e.hc = PISTES[e.l[m]].h.map(() => 0); e.hq = PISTES[e.l[m]].h.map(() => ''); e.hs = PISTES[e.l[m]].h.map(() => 0); e.hz = PISTES[e.l[m]].h.map(() => ''); e.hp = PISTES[e.l[m]].h.map(() => 0);
    e.tons = m === 0 ? [[0, 7000]] : []; for (let i = 0, g = m === 0 ? 0 : tirer(ctx, 9); i < 60; i++) { if (m === 0 || i) g = tirer(ctx, g); e.tons.push([g, ctx.entier(m === 0 ? 5500 : 4500, m === 0 ? 8500 : 7500)]); }
    // Secousses : la première après 9 s, puis à l'écart du lieu, à 1,5 s près. La même pour toute la table.
    const sq = PISTES[e.l[m]].s; e.se = []; e.si = 0; if (sq) for (let u = 9000; u < PLAFOND; u += sq + ctx.entier(-1500, 1500)) e.se.push(u);
    ctx.joueurs.forEach((j) => { e.v[j.id] = { js: -1e9, plan: 0, bx: 0, cr: 0, cf: 0, sc: 0, sg: 0, me: 0, mf: 0, nm: 0, mt: 0, so2: 0, par: '', imm: 0, por: 0, ct: 0, g: 2, qui: '', faux: 0, x: 0, f: 0, so: 1, st: 0, sk: 0, ld: 0, hi: 0, cut: 0, pi: 0, tu: 0, chf: 0, ra: 0, ca: 0, rs: 0, cs: 0, o0: -1, rc: 0, arr: 0, el: 0, bo: 0, re: 0, nt: 0, nc: 0, es: 0, hr: 0, res: 0, np: 0, su: -1, ns: 0, ki: 0, act: false, tp: 0, gi: -1, go: 0, gf: false, ab: 0, mx: 0, mt0: 0, sto: -1e9, ps: 0, du: 0, nb: 0, tb: -1e9 }; });
    e.ann = annonce(e) + (m === 0 ? 'Criez pour courir, sautez sur les boutons du plafond !' : consigne(piste(e)));
  },
  action(e, id, a, ctx) {
    const v = e.v[id]; if (!v || !a || typeof a !== 'object') return;
    if (a.t === 'choix') { if (e.phase === 'choix') { if (a.l === 0 || a.l === 1) e.votes[id] = a.l; if (a.n === 3 || a.n === 5 || a.n === 8) e.vn[id] = a.n; } return; }
    if (a.t === 'pret') { if (e.phase === 'pret') e.prets[id] = 1; return; }
    // Deux appuis en 3 s pour s'arrêter : un doigt qui glisse ne coûte pas la course.
    if (a.t === 'stop') { if (e.phase !== 'course' || !e.libre || !e.fin1 || hors(v)) return; const u = ctx.maintenant - v.sto; if (u < 3000) { if (u >= 250) v.ab = 1; } else v.sto = ctx.maintenant; return; }
    if (a.t === 'hourra') { if (hors(v) && v.hr < 99) v.hr++; return; }
    if ((e.phase !== 'course' && e.phase !== 'depart' && e.phase !== 'voix') || hors(v)) return;
    // La voix est gardée jusqu'au message suivant (le micro ou la jauge au doigt n'écrivent que quand elle change). On peut chauffer sa voix au départ.
    const f = Number(a.f);
    if ((a.t === 'voix' || a.t === 'frappe' || a.t === 'alt' || a.t === 'sec') && Number.isFinite(f)) { v.f = Math.max(0, Math.min(1, f)); if (v.f >= 0.25 && e.phase === 'course') v.act = true; if (a.g === -1 || a.g === 0 || a.g === 1) v.g = a.g; }
    if (e.phase !== 'course') return;
    const n = Number.isFinite(a.n) ? Math.max(0, Math.min(20, Math.floor(a.n))) : 1;
    // Turbo en réserve, déclenché quand on veut : 4 s où la voix vaut 1,6 fois plus (voir avancer).
    // Le lâcher avant une échelle ou sous l'Œil le gaspille : tout l'intérêt est de choisir sa ligne droite.
    if (a.t === 'turbo') { if (v.res && v.st <= 0 && v.tu <= 0 && v.me <= 0) {
      if (typeof ctx.noterChoix === 'function') ctx.noterChoix(id, v.res === 2 ? 'mégaphone' : 'turbo', ['tout de suite', 'garde'], ctx.maintenant - v.tp < GARDE ? 'tout de suite' : 'garde');
      if (v.res === 2) { v.me = HAUT; v.mf = v.f; v.nm++; } else { v.tu = 4000; v.chf = 0; v.nt++; } v.res = 0; v.act = true; } return; }
    // Échelles et pente finale : réserves bornées vidées à débit fixe (10 alternances/s, 8 secousses/s), voir avancer.
    if (a.t === 'alt') { v.ra = Math.min(12, v.ra + n); if (n) v.act = true; }
    else if (a.t === 'sec') { v.rs = Math.min(10, v.rs + n); if (n) v.act = true; }
    // d : saut préparé, en ms (les robots visent ainsi la secousse).
    else if (a.t === 'frappe') { const d = Number(a.d); if (d > 0 && d < 2500) { if (!v.plan) v.plan = ctx.maintenant + d; } else jeu.sauter(e, id, v, ctx.maintenant, ctx); }
  },
  sauter(e, id, v, t, ctx) {
    if (v.st > 0 || v.ld > 0 || hors(v)) return;
    // Un saut coûte 0,4 s sans avancer (≈ 3 à 5 m) : sauter pour rien fait perdre un peu.
    v.ld = 400; v.act = true; const p = piste(e), i = v.hi, h = p.h[i], b = p.b[v.pi], ia = v.hi - 1, ha = p.h[ia];
    // Le bouton pend au plafond entre 12 m et 3 m avant la barrière : le frapper coupe le courant, pour soi et pour ceux qui suivent.
    if (h !== undefined && !v.cut && !(e.hs[i] > 0) && v.x >= h - 12 && v.x <= h - TOUCHE) { v.cut = 1; v.nc++; e.hc[i] = Math.max(e.hc[i], COUPE); e.hq[i] = id; }
    // Pile turbo accrochée au plafond, de 8 m avant à 1 m après elle : elle part en réserve (une seule à la fois).
    else if (b !== undefined && !v.res && v.tu <= 0 && v.x >= b - 8 && v.x <= b + 1) { v.res = p.bt[v.pi]; v.pi++; v.np++; v.tp = ctx.maintenant; }
    // Surtension : de 1 à 8 m après une barrière franchie, une fois par barrière et par joueur. Elle annule la coupure partagée.
    else if (ha !== undefined && v.su !== ia && v.x > ha && v.x <= ha + 8 && !(e.hs[ia] > 0) && !e.hp[ia] && !e.aide) { e.hp[ia] = 1; e.hz[ia] = id; v.su = ia; v.ns++; if (typeof ctx.noterChoix === 'function') ctx.noterChoix(id, 'surtension', ['pose', 'laisse passer'], 'pose'); }
    v.js = t;
  },
  avancer(e, v, dt, t, id, ctx) {
    const p = piste(e); if (!v || hors(v)) return;
    if (v.x >= v.mx + 3) { v.mx = v.x; v.mt0 = t; }
    if (e.libre && t >= limite(e, v)) { v.ab = 1; return; }
    v.tu = Math.max(0, v.tu - dt); v.imm = Math.max(0, v.imm - dt);
    if (v.plan && t >= v.plan) { v.plan = 0; jeu.sauter(e, id, v, t, ctx); }
    if (v.me > 0) { v.mf = Math.max(v.mf, v.f); v.me -= dt; if (v.me <= 0) { v.me = 0; v.por = Math.round(10 + 20 * v.mf); v.ct++; } }
    const z = zone(p, v.x); if (z === 'o' && v.o0 < 0) v.o0 = t;
    if (v.st > 0) { v.st -= dt; v.ra = v.rs = 0; v.so = Math.min(1, v.so + 0.3 * dt / 1000); return; }
    const crie = v.f >= 0.25 && (z === 'p' || z === 'o' || z === 'f' || z === 'c');
    v.so = crie ? Math.max(0, v.so - (0.06 + 0.14 * v.f) * dt / 1000) : Math.min(1, v.so + 0.3 * dt / 1000);
    if (crie && v.so <= 0) { v.st = 1200; v.sk = 2; v.es++; return; }
    if (v.ld > 0) { v.ld -= dt; return; }
    let d = 0; v.du = 0;
    const to = ton(e, t - e.t0), juste = z === 'f' || v.me > 0 || !to[0] || to[3] < TOLER || v.g === 2 || v.g === to[0] ? 1 : v.g === 0 ? 0.7 : 0.4; // g = 2 : téléphone qui ne mesure pas la hauteur
    if (z === 'e') {
      d = (vider(v, 'ra', 'ca', 10, dt) * 1.2 + vider(v, 'rs', 'cs', 8, dt) * 1.5) * (e.aide ? 1.5 : 1); // 12 m/s au plus
    } else if (z === 'c') {
      // ps : vitesse des secousses, lissée sur 0,4 s, car elles arrivent une par une.
      const sec = vider(v, 'ra', 'ca', 10, dt) * 0.7 + vider(v, 'rs', 'cs', 8, dt) * 0.875, voix = vit(v.f) * juste * 0.5;
      if (juste < 0.5 && v.f >= 0.25) v.faux += dt;
      v.ps += (sec * 1000 / dt - v.ps) * Math.min(1, dt / 400);
      v.du = (v.ps >= 1 ? 1 : 0) + (voix > 0 ? 2 : 0);
      if (v.du === 3) { if (t - v.tb > 1500) v.nb++; v.tb = t; }
      d = (sec + (voix + 0.5 * Math.min(v.ps, voix)) * dt / 1000) * (e.aide ? 1.5 : 1);
    } else {
      v.ra = v.rs = 0; const o = oeil(v, t);
      if (z === 'o' && o[0] === 3 && o[3] >= 250) {
        // Œil ouvert : silence. Toute voix au-dessus de 0,35 (un voisin qui crie reste en dessous) fait reculer de 6 m/s.
        if (v.f >= 0.35) { if (!v.rc) v.re++; v.rc = 1; v.x = Math.max(p.o[0], v.x - 6 * dt / 1000); } else v.rc = 0;
        return;
      }
      v.rc = 0;
      // Turbo : la voix vaut 1,6 fois plus pendant 4 s, mais au-dessus de 0,8 la pile chauffe ; 0,6 s cumulée et elle grille.
      // Réussi (voix tenue à 0,8) : 19,9 m/s au lieu de 14, ≈ +15 m sur la durée du cri, moins le saut ≈ +12 m.
      // Grillé : 2 s étourdi ≈ −18 m. Espérance nulle à 60 % de réussite : c'est un pari pour remonter.
      if (v.tu > 0) { if (v.f > 0.8) { v.chf += dt; if (v.chf >= 600) { v.bo++; v.st = 2000; v.sk = 1; v.tu = 0; v.chf = 0; return; } } else v.chf = Math.max(0, v.chf - dt / 2); }
      if (z === 'f') {
        if (v.f > 0.6 && v.cf < 2) { v.cr += dt; if (v.cr >= PONT) { v.cf++; v.cr = 0; v.st = 1000; v.sk = 3; v.tu = 0; v.x = Math.max(p.q[0], v.x - 8); return; } } else v.cr = Math.max(0, v.cr - dt / 2);
      } else v.cr = 0;
      if (juste < 0.5 && v.f >= 0.25) v.faux += dt;
      d = vit(v.f) * juste * (v.tu > 0 ? 1.6 : 1) * (e.aide ? 1.5 : 1) * dt / 1000;
      if (v.bx > 0) { const k = Math.min(v.bx, 12 * dt / 1000); v.bx -= k; d += k; } // l'élan d'une secousse bien sautée
    }
    // Portail ouvert et tout proche : je le tiens ouvert à mon tour.
    if (!v.cut && v.hi < p.h.length && e.hc[v.hi] > 0 && v.x >= p.h[v.hi] - (e.hp[v.hi] ? TENIR_ARME : TENIR)) v.cut = 3;
    let nx = v.x + d;
    if (v.hi < p.h.length && nx >= p.h[v.hi] - TOUCHE) {
      const i = v.hi, hh = p.h[i];
      if (!v.cut) {
        // Portail fermé, ou rallumé par un autre : électrocuté, 1,5 s ≈ 12 à 15 m perdus. Jamais deux chocs de suite au même portail.
        v.qui = e.hs[i] > 0 && e.hz[i] !== id ? e.hz[i] : ''; if (e.hs[i] > 0) { const ag = e.v[e.hz[i]]; if (ag && e.hz[i] !== id) ag.ki++; }
        v.el++; v.st = 1500; v.sk = 1; v.cut = 2; nx = Math.max(v.x, hh - TOUCHE - 0.5);
      } else if (nx >= hh) { if (v.cut === 1 && !e.hp[i]) e.hc[i] = Math.max(e.hc[i], APRES); v.cut = 0; v.hi++; }
    }
    while (v.pi < p.b.length && p.b[v.pi] + 1 < nx) v.pi++;
    const x0 = v.x; v.x = Math.min(p.L, nx);
    if (zone(p, v.x) !== 'o') v.o0 = -1; else if (v.o0 < 0) v.o0 = t;
    if (v.x >= p.L) {
      // Instant exact du passage, interpolé dans le tic : pas d'ex æquo artificiel tranché par l'ordre de la table.
      const fr = nx > x0 ? (p.L - x0) / (nx - x0) : 1;
      v.arr = Math.max(1, Math.round(t - dt * (1 - fr) - e.t0));
    }
  },
  tic(e, dt, ctx) {
    const t = ctx.maintenant, js = ctx.joueurs;
    if (e.phase === 'choix') {
      // Seuls les humains décident. Égalité : sans limite. Personne n'a voté : chrono.
      const hum = js.filter((j) => !j.robot), l = hum.length ? hum : js, vo = l.map((j) => e.votes[j.id]).filter((x) => x !== undefined);
      // Nombre de courses : le plus demandé ; à égalité, la partie la plus courte. Personne n'a voté : 3.
      const vn = l.map((j) => e.vn[j.id]).filter((x) => x !== undefined);
      if (vo.length === l.length && vn.length === l.length) e.finA = Math.min(e.finA, t + 800);
      if (t >= e.finA) { const n = vo.filter((x) => x === 1).length; e.libre = n > 0 && n * 2 >= vo.length; const nb = (k) => vn.filter((x) => x === k).length;
        e.n = [3, 5, 8].reduce((a, k) => nb(k) > nb(a) ? k : a); e.l = programme(ctx, e.n); jeu.manche(e, ctx, 0); e.phase = 'voix'; e.finA = t + ECHAUF; e.ann = e.n + ' courses, ' + (e.libre ? 'sans limite de temps !' : 'avec chrono !') + ' Échauffement : un cri grave, puis un cri aigu.'; }
      return;
    }
    if (e.phase === 'voix') { if (t >= e.finA) { e.phase = 'depart'; e.finA = t + DEP; e.ann = annonce(e) + 'Criez pour courir, et écoutez le ton demandé !'; for (const j of js) e.v[j.id].f = 0; } return; }
    if (e.phase === 'depart') { if (t >= e.finA) { e.phase = 'course'; e.t0 = t; e.finA = t + (e.libre ? PLAFOND : piste(e).d); e.ann = 'Partez ! CRIEZ !'; } return; }
    if (e.phase === 'arrivee') { if (t >= e.finA) jeu.conclure(e, ctx); return; }
    if (e.phase === 'bilan') { if (t >= e.finA) { if (derniere(e)) e.phase = 'fin'; else { jeu.manche(e, ctx, e.m + 1); e.phase = 'pret'; e.finA = t + PRET; e.prets = {}; } } return; }
    if (e.phase === 'pret') {
      if (!attendus(e, js).length) e.finA = Math.min(e.finA, t + 600);
      if (t >= e.finA) { e.phase = 'depart'; e.finA = t + DEP; e.ann = 'À vos marques !'; for (const j of js) e.v[j.id].f = 0; }
      return;
    }
    if (e.phase !== 'course') return;
    const dd = Math.min(dt, 500);
    portails(e, js, dd);
    for (const j of js) jeu.avancer(e, e.v[j.id], dd, t, j.id, ctx);
    // Mégaphones : tranchés une fois tout le monde avancé. Qui vient d'être soufflé, ou est arrivé, ne craint rien.
    for (const j of js) { const v = e.v[j.id]; if (!v.por || v.tir === v.ct) continue; v.tir = v.ct;
      for (const k of js) { const w = e.v[k.id]; if (k.id === j.id || hors(w) || w.imm > 0 || w.st > 0 || w.x <= v.x || w.x > v.x + v.por) continue; w.st = 1000; w.sk = 5; w.imm = 4000; w.so2++; w.par = j.id; w.me = 0; v.mt++; } }
    const S = e.se[e.si];
    if (S !== undefined && t - e.t0 >= S + 150) { e.si++;
      for (const j of js) { const v = e.v[j.id], z = zone(piste(e), v.x), u = v.js - e.t0; if (hors(v) || v.st > 0 || z === 'e' || z === 'c') continue;
        if (u >= S - 400 && u <= S + 150) { v.sg++; v.bx = 4; } else { v.sc++; v.st = 900; v.sk = 4; } } }
    for (const j of js) guetter(e, j.id, dd, ctx);
    // Annonces tranchées sur l'état de tous, une fois tout le monde avancé : le premier siège n'est jamais favorisé.
    const p = piste(e), enC = js.filter((j) => !hors(e.v[j.id]));
    if (!e.oa && enC.some((j) => zone(p, e.v[j.id].x) === 'o')) { e.oa = true; e.ann = 'L’Œil se réveille ! Silence quand il s’ouvre.'; }
    const cote = enC.filter((j) => zone(p, e.v[j.id].x) === 'c').sort((a, b) => e.v[b.id].x - e.v[a.id].x);
    if (!e.ca && cote.length) { e.ca = true; e.ann = ctx.nom(cote[0].id) + ' attaque la pente finale : SECOUEZ ET CRIEZ !'; }
    const arr = js.filter((j) => e.v[j.id].arr).sort((a, b) => e.v[a.id].arr - e.v[b.id].arr);
    if (!e.fin1 && arr.length) { e.fin1 = t; if (e.libre) e.ann = ctx.nom(arr[0].id) + ' franchit la ligne ! Les autres, allez jusqu’au bout !'; else { e.finA = Math.min(e.finA, t + DERNIER); e.ann = ctx.nom(arr[0].id) + ' franchit la ligne, plus que 20 secondes !'; } }
    if (e.libre && e.fin1 && !e.aide && enC.length && t - e.fin1 >= POUCE) { e.aide = true; e.ann = 'Coup de pouce ! Barrières ouvertes, et tout le monde court plus vite.'; }
    if (t >= e.finA || js.every((j) => hors(e.v[j.id]))) { e.phase = 'arrivee'; e.finA = t + ARR; }
  },
  conclure(e, ctx) {
    const p = piste(e), js = ctx.joueurs, n = js.length, mult = derniere(e) ? 1.5 : 1;
    const cle = (j) => { const v = e.v[j.id]; return v.arr ? v.arr : 1e9 - v.x * 1000; };
    const place = (j) => 1 + js.filter((k) => cle(k) < cle(j)).length;
    const joue = js.some((j) => e.v[j.id].act), der = Math.max(...js.map(place));
    // Un ou deux détails par ligne, les plus lourds d'abord : à douze, le bilan tient sur la télé.
    const nb = (n, mot) => n ? n + ' ' + mot + (n > 1 ? 's' : '') : '';
    const det = (v) => [v.bo ? 'turbo grillé' : '', nb(v.el, 'décharge'), nb(v.cf, 'chute'), v.faux > 4000 ? 'faux ' + Math.round(v.faux / 1000) + ' s' : ''].filter(Boolean).slice(0, js.length > 8 ? 1 : 2).map((x) => ', ' + x).join('');
    // Barème : 4 × (n − place) / (n − 1), 2 en moyenne ; le dernier 0 ; ×1,5 à la dernière course pour garder une chance aux derniers.
    const lignes = js.map((j) => {
      const v = e.v[j.id], pl = place(j), g = !joue || der === 1 || pl === der || n < 2 ? 0 : Math.round(4 * (n - pl) / (n - 1) * mult * 10) / 10;
      e.points[j.id] = Math.round(((e.points[j.id] || 0) + g) * 10) / 10;
      return { id: j.id, place: pl, valeur: v.arr ? fmt(v.arr / 1000) + ' s' + det(v) : v.act ? Math.floor(v.x) + ' m, ' + (v.ab ? 'arrêté là' : 'pas arrivé') + det(v) : 'pas joué', gain: g };
    });
    // Pénalité de soirée pour une faute précise : l'unique joueur qui a le plus fauté (turbo grillé = 2 électrocutions), à partir de 2.
    const faute = (j) => e.v[j.id].el + 2 * e.v[j.id].bo + e.v[j.id].cf, fm = Math.max(0, ...js.map(faute)), fl = js.filter((j) => faute(j) === fm);
    if (n > 1 && fm >= 2 && fl.length === 1) ctx.penaliser(fl[0].id, e.v[fl[0].id].bo ? 'Turbo grillé' : e.v[fl[0].id].cf > e.v[fl[0].id].el ? 'Tombé du pont' : 'Électrocuté par les barrières');
    const arrs = js.map((j) => e.v[j.id].arr).filter((a) => a > 0), tri = arrs.slice().sort((x, y) => x - y);
    const pire = (k) => { const mx = Math.max(...js.map((j) => e.v[j.id][k])), l = js.filter((j) => e.v[j.id][k] === mx); return mx > 0 && l.length === 1 ? l[0].id : null; };
    const a = pire('el'), b = pire('bo'), r = pire('re'), ki = pire('ki'), mt = pire('mt'), cf = pire('cf'), sc = pire('sc'), w = lignes.filter((l) => l.place === 1), win = w.length === 1 ? w[0].id : null;
    const serre = win && e.v[win].arr && tri.length > 1 && tri[1] - tri[0] < 800;
    let titre;
    if (!joue) titre = 'Personne n’a crié';
    else if (ki && e.v[ki].ki >= 2) titre = ctx.nom(ki) + ' rallume les barrières : ' + e.v[ki].ki + ' grillés';
    else if (mt && e.v[mt].mt >= 2) titre = ctx.nom(mt) + ' a soufflé ' + e.v[mt].mt + ' coureurs';
    else if (a && e.v[a].el >= 2) titre = a === win ? ctx.nom(a) + ' gagne malgré ' + e.v[a].el + ' décharges' : ctx.nom(a) + ' finit électrocuté';
    else if (b) titre = b === win ? ctx.nom(b) + ' gagne, turbo grillé' : ctx.nom(b) + ' a grillé son turbo';
    else if (r && e.v[r].re >= 2) titre = ctx.nom(r) + ' a hurlé sous l’Œil';
    else if (ki) titre = ctx.nom(ki) + ' a piégé un poursuivant';
    else if (cf && e.v[cf].cf >= 2) titre = ctx.nom(cf) + ' a cassé le pont ' + e.v[cf].cf + ' fois';
    else if (sc && e.v[sc].sc >= 2) titre = ctx.nom(sc) + ' ne tient pas debout';
    else if (serre) titre = ctx.nom(win) + ' gagne d’un souffle';
    else if (win) titre = ctx.nom(win) + ' a la voix la plus forte';
    else titre = 'Photo-finish en tête';
    e.bilan = { manche: e.m + 1, titre, rappel: { q: p.nom + ', ' + p.L + ' m', r: arrs.length ? 'Record : ' + fmt(tri[0] / 1000) + ' s' : 'Personne n’a franchi la ligne' }, lignes };
    e.phase = 'bilan'; e.finA = ctx.maintenant + VOIR; e.ann = titre;
  },
  // Ligne d'un joueur : 0 x, 1 étourdi (1 choc, 2 souffle), 2 Œil, 3 reste Œil, 4 turbo, 5 électrocutions, 6 grillés, 7 arrivée,
  // 8 reculs, 9 turbos déclenchés, 10 voix ×100, 11 cycle Œil, 12 hourras, 13 souffle ×100, 14 en saut, 15 barrière coupée, 16 coupures,
  // 25 mégaphone en écoute (ms), 26 chutes du pont, 27 pont qui craque (ms), 28 secousses ratées, 29 réussies, 30 mégaphones, 31 fois soufflé, 32 par qui, 33 portée, 34 tirs,
  // 35 course arrêtée, 36 secondes avant l'arrêt d'un joueur qui n'avance plus, 37 premier appui sur « J'arrête », 38 pente finale (1 secoue, 2 crie, 3 les deux), 39 boosts lancés.
  // 23 qui a rallumé la barrière qui m'a électrocuté, 24 ton de la voix (-1 grave, 1 aigu, 0 illisible, 2 non mesuré), 17 chauffe, 18 essoufflements, 19 pile en réserve, 20 piles attrapées, 21 surtensions lancées, 22 poursuivants électrocutés.
  // x est arrondi vers le bas : arrondi au plus près, le téléphone se croyait en haut de l'échelle avant le serveur, et le joueur restait coincé.
  vue(e, id, ctx) {
    const t = ctx.maintenant, p = piste(e), V = {};
    ctx.joueurs.forEach((j) => { const v = e.v[j.id], o = oeil(v, t); V[j.id] = [Math.floor(v.x * 10) / 10, v.st > 0 ? v.sk : 0, o[0], Math.round(o[1] / 100) * 100, Math.round(v.tu), v.el, v.bo, v.arr, v.re, v.nt,
      Math.round(v.f * 100), o[2], v.hr, Math.round(v.so * 100), v.ld > 0 ? 1 : 0, v.cut && (v.cut !== 2 || v.st <= 0) ? 1 : 0, v.nc, Math.round(v.chf), v.es, v.res, v.np, v.ns, v.ki, v.qui, v.g,
      Math.round(v.me), v.cf, Math.round(v.cr), v.sc, v.sg, v.nm, v.so2, v.par, v.por, v.ct, v.ab, e.libre && e.phase === 'course' && !hors(v) && limite(e, v) - t < 12000 ? Math.max(1, Math.ceil((limite(e, v) - t) / 1000)) : 0, t - v.sto < 3000 ? 1 : 0, v.du, v.nb]; });
    const to = e.phase === 'course' ? ton(e, t - e.t0) : [0, 0, e.tons[0][0], 0, 0];
    const inf = e.libre && e.phase === 'course', tot = inf ? null : e.phase === 'choix' ? CHOIX : e.phase === 'voix' ? ECHAUF : e.phase === 'pret' ? PRET : e.phase === 'depart' ? DEP : e.phase === 'course' ? (e.fin1 ? DERNIER : p.d) : e.phase === 'arrivee' ? ARR : VOIR;
    return { phase: e.phase, prets: e.phase === 'pret' ? Object.keys(e.prets) : null, attend: e.phase === 'pret' ? attendus(e, ctx.joueurs) : null, consigne: e.phase === 'pret' ? consigne(p) : '', manche: e.m + 1, manches: e.n, vn: e.phase === 'choix' ? e.vn : null, libre: e.libre ? 1 : 0, votes: e.phase === 'choix' ? e.votes : null, ecoule: e.phase === 'course' ? Math.floor((t - e.t0) / 1000) : 0, seul: e.fin1 ? 1 : 0, aide: e.aide ? 1 : 0, reste: inf ? null : e.phase === 'fin' ? 0 : Math.max(0, e.finA - t), total: tot,
      p: { nom: p.nom, f: p.f, e: p.e, L: p.L, h: p.h, o: p.o, b: p.b, bt: p.bt, q: p.q, s: p.s, c: p.c }, lieu: e.l[e.m], v: V,
      se: e.phase === 'course' && e.se[e.si] !== undefined && e.se[e.si] - (t - e.t0) <= SEC ? [Math.max(0, Math.round((e.se[e.si] - (t - e.t0)) / 50) * 50), e.si] : null, ton: [to[0], Math.round(to[1] / 100) * 100, to[2], Math.round(to[3] / 100) * 100, to[4]], points: e.points, annonce: e.ann, gr: e.gr,
      hc: e.hc.map((x) => Math.round(x / 100) * 100), hq: e.hq, hs: e.hs.map((x) => Math.round(x / 100) * 100), hz: e.hz, hp: e.hp,
      bilan: e.phase === 'bilan' || e.phase === 'fin' ? e.bilan : null };
  },
  // Le niveau q pèse sur chaque décision, tirée une fois par danger :
  // - voix : l'habile crie à fond (14 m/s) et reprend son souffle sous 20 % jusqu'à 60 % ; le maladroit crie entre 0,35 et 1 et s'essouffle ;
  // - barrières : l'habile dose sa voix pour arriver sous le bouton et saute ; le maladroit l'ignore avec la probabilité 1 − q ;
  // - surtension : l'habile rallume derrière lui si un poursuivant arrive dans les 2 s, et s'arrête devant une barrière en surtension ;
  // - Œil : l'habile se tait dès l'alerte orange ; turbo : l'habile ne prend la pile que s'il est mené, la garde pour une ligne
  //   droite libre et tient sa voix à 0,72 ; le maladroit la lâche n'importe où et la grille.
  robot(vu, id, ctx) {
    if (vu.phase === 'choix') return vu.votes[id] === undefined ? { t: 'choix', l: ctx.alea() < 0.5 ? 1 : 0, n: ctx.alea() < 0.6 ? 3 : ctx.alea() < 0.6 ? 5 : 8 } : null;
    if (vu.phase === 'pret') return vu.prets.includes(id) ? null : { t: 'pret' };
    const a = jeu.decider(vu, id, ctx); if (a && a.f !== undefined) { const q = Number(ctx.niveau) || 0, d = vu.ton[0]; a.g = !d ? (ctx.alea() < 0.5 ? -1 : 1) : hache(vu.gr + '|' + id + '|' + vu.manche + '|ton' + vu.ton[4] + (vu.ton[3] > 2500 ? 'b' : '')) < 0.35 + 0.65 * q ? d : -d; } return a;
  },
  decider(vu, id, ctx) {
    if (vu.phase !== 'course') return null; const m = vu.v[id]; if (!m || m[7] || m[35] || m[1] || m[14]) return null;
    const q = Math.max(0, Math.min(1, Number(ctx.niveau) || 0)), bruit = 1 - q, p = vu.p, x = m[0], z = zone(p, x), tur = m[4] > 0, so = m[13] / 100;
    const hc = vu.hc || [], hs = vu.hs || [], hz = vu.hz || [];
    const soin = (k) => hache(vu.gr + '|' + id + '|' + vu.manche + '|' + k) < q;
    // Secousse annoncée : l'habile prépare son saut pour l'instant du choc ; le maladroit saute au hasard autour, ou l'oublie.
    if (vu.se && vu.se[0] < 1500 && z !== 'e' && z !== 'c' && hache(vu.gr + id + vu.manche + 'oubli' + vu.se[1]) < 0.35 + 0.65 * q) {
      const d = soin('q' + vu.se[1]) ? vu.se[0] - 120 : vu.se[0] - 900 + Math.floor(ctx.alea() * 1300); if (d > 40) return { t: 'frappe', d, f: m[10] / 100 };
    }
    if (z === 'e' || z === 'c') {
      const sec = q <= 0.6 && ctx.alea() < 0.5, n = Math.round(10 * q + bruit * ctx.entier(2, 8));
      if (z === 'c') {
        // Pente finale : l'habile secoue et crie ; le maladroit n'en fait souvent qu'un.
        const deux = soin('c' + Math.floor(x / 20)), un = ctx.alea() < 0.5, f = (deux || un) && !(so < 0.2 && soin('s' + Math.floor(x / 25))) ? (q > 0.5 ? 1 : 0.35 + 0.65 * ctx.alea()) : 0;
        return deux || !un ? { t: sec ? 'sec' : 'alt', n: Math.max(1, Math.min(sec ? 8 : 10, n)), f } : { t: 'voix', f };
      }
      return n > 0 ? { t: sec ? 'sec' : 'alt', n: Math.min(sec ? 8 : 10, n) } : null;
    }
    if (m[19] === 2 && !m[25]) {
      const devant = Object.keys(vu.v).filter((k) => k !== id && !vu.v[k][7] && vu.v[k][0] > x && vu.v[k][0] < x + 26).length;
      if (soin('m' + m[20]) ? devant >= Math.min(2, Object.keys(vu.v).length - 1) || (devant && x > p.L * 0.6) : ctx.alea() < 0.3) return { t: 'turbo' };
    }
    if (m[19] === 1 && !tur) {
      let libre = z === 'p';
      for (let d = 5; d <= 40 && libre; d += 5) if (x + d < p.L && zone(p, x + d) !== 'p') libre = false;
      if (soin('u' + m[20]) ? libre : ctx.alea() < 0.5) return soin('t' + (m[9] + 1)) && m[10] > 80 ? { t: 'voix', f: 0.72 } : { t: 'turbo' }; // il baisse la voix avant de lancer la pile
    }
    let f = q > 0.5 ? 1 : 0.35 + 0.65 * ctx.alea();
    if (tur) f = soin('t' + m[9]) ? 0.72 : 0.85 + 0.15 * ctx.alea();
    if (soin('s' + Math.floor(x / 25)) && (so < 0.2 || (m[10] < 25 && so < 0.6))) f = 0;
    // Pont : l'habile baisse la voix dès 14 m avant, le temps que sa décision compte.
    if (p.q && f && x >= p.q[0] - 14 && x < p.q[1] - 1) f = soin('f' + m[26]) ? 0.5 : z === 'f' ? 0.35 + 0.45 * ctx.alea() : f;
    if (m[25] > 0) f = 1;
    if (z === 'o' && soin('o' + m[11]) && (m[2] >= 2 || (m[2] === 1 && m[3] < 500))) f = 0;
    const ih = p.h.findIndex((h) => h > x), hh = ih < 0 ? 1e9 : p.h[ih], ib = p.b.findIndex((b) => b + 1 >= x), bb = ib < 0 ? 1e9 : p.b[ib];
    const mene = Object.keys(vu.v).some((k) => k !== id && (vu.v[k][7] || vu.v[k][0] > x));
    // Courant déjà coupé par un autre et barrière toute proche : inutile de sauter.
    const ouvert = ih >= 0 && hc[ih] >= 1000 && hh - x <= 10;
    const cutH = ih >= 0 && !m[15] && !ouvert && soin('h' + ih), wantB = !tur && !m[19] && ib >= 0 && (mene ? soin('b' + ib) : !soin('b' + ib));
    if (cutH && !(hs[ih] > 0) && x >= hh - 12 && x <= hh - 3) return { t: 'frappe', f };
    if (wantB && x >= bb - 8 && x <= bb + 1) return { t: 'frappe', f };
    // Rallumer la barrière qu'on vient de passer, seulement si un poursuivant non arrivé est à moins de 18 m derrière elle.
    const ia = ih < 0 ? p.h.length - 1 : ih - 1, ha = ia >= 0 ? p.h[ia] : -1e9;
    if (ia >= 0 && x > ha && x <= ha + 8 && !(hs[ia] > 0) && !(vu.hp || [])[ia] && hz[ia] !== id && soin('v' + ia)
      && Object.keys(vu.v).some((k) => k !== id && !vu.v[k][7] && vu.v[k][0] < ha && ha - vu.v[k][0] < 18)) return { t: 'frappe', f };
    if (ctx.alea() < bruit * 0.2) return { t: 'frappe', f };
    const k = tur ? 1.6 : 1;
    // Surtension devant : l'habile se tait (et reprend son souffle) s'il l'atteindrait avant qu'elle retombe.
    if (ih >= 0 && (hs[ih] > 0 || ((vu.hp || [])[ih] && !m[15])) && f >= 0.25 && soin('w' + ih) && (hh - x) / Math.max(1, vit(f) * k) * 1000 < (hs[ih] || SURT) + 300) f = 0;
    if (f >= 0.25) {
      // Viser le milieu de la fenêtre du bouton (ou de la pile) avant la décision suivante, une seconde plus tard.
      let vd = 1e9;
      if (cutH && x < hh - 12) vd = hh - 7.5 - x;
      if (wantB && x < bb - 8) vd = Math.min(vd, bb - 3.5 - x);
      if (vd < vit(f) * k) f = Math.min(f, vd / k < 4 ? 0.25 : 0.25 + (vd / k - 4) * 0.065);
    }
    return { t: 'voix', f: Math.round(f * 100) / 100 };
  },
  fini: (e) => e.phase === 'fin',
  scores(e, ctx) { const s = {}; ctx.joueurs.forEach((j) => { s[j.id] = e.points[j.id] || 0; }); return s; },
  depart() {},
};