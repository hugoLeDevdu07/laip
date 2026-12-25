// Un doigt dont le départ n'est jamais annoncé ne doit bloquer aucune commande (public/outils.js, Doigt).
import { test } from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';

const code = readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), source = code.slice(code.indexOf('var Doigt ='));
function banc(o = {}) {
  const window = new EventTarget(), document = new EventTarget(); window.PointerEvent = class {}; vm.runInNewContext(source + ';window.Doigt = Doigt;', { window, document, setTimeout, Date });
  const e = new EventTarget(), v = { doigt: null, x: 0, perdus: 0, window, document }; let captures = true; e.isConnected = true; e.contains = () => true; e.closest = () => null; e.setPointerCapture = () => { if (!captures) throw new Error('doigt inconnu'); };
  window.Doigt.suivre(e, { tenu: () => v.doigt, pose: (x) => { if (o.ferme && o.ferme()) return; v.doigt = x.pointerId; v.x = x.clientX; }, bouge: (x) => { v.x = x.clientX; }, leve: (x) => { v.doigt = null; v.x = 0; if (!x) v.perdus++; } });
  const faire = (type, id, x = 0) => { const ev = () => Object.assign(new Event(type, { cancelable: true }), { pointerId: id, clientX: x, buttons: type === 'pointerup' ? 0 : 1 }); window.dispatchEvent(ev()); e.dispatchEvent(ev()); };
  const touches = (type, n) => window.dispatchEvent(Object.assign(new Event(type), { touches: { length: n } })); return Object.assign(v, { faire, touches, e, sansCapture: () => { captures = false; } });
}
const dors = (ms) => new Promise((f) => setTimeout(f, ms));

test('un geste normal : poser, glisser, lever', () => { const b = banc(); b.faire('pointerdown', 1, 5); b.faire('pointermove', 1, 40); assert.equal(b.x, 40); b.faire('pointerup', 1); assert.equal(b.doigt, null); assert.equal(b.perdus, 0); });
test('un doigt fantôme : le suivant prend la main', () => { const b = banc(); b.faire('pointerdown', 1, 5); b.faire('pointerdown', 2, 7); assert.equal(b.doigt, 2); b.faire('pointermove', 2, 30); assert.equal(b.x, 30); b.faire('pointermove', 1, 99); assert.equal(b.x, 30); });
test('plus aucun doigt sur l’écran : la commande se relâche', async () => { const b = banc(); b.faire('pointerdown', 1, 5); b.touches('touchend', 0); await dors(80); assert.equal(b.doigt, null); assert.equal(b.perdus, 1); });
test('un autre doigt reste posé : la commande tient', async () => { const b = banc(); b.faire('pointerdown', 1, 5); b.touches('touchend', 1); await dors(80); assert.equal(b.doigt, 1); });
test('un appui ailleurs, seul doigt de l’écran : le fantôme est relâché', () => { const b = banc(); b.faire('pointerdown', 1, 5); b.window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 2 })); b.touches('touchstart', 2); assert.equal(b.doigt, 1); b.touches('touchstart', 1); assert.equal(b.doigt, null); });
test('une paume passe : le pouce resté posé reprend la main', () => { const b = banc(); b.faire('pointerdown', 1, 5); b.faire('pointerdown', 2, 7); b.faire('pointerup', 2); assert.equal(b.doigt, null); b.faire('pointermove', 1, 20); assert.equal(b.doigt, 1); });
test('un pouce gardé posé pendant la pause repart avec le jeu', () => { let ferme = true; const b = banc({ ferme: () => ferme }); b.faire('pointerdown', 1, 5); assert.equal(b.doigt, null); ferme = false; b.faire('pointermove', 1, 20); assert.equal(b.doigt, 1); });
test('capture perdue, notification, écran quitté', () => {
  const b = banc(); b.faire('pointerdown', 1, 5); b.faire('lostpointercapture', 1); assert.equal(b.doigt, 1, 'le doigt est toujours là'); b.sansCapture(); b.faire('lostpointercapture', 1); assert.equal(b.doigt, null);
  b.faire('pointerdown', 3, 5); b.window.dispatchEvent(new Event('blur')); assert.equal(b.doigt, null); b.faire('pointerdown', 4, 5); b.document.hidden = true; b.document.dispatchEvent(new Event('visibilitychange')); assert.equal(b.doigt, null);
});
