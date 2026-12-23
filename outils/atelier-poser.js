// Met dans LAIP un jeu fabriqué à part (atelier-creer.js) : il arrive à l'essai, visible de son seul créateur, qui le publie quand il lui plaît.
// À faire LAIP arrêté, ou juste avant de le redémarrer : les jeux sont lus au démarrage.
// node outils/atelier-poser.js <dossier du jeu> <dossier de données de LAIP> <numéro du profil créateur>
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { poserJeu } from './atelier-banc.js';

const [source, donnees, numero] = process.argv.slice(2), base = donnees && join(donnees, 'party.db');
if (!numero || !existsSync(base)) { console.error('Usage : node outils/atelier-poser.js <dossier du jeu> <dossier de données> <numéro du profil>'); process.exit(1); }
const db = new DatabaseSync(base, { readOnly: true }), p = db.prepare('SELECT id, pseudo, emoji FROM joueurs WHERE id = ?').get(+numero); db.close();
if (!p) { console.error('Aucun profil ne porte ce numéro.'); process.exit(1); }
const j = poserJeu(source, donnees, { ...p }); console.log(`« ${j.nom} » est posé, à l'essai. Il apparaîtra au prochain démarrage de LAIP.`);
