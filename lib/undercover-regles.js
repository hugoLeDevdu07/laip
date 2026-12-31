// Undercover : les règles pures, sans réseau ni horloge. Le jeu (undercover.js) et les mesures (outils/undercover-mesures.js) s'en servent tous les deux.
// Deux rôles : le civil a le mot, l'imposteur a un mot voisin et ne le sait pas. Un troisième en option, dès 5 joueurs : Mr. White n'a pas de mot et le sait.
// Le camp « infiltres », dans le code, réunit les imposteurs et Mr. White.

// Combien d'infiltrés d'office, selon le nombre de joueurs. Avec un Mr. White, il prend la place d'un imposteur, sauf à 5 : un seul imposteur dans tous les cas, et Mr. White s'y ajoute.
const OFFICE = {
  sans: { 3: 1, 4: 1, 5: 1, 6: 2, 7: 2, 8: 3, 9: 3, 10: 4, 11: 4, 12: 5 },
  avec: { 5: 2, 6: 2, 7: 2, 8: 3, 9: 3, 10: 3, 11: 4, 12: 4 },
};
// Toutes les répartitions que l'hôte peut choisir, « imposteurs+Mr. White », toutes mesurées avec outils/undercover-mesures.js, à une table normale :
//   [part des manches gagnées par les civils, points d'une victoire des infiltrés, points d'une victoire des civils, tours d'indices par manche, votes à survivre].
// Les deux gains sont choisis pour que chaque camp rapporte autant en moyenne : le camp qui gagne rarement gagne gros.
// Seul ou presque contre toute une table, un imposteur ne gagnerait presque jamais (1 manche sur 100 à onze). Les infiltrés gagnent alors aussi s'il en reste un après ce nombre de votes.
const PARTAGES = {
  3: { '1+0': [0.57, 5, 3, 2.0] },
  4: { '1+0': [0.73, 8, 3, 1.7] },
  5: { '1+0': [0.86, 17, 3, 2.0], '2+0': [0.39, 4, 6, 1.8], '1+1': [0.38, 2, 3, 1.8] },
  6: { '1+0': [0.81, 12, 3, 2.0, 3], '2+0': [0.65, 6, 3, 2.9], '1+1': [0.55, 5, 3, 2.6] },
  7: { '1+0': [0.80, 10, 3, 2.0, 3], '2+0': [0.81, 12, 3, 3.4], '1+1': [0.61, 5, 3, 3.0], '3+0': [0.35, 3, 5, 2.4], '2+1': [0.33, 3, 5, 2.4], '1+2': [0.27, 3, 6, 2.3] },
  8: { '1+0': [0.77, 8, 3, 2.1, 3], '2+0': [0.81, 12, 3, 3.6, 5], '1+1': [0.65, 6, 3, 3.2], '3+0': [0.61, 5, 3, 3.9], '2+1': [0.5, 4, 3, 3.6], '1+2': [0.37, 3, 3, 3.2] },
  9: { '1+0': [0.75, 7, 3, 2.1, 3], '2+0': [0.80, 11, 3, 3.7, 5], '1+1': [0.66, 6, 3, 3.3], '3+0': [0.79, 11, 3, 4.7], '2+1': [0.58, 5, 3, 4.0], '1+2': [0.41, 3, 3, 3.5], '4+0': [0.34, 3, 5, 2.9], '3+1': [0.31, 3, 5, 3.0], '2+2': [0.25, 3, 7, 2.8], '1+3': [0.18, 3, 9, 2.6] },
  10: { '1+0': [0.73, 6, 3, 2.2, 3], '2+0': [0.79, 9, 3, 3.8, 5], '1+1': [0.67, 6, 3, 3.4], '3+0': [0.74, 8, 3, 4.9, 6], '2+1': [0.63, 6, 3, 4.3], '1+2': [0.42, 3, 3, 3.7], '4+0': [0.61, 5, 3, 4.7], '3+1': [0.49, 4, 3, 4.4], '2+2': [0.35, 3, 3, 3.9], '1+3': [0.24, 3, 6, 3.5] },
  11: { '1+0': [0.72, 5, 3, 2.2, 3], '2+0': [0.77, 8, 3, 3.9, 5], '1+1': [0.66, 6, 3, 3.5], '3+0': [0.73, 8, 3, 5.0, 6], '2+1': [0.64, 6, 3, 4.4], '1+2': [0.43, 3, 3, 3.7], '4+0': [0.77, 11, 3, 5.8], '3+1': [0.58, 5, 3, 4.9], '2+2': [0.40, 3, 3, 4.3], '1+3': [0.26, 3, 5, 3.7], '5+0': [0.33, 3, 5, 3.4], '4+1': [0.30, 3, 5, 3.4], '3+2': [0.24, 3, 7, 3.2], '2+3': [0.17, 3, 10, 3.0] },
  12: { '1+0': [0.70, 4, 3, 2.2, 3], '2+0': [0.76, 7, 3, 3.9, 5], '1+1': [0.67, 6, 3, 3.6], '3+0': [0.72, 7, 3, 5.0, 6], '2+1': [0.65, 6, 3, 4.5], '1+2': [0.43, 3, 3, 3.8], '4+0': [0.68, 7, 3, 6.0, 7], '3+1': [0.61, 6, 3, 5.2], '2+2': [0.41, 3, 3, 4.4], '1+3': [0.27, 3, 5, 3.8], '5+0': [0.59, 5, 3, 5.6], '4+1': [0.47, 4, 3, 5.1], '3+2': [0.34, 3, 3, 4.5], '2+3': [0.24, 3, 6, 4.0] },
};
export const MIN_WHITE = 5; // à moins de cinq, il n'y a qu'un infiltré : autant que ce soit un imposteur
export const MAX_WHITES = 3;
const borner = (n) => Math.max(3, Math.min(12, n));
// Les infiltrés restent toujours moins nombreux que les civils.
export const maxInfiltres = (n) => Math.floor((borner(n) - 1) / 2);
// Le choix de l'hôte ({ imposteurs : 0 pour d'office, whites }), ramené à ce que permet le nombre de joueurs présents.
export function composition(n, { imposteurs = 0, whites = 0 } = {}) {
  const max = maxInfiltres(n), w = Math.min(whites, MAX_WHITES, max - 1), office = (w ? OFFICE.avec : OFFICE.sans)[borner(n)] - w;
  return { imposteurs: Math.max(1, Math.min(imposteurs || office, max - w)), whites: w };
}
const ligne = (n, c) => PARTAGES[borner(n)][`${c.imposteurs}+${c.whites}`];
export const cible = (n, c) => ligne(n, c)[0];
export const toursPrevus = (n, c) => ligne(n, c)[3];
export const votesASurvivre = (n, c) => ligne(n, c)[4] || 0; // 0 : sans limite
// À trois, un seul vote décide de tout, sur un seul indice chacun : on fait donc deux tours d'indices avant de voter.
export const toursAvantVote = (n) => (n <= 3 ? 2 : 1);
// `serre` va de -1 (mots éloignés) à 1 (presque jumeaux). À la cible, les hausses et les baisses s'annulent en moyenne.
export const resserrer = (serre, n, civilsGagnent, c) => Math.max(-1, Math.min(1, serre + ((civilsGagnent ? 1 : 0) - cible(n, c)) * 0.3));
export const poidsEcart = (serre, ecart) => Math.exp(serre * (ecart - 2) * 1.5);
// Mr. White n'a pas de mot, mais il devine mieux après avoir beaucoup écouté. Sert aux mesures et aux joueurs IA.
export const chanceDeDeviner = (tours) => Math.min(0.4, 0.15 + 0.08 * tours);

