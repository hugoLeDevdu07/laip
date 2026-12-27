// Un Seul Corps : la rue, le pas, l'équilibre, les bras, la voix, les chutes, les absents, les gestes du corps, l'équilibre des nuits, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ABSENT, HOQUET, Monde, TERRE, VENT, VOIX } from '../lib/geant-monde.js';
import { Geant, NUIT, PART } from '../lib/geant.js';
import { beteVierge } from '../lib/bete.js';
import { profilVierge } from '../lib/memoire.js';
import { JEUX, Salon } from '../lib/salon.js';
import { partie, soiree, tirage } from './geant-mesures.js';
import '../public/geant-gestes.js';

const R = globalThis.GeantRegles, C = globalThis.GeantGestes, { PIED, COQ } = R, LIEUX = Object.keys(R.LIEUX), dors = (ms) => new Promise((o) => setTimeout(o, ms)), moy = (l) => l.reduce((a, b) => a + b, 0) / l.length, pas = 0.05;
const vu = (l, q) => l.filter((e) => e[0] === q).length, ids = (n) => Array.from({ length: n }, (_, i) => i + 1);
// Une étape où personne ne joue tout seul : c'est l'essai qui fait les gestes. Sans vent ni hoquet, sauf si on les demande. obs, hauts : la rue qu'on veut.
function monde(n, o = {}) {
  const m = new Monde({ lieu: 'village', hasard: R.graine(o.graine || 7), joueurs: ids(n).map((id) => ({ id, adresse: 0.5, ia: () => (o.ia || []).includes(id) })), ...o }); if (!o.meteo) m.ventA = m.hicA = 1e9;
  if (o.obs || o.hauts || o.vide) Object.assign(m.R, { obs: (o.obs || []).map((x, id) => ({ id, p: 0, ...x })), hauts: (o.hauts || []).map((x, id) => ({ id: 100 + id, ...x })) }); return m;
}
const de = (m, membre) => m.qui[membre][0];
// Avance de s secondes, geste(m) avant chaque pas. droit : le bassin tient tout seul.
function tourner(m, s, geste, droit = true) { const ev = []; for (let i = 0; i < Math.round(s / pas) && !m.fini; i++) { if (droit) m.a = m.va = 0; for (const g of m.g) g.bouge = m.t; if (geste) geste(m); m.pas(pas); ev.push(...m.ev); m.ev = []; } return ev; }
const lever = (m, i, u) => m.geste(de(m, i ? 'jambeD' : 'jambeG'), { u });

// ---------- la rue et les rôles ----------
test('rue : on peut toujours passer, rien ne se chevauche, et rien ne pend ni ne barre la route quand personne ne tient le membre', () => {
  for (const lieu of LIEUX) for (const niveau of ['doux', 'normal', 'feroce']) for (let k = 1; k <= 25; k++) for (const [bras, bouche] of [[0, 0], [1, 0], [2, 1]]) {
    const r = R.rue(k * 7919, { lieu, niveau, bras, bouche }), dit = `${lieu} ${niveau} ${k}`, f = [0, 1].map((c) => r.obs.filter((o) => o.c === c || o.c === 2)), libre = [0, 1].map((c) => { const l = [0]; for (let q = 4; q <= (r.long + 1) * 20; q++) { const z = q / 20, d = PIED.long - PIED.frole; if (!f[c].some((o) => o.t !== 'train' && z + d > o.a - (o.g || 0) && z - d < o.b + (o.g || 0))) l.push(q); } return l; });
    // Un chemin de pas existe toujours, en posant un pied après l'autre, sans grand écart, même si les moutons sont au pire endroit.
    const vus = new Set(['0 0 0']), file = [[0, 0, 0]]; let loin = 0; while (file.length && loin < r.long * 20) { const [i, moi, autre] = file.pop(); for (const q of libre[i]) if (q > moi && q >= autre && q <= autre + PIED.ecart * 20 - 4) { const n = `${1 - i} ${autre} ${q}`; if (!vus.has(n)) { vus.add(n); file.push([1 - i, autre, q]); loin = Math.max(loin, autre); } } } assert.ok(loin >= r.long * 20, `${dit} : bloqué à ${loin / 20}`);
    for (const c of [0, 1]) { const l = f[c].map((o) => [o.a - (o.g || 0), o.b + (o.g || 0)]).sort((x, y) => x[0] - y[0]); l.forEach((x, i) => { if (i) assert.ok(x[0] >= l[i - 1][1] - 1e-9, `${dit} : deux obstacles l’un dans l’autre`); }); }
    assert.equal(r.hauts.length > 0, bras > 0); assert.equal(r.obs.some((o) => o.t === R.LIEUX[lieu].foule), bouche > 0); for (const o of r.obs) { assert.ok(R.TYPES[o.t] && o.b > o.a && o.a > 0.5, dit); assert.ok(o.h <= 0.86, 'un genou levé passe tout'); } if (bras === 1) assert.ok(r.hauts.every((o) => o.c === 2), 'une seule personne pour les deux bras : jamais deux ordres contraires');
  }
});
test('étapes : le village d’abord, sa maison à la fin, jamais deux fois le même lieu, et chacun change de membre', () => {
  for (let i = 0; i < 60; i++) for (const d of ['court', 'normal', 'long']) { const p = R.programme(d, Math.random); assert.equal(p.length, R.ETAPES[d]); assert.equal(p[0], 'village'); assert.equal(p.at(-1), 'montagne'); assert.equal(new Set(p).size, p.length); }
  for (let n = 1; n <= 8; n++) {
    const T = R.table(n), membres = T.flatMap((r) => R.ROLES[r].membres); assert.equal(T.length, n, 'un rôle chacun'); for (const k of ['yeux', 'jambeG', 'jambeD', 'bassin']) assert.ok(membres.includes(k), `${k} à ${n}`); assert.equal(membres.length - (n === 8 ? 1 : 0), new Set(membres).size, 'deux personnes ne tiennent jamais le même membre, sauf les deux yeux à huit');
    const joue = ids(n).map(() => []); for (let e = 0; e < 4; e++) { const r = R.distribuer(ids(n), e); assert.deepEqual(Object.values(r).sort(), [...T].sort()); ids(n).forEach((id, i) => joue[i].push(r[id])); }
    for (const l of joue) { if (n >= 4) assert.equal(new Set(l).size, 4, `à ${n}, quatre membres différents en quatre étapes`); if (n >= 2) assert.ok(l.some((r) => /^jambe/.test(r)), `à ${n}, chacun est une jambe au moins une fois`); if (n === 8 || n <= 4) assert.ok(l.some((r) => /yeux|oeil|tout/.test(r)), `à ${n}, chacun est les yeux au moins une fois`); }
  }
});

