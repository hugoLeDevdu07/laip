// Les familles de défis. Chaque famille déclare :
//  creer(s, actif)      -> { public, prive:{id:…}, secret }     (s = le salon)
//  lire(rep, d, id)     -> réponse nettoyée, ou null si invalide
//  bot(j, d)            -> réponse d'un joueur IA, selon son caractère
//  juger(s, d, reps)    -> { lignes:{id:{ok,gain,texte,bref}}, titre, revele } ; texte montre la performance qui classe, et « (objectif …) » à la fin ;
//                          bref en est la version courte, avec la valeur, pour aligner plusieurs manches ; rappel:{q,r} est la question ou la cible, et sa réponse
//  perf(rep, d, id)     -> note comparable entre joueurs (0 = raté). C'est elle qui fait le classement, donc les cases gagnées ;
//                          `ok` dit seulement si l'objectif personnel est battu. Elle doit suivre ce que le joueur voit à l'écran.
//  formats              -> façons de jouer possibles : tous, collectif, equipes, duel, solo. Absent : le défi a sa propre règle.
//  manches              -> vrai si le défi peut se rejouer en 2 ou 3 manches
//  geste(s, d, id, v)   -> action répétée pendant le défi (bombe, boss) ; etape2(s, d, reps) -> seconde partie (dessin, imposteur)
//  monte                -> ce qui se complique d'une manche à l'autre, annoncé avant la suivante (texte, ou fonction du palier). La famille lit palier(s) dans creer.
//                          Absent : toutes les manches se valent (force brute, hasard, sujets qui n'ont pas de version plus dure)
//  synchro              -> vrai si la vitesse compte : un 3, 2, 1 fait partir tous les téléphones ensemble
//  chrono               -> vrai si on joue jusqu'au bout de d.public.secondes : la barre de temps montre ce temps-là, et le PC attend un peu plus pour recevoir les réponses
//  partage, recoit      -> les gestes en direct vont aussi aux téléphones ; recoit(s, d, id, v) les lit d'abord sur le PC et rend ce qui part
//  calme                -> regroupe les envois après `geste`, en millisecondes
//  surTelephone         -> vrai si le mini-jeu se joue en entier sur le téléphone, même en mode social
//  arrive(rep)          -> pour un `chrono` qu'on peut finir en avance : le moment de l'arrivée d'un joueur IA, en ms, ou null
//  essai                -> 'micro', 'camera' ou 'mouvement' : l'écran des explications propose de l'autoriser et de l'essayer
//  mouvement            -> vrai si on ne peut jouer qu'en bougeant le téléphone : proposé seulement quand tous les humains présents ont activé leurs capteurs
//  direct               -> vrai si la question se comprend seule : pas d'écran d'annonce, on répond tout de suite
//  options : duree (s, ou fonction de d), min (joueurs), attend(d,id) (qui doit encore répondre), auto (coup de pouce si quelqu'un traîne)
import { partage } from './equilibre.js';
import '../public/intrus.js';
import { DESSINS, GAGES, JAMAIS, MOTS, PREFERES, VOTES } from './contenu.js';
import { niveauVise, piocher } from './questions.js';
import { dessiner, lireSujet, lireTraits, voter } from './gribouille.js';
import { epreuves, preparateur } from './epreuves.js';
import { epreuves2 } from './epreuves2.js';
import { epreuves3 } from './epreuves3.js';
import { cle, decider, deciderQui } from './paris.js';
import { apprendre, apprendreCategorie, cote, record, noterRecord, predire, noterChoix, chance } from './memoire.js';

const hasard = (t) => t[Math.floor(Math.random() * t.length)];
const melanger = (t) => { const r = [...t]; for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; };
const nombre = (x, a, b) => (typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, x)) : null);
const bruit = (e) => (Math.random() + Math.random() + Math.random() - 1.5) * e; // cloche approximative
const trait = (j, t) => j.profil.traits[t].v;
export const ATTENDS = Symbol('attends'); // rendu par bot() : ce joueur IA n'a pas fini de réfléchir, on lui redemande bientôt
const TOUS = ['tous', 'collectif', 'equipes', 'duel', 'solo'];
// Une phrase +18 lue à toute la table demande que chacun ait accepté ce niveau.
const permis = (s) => (s.options.ambiance === 2 && s.humains().some((j) => j.limite < 2) ? 1 : s.options.ambiance);
const rate = (texte = 'pas de réponse') => ({ ok: false, gain: 0, texte });

// Une épreuve se règle sur le niveau de la table, jamais sur celui de chacun : pour être classés ensemble, tous jouent la même. (Seul, on joue à son niveau.)
const niveau = (s, f) => s.joueurs.reduce((t, j) => t + f(j), 0) / s.joueurs.length;
// Lignes de résultat pour un défi « réussi ou raté », payé selon la cote de chacun.
function payer(s, fam, reps, evaluer) {
  const lignes = {};
  for (const j of s.joueurs) {
    const r = reps[j.id];
    if (r === undefined) { lignes[j.id] = rate(); continue; }
    const { ok, texte, bref, bonus = 0 } = evaluer(j, r);
    lignes[j.id] = { ok, texte, bref, gain: ok ? cote(j.profil, fam) + bonus : 0 };
  }
  return lignes;
}
// Trois crans du coffre entre −140° et 140°, à droite, à gauche, puis à droite, comme un vrai coffre. Le sens est annoncé, la distance se cherche à l'oreille.
export function combinaison() { const h = (a, b) => Math.round(a + Math.random() * (b - a)), un = h(45, 140), deux = h(-140, un - 90); return [un, deux, h(deux + 90, 140)]; }
// Le meilleur gagne une case de plus.
function sacrer(lignes, triees) { if (triees.length > 1 && lignes[triees[0]].ok) lignes[triees[0]].gain++; }

