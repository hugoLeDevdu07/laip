// La troisième série d'épreuves : leurs règles (public/epreuves3.js), ce que le PC accepte et leur équilibre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E, danser, degainer, monter, photographier } from '../lib/epreuves3-robots.js';
import { DEFIS } from '../lib/defis.js';
import { GESTES } from '../lib/gestes.js';
import { profilVierge } from '../lib/memoire.js';
import { courEntiere3, moy } from './epreuves3-mesures.js';

const GRAINES = Array.from({ length: 40 }, (_, i) => 1 + i * 7919), net = (x) => JSON.parse(JSON.stringify(x)), fois = (n, f) => Array.from({ length: n }, f), FAMS = ['photo', 'bal', 'gateau', 'poules', 'degaine'], lirePage = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
function table(fam, n = 3) { const joueurs = fois(n, (_, i) => ({ id: i + 1, nom: 'J' + (i + 1), profil: profilVierge() })), s = { joueurs, defi: { social: false, manche: 1, total: 1 }, debutDefi: 0 }; return { s, d: DEFIS[fam].creer(s, joueurs[0]) }; }

test('la même graine donne la même épreuve à tous les écrans', () => {
  for (const g of GRAINES.slice(0, 8)) for (const p of [0, 1, 2]) for (const f of [() => E.classe(g, 40, p), () => E.bal(g, 40, p), () => E.duels(g, p), () => E.basseCour(g, 5), () => E.promener(g, 3, [0, -1, 40, 25, 2, 7], 9.3, p)]) assert.deepEqual(net(f()), net(f()));
});

test('la photo : assez de bons moments pour tout l’appareil, jamais de photo parfaite entre deux, et ils raccourcissent', () => {
  for (const g of GRAINES) for (const p of [0, 1, 2]) {
    const T = E.classe(g, 40, p); assert.ok(T.bons.length >= E.PHOTO.film, T.bons.length + ' bons moments'); for (const [a, b] of T.bons) { assert.ok(b - a > 0.28, 'trop court pour un humain : ' + (b - a)); assert.equal(E.sages(T, (a + b) / 2), T.N); } const l = T.bons.map(([a, b]) => b - a); assert.ok(l[0] > l[l.length - 1] * 1.3);
    let parfait = 0; for (let s = 0; s < 40; s += 0.02) if (E.sages(T, s) === T.N && !T.bons.some(([a, b]) => s >= a - 0.03 && s <= b + 0.03)) parfait += 0.02; assert.ok(parfait < 0.3, `${parfait} s de grâce hors des bons moments`);
  }
  const A = E.photographe(3, 40, 0), m = (A.T.bons[0][0] + A.T.bons[0][1]) / 2, p = A.declencher(m); assert.equal(p.points, A.T.N + 10); assert.equal(A.declencher(m + 0.5), null, 'il se réarme'); for (let i = 0; i < 20; i++) A.declencher(m + 2 + i * 1.5); assert.equal(A.film, 0); assert.equal(A.declencher(39.9), null, 'plus de pellicule');
});

test('le bal : la statue suit toujours la danse, et le téléphone a le temps de s’arrêter', () => {
  for (const g of GRAINES) for (const p of [0, 1, 2]) { const L = E.bal(g, 40, p); L.forEach((o, i) => { assert.equal(o.quoi, i % 2 ? 'statue' : 'danse'); assert.ok(o.d > 1.2, o.d + ' s'); if (i) assert.ok(Math.abs(o.t - L[i - 1].t - L[i - 1].d) < 1e-6); }); assert.equal(L[L.length - 1].quoi, 'statue'); assert.ok(Math.abs(L[L.length - 1].t + L[L.length - 1].d - 40) < 0.2); }
  const joue = (f) => { const J = E.danseur(5, 40, 0), vus = []; for (let s = 0; s < 40.2; s += 0.02) { const p = J.L[E.phaseBal(J.L, s)], q = J.avancer(s, 0.02, f(p, s - p.t)); if (q) vus.push(q); } return [J, vus]; };
  const [bien, b] = joue((p, e) => (p.quoi === 'danse' || e < 0.3 ? 6 : 0.4)); assert.ok(!b.includes('pris') && b.length === bien.L.length / 2); assert.equal(joue(() => 0.4)[0].points, 0, 'une statue sans danse ne vaut rien'); assert.ok(joue(() => 6)[0].points < bien.points * 0.2); assert.equal(joue((p, e) => (p.quoi === 'danse' ? 6 : e < 1 ? 0.4 : 0.9))[0].chutes, 0, 'une main qui tremble un peu n’est pas attrapée');
});

