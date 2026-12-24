// Le téléphone couché : la page reste en portrait (public/droit.js). Le rendu dans un vrai navigateur se vérifie à part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), Droit = vm.runInNewContext(lire('droit.js') + ';Droit');
const L = 844, H = 390; // l'écran couché

test('les coins du portrait tombent sur les bons coins de l’écran couché', () => {
  // Couché vers la gauche (90) : le haut du téléphone est à gauche de l'écran, son bord gauche en bas.
  assert.deepEqual([...Droit.point(0, H, 90, L, H)], [0, 0]); assert.deepEqual([...Droit.point(L, 0, 90, L, H)], [H, L]);
  // Vers la droite (-90) : le haut est à droite de l'écran, le bord gauche en haut.
  assert.deepEqual([...Droit.point(L, 0, -90, L, H)], [0, 0]); assert.deepEqual([...Droit.point(0, H, -90, L, H)], [H, L]);
});

test('un doigt posé dans une boîte y reste après redressement', () => {
  for (const sens of [90, -90]) for (let i = 0; i < 200; i++) {
    const l = Math.random() * 700, t = Math.random() * 300, r = { left: l, top: t, right: l + 100, bottom: t + 60, width: 100, height: 60 }, u = Math.random(), v = Math.random();
    const [x, y, w, h] = Droit.boite(r, sens, L, H), [a, b] = Droit.point(l + u * 100, t + v * 60, sens, L, H);
    assert.equal(w, 60); assert.equal(h, 100); assert.ok(a >= x - 1e-6 && a <= x + w + 1e-6 && b >= y - 1e-6 && b <= y + h + 1e-6);
  }
});

test('mesures et marges de l’encoche suivent le téléphone', () => {
  assert.equal(Droit.traduire('width: calc(50vw - 2.5dvh); padding-top: env(safe-area-inset-top)', 90), 'width: calc(50vh - 2.5dvw); padding-top: env(safe-area-inset-left)');
  assert.equal(Droit.traduire('padding: env(safe-area-inset-right) env(safe-area-inset-bottom)', -90), 'padding: env(safe-area-inset-bottom) env(safe-area-inset-left)');
  assert.equal(Droit.media('(max-height: 640px)'), '(max-width: 640px)'); assert.equal(Droit.media('(orientation: landscape) and (max-height: 520px)'), '(orientation: portrait) and (max-width: 520px)');
  for (const f of readdirSync(new URL('../public/', import.meta.url)).filter((x) => x.endsWith('.css'))) { const t = lire(f); assert.equal(Droit.traduire(t, 90).match(/\d[dsl]?v[wh]\b/g)?.length, t.match(/\d[dsl]?v[wh]\b/g)?.length, f); }
});

test('la page charge droit.js avant tout le reste, et la télé n’est pas concernée', () => {
  assert.match(lire('index.html').match(/<script src="[^"]+/)[0], /droit\.js/); assert.match(lire('droit.js'), /\^\\\/\(tv\|hote\)/);
});
