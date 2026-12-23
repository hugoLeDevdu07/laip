// Un appel long à Claude, dans un processus à part que l'arrêt ou la mise à jour de LAIP ne coupe pas. L'entrée, la sortie et le numéro du processus sont dans des fichiers :
// au redémarrage, la même demande (même clé) retrouve la réponse déjà écrite, ou attend celle qui s'écrit encore.
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { uptime } from 'node:os';
import { join } from 'node:path';

const lire = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
// Un numéro de processus peut resservir après un redémarrage du PC : une fiche plus vieille que ce démarrage ne compte pas.
const vit = (m) => { if (!m || !m.pid || m.debut < Date.now() - uptime() * 1000 - 5000) return false; try { process.kill(m.pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function tuer(m) { if (!vit(m)) return; if (process.platform === 'win32') execFile('taskkill', ['/PID', String(m.pid), '/T', '/F'], { windowsHide: true }, () => {}); else try { process.kill(-m.pid, 'SIGTERM'); } catch { /* déjà fini */ } }
const fiche = (f) => { try { return JSON.parse(lire(f + '.json')); } catch { return null; } };
const oublier = (f) => { for (const x of ['.json', '.entree', '.sortie', '.erreur']) rmSync(f + x, { force: true, maxRetries: 3, retryDelay: 100 }); };

// Rend { sortie, erreur } quand le processus a fini, ou rejette avec lent: true passé le délai, compté depuis le vrai début.
export function lancerEnFond({ dossier, cle, exe, args, options, entree, delai, suivi }) {
  mkdirSync(dossier, { recursive: true }); const f = join(dossier, createHash('sha256').update(cle).digest('hex').slice(0, 24)); let m = fiche(f), arrete = false;
  if (m && !vit(m) && !/"type"\s*:\s*"result"/.test(lire(f + '.sortie'))) { oublier(f); m = null; } // mort avant d'avoir répondu
  if (!m) {
    writeFileSync(f + '.entree', entree); const fd = [openSync(f + '.entree', 'r'), openSync(f + '.sortie', 'w'), openSync(f + '.erreur', 'w')];
    let p; try { p = spawn(exe, args, { ...options, stdio: fd, detached: true, windowsHide: true }); } finally { fd.forEach((x) => closeSync(x)); }
    m = { pid: p.pid, debut: Date.now() }; p.on('error', (e) => { m.panne = e; }); p.on('exit', () => { m.fini = true; }); p.unref(); if (p.pid) writeFileSync(f + '.json', JSON.stringify(m));
  }
  // kill arrête pour de bon, à la demande d'un joueur ; quitter LAIP ne l'appelle pas.
  if (suivi) suivi({ enFond: true, kill: () => { arrete = true; tuer(m); } });
  return new Promise((oui, non) => {
    (function voir() {
      if (m.panne) { oublier(f); return non(m.panne); } if (arrete) return non(new Error('Appel arrêté.'));
      if (m.fini || !vit(m)) return oui({ sortie: lire(f + '.sortie'), erreur: lire(f + '.erreur'), oublier: () => oublier(f) });
      if (Date.now() - m.debut > delai * 1000) { tuer(m); setTimeout(() => oublier(f), 1500).unref(); return non(Object.assign(new Error(`Claude a mis plus de ${Math.round(delai / 60)} minutes à répondre.`), { lent: true })); }
      setTimeout(voir, 400);
    })();
  });
}
// Le jeu est fini, abandonné ou relancé : plus rien ne doit tourner ni rester.
export function nettoyerFond(dossier) {
  if (!existsSync(dossier)) return; for (const x of readdirSync(dossier)) if (x.endsWith('.json')) tuer(fiche(join(dossier, x.slice(0, -5))));
  try { rmSync(dossier, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows tient encore un fichier : il partira la prochaine fois */ }
}
