// Évasion : les modes. Ils changent qui poursuit, jamais comment on joue. Le premier réglage est le nombre de zombies : en passer
// un de 4 à 3 vaut environ 20 points de chances de sortir, bien plus que toute la vivacité qu'on peut leur retirer.
// Tout est réglé avec des joueurs simulés aussi maladroits que de vrais humains (GAUCHE), et non avec les joueurs IA, trop bons :
// à 0,6 ils sortent, courent et marquent comme dans les 13 premières vraies parties (30 % dehors à 4 zombies, 37 % du temps en
// course, 124 points par manche ; en vrai 29 à 41 %, 19 à 36 % et 122 points).
export const GAUCHE = 0.6;
// zombies : combien, selon le nombre de fuyards. cible : la part de fuyards dehors visée. antidote : jusqu'à combien de fuyards chacun
// part avec le sien. places : zombies humains au plus. juste : la pression qui atteint la cible, par nombre de fuyards à partir de 2,
// puis ce qu'il faut y ajouter par zombie humain (node outils/zombies-mesures.js modes). points : ce qui rend un zombie humain aussi
// payé qu'un fuyard en moyenne, puisque la cible n'est pas toujours d'un sur deux.
export const MODES = {
  tranquille: { nom: 'Tranquille', icone: '🕯️', texte: 'Deux zombies, trois à partir de cinq fuyards, et un antidote chacun. Environ trois sur quatre s’en sortent.', zombies: (f) => (f >= 5 ? 3 : 2), cible: 0.75, antidote: 8, places: 2, points: 2, juste: [1.5, 1.8, 2.4, 0.7, 0.7, 1.6, 1.8], humain: [0, -0.8, -1.6] },
  equilibre: { nom: 'Équilibré', icone: '⚖️', texte: 'Trois zombies. Un peu plus d’une chance sur deux de sortir.', zombies: () => 3, cible: 0.55, antidote: 4, places: 4, points: 1.1, juste: [0.9, 0.9, 1.8, -0.5, -0.3, 0.6, 0.8], humain: [0, -0.9, -1, -1.4, -2.5] },
  renforts: { nom: 'Renforts', icone: '⏰', texte: 'Un seul zombie au début, puis un de plus toutes les 12 secondes, jusqu’à quatre. Ne traînez pas.', zombies: () => 1, max: 4, chaque: 12, cible: 0.55, antidote: 3, places: 2, points: 0.8, juste: [2, 3, 1, 0.8, 1.5, 1.7, 2.3], humain: [0, -0.8, -2.6] },
  fleau: { nom: 'Le Fléau', icone: '👹', texte: 'Un seul poursuivant, mais presque aussi rapide que vous, et il bondit sans cesse. À trois ou plus, l’un de vous peut le jouer.', zombies: () => 1, fleau: true, fixe: true, cible: 0.5, antidote: 3, places: 1, points: 0.7, juste: [0.8, 2.2, -0.1, 0.2, 1.9, 3, 3], humain: [0, 2] },
  feroce: { nom: 'Féroce', icone: '🔥', texte: 'Quatre zombies en pleine forme. Un sur trois s’en sort.', fixe: true, zombies: () => 4, cible: 0.35, antidote: 3, places: 4, points: 0.57, juste: [0.3, 0.1, -1.6, -1.1, -1.1, -0.3, 0.1], humain: [0, 0.3, -0.4, -0.3, -0.5] },
};
// Ce que chaque nouveauté des lieux ajoute à la pression, sans puis avec des zombies humains (node outils/zombies-mesures.js ecarts).
export const ECARTS = { orage: [0.3, 0.3], panne: [-0.3, -0.4], tapis: [-0.5, -0.5], conduits: [-0.1, -0.2], dame: [-1.5, -1.4] };

export const placesDe = (cle, joueurs) => Math.max(0, Math.min(MODES[cle].places, joueurs - 2));
export function pressionDe(cle, f, z, effets = []) { const m = MODES[cle]; return m.juste[Math.max(0, Math.min(6, f - 2))] + m.humain[Math.min(z, m.humain.length - 1)] + effets.reduce((p, e) => p + ECARTS[e][z ? 1 : 0], 0); }
// Tout ce qu'il faut à une manche (constructeur de Monde) pour f fuyards et z zombies humains.
// « retrait » : les zombies rentrés se coucher parce que le groupe perdait trop (voir adapter).
export function manche(cle, f, z, effets = [], ecart = 0, retrait = 0) {
  const m = MODES[cle], r = m.fixe || m.max ? 0 : retrait, n = Math.max(z, 1, m.zombies(f) - r);
  return { chasseursIA: n - z, renforts: m.max ? { max: Math.max(2, m.max - retrait), chaque: m.chaque } : null, fleau: !!m.fleau, antidotes: f <= m.antidote && !(m.fleau && z), // face à un Fléau humain, pas d'antidote : il est aussi gauche que ses proies
    pointsZombie: m.points, effets, pression: pressionDe(cle, f, z, effets) + ecart };
}
// Combien de zombies en tout, arrivées comprises.
export const combien = (m, z) => Math.max(m.chasseursIA + z, m.renforts ? m.renforts.max : 0);

// Le jeu suit le groupe, manche après manche et partie après partie : il vise toujours la cible du mode. L'élan rend les zombies plus
// ou moins vifs. Ça ne vaut qu'environ 8 points de chances par unité : quand ça ne suffit plus, un zombie rentre se coucher, et il
// revient quand le groupe s'en sort trop bien. part : la part de fuyards humains sortis. ia : reste-t-il des zombies IA à renvoyer ?
export function adapter({ elan = 0, retrait = 0 }, part, cle, ia = true) {
  const m = MODES[cle]; elan = Math.max(-3, Math.min(1.5, elan + (part - m.cible) * 2.5));
  if (!m.fixe && ia && elan <= -2 && retrait < 2) { retrait++; elan = 0; } else if (retrait && elan >= 1.2) { retrait--; elan = 0; }
  return { elan, retrait };
}
