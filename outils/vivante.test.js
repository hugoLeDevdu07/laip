// La Table vivante : le placement des téléphones, les ponts à deux doigts, ce qui arrive à la bestiole, l'équilibre, et des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AVANCE, BONBON, BORD, COEURS, HIBOU, MARGE, Monde, PONT, rythme, RYTHME, SOL, TRAINE, VENT } from '../lib/vivante-monde.js';
import { POINTS } from '../lib/vivante.js';
import { JEUX } from '../lib/salon.js';
import '../public/vivante-capteurs.js';
import { moy, partie, suite, table } from './vivante-mesures.js';

const R = globalThis.VivanteRegles, C = globalThis.VivanteCapteurs, dors = (ms) => new Promise((r) => setTimeout(r, ms));
const monde = (n, o = {}) => new Monde({ lieu: 'nappe', hasard: suite(o.graine || 5), equipes: [Array.from({ length: n }, (_, i) => ({ id: i + 1, w: 390, h: 660, capte: !!o.capte }))], ...o });
const tourner = (m, s, f = () => {}, apres = () => {}) => { const ev = []; for (let i = 0; i < s / 0.05 && !m.fini; i++) { f(m); m.pas(0.05); apres(m.ev); ev.push(...m.ev); m.ev = []; } return ev; };
const vu = (ev, q) => ev.filter((e) => e[0] === q).length;
// Tend tous les ponts demandés, delai secondes après l'appel.
const batir = (delai = 0) => (m) => { for (const p of m.pistes) for (const n of p.chaine) if (!n.lien && n.k > p.i && m.t - p.appelA >= delai) { m.sentir(n.id, { bouge: true, penche: false }); m.toucher(p.noeud(n.k - 1).id, 's', true); m.toucher(n.id, 'e', true); } };
const cm = (px) => px * 0.016;

