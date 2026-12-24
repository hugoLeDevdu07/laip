// Colosse : le géant et ses prises, le moteur, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { BRAISE, GIFLE, MAREE, Monde, note, OBJETS, POIGNE, REGNE, SECOUSSE } from '../lib/colosse-monde.js';
import { FOIS } from '../lib/colosse.js';
import { manche } from './colosse-mesures.js';

const K = globalThis.ColosseCorps, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
// Un monde calme : personne ne bouge tout seul, le géant non plus.
function calme(n = 2, colosse = 0) { const m = new Monde({ colosse, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => false })), hasard: suite(11) }); m.seul = 1e9; m.prochainObjet = 1e9; m.prochaineVague = m.prochaineBraise = 1e9; return m; }
const tourner = (m, s) => { for (let i = 0; i < Math.round(s / 0.05); i++) m.pas(0.05); };

test('géants : chaque prise tient à la peau, et toutes mènent à la couronne', () => {
  for (let c = 0; c < 3; c++) {
    const P = K.PRISES[c]; for (const p of P) if (p.i !== K.COURONNE) assert.notEqual(K.peau(c, p.x, p.y), null, `géant ${c}, prise ${p.i}`);
    const vus = new Set(P.filter((p) => p.i !== K.COURONNE && p.y <= 3.6).map((p) => p.i)); assert.ok(vus.size >= 4, 'des prises à portée du sol'); let l = [...vus], n = 0; while (l.length) { n++; const s = []; for (const i of l) for (const v of P[i].voisins) if (!vus.has(v)) { vus.add(v); s.push(v); } l = s; } assert.equal(vus.size, P.length, 'aucune prise isolée'); assert.ok(n >= 6 && n <= 12, 'de 6 à 12 bonds : ' + n);
    for (const z of [0, 1, 2]) assert.ok(P.filter((p) => p.zone === z).length >= 9, 'trois voies garnies');
  }
});

test('grimpe : glisser et lâcher fait bondir, le doigt posé retient, le doigt levé fatigue', () => {
  const m = calme(), g = m.g[0]; m.poser(g); m.orienter(g, 0, 1); m.lacher(g); tourner(m, 3); assert.equal(g.etat, 'prise', 'viser le haut depuis le sol mène toujours à une prise'); const p = g.poigne; tourner(m, 1); assert.ok(g.poigne < p, 'une main fatigue'); m.poser(g); const q = g.poigne; tourner(m, 1); assert.ok(g.poigne > q, 'cramponné, on souffle');
  m.lacher(g); assert.equal(g.etat, 'prise', 'un simple toucher ne fait pas sauter'); m.poser(g); m.orienter(g, NaN, 3); assert.equal(g.dy, 0); m.lancer('secousse', -1); tourner(m, SECOUSSE.prevenir + SECOUSSE.duree + 0.2); assert.equal(g.etat, 'prise', 'doigt posé, on tient');
  m.lacher(g); m.lancer('secousse', -1); tourner(m, SECOUSSE.prevenir + 0.2); assert.notEqual(g.etat, 'prise', 'doigt levé, on tombe');
});

test('gifle : la voie visée se vide, les autres tiennent ; une chute simple se rattrape, pas une gifle', () => {
  const m = calme(3), P = m.P, z = (k) => P.find((p) => p.zone === k && p.i !== K.COURONNE && p.y > 8).i; m.g.forEach((g, k) => { m.accrocher(g, z(k)); m.poser(g); }); m.lancer('gifle', 1); tourner(m, GIFLE.prevenir - 0.1); assert.equal(m.g[1].etat, 'prise', 'on a le temps de partir'); tourner(m, 0.3); assert.deepEqual(m.g.map((g) => g.etat), ['prise', 'chute', 'prise']); m.g[1].doigt = false; m.poser(m.g[1]); assert.equal(m.g[1].etat, 'chute');
  const g = m.g[0]; let ok = 0; for (const p of P.filter((x) => x.y > 8 && x.i !== K.COURONNE && !m.sur(x.i))) { m.accrocher(g, p.i); g.poigne = 80; m.tomber(g, 'pousse'); g.doigt = false; for (let i = 0; i < 40 && g.etat === 'chute' && g.y > 0; i++) { m.pas(0.05); g.doigt = false; m.poser(g); } ok += g.etat === 'prise'; } assert.ok(ok >= 8, 'on se rattrape souvent : ' + ok);
});

