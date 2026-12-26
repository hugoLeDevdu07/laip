// Bowling Comète : la physique d'un lancer, la feuille de score, les gestes d'un bras simulé, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BOULE, lancer, PISTE, triangle } from '../lib/comete-physique.js';
import { complet, cumul, Monde, neuves, provisoire, quillesDe, RANGS, REGLES as R, spares, split, strikes, VOYANT } from '../lib/comete-monde.js';
import { calculer } from '../lib/comete-ouvrier.js';
import { partie, poche } from './comete-mesures.js';
import '../public/comete-geste.js';

const G = globalThis.CometeGeste, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const derouler = (l) => { const d = [0, 0, 0, 0, 0, 0, 0], r = []; l.forEach((x, i) => { d[i % 7] += x; if (i % 7 === 6) r.push(d.map((v) => v / 1000)); }); return r; };

test('la boule : elle file droit, l’effet la fait tourner après l’huile, la rigole la garde', () => {
  const tir = (o) => lancer({ x: 0, a: 0, v: 7.5, e: 0, quilles: [], seule: true, ...o }).passage; assert.ok(Math.abs(tir({})[0]) < 0.002, 'sans effet, elle ne dévie pas');
  const d = tir({ e: 0.5 }), g = tir({ e: -0.5 }); assert.ok(d[0] > 0.1 && Math.abs(d[0] + g[0]) < 0.003, 'effet à droite et à gauche, en miroir : ' + d[0]); assert.ok(tir({ e: 0.3 })[0] < d[0] && d[1] > 0.02, 'plus d’effet, plus de courbe');
  assert.ok(Math.abs(tir({ a: 0.02 })[0] - 0.02 * PISTE.long) < 0.02, 'elle suit la flèche'); const r = lancer({ x: 0.3, a: 0.05, v: 7, e: 0, quilles: triangle() }); assert.ok(r.film.rigole && r.debout.length === 10, 'à la rigole, rien ne tombe');
  const film = derouler(lancer({ x: 0, a: 0, v: 7.5, e: 0.4, quilles: triangle() }).film.b); for (let i = 1; i < film.length; i++) assert.ok(Math.hypot(film[i][0] - film[i - 1][0], film[i][2] - film[i - 1][2]) < 0.2, 'jamais un saut d’une image à l’autre'); for (const p of film) if (p[2] > -PISTE.long) assert.ok(p[1] > BOULE.r - 0.01, 'elle ne s’enfonce pas dans la piste');
  const vite = lancer({ x: 0, a: 0, v: R.vitesse[1], e: 0, quilles: [], seule: true }).passage[3], mou = lancer({ x: 0, a: 0, v: R.vitesse[0], e: 0, quilles: [], seule: true }).passage[3]; assert.ok(vite > 1.8 && vite < 2.4 && mou > 3.4 && mou < 5, `de ${vite.toFixed(1)} à ${mou.toFixed(1)} secondes de course`);
});

test('les quilles : rien ne bouge sans la boule, rien ne traverse, et la poche donne des strikes', () => {
  const h = suite(5); for (let i = 0; i < 12; i++) {
    const Q = triangle().map(([x, z]) => [x + (h() - 0.5) * 0.003, z + (h() - 0.5) * 0.003]), r = lancer({ x: (h() - 0.5) * 0.6, a: (h() - 0.5) * 0.04, v: 5 + h() * 4.6, e: h() - 0.5, quilles: Q }); assert.equal(r.debout.length + r.tombees.length, 10); assert.ok(r.film.verdict > 0 && r.film.verdict <= r.film.duree + 1 && r.t < 9.1);
    const P = Object.fromEntries(Object.entries(r.film.q).map(([k, f]) => [k, derouler(f.v)])); for (const [k, l] of Object.entries(P)) for (let n = 0; n < l.length; n++) { const p = l[n]; assert.ok(p.every(Number.isFinite)); assert.ok(p[1] > -0.75 && p[1] < 2.5, `quille ${k} à ${p[1]} m de haut`); if (n) assert.ok(Math.hypot(p[0] - l[n - 1][0], p[1] - l[n - 1][1], p[2] - l[n - 1][2]) < 0.27, 'aucune quille ne va plus vite que ce que la boule peut donner'); }
    for (const k of r.debout) assert.ok(Math.hypot(r.places[k][0] - Q[k][0], r.places[k][1] - Q[k][1]) < 0.35, 'une quille debout est restée près de sa place');
  }
  const bonne = poche(0.065, 0.05, 16), ratee = poche(0.2, 0.05, 16); assert.ok(bonne.strikes >= 0.6 && bonne.quilles > 9, 'la poche : ' + JSON.stringify(bonne)); assert.ok(ratee.strikes < 0.15 && ratee.quilles < 8.5, 'loin de la poche : ' + JSON.stringify(ratee));
  const seule = lancer({ x: 0.3048 * 1.5, a: 0, v: 7, e: 0, quilles: [triangle()[9]] }); assert.equal(seule.tombees.length, 1, 'une quille seule dans l’axe tombe'); assert.deepEqual(lancer({ x: 0.05, a: 0, v: 8, e: 0.1, quilles: triangle() }), lancer({ x: 0.05, a: 0, v: 8, e: 0.1, quilles: triangle() }), 'le même lancer donne la même chute');
});

