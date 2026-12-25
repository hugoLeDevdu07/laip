// La Coquille d'Or : l'île et ses chemins, ce que valent les dés, les règles du plateau, chaque mini-jeu bien et mal joué, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Plateau } from '../lib/coquille-plateau.js';
import { CLASSES, creer } from '../lib/coquille-jeux.js';
import '../lib/coquille.js';
import { jeu, partie } from './coquille-mesures.js';

const I = globalThis.CoquilleIle, J = globalThis.CoquilleJeux, dors = (ms) => new Promise((o) => setTimeout(o, ms)), moy = (l) => l.reduce((a, b) => a + b, 0) / l.length, part = (l) => l.filter(Boolean).length / l.length;
const plateau = (n = 2, graine = 5) => new Plateau({ graine, hasard: I.suite(3), joueurs: Array.from({ length: n }, (_, i) => ({ id: i + 1 })) });
const pose = (g, des) => { g.lance = true; g.des = des; g.choix = null; };
// Un plateau de sable, sans case spéciale, pour regarder une seule règle à la fois.
const nu = (n) => { const P = plateau(n); for (const c of P.L) c.q = 'sable'; return P; };

test('île : la même pour tous, chaque chemin mène au sommet, un raccourci raccourcit et se paie', () => {
  for (let g = 1; g < 120; g++) {
    const L = I.ile(g); assert.deepEqual(L, I.ile(g)); assert.equal(L[0].b.length, 0); assert.equal(L[I.N].h.length, 0);
    for (const c of L) { if (c.i !== I.N) assert.ok(c.h.length, 'une suite vers le haut'); if (c.i) assert.ok(c.b.length, 'une suite vers le bas'); for (const j of c.h) assert.ok(L[j].b.includes(c.i)); for (const n of [c.x, c.y, c.z]) assert.ok(Number.isFinite(n)); if (c.q === 'rouge') for (const j of c.h) assert.notEqual(L[j].q, 'rouge', 'jamais deux cases rouges de suite'); }
    I.RACCOURCIS.forEach(([a, b, k], n) => { const court = L.filter((c) => c.br === n), tour = L.slice(a + 1, b); assert.equal(court.length, k); assert.ok(k < tour.length); assert.equal(court.filter((c) => c.q === 'rouge').length, 2); assert.ok(tour.some((c) => c.q === 'vert') && tour.some((c) => c.q === 'coffre'), 'le grand tour a de quoi tenter'); });
    assert.equal(L[I.N].q, 'sable'); assert.equal(L[0].q, 'sable');
  }
});
test('dés : la moyenne de chacun suit la place, pour tous les nombres de joueurs', () => {
  const E = (s) => moy(I.DES[s]); assert.equal(E('bois'), 3.5); assert.equal(E('or'), 5); assert.equal(E('argent'), 3.5); assert.equal(E('bronze'), 2);
  for (let n = 2; n <= 8; n++) { let avant = 9; for (let p = 1; p <= n; p++) { const s = I.des(p, n), v = s ? E(s) : 0; assert.ok(v <= avant, `${p}e sur ${n}`); avant = v; if (p === 1) assert.equal(s, 'or'); } if (n > 2) assert.equal(I.des(n, n), null); assert.ok(avant <= 2); }
  const P = plateau(4); P.distribuer({ 1: 1, 2: 1, 3: 3, 4: 4 }); assert.deepEqual(P.p.map((g) => g.sorte.at(-1)), ['or', 'or', 'bronze', 'bois'], 'à égalité, le même dé');
});
test('plateau : geyser, case rouge, masque, coffre, grappin et noix font ce que dit leur texte', () => {
  const P = nu(3), [a, b, c] = P.p; pose(a, [2, 4]); assert.deepEqual(P.options(a).map((o) => o.des).sort(), ['0', '1', 't'], 'chaque dé seul, ou les deux'); assert.equal(P.bouger(a).at(-1).q, 'pas'); assert.equal(a.i, 6, 'sans choix, on prend tous ses dés');
  P.L[8].q = 'vert'; pose(b, [6, 2]); assert.equal(P.bouger(b).at(-1).q, 'geyser'); assert.equal(b.i, 11);
  P.L[10].q = 'rouge'; pose(a, [4]); P.bouger(a); assert.equal(a.i, 7, 'trois cases en arrière'); pose(a, [3]); a.masque = true; P.bouger(a); assert.equal(a.i, 10); assert.equal(a.masque, false);
  P.L[2].q = 'coffre'; pose(c, [2]); assert.equal(P.bouger(c).at(-1).q, 'coffre'); assert.equal(c.sac.length + c.masque, 1);
  c.sac = ['noix', 'grappin']; pose(c, [1]); const o = P.options(c)[0], v = { sens: o.sens, voies: o.voies, des: o.des }; assert.equal(P.choisir(c, { ...v, objet: 'noix', cible: 99 }), false); assert.ok(P.choisir(c, { ...v, objet: 'noix', cible: 1 })); P.bouger(c); assert.equal(a.i, 7); assert.equal(c.i, 3); assert.deepEqual(c.sac, ['grappin']);
  pose(c, [1]); const l = P.options(c, 3)[0]; assert.ok(P.choisir(c, { sens: l.sens, voies: l.voies, des: l.des, objet: 'grappin' })); P.bouger(c); assert.equal(c.i, 7, 'un pas, et trois de plus'); for (const x of [null, 5, {}, { sens: 9 }, { ...v, des: '7' }]) assert.equal(P.choisir(c, x), false);
});
test('sommet et duel : on s’arrête sur la coquille, le vol change de mains, le perdant recule, le bateau donne la victoire', () => {
  const P = nu(2), [a, b] = P.p; a.i = I.N - 2; pose(a, [6, 6]); const F = P.bouger(a); assert.ok(F.some((e) => e.q === 'tresor' && e.premier)); assert.equal(a.i, I.N); assert.equal(P.porteur, 1); assert.ok(P.eruption);
  a.i = 30; b.i = 24; P.abri = false; pose(b, [6, 5]); assert.ok(P.choisir(b, { sens: 1, voies: '0', des: 't' })); assert.equal(P.bouger(b).at(-1).q, 'duel'); assert.equal(b.i, 30, 'on s’arrête à sa hauteur'); const R = P.duel(1); assert.equal(R.at(-1).q, 'repousse'); assert.equal(P.porteur, 1); assert.equal(b.i, 27);
  P.abri = false; pose(b, [3]); assert.ok(P.choisir(b, { sens: 1, voies: '', des: '0' })); P.bouger(b); P.duel(2); assert.equal(P.porteur, 2); assert.equal(P.cible(a), -1, 'personne ne l’attaque plus de ce tour'); b.i = 3; pose(b, [6]); assert.equal(P.bouger(b).at(-1).q, 'embarque'); assert.equal(P.gagnant, 2); assert.equal(P.classement()[0].id, 2);
});
test('volcan : la lave descend toujours, rattrape sans éliminer, et une partie finit quoi qu’il arrive', () => {
  const P = nu(2), [a] = P.p; a.i = I.N - 1; pose(a, [1]); P.bouger(a); let avant = P.lave, lache = false; for (let t = 0; t < 40; t++) { const F = P.finTour(); assert.ok(P.lave <= avant); avant = P.lave; lache ||= F.some((e) => e.q === 'lache'); for (const g of P.p) assert.ok(P.L[g.i].d < P.lave); if (P.tresor !== null) assert.ok(P.tresor > 0 && P.L[P.tresor].d < P.lave); for (const i of P.bombes) assert.equal(P.L[i].q, 'sable'); }
  assert.ok(lache, 'rester en haut fait perdre la coquille'); const pire = Array.from({ length: 60 }, (_, g) => partie([0, 0, 0], g + 1, { tete: [0, 0, 0] })); assert.ok(pire.every((s) => s.gagnant && s.tours < 40));
});
test('équilibre du plateau : mener aide sans décider, l’adresse compte, chaque chemin et chaque objet se valent', () => {
  const K = 500, l = Array.from({ length: K }, (_, g) => partie([0, 0, 0, 0], g + 1)), t = moy(l.map((s) => s.tours)); assert.ok(t > 13 && t < 18, 'tours : ' + t); const premier = part(l.map((s) => s.premier === s.gagnant)); assert.ok(premier > 0.27 && premier < 0.5, 'premier au sommet : ' + premier);
  for (let i = 1; i <= 4; i++) { const x = part(l.map((s) => s.gagnant === i)); assert.ok(Math.abs(x - 0.25) < 0.08, `place ${i} : ${x}`); }
  const gagne = (o) => part(Array.from({ length: K }, (_, g) => partie([0, 0, 0, 0], g + 1, o(g % 4 + 1)).gagnant === g % 4 + 1)); for (const o of ['grappin', 'noix', 'masque']) { const x = gagne((moi) => ({ avant: (P) => { const g = P.de(moi); if (o === 'masque') g.masque = true; else g.sac.push(o); } })); assert.ok(x > 0.18 && x < 0.34, o + ' : ' + x); }
  const habile = part(Array.from({ length: 200 }, (_, g) => partie([0, 1, 2, 3].map((i) => (i === g % 4 ? 0.9 : 0)), g + 1).gagnant === g % 4 + 1)); assert.ok(habile > 0.65 && habile < 0.92, 'habile : ' + habile);
});
test('mini-jeux : ils finissent à l’heure, l’adresse gagne, ne rien faire ne gagne pas', () => {
  assert.deepEqual([...J.ORDRE].sort(), Object.keys(CLASSES).filter((t) => t !== 'corde').sort()); for (const type of J.ORDRE) {
    assert.ok(J.JEUX[type].regle.length < 260, type); let habile = 0, inerte = 0; const K = 28; for (let g = 1; g <= K; g++) {
      const r = jeu(type, [0.4, 0.4, 0.4, 0.4].map((x, i) => (i === g % 4 ? 0.95 : x)), g, { voir: (m) => { if (m.ev.length) assert.doesNotMatch(JSON.stringify(m.trame()), /NaN|undefined/); } }); assert.ok(r.t <= J.JEUX[type].duree + 0.1, type); assert.equal(r.m.trame().m, undefined, 'm est le numéro du mini-jeu'); assert.ok(r.m.g.every((x) => typeof r.m.texte(x) === 'string')); habile += r.places[g % 4 + 1] / K;
      inerte += jeu(type, [0.4, 0.4, 0.4, 0.4], g, { joue: (i) => i !== g % 4 }).places[g % 4 + 1] === 1; } assert.ok(habile < 2.4, `${type} : place moyenne de l’habile ${habile}, 2,5 au hasard`); assert.ok(inerte <= 2, `${type} : inerte ${inerte}/${K}`); }
});
test('mini-jeux : des gestes absurdes ne cassent rien, une partie à deux ou à huit tient', () => {
  const bizarre = [null, 5, 'a', {}, { x: NaN }, { x: 1e9, z: -1e9, a: 1 }, { az: Infinity, f: -4 }, { c: 12 }, { c: null, a: 'oui' }, { h: -50, a: 1 }, { d: 'x' }]; for (const type of Object.keys(CLASSES)) for (const n of type === 'corde' ? [2] : [2, 8]) { let k = 0; const r = jeu(type, Array(n).fill(0.5), 9, { joue: (i) => i > 0, main: (m, g) => m.geste(g, bizarre[k++ % bizarre.length]) }); assert.ok(r.m.fini, type); assert.ok(Object.values(r.notes).every(Number.isFinite), type); }
});
test('retard du Wi-Fi : le geste compte à l’heure de l’image vue, jamais au-delà de 0,3 s', () => {
  const tire = (attend, dit) => { const m = creer('corde', { graine: 1, hasard: I.suite(4), joueurs: [1, 2].map((id) => ({ id, niveau: 0.5, ia: () => false })) }); while (Math.abs(J.aiguille(m.t)) > 0.02) m.pas(0.025); const vu = m.t; for (let t = 0; t < attend - 1e-6; t += 0.025) m.pas(0.025); m.geste(m.g[0], { a: 1, h: dit === undefined ? undefined : vu + dit }); m.pas(0.025); return m.ev.some((e) => e[0] === 'tire' && e[1] === 1); };
  assert.ok(tire(0)); assert.ok(tire(0.2, 0), 'l’image était bonne'); assert.ok(!tire(0.2), 'sans l’heure, on juge à l’arrivée'); assert.ok(!tire(0.7, 0), 'au-delà de 0,3 s, on ne croit plus le téléphone');
});
test('fiche et écrans : la règle tient, tout est chargé, aucune pénalité proposée', async () => {
  const { JEUX } = await import('../lib/salon.js'), F = JEUX.coquille, lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), html = lire('index.html'); assert.ok(F.regle.length <= 500); assert.ok(F.accroche.length <= 260); for (const f of ['-ile', '-jeux', '-modeles', '-decor', '-arenes', '-dessin', '']) assert.ok(html.includes(`/coquille${f}.js?v=`), f); assert.ok(html.indexOf('/coquille-dessin.js') < html.indexOf('/coquille.js')); assert.match(lire('coquille.js'), /sobre: true/);
});