test('couronne : deux secondes d’abri, seize de règne au plus, et seul le roi commande', () => {
  const m = calme(2), [a, b] = m.g; m.couronner(a); assert.equal(m.ordonner(b, 1), false); tourner(m, 1); assert.equal(m.libre(K.COURONNE), false); tourner(m, 1.2); assert.equal(m.libre(K.COURONNE), true); assert.equal(m.ordonner(a, 1), true); assert.equal(m.ordonner(a, 'secousse'), false, 'un geste à la fois');
  tourner(m, REGNE.max); assert.equal(m.roi, null, 'le géant s’en lasse'); assert.ok(a.regne <= REGNE.max + 0.1); m.couronner(a); m.couronner(b); assert.equal(m.roi, b); assert.notEqual(a.etat, 'roi'); assert.equal(m.ordonner(b, '__proto__'), false);
});

test('objets : le grappin échange deux places, le tonneau dévale, la gnôle rend la poigne', () => {
  const m = calme(2), [a, b] = m.g, bas = m.P.find((p) => p.y > 4 && p.y < 7 && p.zone === 1).i, haut = m.P.find((p) => p.y > 10 && p.zone === 0).i; m.accrocher(a, bas); m.accrocher(b, haut); a.objet = 'grappin'; m.utiliser(a); assert.deepEqual([a.p, b.p, a.objet], [haut, bas, null]); assert.ok(a.poigne < 70, 'il coûte cher');
  a.poigne = 10; a.objet = 'gnole'; m.utiliser(a); assert.equal(a.poigne, 100); assert.ok(a.ivre > 0); a.objet = 'tonneau'; m.utiliser(a); assert.equal(m.tonneaux.length, 1); for (const g of m.g) g.doigt = true; tourner(m, 5); assert.equal(m.tonneaux.length, 0); m.utiliser(b); assert.equal(m.tonneaux.length, 0, 'les mains vides, rien');
});

test('marée et braise : prévenues à temps, et l’on s’en sort en faisant ce qui est écrit', () => {
  const m = calme(3, 1), P = m.P, l = P.filter((p) => p.y > 3 && p.y < MAREE.haut - 0.5); m.accrocher(m.g[0], l[0].i); m.poser(m.g[0]); m.accrocher(m.g[1], l[1].i); m.g[1].poigne = 90; m.prochaineVague = 0; tourner(m, MAREE.prevenir + MAREE.duree); assert.equal(m.g[0].etat, 'prise', 'cramponné, on tient'); assert.ok(m.g[1].chutes === 1, 'pendu, on part'); assert.notEqual(m.g[2].etat, 'sol', 'au sol, elle porte');
  const n = calme(1, 2), g = n.g[0]; n.accrocher(g, n.P.find((p) => p.y > 6 && p.zone === 1).i); n.poser(g); n.chaudes = { t: 0, l: [g.p] }; tourner(n, BRAISE.prevenir - 0.1); assert.equal(g.etat, 'prise'); tourner(n, 0.3); assert.notEqual(g.etat, 'prise');
});

test('moteur : des gestes au hasard ne cassent jamais rien', () => {
  for (let k = 1; k < 19; k++) {
    const h = suite(k * 7919), m = new Monde({ colosse: k % 3, duree: 30, hasard: h, joueurs: Array.from({ length: 1 + (k % 8) }, (_, id) => ({ id, ia: () => id % 2 === 1 })) });
    while (!m.fini) { const g = m.g[Math.floor(h() * m.g.length)]; switch (Math.floor(h() * 7)) { case 0: m.poser(g); break; case 1: m.orienter(g, h() * 4 - 2, h() * 4 - 2); break; case 2: m.lacher(g); break; case 3: m.utiliser(g); break; case 4: m.ordonner(g, [0, 1, 2, 'secousse', 7, null][Math.floor(h() * 6)]); break; case 5: m.coup(g); break; default: g.objet ||= OBJETS[Math.floor(h() * 3)]; } m.pas(0.05); m.ev = [];
      const pris = m.g.filter((x) => x.etat === 'prise').map((x) => x.p); assert.equal(new Set(pris).size, pris.length, 'une prise, une personne'); assert.ok(m.g.filter((x) => x.etat === 'roi').length <= 1); for (const x of m.g) assert.ok(Number.isFinite(x.x + x.y + x.poigne + x.regne) && x.y >= 0 && x.y < 25 && x.poigne >= 0 && x.poigne <= 100, JSON.stringify(x)); }
    assert.ok(moy(m.g.map((g) => g.regne)) * m.g.length <= 30.1, 'une seule couronne');
  }
});

