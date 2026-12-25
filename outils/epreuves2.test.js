// La deuxième série d'épreuves : leurs règles (public/epreuves2.js), ce que le PC accepte et leur équilibre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E, compterMoutons, crepes, sauter } from '../lib/epreuves2-robots.js';
import { DEFIS } from '../lib/defis.js';
import { GESTES } from '../lib/gestes.js';
import { profilVierge } from '../lib/memoire.js';
import { courEntiere, moy, standEntier } from './epreuves2-mesures.js';

const GRAINES = Array.from({ length: 40 }, (_, i) => 1 + i * 7919), net = (x) => JSON.parse(JSON.stringify(x)), fois = (n, f) => Array.from({ length: n }, f), FAMS = ['tir', 'crepe', 'liane', 'moutons', 'peinture'];
function table(fam, n = 3) { const joueurs = fois(n, (_, i) => ({ id: i + 1, nom: 'J' + (i + 1), profil: profilVierge() })), s = { joueurs, defi: { social: false, manche: 1, total: 1 }, debutDefi: 0 }; return { s, d: DEFIS[fam].creer(s, joueurs[0]) }; }

test('la même graine donne la même épreuve à tous les écrans', () => {
  for (const g of GRAINES.slice(0, 8)) for (const p of [0, 1, 2]) for (const f of [() => E.cibles(E.galerie(g, 5, p), 12.3), () => E.passages(g, 40, p), () => E.troupeau(g, p), () => E.pots(g, 5)]) assert.deepEqual(net(f()), net(f()));
});

test('le stand : la cible est au premier qui la touche, elle se relève, et la mouffette coûte', () => {
  const D = DEFIS.tir, { s, d } = table('tir'), G = D.stand(d), tire = (id, i, t) => { d.horloge = t; return !!D.geste(s, d, id, { i }); }, vue = (quoi, t) => E.cibles(G, t).find((c) => c.quoi === quoi && c.x > 20 && c.x < 140);
  const c = vue('canard', 5); assert.ok(tire(1, c.i, 5)); assert.ok(!tire(2, c.i, 5.2), 'déjà tombée'); assert.deepEqual([d.public.points[1], d.public.points[2] || 0], [10, 0]); assert.ok(!tire(1, vue('canard', 5.2).i, 5.2), 'la carabine recharge');
  const r = E.cibles(G, 8.3).find((x) => x.i === c.i); if (r) assert.ok(tire(2, c.i, 8.3), 'elle s’est relevée'); assert.ok(!tire(3, 999999, 9)); for (const i of ['0', 1.5, null, undefined]) assert.ok(!tire(3, i, 11));
  assert.ok(!tire(3, 6000, 14.5), 'le canard d’or est passé'); assert.ok(tire(3, 6001, 22)); assert.equal(d.public.points[3], 40); assert.ok(!tire(2, 6001, 22.4));
  let t = 24, m; while (!(m = vue('mouffette', t))) t += 0.5; assert.ok(tire(3, m.i, t)); assert.equal(d.public.points[3], 25); assert.ok(d.quand[3] < 23000, 'une mouffette ne compte pas comme un progrès');
  for (const g of GRAINES) for (const n of [2, 12]) for (const q of [0, 7, 21.5, 39]) { const l = E.cibles(E.galerie(g, n, 2), q); assert.equal(new Set(l.map((x) => x.i)).size, l.length, 'deux cibles au même numéro'); assert.ok(l.filter((x) => x.quoi === 'canard').length >= 6); }
});

