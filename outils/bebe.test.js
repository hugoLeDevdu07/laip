// Bébé Monstre : les gestes, les douze soins, la maison, la berceuse, la nuit, l'équilibre, puis des nuits entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import '../public/bebe-regles.js';
import '../public/bebe-corps.js';
import { DOUDOUS, Monde, TABLE } from '../lib/bebe-monde.js';
import '../lib/bebe.js';
import { JEUX } from '../lib/salon.js';
import { Main, des, lot } from './bebe-mesures.js';

const G = globalThis.BebeRegles, C = globalThis.BebeCorps, dors = (ms) => new Promise((o) => setTimeout(o, ms)), DT = 1 / 60;
const gens = (n, bots = 0) => [...Array.from({ length: n }, (_, i) => ({ id: i + 1, bot: false, vif: 0.5, la: () => true })), ...Array.from({ length: bots }, (_, i) => ({ id: 'b' + i, bot: true, vif: 0.5, la: () => true }))];
const monde = (n = 4, o = {}) => { const m = new Monde({ joueurs: gens(n, o.bots), berceau: 1, soins: 9, hasard: des(o.graine || 5), ...o }); m.sait = { gestes: true, tour: true, micro: true }; m.commencer(); return m; };
// Avance jusqu'à ce que fin(m) soit vrai. geste(m) passe avant chaque pas ; sans lui, des mains parfaites passent, soignent et posent le bébé.
const sage = (m) => { if (m.e === 'passe' && m.te > 1) m.berceauDit({ o: m.tour, d: 1, a: 0 }); else if (m.e === 'choix' && m.te > 1) m.choisir(0); else if (m.e === 'soin') m.berceauDit({ p: 1, s: m.tour, a: 0, d: 1 }); else m.berceauDit({ a: 0, d: m.e === 'table' ? 0 : 1 }); for (const b of m.bruits) m.calmer(b.id, b.n); };
function aller(m, fin, geste = sage, max = 1200) { const ev = []; for (let i = 0; i < max * 20 && !fin(m); i++) { if (m.fini === 'chapitre') m.commencer(); if (m.fini) break; geste(m); m.pas(0.05); ev.push(...m.ev); m.ev = []; } return ev; }

// ---------- les règles ----------
test('douze soins, six bruits : chacun a ses mots, son geste et son dessin', () => {
  const lui = readFileSync(new URL('../public/bebe-dessin.js', import.meta.url), 'utf8'), sons = readFileSync(new URL('../public/bebe-sons.js', import.meta.url), 'utf8');
  assert.equal(Object.keys(G.SOINS).length, 12); assert.equal(Object.keys(G.BRUITS).length, 6);
  for (const [k, s] of Object.entries(G.SOINS)) { for (const x of ['icone', 'nom', 'faire', 'tele']) assert.ok(s[x], k + ' ' + x); assert.ok(['doux', 'ose'].includes(s.rang)); assert.ok(s.mini < s.temps && s.temps <= 25, k); assert.ok(s.nom.length <= 20, s.nom); assert.ok(s.faire.length <= 68, s.faire); assert.ok(new RegExp(`\\b${k}\\b`).test(lui), 'dessin ' + k); }
  for (const [k, b] of Object.entries(G.BRUITS)) { for (const x of ['icone', 'nom', 'mon', 'calme', 'bientot', 'fort', 'geste', 'le', 'son']) assert.ok(b[x], k + ' ' + x); assert.ok(new RegExp(`\\b${k}\\b`).test(lui) && new RegExp(`\\b${k}\\b`).test(sons), k); assert.match(b.fort, /^(Ton|Ta) \S+ .*!$/); }
  assert.ok(JEUX.bebe.regle.length <= 500, JEUX.bebe.regle.length); assert.equal(G.PAROLES.length, 4); assert.equal(G.AIR.length, 4); for (const l of G.AIR) assert.equal(l.reduce((s, x) => s + x[1], 0), 8, 'chaque vers tient dans un balancement de la lune');
  assert.equal(G.SECRETS.length, 3); for (const l of G.SECRETS) for (const x of l) assert.ok(x.length <= 60, x); assert.equal(new Set(G.SECRETS.flat()).size, G.SECRETS.flat().length);
});
test('un téléphone sans capteur ni micro a toujours de quoi choisir', () => {
  for (const sait of [{ gestes: false, tour: false, micro: false }, { gestes: true, tour: false, micro: false }, { gestes: true, tour: true, micro: true }]) for (const rang of ['doux', 'ose']) { const l = G.possibles(rang, sait); assert.ok(l.length >= 3, rang + JSON.stringify(sait)); for (const k of l) { const b = G.SOINS[k].besoin; assert.ok(!b || G.SOINS[k].auDoigt || sait[b], k); } }
  const m = monde(2); m.sait = { gestes: false, tour: false, micro: false }; for (let i = 0; i < 200; i++) { m.proposer(); const [a, b] = m.cartes; assert.equal(G.SOINS[a].rang, 'doux'); assert.equal(G.SOINS[b].rang, 'ose'); m.choisir(i % 2); }
});
test('l’heure, les noms et les phrases', () => {
  assert.equal(G.heure(0), '22 h'); assert.equal(G.heure(G.NUIT), '7 h'); assert.equal(G.heure(130), '0 h 10'); assert.equal(G.de('Ana'), 'd’Ana'); assert.equal(G.de('Bo'), 'de Bo');
  for (let i = 0; i < 60; i++) { const v = G.visage(des(i)); assert.ok(G.NOMS.includes(v.nom)); assert.ok(v.couleur >= 0 && v.couleur < 6 && v.yeux >= 1 && v.yeux <= 3); }
  for (const quoi of ['geste', 'bruit', 'abandon', 'jeu', 'salle', 'soleil', 'maison']) for (const nom of ['Ana', null]) { const x = G.cause({ quoi, mot: quoi === 'bruit' ? 'chien' : quoi === 'jeu' ? 'rot' : 'secoue' }, nom); assert.ok(x && !/undefined|null|NaN/.test(x), quoi + x); assert.ok(x.length < 52, x); }
});

