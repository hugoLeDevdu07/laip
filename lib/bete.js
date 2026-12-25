// La Bête : son ADN (qui persiste de soirée en soirée) et le petit langage de règles
// qui lui permet d'inventer des mutations jouables. L'IA générative utilise ce même langage :
// elle ne peut donc jamais produire une règle que le moteur ne saurait pas appliquer.
export const FAMILLES = ['reflexe', 'culture', 'estimation', 'lecture', 'dilemme', 'vote', 'bluff', 'secoue', 'equilibre', 'chrono', 'memoire', 'gage', 'destin', 'intrus', 'voix', 'couleur', 'boussole', 'coffre', 'boss', 'bombe', 'dessin', 'imposteur', 'jamais', 'prefere', 'seisme', 'clic', 'martele', 'cible', 'yeux', 'sommeil', 'ordres', 'ile', 'peche', 'biere', 'ballon', 'gobelets', 'tir', 'crepe', 'liane', 'moutons', 'peinture', 'photo', 'bal', 'gateau', 'poules', 'degaine'];

export const DECLENCHEURS = {
  de_pair: 'fait un résultat pair au dé', de_impair: 'fait un résultat impair au dé', de_max: 'fait le maximum au dé',
  de_fou: 'lance le dé fou', gagne: 'réussit un défi', perd: 'rate un défi', premier_defi: 'est le meilleur d’un défi',
  dernier_defi: 'est le moins bon d’un défi', lu: 'se fait lire par la Bête', depasse: 'dépasse un autre joueur', trahit: 'trahit le groupe',
};
export const FILTRES = { toujours: '', si_en_tete: ' en étant en tête', si_dernier: ' en étant dernier' };
export const CIBLES = {
  lui: null, hasard: 'un joueur au hasard', tete: 'le joueur en tête', dernier: 'le joueur dernier', voisin: 'le joueur suivant', tous: 'tout le monde',
};
export const EFFETS = { avance: 1, recule: 1, vole: 1, carte: 0, penalite: 1, bouclier: 0 };

export function texteRegle(r) {
  const n = r.valeur, s = n > 1 ? 's' : '';
  const verbe = {
    avance: `avance de ${n} case${s}`, recule: `recule de ${n} case${s}`, carte: 'pioche une carte', bouclier: 'reçoit un bouclier',
    penalite: 'prend une pénalité',
  };
  const debut = `Quand un joueur ${DECLENCHEURS[r.quand]}${FILTRES[r.filtre]}, `;
  if (r.effet === 'vole') return debut + (r.cible === 'lui' || r.cible === 'tous' ? `il vole ${n} case${s} au joueur en tête.` : `il vole ${n} case${s} : ${CIBLES[r.cible]} recule d’autant.`);
  return debut + (r.cible === 'lui' ? 'il' : CIBLES[r.cible]) + ' ' + verbe[r.effet] + '.';
}

export function validerRegle(r) {
  if (!r || !(r.quand in DECLENCHEURS) || !(r.filtre in FILTRES) || !(r.cible in CIBLES) || !(r.effet in EFFETS)) return null;
  const nom = String(r.nom || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!nom) return null;
  const v = { nom, quand: r.quand, filtre: r.filtre, cible: r.cible, effet: r.effet, valeur: Math.min(3, Math.max(1, Math.round(+r.valeur || 1))) };
  // Un vol qui vise son propre auteur n'a pas de sens : il vise la tête.
  if (v.effet === 'vole' && (v.cible === 'lui' || v.cible === 'tous')) v.cible = 'tete';
  v.texte = texteRegle(v);
  return v;
}

export function beteVierge() {
  return {
    generation: 1, seve: 0, parties: 0, regles: 0,
    genes: { graine: Math.floor(Math.random() * 1e6), teinte: 12, yeux: 1, cornes: 0, tentacules: 3, piquants: 0, dents: 2, taches: 0 },
    gouts: Object.fromEntries(FAMILLES.map((f) => [f, 1])), vus: [], meilleures: [],
  };
}

const hasard = (t) => t[Math.floor(Math.random() * t.length)];
export function tirer(poids) {
  const e = Object.entries(poids); let x = Math.random() * e.reduce((s, [, p]) => s + p, 0);
  for (const [k, p] of e) if ((x -= p) <= 0) return k;
  return e[e.length - 1][0];
}

