// Rayon Baston : le magasin partagé, la bousculade, les neuf épreuves, l'équilibre, les gestes du téléphone et les codes-barres, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Monde, note, REGLES, RESTE } from '../lib/baston-monde.js';
import { Baston, distinguer, fois } from '../lib/baston.js';
import { Oreille } from '../lib/baston-oreille.js';
import { beteVierge } from '../lib/bete.js';
import { profilVierge } from '../lib/memoire.js';
import { course, gagnant, tirage } from './baston-mesures.js';
await import('../public/baston-capteurs.js');

const P = globalThis.BastonPiste, B = globalThis.BastonCapteurs, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = P.suite, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length, TOUTES = Object.keys(P.EPREUVES);
// Une course dont personne ne s'occupe : ni joueur IA, ni hasard.
const calme = (n, epreuves = ['guirlande', 'vigile', 'ballon'], o = {}) => new Monde({ graine: 5, lieu: 0, epreuves, hasard: suite(3), joueurs: Array.from({ length: n }, (_, i) => ({ id: i + 1, niveau: 0.5, ia: () => false })), ...o });
const tourner = (m, s, f) => { for (let i = 0; i < Math.round(s / 0.05); i++) { if (f) f(); m.pas(0.05); } }, vus = (m, q, n) => m.ev.filter((e) => e[0] === q && (n === undefined || e[1] === n));
// Tout le monde devant une épreuve, au moment où elle commence.
function devant(q, n = 2, o) { const m = calme(n, [q, ...TOUTES.filter((x) => x !== q).slice(0, 2)], o); for (const g of m.g) g.s = m.C.segs[0].f - 0.5; while (m.E[1].go === null) m.pas(0.05); m.ev = []; return m; }
// Le temps qu'il faut au joueur 0 pour sortir, avec ce geste.
function sortie(m, geste) { const S = m.C.segs[1], E = m.E[1], g = m.g[0]; for (let i = 0; i < 700; i++) { if (g.ph === 'epreuve') geste(m, g, m.t - E.go, S); m.pas(0.05); if (vus(m, 'sort', 0).length) return m.t - E.go; } return 99; }

// ---------- le magasin ----------
test('programme : trois courses montrent les neuf épreuves, une de chaque sorte à la fois, et finissent au rayon fête', () => {
  for (let k = 1; k < 200; k++) { const l = P.programme(k, 3); assert.equal(new Set(l.flatMap((c) => c.epreuves)).size, 9); assert.equal(new Set(l.map((c) => c.lieu)).size, 3); assert.equal(l[2].lieu, 4); assert.ok(!l[0].epreuves.includes('scan'), 'le scanner n’ouvre jamais la soirée'); for (const c of l) assert.equal(new Set(c.epreuves.map((q) => P.EPREUVES[q].groupe)).size, 3); }
  for (let k = 1; k < 60; k++) { assert.equal(P.programme(k, 5).length, 5); assert.ok(!P.programme(k, 5, ['scan']).some((c) => c.epreuves.includes('scan')), 'sans télé ni autre téléphone, rien à scanner'); assert.ok(P.programme(k, 1)[0].lieu < 5); }
});
test('parcours : le même partout, avec un passage devant chaque piège, et une ou deux caisses ouvertes', () => {
  for (let k = 1; k < 120; k++) for (let lieu = 0; lieu < 5; lieu++) {
    const e = P.programme(k, 3)[k % 3].epreuves, C = P.parcours(k * 77, lieu, e); assert.deepEqual(C, P.parcours(k * 77, lieu, e)); assert.equal(C.segs.length, 7);
    for (const S of C.segs) { if (S.type === 'epreuve') continue; for (const o of S.O) { assert.ok(o.s > S.d + 5 && o.s < S.f - 3, 'jamais collé au départ ni à l’arrivée'); if (o.q !== 'pile') continue; const l = S.O.filter((x) => x.q === 'pile' && Math.abs(x.s - o.s) < 1); let trou = 0, large = 0; for (let x = -P.LARGE; x <= P.LARGE; x += 0.05) { if (l.every((p) => Math.abs(p.x - x) > p.r + 0.4)) trou += 0.05; else trou = 0; large = Math.max(large, trou); } assert.ok(large >= 1.2, 'on passe entre les conserves : ' + large.toFixed(2)); } }
    const S = C.segs[6]; for (const n of [2, 4, 5, 10]) { const a = P.ouvertes(S, n, 0), b = P.ouvertes(S, n, 1); assert.equal(a.length, n > 4 ? 2 : 1); assert.ok(a.every((c) => !b.includes(c)), 'au changement, tout change'); }
  }
  for (let n = 2; n <= 10; n++) { const x = Array.from({ length: n }, (_, i) => P.couloir(i, n)); assert.ok(x.every((v) => Math.abs(v) <= P.LARGE)); assert.ok(Math.abs(x[0] + x[n - 1]) < 1e-9); }
});
test('minuit : dix secondes avant, vingt secondes après, et rien le reste de l’année', () => {
  const d = (...a) => P.minuit(new Date(...a)); assert.equal(d(2026, 11, 31, 23, 59, 49), null); assert.equal(d(2026, 11, 31, 23, 59, 50), 10); assert.equal(d(2026, 11, 31, 23, 59, 59), 1); assert.equal(d(2027, 0, 1, 0, 0, 0), 0); assert.equal(d(2027, 0, 1, 0, 0, 19), 0); assert.equal(d(2027, 0, 1, 0, 0, 20), null); assert.equal(d(2026, 10, 30, 23, 59, 55), null);
});

// ---------- entre deux rayons ----------
test('pousser fait avancer, un téléphone posé avance un peu, et l’aspiration ne fait doubler personne', () => {
  const m = calme(3), [a, b, c] = m.g; a.x = -3; b.x = 0; c.x = 3; tourner(m, 4, () => { m.geste(a, { k: 1, p: -0.65 }); m.geste(c, { p: 0.65 }); }); assert.ok(a.s > 14 && c.s > 3 && a.s > c.s * 2, `${a.s} contre ${c.s}`); assert.equal(b.s > 3, true);
  const w = calme(2, undefined, { graine: 9 }); w.C.segs[0].O = []; const [x, y] = w.g; x.x = -2; y.x = 2; y.s = 0; x.s = 6; tourner(w, 4, () => { w.geste(x, { k: 1, p: -0.4 }); w.geste(y, { k: 1, p: 0.4 }); }); assert.ok(x.s - y.s < 5 && x.s - y.s > 0.5, 'à effort égal, l’écart se resserre sans s’annuler : ' + (x.s - y.s));
});
test('« PARDON ! » : ceux de devant volent sur le côté, chacun respire ensuite, et la voix met du temps à revenir', () => {
  const scene = (k, place = [0, 2, 0], n = 2) => { const m = calme(n); m.C.segs[0].O = []; const [a, b] = m.g; a.s = 10; a.x = 0; b.s = 10 + place[1]; b.x = place[0]; if (place[2]) b.abri = 1; m.crier(a, k); return [m, a, b]; };
  let [m, a, b] = scene(0.5); assert.deepEqual(vus(m, 'cri')[0], ['cri', 0, 50, [1]]); assert.ok(b.vol > 0 && b.choc > 0 && b.abri > 2); assert.equal(m.crier(a, 1), false, 'plus de voix'); tourner(m, REGLES.cri.recharge + 0.1); assert.equal(a.gorge, 1);
  assert.equal(scene(1, [0, 8])[2].st.recus, 1, 'crier fort porte à neuf mètres'); assert.equal(scene(0, [0, 8])[2].st.recus, 0, 'une petite voix, à quatre et demi'); assert.equal(scene(0, [0, 4])[2].choc, scene(1, [0, 4])[2].choc, 'mais elle pousse aussi fort');
  assert.equal(scene(1, [2, 3])[2].st.recus, 0, 'à côté, rien'); assert.equal(scene(1, [0, -2])[2].st.recus, 0, 'derrière, rien'); assert.equal(scene(1, [0, 2, 1])[2].st.recus, 0, 'une victime est tranquille un moment');
  for (const x of [0.4, -0.4]) { [m, a, b] = scene(0.1, [x, 3]); tourner(m, 0.45); assert.ok(b.x * Math.sign(x) > 1.8, 'même une petite voix l’envoie à deux mètres, du côté où il est déjà : ' + b.x); tourner(m, 2); assert.ok(Math.abs(b.x) < 0.6, 'puis il reprend sa place'); } m = calme(2); m.C.segs[0].O = []; [a, b] = m.g; a.s = 10; a.x = 4; b.s = 13; b.x = 4.3; b.p = 1; m.crier(a, 1); tourner(m, 0.45); assert.ok(b.x > 3 && b.x <= P.LARGE, 'le rayon l’arrête : ' + b.x); m = calme(1); const o = m.C.segs[0].O.find((x) => x.q === 'mamie'); m.g[0].s = o.s - 3; m.g[0].x = P.mamie(o, 0); m.crier(m.g[0], 0.3); assert.equal(vus(m, 'oust').length > 0, true, 'les mamies s’écartent');
});
test('les caisses : une fermée coûte, et elles changent quand le premier est à mi-chemin', () => {
  const m = calme(2), S = m.C.segs[6], [a, b] = m.g; for (const g of m.g) { g.k = 6; g.s = S.d + 1; } const bon = P.ouvertes(S, 2, 1)[0], faux = [0, 1, 2, 3, 4].find((c) => c !== bon); a.x = (bon - 2) * P.CAISSE; b.x = (faux - 2) * P.CAISSE; tourner(m, 16, () => { m.geste(a, { k: 1, p: (bon - 2) * P.CAISSE / P.LARGE }); m.geste(b, { k: 1, p: (faux - 2) * P.CAISSE / P.LARGE }); });
  assert.equal(vus(m, 'caisses').length, 1); assert.deepEqual(vus(m, 'ferme').map((e) => e[1]), [1]); assert.ok(a.temps && b.temps && b.temps - a.temps > 0.25 && b.temps - a.temps < 1.2, 'une demi-seconde environ : ' + (b.temps - a.temps)); assert.equal(vus(m, 'arrive')[0][1], 0); assert.ok(m.fini);
});