test('placement : jamais gauche contre droite, aucun téléphone sur un autre ni hors de la table, et les hauts toujours loin (AirDrop)', () => {
  for (let s = 0; s < 4; s++) for (let e = 0; e < 4; e++) if (s === R.H || e === R.H || (s === R.G && e === R.D) || (s === R.D && e === R.G)) assert.equal(R.permis(s, e), false, `${s} ${e}`); else assert.equal(R.permis(s, e), true, `${s} ${e}`);
  const h = suite(11); let voisins = 1e9, tous = 1e9;
  for (const [w, k] of [[390, 664], [360, 560], [430, 740], [375, 548], [412, 780]]) for (const t of ['petite', 'grande', 'sol']) for (let i = 0; i < 30; i++) {
    let a = { x: 0, y: 0, r: 0, w, h: k, e: null }; const c = [a];
    for (let j = 0; j < 14; j++) {
      const n = R.placer(a, w, k, c.slice(-AVANCE, -1), t, h); a.s = n.s; assert.ok(R.permis(n.s, n.e) && n.s !== a.e);
      // Les deux portes se font face, à trois doigts l'une de l'autre.
      const p = R.porte(a, n.s), q = R.porte(n, n.e); assert.ok(Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - R.ESPACE) < 1e-6);
      for (const v of c.slice(-AVANCE)) { assert.equal(R.dessus(n, v), 0, 'chevauchement'); const x = R.haut(v), y = R.haut(n), d = Math.hypot(x[0] - y[0], x[1] - y[1]); tous = Math.min(tous, d); if (v === a) voisins = Math.min(voisins, d); }
      if (w <= 400) assert.ok(Math.max(...R.boite(n).map(Math.abs)) <= R.TABLES[t] * 1.03, `hors de la table ${t}`); c.push(n); a = n;
    }
  }
  console.log('hauts les plus proches : voisins', cm(voisins).toFixed(1), 'cm, tous', cm(tous).toFixed(1), 'cm'); assert.ok(cm(voisins) > 14 && cm(tous) >= 11.9);
});
test('grand décor : passer du monde au téléphone et revenir ne perd rien, et son chemin ne saute jamais', () => {
  const h = suite(4); for (let i = 0; i < 50; i++) { const t = { x: h() * 900, y: h() * 900, r: i % 4, w: 390, h: 660 }, p = R.monde(t, 37, -80), q = R.local(t, p[0], p[1]); assert.ok(Math.abs(q[0] - 37) < 1e-9 && Math.abs(q[1] + 80) < 1e-9); }
  const c = [{ x: 0, y: 0, r: 0, w: 390, h: 660, e: null, s: null, g: 9 }]; for (let k = 1; k < 9; k++) { const a = c[k - 1], n = R.placer(a, 390, 660, c.slice(-2, -1), 'sol', h); a.s = n.s; c.push({ ...n, s: null, g: k * 77 }); n.g = k * 77; }
  c.forEach((n, k) => { if (k < 8) n.s = n.s ?? 0; }); let a = null; for (let p = 0.5; p < 7.9; p += 0.004) { const q = R.point((k) => c[k], p); assert.ok(q && Number.isFinite(q.x + q.y + q.a + q.z), String(p)); if (a) assert.ok(Math.hypot(q.x - a.x, q.y - a.y) < 14, `saut de ${Math.hypot(q.x - a.x, q.y - a.y)} à ${p}`); a = q; }
});
test('programme : on apprend sur la nappe, on finit au volcan, et aucun lieu ne revient', () => {
  for (const [d, n] of Object.entries(R.DUREES)) for (let i = 0; i < 40; i++) { const l = R.programme(d, suite(i)); assert.equal(l.length, n); assert.equal(l[0], 'nappe'); assert.equal(l[n - 1], 'volcan'); assert.equal(new Set(l).size, n); assert.ok(l.every((x) => R.LIEUX[x].regle && R.LIEUX[x].court)); }
});
test('pont : il faut un doigt sur chaque porte en même temps ; un seul, un téléphone en l’air ou un téléphone qui n’a pas bougé ne suffisent pas', () => {
  const m = monde(3, { premiere: true }), p = m.pistes[0]; tourner(m, 0.2); const n = p.chaine[1]; assert.ok(n && !n.lien); assert.notEqual(n.id, p.chaine[0].id);
  tourner(m, 1, () => m.toucher(n.id, 'e', true)); assert.equal(n.lien, false); m.toucher(n.id, 'e', false); tourner(m, 1, () => m.toucher(p.chaine[0].id, 's', true)); assert.equal(n.lien, false);
  tourner(m, PONT.tenir + 0.1, () => m.toucher(n.id, 'e', true)); assert.equal(n.lien, true); assert.equal(p.de(n.id).ponts, 1);
  const q = monde(3, { capte: true, premiere: true }), r = q.pistes[0]; tourner(q, 0.2); const x = r.chaine[1], deux = () => { q.toucher(r.chaine[0].id, 's', true); q.toucher(x.id, 'e', true); }; let ev = tourner(q, 1, deux); assert.equal(x.lien, false); assert.ok(vu(ev, 'bouge') >= 1);
  q.sentir(x.id, { bouge: true, penche: true }); ev = tourner(q, 1, deux); assert.equal(x.lien, false); q.sentir(x.id, { bouge: false, penche: false }); tourner(q, 0.3, deux); assert.equal(x.lien, true);
  assert.ok(Math.max(...[1, 2, 3].map((i) => r.de(i).fois)) - Math.min(...[1, 2, 3].map((i) => r.de(i).fois)) <= 1);
});
test('un doigt dont on n’a plus de nouvelles est levé, et la fausse porte prévient sans rien coûter', () => {
  const m = monde(3, { premiere: true, lieu: 'nuit' }), p = m.pistes[0]; tourner(m, 0.2); const n = p.chaine[1]; assert.ok(n.leurre && n.leurre[0] !== n.e && n.leurre[1] !== n.k % 4 && n.leurre[0] !== R.H);
  m.toucher(p.chaine[0].id, 's', true); tourner(m, PONT.oubli + 0.2); m.toucher(n.id, 'e', true); tourner(m, 0.5); assert.equal(n.lien, false);
  m.toucher(n.id, 'f', true); m.toucher(n.id, 'f', true); assert.equal(m.ev.filter((e) => e[0] === 'faux').length, 1); assert.equal(p.coeurs, COEURS); m.toucher(p.chaine[0].id, 's', true); tourner(m, 0.3); assert.equal(n.lien, true); assert.equal(n.leurre, null);
});
test('au bord : elle vacille, un pont la sauve encore, sinon elle tombe une seule fois et attend', () => {
  const m = monde(3, { graine: 8 }), p = m.pistes[0]; let ev = tourner(m, 60, (m) => { if (p.etat === 'vacille') batir()(m); }); assert.ok(vu(ev, 'sauvee') >= 3); assert.equal(vu(ev, 'tombe'), 0); assert.equal(p.coeurs, COEURS); assert.ok(p.tels.some((g) => g.justesse));
  const n = monde(3, { graine: 8 }), q = n.pistes[0]; ev = tourner(n, 25); assert.equal(vu(ev, 'tombe'), 1); assert.equal(q.coeurs, COEURS - 1); const t = ev.find((e) => e[0] === 'tombe'), appele = ev.find((e) => e[0] === 'appel'); assert.equal(t[2], appele[2], 'la faute du téléphone qui manquait'); assert.deepEqual(q.tels.filter((g) => g.fautes).map((g) => g.id), [t[2]]); assert.ok(vu(ev, 'appel') >= 2, 'puis on appelle quelqu’un d’autre'); assert.ok(BORD.vacille.feroce >= 0.8);
  assert.equal(monde(4, { graine: 2 }).fini, null); const r = monde(4, { graine: 2 }); tourner(r, 300, batir(14)); assert.equal(r.fini, 'perdu'); assert.equal(r.pistes[0].coeurs, 0);
});
test('le téléphone appelé qui tient déjà sa porte n’est pas en faute : c’est l’autre porte que personne n’a touchée', () => {
  for (const tient of [false, true]) { const m = monde(3); tourner(m, 8, batir()); const ev = tourner(m, 25, (x) => { const p = x.pistes[0], n = p.noeud(p.i + 1); if (tient && n) x.toucher(n.id, 'e', true); }), t = ev.find((e) => e[0] === 'tombe'); assert.ok(t); assert.equal(m.pistes[0].tels.reduce((s, g) => s + g.fautes, 0) > 0, !tient); assert.equal(t[2] > 0, !tient); }
});
test('soulever le téléphone où elle marche la fait tomber, une seule fois, et c’est la faute de ce téléphone-là', () => {
  const m = monde(3), p = m.pistes[0]; tourner(m, 30, (m) => { batir()(m); if (p.i === 2 && p.u > 0.3 && p.etat === 'marche') m.stop = 1; if (m.stop) m.fini = 'pause'; }); m.fini = null; const id = p.noeud(p.i).id; m.sentir(id, { penche: true }); const ev = tourner(m, 6, batir()); assert.equal(vu(ev, 'tombe'), 1); assert.equal(p.de(id).renverse, 1); assert.equal(p.coeurs, COEURS - 1); assert.equal(p.etat, 'tombe', 'elle attend que le téléphone soit reposé');
  m.sentir(id, { penche: false }); assert.ok(vu(tourner(m, 1, batir()), 'remonte') === 1); const i = p.i; tourner(m, 12, batir()); assert.ok(p.i > i); assert.equal(p.coeurs, COEURS - 1);
});
test('soulever un téléphone déjà relié casse ses ponts, et ils se refont', () => {
  const m = monde(4), p = m.pistes[0]; tourner(m, 30, (m) => { batir()(m); if (p.avance() === 2 && p.i === 1) m.fini = 'pause'; }); m.fini = null; const x = p.noeud(p.i + 1); assert.equal(x.lien, true); m.sentir(x.id, { penche: true }); assert.equal(x.lien, false); assert.equal(p.avance(), 0); assert.ok(m.ev.some((e) => e[0] === 'deplace')); m.sentir(x.id, { penche: false }); tourner(m, 1, batir()); assert.equal(x.lien, true); assert.equal(p.de(x.id).refaits, 1); assert.equal(m.durees.length >= 2, true);
});
test('hibou : une main la cache ; sans main, elle file sur deux téléphones ; et il laisse le temps de réagir', () => {
  assert.ok(HIBOU.alerte >= 2.2); const essai = (main) => { const m = monde(4, { lieu: 'jardin', graine: 21 }), p = m.pistes[0]; const ev = tourner(m, 200, (m) => { batir()(m); if (main && p.hibou) m.toucher(p.noeud(p.i).id, 'c', true); }); return { m, ev }; }; const a = essai(true), b = essai(false);
  assert.equal(vu(a.ev, 'hibou'), 2); assert.equal(vu(a.ev, 'cachee'), 2); assert.equal(vu(b.ev, 'vue'), 2); assert.ok(b.m.t < a.m.t - 1, 'la panique la presse'); assert.equal(a.m.pistes[0].coeurs, COEURS);
});
test('vent : il coupe un pont tendu, et laisse toujours le temps de le refaire', () => {
  let n = 0; for (let g = 1; g < 40; g++) {
    const m = monde(3 + (g % 3), { lieu: g % 2 ? 'toit' : 'volcan', graine: g }), p = m.pistes[0]; tourner(m, 200, (m) => { batir(1.5)(m); if (p.hibou) m.toucher(p.noeud(p.i).id, 'c', true); }, (ev) => {
for (const x of ev.filter((e) => e[0] === 'vent')) { n++; assert.equal(p.noeud(p.i + 1).id, x[2]); assert.equal(p.noeud(p.i + 1).lien, false); assert.ok(p.rafale + (1 - p.u) * p.duree() >= VENT.souffle - 0.1); }
    }); assert.equal(m.fini, 'gagne'); assert.equal(p.coeurs, COEURS, 'qui refait ses ponts ne perd rien');
  }
  assert.equal(n, 78, 'deux coups de vent par traversée, ni plus ni moins'); assert.ok(VENT.souffle >= 2.2);
});
test('mare : le téléphone est occupé jusqu’au dernier petit, et le soulever trop tôt coûte un cœur', () => {
  const m = monde(3, { lieu: 'mare' }), p = m.pistes[0]; tourner(m, 60, (m) => { batir()(m); if (p.traine) m.fini = 'pause'; }); m.fini = null; const id = p.traine.id; assert.ok(!p.file().some((g) => g.id === id)); m.sentir(id, { penche: true }); assert.equal(vu(tourner(m, 0.2, batir()), 'tombe'), 1); assert.equal(p.coeurs, COEURS - 1); assert.ok(TRAINE < 2);
});
test('banquise : la glace et la neige se compensent, dans chaque traversée', () => {
  assert.ok(Math.abs(1 / SOL.glace + 1 / SOL.neige - 2) < 1e-9); for (let g = 1; g < 30; g++) { const s = monde(3, { lieu: 'banquise', graine: g, rang: g % 7 }).sols; assert.equal(s.filter((x) => x === 'glace').length, s.filter((x) => x === 'neige').length); assert.ok(s.filter(Boolean).length >= 4); assert.equal(s[0], ''); }
});
test('bonbon : elle s’arrête, puis reprend le temps gagné ; pas sur un autre téléphone, ni plus de deux fois', () => {
  const m = monde(4), p = m.pistes[0]; tourner(m, 30, (m) => { batir()(m); if (p.i === 1 && p.u > 0.2) m.fini = 'pause'; }); m.fini = null; assert.equal(m.bonbon(p.noeud(p.i + 1).id), false); const id = p.noeud(p.i).id; assert.equal(m.bonbon(id), true); assert.equal(p.bonbons, BONBON.nombre - 1); assert.equal(m.bonbon(id), false, 'pas la bouche pleine'); const u = p.u; tourner(m, 1, batir()); assert.equal(p.u, u);
  const cout = BONBON.sur * (1 - 1 / BONBON.vite); assert.ok(cout > 0.4 && cout < BONBON.temps, 'ce qu’il donne d’abord, il le reprend en grande partie');
});
test('appels : chacun à son tour, jamais deux tours d’écart, et on peut demander une autre place', () => {
  for (const n of [2, 3, 5, 8, 12]) { const m = monde(n, { graine: n }), p = m.pistes[0]; tourner(m, 200, batir(0.5)); assert.equal(m.fini, 'gagne'); const f = p.tels.map((g) => g.fois); assert.ok(Math.max(...f) - Math.min(...f) <= 1, `${n} : ${f}`); assert.ok(Math.min(...f) >= 1); }
  const m = monde(4, { premiere: true }), p = m.pistes[0]; tourner(m, 0.2); const x = p.chaine[1], avant = [p.chaine[0].s, x.e]; m.changer(x.id); const y = p.chaine[1]; assert.equal(y.id, x.id); assert.notDeepEqual([p.chaine[0].s, y.e], avant); assert.equal(p.de(x.id).fois, 1); m.changer(x.id); assert.equal(p.chaine[1], y, 'pas deux fois de suite');
});
test('absents : un téléphone éteint est sauté, celui qui la portait la repose au milieu sans perdre de cœur, et à un seul elle attend', () => {
  const m = monde(4, { premiere: true }), p = m.pistes[0]; tourner(m, 0.2); const x = p.chaine[1].id; m.presence(x, false); tourner(m, 0.2); assert.notEqual(p.chaine[1].id, x); tourner(m, 12, batir()); const id = p.noeud(p.i).id, i = p.i; m.presence(id, false); assert.equal(p.coeurs, COEURS); assert.equal(p.i, i); assert.equal(p.etat, 'dort'); assert.notEqual(p.noeud(p.i).id, id);
  m.presence(x, true); tourner(m, 200, batir()); assert.equal(m.fini, 'gagne'); assert.equal(p.coeurs, COEURS);
  const d = monde(2), q = d.pistes[0]; tourner(d, 8, batir()); d.presence(2, false); const t = q.compte(); tourner(d, 5, batir()); assert.equal(q.trame().s, 1); assert.ok(q.compte() <= t + 1e-9); d.presence(2, true); tourner(d, 200, batir()); assert.equal(d.fini, 'gagne'); const v = monde(2); tourner(v, 4); v.presence(1, false); tourner(v, 300); assert.equal(v.fini, 'perdu', 'personne ne reste bloqué');
});
test('une table qui ne fait rien, et une table partie en pleine leçon, finissent toujours', () => {
  const m = monde(3); tourner(m, 400); assert.equal(m.fini, 'perdu'); assert.ok(m.t < 270); const n = monde(5, { premiere: true }), ev = tourner(n, 400); assert.equal(n.fini, 'perdu'); assert.ok(vu(ev, 'appel') >= 3, 'on essaie quelqu’un d’autre'); assert.equal(n.pistes[0].coeurs, COEURS, 'elle dormait encore');
  const d = new Monde({ lieu: 'nappe', hasard: suite(3), equipes: [[{ id: 1 }, { id: 2 }], [{ id: 3 }, { id: 4 }]] }); tourner(d, 600); assert.ok(d.fini); assert.equal(d.gagnant, null);
});
test('moteur : des gestes absurdes ne cassent rien', () => {
  for (let k = 1; k < 50; k++) {
    const h = suite(k * 7919), n = 2 + (k % 6), m = new Monde({ lieu: Object.keys(R.LIEUX)[k % 7], rang: k % 7, niveau: ['doux', 'normal', 'feroce'][k % 3], table: ['petite', 'grande', 'sol'][k % 3], hasard: h, premiere: k % 4 === 0, equipes: k % 3 ? [Array.from({ length: n }, (_, i) => ({ id: i + 1, w: h() * 900, h: NaN }))] : [[{ id: 1 }, { id: 2 }], [{ id: 3 }, { id: 4 }, { id: 5 }]] });
    for (let i = 0; i < 2500 && !m.fini; i++) { const id = 1 + Math.floor(h() * 6), q = ['e', 's', 'c', 'f', 'x'][Math.floor(h() * 5)]; const f = Math.floor(h() * 12); if (f < 6) m.toucher(id, q, h() < 0.8); else if (f === 6) m.sentir(id, { bouge: h() < 0.5, penche: h() < 0.3 }); else if (f === 7) m.bonbon(id); else if (f === 8) m.changer(id); else if (f === 9 && h() < 0.1) m.presence(id, h() < 0.7); else if (f === 10) m.taille(id, h() * 3000, -4); m.pas(0.05); m.ev = m.ev.slice(-30); if (i % 25 === 0) assert.ok(!/null,null|NaN|Infinity/.test(JSON.stringify(m.trame(m.ev)).replace(/"n":\[\[\d+,\d+,null/g, '')), JSON.stringify(m.trame())); for (const p of m.pistes) assert.ok(p.chaine.length <= 20 && Number.isFinite(p.compte())); }
  }
});
test('son pas suit la table : une table lente a plus de temps, une table qui progresse en a moins, dans des bornes', () => {
  assert.equal(rythme([]), RYTHME.depart); assert.equal(rythme([1, 1, 1, 1]), RYTHME.mini); assert.equal(rythme([40, 40, 40]), RYTHME.maxi); const lent = monde(4, { durees: [7, 7, 7] }), vif = monde(4, { durees: [3, 3, 3] }); assert.ok(lent.pas0 > vif.pas0 * 2); assert.ok(monde(2, { durees: [4, 4, 4] }).pas0 > monde(4, { durees: [4, 4, 4] }).pas0); assert.ok(MARGE.doux[1] > MARGE.normal[1] && MARGE.normal[1] > MARGE.feroce[1]);
});
test('équilibre : en normal, une table maladroite rentre à peu près neuf fois sur dix ; douce, presque toujours ; féroce, un peu plus d’une fois sur deux', () => {
  const taux = (niveau, n, k = 24) => { const l = []; for (let i = 0; i < k; i++) l.push(...partie(n, { niveau, hasard: suite(i * 77 + n) })); return [moy(l.map((m) => +(m.fini === 'gagne'))), moy(l.map((m) => m.t))]; }, T = {};
  for (const v of ['doux', 'normal', 'feroce']) { const l = [2, 3, 5, 8].map((n) => taux(v, n)); T[v] = moy(l.map((x) => x[0])); console.log(v.padEnd(7), 'rentrée à 2, 3, 5, 8 :', l.map((x) => Math.round(x[0] * 100) + ' %').join(' '), ' durée', l.map((x) => Math.round(x[1]) + ' s').join(' ')); assert.ok(l.every((x) => x[1] > 30 && x[1] < 110)); }
  assert.ok(T.doux > 0.95 && T.normal > 0.8 && T.normal < 0.97 && T.feroce > 0.4 && T.feroce < 0.78, JSON.stringify(T));
  const l = []; for (let i = 0; i < 12; i++) l.push(...partie(4, { lent: 2, niveau: 'normal', hasard: suite(i + 1) })); assert.ok(moy(l.map((m) => +(m.fini === 'gagne'))) > 0.5, 'une table deux fois plus lente garde sa chance');
});
test('deux équipes : à talent égal, une chance sur deux ; plus vive de 15 %, elle gagne nettement plus souvent', () => {
  const duel = (talent, k) => { const r = []; for (let i = 0; i < k; i++) { const h = suite(i * 911 + 24), A = table(3, h, talent), B = table(3, h).map((g) => ({ ...g, id: g.id + 50 })); r.push(...partie(0, { gens: [A, B], hasard: h })); } return moy(r.map((m) => (m.gagnant === null ? 0.5 : +(m.gagnant === 0)))); };
  const egal = duel(1, 90), vif = duel(0.85, 40); console.log('deux équipes, à égalité', egal.toFixed(2), 'plus vive de 15 %', vif.toFixed(2)); assert.ok(Math.abs(egal - 0.5) < 0.09); assert.ok(vif > 0.66 && vif < 0.95); assert.equal(POINTS(4, 5), 2); assert.equal(POINTS(0, 5), 1);
});

// ---------- les capteurs ----------
test('capteurs : posé, frôlé et tapé, rien ; pris en main, il a bougé ; levé franchement, il est en l’air, puis reposé', () => {
  const jouer = (l) => { const ev = [], f = C.Pose((m, p) => ev.push([m, p])); let t = 0; for (const [ms, angle, agite] of l) for (let i = 0; i < ms; i += 16) { t += 16; const a = angle * Math.PI / 180; f(t, 9.81 * Math.sin(a), 0, 9.81 * Math.cos(a) * -1, agite); } return ev; };
  assert.deepEqual(jouer([[3000, 2, 0.05]]), []); assert.deepEqual(jouer([[1000, 2, 0.05], [60, 3, 2], [1000, 2, 0.1], [60, 3, 2.5], [1000, 3, 0.05]]), [], 'un doigt qui tape ne le déplace pas');
  const pris = jouer([[500, 1, 0.05], [900, 8, 1.6], [500, 1, 0.05]]); assert.equal(pris.length, 1); assert.deepEqual(pris[0], [1, 0]); const leve = jouer([[500, 1, 0.05], [700, 50, 2], [600, 1, 0.05]]); assert.deepEqual(leve[leve.length - 1], [1, 0]); assert.ok(leve.some((e) => e[1] === 1));
  assert.ok(!jouer([[500, 1, 0], [200, 40, 1], [500, 1, 0]]).some((e) => e[1] === 1), 'un cahot d’un cinquième de seconde ne compte pas'); assert.ok(!jouer([[2000, 14, 0.05]]).some((e) => e[1] === 1), 'une table bancale non plus');
});
test('feuille de style, dessins et page : tout porte le préfixe vv-, rien ne déborde sur la plateforme', () => {
  const lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), css = lire('vivante.css').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(',')) assert.ok(/^\s*(\.vv-|@|from|to|[\d.]+%)|\)\s*$/.test(x) || /\.vv-/.test(x), x);
  const page = lire('index.html'); for (const f of ['vivante-regles', 'vivante-capteurs', 'vivante-dessin', 'vivante']) assert.ok(page.includes(`/${f}.js`), f); assert.ok(!/px system-ui'/.test(lire('vivante-dessin.js'))); assert.ok(JEUX.vivante.regle.length <= 500);
});

