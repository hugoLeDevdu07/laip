// Le Dernier Wagon : le train partagé, la course, les coups, les dangers, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { COFFRE, COUP, COUPE, COURSE, CRU, INSPECTEUR, Monde, note, OBJETS } from '../lib/wagon-monde.js';
import { FOIS } from '../lib/wagon.js';
import { nuit } from './wagon-mesures.js';

const P = globalThis.WagonTrain, L = P.LONG, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
// Une nuit calme : personne ne joue tout seul, ni danger, ni inspecteur, ni butin, ni horaire.
function calme(n = 2, lieu = 0) { const m = new Monde({ lieu, graine: 7, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => false })), hasard: suite(11) }); m.dangers = []; m.coupes = []; m.crus = []; m.butin = []; m.prochainButin = m.prochainObjet = m.flic.retour = 1e9; m.nuit.dirigeables = []; m.coffres = []; m.g.forEach((g, i) => { g.x = 20 + i * 2; }); return m; }
const tourner = (m, s) => { for (let i = 0; i < Math.round(s / 0.05); i++) m.pas(0.05); }, vu = (m, q) => m.ev.filter((e) => e[0] === q).length;

test('nuit : la même pour tous, chaque échéance laisse le temps, il reste toujours deux wagons', () => {
  for (let g = 1; g < 200; g++) for (const n of [2, 5, 6, 8]) for (const lieu of [0, 1, 2]) for (const e of [0.75, 1, 1.25]) {
    const N = P.nuit(g, lieu, n, e); assert.deepEqual(N, P.nuit(g, lieu, n, e)); assert.equal(new Set(N.wagons.map((w) => w.salon)).size, N.N); assert.equal(N.wagons.filter((w) => w.coffre).length, 2); assert.equal(N.coupes.length, N.N - 2); assert.equal(N.dirigeables.length, 5);
    for (const [a, b] of N.dirigeables) { assert.ok(b - a >= 5, 'de quoi verser un sac plein'); assert.ok(!N.coupes.some((c) => c > a && c < b), 'aucun wagon ne lâche pendant que l’on verse'); for (const d of N.dangers) if (d.q === 'tunnel') assert.ok(d.t < a || d.t > b, 'jamais de tunnel sous le dirigeable'); } assert.ok(N.dangers.every((d) => P.LIEUX[lieu].dangers.includes(d.q))); assert.equal(N.duree, 100 * e);
  }
});
test('bousculer : la moitié du sac tombe, rien ne se crée, l’abri protège, rater coûte, on peut contrer', () => {
  const poser = (sa, sb, d = 2) => { const m = calme(), [a, b] = m.g; a.x = 20; b.x = 20 + d; a.dir = 1; b.dir = -1; a.sac = sa; b.sac = sb; return [m, a, b]; };
  let [m, a, b] = poser(1, 6); m.frapper(a); tourner(m, 0.3); assert.equal(vu(m, 'choc'), 1); assert.equal(b.sac, 3); assert.equal(m.butin.length, 3); assert.ok(b.sonne > 0 && b.abri > 0); m.frapper(a); assert.equal(vu(m, 'elan'), 1, 'il faut attendre'); assert.ok(COUP.attente > COUP.sonne, 'l’autre a le temps de se relever');
  [m, a, b] = poser(1, 6, 6); m.frapper(a); tourner(m, 0.3); assert.equal(vu(m, 'loupe'), 1); assert.ok(a.sonne > 0); [m, a, b] = poser(1, 6); b.bas = true; m.diriger(b, 0, -1); m.frapper(a); tourner(m, 0.3); assert.equal(vu(m, 'pare'), 1); assert.equal(b.sac, 6);
  [m, a, b] = poser(2, 6); m.frapper(a); m.frapper(b); tourner(m, 0.3); assert.equal(vu(m, 'contre'), 1); assert.deepEqual([a.sac, b.sac], [2, 6]); [m, a, b] = poser(1, 10); a.x = 8; b.x = 0.6; a.x = 2.4; a.dir = -1; a.e = b.e = 1; m.frapper(a); tourner(m, 1); assert.equal(vu(m, 'tombe'), 1, 'par-dessus bord'); assert.equal(b.sac, 0); tourner(m, COUPE.retour + 1.5); assert.equal(b.hors, 0); assert.equal(b.e, 1);
});
test('monter, sauter, se cacher : le manche fait ce qu’il dit, et l’on ne se cache pas toute la nuit', () => {
  const m = calme(), g = m.g[0]; g.x = 21.5; m.diriger(g, 0, 1); tourner(m, 1); assert.equal(g.e, 1, 'en haut : il file à l’échelle et monte'); assert.equal(g.haut, 0, 'garder le manche en haut ne fait pas sauter'); m.diriger(g, 0, 0); tourner(m, 0.1); m.diriger(g, 0, 1); tourner(m, 0.3); assert.ok(g.haut > 1); m.diriger(g, 0, 0); tourner(m, 1); assert.equal(g.haut, 0);
  g.x = 22; m.diriger(g, 0, -1); tourner(m, 1); assert.ok(g.bas); tourner(m, COURSE.souffle); let bas = 0; for (let i = 0; i < 200; i++) { m.pas(0.05); bas += g.bas; } assert.ok(bas < 100, 'il faut souffler'); g.x = 20.1; m.diriger(g, 0, 0); tourner(m, 0.1); m.diriger(g, 0, -1); tourner(m, 0.6); assert.equal(g.e, 0, 'près de la trappe, on redescend');
});
test('dirigeable : seul ce qui est versé compte, sur le toit, debout, et la bouteille vaut six', () => {
  const m = calme(3), [a, b, c] = m.g; m.nuit.dirigeables = [[4, 12]]; tourner(m, 2); const x = m.ballon.x; [a, b, c].forEach((g) => { g.x = x; g.sac = 10; g.e = 1; }); b.e = 0; b.x = x - 2; c.cru = true; c.sac = 0; tourner(m, 1.5); assert.equal(note(a), 0, 'pas avant qu’il soit là'); tourner(m, 3.2); assert.equal(note(a), 10); assert.equal(a.sac, 0); assert.equal(note(b), 0); assert.equal(note(c), CRU.valeur);
});
test('dangers : chacun est prévenu, et le bon geste sauve à chaque fois', () => {
  const essai = (q, geste, e = 1) => { const m = calme(1, 2), g = m.g[0]; g.e = e; g.sac = 6; g.x = 22; m.dangers = [{ t: 4, q }]; let averti = 0; for (let i = 0; i < 220; i++) { if (m.danger && !averti) averti = m.t; if (geste && m.danger) geste(m, g); m.pas(0.05); } assert.ok(4 - averti >= 1.9, 'prévenu ' + q); return vu(m, 'valse'); };
  for (const q of ['tunnel', 'frein', 'vague']) assert.equal(essai(q), 1, q + ' frappe qui ne fait rien'); assert.equal(essai('tunnel', null, 0), 0); assert.equal(essai('vague', null, 0), 0); assert.equal(essai('frein', null, 0), 1, 'le frein secoue aussi les wagons');
  assert.equal(essai('tunnel', (m, g) => m.diriger(g, 0, m.danger.t > 0.3 ? -1 : 0)), 0); assert.equal(essai('frein', (m, g) => m.diriger(g, 0, m.danger.t > -0.6 ? -1 : 0)), 0); assert.equal(essai('vague', (m, g) => m.diriger(g, 0, m.danger.t > 0 && m.danger.x - g.x < 4.5 ? 1 : 0)), 0);
});
test('levier, coffre et inspecteur : décrocher emporte, forcer demande du temps, se faire prendre coûte la moitié', () => {
  let m = calme(3), [a, b, c] = m.g; m.coupes = [60]; tourner(m, COUPE.repos + 0.2); a.x = 8.6; b.x = 5; b.sac = 8; c.x = 30; m.tenir(a, true); tourner(m, COUPE.levier - 0.2); assert.equal(m.queue, 0); tourner(m, 0.3); assert.equal(m.queue, 1); assert.ok(b.hors > 0 && b.sac === 0); assert.equal(note(a), COUPE.prime); assert.equal(c.hors, 0); m.coupes = [70]; assert.ok(!m.levierPret(), 'pas deux de suite');
  m = calme(); [a] = m.g; m.coffres = [{ k: 2, x: 20, pv: COFFRE.coups, ferme: 0 }]; let t = 0; while (!m.coffres[0].ferme && t < 10) { m.taper(a, 6); m.pas(0.05); t += 0.05; } assert.ok(t > 1.4 && t < 3, 'une main folle ne va pas plus vite : ' + t); assert.equal(m.butin.length + a.sac + m.g[1].sac, COFFRE.valeur);
  m = calme(); [a, b] = m.g; m.flic.retour = 0; a.x = 34; a.sac = 9; b.x = 5; tourner(m, 3); assert.equal(vu(m, 'arrete'), 1); assert.equal(a.sac, 4); m = calme(); [a, b] = m.g; m.flic.retour = 0; a.x = 34; a.sac = 9; b.x = 5; m.diriger(a, 0, -1); tourner(m, 2.2); assert.equal(vu(m, 'arrete'), 0, 'dans une malle, il ne voit rien'); assert.ok(INSPECTEUR.course < COURSE.vite, 'sac léger, on le sème');
});
test('moteur : des gestes au hasard ne cassent jamais rien', () => {
  for (let k = 1; k < 25; k++) {
    const h = suite(k * 7919), n = 1 + (k % 8), m = new Monde({ lieu: k % 3, echelle: 0.75, hasard: h, graine: k, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => id % 2 === 1 })) }); let t = 0;
    while (!m.fini && t < 200) { t += 0.05; const g = m.g[Math.floor(h() * n)]; switch (Math.floor(h() * 7)) { case 0: m.diriger(g, h() * 4 - 2, h() * 4 - 2); break; case 1: m.frapper(g); break; case 2: g.objet ||= OBJETS[Math.floor(h() * 5)]; m.utiliser(g); break; case 3: m.taper(g, h() < 0.1 ? 1e9 : 3); break; case 4: m.tenir(g, h() < 0.7); break; case 5: m.diriger(g, NaN, 'x'); m.taper(g, NaN); break; default: } m.pas(0.05); m.ev = [];
      for (const x of m.g) assert.ok(Number.isFinite(x.x + x.haut + x.vx) && x.sac >= 0 && x.sac <= P.SAC && x.banque >= 0 && (x.hors > 0 || (x.x >= m.debut - 0.01 && x.x <= m.fond)), JSON.stringify(x)); assert.ok(m.butin.every((b) => Number.isFinite(b.x) && b.x >= m.debut - 0.01)); assert.ok(m.butin.length < 90); }
    assert.ok(m.fini); assert.equal(m.queue, m.N - 2);
  }
});
test('joueurs IA : comme dans une vraie partie, avec leurs identifiants négatifs, tous hissent du butin', () => {
  for (let k = 0; k < 9; k++) { const m = new Monde({ lieu: k % 3, echelle: 0.75, hasard: suite(k * 97 + 3), joueurs: [-1, -2, -3, -4, -5, -6].map((id) => ({ id, niveau: 0.4 })) }); while (!m.fini) m.pas(0.05); for (const g of m.g) assert.ok(note(g) >= 6, 'raton ' + g.id + ' : ' + note(g)); }
});
test('équilibre : l’adroit gagne plus souvent, aucun siège n’est avantagé, aucun objet n’est un piège ni un ticket gagnant', () => {
  const N = 90; let fort = 0; const siege = [0, 0, 0, 0]; for (let i = 0; i < N; i++) { const h = suite(i * 31 + 5), v = Array(4).fill(0.35); v[i % 4] = 0.9; const x = nuit(v, i % 3, { hasard: h }).g.map(note); fort += x[i % 4] === Math.max(...x); nuit(Array(4).fill(0.5), i % 3, { hasard: h }).g.forEach((g, j) => { siege[j] += note(g); }); }
  const e = Math.max(...siege) / Math.min(...siege); console.log('habile parmi 3 moyens', fort, '/', N, ', sièges', siege.map((x) => (x / N).toFixed(1)).join(' ')); assert.ok(fort / N > 0.33, 'le hasard donnerait 0,25'); assert.ok(e < 1.2, 'sièges'); assert.deepEqual(FOIS, [1, 1, 2]);
});

