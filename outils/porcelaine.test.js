// Porcelaine : le parcours partagé, chaque épreuve jouée bien et mal, l'équilibre, la prédiction du téléphone, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIMITE, Monde, note, REGLES as R } from '../lib/porcelaine-monde.js';
import { FOIS } from '../lib/porcelaine.js';
import { course } from './porcelaine-mesures.js';

const P = globalThis.PorcelainePiste, TOUTES = Object.keys(P.EPREUVES), dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
// Une figurine seule au début d'une épreuve : f(m, g, E, x) joue à chaque pas. Rend le monde, le temps mis et les événements.
function seule(type, niv, f, graine = 7, max = 60) {
  const m = new Monde({ graine, epreuves: [[type, niv]], joueurs: [{ id: 1, ia: () => false }], hasard: suite(11) }), g = m.g[0], ev = {}; let t0 = null, t = 0;
  while (!m.fini && t < max && !ev.passe) { if (g.ph === 'jeu') { t0 ??= m.t; if (f) f(m, g, m.C.E[0], g.s - m.C.E[0].d); } m.pas(0.05); t += 0.05; for (const e of m.ev) ev[e[0]] = (ev[e[0]] || 0) + 1; m.ev = []; } return { m, g, ev, temps: m.t - t0 };
}
const cours = (m, g, f = 5) => { g.essai = (g.essai || 0) + 0.05 * f; if (g.essai >= 1) { g.essai--; m.geste(g, { k: 1 }); } };