// ---------- de vraies parties, par le réseau ----------
const PORT = 25100 + Math.floor(Math.random() * 700), base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); if (code) assert.equal(r.status, code, chemin + ' ' + JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
async function telephone(pseudo) {
  const j = await poster('/api/joueurs', { pseudo, emoji: '🦀', couleur: '#ff6a4d' }), t = { id: j.moi.id, etat: null, trames: 0, phases: {} }, r = await fetch(`${base}/api/flux?t=${j.jeton}`), lire = r.body.getReader(), d = new TextDecoder(); let tampon = '';
  (async () => { for (;;) { const { done, value } = await lire.read(); if (done) return; tampon += d.decode(value, { stream: true }); let i; while ((i = tampon.indexOf('\n\n')) >= 0) { const l = tampon.slice(0, i).split('\n').filter((x) => x.startsWith('data:')).map((x) => x.slice(5)).join(''); tampon = tampon.slice(i + 2); if (!l) continue; const m = JSON.parse(l); if (m.type === 'etat') { t.etat = m; if (m.salon) { const s = m.salon; if (s.cle !== t.cle) t.phases[s.phase] = (t.phases[s.phase] || 0) + 1; t.cle = s.cle; if (t.vu) t.vu(s); } } else if (m.type === 'trame') t.trames++; } } })().catch(() => {});
  t.fermer = () => lire.cancel(); t.agir = (a, code) => poster('/api/action', a, j.jeton, code); t.jusqua = async (f, quoi, ms = 12000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; await dors(10); } assert.fail('jamais vu : ' + quoi + ' (phase ' + (t.etat && t.etat.salon && t.etat.salon.phase) + ')'); }; return t;
}
// Un joueur pressé : prêt, lance, prend le premier choix venu, remue pendant les mini-jeux.
const jouer = (t) => { const fait = new Set(); let k = 0; return setInterval(() => { const s = t.etat && t.etat.salon; if (!s || s.pause || !s.moi) return; const f = s.phase + s.cle, une = (x) => { if (fait.has(f)) return; fait.add(f); t.agir(x, 0).catch(() => {}); }; if (['annonce', 'consigne', 'notes'].includes(s.phase)) une({ type: 'pret' }); else if (s.phase === 'lancer') une({ type: 'jouer', valeur: { f: 0.5 } }); else if (s.phase === 'choix' && s.choix && !s.choix.fait) { const o = s.choix.base[0]; une({ type: 'jouer', valeur: { sens: o.sens, voies: o.voies, des: o.des } }); } else if (s.phase === 'jeu') { k++; t.agir({ type: 'jouer', valeur: { x: Math.sin(k), z: Math.cos(k), a: 1, c: k % 2, d: 0.2, n: k } }, 0).catch(() => {}); } }, 25); };
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: mkdtempSync(join(tmpdir(), 'laip-cq-')), PARTY_PORT: PORT, PARTY_TEMPO: '0.02', PARTY_CLAUDE: '/bin/false' }, stdio: ['ignore', 'pipe', 'pipe'] }); serveur.stderr.on('data', (x) => (journal += x)); serveur.stdout.on('data', (x) => (journal += x));
  for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