// ---------- la marche ----------
test('marche : le pied avance tant qu’il est levé, moins vite s’il est haut, et se pose là où il est', () => {
  const loin = (u) => { const m = monde(4, { vide: true }); tourner(m, 1.2, () => lever(m, 0, u)); tourner(m, 0.4, () => lever(m, 0, 0)); assert.equal(m.pieds[0].h, 0); assert.equal(m.pieds[1].z, 0); return m.pieds[0].z; };
  assert.ok(loin(0.4) > loin(1) + 0.1, 'lever à fond coûte du chemin'); assert.ok(loin(0.6) > 0.5);
  const m = monde(4, { vide: true }), ev = tourner(m, 3, () => lever(m, 0, 0.5)); assert.equal(vu(ev, 'pose'), 0); assert.ok(m.pieds[0].z <= PIED.ecart + 1e-9, 'jamais plus loin que le grand écart'); assert.equal(vu(ev, 'tombe'), 0);
  const e = tourner(m, 1.6, () => lever(m, 0, 0.5)); assert.equal(vu(e, 'tombe'), 1, 'à force de rester en l’air, le grand écart'); assert.equal(m.chute.genre, 'ecart'); assert.equal(m.betises[0].m, 'jambeG');
  const f = monde(4, { vide: true }); tourner(f, 1, () => { lever(f, 0, 0.6); lever(f, 1, 0.6); }); assert.equal(f.chute.genre, 'fesses', 'les deux jambes en l’air');
  const j = monde(2, { vide: true }), g = de(j, 'jambeG'); assert.equal(g.role, 'jambes'); const d = []; for (let k = 0; k < 6; k++) { const de = j.pieds.map((p) => p.z), ev = tourner(j, 0.8 + 0.3 * k, () => j.geste(g, { u: 0.5 })); tourner(j, 0.4, () => j.geste(g, { u: 0 })); const i = ev.find((e) => e[0] === 'leve')[1]; d.push(i); assert.ok(de[i] <= de[1 - i] + 0.02, 'à deux, c’est toujours le pied de derrière qui part'); assert.equal(j.pieds[1 - i].z, de[1 - i]); } assert.equal(new Set(d).size, 2);
});
test('au doigt : chaque pouce tient sa jambe, un message sur l’une ne fait pas tomber l’autre', () => {
  const m = monde(1, { vide: true }), g = m.g[0]; assert.equal(g.role, 'tout'); let k = 0; const ev = tourner(m, 1.8, () => m.geste(g, k++ % 3 ? { g: 0.5 } : { d: 0 })); assert.equal(vu(ev, 'leve'), 1); assert.equal(vu(ev, 'pose'), 0); assert.ok(m.pieds[0].z > 1); assert.equal(m.pieds[1].z, 0);
});
test('obstacles : on passe par-dessus assez haut, on tape dedans trop bas, on écrase en se posant, une crevasse retient le pied', () => {
  const obs = [{ t: 'maison', c: 0, a: 0.5, b: 0.95, h: 0.6 }], va = (u, s) => { const m = monde(4, { obs }), ev = tourner(m, s, () => lever(m, 0, u)); ev.push(...tourner(m, 0.5, () => lever(m, 0, 0))); return [m, ev]; };
  let [m, ev] = va(0.8, 2.6); assert.equal(vu(ev, 'choc') + vu(ev, 'ecrase'), 0); assert.ok(m.pieds[0].z > 1.1); assert.equal(m.mange, 0);
  [m, ev] = va(0.4, 0.9); assert.equal(vu(ev, 'choc'), 1); assert.ok(m.pieds[0].coince > 0); assert.equal(m.betises[0].t, 'maison'); assert.equal(m.mange, COQ.base + COQ.plus); assert.equal(de(m, 'jambeG').betises, 1); assert.equal(de(m, 'yeux').betises, 0.5, 'les yeux en prennent la moitié');
  [m, ev] = va(0.8, 1.5); assert.equal(vu(ev, 'ecrase'), 1); const z = m.pieds[0].z; tourner(m, PIED.choc - 0.6, () => lever(m, 0, 0.8)); assert.equal(m.pieds[0].z, z, 'le pied reste pris'); tourner(m, 1, () => lever(m, 0, 0.8)); assert.ok(m.pieds[0].z > z, 'puis il repart, sans avoir à reposer son genou');
  const c = monde(4, { obs: [{ t: 'crevasse', c: 2, a: 0.5, b: 1.05, h: 0 }] }); tourner(c, 1.2, () => lever(c, 0, 0.5)); tourner(c, 0.3, () => lever(c, 0, 0)); assert.equal(c.betises[0].t, 'crevasse'); assert.ok(c.pieds[0].coince > PIED.choc - 0.1);
  const q = monde(4, { obs: [{ t: 'maison', c: 1, a: 0.5, b: 0.95, h: 0.6 }] }); tourner(q, 1.5, () => lever(q, 0, 0.3)); assert.equal(q.betises.length, 0, 'ce qui est à droite ne gêne pas le pied gauche');
});
test('trains : ils ne renversent que ce qui est sur la voie, une seule fois par passage, et la cloche prévient', () => {
  const o = { id: 0, t: 'train', c: 2, a: 1, b: 1.46, h: 0.44, p: 0 }; let sonne = 0, passe = 0; for (let t = 0; t < 9; t += 0.05) { const u = R.train(o, t); if (u.passe !== null) passe++; else if (u.cloche) sonne++; } assert.ok(Math.abs(passe * 0.05 - R.TRAIN.passe) < 0.11 && Math.abs(sonne * 0.05 - R.TRAIN.cloche) < 0.11);
  for (const [z, touche] of [[1.2, 1], [0.3, 0], [2.1, 0]]) { const m = monde(4, { obs: [{ ...o, p: 0.6 }] }); m.pieds[0].z = z; m.pieds[1].z = z > 1 ? 1.95 : 0; const ev = tourner(m, 8); assert.equal(vu(ev, 'train'), touche, `pied en ${z}`); if (touche) assert.ok(m.pieds[0].z + PIED.long <= 1 || m.pieds[0].z - PIED.long >= 1.46, 'il finit hors de la voie'); }
});
test('coqs : six secondes de nuit, puis huit, puis dix si les bêtises se suivent, et le calme les fait taire', () => {
  const m = monde(4, { vide: true }), prix = []; const casse = () => { const a = m.mange; m.betise('jambeG', 'maison'); prix.push(m.mange - a); }; casse(); casse(); casse(); casse(); m.t += COQ.echo + 0.1; casse(); assert.deepEqual(prix, [6, 8, 10, 10, 6]); assert.equal(m.nuit, m.t + 40);
  const p = monde(4, { vide: true, plafond: 6 }); p.betise('jambeG', 'maison'); p.pas(pas); assert.equal(p.fini, 'porte', 'au-delà de sa part de nuit, la dépanneuse'); const a = monde(4, { vide: true }); a.pieds[0].z = a.pieds[1].z = a.R.long; a.pas(pas); assert.equal(a.fini, 'arrive');
});