// ---------- les neuf épreuves, une par une ----------
test('guirlande : tourner dans le bon sens, avec tout le corps ; agiter le poignet ne sert à rien', () => {
  const bien = sortie(devant('guirlande'), (m, g, T, S) => m.geste(g, { w: 16 * P.sensGuirlande(S, g.s) })), faux = sortie(devant('guirlande'), (m, g, T, S) => m.geste(g, { w: -16 * P.sensGuirlande(S, g.s) })), poignet = sortie(devant('guirlande'), (m, g, T) => m.geste(g, { w: Math.round(T * 20) % 2 ? 60 : -60 }));
  assert.ok(bien < 8, bien); assert.ok(faux > 13 && poignet > 12, `${faux} ${poignet}`); const m = devant('guirlande'); sortie(m, (w, g, T, S) => w.geste(g, { w: 16 * P.sensGuirlande(S, g.s) })); assert.equal(vus(m, 'tourne', 0).length, 1, 'on change de sens une fois');
});
test('baguettes : taper un voisin avance et le retient, taper dans le vide fait perdre du temps', () => {
  const cote = (m, g) => Math.sign(m.g[1].couloir - g.couloir), tape = (s) => (m, g, T) => { if (Math.floor(T / 0.45) !== g.c.coup) { g.c.coup = Math.floor(T / 0.45); m.geste(g, { g: s * cote(m, g) }); } }; const m = devant('baguettes'), bien = sortie(m, tape(1)), vide = sortie(devant('baguettes'), tape(-1)), rien = sortie(devant('baguettes'), () => {});
  assert.ok(bien < rien - 1.5, `${bien} contre ${rien}`); assert.ok(vide >= rien - 0.1); assert.ok(m.g[1].st.recus > 1 && m.g[0].st.coups === m.g[1].st.recus, 'tant qu’il est à portée de bras');
  const w = devant('baguettes'), [a, b] = w.g, s = cote(w, a); w.geste(a, { g: s }); tourner(w, 0.5); w.geste(a, { g: s }); tourner(w, 0.7); w.geste(a, { g: -s }); assert.equal(b.st.recus, 1); assert.deepEqual(vus(w, 'vent', 0).map((e) => e[3]), [1, 0], 'le téléphone sait dire « déjà K.-O. » ou « dans le vide »');
});
test('serpillère : sauter juste avant le balai fait gagner, trop tôt ou jamais fait tomber', () => {
  const saut = (avance) => { const m = devant('serpillere'), t = sortie(m, (w, g, T, S) => { if (g.passe < S.passes.length && avance !== null && g.c.p !== g.passe && T >= P.passage(S, g.passe, g.s) - avance) { g.c.p = g.passe; w.geste(g, { j: 1 }); } }); return [t, vus(m, 'ouf', 0).length, vus(m, 'tombe', 0).length, vus(m, 'tombe', 0).map((e) => e[2])]; };
  const [bien, ouf, tombe] = saut(0.25), tot = saut(0.75), jamais = saut(null); assert.ok(ouf > 2 && tombe === 0, `${ouf} ${tombe}`); assert.ok(tot[2] > 1 && jamais[2] > 1 && jamais[1] === 0); assert.ok(tot[3][0] === 1 && jamais[3].every((x) => x === 0), 'on sait si l’on a sauté trop tôt, ou trop tard'); assert.ok(bien < jamais[0] - 3, `${bien} contre ${jamais[0]}`); assert.equal(saut(-0.1)[2], 0, 'un dixième de retard, le temps du Wi-Fi, est pardonné');
});
test('champagne : secouer, attendre le signal, retourner ; trop tôt, la moitié s’échappe', () => {
  const secoue = (quand) => { const m = devant('champagne'), t = sortie(m, (w, g, T, S) => { if (Math.round(T * 20) % 3 === 0) w.geste(g, { k: 1 }); if (T >= S.signal + quand && !g.c.fait) { g.c.fait = 1; w.geste(g, { r: 1 }); } if (T >= S.signal + 0.4) w.geste(g, { r: 1 }); }); return [t, vus(m, 'pop', 0)[0][2], vus(m, 'tot', 0).length]; }; const [bien, plein, tot0] = secoue(0.4), [mal, vide, tot1] = secoue(-0.6);
  assert.ok(plein > 65 && tot0 === 0); assert.ok(tot1 === 1 && vide < plein * 0.8 && mal > bien, `${mal} ${bien}`); const m = devant('champagne'); assert.ok(sortie(m, () => {}) < 25 && vus(m, 'pop', 0).length === 1, 'même sans rien faire, le bouchon finit par sauter');
});
test('ballons : gros c’est mieux, trop gros il éclate, et un téléphone muet lâche tout seul', () => {
  const gonfle = (max) => { const m = devant('ballon'); let n = 0; const t = sortie(m, (w, g) => w.geste(g, { b: g.reste > 0 || g.vol >= max ? 0 : 0.9, n: ++n })); return [t, vus(m, 'pan', 0).length, vus(m, 'prout', 0).length]; }; const gros = gonfle(0.88), petit = gonfle(0.35), trop = gonfle(9);
  assert.ok(gros[1] === 0 && gros[0] < petit[0], `${gros[0]} contre ${petit[0]}`); assert.ok(trop[1] > 1 && trop[0] > gros[0] + 3, `${trop[0]}`); const m = devant('ballon'), g = m.g[0]; m.geste(g, { b: 1 }); tourner(m, 2.5); assert.equal(vus(m, 'prout', 0).length, 1, 'le Wi-Fi coupé ne gonfle pas pour l’éternité');
});
// Entre le serveur et le joueur, il y a deux fois le Wi-Fi, l'oreille, et le corps à lancer. Un signal qui l'oublie est donné trop tard : obéir ferait perdre.
test('qui obéit au signal de son téléphone réussit, avec les réflexes d’un humain', () => {
  const wifi = 0.03, corps = { 'doigt vif': 0.2, 'saut vif': 0.42, 'saut normal': 0.6, 'saut lent': 0.78 };
  for (const [qui, r] of Object.entries(corps)) { const m = devant('serpillere'); sortie(m, (w, g, T, S) => { if (g.passe < S.passes.length && g.c.p !== g.passe && T >= P.passage(S, g.passe, g.s) - P.PREVIENT + 2 * wifi + r) { g.c.p = g.passe; w.geste(g, { j: 1 }); } }); assert.ok(vus(m, 'ouf', 0).length > 2 && !vus(m, 'tombe', 0).length, `${qui} : ${vus(m, 'tombe', 0).length} chutes`); }
  for (const force of [1, 0.7, 0.4]) for (const r of [0.25, 0.4]) { // le ballon continue de grossir pendant que l'on s'arrête
    const m = devant('ballon'), g = m.g[0], stop = B.Stop(), ecran = []; let dit = Infinity, vu = 0; sortie(m, (w, _, T) => { ecran.push([T + wifi, g.vol, g.reste > 0]); let l = null; while (ecran.length && ecran[0][0] <= T) l = ecran.shift(); if (l) vu = l; const souffle = T < dit + r + wifi ? force : 0; if (vu && stop(0.05, vu[1], P.gonfle(souffle), vu[2]) === 2) { if (dit === Infinity) dit = T; } else if (vu && vu[2]) dit = Infinity; w.geste(g, { b: souffle }); });
    const l = vus(m, 'prout', 0).map((e) => e[2]); assert.equal(vus(m, 'pan', 0).length, 0, `souffle ${force}, réflexes ${r}`); assert.ok(l.length > 1 && l.slice(0, -1).every((v) => v > 78), `gros quand même : ${l}`);
  }
  const m = devant('champagne'); sortie(m, (w, g, T, S) => { if (Math.round(T * 20) % 3 === 0) w.geste(g, { k: 1 }); if (T >= S.signal + 2 * wifi + 0.9) w.geste(g, { r: 1 }); }); assert.ok(vus(m, 'pop', 0)[0][2] > 65);
  for (let graine = 1; graine < 9; graine++) { const v = devant('vigile', 1, { graine }); sortie(v, (w, g, T, S) => { const i = S.yeux.findIndex((y) => T < y[2]), cache = i >= 0 && T >= S.yeux[i][0] + 2 * wifi + 1.05; w.geste(g, cache ? { o: 1 } : { o: 0, k: Math.round(T * 20) % 4 ? 0 : 1 }); }); assert.equal(vus(v, 'pris', 0).length, 0, 'une seconde pour cacher le téléphone'); }
});
test('vitrine : un cri aigu casse deux fois plus vite, et une voix grave passe quand même', () => {
  const crie = (a, b = 0.9) => sortie(devant('vitrine'), (m, g) => m.geste(g, { b, a })); const aigu = crie(1), grave = crie(0), muet = sortie(devant('vitrine'), () => {}); assert.ok(aigu < 10 && grave > aigu + 3 && grave <= muet, `${aigu} ${grave} ${muet}`); assert.ok(muet < 26, 'personne ne reste derrière la vitre : ' + muet);
});
test('vigile : caché à temps on passe, vu on recule, et rester caché n’avance pas', () => {
  const joue = (cache) => { const t = []; let pris = 0; for (let graine = 1; graine <= 20; graine++) { const m = devant('vigile', 1, { graine }); t.push(sortie(m, (w, g, T, S) => { const o = cache(S, T); w.geste(g, o ? { o: 1 } : { o: 0, k: Math.round(T * 20) % 4 ? 0 : 1 }); })); pris += vus(m, 'pris', 0).length; } return [moy(t), pris]; };
  const vif = joue((S, T) => P.regard(S, T + 0.2) === 2 || P.regard(S, T) === 2), sage = joue((S, T) => P.regard(S, T) > 0), fou = joue(() => false), peur = joue(() => true); assert.equal(vif[1] + sage[1] + peur[1], 0); assert.ok(fou[1] >= 40); assert.ok(vif[0] < sage[0] - 1.5 && sage[0] < fou[0] - 1.5 && fou[0] < peur[0], `oser ${vif[0]}, prudent ${sage[0]}, inconscient ${fou[0]}, caché tout le temps ${peur[0]}`);
  const m = devant('vigile', 2), S = m.C.segs[1]; assert.ok(S.yeux.every((y) => y[1] - y[0] >= 1), 'une seconde pour se cacher'); tourner(m, S.yeux[0][1] + 0.3); assert.equal(vus(m, 'pris').length, 0, 'et un tiers de seconde de grâce');
});
test('scanner : un joueur vaut plus qu’un article, qui vaut plus que le bouton, et rien ne compte deux fois', () => {
  const lire = (v) => { const m = devant('scan', 3), g = m.g[0], q = typeof v === 'function' ? v(m) : v; m.geste(g, q); return [m, g.elan / 1.5]; }, article = (m) => ({ q: P.articles(m.C.segs[1], 0)[0] }); assert.deepEqual([lire({ q: 1 })[1], lire(article)[1], lire({ d: 1 })[1]].map((x) => Math.round(x * 10) / 10), [REGLES.scan.joueur, REGLES.scan.article, REGLES.scan.doigt]); assert.ok(REGLES.scan.joueur > REGLES.scan.article && REGLES.scan.article > REGLES.scan.doigt);
  for (const q of [0, 9, 31.5, -4, 400]) assert.equal(lire({ q })[1], 0, 'son propre code, un absent ou un faux code : ' + q); const [m] = lire({ q: 1 }), g = m.g[0]; assert.ok(m.g[1].choc > 0, 'se faire scanner retient'); tourner(m, 1); g.elan = 0; m.geste(g, { q: 1 }); assert.equal(g.elan, 0, 'le même, trois secondes plus tard seulement'); m.geste(g, { q: 2 }); assert.ok(g.elan > 0); tourner(m, 2.4); g.elan = 0; m.geste(g, { q: 1 }); assert.ok(g.elan > 0);
  const vieux = devant('scan', 2), S = vieux.C.segs[1], a = P.articles(S, 0); tourner(vieux, 3.45); assert.ok(a.some((q) => !P.articles(S, 3.5).includes(q))); vieux.geste(vieux.g[0], { q: a.find((q) => !P.articles(S, 3.5).includes(q)) }); assert.ok(vieux.g[0].elan > 0, 'un article qui vient de changer compte encore');
});
test('papier bulle : tous les doigts, puis le nez, chacun à son heure', () => {
  const joue = (nez) => { const m = devant('bulles'); const t = sortie(m, (w, g, T) => { const z = T >= P.NEZ[0] && T < P.NEZ[1]; if (z && nez) { if (Math.round(T * 20) % 10 === 0) w.geste(g, { z: 1 }); } else if (Math.round(T * 20) % 3 === 0) w.geste(g, { m: 1 }); }); return [t, vus(m, 'nez', 0).length]; }; const oui = joue(true), non = joue(false); assert.ok(oui[1] > 5 && non[1] === 0 && oui[0] < non[0], `${oui} ${non}`);
  const m = devant('bulles'), g = m.g[0]; m.geste(g, { m: 1e9 }); m.geste(g, { m: 1e9 }); assert.ok(g.st.bulles <= 5, 'une rafale truquée ne passe pas : ' + g.st.bulles); m.geste(g, { z: 1 }); assert.equal(vus(m, 'nez').length, 0, 'le nez, seulement quand on le demande');
});
test('un joueur absent n’arrête jamais la course : chaque épreuve finit par le pousser dehors', () => {
  for (const q of TOUTES) { const m = devant(q, 3, { joueurs: [0, 1, 2].map((i) => ({ id: i, niveau: 0.5, ia: () => i > 0 })) }), t = sortie(m, () => {}); assert.ok(t < 24, `${q} : ${t}`); }
  for (let k = 1; k <= 6; k++) { const m = calme(3, tirage(k)[k % 3].epreuves, { graine: k, lieu: tirage(k)[k % 3].lieu, joueurs: [0, 1, 2].map((i) => ({ id: i, niveau: 0.5, ia: () => i > 0 })) }); while (!m.fini && m.t < 300) m.pas(0.05); assert.ok(m.fini && m.t < 125, 'fini à ' + m.t); const t = m.g.map((g) => g.temps).filter(Boolean); assert.ok(m.t <= Math.min(...t) + RESTE + 0.1); assert.ok(note(m.g[0]) < Math.max(note(m.g[1]), note(m.g[2])), 'et il ne gagne pas'); }
});

