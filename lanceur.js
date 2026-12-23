// Ce que lance l'icône LAIP (Windows, Mac, Linux). Si LAIP tourne déjà, on ouvre juste l'écran télé.
// Sinon : le dossier de données habituel du système, le pare-feu si besoin, puis server.js.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ouvrirPage } from './lib/navigateur.js';
import { autoriser } from './lib/pare-feu.js';

export function dossierDonnees(os = process.platform, env = process.env, maison = homedir()) {
  if (env.PARTY_DONNEES) return env.PARTY_DONNEES;
  if (os === 'win32') return join(env.LOCALAPPDATA || join(maison, 'AppData', 'Local'), 'LAIP');
  if (os === 'darwin') return join(maison, 'Library', 'Application Support', 'LAIP');
  return join(env.XDG_DATA_HOME || join(maison, '.local', 'share'), 'laip');
}

// Le serveur prend 7777, ou 7787, 7797… si le port est occupé.
export async function dejaLance(port) {
  const vus = await Promise.all([0, 10, 20].map(async (n) => {
    const url = `http://localhost:${port + n}`;
    try { const x = await (await fetch(url + '/api/accueil', { signal: AbortSignal.timeout(1500) })).json(); return x.urls && Array.isArray(x.jeux) ? url : null; } catch { return null; }
  }));
  return vus.find(Boolean) || null;
}

// Deux doubles-clics de suite : le second attend le premier au lieu de démarrer un deuxième serveur.
export function enCours(fichier) {
  try {
    if (Date.now() - statSync(fichier).mtimeMs > 60000) return false;
    const pid = +readFileSync(fichier, 'utf8'); return pid !== process.pid && process.kill(pid, 0);
  } catch { return false; }
}

async function lancer() {
  const port = +process.env.PARTY_PORT || 7777, donnees = dossierDonnees(), verrou = join(donnees, 'lancement.txt');
  mkdirSync(donnees, { recursive: true });
  let url = await dejaLance(port);
  for (let i = 0; !url && i < 40 && enCours(verrou); i++) { await new Promise((o) => setTimeout(o, 500)); url = await dejaLance(port); }
  if (url) { console.log('LAIP est déjà lancé : ' + url); return ouvrirPage(url + '/tv'); }
  writeFileSync(verrou, String(process.pid));
  process.env.PARTY_DONNEES = donnees;
  // Une application ouverte depuis le bureau ne reçoit pas les dossiers du terminal, où se trouve la commande « claude ».
  if (process.platform !== 'win32') process.env.PATH = [process.env.PATH, '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).join(delimiter);
  if (process.env.LAIP_FIN) process.on('exit', (code) => { try { writeFileSync(process.env.LAIP_FIN, String(code)); } catch { /* disque plein */ } });
  autoriser(donnees, port).catch((e) => console.log('Pare-feu : ' + e.message));
  process.argv.push('--ouvrir');
  await import('./server.js');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await lancer();