// ---------- l'équilibre, les bras, la voix ----------
test('bassin : lâché, il tombe ; tenu avec un quart de seconde de retard, il reste debout ; les bras tendus aident', () => {
  const tient = (retard, gain, graine = 3, s = 60) => { const m = monde(4, { vide: true, lieu: 'champs', meteo: true, graine }), l = [], b = de(m, 'bassin'); for (let i = 0; i < s / pas; i++) { for (const g of m.g) g.bouge = m.t; l.push([m.a, m.va]); const [a, v] = l[Math.max(0, l.length - 1 - Math.round(retard / pas))]; m.geste(b, { p: -gain * (a + 0.32 * v) }); m.pas(pas); if (m.chutes) return m.t; } return s; };
  const G = ids(12), lache = G.map((k) => tient(0.25, 0, k)); assert.ok(Math.max(...lache) < 20 && moy(lache) < 13, `sans personne, par terre en quelques secondes : ${lache}`); assert.ok(moy(G.map((k) => tient(0.25, -0.6, k))) < moy(lache) * 0.7, 'penché du mauvais côté, il tombe plus vite'); assert.ok(G.every((k) => tient(0.25, 1.1, k) === 60), 'soixante secondes de vent et de hoquet');
  const duree = (bras) => { const m = monde(5, { vide: true }); m.a = 0.2; m.abri = 0; const b = de(m, 'brasG'); for (let i = 0; i < 400 && !m.chutes; i++) { for (const g of m.g) g.bouge = m.t; m.geste(b, { b: bras }); m.pas(pas); } return m.t; }; assert.ok(duree(0.5) > duree(0) * 1.2, `${duree(0.5)} contre ${duree(0)}`);
});
test('hoquet et vent : toujours annoncés avant de pousser, et jamais pendant qu’on est par terre', () => {
  const m = monde(4, { vide: true, lieu: 'champs', meteo: true }), dits = { gonfle: [], hic: [], vent: [] }; let pousse = null; for (let i = 0; i < 120 / pas; i++) { m.a = m.va = 0; for (const g of m.g) g.bouge = m.t; m.pas(pas); for (const e of m.ev) dits[e[0]]?.push(m.t); m.ev = []; if (m.souffle() && pousse === null) pousse = m.t - dits.vent.at(-1); }
  assert.ok(dits.hic.length >= 4 && dits.vent.length >= 6); dits.hic.forEach((t, i) => assert.ok(t - dits.gonfle[i] >= HOQUET.gonfle - 0.11)); assert.ok(pousse >= VENT.annonce - 0.06);
  m.tomber('cote', 'bassin'); m.ev = []; for (let i = 0; i < 80; i++) { m.pas(pas); if (m.etat === 'terre') assert.ok(!m.ev.some((e) => e[0] === 'hic' || e[0] === 'vent')); }
});
test('bras : en haut sous les fils, en bas sous les balcons, sinon ça accroche', () => {
  for (const [pose, bras, rate] of [['haut', 0.95, 0], ['haut', 0.5, 1], ['bas', 0, 0], ['bas', 0.6, 1]]) {
    const m = monde(7, { hauts: [{ t: pose === 'haut' ? 'fil' : 'balcon', c: 0, z: 1, pose }] }), g = de(m, 'brasG'); assert.equal(g.role, 'brasG'); const ev = tourner(m, 1.4, () => m.geste(g, { b: bras })); m.pieds[0].z = m.pieds[1].z = 1.05; ev.push(...tourner(m, 0.2, () => m.geste(g, { b: bras })));
    assert.equal(vu(ev, 'accroc'), rate, `${pose} ${bras}`); assert.equal(vu(ev, 'passe'), 1 - rate); assert.equal(g.betises, rate); assert.equal(de(m, 'brasD').betises, 0);
  }
});
test('bouche : crier fait fuir la foule devant, crier pour rien réveille la ville, et un cri tenu ne compte qu’une fois', () => {
  const m = monde(6, { obs: [{ t: 'foule', c: 2, a: 2, b: 2.86, h: 0.1 }] }), g = de(m, 'bouche'); assert.equal(g.role, 'bouche'); let ev = tourner(m, 0.5, () => m.geste(g, { c: 1 })); assert.deepEqual(ev.filter((e) => e[0] === 'cri'), [['cri', 1, 0]]); assert.equal(m.parti[0], 'fuite'); assert.equal(m.mange, 0);
  ev = tourner(m, VOIX.repos + 0.2, () => m.geste(g, { c: 1 })); assert.equal(vu(ev, 'cri'), 1); assert.equal(ev.find((e) => e[0] === 'cri')[1], -1); assert.equal(m.betises[0].t, 'reveil'); assert.equal(de(m, 'yeux').betises, 0.5);
  const loin = monde(6, { obs: [{ t: 'foule', c: 2, a: VOIX.portee + 0.3, b: VOIX.portee + 1.1, h: 0.1 }] }); loin.geste(de(loin, 'bouche'), { c: 1 }); assert.equal(loin.betises.length, 1, 'trop loin, ils n’entendent pas'); loin.geste(de(loin, 'yeux'), { c: 1 }); assert.equal(loin.betises.length, 1, 'les yeux peuvent crier tant qu’ils veulent');
});
test('par terre : toute la table le relève en secouant, plus vite à plusieurs, et il se relève même si personne ne bouge', () => {
  const temps = (qui) => { const m = monde(4, { vide: true }); m.tomber('cote', 'bassin'); const t = m.t; for (let i = 0; i < 400 && m.etat === 'terre'; i++) { for (const g of m.g) { g.bouge = m.t; if (g.id <= qui && i % 4 === 0) m.geste(g, { s: 1 }); } m.pas(pas); } assert.equal(m.a, 0); assert.ok(m.abri > 0, 'un moment de répit'); return m.t - t; };
  const [z, un, tous] = [temps(0), temps(1), temps(4)]; assert.ok(tous >= TERRE.mini - 0.06 && tous < un && un < z, `${tous} ${un} ${z}`); assert.ok(z <= TERRE.seul + 0.1);
  const m = monde(4, { vide: true }); m.tomber('cote', 'bassin'); m.geste(m.g[0], { s: 1e6 }); assert.ok(m.chute.force < 0.3, 'un téléphone qui triche ne relève personne tout seul');
});