test('la crêpe : dorée, lancée, rattrapée, servie ; à côté de la poêle, elle est perdue', () => {
  const jouer = (p, suit) => { const C = E.poele(7, 0); let s = 0, x = 0; const vus = []; while (s < 12 && !vus.includes('servie') && !vus.includes('perdue')) { if (C.etat === 'cuit' && C.c[C.face] >= 1) C.lancer(s, p); x = C.etat === 'vole' && suit ? C.saut.vers : 0; const q = C.avancer(s, 0.02, x); if (q) vus.push(q); s += 0.02; } return [C, vus]; };
  const [bas] = jouer(0.1, true), [haut] = jouer(0.95, true), [rate, vus] = jouer(0.95, false); assert.equal(bas.points, 20); assert.equal(haut.points, 44); assert.ok(vus.includes('perdue')); assert.equal(rate.points, 0);
  assert.equal(E.noteFace(1), 10); assert.equal(E.noteFace(0.3), 0); assert.equal(E.noteFace(2), 0); assert.equal(E.poele(7, 0).lancer(0, 1), null, 'crue, elle ne se lance pas');
});

test('la liane : en l’air au passage, et elle passe vraiment sous les pieds à cet instant', () => {
  for (const g of GRAINES) for (const p of [0, 1, 2]) { const T = E.passages(g, 40, p); assert.ok(T.length > 22); T.forEach((x, i) => { assert.ok(Math.abs(E.angleLiane(T, x.t) - i) < 1e-6); if (i) assert.ok(x.t - T[i - 1].t > E.LIANE.air + E.LIANE.sol + 0.05, 'impossible d’enchaîner les deux sauts : ' + (x.t - T[i - 1].t)); }); for (let s = 0, a = -9; s < 40; s += 0.05) { const b = E.angleLiane(T, s); assert.ok(b >= a - 1e-9, 'la liane recule'); a = b; } }
  const J = E.sauteur(3, 40, 0), R = E.LIANE.retard, t = J.T[0].t; J.sauter(t - 0.23); assert.equal(J.avancer(t), null, 'on attend le retard du doigt'); assert.equal(J.avancer(t + R), 'mieux'); assert.equal(J.points, 8); const u = J.T[1].t; J.sauter(u - 0.42); assert.equal(J.avancer(u + R), 'bien'); assert.equal(J.avancer(J.T[2].t + R), 'fauche'); assert.equal(J.points, 3); assert.ok(!J.sauter(J.T[2].t + 0.5), 'par terre');
  const K = E.sauteur(3, 40, 0), v = K.T[0].t; K.sauter(v + 0.05); assert.equal(K.avancer(v + R), 'bien', 'un doigt en retard d’un vingtième de seconde est pardonné'); K.sauter(v + 0.05 + E.LIANE.air); assert.equal(K.sauts, 1); K.avancer(v + 0.05 + E.LIANE.air + E.LIANE.sol + 0.01); assert.equal(K.sauts, 2, 'le saut demandé trop tôt part à l’atterrissage');
});

test('la liane : après une chute, on a toujours le temps de se relever et de sauter avant de pouvoir retomber', () => {
  for (const g of GRAINES) for (const p of [0, 1, 2]) {
    const J = E.sauteur(g, 40, p); let tombe = null, chutes = 0; for (let s = 0; s < 41; s += 0.01) { const q = J.avancer(s); if (q !== 'fauche') continue; const t = J.T[J.k - 1].t; if (tombe !== null) { assert.ok(t - tombe > E.LIANE.chute + 0.6, `deux chutes en ${t - tombe} s`); assert.ok(J.T.some((x) => x.t > tombe + E.LIANE.chute && x.t < t), 'un passage pour rien avant'); } tombe = t; chutes++; } assert.ok(chutes > 5);
  }
  const J = E.sauteur(3, 40, 0), R = E.LIANE.retard; J.avancer(J.T[0].t + R); assert.equal(J.chutes, 1); let k = 1; while (J.T[k].t < J.T[0].t + E.LIANE.chute) assert.equal(J.avancer(J.T[k++].t + R), 'passe'); J.points = 20; J.sauter(J.T[k].t - 0.2); assert.equal(J.avancer(J.T[k].t + R), 'mieux', 'le passage gratuit peut rapporter'); assert.equal(J.avancer(J.T[k + 1].t + R), 'fauche', 'il ne protège qu’une fois');
});

