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
test('équilibre : la parfaite paie, trop charger non, aucun bonus ne décide de la partie', () => {
  const [a, b] = duel(4, 60, 'parfaite', 'glisse'); assert.ok(a > b * 1.2, `${a} contre ${b}`);
  const total = partie(4, 3).pts.length && 12; for (const k of [1, 2, 3]) { const v = valeur(4, 120, k); assert.ok(Math.abs(v) < total / 3, `bonus ${k} : ${v}`); }
});
test('tenir un bouton ne gèle plus l’écran', () => { assert.match(readFileSync(new URL('../public/kit.js', import.meta.url), 'utf8'), /!e\.target\.closest\('\.tenir'\)\) presse/); });
test('la secousse d’écran ne transforme jamais #app : les jeux en plein écran disparaîtraient', () => { const s = readFileSync(new URL('../public/effets.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /\ba\.style\.transform/); assert.match(s, /aTrembler\(a\)/); });
