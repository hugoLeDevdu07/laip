// Minuit moins cinq : la tournée partagée, le vol, les six épreuves, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { EPREUVE, FUSEE, Monde, note, OBJET, OBJETS, POINTS, POUSSE, VENT } from '../lib/noel-monde.js';
import { FOIS } from '../lib/noel.js';
import { tournee } from './noel-mesures.js';

const P = globalThis.NoelPiste, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
// Une nuit calme : personne ne conduit tout seul, ni vent ni fusée.
function calme(n = 2, lieu = 0) { const m = new Monde({ lieu, graine: 7, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => false })), hasard: suite(11) }); m.prochainVent = m.prochaineFusee = 1e9; return m; }
const tourner = (m, s) => { for (let i = 0; i < Math.round(s / 0.05); i++) m.pas(0.05); };
// Avance jusqu'au jeu de l'épreuve voulue.
function epreuve(m, type) { for (let i = 0; i < 9000 && !(m.ep && m.ep.type === type && m.ep.phase === 'jeu'); i++) m.pas(0.05); assert.equal(m.ep.type, type); m.ev = []; return m.g; }

test('tournée : la même pour tous, chaque chose sur une voie, assez de cheminées et de cadeaux pour chacun', () => {
  for (let g = 1; g < 60; g++) for (let n = 1; n <= 8; n++) for (const lieu of [0, 1, 2]) for (const k of [0, 1]) {
    const L = P.LIEUX[lieu].v[k] * 26, O = P.vol(g, lieu, k, L, n); assert.deepEqual(O, P.vol(g, lieu, k, L, n)); const pris = new Set();
    for (const o of O) { assert.ok(P.VOIES.includes(o.x), `${o.type} hors des voies, graine ${g}, ${n} joueurs`); assert.ok(o.s > 20 && o.s < L); const c = o.s + ':' + o.x; assert.ok(!pris.has(c), 'deux choses au même endroit'); pris.add(c); }
    const nb = (...t) => O.filter((o) => t.includes(o.type)).length; assert.ok(nb('cadeau') >= nb('cheminee', 'dore') * 0.8, 'de quoi livrer'); assert.ok(nb('cheminee', 'dore') / n >= 3, 'chacun a ses toits');
  }
});
test('épreuves : le chat laisse le temps de réagir, le sapin varie, la cheminée alterne', () => {
  for (let g = 1; g < 300; g++) {
    const c = P.chat(g, 14); assert.ok(c.length >= 2); let f0 = 0; for (const [r, o, f] of c) { assert.ok(r > f0 && o - r >= 0.55 && f - o >= 1); f0 = f; }
    const o = P.ordres(g); assert.equal(o.length, 8); assert.ok(o.includes('stop') && o.includes('secoue') && o.includes('tape') && o.includes('gauche') && o.includes('droite')); for (let i = 1; i < 8; i++) assert.notEqual(o[i], o[i - 1], 'graine ' + g); assert.ok(o.length * P.ORDRE <= P.EPREUVES.sapin.jeu + 0.01);
    const t = P.cotes(g); for (let i = 3; i < t.length; i++) assert.ok(!(t[i] === t[i - 1] && t[i] === t[i - 2] && t[i] === t[i - 3] && t[i] === t[i - 4]));
  }
});
test('vol : livrer rapporte, le feu brûle, la neige avale, le traîneau vide ne fait rien', () => {
  const m = calme(1), g = m.g[0], passer = (type) => { const o = m.O.find((x) => x.type === type && x.s > m.D + 8 && !m.pris.has(x.i)); while (o.s - m.D > 0.6) { g.x = g.xt = o.x; g.abri = 9; g.sac = 2; m.pas(0.05); } g.x = o.x; m.ev = []; const s = g.score; m.lacher(g); return [m.ev[0][0], g.score - s, g.sac]; };
  assert.deepEqual(passer('cheminee'), ['livre', POINTS.cheminee, 1]); const d = passer('dore'); assert.deepEqual(d, ['livre', POINTS.dore, 1]); assert.ok(POINTS.dore > POINTS.cheminee);
  g.sac = 0; g.main = 0; m.ev = []; m.lacher(g); assert.equal(m.ev[0][0], 'vide'); const n = calme(1), h = n.g[0]; h.sac = 2; n.lacher(h); assert.equal(n.ev[0][0], 'rate'); assert.equal(h.sac, 1); assert.equal(h.score, 0);
});
test('objets, vent et fusées : chacun est prévenu et peut s’en sortir', () => {
  const m = calme(2), [a, b] = m.g; tourner(m, 1); b.x = b.xt = 3; a.objet = 'neige'; m.utiliser(a); assert.equal(a.objet, null); tourner(m, OBJET.neige.vol + 0.1); assert.equal(b.chocs, 1, 'immobile, on la prend'); b.sonne = b.abri = 0; a.objet = 'neige'; m.utiliser(a); m.diriger(b, -1); tourner(m, OBJET.neige.vol + 0.1); assert.equal(b.chocs, 1, 'en bougeant, on l’évite');
  assert.ok(VENT.prevenir >= 1 && FUSEE.prevenir >= 1.2); for (const o of OBJETS) { a.objet = o; m.utiliser(a); assert.equal(a.objet, null); } m.diriger(a, NaN); m.diriger(a, 99); assert.equal(a.xt, P.DEMI);
});
test('pousser : on projette le plus proche, on vole à plus chargé que soi, on peut contrer, et rater coûte', () => {
  const poser = (sa, sb) => { const m = calme(2), [a, b] = m.g; tourner(m, 1); a.x = a.xt = -2; b.x = b.xt = 2; a.vx = b.vx = 0; a.sac = sa; b.sac = sb; m.O = []; m.ev = []; return [m, a, b]; }, vu = (m, q) => m.ev.filter((e) => e[0] === q).length;
  let [m, a, b] = poser(1, 3); m.pousser(a); tourner(m, 0.5); assert.deepEqual([a.sac, b.sac, vu(m, 'pousse')], [2, 2, 1]); assert.ok(b.x > 4, 'projeté : ' + b.x); m.pousser(a); tourner(m, 1); assert.equal(vu(m, 'elan'), 1, 'il faut attendre'); assert.equal(b.recharge, 0, 'l’autre peut se venger');
  [m, a, b] = poser(3, 1); m.pousser(a); tourner(m, 0.5); assert.deepEqual([a.sac, b.sac, vu(m, 'pousse')], [3, 1, 1], 'rien à voler à moins chargé que soi');
  [m, a, b] = poser(1, 3); m.pousser(a); m.pousser(b); tourner(m, 0.6); assert.deepEqual([a.sac, b.sac, vu(m, 'contre'), vu(m, 'pousse')], [1, 3, 1, 0]);
  [m, a, b] = poser(1, 3); b.x = b.xt = 9; m.pousser(a); assert.equal(vu(m, 'seul'), 1); assert.equal(a.recharge, 0, 'personne à portée : rien n’est perdu');
  [m, a, b] = poser(1, 3); b.x = 4; b.xt = 10; b.vx = 15; m.pousser(a); tourner(m, POUSSE.elan + 0.1); assert.equal(vu(m, 'loupe'), 1, 'qui fuit de loin échappe'); assert.ok(a.sonne > 0);
  [m, a, b] = poser(1, 3); a.objet = 'cloche'; m.utiliser(a); tourner(m, 0.4); assert.equal(b.sac, 2); assert.ok(b.x > 4);
});
test('pile : une main humaine, lente et tremblante, la tient bien mieux que celui qui ne fait rien', () => {
  const h = suite(77); let main = 0, rien = 0, chutes = 0; for (let k = 0; k < 30; k++) { const m = calme(2, 1), g = epreuve(m, 'pile'), vus = []; let p = 0; while (m.ep && m.ep.phase === 'jeu') { vus.push([g[0].e.a, g[0].e.va]); const [a, v] = vus[Math.max(0, vus.length - 9)]; p += (Math.max(-1, Math.min(1, -(a * 1.8 + v * 0.8) + (h() - 0.5) * 0.5)) - p) * 0.35; m.geste(g[0], { p }); m.pas(0.05); } main += g[0].e.p1 / 30; rien += g[1].e.p1 / 30; chutes += g[0].e.faux / 30; }
  console.log('pile : main humaine', main.toFixed(1), ', rien', rien.toFixed(1), ', chutes', chutes.toFixed(1)); assert.ok(main > rien * 1.8); assert.ok(chutes < 2);
});
test('épreuves : le bon geste compte, le mauvais non', () => {
  let g = epreuve(calme(2, 0), 'givre'); let m = calme(2, 0); g = epreuve(m, 'givre'); for (let i = 0; i < 40; i++) { m.geste(g[0], { k: 1, q: i % 2 ? 's' : 't' }); m.pas(0.1); } assert.ok(g[0].e.p1 > 25); assert.equal(g[1].e.p1, 0);
  epreuve(m, 'cheminee'); for (let i = 0; i < 12; i++) { m.geste(g[0], { c: m.ep.cotes[g[0].e.i] }); m.geste(g[1], { c: 1 - m.ep.cotes[g[1].e.i] }); m.pas(0.15); } assert.equal(g[0].e.p1, 12); assert.equal(g[1].e.p1, 0); assert.ok(m.ev.some((e) => e[0] === 'tombe'));
  m = calme(2, 1); g = epreuve(m, 'nez'); for (let i = 0; i < 100; i++) { m.geste(g[0], { b: g[0].e.g < 0.75 ? 1 : 0 }); m.geste(g[1], { b: 1 }); m.pas(0.05); } assert.ok(g[0].e.p1 > g[1].e.p1, 'souffler trop fort fait éternuer'); assert.ok(g[1].e.faux > 0);
  m = calme(2, 2); g = epreuve(m, 'chat'); while (!m.ouvert(0.3)) { m.geste(g[0], { k: 1, q: 't' }); m.pas(0.1); } const avant = g[0].e.p1; assert.ok(avant > 2); m.geste(g[0], { k: 1, q: 't' }); assert.ok(g[0].e.p1 < avant, 'le chat l’a vu');
});
test('moteur : des gestes au hasard ne cassent jamais rien', () => {
  for (let k = 1; k < 19; k++) {
    const h = suite(k * 7919), m = new Monde({ lieu: k % 3, vol: 12, hasard: h, graine: k, joueurs: Array.from({ length: 1 + (k % 8) }, (_, id) => ({ id, ia: () => id % 2 === 1 })) }); let t = 0;
    while (!m.fini && t < 200) { t += 0.05; const g = m.g[Math.floor(h() * m.g.length)]; switch (Math.floor(h() * 7)) { case 6: m.pousser(g); break; case 0: m.diriger(g, h() * 4 - 2); break; case 1: m.lacher(g); break; case 2: g.objet ||= OBJETS[Math.floor(h() * 5)]; m.utiliser(g); break; case 3: m.geste(g, { k: h() < 0.1 ? 1e9 : 2, q: h() < 0.5 ? 's' : 't', c: h() < 0.5 ? 0 : 1 }); break; case 4: m.geste(g, { b: h() * 3, p: h() * 4 - 2 }); break; default: m.geste(g, { b: NaN, p: 'x', k: -1, c: 7 }); } m.pas(0.05); m.ev = []; for (const x of m.g) assert.ok(Number.isFinite(x.x + x.z + x.score) && Math.abs(x.x) <= P.DEMI + 0.01 && x.sac >= 0 && x.sac <= P.PLACES && x.score >= 0, JSON.stringify(x)); }
    assert.ok(m.fini); assert.ok(Math.abs(m.t - m.duree) < 1.5, 'la barre de temps dit vrai : ' + m.t.toFixed(1) + ' contre ' + m.duree.toFixed(1));
  }
});
test('équilibre : l’adroit gagne plus souvent, aucun siège n’est avantagé, une épreuve vaut autant pour tous', () => {
  const N = 150; let fort = 0; const siege = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) { const v = Array(4).fill(0.35); v[i % 4] = 0.9; const x = tournee(v, i % 3).g.map(note); fort += x[i % 4] === Math.max(...x); const m = tournee(Array(4).fill(0.5), i % 3); m.g.forEach((g, j) => { siege[j] += note(g); }); }
  const e = Math.max(...siege) / Math.min(...siege); console.log('habile parmi 3 moyens', fort, '/', N, ', sièges', siege.map((x) => (x / N).toFixed(1)).join(' ')); assert.ok(fort / N > 0.33, 'le hasard donnerait 0,25'); assert.ok(e < 1.2, 'sièges');
  for (let i = 0; i < 24; i++) assert.ok(tournee(Array(2 + (i % 7)).fill(0.5), i % 3, { ev: (x, w) => { if (x[0] !== 'classe') return; const l = Object.values(w.ep.gains); assert.ok(l.every((q) => q[2] <= 0 && q[1] === 0) || Math.abs(moy(l.map((q) => q[1])) - EPREUVE / 2) < 0.1, 'la moitié du premier prix en moyenne : ' + JSON.stringify(l)); } }).fini);
  assert.deepEqual(FOIS, [1, 1, 2]);
});

