// Criaturas : le bruit et ses gènes, la note de ressemblance, la mêlée où tout le monde se bat en même temps, l'équilibre des bruits et des vieux monstres, les treize familles, puis des soirées entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assauts, AU_DOIGT, DEPART, emprunte, FINALE, MAIGRE, manches, Monde, PART, PLAFOND, refaire, registre, tours } from '../lib/criaturas-monde.js';
import { Criaturas, ESSAIS, GARDE } from '../lib/criaturas.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, dors = (ms) => new Promise((o) => setTimeout(o, ms)), moy = (l) => l.reduce((a, b) => a + b, 0) / l.length, lire = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), BRUITS = Object.keys(G.BRUITS);
const table = (n, de = G.De(7), o = {}) => new Monde({ alea: de, joueurs: Array.from({ length: n }, (_, i) => { const cri = G.inventer(de, BRUITS[i % BRUITS.length]); return { id: i + 1, monstre: { cri, genes: G.naitre(cri), nom: 'M' + i }, maladresse: 1 }; }), ...o }), pese = (m) => m.j.reduce((s, x) => s + x.masse, 0);
// Un assaut entre joueurs IA : chacun choisit, tous refont le même cri, le PC mesure. f : la maladresse de chacun.
function assaut(m, de, f = () => 1) { m.ouvrir(); for (const x of m.j) m.auto(x.id); for (const x of m.j) m.noter(x.id, refaire(m.a.modele, f(x.id) * Math.exp((de() + de() + de() - 1.5) * 0.8), de)); return m.juger(); }
function partie(m, de, f) { do assaut(m, de, f); while (m.encore()); return m; }

// ---------- le bruit ----------
test('un cri voyage en texte court et revient presque pareil, et rien d’autre ne passe', () => {
  const de = G.De(3); for (const b of BRUITS) { const c = G.inventer(de, b), s = V.coder(c), z = V.decoder(s); assert.ok(s.length <= 13 * 400, b + ' tient en ' + s.length); assert.equal(z.n, c.n); for (let i = 0; i < c.n; i++) { assert.ok(Math.abs(z.p[i] - c.p[i]) < 0.8); assert.ok(Math.abs(z.e[i] - c.e[i]) < 0.03); } assert.ok(V.comparer(c, z, 0).note >= 95, b); }
  for (const x of [null, 5, '', 'x', '<script>', 'a'.repeat(99999), {}, [1]]) assert.equal(V.decoder(x), null);
});
test('la note : son propre cri vaut presque cent, un autre bruit presque rien, et la voix de départ ne compte pas', () => {
  const de = G.De(11), propres = [], autres = [], haut = []; for (let i = 0; i < 160; i++) { const c = G.inventer(de), a = refaire(c, 1, de), o = G.inventer(de); propres.push(V.comparer(c, a, 0).note); autres.push(V.comparer(c, o, 0).note); haut.push(V.comparer(c, refaire(c, 0.6, de, 9), 0).note - V.comparer(c, refaire(c, 0.6, de, -9), 0).note); }
  assert.ok(moy(propres) > 60 && moy(propres) < 80, 'quelqu’un d’ordinaire : ' + moy(propres)); assert.ok(moy(autres) < 35, 'un autre bruit : ' + moy(autres)); assert.ok(Math.abs(moy(haut)) < 5, 'une voix aiguë ne gagne pas sur une voix grave : ' + moy(haut)); assert.ok(propres.filter((x) => x === 100).length < 8, 'le cent reste rare');
  const c = G.inventer(de, 'sirene'); assert.equal(V.comparer(c, null, 0).note, 0); assert.ok(V.comparer(c, V.deformer(c, 'envers'), 0).note < V.comparer(c, c, 0).note);
});
test('chaque façon de crier garde un cri lisible, et l’aigu ou le grave se méritent', () => {
  const de = G.De(5); for (const b of BRUITS) { const c = G.inventer(de, b), t = V.traits(c); for (const [k, F] of Object.entries(V.FORMES)) { if (F.ok && !F.ok(c, t)) continue; const d = V.deformer(c, k); assert.ok(d.n >= 4 && V.duree(d) <= V.LONGUEST + 0.01, k + ' ' + b); assert.ok(V.decoder(V.coder(d)), k); if (F.fois > 1 && !registre(k)) assert.ok(V.comparer(d, d, 0).note >= 95); } }
  const c = G.inventer(de, 'meuh'), a = V.deformer(c, 'aigu'); assert.ok(V.comparer(a, refaire(a, 0.5, de, 0), 1).note > V.comparer(a, refaire(a, 0.5, de, -22), 1).note + 15, 'crier grave quand il faut être aigu coûte cher');
});

