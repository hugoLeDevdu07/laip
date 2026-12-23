// Passe un jeu de l'atelier aux contrôles automatiques, sans Claude : parties simulées, écrans, images.
// node outils/atelier-controle.js <dossier avec logique.js, ecran.js, style.css> [style] [dossier des images]
// Sans dossier (ou "") : les jeux modèles (lib/atelier/exemples). LAIP_NAVIGATEUR=<chemin> choisit le navigateur.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { garderImages, ouvrirBanc } from './atelier-banc.js';

const [ou, style = 'arcade', images] = process.argv.slice(2), lire = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : ''), EX = fileURLToPath(new URL('../lib/atelier/exemples/', import.meta.url)), { a, fermer } = await ouvrirBanc();
const jeux = ou ? [{ nom: ou, style, min: 2, max: 8, minutes: 3, c: { logique: lire(join(ou, 'logique.js')), ecran: lire(join(ou, 'ecran.js')), css: lire(join(ou, 'style.css')) } }]
  : [['etoiles', 'arcade', 1.4], ['majorite', 'soiree', 1.5]].map(([nom, st, minutes]) => ({ nom, style: st, min: st === 'soiree' ? 3 : 2, max: 8, minutes, c: { logique: lire(join(EX, nom + '.logique.js')), ecran: lire(join(EX, nom + '.ecran.js')), css: lire(join(EX, nom + '.style.css')) } }));
let mal = 0;
for (const j of jeux) {
  const f = ou && lire(join(ou, 'jeu.json')), t = Date.now(), r = await a.simuler({ ambiance: 'nuit', contrat: 2, ...j, ...(f ? (({ min, max, minutes, ambiance, style: x, collectif }) => ({ min, max, minutes, ambiance, style: x, collectif }))(JSON.parse(f)) : {}) }, j.c);
  console.log(`\n${j.nom} (${((Date.now() - t) / 1000).toFixed(0)} s, écrans ${r.ecranVerifie ? 'contrôlés' : 'non contrôlés'}, ${(r.images || []).length} images)\n${r.mesures}`); for (const e of r.erreurs) console.log('  ✗', e); if (r.erreurs.length) mal++;
  if (images) garderImages(images, j.nom.split(/[\\/]/).filter(Boolean).pop(), r.images);
}
await fermer(); process.exit(mal ? 1 : 0);