test('image : un écran à 30 Hz avec des à-coups garde sa finesse, un appareil lent s’allège, et l’image remonte au calme', () => {
  const { Rythme } = runInNewContext(`${readFileSync(new URL('../public/noel-dessin.js', import.meta.url), 'utf8')};NoelDessin`, { NoelPiste: P, NoelModeles: {} }), jouer = (n, ms) => { const r = Rythme(), v = []; for (let i = 0; i < n; i++) { const x = r(ms(i) / 1000); if (x) v.push(x); } return v; };
  // Un à-coup de 233 ms toutes les dix secondes, puis deux images serrées : ce qui a été mesuré sur une télé à 30 Hz.
  assert.ok(!jouer(6000, (i) => (i % 300 === 150 ? 233 : i % 300 > 150 && i % 300 < 153 ? 14 : 33.4)).includes(-1)); assert.ok(!jouer(6000, () => 16.7).includes(-1));
  assert.ok(jouer(600, (i) => (i < 60 ? 16.7 : 30)).includes(-1), '33 images sur un écran à 60 Hz'); assert.ok(jouer(600, () => 55).includes(-1)); assert.ok(!jouer(200, (i) => (i < 100 ? 16.7 : i < 150 ? 40 : 16.7)).includes(-1), 'un passage lent isolé');
  assert.deepEqual(jouer(1200, (i) => (i < 60 ? 16.7 : i < 210 ? 40 : 16.7)).slice(0, 2), [-1, 1]);
});