test('parcours : le même pour tous, tout est franchissable, rien ne se touche', () => {
  for (let g = 1; g < 250; g++) for (const L of [...P.LIEUX.map((l) => l.epreuves), P.UNIQUE]) {
    const C = P.parcours(g, L); assert.deepEqual(C, P.parcours(g, L)); let s = 0; for (const E of C.E) { assert.ok(E.d >= s + P.DEPART - 1e-6); s = E.f; for (const o of E.O) assert.ok((o.s ?? 0) >= 0 && (o.s ?? 0) + (o.l || 0) < E.f - E.d, E.type + ' ' + JSON.stringify(o));
      const portes = E.O.filter((o) => o.q === 'porte'); for (let i = 1; i < portes.length; i++) assert.ok(Math.abs(portes[i].x - portes[i - 1].x) / 8.5 < (portes[i].s - portes[i - 1].s) / R.glisseMax + 0.45, 'on a le temps d’aller d’une porte à l’autre');
      for (const v of E.O.filter((o) => o.q === 'vase')) for (const p of portes) assert.ok(Math.abs(v.s - p.s) > 2, 'jamais un vase dans une porte'); }
    for (const [a, b, c] of C.yeux) assert.ok(b - a >= 0.74 && c > b, 'le dragon prévient toujours');
  }
  for (const T of TOUTES) assert.ok(P.LIEUX.some((l) => l.epreuves.some((e) => e[0] === T)), T + ' se joue'); let avant = P.haut(P.parcours(3, P.LIEUX[0].epreuves), 0); for (let s = 0; s < 330; s += 0.1) { const y = P.haut(P.parcours(3, P.LIEUX[0].epreuves), s); assert.ok(Math.abs(y - avant) < 0.06, 'aucune marche sur la piste'); avant = y; }
});
test('ne rien faire n’avance à rien ; un seul geste au hasard ne suffit pas ; le bon geste passe', () => {
  for (const T of ['pendules', 'dragon', 'bols', 'valse', 'voile']) { const r = seule(T, 0, null, 7, 12); assert.ok(!r.ev.passe, T); assert.ok(r.g.s - r.m.C.E[0].d < 0.1, T + ' : on reste au départ'); }
  assert.ok(seule('bulle', 0, null, 7, 30).ev.bris, 'sans chanter, la bulle éclate'); assert.ok(seule('fil', 0, null, 7, 30).ev.bris, 'sans pencher, on tombe du fil');
  assert.ok(seule('dragon', 1, (m, g) => cours(m, g), 7, 25).ev.bris, 'courir sous l’œil du dragon casse'); assert.ok(seule('bols', 0, (m, g) => m.geste(g, { c: 0 }), 7, 20).ev.faux > 3, 'marteler un côté ne marche pas');
  const dragon = seule('dragon', 1, (m, g) => { const o = P.oeil(m.C, m.t); if (m.t < o[0] || m.t > o[2]) cours(m, g); }); assert.ok(dragon.ev.passe && !dragon.ev.bris, 'attendre dès qu’il remue suffit');
  const bols = seule('bols', 0, (m, g, E) => { if (g.saut <= 0 && m.t - g.t0 >= P.ANNEAU - 0.02) m.geste(g, { c: E.O[g.i].c }); }); assert.ok(bols.ev.passe && bols.ev.parfait === 12 && !bols.ev.faux); const lent = seule('bols', 0, (m, g, E) => { if (g.saut <= 0 && m.t - g.t0 >= P.ANNEAU + 0.17) m.geste(g, { c: E.O[g.i].c }); }); assert.ok(lent.ev.bien === 12 && lent.temps > bols.temps + 2, 'viser juste fait gagner du temps');
  const fil = seule('fil', 0, (m, g) => m.geste(g, { p: -(g.a * 2.2 + g.va) })); assert.ok(fil.ev.passe && !fil.ev.bris); const valse = seule('valse', 1, (m, g, E) => m.geste(g, { w: 11 * E.O[Math.min(3, Math.floor(g.tour / P.RONDE.tour + 1e-6))].c })); assert.equal(valse.ev.tour, 4);
  const bulle = seule('bulle', 1, (m, g, E, x) => { const o = E.O.find((q) => q.s > x); m.geste(g, { b: o && g.y + g.vy * 0.28 < o.y ? 1 : 0 }); }); assert.ok(bulle.ev.passe && !bulle.ev.bris, JSON.stringify(bulle.ev));
});
test('règles : trois bris au même endroit et l’on passe, secouer plus fort ne sert à rien, le souffle se compte', () => {
  const butte = seule('pendules', 0, (m, g) => cours(m, g, 6), 7, 90); assert.ok(butte.ev.passe, 'même sans jamais sauter ni attendre, on finit par passer'); assert.ok(butte.ev.bris >= R.pitie); assert.equal(butte.g.bris, butte.ev.bris);
  const plat = (f) => { const m = new Monde({ graine: 3, epreuves: [['pendules', 0]], joueurs: [{ id: 1, ia: () => false }] }), g = m.g[0]; m.C.E[0].O = []; while (g.ph !== 'jeu') m.pas(0.05); const t = m.t; while (g.ph === 'jeu') { f(m, g); m.pas(0.05); } return m.t - t; }; const juste = plat((m, g) => cours(m, g, 5.5)), fou = plat((m, g) => m.geste(g, { k: 4 })); assert.ok(fou > juste * 0.88, `une main folle ne va pas plus vite : ${juste} ${fou}`);
  const voile = seule('voile', 0, (m, g) => m.geste(g, { b: 1 }), 7, 12); assert.ok(voile.ev.essouffle >= 1, 'souffler sans fin vide les poumons');
  const court = (c) => moy(Array.from({ length: 40 }, (_, i) => { let a = 0, z = 0; course([0.75], [['fil', i % 3]], { options: { hasard: suite(i * 7 + 3), graine: i + 1 }, pas: (m) => { m.g[0].bot.ose = c; }, ev: (e, m) => { if (e[0] === 'go') a = m.t; if (e[0] === 'passe') z = m.t; } }); return z - a; })); const marche = court(false), course2 = court(true); assert.ok(course2 < marche, 'courir sur le fil paie quand on tient bien'); assert.ok(course2 > marche * 0.6, 'sans être un ticket gagnant');
});
test('rouleaux : aucun ne surgit, ce que l’on voit est ce qui frappe', () => {
  for (let k = 1; k < 30; k++) for (const o of P.parcours(k, [['pendules', k % 3]]).E[0].O.filter((x) => x.q === 'rouleau')) {
    let avant = P.roulis(o, 0); for (let t = 0.02; t < 12; t += 0.02) {
      const l = P.roulis(o, t), pend = l[0]; assert.equal(pend[0], o.f, 'le suivant attend au bout de la zone'); assert.ok(pend[1] >= 0 && l.reste > 0); if (l.reste < 1.5 && l.reste > P.ROULEAU.chute) assert.equal(pend[1], P.ROULEAU.haut, 'il pend bien en vue avant de tomber');
      for (const p of P.rouleaux(o, t)) assert.ok(l.slice(1).some((q) => Math.abs(q[0] - p) < 1e-6 && q[1] >= 0), 'un rouleau qui frappe est dessiné au sol'); for (const q of l.slice(1)) assert.ok([...avant.slice(1), [o.f, 0]].some((a) => Math.abs(a[0] - q[0]) < 0.12), 'il roule sans sauter d’un endroit à l’autre'); avant = l;
    }
  }
});
test('micro : le téléphone le garde ouvert tant que la course en a besoin, et le coupe après', () => {
  const code = readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), de = code.indexOf('  suivre: function (s) {', code.indexOf('var Essai = ')), ligne = code.slice(de, code.indexOf('  } };', de) + 3); let ferme = 0; const Micro = { flux: 1, fermer: () => ferme++ }, Camera = { flux: null, fermer() {} };
  const suivre = new Function('Micro', 'Camera', 'return ({' + ligne + '}).suivre')(Micro, Camera); for (const phase of ['annonce', 'decompte', 'jeu', 'arret', 'bilan']) suivre({ phase, micro: true }); assert.equal(ferme, 0); suivre({ phase: 'fin', micro: false }); assert.equal(ferme, 1); suivre(null); assert.equal(ferme, 2);
});
test('mer de thé : on passe là où l’on voit de l’eau, et un sucre ne renvoie jamais en arrière', () => {
  const L = P.COQUE, seul = (epreuves, graine) => new Monde({ graine, epreuves, joueurs: [{ id: 1, ia: () => false }] });
  for (let k = 1; k < 60; k++) for (const o of P.parcours(k, [['voile', k % 3]]).E[0].O.filter((x) => x.q === 'sucre')) {
    const l = o.r * L.sucre + L.l; for (const c of [-1, 1]) if (Math.abs(o.x) < 2.6 || c === (o.x > 0 ? -1 : 1)) { const x = o.x + c * (l + 0.05); assert.ok(Math.abs(x) <= L.bord, 'la barque peut passer de ce côté'); assert.equal(P.heurte(o, o.s, x), null); }
    if (Math.abs(o.x) >= 2.6) assert.ok(Math.abs(o.x) + o.r + 1.9 > 5.5, 'un sucre de berge ferme le passage à l’œil aussi');
  }
  for (let k = 1; k < 25; k++) for (const dx of [-1.2, -0.3, 0, 0.6, 1.5]) {
    const m = seul([['voile', 0]], k), g = m.g[0]; while (g.ph !== 'jeu') m.pas(0.05); const E = m.C.E[0], o = E.O.find((q) => q.q === 'sucre'); E.O = [o]; g.s = E.d + o.s - 5; g.x = o.x + dx; g.v = 5; let s = g.s, n = 0;
    while (g.s < E.d + o.s + 2.6 && n++ < 200) { m.geste(g, { p: (o.x + dx) / L.bord, b: g.vide ? 0 : 1 }); m.pas(0.05); assert.ok(g.s >= s - 1e-6, 'jamais en arrière'); s = g.s; } assert.ok(n < 120, 'même en visant le sucre, on finit par le contourner');
  }
});
test('fil : une main lente tient debout, une main absente tombe, et l’on repart droit', () => {
  for (let k = 1; k < 25; k++) {
    const m = new Monde({ graine: k, epreuves: [['fil', k % 3]], joueurs: [{ id: 1, ia: () => false }] }), g = m.g[0], H = []; while (g.ph !== 'jeu') m.pas(0.05); while (g.ph !== 'marche' && m.t < 60) { H.push(g.a); m.geste(g, { p: -1.6 * H[Math.max(0, H.length - 7)] }); m.pas(0.05); } assert.equal(g.bris, 0, 'trois dixièmes de retard ne font pas tomber');
  }
  const e = { a: 0, va: 0 }; for (let i = 0; i < 4; i++) P.balancer(e, 1, 0, 0, false, 0.05); assert.ok(e.a > 0.1, 'en deux dixièmes, le balancier a suivi la main');
});
test('le vide : les pieds dépassent, on tombe, et on ne casse qu’en bas', () => {
  const m = new Monde({ graine: 3, epreuves: [['pendules', 0]], joueurs: [{ id: 1, ia: () => false }] }), g = m.g[0], E = m.C.E[0], o = E.O.find((q) => q.q === 'trou'); E.O = [o]; while (g.ph !== 'jeu') m.pas(0.05); g.s = E.d + o.s - 2; m.ev = []; let bord = null, bas = 0, t0 = 0, t1 = 0;
  while (!m.ev.some((e) => e[0] === 'recolle')) { m.geste(g, { k: 1 }); const y = g.y; m.pas(0.05); if (g.tombe && bord === null) { bord = g.s - E.d - o.s; t0 = m.t; } if (g.ph === 'jeu') bas = Math.min(bas, g.y); assert.ok(!(g.ph === 'bris' && t1 === 0 && y > -2), 'il casse en bas, pas au bord'); if (g.ph === 'bris') t1 = m.t; }
  assert.ok(bord > 0.35, 'le pied dépasse avant de basculer'); assert.ok(bas < -2); assert.ok(Math.abs(m.t - t0 - R.bris) < 0.16, 'la chute ne coûte pas plus qu’un choc');
  g.s = E.d + o.s + 0.3; g.y = 0; g.abri = 0; g.v = 5; while (!g.tombe) { m.geste(g, { k: 1 }); m.pas(0.05); } m.geste(g, { j: 1 }); assert.ok(!g.tombe && g.saut > 0, 'un saut un rien trop tard sauve');
});
test('tapis : le rouge recule, le vert emporte et laisse la place de s’arrêter', () => {
  for (let k = 1; k < 60; k++) { const E = P.parcours(k, [['tapis', k % 3]]).E[0], T2 = E.O.filter((o) => o.q === 'tapis'); assert.equal(T2.length, 4); assert.ok(T2.some((o) => o.v > 0) && T2.some((o) => o.v < 0)); for (const o of T2) { assert.ok(o.s > 0 && o.f < E.f - E.d); assert.ok(-o.v < R.marche * 0.4, 'on remonte toujours un tapis'); if (o.v > 0) { const p = E.O.find((q) => q.q !== 'tapis' && q.s > o.s); assert.ok(p.s - o.f > (p.q === 'boule' ? P.BOULE.long + 1 : 1), 'on descend du tapis avant le piège'); } } }
  const m = new Monde({ graine: 5, epreuves: [['tapis', 1]], joueurs: [{ id: 1, ia: () => false }] }), g = m.g[0], E = m.C.E[0], T2 = E.O.filter((o) => o.q === 'tapis'); E.O = T2; while (g.ph !== 'jeu') m.pas(0.05); for (const o of T2) { g.s = E.d + o.s + 3; g.porte = 0; const s = g.s; for (let i = 0; i < 20; i++) m.pas(0.05); assert.ok((g.s - s) * o.v > 0.5, 'sans bouger, le tapis porte'); for (let i = 0; i < 200; i++) m.pas(0.05); assert.ok(o.v > 0 ? Math.abs(g.s - E.d - o.f) < 0.7 : Math.abs(g.s - E.d - o.s) < 0.2, 'il dépose à son bout'); }
});
test('moteur : des gestes au hasard ne cassent jamais rien, et la course s’arrête toujours', () => {
  for (let k = 1; k < 25; k++) {
    const h = suite(k * 7919), n = 1 + (k % 8), m = new Monde({ graine: k, epreuves: [0, 1, 2, 3].map(() => [TOUTES[Math.floor(h() * 8)], Math.floor(h() * 3)]), hasard: h, reste: 40, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => id % 2 === 1 })) }); let avant = 0;
    while (!m.fini) { const g = m.g[Math.floor(h() * n)]; m.geste(g, [{ k: 4 }, { j: 1 }, { c: h() < 0.5 ? 0 : 1, d: h() - 0.5 }, { p: h() * 4 - 2, r: 1 }, { b: h() * 3 }, { w: h() * 900 - 450 }, { p: NaN, b: 'x', w: Infinity, k: -3, c: 9 }][Math.floor(h() * 7)]); m.pas(0.05); m.ev = []; assert.ok(m.t > avant); avant = m.t; for (const x of m.g) assert.ok(Number.isFinite(x.s + x.x + x.y + x.a + x.v + x.va + x.vy) && x.s >= 0 && x.s <= m.C.fin && Math.abs(x.x) <= 5 && x.y >= (x.tombe ? -5 : -0.01) && x.y < 8, JSON.stringify(x)); }
    assert.ok(m.t <= LIMITE + 0.1); for (const g of m.g) assert.ok(note(g, m.C) >= 0);
  }
});
test('équilibre : l’adroit gagne plus souvent, tout le monde arrive, aucun siège n’est avantagé, chaque course tient en deux minutes', () => {
  const N = 90; let fort = 0; const siege = [0, 0, 0, 0], temps = []; for (let i = 0; i < N; i++) { const E = P.LIEUX[i % 3].epreuves, o = { hasard: suite(i * 31 + 5), graine: i + 1 }, v = Array(4).fill(0.4); v[i % 4] = 0.85; const m = course(v, E, { options: o }), x = m.g.map((g) => note(g, m.C)); fort += x[i % 4] === Math.max(...x); for (const g of m.g) { assert.ok(g.temps !== null, 'arrivé'); temps.push(g.temps); } const q = course(Array(4).fill(0.5), E, { options: o }).g.map((g) => g.temps); siege[q.indexOf(Math.min(...q))]++; }
  console.log('habile parmi 3 moyens', fort, '/', N, ', victoires par siège', siege.join(' '), ', course moyenne', moy(temps).toFixed(0), 's'); assert.ok(fort / N > 0.6); assert.ok(Math.max(...siege) < N * 0.4 && Math.min(...siege) > N * 0.12, 'sièges ' + siege); assert.ok(moy(temps) > 50 && Math.max(...temps) < 125); assert.deepEqual(FOIS, [1, 1, 2]);
});
test('écran : la cadence ne prend pas une télé à 30 images pour un appareil lent', () => {
  globalThis.window = globalThis; globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }) }; globalThis.h ??= () => ({}); (0, eval)(readFileSync(new URL('../public/porcelaine-modeles.js', import.meta.url), 'utf8') + ';' + readFileSync(new URL('../public/porcelaine-dessin.js', import.meta.url), 'utf8') + ';globalThis.PoD = PorcelaineDessin;');
  const essai = (dt, n = 600) => { const r = globalThis.PoD.Rythme(); let bas = 0; for (let i = 0; i < n; i++) if (r(dt(i)) < 0) bas++; return bas; }; assert.equal(essai(() => 1 / 30), 0); assert.equal(essai(() => 1 / 60), 0); assert.equal(essai((i) => (i % 40 ? 1 / 60 : 0.08)), 0, 'un hoquet isolé ne compte pas'); assert.ok(essai(() => 0.06) > 0, 'un appareil lent s’allège');
});

