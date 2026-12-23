// Vérifie sur ce PC qu'un appel lancé en fond survit à l'arrêt du programme qui l'a lancé, sans utiliser Claude.
// node outils/ia-fond-essai.js
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lancerEnFond, nettoyerFond } from '../lib/ia-fond.js';

const dossier = process.argv[2] || join(mkdtempSync(join(tmpdir(), 'laip-fond-')), 'appels'), lent = "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>setTimeout(()=>console.log(JSON.stringify({type:'result',result:s+' '+process.pid})),4000))";
const demande = (n = '') => ({ dossier, cle: 'essai' + n, exe: process.execPath, args: ['-e', lent], options: {}, entree: 'bonjour', delai: 30 });
if (process.argv[2]) { lancerEnFond(demande()); setTimeout(() => process.exit(0), 800); }
else {
  spawnSync(process.execPath, [fileURLToPath(import.meta.url), dossier], { stdio: 'inherit' });
  const { pid } = JSON.parse(readFileSync(join(dossier, readdirSync(dossier).find((x) => x.endsWith('.json'))), 'utf8')), t = Date.now(), r = JSON.parse((await lancerEnFond(demande())).sortie);
  console.log(r.result === 'bonjour ' + pid ? '✓' : '✗', 'le même processus a répondu après l’arrêt de son lanceur,', Date.now() - t, 'ms');
  let kill; const p = lancerEnFond({ ...demande(2), suivi: (x) => (kill = x.kill) }).catch((e) => e.message); await new Promise((o) => setTimeout(o, 700)); const f = readdirSync(dossier).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(readFileSync(join(dossier, x), 'utf8')).pid).find((x) => x !== pid); kill(); await p; await new Promise((o) => setTimeout(o, 1500));
  let vit = true; try { process.kill(f, 0); } catch { vit = false; } console.log(vit ? '✗' : '✓', 'un arrêt demandé arrête bien le processus'); nettoyerFond(dossier);
}