// ---------- réseau ----------
const PORT = 35770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-no-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' conduit, livre et joue les épreuves, 'muet' ne touche à rien. Tous sont prêts.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: new Map(), offres: 0, ev: {} }, coupe = new AbortController(); let fait = '', n = 0, tour = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { if (s.phase === 'bilan') { t.bilans.set(s.manche, s); if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } } const k = s.phase + s.manche; if (k === fait || s.pause || t.lent) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); };
  const jouer = (m) => {
    t.trame = m; for (const e of m.ev) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu' || ++tour % 2) return; const M = s.monde, i = M.lutins.indexOf(t.id), j = m.j[i]; if (!j) return; const v = (x) => doux({ type: 'jeu', v: x });
    if (m.e) { if (m.e.p !== 1) return; const g = M.graine + m.s, e = m.e.j[i], o = P.ordres(g)[Math.floor(m.e.t / 100 / P.ORDRE)]; return void ({ givre: () => v({ k: 2, q: 's' }), cheminee: () => v({ c: P.cotes(g)[e[4]] }), nez: () => v({ n: ++n, b: e[1] > 75 ? 0 : 1 }), pile: () => v({ n: ++n, p: Math.max(-1, Math.min(1, -e[1] / 25)) }), chat: () => P.chat(g, P.EPREUVES.chat.jeu).some(([r, , f]) => m.e.t / 100 > r - 0.3 && m.e.t / 100 < f + 0.2) || v({ k: 1, q: 't' }), sapin: () => v(o === 'secoue' ? { k: 4, q: 's' } : o === 'tape' ? { k: 4, q: 't' } : { n: ++n, p: o === 'gauche' ? -1 : o === 'droite' ? 1 : 0 }) })[m.e.y](); }
    const D = m.D / 100, O = P.vol(M.graine, M.lieu, m.s, M.long[m.s], M.lutins.length), but = O.find((x) => !m.p.includes(x.i) && x.s > D + 0.5 && (j[2] ? ['cheminee', 'dore'] : ['cadeau']).includes(x.type)); if (but) v({ n: ++n, x: but.x / 10 }); if (j[4]) v({ o: 1 }); if (!j[7]) v({ a: 1 }); if (j[2] && O.some((x) => ['cheminee', 'dore'].includes(x.type) && Math.abs(x.s - D) < 3 && Math.abs(x.x - j[0] / 100) < 2)) v({ l: 1 });
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'noel' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Le classement affiché, les points et la somme de la partie disent la même chose.
function verifier(t, fin) { const total = {}; for (const s of t.bilans.values()) { const l = Object.entries(s.resultat.lignes).filter(([, x]) => !x.neutre).sort((a, b) => a[1].place - b[1].place); for (let i = 1; i < l.length; i++) { assert.ok(l[i - 1][1].points >= l[i][1].points, 'les gains suivent le classement'); assert.ok(l[i - 1][1].score >= l[i][1].score, 'le classement suit les livraisons'); } if (l[0][1].points) assert.ok(Math.abs(moy(l.map((x) => x[1].points)) - 2 * s.resultat.fois) < 0.12 * s.resultat.fois, 'deux points en moyenne'); for (const [id, x] of l) total[id] = Math.round(((total[id] || 0) + x.points) * 10) / 10; } for (const c of fin.classement) assert.equal(c.pos, total[c.id] || 0); }

test('à deux : trois tournées, la pause fige tout, un seul verre par tournée', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Actif', 'bon', adulte), b = await telephone('Absent', 'muet', adulte); await table(a, b); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(250); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t, reste = a.etat.salon.reste; await dors(700); assert.equal(a.trame.t, t, 'la nuit ne bouge plus'); assert.equal(a.etat.salon.reste, reste); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.deepEqual([...a.bilans.values()].map((s) => s.resultat.fois), [1, 1, 2]); for (const s of a.bilans.values()) assert.ok(s.verres.length <= 1 && s.offre === null); verifier(a, f); assert.equal(f.classement[0].nom, 'Actif'); assert.ok(a.ev.livre && a.ev.epreuve === 6 && a.ev.classe === 6);
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'noel'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a, b);
});

test('à huit : joueurs IA, un départ et un retour en pleine manche, un retardataire, une offre', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'muet', adulte), d = await telephone('Tard', 'bon'); const id = await table(a, b, c); for (let i = 0; i < 4; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true, niveau: 'doux' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); const couleurs = a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur); assert.equal(new Set(couleurs).size, 4, 'chaque joueur IA a sa couleur'); await d.agir({ type: 'rejoindre', salon: id }); b.parti = true; /* un ordre peut croiser son départ */ await b.agir({ type: 'quitter' }); await b.agir({ type: 'rejoindre', salon: id }); await dors(100); b.parti = false; await a.jusqua((s) => s.joueurs.length === 8, 'huit autour de la table');
  await a.agir({ type: 'jeu', v: { n: 1, x: 'x' } }); await a.agir({ type: 'jeu', v: { c: 9, k: 1e9, b: null } }); await a.agir({ type: 'jeu', v: 'rien' });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.equal(f.classement.length, 8); assert.ok(a.bilans.get(1).resultat.lignes[d.id].neutre, 'le retardataire attend le départ suivant'); assert.ok(!a.bilans.get(2).resultat.lignes[d.id].neutre); propre(a, b, c, d);
});
