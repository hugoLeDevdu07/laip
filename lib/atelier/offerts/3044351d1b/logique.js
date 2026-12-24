// Pas une goutte : un humain dîne chez les vampires, son verre reste plein. Bluff, flair secret, accusation misée.
const MANCHES = 3;
const D = { role: 8000, service: 15000, flair: 6000, debat: 20000, majordome: 12000, cloche: 4000, accusation: 25000, revelation: 9000, resultat: 6000 };
const VERRES = ['lever', 'plante', 'echange'];
// Mises d'un vampire, avec p la chance d'avoir raison : E(nez) = 2p − (1 − p) = 3p − 1 ; E(crocs) = 4p − 3(1 − p) = 7p − 3.
// Égales (+0,5) à p = 0,5 ; les crocs valent plus au-dessus, le nez en dessous ; au hasard (p ≤ 1/4) : nez ≤ −0,25, crocs ≤ −1,25.
const MISES = { nez: [2, -1], crocs: [4, -3] };
const SANS_VOTE = -1; // ne rien faire coûte autant qu'un nez raté, et compte comme un vampire trompé pour l'humain
// Humain : arrondi(6 × f) − 4, f = part des vampires trompés ou muets : −4 si tous l'ont trouvé, +2 si aucun.
// L'humain affronte chaque vampire comme un pari : +2 pour un trompé, −4 pour un démasqueur (en part de la table).
// Espérance par dîner, p = chance qu'un vampire le démasque (f ≈ 1 − p) : humain ≈ 6(1 − p) − 4 = 2 − 6p ;
//   vampire nez 3p − 1, crocs 7p − 3. Les deux se rejoignent à p = 1/3 (humain 0, vampire nez 0) :
//   p mesuré ≈ 0,34 (robots de même force) ; l'ancien barème arrondi(4f) donnait à l'humain +2,6 contre 0 au vampire.
//   p = 0,25 : humain +0,5, vampire nez −0,25. p = 0,5 : humain −1, vampire +0,5. Le meilleur des deux rôles dépend de la table,
//   jamais toujours le même. Tous trompés : +2 pour l'humain, premier devant des vampires à −1 ou −3 ; tous l'ont trouvé : −4, dernier.
// À partir de 7 convives, chacun flaire une plus petite part de la table : l'humain est trouvé moins souvent (p ≈ 0,2 à 0,3).
// Son barème s'adapte : arrondi(4 × f) − 3, de −3 à 0, et +1 seulement si personne ne l'a trouvé.
// Écart humain − vampire par dîner, mesuré sur 300 parties par case (marge ≈ ±0,08 à 0,18), robots de niveau 0,3 / 0,6 / 1 :
//   5 : +0,32 / +0,05 / −0,21    6 : +0,77 / +0,39 / −0,07    7 : +0,55 / +0,20 / −0,37    8 : +0,40 / −0,19 / −0,85
//   9 : +0,62 / +0,06 / −0,65   10 : +0,75 / +0,09 / −0,83   11 : +0,76 / +0,21 / −0,70   12 : +0,83 / +0,37 / −0,66
// Avec l'ancien barème unique, 12 convives donnaient +1,48 / +1,01 / −0,25 : l'humain était nettement favorisé.
const HUMAIN = (f, n) => (n >= 7 ? (f === 1 ? 1 : Math.min(3, Math.round(4 * f)) - 3) : Math.round(6 * f) - 4);
// Verres flairés par service. L'humain n'est plein, en général, qu'à un service : un flair le touche avec une chance 1/(n − 1),
// soit 1/4 à 1/6 de 5 à 7 convives, mais 1/7 à 1/11 de 8 à 12. Deux flairs dès 8 joueurs : 2/(n − 1) ≈ 2/7 à 2/11,
// la même lisibilité qu'une petite table. Le même nombre pour tous : même épreuve. L'échange se fait avec le premier flairé.
const FLAIRS = (n) => (n >= 8 ? 2 : 1);
const ORD = ['1er', '2e', '3e'];
const TABLE = ['role', 'service', 'flair', 'debat', 'majordome', 'cloche', 'accusation'];
const present = (ctx, id) => ctx.joueurs.some((j) => j.id === id);
// Les convives assis à ce dîner : un joueur sans gestes n'était pas là au début du dîner et ne compte pas.
const assis = (e, ctx) => ctx.joueurs.filter((j) => e.gestes && e.gestes[j.id]);
const nom = (e, id) => e.noms[id] || 'un inconnu';
// Rôle d'un convive assis à ce dîner, pour le bilan ; null s'il n'était pas à table.
const role = (e, id) => (e.gestes && e.gestes[id] ? (id === e.humain ? 'Humain' : 'Vampire') : null);
// Ligne de bilan d'un dîner interrompu : rien gagné, rôle tout de même levé.
const ligneVide = (e, id, valeur) => { const l = { id, place: 1, valeur, gain: 0 }; const r = role(e, id); if (r) l.role = r; return l; };
// Chaque changement de phase referme les secrets : un flair ou une alerte ne s'ouvre jamais sans qu'on tienne le bouton.
// Au premier dîner, le rôle reste plus longtemps : c'est là que l'on découvre son but.
function passer(e, phase, ctx) { const d = phase === 'role' && e.manche === 1 ? 13000 : D[phase]; e.phase = phase; e.total = d; e.finA = ctx.maintenant + d; e.faits = {}; e.voit = {}; }
function tous(e, ctx) { if (assis(e, ctx).every((j) => e.faits[j.id])) e.finA = Math.min(e.finA, ctx.maintenant + 500); }
function diner(e, ctx) {
  e.manche++; e.bilan = null; e.service = 0; e.abandon = false; e.maj = null; e.gains = null; e.demasque = false; e.penal = [];
  e.nf = FLAIRS(ctx.joueurs.length);
  for (const j of ctx.joueurs) if (!e.noms[j.id]) e.noms[j.id] = j.nom;
  // Le rôle d'humain tourne : tiré au hasard parmi les présents qui l'ont tenu le moins souvent.
  const fois = (j) => e.tours[j.id] || 0, moins = Math.min(...ctx.joueurs.map(fois));
  e.humain = ctx.choisir(ctx.joueurs.filter((j) => fois(j) === moins)).id; e.tours[e.humain] = fois({ id: e.humain }) + 1;
  e.gestes = {}; e.utilise = {}; e.flairs = {}; e.alertes = {}; e.accus = {}; e.votes = {}; e.voit = {}; e.choix = {}; e.pleins = []; e.soupcons = {};
  for (const j of ctx.joueurs) { e.gestes[j.id] = []; e.utilise[j.id] = { plante: false, echange: false }; e.flairs[j.id] = []; e.alertes[j.id] = []; }
  passer(e, 'role', ctx);
}
function service(e, ctx) { e.service++; e.choix = {}; passer(e, 'service', ctx); }
function servir(e, ctx) {
  const s = e.service, pleins = [], js = assis(e, ctx), flaires = {};
  for (const j of js) {
    const c = e.choix[j.id] || {}, cs = (c.cibles || []).filter((x) => x !== j.id && present(ctx, x) && e.gestes[x]);
    let v = c.verre || 'lever';
    if (v === 'echange' && !cs.length) v = 'lever';
    if (v !== 'lever') e.utilise[j.id][v] = true; // les vampires ont les mêmes limites : leur geste est du camouflage
    e.gestes[j.id].push({ verre: v, cible: cs[0] || null }); // l'échange se fait avec le premier convive flairé
    flaires[j.id] = cs;
  }
  const g = e.gestes[e.humain][s - 1];
  if (g.verre === 'lever') pleins.push(e.humain);
  else if (g.verre === 'echange') { pleins.push(g.cible); if (e.manche < MANCHES && e.alertes[g.cible]) e.alertes[g.cible].push(s); }
  e.pleins[s - 1] = pleins;
  for (const j of js) for (const cible of flaires[j.id]) e.flairs[j.id].push({ s, cible, plein: pleins.includes(cible) });
  passer(e, 'flair', ctx);
}
function soulever(e, ctx) {
  const n = {};
  const js = assis(e, ctx);
  for (const j of js) { const c = e.votes[j.id]; if (c && present(ctx, c) && e.gestes[c]) n[c] = (n[c] || 0) + 1; }
  const max = Math.max(0, ...Object.keys(n).map((k) => n[k]));
  // Égalité ou aucun vote : tirage au sort, jamais l'ordre de la table.
  const tete = max ? Object.keys(n).filter((k) => n[k] === max) : js.map((j) => j.id);
  const cible = ctx.choisir(tete);
  e.maj = { cible, plein: (e.pleins[1] || []).includes(cible) };
  passer(e, 'cloche', ctx);
}
function frise(e) {
  const l = (e.gestes[e.humain] || []).map((g, i) => (g.verre === 'plante' ? 'vidé dans la plante au ' + ORD[i] : g.verre === 'echange' ? 'refilé à ' + nom(e, g.cible) + ' au ' + ORD[i] : null)).filter((x) => x);
  return l.length ? 'verre ' + l.join(', ') + ' service' : 'a fait semblant de boire à chaque service';
}
function juger(e, ctx) {
  const h = e.humain, x = e.manche === MANCHES ? 2 : 1, js = assis(e, ctx), vamps = js.filter((j) => j.id !== h);
  const g = {}, val = {}, faux = []; let trompes = 0, pire = null;
  for (const j of vamps) {
    const a = e.accus[j.id];
    if (!a || !a.cible) { g[j.id] = SANS_VOTE * x; val[j.id] = 'pas joué'; trompes++; continue; }
    const m = a.mise || 'nez', ok = a.cible === h;
    // Paris secrets de LAIP : notés ici, quand l'accusation ne peut plus changer. Aucun effet sur le jeu.
    if (typeof ctx.noterChoix === 'function') {
      ctx.noterChoix(j.id, 'qui accuser', js.filter((k) => k.id !== j.id).map((k) => k.id), a.cible);
      if (a.mise) ctx.noterChoix(j.id, 'mise de l’accusation', ['je crois', 'je le jure'], m === 'crocs' ? 'je le jure' : 'je crois');
    }
    if (!ok) { trompes++; faux.push(j.id); }
    g[j.id] = MISES[m][ok ? 0 : 1] * x;
    val[j.id] = nom(e, a.cible) + (m === 'crocs' ? ', je le jure' : ', je crois') + (ok ? ' ✔' : ' ✘');
    if (!ok && m === 'crocs' && (!pire || g[j.id] < g[pire])) pire = j.id;
  }
  const part = vamps.length ? trompes / vamps.length : 0.5;
  // Humain : de −4 à +2 jusqu'à 6 convives, de −3 à +1 au-delà (voir HUMAIN).
  g[h] = HUMAIN(part, js.length) * x;
  val[h] = trompes + ' vampire' + (trompes > 1 ? 's' : '') + ' trompé' + (trompes > 1 ? 's' : '') + ' sur ' + vamps.length;
  const t = js.map((j) => g[j.id]), haut = Math.max(...t), bas = Math.min(...t);
  if (haut === bas) for (const j of js) g[j.id] = 0; // égalité générale : rien pour personne
  // Un joueur absent au début du dîner figure au bilan sans rien gagner ni perdre.
  for (const j of ctx.joueurs) if (g[j.id] === undefined) { g[j.id] = 0; val[j.id] = 'pas joué'; }
  // Le rôle tenu pendant ce dîner, levé au bilan : LAIP compare le gain moyen de chaque rôle.
  const lignes = ctx.joueurs.map((j) => {
    const l = { id: j.id, place: 1 + ctx.joueurs.filter((k) => g[k.id] > g[j.id]).length, valeur: val[j.id], gain: g[j.id] };
    const r = role(e, j.id); if (r) l.role = r;
    return l;
  });
  // Pénalité de soirée : un seul joueur par dîner, un vampire qui a montré les crocs à tort ET finit dernier du dîner.
  // Derniers à égalité : le premier à avoir mordu ; même instant : tirage au sort (mélange, puis tri stable), jamais l'ordre de la table.
  const mordus = ctx.melanger(faux).filter((id) => e.accus[id].mise === 'crocs' && g[id] === bas).sort((a, b) => (e.accus[a].quand || 0) - (e.accus[b].quand || 0));
  e.penal = haut > bas && mordus.length ? [mordus[0]] : [];
  if (e.penal.length) pire = e.penal[0];
  e.demasque = part < 0.5; e.gains = g;
  const titre = !e.demasque ? nom(e, h) + ' a dîné sans boire une goutte' : pire ? nom(e, pire) + ' a mordu la mauvaise gorge' : nom(e, h) + ' finit en dessert';
  e.bilan = { manche: e.manche, titre, rappel: { q: 'Qui était l’humain ?', r: nom(e, h) + ' : ' + frise(e) }, lignes };
  passer(e, 'revelation', ctx);
}
// Après la révélation : les gains entrent dans les points, les pénalités tombent.
function regler(e, ctx) {
  if (e.gains) for (const j of ctx.joueurs) if (typeof e.gains[j.id] === 'number') e.points[j.id] = (e.points[j.id] || 0) + e.gains[j.id];
  for (const id of e.penal || []) if (present(ctx, id)) ctx.penaliser(id, 'a mordu la mauvaise gorge');
  e.penal = [];
}
function annonce(e) {
  const p = e.phase;
  if (p === 'role') return e.manche === 1 ? 'Un seul humain est à table, et son verre reste plein. Vampires, trouvez-le. Humain, ne vous faites pas trouver.' : e.manche === MANCHES ? 'Minuit. Un nouvel humain, et les points doublent. Si l’on vous refile un verre plein, personne ne vous préviendra.' : 'Deuxième dîner, nouvel humain. Le majordome est arrivé, impassible.';
  if (p === 'service') return ORD[e.service - 1] + ' service. Qui a le verre plein ? Flairez ' + (e.nf === 2 ? 'deux convives.' : 'un convive.');
  if (p === 'flair') return 'Les nez travaillent.';
  if (p === 'debat') return 'Qui est l’humain ? Racontez ce que vous avez flairé, et pointez un suspect. Mentir reste poli.';
  if (p === 'majordome') return 'Le majordome attend vos ordres : quel verre doit-il soulever ?';
  if (p === 'cloche') return 'Le majordome soulève la cloche.';
  if (p === 'accusation') return 'Le dessert est servi. Qui est l’humain ? Accusez.';
  if (p === 'revelation') return 'Les bougies s’éteignent.';
  return e.bilan ? e.bilan.titre : '';
}
// Ce qu'un convive déduit des indices visibles : ses flairs, ses alertes, le majordome et les doigts pointés.
// sur : certitude (crocs) ; propre : l'indice vient de ce qu'il a vu lui-même ou du majordome, pas de la rumeur.
// Égalité de soupçons : tirage au sort (alea), jamais l'ordre des clés, qui suit l'ordre de la table.
function suspect(v, id, alea) {
  const ici = (c) => !!c && c !== id && v.convives.includes(c);
  const vus = v.flairs.filter((f) => f.plein && ici(f.cible)).map((f) => ({ s: f.s, c: f.cible }));
  if (v.maj && v.maj.plein && ici(v.maj.cible)) vus.push({ s: 2, c: v.maj.cible });
  // Piégé au service s : l'échange est déjà joué, tout autre verre plein ailleurs est celui de l'humain.
  const sur = v.alertes.length ? vus.find((x) => !v.alertes.includes(x.s)) : null;
  if (sur) return { c: sur.c, sur: true, propre: true };
  // Un vampire n'est plein qu'une fois (un seul échange) : plein à deux services différents, c'est l'humain.
  for (const x of vus) if (vus.some((y) => y.c === x.c && y.s !== x.s)) return { c: x.c, sur: true, propre: true };
  const sc = {}, add = (c, n) => { if (ici(c)) sc[c] = (sc[c] || 0) + n; };
  // Un verre plein au 2e service est souvent celui d'un vampire piégé (l'humain y échange pour tromper le majordome) : il pèse moins.
  for (const x of vus) add(x.c, x.s === 2 ? 2 : 3);
  const doigts = v.soupcons || {};
  for (const k of Object.keys(doigts)) {
    if (k === id) continue;
    add(doigts[k], 1);
    // Qui me pointe alors que mon verre n'a jamais été piégé se trompe… ou ment pour se couvrir.
    if (doigts[k] === id && v.role === 'vampire' && !v.alertes.length) add(k, 1.5);
  }
  let best = [], top = -1;
  for (const c of Object.keys(sc)) { if (sc[c] > top) { top = sc[c]; best = [c]; } else if (sc[c] === top) best.push(c); }
  if (!best.length) return null;
  return { c: best[Math.min(best.length - 1, Math.floor(alea() * best.length))], sur: false, propre: vus.length > 0 };
}
const jeu = {
  cadence: 4,
  creer(ctx) {
    const e = { manche: 0, points: {}, noms: {}, tours: {}, phase: 'role', faits: {}, finA: 0, total: 0, bilan: null, nf: 1 };
    for (const j of ctx.joueurs) { e.points[j.id] = 0; e.noms[j.id] = j.nom; }
    diner(e, ctx); return e;
  },
  action(e, id, a, ctx) {
    if (!a || typeof a !== 'object' || !e.gestes || !e.gestes[id] || !present(ctx, id)) return;
    const ok = (c) => typeof c === 'string' && c !== id && present(ctx, c) && !!e.gestes[c];
    if (a.t === 'voir') { e.voit[id] = a.v === true; return; }
    if (a.t === 'service' && e.phase === 'service') {
      const c = e.choix[id] || (e.choix[id] = { cibles: [], verre: null });
      if (ok(a.cible)) {
        // Un flair : le nouveau choix remplace l'ancien. Deux flairs : on coche et décoche, le plus ancien cède sa place.
        const i = c.cibles.indexOf(a.cible);
        if (e.nf === 1) c.cibles = [a.cible];
        else if (i >= 0) c.cibles.splice(i, 1);
        else { c.cibles.push(a.cible); if (c.cibles.length > e.nf) c.cibles.shift(); }
      }
      if (VERRES.includes(a.verre) && (a.verre === 'lever' || !e.utilise[id][a.verre])) c.verre = a.verre;
      const k = Math.min(e.nf, assis(e, ctx).length - 1);
      if (c.cibles.length >= k && c.verre) e.faits[id] = true; else delete e.faits[id];
      tous(e, ctx);
    } else if (a.t === 'pret' && e.phase === 'debat') { e.faits[id] = true; tous(e, ctx); }
    else if (a.t === 'soupcon' && e.phase === 'debat') {
      // Doigt pointé en public pendant le débat : de la parole rendue visible, sans effet sur les points.
      if (a.cible === null) delete e.soupcons[id]; else if (ok(a.cible)) e.soupcons[id] = a.cible;
    }
    else if (a.t === 'majordome' && e.phase === 'majordome' && ok(a.cible)) { e.votes[id] = a.cible; e.faits[id] = true; tous(e, ctx); }
    else if (a.t === 'accuse' && e.phase === 'accusation') {
      const c = e.accus[id] || (e.accus[id] = { cible: null, mise: null, quand: 0 });
      if (ok(a.cible)) c.cible = a.cible;
      if (a.mise === 'nez' || a.mise === 'crocs') { if (a.mise === 'crocs' && c.mise !== 'crocs') c.quand = ctx.maintenant; c.mise = a.mise; }
      if (c.cible && c.mise) e.faits[id] = true;
      tous(e, ctx);
    }
  },
  tic(e, dt, ctx) {
    if (e.phase === 'fin' || ctx.maintenant < e.finA) return;
    const p = e.phase;
    if (p === 'role' || p === 'debat') return service(e, ctx);
    if (p === 'service') return servir(e, ctx);
    if (p === 'flair') return passer(e, e.service === 3 ? 'accusation' : e.service === 2 && e.manche >= 2 ? 'majordome' : 'debat', ctx);
    if (p === 'majordome') return soulever(e, ctx);
    if (p === 'cloche') return passer(e, 'debat', ctx);
    if (p === 'accusation') return juger(e, ctx);
    if (p === 'revelation') { regler(e, ctx); return passer(e, 'resultat', ctx); }
    if (e.manche >= MANCHES) { e.phase = 'fin'; e.faits = {}; return; }
    diner(e, ctx);
  },
  vue(e, id, ctx) {
    const p = e.phase, rev = ['revelation', 'resultat', 'fin'].includes(p);
    const v = { phase: p, manche: e.manche, manches: MANCHES, service: e.service, minuit: e.manche === MANCHES, nf: e.nf || 1, reste: p === 'fin' ? null : Math.max(0, e.finA - ctx.maintenant), total: p === 'fin' ? null : e.total,
      convives: assis(e, ctx).map((j) => j.id), faits: Object.keys(e.faits), points: e.points, annonce: annonce(e), bilan: p === 'resultat' || p === 'fin' ? e.bilan : null, votes: null, maj: null };
    if (p === 'majordome' || p === 'cloche') v.votes = e.votes; // vote public
    if (['debat', 'majordome', 'cloche', 'accusation'].includes(p)) v.soupcons = e.soupcons || {}; // doigts pointés : publics
    if (e.maj && p !== 'majordome') v.maj = e.maj;
    if (rev && !e.abandon) { v.humain = e.humain; v.accus = e.accus; v.frise = e.gestes[e.humain]; v.gains = e.gains; v.demasque = e.demasque; }
    // Secrets : seulement pour leur propriétaire.
    if (id !== null && e.gestes[id]) {
      v.role = id === e.humain ? 'humain' : 'vampire'; v.voit = !!e.voit[id]; v.choix = (p === 'service' && e.choix[id]) || null;
      v.utilise = e.utilise[id]; v.flairs = e.flairs[id]; v.alertes = e.alertes[id]; v.gestes = e.gestes[id];
      v.accuse = e.accus[id] || null; v.vote = e.votes[id] || null;
    }
    return v;
  },
  robot(v, id, ctx) {
    if (!v.role) return null;
    const autres = v.convives.filter((c) => c !== id); if (!autres.length) return null;
    const fort = ctx.alea() < ctx.niveau, hasard = () => ctx.choisir(autres), fait = v.faits.includes(id), h = v.role === 'humain';
    const alea = () => ctx.alea();
    const ech = v.gestes.find((g) => g.verre === 'echange'), piege = ech && autres.includes(ech.cible) ? ech.cible : null;
    if (v.phase === 'service' && !fait) {
      const ch = v.choix || { cibles: [], verre: null }, deja = ch.cibles || [], libres = autres.filter((c) => !deja.includes(c));
      const dispo = VERRES.filter((x) => x === 'lever' || !v.utilise[x]);
      if (!libres.length) return { t: 'service', verre: ch.verre || 'lever' };
      if (!fort) return { t: 'service', cible: ctx.choisir(libres), verre: ch.verre || ctx.choisir(dispo) };
      const vus = v.flairs.map((f) => f.cible), neufs = libres.filter((c) => !vus.includes(c));
      let verre = ch.verre || 'lever';
      if (h && !ch.verre) verre = v.service === 2 && dispo.includes('echange') ? 'echange' : v.service === 1 ? (ctx.alea() < 0.5 ? 'plante' : 'lever') : dispo.includes('plante') ? 'plante' : dispo.includes('echange') ? 'echange' : 'lever';
      return { t: 'service', cible: neufs.length ? ctx.choisir(neufs) : ctx.choisir(libres), verre };
    }
    // Les votes suivent les indices visibles ; erreur de lecture : 75 % au niveau 0 (il se précipite), 15 % au niveau 1.
    const rate = () => ctx.alea() < 0.15 + 0.6 * (1 - ctx.niveau);
    const doigt = v.soupcons ? v.soupcons[id] : null;
    if (v.phase === 'debat') {
      if (h && !doigt) return { t: 'soupcon', cible: fort && piege ? piege : hasard() }; // l'humain accuse en public : du bluff
      if (!h) {
        const s = suspect(v, id, alea);
        if (!doigt && s && s.propre) return { t: 'soupcon', cible: rate() ? hasard() : s.c };
        if (doigt && s && s.sur && doigt !== s.c) return { t: 'soupcon', cible: s.c };
        if (!doigt && !(s && s.propre) && ctx.alea() < 0.1 * (1 - ctx.niveau)) return { t: 'soupcon', cible: hasard() };
      }
      if (!fait && v.total - v.reste > 5000 && ctx.alea() < 0.2) return { t: 'pret' };
      return null;
    }
    if (v.phase === 'majordome' && !v.vote) {
      if (h) return { t: 'majordome', cible: fort && piege ? piege : hasard() };
      const s = suspect(v, id, alea);
      return { t: 'majordome', cible: s && !rate() ? s.c : hasard() };
    }
    if (v.phase === 'accusation' && !fait) {
      if (h) return { t: 'accuse', cible: piege || hasard(), mise: 'crocs' }; // ne compte pas : du bluff
      const s = suspect(v, id, alea);
      if (!s || rate()) return { t: 'accuse', cible: hasard(), mise: ctx.alea() < 0.5 * (1 - ctx.niveau) ? 'crocs' : 'nez' };
      return { t: 'accuse', cible: s.c, mise: s.sur && ctx.alea() < 0.3 + 0.7 * ctx.niveau ? 'crocs' : 'nez' };
    }
    return null;
  },
  fini: (e) => e.phase === 'fin',
  scores(e, ctx) { const s = {}; for (const j of ctx.joueurs) s[j.id] = e.points[j.id] || 0; return s; },
  depart(e, id, ctx) {
    if (id === e.humain && TABLE.includes(e.phase)) {
      e.abandon = true; e.gains = null;
      e.bilan = { manche: e.manche, titre: 'L’humain a filé par la fenêtre', rappel: { q: 'Qui était l’humain ?', r: nom(e, id) + ', parti avant le dessert' }, lignes: ctx.joueurs.map((j) => ligneVide(e, j.id, 'dîner interrompu')) };
      return passer(e, 'resultat', ctx);
    }
    if (e.phase !== 'fin') tous(e, ctx);
  },
};