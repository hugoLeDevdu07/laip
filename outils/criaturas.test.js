// Criaturas : le bruit et ses gènes, la note de ressemblance, l'équilibre des bruits, des mises et des vieux monstres, les treize familles, puis des soirées entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AU_DOIGT, attaques, DEPART, EGAL, FINALE, MIETTES, moities, Monde, PART, PLAFOND, refaire, registre } from '../lib/criaturas-monde.js';
import { Criaturas, GARDE } from '../lib/criaturas.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, dors = (ms) => new Promise((o) => setTimeout(o, ms)), moy = (l) => l.reduce((a, b) => a + b, 0) / l.length, lire = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), BRUITS = Object.keys(G.BRUITS);
const table = (n, de = G.De(7), o = {}) => new Monde({ alea: de, joueurs: Array.from({ length: n }, (_, i) => { const cri = G.inventer(de, BRUITS[i % BRUITS.length]); return { id: i + 1, monstre: { cri, genes: G.naitre(cri), nom: 'M' + i }, maladresse: 1 }; }), ...o }), pese = (m) => m.j.reduce((s, x) => s + x.masse, 0);
// Une partie entière entre joueurs IA de même adresse. f : la maladresse de chacun ; mise : une façon de choisir, ou rien.
function partie(m, de, f = () => 1) { do { m.ouvrir(); for (const id of m.qui) m.auto(id, de()); for (const d of m.fermer()) { for (const id of [d.a, d.b]) m.noter(d, id, refaire(d.modele, f(id) * Math.exp((de() + de() + de() - 1.5) * 0.8), de)); const votes = {}; for (const x of m.j) if (x.id !== d.a && x.id !== d.b) votes[x.id] = de() < 0.5 ? d.a : d.b; m.juger(d, votes); } } while (m.suivante()); return m; }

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
test('le poids de l’arène ne change jamais, personne ne disparaît, et les gains suivent les notes', () => {
  for (let k = 0; k < 40; k++) { const de = G.De(100 + k), n = 2 + k % 9, m = table(n, de); do { m.ouvrir(); for (const id of m.qui) m.auto(id, de()); const D = m.fermer(); assert.equal(D.length, m.qui.length); for (const d of D) { for (const id of [d.a, d.b]) m.noter(d, id, refaire(d.modele, 1.2, de)); const a = m.de_(d.a).masse, b = m.de_(d.b).masse, i = m.juger(d, {}); if (!i.gagnant) continue; assert.equal(i.gagnant, d.notes[d.a].note > d.notes[d.b].note ? d.a : d.b, 'le meilleur cri mord'); assert.ok(i.kilos <= Math.ceil(PLAFOND * Math.min(a, b))); } assert.ok(Math.abs(pese(m) - n * DEPART) < 0.6); assert.ok(m.j.every((x) => x.masse > 0)); } while (m.suivante()); assert.ok(m.j.every((x) => x.attaques === attaques(n, 'normale')), 'tout le monde attaque autant'); }
});
test('la mise : plus on imite mieux que l’autre, plus on mange ; sous deux points c’est le public ; les miettes sortent de la bouchée', () => {
  const m = table(4); assert.ok(Math.abs(m.part(0, 1) - PART.mini) < 1e-9); assert.ok(Math.abs(m.part(PART.plein, 1) - PART.maxi) < 1e-9); assert.equal(m.part(100, 9), PLAFOND); for (let e = 1; e < 60; e++) assert.ok(m.part(e, 1) >= m.part(e - 1, 1));
  const duel = (na, nb, votes, fois = 1) => { const x = table(5), d = { a: 1, b: 2, fois, notes: { 1: { note: na }, 2: { note: nb } } }; return [x.juger(d, votes), x]; };
  let [i, x] = duel(80, 80 - EGAL + 1, { 3: 2, 4: 2, 5: 1 }); assert.equal(i.gagnant, 2); assert.ok(i.public); assert.deepEqual(i.justes, [3, 4]); assert.equal(Math.round(pese(x)), 500); [i] = duel(80, 80, { 3: 2, 4: 1 }); assert.equal(i.gagnant, null); [i] = duel(0, 0, { 3: 1 }); assert.equal(i.gagnant, null, 'deux silences ne se mordent pas');
  [i, x] = duel(90, 20, { 3: 1 }); assert.ok(i.miettes[3] <= MIETTES.maxi); assert.ok(Math.abs(x.de_(1).masse - (100 + i.kilos - i.miettes[3])) < 0.11); assert.ok(FINALE > 1 && AU_DOIGT < 1);
});
test('le nombre de manches a du sens : chacun attaque autant, et une soirée normale reste courte à toutes les tables', () => {
  for (let n = 2; n <= 10; n++) for (const l of ['courte', 'normale', 'longue']) { const m = table(n, G.De(n), { duree: l }), duels = attaques(n, l) * n; assert.equal(m.manches, attaques(n, l) * moities(n)); assert.ok(attaques(n, 'courte') <= attaques(n, 'normale') && attaques(n, 'normale') <= attaques(n, 'longue')); if (l === 'normale') assert.ok(duels >= 8 && duels <= 20, n + ' joueurs, ' + duels + ' duels'); }
});
test('équilibre : aucun bruit, aucune mise ni aucun vieux monstre ne vaut mieux qu’un autre, et l’adresse paie', () => {
  const de = G.De(77), gagnes = {}, vus = {}; for (let k = 0; k < 420; k++) { const l = Array.from({ length: 4 }, () => BRUITS[Math.floor(de() * BRUITS.length)]), m = partie(new Monde({ alea: de, joueurs: l.map((b, i) => { const cri = G.inventer(de, b); return { id: i + 1, monstre: { cri, genes: null, nom: '' }, maladresse: 1 }; }) }), de), g = m.classement()[0].id - 1; l.forEach((b, i) => { const t = V.traits(m.de_(i + 1).monstre.cri); for (const q of [t.hauteur < 0.4 ? 'grave' : t.hauteur > 0.6 ? 'aigu' : 'milieu', t.duree > 1.6 ? 'long' : 'court', t.saccades > 1 ? 'saccade' : 'lie', t.souffle > 0.4 ? 'souffle' : 'chante']) { vus[q] = (vus[q] || 0) + 1; if (i === g) gagnes[q] = (gagnes[q] || 0) + 1; } }); }
  for (const q of Object.keys(vus)) { const p = gagnes[q] / vus[q], marge = 3.2 * Math.sqrt(0.1875 / vus[q]) + 0.035; assert.ok(Math.abs(p - 0.25) < marge, `${q} gagne ${(p * 100).toFixed(1)} % (${vus[q]} fois)`); }
  let vieux = 0, bon = 0; const N = 200; for (let k = 0; k < N; k++) { let c = G.inventer(de); for (let s = 0; s < 10; s++) c = V.greffer(c, G.inventer(de), 0.3); const faire = (cri, f) => partie(new Monde({ alea: de, joueurs: [cri, 0, 0, 0].map((x, i) => ({ id: i + 1, monstre: { cri: x || G.inventer(de), genes: null, nom: '' }, maladresse: 1 })) }), de, f).classement()[0].id === 1; if (faire(c, () => 1)) vieux++; if (faire(null, (id) => (id === 1 ? 0.7 : 1.15))) bon++; }
  assert.ok(vieux / N > 0.13 && vieux / N < 0.38, 'dix soirées : ' + vieux / N); assert.ok(bon / N > 0.42, 'un joueur doué : ' + bon / N);
});

