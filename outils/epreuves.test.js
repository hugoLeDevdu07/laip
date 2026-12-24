// Les cinq épreuves de la nuit : leurs règles (public/epreuves.js), ce que le PC accepte et leur équilibre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { E, pecher, servir, voler } from '../lib/epreuves-robots.js';
import { DEFIS } from '../lib/defis.js';
import { GESTES } from '../lib/gestes.js';
import { profilVierge } from '../lib/memoire.js';

const GRAINES = Array.from({ length: 40 }, (_, i) => 1 + i * 7919), moy = (t) => t.reduce((a, b) => a + b, 0) / t.length, net = (x) => JSON.parse(JSON.stringify(x));
function table(fam, n = 3) { const joueurs = Array.from({ length: n }, (_, i) => ({ id: i + 1, nom: 'J' + (i + 1), profil: profilVierge() })), s = { joueurs, defi: { social: false, manche: 1, total: 1 }, debutDefi: 0 }; return { s, d: DEFIS[fam].creer(s, joueurs[0]) }; }

test('la même graine donne la même épreuve à tous les écrans', () => {
  for (const g of GRAINES.slice(0, 8)) for (const p of [0, 1, 2]) for (const f of [() => E.ile(g, 5, p).caches, () => E.prises(g, p), () => E.commandes(g, p), () => E.ciel(g, 30, p), () => E.gobelets(g, p)]) assert.deepEqual(net(f()), net(f()));
});

test('l’île : cachettes sur le sable, espacées, et le premier trou fini l’emporte', () => {
  for (const g of GRAINES) { const I = E.ile(g, 12, 2), l = E.enterres(I, {}, 0); assert.equal(l.length, 17); assert.ok(l.every((o) => E.rayon(I.cote, o.x, o.y) < 0.98)); assert.ok(l.every((o, i) => l.every((q, k) => k <= i || Math.hypot(q.x - o.x, q.y - o.y) > 4)), 'deux cachettes se touchent'); assert.ok(E.rayon(I.cote, I.grand.x, I.grand.y) < 0.9); for (let r = 0; r < 12; r++) assert.ok(E.rayon(I.cote, ...E.depart(r, 12)) < 0.8); }
  const D = DEFIS.ile, { s, d } = table('ile'), I = D.carte(d), de = (q) => E.enterres(I, d.public.pris, d.horloge).find((o) => o.quoi === q).i, joue = (id, i, t) => { d.horloge = t; return !!D.geste(s, d, id, { i }); };
  const p = de('piece'); assert.ok(joue(1, p, 3)); assert.ok(!joue(2, p, 3.1), 'déjà prise'); assert.deepEqual([d.public.points[1], d.public.points[2] || 0], [10, 0]);
  assert.ok(!joue(1, de('coffre'), 3.1), 'deux trous dans le même souffle'); assert.ok(!joue(2, -1, 10), 'le grand coffre n’est pas encore là'); assert.ok(!joue(2, 129, 12), 'pas encore sous le sable'); for (const i of ['0', 1.5, null, undefined, 1e9]) assert.ok(!joue(2, i, 13));
  assert.equal(E.enterres(I, d.public.pris, 13).length, I.debut, 'une trouvaille en découvre une autre');
  assert.ok(joue(3, -1, 21)); assert.equal(d.public.points[3], 40); assert.ok(!joue(2, -1, 21.5));
  const b = [...I.caches.keys()].find((i) => I.caches[i].quoi === 'baril' && i < I.debut); if (b !== undefined && !(b in d.public.pris)) { assert.ok(joue(2, b, 30)); assert.equal(d.public.points[2], 0, 'jamais sous zéro'); }
});