test('le bal et Midi pile se jouent au capteur seulement, et rien ne vibre pendant une statue', () => {
  const code = lirePage('epreuves3-jeu.js'), part = (f) => code.slice(code.indexOf(`M.${f} = function`), code.indexOf(`V.${f} = function`)); for (const f of ['bal', 'degaine']) assert.equal(DEFIS[f].mouvement, true); assert.ok(part('bal').includes('Capteurs.agite')); assert.ok(!part('bal').includes('Effets.vibrer')); assert.ok(part('degaine').includes('leve()'));
});

test('la vivacité du téléphone : elle monte en dansant et retombe à temps', () => {
  const code = lirePage('outils.js'), i = code.indexOf('var b = Capteurs.bas'); assert.ok(i > 0); const pas = new Function('Capteurs', 'a', 'dt', code.slice(i, code.indexOf('\n', i))), C = { agite: 0 }; let retombe = null, haut = 0;
  for (let t = 0; t < 6; t += 1 / 60) { const danse = t < 3, k = danse ? 7 * Math.sin(t * 15) : 0; pas(C, { x: 0.1 + k, y: 6.9 + k * 0.4, z: 6.9 + 0.15 * Math.sin(t * 60) }, 1 / 60); if (danse && t > 1) haut = Math.max(haut, C.agite); if (!danse && retombe === null && C.agite < E.BAL.seuil) retombe = t - 3; } assert.ok(haut > E.BAL.plein, haut); assert.ok(retombe < 0.5, retombe + ' s'); assert.ok(C.agite < 0.4);
});

test('la pièce montée : pile, à côté, et le premier étage glisse au milieu', () => {
  const poser = (C, s, x) => { C.x = x + C.tangue(s + E.GATEAU.chute); C.lacher(s); const q = C.avancer(s + E.GATEAU.chute + 1e-6, 0.02); C.avancer(s + 2, 0.02); return q; };
  const C = E.patissier(3, 0); assert.equal(poser(C, 1, 0.3), 'pose'); assert.equal(C.etages[0].l, 1); assert.equal(poser(C, 4, C.etages[0].x), 'pile'); assert.equal(C.points, 15); assert.equal(poser(C, 7, C.dessus().x + 0.3), 'pose'); assert.ok(Math.abs(C.dessus().l - 0.7) < 0.01); assert.equal(C.tombes.length, 1); const n = C.etages.length; assert.equal(poser(C, 10, C.dessus().x + 0.9), 'rate'); assert.equal(C.etages.length, n - 2); assert.equal(C.points, C.etages.reduce((a, e) => a + e.v, 0));
  const P = E.patissier(3, 0); for (let i = 0; i < 9; i++) poser(P, 1 + i * 3, P.dessus().x); assert.equal(P.points, 90); assert.equal(P.dessus().l, 1);
});

test('les poules : prises, rentrées, volées, lâchées au choc ; aucune ne se perd', () => {
  const n = 3, F = E.cour(9, n, 0), z = [0, 1, 2].map((i) => E.nid(i, n)); let q = E.promener(9, 4, F.poules[4], 1); let v = F.bouger(0, q[0], q[1], 1); assert.equal(v[0][1], 1); assert.equal(E.portees(F.poules, 0), 1); v = F.bouger(0, z[0].x, z[0].y, 3); assert.equal(F.score(0), 1);
  F.bouger(1, z[0].x, z[0].y, 4); assert.equal(F.score(0), 0); assert.equal(E.portees(F.poules, 1), 1); v = F.bouger(2, z[0].x + 1, z[0].y, 4.2); assert.ok(v.some((x) => x[0] === 101 && x[1] === 2), 'le choc'); assert.equal(E.portees(F.poules, 1), 0); assert.deepEqual(net(F.bouger(1, z[0].x, z[0].y, 4.4)), [], 'sonné');
  F.bouger(0, 5, 5, E.COURSE.or); assert.equal(F.poules[0][0], 0, 'la poule d’or est sortie');
});

