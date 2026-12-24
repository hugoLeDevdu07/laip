// Évasion : les niveaux. Le jeu de base ne change jamais (fouiller, brancher, sortir, marcher sans bruit) ; chaque lieu y ajoute
// une seule nouveauté, qui sert ou gêne les deux camps. Les effets se combinent : la « Nuit folle » en tire deux d'un coup.
// Ici : les textes, l'ordre, les réglages chiffrés et la difficulté juste de chaque lieu. Les règles sont dans zombies-monde.js.
export const EFFETS = {
  // L'éclair montre tout pendant 1 s, le tonnerre qui suit couvre les pas pendant 4,5 s : un risque, puis sa récompense, à chaque cycle.
  orage: { calme: [7, 12], gronde: 1.5, eclair: 1, tonnerre: 4.5, vue: 1.5, bruit: 0.35 },
  // La dynamo : courir éclaire loin mais se voit de loin, marcher cache mieux qu'en pleine lumière.
  panne: { marche: 0.62, course: 1.35, devine: 3.6 },
  // Le tapis porte tout le monde à la même vitesse. Il change de sens : aucun passage n'est bon pour toujours.
  tapis: { vitesse: 1.5, sens: 16, previent: 2.5, long: 1.7 },
  // Le conduit sauve d'une poursuite, mais il s'entend à la sortie, se referme et refuse les fusibles.
  conduits: { paires: 2, attente: 0.45, ferme: 9, bruit: 6 },
  // Le bruit de tous remplit une seule jauge. Pleine, la Dame-Jeanne se lève.
  dame: { baisse: 0.035, veille: 11, sursaut: 1.2 },
};
export const NIVEAUX = [
  { cle: 'distillerie', effets: [], nom: 'La Distillerie', icone: '🥃', texte: 'Fouillez, rallumez, sortez. Et marchez : courir s’entend.', zombie: 'Tendez l’oreille : ceux qui courent s’entendent.' },
  { cle: 'orage', effets: ['orage'], nom: 'La Verrière', icone: '⛈️', texte: 'L’orage gronde, puis l’éclair vous montre à tous les zombies proches. Mais tant que le tonnerre roule, vous pouvez courir sans bruit.', zombie: 'L’éclair te montre les fuyards sur ton plan. Puis le tonnerre couvre leurs pas.' },
  { cle: 'panne', effets: ['panne'], nom: 'Les Caves noires', icone: '🔦', texte: 'Plus de courant. Courir fait tourner ta dynamo : tu éclaires loin, et on te voit de loin. Chaque fusible rallume des salles.', zombie: 'Dans le noir, tu ne devines un marcheur que de tout près. Celui qui court brille.' },
  { cle: 'tapis', effets: ['tapis'], nom: 'La Chaîne', icone: '⚙️', texte: 'Des tapis roulants traversent les portes. Dans le bon sens ils te portent, à contresens ils te freinent. Et ils s’inversent.', zombie: 'Les tapis te portent aussi. Attends-les au bout.' },
  { cle: 'conduits', effets: ['conduits'], nom: 'Le Centre de tri', icone: '🌀', texte: 'Pose-toi sur une bouche d’air : elle te recrache à la bouche de même couleur. C’est bruyant, et ça ne prend pas les fusibles.', zombie: 'Les bouches d’air t’avalent aussi, si tu es humain. Écoute où elles recrachent.' },
  { cle: 'dame', effets: ['dame'], nom: 'Chez la Dame-Jeanne', icone: '😴', texte: 'Une géante dort. Tous vos bruits remplissent la même jauge. Pleine, elle se lève pendant 11 secondes.', zombie: 'Tes bonds remplissent sa jauge. Réveille la géante.' },
];
export const niveauDe = (cle) => NIVEAUX.find((n) => n.cle === cle) || NIVEAUX[0];
const hasard = (l) => l[Math.floor(Math.random() * l.length)];
// Deux nouveautés à la fois, une paire différente de la précédente.
export function folle(avant) {
  const l = NIVEAUX.filter((n) => n.effets.length); let a, b, cle; do { a = hasard(l); b = hasard(l); cle = [a, b].sort((x, y) => l.indexOf(x) - l.indexOf(y)).map((n) => n.cle).join('+'); } while (a === b || cle === avant);
  return paire(cle);
}
export function paire(cle) { const [a, b] = cle.split('+').map(niveauDe); return { cle, effets: [...a.effets, ...b.effets], nom: 'Nuit folle', icone: a.icone + b.icone, texte: a.texte, texte2: b.texte, zombie: a.zombie, zombie2: b.zombie }; }
// Le nom des dix genres de salles, selon le lieu : même mobilier, autre endroit.
const N = (...l) => Object.fromEntries(['alambics', 'chai', 'bouteilles', 'bureau', 'chaufferie', 'labo', 'bar', 'entrepot', 'vestiaire', 'cuisine'].map((k, i) => [k, l[i]]));
export const SALLES_DE = {
  orage: N('Serre aux houblons', 'Séchoir', 'Mise en pot', 'Bureau vitré', 'Paratonnerre', 'Herbier', 'Jardin d’hiver', 'Remise', 'Passerelle', 'Terrasse'),
  panne: N('Cuves mortes', 'Vieux chai', 'Boyau', 'Crypte', 'Fosse', 'Réserve secrète', 'Caveau', 'Éboulis', 'Ossuaire', 'Citerne'),
  tapis: N('Rinçage', 'Mise en fût', 'Bouchage', 'Contremaîtres', 'Moteurs', 'Contrôle', 'Cantine', 'Expédition', 'Pointeuse', 'Étiquetage'),
  conduits: N('Compresseurs', 'Colis perdus', 'Tri rapide', 'Guichet', 'Soufflerie', 'Rayons X', 'Salle de repos', 'Quai', 'Sacs postaux', 'Tampons'),
  dame: N('Bain de la Dame', 'Sa cave', 'Ses flacons', 'Son boudoir', 'Cheminée', 'Ses remèdes', 'Salon', 'Débarras', 'Garde-robe', 'Office'),
};
// Ce que chaque nouveauté change à la difficulté juste, par nombre de zombies humains (0 à 4) : négatif si elle aide plutôt les
// zombies, positif si elle aide plutôt les fuyards. Trouvé en simulation (node outils/zombies-mesures.js ecarts).
export const ECARTS = {
  orage: [0.7, 0.2, 0.3, 0.1, 0.1],
  panne: [0.5, 0.1, 0.5, -0.3, -0.3],
  tapis: [-0.6, -0.5, -0.3, -0.3, -0.6],
  conduits: [0.3, 0.4, 0.2, 0, -0.3],
  dame: [-0.8, -0.8, -0.8, -0.8, -0.7],
};