// ---------- les absents ----------
test('absents : après huit secondes, l’ordinateur tient le membre, le géant arrive quand même, et le joueur reprend la main d’un geste', () => {
  const m = monde(4, { graine: 5, plafond: 500 }), g = de(m, 'jambeG'); for (let i = 0; i < (ABSENT - 1) / pas; i++) m.pas(pas); assert.ok(m.vivant(g)); assert.equal(m.pieds[0].z, 0, 'on attend le joueur'); for (let i = 0; i < 4000 && !m.fini; i++) m.pas(pas); assert.equal(m.fini, 'arrive', 'quatre téléphones posés sur la table'); assert.ok(!m.vivant(g)); m.geste(g, { u: 0.6 }); assert.ok(m.vivant(g));
  const b = monde(6, { vide: true }), y = de(b, 'bouche'); tourner(b, 30, () => {}); y.bouge = 0; assert.ok(b.vivant(y), 'se taire trente secondes, c’est bien jouer'); y.oublis = 2; assert.ok(!b.vivant(y)); b.geste(y, { c: 1 }); assert.ok(b.vivant(y));
});
test('jambe d’un joueur immobile : l’ordinateur finit chaque pas qu’il commence, au lieu de piétiner', () => {
  for (const n of [2, 3, 6]) {
    let m; const jambe = () => m && m.qui.jambeD[0].id; m = new Monde({ lieu: 'village', niveau: 'doux', graine: 5, plafond: 300, joueurs: ids(n).map((id) => ({ id, adresse: 0.6, ia: () => id !== jambe() })) }); let k = 0;
    while (!m.fini && m.t < 400) { m.ev = []; m.pas(pas); k += vu(m.ev, 'leve'); } assert.equal(m.fini, 'arrive'); assert.ok(k < 60, `${n} joueurs : ${k} pas`);
  }
});
test('yeux : l’ordinateur ne souffle les ordres que s’il tient vraiment les yeux', () => {
  for (const [ia, dit] of [[[2, 3, 4], false], [[1, 2, 3, 4], true]]) { const m = monde(4, { ia, graine: 9 }), ev = []; assert.equal(de(m, 'yeux').id, 1); for (let i = 0; i < 400; i++) { m.geste(m.g[0], { o: 1 }); m.pas(pas); ev.push(...m.ev); m.ev = []; } assert.equal(vu(ev, 'ordre') > 0, dit); assert.ok(m.pieds[0].z + m.pieds[1].z > 1, 'et le géant avance dans les deux cas'); }
});
test('yeux : la jambe de l’ordinateur attend les pouces du joueur qui voit la route, et ne part toute seule que s’il les oublie', () => {
  const m = monde(4, { ia: [2], vide: true }), y = de(m, 'yeux'), g = de(m, 'jambeG'); assert.equal(g.id, 2); const joue = (s, d) => tourner(m, s, () => { g.bouge = -99; m.geste(y, { o: 1 }); if (d !== undefined) m.geste(y, { g: d, d: 0 }); });
  assert.equal(vu(joue(ABSENT - 0.5), 'leve'), 0, 'il ne lève rien tant qu’on ne lui demande pas'); joue(1, 0.5); assert.ok(m.pieds[0].z > 0.4); joue(0.4, 0); assert.equal(m.pieds[0].h, 0); m.pieds[1].z = m.pieds[0].z + 0.1; assert.equal(vu(joue(ABSENT - 1), 'leve'), 0); assert.ok(vu(joue(4), 'leve') >= 1, 'oublié huit secondes, il repart tout seul');
});
test('à l’essai : rien ne casse, rien ne tombe, et chacun voit bouger son membre', () => {
  const m = monde(6, { essai: true }); for (let i = 0; i < 600; i++) { for (const g of m.g) { g.bouge = m.t; m.geste(g, { u: (i % 40 < 20) === (g.role === 'jambeG') ? 1 : 0, p: 1, b: i % 60 < 30 ? 1 : 0, c: i % 50 === 0 ? 1 : 0 }); } m.pas(pas); } assert.equal(m.betises.length, 0); assert.equal(m.mange, 0); assert.equal(m.fini, null); assert.equal(m.z, 0); assert.ok(vu(m.ev, 'pose') > 10 && vu(m.ev, 'cri') > 5); assert.ok(Math.abs(m.a) <= 0.8);
});