// ---------- les gestes ----------
// Ce que lit un téléphone dont l'écran regarde vers u (x sa droite, y son bord du haut, z vers le ciel).
const lire = (x, y, z) => { let b = Math.asin(Math.max(-1, Math.min(1, y))), g; if (z >= 0) g = Math.atan2(-x, z); else { b = Math.PI - b; g = Math.atan2(x, -z); } return [b * 57.29578, g * 57.29578]; };
test('pencher se lit dans toutes les positions, et à l’envers aussi', () => {
  for (const base of [15, 40, 60]) for (const sens of [1, -1]) {
    const P = C.Penche(), tenu = (r, p) => { const a = (base + p) / 57.29578, c = r / 57.29578; return lire(-Math.sin(c) * sens, Math.sin(a) * Math.cos(c) * sens, Math.cos(a) * Math.cos(c)); };
    let v; for (let i = 0; i < 40; i++) v = P(DT, ...tenu(0, 0), sens < 0); assert.ok(v.pret); v = P(DT, ...tenu(15, 0), sens < 0); assert.ok(Math.abs(v.r - 15) < 1, `${base} ${sens} ${v.r}`); v = P(DT, ...tenu(-20, 0), sens < 0); assert.ok(Math.abs(v.r + 20) < 1); v = P(DT, ...tenu(0, 12), sens < 0); assert.ok(Math.abs(v.p - 12) < 1.5, `${base} ${sens} ${v.p}`);
  }
});
test('passé à la personne d’en face, l’écran se retourne ; posé à plat, il ne bouge plus', () => {
  const E = C.Envers(false), a = (d) => lire(0, Math.sin(d / 57.3), Math.cos(d / 57.3)); let n = 0; for (let i = 0; i < 120; i++) n += E.pas(DT, ...a(45)); assert.equal(n, 0); for (let i = 0; i < 120; i++) n += E.pas(DT, ...a(-45)); assert.equal(n, 1); assert.equal(E.lire(), true); for (let i = 0; i < 300; i++) n += E.pas(DT, ...a(i % 2 ? 4 : -4)); assert.equal(n, 1, 'à plat'); for (let i = 0; i < 120; i++) n += E.pas(DT, ...a(50)); assert.equal(n, 2);
});
test('les tapes dans le dos se comptent une par une ; marcher ne tape pas', () => {
  const T = C.Tapes(); let l = []; for (let i = 0; i < 60 * 5; i++) { const u = i % 40, f = T(DT, u === 0 ? 5 : u === 1 ? 8 : u === 2 ? 3 : 0.4); if (f) l.push(f); } assert.equal(l.length, 8); assert.ok(l.every((f) => f === 8), 'la pointe la plus haute'); const M = C.Tapes(); l = 0; for (let i = 0; i < 600; i++) if (M(DT, 0.6 + 0.6 * Math.sin(i / 5))) l++; assert.equal(l, 0);
});
test('la pièce : un bruit constant s’oublie, un éclat de voix s’entend, la télé qui joue l’air ne chante pas à notre place', () => {
  const O = C.Oreille(); let v; for (let i = 0; i < 300; i++) v = O.pas(DT, 0.2); assert.ok(v < 0.02); v = O.pas(DT, 0.75); assert.ok(v > 0.6); for (let i = 0; i < 60 * 25; i++) v = O.pas(DT, 0.45); assert.ok(v < 0.05, 'une musique qui dure devient le fond de la pièce ' + v);
  const Q = C.Oreille(); for (let i = 0; i < 200; i++) Q.pas(DT, 0.3); const chant = Q.figer(); assert.equal(chant(0.3), 0); assert.ok(chant(0.55) > 0.5); assert.equal(C.Oreille().figer()(0), 0);
});
test('bercer : avec la lune, même un peu en retard ; ni immobile, ni au hasard, ni à contretemps', () => {
  const joue = (f) => { const B = C.Berceur(); let s = 0, n = 0; for (let t = 0; t < 16; t += 0.05) { const v = B(t, f(t)); if (t > 5) { s += v; n++; } } return s / n; }, h = des(3), w = 2 * Math.PI / G.BERCE.periode, L = (t) => G.lune(t); let x = 0;
  assert.ok(joue((t) => 0.8 * L(t)) > 0.9); assert.ok(joue((t) => 0.7 * L(t - 0.5)) > 0.85, 'en retard d’une demi-seconde'); assert.equal(joue(() => 0), 0); assert.equal(joue(() => 0.8), 0, 'penché sans bouger'); assert.ok(joue((t) => -0.8 * L(t)) < 0.05, 'à contretemps'); assert.ok(joue((t) => 0.8 * Math.sin(w * 2.3 * t)) < 0.2, 'trop vite'); assert.ok(joue(() => (x = x * 0.9 + (h() - 0.5) * 0.6)) < 0.4, 'au hasard'); assert.ok(joue((t) => 0.06 * L(t)) < 0.35, 'presque immobile');
});
test('chaque soin se réussit, avec les capteurs ou au doigt, et ne se fait pas tout seul', () => {
  for (const k of Object.keys(G.SOINS)) for (const corps of [true, false]) {
    if (!corps && G.SOINS[k].besoin && !G.SOINS[k].auDoigt) continue; let ok = 0, T = 0; for (let g = 1; g <= 20; g++) { const h = des(g * 31), main = Main(0.6, h), S = C.Soin(k, corps, h); let t = 0; for (; t < G.SOINS[k].temps && S.p < 1; t += DT) { S.pas(DT, main(DT, S, t)); assert.ok(S.p >= 0 && S.p <= 1); assert.ok(S.dit.length < 46, S.dit); } if (S.p >= 1) { ok++; T += t; } }
    assert.ok(ok >= 17, `${k} ${corps ? 'au corps' : 'au doigt'} : ${ok} sur 20`); assert.ok(T / ok > 2 && T / ok < 17, `${k} : ${T / ok} s`);
    const S = C.Soin(k, corps, des(1)); for (let t = 0; t < G.SOINS[k].temps; t += DT) S.pas(DT, { p: 0, r: 0, z: 1, agite: 0.05, tape: 0, tourne: 0, voix: 0, doigt: null, touche: null }); assert.ok(S.p < 0.9, `${k} tout seul : ${S.p}`);
  }
});
test('les maladresses comptent : velcro arraché, tape trop forte, demi-tour brusque, tournis', () => {
  const faute = (k, corps, f) => { const S = C.Soin(k, corps, des(2)); let n = 0; for (let i = 0; i < 240; i++) { S.pas(DT, { p: 0, r: 0, z: 1, agite: 0.4, tape: 0, tourne: 0, voix: 0, doigt: null, touche: null, ...f(i) }); n += S.mal.length; } return n; };
  assert.ok(faute('couche', false, (i) => { const d = { x: 16 + (i % 60) * 4, y: 28 }; return i % 60 < 18 ? { doigt: d, touche: i % 60 === 0 ? d : null } : {}; }) >= 1); assert.ok(faute('rot', true, (i) => ({ tape: i % 60 === 0 ? 30 : 0 })) >= 3); assert.ok(faute('ventre', true, (i) => ({ z: i < 20 ? 1 : -1 })) >= 1); assert.ok(faute('ronde', true, (i) => ({ tourne: i * 6 })) >= 1); assert.ok(faute('secret', true, () => ({ doigt: { x: 80, y: 40 }, voix: 1 })) >= 1);
});
test('chaque bruit de la maison s’arrête avec son geste, et la porte peut claquer', () => {
  const gestes = { chien: (V, t) => ({ doigt: { x: 50 + 20 * Math.sin(t * 9), y: 50 } }), reveil: (V, t, i) => (i % 30 === 0 ? { touche: { x: V.x, y: V.y }, doigt: { x: V.x, y: V.y } } : {}), porte: (V, t) => ({ doigt: { x: 85 - 45 * t, y: 50 } }), robinet: (V, t) => ({ doigt: { x: 50 + 25 * Math.cos(t * 7), y: 50 + 25 * Math.sin(t * 7) } }), radio: (V, t) => ({ doigt: { x: 50, y: 25 + 50 * t } }), volet: () => ({ doigt: { x: 50, y: 50 } }) };
  for (const k of Object.keys(G.BRUITS)) { const c = C.Calmer(k, des(4)); let t = 0, i = 0; for (; t < 6 && c.p < 1; t += DT) c.pas(DT, { doigt: null, touche: null, ...gestes[k](c.v, t, i++) }); assert.ok(c.p >= 1 && t < 3.2 && !c.claque, `${k} ${t}`); const r = C.Calmer(k, des(4)); for (i = 0; i < 300; i++) r.pas(DT, { doigt: null, touche: null }); assert.ok(r.p < 0.1, k + ' tout seul'); }
  const p = C.Calmer('porte', des(1)); let claque = 0; for (let i = 0; i < 20; i++) { p.pas(DT, { doigt: { x: 85 - i * 9, y: 50 } }); claque += p.claque; } assert.equal(claque, 1); assert.equal(p.p, 1);
});

