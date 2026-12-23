// Culture générale : quelle question poser, à qui, et ce que Claude doit écrire ensuite.
// La réserve = les questions livrées (questions-base.js) + celles que Claude a écrites, gardées dans la base d'une soirée à l'autre.
// Une question déjà vue par quelqu'un de la table ne revient que lorsque tout le reste a été vu, la plus ancienne d'abord.
import { tirer } from './bete.js';
import { ESTIMATIONS, QUESTIONS } from './questions-base.js';

const hasard = (t) => t[Math.floor(Math.random() * t.length)];
const melanger = (t) => { t = [...t]; for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
const plat = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const cleDe = (texte) => plat(texte).slice(0, 160);

const BASE = {
  culture: QUESTIONS.map(([cat, diff, texte, bonne, ...faux]) => ({ cle: cleDe(texte), cat, diff, texte, bonne, faux })),
  estimation: ESTIMATIONS.map(([texte, valeur, unite, min, max]) => ({ cle: cleDe(texte), texte, valeur, unite, min, max })),
};

// ---------- la mémoire ----------
// Les essais et les mesures jouent sans base de données : la mémoire tient alors dans la plateforme, le temps du programme.
function memoire(pf) {
  if (pf.db.questions) return pf.db;
  const m = (pf.memoireQuestions ||= { q: { culture: [], estimation: [] }, vues: new Map() });
  return {
    questions: (genre) => m.q[genre], ajouterQuestion: (genre, q) => void m.q[genre].push(q),
    questionsVues: (ids) => { const r = new Map(); for (const id of ids) for (const [c, n] of m.vues.get(id) || []) if (n > (r.get(c) || 0)) r.set(c, n); return r; },
    voirQuestion: (ids, cle) => { m.n = (m.n || 0) + 1; for (const id of ids) { if (!m.vues.has(id)) m.vues.set(id, new Map()); m.vues.get(id).set(cle, m.n); } },
  };
}
const temoins = (s) => (s.tous || s.joueurs).filter((j) => !j.bot).map((j) => j.id); // un duel se regarde : tout le monde a vu la question
// Une question de Claude, mise au propre, ou null si sa forme trahit la réponse. Relue aussi à la sortie de la base : une règle ajoutée ici vaut pour les anciennes.
export function soigner(genre, q) {
  if (!/\?$/.test(q.texte)) return null;
  if (genre === 'estimation') return /^(ans?|années?)$/i.test(q.unite) && /\b(quelle année|quel an)\b/i.test(q.texte) ? { ...q, unite: '' } : q; // « 1989 », et non « 1989 année »
  const choix = [q.bonne, ...q.faux], long = Math.max(...q.faux.map((x) => x.length)), dans = ` ${plat(q.texte)} `;
  if (choix.some((x) => /[();:]|,(?!\d)/.test(x))) return null; // un choix nomme, il n'explique pas
  if (q.bonne.length > 14 && q.bonne.length > long * 2) return null; // la seule réponse détaillée est la bonne
  return plat(q.bonne).length > 2 && dans.includes(` ${plat(q.bonne)} `) && !q.faux.some((x) => dans.includes(` ${plat(x)} `)) ? null : q;
}
const ecrites = (pf, genre) => memoire(pf).questions(genre).map((q) => soigner(genre, q)).filter(Boolean);
export const enReserve = (pf, genre) => [...BASE[genre], ...ecrites(pf, genre)];

// ---------- le tirage ----------
export function niveauVise(s) { const n = s.joueurs.reduce((t, j) => t + j.profil.traits.culture.v, 0) / s.joueurs.length; return n > 0.68 ? 3 : n > 0.42 ? 2 : 1; }
// D'abord le thème, puis la question : un thème plus fourni ne sort pas plus souvent. Les derniers thèmes joués attendent leur tour.
export function piocher(s, genre, vise) {
  const m = memoire(s.pf), ids = temoins(s), vues = m.questionsVues(ids), toutes = enReserve(s.pf, genre);
  let q = toutes.filter((x) => !vues.has(x.cle) && !s.pf.bete.vus.includes(x.texte)); // « vus » : la mémoire des versions avant 0.6.2
  if (!q.length) q = toutes.sort((a, b) => (vues.get(a.cle) || 0) - (vues.get(b.cle) || 0)).slice(0, Math.ceil(toutes.length / 4));
  let choix;
  if (genre === 'culture') {
    const recents = (s.themesPoses ||= []), themes = {}, poids = {}, juste = (x) => Math.pow(4, -Math.abs(x.diff - vise));
    for (const x of q) (themes[x.cat] ||= []).push(x);
    const libres = Object.keys(themes).filter((t) => !recents.includes(t));
    for (const t of libres.length ? libres : Object.keys(themes)) poids[t] = Math.max(...themes[t].map(juste));
    const t = tirer(poids); choix = themes[t][+tirer(Object.fromEntries(themes[t].map((x, i) => [i, juste(x)])))];
    recents.push(t); if (recents.length > 10) recents.shift();
  } else choix = hasard(q);
  m.voirQuestion(ids, choix.cle);
  return choix;
}

// ---------- la commande passée à Claude ----------
// Laissé libre, un modèle revient toujours aux mêmes sujets. C'est donc le jeu qui tire au sort le thème, le terrain, la forme et la difficulté.
const TERRAINS = {
  'Géographie': ['une île', 'une frontière surprenante', 'une capitale méconnue', 'un fleuve ou un lac', 'une ville qui a changé de nom', 'l’Afrique', 'l’Asie centrale', 'l’Amérique du Sud', 'les régions de France', 'l’Océanie', 'un drapeau'],
  'Science': ['la chimie de la cuisine', 'l’électricité', 'la lumière et les couleurs', 'une unité de mesure', 'une expérience célèbre', 'les mathématiques', 'un métal', 'une scientifique', 'le froid et la chaleur', 'le son'],
  'Espace': ['une sonde', 'une lune', 'un astronaute', 'une constellation', 'une comète', 'la Station spatiale', 'le Soleil', 'une planète géante', 'une première historique'],
  'Corps humain': ['un os', 'les sens', 'le sommeil', 'le cerveau', 'la peau et les cheveux', 'une phobie', 'la digestion', 'un réflexe', 'la médecine d’autrefois'],
  'Animaux': ['un oiseau', 'les fonds marins', 'un insecte', 'un cri d’animal', 'un reptile', 'une stratégie de défense', 'un animal de la ferme', 'un record animal', 'un chien ou un chat', 'un animal d’Australie'],
  'Nature': ['un arbre', 'un champignon', 'une fleur', 'un volcan', 'la météo', 'une pierre précieuse', 'un désert', 'la forêt', 'la montagne', 'une plante carnivore ou toxique'],
  'Histoire': ['le Moyen Âge', 'une reine', 'la Révolution française', 'la Renaissance', 'un explorateur', 'les années 1960', 'une évasion', 'l’histoire du Japon', 'l’histoire de l’Afrique', 'un procès', 'une bataille', 'les Vikings'],
  'Antiquité et mythes': ['un monstre', 'un dieu égyptien', 'une déesse grecque', 'la vie quotidienne à Rome', 'la mythologie nordique', 'une légende celte', 'une merveille du monde antique', 'un héros', 'les Mayas ou les Aztèques'],
  'Écrans': ['un film français', 'une réplique culte', 'un film d’horreur', 'une comédie', 'un méchant', 'un film des années 1980', 'un accessoire célèbre', 'une actrice', 'un tournage', 'un film d’action', 'un film muet'],
  'Séries et télé': ['une comédie', 'une série policière', 'un générique', 'un lieu de série', 'une série française', 'une émission de jeu', 'un métier de personnage', 'une série des années 1990', 'une série fantastique'],
  'Jeux vidéo': ['un jeu des années 1980', 'une console', 'un méchant', 'un jeu indépendant', 'un jeu de course', 'un jeu de rôle japonais', 'un studio', 'un jeu mobile', 'un objet célèbre'],
  'Musique': ['le rap français', 'un instrument', 'une chanson d’été', 'le classique', 'le rock des années 1970', 'une comédie musicale', 'une chanteuse', 'le jazz', 'la musique électronique', 'un vrai nom d’artiste', 'la danse'],
  'Arts': ['une sculpture', 'un musée', 'un monument', 'un peintre impressionniste', 'le street art', 'une couleur en peinture', 'un vol célèbre', 'l’architecture', 'la photographie', 'la mode'],
  'Littérature': ['un incipit célèbre', 'un détective', 'le théâtre', 'un conte', 'un roman russe', 'une romancière', 'un animal de fiction', 'la science-fiction', 'un poème', 'un personnage secondaire'],
  'BD et animation': ['un manga', 'un compagnon de héros', 'un super-héros', 'une BD belge', 'un film Pixar', 'un dessin animé des années 1990', 'un méchant', 'un Disney ancien', 'un studio japonais'],
  'Gastronomie': ['un fromage', 'une épice', 'un dessert', 'un plat de rue', 'une spécialité régionale', 'une cuisine d’Asie', 'une technique de cuisson', 'un fruit', 'un pain', 'l’origine d’un plat'],
  'Apéro': ['un cocktail', 'une bière', 'un vin', 'un verre ou une bouteille', 'un alcool d’un pays lointain', 'un amuse-bouche', 'une boisson sans alcool', 'une façon de trinquer', 'une fermentation'],
  'Sport': ['un sport d’hiver', 'le tennis', 'un sport étrange', 'les Jeux olympiques', 'le basket', 'une règle méconnue', 'un sport de combat', 'une sportive', 'la voile', 'le cyclisme', 'la Coupe du monde de football'],
  'Langue française': ['une expression imagée', 'l’origine d’un mot', 'un faux ami', 'un nom d’habitants', 'l’argot', 'un proverbe', 'un mot rare', 'le français du Québec', 'le cri ou le petit d’un animal', 'une onomatopée'],
  'Inventions': ['un objet de cuisine', 'un accident heureux', 'un jouet', 'un moyen de transport', 'une inventrice', 'un vêtement', 'un objet de bureau', 'une invention chinoise', 'un instrument de mesure'],
  'Internet et technologie': ['un sigle', 'l’histoire du Web', 'un logo', 'une pionnière de l’informatique', 'le téléphone', 'un robot', 'un raccourci clavier', 'un format de fichier', 'une fermeture célèbre'],
  'Vie quotidienne': ['un panneau routier', 'l’étiquette d’un vêtement', 'la monnaie', 'le calendrier', 'un calcul amusant', 'le bricolage', 'la maison', 'les transports', 'une unité ancienne'],
  'Fêtes et traditions': ['un carnaval', 'un mariage', 'le Nouvel An ailleurs', 'une superstition', 'un jeu traditionnel', 'une fête d’Asie', 'Noël en Europe', 'un plat de fête', 'un costume'],
  'Marques et logos': ['un slogan', 'une marque automobile', 'l’origine d’un nom', 'une mascotte', 'une marque de sport', 'une marque de jouets', 'une marque devenue nom commun', 'un pays d’origine'],
  'Insolite': ['une loi étrange', 'un record', 'une coïncidence historique', 'un monument', 'un animal héros', 'un nom de lieu', 'une idée reçue', 'une course absurde', 'un objet très cher'],
};
const FORMES = ['une devinette : on décrit, il faut nommer', 'un « lequel de ces… », complet et compréhensible sans lire les choix', 'une question sur l’origine ou la raison', 'une idée reçue à démonter', 'une question sur un détail connu mais oublié', 'un lien entre deux choses qu’on n’attend pas', 'une question de date ou d’époque, avec des écarts nets', 'une question directe et courte'];
const MESURES = ['une durée', 'une hauteur ou une longueur', 'un poids', 'une année d’invention', 'une année d’événement', 'une vitesse', 'une quantité dans le corps humain', 'un chiffre du monde animal', 'un nombre dans un jeu ou un sport', 'un chiffre d’un monument', 'un chiffre de l’espace', 'un nombre lié à une œuvre célèbre', 'une distance entre deux villes', 'une température'];

export const PAR_COMMANDE = 8, CHIFFRES = 4, ASSEZ = 60;
// Ce qu'il reste d'inédit, pour cette table, parmi ce que Claude a déjà écrit.
export function inedites(s, genre) { const m = memoire(s.pf), vues = m.questionsVues(temoins(s)); return ecrites(s.pf, genre).filter((x) => !vues.has(x.cle)).length; }

export function commande(s, vise) {
  const deja = ecrites(s.pf, 'culture'), n = {}; for (const q of deja) n[q.cat] = (n[q.cat] || 0) + 1;
  // Les thèmes les moins fournis d'abord, au hasard entre égaux.
  const themes = melanger(Object.keys(TERRAINS)).sort((a, b) => (n[a] || 0) - (n[b] || 0)).slice(0, PAR_COMMANDE), formes = melanger(FORMES);
  const lignes = themes.map((cat, i) => ({ cat, terrain: hasard(TERRAINS[cat]), forme: formes[i % formes.length], diff: Math.min(3, Math.max(1, vise + [0, 0, 0, 1, -1][i % 5])) }));
  // On montre à Claude les réponses déjà prises dans ces thèmes-là : la liste entière serait trop longue.
  const prises = [...new Set(enReserve(s.pf, 'culture').filter((q) => themes.includes(q.cat)).slice(-240).map((q) => q.bonne))];
  const mesures = melanger(MESURES).slice(0, CHIFFRES), chiffres = enReserve(s.pf, 'estimation').slice(-70).map((q) => q.texte);
  return { lignes, texte: `Écris ${lignes.length} questions de culture générale à 4 choix, une par ligne de cette commande, dans l'ordre :
${lignes.map((l, i) => `${i + 1}. ${l.cat}, autour de : ${l.terrain}. Forme : ${l.forme}. Difficulté ${l.diff} sur 3.`).join('\n')}
Puis ${CHIFFRES} questions d'estimation chiffrée, une pour chacun de ces sujets : ${mesures.join(' ; ')}.
Règles : seulement des faits stables dont tu es certain, une seule bonne réponse possible, trois fausses réponses crédibles et du même genre. La question est une phrase complète, naturelle, terminée par un point d'interrogation, et ne contient pas sa réponse. Les quatre choix ont la même forme et à peu près la même longueur : un nom, un chiffre ou quelques mots, sans virgule, parenthèse ni explication. Évite le premier exemple qui te vient, il a sûrement déjà servi. n est le numéro de la ligne. Questions de moins de 140 caractères, réponses de moins de 40. Pour une estimation, min et max sont les bouts d'un curseur : la valeur n'est pas au milieu. Pour une année, unite est vide.
Réponses déjà posées, à ne pas reprendre : ${prises.join(', ')}.${chiffres.length ? `\nEstimations déjà posées : ${chiffres.join(' ')}` : ''}` };
}

// Presque la même question, dite autrement : assez de mots en commun, et moins encore si la réponse est la même.
const VIDES = new Set('quel quelle quels quelles est sont dans avec pour que qui une des les aux sur par cette son ses combien comment quoi appelle nom etait ete fait plus'.split(' '));
const mots = (t) => new Set(plat(t).split(' ').filter((x) => x.length > 2 && !VIDES.has(x)));
export function dejaPosee(q, liste) {
  const a = mots(q.texte);
  return liste.some((x) => {
    if (x.cle === q.cle) return true;
    const b = mots(x.texte); let c = 0; for (const w of a) if (b.has(w)) c++;
    const part = c / Math.max(1, Math.min(a.size, b.size)), meme = plat(q.bonne ?? q.valeur) === plat(x.bonne ?? x.valeur);
    return part >= (meme ? 0.6 : 0.8);
  });
}
// Garde ce qui est nouveau, en comparant aux deux genres : une date peut déjà servir dans une question à choix. Renvoie le nombre de questions ajoutées.
export function ranger(pf, genre, liste) {
  const m = memoire(pf), tout = [...enReserve(pf, 'culture'), ...enReserve(pf, 'estimation')]; let n = 0;
  for (const x of liste) { const q = { ...x, cle: cleDe(x.texte), ia: true }; if (!soigner(genre, q) || dejaPosee(q, tout)) continue; m.ajouterQuestion(genre, q); tout.push(q); n++; }
  return n;
}