// ---------- les gestes du corps ----------
let grain = R.graine(5); const entre = (a, b) => a + (b - a) * grain(), gauss = () => (grain() + grain() + grain() + grain() + grain() + grain() - 3) * 1.414, G = 9.81, RAD = Math.PI / 180;
// Un téléphone posé sur un membre, soixante fois par seconde. tangage(t) : l'angle du membre, en degrés, autour d'un axe horizontal quelconque ; l'accéléromètre sent aussi l'élan et tremble.
// gyro : 1 comme dans Chrome et Safari, 2 avec les axes décalés, -1 à l'envers, 0 sans gyroscope. bras : la distance du téléphone à l'articulation, en mètres.
function capteurs(tangage, fin, { hz = 60, gyro = 1, bruit = 0.35, cap = entre(0, 6.28), bras = 0.35 } = {}) {
  const l = [], c = Math.cos(cap), s = Math.sin(cap), d = 1 / hz; for (let t = 0; t < fin; t += d) {
    const a = tangage(t) * RAD, w = (tangage(t + 0.004) - tangage(t - 0.004)) / 0.008, elan = ((tangage(t + 0.01) - 2 * tangage(t) + tangage(t - 0.01)) / 1e-4) * RAD * bras, y = Math.sin(a) * G + elan, tour = [w * c, -w * s, 0].map((x) => (gyro < 0 ? -x : x) + gauss() * 2), [alpha, beta, gamma] = gyro === 2 ? [tour[2], tour[0], tour[1]] : tour;
    l.push({ timeStamp: 1000 + t * 1000, accelerationIncludingGravity: { x: y * s + gauss() * bruit, y: y * c + gauss() * bruit, z: Math.cos(a) * G + gauss() * bruit }, rotationRate: gyro ? { alpha, beta, gamma } : null }); } return l;
}
// Le mouvement naturel d'un membre : il part et s'arrête en douceur.
const elan = (x) => { x = R.borne(x, 0, 1); return x * x * x * (10 - 15 * x + 6 * x * x); };
test('genou : tous les corps lèvent leur jambe et la reposent, sans retard, avec ou sans gyroscope, même quand ses axes sont décalés ou à l’envers', () => {
  for (const [nom, o] of [['avec gyroscope', { gyro: 1 }], ['sans gyroscope', { gyro: 0 }], ['axes décalés', { gyro: 2 }], ['à l’envers', { gyro: -1 }], ['un téléphone lent', { gyro: 1, hz: 25 }]]) {
    const pose = []; let bons = 0, faux = 0, n = 0;
    for (let k = 0; k < 30; k++) {
      const haut = entre(26, 70), monte = entre(0.32, 0.6) * Math.sqrt(haut / 45), P = 2.6, tenu = entre(1.1, 1.5), A = C.Aplomb(), L = C.Levier('jambe'), ligne = (t) => { const x = (t - 1) % P; return t < 1 ? 0 : haut * (elan(x / monte) - elan((x - tenu) / monte)); }; let avant = 0;
      for (const e of capteurs(ligne, 1 + P * 9, o)) { const t = (e.timeStamp - 1000) / 1000, apprend = t < 1 + P * 3, u = L.lire(A.lire(e), 1 / (o.hz || 60), apprend, !A.gyro()), x = (t - 1) % P; if (!apprend) { if (u > 0 && !avant) { if (x < monte + 0.3) bons++; else faux++; } if (!u && avant && x > tenu) pose.push(x - tenu - monte * 0.7); } avant = u; }
      n += 6;
    }
    assert.ok(bons / n > 0.98 && bons / n < 1.02, `${nom} : ${bons} levers vus sur ${n}`); assert.ok(faux / n < 0.02, `${nom} : ${faux} levers inventés`); assert.ok(moy(pose) < (o.gyro > 0 ? 0.08 : 0.35), `${nom} : ${moy(pose).toFixed(2)} s de retard au poser`);
  }
});
test('genou : rire ou gigoter ne fait pas marcher le géant, et une position tenue devient le nouveau repos', () => {
  let leves = 0, n = 0; for (let k = 0; k < 30; k++) { const A = C.Aplomb(), L = C.Levier('jambe'), f = entre(1, 4), a = entre(1, 2.5); for (const e of capteurs((t) => a * Math.sin(t * f * 6.28) * Math.sin(t), 12)) { n++; if (L.lire(A.lire(e), 1 / 60, false, !A.gyro()) > 0) leves++; } } assert.ok(leves / n < 0.005, `${leves} sur ${n}`);
  const A = C.Aplomb(), L = C.Levier('jambe'); let u = 1; for (const e of capteurs((t) => 25 * R.doux(1, 2, t), 9)) u = L.lire(A.lire(e), 1 / 60, false, !A.gyro()); assert.equal(u, 0, 'assis autrement, le repos se réapprend');
});
test('bras : la main basse, tendue et levée donnent zéro, la moitié et un, quel que soit le corps', () => {
  for (let k = 0; k < 30; k++) { const haut = entre(130, 178), sans = k % 3 === 0, A = C.Aplomb(), L = C.Levier('bras'), l = { bas: [], tendu: [], haut: [] }; const f = (t) => (t < 1 ? 0 : t < 3 ? haut * R.doux(1, 1.7, t) : t < 5 ? haut * (1 - R.doux(3, 3.7, t)) : t < 7 ? haut * 0.5 * R.doux(5, 5.6, t) : t < 9 ? haut * (0.5 + 0.5 * R.doux(7, 7.6, t)) : haut * (1 - R.doux(9, 9.7, t))); for (const e of capteurs(f, 11.5, { bras: 0.6, gyro: sans ? 0 : 1 })) { const t = (e.timeStamp - 1000) / 1000, u = L.lire(A.lire(e), 1 / 60, t < 5, !A.gyro()); if (t > 6 && t < 7) l.tendu.push(u); if (t > 8 && t < 9) l.haut.push(u); if (t > 10.5) l.bas.push(u); }
    assert.ok(moy(l.bas) < 0.06, `bas ${moy(l.bas)}`); assert.ok(moy(l.tendu) > 0.33 && moy(l.tendu) < 0.62, `tendu ${moy(l.tendu)}`); assert.ok(moy(l.haut) > 0.8, `haut ${moy(l.haut)}`); assert.ok(R.balancier(moy(l.tendu)) > 0.85); }
});

