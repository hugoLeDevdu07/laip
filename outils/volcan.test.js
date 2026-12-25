// Pas chez moi ! : l'île partagée, la lave, les coups, les cartes, le vrai coupable, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Monde, PELLES, TOURS } from '../lib/volcan-monde.js';
import { FOIS } from '../lib/volcan.js';
import { ile, part } from './volcan-mesures.js';

const V = globalThis.VolcanTerre, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const monde = (n = 2, lieu = 0, graine = 7) => new Monde({ lieu, graine, hasard: suite(graine), joueurs: Array.from({ length: n }, (_, i) => ({ id: i + 1, niveau: 0.5 })) });

test('île : la même partout, chaque terrain est la copie exacte des autres', () => {
  for (let g = 1; g < 120; g++) for (const n of [2, 3, 4, 5, 8]) for (const lieu of [0, 1, 2]) {
    const T = V.creer(g, n, lieu); assert.deepEqual(T, V.creer(g, n, lieu)); assert.equal(T.S, n * T.w); for (let r = 0; r < V.R; r++) for (let a = 0; a < T.S; a++) { const c = r * T.S + a, o = r * T.S + a % T.w; assert.deepEqual([T.h[c], T.vigne[c], T.lac[c]], [T.h[o], T.vigne[o], T.lac[o]]); }
    for (let i = 1; i < TOURS; i++) assert.notEqual(T.bouches[i], T.bouches[i - 1], 'la bouche ne reste jamais en place'); T.V.forEach((l, c) => l.forEach((v) => { if (v >= 0) assert.ok(T.V[v].includes(c), 'les voisins le sont dans les deux sens'); }));
    // Sans aucun coup, tout le monde perd et récolte pareil, quel que soit le vent.
    for (let t = 0; t < TOURS; t++) { const r = V.couler(T, t), parts = Array(n).fill(0); r.brule.forEach((c) => parts[V.maitre(T, c)]++); assert.ok(parts.every((x) => x === parts[0]), 'même menace pour chacun'); const rec = V.recolte(T); assert.ok(rec.every((x) => x === rec[0])); }
  }
});
test('lave : elle descend toujours, s’arrête à la mer, dans un creux ou dans un lac, et rend la terre noire', () => {
  for (let k = 1; k < 300; k++) {
    const h = suite(k * 31), n = 2 + k % 7, T = V.creer(k, n, k % 3); for (let i = 0; i < 12; i++) V.poser(T, i % n, [[1 + Math.floor(h() * 2), Math.floor(h() * T.h.length)]]); V.tasser(T); assert.ok(T.h.every((x) => x >= 0 && x <= 24)); const X = V.copier(T), avant = T.h.slice(), r = V.couler(T, k % TOURS, true), Y = V.couler(X, k % TOURS);
    assert.deepEqual(r.brule, Y.brule, 'la même coulée partout'); const haut = avant.slice(); let g = 0, vus = new Set(); for (const p of r.passe) { if (p.g !== g) { vus.forEach((c) => { if (haut[c] < 24) haut[c]++; }); vus = new Set(); g = p.g; } for (let i = 0; i < p.c.length; i++) { if (p.c[i] >= 0) { vus.add(p.c[i]); assert.ok(T.noir[p.c[i]]); if (i) assert.ok(haut[p.c[i]] < haut[p.c[i - 1]], 'elle ne remonte jamais'); } else assert.equal(i, p.c.length - 1); } }
    const f = V.film({ coups: [[[0, 1]]], passe: r.passe }); assert.ok(f.total > 6 && f.total < 18 && f.vagues.every((v) => v > f.gronde && v < f.recolte), 'durée ' + f.total);
  }
});
test('coups : un pied chez soi, deux pelles où l’on veut, une carte par volcan ; le reste est ignoré', () => {
  const m = monde(3), T = m.T, S = T.S, libre = (p) => { const l = []; for (let c = 0; c < T.h.length; c++) if (V.plantable(T, c, p)) l.push(c); return l; }, [a, b] = libre(0), autre = libre(1)[0];
  m.jouer(1, [[0, autre], [0, a], [0, b], [1, autre], [2, 3], [1, 4], [5, 0], [4, 9]]); assert.deepEqual(m.g[0].coups, [[0, a], [1, autre], [2, 3], [5, 0]]); assert.equal(PELLES, 2);
  for (const x of [null, 'x', [null], [[0]], [[1, -1]], [[1, 1e9]], [[1, 2.5]], [[9, 1]], [[3, S + 1]], [['1', 2]]]) { m.jouer(2, x); assert.deepEqual(m.g[1].coups, []); }
  m.resoudre(); m.jouer(1, [[4, 9]]); assert.deepEqual(m.g[0].coups, [], 'la carte est jouée'); const X = monde(2).T, h = X.h[20]; V.poser(X, 0, [[1, 20]]); V.poser(X, 1, [[2, 20]]); V.tasser(X); assert.equal(X.h[20], h, 'un mur et un fossé s’annulent');
});
test('cartes : le bouchon envoie la lave côté vent, la procession sauve sept cases, la grande cuvée paie par pied', () => {
  for (let g = 1; g < 40; g++) {
    const T = V.creer(g, 4, 0), v = T.vent[2], src = V.sources(T, 2); V.poser(T, 1, [[3, 1 * T.w + T.bouches[2]]]); const s2 = V.sources(T, 2), q = (l, p) => (l.find((x) => V.maitre(T, x[0]) === p) || [0, 0])[1]; assert.equal(q(s2, 1), 0); assert.equal(q(s2, (1 + v + 4) % 4), q(src, 0) * 2); assert.equal(s2.reduce((a, x) => a + x[1], 0), src.reduce((a, x) => a + x[1], 0), 'pas une goutte de perdue');
    const X = V.creer(g, 2, 0); for (let c = X.S; c < X.h.length; c++) X.vigne[c] = 1; const c = 2 * X.S + 3; V.poser(X, 0, [[4, c]]); const r = V.couler(X, 5); assert.ok([c, ...X.V[c].filter((x) => x >= X.S)].every((x) => X.vigne[x] && !r.brule.includes(x)));
    const Y = V.creer(g, 2, 0), avant = V.recolte(Y)[0]; V.poser(Y, 0, [[5, 0]]); assert.equal(V.recolte(Y)[0], avant + 3); assert.equal(V.recolte(Y)[1], avant);
  }
});
test('coupable : c’est bien celui dont les coups ont changé la coulée, jamais la victime', () => {
  let n = 0; for (let g = 1; g < 60; g++) { const m = monde(4, g % 3, g); while (!m.fini) { for (const x of m.g) m.jouer(x.id, m.penser(x.p, 0.2)); const T0 = m.T, tour = m.tour, co = m.g.map((x) => x.coups), b = m.resoudre(); for (const x of b.brules) { assert.ok(!x.par.includes(x.a)); assert.equal(x.a, V.maitre(T0, x.c) + 1); for (const p of x.par) { n++; const X = V.copier(T0); co.forEach((l, i) => V.poser(X, i, i === p - 1 ? l.filter((k) => !k[0]) : l)); V.tasser(X); assert.ok(!V.couler(X, tour).brule.includes(x.c)); } } } assert.ok(m.g.every((x) => x.bouteilles > 0)); } assert.ok(n > 60, 'on se nuit vraiment : ' + n);
});
test('équilibre : l’adroit gagne plus souvent, aucun siège n’est avantagé, on se brûle entre voisins', () => {
  const N = 54; let fort = 0, brules = 0, voisins = 0; const siege = [0, 0, 0, 0]; for (let i = 0; i < N; i++) { const h = suite(i * 31 + 5), v = Array(4).fill(0.1); v[i % 4] = 0.75; fort += part(ile(v, i % 3, i + 1, { hasard: h }), i % 4); ile(Array(4).fill(0.35), i % 3, i + 1, { hasard: h, tour: (m) => { brules += m.bilan.brules.length; voisins += m.bilan.brules.filter((b) => b.par.length).length; } }).g.forEach((g, j) => { siege[j] += g.bouteilles / N; }); }
  console.log('habile parmi 3 débutants', fort.toFixed(1), '/', N, ', sièges', siege.map((x) => x.toFixed(1)).join(' '), ', brûlés à cause d’un autre', Math.round(voisins / brules * 100) + ' %'); assert.ok(fort / N > 0.42, 'le hasard donnerait 0,25'); assert.ok(Math.max(...siege) / Math.min(...siege) < 1.15, 'sièges'); assert.ok(voisins / brules > 0.35); assert.deepEqual(FOIS, [1, 1, 2]);
});