// ---------- l'équilibre et la solidité ----------
test('équilibre : on se double sans arrêt, l’adresse gagne plus souvent que le hasard, et la place à table ne compte pas', () => {
  const N = 90, moyens = (n) => Array(n).fill(0.5), partie = (niv, i) => course(niv, { graine: i + 1, ...tirage(i)[i % 3] }); let g = 0, places = [0, 0, 0, 0]; const D = [], T = [], V = [];
  for (let i = 0; i < N; i++) { const p = i % 4, niv = moyens(4); niv[p] = 0.85; const r = partie(niv, i); g += gagnant(r) === p; const e = partie(moyens(4), i + 500); places[gagnant(e)]++; D.push(e.m.depassements); T.push(e.duree); V.push(e.ev.filter((x) => x[1] === 'tete').length); }
  console.log(`l’adroit gagne ${Math.round(100 * g / N)} % à quatre ; ${Math.round(moy(D))} dépassements, ${moy(V).toFixed(1)} changements de tête, ${Math.round(moy(T))} s ; places ${places}`);
  assert.ok(g / N > 0.42 && g / N < 0.86, 'adresse ' + g / N); assert.ok(moy(D) > 45, 'dépassements ' + moy(D)); assert.ok(moy(V) > 6, 'tête ' + moy(V)); assert.ok(moy(T) > 60 && moy(T) < 95, 'durée ' + moy(T)); assert.ok(places.every((x) => x > N * 0.1 && x < N * 0.42), 'places ' + places);
});
test('équilibre : crier rapporte à tout le monde, et personne ne reste enfermé loin derrière', () => {
  const pl = [], ecarts = []; for (let i = 0; i < 80; i++) { const p = i % 4, r = course(Array(4).fill(0.5), { graine: i + 1, ...tirage(i)[i % 3], avant: (m) => { m.crier = function (g, k) { return g.n === p ? false : Monde.prototype.crier.call(m, g, k); }; } }); pl.push(1 + r.notes.filter((x) => x > r.notes[p]).length); const t = r.temps.filter((x) => x !== null); ecarts.push(Math.max(...t) - Math.min(...t)); assert.equal(t.length, 4, 'tout le monde passe en caisse'); }
  assert.ok(moy(pl) > 2.75, 'se taire coûte des places : ' + moy(pl)); assert.ok(moy(ecarts) < 3.5, 'le dernier arrive juste derrière : ' + moy(ecarts));
});
test('moteur : des gestes au hasard ne cassent jamais rien, et la course finit toujours', () => {
  for (let k = 1; k < 16; k++) {
    const h = suite(k * 7919), n = 2 + (k % 9), m = new Monde({ graine: k * 31, lieu: k % 5, epreuves: P.programme(k, 3)[k % 3].epreuves, hasard: h, joueurs: Array.from({ length: n }, (_, i) => ({ id: k % 2 ? -1 - i : i + 1, ia: () => i % 3 === 2 })) }), fou = () => [NaN, Infinity, -1e9, 1e9, 'x', null, {}, [], -1, 0.5, 3, true][Math.floor(h() * 12)];
    while (!m.fini && m.t < 300) { const g = m.g[Math.floor(h() * n)], v = {}; for (const q of 'pkcwgjrbaoqdmz') if (h() < 0.35) v[q] = h() < 0.4 ? fou() : h() * 4 - 1; m.geste(g, v); m.pas(0.05); m.ev = []; for (const x of m.g) assert.ok(Number.isFinite(x.s + x.x + x.vx + x.v + x.e + x.elan + x.choc + x.gorge) && Math.abs(x.x) <= P.LARGE + 0.5 && x.s > -2 && x.s < m.C.fin + 10, JSON.stringify([m.t, x.ph, x.s, x.x, x.v])); }
    assert.ok(m.fini && m.t < 200, 'fini à ' + m.t);
  }
});