// Son corps pousse vite au début, puis de moins en moins vite. Chaque nouvelle règle lui donne une goutte de sève ; il en faut cout(n) pour un organe de plus, gardé pour toujours.
// Chaque stade dure environ deux fois plus longtemps que le précédent : le stade suit donc le logarithme du nombre de parties. Une partie normale à quatre donne 4,5 gouttes.
// [nom, organes qu'il faut pour y arriver, gouttes par organe pendant ce stade]
export const STADES = [['Bébé Bête', 1, 1.5], ['Bestiole', 3, 3], ['Sale Bête', 6, 3], ['Grosse Bête', 10, 4], ['Monstre', 16, 5.5], ['Titan', 24, 9], ['Légende', 34, 15], ['Fléau', 46, 26], ['Cauchemar', 60, 45], ['Bête cosmique', 76, 90]].map(([nom, des, cout]) => ({ nom, des, cout }));
export function stade(bete) { let k = 0; while (k + 1 < STADES.length && bete.generation >= STADES[k + 1].des) k++; return k; }
export const cout = (generation) => STADES[stade({ generation })].cout;
// Le chemin fait vers le stade suivant, de 0 à 1 : sa taille et sa jauge avancent à chaque goutte, même sans nouvel organe.
export function avance(bete) { const k = stade(bete), S = STADES[k], s = STADES[k + 1]; return s ? Math.min(1, (bete.generation - S.des + Math.min(1, (bete.seve || 0) / S.cout)) / (s.des - S.des)) : 1; }
const ORGANES = { yeux: [7, 'un œil de plus'], cornes: [5, 'une corne de plus'], tentacules: [9, 'un tentacule de plus'], piquants: [16, 'un piquant de plus'], dents: [11, 'une dent de plus'], taches: [14, 'une tache de plus'], lunes: [6, 'une lune de plus', 6], flammes: [8, 'une flamme de plus', 6] }; // [maximum, annonce, premier stade où il pousse]
export function muterCorps(bete) {
  const g = bete.genes, k = stade(bete), gene = hasard(['teinte', ...Object.keys(ORGANES).filter((o) => (g[o] || 0) < ORGANES[o][0] && k >= (ORGANES[o][2] || 0))]); // elle ne perd jamais ce qu'elle a gagné
  if (gene === 'teinte') g.teinte = (g.teinte + 25 + Math.floor(Math.random() * 60)) % 360; else g[gene] = (g[gene] || 0) + 1;
  bete.generation++; return gene === 'teinte' ? 'une nouvelle couleur' : ORGANES[gene][1];
}
// Une goutte de sève, ou une partie de goutte. Rend ce qui a poussé, et le nom du stade s'il vient de changer. Le surplus de sève reste pour l'organe suivant.
export function grandir(bete, part = 1) {
  const c = cout(bete.generation); bete.seve = (bete.seve || 0) + Math.min(1, part); if (bete.seve < c - 0.01) return null; // 0,01 : trois tiers font une goutte
  const avant = stade(bete); bete.seve = Math.max(0, bete.seve - c); const organe = muterCorps(bete), k = stade(bete);
  return { organe, stade: k > avant ? STADES[k].nom : null };
}
// Un corps de bébé, sans rien oublier d'autre : ni les goûts, ni les parties, ni ce qui a déjà été posé.
export function corpsNeuf(bete) { return { generation: 1, seve: 0, genes: { ...beteVierge().genes, graine: bete.genes.graine } }; }
export const corps = ({ genes, generation, seve }) => ({ genes: { ...genes }, generation, seve: seve || 0 });
export function vueBete(bete) { const k = stade(bete); return { ...bete.genes, generation: bete.generation, parties: bete.parties, regles: bete.regles, stade: k, stades: STADES.length, nomStade: STADES[k].nom, avance: avance(bete), suivant: k + 1 < STADES.length ? STADES[k + 1].nom : null }; }

