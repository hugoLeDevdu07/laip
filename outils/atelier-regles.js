// Récrit le texte des règles d'un jeu de l'atelier, sans Claude et sans toucher à son code : une version de plus, publiée si l'actuelle l'était.
// LAIP doit être arrêté. node outils/atelier-regles.js <dossier de données> <id du jeu> <fichier texte, une règle par ligne>
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { creerAtelier } from '../lib/atelier/index.js';

const [donnees, id, fichier] = process.argv.slice(2);
if (!donnees || !id || !fichier || !existsSync(join(donnees, 'jeux', id, 'jeu.json'))) { console.error('Usage : node outils/atelier-regles.js <dossier de données> <id du jeu> <fichier texte>'); process.exit(1); }
const a = creerAtelier({ db: { reglage: () => null, joueur: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, donnees);
const j = a.recrireRegles(id, readFileSync(fichier, 'utf8').split(/\r?\n/));
console.log(`« ${j.nom} » : version ${j.version}${j.version === j.versionPublique ? ', publiée' : ''}, ${j.regles.join(' ').length} caractères de règles.`);