// ---------- l'équilibre des nuits ----------
test('équilibre : de un à huit, des mains maladroites rentrent presque toujours en doux, souvent en normal, une fois sur deux en féroce', () => {
  const gagne = (n, niveau, N, o) => { const p = NUIT[niveau][n - 1]; return tirage(n, niveau, N, o).filter((l) => partie(l.map((m) => m.nuit), p)).length / N; };
  for (const n of [1, 2, 4, 6, 8]) { const [d, m, f] = ['doux', 'normal', 'feroce'].map((x) => gagne(n, x, 60)); assert.ok(d >= 0.86, `doux à ${n} : ${d}`); assert.ok(m >= 0.62 && m <= 0.97, `normal à ${n} : ${m}`); assert.ok(f >= 0.33 && f <= 0.84, `féroce à ${n} : ${f}`); }
  assert.ok(PART.reserve * NUIT.normal[3] > 55, 'il reste toujours de quoi jouer la montagne'); assert.ok(soiree() < 0.2);
});

// ---------- la page ----------
test('page : tout est chargé, le style ne déborde pas sur les autres jeux, et l’affiche est là', () => {
  const lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), css = lire('geant.css').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(',')) assert.ok(/^\s*(\.gt-|@|from|to|[\d.]+%)|\)\s*$/.test(x) || /\.gt-/.test(x), x);
  const page = lire('index.html'); for (const f of ['regles', 'corps', 'decor', 'dessin', 'film', 'gestes', 'sons']) assert.ok(page.includes(`/geant-${f}.js`), f); assert.ok(page.includes('/geant.js') && page.includes('/geant.css')); assert.ok(lire('affiches.js').includes('un-seul-corps')); const p = readFileSync(new URL('../public/affiches/un-seul-corps.webp', import.meta.url)).length; assert.ok(p > 1000 && p < 100000);
  assert.equal(JEUX.geant.min, 1); assert.equal(JEUX.geant.max, 8);
});