// La difficulté de la manche, de 0 (la première, ou la seule) à 2 (la dernière), la même pour toute la table. Deux manches : 0 et 2. Trois : 0, 1 et 2. Cinq : 0, 0,5, 1, 1,5 et 2.
export const palier = (s) => (s.defi && s.defi.total > 1 ? 2 * ((s.defi.manche || 1) - 1) / (s.defi.total - 1) : 0);
// Un record ne se note qu'à la première manche : sinon une manche plus dure ferait croire que l'on a baissé.
const noterPropre = (d, ...x) => { if (!d.public.palier) noterRecord(...x); };
const secondes = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s', centiemes = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';
// Les épreuves où l'on fait le maximum : le nombre vu à l'écran fait le classement, sa propre moyenne sert d'objectif.
// En mode social, on regarde la télé et on appuie sans voir ses doigts : ce n'est pas la même épreuve, donc pas les mêmes records.
const cleDe = (d, cle) => (d.social ? cle + 'Tele' : cle), enSocial = (s) => !!(s.defi && s.defi.social);
function compteur(s, d, reps, cle, valeur, dire, titre, vide, note = valeur, bref = (r) => String(valeur(r))) {
  const ordre = s.joueurs.filter((j) => reps[j.id] && valeur(reps[j.id]) > 0).sort((a, b) => note(reps[b.id]) - note(reps[a.id])).map((j) => j.id);
  const lignes = payer(s, cle, reps, (j, r) => {
    const v = valeur(r), cible = d.prive[j.id].cible, ok = v >= cible;
    noterPropre(d, j.profil, cleDe(d, cle), v, cible); apprendre(j.profil, 'adresse', ok ? 0.7 : 0.35);
    return { ok, texte: `${dire(v, r)} (${d.public.palier ? 'objectif' : 'moyenne'} ${cible})`, bref: bref(r) };
  });
  sacrer(lignes, ordre);
  return { lignes, titre: ordre.length ? titre(s.nom(ordre[0]), valeur(reps[ordre[0]])) : vide };
}
// Atteindre un nombre sans le dépasser. Il demande environ 60 % de ce que la table sait faire en 8 secondes : de quoi foncer, puis finir avec soin.
// Classement : dans la marge, le plus près puis le plus rapide ; en dessous, celui qui en a fait le plus ; au-delà, rien.
function objectif({ nom, icone, consigne, mouvement, cle, defaut, mot, marge }) {
  const dedans = (r, { cible, marge: m }) => r.n >= cible - m && r.n <= cible + m;
  const D = {
    nom, icone, consigne, duree: 10, manches: 2, formats: TOUS, synchro: true, chrono: true, mouvement, essai: mouvement ? 'mouvement' : undefined, arrive: (r) => (r.ms < 8000 ? r.ms + 700 : null),
    perf(r, d, id) { const p = d.prive[id], e = Math.abs(r.n - p.cible); return r.n > p.cible + p.marge ? 0 : dedans(r, p) ? 2 + (p.marge - e + 0.95 / (1 + r.ms / 4000)) / (p.marge + 1) : r.n / p.cible; },
    creer(s) {
      const cible = Math.max(8, Math.round(niveau(s, (j) => record(j.profil, cle, defaut)) * (0.5 + Math.random() * 0.2))), prive = {};
      for (const j of s.joueurs) prive[j.id] = { cible, marge: marge(cible) };
      return { public: { secondes: 8 }, prive };
    },
    lire(r) { const n = nombre(r.n, 0, 240), ms = nombre(r.ms, 0, 8000); return n === null || ms === null ? null : { n: Math.round(n), ms: Math.round(ms) }; }, // ms : l'instant du dernier geste
    bot(j, d) {
      const { cible, marge: m } = d.prive[j.id], a = trait(j, 'adresse'), x = Math.random(), ms = Math.min(7800, 6300 - a * 1900 + bruit(1500));
      return x < 0.5 + a * 0.35 ? { n: cible + Math.round(bruit(m * 1.3)), ms } : x < 0.8 + a * 0.1 ? { n: cible + m + 1 + Math.floor(Math.random() * 3), ms } : { n: Math.max(1, cible - m - 1 - Math.floor(Math.random() * 6)), ms: 8000 };
    },
    juger(s, d, reps) {
      const note = (j) => D.perf(reps[j.id], d, j.id), ordre = s.joueurs.filter((j) => reps[j.id] && note(j) > 0).sort((a, b) => note(b) - note(a)).map((j) => j.id), but = Object.values(d.prive)[0];
      const lignes = payer(s, mouvement ? 'secoue' : 'martele', reps, (j, r) => {
        const p = d.prive[j.id], ok = dedans(r, p), trop = r.n > p.cible + p.marge; apprendre(j.profil, 'adresse', ok ? 0.7 : 0.35);
        return { ok, texte: `${pluriel(r.n, mot)} pour ${p.cible}` + (trop ? ', dépassé' : ok ? `, en ${secondes(r.ms)}` : ', trop peu'), bref: trop ? `${r.n}, dépassé` : ok ? `${r.n} en ${secondes(r.ms)}` : `${r.n} sur ${p.cible}` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length && lignes[ordre[0]].ok ? `${s.nom(ordre[0])} s’arrête pile au bon moment` : 'Personne ne s’est arrêté à temps', rappel: { q: 'S’arrêter à', r: pluriel(but.cible, mot) + (but.marge ? `, à ${but.marge} près` : '') } };
    },
  };
  return D;
}
// Les mini-jeux d'attention : une graine pour tous, et les points comptés ici, d'après ce que le téléphone a vu.
const graine = () => 1 + Math.floor(Math.random() * 1e9);
// `tele` : la moyenne de départ en mode social.
// Le dernier réglage, sur téléphone puis en mode social : la part des points qu'une main moyenne perd à chaque palier (outils/attention-mesures.js) ; l'objectif baisse d'autant.
function attention(s, secondes, cle, defaut, tele, [ici, laTele]) { const prive = {}, social = enSocial(s), p = palier(s); for (const j of s.joueurs) prive[j.id] = { cible: Math.round(record(j.profil, social ? cle + 'Tele' : cle, social ? tele : defaut) * (1 - (social ? laTele : ici) * p)) }; return { public: { secondes, graine: graine(), palier: p }, prive }; }
const duCible = (r) => Math.max(0, 5 * r.n - 10 * r.f), desOrdres = (r) => Math.max(0, 10 * (r.n - r.f)), virgule = (x) => String(x).replace('.', ','), pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Mourir coûte toujours au moins la moitié de ce qu'on aurait eu, même à la dernière seconde.
const desYeux = (r) => Math.floor(Math.max(0, 5 * r.n - 10 * r.c) / (r.mort ? 2 : 1));
// ms : temps moyen entre l'ouverture d'un œil et la touche.
function regard(r) { const n = nombre(r.n, 0, 40), c = nombre(r.c, 0, 20); return n === null || c === null ? null : { n: Math.round(n), c: Math.round(c), mort: r.mort === true, ms: Math.round(nombre(r.ms, 0, 2000) ?? 2000) }; }
// Combien de couleurs justes avant la première erreur.
function justes(dit, suite) { let k = 0; while (k < suite.length && dit[k] === suite[k]) k++; return k; }

export const DEFIS = {
  reflexe: {
    nom: 'Réflexe', icone: '⚡', duree: 14, consigne: 'Touche l’écran dès qu’il devient vert. Méfie-toi des fausses couleurs.',
    consigneTele: 'Touche ton téléphone dès que la télé passe au vert. Méfie-toi des fausses couleurs.',
    manches: 3, formats: TOUS, synchro: true, monte: (p) => (p >= 1.5 ? 'Encore plus de fausses couleurs, et le vert peut surgir juste derrière.' : 'Plus de fausses couleurs.'), perf: (r) => (r.faux ? 0 : 1000 / (r.ms + 100)),
    creer(s) {
      // Plus la table est rapide, plus la Bête envoie de feintes. Le même nombre pour tous, mais pas au même moment : regarder le voisin n'aide pas.
      // En mode social, un seul feu, sur la télé, pour tout le monde : son léger retard est alors le même pour tous.
      const p = palier(s), prive = {}, n = Math.min(5, Math.min(4, Math.floor(niveau(s, (j) => trait(j, 'vitesse')) * 3.4 + Math.random() * 1.2)) + Math.round(p)), social = enSocial(s); let commun = null;
      for (const j of s.joueurs) {
        const feintes = Array.from({ length: n }, (_, i) => 900 + i * 1100 + Math.random() * 500);
        prive[j.id] = (social && commun) || (commun = { feintes, vert: p >= 1.5 && Math.random() < 0.5 ? feintes[n - 1] + 550 + Math.random() * 500 : 1800 + n * 1000 + Math.random() * 2500 });
      }
      return { public: { ...(social ? { feu: commun } : {}), palier: p }, prive };
    },
    lire(r) { if (r.faux) return { faux: true }; const ms = nombre(r.ms, 0, 9000); return ms === null ? null : ms < 90 ? { faux: true } : { ms }; },
    bot: (j, d) => (Math.random() < 0.1 ? { faux: true } : { ms: (d && d.social ? 150 : 0) + Math.max(170, 620 - trait(j, 'vitesse') * 370 + bruit(140)) }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id] && reps[j.id].ms).sort((a, b) => reps[a.id].ms - reps[b.id].ms).map((j) => j.id);
      const lignes = payer(s, 'reflexe', reps, (j, r) => {
        if (!d.social) apprendre(j.profil, 'vitesse', r.faux ? 0.4 : (650 - r.ms) / 450); // le retard de la télé fausserait la mesure
        if (r.faux) return { ok: false, texte: 'trop tôt !', bref: 'trop tôt' };
        const cible = Math.round(record(j.profil, cleDe(d, 'reflexe'), d.social ? 580 : 430) * 1.06); noterPropre(d, j.profil, cleDe(d, 'reflexe'), Math.min(900, r.ms), d.social ? 580 : 430);
        return { ok: r.ms <= cible, texte: `${Math.round(r.ms)} ms (objectif ${cible})`, bref: `${Math.round(r.ms)} ms` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} dégaine en premier` : 'Tout le monde s’est fait avoir' };
    },
  },

  culture: {
    nom: 'Culture', icone: '🧠', duree: 20, consigne: 'Une question, quatre réponses. La difficulté suit le niveau de la table.',
    monte: 'Les questions deviennent plus dures.', manches: 3, formats: TOUS, perf: (r, d) => (r.c === d.secret.bonne ? 1 + 1 / (1 + r.t / 5000) : 0),
    creer(s) {
      const vise = niveauVise(s) + (s.defi && s.defi.total > 1 ? palier(s) - 1 : 0); // une facile, une au niveau de la table, une dure : la moyenne ne bouge pas
      const q = piocher(s, 'culture', Math.min(3, Math.max(1, Math.round(vise)))), choix = melanger([q.bonne, ...q.faux]);
      return { public: { question: q.texte, categorie: q.cat, choix, diff: q.diff, ia: !!q.ia, palier: palier(s) }, prive: {}, secret: { bonne: choix.indexOf(q.bonne) } };
    },
    lire: (r) => ([0, 1, 2, 3].includes(r.c) ? { c: r.c } : null),
    bot: (j, d) => ({ c: Math.random() < 0.25 + trait(j, 'culture') * 0.65 - (d.public.diff - 2) * 0.12 ? d.secret.bonne : Math.floor(Math.random() * 4) }),
    juger(s, d, reps) {
      const bons = s.joueurs.filter((j) => reps[j.id] && reps[j.id].c === d.secret.bonne).sort((a, b) => reps[a.id].t - reps[b.id].t).map((j) => j.id);
      const lignes = payer(s, 'culture', reps, (j, r) => {
        const ok = r.c === d.secret.bonne;
        apprendre(j.profil, 'culture', ok ? 0.6 + d.public.diff * 0.13 : 0.4 - (3 - d.public.diff) * 0.12);
        apprendreCategorie(j.profil, d.public.categorie, ok);
        return { ok, texte: d.public.choix[r.c] + (ok ? `, en ${secondes(r.t)}` : ''), bref: ok ? `✓ ${secondes(r.t)}` : `✗ ${d.public.choix[r.c]}` };
      });
      sacrer(lignes, bons);
      return { lignes, titre: 'Réponse : ' + d.public.choix[d.secret.bonne], revele: { bonne: d.secret.bonne }, rappel: { q: d.public.question, r: d.public.choix[d.secret.bonne] } };
    },
  },

  estimation: {
    nom: 'Au pif', icone: '🎯', duree: 25, consigne: 'Personne ne sait vraiment. Le plus proche l’emporte.',
    manches: 2, formats: ['tous', 'equipes', 'duel'], perf: (r, d) => 1 / (1 + (Math.abs(r.v - d.secret.valeur) / (d.public.max - d.public.min)) * 8),
    creer(s) {
      const e = piocher(s, 'estimation');
      return { public: { question: e.texte, unite: e.unite, min: e.min, max: e.max, ia: !!e.ia }, prive: {}, secret: { valeur: e.valeur } };
    },
    lire(r, d) { const v = nombre(r.v, d.public.min, d.public.max); return v === null ? null : { v: Math.round(v) }; },
    bot(j, d) { const { min, max } = d.public; return { v: Math.round(Math.min(max, Math.max(min, d.secret.valeur + bruit((max - min) * (1.1 - trait(j, 'culture')) * 0.6)))) }; },
    juger(s, d, reps) {
      const ecart = (id) => Math.abs(reps[id].v - d.secret.valeur);
      const ordre = s.joueurs.filter((j) => reps[j.id]).map((j) => j.id).sort((a, b) => ecart(a) - ecart(b));
      const limite = ordre.length ? ecart(ordre[Math.ceil(ordre.length / 2) - 1]) : 0;
      const lignes = payer(s, 'estimation', reps, (j, r) => ({ ok: ecart(j.id) <= limite, texte: `${r.v} ${d.public.unite}`.trim() + (ecart(j.id) ? `, à ${ecart(j.id)} près` : ', pile !'), bref: ecart(j.id) ? `${r.v} (écart ${ecart(j.id)})` : `${r.v}, pile`, bonus: ecart(j.id) === 0 ? 1 : 0 }));
      sacrer(lignes, ordre);
      return { lignes, titre: `Réponse : ${d.secret.valeur} ${d.public.unite}`.trim(), rappel: { q: d.public.question, r: `${d.secret.valeur} ${d.public.unite}`.trim() } };
    },
  },

  lecture: {
    nom: 'La Bête te lit', icone: '👁️', duree: 15, direct: true, consigne: 'Choisis un symbole. La Bête a déjà parié sur ton choix : surprends-la et avance de 3 cases.',
    creer(s) {
      const paris = {};
      for (const j of s.joueurs) paris[j.id] = predire(j.profil);
      return { public: { symboles: ['🌙', '🔥', '🌿'] }, prive: {}, secret: { paris } };
    },
    lire: (r) => ([0, 1, 2].includes(r.c) ? { c: r.c } : null),
    bot: (j) => ({ c: Math.random() < trait(j, 'mystere') ? Math.floor(Math.random() * 3) : predire(j.profil).choix }),
    juger(s, d, reps) {
      const lignes = {}; let lus = 0;
      for (const j of s.joueurs) {
        const r = reps[j.id], pari = d.secret.paris[j.id], sym = d.public.symboles;
        if (!r) { lignes[j.id] = rate(); continue; }
        const lu = r.c === pari.choix;
        if (lu) { lus++; j.stats.lus++; }
        decider(s, j, 'symbole', [0, 1, 2], r.c, {}, pari.choix); noterChoix(j.profil, r.c);
        apprendre(j.profil, 'mystere', lu ? 0.1 : 0.85);
        lignes[j.id] = { ok: !lu, gain: lu ? 0 : 3, evt: lu ? 'lu' : null, texte: `${sym[r.c]}, pari de la Bête ${sym[pari.choix]} (${pari.confiance} %)` };
      }
      return { lignes, titre: lus ? `La Bête a lu ${lus} joueur${lus > 1 ? 's' : ''}` : 'Personne ne s’est fait lire' };
    },
  },

  dilemme: {
    nom: 'Dilemme', icone: '🤝', duree: 20, consigne: 'Tous partagent : 3 cases chacun. Quelqu’un trahit : il en prend 4, les autres 1. Mais si plus d’un tiers de la table trahit, les traîtres reculent d’une case.',
    creer: () => ({ public: {}, prive: {} }),
    lire: (r) => (['partage', 'trahit'].includes(r.t) ? { acte: r.t } : null), // pas « t » : le salon y range l'heure de la réponse
    bot: (j) => ({ t: Math.random() < 0.6 + trait(j, 'loyaute') * 0.35 ? 'partage' : 'trahit' }),
    juger(s, d, reps) {
      const vus = s.joueurs.filter((j) => reps[j.id]), tr = vus.filter((j) => reps[j.id].acte === 'trahit').length;
      const trop = tr > Math.max(1, Math.floor(vus.length / 3)), lignes = {}; // partager et trahir se valent quand un joueur sur huit trahit : 2,3 cases en moyenne
      for (const j of s.joueurs) {
        const r = reps[j.id];
        if (!r) { lignes[j.id] = rate(); continue; }
        const traitre = r.acte === 'trahit';
        if (traitre) j.stats.trahisons++;
        decider(s, j, 'dilemme', ['partage', 'trahit'], r.acte); apprendre(j.profil, 'loyaute', traitre ? 0 : 1);
        lignes[j.id] = { ok: traitre ? !trop : !tr, gain: traitre ? (trop ? -1 : 4) : tr ? 1 : 3, evt: traitre ? 'trahit' : null, texte: traitre ? 'a trahi' : 'a partagé' };
      }
      return { lignes, titre: !tr ? 'Union sacrée' : trop ? 'Trop de traîtres' : `${tr} trahison${tr > 1 ? 's' : ''} payante${tr > 1 ? 's' : ''}` };
    },
  },

  vote: {
    nom: 'Verdict', icone: '🗳️', duree: 25, min: 3, direct: true, consigne: 'Vote pour quelqu’un d’autre. Si tu votes comme la majorité, tu avances de 3 cases. L’élu prend une pénalité.',
    creer(s) {
      let v = s.reserve('votes');
      if (!v) { const [, texte] = s.inedit(VOTES.filter((x) => x[0] <= s.options.ambiance), (x) => 1 + x[0], (x) => x[1]); v = { texte }; }
      return { public: { question: v.texte, ia: !!v.ia }, prive: {} };
    },
    lire: (r, d, id, s) => (r.v !== id && s.joueurs.some((j) => j.id === r.v) ? { v: r.v } : null),
    bot(j, d, s) { const p = {}; const autres = s.joueurs.filter((x) => x !== j); for (const a of autres) p[a.id] = 0.2 + trait(a, 'popularite'); let x = Math.random() * Object.values(p).reduce((a, b) => a + b, 0); for (const a of autres) if ((x -= p[a.id]) <= 0) return { v: a.id }; return { v: autres[0].id }; },
    juger(s, d, reps) {
      const voix = {}; for (const j of s.joueurs) voix[j.id] = 0;
      for (const id in reps) voix[reps[id].v]++;
      const max = Math.max(...Object.values(voix)), elus = s.joueurs.filter((j) => max > 0 && voix[j.id] === max).map((j) => j.id), lignes = {};
      for (const j of s.joueurs) {
        const r = reps[j.id];
        apprendre(j.profil, 'popularite', (voix[j.id] / s.joueurs.length) * 1.6);
        const ok = !!r && elus.includes(r.v); if (r) deciderQui(s, j, 'vote', s.joueurs.filter((x) => x !== j), s.joueur(r.v));
        lignes[j.id] = r ? { ok, gain: ok ? 3 : 0, texte: 'a voté ' + s.nom(r.v) } : rate('n’a pas voté');
        if (elus.includes(j.id)) Object.assign(lignes[j.id], { penalite: 1, motif: 'élu par la table' });
      }
      return { lignes, titre: elus.length ? 'Verdict : ' + elus.map((i) => s.nom(i)).join(' et ') : 'Aucun vote', rappel: { q: d.public.question, r: elus.length ? elus.map((i) => `${s.nom(i)}, ${voix[i]} voix`).join(' ; ') : 'personne' }, revele: { voix } };
    },
  },

  bluff: {
    nom: 'Menteur', icone: '🎭', duree: 40, min: 3, consigne: 'Un joueur voit une carte de 1 à 10. De 1 à 5 elle est basse, de 6 à 10 elle est haute. Il annonce l’un ou l’autre, vrai ou faux. Qui voit juste avance de 4 cases. Le menteur avance d’autant plus qu’il trompe de monde, 4 cases au plus.',
    creer(s, actif) {
      const carte = 1 + Math.floor(Math.random() * 10);
      return { public: { menteur: actif.id, annonce: null }, prive: { [actif.id]: { carte } }, secret: { carte } };
    },
    // Le jeu n'annonce jamais à la place du joueur : s'il se tait, la carte est retournée et il ne gagne rien.
    auto: { apres: 25, agir(s, d) { if (!d.public.annonce) { d.public.muet = true; s.minuter(0.5, s.juger); s.change(); } } },
    attend: (d, id) => !d.public.muet && (id === d.public.menteur ? !d.public.annonce : !!d.public.annonce),
    lire(r, d, id) {
      if (id === d.public.menteur) return !d.public.annonce && !d.public.muet && ['haute', 'basse'].includes(r.annonce) ? { annonce: r.annonce } : null;
      return d.public.annonce && typeof r.cru === 'boolean' ? { cru: r.cru } : null;
    },
    recu(s, d, id, rep) { if (rep.annonce) d.public.annonce = rep.annonce; },
    bot(j, d) {
      if (j.id !== d.public.menteur) return { cru: Math.random() < 0.55 };
      const vraie = d.secret.carte > 5 ? 'haute' : 'basse';
      return { annonce: Math.random() < 0.25 + trait(j, 'sincerite') * 0.5 ? vraie : vraie === 'haute' ? 'basse' : 'haute' };
    },
    juger(s, d, reps) {
      const m = s.joueur(d.public.menteur), dit = d.public.annonce, sorte = d.secret.carte > 5 ? 'haute' : 'basse', vrai = sorte === dit, lignes = {}, revele = { carte: d.secret.carte, sorte };
      if (!dit) { for (const j of s.joueurs) lignes[j.id] = { neutre: true, ok: j !== m, gain: j === m ? 0 : 2, texte: j === m ? 'n’a rien annoncé' : 'a attendu pour rien' }; return { lignes, titre: `La carte était ${d.secret.carte}, ${sorte} : ${m ? m.nom : 'personne'} n’a rien annoncé`, revele }; }
      let dupes = 0;
      for (const j of s.joueurs) {
        if (j === m) continue;
        const r = reps[j.id];
        if (!r) { lignes[j.id] = rate(); continue; }
        decider(s, j, 'croire', ['croit', 'doute'], r.cru ? 'croit' : 'doute', { menteur: cle(m), dit });
        const ok = r.cru === vrai; if (!ok) dupes++;
        lignes[j.id] = { ok, gain: ok ? 4 : 0, texte: r.cru ? 'y a cru' : 'a crié au mensonge' };
      }
      decider(s, m, 'bluff', ['vrai', 'mensonge'], vrai ? 'vrai' : 'mensonge', { carte: sorte }); apprendre(m.profil, 'sincerite', vrai ? 0.85 : 0.1);
      lignes[m.id] = { ok: dupes > 0, gain: Math.round(4 * dupes / Math.max(1, s.joueurs.length - 1)), texte: `${vrai ? 'disait vrai' : 'mentait'}, ${dupes} dupé${dupes > 1 ? 's' : ''}` };
      return { lignes, titre: `La carte était ${d.secret.carte}, donc ${sorte} : ${m.nom} avait dit ${dit}, ${vrai ? 'c’était vrai' : 'c’était un mensonge'}`, revele };
    },
  },

  // Séisme et clic, avec un objectif : atteindre le nombre sans le dépasser. Le même nombre pour tous, taillé sur les habitudes de la table.
  // Les deux séismes se jouent en secouant, jamais au doigt (le clic est là pour ça) : `mouvement` les réserve aux tables dont tous les téléphones ont activé leurs capteurs.
  secoue: objectif({
    nom: 'Séisme : l’objectif', icone: '📳', mouvement: true, cle: 'secousses', defaut: 34, mot: 'secousse', marge: (c) => Math.max(1, Math.round(c * 0.08)),
    consigne: 'Secoue ton téléphone jusqu’au nombre demandé, puis arrête-toi net. Une petite marge est permise. Si tu la dépasses, c’est perdu. Le plus près gagne, et à égalité le plus rapide. Tiens-le bien !',
  }),
  // Séisme, sans objectif : tout donner. Le nombre affiché est celui qui classe.
  seisme: {
    nom: 'Séisme : le maximum', icone: '🌋', duree: 10, consigne: 'Secoue ton téléphone le plus de fois possible en 8 secondes. Le plus grand nombre de secousses l’emporte. Tiens-le bien !',
    manches: 1, formats: TOUS, synchro: true, essai: 'mouvement', chrono: true, mouvement: true, perf: (r) => r.n,
    creer(s) { const prive = {}; for (const j of s.joueurs) prive[j.id] = { cible: Math.round(record(j.profil, 'secousses', 34)) }; return { public: { secondes: 8 }, prive }; },
    lire(r) { const n = nombre(r.n, 0, 100); return n === null ? null : { n: Math.round(n) }; }, // le téléphone compte douze secousses par seconde au plus
    bot: (j, d) => ({ n: Math.max(1, Math.round(d.prive[j.id].cible * (0.75 + trait(j, 'adresse') * 0.5) + bruit(12))) }),
    juger: (s, d, reps) => compteur(s, d, reps, 'secousses', (r) => r.n, (v) => pluriel(v, 'secousse'), (n, v) => `${n} fait trembler la pièce : ${v} secousses`, 'Calme plat', undefined, (r) => pluriel(r.n, 'secousse')),
  },
  martele: objectif({
    nom: 'Clic : l’objectif', icone: '✋', cle: 'clic', defaut: 55, mot: 'clic', marge: () => 0,
    consigne: 'Touche le bouton exactement le nombre de fois demandé, puis arrête-toi net. Un clic de trop et c’est perdu. À égalité, le plus rapide gagne.',
  }),
  clic: {
    nom: 'Clic : le maximum', icone: '👆', duree: 10, consigne: 'Touche le bouton le plus de fois possible en 8 secondes. Tous les doigts sont permis. Le plus grand nombre l’emporte.',
    manches: 1, formats: TOUS, synchro: true, chrono: true, perf: (r) => r.n,
    creer(s) { const prive = {}; for (const j of s.joueurs) prive[j.id] = { cible: Math.round(record(j.profil, 'clic', 55)) }; return { public: { secondes: 8 }, prive }; },
    lire(r) { const n = nombre(r.n, 0, 240); return n === null ? null : { n: Math.round(n) }; }, // trente par seconde : au-delà, ce n'est plus une main
    bot: (j, d) => ({ n: Math.max(1, Math.round(d.prive[j.id].cible * (0.75 + trait(j, 'adresse') * 0.5) + bruit(16))) }),
    juger: (s, d, reps) => compteur(s, d, reps, 'clic', (r) => r.n, (v) => pluriel(v, 'clic'), (n, v) => `${n} mitraille : ${v} clics`, 'Personne n’a cliqué', undefined, (r) => pluriel(r.n, 'clic')),
  },

  equilibre: {
    nom: 'Funambule', icone: '⚖️', duree: 18, consigne: 'Garde la bille dans le cercle pendant 10 secondes, en inclinant ton téléphone ou avec le doigt.',
    manches: 1, formats: TOUS, synchro: true, essai: 'mouvement', chrono: true, monte: 'Le vent souffle plus fort.', perf: (r) => r.p / 100,
    creer(s) {
      const p = palier(s), prive = {}, force = (0.6 + niveau(s, (j) => trait(j, 'adresse')) * 0.9) * (1 + 0.2 * p); // le même vent pour tous
      for (const j of s.joueurs) prive[j.id] = { cible: Math.round(Math.min(92, record(j.profil, 'equilibre', 50) * (1 - 0.12 * p))), force };
      return { public: { secondes: 10, palier: p }, prive };
    },
    lire(r) { const p = nombre(r.p, 0, 100); return p === null ? null : { p: Math.round(p) }; },
    bot: (j, d) => ({ p: Math.round(Math.min(100, Math.max(0, d.prive[j.id].cible * (0.75 + trait(j, 'adresse') * 0.5) + bruit(25)))) }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => reps[b.id].p - reps[a.id].p).map((j) => j.id);
      const lignes = payer(s, 'equilibre', reps, (j, r) => {
        const cible = d.prive[j.id].cible, ok = r.p >= cible;
        noterPropre(d, j.profil, 'equilibre', r.p, cible);
        apprendre(j.profil, 'adresse', r.p / 100);
        return { ok, texte: `${r.p} % du temps (objectif ${cible} %)`, bref: `${r.p} %` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} marche sur un fil` : 'Tout le monde est tombé' };
    },
  },

  chrono: {
    nom: 'Horloge interne', icone: '⏱️', duree: 28, consigne: 'Compte dans ta tête et arrête le chrono pile au bon moment. L’affichage disparaît vite.',
    monte: 'L’affichage disparaît presque tout de suite, et l’attente est plus longue.', manches: 2, formats: TOUS, perf: (r, d) => 1 / (1 + Math.abs(r.ms - d.public.cible * 1000) / 500),
    creer(s) {
      const p = palier(s), cible = 5 + Math.floor(Math.random() * 6) + Math.round(1.5 * p), prive = {};
      for (const j of s.joueurs) prive[j.id] = { tolerance: Math.round(Math.min(1800, Math.max(150, record(j.profil, 'chrono', 700) * (1 + 0.2 * p)))) };
      return { public: { cible, visible: 1.8 - 0.65 * p, palier: p }, prive };
    },
    lire(r) { const ms = nombre(r.ms, 0, 30000); return ms === null ? null : { ms: Math.round(ms) }; },
    bot: (j, d) => ({ ms: Math.round(d.public.cible * 1000 + bruit(1900)) }),
    juger(s, d, reps) {
      const ecart = (id) => Math.abs(reps[id].ms - d.public.cible * 1000);
      const ordre = s.joueurs.filter((j) => reps[j.id]).map((j) => j.id).sort((a, b) => ecart(a) - ecart(b));
      const lignes = payer(s, 'chrono', reps, (j, r) => {
        const e = ecart(j.id), tol = d.prive[j.id].tolerance;
        noterPropre(d, j.profil, 'chrono', Math.min(2500, e), tol);
        return { ok: e <= tol, texte: `${centiemes(r.ms)}, à ${centiemes(e)} près (objectif ${centiemes(tol)})`, bref: `${centiemes(r.ms)} (écart ${centiemes(e)})` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} est réglé comme une horloge` : 'Le temps s’est arrêté', rappel: { q: 'Arrêter le chrono à', r: `${d.public.cible} s` } };
    },
  },

  memoire: {
    nom: 'Écho', icone: '🎹', duree: 32, consigne: 'Retiens la suite de couleurs, puis refais-la. Plus tu réussis, plus elle s’allonge. Le plus de couleurs justes l’emporte, et le plus rapide à égalité.',
    consigneTele: 'Retiens la suite de couleurs sur la télé, puis refais-la sur ton téléphone, aux mêmes places. Le plus de couleurs justes l’emporte, et le plus rapide à égalité.',
    monte: 'La suite s’allonge.', manches: 2, formats: TOUS, synchro: true, perf: (r, d, id) => { const k = justes(r.suite, d.prive[id].suite); return k && k + 0.9 / (1 + r.t / 8000); },
    creer(s) {
      // La même suite pour tous : avec une suite plus courte, on ne pouvait pas dépasser quelqu'un qui en avait une longue.
      const p = palier(s), prive = {}, suite = Array.from({ length: Math.round(Math.min(10, Math.max(3, niveau(s, (j) => record(j.profil, 'memoire', 5)))) + p) }, () => Math.floor(Math.random() * 4));
      for (const j of s.joueurs) prive[j.id] = { suite };
      return { public: { ...(enSocial(s) ? { suite } : {}), palier: p }, prive };
    },
    lire: (r) => (Array.isArray(r.suite) && r.suite.length <= 12 && r.suite.every((x) => [0, 1, 2, 3].includes(x)) ? { suite: r.suite } : null),
    bot: (j, d) => ({ suite: Math.random() < 0.3 + trait(j, 'memoire') * 0.5 ? d.prive[j.id].suite : d.prive[j.id].suite.map((c, i, t) => (i === t.length >> 1 ? (c + 1) % 4 : c)) }),
    juger(s, d, reps) {
      const lignes = payer(s, 'memoire', reps, (j, r) => {
        const su = d.prive[j.id].suite, ok = r.suite.join() === su.join(), k = justes(r.suite, su), r0 = record(j.profil, 'memoire', 5);
        j.profil.records.memoire = { v: Math.min(10, Math.max(3, r0 + (ok ? (su.length >= r0 - 0.5 ? 1 : 0) : k < r0 && !d.public.palier ? -0.7 : 0))), n: 1 };
        apprendre(j.profil, 'memoire', ok ? 0.5 + su.length * 0.06 : 0.25);
        return { ok, texte: `${k} couleur${k > 1 ? 's' : ''} sur ${su.length}, en ${secondes(r.t)}`, bref: `${k} sur ${su.length} en ${secondes(r.t)}` };
      });
      const ok = s.joueurs.filter((j) => lignes[j.id].ok).length;
      return { lignes, titre: ok ? `${ok} joueur${ok > 1 ? 's ont' : ' a'} retenu la suite entière` : 'Personne n’a tenu jusqu’au bout' };
    },
  },

  jamais: {
    nom: 'Je n’ai jamais', icone: '🙊', duree: 22, direct: true,
    consigne: (o) => (o.alcool ? 'Réponds franchement. Ceux qui l’ont déjà fait avancent de 3 cases et prennent une gorgée. Les autres avancent de 1.' : 'Réponds franchement : tout le monde avance de 2 cases, personne n’a intérêt à mentir. Ceux qui l’ont déjà fait racontent, s’ils l’osent.'),
    creer(s) { const [, texte] = s.inedit(JAMAIS.filter((x) => x[0] <= permis(s)), (x) => 1 + x[0], (x) => x[1]); return { public: { question: texte }, prive: {} }; },
    lire: (r) => (typeof r.fait === 'boolean' ? { fait: r.fait } : null),
    bot: (j) => ({ fait: Math.random() < 0.25 + trait(j, 'audace') * 0.5 }),
    juger(s, d, reps) {
      const lignes = {}, n = s.joueurs.filter((j) => reps[j.id] && reps[j.id].fait).length;
      for (const j of s.joueurs) {
        const r = reps[j.id];
        lignes[j.id] = !r ? { neutre: true, ...rate() } : r.fait ? { neutre: true, ok: true, gain: s.options.alcool ? 3 : 2, penalite: s.options.alcool ? 1 : 0, motif: 'tu l’as déjà fait', texte: 'l’a déjà fait' } : { neutre: true, ok: false, gain: s.options.alcool ? 1 : 2, texte: 'jamais de la vie' };
      }
      return { lignes, titre: !n ? 'Que des anges autour de cette table' : n === 1 ? `${s.nom(s.joueurs.find((j) => reps[j.id] && reps[j.id].fait).id)} est démasqué` : `${n} coupables sur ${s.joueurs.length}`, rappel: { q: d.public.question, r: `${n} sur ${s.joueurs.length}` } };
    },
  },

  prefere: {
    nom: 'Tu préfères ?', icone: '⚔️', duree: 22, min: 3, direct: true, consigne: 'Choisis comme la majorité pour avancer de 3 cases. La minorité prend une pénalité. À égalité, tout le monde avance de 2.',
    creer(s) { const [, a, b] = s.inedit(PREFERES.filter((x) => x[0] <= permis(s)), (x) => 1 + x[0], (x) => x[1]); return { public: { a, b }, prive: {} }; },
    lire: (r) => ([0, 1].includes(r.c) ? { c: r.c } : null),
    bot: () => ({ c: Math.random() < 0.5 ? 0 : 1 }),
    juger(s, d, reps) {
      const lignes = {}, n = [0, 1].map((k) => s.joueurs.filter((j) => reps[j.id] && reps[j.id].c === k).length), egal = n[0] === n[1];
      for (const j of s.joueurs) {
        const r = reps[j.id]; if (!r) { lignes[j.id] = { neutre: true, ...rate() }; continue; }
        const seul = !egal && n[r.c] < n[1 - r.c];
        lignes[j.id] = { neutre: true, ok: !egal && !seul, gain: egal ? 2 : seul ? 0 : 3, penalite: seul ? 1 : 0, motif: 'en minorité', texte: r.c ? d.public.b : d.public.a };
      }
      return { lignes, titre: egal ? 'Table coupée en deux, égalité' : !Math.min(...n) ? 'Unanimité, c’est suspect' : `${Math.max(...n)} contre ${Math.min(...n)}` };
    },
  },

  gage: {
    nom: 'Gage', icone: '🎤', duree: 75, consigne: 'Un joueur accepte ou refuse son gage. S’il l’accepte, le groupe juge : 4 cases si c’est réussi, 1 sinon. S’il refuse, il recule d’une case et prend une pénalité.',
    creer(s, actif) {
      const humains = s.joueurs.filter((j) => !j.bot && j.connecte);
      const v = actif.bot || !actif.connecte ? hasard(humains.length ? humains : s.joueurs) : actif;
      const max = Math.min(s.options.ambiance, v.limite);
      let g = s.reserve('gages', (x) => x.niveau <= max);
      if (!g) { const [niveau, texte] = s.inedit(GAGES.filter((x) => x[0] <= max), (x) => 1 + x[0], (x) => x[1]); g = { niveau, texte }; }
      return { public: { victime: v.id, gage: g.texte, accepte: null, ia: !!g.ia }, prive: {} };
    },
    auto: { apres: 25, agir(s, d) { if (d.public.accepte === null) d.absent = true, s.repondre(d.public.victime, { accepte: false }); } },
    attend: (d, id) => (id === d.public.victime ? d.public.accepte === null : d.public.accepte === true),
    lire(r, d, id) {
      if (id === d.public.victime) return d.public.accepte === null && typeof r.accepte === 'boolean' ? { accepte: r.accepte } : null;
      return d.public.accepte && typeof r.bravo === 'boolean' ? { bravo: r.bravo } : null;
    },
    recu(s, d, id, rep) { if (typeof rep.accepte === 'boolean') d.public.accepte = rep.accepte; },
    bot: (j, d) => (j.id === d.public.victime ? { accepte: Math.random() < trait(j, 'audace') } : { bravo: Math.random() < 0.75 }),
    juger(s, d, reps) {
      const v = s.joueur(d.public.victime), lignes = {};
      const votes = Object.entries(reps).filter(([id]) => +id !== v.id && id !== v.id).map(([, r]) => r.bravo);
      const oui = votes.filter(Boolean).length, bravo = d.public.accepte && oui * 2 >= votes.length;
      if (d.public.accepte !== null && !d.absent) decider(s, v, 'gage', ['accepte', 'refuse'], d.public.accepte ? 'accepte' : 'refuse');
      apprendre(v.profil, 'audace', d.public.accepte ? 0.95 : 0.15);
      for (const j of s.joueurs) lignes[j.id] = { neutre: true, gain: 0, texte: d.public.accepte ? (reps[j.id] ? (reps[j.id].bravo ? 'a applaudi' : 'a hué') : 'n’a pas jugé') : 'a regardé' };
      lignes[v.id] = d.public.accepte ? { ok: bravo, gain: bravo ? 4 : 1, texte: bravo ? 'gage validé' : 'gage jugé trop mou' } : { ok: false, gain: -1, penalite: 1, motif: 'gage refusé', texte: 'a refusé le gage' };
      return { lignes, titre: !d.public.accepte ? `${v.nom} se défile` : bravo ? `${v.nom} a tout donné` : `${v.nom} n’a pas convaincu` };
    },
  },

  destin: {
    nom: 'Destin', icone: '🃏', duree: 15, direct: true, consigne: 'Trois cartes face cachée, une seule à retourner : 5 cases, un bonus, ou un malus. Aucune stratégie, que du hasard.',
    creer(s) {
      const prive = {}, tirages = {};
      for (const j of s.joueurs) tirages[j.id] = melanger(['avance', hasard(['carte', 'bouclier']), hasard(['recule', 'recule', 'penalite'])]); // (5 + 2,3 − 1,7) / 3 : 1,9 case en moyenne
      return { public: {}, prive, secret: { tirages } };
    },
    lire: (r) => ([0, 1, 2].includes(r.c) ? { c: r.c } : null),
    bot: () => ({ c: Math.floor(Math.random() * 3) }),
    juger(s, d, reps) {
      const lignes = {};
      for (const j of s.joueurs) {
        const r = reps[j.id];
        if (!r) { lignes[j.id] = rate(); continue; }
        lignes[j.id] = {
          carte: { gain: 0, carte: true, texte: 'pioche une carte' }, avance: { gain: 5, texte: 'vent favorable' }, recule: { gain: -2, texte: 'glisse en arrière' },
          bouclier: { gain: 0, bouclier: true, texte: 'gagne un bouclier' }, penalite: { gain: 0, penalite: 1, motif: 'mauvaise carte', texte: 'tombe sur un os' },
        }[d.secret.tirages[j.id][r.c]];
        lignes[j.id].neutre = true;
      }
      return { lignes, titre: 'Le hasard a parlé' };
    },
  },
  intrus: {
    nom: 'L’intrus', icone: '🔍', duree: 20, consigne: 'Une seule image est différente des autres. Trouve-la et touche-la.',
    surTelephone: true, // même en mode social : chercher une image demande un écran près des yeux
    manches: 3, formats: TOUS, synchro: true, perf: (r, d) => (r.i === d.secret.i ? 1 + 1 / (1 + r.t / 4000) : 0),
    creer(s) {
      const [a, b] = hasard(globalThis.Intrus.PAIRES), inv = Math.random() < 0.5, n = 5 + Math.round(s.joueurs.reduce((t, j) => t + chance(j.profil, 'intrus'), 0) / s.joueurs.length * 2), i = Math.floor(Math.random() * n * n);
      return { public: { n, grille: Array.from({ length: n * n }, (_, k) => ((k === i) !== inv ? b : a)) }, prive: {}, secret: { i } };
    },
    lire: (r, d) => (Number.isInteger(r.i) && r.i >= 0 && r.i < d.public.n * d.public.n ? { i: r.i } : null),
    botDelai: 5000, bot: (j, d) => ({ i: Math.random() < 0.7 ? d.secret.i : 0 }),
    juger(s, d, reps) {
      const bons = s.joueurs.filter((j) => reps[j.id] && reps[j.id].i === d.secret.i).sort((a, b) => reps[a.id].t - reps[b.id].t).map((j) => j.id);
      const lignes = payer(s, 'intrus', reps, (j, r) => ({ ok: r.i === d.secret.i, texte: r.i === d.secret.i ? `trouvé en ${secondes(r.t)}` : 'mauvaise image', bref: r.i === d.secret.i ? secondes(r.t) : 'raté' }));
      sacrer(lignes, bons);
      return { lignes, titre: bons.length ? `${s.nom(bons[0])} a l’œil` : 'L’intrus court toujours', revele: { i: d.secret.i } };
    },
  },

  voix: {
    nom: 'Dompteur', icone: '🎙️', duree: 12, consigne: 'Fais « aaah » dans le micro pour garder ton niveau dans la zone, qui monte et qui descend. Sans micro, fais-le au doigt.',
    manches: 1, formats: ['solo', 'duel', 'tous'], synchro: true, chrono: true, essai: 'micro', perf: (r) => r.p / 100,
    creer(s) {
      const prive = {};
      for (const j of s.joueurs) prive[j.id] = { cible: Math.round(Math.min(85, record(j.profil, 'voix', 40))) };
      return { public: { secondes: 9, phase: Math.random() * 6 }, prive };
    },
    lire(r) { const p = nombre(r.p, 0, 100); return p === null ? null : { p: Math.round(p) }; },
    bot: (j, d) => ({ p: Math.round(Math.min(100, Math.max(0, d.prive[j.id].cible * (0.8 + trait(j, 'adresse') * 0.4) + bruit(25)))) }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => reps[b.id].p - reps[a.id].p).map((j) => j.id);
      const lignes = payer(s, 'voix', reps, (j, r) => { const c = d.prive[j.id].cible; noterRecord(j.profil, 'voix', r.p, c); return { ok: r.p >= c, texte: `${r.p} % du temps dans la zone (objectif ${c} %)`, bref: `${r.p} %` }; });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} a charmé la Bête` : 'Silence gênant' };
    },
  },

  couleur: {
    nom: 'Chasse à la couleur', icone: '🎨', duree: 32, consigne: 'Trouve un objet de la bonne couleur autour de toi et vise-le avec la caméra. Sans caméra, recompose la couleur de mémoire.',
    manches: 2, formats: TOUS, synchro: true, essai: 'camera', perf: (r) => (r.ok ? 1 + 1 / (1 + r.ms / 8000) : 0),
    creer: () => ({ public: hasard([{ nom: 'rouge', teinte: 356, marge: 14 }, { nom: 'jaune', teinte: 50, marge: 13 }, { nom: 'vert', teinte: 125, marge: 42 }, { nom: 'bleu', teinte: 215, marge: 27 }, { nom: 'rose', teinte: 325, marge: 20 }]), prive: {} }),
    lire(r) { const ms = nombre(r.ms, 0, 60000); return ms === null || typeof r.ok !== 'boolean' ? null : { ok: r.ok, ms: Math.round(ms) }; },
    botDelai: 8000, bot: (j) => ({ ok: Math.random() < 0.65, ms: 6000 + Math.random() * 9000 }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id] && reps[j.id].ok).sort((a, b) => reps[a.id].ms - reps[b.id].ms).map((j) => j.id);
      const lignes = payer(s, 'couleur', reps, (j, r) => ({ ok: r.ok, texte: r.ok ? `trouvé en ${secondes(r.ms)}` : 'couleur introuvable', bref: r.ok ? secondes(r.ms) : 'raté' }));
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} rapporte du ${d.public.nom}` : `Pas de ${d.public.nom} dans cette pièce`, rappel: { q: 'Couleur à trouver', r: d.public.nom } };
    },
  },

  boussole: {
    nom: 'Boussole humaine', icone: '🧭', duree: 32, consigne: 'Tiens ton téléphone devant toi et tourne sur toi-même du bon nombre de degrés, à gauche ou à droite, comme tu veux : seule compte la distance tournée. L’aiguille se cache exprès, mais le jeu mesure toujours. Dégage un peu la place. Sinon, tourne le cadran au doigt.',
    manches: 2, formats: TOUS, essai: 'mouvement', monte: 'Un angle bien moins facile à deviner.', perf: (r, d) => 1 / (1 + Math.abs(r.deg - d.public.cible) / 30),
    creer(s) {
      const p = palier(s), prive = {};
      for (const j of s.joueurs) prive[j.id] = { tolerance: Math.round(Math.min(80, Math.max(12, record(j.profil, 'boussole', 35) * (1 + 0.15 * p)))) };
      return { public: { cible: hasard(p ? [135, 225, 315, 405, 450] : s.defi && s.defi.total > 1 ? [90, 180, 270, 360] : [90, 135, 180, 225, 270, 360]), palier: p }, prive };
    },
    lire(r) { const g = nombre(r.deg, 0, 2000); return g === null ? null : { deg: Math.round(g) }; },
    botDelai: 5000, bot: (j, d) => ({ deg: Math.max(0, Math.round(d.public.cible + bruit(90))) }),
    juger(s, d, reps) {
      const e = (id) => Math.abs(reps[id].deg - d.public.cible), ordre = s.joueurs.filter((j) => reps[j.id]).map((j) => j.id).sort((a, b) => e(a) - e(b));
      const lignes = payer(s, 'boussole', reps, (j, r) => { const t = d.prive[j.id].tolerance; noterPropre(d, j.profil, 'boussole', Math.min(120, e(j.id)), t); return { ok: e(j.id) <= t, texte: `${r.deg}°, à ${e(j.id)}° près (objectif ${t}°)`, bref: `${r.deg}° (écart ${e(j.id)}°)` }; });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} ne perd jamais le nord` : 'Tout le monde est perdu', rappel: { q: 'Tourner de', r: `${d.public.cible}°` }, revele: { degres: Object.fromEntries(ordre.map((i) => [i, reps[i].deg])) } };
    },
  },

  coffre: {
    nom: 'Coffre-fort', icone: '🔐', duree: 32, consigne: 'Trois verrous : à droite, à gauche, puis à droite. Penche ton téléphone du bon côté pour tourner la molette, redresse-le pour l’arrêter net. Plus c’est chaud, plus le cran est proche. Arrête-toi dessus pour l’ouvrir. Au doigt, ça marche aussi.',
    monte: 'Les crans sont plus fins : il faut s’arrêter plus juste.',
    manches: 1, formats: TOUS, synchro: true, essai: 'mouvement', chrono: true, arrive: (r) => (r.n === 3 ? r.ms : null), perf: (r) => r.n / 3 + (r.n === 3 ? 1 / (1 + r.ms / 10000) : 0),
    creer(s) {
      const p = palier(s), prive = {}, angles = combinaison(); // la même combinaison pour tous
      for (const j of s.joueurs) prive[j.id] = { angles, cible: Math.round(Math.min(24, Math.max(5, record(j.profil, 'cadenas', 11) * (1 + 0.1 * p)))) };
      return { public: { secondes: 24, cran: 9 - 1.5 * p, palier: p }, prive };
    },
    lire(r) { const ms = nombre(r.ms, 0, 60000); return ms === null || ![0, 1, 2, 3].includes(r.n) ? null : { n: r.n, ms: Math.round(ms) }; },
    bot: (j) => ({ n: Math.random() < 0.75 ? 3 : 2, ms: 7000 + Math.random() * 10000 }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => reps[b.id].n - reps[a.id].n || reps[a.id].ms - reps[b.id].ms).map((j) => j.id);
      const lignes = payer(s, 'coffre', reps, (j, r) => { const c = d.prive[j.id].cible, sec = r.n === 3 ? r.ms / 1000 : 26; noterPropre(d, j.profil, 'cadenas', sec, c); return { ok: r.n === 3 && sec <= c * 1.1, texte: r.n === 3 ? `ouvert en ${secondes(r.ms)} (objectif ${Math.round(c * 1.1)} s)` : `${r.n} verrou${r.n > 1 ? 's' : ''} sur 3`, bref: r.n === 3 ? secondes(r.ms) : `${r.n} sur 3` }; });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length && reps[ordre[0]].n === 3 ? `${s.nom(ordre[0])} a des doigts de cambrioleur` : 'Le coffre a tenu bon' };
    },
  },

  boss: {
    nom: 'La Bête attaque', icone: '👹', duree: 15, chrono: true, consigne: 'Tous ensemble contre la Bête ! Crève les yeux avant qu’ils se ferment. Ne touche ni les flammes, qui te brûlent et annulent 2 de tes coups, ni les crânes, qui te tuent. Si vous videz sa barre de vie, les survivants avancent de 3 cases, 4 pour la meilleure frappe, et les morts d’une seule. Sinon, tout le monde recule d’une case.',
    consigneTele: 'Tous ensemble contre la Bête ! Six touches sur ton téléphone, les mêmes sur la télé. Un œil s’ouvre ? Touche sa couleur. Ni les flammes, qui te brûlent et annulent 2 de tes coups, ni les crânes, qui te tuent. Si vous videz sa barre de vie, les survivants avancent de 3 cases, 4 pour la meilleure frappe, et les morts d’une seule. Sinon, tout le monde recule d’une case.',
    collectif: true, synchro: true,
    creer(s) { const social = enSocial(s), pv = Math.max(1, Math.round(s.joueurs.reduce((t, j) => t + (social ? (j.bot ? 7 : record(j.profil, 'bossTele', 6)) : j.bot ? 12 : record(j.profil, 'boss', 11)), 0) * 0.95)); return { public: { secondes: 13, graine: graine(), pv, max: pv, morts: [] }, prive: {}, coups: {} }; },
    lire: (r) => regard(r),
    // Le téléphone envoie ses totaux depuis le début : un message perdu ne fausse rien.
    geste(s, d, id, v) {
      const r = regard(v), c = (d.coups[id] ||= { n: 0, c: 0, mort: false }); if (!r || c.mort) return;
      c.n = Math.max(c.n, r.n); c.c = Math.max(c.c, r.c); if (r.mort) { c.mort = true; d.public.morts.push(id); }
      d.public.pv = Math.min(d.public.max, Math.max(0, d.public.max - Object.values(d.coups).reduce((a, x) => a + x.n - 2 * x.c, 0))); return true;
    },
    recu(s, d, id, rep) { DEFIS.boss.geste(s, d, id, rep); },
    botGeste(s, d, j) { const c = d.coups[j.id] || { n: 0, c: 0 }; if (d.social && Math.random() < 0.45) return; if (!c.mort) DEFIS.boss.geste(s, d, j.id, { n: c.n + (Math.random() < 0.85 ? 1 : 2), c: c.c + (Math.random() < 0.05 ? 1 : 0), mort: Math.random() < 0.02 }); },
    bot: (j, d) => ({ ...(d.coups[j.id] || { n: 8, c: 0, mort: false }) }),
    juger(s, d) {
      const ok = d.public.pv <= 0, lignes = {}, force = (id) => { const c = d.coups[id]; return c && !c.mort ? Math.max(0, c.n - 2 * c.c) : 0; }, max = Math.max(1, ...s.joueurs.map((j) => force(j.id)));
      for (const j of s.joueurs) {
        const c = d.coups[j.id] || { n: 0, c: 0, mort: false }, top = force(j.id) === max;
        if (!j.bot && c.n) noterRecord(j.profil, cleDe(d, 'boss'), Math.max(1, c.n - 2 * c.c), d.social ? 6 : 11);
        lignes[j.id] = { neutre: true, ok: ok && !c.mort, gain: ok ? (c.mort ? 1 : top ? 4 : 3) : -1, dernier: !ok, texte: [`${c.n} œil`.replace(/^(\d\d+|[2-9]) œil/, '$1 yeux'), c.c ? pluriel(c.c, 'brûlure') : '', c.mort ? 'tué par un crâne' : ok && top ? 'la meilleure frappe' : ''].filter(Boolean).join(', ') };
      }
      return { lignes, titre: ok ? (d.public.morts.length ? 'La Bête recule, mais elle a fait des morts' : 'La Bête recule, vous avancez tous') : `Il lui restait ${d.public.pv} points de vie` };
    },
  },

  // Les mini-jeux d'attention : aller vite rapporte, se tromper coûte plus cher. Leurs tirages et leur équilibre : public/attention.js, outils/attention-mesures.js.
  // Une faute vaut deux touches : tirer au hasard ne paie que si l'on touche juste plus de deux fois sur trois.
  cible: {
    nom: 'Zone rouge', icone: '🔴', duree: 14, consigne: 'Touche le bouton le plus de fois possible : 5 points la touche. Il saute, il rétrécit, puis il glisse. Chaque doigt posé à côté, dans le rouge, coûte 10 points. À égalité, le premier arrivé à ce score passe devant.',
    consigneTele: 'Six touches sur ton téléphone, les mêmes sur la télé. Tapote celle qui s’allume : 5 points la touche. Elle change sans cesse. À côté, tu perds 10 points. Si la télé montre un crâne, lève le doigt : chaque touche coûte 20 points.',
    monte: (p) => (p >= 1.5 ? 'Tout va plus vite, et des têtes de mort s’en mêlent : lève le doigt, chaque touche dessus coûte 20 points.' : 'Tout va plus vite.'),
    manches: 1, formats: TOUS, synchro: true, chrono: true, perf: (r) => (duCible(r) ? duCible(r) + 0.9 / (1 + r.ms / 1000) : 0),
    creer: (s) => attention(s, 12, 'cible', 105, 85, [0.22, 0.2]),
    lire(r) { const n = nombre(r.n, 0, 150), f = nombre(r.f, 0, 300), ms = nombre(r.ms, 0, 12000); return n === null || f === null || ms === null ? null : { n: Math.round(n), f: Math.round(f), ms: Math.round(ms) }; }, // ms : l'instant de la dernière bonne touche
    bot(j, d) { const a = trait(j, 'adresse'); if (d && d.social) return { ms: 11000 + Math.random() * 900, n: Math.max(4, Math.round(21 + a * 9 + bruit(8))), f: Math.max(0, Math.round(5 - a * 4 + bruit(4))) }; return { ms: 11000 + Math.random() * 1000, n: Math.max(4, Math.round(20 + a * 18 + bruit(12))), f: Math.max(0, Math.round(5 - a * 4 + bruit(5))) }; },
    juger: (s, d, reps) => compteur(s, d, reps, 'cible', duCible, (v, r) => `${pluriel(v, 'point')}, ${pluriel(r.n, 'touche')} et ${pluriel(r.f, 'faute')}` + (v ? `, atteints en ${centiemes(r.ms)}` : ''), (n, v) => `${n} garde la main sûre : ${v} points`, 'Tout le monde a fini dans le rouge', DEFIS.cible.perf, (r) => pluriel(duCible(r), 'point')),
  },
  yeux: {
    nom: 'Crève les yeux', icone: '💀', duree: 15, consigne: 'Chacun pour soi. Un œil crevé rapporte 5 points. Une flamme te brûle : 10 points de moins. Un crâne touché te tue : tu t’arrêtes là, avec la moitié de tes points. À égalité, le plus vif passe devant.',
    consigneTele: 'Six touches sur ton téléphone, les mêmes sur la télé. Un œil s’ouvre ? Touche sa couleur : 5 points. Une flamme te brûle : 10 points de moins. Un crâne touché te tue : tu t’arrêtes là, avec la moitié de tes points. À égalité, le plus vif passe devant.',
    monte: (p) => (p >= 1.5 ? 'Plus vite, et des crânes se déguisent en œil : crève-les tout de suite, ou plus du tout.' : 'Plus vite, et plus de crânes.'),
    manches: 1, formats: TOUS, synchro: true, chrono: true, perf: (r) => (desYeux(r) ? desYeux(r) + 0.9 / (1 + r.ms / 1000) : 0),
    creer: (s) => attention(s, 13, 'yeux', 50, 30, [0.18, 0.08]),
    lire: (r) => regard(r),
    bot(j, d) { const a = trait(j, 'adresse'), mort = Math.random() < 0.16 - a * 0.1, k = mort ? 0.3 + Math.random() * 0.6 : 1; if (d && d.social) return { n: Math.max(1, Math.round((6 + a * 3 + bruit(2)) * k)), c: Math.random() < (1 - a) * 0.5 * k ? 1 : 0, mort, ms: 1050 - a * 200 + bruit(200) }; return { n: Math.max(1, Math.round((9 + a * 6 + bruit(4)) * k)), c: Math.max(0, Math.round((1.3 - a + bruit(1.6)) * k)), mort, ms: 820 - a * 200 + bruit(200) }; },
    juger: (s, d, reps) => compteur(s, d, reps, 'yeux', desYeux, (v, r) => [pluriel(v, 'point'), `yeux crevés : ${r.n}`, r.c ? pluriel(r.c, 'brûlure') : '', r.n ? `${centiemes(r.ms)} par œil` : '', r.mort ? 'tué par un crâne' : ''].filter(Boolean).join(', '), (n, v) => `${n} vise juste : ${v} points`, 'La Bête n’a rien senti', DEFIS.yeux.perf, (r) => `${pluriel(desYeux(r), 'point')}${r.mort ? ' 💀' : ''}`),
  },
  sommeil: {
    nom: 'Pas de loup', icone: '😴', duree: 28, consigne: 'Garde le doigt posé pour courir tant que la Bête dort. Plus tu cours longtemps, plus tu vas vite. Quand elle frémit, elle va peut-être ouvrir l’œil : si elle te voit courir, tu recules de 15 mètres. Le premier à 100 mètres l’emporte.',
    monte: 'Elle dort moins longtemps, et elle ouvre l’œil plus vite après avoir frémi.',
    manches: 1, formats: TOUS, synchro: true, chrono: true, arrive: (r) => (r.m >= 100 ? r.ms : null), perf: (r) => (r.m >= 100 ? 100 + Math.max(0, 26000 - r.ms) / 1000 : r.m),
    creer: (s) => attention(s, 26, 'sommeil', 80, 75, [0.06, 0.05]),
    lire(r) { const m = nombre(r.m, 0, 100), ms = nombre(r.ms, 0, 26000), f = nombre(r.f, 0, 40); return m === null || ms === null || f === null ? null : { m: Math.floor(m * 10) / 10, ms: Math.round(m >= 100 ? Math.max(12000, ms) : ms), f: Math.round(f) }; }, // 100 mètres d'une traite prennent plus de 12 secondes
    bot(j) { const a = trait(j, 'adresse') * 0.5 + (1 - trait(j, 'audace')) * 0.5, m = 58 + a * 48 + bruit(34), f = Math.max(0, Math.round(2.4 - a * 2.4 + bruit(1.5))); return m >= 100 ? { m: 100, ms: Math.max(16000, 26000 - (m - 100) * 140), f } : { m: Math.max(5, m), ms: 26000, f }; },
    juger: (s, d, reps) => compteur(s, d, reps, 'sommeil', (r) => r.m, (v, r) => (r.m >= 100 ? `arrivé en ${secondes(r.ms)}` : `${virgule(r.m)} m`) + (r.f ? `, vu ${r.f} fois` : ', jamais vu'), (n, v) => (v >= 100 ? `${n} passe sous le nez de la Bête` : `${n} s’approche le plus : ${virgule(v)} m`), 'Personne n’a osé bouger', DEFIS.sommeil.perf, (r) => (r.m >= 100 ? secondes(r.ms) : `${virgule(r.m)} m`)),
  },
  ordres: {
    nom: 'La Bête a dit', icone: '📢', duree: 26, consigne: 'Dix ordres à la suite. N’obéis que s’ils commencent par « La Bête dit ». Lis le mot, pas la couleur de l’encre. Une bonne touche rapporte 10 points, une mauvaise en coûte 10, ne rien toucher ne coûte rien. À égalité, le plus rapide passe devant.',
    monte: 'Les ordres vont plus vite, avec plus de « Tout sauf ».',
    manches: 1, formats: TOUS, synchro: true, chrono: true, perf: (r) => (desOrdres(r) ? desOrdres(r) + 0.9 / (1 + r.ms / 1000) : 0),
    creer: (s) => attention(s, 24 - 1.3 * palier(s), 'ordres', 45, 45, [0.06, 0.18]),
    lire(r) { const n = nombre(r.n, 0, 7), f = nombre(r.f, 0, 10), ms = nombre(r.ms, 0, 3000); return n === null || f === null || ms === null ? null : { n: Math.round(n), f: Math.min(10 - Math.round(n), Math.round(f)), ms: Math.round(ms) }; }, // ms : temps moyen des bonnes touches
    bot(j) { const a = trait(j, 'vitesse') * 0.5 + trait(j, 'memoire') * 0.5; let n = 0, f = 0; for (let i = 0; i < 7; i++) { const x = Math.random(); if (x < 0.62 + a * 0.3) n++; else if (x < 0.85 + a * 0.1) f++; } for (let i = 0; i < 3; i++) if (Math.random() < 0.38 - a * 0.25) f++; return { n, f, ms: Math.max(500, 1350 - a * 450 + bruit(350)) }; },
    juger: (s, d, reps) => compteur(s, d, reps, 'ordres', desOrdres, (v, r) => `${pluriel(v, 'point')}, ${pluriel(r.f, 'faute')}` + (r.n ? `, ${centiemes(r.ms)} par touche` : ''), (n, v) => `${n} obéit au doigt et à l’œil : ${v} points`, 'Personne n’écoute la Bête', DEFIS.ordres.perf, (r) => `${pluriel(desOrdres(r), 'point')} en ${centiemes(r.ms)}`),
  },

  bombe: {
    nom: 'La bombe', icone: '💣', duree: (d) => d.secret.explosion, tempsCache: true, synchro: true, consigne: 'Celui qui tient la bombe doit donner la bonne réponse pour s’en débarrasser. Quand elle explose, il recule de 2 cases et prend une pénalité. Les autres avancent de 3, ou de 4 à deux ou trois joueurs.',
    creer(s, actif) { const d = { public: { porteur: actif.id, passes: 0 }, prive: {}, secret: { explosion: 16 + Math.random() * 16 } }; DEFIS.bombe.calcul(d); return d; },
    calcul(d) {
      const a = 2 + Math.floor(Math.random() * 11), b = 2 + Math.floor(Math.random() * 11), fois = Math.random() < 0.3, r = fois ? a * b : a + b;
      d.public.calcul = `${a} ${fois ? '×' : '+'} ${b}`; d.public.choix = melanger([r, r + 1 + Math.floor(Math.random() * 3), Math.max(1, r - 1 - Math.floor(Math.random() * 3))]); d.secret.bon = d.public.choix.indexOf(r);
    },
    lire: () => null, bot: () => ({}),
    geste(s, d, id, v) {
      if (id !== d.public.porteur || ![0, 1, 2].includes(v.c) || Date.now() < (d.gele || 0)) return;
      if (v.c === d.secret.bon) { d.public.porteur = hasard(s.joueurs.filter((j) => j.id !== id && (j.bot || j.connecte)).map((j) => j.id).concat(s.joueurs.length < 2 ? [id] : [])) || id; d.public.passes++; d.public.erreur = false; }
      else { d.gele = Date.now() + 1200; d.public.erreur = true; }
      DEFIS.bombe.calcul(d); return true;
    },
    botGeste(s, d, j) { if (d.public.porteur === j.id && Math.random() < 0.6) DEFIS.bombe.geste(s, d, j.id, { c: Math.random() < 0.85 ? d.secret.bon : (d.secret.bon + 1) % 3 }); },
    juger(s, d) {
      const p = d.public.porteur, lignes = {};
      for (const j of s.joueurs) lignes[j.id] = j.id === p ? { neutre: true, ok: false, gain: -2, penalite: 1, motif: 'la bombe a explosé', texte: 'l’avait dans les mains' } : { neutre: true, ok: true, gain: s.joueurs.length > 3 ? 3 : 4, texte: 'sain et sauf' };
      return { lignes, titre: `Boum ! ${s.nom(p)} a tout pris`, rappel: { q: 'La bombe est passée', r: `${d.public.passes} fois` }, revele: { porteur: p } };
    },
  },

  dessin: {
    nom: 'Gribouille', icone: '✏️', duree: 50, duree2: 30, min: 3, consigne: 'Tout le monde dessine la même chose sur son téléphone. Ensuite, on vote pour le meilleur dessin, sauf le sien. Le plus aimé avance de 4 cases, un dessin sans vote reste sur place.',
    creer(s) { const r = s.reserve('dessins', (x) => !s.joueurs.some((j) => j.bot) || lireSujet(x.texte).qui); /* un joueur IA ne tire pas un sujet qu'il ne sait pas dessiner */ return { public: { mot: r ? r.texte : s.inedit(DESSINS, () => 1, (x) => 'dessin ' + x), etape: 'dessin', ia: !!r }, prive: {} }; },
    lire(r, d, id, s) {
      if (d.public.etape === 'vote') return r.v !== id && d.public.dessins.some((x) => x.id === r.v) ? { v: r.v } : null;
      const traits = lireTraits(r.traits); return traits && { traits };
    },
    etape2(s, d, reps) {
      d.public.etape = 'vote';
      d.public.dessins = melanger(s.joueurs.filter((j) => reps[j.id] && reps[j.id].traits.length).map((j) => ({ id: j.id, traits: reps[j.id].traits })));
      // Les joueurs IA votent pour ce qu'ils voient : Claude regarde les dessins, sans savoir de qui ils sont. S'il tarde ou manque, ils jugent le soin du trait.
      const ia = s.pf && s.pf.ia;
      if (d.public.dessins.length > 1 && ia && ia.jury && s.joueurs.some((j) => j.bot)) { d.regardeJusqua = Date.now() + 16000; ia.jury(d.public.mot, d.public.dessins.map((x) => x.traits)).then((n) => { if (n) d.notes = Object.fromEntries(d.public.dessins.map((x, i) => [x.id, n[i]])); }, () => {}).then(() => { d.regardeJusqua = 0; }); }
      return d.public.dessins.length > 1;
    },
    bot(j, d) {
      if (d.public.etape === 'vote') return d.regardeJusqua > Date.now() ? ATTENDS : { v: voter(j.id, d.public.dessins, d.notes) };
      return { traits: dessiner(d.public.mot, 0.35 + Math.random() * 0.6) }; // du gribouillis appliqué au très joli dessin, au hasard
    },
    juger(s, d, reps) {
      const voix = {}, lignes = {}; for (const j of s.joueurs) voix[j.id] = 0;
      if (d.public.etape === 'vote') for (const i in reps) if (reps[i].v in voix) voix[reps[i].v]++;
      const max = Math.max(...Object.values(voix)), as = s.joueurs.filter((j) => max && voix[j.id] === max), place = (v) => 1 + Object.values(voix).filter((x) => x > v).length;
      for (const j of s.joueurs) { const v = voix[j.id], a = (d.public.dessins || []).some((x) => x.id === j.id); lignes[j.id] = { neutre: true, ok: v > 0, place: v ? place(v) : null, gain: v ? Math.max(1, Math.round(partage(place(v), Object.values(voix).filter((x) => x === v).length, s.joueurs.length))) : 0, texte: a ? `${v} vote${v > 1 ? 's' : ''}` : 'page blanche' }; }
      return { lignes, titre: as.length ? `${as.map((j) => j.nom).join(' et ')} : du grand art` : 'La critique est restée muette', rappel: { q: 'À dessiner', r: d.public.mot }, revele: { voix } };
    },
  },

  imposteur: {
    nom: 'L’imposteur', icone: '🕵️', duree: 90, duree2: 35, min: 3, humains: 3, consigne: 'Tout le monde reçoit le même mot secret, sauf un. Chacun dit à voix haute un seul mot en rapport. Ensuite, on vote. S’il est démasqué, les autres avancent de 3 cases, 4 pour qui l’avait accusé. Une accusation juste vaut toujours 1 case. Sinon, il avance de 4.',
    creer(s) {
      const [cat, mot, indices] = s.inedit(MOTS, () => 1, (x) => 'mot ' + x[1]), imp = hasard(s.joueurs.filter((j) => !j.bot && j.connecte)).id, prive = {}, dits = {}, reste = melanger(indices);
      for (const j of s.joueurs) { prive[j.id] = j.id === imp ? { imposteur: true } : { mot }; if (j.bot) dits[j.id] = reste.pop() || 'joker'; }
      return { public: { etape: 'paroles', categorie: cat, ordre: melanger(s.joueurs.map((j) => j.id)), dits }, prive, secret: { imp, mot } };
    },
    lire: (r, d, id, s) => (d.public.etape === 'paroles' ? (r.ok === true ? { ok: true } : null) : r.v !== id && s.joueurs.some((j) => j.id === r.v) ? { v: r.v } : null),
    etape2(s, d) { d.public.etape = 'vote'; return true; },
    bot: (j, d, s) => (d.public.etape === 'paroles' ? { ok: true } : { v: hasard(s.joueurs.filter((x) => x !== j && !x.bot)).id }),
    juger(s, d, reps) {
      const voix = {}, imp = d.secret.imp, lignes = {}; for (const j of s.joueurs) voix[j.id] = 0;
      if (d.public.etape === 'vote') for (const i in reps) if (reps[i].v in voix) voix[reps[i].v]++;
      const max = Math.max(...Object.values(voix)), pris = max > 0 && voix[imp] === max;
      for (const j of s.joueurs) {
        const r = reps[j.id], juste = !!r && r.v === imp; if (r && r.v && j.id !== imp) deciderQui(s, j, 'accuser', s.joueurs.filter((x) => x !== j), s.joueur(r.v), { epreuve: 'imposteur' });
        lignes[j.id] = j.id === imp ? { neutre: true, ok: !pris, gain: pris ? 0 : 4, texte: pris ? 'démasqué' : 'a berné tout le monde' } : { neutre: true, ok: juste, gain: (pris ? 3 : 0) + (juste ? 1 : 0), texte: r && r.v ? 'a accusé ' + s.nom(r.v) : 'n’a pas voté' };
      }
      const i = s.joueur(imp); if (i) apprendre(i.profil, 'sincerite', pris ? 0.7 : 0.1);
      return { lignes, titre: `L’imposteur était ${s.nom(imp)}. Le mot : ${d.secret.mot}`, revele: { voix, imp } };
    },
  },
};
// L'île au trésor, Nuit de pêche, La pression parfaite, Les montgolfières et Le bonneteau : lib/epreuves.js.
Object.assign(DEFIS, epreuves({ palier, compteur }));
// Le stand de tir, La crêpe volante, La liane, Les moutons et Le grand barbouillage : lib/epreuves2.js.
Object.assign(DEFIS, epreuves2({ palier, compteur, preparer: preparateur({ palier }) }));
export { hasard, melanger, chance };
// La photo de classe, Le bal des momies, La pièce montée, Le vol de poules et Midi pile : lib/epreuves3.js.
Object.assign(DEFIS, epreuves3({ compteur, preparer: preparateur({ palier }) }));
