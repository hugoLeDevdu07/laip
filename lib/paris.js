// Les paris secrets de la Bête. À chaque vrai choix d'un joueur, elle a parié d'avance sur ce qu'il allait faire.
// On garde la décision, son contexte et le pari dans la base du PC (table decisions). Rien ne part vers une IA ni vers les autres écrans :
// seul le taux de réussite s'affiche, dans le profil. Le pari ne change rien au jeu.
export const ASSEZ = 20; // en dessous, on ne conclut rien
const MEMOIRE = 300, OUBLI = 0.97, NOMS = {
  de: 'le dé', symbole: 'La Bête te lit', dilemme: 'partager ou trahir', gage: 'accepter un gage', bluff: 'dire vrai ou mentir', croire: 'croire un menteur', vote: 'pour qui voter',
  accuser: 'qui accuser', offrir: 'à qui offrir une pénalité', griffe: 'sur qui jouer une carte', action: 'action ou vérité', porte: 'attendre à l’ascenseur', voie: 'par où grimper', virage: 'gauche ou droite', allure: 'courir ou marcher', troupe: 'qui envoyer au bar', tirage: 'combien de dés garder', proie: 'choisir sa proie', mise: 'déformer son cri', oreille: 'qui a le mieux crié',
};
const nomDe = (quoi) => NOMS[quoi] || quoi.split(':').pop();

// Un joueur désigné : son numéro. Les joueurs IA changent de numéro à chaque partie, leur nom reste.
export const cle = (j) => (!j.bot ? String(j.id) : j.fantomeDe ? 'double:' + j.fantomeDe : 'ia:' + j.nom);

// ---------- deviner ----------
// Plusieurs avis, chacun avec sa façon de regarder le passé : le hasard, la table, le choix favori, ce qui suit le dernier choix, et ce que
// le joueur fait dans la même situation (un avis par détail du contexte écrit en texte). On rejoue l'historique : un avis qui a souvent donné
// de bonnes chances au vrai choix pèse plus. Rend le choix parié et sa probabilité.
// histoire : [{ choix, options, contexte }], du plus ancien au plus récent. table : { choix: nombre } chez les autres joueurs.
export function pronostic(histoire, options, contexte = {}, table = {}) {
  const compteurs = new Map(), poids = {};
  const proba = (cpt, o) => {
    const T = o.reduce((a, x) => a + (table[x] || 0), 0), avant = o.map((x) => ((table[x] || 0) + 1) / (T + o.length)), n = cpt ? o.reduce((a, x) => a + (cpt[x] || 0), 0) : 0;
    return o.map((x, i) => (((cpt && cpt[x]) || 0) + 2 * avant[i]) / (n + 2));
  };
  const avis = (dernier, ctx, o) => {
    const l = { hasard: o.map(() => 1 / o.length), table: proba(null, o), favori: proba(compteurs.get('favori'), o), suite: proba(compteurs.get('suite ' + dernier), o) };
    for (const k in ctx) if (typeof ctx[k] === 'string') l[k] = proba(compteurs.get(`${k} ${ctx[k]}`), o);
    return l;
  };
  let dernier = '';
  for (const h of histoire.slice(-MEMOIRE)) {
    const i = h.options.indexOf(h.choix); if (i < 0) continue; const ctx = h.contexte || {}, l = avis(dernier, ctx, h.options);
    for (const k in l) poids[k] = (poids[k] || 0) * OUBLI + Math.log(l[k][i] * h.options.length); // zéro : pas mieux que le hasard
    const cles = ['favori', 'suite ' + dernier, ...Object.keys(ctx).filter((k) => typeof ctx[k] === 'string').map((k) => `${k} ${ctx[k]}`)];
    for (const c of cles) { const t = compteurs.get(c) || {}; for (const x in t) t[x] *= OUBLI; t[h.choix] = (t[h.choix] || 0) + 1; compteurs.set(c, t); }
    dernier = h.choix;
  }
  const l = avis(dernier, contexte, options), haut = Math.max(...Object.keys(l).map((k) => poids[k] || 0)), p = options.map(() => 0); let total = 0;
  for (const k in l) { const w = Math.exp((poids[k] || 0) - haut); total += w; l[k].forEach((x, i) => { p[i] += w * x; }); }
  const max = Math.max(...p), ex = options.filter((_, i) => p[i] > max - 1e-9);
  return { choix: ex[Math.floor(Math.random() * ex.length)], confiance: max / total };
}