// ---------- la nuit qui passe, sans réseau ----------
// Une table sans serveur ni horloge : c'est l'essai qui décide de ce que vaut chaque étape.
function table0(n) {
  const rien = () => {}, pf = { bete: beteVierge(), diffuser: rien, evenement: rien, trame: rien, fermerSalon: rien, db: { reglage: () => null, memoriser: rien, enregistrerPartie: () => 1 } }, g = new Geant('S1', pf, { id: 1, pseudo: 'J1', emoji: '🦊', couleur: '#ff6a4d', memoire: profilVierge() }); g.jeu = 'geant';
  for (let i = 2; i <= n; i++) g.entrer({ id: i, pseudo: 'J' + i, emoji: '🦊', couleur: '#ff6a4d', memoire: profilVierge() }); for (const j of g.joueurs) j.connecte = true; return g;
}
test('nuit : chaque étape se compte une fois, pénalité ou pas, et il reste toujours de quoi jouer la dernière', (t) => {
  for (const [duree, faute] of [['court', 0], ['court', 5], ['long', 0], ['long', 5]]) {
    const g = table0(4); t.after(() => g.fermer()); g.options.duree = duree; g.reglages.niveau = 'normal'; g.demarrer(); const part = g.part, n = g.programme.length;
    for (let i = 0; i < n - 1; i++) {
      const avant = g.nuit, m = g.monde; assert.ok(g.limite > 0 && g.limite <= part * PART.plafond + 1e-9); Object.assign(m, { t: 60, mange: 10, fini: 'arrive' }); m.g[1].betises = faute; m.betises.push(...Array.from({ length: faute }, () => ({ t: 'maison', m: m.g[1].membres[0] }))); assert.equal(m.nuit, 70);
      g.compter(); assert.ok(Math.abs(avant - g.nuit - 70) < 1e-9, `${avant} puis ${g.nuit}`); assert.equal(g.degats.maison || 0, faute * (i + 1)); assert.equal(g.verres.length, faute ? 1 : 0); assert.equal(g.evenements.length, faute ? 1 : 0); g.prochaine();
    }
    assert.ok(g.nuit >= PART.reserve * part, `${g.nuit} pour la montagne`);
  }
  // Une méthode de Salon refaite ici garde le même usage, sinon le reste de la plateforme l'appelle sans le savoir. compter est le seul que chaque jeu refait à sa façon.
  for (const k of Object.getOwnPropertyNames(Geant.prototype)) { const f = Object.getOwnPropertyDescriptor(Salon.prototype, k); if (f && typeof f.value === 'function' && !['constructor', 'compter'].includes(k)) assert.equal(Geant.prototype[k].length, f.value.length, k); }
});
test('départ : à deux, celui qui reste continue seul et l’ordinateur finit l’étape de l’autre', (t) => {
  const g = table0(2); t.after(() => g.fermer()); g.options.duree = 'court'; g.demarrer(); const parti = g.monde.de(1); assert.equal(parti.ia(), false); g.sortir(1); assert.equal(g.phase, 'annonce'); assert.equal(g.hote, 2); assert.equal(parti.ia(), true); g.monde.fini = 'arrive'; g.compter(); g.prochaine(); assert.equal(g.monde.de(2).role, 'tout'); assert.equal(g.monde.g.length, 1); g.sortir(2); assert.equal(g.joueurs.length, 0);
});

