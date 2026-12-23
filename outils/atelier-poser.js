// Met dans LAIP un jeu fabriqué à part (atelier-creer.js) : il arrive à l'essai, visible de son seul créateur, qui le publie quand il lui plaît.
// À faire LAIP arrêté, ou juste avant de le redémarrer : les jeux sont lus au démarrage.
// node outils/atelier-poser.js <dossier du jeu> <dossier de données de LAIP> <numéro du profil créateur>
// node outils/atelier-poser.js <dossier du jeu> <dossier de données> version <version de départ> "<ce qui change>" : une version de plus d'un jeu déjà posé.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ajouterVersion, poserJeu } from './atelier-banc.js';

const [source, donnees, numero, depuis, quoi] = process.argv.slice(2), base = donnees && join(donnees, 'party.db');
if (!numero || !existsSync(base)) { console.error('Usage : node outils/atelier-poser.js <dossier du jeu> <dossier de données> <numéro du profil>'); process.exit(1); }
if (numero === 'version') { const j = ajouterVersion(source, donnees, +depuis, quoi || 'Corrections'); console.log(`« ${j.nom} » : version ${j.version}, à l'essai. Elle apparaîtra au prochain démarrage de LAIP.`); process.exit(0); }
const db = new DatabaseSync(base, { readOnly: true }), p = db.prepare('SELECT id, pseudo, emoji FROM joueurs WHERE id = ?').get(+numero); db.close();
if (!p) { console.error('Aucun profil ne porte ce numéro.'); process.exit(1); }
const j = poserJeu(source, donnees, { ...p }); console.log(`« ${j.nom} » est posé, à l'essai. Il apparaîtra au prochain démarrage de LAIP.`);