// ---------- réseau ----------
const PORT = 39800 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-po-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' conduit, livre et joue les épreuves, 'muet' ne touche à rien. Tous sont prêts.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: new Map(), offres: 0, ev: {} }, coupe = new AbortController(); let fait = '', n = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { if (s.phase === 'bilan') { t.bilans.set(s.manche, s); if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } } const k = s.phase + s.manche; if (k === fait || s.pause || t.lent) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); };
  // Il joue avec ce que montre la trame, comme un vrai doigt : une épreuve, un geste.
  const jouer = (m) => {
    t.trame = m; for (const e of m.ev) if (e[1] === t.id) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu') return; const i = s.monde.figurines.indexOf(t.id), j = m.j[i]; if (!j || j[4] !== 2) return;
    const C = P.parcours(s.monde.graine, s.monde.epreuves), E = C.E[j[5]], x = j[0] / 100 - E.d, h = m.t / 1000, v = (o) => doux({ type: 'jeu', v: o });
    if (E.type === 'pendules') { v({ k: 2 }); if (E.O.some((o) => o.q === 'trou' && o.s - x < 0.7 && o.s - x > -0.3 || o.q === 'rouleau' && P.rouleaux(o, h).some((p) => p > x && p - x < 3.4))) v({ j: 1 }); return; }
    if (E.type === 'dragon') { const o = P.oeil(C, h); if (h < o[0] || h > o[2]) v({ k: 2 }); return; } if (E.type === 'bols') { const o = E.O[j[11]], r = h - j[7] / 100 - P.ANNEAU; if (o && j[2] < 3 && Math.abs(r) < 0.2 && !(j[10] & 16)) v({ c: o.c, d: 0 }); return; }
    if (E.type === 'fil') return void v({ n: ++n, p: Math.max(-1, Math.min(1, -j[6] / 100 * 3)), r: 0 }); if (E.type === 'valse') return void v({ w: 40 * E.O[Math.min(3, Math.floor(j[7] / P.RONDE.tour))].c });
    const o = E.O.find((q) => q.s > x && q.q !== 'vase'); if (E.type === 'bulle') return void v({ n: ++n, b: o && j[2] / 100 + j[7] / 100 * 0.28 < o.y ? 1 : 0 }); if (E.type === 'glisse') return void v({ n: ++n, p: o ? o.x / 5 : 0 });
    v({ n: ++n, b: j[10] & 4 ? 0 : 1, p: o && o.q === 'sucre' ? (o.x > 0 ? o.x - 2.6 : o.x + 2.6) / 4.6 : 0 });
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'porcelaine' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Le classement affiché, les points et la somme de la partie disent la même chose.
function verifier(t, fin) { const total = {}; for (const s of t.bilans.values()) { const l = Object.entries(s.resultat.lignes).filter(([, x]) => !x.neutre).sort((a, b) => a[1].place - b[1].place), secondes = (x) => x.temps ?? 1e6 - parseInt(x.score, 10); for (let i = 1; i < l.length; i++) { assert.ok(l[i - 1][1].points >= l[i][1].points, 'les gains suivent le classement'); assert.ok(secondes(l[i - 1][1]) <= secondes(l[i][1]), 'le classement suit l’arrivée'); } if (l[0][1].points) assert.ok(Math.abs(moy(l.map((x) => x[1].points)) - 2 * s.resultat.fois) < 0.12 * s.resultat.fois, 'deux points en moyenne'); for (const [id, x] of l) total[id] = Math.round(((total[id] || 0) + x.points) * 10) / 10; } for (const c of fin.classement) assert.equal(c.pos, total[c.id] || 0); }

test('à deux : trois courses, la pause fige tout, un seul verre par course', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Actif', 'bon', adulte), b = await telephone('Absent', 'muet', adulte); await table(a, b); await a.agir({ type: 'regler', temps: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(250); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t; await dors(700); assert.equal(a.trame.t, t, 'la course ne bouge plus'); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.deepEqual([...a.bilans.values()].map((s) => s.resultat.fois), [1, 1, 2]); for (const s of a.bilans.values()) assert.ok(s.verres.length <= 1 && s.offre === null); verifier(a, f); assert.equal(f.classement[0].nom, 'Actif'); assert.ok(a.ev.arrive && a.ev.passe >= 8, JSON.stringify(a.ev));
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'porcelaine'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a, b);
});

test('à huit : joueurs IA, un départ et un retour en pleine course, un retardataire', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'muet', adulte), d = await telephone('Tard', 'bon'); const id = await table(a, b, c); for (let i = 0; i < 4; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', temps: 'court', alcool: true, corse: true, niveau: 'doux' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); const couleurs = a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur); assert.equal(new Set(couleurs).size, 4, 'chaque joueur IA a sa couleur'); await d.agir({ type: 'rejoindre', salon: id }); b.parti = true; /* un ordre peut croiser son départ */ await b.agir({ type: 'quitter' }); await b.agir({ type: 'rejoindre', salon: id }); await dors(100); b.parti = false; await a.jusqua((s) => s.joueurs.length === 8, 'huit autour de la table');
  await a.agir({ type: 'jeu', v: { n: 1, p: 'x' } }); await a.agir({ type: 'jeu', v: { h: 7, k: 1e9, b: null, w: 1e99 } }); await a.agir({ type: 'jeu', v: 'rien' });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.equal(f.classement.length, 8); assert.ok(a.bilans.get(1).resultat.lignes[d.id].neutre, 'le retardataire attend le départ suivant'); assert.ok(!a.bilans.get(2).resultat.lignes[d.id].neutre); propre(a, b, c, d);
});