// ---------- réseau ----------
const PORT = 41800 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-vo-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' joue tous ses coups et valide, 'muet' ne touche à rien.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, erreur: null, bilans: new Map(), films: 0, offres: 0, fuites: [] }, coupe = new AbortController(); let fait = '', n = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => {
    if (s.phase === 'choix' && (s.monde.film || JSON.stringify(s).includes('"coups":[[') && !(s.moi.coups || []).length)) t.fuites.push(s); if (s.phase === 'eruption' && fait !== 'f' + s.cle) t.films++;
    if (s.phase === 'bilan') { t.bilans.set(s.manche, s); if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } }
    const k = (s.phase === 'eruption' ? 'f' : s.phase) + s.cle; if (k === fait || s.pause || t.lent) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' });
    if (s.phase === 'choix' && mode === 'bon') { const M = s.monde, p = M.terres.indexOf(t.id); if (p < 0) return; const T = V.creer(M.graine, M.terres.length, M.lieu); Object.assign(T, { h: M.ile.h, vigne: M.ile.v, noir: M.ile.n, lac: M.ile.l }); const c = []; for (let i = T.S; i < T.h.length; i++) if (V.plantable(T, i, p)) c.push(i); const q = [[1, T.S + p * T.w + M.tour % T.w], [2, T.S + (p * T.w + T.w) % T.S]]; if (c.length) q.push([0, c[c.length >> 1]]); if (M.tour === 3) q.push([5, 0]); doux({ type: 'jeu', v: { c: q, n: ++n, t: M.tour } }).then(() => doux({ type: 'pret' })); }
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'volcan' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); assert.equal(x.fuites.length, 0, 'aucun coup ne fuit'); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Le classement affiché, les points et la somme de la partie disent la même chose.
function verifier(t, fin) { const total = {}; for (const s of t.bilans.values()) { const l = Object.entries(s.resultat.lignes).filter(([, x]) => !x.neutre).sort((a, b) => a[1].place - b[1].place); for (let i = 1; i < l.length; i++) { assert.ok(l[i - 1][1].points >= l[i][1].points, 'les gains suivent le classement'); assert.ok(l[i - 1][1].score >= l[i][1].score, 'le classement suit les bouteilles'); } if (l[0][1].points) assert.ok(Math.abs(moy(l.map((x) => x[1].points)) - 2 * s.resultat.fois) < 0.12 * s.resultat.fois, 'deux points en moyenne'); for (const [id, x] of l) total[id] = Math.round(((total[id] || 0) + x.points) * 10) / 10; } for (const c of fin.classement) assert.equal(c.pos, total[c.id] || 0); }

