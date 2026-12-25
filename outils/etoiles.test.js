// Les étoiles des jeux : une note par joueur, la moyenne et le nombre d'avis, et les notes qui suivent un jeu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { ouvrir } from '../lib/db.js';

const nouveau = (pseudo) => ({ pseudo, emoji: '🦊', couleur: '#ff6a4d', majeur: true, boit: false, limite: 0 }), dossier = () => mkdtempSync(join(tmpdir(), 'laip-etoiles-'));

test('la base : une note par joueur, modifiable, qui part avec lui', () => {
  const db = ouvrir(dossier()), [a, b, c] = ['Ana', 'Bob', 'Cleo'].map((n) => db.creerJoueur(nouveau(n)));
  assert.deepEqual(db.notes(), {});
  db.noter(a, 'bete', 5); db.noter(b, 'bete', 4); db.noter(c, 'bete', 4); assert.deepEqual(db.notes(), { bete: [4.3, 3] });
  db.noter(a, 'bete', 1); assert.deepEqual(db.notes(), { bete: [3, 3] }); assert.deepEqual(db.notesDe(a), { bete: 1 });
  db.supprimerJoueur(a); assert.deepEqual(db.notes(), { bete: [4, 2] });
  db.noter(b, 'bete', 0); db.noter(c, 'bete', 0); assert.deepEqual(db.notes(), {}); assert.deepEqual(db.notesDe(null), {}); db.fermer();
});

test('un jeu fondu dans un autre lui donne ses notes, l’avis le plus récent l’emporte', () => {
  const db = ouvrir(dossier()), [a, b] = ['Ana', 'Bob'].map((n) => db.creerJoueur(nouveau(n))), vrai = Date.now; let t = 1000; Date.now = () => t++;
  try { db.noter(a, 'cree:vieux', 2); db.noter(a, 'cree:copie', 5); db.noter(b, 'cree:copie', 3); db.noter(b, 'cree:vieux', 4); } finally { Date.now = vrai; }
  db.fondreNotes('cree:copie', 'cree:vieux');
  assert.deepEqual(db.notesDe(a), { 'cree:vieux': 5 }); assert.deepEqual(db.notesDe(b), { 'cree:vieux': 4 }); assert.deepEqual(db.notes(), { 'cree:vieux': [4.5, 2] }); db.fermer();
});

test('le rangement : mes préférés, les mieux notés, et les jeux sans note à la fin', () => {
  const garde = {}, ctx = { localStorage: { getItem: () => null, setItem: (k, v) => { garde[k] = v; } }, document: { querySelectorAll: () => [] }, h: () => null, remplir: () => {} };
  runInNewContext(readFileSync(new URL('../public/etoiles.js', import.meta.url), 'utf8') + ';this.E = Etoiles;', ctx);
  const E = ctx.E, L = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id })), ordre = () => E.trier(L).map((j) => j.id).join(''); const rangees = {}, choisir = (v) => { rangees['.un'](/^joues/.test(v) ? 'joues' : 'avis'); rangees['.tri-qui'](v); }; E.reglage((o, v, f, c) => { rangees[c || '.un'] = f; }, () => {});
  E.suivre({ b: [4, 1], c: [4, 3], d: [5, 1] }, { b: 5, d: 2 }, { a: 9, c: 3, d: 20, e: 4 }, { c: 2, d: 7 });
  assert.equal(ordre(), 'bcaed', 'par thème : favori, mes parties, celles de tous, mal noté en dernier'); assert.equal(E.range(), false);
  choisir('joues-tous'); assert.equal(ordre(), 'daecb'); assert.equal(garde['laip-tri'], 'joues-tous'); choisir('joues-moi'); assert.equal(ordre(), 'dcaeb');
  choisir('tous'); assert.equal(ordre(), 'dcbae'); assert.equal(garde['laip-tri'], 'tous');
  choisir('moi'); assert.equal(ordre(), 'bdcae');
});

test('le serveur : il faut un compte, un vrai jeu et 1 à 5 étoiles, et tous les écrans le voient', async () => {
  const PORT = 24010 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`;
  const serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), stdio: 'ignore', env: { ...process.env, PARTY_DONNEES: dossier(), PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } });
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
    const poster = async (chemin, corps, jeton = '', code = 200) => { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), x = await r.json(); assert.equal(r.status, code, JSON.stringify([corps, x])); return x; };
    const etat = async (jeton) => { const r = await fetch(`${base}/api/flux?t=${jeton}`), dec = new TextDecoder(); let t = ''; for await (const c of r.body) { t += dec.decode(c, { stream: true }); const l = t.split('\n\n').find((x, i, l) => i < l.length - 1 && x.includes('"type":"etat"')); if (l) return JSON.parse(l.slice(6)); } };
    const a = (await poster('/api/joueurs', nouveau('Ana'))).jeton, b = (await poster('/api/joueurs', nouveau('Bob'))).jeton;
    await poster('/api/note', { jeu: 'bete', etoiles: 5 }, '', 401);
    for (const jeu of ['inconnu', 'cree:rien', 'constructor', null, 3]) await poster('/api/note', { jeu, etoiles: 5 }, a, 404);
    for (const etoiles of [-1, 6, 2.5, '5', null]) await poster('/api/note', { jeu: 'bete', etoiles }, a, 400);
    await poster('/api/note', { jeu: 'bete', etoiles: 5 }, a); const r = await poster('/api/note', { jeu: 'bete', etoiles: 2 }, b);
    assert.deepEqual(r, { notes: { bete: [3.5, 2] }, miennes: { bete: 2 } });
    const e = await etat(a); assert.deepEqual([e.notes, e.miennes], [{ bete: [3.5, 2] }, { bete: 5 }]);
  } finally { serveur.kill(); }
});

test('les parties finies se comptent pour tous et par joueur, une fois chacune', () => {
  const db = ouvrir(dossier()), [a, b] = ['Ana', 'Bob'].map((n) => db.creerJoueur(nouveau(n)));
  const jouer = (jeu, ...ids) => db.enregistrerPartie({ jeu, debut: 1, manches: 1, regles: [], classement: [...ids.map((id) => ({ id })), { bot: true }].map((c) => ({ id: null, bot: false, nom: 'X', emoji: '🦊', place: 1, pos: 0, ...c })) });
  assert.deepEqual(db.jouees(), {}); jouer('bete', a, b); jouer('blitz', a); jouer('bete', b);
  assert.deepEqual(db.jouees(), { bete: 2, blitz: 1 }); assert.deepEqual(db.jouees(a), { bete: 1, blitz: 1 }); assert.deepEqual(db.jouees(b), { bete: 2 });
  db.supprimerJoueur(b); assert.deepEqual(db.jouees(), { bete: 2, blitz: 1 }, 'les parties d’un joueur supprimé restent comptées'); db.fermer();
});
