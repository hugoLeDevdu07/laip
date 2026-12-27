// À bas la Flemme ! : les gestes du corps, le tempo et son calage, chaque épreuve, l'équilibre, puis des combats entiers par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CALAGE, CORDE, CRI, FORCES, GANT, HOU, JUGE, Monde, OREILLERS, PILE, RIDEAU, SOMMEIL, forceDe } from '../lib/flemme-monde.js';
import { CAFES } from '../lib/flemme.js';
import { JEUX } from '../lib/salon.js';
import { auDoigt, combat, epreuve, table as mains } from './flemme-mesures.js';

const R = globalThis.FlemmeRegles, C = globalThis.FlemmeCorps, E = R.EPREUVES, LES = Object.keys(E), suite = R.suite, dors = (ms) => new Promise((o) => setTimeout(o, ms)), moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const vu = (l, q) => l.filter((e) => e[0] === q).length;
// Une épreuve où personne ne joue tout seul : c'est l'essai qui fait les gestes.
function calme(e, n = 4, o = {}) { return new Monde({ epreuve: e, hasard: suite(o.graine || 11), joueurs: Array.from({ length: n }, (_, i) => ({ id: i + 1, ia: () => false })), ...o }); }
// Fait avancer m pendant s secondes. geste(m) passe avant chaque pas. Rend tout ce qui est arrivé.
function tourner(m, s, geste) { const ev = []; for (let i = 0; i < Math.round(s / 0.05) && !m.fini; i++) { if (geste) geste(m); m.pas(0.05); ev.push(...m.ev); m.ev = []; } return ev; }
// Des joueurs réglés comme des horloges : chacun fait son geste sur chaque temps, avec son écart à lui, en secondes. null : il ne bouge pas.
function auTempo(ecarts, envoyer = (m, g, t, b) => m.geste(g, m.epreuve === 'corde' ? { j: t * 1000 } : { t: t * 1000, c: b.c || undefined })) {
  const faits = new Set(); return (m) => { for (const b of m.temps) m.g.forEach((g, i) => { const k = b.i + ' ' + i, t = b.t + (m.J.ideal || 0) + (ecarts[i] ?? 0); if (ecarts[i] === null || faits.has(k) || m.t < t) return; faits.add(k); envoyer(m, g, t, b); }); };
}
const gagnees = (e, n, N, o = {}) => { let g = 0; for (let i = 0; i < N; i++) { const h = suite(i * 97 + n * 13 + e.length); g += epreuve(e, mains(n, h, e), { hasard: h, ...o }).fini === 'gagne'; } return g / N; };

// ---------- le corps ----------
let grain = suite(5); const entre = (a, b) => a + (b - a) * grain(), gauss = () => (grain() + grain() + grain() + grain() + grain() + grain() - 3) * 1.414, bosse = (x, l) => (x <= 0 || x >= l ? 0 : Math.sin((x / l) * Math.PI)), G = 9.81;
// La pesanteur ressentie pendant un saut, u = 0 quand les pieds quittent le sol : on se baisse, on pousse, on vole, on se reçoit.
function sauter({ haut, creux, baisse, pousse, choc }) {
  const v = Math.sqrt(2 * G * haut), vol = (2 * v) / G, A = (((2 * creux * baisse) / Math.PI + v) * Math.PI) / (2 * pousse), B = (v * Math.PI) / (2 * choc);
  return (u) => (u < -pousse ? G - creux * bosse(u + pousse + baisse, baisse) : u < 0 ? G + A * bosse(u + pousse, pousse) : u < vol ? 0 : G + B * bosse(u - vol, choc));
}
// Ce que mesure un téléphone tenu contre soi : le corps, au bout d'un bras qui fait ressort, soixante fois par seconde, avec du bruit.
function telephoneTenu(corps, fin, { hz = 60, ressort, amorti, cote }) {
  const l = [], w = 2 * Math.PI * ressort; let y = G, vy = 0, suivant = 0;
  for (let t = 0; t < fin; t += 0.002) { vy += (w * w * (corps(t) - y) - 2 * amorti * w * vy) * 0.002; y += vy * 0.002; if (t >= suivant) { suivant += 1 / hz + (grain() - 0.5) * 0.004; const x = gauss() * cote; l.push([t * 1000, Math.hypot(y + (amorti / w) * vy + gauss() * 0.3, x)]); } }
  return l;
}
// Compte les gestes vus à 0,17 s près, ceux qui n'ont jamais eu lieu, et l'écart moyen.
function comparer(vrais, dits) { const pris = new Set(), e = []; for (const t of vrais) { let k = -1; dits.forEach((x, i) => { if (!pris.has(i) && Math.abs(x - t) < 0.17 && (k < 0 || Math.abs(x - t) < Math.abs(dits[k] - t))) k = i; }); if (k >= 0) { pris.add(k); e.push(dits[k] - t); } } return [e.length, dits.length - pris.size, e]; }