// ---------- les gènes ----------
test('le bruit fait le corps : grave et lourd, aigu et ailé, long et plein de pattes, saccadé et plein d’yeux', () => {
  const de = G.De(9), l = Array.from({ length: 500 }, () => { const c = G.inventer(de); return { t: V.traits(c), g: G.naitre(c) }; }), part = (q, f) => { const x = l.filter((y) => q(y.t)); return x.filter((y) => f(y.g)).length / x.length; };
  assert.ok(moy(l.filter((x) => x.t.hauteur < 0.3).map((x) => x.g.poids)) > moy(l.filter((x) => x.t.hauteur > 0.6).map((x) => x.g.poids)) + 0.2); assert.ok(part((t) => t.hauteur > 0.68, (g) => !!g.ailes) > 0.9); assert.ok(moy(l.filter((x) => x.t.duree > 2).map((x) => x.g.pattes)) > moy(l.filter((x) => x.t.duree < 0.7).map((x) => x.g.pattes)) + 2); assert.ok(part((t) => t.saccades >= 3, (g) => g.yeux >= 3) > 0.95);
  for (const { g } of l) { const z = G.valider(JSON.parse(JSON.stringify(g))); for (const k of Object.keys(g)) assert.deepEqual(z[k], g[k], 'un monstre relu est le même : ' + k); } for (const x of [null, 4, {}, { famille: 'zzz' }, { ...l[0].g, famille: '__proto__' }]) assert.equal(G.valider(x), null);
});
test('variété : toutes les familles naissent, aucune n’envahit la soirée, et deux monstres d’une même table n’ont pas le même nom', () => {
  const de = G.De(21), n = {}, N = 2600; for (let i = 0; i < N; i++) { const f = G.famille(V.traits(G.inventer(de))); n[f] = (n[f] || 0) + 1; } for (const f of G.CLES) assert.ok(n[f] / N > 0.02 && n[f] / N < 0.17, f + ' ' + (n[f] || 0) / N);
  for (let k = 0; k < 40; k++) { const noms = [], prises = []; for (let i = 0; i < 10; i++) { const g = G.naitre(G.inventer(de), { noms, prises }); noms.push(g.nom); prises.push(g.famille); } assert.equal(new Set(noms).size, 10); assert.ok(new Set(prises).size >= 6, 'dix monstres, au moins six familles : ' + prises); }
});
test('muter change le corps et la fin du cri, jamais les règles, et reste possible après trente soirées', () => {
  const de = G.De(31); let g = G.naitre(G.inventer(de)), c = G.inventer(de); for (let i = 0; i < 30; i++) { const o = G.inventer(de), m = G.muter(g, G.naitre(o), '#46c9ff', de); assert.ok(m.texte && !/undefined|null/.test(m.texte), m.texte); assert.ok(G.valider(m.genes)); assert.equal(m.genes.famille, g.famille); assert.notDeepEqual(m.genes, g, 'il se passe toujours quelque chose'); g = m.genes; c = V.greffer(c, o, 0.3); assert.ok(V.duree(c) <= V.LONG + 0.01); assert.ok(V.decoder(V.coder(c))); }
});
test('chaque famille a son corps sculpté, et ajouter une famille se fait en deux endroits', async () => {
  const plans = lire('public/criaturas-plans.js'), corps = lire('public/criaturas-corps.js'), dessin = lire('public/criaturas-dessin.js'); for (const f of G.CLES) { assert.match(plans, new RegExp('\\b' + f + '\\b\\s*[:=(]'), f + ' n’a pas de corps'); const F = G.FAMILLES[f]; assert.ok(F.nom && F.dit && F.t.length === 7 && F.attaque, f); assert.ok([corps, dessin].some((x) => new RegExp('\\b' + F.attaque + '\\b').test(x)), f + ' : personne ne joue son attaque'); } assert.match(lire('docs/DEVELOPPEMENT.md'), /criaturas-plans\.js/);
});