test('les poules : les écrans qui suivent les messages voient la même cour que le PC', () => {
  const D = DEFIS.poules, { s, d } = table('poules', 5), l = net(d.public.poules); let vus = 0;
  for (let t = 0.1; t < 40; t += 0.1) for (const j of s.joueurs) { d.horloge = t; const w = GESTES.poules.geste(null, d, j.id, t * 1000, 40000, D, s); if (!w) continue; assert.ok(w.every((x) => typeof x === 'number' && isFinite(x) && Math.abs(x) <= 1000)); assert.equal((w.length - 3) % 7, 0); for (let i = 3; i < w.length; i += 7) if (w[i] < 100) { l[w[i]] = w.slice(i + 1, i + 7); vus++; } }
  assert.ok(vus > 40); assert.deepEqual(l.map((o) => o.slice(0, 2)), net(d.F.poules).map((o) => o.slice(0, 2))); const total = s.joueurs.reduce((a, j) => a + d.F.score(d.public.rangs[j.id]), 0); assert.ok(total > 0 && total <= D.total(d.F));
  d.horloge = 41; assert.equal(D.recoit(s, d, 1, [1, 1, 1]), null, 'la cour est fermée'); d.horloge = 5; assert.equal(D.recoit(s, d, 99, [1, 1, 1]), null, 'un inconnu');
});

test('les poules : aucun enclos ne vaut nettement mieux qu’un autre, et voler vaut mieux que ne jamais voler', () => {
  for (const n of [2, 3, 4]) { const r = fois(50, () => courEntiere3(Array(n).fill(0.5)).points), m = r[0].map((_, i) => moy(r.map((p) => p[i]))); assert.ok(Math.max(...m) / Math.min(...m) < 1.6, `${n} : ${m.map((x) => x.toFixed(1))}`); }
  const r = fois(40, () => courEntiere3([0.5, 0.5, 0.5, 0.5], 0, [{ vole: 'jamais' }, {}, { vole: 'jamais' }, {}]).points); assert.ok(moy(r.map((p) => p[1] + p[3])) > moy(r.map((p) => p[0] + p[2]))); assert.ok(moy(fois(20, () => courEntiere3([0.5, 0.5], 0, [{ immobile: true }, {}]).points[0])) < 1);
});

test('Midi pile : seul « FEU » compte, le plus rapide gagne plus, le dernier compte double', () => {
  for (const g of GRAINES) for (const p of [0, 1, 2]) { const l = E.duels(g, p); assert.equal(l.length, E.MIDI.duels); assert.ok(l[l.length - 1].fin < 44); for (const D of l) { assert.equal(D.mots[D.mots.length - 1].x, 'FEU'); assert.equal(D.mots.filter((m) => m.x === 'FEU').length, 1); D.mots.forEach((m, i) => { if (i) assert.ok(m.t - D.mots[i - 1].t > E.MIDI.mot, 'deux mots à la fois'); }); } assert.ok(l.some((D) => D.mots.length > 1)); }
  const tirer = (quand) => { const J = E.tireur(5, 0), vus = []; for (let s = 0; s < J.L[J.L.length - 1].fin; s += 0.01) { const D = J.L[J.k], q = J.avancer(s, s >= quand(D)); if (q && q !== 'duel') vus.push(q); } return [J, vus]; };
  const [vif] = tirer((D) => D.feu + 0.3), [lent] = tirer((D) => D.feu + 0.9), [avide, a] = tirer((D) => D.mots[0].t + 0.4), [dort] = tirer(() => 1e9); assert.ok(vif.points > lent.points && lent.points > 0); assert.equal(vif.touches, 5); assert.ok(vif.points >= 6 * 19); assert.ok(a.includes('faux') && avide.points < lent.points); assert.equal(dort.points, 0); assert.equal(E.valeurTir(300), 20); assert.equal(E.valeurTir(1400), 3);
  const K = E.tireur(5, 0); assert.equal(K.avancer(1, true), null); assert.equal(K.avancer(K.L[0].feu + 0.2, true), null, 'jamais baissé : pas de tir');
});

