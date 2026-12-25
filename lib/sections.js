// Les sections de l'accueil. Un jeu de LAIP dit la sienne avec JEUX[jeu].section ; un jeu de l'atelier la tient de son style, choisi à la création.
// Un jeu qui ne dit rien est rangé d'après sa musique, sinon dans « À découvrir » : il ne disparaît jamais. Une section vide ne s'affiche pas.
export const SECTIONS = [
  { id: 'plateau', nom: 'Plateau et mini-jeux', court: 'Mini-jeux', icone: '🎲', couleur: '#ff6a4d' },
  { id: 'action', nom: 'Courses et bagarres', court: 'Action', icone: '🏁', couleur: '#ffc94a' },
  { id: 'frissons', nom: 'Fuites et frissons', court: 'Frissons', icone: '🧟', couleur: '#9ad86a' },
  { id: 'bluff', nom: 'Bluff et rôles secrets', court: 'Bluff', icone: '🎭', couleur: '#d9a6ff' },
  { id: 'questions', nom: 'Questions et fous rires', court: 'Questions', icone: '💬', couleur: '#ff9ac0' },
  { id: 'strategie', nom: 'Cartes et stratégie', court: 'Stratégie', icone: '♟️', couleur: '#8ec5ff' },
  { id: 'ensemble', nom: 'Tous contre le jeu', court: 'Ensemble', icone: '🤝', couleur: '#7fd8b4' },
  { id: 'piece', nom: 'Dans ta vraie pièce', court: 'Réalité augmentée', icone: '📱', couleur: '#6fd3e0' },
  { id: 'autres', nom: 'À découvrir', court: 'Autres', icone: '✨', couleur: '#f6efdc' },
];
const PAR_STYLE = { arcade: 'action', quiz: 'questions', mots: 'questions', soiree: 'questions', bluff: 'bluff', cartes: 'strategie', strategie: 'strategie', equipe: 'ensemble' };
const PAR_MUSIQUE = { horreur: 'frissons', bluff: 'bluff' };
const connue = (id) => SECTIONS.some((s) => s.id === id);
export const sectionDe = (j) => (connue(j.section) && j.section) || PAR_STYLE[j.style] || PAR_MUSIQUE[j.musique] || 'autres';
// Un mode (JEUX.blitz.mode.de === 'bete') partage l'entrée et les étoiles de son jeu ; il garde son identifiant dans l'historique.
export const racine = (JEUX, id) => (Object.hasOwn(JEUX, id) && JEUX[id].mode ? JEUX[id].mode.de : id);
