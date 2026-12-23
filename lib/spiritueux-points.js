// Les points de Spiritueux, et pourquoi ils valent ça.
// Le vœu : à N joueurs, une proie sur N est désignée. Le prix monte avec N pour que le vœu vaille toujours entre 0,5 et 1 point en moyenne.
// Le flair : quatre suspects au plus, donc au moins 0,5 point en répondant au hasard, davantage en ayant bien regardé.
// Les deux se paient l'un l'autre : pousser fort fait gagner le vœu plus souvent, mais donne plus souvent 2 points à sa proie, qui annule le vœu en prime.
export const prixVoeu = (n) => (n <= 4 ? 3 : n <= 6 ? 4 : n <= 8 ? 5 : 6);
export const FLAIR = 2, DEFI = 1; // relever le défi console un peu celui que le verre a choisi, s'il convainc la table
export function compter({ ids, proies, designe, accuse, fois = 1 }) {
  const chasseur = Object.fromEntries(ids.map((id) => [proies[id], id])), lignes = {};
  for (const id of ids) { const ch = chasseur[id], trouve = !!ch && accuse[id] === ch, proie = proies[id], demasque = accuse[proie] === id, voeu = proie === designe; lignes[id] = { proie, chasseur: ch, accuse: accuse[id] || null, trouve, demasque, voeu, pts: fois * ((voeu && !demasque ? prixVoeu(ids.length) : 0) + (trouve ? FLAIR : 0)) }; }
  const coupable = chasseur[designe] || null, retourne = !!coupable && accuse[designe] === coupable;
  return { lignes, designe, coupable, retourne, paie: retourne ? coupable : designe };
}
