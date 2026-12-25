// Plume contre Gomme : la banque de questions, les choix d'avant-partie et les réponses que l'on peut reprendre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const code = readFileSync(new URL('../lib/atelier/offerts/e5843dd6c6/logique.js', import.meta.url), 'utf8');
const J = new Function(`${code};return { jeu, QCM, THEMES, RAFALE, ANNEES, MONDE, LIEUX, DRAPEAUX, MYSTERES, ORIGINES, CONSEIL, FRISES, regleAn, proj, projM, HAUT, HMONDE };`)();
const hasard = (n) => { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function table(n, graine = 1, robots = false) {
  const alea = hasard(graine), joueurs = Array.from({ length: n }, (_, i) => ({ id: String(i + 1), nom: `J${i + 1}`, robot: robots })), p = { t: 0 };
  const ctx = { joueurs, alea, niveau: 0.6, entier: (a, b) => a + Math.floor(alea() * (b - a + 1)), choisir: (l) => l[Math.floor(alea() * l.length)], nom: (id) => `J${id}`, penaliser() {}, get maintenant() { return p.t; },
    melanger: (l) => { const r = l.slice(); for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; } };
  p.e = J.jeu.creer(ctx); p.vue = (id) => JSON.parse(JSON.stringify(J.jeu.vue(p.e, id, ctx))); p.agir = (id, a) => J.jeu.action(p.e, id, a, ctx);
  p.passer = (ms) => { for (let k = 0; k < ms; k += 250) { p.t += 250; J.jeu.tic(p.e, 250, ctx); } };
  p.jusqua = (f, robot) => { for (let k = 0; k < 20000 && !f(p.vue('1')); k++) { p.passer(250); if (robot) for (const j of joueurs) { const a = J.jeu.robot(p.vue(j.id), j.id, ctx); if (a) p.agir(j.id, a); } } assert.ok(f(p.vue('1')), 'phase jamais atteinte'); };
  return p;
}

test('Plume contre Gomme : chaque question a une bonne réponse et des pièges différents', () => {
  const uniques = (l) => new Set(l).size === l.length;
  for (const q of J.QCM) assert.ok(J.THEMES[q[0]] && q[2].length === 4 && uniques(q[2]), q[1]);
  for (const q of J.CONSEIL) assert.ok(q[1].length === 4 && uniques(q[1]), q[0]);
  for (const l of [J.DRAPEAUX.map((d) => [d[0], ...d[2]]), J.MYSTERES.map((m) => [m[0], ...m[1]]), J.ORIGINES.map((o) => [o[1], ...o[2]])]) for (const c of l) assert.ok(c.length === 4 && uniques(c), c[0]);
  for (const a of J.ANNEES) { const [min, max] = J.regleAn(a[1]); assert.ok(a[1] >= min && a[1] <= max, a[0]); }
  for (const [lieux, proj, haut] of [[J.LIEUX, J.proj, J.HAUT], [J.MONDE, J.projM, J.HMONDE]]) for (const l of lieux) { const [x, y] = proj(l[2], l[3]); assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= haut, l[0]); }
  assert.ok(uniques(J.QCM.map((q) => q[1] + q[2][0])) && uniques(J.ORIGINES.map((o) => o[0])));
  J.THEMES.forEach((t, i) => assert.ok(J.QCM.filter((q) => q[0] === i).length >= 10, t));
});

test('Plume contre Gomme : les votes, le nom et l’équipe choisis avant la partie comptent', () => {
  const p = table(2), avant = p.vue('1').monEquipe;
  p.agir('1', { type: 'equipe', t: avant === 'plume' ? 'gomme' : 'plume' });
  assert.notEqual(p.vue('1').monEquipe, avant); assert.equal(p.vue('2').monEquipe, avant); // à deux, on échange
  p.agir('1', { type: 'duree', d: 'eclair' }); p.agir('2', { type: 'duree', d: 'longue' }); p.agir('1', { type: 'rythme', r: 'calme' }); p.agir('1', { type: 'nomEquipe', txt: 'Les Aigles' });
  assert.equal(p.vue('1').lobby.choix, 'longue'); // à égalité, la plus longue
  for (const id of ['1', '2']) p.agir(id, { type: 'pret', v: true });
  p.jusqua((v) => v.phase === 'intro'); const v = p.vue('1');
  assert.match(v.reglages, /longue · 11 épreuves .* tranquille/); assert.equal(v.manches, 11); assert.ok(Object.values(v.nomsEq).includes('Les Aigles'));
});

test('Plume contre Gomme : le Pari attend la mise, et la punaise se déplace jusqu’à « Valider »', () => {
  const p = table(2, 3); for (const id of ['1', '2']) { p.agir(id, { type: 'duree', d: 'marathon' }); p.agir(id, { type: 'pret', v: true }); }
  const fait = {};
  for (let k = 0; k < 400 && !(fait[1] && fait[9]); k++) {
    p.jusqua((v) => (v.ep === 1 && v.phase === 'question') || (v.ep === 9 && v.phase === 'carte')); const ep = p.vue('1').ep;
    if (!fait[ep] && ep === 1) {
      for (const id of ['1', '2']) p.agir(id, { type: 'reponse', c: 0 }); p.passer(4000); assert.equal(p.vue('1').phase, 'question');
      for (const id of ['1', '2']) p.agir(id, { type: 'reponse', m: 'sur' }); p.passer(2000); assert.equal(p.vue('1').phase, 'revele');
    } else if (!fait[ep]) {
      for (const id of ['1', '2']) p.agir(id, { type: 'punaise', x: 100, y: 100 }); p.passer(4000); assert.equal(p.vue('1').phase, 'carte');
      p.agir('1', { type: 'valide', v: true }); p.agir('1', { type: 'punaise', x: 700, y: 200 }); assert.equal(p.vue('1').monOk, false); assert.equal(p.vue('1').maPunaise.x, 700);
      for (const id of ['1', '2']) p.agir(id, { type: 'valide', v: true }); p.passer(2000); assert.equal(p.vue('1').phase, 'revele');
    }
    fait[ep] = true; p.jusqua((v) => v.phase !== 'question' && v.phase !== 'carte');
  }
  assert.ok(fait[1] && fait[9]);
});

test('Plume contre Gomme : cinq durées franchement différentes, et chaque partie va au bout', () => {
  const minutes = ['eclair', 'courte', 'moyenne', 'longue', 'marathon'].map((d) => { const p = table(4, 7, true); p.agir('1', { type: 'duree', d }); p.jusqua((v) => v.phase === 'fin', true); return p.t / 60000; });
  for (let i = 1; i < minutes.length; i++) assert.ok(minutes[i] > minutes[i - 1] * 1.25, minutes.map((x) => x.toFixed(1)).join(' / '));
});