test('la feuille de score : celle d’un vrai bowling', () => {
  const X = [10], S = [5, 5]; assert.equal(cumul([X, X, X, X, X, X, X, X, X, [10, 10, 10]], 10)[9], 300, 'la partie parfaite'); assert.equal(cumul([S, S, S, S, S, S, S, S, S, [5, 5, 5]], 10)[9], 150); assert.equal(cumul(Array(10).fill([9, 0]), 10)[9], 90);
  assert.deepEqual(cumul([X, [7, 3], [9, 0], X, [0, 8], [8, 2], [0, 6], X, X, [10, 8, 1]], 10), [20, 39, 48, 66, 74, 84, 90, 120, 148, 167]); assert.deepEqual(cumul([X, [3]], 10), [null, null]); assert.equal(provisoire([X, [3]], 10), 16);
  assert.ok(complet([10], 0, 10) && !complet([4], 0, 10) && complet([4, 3], 9, 10) && !complet([4, 6], 9, 10) && !complet([10, 2], 9, 10) && complet([10, 2, 3], 9, 10)); assert.ok(neuves([], 0, 10) && !neuves([4], 0, 10) && neuves([10], 9, 10) && neuves([10, 10], 9, 10) && neuves([4, 6], 9, 10) && !neuves([10, 4], 9, 10));
  assert.equal(strikes([X, X, [10, 10, 10]]), 5); assert.equal(strikes([[0, 10], [10, 0, 10]]), 1); assert.equal(spares([[0, 10], [4, 6, 10]]), 2); assert.deepEqual(cumul([[10], [14], [21]], 5, true), [20, 34, 76], 'avalanche : un strike compte double');
  const T = triangle(); assert.ok(split({ 6: T[6], 9: T[9] })); assert.ok(!split({ 0: T[0], 9: T[9] }) && !split({ 3: T[3], 6: T[6] }) && !split({ 6: T[6] }));
  const h = suite(9); for (let i = 0; i < 400; i++) { const f = []; for (let k = 0; k < 10; k++) { const c = []; while (!complet(c, k, 10)) c.push(neuves(c, k, 10) ? Math.floor(h() * 11) : Math.floor(h() * (11 - c.at(-1)))); f.push(c); } assert.equal(cumul(f, 10)[9], provisoire(f, 10), 'à la fin, le provisoire est le total'); }
});