test('corps : de vrais petits sauts sont vus à l’heure de l’envol, et se baisser, marcher ou rire n’en est pas un', () => {
  for (const [nom, haut, hz] of [['3 à 8 cm', [0.03, 0.08], 60], ['8 à 30 cm', [0.08, 0.3], 60], ['un téléphone lent', [0.06, 0.2], 30]]) {
    let vus = 0, faux = 0, n = 0; const e = [];
    for (let i = 0; i < 60; i++) {
      const T = entre(0.95, 1.6), f = sauter({ haut: entre(...haut), creux: entre(0, 6.5), baisse: 0.16, pousse: entre(0.13, 0.24), choc: entre(0.09, 0.2) }), sauts = Array.from({ length: 6 }, (_, k) => 1 + k * T), dits = [], d = C.Saut((t) => dits.push(t / 1000));
      for (const [t, g] of telephoneTenu((t) => { for (const s of sauts) if (t > s - 0.45 && t < s + 0.75) return f(t - s); return G; }, 1.6 + 6 * T, { hz, ressort: entre(6, 16), amorti: entre(0.35, 0.9), cote: entre(0, 1.5) })) d(t, g);
      const [v, x, l] = comparer(sauts, dits); vus += v; faux += x; n += 6; e.push(...l);
    }
    assert.ok(vus / n > 0.95, `${nom} : ${Math.round((vus / n) * 100)} % vus`); assert.ok(faux / n < 0.04, `${nom} : ${Math.round((faux / n) * 100)} % de faux`); assert.ok(Math.abs(moy(e)) < 0.04, `${nom} : ${moy(e)} s d’écart`);
  }
  for (const [nom, f] of [['marcher', (t) => G + 4 * Math.sin(t * 12) + 2 * Math.sin(t * 24)], ['rire', (t) => G + 5 * Math.sin(t * 28)], ['se baisser', (t) => G - 6 * bosse(t % 2.4, 0.5) + 6 * bosse((t % 2.4) - 0.5, 0.5)]]) { let n = 0; const d = C.Saut(() => n++); for (let t = 0; t < 30; t += 1 / 60) d(t * 1000, Math.abs(f(t) + gauss() * 0.3)); assert.equal(n, 0, nom); }
});
test('corps : un coup sec compte une fois, à son départ, et le retour du bras jamais', () => {
  for (const [T, force] of [[2.2, [14, 20]], [1.2, [18, 35]], [0.6, [20, 40]]]) {
    let vus = 0, faux = 0, n = 0;
    for (let i = 0; i < 60; i++) {
      const a = entre(...force), l1 = entre(0.07, 0.13), l2 = l1 * entre(1, 1.7), retour = entre(0.25, 0.7), lr = Math.min(entre(0.16, 0.28), T - l1 - l2 - 0.08), coups = Array.from({ length: 8 }, (_, k) => 1 + k * T), dits = [], d = C.Coup((t) => dits.push(t / 1000));
      const f = (u) => a * bosse(u, l1) - ((a * l1) / l2) * bosse(u - l1, l2) - ((a * retour * l1 * 1.6) / lr) * (bosse(u - l1 - l2 - 0.05, lr / 2) - bosse(u - l1 - l2 - 0.05 - lr / 2, lr / 2));
      for (let t = 0; t < 1.5 + 8 * T; t += 1 / 60) { let x = gauss() * 0.5; for (const c of coups) if (t >= c && t < c + T) x += f(t - c); const y = gauss() * 0.6, z = gauss() * 0.6; d(t * 1000, Math.hypot(x, y, z), [x, y, z], T * 1000); }
      const [v, x] = comparer(coups, dits); vus += v; faux += x; n += 8;
    }
    assert.ok(vus / n > 0.95, `${T} s : ${Math.round((vus / n) * 100)} % vus`); assert.ok(faux / n < 0.06, `${T} s : ${Math.round((faux / n) * 100)} % de faux`);
  }
});
test('trop mou : qui bouge sans que rien ne soit reconnu l’apprend au deuxième temps, qui saute bien ou ne bouge pas n’entend rien', () => {
  const temps = Array.from({ length: 12 }, (_, i) => [i, 2000 + i * 1600]), jouer = (agite, saute) => { let n = 0; const M = C.Mou(() => n++); for (let t = 0; t < 20000; t += 33) { for (const b of temps) if (Math.abs(t - b[1] + 160) < 17 && saute(b[0])) M.geste(t); M.suivre(t, temps.filter((b) => b[1] - t < 3000 && t - b[1] < 400), agite); } return n; };
  assert.equal(jouer(2.5, () => true), 0, 'il saute bien'); assert.equal(jouer(2.5, () => false), 6, 'un mot tous les deux temps'); assert.equal(jouer(0.4, () => false), 0, 'il ne bouge pas : il dort'); assert.equal(jouer(2.5, (i) => i % 2), 0, 'un raté sur deux, on ne dit rien');
  const m = calme('corde', 2), g = m.g[0], ev = tourner(m, 18, (m) => { if (Math.round(m.t * 20) % 40 === 0) m.geste(g, { m: 1 }); }); assert.ok(vu(ev, 'mou') >= 6 && !g.dort && m.g[1].dort, 'on ne dort pas quand on essaie'); assert.equal(m.pris, 0, 'et ça ne fait mal à personne');
  for (const e of ['gant', 'corde', 'rideau', 'hou']) assert.ok(R.EPREUVES[e].mou.length < 14, e);
});
test('corps : l’heure ignore un Wi-Fi lent, la main penche comme dans Porcelaine, la voix oublie le bruit de la pièce, et le doigt doit respirer', () => {
  const H = C.Horloge(); let pire = 0; for (let t = 0; t < 20000; t += 50) { H.vu(t, t + 5000 + 15 + grain() * 280); pire = t > 2000 ? Math.max(pire, Math.abs(H.lire(t + 5000) - t)) : 0; } assert.ok(pire < 60, `${pire} ms`);
  const P = C.Penche(); for (let i = 0; i < 80; i++) assert.equal(P(6, false), 0); assert.equal(P(7, true), 0, 'une main qui tremble ne penche pas'); assert.ok(P(18, true) > 0.3 && P(18, true) < 0.55); assert.equal(P(6 + 24, true), 1); assert.equal(P(6 - 24, true), -1); assert.equal(P(null, true), null);
  const V = C.Voix(); for (let i = 0; i < 600; i++) V(0.35, true); assert.equal(V(0.36, true), 0, 'la musique du salon n’est pas une voix'); let cri = 0; for (let i = 0; i < 150; i++) cri = V(0.95, false); assert.ok(cri > 0.95, 'un long cri ne s’efface pas'); assert.ok(V(0.6, false) < 0.6);
  const S = C.Souffle(); let v = 0; for (let i = 0; i < 130; i++) v = S(true, 0.033); assert.equal(v, 1, 'un bâillement entier, sans faiblir'); for (let i = 0; i < 60; i++) v = S(true, 0.033); assert.ok(v < 0.5, 'puis plus de souffle'); for (let i = 0; i < 50; i++) S(false, 0.033); assert.equal(S(true, 0.033), 1);
});