test('à deux : trois volcans, les coups restent secrets, la pause fige tout', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Actif', 'bon', adulte), b = await telephone('Absent', 'muet', adulte); await table(a, b); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  const s = await a.jusqua((x) => x.phase === 'choix' && x.moi.coups && x.moi.coups.length === 3, 'mes coups me reviennent'); const vu = await b.jusqua((x) => x.phase === 'choix' && x.joueurs.find((j) => j.id === a.id).pret, 'l’autre voit que j’ai fini'); assert.deepEqual(vu.moi.coups, []); assert.deepEqual(vu.monde.ile, s.monde.ile, 'rien ne bouge sur l’île'); assert.ok(vu.monde.cartes.every((c) => c === null));
  await a.agir({ type: 'pause', v: true }); await a.jusqua((x) => x.pause, 'pause'); await dors(80); const { cle, reste } = a.etat.salon; await dors(1500); assert.deepEqual([a.etat.salon.cle, a.etat.salon.reste], [cle, reste]); await a.agir({ type: 'pause', v: false }); await a.jusqua((x) => !x.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.equal(a.films, 18); assert.deepEqual([...a.bilans.values()].map((x) => x.resultat.fois), [1, 1, 2]); for (const x of a.bilans.values()) assert.ok(x.verres.length <= 1 && x.offre === null); verifier(a, f);
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'volcan'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a, b);
});
test('à huit : joueurs IA, un départ et un retour, un retardataire, des envois absurdes', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'muet', adulte), d = await telephone('Tard', 'bon'); const id = await table(a, b, c); for (let i = 0; i < 4; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true, niveau: 'doux' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'choix', 'choix'); assert.equal(new Set(a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur)).size, 4, 'chaque joueur IA a sa couleur'); await d.agir({ type: 'rejoindre', salon: id }); b.parti = true; await b.agir({ type: 'quitter' }); await b.agir({ type: 'rejoindre', salon: id }); await dors(100); b.parti = false; await a.jusqua((s) => s.joueurs.length === 8, 'huit autour de la table');
  for (const v of ['rien', null, {}, { c: 3 }, { c: [[0, 'x']], n: 1e6, t: 0 }, { c: Array(5000).fill([1, 1]), n: 1e6 + 1, t: 1 }]) await a.agir({ type: 'jeu', v });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 100000); assert.equal(a.bilans.size, 3); assert.equal(f.classement.length, 8); assert.ok(a.bilans.get(1).resultat.lignes[d.id].neutre, 'le retardataire attend le volcan suivant'); assert.ok(!a.bilans.get(2).resultat.lignes[d.id].neutre); verifier(a, f); propre(a, b, c, d);
});
