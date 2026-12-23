// Le lanceur : dossiers, navigateur, pare-feu, double lancement et bouton d'arrêt.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dejaLance, dossierDonnees, enCours } from '../lanceur.js';
import { commande } from '../lib/navigateur.js';
import { autoriser } from '../lib/pare-feu.js';

const dossier = () => mkdtempSync(join(tmpdir(), 'laip-lanceur-')), pause = (ms) => new Promise((o) => setTimeout(o, ms));

test('chaque système a son dossier de données et sa façon d’ouvrir une page', () => {
  assert.match(dossierDonnees('win32', { LOCALAPPDATA: 'L' }, 'M'), /^L.LAIP$/);
  assert.match(dossierDonnees('darwin', {}, 'M'), /Application Support.LAIP$/);
  assert.match(dossierDonnees('linux', {}, 'M'), /share.laip$/);
  assert.equal(dossierDonnees('linux', { PARTY_DONNEES: 'ici' }, 'M'), 'ici');
  assert.deepEqual(['win32', 'darwin', 'linux'].map((o) => commande('u', o)[0]), ['cmd', 'open', 'xdg-open']);
});

test('pare-feu : rien si aucun ne bloque, une seule demande sinon, jamais ouvert à Internet', async () => {
  const d = dossier(), vus = [], faire = (rep) => async (exe, args) => { vus.push([exe, ...args].join(' ')); return rep([exe, ...args].join(' ')); };
  assert.equal(await autoriser(d, 7777, { os: 'linux', ufw: 'ENABLED=no', faire: faire(() => ({ ok: false, texte: '' })) }), 'rien à faire');
  assert.equal(await autoriser(d, 7777, { os: 'darwin', faire: faire(() => ({ ok: true, texte: 'Firewall is disabled. (State = 0)' })) }), 'rien à faire');
  const actif = (c) => ({ ok: true, texte: c.includes('globalstate') ? 'Firewall is enabled. (State = 1)' : c.includes('allowsigned') ? 'Automatically allow downloaded signed software ENABLED.' : c.includes('getappblocked') ? 'Incoming connection to the application is permitted.' : '' });
  assert.equal(await autoriser(d, 7777, { os: 'darwin', faire: faire(actif) }), 'rien à faire');
  const strict = (c) => (c.includes('allowsigned') ? { ok: true, texte: 'Automatically allow downloaded signed software DISABLED.' } : actif(c));
  assert.equal(await autoriser(dossier(), 7777, { os: 'darwin', faire: faire(strict) }), 'autorisé');
  assert.match(vus.at(-1), /^osascript .*--unblockapp.*administrator privileges/);
  vus.length = 0;
  assert.equal(await autoriser(d, 7777, { os: 'linux', ufw: 'ENABLED=yes', faire: faire(() => ({ ok: false, texte: '' })) }), 'refusé');
  assert.match(vus[0], /^pkexec sh -c ufw allow proto tcp from 192\.168\.0\.0\/16 to any port 7777:7778/); assert.doesNotMatch(vus[0], /from any/);
  assert.equal(await autoriser(d, 7777, { os: 'linux', ufw: 'ENABLED=yes', faire: faire(() => ({ ok: true })) }), 'déjà demandé'); assert.equal(vus.length, 1);
  const e = dossier();
  assert.equal(await autoriser(e, 7777, { os: 'linux', ufw: '', faire: faire((c) => ({ ok: !c.includes('query'), texte: '' })) }), 'autorisé'); assert.match(vus.at(-1), /firewall-cmd --permanent --add-rich-rule/);
});

test('le verrou de lancement ne compte que s’il est récent et vivant', () => {
  const f = join(dossier(), 'v'); assert.equal(enCours(f), false);
  writeFileSync(f, String(process.ppid)); assert.equal(enCours(f), true);
  utimesSync(f, 1, 1); assert.equal(enCours(f), false);
  writeFileSync(f, '999999999'); assert.equal(enCours(f), false);
});

test('double-clic deux fois : un seul serveur, une page de plus ; un téléphone ne peut pas l’arrêter', { skip: process.platform === 'win32' }, async () => {
  const d = dossier(), bac = dossier(), traces = join(bac, 'ouvert'), port = 24010 + Math.floor(Math.random() * 200) * 30, faux = join(bac, process.platform === 'darwin' ? 'open' : 'xdg-open');
  writeFileSync(faux, `#!/bin/sh\necho "$1" >>${traces}\n`); chmodSync(faux, 0o755); writeFileSync(join(d, 'pare-feu.txt'), 'essai');
  const lancer = () => { const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'lanceur.js'], { cwd: new URL('..', import.meta.url), stdio: 'ignore', env: { ...process.env, PATH: bac + ':' + process.env.PATH, PARTY_DONNEES: d, PARTY_PORT: port, PARTY_CLAUDE: '/bin/false' } }); p.fin = new Promise((o) => p.on('exit', o)); return p; };
  const a = lancer(); await pause(150); const b = lancer();
  try {
    assert.equal(await b.fin, 0); assert.equal(await dejaLance(port), `http://localhost:${port}`);
    for (let i = 0; i < 60 && !(existsSync(traces) && readFileSync(traces, 'utf8').trim().split('\n').length > 1); i++) await pause(100);
    assert.deepEqual(readFileSync(traces, 'utf8').trim().split('\n'), Array(2).fill(`http://localhost:${port}/tv`));
    await assert.rejects(fetch(`http://localhost:${port + 10}`));
    const code = await new Promise((oui) => { const r = http.request(`http://127.0.0.1:${port}/api/arreter`, { method: 'POST', headers: { host: `192.0.2.7:${port}`, 'content-type': 'application/json' } }, (x) => { x.resume(); oui(x.statusCode); }); r.end('{}'); });
    assert.equal(code, 403);
    assert.equal((await fetch(`http://localhost:${port}/api/arreter`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 200);
    assert.equal(await a.fin, 0); assert.equal(await dejaLance(port), null);
  } finally { a.kill('SIGKILL'); b.kill('SIGKILL'); }
});
