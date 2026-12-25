// La Nuit des Minuscules : les règles, l'équilibre, l'échange des téléphones, puis des parties entières par le réseau avec de faux iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dist, MUR, Plan, SOL } from '../lib/ar-plan.js';
import { Minuscules, NUIT } from '../lib/ar-minuscules.js';
import { profilVierge } from '../lib/memoire.js';
import { beteVierge } from '../lib/bete.js';
import { Salon } from '../lib/salon.js';
import '../lib/ar-nuit.js';
import { minuscules, parTape } from './minuscules-mesures.js';

const nuit = (plus = {}) => new Minuscules({ plan: Plan.temoin(), clans: [{ geants: [{ id: 1 }], petits: [{ id: 2 }] }, { geants: [{ id: 3 }], petits: [{ id: 4 }] }], ...plus });
const viser = (m, id, c, d = 1.5) => { const x = c.x, z = c.z + d, n = Math.hypot(c.y - 1.4, d); m.placer(id, x, 1.4, z, 0, (c.y - 1.4) / n, -d / n); };
const libre = (m) => { m.plan.mur = () => false; m.plan.voit = () => true; };

test('règles : une étoile tapée tombe, un Minuscule la rapporte, l’aube compte double', () => {
  const m = nuit(); libre(m); const e = m.etoiles[0]; Object.assign(e, { or: false }); m.etoiles = [e]; m.t = 1; viser(m, 1, e); m.geste(1, 'tape'); assert.equal(m.gouttes.length, 0); m.t = 1.2; m.geste(1, 'tape'); assert.equal(m.gouttes.length, 1); assert.equal(m.etoiles.length, 0);
  const p = m.petit(2), q = m.gouttes[0]; q.vole = 0; Object.assign(p, { x: q.x, z: q.z }); m.vivre(p, 0.1); assert.deepEqual(p.sac, [1]); Object.assign(p, m.nids[0]); m.vivre(p, 0.1); assert.deepEqual(m.lumieres, [1, 0]); assert.equal(p.livre, 1);
  m.aube = true; p.sac = [2, 1]; m.vivre(p, 0.1); assert.equal(m.lumieres[0], 7); p.sac = [2]; m.gouttes = [{ n: 99, x: p.x, z: p.z, vaut: 2, reste: 9, vole: 0 }]; m.nids[0] = { x: 9, z: 9 }; m.vivre(p, 0.1); assert.deepEqual(p.sac, [2], 'un sac plein ne prend rien de plus');
});
test('physique : la lumière tombe de plus en plus vite, saute en cloche, et deux Minuscules ne se superposent pas', () => {
  const m = nuit(), q = { x: 1, z: 1, haut: 1.6, vole: 0.8, total: 0.8 }; assert.equal(m.vol(q)[1], 1.6); q.vole = 0.4; const a = m.vol(q)[1]; q.vole = 0; const b = m.vol(q)[1]; assert.ok(1.6 - a < a - b && b === 0);
  Object.assign(q, { de: { x: 0, z: 1 }, vole: 0.4, haut: 0.35 }); assert.deepEqual(m.vol(q).map((x) => Math.round(x * 100)), [50, 35, 100]);
  const [x, y] = m.petits, i = m.plan.proche(0, 1.2, (k) => m.plan.marche(k)), c = m.plan.centre(i); Object.assign(x, { x: c.x, z: c.z }); Object.assign(y, { x: c.x + 0.01, z: c.z }); for (let k = 0; k < 40; k++) m.ecarter(0.1); assert.ok(dist(x, y) > NUIT.corps * 0.7, `écart ${dist(x, y)}`); for (const p of [x, y]) assert.ok(m.plan.marche(m.plan.case(p.x, p.z)));
});
test('règles : renverser, chatouiller, se gratter, jamais à travers un mur', () => {
  const m = nuit(); libre(m); m.etoiles = []; const p = m.petit(4), g = m.geant(1); Object.assign(p, { x: 0, z: 1.2, calme: 0, sac: [1, 2], ia: false }); m.nids = [{ x: -2, z: 1 }, { x: 2.4, z: 2 }]; g.vu = undefined;
  const tape = () => { m.t += 0.2; viser(m, 1, { x: p.x, y: 0.12, z: p.z }); g.vite = 0; m.geste(1, 'tape'); }; for (let k = 0; k < NUIT.renverse - 1; k++) tape(); assert.equal(p.dos, 0); tape(); assert.ok(p.dos > 0); assert.equal(m.gouttes.length, 2); assert.equal(g.bloque, NUIT.souffle); assert.equal(p.sac.length, 0);
  m.vivre(p, NUIT.dos); assert.equal(p.calme, NUIT.calme); assert.equal(m.cibles(g).some((x) => x.p === p), false, 'on le laisse en paix'); p.calme = 0; m.plan.mur = () => true; assert.equal(m.viser(g), null, 'pas à travers un mur'); m.plan.mur = () => false;
  Object.assign(p, { x: g.x, z: g.z + 0.3, plume: 0 }); m.vivre(p, 0.1); assert.equal(g.rire, NUIT.rire); assert.ok(p.plume > 0); for (let k = 0; k < 9; k++) { m.t += 0.2; m.geste(1, 'tape'); } assert.equal(g.rire, 0);
});
test('règles : la Lune s’ouvre à deux, le chat s’endort sous les tapes', () => {
  const m = nuit(); libre(m); m.etoiles = []; m.lune = { x: 0, z: 1.2, crans: [0, 0], reste: 20 }; const p = m.petit(2), tourne = () => { m.t += 0.6; viser(m, 1, { x: 0, y: 0.25, z: 1.2 }); m.geste(1, 'cran'); }; Object.assign(p, { x: 2, z: 1.2 }); m.petit(4).x = 9; tourne(); assert.equal(m.lune.crans[0], 0, 'personne ne la tient'); Object.assign(p, { x: 0.1, z: 1.2 }); tourne(); tourne(); assert.ok(m.lune); tourne(); assert.equal(m.lune, null); assert.equal(m.gouttes.length, NUIT.lune.vaut);
  const n = nuit({ nuit: 'chat' }); libre(n); n.etoiles = []; Object.assign(n.chat, { x: 0, z: 1.2, etat: 'rode' }); for (let k = 0; k < NUIT.chat.coups; k++) { n.t += 0.2; viser(n, 1, { x: 0, y: 0.2, z: 1.2 }); n.geste(1, 'tape'); } assert.equal(n.chat.etat, 'dort');
});
test('tout le monde reste du bon côté des murs, les villages sont loin l’un de l’autre', () => {
  for (const sorte of ['chat', 'lune']) { const l = (k) => [{ id: 'g' + k, ia: true }], m = new Minuscules({ plan: Plan.temoin(), nuit: sorte, clans: [0, 1].map((k) => ({ geants: l(k), petits: [{ id: 'p' + k, ia: true }, { id: 'q' + k, ia: true }] })) }); assert.ok(dist(...m.nids) > 2.2, String(dist(...m.nids)));
    while (!m.fini) { m.pas(0.1); m.ev = []; for (const e of [...m.petits, m.chat].filter(Boolean)) assert.notEqual(m.plan.codeEn(e.x, e.z), MUR); for (const e of m.etoiles) assert.equal(m.plan.codeEn(e.x, e.z), SOL); for (const q of m.gouttes) assert.notEqual(m.plan.codeEn(q.x, q.z), MUR); } }
});
test('équilibre : aucun camp n’est favorisé, l’étoile dorée ne paie pas plus par tape, jouer mieux fait gagner', () => {
  const t = parTape(); assert.ok(t.doree <= t.blanche); const r = minuscules({ petits: [2, 2], nuit: 'lune', n: 60 }); assert.ok(Math.abs(r.gagne[0] - r.gagne[1]) < 0.4, JSON.stringify(r)); assert.ok(Math.abs(r.lumieres[0] - r.lumieres[1]) < 4, JSON.stringify(r)); assert.ok(r.nuls < 0.25);
  const f = minuscules({ petits: [2, 2], n: 40, adresse: [0.6, 1] }); assert.ok(f.gagne[1] > 0.6, JSON.stringify(f));
});

