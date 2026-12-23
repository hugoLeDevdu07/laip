// Le volant du coffre-fort : de faux téléphones (iPhone et Android) que l'on penche, avec le bruit d'une vraie main.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { combinaison } from '../lib/defis.js';

const source = readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), rad = Math.PI / 180;
async function telephone() {
  const e = {}, w = { isSecureContext: true, DeviceMotionEvent: function () {}, addEventListener: (n, f) => (e[n] = f) };
  const c = vm.createContext({ window: w, location: { search: '', pathname: '/', hash: '' }, navigator: {}, document: { querySelectorAll: () => [] }, setInterval() {}, setTimeout() {}, console, Math, Date, Promise, performance, Pause: { actif: () => false }, Effets: { vibrer() {}, cri() {} } });
  vm.runInContext(source, c); await vm.runInContext('Capteurs.demander()', c); return { C: vm.runInContext('Capteurs', c), bouger: e.devicemotion };
}
const cloche = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
// roulis(t) : angle voulu, positif à droite. `pente` : 90 = téléphone vertical, 0 = à plat.
function jouer({ C, bouger }, roulis, pente, { ios, gyro = true, bruit = 1, duree = 3 }) {
  let t = 0, a0 = roulis(0); for (; t <= duree; t += 1 / 60) {
    const r = roulis(t), G = 9.81, p = G * Math.sin(pente * rad), s = ios ? -1 : 1;
    const a = { x: s * -p * Math.sin(r * rad) + cloche() * bruit, y: s * p * Math.cos(r * rad) + cloche() * bruit, z: s * G * Math.cos(pente * rad) + cloche() * bruit };
    bouger({ accelerationIncludingGravity: a, rotationRate: gyro ? { alpha: 0, beta: 0, gamma: -(r - a0) * 60 + cloche() * 4 } : null, timeStamp: 1000 + t * 1000 }); a0 = r;
  } return C.roulis;
}
test('le volant suit la main, à droite comme à gauche, sur iPhone et Android', async () => {
  for (const ios of [true, false]) for (const gyro of [true, false]) for (const pente of [30, 50, 85]) for (const vise of [-45, -20, 20, 45]) {
    const T = await telephone(); jouer(T, () => 0, pente, { ios, gyro, duree: 1 }); const zero = T.C.roulis;
    const fin = jouer(T, (t) => vise * Math.min(1, t / 1.2), pente, { ios, gyro }), e = Math.abs(fin - zero - vise);
    assert.ok(e < (!gyro ? 7 : pente < 45 ? 5 : 3), `${ios ? 'iPhone' : 'Android'} ${gyro ? 'gyroscope' : 'sans gyroscope'} pente ${pente} : ${(fin - zero).toFixed(1)}° pour ${vise}°`);
  }
});
test('tenu immobile, le volant tremble moins que la tolérance du coffre', async () => {
  for (const pente of [30, 60]) {
    const T = await telephone(), brut = [], net = []; jouer(T, () => 10, pente, { ios: false, duree: 1 });
    for (let i = 0; i < 120; i++) { jouer(T, () => 10, pente, { ios: false, duree: 0 }); net.push(T.C.roulis); brut.push((T.C.volant + 180) % 360 - 180); }
    const e = (t) => Math.max(...t) - Math.min(...t); console.log(`pente ${pente} : ancien volant ${e(brut).toFixed(1)}° de tremblement, nouveau ${e(net).toFixed(1)}°`);
    assert.ok(e(net) * 3.3 / 2 < 14, `${e(net)}`);
  }
});
test('les crans du coffre restent à portée de poignet et bien séparés', () => {
  for (let i = 0; i < 2000; i++) { const t = combinaison(); assert.equal(t.length, 3); assert.ok(t.every((a, k) => Math.abs(a) <= 140 && Math.abs(a - (k ? t[k - 1] : 0)) >= 45)); }
});
// La boussole humaine : un joueur qui pivote sur ses pieds, téléphone plus ou moins penché, jusqu'à plus d'un tour.
test('un tour complet est mesuré jusqu’au bout, à gauche comme à droite', async () => {
  for (const ios of [true, false]) for (const pente of [0, 35, 60, 90]) for (const vise of [90, 270, 360, 540, -225, -360]) {
    const { C, bouger } = await telephone(), s = ios ? -1 : 1, duree = 6, depart = C.tourne;
    for (let t = 0; t <= duree; t += 1 / 60) {
      const y = s * Math.sin(pente * rad), z = s * Math.cos(pente * rad), v = vise / duree; // rotation autour de la verticale, vue par le téléphone
      bouger({ accelerationIncludingGravity: { x: cloche(), y: y * 9.81 + cloche(), z: z * 9.81 + cloche() }, rotationRate: { alpha: cloche() * 2, beta: v * Math.sin(pente * rad) + cloche() * 2, gamma: v * Math.cos(pente * rad) + cloche() * 2 }, timeStamp: 1000 + t * 1000 });
    }
    const e = Math.abs(Math.abs(C.tourne - depart) - Math.abs(vise)); assert.ok(e < 8, `${ios ? 'iPhone' : 'Android'} pente ${pente}, ${vise}° : ${(C.tourne - depart).toFixed(1)}°`);
  }
});
