// Les photos de vidéosurveillance de Rayon Baston : trouver une tête, la noter, et choisir quand la photographier (public/visage.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.window ||= {}; await import('../public/visage.js'); const V = globalThis.Visage, N = V.N, b = readFileSync(new URL('../public/visage.bin', import.meta.url)), foret = V.lire(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

// Une tête dessinée avec quelques taches floues : personne en particulier. cx, cy : son milieu ; s : sa taille ; flou : 1 nette, 2 floue.
function dessin(cx, cy, s, { flou = 1, grain = 3, tete = true } = {}) {
  const g = new Uint8Array(N * N), t = (x, y, a, c, d, e) => Math.exp(-(((x - a) / d) ** 2 + ((y - c) / e) ** 2)), bord = (v, k) => 1 / (1 + Math.exp(-v * k / flou));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i - cx) / s, y = (j - cy) / s, X = Math.abs(x), peau = bord(1 - Math.hypot(x / 0.46, (y - 0.02) / 0.62), 14), cheveux = bord(1.12 - Math.hypot(x / 0.5, (y + 0.1) / 0.66), 14) * bord(-0.34 - y, 30); let v = 95 + 20 * Math.sin(i / 17) * Math.cos(j / 23);
    if (tete) { v += (185 - v) * peau; v += (45 - v) * cheveux; v -= peau * ((95 * t(X, y, 0.19, -0.115, 0.075 * flou, 0.035 * flou) + 60 * t(X, y, 0.2, -0.2, 0.11 * flou, 0.028 * flou) + 80 * t(x, y, 0, 0.27, 0.13 * flou, 0.028 * flou) + 45 * t(X, y, 0.05, 0.115, 0.035 * flou, 0.025 * flou)) / flou + 38 * t(X, y, 0.17, -0.12, 0.13, 0.09) + 24 * t(x, y, 0, 0.14, 0.12, 0.05) + 34 * t(X, y, 0.42, 0.1, 0.09, 0.4)); }
    g[j * N + i] = Math.max(0, Math.min(255, v + (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1) * grain));
  } return g;
}
const voir = (g) => V.chercher(foret, g, N, N, 24, 152)[0] || [0, 0, 0, 0];

test('visage : une tête dessinée se trouve partout dans l’image, petite ou grande, nette, floue ou pleine de grain', () => {
  for (const [cx, cy, s, o] of [[80, 80, 60], [60, 90, 45], [80, 80, 110], [100, 60, 32], [45, 50, 70], [80, 80, 60, { flou: 2.2 }], [80, 80, 60, { grain: 22 }]]) { const t = voir(dessin(cx, cy, s, o)); assert.ok(t[3] > 12, `tête de ${s} px : confiance ${t[3]}`); assert.ok(Math.hypot(t[1] - cx, t[0] - cy) < s * 0.16, 'au bon endroit'); assert.ok(t[2] > s * 0.75 && t[2] < s * 1.45, `taille ${t[2]} pour ${s}`); }
});
test('visage : ni un mur, ni un store, ni des étagères, ni du grain ne passent pour une tête', () => {
  const fonds = [(x, y) => 95 + 20 * Math.sin(x / 17) * Math.cos(y / 23), (x) => (x % 16 < 8 ? 40 : 210), (x, y) => (y % 22 < 5 ? 30 : 60 + (Math.floor(x / 9) * 71 + Math.floor(y / 22) * 37) % 150), (x, y) => Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1) * 255, (x, y) => (Math.hypot(x - 80, y - 80) < 40 ? 230 : 50), (x, y) => (x + y) * 0.8, () => 128];
  for (const [i, f] of fonds.entries()) { const g = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y * N + x] = f(x, y); assert.ok(voir(g)[3] < 5, `fond ${i}`); }
});
test('visage : à taille égale, la tête nette est mieux notée que la floue', () => { for (const s of [30, 36, 42]) { const n = [1, 1.6, 2.4].map((flou) => { const g = dessin(80, 80, s, { flou }); return V.noter(g, N, N, voir(g)); }); assert.ok(n[0] > n[2] + 5 && n[1] >= n[2], `${s} px : ${n}`); } });