// ---------- le ticket de caisse ----------
test('ticket : chacun sa mention, et la dernière course compte double pour tous', () => {
  const T = { mamies: (n) => `${n} mamies`, cris: (n) => `${n} cris`, depasse: (n) => `${n} doubles`, calme: () => 'calme' }, l = distinguer([{ mamies: 4, cris: 5, depasse: 20 }, { mamies: 3, cris: 9, depasse: 22, pousses: 2 }, { depasse: 25, pousses: 1 }, {}], T); assert.equal(new Set(l).size, 4, l.join(' / ')); assert.equal(l[0], '4 mamies'); assert.equal(l[3], 'calme'); assert.equal(distinguer([{ coups: 1 }], { mamies: String })[0], 'rien à signaler');
  assert.deepEqual([fois(1, 3), fois(2, 3), fois(3, 3), fois(1, 1)], [1, 1, 2, 1]);
});
test('des téléphones posés sur la table : dans chaque lieu, même arrêtés sur un tapis rouge, la course finit', () => {
  for (let lieu = 0; lieu < 5; lieu++) for (let i = 0; i < 8; i++) { const r = course([0.5, 0.5, 0.5], { graine: i * 31 + 5, lieu, epreuves: tirage(i)[i % 3].epreuves, avant: (m) => { for (const g of m.g) g.ia = () => false; } }); assert.ok(r.m.fini && r.duree < 200, `${P.LIEUX[lieu].cle}, ${r.duree.toFixed(0)} s, ${r.m.g.map((g) => g.s.toFixed(0))} m`); }
});
// Une partie sans réseau : une fausse plateforme qui ne fait rien.
function salon(n = 2) { const mem = {}, db = { reglage(c, v) { if (v === undefined) return mem[c] || null; mem[c] = v; }, enregistrerPartie: () => 1 }, pf = new Proxy({ bete: beteVierge(), db, ia: {}, evenements: [], evenement(s, e) { pf.evenements.push(e); }, teles: () => 1 }, { get: (o, k) => (k in o ? o[k] : () => null) }), c = (i) => ({ id: i, pseudo: 'J' + i, emoji: '🦊', couleur: '#ff6a4d', memoire: profilVierge(), majeur: true, boit: true, limite: 5 }), s = new Baston('a', pf, c(1)); s.jeu = 'baston'; s.sauver = () => {}; for (let i = 2; i <= n; i++) s.entrer(c(i)); for (const j of s.joueurs) j.connecte = true; return s; }
test('fin de soirée : à points égaux, le temps départage au centième ; à égalité parfaite, deux vainqueurs et deux mentions', () => {
  for (const [ecart, places] of [[0.03, [1, 2]], [0, [1, 1]]]) {
    const s = salon(); s.demarrer(); clearTimeout(s.minuteur); s.joueurs.forEach((j, i) => Object.assign(j, { pos: 7, bilan: { note: 200 + i * ecart, gagnees: 1, st: i ? { cris: 9 } : { mamies: 4, cris: 5 } } })); s.finir(); clearTimeout(s.minuteur);
    assert.deepEqual(s.classement.map((c) => c.place), places); assert.equal(new Set(s.classement.map((c) => c.lecon)).size, 2, s.classement.map((c) => c.lecon).join(' / ')); s.fermer();
  }
});
test('record : un tampon pour qui bat son propre temps, jamais au premier essai, et les points n’en savent rien', () => {
  const s = salon(3), courir = (temps) => { clearTimeout(s.minuteur); s.phase = 'jeu'; s.monde.g.forEach((g, i) => { g.temps = temps[i]; }); s.compter(); clearTimeout(s.minuteur); const l = s.joueurs.map((j) => s.resultat.lignes[j.id]); assert.deepEqual(l.map((x) => x.points / s.coef), [4, 2, 0]); return l.map((x) => x.record); }; s.demarrer(); try {
    assert.deepEqual(courir([70, 72, null]), [false, false, false], 'rien à battre la première fois'); s.prochaine(); assert.deepEqual(courir([71, 71.5, 74]), [false, true, false]); s.prochaine(); assert.deepEqual(courir([69.97, 71.46, 73]), [false, false, true], 'au dixième près, le même temps n’est pas un record');
  } finally { s.fermer(); }
});
test('le vrai minuit fige la course, puis la rend', async () => {
  const s = salon(); s.demarrer(); clearTimeout(s.minuteur); s.jouer(); try {
    s.guetterMinuit(new Date(2026, 11, 31, 23, 59, 40)); assert.equal(s.pause, null); s.guetterMinuit(new Date(2026, 11, 31, 23, 59, 51)); assert.ok(s.pause); const t = s.monde.t; await dors(120); assert.equal(s.monde.t, t); s.guetterMinuit(new Date(2027, 0, 1, 0, 0, 5)); assert.ok(s.pause); s.guetterMinuit(new Date(2027, 0, 1, 0, 0, 21)); assert.ok(s.repriseA, 'un 3, 2, 1, puis on repart'); s.oublierReprise(); s.finirPause(); assert.equal(s.pause, null);
    s.demanderPause(1, true); s.minuit = false; s.guetterMinuit(new Date(2026, 11, 31, 23, 59, 55)); s.guetterMinuit(new Date(2027, 0, 1, 0, 0, 30)); assert.ok(s.pause && !s.repriseA, 'la pause d’un joueur reste la sienne');
  } finally { s.fermer(); }
});
// Le PC retarde de sept secondes, les téléphones non : la télé, les téléphones et la course doivent compter le même minuit.
test('minuit : tous les écrans comptent à l’heure des téléphones, même si celle du PC est fausse', () => {
  const s = salon(4); try {
    assert.equal(s.ecart, 0, 'sans téléphone, l’heure du PC'); const h = (id, d, retard = 0) => s.action(id, { h: Date.now() + d - retard });
    h(1, 7000, 300); h(1, 7000, 20); h(1, 7000, 900); assert.ok(Math.abs(s.ecart - 6980) < 15, `la moins retardée des trois : ${s.ecart}`); h(2, 45000); assert.ok(Math.abs(s.ecart - 6980) < 15, 'à deux, la plus proche du PC'); h(3, 7100); assert.ok(Math.abs(s.ecart - 7100) < 15, 'à trois, celle du milieu');
    assert.ok(Math.abs(s.heure() - Date.now() - 7100) < 30); s.action(4, { h: 'midi' }); s.action(4, { h: NaN }); assert.ok(Math.abs(s.ecart - 7100) < 15, 'une heure absurde ne compte pas'); s.montres = new Map(); h(1, 3600000); assert.equal(s.ecart, 0, 'un seul téléphone déréglé d’une heure ne décide pas');
    const an = P.reveillon(new Date(2026, 11, 31, 23, 59, 53)); assert.deepEqual(an, [7000, 2027]); assert.deepEqual(P.reveillon(new Date(2027, 0, 1, 0, 0, 4)), [-4000, 2027]); assert.equal(P.compte(7000), 7); assert.equal(P.compte(-4000), 0); assert.equal(P.compte(10001), null);
    const v = s.vue(1).minuit, vrai = P.reveillon(new Date()); if (Math.abs(vrai[0]) < 432e5) assert.ok(Math.abs(v[0] - vrai[0]) < 50 && v[1] === vrai[1]); else assert.equal(v, null, 'rien les autres jours');
    s.heure = () => new Date(2026, 11, 31, 23, 59, 53); assert.ok(Math.abs(s.vue(null).minuit[0] - 7000) < 5, 'la télé reçoit le temps qui reste'); s.demarrer(); clearTimeout(s.minuteur); s.jouer(); s.guetterMinuit(); assert.ok(s.pause, 'et la course se fige à cette heure-là');
  } finally { s.fermer(); }
});
test('photos : un petit JPEG, seize par course au plus et jamais deux dans la même seconde, pour la télé seulement ; le chef peut les couper, et chacun effacer les siennes', () => {
  const s = salon(), jpeg = 'data:image/jpeg;base64,' + 'A'.repeat(400), vues = () => s.pf.evenements.filter((e) => e.photo), envoyer = (v, id = 1) => { const j = s.joueur(id); if (j.aPhoto) j.aPhoto -= 1000; s.action(id, v); }; s.demarrer(); clearTimeout(s.minuteur); s.jouer(); try {
    for (const x of ['data:image/svg+xml;base64,' + 'A'.repeat(400), jpeg.slice(0, 60), 'data:image/jpeg;base64,' + 'A'.repeat(39000), jpeg + '"><script>', 5, null]) envoyer({ photo: x }); assert.equal(vues().length, 0); s.action(1, { photo: jpeg, q: 'nez', s: 71.6, f: 1 }); s.action(1, { photo: jpeg, q: 'nez' }); assert.equal(vues().length, 1, 'deux à la fois : une seule passe'); assert.deepEqual([vues()[0].q, vues()[0].note, vues()[0].tete], ['nez', 72, true]);
    envoyer({ photo: jpeg, q: 'constructor', s: 1e9, f: 'oui' }); envoyer({ photo: jpeg, s: '9' }); assert.deepEqual(vues().slice(1).map((e) => [e.q, e.note, e.tete]), [['ronde', 100, false], ['ronde', 0, false]]); for (let i = 0; i < 30; i++) envoyer({ photo: jpeg, q: 'cri' }); assert.equal(vues().length, 16); assert.ok(!JSON.stringify(s.vue(2)).includes('AAAA'), 'elle ne traîne pas dans l’état de la partie');
    assert.ok(s.photos[1]); s.action(1, { oubli: 1 }); assert.ok(!s.photos[1]); assert.ok(s.pf.evenements.some((e) => e.oubli === 1), 'la télé efface les siennes'); s.finir(); clearTimeout(s.minuteur); s.rejouer(); s.demarrer(); clearTimeout(s.minuteur); s.jouer(); envoyer({ photo: jpeg }); assert.equal(vues().length, 17, 'une nouvelle partie remet le compte à zéro');
    s.regler({ photos: false }); envoyer({ photo: jpeg }, 2); assert.equal(vues().length, 17);
  } finally { s.fermer(); }
});
test('un cri : le PC attend que tous les téléphones aient parlé, et une mesure en retard ne compte plus', async () => {
  const s = salon(); s.demarrer(); clearTimeout(s.minuteur); s.jouer(); try {
    clearInterval(s.boucle); const cris = () => s.monde.g.map((g) => g.st.cris); s.action(2, { v: 0.62 }); s.action(1, { v: 0.85 }); s.battre(0.05); assert.deepEqual(cris(), [0, 0], 'trop tôt pour juger'); await dors(75); s.battre(0.05); assert.deepEqual(cris(), [1, 0], 'le voisin n’a rien dit, son téléphone a seulement entendu');
    s.monde.g[0].gorge = 0.95; s.action(1, { v: 0.85 }); await dors(75); for (let i = 0; i < 6; i++) s.battre(0.05); assert.equal(cris()[0], 2, 'un peu trop tôt : il part dès que la voix revient'); s.monde.g[0].gorge = 0.5; s.action(1, { v: 0.85 }); await dors(75); for (let i = 0; i < 60; i++) s.battre(0.05); assert.equal(cris()[0], 2, 'bien trop tôt : perdu');
    for (const v of ['0.9', -1, 7, NaN, null, {}]) s.action(2, { v }); await dors(75); s.battre(0.05); assert.equal(cris()[1], 0); s.action(1, { n: 5, p: 0.5 }); s.action(1, { n: 4, p: -0.5 }); assert.equal(s.monde.g[0].p, 0.5);
  } finally { s.fermer(); }
});

