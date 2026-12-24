// L'équilibre d'Undercover : chances de chaque camp et points moyens de chaque rôle, de 3 à 12 joueurs.
//   node outils/undercover-mesures.js [parties]
// Un joueur simulé se fait une idée de chaque voisin d'après ses indices. `flair` dit de combien les indices d'un infiltré détonnent, en écarts-types :
// 0,5 pour une table distraite, 0,9 pour une table normale, 1,4 pour une table redoutable. Le débat met une partie des soupçons en commun.
import { pathToFileURL } from 'node:url';
import { chanceDeDeviner, composition, depouiller, GAINS, gainCamp, MIN_WHITE, toursAvantVote, vainqueur } from '../lib/undercover-regles.js';

export const FLAIRS = { distraite: 0.5, normale: 0.9, redoutable: 1.4 };
const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += Math.random(); return s - 6; };
const melanger = (t) => { for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };

// Une manche. devine : la chance que Mr. White trouve le mot en partant, un peu plus à chaque tour d'indices entendu.
export function manche(n, { flair = 0.9, white = false } = {}) {
  const c = composition(n, white), roles = melanger([...Array(c.imposteurs).fill('imposteur'), ...Array(c.whites).fill('white'), ...Array(n - c.imposteurs - c.whites).fill('civil')]);
  let vivants = [...roles.keys()], tours = 0, blancs = 0, camp = null, trouve = false; const pts = Array(n).fill(0), avis = roles.map(() => Array(n).fill(0));
  while (!(camp = vainqueur(vivants.map((i) => roles[i])))) {
    tours++;
    // Ce que chacun entend. Un civil et un imposteur trouvent bizarre ce qui ne colle pas à leur mot ; Mr. White n'a que son instinct.
    // Un indice maladroit l'est pour toute la table : le hasard est surtout commun, et le débat ne l'efface pas.
    const rumeur = Array(n).fill(0), gaffe = Array.from({ length: n }, gauss);
    for (const i of vivants) {
      const v = vivants.filter((k) => k !== i);
      for (const k of v) {
        const colle = roles[i] === roles[k] || roles[i] === 'white' ? 0 : roles[k] === 'white' ? flair * 1.25 : flair;
        avis[i][k] += colle + gaffe[k] + gauss() * 0.7; rumeur[k] += avis[i][k] / v.length;
      }
    }
    if (tours < toursAvantVote(n)) continue;
    // Le débat rapproche les avis, mais chacun garde le sien.
    const opinion = (i, k) => avis[i][k] * 0.6 + rumeur[k] * 0.8;
    const voter = (cibles) => Object.fromEntries(vivants.map((i) => { const l = cibles.filter((k) => k !== i); return [i, l.reduce((a, b) => (opinion(i, b) + gauss() * 0.3 > opinion(i, a) ? b : a), l[0])]; }).filter(([, k]) => k !== undefined));
    let votes = voter(vivants), r = depouiller(votes);
    if (r.tete.length > 1) { votes = voter(r.tete.map(Number)); r = depouiller(votes); }
    const part = r.tete.length === 1 ? +r.tete[0] : null;
    for (const i in votes) if (roles[i] === 'civil' && roles[votes[i]] !== 'civil') pts[i] += GAINS.flair;
    for (let i = 0; i < n; i++) if (!vivants.includes(i) && part !== null && Math.random() < 1 / vivants.length * 1.3) pts[i] += GAINS.fantome;
    if (part === null) { if (++blancs === 2) { camp = 'infiltres'; break; } continue; }
    vivants = vivants.filter((i) => i !== part);
    if (roles[part] === 'white' && Math.random() < chanceDeDeviner(tours)) { camp = 'infiltres'; trouve = true; break; }
    for (const i of vivants) if (roles[i] !== 'civil') pts[i] += GAINS.survie;
  }
  for (let i = 0; i < n; i++) pts[i] += gainCamp(roles[i], camp, n, white);
  return { camp, trouve, tours, roles, pts };
}
export function mesurer(n, options = {}, parties = 20000) {
  const pts = {}, f = (x) => Math.round(x * 100) / 100; let civils = 0, trouve = 0, tours = 0, somme = 0;
  for (let p = 0; p < parties; p++) {
    const m = manche(n, options); civils += +(m.camp === 'civils'); trouve += +m.trouve; tours += m.tours;
    m.roles.forEach((r, i) => { const x = (pts[r === 'civil' ? 'civil' : 'infiltre'] ||= [0, 0]); x[0] += m.pts[i]; x[1]++; somme += m.pts[i]; });
  }
  return { civils: f(civils / parties), infiltres: f(1 - civils / parties), trouve: f(trouve / parties), tours: f(tours / parties), civil: f(pts.civil[0] / pts.civil[1]), infiltre: f(pts.infiltre[0] / pts.infiltre[1]) };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const N = +process.argv[2] || 4000;
  for (const white of [false, true]) for (const t in FLAIRS) {
    console.log(`\nTable ${t}, ${white ? 'avec' : 'sans'} Mr. White`);
    for (let n = white ? MIN_WHITE : 3; n <= 12; n++) { const m = mesurer(n, { flair: FLAIRS[t], white }, N); console.log(`${String(n).padStart(2)} joueurs : les civils gagnent ${Math.round(m.civils * 100)} % des manches${white ? ` (Mr. White devine le mot dans ${Math.round(m.trouve * 100)} %)` : ''}, ${m.tours} tours, points par manche : civil ${m.civil}, infiltré ${m.infiltre}`); }
  }
}