// Une course devant une caméra imaginaire. scene(t) rend la note de la tête à cet instant, 0 si l'on ne voit personne, et parfois { note, sur }.
function course(scene, { ms = 75000, ecart = 6000, moments = [], prete = true, cout = 0 } = {}) {
  let t = 0, dehors = 0; const parties = [], P = V.Photographe({ heure: () => t, angle: () => 0, ecart: () => ecart, aveugle: () => !prete, regarder: () => { t += cout; const n = scene(t), x = typeof n === 'object' ? n : { note: n, sur: 40 }; return x.note > 0 && prete ? { tete: true, note: x.note, sur: x.sur, x: x.x || 240, y: 300, s: 170, a: t } : { tete: false, note: 15, a: t }; }, garder: (v) => { v.toile = 1; dehors++; return v; }, rendre: (v) => { if (v && v.toile) { v.toile = null; dehors--; } }, envoyer: (v, q) => { assert.ok(v.toile, 'l’image est encore à l’abri'); parties.push({ t, q, note: v.note, tete: v.tete, a: v.a }); return true; } });
  P.raz(0); let m = 0, pire = 0; for (let k = 0; k < ms; k += 60) { t = Math.max(t, k); while (m < moments.length && moments[m][0] <= t) P.moment(moments[m][1], t, moments[m++][2] || 1000); P.tic(t, true); pire = Math.max(pire, dehors); } P.finir(t); assert.ok(pire <= 5, `${pire} images gardées à la fois`); P.raz(t); assert.equal(dehors, 0, 'toutes les images sont rendues'); return parties;
}
test('photographe : beaucoup de photos, une tête sur chacune, espacées, seize au plus', () => {
  const l = course((t) => (t % 9000 < 4000 ? 40 + (t % 700) / 14 : 0), { moments: Array.from({ length: 30 }, (_, i) => [1500 + i * 2400, 'cri']) }); assert.ok(l.length >= 10 && l.length <= 16, `${l.length} photos`); assert.ok(l.every((x) => x.tete)); for (let i = 1; i < l.length; i++) assert.ok(l[i].t - l[i - 1].t >= 900, 'le PC en refuse deux dans la même seconde');
  const dix = course(() => 70, { ecart: 20000 }); assert.ok(dix.length >= 3 && dix.length <= 5, `à dix joueurs, ${dix.length} chacun`);
});
test('photographe : au moment drôle, la meilleure image juste avant ou juste après', () => {
  const l = course((t) => (t > 29700 && t < 29900 ? 95 : t > 30300 && t < 30600 ? 80 : 30), { ms: 34000, ecart: 2e5, moments: [[30100, 'cri', 900]] }), x = l.find((y) => y.q === 'cri'); assert.ok(x, 'une photo du cri'); assert.equal(x.note, 95); assert.ok(x.a > 29400 && x.a < 31100);
  const y = course(() => 60, { ms: 34000, ecart: 2e5, moments: [[30100, 'choc', 900], [30400, 'cri', 900], [30700, 'arrive', 2000]] }).filter((z) => z.q !== 'ronde'); assert.deepEqual(y.map((z) => z.q), ['arrive'], 'le plus important l’emporte');
});
test('photographe : personne ne reste sans photo, et une ombre ne passe pas pour une tête', () => {
  const l = course(() => 0); assert.deepEqual(l.map((x) => [x.q, x.tete]), [['mystere', false]], 'jamais de tête : une seule photo, à la fin'); const m = course((t) => (t > 40000 && t < 40400 ? { note: 50, sur: 60 } : 0)); assert.deepEqual(m.map((x) => x.tete), [true], 'une seule tête en une minute : c’est elle, et elle seule');
  assert.deepEqual(course((t) => (t % 7000 < 100 ? { note: 40, sur: 6 } : 0)).map((x) => x.q), ['mystere'], 'une tête douteuse, vue une fois en passant, ne compte pas'); assert.ok(course(() => ({ note: 40, sur: 6 })).length > 3, 'douteuse mais toujours là : une pièce sombre'); let k = 0; assert.deepEqual(course(() => ({ note: 40, sur: 6, x: 100 + (++k % 2) * 280 })).map((x) => x.q), ['mystere'], 'douteuse et jamais au même endroit : pas une tête');
  const s = course(() => 60, { prete: false }); assert.ok(s.length >= 2 && s.length <= 9 && s.every((x) => !x.tete), `sans la cascade, quelques photos quand même : ${s.length}`);
});
test('photographe : un téléphone qui se trompe sur sa position trouve quand même les têtes', () => {
  for (const faux of [0, Math.PI, Math.PI / 2, -0.3]) { let t = 0; const l = [], P = V.Photographe({ heure: () => t, angle: () => faux, ecart: () => 6000, regarder: (a) => ({ tete: Math.abs(a) < 0.3, note: 60, sur: 40, x: 200, y: 200, s: 150 }), garder: (v) => v, rendre: () => {}, envoyer: (v) => { l.push(v.tete); return true; } }); for (; t < 40000; t += 60) P.tic(t, true); assert.ok(l.length >= 5 && l.every(Boolean), `${faux} : ${l.length} photos`); }
});
test('photographe : un téléphone lent n’y passe pas plus d’un huitième de son temps', () => { let n = 0; course(() => { n++; return 60; }, { cout: 60 }); assert.ok(n * 60 < 75000 / 7, `${n} regards de 60 ms`); });
