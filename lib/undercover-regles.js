// Undercover : les règles pures, sans réseau ni horloge. Le jeu (undercover.js) et les mesures (outils/undercover-mesures.js) s'en servent tous les deux.
// Trois rôles : l'invité a le mot, la doublure a un mot voisin et ne le sait pas, la Bête n'a pas de mot et le sait.

// Qui est infiltré, selon le nombre de joueurs : [doublures, Bêtes]. Le reste, ce sont les invités.
// Choisi avec outils/undercover-mesures.js pour que chaque camp ait sa chance ; les points rattrapent l'écart qui reste.
// À 4 ou 5, un seul infiltré : la Bête ou une doublure, une chance sur deux. La table ne sait pas laquelle elle cherche.
const TABLES = { 3: [1, 0], 4: null, 5: null, 6: [1, 1], 7: [1, 1], 8: [2, 1], 9: [2, 1], 10: [2, 1], 11: [3, 1], 12: [3, 1] };
const borner = (n) => Math.max(3, Math.min(12, n));
export function composition(n) { const [doublures, betes] = TABLES[borner(n)] || (Math.random() < 0.5 ? [1, 0] : [0, 1]); return { doublures, betes }; }
// Ce qu'on annonce à la table avant de commencer.
export const annonce = (n) => { const t = TABLES[borner(n)]; return t ? { doublures: t[0], betes: t[1] } : { mystere: 1 }; };
// La part des manches que les invités gagnent à une table normale, mesurée. Le jeu s'y ramène en choisissant des mots plus ou moins proches.
export const CIBLE = { 3: 0.52, 4: 0.67, 5: 0.75, 6: 0.53, 7: 0.61, 8: 0.48, 9: 0.58, 10: 0.62, 11: 0.58, 12: 0.61 };
// `serre` va de -1 (mots éloignés) à 1 (presque jumeaux). À la cible, les hausses et les baisses s'annulent en moyenne.
export const resserrer = (serre, n, invitesGagnent) => Math.max(-1, Math.min(1, serre + ((invitesGagnent ? 1 : 0) - CIBLE[borner(n)]) * 0.3));
export const poidsEcart = (serre, ecart) => Math.exp(serre * (ecart - 2) * 1.5);
// La Bête n'a pas de mot, mais elle devine mieux après avoir beaucoup écouté. Sert aux mesures et aux joueurs IA.
export const chanceDeDeviner = (tours) => Math.min(0.4, 0.15 + 0.08 * tours);

// Les manches : assez pour que chacun ait une vraie chance de changer de rôle, sans dépasser la demi-heure en partie normale.
export const manches = (n, duree) => (n <= 5 ? { court: 2, normal: 4, long: 6 } : n <= 8 ? { court: 2, normal: 3, long: 5 } : { court: 1, normal: 2, long: 3 })[duree];

// Les infiltrés gagnent dès qu'ils sont aussi nombreux que les invités : ceux-ci ne peuvent plus gagner un vote. Les invités gagnent quand il n'y a plus d'infiltré.
export function vainqueur(vivants) { // vivants : la liste des rôles encore à table
  const inf = vivants.filter((r) => r !== 'invite').length;
  return !inf ? 'invites' : inf >= vivants.length - inf ? 'infiltres' : null;
}
// Le dépouillement : { id: nombre de voix } donne celui qui part, ou les ex æquo.
export function depouiller(votes) {
  const voix = {}; for (const c of Object.values(votes)) voix[c] = (voix[c] || 0) + 1;
  const max = Math.max(0, ...Object.values(voix)), tete = Object.keys(voix).filter((c) => voix[c] === max);
  return { voix, max, tete };
}

// Les points. Un camp gagne ensemble, éliminés compris. Si la Bête, démasquée, trouve le mot des invités, tous les infiltrés gagnent.
//   flair : une voix d'invité contre un infiltré. survie : un infiltré qui passe un vote. fantome : un éliminé qui a deviné qui partirait.
export const GAINS = { flair: 1, survie: 1, fantome: 1, invites: 3 };
// Seul contre tous, l'infiltré gagne moins souvent : sa victoire vaut plus, juste assez pour que chaque rôle rapporte autant en moyenne à une table normale.
const PRIME = { 3: 3, 4: 8, 5: 10, 6: 4, 7: 5, 8: 4, 9: 5, 10: 6, 11: 5, 12: 6 };
export const gainInfiltres = (n) => PRIME[borner(n)];
export const gainCamp = (role, camp, n) => (role === 'invite' ? (camp === 'invites' ? GAINS.invites : 0) : camp === 'infiltres' ? gainInfiltres(n) : 0);

// Comparer des mots : sans accents, sans article, sans pluriel, avec une faute de frappe permise dans les mots assez longs.
export const lisser = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
const nu = (t) => lisser(t).replace(/^(l|le|la|les|un|une|des|du|de la|d) /, '').split(' ').map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m)).join(' ');
export function distance(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const m = [i]; for (let j = 1; j <= b.length; j++) m[j] = Math.min(m[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = m; }
  return l[b.length];
}
// autre : le mot des doublures. Une faute de frappe ne doit pas faire passer l'un pour l'autre.
export function memeMot(essai, mot, autre = '') {
  const e = nu(essai), m = nu(mot); if (!e) return false; if (e === m) return true;
  const d = distance(e, m); return d <= (m.length >= 9 ? 2 : m.length >= 5 ? 1 : 0) && (!autre || d < distance(e, nu(autre)));
}
// Un indice ne doit pas contenir le mot, ni un mot de la même famille.
export function trahit(indice, mot) {
  const M = nu(mot).split(' ').filter((x) => x.length > 2), I = nu(indice).split(' ').filter((x) => x.length > 2);
  return nu(indice) === nu(mot) || M.some((m) => I.some((i) => i === m || (m.length > 3 && i.length > 3 && (i.startsWith(m.slice(0, 5)) || (m.length > 4 && i.includes(m)) || (i.length > 4 && m.includes(i))))));
}