// Les folies : à chaque règle, elle change de corps pour de rire, jusqu'à la règle suivante. Rien que pour les yeux : aucun effet sur le jeu.
export const FOLIES = {
  geante: ['🗿', 'Elle a trop mangé. Beaucoup trop.'], cyclope: ['👁️', 'Un seul œil, mais quel œil.'], mille: ['👀', 'Des yeux partout. Elle voit tes cartes.'], fantome: ['👻', 'Elle est morte de rire.'],
  disco: ['🪩', 'Elle change de couleur au rythme de ta honte.'], cristal: ['💎', 'Dure, froide et hors de prix.'], champignon: ['🍄', 'Ne la mange pas.'], ailes: ['🦇', 'Elle a des ailes. Personne n’a voté pour ça.'],
  volcan: ['🌋', 'Elle a le ventre en feu.'], envers: ['🙃', 'Elle vous regarde la tête en bas.'], ballon: ['🎈', 'Tenez-la, elle s’envole.'], double: ['👯', 'Elles sont deux. Et elles ne sont pas d’accord.'],
};
export function folie(vues) { // jamais deux fois la même avant de les avoir presque toutes vues
  const f = hasard(Object.keys(FOLIES).filter((x) => !vues.includes(x))); vues.push(f); if (vues.length > 8) vues.shift(); return f;
}

// Les réactions des joueurs (🔥 / 😴) et la participation déplacent les goûts de la Bête.
export function gouter(bete, fam, plaisir) {
  const g = bete.gouts;
  g[fam] = Math.min(3, Math.max(0.25, (g[fam] || 1) * (1 + 0.12 * plaisir)));
}

const NOMS = {
  avance: ['Vent dans le dos', 'Coup de fouet', 'Pattes neuves', 'Sève montante'], recule: ['Marée basse', 'Sables mouvants', 'Retour de bâton', 'Vertige'],
  vole: ['Doigts crochus', 'Pickpocket', 'Vampirisme', 'Impôt sur la chance'], carte: ['Poche secrète', 'Main baladeuse', 'Bonne pioche', 'Mue de papier'],
  penalite: ['Langue sèche', 'Morsure', 'La tournée de la Bête', 'Mauvais œil'], bouclier: ['Peau épaisse', 'Carapace', 'Cuir tanné', 'Ange gardien'],
};
export function regleAuHasard(base = {}) {
  const r = {
    quand: hasard(Object.keys(DECLENCHEURS)), filtre: tirer({ toujours: 4, si_en_tete: 1, si_dernier: 1 }),
    cible: tirer({ lui: 4, hasard: 2, tete: 2, dernier: 2, voisin: 1, tous: 0.6 }), effet: tirer({ avance: 3, recule: 2, vole: 2, carte: 2, penalite: 1.5, bouclier: 1 }),
    valeur: tirer({ 1: 4, 2: 3, 3: 1 }), ...base,
  };
  r.nom = r.nom || hasard(NOMS[r.effet]);
  return validerRegle(orienter(r));
}
// Une règle qui nomme le premier ou le dernier va toujours dans le même sens : les cadeaux au dernier, les ennuis au premier. Les autres cibles ne changent pas.
export function orienter(r) {
  const bon = ['avance', 'carte', 'bouclier'].includes(r.effet), profite = bon || r.effet === 'vole'; // celui qui vole en profite, sa cible y perd
  const v = { ...r }; if (['tete', 'dernier'].includes(v.cible)) v.cible = bon ? 'dernier' : 'tete';
  if (v.filtre !== 'toujours' && (v.cible === 'lui' || v.effet === 'vole')) v.filtre = profite ? 'si_dernier' : 'si_en_tete';
  return v;
}

