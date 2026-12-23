// LAIP se lance ici. Ce petit programme surveille le vrai serveur (serveur.js) : il le relance quand l'application demande
// un redémarrage pour charger une mise à jour (code 75), ou s'il plante en pleine soirée.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.env.LAIP_ENFANT) await import('./serveur.js');
else {
  let enfant, debut, args = process.argv.slice(2);
  const lancer = () => {
    debut = Date.now();
    enfant = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...args], { env: { ...process.env, LAIP_ENFANT: '1' }, stdio: ['inherit', 'inherit', 'inherit', 'ipc'], windowsHide: true });
    args = args.filter((a) => a !== '--ouvrir'); // le navigateur ne s'ouvre qu'une fois
    enfant.on('exit', (code) => {
      if (code === 75 || (code && Date.now() - debut > 30000)) return void setTimeout(lancer, 600);
      process.exit(code ?? 0);
    });
  };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => enfant.kill(s)); // le serveur sauve, puis s'arrête
  lancer();
}