// ---------- le tempo ----------
test('programme : le gant d’abord, le rideau et le HOU à la fin, jamais deux fois la même partie du corps à la suite', () => {
  const vus = new Set(); for (let k = 1; k < 300; k++) for (const [taille, n] of [['court', 5], ['normal', 7], ['long', 9]]) {
    const P = R.programme(taille, suite(k * 31 + n)), l = P.map((x) => x[0]); assert.equal(P.length, n); assert.equal(l[0], 'gant'); assert.deepEqual(l.slice(-2), ['rideau', 'hou']); assert.notEqual(l[n - 3], 'cri', 'la voix se repose avant le rideau'); if (n === 9) assert.equal(P.filter((x) => x[1]).length, 2); else if (n === 7) assert.equal(new Set(l).size, 7); vus.add(l.join());
    for (let i = 1; i < n; i++) assert.notEqual(E[l[i]].corps, E[l[i - 1]].corps);
  }
  assert.ok(vus.size > 20, 'des combats variés');
});
test('mots : une consigne courte par épreuve et par façon de jouer, et une règle qui se lit d’un coup', () => {
  assert.ok(JEUX.flemme.regle.length <= 500, JEUX.flemme.regle.length + ' caractères'); assert.equal(JEUX.flemme.section, 'ensemble');
  for (const e of LES) { const x = E[e]; assert.ok(x.verbe.length <= 8); assert.ok(x.tele.length <= 160, e + ' ' + x.tele.length); for (const k of ['geste', 'doigt', 'dit', 'gagne', 'suite']) assert.ok(x[k].length <= 90, `${e} ${k} ${x[k].length}`); for (const n of ['doux', 'normal', 'feroce']) assert.equal(FORCES[n][e].length, 7); }
});
test('tempo : c’est l’heure du geste qui compte, pas celle où le Wi-Fi l’apporte, et chaque faute a son nom', () => {
  const essai = (f) => { const m = calme('oreillers', 1, { cales: { retard: 0 } }), b = m.temps.find((x) => !x.chauffe); while (m.t < b.t - 0.01) m.pas(0.05); m.ev = []; f(m, m.g[0], b); const ev = m.ev.filter((e) => e[1] === 1).map((e) => e.slice(2).join(' ')); return [ev, (b.j.get(m.g[0]) || {}).ok]; };
  assert.deepEqual(essai((m, g, b) => { while (m.t < b.t + 0.18) m.pas(0.05); m.ev = []; m.frapper(g, b.t + 0.02, b.c); }), [['1 3'], true], 'arrivé 0,2 s plus tard, parfait quand même');
  assert.deepEqual(essai((m, g, b) => m.frapper(g, b.t - 0.15, b.c)), [['0 3'], true]); assert.deepEqual(essai((m, g, b) => m.frapper(g, b.t - 0.3, b.c)), [['tot'], false]);
  assert.deepEqual(essai((m, g, b) => m.frapper(g, b.t, 3 - b.c)), [['cote'], false]); assert.equal(essai((m, g, b) => { m.frapper(g, b.t - 0.3, b.c); m.frapper(g, b.t, b.c); })[1], true, 'on peut se reprendre une fois');
  assert.equal(essai((m, g, b) => { for (const d of [-0.05, -0.02, 0.01]) m.frapper(g, b.t + d, b.c); })[1], false, 'trois coups pour un oreiller, c’est taper au hasard'); assert.equal(essai((m, g, b) => { m.frapper(g, b.t, 1); m.frapper(g, b.t, 2); })[1], false, 'les deux côtés non plus');
});
test('calage : la télé peut avoir un quart de seconde de retard, la table entière est jugée juste, et un joueur à contretemps ne l’est jamais', () => {
  for (const retard of [0, 0.12, 0.26]) { const m = calme('corde', 4), ev = tourner(m, 20, auTempo([retard, retard + 0.05, retard - 0.05, retard + 0.02])); const J = ev.filter((e) => e[0] === 'juste' && e[3] > 4); assert.ok(Math.abs(m.retard - retard) < 0.05, `appris ${m.retard} pour ${retard}`); assert.ok(J.filter((e) => e[2]).length / J.length > 0.9, 'presque tout est parfait'); assert.ok(ev.filter((e) => e[0] === 'tour' && e[1] === 4).length >= 10); }
  const m = calme('corde', 4), ev = tourner(m, 25, auTempo([0.1, 0.1, 0.1, 0.42])), t = ev.filter((e) => e[0] === 'tour').slice(3); assert.ok(t.every((e) => e[1] === 3 && e[4].join() === '4'), 'on dit qui, et les autres ne paient pas'); assert.ok(m.g.every((g) => Math.abs(g.cale) <= CALAGE.perso)); assert.ok(m.cales.retard === m.retard && 4 in m.cales);
  assert.ok(JUGE.fenetre.doux > JUGE.fenetre.normal && JUGE.fenetre.normal > JUGE.fenetre.feroce);
});