// ---------- le combat ----------
test('tout le monde se bat à chaque assaut, le cri le plus ressemblant mord, et le poids de l’arène ne change jamais', () => {
  for (let k = 0; k < 40; k++) { const de = G.De(100 + k), n = 2 + k % 9, m = table(n, de), mene = {}; do {
    const avant = Object.fromEntries(m.j.map((x) => [x.id, x.masse])), L = assaut(m, de), A = m.a, perdu = {}; for (const id of A.meneurs) if (!A.finale) mene[id] = (mene[id] || 0) + 1;
    for (const x of m.j) { assert.ok(A.notes[x.id], 'une note pour chacun'); assert.ok(L.some((c) => c.a === x.id || c.b === x.id), 'un combat pour chacun'); assert.notEqual(A.proies[x.id], x.id); if (n > 3) assert.ok(m.visees(x.id) <= 2, 'jamais plus de deux attaquants'); }
    for (const c of L) { if (c.g === null) continue; assert.ok(A.notes[c.g].juste > A.notes[c.p].juste, 'le plus ressemblant mord'); assert.ok(c.kilos >= 1); perdu[c.p] = (perdu[c.p] || 0) + c.kilos; } for (const [id, p] of Object.entries(perdu)) assert.ok(p <= Math.ceil(avant[id] * PLAFOND) + 1, 'jamais plus de la moitié : ' + p + ' sur ' + avant[id]);
    for (let v = 0; v < A.vagues; v++) { const l = L.filter((c) => c.vague === v), ids = l.flatMap((c) => [c.a, c.b]); assert.ok(l.length); assert.equal(new Set(ids).size, ids.length, 'une seule gueule par monstre'); } assert.ok(A.vagues <= 5, 'personne ne regarde longtemps : ' + A.vagues); assert.equal(L.filter((c) => c.vague === A.vagues - 1).sort((a, b) => b.kilos - a.kilos)[0].kilos, Math.max(...L.map((c) => c.kilos)), 'la plus grosse bouchée finit');
    assert.deepEqual([...m.ronde()].sort(), m.j.map((x) => x.id).sort()); assert.ok(Math.abs(pese(m) - n * DEPART) < 0.6); assert.ok(m.j.every((x) => x.masse > 0), 'personne n’est éliminé');
  } while (m.encore()); assert.ok(m.a.finale); assert.ok(m.j.every((x) => mene[x.id] === tours(n, 'normale')), 'chacun fait refaire son cri autant de fois'); }
});
test('la bouchée : gagner de loin nourrit plus, du plus léger des deux, et deux cris pareils ne se mordent pas', () => {
  const m = table(4); assert.ok(Math.abs(m.part(0) - PART.mini) < 1e-9); assert.ok(Math.abs(m.part(PART.plein) - PART.maxi) < 1e-9); assert.equal(m.part(100), PART.maxi); for (let e = 1; e < 60; e++) assert.ok(m.part(e) >= m.part(e - 1)); assert.ok(FINALE > 1 && AU_DOIGT < 1 && PART.maxi * FINALE <= PLAFOND);
  const duel = (na, nb, fois = 1, mb = 100) => { const x = table(2); x.ouvrir(); x.a.fois = fois; x.j[1].masse = mb; x.a.notes = { 1: { note: na, juste: na }, 2: { note: nb, juste: nb } }; const l = x.juger(); assert.equal(l.length, 1, 'deux qui se visent ne font qu’un combat'); return [l[0], x]; };
  let [c, x] = duel(90, 20); assert.equal(c.g, 1); assert.equal(c.kilos, 20); assert.equal(x.de_(1).masse, 120); assert.equal(x.de_(2).masse, 80); [c] = duel(90, 20, 2); assert.equal(c.kilos, 40); [c] = duel(90, 20, 1, 40); assert.equal(c.kilos, 8, 'le plus léger fixe la bouchée'); [c] = duel(20, 90, 1, 40); assert.equal(c.kilos, 8, 'dans les deux sens');
  [c] = duel(50.3, 50.1); assert.equal(c.g, 1, 'la virgule départage'); [c, x] = duel(0, 0); assert.equal(c.g, null, 'deux silences ne se mordent pas'); assert.equal(x.de_(1).masse, 100);
});
test('un joueur muet toute la soirée maigrit, mais ne disparaît jamais, et l’arène garde son poids', () => {
  for (let n = 2; n <= 10; n++) for (let g = 0; g < 6; g++) { const de = G.De(900 + n * 10 + g), m = table(n, de, { duree: 'longue' }); do { m.ouvrir(); for (const x of m.j) m.auto(x.id); for (const x of m.j) m.noter(x.id, x.id === 1 || (n > 6 && x.id === 2) ? null : refaire(m.a.modele, 1, de)); for (const c of m.juger()) assert.ok(c.kilos >= 0 && Number.isFinite(c.kilos)); for (const x of m.j) assert.ok(x.masse >= MAIGRE, `${x.masse} kilos à ${n} joueurs`); assert.ok(Math.abs(pese(m) - n * DEPART) < 1); } while (m.encore()); assert.ok(m.de_(1).masse < 60, 'le silence se paie'); }
});
test('qui appuie sans crier se fait prendre, et un vrai cri jamais', () => {
  const de = G.De(13); let pris = 0, accuses = 0; const N = 60; for (let i = 0; i < N; i++) {
    const M = G.inventer(de), qui = Array.from({ length: 3 }, (_, k) => ({ cri: refaire(M, 1, de, [-9, 0, 9][k] + de() * 3), quand: 0.3 + de() * 0.6, dB: -12 + de() * 3, ref: -11 })); for (const q of qui) if (emprunte(q, qui.filter((y) => y !== q))) accuses++; for (const q of qui) if (emprunte({ ...q, dB: -19 }, qui.filter((y) => y !== q))) accuses++;
    const loin = { cri: qui[0].cri, quand: qui[0].quand + 0.05, dB: -28, ref: -11 }; if (emprunte(loin, qui)) pris++; assert.equal(emprunte({ ...loin, ref: null }, qui), false, 'sans rien savoir de son micro, on ne l’accuse pas');
  } assert.ok(pris >= N * 0.9, 'pris : ' + pris); assert.ok(accuses <= N * 6 * 0.02, 'accusés à tort : ' + accuses);
});
test('le nombre d’assauts a du sens : chacun mène autant, et une soirée normale reste courte à toutes les tables', () => {
  for (let n = 2; n <= 10; n++) for (const l of ['courte', 'normale', 'longue']) { const m = table(n, G.De(n), { duree: l }), N = assauts(n, l); assert.equal(m.total, N); assert.equal(m.manches, manches(n, l)); assert.ok(tours(n, 'courte') <= tours(n, 'normale') && tours(n, 'normale') <= tours(n, 'longue')); if (l === 'normale') assert.ok(N >= 7 && N <= 12, n + ' joueurs, ' + N + ' assauts'); const par = {}; for (let r = 0; r < N; r++) par[m.mancheDe(r)] = (par[m.mancheDe(r)] || 0) + 1; assert.equal(Object.keys(par).length, m.manches); assert.ok(Math.max(...Object.values(par)) <= 7, 'on souffle souvent'); }
});
test('équilibre : aucun bruit ni aucun vieux monstre ne vaut mieux qu’un autre, et l’adresse paie', () => {
  const de = G.De(77), gagnes = {}, vus = {}; for (let k = 0; k < 420; k++) { const l = Array.from({ length: 4 }, () => BRUITS[Math.floor(de() * BRUITS.length)]), m = partie(new Monde({ alea: de, joueurs: l.map((b, i) => { const cri = G.inventer(de, b); return { id: i + 1, monstre: { cri, genes: null, nom: '' }, maladresse: 1 }; }) }), de), g = m.classement()[0].id - 1; l.forEach((b, i) => { const t = V.traits(m.de_(i + 1).monstre.cri); for (const q of [t.hauteur < 0.4 ? 'grave' : t.hauteur > 0.6 ? 'aigu' : 'milieu', t.duree > 1.6 ? 'long' : 'court', t.saccades > 1 ? 'saccade' : 'lie', t.souffle > 0.4 ? 'souffle' : 'chante']) { vus[q] = (vus[q] || 0) + 1; if (i === g) gagnes[q] = (gagnes[q] || 0) + 1; } }); }
  for (const q of Object.keys(vus)) { const p = gagnes[q] / vus[q], marge = 3.2 * Math.sqrt(0.1875 / vus[q]) + 0.035; assert.ok(Math.abs(p - 0.25) < marge, `${q} gagne ${(p * 100).toFixed(1)} % (${vus[q]} fois)`); }
  let vieux = 0, bon = 0; const N = 200; for (let k = 0; k < N; k++) { let c = G.inventer(de); for (let s = 0; s < 10; s++) c = V.greffer(c, G.inventer(de), 0.3); const faire = (cri, f) => partie(new Monde({ alea: de, joueurs: [cri, 0, 0, 0].map((x, i) => ({ id: i + 1, monstre: { cri: x || G.inventer(de), genes: null, nom: '' }, maladresse: 1 })) }), de, f).classement()[0].id === 1; if (faire(c, () => 1)) vieux++; if (faire(null, (id) => (id === 1 ? 0.7 : 1.15))) bon++; }
  assert.ok(vieux / N > 0.13 && vieux / N < 0.38, 'dix soirées : ' + vieux / N); assert.ok(bon / N > 0.42, 'un joueur doué : ' + bon / N);
});