// ---------- les téléphones qui changent de mains ----------
const rien = () => {}, joueur = (i) => ({ id: i, pseudo: 'J' + i, emoji: 'x', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 9 });
function salle(n, iphones) {
  const pf = { bete: beteVierge(), diffuser: rien, evenement: rien, trame: rien, fermerSalon: rien, ar: (id) => iphones.includes(id), arRecente: (id) => iphones.includes(id), ia: { preparer: rien, inventer: rien, bilan: rien }, db: { memoriser: rien, reglage: () => null, enregistrerPartie: () => 1, ajouterLecon: rien } };
  const s = new Salon('x', pf, joueur(1)); for (let i = 2; i <= n; i++) s.entrer(joueur(i)); s.regler({ jeu: 'minuscules' }); s.demarrer(); s.plan = Plan.temoin(); for (const i of iphones) { s.action(i, { cale: true, minuscules: true }); } s.pret(1); return s;
}
const finirNuit = (s, a = 3, b = 1) => { s.jouer(); clearInterval(s.boucle); s.monde.lumieres = [a, b]; s.compter(); s.suite.call(s); };
test('échange : un seul iPhone change de clan à chaque nuit, chacun son tour, et les points restent aux personnes', () => {
  const s = salle(4, [1]), geants = []; for (let k = 0; k < 4; k++) {
    if (k) { assert.equal(s.phase, 'echange'); assert.equal(new Set(Object.values(s.mains)).size, 4, 'un téléphone par personne'); const x = s.vue(1); assert.equal(x.moi.donne.a, s.mains[1]); assert.equal(x.moi.id, s.mains[1]); for (const i of [1, 2, 3, 4]) s.pret(i); }
    assert.equal(s.phase, 'annonce'); const p = s.joueur(s.personne(1)); geants.push(p); const v = s.vue(1); assert.equal(v.moi.id, p.id); assert.equal(v.moi.ar, true); assert.equal(v.joueurs.find((j) => j.id === p.id).ar, true); assert.equal(v.joueurs.filter((j) => j.ar).length, 1); assert.equal(v.monde.geants[s.monde.geants.findIndex((g) => g.id === 1)][0], p.id); assert.equal(s.monde.geant(1).clan, p.clan); finirNuit(s);
  }
  assert.equal(new Set(geants.map((p) => p.id)).size, 4, 'chacun a été géant'); assert.deepEqual(geants.map((p) => p.clan).filter((k) => k === 0).length, 2); assert.equal(s.phase, 'fin'); for (const j of s.joueurs) assert.equal(j.pos, j.clan === 0 ? 18 : 0); assert.match(s.parole, /Braises/); assert.ok(s.vue(1).moi.tenu, 'on rend le téléphone'); s.rejouer(); assert.equal(s.vue(1).moi.id, 1); s.fermer();
});
test('échange : deux iPhone, un par clan ; un départ ne perd personne ; sans échange, chacun garde le sien', () => {
  const s = salle(5, [1, 2]); for (let k = 0; k < 4; k++) { if (s.phase === 'echange') for (const i of [1, 2, 3, 4, 5]) s.pret(i); assert.equal(s.phase, 'annonce'); if (k) assert.deepEqual([1, 2].map((d) => s.joueur(s.personne(d)).clan).sort(), [0, 1]);
    if (k === 1) { const p = s.personne(1), q = Object.keys(s.mains).find((d) => s.mains[d] === 1); s.sortir(1); assert.equal(s.mains[q], p); assert.equal(new Set(Object.values(s.mains)).size, 4); assert.ok(s.vue(2).monde); break; } finirNuit(s); } s.fermer();
  const t = salle(3, [1]); t.options.echange = false; finirNuit(t); assert.equal(t.phase, 'annonce'); assert.equal(t.personne(1), 1); t.fermer();
});
test('bilan : égalité départagée par la lumière, une seule pénalité par nuit, « ensemble » contre l’ordinateur', () => {
  const s = salle(4, [1]); s.options.echange = false; s.options.alcool = true; for (const [a, b] of [[3, 1], [0, 1], [2, 2]]) { s.jouer(); clearInterval(s.boucle); s.monde.lumieres = [a, b]; s.compter(); assert.equal(s.verres.length, a === b ? 0 : 1); assert.equal(s.joueur((s.verres[0] || { id: 1 }).id).clan, a > b ? 1 : 0); s.suite.call(s); } finirNuit(s, 4, 4); assert.equal(s.phase, 'fin'); const P = [0, 1].map((k) => s.joueurs.find((j) => j.clan === k).pos); assert.deepEqual(P, [10, 9]); s.fermer();
  const t = salle(2, [1]); t.fermer(); const u = new Salon('y', t.pf, joueur(1)); u.entrer(joueur(2)); u.regler({ jeu: 'minuscules' }); u.regler({ camp: 'ensemble' }); u.demarrer(); assert.deepEqual(u.joueurs.map((j) => j.clan), [0, 0]); u.plan = Plan.temoin(); u.action(1, { cale: true }); assert.throws(() => u.pret(1), /trop ancienne/); u.action(1, { cale: true, minuscules: true }); u.pret(1); assert.deepEqual(u.machine, [false, true]); const n = u.niveau; finirNuit(u, 9, 1); assert.ok(u.niveau > n); u.fermer();
});