// Un bras simulé : il recule, puis balance vers l'avant. roulis : la façon de tenir le téléphone. poignet : la torsion au lâcher. croise : le bras part de travers. tard : quand le pouce se lève, après le milieu de l'élan (null : jamais).
function bras({ recul = 50, avant = 75, tr = 0.45, ta = 0.33, roulis = 0, poignet = 0, croise = 0, tard = 0, bruit = 6 } = {}) {
  const D = Math.PI / 180, h = suite(17), mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), T = (A) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[j][i]));
  const rot = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; }, doux = (t, a, d) => { const u = Math.max(0, Math.min(1, (t - a) / d)); return u * u * (3 - 2 * u); };
  const angle = (t) => { t -= 0.25; if (t < 0) return 0; if (t < tr) return -recul * (1 - Math.cos(Math.PI * t / tr)) / 2; t -= tr; return t < ta ? -recul + (recul + avant) * (1 - Math.cos(Math.PI * t / ta)) / 2 : avant; }, milieu = 0.25 + tr + ta / 2;
  const pose = (t) => mul(mul(mul(mul(rot([0, 0, 1], croise * doux(t, 0.25 + tr, ta) * D), rot([1, 0, 0], angle(t) * D)), [[1, 0, 0], [0, -1, 0], [0, 0, -1]]), rot([0, 1, 0], roulis * D)), rot([0, 1, 0], poignet * doux(t, milieu - 0.13, 0.26) * D));
  const S = G.Suivi(); S.prendre(0); for (let t = 0; t < 0.25 + tr + ta + 0.9; t += 1 / 60) { const W = mul(T(pose(t)), pose(t + 1 / 240)), k = 120 / D; S.mesure(t * 1000, [(W[2][1] - W[1][2]) * k, (W[0][2] - W[2][0]) * k, (W[1][0] - W[0][1]) * k].map((x) => x + (h() - 0.5) * bruit)); if (tard === null) { if (S.oubliee(t * 1000)) return { seule: true, ...S.lacher(t * 1000) }; } else if (t > milieu + tard + 0.07) return S.lacher((milieu + tard) * 1000); }
  return S.lacher(1e4);
}
test('le geste : force, effet, déviation et lâcher se lisent, quelle que soit la main', () => {
  for (const roulis of [0, 40, -60, 90, 180]) {
    const n = bras({ roulis }); assert.ok(n.ok && n.f > 0.75 && Math.abs(n.e) < 0.02 && Math.abs(n.d) < 0.05 && n.h < 0.05, roulis + ' ' + JSON.stringify(n)); const d = bras({ roulis, poignet: 45 }), g = bras({ roulis, poignet: -45 }); assert.ok(d.e > 0.5 && g.e < -0.5, 'le poignet donne l’effet, tenu à ' + roulis);
    const a = bras({ roulis, croise: 25 }), b = bras({ roulis, croise: -25 }); assert.ok(a.d > 0.1 && b.d < -0.1 && Math.abs(a.e) < 0.05, 'un bras de travers dévie, tenu à ' + roulis + ' ' + JSON.stringify(a));
  }
  const l = [bras({ recul: 25, avant: 35, ta: 0.4 }), bras({ recul: 35, avant: 55, ta: 0.35 }), bras(), bras({ recul: 80, avant: 110, ta: 0.28 })].map((x) => x.f); assert.ok(l[0] > 0.1 && l[0] < 0.45 && l[1] > l[0] && l[2] > l[1] && l[3] === 1, 'la force suit l’élan et s’arrête à son plus haut : ' + l);
  assert.ok(bras({ tard: 0.33 }).h > 0.3, 'lâchée tard, elle s’envole'); const o = bras({ tard: null }); assert.ok(o.seule && o.ok, 'le pouce oublié : elle part seule'); assert.equal(bras({ tard: -0.42 }).quoi, 'derriere'); assert.equal(bras({ recul: 0, avant: 0 }).quoi, 'mou'); assert.equal(bras({ recul: 8, avant: 12 }).ok, false, 'un tremblement n’est pas un lancer');
});
test('au doigt : pousser vers le haut lance, pousser vers le bas ne fait rien', () => {
  const trait = (vx, vy, courbe = 0) => Array.from({ length: 12 }, (_, i) => [i * 16, 180 + vx * i * 16 + courbe * i * i, 600 - vy * i * 16]), v = [0.4, 0.9, 1.6].map((y) => G.doigt(trait(0, y), 390)); assert.ok(v.every((x) => x.ok && Math.abs(x.d) < 0.05) && v[0].f < v[1].f && v[1].f < v[2].f && v[2].f <= 1, JSON.stringify(v));
  assert.ok(G.doigt(trait(0.35, 1), 390).d > 0 && G.doigt(trait(-0.35, 1), 390).d < 0); assert.equal(G.doigt(trait(0, -1), 390).ok, false); assert.equal(G.doigt([[0, 1, 1]], 390).ok, false); assert.ok(Math.abs(G.doigt(trait(0, 1, 0.5), 390).e) > 0.05, 'un trait courbe donne de l’effet');
});

