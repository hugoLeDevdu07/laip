// Les contrôles d'un jeu créé : chacun attrape un défaut déjà rencontré pendant une vraie soirée. Rien ici n'appelle Claude.
// Entrée : ce que le bac à sable a noté pendant des parties simulées. Sortie : des phrases que le correcteur peut suivre.
import { Script } from 'node:vm';
export const TALENT = new Set(['arcade', 'quiz', 'cartes', 'strategie', 'mots']); // les styles où bien jouer doit payer ; ailleurs, on mesure sans refuser
const nombre = (x) => typeof x === 'number' && Number.isFinite(x), virgule = (x, n = 0) => x.toFixed(n).replace('.', ',');

// Une manche : qui est classé, avec quelle valeur et quel gain.
export function jugerBilan(b, ids, { collectif = false } = {}) {
  const ou = `Bilan de la manche ${b.manche}`, l = Array.isArray(b.lignes) ? b.lignes : null, e = [];
  if (!nombre(b.manche)) return ['Bilan : le champ « manche » (un numéro différent à chaque manche) est absent.'];
  if (!l || !l.length) return [`${ou} : « lignes » est vide. Il faut une ligne par joueur présent.`];
  const vus = l.map((x) => String(x && x.id)); if (new Set(vus).size !== vus.length) e.push(`${ou} : un joueur a deux lignes.`);
  if (ids && ids.some((id) => !vus.includes(id))) e.push(`${ou} : il manque ${ids.filter((id) => !vus.includes(id)).length} joueur(s) présent(s).`);
  if (l.some((x) => typeof x.valeur !== 'string' || !x.valeur.trim())) e.push(`${ou} : « valeur » est vide pour un joueur. Montre ce qu’il a vraiment fait, avec l’unité (« 7,21 s », « 330 m », « pas joué »).`);
  else if (l.some((x) => /undefined|NaN|\[object|\bnull\b/.test(x.valeur))) e.push(`${ou} : « valeur » contient ${JSON.stringify(l.find((x) => /undefined|NaN|\[object|\bnull\b/.test(x.valeur)).valeur)}.`);
  else if (l.some((x) => /\d\.\d/.test(x.valeur))) e.push(`${ou} : « ${l.find((x) => /\d\.\d/.test(x.valeur)).valeur} » s’écrit avec une virgule décimale.`);
  if (l.some((x) => !Number.isInteger(x.place) || x.place < 1)) return [...e, `${ou} : « place » doit être un entier à partir de 1.`];
  const avec = l.filter((x) => x.gain !== undefined && x.gain !== null); if (avec.length && (avec.length < l.length || !avec.every((x) => nombre(x.gain)))) return [...e, `${ou} : « gain » doit être un nombre sur toutes les lignes, ou absent de toutes.`];
  if (collectif || l.length < 2) return e;
  if (!l.some((x) => x.place === 1)) e.push(`${ou} : personne n’est premier.`);
  if (!avec.length) return e;
  const t = [...l].sort((a, b) => a.place - b.place), dernier = t[t.length - 1], ligne = t.map((x) => `${x.place}e ${x.gain > 0 ? '+' : ''}${x.gain}`).join(', ');
  for (let i = 1; i < t.length; i++) {
    if (t[i].place === t[i - 1].place ? t[i].gain !== t[i - 1].gain : t[i].gain > t[i - 1].gain) { e.push(`${ou} : les gains ne suivent pas le classement (${ligne}). Calcule la place d’après les gains, ou les gains d’après la place.`); break; }
  }
  if (dernier.place === 1) { if (t[0].gain > 0) e.push(`${ou} : tout le monde est à égalité et tout le monde marque (${ligne}). Une égalité générale ne rapporte rien.`); }
  else { if (t[0].gain <= dernier.gain) e.push(`${ou} : le premier et le dernier gagnent pareil (${ligne}).`); if (dernier.gain > 0) e.push(`${ou} : le dernier marque aussi (${ligne}). Le dernier gagne zéro ou perd.`); }
  return e;
}

// Toute une partie : chaque manche a son bilan, et le score final est la somme des gains montrés.
export function jugerPartie(r, { collectif = false } = {}) {
  const e = [], ids = Object.keys(r.scores), b = r.bilans || [];
  if (!b.length) return ['Aucune manche ne finit par un bilan : pendant l’écran de résultat, la vue de la télé et des joueurs doit contenir le champ « bilan ».'];
  for (const x of b) e.push(...jugerBilan(x, ids, { collectif }));
  if (b.some((x) => !x.vuParJoueur)) e.push('Bilan : la vue de la télé le contient, pas celle des joueurs. Mets-le dans les deux.');
  if (b.some((x) => x.duree < 3000)) e.push(`Bilan de la manche ${b.find((x) => x.duree < 3000).manche} : il reste affiché moins de 4 secondes. Laisse-le de 5 à 7 secondes.`);
  if (e.length || collectif) return [...new Set(e)].slice(0, 4);
  const gain = (id) => b.reduce((s, x) => s + (x.lignes.find((l) => String(l.id) === id).gain || 0), 0);
  if (b.every((x) => x.lignes.every((l) => nombre(l.gain)))) {
    const f = ids.find((id) => Math.abs(((r.debut && r.debut[id]) || 0) + gain(id) - r.scores[id]) > 0.51);
    if (f) e.push(`Les points ne tombent pas juste : un joueur finit avec ${virgule(r.scores[f], 1)} alors que ses bilans totalisent ${virgule(((r.debut && r.debut[f]) || 0) + gain(f), 1)}. Tout point gagné ou perdu passe par le bilan de sa manche, et la dernière manche a le sien.`);
  } else if (b.length > 1) e.push('Bilan : dans une partie en plusieurs manches, chaque ligne porte son « gain ».');
  else for (const x of b[0].lignes) for (const y of b[0].lignes) if (x.place < y.place && r.scores[x.id] < r.scores[y.id]) return ['Le bilan ne classe pas les joueurs comme le score final.'];
  return e;
}

// La part des adversaires battus par un joueur, partie après partie : 0,5 veut dire « ni mieux ni moins bien que les autres ».
export function part(scores, id) {
  const a = Object.keys(scores).filter((x) => x !== id); return a.reduce((s, x) => s + (scores[id] > scores[x] ? 1 : scores[id] === scores[x] ? 0.5 : 0), 0) / Math.max(1, a.length);
}
export function jugerTalent(fort, paresseux, style) {
  const e = [], pc = (x) => Math.round(x * 100) + ' %';
  if (fort !== null && fort < 0.57 && TALENT.has(style)) e.push(`Bien jouer ne paie pas : un robot habile (ctx.niveau = 1) face à des robots maladroits (0,15) ne bat que ${pc(fort)} de ses adversaires, 50 % serait du pur hasard. Vérifie que robot() se sert de ctx.niveau, puis donne plus de poids aux décisions et moins au hasard.`);
  if (paresseux !== null && paresseux > 0.55) e.push(`Ne rien faire paie : un joueur qui ne touche jamais son écran bat ${pc(paresseux)} de ses adversaires. L’inaction doit coûter, ou au moins ne rien rapporter.`);
  return e;
}

export function jugerTemps(temps) {
  const f = temps.find((x) => x.fige), t = temps.find((x) => !x.fige), nom = (x) => String(x.phase).split('/')[0] || 'sans nom', e = [];
  if (f) e.push(`Phase « ${nom(f)} » : la barre de temps est à zéro et la phase continue. Calcule « reste » avec la vraie fin de la phase, ou mets null si elle n’a pas de limite.`);
  if (t) e.push(`Phase « ${nom(t)} » : elle s’arrête alors que l’écran affiche encore ${virgule(t.reste / 1000, 1)} s, sans que personne ait joué. « reste » doit être le vrai temps avant la fin.`);
  return e;
}

// L'écran est compilé, sans être exécuté, dans la même enveloppe que sur les téléphones : un nom déclaré deux fois ou une faute de syntaxe l'empêcherait de s'ouvrir.
export function compiler(code) {
  try { new Script(`(function(){"use strict";\n${code}\n;})`, { filename: 'ecran.js', lineOffset: -1 }); return []; } catch (e) {
    const l = (String(e.stack).match(/ecran\.js:(\d+)/) || [])[1];
    return [`Écran : écran impossible à ouvrir, ${e.message}${l ? `, ligne ${l} (« ${String(code.split('\n')[l - 1] || '').trim().slice(0, 120)} »)` : ''}.`];
  }
}
// Ce qui se voit dans le code de l'écran sans l'exécuter.
export function lireEcran(code) {
  const e = [], sans = code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  if (!/kit\.social/.test(sans)) e.push('Écran : kit.social n’est jamais lu. En mode social, le téléphone ne montre que les commandes et les secrets, et la télé montre le reste.');
  if (!/kit\.(son|cri)\(/.test(sans) || !/kit\.vibrer\(/.test(sans)) e.push('Écran : il manque des sensations. Mets un kit.son ou un kit.cri, et un kit.vibrer, aux moments forts.');
  const d = sans.match(/kit\.toile\([\s\S]*/); if (d && /shadowBlur\s*=\s*[^0;\s]/.test(sans) && !/kit\.calque\(/.test(sans)) e.push('Écran : shadowBlur dans un dessin refait à chaque image fait ramer les téléphones. Peins les halos une fois dans kit.calque.');
  return e;
}

// Les rôles tirés au sort (l'humain chez les vampires, l'espion…) : aucun ne doit payer bien plus qu'un autre, sinon c'est le tirage qui gagne la partie.
// bilans : tous ceux des parties simulées entre robots de même force. Le gain est ramené au plus gros gain ou à la plus grosse perte de la manche, pour que les manches doublées comptent pareil.
export function mesurerRoles(bilans) {
  const r = {};
  for (const b of bilans) {
    const l = (b.lignes || []).filter((x) => x && typeof x.role === 'string' && x.role.trim() && nombre(x.gain)); if (new Set(l.map((x) => x.role)).size < 2) continue;
    const max = Math.max(...l.map((x) => Math.abs(x.gain))); if (!max) continue; for (const x of l) { const c = (r[x.role] ||= { n: 0, gain: 0, part: 0 }); c.n++; c.gain += x.gain; c.part += x.gain / max; }
  }
  return Object.entries(r).map(([role, c]) => ({ role, n: c.n, gain: c.gain / c.n, part: c.part / c.n })).sort((a, b) => b.part - a.part);
}
export function jugerRoles(roles, code = '') {
  const r = roles.filter((x) => x.n >= 12), a = r[0], b = r[r.length - 1], signe = (x) => (x > 0 ? '+' : '') + virgule(x, 1);
  if (!roles.length && /\br[oô]les?\b/i.test(code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ''))) return ['Bilan : le jeu tire des rôles, mais les lignes du bilan ne portent pas « role ». Ajoute-le (« Humain », « Vampire ») : LAIP le montre au résultat et vérifie qu’aucun rôle n’est favorisé.'];
  if (r.length < 2 || a.part - b.part <= 0.4) return [];
  return [`Le rôle tiré au sort décide trop du résultat : « ${a.role} » gagne ${signe(a.gain)} par manche en moyenne, « ${b.role} » ${signe(b.gain)} (robots de même force, ${a.n + b.n} mesures). Rapproche les deux moyennes en changeant les points de chaque rôle, pas en retirant le rôle.`];
}

// Les réglages d'avant-partie (durée, difficulté, mode…) : la première phase, si son nom le dit. Vraies soirées : « courte » et « longue » duraient presque pareil, et des votes ne changeaient rien.
export const REGLAGE = /r[ée]gl|choix|vot|option|dur[ée]e|mode|[ée]quipe|salle/i;
// Parmi les actions que proposent les boutons du téléphone, les familles de choix : mêmes champs, un seul champ qui change, de 2 à 8 valeurs.
// Pas les équipes : si toute la table veut la même, le jeu a raison de les refaire égales.
export function famillesDeReglages(actions) {
  const f = new Map(), uniques = [...new Set(actions.map((a) => JSON.stringify(a)))].map((x) => JSON.parse(x)).filter((a) => a && !Array.isArray(a) && !/[ée]quipe|camp/i.test(JSON.stringify(a)) && Object.values(a).every((v) => typeof v === 'string' || typeof v === 'boolean' || Number.isInteger(v)));
  for (const a of uniques) { const genre = ['type', 'action', 'quoi', 't'].find((x) => x in a); for (const k of Object.keys(a)) { if (k === genre && Object.keys(a).length > 1) continue; const c = k + JSON.stringify({ ...a, [k]: 0 }); if (!f.has(c)) f.set(c, []); f.get(c).push(a); } }
  const l = [...f.values()].filter((x) => x.length >= 2 && x.length <= 8); return l.filter((x, i) => !l.some((y, k) => k < i && y.some((a) => x.includes(a))));
}
// essais : pour chaque réglage, la même partie (même tirage) où toute la table l'a choisi. { action, duree, resultat, marque }
export function jugerReglages(familles) {
  const e = [], nom = (x) => JSON.stringify(x.action);
  for (const l of familles) {
    if (l.length > 1 && l.every((x) => x.resultat === l[0].resultat && x.marque === l[0].marque && x.duree === l[0].duree)) e.push(`Réglage sans effet : que toute la table choisisse ${l.map(nom).join(' ou ')}, la partie est exactement la même. Applique vraiment ce choix, ou retire-le.`);
    const long = Math.max(...l.map((x) => x.duree)), court = Math.min(...l.map((x) => x.duree)); if (/dur[ée]e|longueur|manches/i.test(nom(l[0])) && long < court * 1.5 && !e.length) e.push(`Le choix de la durée se sent à peine : ${l.map((x) => `${nom(x)} ${virgule(x.duree / 60000, 1)} min`).join(', ')}. Du plus court au plus long, compte au moins le double.`);
    if (long > 60 * 60000) e.push(`Avec le réglage ${nom(l.find((x) => x.duree === long))}, la partie dure ${Math.round(long / 60000)} minutes : LAIP arrête tout jeu trop long. Reste sous 40 minutes.`);
  }
  return e;
}
// La caméra d'un monde 3D : une télé où l'on ne voit aucun joueur, un téléphone qui ne montre pas le sien, une image à l'envers.
export function jugerCamera(regards, tele) {
  const r = (regards || []).filter((x) => x.persos); if ((regards || []).some((x) => x.envers)) return 'la caméra a la tête en bas. Garde le haut du monde vers le haut, avec s.suivre par exemple.';
  if (!r.length) return ''; if (tele) return r.every((x) => !x.vus) ? 'aucun personnage n’est visible : la caméra est dans un décor, derrière un mur ou regarde ailleurs. Déclare les murs et les ponts avec s.obstacle, et suis le groupe avec s.suivre.' : '';
  return r.every((x) => x.moi === false) ? 'le joueur ne voit pas son propre personnage : la caméra est dans un décor, derrière un mur ou regarde ailleurs. Déclare ce qui peut le cacher avec s.obstacle.' : '';
}
// Une table qui débute : la partie doit finir dans un temps raisonnable, et chacun doit pouvoir aller au bout.
export function jugerDebutants(duree, normale, bilans) {
  const e = [], l = bilans.flatMap((b) => b.lignes || []).filter((x) => x && typeof x.valeur === 'string'), rates = l.filter((x) => /pas (arriv|fini|termin)|hors temps|temps [ée]coul|abandon/i.test(x.valeur)).length;
  if (duree > 20 * 60000 && duree > normale * 1.8) e.push(`Entre joueurs maladroits, la partie dure ${Math.round(duree / 60000)} minutes au lieu de ${Math.round(normale / 60000)}. Borne chaque manche : une aide pour les derniers, ou une fin quand presque tous sont arrivés.`);
  if (l.length >= 6 && rates / l.length > 0.6) e.push(`Entre joueurs maladroits, ${Math.round(rates / l.length * 100)} % n’arrivent jamais au bout dans le temps donné. Allonge la limite, ou aide les derniers : une vraie table compte toujours des débutants.`);
  return e;
}
