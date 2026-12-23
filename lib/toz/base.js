// La base de questions, rangée par mini-jeu et par paquet. Chaque question a un identifiant court, tiré de son texte :
// on retient ce qui est déjà sorti sans dépendre de l'ordre des fichiers.
import jamais from './jamais.js';
import prefere from './prefere.js';
import pourrait from './pourrait.js';
import toimoi from './toimoi.js';
import thermo from './thermo.js';
import verites from './verites.js';
import actions from './actions.js';

export const PAQUETS = ['doux', 'soiree', 'sexe', 'alcool'];
const FORMES = {
  jamais: (l) => ({ texte: `Je n’ai jamais ${l}.` }),
  prefere: (l) => { const [a, b] = l.split(' | '); return { texte: 'Tu préfères ?', a, b }; },
  pourrait: (l) => ({ texte: `Qui ${l} ?` }),
  toimoi: (l) => ({ texte: `Qui des deux ${l} ?` }),
  thermo: (l) => { const [texte, bas, haut] = l.split(' | '); return { texte, bas, haut }; },
  verites: (l) => ({ texte: l }), actions: (l) => ({ texte: l }),
};
const LISTES = { jamais, prefere, pourrait, toimoi, thermo, verites, actions };
export function empreinte(t) { let x = 2166136261; for (let i = 0; i < t.length; i++) x = Math.imul(x ^ t.charCodeAt(i), 16777619); return (x >>> 0).toString(36); }
// Une espace insécable avant ? ! : ; et dans les guillemets, pour qu'aucun signe ne se retrouve seul en début de ligne.
const typo = (t) => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

export const BASE = Object.fromEntries(Object.entries(LISTES).map(([genre, parPaquet]) => [genre, Object.fromEntries(PAQUETS.map((p) => [p,
  parPaquet[p].trim().split('\n').map((l) => { const q = FORMES[genre](l.trim()); for (const k in q) q[k] = typo(q[k]); return { id: empreinte(genre + l.trim()), ...q }; })]))]));
export const compter = () => Object.values(BASE).flatMap((x) => Object.values(x)).reduce((n, l) => n + l.length, 0);