// ---------- la page ----------
test('les morsures de la télé : une par combat, par vagues, et chacune sait combien tombent avec elle pour baisser d’autant', () => {
  const D = new Function('CriaturasVoix', 'CriaturasGenes', 'CriaturasCorps', lire('public/criaturas-dessin.js') + '\nreturn CriaturasDessin;')(V, G, { IMPACT: 0.8 }), c = (a, b, vague) => ({ a, b, g: a, p: b, kilos: 9, vague }), S = { assaut: { ronde: [1, 2, 3, 4, 5, 6], proies: { 1: 2, 2: 3, 3: 1, 4: 5, 5: 6 }, combats: [c(1, 2, 0), c(4, 5, 0), c(3, 6, 0), c(2, 3, 2), c(5, 6, 2)] } };
  const tv = D.morsures(S); assert.deepEqual(tv.map((x) => x.foule), [3, 3, 3, 2, 2]); assert.deepEqual(tv.map((x) => x.vague), [0, 0, 0, 1, 1], 'une vague vide ne fait pas attendre'); for (let i = 1; i < tv.length; i++) assert.ok(tv[i].t > tv[i - 1].t, 'jamais deux au même instant');
  const moi = D.morsures(S, 2); assert.deepEqual(moi.map((x) => [x.c.a, x.c.b, x.foule]), [[1, 2, 1], [2, 3, 1]], 'seul sur son téléphone, on n’entend que les siennes, à pleine force');
});
test('la page charge tous les fichiers du jeu, dans l’ordre, et le style ne touche à rien d’autre', () => {
  const page = lire('public/index.html'), l = ['voix', 'genes', 'chantier', 'plans', 'corps', 'dessin', 'cri', 'sons'].map((x) => `criaturas-${x}.js`).concat('criaturas.js'); let a = -1; for (const f of l) { const i = page.indexOf(f); assert.ok(i > a, f); a = i; assert.ok(existsSync(new URL('../public/' + f, import.meta.url))); } assert.ok(page.includes('criaturas.css')); assert.ok(existsSync(new URL('../public/affiches/criaturas.webp', import.meta.url)), 'l’affiche');
  const css = lire('public/criaturas.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '').replace(/@media[^{]*\{/g, ''); for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const s of m[1].split(',')) if (s.trim()) assert.match(s, /cri-/, s.trim()); for (const m of lire('public/criaturas.css').matchAll(/@keyframes ([\w-]+)/g)) assert.match(m[1], /^cri-/);
});

// ---------- des soirées entières ----------
const PORT = 34000 + Math.floor(Math.random() * 900), base = `http://127.0.0.1:${PORT}`, TEMPO = 0.02; let journal = '';
const serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', new URL('../serveur.js', import.meta.url).pathname], { env: { ...process.env, PARTY_TEMPO: String(TEMPO), PARTY_DONNEES: mkdtempSync(join(tmpdir(), 'criaturas-')), PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } }); serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
test.before(async () => { for (let i = 0; i < 150; i++) try { await fetch(base); return; } catch { await dors(60); } throw new Error('serveur muet : ' + journal); });
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps).slice(0, 200) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' refait les cris, 'doigt' les dessine, 'muet' ne crie jamais, 'sot' envoie n'importe quoi.
async function telephone(pseudo, mode = 'bon', options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, mode, etat: null, erreur: null, phases: [], bilans: [], verdicts: [], cris: [], tricheurs: 0, prendre: null }, coupe = new AbortController(), de = G.De(moi.id.length + pseudo.length * 7); let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti) t.erreur ||= x; }), geste = (v) => doux({ type: 'jeu', v }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const crier = (modele) => geste({ a: 'cri', c: V.coder(modele ? refaire(V.decoder(modele), 1, de) : G.inventer(de)), ...(t.mode === 'doigt' ? { doigt: true } : {}) });
  const etat = (s) => {
    const A = s.assaut, mien = s.joueurs.find((j) => j.id === t.id), k = [s.phase, s.cle, s.phase === 'atelier' && !!(mien && mien.monstre)].join(); if (A && s.phase !== 'verdict' && (A.notes || A.combats || A.cri)) t.tricheurs++; if (s.phase === 'atelier' && s.joueurs.some((j) => j.id !== t.id && j.monstre)) t.tricheurs++; if (A) assert.ok(A.faits.every((x) => s.joueurs.some((j) => j.id === x)), 'qui a choisi se reconnaît'); if (k === fait || s.pause) return; fait = k; t.phases.push(s.phase); if (s.phase === 'bilan') t.bilans.push(s); if (s.phase === 'verdict') t.verdicts.push(s); if (s.phase === 'cri') t.cris.push(s); if (!s.moi) return;
    if (t.mode === 'sot') { for (const v of [{ a: 'cri', c: 'rien' }, { a: 'cri', c: 4 }, { a: 'choix', cible: t.id }, { a: 'choix', cible: '__proto__' }, { a: 'choix' }, { a: 'vote', pour: 'x' }, { a: 'flux', d: '<b>', n: 0 }, 'cri', null, [], { a: 'prendre', m: {} }, { a: 'garder' }, { a: 'refaire' }]) geste(v); }
    if (s.phase === 'atelier') { if (t.prendre && !(mien.monstre)) return geste({ a: 'prendre', m: t.prendre }); if (mien.monstre || ['muet', 'sot'].includes(t.mode)) doux({ type: 'pret' }); else crier(); } if (['bilan', 'mutation'].includes(s.phase)) { if (s.offre && s.offre.id === t.id) { const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); return doux({ type: 'offrir', cible: c.id }).then(() => doux({ type: 'pret' })); } doux({ type: 'pret' }); }
    if (t.mode === 'sot' || t.mode === 'muet' || !mien.monstre) return; if (s.phase === 'choix') { const l = s.joueurs.filter((j) => j.id !== t.id && j.monstre && A.visees[j.id] < A.limite); if (l.length) geste({ a: 'choix', cible: l[Math.floor(de() * l.length)].id }); } if (s.phase === 'cri') crier(A.modele);
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } } } } catch (x) { if (x.name !== 'AbortError') t.erreur ||= x; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(5)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat && t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function reunir(...t) { await t[0].agir({ type: 'creer', jeu: 'criaturas' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); assert.equal(x.tricheurs, 0, 'aucune note avant le verdict'); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Les kilos affichés s'additionnent, le bilan dit vrai, une seule pénalité par manche et pour qui a le plus perdu.
function verifier(t, f) {
  const n = t.bilans[0].joueurs.filter((j) => j.monstre).length; for (const s of [...t.verdicts, ...t.bilans]) assert.ok(Math.abs(s.joueurs.reduce((a, j) => a + (j.monstre ? j.pos : 0), 0) - n * DEPART) < 1); for (const s of t.bilans) { const l = Object.entries(s.resultat.lignes); assert.ok(Math.abs(l.reduce((a, x) => a + x[1].gain, 0)) < 1); assert.ok(s.verres.length <= 1); for (const v of s.verres) { assert.equal(v.id, s.resultat.pire); assert.equal(s.resultat.lignes[v.id].gain, Math.min(...l.map((x) => x[1].gain))); } }
  for (let i = 1; i < f.classement.length; i++) { const a = f.classement[i - 1], b = f.classement[i]; assert.ok(a.pos >= b.pos && a.place <= b.place, 'le classement suit les kilos'); }
}

test('à trois avec une IA : tous naissent, choisissent et crient en même temps, sans un vote, puis le monstre revient changé la soirée suivante', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'doigt', adulte), c = await telephone('Trois', 'bon', { majeur: true }), tous = [a, b, c]; await reunir(a, b, c); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', alcool: true }); await a.agir({ type: 'demarrer' });
  for (const q of ['face', 'cri']) { await a.jusqua((s) => s.phase === q, q); await a.agir({ type: 'pause' }); const p = await a.jusqua((s) => s.pause, 'pause'); assert.ok([q, 'cri', 'verdict'].includes(p.phase), 'la pause prend tout de suite, pas à la fin : ' + p.phase); await dors(250); assert.equal(a.etat.salon.cle, p.cle, 'la pause fige tout'); await a.agir({ type: 'pause' }); await a.jusqua((s) => !s.pause, 'reprise'); }
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); verifier(a, f); assert.equal(a.verdicts.length, assauts(4, 'courte')); assert.equal(a.bilans.length, manches(4, 'courte')); assert.deepEqual([...new Set(a.phases)].sort(), ['attente', 'atelier', 'parade', 'choix', 'face', 'cri', 'verdict', 'bilan', 'mutation', 'fin'].sort(), 'aucun moment pour voter, ni pour attendre son tour');
  for (const t of tous) { assert.ok(t.cris.length >= assauts(4, 'courte'), 'chacun crie à chaque assaut'); assert.ok(t.cris.every((s) => s.assaut.proies[t.id] !== undefined)); } for (const s of a.verdicts) { assert.equal(Object.keys(s.assaut.notes).length, 4); for (const t of tous) assert.ok(s.assaut.notes[t.id].note > 0, 'le cri de chacun est mesuré'); for (const x of s.assaut.combats) if (x.g !== null) assert.ok(s.assaut.notes[x.g].juste > s.assaut.notes[x.p].juste, 'seule la ressemblance décide'); }
  const J = (s, t) => s.joueurs.find((j) => j.id === t.id); assert.equal(new Set(f.joueurs.map((j) => j.monstre.nom)).size, 4);
  await a.agir({ type: 'rejouer' }); const s = await a.jusqua((x) => x.phase === 'attente' && x.moi, 'attente'), m = s.moi.monstres; assert.equal(m.length, 1); assert.equal(m[0].soirees, 1); assert.equal(m[0].mutations.length, 1); assert.equal(m[0].nom, J(f, a).monstre.nom);
  a.prendre = m[0].id; a.phases = []; a.bilans = []; a.verdicts = []; await a.agir({ type: 'demarrer' }); const r = await a.jusqua((x) => x.phase === 'parade', 'parade'); assert.equal(r.parade.ordre.find((x) => x.id === a.id).retour, true); const g = await a.jusqua((x) => x.phase === 'choix', 'choix'); assert.equal(J(g, a).pos, DEPART, 'il pèse cent kilos, comme les autres'); assert.equal(J(g, a).monstre.soirees, 1);
  verifier(a, await a.jusqua((x) => x.phase === 'fin', 'fin 2', 90000)); await a.agir({ type: 'rejouer' }); const z = await a.jusqua((x) => x.phase === 'attente' && x.moi, 'attente 2'); assert.equal(z.moi.monstres.length, 1); assert.equal(z.moi.monstres[0].soirees, 2); assert.equal(z.moi.monstres[0].mutations.length, 2); const h = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(h.historique[0].jeu, 'criaturas'); propre(a, b, c);
});
test('à deux, dont un qui n’ose jamais : il reçoit un monstre, son silence vaut zéro, et la partie va au bout sans rien choisir', { timeout: 120000 }, async () => {
  const a = await telephone('Bavard'), b = await telephone('Timide', 'muet'); await reunir(a, b); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); verifier(a, f); assert.equal(f.classement[0].id, a.id); assert.ok(a.verdicts.length >= 3 && a.verdicts.every((s) => s.assaut.notes[b.id].note === 0 && s.assaut.notes[a.id].note > 0)); assert.ok(!a.phases.includes('choix'), 'à deux, la proie est toute trouvée'); assert.ok(f.classement[1].pos > 0, 'mangé, jamais éliminé'); propre(a, b);
});
test('un cri fini au moment où quelqu’un met en pause compte quand même, et un cri coupé a le temps d’être refait', { timeout: 60000 }, async () => {
  const de = G.De(5), a = await telephone('Pile', 'muet'), b = await telephone('Poil', 'muet'), crier = (t, c) => t.agir({ type: 'jeu', v: { a: 'cri', c: V.coder(c) } }); await reunir(a, b); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' });
  const reprendre = async () => { await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise'); }, figer = async (phase) => { for (;;) { await a.jusqua((s) => s.phase === phase, phase); await b.agir({ type: 'pause', v: true }); const s = await a.jusqua((x) => x.pause, 'pause'); if (s.phase === phase) return s; await reprendre(); } };
  let p = await figer('atelier'); for (const t of [a, b]) await crier(t, G.inventer(de)); await a.jusqua((s) => s.pause && s.joueurs.every((j) => j.ne), 'nés pendant la pause'); await reprendre();
  p = await figer('cri'); const n = a.verdicts.length; for (const t of [a, b]) await crier(t, V.decoder(p.assaut.modele)); const q = await a.jusqua((s) => s.assaut && s.assaut.envoyes.length === 2, 'reçus'); assert.ok(q.pause && q.cle === p.cle, 'la pause tient'); await dors(150); assert.equal(a.etat.salon.cle, p.cle); await reprendre();
  await a.jusqua(() => a.verdicts.length > n, 'verdict'); const v = a.verdicts[n]; for (const t of [a, b]) assert.ok(v.assaut.notes[t.id].note > 80, 'le cri compte'); propre(a, b);
  // Mis en pause à la dernière seconde, au milieu d'un cri : il reste de quoi le refaire. Si tout le monde a crié, rien à attendre.
  const modele = G.inventer(de), faux = (codes) => Object.assign(Object.create(Criaturas.prototype), { phase: 'cri', finA: Date.now() + 400, pause: null, suite() {}, change() {}, joueurs: [{ id: 1, connecte: true }, { id: 2, connecte: true }], monde: { a: { modele, codes }, j: [{ id: 1 }, { id: 2 }] } });
  const x = faux({ 1: 'a' }), y = faux({ 1: 'a', 2: 'b' }); x.basculerPause(); y.basculerPause(); assert.ok(x.vif() && x.pause.reste >= (4 + V.duree(modele)) * 1000); assert.ok(!y.vif() && y.pause.reste <= 400);
});
test('recommencer son bruit : un autre monstre à chaque fois, quatre essais, et personne ne voit celui des autres avant la parade', { timeout: 60000 }, async () => {
  const de = G.De(8), a = await telephone('Essai', 'muet'), b = await telephone('Autre', 'muet'), cri = () => a.agir({ type: 'jeu', v: { a: 'cri', c: V.coder(G.inventer(de)) } }); await reunir(a, b); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'atelier', 'atelier');
  const serveurLent = async (n) => a.jusqua((s) => s.phase !== 'atelier' || s.moi.essais === ESSAIS - n, 'essai ' + n); let s; for (let i = 1; i <= ESSAIS; i++) { await cri(); s = await serveurLent(i); if (s.phase !== 'atelier') break; assert.ok(s.joueurs.find((j) => j.id === a.id).monstre); assert.ok(!b.etat.salon.joueurs.find((j) => j.id === a.id).monstre); if (i < ESSAIS) await a.agir({ type: 'jeu', v: { a: 'refaire' } }); }
  assert.equal(b.tricheurs, 0); propre(a, b);
});
test('à dix : un départ, une coupure, un retardataire, des actions absurdes, et la table au complet', { timeout: 120000 }, async () => {
  const a = await telephone('Prems'), b = await telephone('Bis'), x = await telephone('Sot', 'sot'), d = await telephone('Tard'), plus = []; for (const n of ['Quatre', 'Cinq', 'Six', 'Sept']) plus.push(await telephone(n, n === 'Six' ? 'doigt' : 'bon')); const id = await reunir(a, b, x, ...plus); for (let i = 0; i < 2; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'choix', 'choix');
  await d.agir({ type: 'rejoindre', salon: id }); await a.jusqua((s) => s.joueurs.length === 10, 'dix'); await poster('/api/action', { type: 'bot' }, a.jeton, 400); assert.equal(a.etat.salon.joueurs.find((j) => j.id === d.id).monstre, null, 'le retardataire regarde'); b.parti = true; await b.agir({ type: 'quitter' }); const coupe = plus.pop(); coupe.fermer(); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); for (let i = 1; i < f.classement.length; i++) assert.ok(f.classement[i - 1].pos >= f.classement[i].pos); assert.equal(f.classement.at(-1).id, d.id); assert.equal(f.classement.length, 9);
  const der = a.verdicts.at(-1).assaut; assert.ok(der.notes[coupe.id].note > 0, 'le PC crie pour qui n’est plus là'); assert.equal(der.notes[x.id].note, 0, 'des bêtises ne valent rien'); assert.ok(a.verdicts.every((s) => Object.values(s.assaut.proies).every((p) => s.joueurs.some((j) => j.id === p)))); propre(a, x, d, ...plus);
});
test('le bestiaire garde six monstres, et jette ce qu’une vieille version aurait abîmé', () => {
  const de = G.De(4), faux = Object.assign(Object.create(Criaturas.prototype), {}), j = { profil: { criaturas: { parties: 0, victoires: 0, monstres: [{ id: 'casse', genes: { famille: 'rien' }, cri: 'x' }] } } }; assert.equal(faux.bestiaire(j).length, 0);
  for (let i = 0; i < 9; i++) { const c = G.inventer(de); j.bete = { id: 'm' + i, genes: G.naitre(c), cri: c, code: V.coder(c) }; faux.ranger(j).vu = i + 1; } assert.equal(faux.dossier(j).monstres.length, GARDE); assert.ok(faux.dossier(j).monstres.some((m) => m.id === 'm8') && !faux.dossier(j).monstres.some((m) => m.id === 'm0'));
});
