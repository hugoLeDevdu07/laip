// Undercover : les règles pures, sans réseau ni horloge. Le jeu (undercover.js) et les mesures (outils/undercover-mesures.js) s'en servent tous les deux.
// Deux rôles : le civil a le mot, l'imposteur a un mot voisin et ne le sait pas. Un troisième en option, dès 5 joueurs : Mr. White n'a pas de mot et le sait.
// Le camp « infiltres », dans le code, réunit les imposteurs et Mr. White.

// Selon le nombre de joueurs : combien d'infiltrés, la part des manches que les civils gagnent à une table normale (mesurée), et ce que vaut une victoire des infiltrés.
// Choisi avec outils/undercover-mesures.js : la prime est juste assez haute ou basse pour que chaque camp rapporte autant en moyenne.
// Avec Mr. White, il prend la place d'un imposteur. Sauf à 5 : un seul imposteur dans tous les cas, et Mr. White s'y ajoute. Seul contre quatre, l'imposteur gagne rarement : sa prime est la plus haute.
const TABLES = {
  sans: { 3: [1, 0.57, 5], 4: [1, 0.73, 8], 5: [1, 0.86, 17], 6: [2, 0.65, 6], 7: [2, 0.81, 12], 8: [3, 0.61, 5], 9: [3, 0.79, 11], 10: [4, 0.61, 5], 11: [4, 0.77, 11], 12: [5, 0.59, 5] },
  avec: { 5: [2, 0.38, 2], 6: [2, 0.55, 5], 7: [2, 0.61, 5], 8: [3, 0.50, 4], 9: [3, 0.58, 5], 10: [3, 0.63, 6], 11: [4, 0.58, 5], 12: [4, 0.61, 6] },
};
export const MIN_WHITE = 5; // à moins de cinq, il n'y a qu'un infiltré : autant que ce soit un imposteur
const borner = (n) => Math.max(3, Math.min(12, n)), ligne = (n, white) => TABLES[white && n >= MIN_WHITE ? 'avec' : 'sans'][borner(n)];
export function composition(n, white = false) { const whites = +(!!white && n >= MIN_WHITE); return { imposteurs: ligne(n, white)[0] - whites, whites }; }
export const cible = (n, white) => ligne(n, white)[1];
// À trois, un seul vote décide de tout, sur un seul indice chacun : on fait donc deux tours d'indices avant de voter.
export const toursAvantVote = (n) => (n <= 3 ? 2 : 1);
// `serre` va de -1 (mots éloignés) à 1 (presque jumeaux). À la cible, les hausses et les baisses s'annulent en moyenne.
export const resserrer = (serre, n, civilsGagnent, white) => Math.max(-1, Math.min(1, serre + ((civilsGagnent ? 1 : 0) - cible(n, white)) * 0.3));
export const poidsEcart = (serre, ecart) => Math.exp(serre * (ecart - 2) * 1.5);
// Mr. White n'a pas de mot, mais il devine mieux après avoir beaucoup écouté. Sert aux mesures et aux joueurs IA.
export const chanceDeDeviner = (tours) => Math.min(0.4, 0.15 + 0.08 * tours);

// Les manches : assez pour que chacun ait une vraie chance de changer de rôle, sans dépasser la demi-heure en partie normale.
export const manches = (n, duree) => (n <= 5 ? { court: 2, normal: 4, long: 6 } : n <= 8 ? { court: 2, normal: 3, long: 5 } : { court: 1, normal: 2, long: 3 })[duree];

// Les infiltrés gagnent dès qu'ils sont aussi nombreux que les civils : ceux-ci ne peuvent plus gagner un vote. Les civils gagnent quand il n'y a plus d'infiltré.
export function vainqueur(vivants) { // vivants : la liste des rôles encore à table
  const inf = vivants.filter((r) => r !== 'civil').length;
  return !inf ? 'civils' : inf >= vivants.length - inf ? 'infiltres' : null;
}
// Le dépouillement : { id: nombre de voix } donne celui qui part, ou les ex æquo.
export function depouiller(votes) {
  const voix = {}; for (const c of Object.values(votes)) voix[c] = (voix[c] || 0) + 1;
  const max = Math.max(0, ...Object.values(voix)), tete = Object.keys(voix).filter((c) => voix[c] === max);
  return { voix, max, tete };
}

// Les points. Un camp gagne ensemble, éliminés compris. Si Mr. White, démasqué, trouve le mot des civils, tous les infiltrés gagnent.
//   flair : une voix de civil contre un infiltré. survie : un infiltré qui passe un vote. fantome : un éliminé qui a deviné qui partirait.
export const GAINS = { flair: 1, survie: 1, fantome: 1, civils: 3 };
export const gainInfiltres = (n, white) => ligne(n, white)[2];
export const gainCamp = (role, camp, n, white) => (role === 'civil' ? (camp === 'civils' ? GAINS.civils : 0) : camp === 'infiltres' ? gainInfiltres(n, white) : 0);

// Comparer des mots : sans accents, sans article, sans pluriel, avec une faute de frappe permise dans les mots assez longs.
export const lisser = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
const nu = (t) => lisser(t).replace(/^(l|le|la|les|un|une|des|du|de la|d) /, '').split(' ').map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m)).join(' ');
export function distance(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const m = [i]; for (let j = 1; j <= b.length; j++) m[j] = Math.min(m[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = m; }
  return l[b.length];
}
// autre : le mot des imposteurs. Une faute de frappe ne doit pas faire passer l'un pour l'autre.
export function memeMot(essai, mot, autre = '') {
  const e = nu(essai), m = nu(mot); if (!e) return false; if (e === m) return true;
  const d = distance(e, m); return d <= (m.length >= 9 ? 2 : m.length >= 5 ? 1 : 0) && (!autre || d < distance(e, nu(autre)));
}
// Un indice ne doit pas contenir le mot, ni un mot de la même famille.
export function trahit(indice, mot) {
  const M = nu(mot).split(' ').filter((x) => x.length > 2), I = nu(indice).split(' ').filter((x) => x.length > 2);
  return nu(indice) === nu(mot) || M.some((m) => I.some((i) => i === m || (m.length > 3 && i.length > 3 && (i.startsWith(m.slice(0, 5)) || (m.length > 4 && i.includes(m)) || (i.length > 4 && m.includes(i))))));
}