// ---------- la nuit ----------
test('chacun porte le bébé autant que les autres, jamais deux fois de suite, et les joueurs IA jamais', () => {
  for (const n of [1, 2, 3, 5, 8, 12]) { const m = monde(n, { bots: 2, soins: 40 }), suite = []; aller(m, () => suite.length >= 30, (x) => { if (x.e === 'choix' && x.te < 0.06 && x.tour !== suite.t) { suite.t = x.tour; suite.push(x.porteur); } sage(x); }); assert.ok(suite.every((id) => typeof id === 'number')); if (n > 1) for (let i = 1; i < suite.length; i++) assert.notEqual(suite[i], suite[i - 1]); const c = gens(n).map((x) => suite.filter((y) => y === x.id).length); assert.ok(Math.max(...c) - Math.min(...c) <= 1, n + ' ' + c); }
});
test('une nuit sage : trois tiers, un câlin chacun, la table, le soleil', () => {
  const m = monde(4), ch = []; const ev = aller(m, () => false, (x) => { if (x.fini) ch.push(x.fini); sage(x); }); assert.equal(m.fini, 'gagne'); assert.equal(m.heure, G.NUIT); assert.equal(m.reveils.length, 0); assert.equal(m.doudous, DOUDOUS); assert.deepEqual(ev.filter((e) => ['aube', 'soleil'].includes(e[0])).map((e) => e[0]), ['aube', 'soleil']); for (const x of m.j) assert.ok(x.porte >= 2);
});
test('un soin osé avance la nuit presque deux fois plus, un soin raté presque pas, et tout tient dans la nuit', () => {
  const g = (i, p) => { const m = monde(3); aller(m, (x) => x.e === 'choix'); m.choisir(i); const h = m.heure; aller(m, (x) => x.e === 'fait', (x) => x.berceauDit({ a: 0, d: 1, p, s: x.tour })); return m.heure - h; }; const doux = g(0, 1), ose = g(1, 1), rate = g(0, 0); assert.ok(ose / doux > 1.6 && ose / doux < 2); assert.ok(rate < doux * 0.5 && rate > 0);
  for (const d of ['court', 'normal', 'long']) for (const n of [1, 2, 4, 12]) { const s = G.soins(d, n); assert.ok(s >= Math.min(20, n), d + n); assert.ok(s <= 20); }
});
test('le bébé se réveille quand on le secoue, tombe, ou reste sans personne ; le coupable est le bon', () => {
  const m = monde(4); aller(m, (x) => x.e === 'choix'); const qui = m.porteur; aller(m, (x) => x.e === 'crise', (x) => x.berceauDit({ a: 14, d: 1 }), 20); assert.equal(m.e, 'crise'); assert.equal(m.reveils[0].id, qui); assert.equal(m.reveils[0].quoi, 'geste');
  const t = monde(4); aller(t, (x) => x.e === 'choix'); t.berceauDit({ a: 45 }); t.pas(0.05); assert.equal(t.e, 'crise', 'une chute'); const a = monde(4); aller(a, (x) => x.e === 'crise', (x) => x.berceauDit({ a: 0.4, d: 0 }), 30); assert.equal(a.e, 'crise'); assert.equal(a.reveils[0].quoi, 'abandon'); assert.equal(a.reveils[0].id, null, 'la faute de tout le monde');
  const c = monde(4); aller(c, (x) => x.e === 'choix' && x.te > 1, (x) => { if (x.e !== 'choix') sage(x); else x.berceauDit({ a: 2.5, d: 1 }); }); assert.ok(c.eveil < 1, 'une main ordinaire ne le dérange pas');
});
test('la maison : prévenu à temps, rien ne sonne ; le berceau et celui qui porte ne sont pas dérangés s’il y a quelqu’un de libre', () => {
  const vus = {}; for (let g = 1; g < 12; g++) { const m = monde(5, { graine: g, soins: 20 }); aller(m, () => false, (x) => { for (const b of x.bruits) if (!vus[g + ' ' + b.n]) { vus[g + ' ' + b.n] = 1; assert.notEqual(b.id, 1, 'le berceau'); assert.ok(b.t < 0.2); assert.notEqual(b.id, x.porteur); } const l = x.bruits; x.bruits = []; sage(x); x.bruits = l; for (const b of l) if (b.t > 1) x.calmer(b.id, b.n); }); assert.equal(m.fini, 'gagne'); assert.equal(m.reveils.length, 0); } assert.ok(Object.keys(vus).length > 40);
  const m = monde(4); aller(m, (x) => x.bruits.length > 0); const b = m.bruits[0]; m.calmer(b.id === 2 ? 3 : 2, b.n); assert.equal(m.bruits.length, 1, 'seul son gardien le calme'); aller(m, () => m.bruits.length === 0, (x) => { const l = x.bruits; x.bruits = []; sage(x); x.bruits = l; }, 20); assert.equal(m.bruits.length, 0, 'un vacarme finit toujours par s’arrêter'); assert.ok(m.sources.size > 0 || m.reveils.length);
});
test('la berceuse : toute la table le rendort, chanter aide, un seul ne suffit pas, chaque réveil le rend plus grognon', () => {
  const crise = (scores, voix, avant = 0) => { const m = monde(4); aller(m, (x) => x.e === 'choix'); m.grogne = avant - 1; m.berceauDit({ a: 45 }); m.pas(0.05); assert.equal(m.e, 'crise'); let t = 0; while (m.e === 'crise' && t < 60) { scores.forEach((s, i) => m.berceDit(i + 1, s)); if (voix) m.berceauDit({ v: voix }); m.pas(0.05); t += 0.05; } return { ok: m.apres.ok, t, m }; };
  const tous = crise([0.9, 0.9, 0.9, 0.9], 0), chant = crise([0.9, 0.9, 0.9, 0.9], 1), seul = crise([0, 0.9, 0, 0], 0), rien = crise([0, 0, 0, 0], 1), grognon = crise([0.9, 0.9, 0.9, 0.9], 0, 4); assert.ok(tous.ok && chant.ok && chant.t < tous.t - 2); assert.ok(!seul.ok && !rien.ok); assert.ok(!grognon.ok || grognon.t > tous.t + 1.5); assert.equal(seul.m.doudous, DOUDOUS - 1);
  const m = monde(3); for (let i = 0; i < 40 && m.fini !== 'perdu'; i++) { aller(m, (x) => x.e === 'choix' || x.fini === 'perdu'); m.berceauDit({ a: 45 }); m.pas(0.05); aller(m, (x) => x.e !== 'crise', () => {}); } assert.equal(m.fini, 'perdu'); assert.equal(m.doudous, 0); assert.equal(m.reveils.length, 3);
});
test('la table : six secondes sans personne ; un doigt, une voix ou un coup recommencent', () => {
  const m = monde(2); aller(m, (x) => x.e === 'table'); aller(m, (x) => x.te > 8, (x) => x.berceauDit({ a: 0.02, d: 1 })); assert.equal(m.e, 'table'); assert.equal(m.table, 0); aller(m, (x) => x.te > 11, (x) => x.berceauDit({ a: 0.02, d: 0 })); assert.ok(m.table > 2.5); aller(m, (x) => x.te > 13, (x) => x.berceauDit({ a: 0.02, d: 0, m: 0.8 })); assert.ok(m.table < 0.1); const t = m.t; aller(m, (x) => x.e === 'aube', (x) => x.berceauDit({ a: 0.02, d: 0 })); assert.ok(m.t - t < TABLE.calme + 0.6); assert.equal(m.eveil, 0);
});
test('partir, arriver, ne pas répondre : le bébé a toujours des bras', () => {
  for (let g = 1; g < 40; g++) { const h = des(g), m = monde(2 + (g % 6), { graine: g, bots: g % 3 }); let n = 50; for (let i = 0; i < 6000 && m.fini !== 'gagne' && m.fini !== 'perdu'; i++) { if (m.fini === 'chapitre') m.commencer(); if (h() < 0.004 && m.j.filter((x) => !x.bot).length > 1) { const l = m.j.filter((x) => x.id !== m.berceau), x = l[Math.floor(h() * l.length)]; if (x) m.sortir(x.id); } if (h() < 0.004 && m.j.length < 12) m.entrer(gens(1).map((x) => ({ ...x, id: n++ }))[0]); if (h() < 0.02) m.absente(); sage(m); m.pas(0.05); m.ev = []; if (['choix', 'soin'].includes(m.e)) assert.ok(m.de(m.porteur), 'personne ne porte'); if (m.e === 'passe') assert.ok(m.de(m.vers), 'personne à qui passer'); assert.ok(m.bruits.every((b) => m.de(b.id))); assert.ok(!/null|NaN/.test(JSON.stringify(m.trame([])))); } assert.equal(m.fini, 'gagne', 'graine ' + g); }
  const m = monde(4), v = m.vers; assert.equal(m.absente(), false, 'pas tout de suite'); aller(m, (x) => x.te > 7, (x) => x.berceauDit({ a: 0, d: 1 })); assert.equal(m.absente(), true); assert.notEqual(m.vers, v); assert.ok(m.de(v).absent); m.de(v).absent = false; m.revoir(); assert.ok(m.file.includes(v));
});
test('des nombres absurdes ne cassent rien, et on ne finit pas un soin plus vite qu’une vraie main', () => {
  for (let g = 1; g < 30; g++) { const h = des(g * 77), m = monde(3, { graine: g }); for (let i = 0; i < 4000 && !['gagne', 'perdu'].includes(m.fini); i++) { if (m.fini) m.commencer(); const v = {}; for (const k of ['a', 'm', 'd', 'h', 'p', 's', 'f', 'v', 'o']) if (h() < 0.3) v[k] = [NaN, 1e12, -1e9, h() * 3, m.tour, 1, 0][Math.floor(h() * 7)]; for (const k in v) if (!Number.isFinite(v[k])) delete v[k]; m.berceauDit(v); m.berceDit(1 + Math.floor(h() * 4), h() * 9); m.pas(0.05); m.ev = []; assert.ok(m.eveil >= 0 && m.eveil <= 100 && m.calme >= 0 && m.heure <= G.NUIT && m.doudous >= 0); } }
  const m = monde(3); aller(m, (x) => x.e === 'soin'); const t = m.t; aller(m, (x) => x.e !== 'soin'); assert.ok(m.t - t >= G.SOINS[m.bilan.soin].mini);
});
test('équilibre : une table maladroite gagne quatre nuits sur cinq ; doux et osé se valent, regarder la jauge fait mieux', () => {
  const N = 60, v = (o) => lot(o, N).victoire, normal = v({}), lourd = v({ sommeil: 'lourd' }), leger = v({ sommeil: 'leger' }), doux = v({ choix: 'doux' }), ose = v({ choix: 'ose' }), malin = v({ choix: 'malin' }), muet = v({ chant: 0 }), rien = v({ bercent: 0 }); console.log('nuits gagnées', JSON.stringify({ lourd, normal, leger, doux, ose, malin, muet, rien }));
  assert.ok(lourd > 0.93 && normal > 0.72 && normal < 0.96 && leger > 0.33 && leger < 0.68); assert.ok(Math.abs(doux - ose) < 0.14); assert.ok(malin >= Math.min(doux, ose)); assert.ok(muet > 0.5, 'une table muette peut gagner'); assert.ok(rien < 0.25, 'sans bercer, on perd');
});
test('feuille de style et page : tout porte le préfixe bm-, et chaque fichier est chargé', () => {
  const lis = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), css = lis('bebe.css').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(',')) assert.ok(/^\s*(\.bm-|@|from|to|[\d.]+%)|\)\s*$/.test(x) || /\.bm-/.test(x) || /^\s*\[data-q=/.test(x), x);
  const page = lis('index.html'); for (const f of ['bebe-regles', 'bebe-corps', 'bebe-dessin', 'bebe-sons', 'bebe']) assert.ok(page.includes(`/${f}.js`), f); assert.ok(readFileSync(new URL('../public/affiches/bebe-monstre.webp', import.meta.url)).length > 1000);
});