// ---------- la page ----------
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
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, mode, etat: null, erreur: null, phases: [], bilans: [], verdicts: [], tricheurs: 0, prendre: null }, coupe = new AbortController(), de = G.De(moi.id.length + pseudo.length * 7); let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti) t.erreur ||= x; }), geste = (v) => doux({ type: 'jeu', v }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const crier = (modele) => geste({ a: 'cri', c: V.coder(modele ? refaire(V.decoder(modele), 1, de) : G.inventer(de)), ...(t.mode === 'doigt' ? { doigt: true } : {}) });
  const etat = (s) => {
    const k = [s.phase, s.cle, s.naissance && s.naissance.etape].join(); if (s.duel && ['cri', 'echo', 'vote'].includes(s.phase) && (s.duel.notes || s.duel.issue || s.duel.voix)) t.tricheurs++; if (s.choix) assert.ok(s.choix.faits.every((x) => s.joueurs.some((j) => j.id === x)), 'qui a choisi se reconnaît'); if (s.phase === 'verdict') assert.ok(s.duel.issue.justes.every((x) => s.joueurs.some((j) => j.id === x))); if (k === fait || s.pause) return; fait = k; t.phases.push(s.phase); if (s.phase === 'bilan') t.bilans.push(s); if (s.phase === 'verdict') t.verdicts.push(s); if (!s.moi) return;
    if (t.mode === 'sot') { for (const v of [{ a: 'cri', c: 'rien' }, { a: 'cri', c: 4 }, { a: 'choix', cible: t.id, forme: 'normal' }, { a: 'choix', cible: '__proto__', forme: 'constructor' }, { a: 'vote', pour: 'x' }, { a: 'flux', d: '<b>', n: 0 }, 'cri', null, [], { a: 'prendre', m: {} }, { a: 'garder' }, { a: 'refaire' }]) geste(v); }
    if (s.phase === 'atelier') { if (t.prendre) geste({ a: 'prendre', m: t.prendre }); doux({ type: 'pret' }); } if (['bilan', 'mutation'].includes(s.phase)) { if (s.offre && s.offre.id === t.id) { const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); return doux({ type: 'offrir', cible: c.id }).then(() => doux({ type: 'pret' })); } doux({ type: 'pret' }); }
    if (t.mode === 'sot' || t.mode === 'muet') return; if (s.phase === 'naissance' && s.naissance.id === t.id && s.naissance.etape === 'bruit' && !s.naissance.cri) crier(); if (s.phase === 'choix' && s.choix.cartes) { const l = s.joueurs.filter((j) => j.id !== t.id && j.monstre && s.choix.visees[j.id] < s.choix.limite); if (l.length) geste({ a: 'choix', cible: l[Math.floor(de() * l.length)].id, forme: s.choix.cartes[Math.floor(de() * s.choix.cartes.length)] }); }
    if (['cri', 'echo'].includes(s.phase) && s.duel.tour === t.id) crier(s.duel.modele); if (s.phase === 'vote' && s.duel.jures.includes(t.id)) geste({ a: 'vote', pour: de() < 0.5 ? s.duel.a : s.duel.b });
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

test('à trois avec une IA : naissances, duels, votes, mutations, puis la soirée suivante où le monstre revient changé', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'doigt', adulte), c = await telephone('Trois', 'bon', { majeur: true }); await reunir(a, b, c); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', alcool: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'face', 'premier duel'); await a.agir({ type: 'pause' }); const p = await a.jusqua((s) => s.pause, 'pause'); assert.equal(p.phase, 'face', 'la pause prend tout de suite, pas à la fin'); await dors(250); assert.equal(a.etat.salon.cle, p.cle, 'la pause fige tout'); await a.agir({ type: 'pause' });
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); verifier(a, f); assert.equal(a.bilans.length, attaques(4, 'courte')); for (const q of ['atelier', 'naissance', 'choix', 'face', 'cri', 'echo', 'vote', 'verdict', 'mutation']) assert.ok(a.phases.includes(q), q); const J = (s, t) => s.joueurs.find((j) => j.id === t.id); assert.equal(new Set(f.joueurs.map((j) => j.monstre.nom)).size, 4);
  await a.agir({ type: 'rejouer' }); const s = await a.jusqua((x) => x.phase === 'attente' && x.moi, 'attente'), m = s.moi.monstres; assert.equal(m.length, 1); assert.equal(m[0].soirees, 1); assert.equal(m[0].mutations.length, 1); assert.equal(m[0].nom, J(f, a).monstre.nom);
  a.prendre = m[0].id; a.phases = []; a.bilans = []; a.verdicts = []; await a.agir({ type: 'demarrer' }); const r = await a.jusqua((x) => x.phase === 'naissance' && x.naissance.etape === 'retour', 'retour'); assert.equal(r.naissance.id, a.id); const g = await a.jusqua((x) => x.phase === 'choix', 'choix'); assert.equal(J(g, a).pos, DEPART, 'il pèse cent kilos, comme les autres'); assert.equal(J(g, a).monstre.soirees, 1);
  verifier(a, await a.jusqua((x) => x.phase === 'fin', 'fin 2', 90000)); await a.agir({ type: 'rejouer' }); const z = await a.jusqua((x) => x.phase === 'attente' && x.moi, 'attente 2'); assert.equal(z.moi.monstres.length, 1); assert.equal(z.moi.monstres[0].soirees, 2); assert.equal(z.moi.monstres[0].mutations.length, 2); const h = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(h.historique[0].jeu, 'criaturas'); propre(a, b, c);
});
test('à deux, dont un qui n’ose jamais : il reçoit un monstre, son silence vaut zéro, et la partie va au bout', { timeout: 120000 }, async () => {
  const a = await telephone('Bavard'), b = await telephone('Timide', 'muet'); await reunir(a, b); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); verifier(a, f); assert.equal(f.classement[0].id, a.id); assert.ok(a.verdicts.every((s) => s.duel.notes[b.id].note === 0)); assert.ok(f.classement[1].pos > 0, 'mangé, jamais éliminé'); propre(a, b);
});
test('à dix : un départ, un retour, un retardataire, des actions absurdes, et la table au complet', { timeout: 120000 }, async () => {
  const a = await telephone('Prems'), b = await telephone('Bis'), x = await telephone('Sot', 'sot'), d = await telephone('Tard'), plus = []; for (const n of ['Quatre', 'Cinq', 'Six', 'Sept']) plus.push(await telephone(n, n === 'Six' ? 'doigt' : 'bon')); const id = await reunir(a, b, x, ...plus); for (let i = 0; i < 2; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'choix', 'choix');
  await d.agir({ type: 'rejoindre', salon: id }); await a.jusqua((s) => s.joueurs.length === 10, 'dix'); await poster('/api/action', { type: 'bot' }, a.jeton, 400); assert.equal(a.etat.salon.joueurs.find((j) => j.id === d.id).monstre, null, 'le retardataire regarde'); b.parti = true; await b.agir({ type: 'quitter' }); const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 90000); for (let i = 1; i < f.classement.length; i++) assert.ok(f.classement[i - 1].pos >= f.classement[i].pos); assert.equal(f.classement.at(-1).id, d.id); assert.equal(f.classement.length, 9); propre(a, x, d, ...plus);
});
test('le bestiaire garde six monstres, et jette ce qu’une vieille version aurait abîmé', () => {
  const de = G.De(4), faux = Object.assign(Object.create(Criaturas.prototype), {}), j = { profil: { criaturas: { parties: 0, victoires: 0, monstres: [{ id: 'casse', genes: { famille: 'rien' }, cri: 'x' }] } } }; assert.equal(faux.bestiaire(j).length, 0);
  for (let i = 0; i < 9; i++) { const c = G.inventer(de); j.bete = { id: 'm' + i, genes: G.naitre(c), cri: c, code: V.coder(c) }; faux.ranger(j).vu = i + 1; } assert.equal(faux.dossier(j).monstres.length, GARDE); assert.ok(faux.dossier(j).monstres.some((m) => m.id === 'm8') && !faux.dossier(j).monstres.some((m) => m.id === 'm0'));
});