// ---------- réseau ----------
const PORT = 44010 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`, TEMPO = 0.1; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-vv-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: String(TEMPO), PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé et la main qui le tient. mode : 'bon' touche ses portes dès qu'elles attendent et la cache du hibou ; 'muet' ne touche à rien. Tous disent « prêt ».
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: [], phases: new Set(), ev: {}, offres: 0 }; let coupe, fait = '', n = 0, tenus = {}, envoi = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), geste = (v) => doux({ type: 'jeu', v });
  const etat = (s) => {
    t.phases.add(s.phase); if (s.phase === 'bilan') { t.bilans[s.resultat.final ? 99 : s.resultat.manche] = s; if (s.offre && s.offre.id === t.id && !s.offre.cible) { if (!t.offres++) doux({ type: 'offrir', cible: s.joueurs.find((j) => j.id !== t.id).id }); return; } }
    const k = s.phase + s.cle; if (k === fait || s.pause) return; fait = k; tenus = {}; if (s.phase === 'annonce') geste({ w: 390, h: 664 }); if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' });
  };
  const jouer = (m) => {
    if (m.p) t.trame = m; for (const e of m.ev || []) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu' || !m.p || m.m !== s.manche) return;
    const p = m.p[s.monde.equipes.findIndex((l) => l.includes(t.id))]; if (!p) return; const i = Math.floor(p.p / 10000), veut = {}; for (const x of p.n) if (x[1] === t.id && x[0] >= i) { const apres = p.n.find((y) => y[0] === x[0] + 1); if (x[2] !== null && x[0] > i && !x[10]) veut[1] = 1; if (x[3] !== null && apres && !apres[10]) veut[2] = 1; if (x[0] === i && p.h >= 0) veut[3] = 1; }
    const tard = Date.now() - envoi > 40; for (const q of [1, 2, 3]) if (veut[q] ? tard || !tenus[q] : tenus[q]) { if (veut[q] && !tenus[q] && q === 1) geste({ m: 1, l: 0 }); geste({ p: q, o: veut[q] || 0, n: ++n }); envoi = Date.now(); } tenus = veut;
  };
  t.ouvrir = async () => { coupe = new AbortController(); suivre(await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal })); };
  async function suivre(r) { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur ||= e; } }
  await t.ouvrir(); t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function attabler(...t) { await t[0].agir({ type: 'creer', jeu: 'vivante' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); await t[0].jusqua((x) => x.joueurs.length === t.length, 'la table'); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
const manches = (t) => t.bilans.filter((s) => s && !s.resultat.final);

test('à trois : trois traversées, la pause fige tout, les étoiles, une pénalité offerte, l’historique, et pas de joueur IA', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'bon', { majeur: true }); await attabler(a); assert.match((await a.agir({ type: 'demarrer' }, 400)).erreur, /deux téléphones/); assert.match((await a.agir({ type: 'bot' }, 400)).erreur, /joueur IA/);
  for (const x of [b, c]) await x.agir({ type: 'rejoindre', salon: a.etat.salon.id }); await a.jusqua((s) => s.joueurs.length === 3, 'trois'); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux', alcool: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(300); await a.agir({ type: 'pause' }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t; await dors(300); assert.equal(a.trame.t, t, 'elle ne bouge plus'); await a.agir({ type: 'pause' }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000), F = a.bilans[99], l = manches(a); assert.equal(l.length, 3); assert.equal(F.resultat.etoiles, l.reduce((s, x) => s + x.resultat.etoiles, 0)); assert.ok(l.every((s) => s.verres.length <= 1 && s.resultat.gagne === s.resultat.etoiles > 0)); assert.ok(F.resultat.gagne, 'trois mains vives, en douce'); assert.equal(f.issue.sort, 'gagne'); assert.ok(f.classement.every((x) => x.place === 1));
  assert.ok(a.ev.pont >= 24 && a.ev.arrive === 3 && b.ev.pont === a.ev.pont, 'chaque écran voit les mêmes ponts'); assert.equal(a.offres + b.offres + c.offres, 1); assert.equal(F.verres.length, 1); assert.match(F.verres[0].motif, /^offerte par/); assert.ok(F.resultat.medailles.length >= 2);
  const h = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(h.historique[0].jeu, 'vivante'); await a.agir({ type: 'rejouer' }); await a.jusqua((s) => s.phase === 'attente', 'attente'); propre(a, b, c);
});
test('à deux, un téléphone qui ne répond jamais : elle fait demi-tour à chaque fois, lui seul est puni, et le voyage va au bout', { timeout: 120000 }, async () => {
  const a = await telephone('Vif', 'bon'), m = await telephone('Muet', 'muet'); await attabler(a, m); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000), l = manches(a);
  assert.equal(l.length, 3); assert.ok(l.every((s) => s.resultat.etoiles === 0 && s.verres.length <= 1 && s.verres.every((v) => v.id === m.id && /en retard/.test(v.motif))), JSON.stringify(l.map((s) => s.verres))); assert.ok(l.slice(1).some((s) => s.verres.length)); assert.equal(a.bilans[99].verres.length, 0); assert.equal(f.issue.sort, 'perdu'); assert.ok(f.classement.every((x) => x.place === 2)); propre(a, m);
});
test('à sept, deux équipes : un départ, un retour, un retardataire, des gestes absurdes ; l’équipe battue est punie, et elle seule', { timeout: 120000 }, async () => {
  const l = []; for (const n of ['A', 'B', 'C', 'D', 'E', 'F']) l.push(await telephone('Tel' + n, 'bon')); const [a, b] = l, g = await telephone('Tard', 'bon'), id = await attabler(...l); assert.equal(a.etat.salon.vivante.duel, true); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); let s = await a.jusqua((x) => x.phase === 'jeu', 'jeu'); assert.deepEqual(s.monde.equipes.map((e) => e.length), [3, 3]);
  await g.agir({ type: 'rejoindre', salon: id }); b.parti = true; await b.agir({ type: 'quitter' }); for (const v of [{ p: 9, o: 1 }, { p: 1, o: 'x' }, { p: 1e300 }, { w: -5, h: 1e9 }, { c: NaN }, 'rien', [], null]) await a.agir({ type: 'jeu', v });
  await b.agir({ type: 'rejoindre', salon: id }); b.parti = false; s = await a.jusqua((x) => x.phase === 'jeu' && x.manche === 1, 'la suite', 60000); assert.equal(s.monde.equipes.flat().length, 7); assert.ok(Math.abs(s.monde.equipes[0].length - s.monde.equipes[1].length) === 1); assert.ok(s.monde.equipes.flat().includes(g.id), 'le retardataire joue la suivante');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000), F = a.bilans[99], [x, y] = f.issue.points; assert.equal(x + y, manches(a).reduce((n, q) => n + (q.resultat.gagnant === null ? 0 : q.resultat.vaut), 0)); const q = f.issue.sort; if (x !== y) assert.equal(q, x > y ? 0 : 1); if (q !== null) { assert.ok(f.classement.every((c) => (c.place === 1) === (c.equipe === q))); assert.deepEqual(F.verres.map((v) => v.id).sort(), f.classement.filter((c) => c.equipe !== q).map((c) => c.id).sort()); } propre(...l, g);
});
test('à deux, un téléphone s’éteint : elle attend sans perdre de cœur, et son retour relance la traversée', { timeout: 90000 }, async () => {
  const a = await telephone('Reste', 'bon'), b = await telephone('Dort', 'bon'); await attabler(a, b); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'jeu' && a.ev.saute >= 2, 'deux ponts'); b.fermer();
  await a.jusqua(() => a.trame.p[0].s === 1, 'il manque un téléphone'); const p = a.trame.p[0].p, c = a.trame.p[0].c; await dors(400); assert.equal(a.trame.p[0].p, p, 'elle attend'); assert.equal(a.trame.p[0].c, c); await b.ouvrir(); await a.jusqua((s) => s.phase === 'jeu' && a.trame.p[0].s === 0, 'le retour'); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 60000); assert.equal(f.issue.sort, 'gagne'); propre(a, b);
});