test('la pêche : trop tôt, trop tard, méduse, gros poisson', () => {
  const suivre = (L, jusqua) => { let s = 0; const vus = []; while (s < 60) { const q = L.avancer(s); if (q) vus.push(q); if (jusqua(L, s)) return [s, vus]; s += 0.02; } assert.fail('jamais arrivé'); };
  let L = E.ligne(3, 0); assert.equal(L.ferrer(0.5), 'tot'); assert.equal(L.etat, 'fuite');
  L = E.ligne(3, 0); let [s] = suivre(L, (l, t) => l.bouchon(t) === 'plonge'); assert.equal(L.ferrer(s), 'ferre'); assert.equal(L.mouliner(s, 50, 0.02), null, 'on ne mouline pas plus vite que le moulinet');
  for (let i = 0; i < 300 && L.etat === 'mouline'; i++) { s += 0.02; L.avancer(s); L.mouliner(s, 1, 0.02); } assert.deepEqual([L.points, L.n], [10, 1]);
  const avec = (quoi) => { const g = GRAINES.find((x) => E.prises(x, 0)[1].quoi === quoi), l = E.ligne(g, 0); l.k = 1; l.prise = l.suite[1]; return l; };
  L = avec('meduse'); const [, vus] = suivre(L, (l) => l.k === 2); assert.ok(vus.includes('evitee')); assert.equal(L.points, 0);
  L = avec('meduse'); L.points = 50; [s] = suivre(L, (l, t) => l.bouchon(t) === 'plonge'); assert.equal(L.ferrer(s), 'meduse'); assert.equal(L.points, 30);
  L = avec('gros'); [s] = suivre(L, (l, t) => l.bouchon(t) === 'plonge'); L.ferrer(s); let fin = null; for (let i = 0; i < 500 && !fin; i++) { s += 0.02; L.avancer(s); const q = L.mouliner(s, 1, 0.02); if (q) fin = q; } assert.equal(fin, 'casse', 'mouliner sans lâcher casse la ligne');
});

test('la pression : droit ça mousse, penché ça déborde, bien fait ça vaut 30', () => {
  const c = { v: 0, trait: 0.7, teinte: 0 }, remplir = (angle, trait = 0.68) => { const V = E.verre(c, 0); for (let i = 0; i < 900 && V.n < trait; i++) V.verser(0.02, true, typeof angle === 'function' ? angle(V) : angle); for (let i = 0; i < 10; i++) V.verser(0.02, false, 0); return V; };
  const droit = remplir(0), couche = remplir(45), bien = remplir((V) => (V.n < 0.35 ? 38 : 38 * Math.max(0, (0.72 - V.n) / 0.37))); assert.equal(E.verre(c, 0).note(), 0, 'un verre vide ne vaut rien');
  assert.ok(droit.m > 0.2 && droit.note() < 26, 'droit : ' + droit.note()); assert.ok(couche.perdu > 0.03, 'couché : rien ne déborde'); assert.ok(bien.note() >= 26, 'bien versé : ' + bien.note()); for (const V of [droit, couche, bien]) assert.ok(V.note() >= 0 && V.note() <= 30);
});

test('les montgolfières : chaque route se passe, et le ballon reste dans le ciel', () => {
  for (const g of GRAINES) for (const p of [0, 2]) { const O = E.ciel(g, 30, p); for (const o of O.filter((x) => x.quoi !== 'nuage')) for (const n of O.filter((x) => x.quoi === 'nuage')) { const dx = (o.x - n.x) * 1.78, dy = o.y - n.y, r = E.CIEL.rayon * 0.8; assert.ok(Math.pow(dx / (n.l + r), 2) + Math.pow(dy / (0.052 + r), 2) >= 1, `graine ${g} : un butin dans un nuage`); } }
  for (const feu of [0, 1]) { const B = E.ballon(5, 30, 0); for (let t = 0; t < 30; t += 0.02) { B.avancer(t, 0.02, feu); assert.ok(B.y >= 0.07 && B.y <= 0.93 && B.points >= 0); } }
});

test('le bonneteau : ce que montre l’écran finit bien sur la bonne lettre', () => {
  const places = new Set(); for (const g of GRAINES) for (const p of [0, 1, 2]) { const G = E.gobelets(g, p), A = E.gobeletsA(G, G.fin + 1); assert.equal(G.n, p ? 4 : 3); assert.equal(A[G.ou].x, G.bonne); assert.deepEqual(net(A.map((x) => x.x)).sort(), Array.from({ length: G.n }, (_, i) => i)); if (!p) places.add(G.bonne); assert.ok(E.gobeletsA(G, 0).every((x, i) => x.x === i && x.z === 0)); }
  assert.equal(places.size, 3, 'toutes les places sortent');
});