// ---------- les gestes du téléphone ----------
test('position : la tête en bas, l’écran contre soi, et le téléphone que l’on regarde', () => {
  for (const [b, c] of [[50, 0], [90, 0], [20, 30], [0, 0], [70, -40]]) assert.ok(!B.pose(B.haut(b, c)), `${b} ${c}`); assert.ok(B.pose(B.haut(180, 0)) && B.pose(B.haut(165, 10))); assert.ok(!B.pose(B.haut(115, 0)), 'allongé sur un canapé, on ne se cache pas');
  for (const [b, c] of [[60, 0], [10, 5], [85, 0], [45, 30]]) { const H = B.haut(b, c); assert.ok(Math.abs(H[0] ** 2 + H[1] ** 2 + H[2] ** 2 - 1) < 1e-9); assert.ok(B.tour(H.map((x) => -200 * x), H) > 199, 'tourner à droite est positif, téléphone tenu n’importe comment'); }
});
// Un téléphone penché de r degrés à droite, couché en arrière de c, dans une main qui secoue : le poignet tremble, et le téléphone annonce son inclinaison comme un vrai.
const main2 = (r, c, t = 0, secoue = 0) => { const k = Math.PI / 180, o = secoue * Math.sin(t * 28), R = (r + 5 * o) * k, C = (c + 12 * o) * k, H = [-Math.cos(C) * Math.sin(R), Math.cos(C) * Math.cos(R), Math.sin(C)]; let b = Math.asin(H[1]), g = Math.atan2(-H[0], H[2]); if (Math.abs(g) > Math.PI / 2) { b = Math.PI - b; g = Math.atan2(H[0], -H[2]); } const V = B.haut(b / k, g / k); assert.ok(V.every((x, i) => Math.abs(x - H[i]) < 1e-9)); return V; };
test('pencher : secoué, un peu de travers ou couché à deux mains comme une barre de chariot, on va tout droit, puis du bon côté', () => {
  for (const r of [0, 11, -13, 90, 80, -90, -101, 180, 170]) for (const c of [10, 40, 58]) {
    const V = B.Volant(); let t = 0; const passer = (s, d, f) => { const l = []; for (let i = 0; i < s / 0.06; i++) { t += 0.06; const p = f ? V.repos(main2(r + d, c, t, 0.4), 0.06) : V.tourner(main2(r + d, c, t, 1), 0.06, 24); if (!f && i > 8) l.push(p); } return l; };
    passer(3, 0, true); const droit = passer(4, 0); assert.ok(Math.abs(moy(droit)) < 0.08 && Math.max(...droit.map(Math.abs)) < 0.4, `${r} ${c} : ${moy(droit).toFixed(2)}`);
    assert.ok(moy(passer(2, 20)) > 0.4, `${r} ${c} à droite`); assert.ok(moy(passer(2, -20)) < -0.4, `${r} ${c} à gauche`); const trop = Math.min(...passer(2.2, 64)); assert.ok(trop > 0.25, `${r} ${c} penché bien trop fort, on tourne toujours du même côté : ${trop.toFixed(2)}`);
  }
  const V = B.Volant(); for (let i = 0; i < 50; i++) V.repos(main2(0, 40), 0.06); let p, n = 0; do { p = V.tourner(main2(-90, 40), 0.06, 24); n++; } while (Math.abs(p) > 0.05 && n < 100); assert.ok(n * 0.06 < 2.7, 'tourné en pleine course, le téléphone est compris'); for (let i = 0; i < 9; i++) p = V.tourner(main2(-70, 40), 0.06, 24); assert.ok(p > 0.5);
});
test('secouer : la force compte, dans toutes les directions ; trembler, tourner ou poser le téléphone ne pousse pas', () => {
  const compter = (force, hz, axe, fps = 60, vire = 0) => { let n = 0; const S = B.Secousse(() => n++), h = suite(9), L = Math.hypot(...axe), dt = 1 / fps; for (let t = 0; t < 9; t += dt) { if (t < 1) n = 0; const c = vire * Math.sign(Math.sin(t * 2)) * Math.PI / 180, u = [-0.77 * Math.sin(c), 0.77 * Math.cos(c), 0.64]; S(1000 + t * 1000, u.map((x, i) => x * 9.81 + axe[i] / L * force * Math.sin(2 * Math.PI * hz * t) + (h() - 0.5) * 0.8)); } return n / 8; };
  const plein = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1]].flatMap((axe) => [50, 60, 120].map((fps) => compter(20, 4.5, axe, fps))); assert.ok(Math.min(...plein) > 4.5 && Math.max(...plein) < 5.6, 'à 20 m/s², cinq poussées par seconde partout : ' + plein.map((x) => x.toFixed(1)));
  const forces = [8, 12, 16, 20, 25].map((f) => compter(f, 4, [0, 0, 1])); forces.forEach((x, i) => assert.ok(!i || x > forces[i - 1] + 0.7, 'plus fort, plus vite : ' + forces.map((y) => y.toFixed(1)))); assert.ok(compter(70, 6, [0, 1, 0]) < 8.3, 'pas plus de huit');
  assert.equal(compter(0, 4, [0, 1, 0]), 0, 'posé sur la table'); assert.ok(compter(0, 4, [0, 1, 0], 60, 25) < 0.3, 'tourner n’est pas pousser'); assert.ok(compter(8, 7, [1, 0, 0]) < 1.4, 'le poignet qui tremblote');
});
test('champagne : secouer ne retourne rien, retourner compte une fois, téléphone droit, couché ou déjà tête en bas', () => {
  for (const r of [0, 15, 90, -90, 180]) for (const c of [15, 45]) { const f = B.Bouteille(); let t = 0; const passer = (s, d) => { let k = 0; for (let i = 0; i < s / 0.06; i++) { t += 0.06; if (f(main2(r + d, c, t, 1), 0.06)) k++; } return k; }; assert.equal(passer(4, 0), 0); assert.equal(passer(0.3, 180), 1, `${r} ${c}`); assert.equal(passer(2, 180), 0); assert.equal(passer(0.3, 0), 1); }
});
test('baguette : un vrai coup compte une fois, le bras qui revient et le poignet qui tremble ne comptent pas', () => {
  const coups = (f, s = 1.4) => { const l = [], b = B.Baguette((c) => l.push(c)); for (let t = 0; t < s * 1000; t += 16) b(t, f(t / 1000)); return l; }, bosse = (t, a, d) => (t > a && t < a + d ? Math.sin((t - a) / d * Math.PI) : 0);
  assert.deepEqual(coups((t) => 480 * bosse(t, 0.1, 0.2) - 300 * bosse(t, 0.34, 0.24)), [1]); assert.deepEqual(coups((t) => -480 * bosse(t, 0.1, 0.2)), [-1]); assert.deepEqual(coups((t) => 480 * bosse(t, 0.1, 0.18) - 480 * bosse(t, 0.75, 0.18)), [1, -1]); assert.deepEqual(coups((t) => 480 * bosse(t, 0.1, 0.18) + 480 * bosse(t, 0.75, 0.18)), [1, 1]); assert.deepEqual(coups((t) => 200 * Math.sin(t * 60)), []); assert.deepEqual(coups((t) => 700 * Math.sin(t * 90)), [], 'secouer n’est pas frapper');
});
test('voix : un cri tenu part une fois, une porte qui claque non, et la musique de la télé non plus', () => {
  const cris = (f, s = 3) => { const c = B.Cri(), l = []; for (let t = 0; t < s * 1000; t += 16) { const k = c.mesurer(t, f(t / 1000)); if (k !== null) l.push(k); } return l; }; const un = cris((t) => (t > 1 && t < 1.6 ? 0.85 : 0.1)); assert.equal(un.length, 1); assert.ok(Math.abs(un[0] - 0.85) < 0.01, 'la force suit la voix'); assert.equal(cris((t) => (t > 1 && t < 1.05 ? 0.95 : 0.1)).length, 0); assert.equal(cris(() => 0.38).length, 0); assert.equal(cris((t) => (t > 1 && t < 1.4 ? 0.6 : t > 1.4 && t < 1.8 ? 0.85 : 0.1)).length, 2, 'un voisin crie, puis moi par-dessus');
  for (const pas of [8, 16, 33]) { const c = B.Cri(); let quand = null; for (let t = 0; t < 2000; t += pas) if (c.mesurer(t, t > 1000 ? 0.7 : 0.15) !== null) quand = t; assert.ok(quand > 1080 && quand < 1140, `à ${Math.round(1000 / pas)} images par seconde, reconnu en ${quand - 1000} ms`); }
  { const c = B.Cri(), l = []; for (let t = 0; t < 6000; t += 16) if (c.mesurer(t, t > 1000 && t < 3500 || t > 4300 && t < 4900 ? 0.9 : 0.15) !== null) l.push(t); assert.equal(l.length, 2, 'un souffle écouté depuis son début ne devient pas un cri quand l’épreuve finit'); assert.ok(l[0] < 1200 && l[1] > 4300 && l[1] < 4450, `et le cri suivant passe : ${l}`); }
  const s = B.Souffle(); for (let i = 0; i < 100; i++) assert.equal(s(i * 16, 0.22), 0); assert.ok(s(1600, 0.7) > 0.9); const a = B.Aigu(); let v = 0; for (let i = 0; i < 20; i++) v = a(i * 60, 900); assert.ok(v > 0.95); const b = B.Aigu(); for (let i = 0; i < 20; i++) v = b(i * 60, 150); assert.equal(v, 0);
});
// La tablée parle, la chanson joue, et personne ne souffle : le ballon ne doit pas gonfler tout seul, ni refuser de se dégonfler à « STOP ! ». Un vrai souffle passe par-dessus, tient, et s'arrête net.
test('le bruit de la pièce ne gonfle pas le ballon, un vrai souffle si', () => {
  for (const pas of [16, 33]) for (const haut of [0.3, 0.4, 0.5]) { // haut : jusqu'où montent les voix et la musique
    const r = { seul: 0, n: 0, fort: 1, apres: 0 };
    for (let k = 1; k <= 8; k++) {
      const h = suite(k * 77 + 3), s = B.Souffle(); let but = 0.25, v = 0.25, fin = 0;
      for (let t = 0; t < 27000; t += pas) { // huit secondes de course, puis l'épreuve ; un souffle de trois secondes à la fin
        if (t > fin) { fin = t + 90 + 130 * h(); but = h() < 0.25 ? 0.18 : 0.2 + (haut - 0.2) * Math.sqrt(h()); } v += (but - v) * (1 - Math.exp(-pas / 25)); const souffle = t > 22000 && t < 25000, b = s(t, souffle ? 0.88 + 0.05 * h() : v, t > 8000);
        if (t > 8000 && t < 22000 || t > 26000) { r.n++; if (b > 0.1) r.seul++; } if (souffle && t > 22050) r.fort = Math.min(r.fort, b); if (t > 25030 && t < 25400) r.apres = Math.max(r.apres, b);
      }
    }
    assert.ok(r.seul / r.n < 0.03, `des bruits jusqu'à ${haut} : ${(100 * r.seul / r.n).toFixed(1)} % du temps, le ballon gonfle seul`); assert.ok(r.fort > 0.85, `un souffle de trois secondes ne faiblit pas : ${r.fort}`); assert.ok(r.apres < 0.3, `puis le silence est entendu : ${r.apres}`);
  }
});
// Le soir du nouvel an : la tablée rit et parle fort, la chanson monte et descend. Chaque syllabe dure un à deux dixièmes de seconde, et beaucoup montent aussi haut qu'une petite voix qui crie de loin.
test('une tablée qui parle fort ne fait pas crier les chariots, et on l’entend crier par-dessus', () => {
  const soiree = (k, crier) => {
    const h = suite(k * 13 + 5), C = B.Cri(), r = { seuls: 0, vrais: 0, bas: 0 }; let fin = 0, but = 0.3, v = 0.3, vu = -1, haut = 0;
    for (let t = 0; t < 62; t += 1 / 60) {
      if (t > fin) { fin = t + 0.08 + 0.2 * h(); but = h() < 0.25 ? 0.22 : 0.32 + 0.2 * h(); } v += (but - v) * 0.4; haut = v > 0.4 ? haut + 1 : 0; if (haut === 6) r.bas++; // six images au-dessus du seuil de base
      const n = Math.floor(t / 6), u = t - n * 6 - 3, moi = crier && u > 0 && u < 0.6 ? 0.72 + 0.1 * h() : 0, c = C.mesurer(t * 1000, Math.max(v, moi)); if (c === null || t < 2) continue; if (moi || (crier && u > 0 && u < 0.8)) { if (vu !== n) { vu = n; r.vrais++; } } else r.seuls++;
    } return r;
  };
  let seuls = 0, bas = 0; for (let k = 0; k < 6; k++) { const muet = soiree(k, false), voix = soiree(k, true); seuls += muet.seuls / 6; bas += muet.bas / 6; assert.equal(voix.vrais, 10, 'dix cris, dix entendus'); } console.log(`tablée : ${seuls.toFixed(1)} faux cris par minute, ${bas.toFixed(0)} syllabes au-dessus du seuil`); assert.ok(bas > 40, 'une vraie tablée dépasse sans arrêt le seuil de base'); assert.ok(seuls < 3, seuls.toFixed(1) + ' faux cris par minute');
});
// Quand la voix revient, le téléphone fait un bip, et il en joue bien d'autres. Son micro les entend aussi fort qu'un cri si le volume est à fond.
test('à plein volume, le téléphone ne crie pas tout seul, et un vrai cri passe toujours', () => {
  const code = readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), de = code.indexOf('function Retour()'), Retour = new Function(code.slice(de, code.indexOf('\n}', de) + 2) + '\nreturn Retour;')();
  const DT = 1024 / 48000, W = (d) => 10 ** (d / 10), niveau = (p) => Math.max(0, Math.min(1, (10 * Math.log10(p + 1e-10) + 48) / 40));
  const partie = (retirer, crier) => {
    const C = B.Cri(), R = Retour(), sons = Array(20).fill(0), micro = Array(16).fill(0), n = { seuls: 0, vrais: 0 }; let lance = 0, bip = 99;
    for (let i = 0; i < 90 / DT; i++) {
      const t = i * DT, pret = t - lance >= REGLES.cri.recharge, voix = crier && pret && t - lance > REGLES.cri.recharge + 0.6; bip = pret ? bip + 1 : -1;
      sons.push((bip < 6 ? W(-19 - 7 * bip) : 0) + (i % 170 < 14 ? W(-20) : 0)); // le bip, et un iPhone qui bourdonne 0,3 s à la place de vibrer
      const p = W(-50) + sons[sons.length - 4] + (voix ? W(-10) : 0), c = (micro.push(p), C.mesurer(t * 1000, niveau(retirer ? R(DT, micro.slice(-16), sons.slice(-16)) : p))); if (c !== null && pret) { n[voix ? 'vrais' : 'seuls']++; lance = t; }
    } return n;
  };
  const nu = partie(false, false).seuls; assert.ok(nu > 10, 'sans rien retirer, il crie tout seul, ' + nu + ' fois'); assert.equal(partie(true, false).seuls, 0); const n = partie(true, true); assert.equal(n.seuls, 0); assert.ok(n.vrais >= 14, `${n.vrais} vrais cris entendus`);
});
// Un salon. Le cri de chacun arrive dans sa main 4 à 9 dB plus fort qu'à un mètre, et à tous les autres par les murs, 1 dB plus fort qu'à un mètre. Voix et micros sont tirés au sort. Tout est en décibels.
test('dans un salon, tous les téléphones entendent le même cri, et il part du chariot de celui qui crie', () => {
  const W = (d) => 10 ** (d / 10), soiree = (n, k, juger) => {
    const h = suite(k * 7 + n), J = Array.from({ length: n }, () => ({ voix: 81 + 8 * h(), main: 4 + 5 * h(), micro: -115 + 8 * h(), C: B.Cri(), mur: 1, cri: null, quand: 1 + 3 * h(), pret: 0 })), O = new Oreille(), file = [], r = { voulus: 0, vrais: 0, seuls: 0 }; let tic = 0;
    const partir = (j, t) => { if (t < j.pret) return; j.pret = t + REGLES.cri.recharge; j.quand = j.pret + 0.4 + 3 * h(); if (!j.cri || t > j.cri.a + 1.1) r.seuls++; else if (!j.cri.vu) { j.cri.vu = true; r.vrais++; } };
    for (let t = 0; t < 60; t += 1 / 60) {
      const sons = J.map((j) => { if (t > j.quand) { j.cri = { a: t, dB: j.voix + 4 * h(), long: 0.45 + 0.4 * h() }; j.quand = 99; r.voulus++; } const u = j.cri && t - j.cri.a; if (j.cri && u > 1.1 && j.quand === 99) j.quand = Math.max(t + 0.5, j.pret + 0.4 + 3 * h()); return j.cri && u < j.cri.long ? W(j.cri.dB + Math.min(0, u * 200 - 14) - (Math.abs(u - 0.3) < 0.04 ? 7 : 0)) : 0; }), tout = sons.reduce((a, b) => a + b, 0) * W(1);
      J.forEach((j, i) => { j.mur += (tout - j.mur) * 0.4; const v = Math.max(0, Math.min(1, (10 * Math.log10(j.mur + sons[i] * W(j.main) + W(60 + 3 * h())) + j.micro + h() + 48) / 40)), c = j.C.mesurer(t * 1000, v); if (c !== null) { if (juger) file.push([t + 0.015 + 0.05 * h(), i, c]); else partir(j, t); } });
      while (file.length && Math.min(...file.map((x) => x[0])) <= t) { file.sort((a, b) => a[0] - b[0]); const [, i, c] = file.shift(); O.entendre(i, c, t); } if (t >= tic) { tic += 0.05; for (const b of O.juger(t)) partir(J[b.id], t); }
    } return r;
  };
  for (const n of [2, 4, 8]) { const s = [false, true].map((juger) => { const r = { voulus: 0, vrais: 0, seuls: 0 }; for (let k = 1; k <= 24 / n; k++) { const x = soiree(n, k, juger); for (const q in r) r[q] += x[q]; } return { seuls: r.seuls / (r.seuls + r.vrais), vrais: r.vrais / r.voulus, nombre: r.vrais }; }), dit = `à ${n} : ` + JSON.stringify(s); console.log(dit);
    assert.ok(s[0].seuls > 0.35, 'au seuil seul, trop de cris partent tout seuls, ' + dit); assert.ok(s[1].seuls < 0.25 && s[1].seuls < s[0].seuls / 2, dit); assert.ok(s[1].vrais > 0.85, dit); assert.ok(s[1].nombre > s[0].nombre, 'moins de cris volés, donc plus de vrais, ' + dit); }
});
test('qui a crié : seul, à deux en même temps, avec un micro bien plus sensible chez le voisin', () => {
  const O = new Oreille(), dire = (t, ...l) => { l.forEach(([id, v]) => O.entendre(id, v, t)); return O.juger(t + 0.07).map((b) => b.id); }; assert.deepEqual(dire(1, ['a', 0.5]), ['a'], 'seul, une petite voix suffit'); assert.deepEqual(dire(5, ['a', 0.8], ['b', 0.62]), ['a']); assert.deepEqual(dire(9, ['a', 0.8], ['b', 0.78]), ['a', 'b'], 'deux cris à la fois comptent tous les deux'); assert.deepEqual(O.juger(9.2), [], 'jamais deux fois');
  const S = new Oreille(); let t = 0; const jouer = (...l) => { t += 3; l.forEach(([id, v]) => S.entendre(id, v, t)); return S.juger(t + 0.07).map((b) => b.id); }; // le micro de c entend 8 dB de plus que les autres : au début, il croit crier avec a ou b, puis on le connaît
  for (let i = 0; i < 14; i++) { jouer(['a', 0.7], ['b', 0.53], ['c', 0.73]); jouer(['b', 0.7], ['a', 0.53], ['c', 0.73]); } assert.deepEqual(jouer(['a', 0.7], ['b', 0.53], ['c', 0.73]), ['a']); assert.deepEqual(jouer(['b', 0.7], ['a', 0.53], ['c', 0.73]), ['b']); assert.deepEqual(jouer(['c', 0.92], ['a', 0.53], ['b', 0.53]), ['c'], 'et quand c crie, c’est bien lui');
  const V = new Oreille(); t = 0; const seul = (id, v) => { t += 5; V.entendre(id, v, t); return V.juger(t + 0.07).length; }; for (let i = 0; i < 4; i++) assert.equal(seul('a', 0.85), 1); assert.equal(seul('a', 0.5), 0, 'un bruit bien plus faible que ses cris n’en est pas un'); assert.equal(seul('a', 0.72), 1, 'un cri un peu moins fort, si'); assert.equal(seul('d', 0.5), 1, 'une petite voix que l’on découvre passe'); assert.equal(seul('d', 0.5), 1);
  let essais = 1; while (!seul('a', 0.5)) essais++; assert.ok(essais > 1 && essais < 8, `le téléphone s’est éloigné : compris au bout de ${essais} essais`);
});
test('se cacher : le noir sous le pull se voit, une ombre non, et dans une pièce trop sombre la caméra passe la main', () => {
  const l = B.Lumiere(); let c; for (let i = 0; i < 8; i++) c = l.mesurer(110); assert.equal(c, false); l.mesurer(60); assert.equal(l.mesurer(60), false); l.mesurer(4); assert.equal(l.mesurer(3), true); l.mesurer(8); assert.equal(l.mesurer(8), true); l.mesurer(90); assert.equal(l.mesurer(95), false); assert.equal(l.aveugle(), false);
  const nuit = B.Lumiere(); for (let i = 0; i < 14; i++) c = nuit.mesurer(6); assert.equal(nuit.aveugle(), true); assert.equal(c, false, 'une pièce noire ne cache personne'); for (let i = 0; i < 14; i++) nuit.mesurer(70); assert.equal(nuit.aveugle(), false, 'on rallume, elle revoit'); const soir = B.Lumiere(); for (let i = 0; i < 6; i++) soir.mesurer(38); soir.mesurer(5); assert.equal(soir.mesurer(5), true, 'une lumière de fête suffit');
});
// Un code imprimé sur une ligne de clartés : m pixels par barre, un flou, du bruit, et une page blanche autour.
function ligne(n, m, { flou = 0, bruit = 0, large = 480, x0 = 90, envers = false } = {}) { const h = suite(n * 13 + 1), l = [0, 0, 0, 0, ...(envers ? B.barres(n).reverse() : B.barres(n)), 0, 0, 0, 0], p = Array.from({ length: large }, (_, i) => { const k = Math.floor((i - x0) / m); return k >= 0 && k < l.length ? (l[k] ? 25 : 235) : 120; }), q = p.map((_, i) => { let s = 0, w = 0; for (let d = -flou; d <= flou; d++) if (p[i + d] !== undefined) { s += p[i + d]; w++; } return s / w + (h() - 0.5) * bruit; }); return Float32Array.from(q); }
test('caméra : lente à s’ouvrir comme sur un vrai téléphone, on ne la redemande pas ; refusée ou trop tard, rien ne reste allumé', async () => {
  let t = 0, veut = 'avant', montre = null; const l = [], tours = async (ms) => { for (let k = 0; k < ms; k += 60) { t += 60; o.vouloir(veut); } await dors(0); }, allumes = () => l.filter((x) => x.f && x.f.active).map((x) => x.q), repond = async (x) => { x.f = { active: true, getTracks: () => [{ stop() { x.f.active = false; } }] }; x.ok(x.f); await dors(0); };
  const o = B.Obturateur({ heure: () => t, voulue: () => veut, ouvrir: (q) => new Promise((ok, non) => l.push({ q, ok, non })), poser: (f) => { montre = f; } });
  await tours(900); assert.equal(l.length, 1, 'une seule demande en neuf dixièmes de seconde'); await repond(l[0]); assert.equal(montre, l[0].f); await tours(5000); assert.equal(l.length, 1);
  veut = 'arriere'; await tours(700); assert.deepEqual([l.length, allumes()], [2, []], 'la première s’éteint avant que l’autre ne s’allume'); veut = null; await tours(60); await repond(l[1]); assert.deepEqual([montre, allumes(), o.la()], [null, [], null], 'arrivée quand on n’en veut plus : elle s’éteint toute seule');
  veut = 'avant'; await tours(60); l[2].non(new Error('occupée')); await dors(0); await tours(900); assert.equal(l.length, 3); await tours(400); assert.equal(l.length, 4, 'refusée : on retente une seconde plus tard'); await repond(l[3]); l[3].f.active = false; await tours(3000); assert.equal(l.length, 5, 'perdue : on la rouvre');
  o.fin(); await repond(l[4]); await tours(3000); assert.deepEqual([l.length, allumes(), montre], [5, [], null], 'la partie est finie');
});
test('caméra : tombée toute seule, muette ou figée, elle revient ; après un refus ou pendant que le téléphone dort, on ne redemande rien', async () => {
  let t = 0, veut = 'avant', avance = true, panne = null; const l = [], tours = async (ms) => { for (let k = 0; k < ms; k += 60) { t += 60; o.vouloir(veut); await dors(0); } };
  const o = B.Obturateur({ heure: () => t, voulue: () => veut, vive: () => avance, poser: () => {}, ouvrir: (q) => { if (panne) { l.push(panne); return Promise.reject(Object.assign(new Error(panne), { name: panne })); } const p = { readyState: 'live', muted: false }, f = { active: true, p, getVideoTracks: () => [p], getTracks: () => [{ stop() { f.active = false; p.readyState = 'ended'; } }] }; l.push(f); return Promise.resolve(f); } });
  const vifs = () => l.filter((f) => f.active).length, tombe = async (f, ms, n, quoi) => { const avant = l.length; f(l.at(-1)); await tours(ms); assert.deepEqual([l.length - avant, vifs()], [n, 1], quoi); avance = true; await tours(30000); assert.deepEqual([l.length - avant, vifs()], [n, 1], quoi + ', puis plus rien'); };
  await tours(30000); assert.equal(l.length, 1, 'ouverte une fois, elle le reste'); await tombe((f) => { f.p.readyState = 'ended'; }, 300, 1, 'terminée'); await tombe((f) => { f.p.muted = true; }, 3000, 1, 'muette'); await tombe(() => { avance = false; }, 3000, 1, 'figée');
  await tombe((f) => { f.p.muted = true; setTimeout(() => { f.p.muted = false; }, 0); }, 300, 0, 'muette un instant'); l.at(-1).p.muted = true; t += 60000; o.vouloir(veut); await tours(1800); l.at(-1).p.muted = false; await tours(1000); assert.equal(l.length, 4, 'le téléphone a dormi une minute : au réveil, elle a le temps de revenir seule');
  panne = 'NotReadableError'; l.at(-1).p.readyState = 'ended'; await tours(120000); const n = l.length - 4; assert.ok(n >= 6 && n <= 11, 'prise par une autre application : ' + n + ' essais en deux minutes, de plus en plus espacés'); panne = null; await tours(21000); assert.equal(vifs(), 1);
  panne = 'NotAllowedError'; l.at(-1).p.readyState = 'ended'; const k = l.length; await tours(300000); assert.equal(l.length, k + 1, 'le joueur a dit non : une seule fois'); panne = null; await o.ouvrir('avant'); await tours(5000); assert.equal(vifs() >= 1, true, 'il change d’avis');
});
test('codes-barres : trente-deux numéros, lus à l’endroit comme à l’envers, de loin comme de près, et jamais un faux', () => {
  const tous = Array.from({ length: 32 }, (_, n) => n); assert.equal(new Set(tous.map((n) => B.barres(n).join(''))).size, 32); for (const n of tous) { const b = B.barres(n); assert.equal(b.length, 20); assert.equal(b.filter(Boolean).length, 11); assert.equal(B.numero(b), n); assert.equal(B.numero([...b].reverse()), n); for (const [m, o] of [[2.6, { bruit: 14 }], [4, { flou: 1, bruit: 20 }], [9, { flou: 2, bruit: 20, envers: true }], [15, { flou: 4, x0: 20 }]]) assert.equal(B.lireLigne(ligne(n, m, o)), n, `${n} à ${m} pixels par barre`); }
  const h = suite(77); let faux = 0; for (let k = 0; k < 1500; k++) { const p = new Float32Array(480); let i = 0; while (i < 480) { const w = 2 + h() * 14, v = h() * 255; for (let j = 0; j < w && i < 480; j++) p[i++] = v; } if (B.lireLigne(p) >= 0) faux++; } assert.ok(faux <= 3, 'rayures au hasard prises pour un code : ' + faux); const s = B.Lecteur(); assert.equal(s({ 5: 1 }), -1, 'une seule ligne ne suffit pas'); assert.equal(s({ 5: 1 }), 5, 'deux images à la suite, oui'); assert.equal(s({ 7: 2 }), 7);
});
test('vrai téléphone : tourner, taper et trinquer se lisent dans les mesures du capteur', () => {
  let f; const avant = [globalThis.window, globalThis.Capteurs]; globalThis.window = { addEventListener: (q, g) => { f = g; }, removeEventListener: () => { f = null; } }; globalThis.Capteurs = { incline: true, beta: 60, gamma: 0 }; try {
    const o = B.brancher(), H = B.haut(60, 0); let t = 1000, tchin = 0; const vit = [], mesure = (w, a = [0, 8.5, 4.9]) => f({ timeStamp: (t += 16), accelerationIncludingGravity: { x: a[0], y: a[1], z: a[2] }, rotationRate: w && { alpha: w[0], beta: w[1], gamma: w[2] } }); o.baguette = (s) => vit.push(s); o.coup = () => tchin++;
    for (let i = 0; i < 125; i++) mesure(H.map((x) => -180 * x)); assert.ok(Math.abs(o.tourne - 360) < 8, 'deux secondes à 180 degrés par seconde font un tour : ' + o.tourne); assert.equal(vit.length, 0, 'danser n’est pas frapper'); for (let i = 0; i < 12; i++) mesure(H.map((x) => -480 * x)); for (let i = 0; i < 40; i++) mesure([0, 0, 0]); assert.deepEqual(vit, [1]);
    assert.equal(tchin, 0); mesure([0, 0, 0], [9, 14, 5]); assert.equal(tchin, 1); mesure([0, 0, 0]); mesure([0, 0, 0], [9, 14, 5]); assert.equal(tchin, 1, 'un choc ne sonne qu’une fois'); mesure(null, [null, null, null]); o.fin(); assert.equal(f, null);
  } finally { [globalThis.window, globalThis.Capteurs] = avant; }
});
test('photo de groupe : de 2 à 10, aucun visage derrière un ballon, une tête ou un corps', () => {
  const { PHOTO, CLASSE } = new Function(/var PILE = [^;]+;/.exec(readFileSync(new URL('../public/baston-dessin.js', import.meta.url), 'utf8'))[0] + ' return { PHOTO, CLASSE };')(), p = Math.atan2(2.1, 6.4);
  // Un disque vu par la caméra de la photo, à 4,4 m de haut et 2,2 m avant les caisses : [de côté, de haut, rayon, distance].
  const disque = (x, y, d, r) => { const v = y - 4.4, s = d + 2.2, z = s * Math.cos(p) - v * Math.sin(p); return [x / z, (v * Math.cos(p) + s * Math.sin(p)) / z, r / z, z]; };
  const visage = ([x, d, h = 0]) => disque(x, h + 1.38, d - 0.42, 0.34), devant = ([x, d, h = 0]) => [disque(x, h * 1.42 + 3.17, d - 0.5, 0.44), visage([x, d, h]), disque(x, h + 0.75, d - 0.42, 0.42)];
  assert.equal(PHOTO.length, 7); assert.equal(CLASSE.length, 10);
  for (let n = 2; n <= 10; n++) { const l = (n > 7 ? CLASSE : PHOTO).slice(0, n); l.forEach((b, k) => { const v = visage(b); l.forEach((a, i) => { if (i !== k) for (const o of devant(a)) if (o[3] < v[3]) assert.ok(Math.hypot(o[0] - v[0], o[1] - v[1]) > o[2] + v[2], `à ${n}, le n° ${i + 1} cache le n° ${k + 1}`); }); }); }
});
test('feuille de style : chaque règle part d’une classe préfixée, rien ne déborde sur la plateforme', () => { const css = readFileSync(new URL('../public/baston.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(/,(?![^(]*\))/)) assert.ok(/^\s*(@|from|to|[\d.]+%)/.test(x) || /\.bt-/.test(x) || /^\s*\.n\d+ fig/.test(x), x); });

// ---------- des parties entières, par le réseau ----------
const PORT = 38200 + Math.floor(Math.random() * 180) * 10, base = `http://127.0.0.1:${PORT}`, JPEG = 'data:image/jpeg;base64,' + 'B'.repeat(900); let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-bt-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 300; i++) { try { await fetch(base); break; } catch { await dors(100); } } // une machine chargée met parfois plus de huit secondes à démarrer
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps).slice(0, 200) + ' → ' + JSON.stringify(j)); return j; }
async function ecouter(chemin, f) { const coupe = new AbortController(), r = await fetch(base + chemin, { signal: coupe.signal }); (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (l.startsWith('data: ')) f(JSON.parse(l.slice(6))); } } } catch (e) { if (e.name !== 'AbortError') journal += 'TypeError du flux ' + e.stack; } })(); return () => coupe.abort(); }
// Ce que ferait une main habile, à partir de ce que son écran reçoit. t.n numérote les mesures.
function main(t, s, m) {
  const i = s.monde.chariots.indexOf(t.id), v = m.j[i]; if (!v) return null; const S = P.parcours(s.monde.graine, s.monde.lieu, s.monde.epreuves).segs[v[4]], T = v[3] === 2 ? (m.t - m.go[(v[4] - 1) / 2][1]) / 1000 : 0;
  if (v[3] === 0) return v[7] >= 100 ? { c: 0.8 } : { k: 2, n: ++t.n, p: Math.sin(m.t / 900 + i) * 0.6 }; if (v[3] !== 2) return null;
  switch (S.q) {
    case 'guirlande': return { w: 30 * P.sensGuirlande(S, v[0] / 100) }; case 'baguettes': return { g: ++t.n % 2 ? 1 : -1 }; case 'serpillere': return S.passes.some((_, k) => { const r = P.passage(S, k, v[0] / 100) - T; return r > 0 && r < 0.35; }) ? { j: 1 } : null;
    case 'champagne': return v[6] === 1 ? { r: 1 } : { k: 2 }; case 'ballon': return { n: ++t.n, b: v[5] > 70 || v[6] ? 0 : 0.9 }; case 'vitrine': return { n: ++t.n, b: 0.9, a: 0.8 };
    case 'vigile': return P.regard(S, T + 0.4) ? { n: ++t.n, o: 1 } : { n: ++t.n, o: 0, k: 2 }; case 'scan': return { q: (i + 1 + (++t.n % (m.j.length - 1))) % m.j.length }; default: return v[5] ? { z: 1 } : { m: 4 };
  }
}
// Un téléphone simulé. mode : 'bon' joue, 'muet' ne touche à rien. Tous sont prêts.
async function telephone(pseudo, mode = 'bon', options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: [], phases: new Set(), offres: 0, photos: 0, toasts: [], ev: {}, n: 0 }; let fait = '', tour = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti) t.erreur ||= x; });
  const etat = (s) => { t.phases.add(s.phase); if (s.phase === 'bilan') { t.bilans[s.manche - 1] = s; if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; doux({ type: 'offrir', cible: s.joueurs.find((j) => !j.bot && j.id !== t.id).id }); } } const k = s.phase + s.manche; if (k === fait || s.pause) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); };
  t.fermer = await ecouter('/api/flux?t=' + jeton, (m) => {
    if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); return; } if (m.type !== 'trame' || m.raz) return; if (m.photo) { t.photos++; return; } if (m.toast) { t.toasts.push(m.toast); return; }
    t.trame = m; for (const e of m.ev) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode === 'bon' && s && s.phase === 'jeu' && s.monde && m.m === s.manche && ++tour % 2) { const v = main(t, s, m); if (v) doux({ type: 'jeu', v }); }
  });
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(8)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat && t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'baston' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Les points suivent le classement affiché, le classement suit l'heure de passage en caisse, et l'on gagne deux points en moyenne, à toutes les tailles de table (au barème arrondi de LAIP près).
function verifier(b) { const L = Object.values(b.resultat.lignes).filter((l) => !l.neutre).sort((x, y) => x.place - y.place), n = L.length; for (let i = 1; i < n; i++) assert.ok(L[i].points <= L[i - 1].points); assert.ok(Math.abs(L.reduce((s, l) => s + l.points, 0) / n / b.resultat.fois - 2) < 0.15, JSON.stringify(L.map((l) => l.points))); assert.equal(L[0].place, 1); assert.equal(new Set(L.map((l) => l.detail)).size, n, 'chacun sa mention'); assert.ok(b.verres.length <= 2); }