test('la partie : dix carreaux, chacun son tour, un lancer oublié ne rapporte rien, un départ ne bloque personne', () => {
  const h = suite(23), m = new Monde({ hasard: h, joueurs: [0, 1, 2].map((id) => ({ id, niveau: 0.5, ia: () => id > 0 })), carreaux: 3 }); let ordre = []; let t = 0;
  while (!m.fini && t++ < 9000) { for (const e of m.ev) if (e[0] === 'resultat' && e[2].fin) ordre.push(e[2].id); m.ev = []; if (h() < 0.02) m.geste(0, { x: h() * 2 - 1, a: h() * 2 - 1, l: { f: h(), e: h() * 2 - 1, d: h() * 2 - 1, h: h() * 0.4 } }); m.pas(0.05); } for (const e of m.ev) if (e[0] === 'resultat' && e[2].fin) ordre.push(e[2].id);
  assert.ok(m.fini); assert.deepEqual(ordre, [0, 1, 2, 0, 1, 2, 0, 1, 2]); for (const j of m.j) { assert.equal(j.f.length, 3); assert.ok(j.f.every((c, i) => complet(c, i, 3))); assert.equal(m.score(j), cumul(j.f, 3)[2]); }
  const n = new Monde({ hasard: h, joueurs: [0, 1].map((id) => ({ id, niveau: 0.5, ia: () => false })), carreaux: 3 }); for (let i = 0; i < 20 * 45; i++) n.pas(0.05); assert.deepEqual(n.j[0].f[0].slice(0, 1), [0], 'le temps passe, le lancer est perdu'); n.geste(0, { l: { f: NaN, e: 1e9, d: '3', h: null } }); n.geste(9, { l: {} }); n.geste(1, null); n.retirer(n.pistes[0].j.id); for (let i = 0; i < 20 * 900 && !n.fini; i++) n.pas(0.05); assert.ok(n.fini, 'celui qui reste finit, avec l’ordinateur après deux oublis'); assert.equal(n.j.length, 1);
});
test('chacun retrouve sa place et sa visée au carreau suivant, et le balancement naturel du poignet ne dévie pas la boule', () => {
  const m = new Monde({ hasard: suite(4), joueurs: [0, 1].map((id) => ({ id, niveau: 0.5, ia: () => id > 0 })), carreaux: 3 }), p = m.pistes[0]; let vus = 0, t = 0; const lance = () => m.geste(0, { x: -0.6, a: 0.4, l: { f: 0.7, e: 0, d: 0, h: 0 } }); while (p.etape !== 'viser') m.pas(0.05); assert.ok(Math.abs(p.x - 0.1) < 0.001 && p.a === 0, 'au tout début, près de la poche');
  while (!m.fini && t++ < 9000) { m.pas(0.05); if (p.etape === 'viser' && p.j.id === 0) { if (m.j[0].f.length > 1 || p.boule) { vus++; assert.ok(Math.abs(p.x + 0.6 * p.large) < 0.001 && Math.abs(p.a - 0.4 * R.angle) < 1e-6, 'la place du dernier lancer'); } lance(); } } assert.ok(m.fini && vus > 1);
  assert.equal(bras({ poignet: 9 }).e, 0, 'un petit mouvement du poignet ne compte pas'); assert.ok(bras({ poignet: 25 }).e > 0.15, 'un quart de tour léger se voit déjà'); assert.equal(bras({ poignet: 90 }).e, 1);
});
test('la fosse : aucune quille ne traverse le rideau du fond, et l’effet courbe autant à toutes les vitesses', () => {
  const h = suite(7); for (let i = 0; i < 12; i++) { const r = lancer({ x: (h() - 0.5) * 0.2, a: 0, v: 7 + 2.6 * h(), e: 0, quilles: triangle() }); for (const f of Object.values(r.film.q)) for (const p of derouler(f.v)) assert.ok(p[2] > -(PISTE.long + 3 * PISTE.rang + 0.1 + 0.95) - 0.06, 'une quille derrière le rideau : ' + p[2]); }
  const d = [R.vitesse[0], 7.2, R.vitesse[1]].map((v) => lancer({ x: -0.42, a: 0, v, e: 0.5, quilles: [], seule: true }).passage[0] + 0.42); assert.ok(Math.min(...d) > 0.38 && Math.max(...d) < 0.6, 'une demi-piste à mi-effet : ' + d.map((x) => x.toFixed(2)));
});
test('le calcul à part : la boule part aussitôt, la même chute arrive ensuite, un départ ne la mélange pas', async () => {
  const m = new Monde({ calculer, hasard: suite(3), joueurs: [{ id: 0, niveau: 0.5, ia: () => false }] }); while (m.pistes[0].etape !== 'viser') m.pas(0.05); m.ev = []; m.geste(0, { x: 0.1, a: 0, l: { f: 0.7, e: 0, d: 0, h: 0 } }); const a = m.ev.find((e) => e[0] === 'film')[2]; assert.ok(a.b.length > 700 && a.verdict === null, 'le trajet est là tout de suite'); m.ev = [];
  for (let i = 0; i < 400 && !m.ev.length; i++) await dors(5); const b = m.ev[0][2]; assert.equal(b.n, a.n); assert.ok(b.verdict > 0 && b.i.length === 10); assert.deepEqual(b.b.slice(0, a.b.length), a.b, 'le trajet ne change pas en route'); for (let i = 0; i < 200 && !m.j[0].f[0].length; i++) m.pas(0.05); assert.equal(m.j[0].f[0].length, 1);
});