// Ce que la Bête a remarqué, et la règle qu'elle en tire. `j` porte les statistiques de la partie en cours.
// `faits` : les performances surprenantes des derniers tours (salon.js). Un joueur dont elle a déjà parlé passe après les autres.
export function observer(joueurs, nbCases, faits = []) {
  const obs = [], tri = [...joueurs].sort((a, b) => b.pos - a.pos), tete = tri[0], queue = tri[tri.length - 1];
  const dire = (force, texte, regle, ...sujets) => { const vus = sujets.length ? sujets.reduce((t, j) => t + (j.commente || 0), 0) / sujets.length : 0; obs.push({ force: force / (1 + vus) ** 2, texte, regle, sujets: sujets.map((j) => j.id) }); };
  if (tete.pos - queue.pos > nbCases * 0.22)
    dire(3, `${tete.nom} s’échappe et ${queue.nom} traîne à ${tete.pos - queue.pos} cases. Je n’aime pas les courses jouées d’avance.`, { quand: hasard(['gagne', 'de_pair']), filtre: 'si_dernier', cible: 'lui', effet: 'vole', valeur: 2 }, tete, queue);
  for (const f of faits) { const j = joueurs.find((x) => x.id === f.id); if (j) dire(2 + f.force, f.texte.replace('{nom}', j.nom), !f.bon ? { quand: 'perd', filtre: 'toujours', cible: 'lui', effet: 'carte', valeur: 1 } : { quand: 'premier_defi', filtre: 'toujours', cible: 'dernier', effet: 'avance', valeur: 1 }, j); }
  for (const j of joueurs) {
    const s = j.stats, t = j.profil.traits, des = s.sage + s.normal + s.fou;
    if (des >= 2 && s.sage / des > 0.7) dire(2.4, `${j.nom} a choisi le dé sage ${s.sage} fois sur ${des}. La prudence m’ennuie.`, { quand: 'de_fou', filtre: 'toujours', cible: 'lui', effet: 'avance', valeur: 2 }, j);
    if (des >= 2 && s.fou / des > 0.7) dire(2.4, `${j.nom} ne jure que par le dé fou. Voyons si tout le monde ose suivre.`, { quand: 'de_fou', filtre: 'toujours', cible: 'hasard', effet: 'penalite', valeur: 1 }, j);
    if (s.trahisons >= 2) dire(2.8, `${j.nom} a déjà trahi ${s.trahisons} fois ce soir. Il va falloir payer.`, { quand: 'trahit', filtre: 'toujours', cible: 'lui', effet: 'recule', valeur: 2 }, j);
    if (s.premiers >= 2) dire(2.2, `${j.nom} a dominé ${s.premiers} défis. Je partage un peu sa gloire.`, { quand: 'premier_defi', filtre: 'si_en_tete', cible: 'dernier', effet: 'avance', valeur: 2 }, j);
    if (s.joues >= 4 && s.reussis / s.joues < 0.3) dire(2.3, `${j.nom} rate presque tout, avec beaucoup de style.`, { quand: 'perd', filtre: 'si_dernier', cible: 'lui', effet: 'carte', valeur: 1 }, j);
    if (s.lus >= 2) dire(2.6, `Je lis ${j.nom} comme un livre : ${s.lus} fois déjà.`, { quand: 'lu', filtre: 'toujours', cible: 'lui', effet: 'penalite', valeur: 1 }, j);
    if (j.profil.parties && t.vitesse.n >= 4 && t.vitesse.v > 0.72) dire(1.8, `${j.nom} dégaine plus vite que son ombre, et je m’en souviens depuis d’autres soirs.`, { quand: 'premier_defi', filtre: 'toujours', cible: 'voisin', effet: 'avance', valeur: 1 }, j);
    if (t.popularite.n >= 3 && t.popularite.v > 0.65) dire(1.7, `Vous votez toujours pour ${j.nom}. Je lui dois bien une carapace.`, { quand: 'perd', filtre: 'toujours', cible: 'lui', effet: 'bouclier', valeur: 1 }, j);
  }
  dire(1, 'Je vous observe encore. En attendant, je m’amuse.', {});
  // Une seule remarque par joueur entre dans le tirage : un joueur au long passé, souvent l'hôte, en inspire plus, mais ne doit pas être cité plus souvent.
  const choisir = (t, p) => t[tirer(Object.fromEntries(t.map((o, i) => [i, o.force ** p])))], parSujet = {};
  for (const o of obs) (parSujet[o.sujets[0] ?? ''] ||= []).push(o);
  return choisir(Object.values(parSujet).map((t) => choisir(t, 2)), 1);
}

const PAROLES = {
  tour: ['À toi, {nom}. Montre-moi qui tu es.', '{nom}, choisis ton dé. Je prends des notes.', 'Avance, {nom}. Je sens que tu hésites.', '{nom}… j’ai une théorie sur toi.'],
  resultat: ['Intéressant.', 'Je n’oublierai pas ça.', 'Noté dans ma chair.', 'Vous êtes délicieux à regarder.', 'Je m’attendais à mieux. Ou à pire.'],
  eau: ['Pause : un verre d’eau pour tout le monde, j’insiste.'],
  evenement: ['Et si on s’amusait un peu ?'],
  mutation: ['Je sens quelque chose pousser…'], fin: ['C’est fini. Moi, je continue de grandir.'],
};
export const parole = (quand, nom = '') => hasard(PAROLES[quand]).replace('{nom}', nom);