// ---------- les épreuves ----------
test('ensemble : le même geste, au même instant, vaut bien plus que chacun de son côté', () => {
  const jouer = (e, ecarts, s = 22) => { const m = calme(e, ecarts.length, { cales: { retard: 0.1 } }); tourner(m, s, auTempo(ecarts)); return m; };
  const quatre = jouer('corde', [0.1, 0.1, 0.1, 0.1], 12), trois = jouer('corde', [0.1, 0.1, 0.1, null], 12); assert.ok(quatre.pris / trois.pris > 2, `${quatre.pris} contre ${trois.pris}`);
  const uni = jouer('rideau', [0.1, 0.1, 0.1, 0.1]), epars = jouer('rideau', [-0.22, 0, 0.2, 0.42]); assert.ok(uni.pris > 4); assert.ok(epars.pris < uni.pris * 0.1, `en ordre dispersé, le rideau ne bouge pas : ${epars.pris}`);
  assert.ok(CORDE.ensemble === 2 && PILE.tous === 2 && OREILLERS.ensemble > 1.5 && HOU.ensemble > 1.5 && RIDEAU.colle > 0.5);
});
// Un téléphone sur deux n'a pas de micro, ou son joueur n'ose pas crier : la voix aide à tirer et à frapper, elle ne décide pas de l'épreuve.
test('voix : au rideau et au tambour, une table muette garde plus d’une chance sur deux', () => {
  const muette = { avant: (m) => m.g.forEach((g) => Object.defineProperty(g, 'c', { get: () => 0, set() {} })) };
  for (const e of ['rideau', 'hou']) { const T = [2, 4, 8].map((n) => gagnees(e, n, 40, muette)), V = [2, 4, 8].map((n) => gagnees(e, n, 40)); console.log(e.padEnd(10), 'sans voix à 2, 4, 8 :', T.map((x) => Math.round(x * 100)).join(' '), '; avec :', V.map((x) => Math.round(x * 100)).join(' ')); assert.ok(moy(T) > 0.45 && moy(V) > moy(T), e + ' ' + moy(T) + ' ' + moy(V)); }
});
test('gant : il se dégonfle, donc on donne tout à la fin, et se retenir pour battre son record coûte plus qu’il ne rapporte', () => {
  const secoue = (quand) => { const m = calme('gant', 2); tourner(m, GANT.attend + GANT.charge + GANT.vole + 0.2, (m) => { if (m.mode === 'charge' && quand(m.mt)) for (const g of m.g) if (Math.round(m.mt * 20) % 4 === 0) m.geste(g, { s: 1 }); }); return m.pris; };
  const tot = secoue((t) => t < 3.5), tard = secoue((t) => t >= 3.5), tout = secoue(() => true); assert.ok(tard > tot * 3 && tout > tard, `${tot}, ${tard}, ${tout}`);
  const retenue = (m) => { const f = m.J.geste; m.geste = function (g, v) { if (m.coup < 2 && m.h() < 0.45) return; f.call(m.J, m, g, v); }; }; assert.ok(gagnees('gant', 4, 60, { avant: retenue }) < gagnees('gant', 4, 60) - 0.4);
  const m = calme('gant', 1); tourner(m, 3); const avant = m.g[0].gestes; m.geste(m.g[0], { s: 500 }); assert.ok(m.g[0].gestes - avant <= 6, 'dix secousses par seconde, pas plus');
});
test('cri : les voix s’ajoutent, crier trop tôt ne sert à rien, et au doigt on gagne à peu près aussi souvent, à condition de respirer', () => {
  const m = calme('cri', 4), ev = tourner(m, 30, (m) => { for (const g of m.g) m.geste(g, { c: m.mode === 'crie' ? 0.95 : 0 }); }); assert.ok(vu(ev, 'avale') >= 2 && m.fini === 'gagne'); const n = calme('cri', 4), en = tourner(n, 12, (m) => { for (const g of m.g) m.geste(g, { c: m.mode === 'respire' ? 0.95 : 0 }); }); assert.ok(n.pris < 0.5, 'il ne reste qu’un écho'); assert.ok(vu(en, 'endormis') >= 1);
  const voix = gagnees('cri', 4, 60), doigt = gagnees('cri', 4, 60, auDoigt()), toujours = gagnees('cri', 4, 30, auDoigt(true)); console.log('cri, à la voix', voix, 'au doigt', doigt); assert.ok(Math.abs(voix - doigt) < 0.25); assert.equal(toujours, 0); assert.ok(CRI.doigt < 0.7, 'une vraie voix peut faire mieux');
});
test('pile : le vent s’annonce plus d’une seconde avant, se pencher contre lui suffit, et une chute ne coûte que sa part', () => {
  assert.ok(PILE.annonce >= 1); const droit = (m) => { const f = m.J.souffle(m); for (const g of m.g) m.geste(g, { p: R.borne(-(g.a * 1.6 + g.va * 0.2) - f * 0.6, -1, 1) }); }; const m = calme('tour', 4), ev = tourner(m, 42, droit); assert.equal(m.fini, 'gagne'); assert.equal(vu(ev, 'tombe'), 0); assert.deepEqual(ev.filter((e) => e[0] === 'palier').map((e) => e[1]), [1, 2, 3]);
  const n = calme('tour', 2), en = tourner(n, 12, (m) => { droit(m); m.geste(m.g[1], { p: 1 }); }); assert.ok(en.filter((e) => e[0] === 'tombe').every((e) => e[1] === 2) && vu(en, 'tombe') >= 3 && vu(en, 'remonte') >= 2); assert.ok(n.pris > 0);
});
test('pile : serré contre soi de travers, couché, ou l’écran vers les autres, le téléphone se lit comme un téléphone bien droit', () => {
  // La main de l'IA, avec ses retards d'humain, passe par un vrai téléphone : l'angle où il est tenu, le côté où il regarde, et la main qui tremble.
  const enDegres = (p) => { const u = (Math.sqrt(0.49 + 1.2 * Math.min(1, Math.abs(p))) - 0.7) / 0.6; return Math.sign(p) * (1.5 + 22 * u); }, debout = (repos, dos, sait = true) => { let s = 0; for (let k = 1; k <= 14; k++) {
    const m = new Monde({ epreuve: 'tour', niveau: 'normal', tour: 0, reste: 1, hasard: suite(k * 7919), joueurs: [{ id: 1, niveau: 0.5 }] }), g = m.g[0], P = C.Penche(), f = m.incliner.bind(m), lire = (p, joue) => { const a = repos + dos * enDegres(p) + (m.h() - 0.5) * 2; return P(a - Math.round(a / 180) * 180, joue, sait ? g.a + (m.vent ? m.vent.d * 0.25 : 0) : null, 0.05); };
    for (let i = 0; i < 80; i++) lire(0, false); m.incliner = (x, p) => f(x, lire(p, m.t > 1.2 && g.bas <= 0)); tourner(m, 42); s += (g.droit + g.travers) / m.t / 14; } return s; };
  const droit = debout(0, 1); assert.ok(droit > 0.9, `droit : ${droit}`); for (const [repos, dos] of [[50, 1], [-72, 1], [90, 1], [0, -1], [-88, -1], [35, -1]]) { const d = debout(repos, dos); assert.ok(d > droit - 0.12, `à ${repos}°, ${dos > 0 ? 'écran vers soi' : 'écran vers les autres'} : debout ${d.toFixed(2)} contre ${droit.toFixed(2)}`); }
  assert.ok(debout(0, -1, false) < droit - 0.3, 'sans deviner, l’écran vers les autres ne tiendrait pas debout');
});
test('sommeil : six secondes sans bouger endorment, on le voit, un geste réveille, et un dormeur ne bloque pas le « tous ensemble »', () => {
  const m = calme('corde', 3, { cales: { retard: 0.1 } }), ev = tourner(m, 16, auTempo([0.1, 0.1, null])); assert.deepEqual(ev.filter((e) => e[0] === 'dort'), [['dort', 3]]); assert.equal(m.g[2].dort, true); assert.equal(m.eveilles(), 2); const t = ev.filter((e) => e[0] === 'tour'); assert.ok(t[t.length - 1][3] > 1, 'la série des deux autres monte'); assert.ok(m.trame().j[2][2] & 1); m.frapper(m.g[2], m.t); assert.equal(m.g[2].dort, false); assert.ok(SOMMEIL >= 5);
  const n = calme('corde', 1); assert.equal(vu(tourner(n, 5), 'dort'), 0, 'pas pendant qu’on attend le premier tour');
});
test('ne rien faire, laisser un seul jouer, ou gesticuler au hasard : la Flemme gagne toujours', () => {
  const rien = { ia: () => false };
  for (const e of LES) { assert.equal(gagnees(e, 4, 4, rien), 0, e); assert.ok(gagnees(e, 4, 12, { ia: (i) => i === 0 }) <= 0.1, 'un seul sur quatre : ' + e); }
  for (const e of ['corde', 'oreillers', 'rideau', 'hou']) for (const cadence of [1, 2, 4]) assert.equal(gagnees(e, 4, 6, { ...rien, pas: (m) => { for (const g of m.g) if (m.h() < cadence * 0.05) m.geste(g, e === 'corde' ? { j: m.t * 1000 } : { t: m.t * 1000, c: e === 'oreillers' ? 1 + Math.floor(m.h() * 2) : undefined }); } }), 0, `${e}, ${cadence} fois par seconde`);
  assert.equal(gagnees('tour', 4, 6, { ...rien, pas: (m) => { for (const g of m.g) if (m.h() < 0.1) m.geste(g, { p: m.h() * 2 - 1 }); } }), 0); assert.equal(gagnees('cri', 4, 6, { ...rien, pas: (m) => { for (const g of m.g) m.geste(g, { c: 0.4 }); } }), 0, 'parler fort ne suffit pas');
});
test('moteur : des gestes absurdes ne cassent rien, et toute épreuve finit à l’heure', () => {
  for (let k = 1; k < 43; k++) {
    const h = suite(k * 7919), e = LES[k % 7], n = 1 + (k % 12), m = new Monde({ epreuve: e, niveau: ['doux', 'normal', 'feroce'][k % 3], tour: k % 2, reste: k % 4 ? 1 : 0.3, hasard: h, cales: k % 5 ? null : { retard: 99, 1: -9 }, joueurs: Array.from({ length: n }, (_, id) => ({ id: k % 2 ? -1 - id : id + 1, ia: () => id % 2 === 1 })) });
    for (let i = 0; i < 1200 && !m.fini; i++) { const g = m.g[Math.floor(h() * n)], x = [NaN, Infinity, -1e9, 1e12, h() * 3, m.t * 1000, 1, 2][Math.floor(h() * 8)]; m.geste(g, { [['s', 'j', 't', 'c', 'p'][Math.floor(h() * 5)]]: x, c: h() < 0.3 ? 1 + Math.floor(h() * 2) : x }); m.pas(0.05); assert.ok(Number.isFinite(m.pris) && m.pv >= 0 && m.pv <= 1, e); if (i % 20 === 0) assert.ok(!/null|NaN/.test(JSON.stringify(m.trame(m.ev))), e + JSON.stringify(m.trame(m.ev))); m.ev = []; }
    assert.ok(m.fini, e); assert.ok(m.t <= E[e].duree + 4, `${e} : ${m.t} s`); assert.ok(m.temps.length < 40);
  }
});
test('équilibre : du premier coup, une table maladroite gagne quatre épreuves sur cinq, et trois cafés suffisent le plus souvent', () => {
  for (const e of LES) { const T = [1, 2, 4, 8, 12].map((n) => gagnees(e, n, 24)); console.log(e.padEnd(10), 'gagnée du premier coup à 1, 2, 4, 8, 12 :', T.map((x) => Math.round(x * 100)).join(' ')); assert.ok(moy(T) > 0.66 && moy(T) < 0.99, e + ' ' + moy(T)); }
  const C3 = Object.fromEntries(['doux', 'normal', 'feroce'].map((niveau) => [niveau, moy([1, 2, 4, 8].map((n) => { let g = 0; for (let i = 0; i < 30; i++) g += combat(n, { niveau, hasard: suite(i * 41 + n) }).gagne; return g / 30; }))])); console.log('combats gagnés', JSON.stringify(C3)); assert.ok(C3.doux > 0.93 && C3.normal > 0.7 && C3.normal < 0.97 && C3.feroce > 0.35 && C3.feroce < 0.75);
  assert.equal(CAFES, 3); assert.equal(forceDe('gant', 1), FORCES.normal.gant[0]); assert.ok(forceDe('gant', 5) > FORCES.normal.gant[3] - 1e-9 && forceDe('gant', 40) === FORCES.normal.gant[6]);
});
test('feuille de style et dessins : tout porte le préfixe fl-, rien ne déborde sur la plateforme', () => {
  const lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), css = lire('flemme.css').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(',')) assert.ok(/^\s*(\.fl-|@|from|to|[\d.]+%)|\)\s*$/.test(x) || /\.fl-/.test(x), x);
  const page = lire('index.html'); for (const f of ['regles', 'modeles', 'elle', 'fin', 'dessin', 'corps', 'sons']) assert.ok(page.includes(`/flemme-${f}.js`), f); assert.ok(readFileSync(new URL('../public/affiches/a-bas-la-flemme.webp', import.meta.url)).length > 1000);
});