test('l’équilibre : le score suit l’adresse, aucun ordre de passage n’aide, les pronostics se valent', () => {
  const S = [0, 0.5, 1].map((n) => moy(Array.from({ length: 10 }, () => { const m = partie([n]); return m.score(m.j[0]); }))); assert.ok(S[0] > 85 && S[0] < 145 && S[1] > S[0] + 8 && S[2] > S[1] + 20 && S[2] < 260, 'débutant, moyen, expert : ' + S.map(Math.round));
  const c = { strike: 0, spare: 0, ouvert: 0 }; let t = 0, g = 0; const N = 24, siege = [0, 0]; for (let i = 0; i < N; i++) { const m = partie([0.45, 0.45], { carreaux: 5 }); for (const j of m.j) { siege[m.j.indexOf(j)] += m.score(j); for (const k of j.f.slice(0, 4)) { t++; c[k[0] === 10 ? 'strike' : k[0] + k[1] === 10 ? 'spare' : 'ouvert']++; } } const v = i % 2 ? [0.9, 0.3] : [0.3, 0.9], x = partie(v, { carreaux: 5 }); g += x.score(x.j[i % 2 ? 0 : 1]) > x.score(x.j[i % 2 ? 1 : 0]); }
  assert.ok(Math.abs(siege[0] / siege[1] - 1) < 0.16, 'premier ou second, pareil : ' + siege); for (const k in c) assert.ok(c[k] / t * VOYANT[k] > 0.45 && c[k] / t * VOYANT[k] < 1.6, `${k} : ${(c[k] / t * VOYANT[k]).toFixed(2)} point en moyenne`); assert.ok(g / N > 0.7, 'l’habile gagne le plus souvent : ' + g / N);
});
test('l’avalanche : 10, 15, 21, 36 puis 55 quilles, et le plus adroit devant', () => {
  assert.deepEqual(RANGS.map(quillesDe), [10, 15, 21, 36, 55]); const S = [0.1, 1].map((n) => moy(Array.from({ length: 12 }, () => { const m = partie([n], { avalanche: true }), f = m.j[0].f; assert.equal(f.length, 5); f.forEach((c, i) => assert.ok(c.length === 1 && c[0] <= quillesDe(RANGS[i]))); return m.score(m.j[0]); }))); assert.ok(S[1] > S[0], S + ''); assert.ok(S[0] > 80);
});

// ---------- de vraies parties, par le réseau ----------
const PORT = 41800 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-cm-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' lance dès que c'est à lui et parie sur les autres, 'muet' ne touche à rien.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilan: null, films: 0, films2: 0, lancers: 0, paris: 0 }, coupe = new AbortController(); let fait = '', n = 0, dernier = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { if (s.phase === 'bilan') { t.bilan = s; if (s.offre && s.offre.id === t.id && !s.offre.cible) { const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } } const k = s.phase + s.cle; if (k === fait || s.pause || t.lent) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); };
  const jouer = (m) => {
    t.trame = m; for (const e of m.ev) if (e[0] === 'etape' && e[2] === 'entree') { const c = e[6].f.at(-1); assert.equal(c.length, m.p[e[1]][6], 'le carreau annoncé est celui qui se joue'); t.ouverts = Math.max(t.ouverts || 0, e[6].f.length); } else if (e[0] === 'film') { if (e[2].verdict === null) t.films++; else t.films2++; } const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu' || s.pause) return;
    for (const p of m.p) { if (p[0] === t.id && p[1] === 'viser') { if (dernier && m.t >= dernier && m.t - dernier < 1500) return; dernier = m.t; t.lancers++; doux({ type: 'jeu', v: { n: ++n, x: 0.15, a: 0, l: { f: 0.7, e: 0, d: 0, h: 0 } } }); } else if (p[0] !== t.id && !s.monde.ensemble && p[1] === 'viser' && !p[6] && t.pari !== p[8]) { t.pari = p[8]; t.paris++; doux({ type: 'jeu', v: { q: ['strike', 'spare', 'ouvert'][t.paris % 3] } }); } }
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 30000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'comete' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError|s’est arrêté/.test(journal), journal); };
function verifier(s, fin) { const l = Object.values(s.resultat.lignes).filter((x) => !x.neutre).sort((a, b) => a.place - b.place); for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].score >= l[i].score, 'le classement suit les scores'); for (const x of l) assert.equal(x.score, x.feuille.c.at(-1)); for (const c of fin.classement) if (!s.resultat.lignes[c.id].neutre) { assert.equal(c.pos, s.resultat.lignes[c.id].score); assert.equal(c.place, s.resultat.lignes[c.id].place); } }

