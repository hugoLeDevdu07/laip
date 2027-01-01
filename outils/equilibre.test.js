// Vérifie que le hasard du plateau est équilibré : espérances, et courses simulées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTAQUE, cases, DES, ecart, GAINS, MALUS, moyenne, PIPE } from '../lib/equilibre.js';

const hasard = (t) => t[Math.floor(Math.random() * t.length)], melanger = (t) => t.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
test('le risque ne rapporte pas plus en moyenne', () => {
  assert.ok(moyenne(DES.fou) <= moyenne(DES.sage) && moyenne(DES.sage) <= moyenne(DES.normal));
  assert.ok(ecart(DES.sage) < 1 && ecart(DES.fou) > 3 * ecart(DES.normal));
  assert.equal(DES.fou.filter((x) => x <= 0).length * 2, DES.fou.length, 'le dé fou échoue une fois sur deux');
  assert.equal(PIPE - moyenne(DES.normal), 2.5);
});
test('un mini-jeu donne 2 cases par joueur, 0 au dernier, et toujours plus au premier', () => {
  for (let n = 2; n <= 12; n++) {
    const t = Array.from({ length: n }, (_, i) => cases(i + 1, n));
    assert.ok(Math.abs(moyenne(t) - 2) <= 0.2, `${n} joueurs : ${t}`);
    assert.ok(t[0] > t[1] && t[n - 1] === 0 && t.every((x, i) => !i || x <= t[i - 1]));
  }
});
test('aucun dé joué tout le temps ne domine, mais bien choisir aide', () => {
  for (const but of [24, 40, 60]) {
    const S = ['sage', 'normal', 'fou', 'malin'], w = Object.fromEntries(S.map((s) => [s, 0])), N = 20000;
    for (let k = 0; k < N; k++) {
      const o = melanger(S), p = [0, 0, 0, 0];
      for (let t = 0; ; t++) {
        const i = t % 4, autres = Math.max(...p.filter((_, x) => x !== i)), d = o[i] === 'malin' ? (p[i] <= autres - 6 ? 'fou' : p[i] >= autres + 3 ? 'sage' : 'normal') : o[i];
        p[i] = Math.max(0, p[i] + hasard(DES[d])); melanger([0, 1, 2, 3]).forEach((x, r) => { p[x] += cases(r + 1, 4); });
        const m = Math.max(...p); if (m >= but) { w[o[hasard([0, 1, 2, 3].filter((x) => p[x] === m))]]++; break; }
      }
    }
    const pc = S.map((s) => w[s] / N); console.log(`${but} cases : ` + S.map((s, i) => `${s} ${(pc[i] * 100).toFixed(1)} %`).join(', '));
    for (const x of pc.slice(0, 3)) assert.ok(x > 0.19 && x < 0.28); assert.ok(pc[3] >= Math.max(...pc.slice(0, 3)) - 0.005);
  }
});
test('les griffes de la Bête : même moyenne qu’un mini-jeu, deux fois plus de risque, une fois sur vingt', () => {
  // Chances de réussite selon la cote, calées sur les joueurs simulés (0,54 au total) : favori, à suivre, outsider.
  const p = { 1: 0.8, 2: 0.5, 3: 0.3 }, e = (g, c) => p[c] * g[c][0] + (1 - p[c]) * g[c][1];
  for (const c of [1, 2, 3]) { assert.ok(e(GAINS.piege, c) >= 1.4 && e(GAINS.piege, c) <= 2.5, `cote ${c} : ${e(GAINS.piege, c)}`); assert.ok(GAINS.piege[c][0] - GAINS.piege[c][1] > GAINS.solo[c][0] - GAINS.solo[c][1]); }
  const but = 40, N = 20000; let tours = 0, prises = 0;
  for (let k = 0; k < N; k++) {
    const p = [0, 0, 0, 0]; let a = [];
    for (let t = 1; Math.max(...p) < but; t++) {
      a = a.filter((x) => t - x.t < 4); const de = Math.min(...p) + 1, fin = Math.min(but - 1, Math.max(...p) + ATTAQUE.portee), libres = [];
      for (let c = de; c <= fin; c++) if (!p.includes(c) && !a.some((x) => x.c === c)) libres.push(c); if (!a.length && libres.length) a.push({ c: hasard(libres), t });
      const i = t % 4, avant = p[i]; p[i] = Math.max(0, p[i] + hasard(DES[hasard(['sage', 'normal', 'fou'])])); tours++;
      if (p[i] !== avant && a.some((x) => x.c === p[i])) { prises++; a = a.filter((x) => x.c !== p[i]); }
      melanger([0, 1, 2, 3]).forEach((x, r) => { p[x] += cases(r + 1, 4); });
    }
  }
  console.log(`griffes : ${(prises / tours * 100).toFixed(1)} % des tours`); assert.ok(prises / tours > 0.025 && prises / tours < 0.08);
});
test('les pénalités corsées sont bornées', () => { assert.ok(MALUS.corse.serie === 3 && MALUS.corse.max === 4 && MALUS.corse.plafond === 20 && MALUS.normal.serie === 1 && MALUS.normal.plafond === 10); });