test('la liane ne se joue qu’en levant le téléphone', () => {
  assert.equal(DEFIS.liane.mouvement, true); const code = readFileSync(new URL('../public/epreuves2-jeu.js', import.meta.url), 'utf8'), m = code.slice(code.indexOf('M.liane = function'), code.indexOf('V.liane = function')); assert.ok(m.includes('Capteurs.leve = sauter')); assert.ok(!/doigt\([^)]*sauter/.test(m)); assert.ok(!/ou touche|au doigt/.test(DEFIS.liane.consigne));
});

test('la liane accélère et ralentit vraiment, sans à-coup', () => {
  for (const g of GRAINES) { const T = E.passages(g, 40, 0), w = []; for (let i = 1; i < 2000; i++) w.push((T.angles[i] - T.angles[i - 1]) / E.LIANE.pas); const v = w.slice(300); assert.ok(Math.max(...v) / Math.min(...v) > 1.8, 'elle varie trop peu'); for (let i = 1; i < w.length; i++) assert.ok(Math.abs(w[i] - w[i - 1]) < 0.06, 'elle saute d’une vitesse à l’autre'); assert.ok(T.allures.some((a) => a.genre === 'vite') && T.allures.some((a) => a.genre === 'lent')); }
});

test('le boost : plus vite, trait plus fin, et une jauge qui se vide puis se recharge', () => {
  const G = E.grille(), R = { x: 10, y: 27, a: 0 }, S = { x: 10, y: 27, a: 0 }, peint = (fin) => { const g = E.grille(); E.trainee(g, 20, 27, 31, 27, 1, null, fin); return E.compter(g)[1]; }; for (let i = 0; i < 20; i++) { E.rouler(R, G, 1, null, 0.05, 0, true); E.rouler(S, G, 1, null, 0.05, 0, false); }
  assert.ok((R.x - 10) / (S.x - 10) > 1.6); assert.ok(R.jauge < 0.5 && S.jauge === 1); assert.ok(peint(true) < peint(false) * 0.7); for (let i = 0; i < 30; i++) E.rouler(R, G, 1, null, 0.05, 0, true); assert.ok(!R.boost, 'vide'); for (let i = 0; i < 120; i++) E.rouler(R, G, 1, null, 0.05, 0, false); assert.equal(R.jauge, 1);
});

test('le barbouillage : aucune place de départ ne vaut mieux qu’une autre', () => {
  for (const n of [2, 4]) { const r = fois(40, () => courEntiere(Array(n).fill(0.5)).points), m = r[0].map((_, i) => moy(r.map((p) => p[i]))); assert.ok(Math.max(...m) / Math.min(...m) < 1.35, `${n} : ${m.map(Math.round)}`); }
});

test('les moutons : le compte est bon, et chaque manche va nettement plus vite', () => {
  const rythme = [0, 1, 2].map((p) => moy(GRAINES.map((g) => { const T = E.troupeau(g, p).betes; return T.length / (T[T.length - 1].t - T[0].t); }))); assert.ok(rythme[1] / rythme[0] > 1.4 && rythme[2] / rythme[0] > 2, rythme.join());
  for (const g of GRAINES) for (const p of [0, 1, 2]) { const T = E.troupeau(g, p); assert.equal(T.betes.filter((b) => b.quoi === 'blanc').length, T.bon); assert.ok(T.bon >= 8 && T.fin < 24); assert.ok(T.betes.some((b) => b.quoi === 'noir')); assert.ok(T.betes.some((b) => b.quoi === 'loup')); assert.equal(T.betes.some((b) => b.quoi === 'peureux'), p >= 1, 'les peureux arrivent à la deuxième manche'); assert.ok(T.betes.every((b) => b.t + b.d < T.fin)); }
  const D = DEFIS.moutons, { s, d } = table('moutons', 4), b = d.secret.bon, f = d.secret.fin * 1000, reps = { 1: { n: b, t: f + 900 }, 2: { n: b, t: f + 4000 }, 3: { n: b - 2, t: f }, 4: { n: b + 30, t: f } }, notes = [1, 2, 3, 4].map((i) => D.perf(reps[i], d)); assert.ok(notes[0] > notes[1] && notes[1] > notes[2] && notes[2] > notes[3]); assert.equal(notes[3], 0); const r = D.juger(s, d, reps); assert.equal(r.revele.n, b); assert.ok(r.lignes[1].ok && !r.lignes[3].ok);
});