test('équilibre : la couronne tourne, le meilleur gagne plus souvent, aucune voie ni aucun objet n’écrase le reste', () => {
  const N = 45; let t1 = [], regnes = 0, fort = 0; const voies = [0, 0, 0];
  for (let i = 0; i < N; i++) { let t = null; manche(Array(4).fill(0.55), i % 3, { ev: (e, m) => { if (e[0] === 'couronne') { t ??= m.t; regnes++; } } }); if (t !== null) t1.push(t); }
  for (let i = 0; i < N * 2; i++) { const v = Array(4).fill(0.35); v[i % 4] = 0.95; const x = manche(v, i % 3).g.map(note); fort += x[i % 4] === Math.max(...x); }
  for (let i = 0; i < N * 3; i++) manche(Array(3).fill(0.6), i % 3, { voies: [0, 1, 2] }).g.forEach((g, j) => { voies[j] += g.regne; });
  const v = voies.map((x) => x / moy(voies)); console.log('premier roi', moy(t1).toFixed(1), 's, règnes', (regnes / N).toFixed(1), ', habile parmi 3 moyens', fort, '/', N * 2, ', voies', v.map((x) => x.toFixed(2)).join(' ')); assert.ok(moy(t1) > 5 && moy(t1) < 20); assert.ok(regnes / N >= 4 && regnes / N < 14); assert.ok(fort / N / 2 > 0.38, 'le hasard donnerait 0,25'); assert.ok(v.every((x) => x > 0.75 && x < 1.25));
  const val = (o) => { let s = 0; const M = 70; for (let i = 0; i < M; i++) { let t = 0; s += manche(Array(4).fill(0.6), i % 3, { pas: (w) => { w.prochainObjet = 9; if (o && w.t > t) { t = w.t + 12; w.g[0].objet ||= o; } } }).g[0].regne; } return s / M; }, base = val(null); for (const o of OBJETS) { const x = val(o); console.log(o, x.toFixed(1), 'contre', base.toFixed(1)); assert.ok(x < base * 1.75 && x > base * 0.6, o); }
  assert.deepEqual(FOIS, [1, 1, 2]); assert.ok(POIGNE.bond + POIGNE.metre * 3.7 < 12);
});

