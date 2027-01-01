// L'équilibre du plateau, en cases. Tout ce qui fait avancer ou reculer se justifie ici par son espérance (la moyenne sur un grand nombre de coups).
// Le principe : un choix risqué ne rapporte pas plus en moyenne qu'un choix prudent. Il change la dispersion, donc le moment où il est malin de le prendre.
// outils/equilibre.test.js vérifie ces chiffres et fait jouer des milliers de courses.
// Dans une course, la dispersion est un avantage en soi : un joueur loin derrière a besoin d'un gros coup. Le dé fou paie donc cet avantage
// par une moyenne plus basse, réglée pour qu'aucun dé joué tout le temps ne gagne plus que les autres. Bien choisir selon sa place, si.
export const DES = {
  sage: [3, 3, 4, 4],                      // 3,5 en moyenne, presque sans surprise : pour protéger une avance
  normal: [1, 2, 3, 4, 5, 6],              // 3,5 en moyenne
  fou: [-6, -3, -1, 0, 3, 6, 9, 12],       // 2,5 en moyenne : une fois sur deux, rien de bon. Le 0 coûte en plus une pénalité. Pour remonter.
};
export const moyenne = (t) => t.reduce((a, b) => a + b, 0) / t.length;
export const ecart = (t) => Math.sqrt(moyenne(t.map((x) => (x - moyenne(t)) ** 2)));
export const PIPE = 6;                     // le dé pipé avance de 6 : 2,5 cases de mieux qu'un dé moyen

// Un mini-jeu distribue 2 cases par joueur en moyenne, quel que soit leur nombre : 4 au premier, 0 au dernier, le reste réparti entre les deux.
// Un tour vaut donc un dé (3 environ) pour le joueur actif et un mini-jeu (2) pour tous : à quatre joueurs, sur un tour de table, les mini-jeux donnent 8 cases et le dé 3.
export const cases = (place, n) => (n < 2 ? 2 : place === 1 ? 4 : place >= n ? 0 : Math.min(3, Math.max(1, Math.round(4 * (1 - (place - 1) / (n - 1))))));
// Les ex æquo se partagent les cases des places qu'ils occupent. Sinon, une égalité générale en donnerait 4 à tout le monde.
export const partage = (place, exaequo, n) => moyenne(Array.from({ length: exaequo }, (_, i) => cases(place + i, n)));
// Les mini-jeux sans classement (votes, bluff, dilemme…) visent la même moyenne, avec leurs gains écrits dans defis.js.
export const GAINS = {
  equipes: { gagne: 4, perd: 0, egalite: 2 },      // une équipe sur deux : 2
  duel: { gagne: 4, perd: 0, egalite: 2 },         // un joueur sur deux : 2
  collectif: { gagne: 3, perd: -1 },               // réussi environ trois fois sur quatre : 2
  solo: { 1: [3, -1], 2: [5, -1], 3: [8, -1] },    // selon la cote : chances d'environ 80 %, 50 % et 30 %, soit 2,2, 2 et 1,7
  // Tomber dans les griffes de la Bête : le même défi solo, avec plus à gagner et plus à perdre, plus une pénalité double si on rate.
  // Mêmes chances qu'en solo, donc 2,4, 1,5 et 1,6 : la moyenne reste celle d'un mini-jeu (2), la dispersion double presque.
  piege: { 1: [4, -4], 2: [6, -3], 3: [10, -2] },
  pari: 2,                                         // une chance sur deux : 1, moins que jouer soi-même
};

// La Bête se joue presque toujours chacun pour soi, tous contre tous : environ neuf tours sur dix. Le reste est une surprise rare (mesuré par outils/bete-mesures.js).
// `poids` : les formats d'un mini-jeu qui en permet plusieurs. `repos` : tours de chacun pour soi, au moins, après un format rare. `familles` : mini-jeux où la table ne s'affronte pas
// (toute la table contre la Bête, ou un seul joueur sur un gage), posés bien moins souvent sur le plateau. Tous ces formats visent la même moyenne de 2 cases : leur fréquence ne change pas l'espérance.
export const FREQUENCES = { poids: { tous: 94, collectif: 2, equipes: 2, duel: 2, solo: 1 }, repos: 4, familles: { boss: 0.3, gage: 0.3 } };
// L'attaque : une seule case griffée à la fois, au hasard entre le dernier joueur et `portee` cases devant le premier. Elle reste marquée un tour de table, puis une autre la remplace.
// On tombe dessus environ une fois sur vingt (mesuré par outils/equilibre.test.js) : un danger visible, qu'on évite en choisissant son dé, et pas un défi de plus à chaque tour de table.
export const ATTAQUE = { portee: 7 };
// La Bête aide un peu ceux du bas et freine un peu ceux du haut. Tout dépend de l'écart à la moyenne de la table, compté entre -1 et 1 (`plein` : la part du plateau où il vaut 1).
// Séisme : on glisse d'une ou deux cases, vers l'arrière avec une chance de 0,5 + penche × écart, soit 1,2 case en moyenne au plus, reprise à la tête et rendue à la queue. Table groupée : rien ne change.
// Événements : la langue sur le premier et le cadeau au dernier deviennent jusqu'à deux fois plus fréquents que les autres quand la course s'étire (`etire` : la part du plateau entre le premier et le dernier).
// Traîner exprès coûte bien plus que cette aide : un mini-jeu perdu, ce sont 2 cases de moins que la moyenne (outils/ecart-mesures.js).
export const COUP_DE_POUCE = { plein: 0.2, penche: 0.4, etire: 0.3 };
// Les pénalités. Normal : toujours une. Corsé : ×1, ×2 puis ×3 de suite, remis à ×1 dès qu'on gagne ; jamais plus de `max` d'un coup.
// Celui qui est loin derrière peut toujours échanger une gorgée contre un gage, et le plafond par partie ne se dépasse jamais.
export const MALUS = { normal: { serie: 1, max: 2, plafond: 10 }, corse: { serie: 3, max: 4, plafond: 20 } };
// Le Marathon ne garde que les épreuves où l'on s'affronte, chacun pour soi : rien de collectif, et jamais de points pour toute la table.
// Le Marathon : les mêmes gains, en points. Une épreuve classée donne 2 points par joueur en moyenne.
// Le joker rend 2 × gain − 2. Pour un joueur moyen, 2 × 2 − 2 = 2 : le poser au hasard ne rapporte rien et ne coûte rien, il élargit seulement l'écart
// (de −2 à +6). Il ne paie que si l'on choisit une épreuve où l'on est meilleur que la table. Un seul par tranche de `bloc` épreuves, non cumulable : on ne peut pas tout garder pour la finale.
export const JOKER = { fois: 2, mise: 2 };
// La finale (dernier cinquième) et les grands jeux, trois fois plus longs, comptent double pour tout le monde : 4 en moyenne, aucun avantage pour personne, mais la tête reste prenable.
// `grand` : la place du grand jeu dans sa tranche.
export const MARATHON = { bloc: 5, finale: 0.2, double: 2, grand: 3 };
// Dans ces trois épreuves, un joueur est seul contre les autres. L'écart entre gagner et perdre y est de 4, comme entre le premier et le dernier ailleurs.
// Quand toute la table a le même succès, donner 4 points à tous sauf un ou en retirer 4 à un seul change autant le classement : on retire.
export const SEUL = { bombe: -4, bluff: 4, imposteur: 4 };