test('le barbouillage : la grille du PC et celle des écrans restent les mêmes, boucles et pots compris', () => {
  const D = DEFIS.peinture, { s, d } = table('peinture', 3), G = E.grille(d.public.grille), ou = {}; let pots = 0, boucles = 0;
  for (const P of [d.P[0]]) assert.ok(P.t > 0);
  for (let t = 0.1; t < 40; t += 0.1) for (const j of s.joueurs) {
    d.horloge = t; const a = t * 0.8 + j.id * 2, p = d.P[0], v = j.id === 1 && t > p.t && t < p.t + 1 ? [p.x, p.y, 0, 0, 0] : [48 + Math.cos(a) * (12 + j.id * 6), 27 + Math.sin(a) * (8 + j.id * 4), 0, 0, t % 5 < 1.5 ? 1 : 0], w = D.recoit(s, d, j.id, v); assert.ok(w.length === 5 && w.every((x) => typeof x === 'number' && isFinite(x)));
    if (w[3]) pots++; boucles += E.barbouiller(G, ...(ou[j.id] || w).slice(0, 2), w[0], w[1], d.public.rangs[j.id] + 1, w[3] > 0, null, w[4] > 0).length; ou[j.id] = w;
  }
  assert.ok(pots > 0 && boucles > 0, `${pots} pots, ${boucles} carreaux en boucle`); const ecart = G.reduce((n, k, i) => n + (k !== d.G[i] ? 1 : 0), 0); assert.ok(ecart <= 4, ecart + ' carreaux d’écart'); assert.deepEqual(net(E.grille(E.ecrireGrille(d.G))), net(d.G));
  d.horloge = 45; assert.equal(D.recoit(s, d, 1, [1, 1, 0]), null, 'la cour est fermée'); assert.equal(D.recoit(s, d, 99, [1, 1, 0]), null, 'un inconnu');
});

test('une boucle fermée se remplit, pas une zone ouverte ni un coin contre le mur', () => {
  const tour = (l) => { const G = E.grille(); let [x, y] = l[0]; for (const [a, b] of l.slice(1)) while (Math.hypot(a - x, b - y) > 0.5) { const d = Math.min(1, Math.hypot(a - x, b - y)), q = Math.atan2(b - y, a - x), X = x + Math.cos(q) * d, Y = y + Math.sin(q) * d; E.trainee(G, x, y, X, Y, 1); x = X; y = Y; } return E.remplirBoucle(G, 1).length; };
  assert.ok(tour([[30, 12], [60, 12], [60, 40], [30, 40], [30, 12]]) > 60); assert.equal(tour([[30, 12], [60, 12], [60, 40], [30, 40]]), 0); assert.equal(tour([[2, 30], [30, 30], [30, 2]]), 0);
});

test('le PC refuse ce qui n’a pas de sens', () => {
  const faux = [{}, { n: 'dix' }, { n: NaN, k: 1, r: 1, t: 1, b: 1, p: 1, c: 1, ms: 1 }, { n: null }]; for (const fam of ['crepe', 'liane', 'moutons']) { const { d } = table(fam); for (const r of faux) assert.equal(DEFIS[fam].lire(r, d, 1), null, fam); }
  assert.equal(DEFIS.crepe.lire({ n: 400, k: 2, r: 0, ms: 9 }, table('crepe').d, 1), null, 'plus de 44 points par crêpe'); assert.equal(DEFIS.liane.lire({ n: 300, b: 3, p: 1, c: 0, ms: 9 }, table('liane').d, 1), null);
});

