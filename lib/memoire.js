// Ce que la Bête retient de chaque joueur, et comment elle s'en sert.
export const TRAITS = {
  audace: ['prudent', 'casse-cou'], vitesse: ['contemplatif', 'éclair'], culture: ['rêveur', 'encyclopédie'],
  sincerite: ['menteur', 'livre ouvert'], loyaute: ['traître', 'loyal'], adresse: ['maladroit', 'agile'],
  memoire: ['poisson rouge', 'éléphant'], mystere: ['prévisible', 'insaisissable'], popularite: ['discret', 'cible favorite'],
};

export function profilVierge() {
  return {
    parties: 0, victoires: 0, choix: [], records: {}, familles: {}, categories: {}, journal: [],
    traits: Object.fromEntries(Object.keys(TRAITS).map((t) => [t, { v: 0.5, n: 0 }])),
  };
}

const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Moyenne glissante : vive au début, puis plus stable, mais jamais figée (un joueur change).
function glisser(t, x) {
  t.n++;
  t.v += (borne(x) - t.v) * Math.max(0.1, 1 / (t.n + 2));
}
export function apprendre(p, trait, x) { glisser(p.traits[trait], x); }
export function apprendreFamille(p, fam, reussi) { glisser((p.familles[fam] ||= { v: 0.5, n: 0 }), reussi ? 1 : 0); }
export function apprendreCategorie(p, cat, juste) { glisser((p.categories[cat] ||= { v: 0.5, n: 0 }), juste ? 1 : 0); }

export function chance(p, fam) {
  const f = p.familles[fam];
  return f ? (f.v * f.n + 1) / (f.n + 2) : 0.5;
}
// La cote : moins la Bête te croit capable, plus la réussite rapporte de cases.
export function cote(p, fam) { const c = chance(p, fam); return c < 0.36 ? 3 : c < 0.68 ? 2 : 1; }

export function record(p, cle, defaut) { return p.records[cle] ? p.records[cle].v : defaut; }
export function noterRecord(p, cle, valeur, defaut) {
  const r = (p.records[cle] ||= { v: defaut, n: 0 });
  r.n++;
  r.v += (valeur - r.v) * Math.max(0.2, 1 / (r.n + 1));
}

// Prédiction du prochain choix (0, 1 ou 2) d'après les suites déjà vues chez ce joueur,
// toutes soirées confondues. Le passé récent compte davantage.
export function predire(p) {
  const h = p.choix, score = [1, 1, 1];
  for (let ordre = 0; ordre <= 2; ordre++) {
    const fin = h.slice(h.length - ordre).join('');
    for (let i = ordre; i < h.length; i++)
      if (h.slice(i - ordre, i).join('') === fin) score[h[i]] += [0.35, 1.2, 3][ordre] * Math.pow(0.97, h.length - i);
  }
  const total = score[0] + score[1] + score[2];
  const max = Math.max(...score);
  const ex = [0, 1, 2].filter((i) => score[i] > max - 1e-9);
  return { choix: ex[Math.floor(Math.random() * ex.length)], confiance: Math.round((max / total) * 100) };
}
export function noterChoix(p, c) { p.choix.push(c); if (p.choix.length > 200) p.choix.shift(); }

export function portrait(p) {
  const forts = Object.entries(p.traits).filter(([, t]) => t.n >= 3)
    .map(([k, t]) => ({ trait: k, valeur: t.v, ecart: Math.abs(t.v - 0.5), mot: TRAITS[k][t.v > 0.5 ? 1 : 0] }))
    .filter((t) => t.ecart > 0.1).sort((a, b) => b.ecart - a.ecart);
  return { forts: forts.slice(0, 3), titre: forts.length ? forts.slice(0, 2).map((f) => f.mot).join(', ') : 'encore un mystère' };
}

const APPRIS = {
  audace: ['joue plus prudemment que prévu', 'prend de plus en plus de risques'], vitesse: ['prend son temps', 'dégaine de plus en plus vite'],
  culture: ['sèche plus qu’avant', 'cache une vraie culture'], sincerite: ['ment avec aplomb', 'n’arrive pas à mentir'],
  loyaute: ['trahit dès que ça paie', 'partage même quand c’est risqué'], adresse: ['a la main qui tremble', 'gagne en adresse'],
  memoire: ['oublie vite', 'a une mémoire solide'], mystere: ['devient facile à lire', 'devient difficile à lire'], popularite: ['se fait discret', 'attire tous les votes'],
};
// La leçon de la partie : le trait qui a le plus bougé entre le début et la fin.
export function lecon(avant, apres) {
  let max = 0.03, phrase = null;
  for (const k of Object.keys(TRAITS)) {
    const d = apres.traits[k].v - avant.traits[k].v;
    if (Math.abs(d) > max) { max = Math.abs(d); phrase = APPRIS[k][d > 0 ? 1 : 0]; }
  }
  return phrase || 'reste fidèle à ses habitudes';
}