// ---------- réseau ----------
const PORT = 37800 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-wa-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' conduit, livre et joue les épreuves, 'muet' ne touche à rien. Tous sont prêts.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: new Map(), offres: 0, ev: {} }, coupe = new AbortController(); let fait = '', n = 0, tour = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { if (s.phase === 'decompte') t.depart = s.monde; if (s.phase === 'arret' && s.monde.essai) t.repete = s.monde; if (s.phase === 'bilan') { t.bilans.set(s.manche, s); if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } } const k = s.phase + s.manche; if (k === fait || s.pause || t.lent) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); };
  const jouer = (m) => {
    t.trame = m; for (const e of m.ev) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || s.phase !== 'jeu' || ++tour % 2) return; const i = s.monde.ratons.indexOf(t.id), j = m.j[i]; if (!j) return; const v = (x) => doux({ type: 'jeu', v: x }), x = j[0] / 100;
    if (m.d && j[4] && m.q * 8 < m.d[1] / 10) return void (j[2] ? v({ n: ++n, x: Math.abs(m.d[1] / 10 - x) < 1.5 ? 0 : Math.sign(m.d[1] / 10 - x), y: 0 }) : v({ n: ++n, x: 0, y: 1 }));
    if (j[2]) { const e = Math.floor(x / 8) * 8 + 4; return void v({ n: ++n, x: Math.abs(e - x) < 0.7 ? 0 : Math.sign(e - x), y: Math.abs(e - x) < 0.7 ? -1 : 0 }); }
    let but = null; for (let k = 0; k < m.b.length; k += 4) { const bx = m.b[k + 1] / 10; if (m.b[k + 2] === 0 && bx > (m.q + 1) * 8 && (!but || Math.abs(bx - x) < Math.abs(but - x))) but = bx; } if (but !== null) v({ n: ++n, x: Math.sign(but - x), y: 0 }); if (tour % 40 === 0) { v({ b: 1 }); v({ o: 1 }); v({ k: 3 }); }
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'wagon' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Le classement affiché, les points et la somme de la partie disent la même chose.
function verifier(t, fin) { const total = {}; for (const s of t.bilans.values()) { const l = Object.entries(s.resultat.lignes).filter(([, x]) => !x.neutre).sort((a, b) => a[1].place - b[1].place); for (let i = 1; i < l.length; i++) { assert.ok(l[i - 1][1].points >= l[i][1].points, 'les gains suivent le classement'); assert.ok(l[i - 1][1].score >= l[i][1].score, 'le classement suit le butin hissé'); } if (l[0][1].points) assert.ok(Math.abs(moy(l.map((x) => x[1].points)) - 2 * s.resultat.fois) < 0.12 * s.resultat.fois, 'deux points en moyenne'); for (const [id, x] of l) total[id] = Math.round(((total[id] || 0) + x.points) * 10) / 10; } for (const c of fin.classement) assert.equal(c.pos, total[c.id] || 0); }

