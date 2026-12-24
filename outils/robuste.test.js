// Le serveur entier, comme un soir de jeu : une salle dans un état bizarre ne doit pas le faire tomber, ni la création en cours avec lui.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { poserJeu } from './atelier-banc.js';

const pause = (ms) => new Promise((o) => setTimeout(o, ms));
test('l’hôte d’un jeu à l’essai s’en va, un autre lance la partie : le jeu démarre et LAIP tient', { timeout: 60000 }, async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'laip-robuste-')), src = join(tmp, 'src'), donnees = join(tmp, 'donnees'), port = 10010 + Math.floor(Math.random() * 200) * 30, base = `http://127.0.0.1:${port}`;
  cpSync(fileURLToPath(new URL('../lib/atelier/offerts/sumo-neon', import.meta.url)), src, { recursive: true });
  writeFileSync(join(src, 'jeu.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(src, 'jeu.json'), 'utf8')), id: 'abc123' })); poserJeu(src, donnees, { id: 1, pseudo: 'Ana', emoji: '🦊' });
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, PARTY_DONNEES: donnees, PARTY_PORT: port, PARTY_CLAUDE: '/bin/false' } });
  let sortie = '', mort = false; const flux = []; p.stdout.resume(); p.stderr.on('data', (d) => { sortie += d; }); const fin = new Promise((o) => p.on('exit', () => { mort = true; o(); }));
  try {
    for (let i = 0; i < 100 && !await fetch(base).then(() => true, () => false); i++) await pause(100);
    const poster = async (chemin, corps, jeton = '') => { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }); return { ok: r.ok, ...await r.json() }; };
    const telephone = async (pseudo) => {
      const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', majeur: true }), t = { moi, etat: null, agir: (a) => poster('/api/action', a, jeton) }, c = new AbortController(); flux.push(c);
      const r = await fetch(`${base}/api/flux?t=${jeton}`, { signal: c.signal }); (async () => { let s = ''; for await (const m of r.body.pipeThrough(new TextDecoderStream())) { const l = (s + m).split('\n\n'); s = l.pop(); for (const x of l) if (x.startsWith('data: ')) { const d = JSON.parse(x.slice(6)); if (d.type === 'etat') t.etat = d; } } })().catch(() => {});
      return t;
    };
    const attendre = async (f, quoi) => { for (let i = 0; i < 100; i++) { if (mort) assert.fail('LAIP est tombé : ' + sortie.slice(0, 600)); if (f()) return; await pause(50); } assert.fail('trop long : ' + quoi + ' ' + sortie.slice(0, 600)); };
    const a = await telephone('Ana'), b = await telephone('Bob'); assert.equal(a.moi.id, 1);
    assert.equal((await b.agir({ type: 'creer', jeu: 'cree:abc123' })).ok, false, 'un jeu à l’essai reste à son créateur');
    assert.ok((await a.agir({ type: 'creer', jeu: 'cree:abc123' })).ok); await attendre(() => a.etat && a.etat.salon, 'la salle');
    assert.ok((await b.agir({ type: 'rejoindre', salon: a.etat.salon.id })).ok); assert.ok((await a.agir({ type: 'quitter' })).ok); await attendre(() => b.etat.salon && b.etat.salon.hote === b.moi.id, 'le nouvel hôte');
    assert.ok((await b.agir({ type: 'bot' })).ok); assert.ok((await b.agir({ type: 'demarrer' })).ok); await attendre(() => b.etat.salon.phase === 'regles', 'les règles');
    assert.equal(b.etat.salon.nomJeu, 'Sumo Néon'); assert.equal(a.etat.salons.length, 1); await pause(200); assert.equal(mort, false);
  } finally { for (const c of flux) c.abort(); p.kill('SIGKILL'); await fin; rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