// Qui s'infiltre ? Chacun à son tour, sans que ce soit prévisible. `retards` : { id : ce que le joueur a eu de moins (+) ou de plus (-) que sa part }.
// Celui qui vient de l'être a environ deux fois moins de chances de le redevenir, mais il en garde toujours : se souvenir des manches d'avant ne désigne personne.
// Sur la durée, chacun l'est aussi souvent : l'espérance de points ne bouge pas. Le tirage met `retards` à jour.
export function tirerInfiltres(ids, retards, combien, alea = Math.random) {
  const reste = [...ids], pris = [], poids = (id) => Math.exp(1.4 * (retards[id] || 0));
  while (pris.length < combien) { let x = alea() * reste.reduce((s, id) => s + poids(id), 0), k = 0; while (k < reste.length - 1 && (x -= poids(reste[k])) >= 0) k++; pris.push(...reste.splice(k, 1)); }
  for (const id of ids) retards[id] = Math.max(-1.5, Math.min(1.5, (retards[id] || 0) + combien / ids.length - +pris.includes(id)));
  return pris;
}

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
export const GAINS = { flair: 1, survie: 1, fantome: 1 };
export const gains = (n, c) => ({ infiltres: ligne(n, c)[1], civils: ligne(n, c)[2] });
export const gainCamp = (role, camp, n, c) => ((role === 'civil') === (camp === 'civils') ? gains(n, c)[camp] : 0);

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