// ---------- réseau ----------
const PORT = 26770 + Math.floor(Math.random() * 150) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-nuit-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.08', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, 200, JSON.stringify([corps, j]).slice(0, 300)); return j; }
async function brancher(pseudo, vue = 'tel') {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d' }), coupe = new AbortController(), t = { moi, etat: null, n: 0, agir: (a) => poster('/api/action', a, jeton), fermer: () => coupe.abort() }, r = await fetch(`${base}/api/flux?vue=${vue}&t=${jeton}`, { signal: coupe.signal });
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const x of r.body) { s += dec.decode(x, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') t.etat = m; if (m.type === 'trame' && !m.raz) { t.n++; if (t.quand) t.quand(m, t.etat.salon); } } } } catch { /* fin */ } })();
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 2500; i++) { if (t.etat && f(t.etat)) return; await new Promise((o) => setTimeout(o, 20)); } assert.fail('attente trop longue : ' + quoi + JSON.stringify(t.etat.salon).slice(0, 700) + journal.slice(-900)); }; return t;
}
test('réseau : un iPhone et deux téléphones, du calage au podium, avec les échanges', { timeout: 90000 }, async () => {
  const a = await brancher('Appli', 'ar'), b = await brancher('Page'), d = await brancher('Autre'), S = () => a.etat.salon, plan = Plan.temoin(); await a.agir({ type: 'creer', jeu: 'minuscules' }); await a.jusqua((e) => e.salon, 'salon'); for (const x of [b, d]) await x.agir({ type: 'rejoindre', salon: S().id }); await b.agir({ type: 'jeu', v: { clan: 1 } }); await a.agir({ type: 'regler', duree: 'court', echange: true }); await a.jusqua((e) => e.salon.joueurs.find((j) => j.id === b.moi.id)?.clan === 1, 'clan choisi'); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'calage', 'calage');
  await a.agir({ type: 'jeu', v: { cale: true, lidar: false, minuscules: true } }); const l = []; for (let i = 0; i < plan.code.length; i++) if (plan.code[i]) l.push(i, plan.code[i] * 100 + plan.haut[i]); for (let i = 0; i < l.length; i += 800) await a.agir({ type: 'jeu', v: { plan: l.slice(i, i + 800) } }); await a.jusqua((e) => e.salon.pretAJouer, 'plan'); await a.agir({ type: 'pret' });
  let n = 0; const vues = new Set(), roles = new Set(); a.quand = (t) => { const e = t.e[0]; if (!e) return; const x = e[1] / 100, y = e[2] / 100, z = e[3] / 100, k = Math.hypot(1.2, y - 1.4); a.agir({ type: 'jeu', v: { p: [x, 1.4, z + 1.2, 0, (y - 1.4) / k, -1.2 / k], n: ++n } }).then(() => a.agir({ type: 'jeu', v: { geste: 'tape' } })).catch(() => {}); };
  const petit = (q) => (t, s) => { const i = s.monde ? s.monde.petits.findIndex((p) => p[0] === s.moi.id) : -1; if (i < 0) return; const p = t.p[i], but = p[2] || !t.q.length ? s.monde.nids[s.monde.petits[i][1]] : t.q[0].slice(1); if (t.n % 4) return; q.agir({ type: 'jeu', v: { va: [but[0] / 100, but[1] / 100], appel: 1 } }).catch(() => {}); }; b.quand = petit(b); d.quand = petit(d);
  const passe = setInterval(() => { const s = S(); if (!s) return; vues.add(s.phase); if (s.phase === 'annonce') roles.add(s.moi.id); if (['annonce', 'bilan', 'echange'].includes(s.phase)) for (const x of [a, b, d]) x.agir({ type: 'pret' }).catch(() => {}); }, 60);
  await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); clearInterval(passe); assert.ok(vues.has('echange')); assert.equal(roles.size, 2, 'l’iPhone a changé de mains'); assert.equal(S().classement.length, 3); assert.ok(S().total2[0] + S().total2[1] > 0); assert.ok(a.n > 20); assert.ok(!/Erreur dans la partie/.test(journal), journal.slice(-900)); for (const x of [a, b, d]) x.fermer();
});
