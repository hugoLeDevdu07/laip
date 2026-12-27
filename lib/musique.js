// La bande son : quel style pour quel jeu. Les morceaux eux-mêmes sont composés dans public/musique.js.
export const MUSIQUES = ['maison', 'techno', 'horreur', 'arcade', 'funk', 'neon', 'bluff', 'tropical', 'porcelaine', 'noel', 'express', 'carnaval', 'hyper', 'cardio', 'taverne', 'surprise'];
// Un jeu peut donner son style avec JEUX[jeu].musique. Sinon : ce tableau, ou le genre pour les jeux de l'atelier.
const JEUX = { bete: 'maison', blitz: 'techno', masques: 'bluff', evasion: 'arcade', ascenseur: 'horreur' };
const GENRES = { arcade: 'arcade', quiz: 'funk', bluff: 'bluff', cartes: 'bluff', strategie: 'neon', mots: 'funk', equipe: 'neon', soiree: 'tropical' };
export const musiqueDe = (jeu, fiche) => (fiche && (MUSIQUES.includes(fiche.musique) ? fiche.musique : GENRES[fiche.style])) || JEUX[jeu] || 'maison';

// Le PC se souvient du dernier volume, et du style choisi pour chaque jeu.
const memoire = (db) => ({ volume: 2, styles: {}, ...(db.reglage('sons') || {}) });
export function sonDuJeu(db, jeu, fiche) {
  const m = memoire(db);
  return { style: Object.hasOwn(m.styles, jeu) && MUSIQUES.includes(m.styles[jeu]) ? m.styles[jeu] : musiqueDe(jeu, fiche), volume: m.volume };
}
export function reglerSon(db, jeu, options, o) {
  if (MUSIQUES.includes(o.style)) {
    options.style = o.style; options.musique = true; // choisir un style, c'est vouloir l'entendre
    const m = memoire(db); db.reglage('sons', { ...m, styles: { ...m.styles, [jeu]: o.style } });
  }
  if ([0, 1, 2, 3].includes(o.volume)) {
    options.musique = o.volume > 0; // couper vaut pour cette partie seulement
    if (o.volume) { options.volume = o.volume; db.reglage('sons', { ...memoire(db), volume: o.volume }); }
  }
}
