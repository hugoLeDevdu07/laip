// Combien de questions de culture générale reviennent, soirée après soirée, pour le même groupe d'amis ?
// node outils/questions-mesures.js [soirées] [questions par soirée] [nouvelles questions de Claude par soirée]
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beteVierge } from '../lib/bete.js';
import { ouvrir } from '../lib/db.js';
import { profilVierge } from '../lib/memoire.js';
import { enReserve, piocher, ranger } from '../lib/questions.js';

const [soirees = 40, parSoiree = 12, neuves = 0] = process.argv.slice(2).map(Number);
const pf = { bete: beteVierge(), db: ouvrir(mkdtempSync(join(tmpdir(), 'laip-q-'))) };
const joueurs = ['Ana', 'Bob', 'Cléo', 'Dan'].map((pseudo) => ({ id: pf.db.creerJoueur({ pseudo, emoji: '🦊', couleur: '#fff', majeur: true, boit: false, limite: 0 }), profil: profilVierge() }));
const themesLivres = [...new Set(enReserve(pf, 'culture').map((q) => q.cat))], vues = new Set(); let premiere = 0, serrees = 0, themes = 0, total = 0;
for (let k = 0; k < soirees; k++) {
  const s = { pf, joueurs, themesPoses: [] }, soir = [];
  for (let i = 0; i < parSoiree; i++) {
    const q = piocher(s, 'culture', 2); total++;
    if (vues.has(q.cle) && !premiere) premiere = total; vues.add(q.cle);
    if (soir.slice(-3).some((x) => x.cat === q.cat)) serrees++; soir.push(q);
  }
  themes += new Set(soir.map((q) => q.cat)).size;
  if (neuves) ranger(pf, 'culture', Array.from({ length: neuves }, (_, i) => ({ cat: themesLivres[(k * neuves + i) % themesLivres.length], diff: 2, texte: `Zinzin${k}x${i} machin${k}x${i} ?`, bonne: `r${k}x${i}`, faux: ['a', 'b', 'c'] })));
}
console.log({ réserve: enReserve(pf, 'culture').length, posées: total, différentes: vues.size, 'première répétition à la question': premiere || 'aucune', 'thèmes par soirée': (themes / soirees).toFixed(1), 'même thème à moins de trois questions': serrees });