test('le PC refuse ce qui n’a pas de sens', () => {
  const faux = [{}, { n: 'dix' }, { n: NaN, k: 1, v: 1, c: 1, r: 1, ms: 1 }, { n: null }]; for (const fam of ['peche', 'biere', 'ballon', 'gobelets']) { const { d } = table(fam); for (const r of faux) if (!(fam === 'gobelets' && Number.isInteger(r.c))) assert.equal(DEFIS[fam].lire(r, d, 1), null, fam); }
  const b = table('biere').d; assert.equal(DEFIS.biere.lire({ n: 300, v: 2, ms: 9 }, b, 1), null, 'plus de 30 points par verre'); assert.equal(DEFIS.gobelets.lire({ c: 5 }, table('gobelets').d, 1), null);
});

test('les robots jouent la vraie partie, et leur dernier geste est leur résultat', () => {
  for (const [fam, jouer, champ] of [['peche', pecher, 3], ['biere', servir, 4], ['ballon', voler, 1]]) for (const a of [0.2, 0.9]) { const { d } = table(fam), r = jouer(d.public.graine, 0, d.public.secondes, a), fin = d.public.secondes * 1000, x = GESTES[fam].geste(r, d, 'b1', fin); assert.equal(x[champ], r.n, fam); assert.ok(DEFIS[fam].lire(r, d, 'b1'), fam); }
});

test('équilibre : l’adresse paie, les pièges coûtent, et le risque vaut son gain pour une main moyenne', () => {
  const note = (jouer, s, a, o) => moy(GRAINES.map((g) => jouer(g, 0, s, a, o).n));
  for (const [jouer, s] of [[pecher, 40], [servir, 40], [voler, 30]]) assert.ok(note(jouer, s, 0.85) > note(jouer, s, 0.25) * 1.15, jouer.name);
  const fente = moy([0, 1, 2].map(() => note(voler, 30, 0.5, { prudent: 0 }))), large = moy([0, 1, 2].map(() => note(voler, 30, 0.5, { prudent: 1 }))); assert.ok(fente / large > 0.75 && fente / large < 1.3, `fente ${fente}, route large ${large}`);
  assert.equal(E.ENFOUIS.baril.points, -E.ENFOUIS.piece.points);
});

test('aucune classe des manettes n’est cachée par le mode social', async () => {
  const { readFileSync } = await import('node:fs'), lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), code = lire('epreuves-jeu.js'), caches = [...lire('social.css').matchAll(/([^{}]+)\{[^}]*display:\s*none[^}]*\}/g)].flatMap((m) => [...m[1].matchAll(/\.commande \.([\w-]+)(?=\s*(?:,|$))/g)].map((x) => x[1]));
  assert.ok(caches.includes('chaud')); const poses = [...code.matchAll(/toggle\('([\w-]+)'/g)].map((m) => m[1]); assert.ok(poses.length > 3); for (const c of poses) assert.ok(!caches.includes(c), c + ' disparaît quand la télé est allumée');
});

test('le bonneteau : chaque manche va nettement plus vite que la précédente, et reste visible à l’écran', () => {
  const rythme = (p) => { const x = GRAINES.map((g) => { const t = E.gobelets(g, p).tours; return (t[t.length - 1].t - t[0].t) / (t.length - 1); }); return x.reduce((a, b) => a + b) / x.length; }, [a, b, c] = [0, 1, 2].map(rythme);
  assert.ok(a > 0.6 && a < 0.7, 'la première manche ne change pas : ' + a); assert.ok(a / b > 1.4 && a / c > 2, [a, b, c].join());
  for (const g of GRAINES) assert.ok(E.gobelets(g, 2).tours.every((o) => o.d > 0.18), 'moins de 11 images par échange'); assert.ok(E.gobelets(1, 2).fin < 8);
});