test('réseau : partie entière à quatre, un joueur s’en va et revient en route, revanche', async () => {
  const a = await telephone('Ana'), b = await telephone('Bob'); await a.agir({ type: 'creer', jeu: 'coquille' }); const s0 = await a.jusqua((s) => s.phase === 'attente', 'le salon'); await b.agir({ type: 'rejoindre', salon: s0.id }); await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', allure: 'rapide', niveau: 'doux' }); await a.agir({ type: 'demarrer' }); const m = [jouer(a), jouer(b)];
  try {
    await b.jusqua((s) => s.manche >= 3, 'le troisième tour', 30000); await b.agir({ type: 'quitter' }); await a.jusqua((s) => s.joueurs.length === 3, 'trois joueurs'); await a.jusqua((s) => s.manche >= 4, 'le quatrième tour', 20000); await b.agir({ type: 'rejoindre', salon: s0.id }, 0);
    const f = await a.jusqua((s) => s.phase === 'fin', 'la fin', 60000); assert.match(f.parole, /embarque la coquille d’or/); assert.equal(f.classement[0].gagne ?? true, true); assert.ok(f.classement.every((c) => c.lecon && Number.isFinite(c.pos))); for (const p of ['consigne', 'decompte', 'jeu', 'notes', 'lancer', 'choix', 'marche']) assert.ok(a.phases[p] >= 3, p); assert.ok(a.trames > 50); assert.doesNotMatch(journal, /Erreur dans la partie/);
    await a.agir({ type: 'rejouer' }, 0); await a.jusqua((s) => s.phase === 'attente' || s.phase === 'annonce', 'la revanche');
  } finally { m.forEach(clearInterval); a.fermer(); b.fermer(); }
});
test('réseau : la pause arrête chaque étape puis la reprend où elle en était', async () => {
  const a = await telephone('Cléo'); await a.agir({ type: 'creer', jeu: 'coquille' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'demarrer' }); const faites = {}; let occupe = false; const m = jouer(a);
  try { const fin = Date.now() + 60000; while (Object.keys(faites).length < 5 && Date.now() < fin) { const s = a.etat && a.etat.salon; if (s && !occupe && ['jeu', 'marche', 'choix', 'lancer', 'decompte'].includes(s.phase) && !faites[s.phase] && !s.pause) { occupe = true; const r = await a.agir({ type: 'pause', v: true }, 0); void r; await dors(40); const p = a.etat.salon; if (p.pause) { const c = p.cle; await dors(120); assert.equal(a.etat.salon.cle, c, 'rien ne bouge en pause : ' + p.phase); faites[p.phase] = 1; await a.agir({ type: 'pause', v: false }, 0); await a.jusqua((x) => !x.pause, 'la reprise'); } occupe = false; } await dors(4); }
    assert.ok(Object.keys(faites).length >= 4, Object.keys(faites).join()); await a.jusqua((s) => s.phase === 'fin', 'la fin', 60000); assert.doesNotMatch(journal, /Erreur dans la partie/); } finally { clearInterval(m); a.fermer(); }
});