test('à deux : trois nuits, la pause fige tout, un seul verre par nuit', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Actif', 'bon', adulte), b = await telephone('Absent', 'muet', adulte); await table(a, b); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(250); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t, reste = a.etat.salon.reste; await dors(700); assert.equal(a.trame.t, t, 'la nuit ne bouge plus'); assert.equal(a.etat.salon.reste, reste); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.deepEqual([...a.bilans.values()].map((s) => s.resultat.fois), [1, 1, 2]); for (const s of a.bilans.values()) assert.ok(s.verres.length <= 1 && s.offre === null); verifier(a, f); assert.equal(f.classement[0].nom, 'Actif'); assert.ok(a.ev.prend && a.ev.verse && a.ev.coupe === 9 && a.ev.laba === 15, JSON.stringify(a.ev));
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'wagon'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a, b);
});

test('répétition : tous l’ont réussie, elle s’arrête, ne compte pas, et ne revient plus', { timeout: 120000 }, async () => {
  const a = await telephone('Appris', 'bon'); await table(a); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', tours: 1 }); await a.agir({ type: 'demarrer' });
  const s = await a.jusqua((x) => x.phase === 'jeu', 'répétition'); assert.ok(s.monde.essai); await a.jusqua(() => a.repete, 'fin de la répétition'); const e = a.repete.trame; assert.ok(e.t < 50000 && e.j[a.repete.ratons.indexOf(a.id)][5] > 0, 'il a hissé une pièce'); assert.ok(e.q === 0 && e.c === -1 && !e.r && !e.f, 'rien ne menace');
  await a.jusqua(() => a.depart, 'la vraie nuit'); assert.equal(a.depart.essai, false); assert.equal(a.depart.graine, s.monde.graine, 'le même train'); assert.ok(a.depart.trame.j.every((j) => j[5] === 0 && j[4] === 0), 'tout repart de zéro'); await a.jusqua((x) => x.phase === 'fin', 'fin', 60000);
  await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); await a.agir({ type: 'demarrer' }); assert.equal((await a.jusqua((x) => x.phase === 'jeu', 'jeu')).monde.essai, false, 'il connaît déjà'); propre(a);
});
test('à huit : joueurs IA, un départ et un retour en pleine manche, un retardataire, une offre', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'muet', adulte), d = await telephone('Tard', 'bon'); const id = await table(a, b, c); for (let i = 0; i < 4; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', alcool: true, corse: true, niveau: 'doux' }); await a.agir({ type: 'demarrer' });
  const r = await a.jusqua((s) => s.phase === 'jeu', 'répétition'); assert.ok(r.monde.essai, 'trois débutants : la soirée commence par une répétition'); await a.jusqua((s) => s.phase === 'jeu' && !s.monde.essai, 'jeu'); const couleurs = a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur); assert.equal(new Set(couleurs).size, 4, 'chaque joueur IA a sa couleur'); await d.agir({ type: 'rejoindre', salon: id }); b.parti = true; /* un ordre peut croiser son départ */ await b.agir({ type: 'quitter' }); await b.agir({ type: 'rejoindre', salon: id }); await dors(100); b.parti = false; await a.jusqua((s) => s.joueurs.length === 8, 'huit autour de la table');
  await a.agir({ type: 'jeu', v: { n: 1, x: 'x' } }); await a.agir({ type: 'jeu', v: { h: 7, k: 1e9, b: null } }); await a.agir({ type: 'jeu', v: 'rien' });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.size, 3); assert.equal(f.classement.length, 8); assert.ok(a.bilans.get(1).resultat.lignes[d.id].neutre, 'le retardataire attend le départ suivant'); assert.ok(!a.bilans.get(2).resultat.lignes[d.id].neutre); propre(a, b, c, d);
});