test('trois courses, cinq chariots : la pause fige tout, la télé seule voit les photos, le dernier trinque, et l’on trinque pour de vrai à la fin', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'bon', adulte), tv = { photos: 0, trames: 0 }, fermerTv = await ecouter('/api/flux?vue=tv', (m) => { if (m.photo) tv.photos++; if (m.j) tv.trames++; }); await table(a, b, c);
  await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', tours: 3, niveau: 'normal', alcool: true, corse: true }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'jeu', 'jeu'); for (let i = 0; i < 5; i++) await b.agir({ type: 'jeu', v: { photo: JPEG, q: 'cri' } });
  await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t; await dors(400); assert.equal(a.trame.t, t, 'plus rien ne bouge'); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.length, 3); a.bilans.forEach((x, i) => { verifier(x); assert.equal(x.resultat.fois, i === 2 ? 2 : 1); }); assert.equal(new Set(a.bilans.flatMap((x) => x.resultat.epreuves)).size, 9, 'les neuf rayons dans la soirée'); assert.ok(a.ev.cri > 5 && a.ev.go === 9 && a.ev.arrive === 15, JSON.stringify(a.ev)); for (const q of ['annonce', 'decompte', 'jeu', 'arret', 'bilan', 'fin']) assert.ok(a.phases.has(q), q);
  assert.equal(tv.photos, 1, 'cinq photos dans la même seconde : une seule passe'); assert.equal(a.photos + b.photos + c.photos, 0); assert.ok(tv.trames > 100); const dues = a.bilans.filter((x) => { const rois = x.joueurs.filter((y) => x.resultat.lignes[y.id].ok); return rois.length === 1 && !rois[0].bot; }).length; assert.equal(a.offres + b.offres + c.offres, dues, 'à trois et plus, en corsé, un vainqueur humain seul en tête offre toujours');
  const pos = f.classement.map((x) => x.pos); assert.deepEqual(pos, [...pos].sort((x, y) => y - x)); assert.equal(new Set(f.classement.map((x) => x.lecon)).size, 5); await Promise.all([a.agir({ type: 'jeu', v: { toc: 1 } }), b.agir({ type: 'jeu', v: { toc: 1 } })]); await dors(100); assert.equal(c.toasts.length, 1); assert.deepEqual([...c.toasts[0]].sort(), [a.id, b.id].sort());
  assert.equal((await (await fetch(base + '/api/joueurs/' + a.id)).json()).historique[0].jeu, 'baston'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); fermerTv(); propre(a, b, c);
});
test('à dix : un départ et un retour en pleine course, un retardataire, des gestes absurdes, et pas de onzième', { timeout: 120000 }, async () => {
  const a = await telephone('Prems'), b = await telephone('Bis'), c = await telephone('Ter'), g = await telephone('Quater'), d = await telephone('Tard'), e = await telephone('Trop'), id = await table(a, b, c, g); for (let i = 0; i < 5; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', tours: 3, niveau: 'feroce' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'jeu', 'jeu'); assert.equal(new Set(a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur)).size, 5, 'on reconnaît chaque joueur IA');
  await d.agir({ type: 'rejoindre', salon: id }); await e.agir({ type: 'rejoindre', salon: id }, 400); b.parti = true; await b.agir({ type: 'quitter' }); await dors(60); await b.agir({ type: 'rejoindre', salon: id }); b.parti = false;
  for (const v of [{ n: 1, p: 'x' }, { k: 1e9, b: null }, 'rien', null, { q: -1, w: 1e99, m: [] }, { photo: 'x'.repeat(20000) }]) await a.agir({ type: 'jeu', v }); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(f.classement.length, 10); assert.ok(a.bilans[0].resultat.lignes[d.id].neutre, 'le retardataire attend la course suivante'); assert.ok(!a.bilans[1].resultat.lignes[d.id].neutre); a.bilans.forEach(verifier); propre(a, b, c, g, d, e);
});
test('deux téléphones posés sur la table : la course finit quand même ; un mineur n’a pas l’ambiance corsée', { timeout: 60000 }, async () => {
  const a = await telephone('Muet', 'muet'), b = await telephone('Autre', 'muet'); await table(a, b); await a.agir({ type: 'regler', ambiance: 2 }, 400); await a.agir({ type: 'regler', tours: 1 }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 50000); assert.equal(a.bilans.length, 1); assert.equal(f.classement.length, 2); assert.equal(a.photos, 0); propre(a, b);
});
