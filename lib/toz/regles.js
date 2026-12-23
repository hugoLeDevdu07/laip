// L'équilibre de Grillé !, en points. Une seule idée : dans chaque mini-jeu, répondre au hasard rapporte environ 2 points sur 4,
// la même moyenne qu'un mini-jeu de La Bête. Tout ce qui dépasse 2 vient de la connaissance qu'on a des autres.
// Trois conséquences, vérifiées par outils/toz.test.js et chiffrées par outils/toz-mesures.js :
// - être sur le gril ne vaut ni plus ni moins que regarder ; le tirage au sort des rôles n'avantage personne ;
// - passer une question vaut 2 points : ni punition, ni bonne affaire ;
// - la braise (une mise) transforme p points en 3p − 4. À 2 de moyenne, elle rend 3 × 2 − 4 = 2 : elle ne rapporte qu'à qui sait vraiment.
export const MAX = 4, MOYENNE = 2;
export const MANCHES = { court: 10, normal: 18, long: 30 };
export const BRAISES = { court: 2, normal: 3, long: 5 };
export const braise = (p) => 3 * p - MAX;

// « Je n'ai jamais » : deviner combien des autres l'ont déjà fait. Tomber juste devient plus rare quand la table grandit,
// alors le « presque » (à un près, à deux près) paie davantage. Barème calé pour que viser le milieu rapporte 2.
const PRESQUE = { 2: [0, 0], 3: [1, 0], 4: [1, 1], 5: [2, 0], 6: [2, 1], 7: [3, 0], 8: [3, 1] };
export const presque = (n) => PRESQUE[n] || [3, 2];
export const devinerNombre = (pari, vrai, n) => { const e = Math.abs(pari - vrai); return e === 0 ? MAX : presque(n)[e - 1] || 0; };
// « Tu préfères » : deviner la majorité des autres. Si les autres sont à égalité, tout le monde touche la moyenne.
export const devinerMajorite = (pari, a, b) => (a === b ? MOYENNE : (a > b ? 'a' : 'b') === pari ? MAX : 0);
// « Qui pourrait » : voter pour le plus cité par les autres. Plus on est nombreux, plus les voix s'éparpillent : le deuxième paie aussi, puis le troisième.
// Voter pour n'importe qui rapporte un peu moins de 2, voter au feeling un peu plus.
export const accessits = (n) => (n <= 3 ? [0, 0] : n === 4 ? [2, 0] : n <= 6 ? [3, 0] : [3, 2]);
export function devinerElu(choix, votesDesAutres, n) {
  const c = {}; for (const v of votesDesAutres) c[v] = (c[v] || 0) + 1;
  const rangs = [...new Set(Object.values(c))].sort((x, y) => y - x); if (!rangs.length) return MOYENNE; if (!c[choix]) return 0;
  const r = rangs.indexOf(c[choix]); return r === 0 ? MAX : accessits(n)[r - 1] || 0;
}
// Une chance sur deux : d'accord ou pas, vrai ou pipeau, action ou vérité.
export const pileOuFace = (juste) => (juste ? MAX : 0);
// Le thermomètre : 4 points pile, puis un de moins par degré d'écart.
export const devinerNote = (pari, note) => Math.max(0, MAX - Math.abs(pari - note));
// Au thermomètre, le joueur sur le gril gagne la moyenne de ceux qui le devinent : se noter franchement l'aide autant qu'eux.
export const moyenneDe = (l) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : MOYENNE);
// « Vrai ou pipeau » : la consigne est tirée à pile ou face, le conteur gagne la part de la table qui se trompe.
export const conteur = (trompes, votants) => (votants ? Math.round(MAX * trompes / votants) : MOYENNE);
// « Action ou vérité » : la vérité rapporte 2 à coup sûr. L'action rapporte 3 si la table valide, 0 sinon : elle vaut le coup au-dessus de deux chances sur trois.
export const ACTION = { validee: 3, ratee: 0 }, VERITE = 2;