// Le repère à battre : parier chaque fois sur le choix le plus fréquent jusque-là, parmi les options du moment. À égalité, la moyenne des ex æquo.
// lignes : [{ joueur, quoi, options, choix, pari, hasard }], de la plus ancienne à la plus récente. Rend un compte par sorte de choix.
// ecart2 : la somme des carrés des écarts entre la Bête et l'habitude. Deux paris identiques ne disent rien et comptent zéro.
export function compter(lignes) {
  const passe = new Map(), l = new Map();
  for (const { joueur, quoi, options, choix, pari, hasard } of lignes) {
    const c = JSON.stringify([joueur, quoi]), vus = passe.get(c) || new Map(); passe.set(c, vus);
    const haut = Math.max(...options.map((o) => vus.get(o) || 0)), ex = options.filter((o) => (vus.get(o) || 0) === haut), h = ex.includes(choix) ? 1 / ex.length : 0, juste = pari === choix ? 1 : 0;
    vus.set(choix, (vus.get(choix) || 0) + 1);
    const x = l.get(quoi) || { quoi, joueurs: new Set(), n: 0, justes: 0, attendu: 0, variance: 0, habitude: 0, ecart2: 0 }; l.set(quoi, x);
    x.joueurs.add(joueur); x.n++; x.justes += juste; x.attendu += hasard; x.variance += hasard * (1 - hasard); x.habitude += h; x.ecart2 += (juste - h) ** 2;
  }
  return [...l.values()].map((x) => ({ ...x, joueurs: x.joueurs.size }));
}

// Anticipe-t-elle vraiment ? Il faut battre le hasard, puis l'habitude, chaque fois de deux écarts-types et sur assez de choix.
// « habitude » : elle bat le hasard, mais répéter le choix habituel du joueur ferait aussi bien.
export function verdict({ n, justes, attendu, variance, habitude, ecart2 }) {
  if (n < ASSEZ) return 'peu';
  if (justes - attendu < 2 * Math.sqrt(variance)) return 'hasard';
  return justes > habitude && justes - habitude >= 2 * Math.sqrt(ecart2) ? 'anticipe' : 'habitude';
}

// ---------- noter ----------
// À appeler quand le choix est définitif, et avant de payer : le rang est celui que le joueur voyait en décidant.
// contexte : un texte sert à deviner, un nombre est seulement gardé. pari : celui que le jeu a déjà montré, sinon elle parie ici, sur le seul passé.
// N'y mets que des choix de jeu : jamais une réponse intime (Je n'ai jamais, Tu préfères), ni ce qu'un joueur IA ou une minuterie a fait à sa place.
export function decider(s, j, quoi, options, choix, contexte = {}, pari = null) {
  const db = s.pf && s.pf.db; if (!j || j.bot || !db || !db.noterDecision) return null;
  options = options.map(String); choix = String(choix); if (options.length < 2 || !options.includes(choix)) return null;
  try {
    const pos = (s.tous || s.joueurs).map((x) => x.pos || 0), haut = Math.max(...pos), bas = Math.min(...pos), p = j.pos || 0;
    const ctx = { jeu: s.jeu, rang: haut === bas ? 'égalité' : p === haut ? 'tête' : p === bas ? 'queue' : 'milieu', joueurs: pos.length, manche: s.manche || 0, ...contexte };
    const devine = pari === null ? pronostic(db.decisions(j.id, quoi, MEMOIRE), options, ctx, db.decisionsDesAutres(j.id, quoi)).choix : String(pari);
    db.noterDecision({ joueur: j.id, jeu: s.jeu, quoi, options, choix, contexte: ctx, pari: devine });
    return devine;
  } catch (e) { console.error('Décision non notée :', e.message); return null; } // jamais au prix de la partie
}
// Choisir quelqu'un parmi d'autres.
export function deciderQui(s, j, quoi, candidats, cible, contexte) { if (cible) decider(s, j, quoi, candidats.map(cle), cle(cible), contexte); }
// En temps réel, un choix par manche : ce que le joueur a fait le plus. Une égalité ne dit rien.
export function deciderTendance(s, j, quoi, compte, contexte) {
  const l = Object.entries(compte).sort((a, b) => b[1] - a[1]); if (l.length > 1 && l[0][1] > l[1][1]) decider(s, j, quoi, Object.keys(compte), l[0][0], contexte);
}

// Ce que le profil montre : des taux, jamais les habitudes elles-mêmes.
export function bilan(lignes) {
  const total = { n: 0, justes: 0, attendu: 0, variance: 0, habitude: 0, ecart2: 0 }; for (const x of lignes) for (const k in total) total[k] += x[k];
  const pc = (v, n) => (n ? Math.round(100 * v / n) : 0), vue = (x) => ({ n: x.n, justes: x.justes, taux: pc(x.justes, x.n), hasard: pc(x.attendu, x.n), habitude: pc(x.habitude, x.n), verdict: verdict(x) });
  return { ...vue(total), assez: ASSEZ, detail: lignes.filter((x) => x.n >= ASSEZ).map((x) => ({ nom: nomDe(x.quoi), ...vue(x) })).sort((a, b) => (b.taux - b.habitude) - (a.taux - a.habitude)) };
}