// ---------- des parties entières, par le réseau ----------
const PORT = 26000 + Math.floor(Math.random() * 3000), base = `http://127.0.0.1:${PORT}`, TEMPO = 0.08; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-gt-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: String(TEMPO), PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' regarde la rue et bouge son membre au bon moment, 'muet' ne touche à rien, 'fou' lève les jambes et crie sans regarder.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: [], phases: new Set(), roles: [], ev: {} }, coupe = new AbortController(); let fait = '', parti = {}, passe = {}, cible = null, n = 0, dernier = {};
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const geste = (v, force) => { const s = JSON.stringify(v); if (!force && dernier.s === s && Date.now() - dernier.q < 1500 * TEMPO) return; dernier = { s, q: Date.now() }; doux({ type: 'jeu', v: { ...v, n: ++n } }); };
  const etat = (s) => {
    t.phases.add(s.phase); if (s.phase === 'bilan') t.bilans[s.resultat.final ? 99 : s.resultat.manche] = s; if (s.monde) { parti = { ...s.monde.parti }; passe = { ...s.monde.passe }; }
    const k = s.phase + s.cle; if (k === fait || s.pause) return; fait = k; n = 0; dernier = {}; cible = null; if (s.phase === 'annonce' && s.monde && s.monde.roles[t.id]) t.roles.push(s.monde.roles[t.id]); if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' });
  };
  const jouer = (m) => {
    if (!m.f) return; t.trame = m; for (const e of m.ev || []) { t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; if (['choc', 'ecrase'].includes(e[0])) parti[e[2]] = e[0]; if (e[0] === 'cri' && e[1] === 1) parti[e[2]] = 'fuite'; if (e[0] === 'passe' || e[0] === 'accroc') passe[e[2]] = 1; } const s = t.etat && t.etat.salon; if (mode === 'muet' || !s || !s.monde || s.phase !== 'jeu' || m.m !== s.manche) return;
    const role = s.monde.roles[t.id]; if (!role) return; const membres = R.ROLES[role].membres, v = {}, P = m.f.map(([z, h, c]) => ({ z, h, coince: c })), rue = { obs: s.monde.obs }; if (m.e) return geste({ s: 2 }, true);
    if (mode === 'fou') return geste({ u: Math.floor(m.t / 1.4) % 2, g: Math.floor(m.t / 1.4) % 2, d: Math.floor(m.t / 1.4 + 1) % 2, p: 0.1 * Math.sin(m.t), b: 0.5, o: 1, c: Math.floor(m.t) % 3 ? 0 : 1 }, true);
    const jambe = (i) => { // le même calcul que les yeux de l'ordinateur, mais fait ici, sur ce que voit le téléphone
      const p = P[i], q = P[1 - i]; if (cible && cible.i === i) { if (p.coince || (p.h <= PIED.sol && m.t - cible.t > 0.5)) cible = null; else if (p.z + R.vitesse(p.h) * 0.16 >= cible.z) return 0; if (cible) return cible.haut; }
      if (p.coince || q.h > PIED.sol || p.h > PIED.sol || p.z > q.z + 0.02 || (Math.abs(p.z - q.z) < 0.02 && i)) return 0; const c = Monde.prototype.chercher.call({ pieds: P, R: rue, parti, t: m.t }, i); if (!c) return 0; cible = { i, z: c.z, haut: c.haut, t: m.t }; return c.haut; };
    if (role === 'jambes') { const i = cible ? cible.i : P[0].z <= P[1].z ? 0 : 1; v.u = jambe(i); } else for (let i = 0; i < 2; i++) if (membres.includes(i ? 'jambeD' : 'jambeG')) v[role === 'tout' ? 'gd'[i] : 'u'] = jambe(i);
    if (membres.includes('bassin')) v.p = +Math.max(-1, Math.min(1, -1.1 * (m.a + 0.3 * m.v))).toFixed(2); if (membres.includes('yeux')) v.o = 1; const z = (P[0].z + P[1].z) / 2;
    for (let c = 0; c < 2; c++) if (membres.includes(c ? 'brasD' : 'brasG')) { const o = s.monde.hauts.find((x) => !passe[x.id] && (x.c === 2 || x.c === c) && x.z - z < 0.9); v.b = !o ? 0.5 : o.pose === 'haut' ? 0.95 : 0; if (o) break; }
    if (role === 'bouche') { const la = Math.max(P[0].z, P[1].z), o = s.monde.obs.find((x) => (x.t === 'foule' || x.t === 'moutons') && !parti[x.id] && x.b > la && x.a - la < 1.6); if (!o || m.c < 1.6) return; v.c = 1; return geste(v, true); }
    geste(v);
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (x) { if (x.name !== 'AbortError') t.erreur ||= x; } })();
  t.jusqua = async (f, quoi, ms = 60000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(8)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'geant' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// La nuit ne fait que baisser, une pénalité au plus par étape et pour une faute précise, et toute la table gagne ou perd ensemble.
function verifier(t, fin, etapes) {
  const F = t.bilans[99]; assert.ok(F, 'le dernier bilan'); let nuit = Infinity; for (let i = 0; i < etapes - 1; i++) { const s = t.bilans[i], r = s.resultat; assert.ok(r.nuit <= nuit && r.nuit > 0, `il reste toujours de la nuit pour la montagne : ${nuit} puis ${r.nuit}, ${JSON.stringify(r)}`); nuit = r.nuit; assert.ok(s.verres.length <= 1); for (const v of s.verres) assert.match(v.motif, / : | ont tout laissé passer/); assert.equal(r.casses, r.quoi.reduce((a, x) => a + x[1], 0) + (r.quoi.length < 4 ? 0 : r.casses - r.quoi.reduce((a, x) => a + x[1], 0))); assert.ok(s.suivants); }
  assert.equal(new Set(fin.classement.map((c) => c.place)).size, 1); assert.equal(fin.classement[0].place, fin.gagne ? 1 : 2); assert.equal(F.resultat.gagne, fin.gagne); assert.equal(F.resultat.reste > 0, fin.gagne); assert.ok(t.phases.has(fin.gagne ? 'maison' : 'pierre') && !t.phases.has(fin.gagne ? 'pierre' : 'maison')); return F.resultat;
}

test('à trois avec une IA : trois étapes, trois membres, la pause fige tout, il rentre, et la une du journal', { timeout: 150000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'bon', { majeur: true }); await table(a, b, c); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux', alcool: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(200); await a.agir({ type: 'pause' }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t; await dors(400); assert.equal(a.trame.t, t, 'il ne bouge plus'); await a.agir({ type: 'pause' }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 120000), F = verifier(a, f, 3); assert.equal(f.gagne, true, JSON.stringify(F)); assert.ok(F.medailles.length >= 2, JSON.stringify(F.medailles)); assert.ok(F.une && F.chapeau && F.breves.length); for (const x of [a, b, c]) assert.equal(new Set(x.roles).size, 3, 'un membre différent à chaque étape');
  const h = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(h.historique[0].jeu, 'geant'); await a.agir({ type: 'rejouer' }); await a.jusqua((s) => s.phase === 'attente', 'attente'); assert.ok(a.etat.salon.joueurs.filter((j) => !j.bot).every((j) => j.rentres === 1)); propre(a, b, c);
});
test('seul, et n’importe comment : la dépanneuse, le lever du soleil, la statue, et la partie se referme', { timeout: 150000 }, async () => {
  const a = await telephone('Fou', 'fou'); await table(a); await a.agir({ type: 'regler', duree: 'court', niveau: 'feroce' }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 120000); assert.equal(verifier(a, f, 3).gagne, false); assert.ok(a.bilans[0].resultat.casses >= 3); assert.deepEqual(a.roles, ['tout', 'tout', 'tout']); assert.ok(a.bilans.every((s) => !s || !s.verres.length), 'seul, personne ne trinque'); propre(a);
});
test('à huit : complet, un départ, un retour, un téléphone muet, des gestes absurdes, et chacun son membre', { timeout: 150000 }, async () => {
  const a = await telephone('Prems', 'bon'), b = await telephone('Bis', 'bon'), m = await telephone('Statue', 'muet'), d = await telephone('Tard', 'bon'), id = await table(a, b, m); for (let i = 0; i < 5; i++) await a.agir({ type: 'bot' }); await d.agir({ type: 'rejoindre', salon: id }, 400); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux' }); await a.agir({ type: 'demarrer' }); const s = await a.jusqua((x) => x.phase === 'jeu', 'jeu');
  assert.equal(new Set(Object.values(s.monde.roles)).size, 8); assert.ok(s.monde.hauts.length && s.monde.obs.some((o) => o.t === 'foule'));
  b.parti = true; await b.agir({ type: 'quitter' }); await a.jusqua((x) => x.joueurs.length === 7, 'sept'); await d.agir({ type: 'rejoindre', salon: id }); await a.jusqua((x) => x.joueurs.length === 8, 'huit'); assert.ok(!a.etat.salon.monde.roles[d.id], 'le retardataire attend l’étape suivante');
  for (const v of [{ u: 'x' }, { p: null }, { b: 1e300 }, { s: -5 }, { g: 1, d: 1 }, 'rien', [], null, { __proto__: 1 }]) await a.agir({ type: 'jeu', v }); await a.jusqua((x) => x.phase === 'bilan', 'bilan', 60000); assert.ok(a.etat.salon.resultat.lignes[d.id].neutre); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 120000); verifier(a, f, 3); assert.equal(f.classement.length, 8); assert.equal(d.roles.length, 2); propre(a, b, m, d);
});
