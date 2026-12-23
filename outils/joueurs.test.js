// Supprimer un joueur depuis les réglages du PC : ce qui part, ce qui reste, et qui a le droit.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrir } from '../lib/db.js';

const PORT = 20010 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`;
const nouveau = (pseudo) => ({ pseudo, emoji: '🦊', couleur: '#ff6a4d', pin: '1234', majeur: true, boit: false, limite: 0 });
let serveur;
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), stdio: 'ignore', env: { ...process.env, PARTY_DONNEES: mkdtempSync(join(tmpdir(), 'laip-joueurs-')), PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } });
  for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton = '', code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), x = await r.json();
  assert.equal(r.status, code, `${chemin} ${JSON.stringify(corps)} : ${JSON.stringify(x)}`); return x;
}

test('la base : le profil disparaît, les parties restent, le numéro ne resert pas', () => {
  const db = ouvrir(mkdtempSync(join(tmpdir(), 'laip-joueurs-'))), a = db.creerJoueur(nouveau('Ana')), b = db.creerJoueur(nouveau('Bob')), jeton = db.ouvrirSession(b);
  db.voirQuestion([a, b], 'x');
  db.enregistrerPartie({ jeu: 'bete', debut: 1, manches: 3, regles: [], classement: [a, b].map((id, i) => ({ id, nom: i ? 'Bob' : 'Ana', emoji: '🦊', bot: false, place: i + 1, pos: 9, lecon: 'tu fonces' })) });
  db.supprimerJoueur(b);
  assert.equal(db.joueur(b), null); assert.equal(db.session(jeton), null); assert.equal(db.pseudoPris('Bob'), 0); assert.equal(db.questionsVues([b]).size, 0); assert.equal(db.questionsVues([a]).size, 1);
  const [p] = db.historique(5, a); assert.deepEqual(p.joueurs.map((j) => [j.id, j.nom, j.lecon]), [[a, 'Ana', 'tu fonces'], [null, 'Bob', null]]);
  assert.ok(db.creerJoueur(nouveau('Bob')) > b, 'le nouveau Bob n’est pas l’ancien'); db.fermer();
});

test('la page du PC : confirmée par l’hôte seul, jamais pendant une partie', async () => {
  const [a, b] = [await poster('/api/joueurs', nouveau('Ana')), await poster('/api/joueurs', nouveau('Bob'))], A = (x, t) => poster('/api/action', x, t.jeton);
  // Un téléphone (autre adresse) ne peut rien supprimer.
  const code = await new Promise((oui) => { const r = http.request(base + '/api/hote', { method: 'POST', headers: { host: '192.0.2.7:7777', 'content-type': 'application/json' } }, (x) => { x.resume(); oui(x.statusCode); }); r.end(JSON.stringify({ supprimer: b.moi.id })); });
  assert.equal(code, 403);
  for (const x of [null, '1', 999, 1.5]) await poster('/api/hote', { supprimer: x }, '', 404);
  await A({ type: 'creer', jeu: 'bete' }, a);
  const salon = (await etat(a.jeton)).salon.id; await A({ type: 'rejoindre', salon }, b); await A({ type: 'demarrer' }, a);
  assert.match((await poster('/api/hote', { supprimer: b.moi.id }, '', 400)).erreur, /Bob joue en ce moment/);
  await A({ type: 'terminer' }, a); await A({ type: 'rejouer' }, a);
  assert.deepEqual((await etat(a.jeton)).salon.joueurs.map((j) => j.nom).sort(), ['Ana', 'Bob']);
  const r = await poster('/api/hote', { supprimer: b.moi.id }); assert.deepEqual(r.joueurs.map((j) => j.pseudo), ['Ana']);
  assert.deepEqual((await etat(a.jeton)).salon.joueurs.map((j) => j.nom), ['Ana'], 'il quitte la salle d’attente');
  await poster('/api/action', { type: 'quitter' }, b.jeton, 401);
});
// Le premier état reçu par un écran. Sortir de la boucle ferme le flux.
async function etat(jeton) {
  const r = await fetch(`${base}/api/flux?t=${jeton}`), dec = new TextDecoder(); let t = '';
  for await (const c of r.body) { t += dec.decode(c, { stream: true }); const l = t.split('\n\n').find((x, i, l) => i < l.length - 1 && x.includes('"type":"etat"')); if (l) return JSON.parse(l.slice(6)); }
}
