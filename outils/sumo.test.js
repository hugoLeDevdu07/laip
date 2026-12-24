// Sumo Néon : gestes livrés dans le désordre, arène, et équilibre des poussées et des bonus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { duel, jeu, partie, valeur } from './sumo-mesures.js';

const ctx = (n) => ({ alea: Math.random, joueurs: Array.from({ length: n }, (_, i) => ({ id: String(i), nom: 'J' + i })), maintenant: 0, nom: (i) => 'J' + i, entier: (a) => a, melanger: (t) => t.slice(), penaliser() {} });
function combat(n) { const c = ctx(n), e = jeu.creer(c); while (e.phase !== 'combat') jeu.tic(e, 50, c); e.tambours = false; e.prochainT = e.prochainB = 1e9; return { c, e }; }

test('un geste arrivé en retard ne remplace pas un plus récent', () => {
  const { c, e } = combat(2), s = e.s[0];
  jeu.action(e, '0', { t: 'dir', x: 0, y: 0, q: 20 }, c); jeu.action(e, '0', { t: 'dir', x: 1, y: 0, q: 10 }, c); assert.equal(s.dx, 0, 'le sumo reste arrêté');
  jeu.action(e, '0', { t: 'lacher', q: 40 }, c); jeu.action(e, '0', { t: 'charge', q: 30 }, c); assert.equal(s.c, -1, 'pas de charge fantôme');
  jeu.action(e, '0', { t: 'charge', q: 50 }, c); assert.equal(s.c, 0);
});
test('la poussée suit la charge que le joueur voyait, sans pouvoir tricher', () => {
  for (const [vu, type] of [[1010, 1], [1290, 1], [400, 0]]) { const { c, e } = combat(2), s = e.s[0]; e.s[1].x = e.s[1].y = 0; s.c = 900; jeu.action(e, '0', { t: 'lacher', c: vu }, c); assert.equal(s.der, vu === 1010 ? type : 0, 'à ' + vu); }
});
test('le taureau prévient, passe, et n’est pas une faute', () => {
  const { c, e } = combat(2); e.prochainT = 0; e.manche = 2; jeu.tic(e, 50, c); const t = e.taureau; assert.ok(t && t.t > 1400);
  const s = e.s[0]; s.x = t.px; s.y = t.py; for (let i = 0; i < 28; i++) { jeu.tic(e, 50, c); s.x = t.px; s.y = t.py; } assert.equal(s.pt, 0, 'rien pendant l’alerte');
  let p = 0; c.penaliser = () => p++; for (let i = 0; i < 80 && !s.pt; i++) jeu.tic(e, 50, c); assert.equal(s.pt, 1); s.x = 500; jeu.tic(e, 50, c); assert.equal(s.vivant, false); assert.equal(p, 0);
});
test('sur la glace, le taureau ne sort plus un sumo touché au centre', () => {
  const { c, e } = combat(2), s = e.s[0]; e.glace = true; e.R = 45; e.s[1].x = 0; e.s[1].y = 40; e.prochainT = 0; jeu.tic(e, 50, c); assert.ok(e.taureau);
  for (let i = 0; i < 120 && !s.pt; i++) { if (e.taureau) { const d = Math.max(0, Math.min(e.taureau.L, -(e.taureau.px * e.taureau.dx + e.taureau.py * e.taureau.dy))); s.x = e.taureau.px + e.taureau.dx * d; s.y = e.taureau.py + e.taureau.dy * d; } s.vx = s.vy = 0; e.R = 45; jeu.tic(e, 50, c); }
  assert.equal(s.pt, 1, 'il a bien été touché'); s.x = s.y = 0; for (let i = 0; i < 40; i++) { e.R = 45; jeu.tic(e, 50, c); } assert.equal(s.vivant, true);
});
test('un contre bien posé renvoie la poussée, un contre dans le vide déséquilibre', () => {
  const { c, e } = combat(2), [a, b] = [e.s[0], e.s[1]]; a.x = -20; a.y = 0; b.x = 0; b.y = 0; a.ox = 1; a.oy = 0; a.c = 1100;
  jeu.action(e, '1', { t: 'contre' }, c); jeu.action(e, '0', { t: 'lacher' }, c); for (let i = 0; i < 7; i++) jeu.tic(e, 50, c);
  assert.equal(b.kc, 1); assert.ok(a.vx < 0, 'l’attaquant repart en arrière'); assert.ok(Math.abs(b.vx) < 5, 'le défenseur tient'); assert.equal(jeu.vue(e, '0', c).s[0].p, 3, 'l’attaquant est étourdi');
  const f = combat(2), g = f.e.s[1]; f.e.s[0].x = -60; g.x = 60; jeu.action(f.e, '1', { t: 'contre' }, f.c); for (let i = 0; i < 9; i++) jeu.tic(f.e, 50, f.c); assert.equal(jeu.vue(f.e, '1', f.c).moi.p, 2); assert.equal(g.kc, 0);
  jeu.action(f.e, '1', { t: 'contre' }, f.c); assert.equal(jeu.vue(f.e, '1', f.c).moi.p, 2, 'pas de contre à répétition');
});
test('le vent prévient, puis pousse doucement dans son sens', () => {
  const { c, e } = combat(2), s = e.s[0]; e.prochainV = 0; s.x = s.y = 0; e.s[1].x = 60; e.s[1].y = 0; jeu.tic(e, 50, c); assert.ok(e.vent); e.vent.a = Math.PI; for (let i = 0; i < 28; i++) jeu.tic(e, 50, c); assert.ok(Math.abs(s.x) < 0.5, 'rien pendant l’alerte');
  for (let i = 0; i < 40; i++) jeu.tic(e, 50, c); assert.ok(s.x < -5 && s.x > -30, 'dérive de ' + s.x);
});
test('une dalle rougit avant de tomber, et on n’y tombe qu’après', () => {
  const { c, e } = combat(2), s = e.s[0]; let x, y, n = -1; do { e.dal = [[++n, 0]]; [x, y] = jeu.vue(e, '0', c).da[0]; } while (Math.hypot(x, y) > 20); e.s[1].x = -70; e.s[1].y = 0; for (let i = 0; i < 37; i++) { s.x = x; s.y = y; jeu.tic(e, 50, c); assert.equal(s.vivant, true, 'à ' + i * 50); }
  for (let i = 0; i < 4 && s.vivant; i++) { s.x = x; s.y = y; jeu.tic(e, 50, c); } assert.equal(s.vivant, false); assert.match(jeu.vue(e, '0', c).moi.mot, /lave/);
});
test('le bilan de chaque manche fait le score, et le dernier ne marque rien', () => {
  for (const n of [2, 5, 12]) { const c = { ...ctx(n), maintenant: 0 }, e = jeu.creer(c), somme = {}; let vu = 0, k = 0;
    while (!jeu.fini(e)) { c.maintenant += 50; jeu.tic(e, 50, c); if (++k % 9 === 0) for (const j of c.joueurs) { const a = jeu.robot(JSON.parse(JSON.stringify(jeu.vue(e, j.id, { ...c, niveau: 0.5 }))), j.id, { ...c, niveau: 0.5 }); if (a) jeu.action(e, j.id, a, c); }
      if (e.phase === 'resultat' && e.manche > vu) { vu = e.manche; const l = jeu.vue(e, null, c).bilan.lignes; assert.equal(l.length, n); assert.equal(Math.min(...l.map((x) => x.gain)), 0); for (const x of l) { somme[x.id] = (somme[x.id] || 0) + x.gain; for (const y of l) if (x.place < y.place) assert.ok(x.gain > y.gain); } } }
    assert.equal(vu, 3); assert.deepEqual(somme, { ...jeu.scores(e, c) }); }
});
test('équilibre : la parfaite paie, trop charger non, aucun bonus ne décide de la partie', () => {
  const [a, b] = duel(4, 60, 'parfaite', 'glisse'); assert.ok(a > b * 1.2, `${a} contre ${b}`);
  const total = partie(4, 3).pts.length && 12; for (const k of [1, 2, 3]) { const v = valeur(4, 120, k); assert.ok(Math.abs(v) < total / 3, `bonus ${k} : ${v}`); }
});
test('tenir un bouton ne gèle plus l’écran', () => { assert.match(readFileSync(new URL('../public/kit.js', import.meta.url), 'utf8'), /!e\.target\.closest\('\.tenir'\)\) presse/); });
test('la secousse d’écran ne transforme jamais #app : les jeux en plein écran disparaîtraient', () => { const s = readFileSync(new URL('../public/effets.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /\ba\.style\.transform/); assert.match(s, /aTrembler\(a\)/); });
