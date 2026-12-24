// Quels choix la Bête devine-t-elle mieux qu'au hasard, et mieux qu'en répétant l'habitude de chacun, tous joueurs confondus ? Lecture seule, aucun nom.
// node outils/paris-bilan.js <dossier des données>
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { compter, verdict } from '../lib/paris.js';
const dossier = process.argv[2]; if (!dossier) { console.log('Donne le dossier des données, celui où se trouve party.db.'); process.exit(1); }
const db = new DatabaseSync(join(dossier, 'party.db'), { readOnly: true });
const l = compter(db.prepare('SELECT joueur, quoi, options, choix, pari, hasard FROM decisions ORDER BY id').all().map((r) => ({ ...r, options: JSON.parse(r.options) }))).sort((a, b) => b.n - a.n), pc = (v, n) => Math.round(100 * v / n);
console.table(l.map((x) => ({ choix: x.quoi, joueurs: x.joueurs, paris: x.n, 'justes %': pc(x.justes, x.n), 'habitude %': pc(x.habitude, x.n), 'hasard %': pc(x.attendu, x.n), verdict: { peu: 'trop peu', hasard: 'comme le hasard', habitude: 'connaît l’habitude', anticipe: 'anticipe' }[verdict(x)] })));
