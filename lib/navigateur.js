// Ouvre une page dans le navigateur de l'ordinateur, quel que soit le système.
import { spawn } from 'node:child_process';

export const commande = (url, os = process.platform) => (os === 'win32' ? ['cmd', ['/c', 'start', '', url]] : os === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]);
export function ouvrirPage(url) {
  const p = spawn(...commande(url), { detached: true, stdio: 'ignore', windowsHide: true });
  p.on('error', () => {}); // pas de navigateur : l'adresse est écrite dans la fenêtre
  p.unref();
}
