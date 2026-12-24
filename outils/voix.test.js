// L'installation d'un clic des dix voix, avec un faux modèle servi en local.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODELE, poserModele } from '../lib/voix-modele.js';

test('le modèle des voix : complet et vérifié, ou rien', async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-pose-')); mkdirSync(join(d, MODELE)); writeFileSync(join(d, MODELE, 'voice.bin'), 'x'.repeat(5000)); execFileSync('tar', ['-cjf', join(d, 'm.tar.bz2'), '-C', d, MODELE]);
  const b = readFileSync(join(d, 'm.tar.bz2')), S = createServer((q, r) => { if (q.url === '/coupe') { r.writeHead(200); r.write(b.subarray(0, 20)); return setTimeout(() => r.destroy(), 50); } if (q.url === '/muet') { r.writeHead(200); r.write('x'); return; } if (q.url === '/404') { r.writeHead(404); return r.end(); } r.end(b); });
  await new Promise((o) => S.listen(0, '127.0.0.1', o)); const base = `http://127.0.0.1:${S.address().port}`, a = { url: base + '/ok', taille: b.length, sha256: createHash('sha256').update(b).digest('hex') }, vers = join(d, 'donnees', 'voix'), vu = [];
  for (const [x, quoi] of [[{ url: base + '/coupe' }, /s’est arrêté/], [{ url: base + '/404' }, /s’est arrêté/], [{ url: base + '/muet' }, /s’est arrêté/], [{ sha256: 'non' }, /pas le bon/], [{ taille: 10 }, /s’est arrêté/]]) { await assert.rejects(poserModele(vers, () => {}, { ...a, ...x }, 400), quoi); assert.deepEqual(readdirSync(vers), [], 'aucun reste après un échec'); }
  await poserModele(vers, (p) => vu.push(p), a); assert.ok(existsSync(join(vers, MODELE, 'voice.bin'))); assert.deepEqual(readdirSync(vers), [MODELE]); assert.equal(vu.at(-1), 1);
  S.closeAllConnections(); S.close();
});