// ---------- réseau ----------
const PORT = 38100 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`, TEMPO = 0.05; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-fl-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: String(TEMPO), PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' fait les gestes, 0,1 s après ce que montre la télé ; 'muet' ne touche à rien. Tous disent « prêt ».
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: [], phases: new Set(), ev: {}, offres: 0 }, coupe = new AbortController(); let fait = '', faits = new Set(), n = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), geste = (v) => doux({ type: 'jeu', v }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => {
    t.phases.add(s.phase); if (s.phase === 'bilan') { t.bilans[s.resultat.final ? 99 : s.essai - 1] = s; if (s.offre && s.offre.id === t.id && !s.offre.cible && !t.offres++) { const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } }
    const k = s.phase + s.cle; if (k === fait || s.pause) return; fait = k; faits = new Set(); if (['annonce', 'bilan'].includes(s.phase) && s.moi) { if (s.phase === 'annonce') geste({ e: 1 }); doux({ type: 'pret' }); } if (mode !== 'bon') return;
    if (s.phase === 'grace') setTimeout(() => geste({ j: 1 }), Math.max(0, s.reste - 1.8 * 1000 * TEMPO)); if (s.phase === 'mort') geste({ s: 5 });
  };
  const jouer = (m) => {
    if (m.j) t.trame = m; for (const e of m.ev || []) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu' || !m.j || m.m !== s.essai) return; const j = m.j[s.monde.joueurs.indexOf(t.id)], e = s.monde.epreuve, X = m.x; if (!j) return;
    if ((e === 'gant' || e === 'hou') && X[0] === 1) geste({ s: 1 }); else if (e === 'oreillers' && X[0] === 1) geste({ c: 1 + (n++ % 2) }); else if (e !== 'gant') for (const b of m.b) { const h = b[1] + (e === 'corde' ? -CORDE.avance * 1000 : 0) + 100; if (faits.has(b[0]) || m.t < h - 70) continue; faits.add(b[0]); geste(e === 'corde' ? { j: h } : b[2] ? { t: h, c: b[2] } : { t: h }); }
    if (e === 'cri') geste({ c: X[0] === 1 ? 0.9 : 0, n: ++n }); if (e === 'tour') geste({ p: Math.max(-1, Math.min(1, j[1] >= 200 ? 0 : -j[1] / 100 * 1.6 - X[5] / 100 * 0.6)), n: ++n });
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (x) { if (x.name !== 'AbortError') t.erreur ||= x; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'flemme' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Un café par épreuve ratée, on avance d'une épreuve par victoire, une pénalité au plus et pour une faute précise, et on gagne ou on perd ensemble.
function verifier(t, fin, vaincue) {
  let cafes = CAFES, manche = 0; for (const s of t.bilans) { if (!s || s.resultat.final) continue; const r = s.resultat; assert.equal(r.manche, manche); if (r.gagne) manche++; else cafes--; assert.equal(r.cafes, cafes); assert.ok(s.verres.length <= 1); for (const v of s.verres) assert.match(v.motif, /sieste|chute|geste/); if (r.gagne) assert.equal(r.reste, 0); else assert.ok(r.reste >= 1); }
  const F = t.bilans[99]; assert.ok(F, 'le dernier bilan'); assert.equal(F.resultat.gagne, vaincue); assert.equal(fin.vaincue, vaincue); assert.equal(new Set(fin.classement.map((c) => c.place)).size, 1); assert.equal(fin.classement[0].place, vaincue ? 1 : 2); return F.resultat;
}

test('à trois avec une IA : les cinq épreuves, la pause fige tout, le dernier saut, les médailles, une pénalité offerte', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'bon', { majeur: true }); await table(a, b, c); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux', alcool: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(150); await a.agir({ type: 'pause' }); const p = await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t; await dors(400); assert.equal(a.trame.t, t, 'elle ne bouge plus'); assert.equal(a.etat.salon.reste, p.reste); await a.agir({ type: 'pause' }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000), F = verifier(a, f, true); assert.ok(a.phases.has('grace') && a.phases.has('mort')); assert.ok(a.ev.essai >= 3, 'la télé montre chaque essai'); assert.equal(a.ev.saute, 3); assert.ok(a.ev.plumes >= 1 && F.plumes >= 5); assert.equal(F.saut.n, 4); assert.equal(F.total.siestes, 0); assert.ok(F.medailles.length >= 3); for (const m of F.medailles) assert.ok(f.joueurs.some((j) => j.id === m.id));
  const o = a.offres + b.offres + c.offres; assert.ok(o <= 1); if (o) assert.equal([a, b, c].find((x) => x.offres).bilans[99].verres.length <= 1, true);
  const h = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(h.historique[0].jeu, 'flemme'); await a.agir({ type: 'rejouer' }); await a.jusqua((s) => s.phase === 'attente', 'attente'); assert.ok(a.etat.salon.joueurs.filter((j) => !j.bot).every((j) => j.victoires === 1)); propre(a, b, c);
});
test('deux dormeurs perdent leurs trois cafés sans avancer, elle les borde, et la partie se referme', { timeout: 120000 }, async () => {
  const a = await telephone('Muet', 'muet'), b = await telephone('Autre', 'muet'); await table(a, b); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); verifier(a, f, false); assert.equal(a.bilans.filter((s) => s && !s.resultat.final).length, CAFES - 1, 'au troisième, elle a gagné'); assert.ok(a.phases.has('dodo') && !a.phases.has('grace')); assert.ok(a.ev.dort >= 6); propre(a, b);
});
test('à neuf : un départ, un retour, un retardataire, un téléphone muet, des gestes absurdes, et la table au complet', { timeout: 120000 }, async () => {
  const a = await telephone('Prems', 'bon'), b = await telephone('Bis', 'bon'), m = await telephone('Statue', 'muet'), d = await telephone('Tard', 'bon'), id = await table(a, b, m); for (let i = 0; i < 5; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'jeu', 'jeu');
  assert.equal(new Set(a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur)).size, 5, 'une couleur par joueur IA'); await d.agir({ type: 'rejoindre', salon: id }); await a.jusqua((s) => s.joueurs.length === 9, 'neuf'); assert.equal(a.etat.salon.monde.joueurs.length, 8, 'le retardataire attend');
  b.parti = true; await b.agir({ type: 'quitter' }); for (const v of [{ s: 'x' }, { j: null }, { t: 1e300, c: 7 }, { p: -1e9, n: 1 }, 'rien', [], { __proto__: 1 }]) await a.agir({ type: 'jeu', v }); await a.jusqua((s) => s.phase === 'bilan', 'bilan'); assert.ok(a.etat.salon.resultat.lignes[d.id].neutre); await b.agir({ type: 'rejoindre', salon: id }); b.parti = false;
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); verifier(a, f, f.vaincue); assert.equal(f.classement.length, 9); assert.ok(a.bilans.some((s) => s && s.verres.some((v) => v.id === m.id)), 'qui s’endort est puni, et lui seul'); assert.ok(a.bilans.every((s) => !s || s.resultat.final || s.verres.every((v) => v.id === m.id)));
  propre(a, b, m, d);
});