// ---------- réseau ----------
const PORT = 31770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-cl-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' grimpe et règne, 'muet' ne touche à rien. Tous sont prêts.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: new Map(), offres: 0, ev: {} }, coupe = new AbortController(); let fait = '', n = 0, tour = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { if (s.phase === 'bilan') { t.bilans.set(s.manche, s); if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } } const k = s.phase + s.manche; if (k === fait || s.pause || t.lent) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); };
  const jouer = (m) => {
    t.trame = m; for (const e of m.ev) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu' || ++tour % 3) return; const j = m.j[s.monde.grimpeurs.indexOf(t.id)]; if (!j) return;
    if (j[0] === 4) return void doux({ type: 'jeu', v: m.w[1] || m.g ? { g: tour % 3 } : { s: 1 } }); if (m.g && m.g[0] === 2) return void doux({ type: 'jeu', v: { n: ++n, d: 1 } }); if (j[7]) doux({ type: 'jeu', v: { u: 1 } }); if (j[0] < 2) doux({ type: 'jeu', v: { n: ++n, l: [-j[1] / 1800, 0.85] } });
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'colosse' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Le classement affiché, les points et la somme de la partie disent la même chose.
function verifier(t, fin) { const total = {}; for (const s of t.bilans.values()) { const l = Object.entries(s.resultat.lignes).filter(([, x]) => !x.neutre).sort((a, b) => a[1].place - b[1].place); for (let i = 1; i < l.length; i++) { assert.ok(l[i - 1][1].points >= l[i][1].points, 'les gains suivent le classement'); assert.ok(l[i - 1][1].regne >= l[i][1].regne, 'le classement suit le règne'); } if (l[0][1].points) assert.ok(Math.abs(moy(l.map((x) => x[1].points)) - 2 * s.resultat.fois) < 0.12 * s.resultat.fois, 'deux points en moyenne'); for (const [id, x] of l) total[id] = Math.round(((total[id] || 0) + x.points) * 10) / 10; } for (const c of fin.classement) assert.equal(c.pos, total[c.id] || 0); }

test('image : un écran à 30 Hz garde ses effets, un appareil qui rame les perd', () => {
  const { Cadence } = runInNewContext(`${readFileSync(new URL('../public/colosse-dessin.js', import.meta.url), 'utf8')};ColosseDessin`, { ColosseCorps: K });
  // Quelques images pendant l'attente, puis trente secondes de jeu ; l'image numéro i dure ms(i) millisecondes.
  const baisse = (attente, ms) => { const c = Cadence(); let n = 0; for (let i = 0; i < 40; i++) c.voir(attente / 1000); for (let i = 0; i < 900; i++) { c.voir(ms(i) / 1000); if (c.lente(ms(i) / 1000)) n++; } return n; };
  const bouge = (i) => ((i * 7) % 5 - 2) * 0.6;
  assert.equal(baisse(33.3, (i) => 33.3 + bouge(i)), 0, 'écran à 30 Hz');
  assert.equal(baisse(33.3, (i) => (i % 300 < 4 ? 100 : i % 20 === 0 ? 66.6 : 33.3 + bouge(i))), 0, '30 Hz, avec la sculpture et des à-coups');
  assert.equal(baisse(16.7, (i) => (i % 300 < 4 ? 100 : 16.7)), 0, 'écran à 60 Hz');
  assert.ok(baisse(16.7, (i) => (i % 3 ? 33.3 : 50)) > 0, '60 Hz, 26 images par seconde');
  assert.ok(baisse(33.3, () => 66.6) > 0, '30 Hz, 15 images par seconde');
  assert.ok(baisse(100, () => 100) > 0, 'dix images par seconde');
});

test('à deux : trois géants, la pause fige tout, un seul verre par manche', { timeout: 90000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Actif', 'bon', adulte), b = await telephone('Absent', 'muet', adulte); await table(a, b); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(250); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t, reste = a.etat.salon.reste; await dors(700); assert.equal(a.trame.t, t, 'le géant ne bouge plus'); assert.equal(a.etat.salon.reste, reste); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin'); assert.equal(a.bilans.size, 3); assert.deepEqual([...a.bilans.values()].map((s) => s.resultat.fois), [1, 1, 2]); for (const s of a.bilans.values()) assert.ok(s.verres.length <= 1 && s.offre === null); verifier(a, f); assert.equal(f.classement[0].nom, 'Actif'); assert.ok(a.ev.couronne && a.ev.bond);
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'colosse'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a, b);
});

test('à huit : joueurs IA, un départ et un retour en pleine manche, un retardataire, une offre', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'muet', adulte), d = await telephone('Tard', 'bon'); const id = await table(a, b, c); for (let i = 0; i < 4; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true, niveau: 'doux' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); const couleurs = a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur); assert.equal(new Set(couleurs).size, 4, 'chaque joueur IA a sa couleur'); await d.agir({ type: 'rejoindre', salon: id }); b.parti = true; /* un ordre peut croiser son départ */ await b.agir({ type: 'quitter' }); await b.agir({ type: 'rejoindre', salon: id }); await dors(100); b.parti = false; await a.jusqua((s) => s.joueurs.length === 8, 'huit autour de la table');
  await a.agir({ type: 'jeu', v: { n: 1, l: ['x', null] } }); await a.agir({ type: 'jeu', v: { g: 9, k: 1e9 } }); await a.agir({ type: 'jeu', v: 'rien' });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.equal(f.classement.length, 8); assert.ok(a.bilans.get(1).resultat.lignes[d.id].neutre, 'le retardataire attend le géant suivant'); assert.ok(!a.bilans.get(2).resultat.lignes[d.id].neutre); propre(a, b, c, d);
});