// ---------- réseau ----------
const PORT = 38300 + Math.floor(Math.random() * 150) * 10, base = `http://127.0.0.1:${PORT}`, TEMPO = 0.05, ouverts = []; let serveur, journal = '', tous = 0;
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-bm-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: String(TEMPO), PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => { for (const t of ouverts) t.fermer(); serveur.kill(); });
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. style : comment le berceau est tenu. Seul le téléphone qui sert de berceau parle pour le bébé.
async function telephone(pseudo, o = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo: pseudo + ' ' + ++tous, emoji: '🦊', couleur: '#ff6a4d' }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, phases: new Set(), moments: new Set(), bilans: [], muet: false, secrets: 0, style: 'sage', ...o }, coupe = new AbortController(); let i = 0, vu = '', pret = '', choisi = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.jeu = (v) => t.agir({ type: 'jeu', v }); t.fermer = () => { clearInterval(t.horloge); coupe.abort(); };
  (async () => { try { const r = await fetch(`${base}/api/flux?t=${jeton}`, { signal: coupe.signal }), l = r.body.getReader(), d = new TextDecoder(); let tampon = ''; for (;;) { const { value, done } = await l.read(); if (done) return; tampon += d.decode(value, { stream: true }); let k; while ((k = tampon.indexOf('\n\n')) >= 0) { const bloc = tampon.slice(0, k); tampon = tampon.slice(k + 2); const x = bloc.split('\n').find((y) => y.startsWith('data:')); if (x) lire(JSON.parse(x.slice(5))); } } } catch (e) { if (!coupe.signal.aborted) t.erreur = e; } })();
  function lire(m) {
    if (m.type === 'trame') { t.trame = m; return; } if (m.type !== 'etat') return; const s = m.salon; t.etat = s || null; if (!s || s.jeu !== 'bebe') return; t.phases.add(s.phase); if (s.monde) { t.trame = s.monde.trame; t.moments.add(s.monde.e); if (s.monde.secret) t.secrets++; }
    if (s.phase === 'bilan' && s.resultat && t.bilans.at(-1)?.titre !== s.resultat.titre) t.bilans.push(s.resultat); const q = s.phase + s.cle; if (['annonce', 'bilan'].includes(s.phase) && !t.muet && pret !== q) { pret = q; if (s.monde.berceau === t.id) t.jeu({ k: 1, g: 1, t: 1, m: 1 }).catch(() => {}); t.agir({ type: 'pret' }).catch(() => {}); }
  }
  t.horloge = setInterval(() => {
    const s = t.etat, m = s && s.phase === 'jeu' && s.monde, x = t.trame; if (!m || !x || s.pause || t.muet || t.occupe) return; const v = [], dit = (y) => v.push(y), berceau = m.berceau === t.id;
    for (const b of m.bruits) if (b.id === t.id && vu !== b.n) { vu = b.n; dit({ n: b.n }); } if (m.e === 'crise' && t.style !== 'sourd') dit({ r: 0.9, ...(berceau ? { v: 0.6 } : {}) });
    if (berceau) { if (m.e === 'choix' && choisi !== m.tour) { choisi = m.tour; dit({ c: m.tour % 2, s: m.tour }); } dit({ b: 1, i: ++i, a: t.style === 'brute' && m.e === 'soin' ? 20 : 0.05, d: m.e === 'table' ? 0 : 1, ...(m.e === 'soin' ? { p: 1, s: m.tour } : {}), ...(m.e === 'passe' ? { o: m.tour } : {}) }); }
    if (v.length) { t.occupe = true; Promise.all(v.map((y) => t.jeu(y))).catch((e) => { if (!/fetch failed/.test(e.message)) t.erreur ||= e; }).finally(() => { t.occupe = false; }); }
  }, 12); ouverts.push(t); return t;
}
const attendre = async (f, ms, quoi) => { for (let i = 0; i < ms / 10; i++) { if (f()) return; await dors(10); } assert.fail(quoi || 'trop long'); };
async function table(noms, reglages = {}, bots = 0, o = {}) { const T = []; for (const n of noms) T.push(await telephone(n, o)); await T[0].agir({ type: 'creer', jeu: 'bebe' }); await attendre(() => T[0].etat, 3000, 'salon'); for (const t of T.slice(1)) await t.agir({ type: 'rejoindre', salon: T[0].etat.id }); for (let i = 0; i < bots; i++) await T[0].agir({ type: 'bot' }); await T[0].agir({ type: 'regler', duree: 'court', ...reglages }); await attendre(() => T.every((t) => t.etat && t.etat.joueurs.length === noms.length + bots), 3000, 'entrer'); return T; }
const propre = (T) => { for (const t of T) { assert.equal(t.erreur, null); t.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal.slice(-1500)); };