test('le PC refuse ce qui n’a pas de sens', () => {
  const faux = [{}, { n: 'dix' }, { n: NaN, k: 1, p: 1, b: 1, c: 1, e: 1, r: 1, f: 1, m: 1, ms: 1 }, { n: null }]; for (const fam of ['photo', 'bal', 'gateau', 'degaine']) { const { d } = table(fam); for (const r of faux) assert.equal(DEFIS[fam].lire(r, d, 1), null, fam); }
  assert.equal(DEFIS.photo.lire({ n: 150, k: 2, p: 2, ms: 9 }), null); assert.equal(DEFIS.gateau.lire({ n: 300, e: 3, p: 1, r: 0, ms: 9 }), null); assert.equal(DEFIS.degaine.lire({ n: 90, b: 2, f: 0, m: 300, ms: 600 }), null); assert.equal(DEFIS.bal.lire({ n: 599, b: 2, c: 0, ms: 9 }), null);
});

test('les robots jouent la vraie partie, et leur dernier geste est leur résultat', () => {
  for (const [fam, jouer, champ] of [['photo', photographier, 1], ['bal', danser, 2], ['gateau', monter, 4]]) for (const a of [0.2, 0.9]) { const { d } = table(fam), r = jouer(d.public.graine, 0, d.public.secondes, a), x = GESTES[fam].geste(r, d, 'b1', 99000); assert.equal(x[champ], r.n, fam); assert.ok(x.every((v) => Math.abs(v) <= 1000)); assert.ok(DEFIS[fam].lire(r, d, 'b1'), fam); }
  for (const a of [0.2, 0.9]) { const { d } = table('degaine'), r = degainer(d.public.graine, 0, a); assert.ok(DEFIS.degaine.lire(r, d, 'b1')); assert.equal(r.film[r.film.length - 1][3], r.n); }
});

test('équilibre : l’adresse paie, jouer sans regarder ne rapporte presque rien', () => {
  const note = (jouer, a, o) => moy(GRAINES.concat(GRAINES).map((g) => jouer(g, 0, 40, a, o).n)), midi = (g, p, s, a, o) => degainer(g, p, a, o);
  for (const [nom, jouer] of [['photo', photographier], ['bal', danser], ['gateau', monter], ['degaine', midi]]) { const [h, m, b] = [0.85, 0.5, 0.2].map((a) => note(jouer, a)); assert.ok(h > m && m > b, `${nom} : ${[h, m, b].map(Math.round)}`); }
  assert.ok(note(photographier, 0.5, { hasard: true }) < note(photographier, 0.2) * 0.65); assert.ok(note(danser, 0.5, { sansArret: true }) < 20); assert.equal(note(danser, 0.5, { fige: true }), 0); assert.ok(note(monter, 0.5, { aveugle: true }) < 15); assert.ok(note(midi, 0.5, { premier: true }) < 15); assert.equal(note(midi, 0.5, { dort: true }), 0);
});

test('chaque épreuve a sa manette, sa scène, sa démonstration et son icône, et rien n’est caché en mode social', () => {
  const code = lirePage('epreuves3-jeu.js'), page = lirePage('index.html'); for (const f of FAMS) { for (const x of ['M.', 'V.', 'DEMOS.']) assert.ok(code.includes(`${x}${f} = function`), x + f); assert.ok(new RegExp(`\\b${f}: \\['`).test(lirePage('outils.js')), f); }
  const ordre = ['epreuves2-jeu.js', 'epreuves3.js', 'epreuves3-dessin.js', 'epreuves3-jeu.js'].map((f) => page.indexOf(f)); assert.ok(ordre.every((x, i) => x > 0 && (!i || x > ordre[i - 1])));
});