test('les robots jouent la vraie partie, et leur dernier geste est leur résultat', () => {
  for (const [fam, jouer, champ] of [['crepe', crepes, 3], ['liane', sauter, 2]]) for (const a of [0.2, 0.9]) { const { d } = table(fam), r = jouer(d.public.graine, 0, d.public.secondes, a), x = GESTES[fam].geste(r, d, 'b1', d.public.secondes * 1000); assert.equal(x[champ], r.n, fam); assert.ok(x.every((v) => Math.abs(v) <= 1000)); assert.ok(DEFIS[fam].lire(r, d, 'b1'), fam); }
});

test('équilibre : l’adresse paie, le hasard non, et le risque vaut son gain pour une main moyenne', () => {
  const note = (jouer, a, o) => moy([0, 1, 2, 3].map(() => moy(GRAINES.map((g) => jouer(g, 0, 40, a, o).n))));
  for (const jouer of [crepes, sauter]) assert.ok(note(jouer, 0.85) > note(jouer, 0.25) * 1.15, jouer.name); assert.ok(note(sauter, 0.5, { partout: true }) < note(sauter, 0.5) * 0.2, 'sauter sans arrêt paie'); assert.equal(note(sauter, 0.5, { dort: true }), 0);
  const [bas, moyen, haut] = [0, 1, 2].map((h) => note(crepes, 0.5, { haut: h })); assert.ok(haut / bas > 0.8 && haut / bas < 1.2 && moyen / bas < 1.3, [bas, moyen, haut].join()); assert.ok(note(crepes, 0.2, { haut: 2 }) < note(crepes, 0.2, { haut: 0 }), 'une main maladroite ferait mieux de rester sage'); assert.ok(note(crepes, 0.9, { haut: 2 }) > note(crepes, 0.9, { haut: 0 }));
  const stand = fois(60, () => standEntier([0.5, 0.5, 0.5, 0.5], 0, [{ aveugle: true }, {}, {}, {}]).points); assert.ok(moy(stand.map((p) => p[0])) < moy(stand.map((p) => p[1])) * 0.7, 'tirer sur tout paie');
  const saute = (o) => moy(fois(24, () => { const p = courEntiere([0.5, 0.5, 0.5, 0.5], 0, [{ boost: o }, { boost: 'jamais' }, { boost: o }, { boost: 'jamais' }]).points; return p[0] + p[2] - p[1] - p[3]; })) / 2; assert.ok(Math.abs(saute('toujours')) < 90, 'le boost paie trop, ou coûte trop');
  const cour = fois(12, () => courEntiere([0.5, 0.5], 0, [{ aveugle: true }, {}]).points); assert.ok(moy(cour.map((p) => p[1])) > moy(cour.map((p) => p[0])), 'rouler au hasard paie');
  const T = E.troupeau(5, 2); assert.ok(moy(fois(300, () => Math.abs(compterMoutons(T, 0.9, 2) - T.bon))) < moy(fois(300, () => Math.abs(compterMoutons(T, 0.1, 2) - T.bon))));
});

test('chaque épreuve a sa manette, sa scène, sa démonstration et son icône, et rien n’est caché en mode social', () => {
  const lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), code = lire('epreuves2-jeu.js'), page = lire('index.html');
  for (const f of FAMS) { for (const x of ['M.', 'V.', 'DEMOS.']) assert.ok(code.includes(`${x}${f} = function`), x + f); assert.ok(new RegExp(`\\b${f}: \\['`).test(lire('outils.js')), f); } for (const f of ['epreuves2.js', 'epreuves2-dessin.js', 'epreuves2-jeu.js']) assert.ok(page.includes(f)); assert.ok(page.indexOf('epreuves-jeu.js') < page.indexOf('epreuves2.js'));
  const caches = [...lire('social.css').matchAll(/([^{}]+)\{[^}]*display:\s*none[^}]*\}/g)].flatMap((m) => [...m[1].matchAll(/\.commande \.([\w-]+)(?=\s*(?:,|$))/g)].map((x) => x[1])); for (const m of code.matchAll(/'\.(ep-[\w-]+)'|classList\.(?:add|toggle)\('([\w-]+)'/g)) assert.ok(!caches.includes(m[1] || m[2]));
});
