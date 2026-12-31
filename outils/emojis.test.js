// Windows 10 dessine un carré à la place des emojis de 2020 et après. LAIP les ajoute par une petite police (ajouterEmojis, public/outils.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const lire = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), source = lire('public/outils.js'), de = source.indexOf('function ajouterEmojis'), code = source.slice(de, source.indexOf('\n}', de) + 2);

// couleurs : l'appareil dessine-t-il ces signes en couleurs ?
async function appareil(couleurs, sait = true) {
  const ajoutees = [], pixels = new Uint8ClampedArray(24 * 24 * 4).fill(0); pixels.set(couleurs ? [150, 90, 40, 255] : [0, 0, 0, 255], 40);
  const dessin = { clearRect() {}, fillText() {}, getImageData: () => ({ data: pixels }) };
  class FontFace { constructor(nom, src, o) { Object.assign(this, { nom, src, o }); } load() { return sait ? Promise.resolve() : Promise.reject(new Error('format')); } }
  const c = vm.createContext({ FontFace, document: { createElement: () => ({ getContext: () => dessin }), fonts: { add: (f) => ajoutees.push(f) } } }); c.window = c;
  vm.runInContext(code + '\najouterEmojis("http://la-maison");', c); await new Promise(setImmediate); return ajoutees;
}
test('la police des emojis récents ne vient que si l’appareil ne les a pas, et une police illisible laisse tout en place', async () => {
  assert.equal((await appareil(true)).length, 0); assert.equal((await appareil(false, false)).length, 0);
  const l = await appareil(false); assert.deepEqual(l.map((f) => f.nom), ['Bricolage', 'Segoe UI Emoji']); assert.ok(l[0].src.includes('http://la-maison/polices/emojis.woff2'));
  assert.match(lire('public/style.css'), /font-family: Bricolage;[^}]*font-weight: 200 800; font-stretch: 75% 100%/, 'mêmes réglages, sinon le navigateur ne mélange pas les deux'); assert.deepEqual([l[0].o.weight, l[0].o.stretch], ['200 800', '75% 100%']);
  const police = readFileSync(new URL('../public/polices/emojis.woff2', import.meta.url)); assert.equal(police.toString('latin1', 0, 4), 'wOF2'); assert.ok(police.length < 200e3);
});
test('un dessin nomme toujours une police après system-ui, sinon ses emojis récents restent des carrés', () => {
  for (const f of ['baston', 'bebe', 'carnaval', 'colosse', 'coquille', 'criaturas', 'dinos', 'flemme', 'geant', 'noel', 'porcelaine', 'vivante', 'volcan', 'wagon']) assert.ok(!/px system-ui'/.test(lire(`public/${f}-dessin.js`)), f);
});