test('seul : dix carreaux, la pause fige tout, le record est retenu, on rejoue', { timeout: 90000 }, async () => {
  const a = await telephone('Seul', 'bon'); await table(a); await a.agir({ type: 'demarrer' }); const s = await a.jusqua((x) => x.phase === 'jeu', 'jeu'); assert.equal(s.monde.n, 10); await dors(200); await a.agir({ type: 'pause', v: true }); await a.jusqua((x) => x.pause, 'pause'); await dors(150); const t = a.trame.t; await dors(500); assert.equal(a.trame.t, t, 'plus rien ne bouge'); await a.agir({ type: 'pause', v: false });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 60000); verifier(a.bilan, f); assert.ok(a.films >= 10 && Math.abs(a.films - a.films2) <= 1, `${a.films} boules, ${a.films2} chutes`); assert.equal(a.ouverts, 10, 'chaque carreau s’annonce dès son ouverture'); assert.equal(f.moi.record, f.classement[0].pos); const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'comete'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a);
});
test('à quatre et un joueur IA : chacun son tour, pronostics, un départ, un retardataire', { timeout: 90000 }, async () => {
  const o = { majeur: true, boit: true }, a = await telephone('Un', 'bon', o), b = await telephone('Deux', 'bon', o), c = await telephone('Trois', 'muet', o), d = await telephone('Quatre', 'bon'), e = await telephone('Tard', 'bon'), id = await table(a, b, c, d); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', carreaux: 3, alcool: true }); await a.agir({ type: 'demarrer' });
  const s = await a.jusqua((x) => x.phase === 'jeu', 'jeu'); assert.equal(s.monde.n, 3); assert.equal(s.monde.ordre.length, 5); await e.agir({ type: 'rejoindre', salon: id }); await dors(400); b.parti = true; await b.agir({ type: 'quitter' });
  await a.agir({ type: 'jeu', v: { q: 'nimporte' } }); await a.agir({ type: 'jeu', v: { n: 1, x: 'a', l: 3 } }); await a.agir({ type: 'jeu', v: 'rien' }); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 60000); verifier(a.bilan, f); assert.equal(f.classement.length, 5); assert.ok(a.bilan.resultat.lignes[e.id].neutre, 'le retardataire regarde et prédit'); assert.ok(a.paris + d.paris > 2); propre(a, b, c, d, e);
});
test('tous ensemble à huit, puis l’avalanche à deux', { timeout: 90000 }, async () => {
  const a = await telephone('Ana', 'bon'), b = await telephone('Bob', 'bon'), c = await telephone('Cid', 'muet'); const id = await table(a, b, c); for (let i = 0; i < 5; i++) await a.agir({ type: 'bot' }); const trop = await telephone('Trop', 'muet'); await trop.agir({ type: 'rejoindre', salon: id }, 400); trop.fermer(); await a.agir({ type: 'regler', ordre: 'ensemble', carreaux: 3 }); await a.agir({ type: 'demarrer' });
  const s = await a.jusqua((x) => x.phase === 'jeu', 'jeu'); assert.equal(s.monde.trame.p.length, 8); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 60000); verifier(a.bilan, f); assert.equal(f.classement.length, 8); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente');
  c.parti = true; await c.agir({ type: 'quitter' }); await a.agir({ type: 'regler', ordre: 'tour', mode: 'avalanche' }); await a.agir({ type: 'demarrer' }); await a.jusqua((x) => x.phase === 'jeu', 'jeu'); const g = await a.jusqua((x) => x.phase === 'fin', 'fin', 60000); verifier(a.bilan, g); assert.equal(a.bilan.monde.n, 5); propre(a, b, c);
});
