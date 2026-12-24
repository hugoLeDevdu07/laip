// Quels choix la Bête devine-t-elle mieux qu'au hasard, tous joueurs confondus ? Lecture seule, aucun nom.
// node outils/paris-bilan.js <dossier des données>
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { verdict } from '../lib/paris.js';
const dossier = process.argv[2]; if (!dossier) { console.log('Donne le dossier des données, celui où se trouve party.db.'); process.exit(1); }
const db = new DatabaseSync(join(dossier, 'party.db'), { readOnly: true });
const l = db.prepare('SELECT quoi, COUNT(DISTINCT joueur) joueurs, COUNT(*) n, SUM(pari=choix) justes, SUM(hasard) attendu, SUM(hasard*(1-hasard)) variance FROM decisions GROUP BY quoi ORDER BY n DESC').all();
console.table(l.map((x) => ({ choix: x.quoi, joueurs: x.joueurs, paris: x.n, 'justes %': Math.round(100 * x.justes / x.n), 'hasard %': Math.round(100 * x.attendu / x.n), verdict: { peu: 'trop peu', hasard: 'comme le hasard', mieux: 'mieux que le hasard' }[verdict(x)] })));