test('réseau : à trois et une IA, une nuit entière du coucher au soleil', async () => {
  const T = await table(['Ana', 'Bo', 'Cleo'], {}, 1); await T[0].agir({ type: 'demarrer' }); await attendre(() => T.every((t) => t.etat.phase === 'fin'), 25000, 'pas de fin');
  for (const p of ['annonce', 'jeu', 'bilan', 'fin']) assert.ok(T.every((t) => t.phases.has(p)), p); for (const e of ['passe', 'choix', 'soin', 'fait', 'table', 'aube']) assert.ok(T.some((t) => t.moments.has(e)), e); const s = T[1].etat; assert.equal(s.sauve, true); assert.ok(s.classement.every((c) => c.place === 1 && c.lecon)); assert.equal(T[0].bilans.length, 3); const f = T[0].bilans.at(-1); assert.ok(f.final && f.gagne && f.medailles.length >= 1); assert.equal(T[1].secrets + T[2].secrets, 0, 'le secret ne va qu’au berceau');
  const st = await poster('/api/joueurs', { pseudo: 'Zoé', emoji: '🐸', couleur: '#fff' }); assert.ok(st.jeton); await T[0].agir({ type: 'rejouer' }); await attendre(() => T[0].etat.phase === 'attente', 2000, 'rejouer'); assert.equal(T[0].etat.joueurs.find((j) => j.id === T[0].id).gagnees, 1); propre(T);
});
test('réseau : on le secoue et personne ne le berce, il se réveille pour de bon ; une seule pénalité par tiers, à la bonne personne', async () => {
  const T = await table(['Ana', 'Bo'], { sommeil: 'leger' }, 0, { style: 'brute' }); T[1].style = 'sourd'; const vues = []; T[0].surv = setInterval(() => { const s = T[0].etat; if (s && s.phase === 'bilan') vues.push(s.verres.length); }, 5); T[0].style = 'brute'; const jeu = T[0].jeu; T[0].jeu = (v) => (v.r !== undefined ? Promise.resolve() : jeu(v));
  await T[0].agir({ type: 'demarrer' }); await attendre(() => T[0].etat.phase === 'fin', 25000, 'fin'); clearInterval(T[0].surv); assert.equal(T[0].etat.sauve, false); assert.ok(T[0].etat.classement.every((c) => c.place === 2)); assert.ok(vues.length && Math.max(...vues) === 1); const f = T[0].bilans.at(-1); assert.equal(f.doudous, 0); assert.ok(f.causes.some((c) => [T[0].id, T[1].id].includes(c.id))); propre(T);
});
test('réseau : le berceau se tait, la nuit l’attend, et un autre téléphone prend la suite', async () => {
  const T = await table(['Ana', 'Bo', 'Cleo']); await T[0].agir({ type: 'demarrer' }); await attendre(() => T[0].etat.phase === 'jeu', 3000); assert.equal(T[1].etat.monde.berceau, T[0].id); assert.equal(T[0].etat.micro, true); assert.equal(T[1].etat.micro, false); T[0].muet = true; await attendre(() => T[1].etat.monde && T[1].etat.monde.egare, 8000, 'égaré'); const h = T[1].trame.h, te = T[1].trame.te; await dors(300); assert.equal(T[1].trame.h, h); assert.equal(T[1].trame.te, te);
  await T[1].jeu({ q: 1 }); await attendre(() => T[1].etat.monde && T[1].etat.monde.berceau === T[1].id && !T[1].etat.monde.egare, 2000, 'relève'); await T[2].jeu({ q: 1 }); await dors(60); assert.notEqual(T[1].etat.monde?.berceau, T[2].id, 'on ne vole pas un berceau qui marche'); T[0].muet = false; await attendre(() => T[1].etat.phase === 'fin', 25000, 'fin'); assert.equal(T[1].etat.sauve, true); propre(T);
});
test('réseau : la pause fige la nuit, et le berceau peut changer avant le départ', async () => {
  const T = await table(['Ana', 'Bo'], {}, 0, { muet: true }); await T[0].agir({ type: 'regler', berceau: T[1].id }); await attendre(() => T[0].etat.bebe.berceau === T[1].id, 2000, 'berceau choisi'); await T[0].agir({ type: 'demarrer' }); await attendre(() => T[0].etat.phase === 'annonce', 2000); assert.equal(T[0].etat.monde.berceau, T[1].id); await T[0].jeu({ q: 1 }); await attendre(() => T[0].etat.monde.berceau === T[0].id, 2000, 'plutôt le mien');
  for (const t of T) t.muet = false; for (const t of T) await t.agir({ type: 'pret' }).catch(() => {}); await attendre(() => T[0].etat.phase === 'jeu', 6000, 'jeu'); await T[1].agir({ type: 'pause', oui: true }); await attendre(() => T[0].etat.pause, 2000, 'pause'); const x = JSON.stringify(T[0].etat.monde.trame); await dors(400); assert.equal(JSON.stringify(T[0].etat.monde.trame), x); await T[1].agir({ type: 'pause', oui: false }); await attendre(() => !T[0].etat.pause, 2000, 'reprise'); await attendre(() => T[0].etat.phase === 'fin', 25000, 'fin'); propre(T);
});
test('réseau : quelqu’un part en pleine nuit, un autre arrive, des envois absurdes : la nuit continue', async () => {
  const T = await table(['Ana', 'Bo', 'Cleo', 'Dan']); await T[0].agir({ type: 'demarrer' }); await attendre(() => T[0].etat.phase === 'jeu', 3000); for (const v of [null, 'x', { b: 'a' }, { b: 1, a: 1e300 }, { n: 99 }, { c: 7, s: 1 }, { r: -5 }, { z: 1 }, { k: 1 }]) await poster('/api/action', { type: 'jeu', v }, T[1].jeton).catch(() => {}); assert.notEqual(T[0].etat.monde.berceau, T[1].id);
  await T[3].agir({ type: 'quitter' }); const e = await telephone('Eve'); await e.agir({ type: 'rejoindre', salon: T[0].etat.id }).catch(() => {}); await attendre(() => T[0].etat.phase === 'fin', 25000, 'fin'); assert.equal(T[0].etat.sauve, true); propre([...T, e]);
});
