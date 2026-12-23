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
//  synchro              -> vrai si la vitesse compte : un 3, 2, 1 fait partir tous les téléphones ensemble
//  direct               -> vrai si la question se comprend seule : pas d'écran d'annonce, on répond tout de suite
//  options : duree (s, ou fonction de d), min (joueurs), attend(d,id) (qui doit encore répondre), auto (coup de pouce si quelqu'un traîne)
import { partage } from './equilibre.js';
import { DESSINS, GAGES, INTRUS, JAMAIS, MOTS, PREFERES, VOTES } from './contenu.js';
import { niveauVise, piocher } from './questions.js';
import { apprendre, apprendreCategorie, cote, record, noterRecord, predire, noterChoix, chance } from './memoire.js';

const hasard = (t) => t[Math.floor(Math.random() * t.length)];
const melanger = (t) => { const r = [...t]; for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; };
const nombre = (x, a, b) => (typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, x)) : null);
const bruit = (e) => (Math.random() + Math.random() + Math.random() - 1.5) * e; // cloche approximative
const trait = (j, t) => j.profil.traits[t].v;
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
// Trois crans du coffre entre −140° et 140° : ni tout près du précédent, ni hors de portée du poignet.
export function combinaison() { const t = []; let avant = 0; while (t.length < 3) { const a = Math.round(Math.random() * 280 - 140); if (Math.abs(a - avant) >= 45) t.push(avant = a); } return t; }
// Le meilleur gagne une case de plus.
function sacrer(lignes, triees) { if (triees.length > 1 && lignes[triees[0]].ok) lignes[triees[0]].gain++; }

const secondes = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s', centiemes = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s', force = (r) => r.n * (r.mode === 'capteur' ? 4 : 3);
// Les épreuves où l'on fait le maximum : le nombre vu à l'écran fait le classement, sa propre moyenne sert d'objectif.
function compteur(s, d, reps, cle, valeur, dire, titre, vide) {
  const ordre = s.joueurs.filter((j) => reps[j.id] && valeur(reps[j.id]) > 0).sort((a, b) => valeur(reps[b.id]) - valeur(reps[a.id])).map((j) => j.id);
  const lignes = payer(s, cle, reps, (j, r) => {
    const v = valeur(r), cible = d.prive[j.id].cible, ok = v >= cible;
    noterRecord(j.profil, cle, v, cible); apprendre(j.profil, 'adresse', ok ? 0.7 : 0.35);
    return { ok, texte: `${dire(v)} (moyenne ${cible})`, bref: String(v) };
  });
  sacrer(lignes, ordre);
  return { lignes, titre: ordre.length ? titre(s.nom(ordre[0]), valeur(reps[ordre[0]])) : vide };
}
// Combien de couleurs justes avant la première erreur.
function justes(dit, suite) { let k = 0; while (k < suite.length && dit[k] === suite[k]) k++; return k; }

export const DEFIS = {
  reflexe: {
    nom: 'Réflexe', icone: '⚡', duree: 14, consigne: 'Touche l’écran dès qu’il devient vert. Méfie-toi des fausses couleurs.',
    manches: 3, formats: TOUS, synchro: true, perf: (r) => (r.faux ? 0 : 1000 / (r.ms + 100)),
    creer(s) {
      // Plus la table est rapide, plus la Bête envoie de feintes. Le même nombre pour tous, mais pas au même moment : regarder le voisin n'aide pas.
      const prive = {}, n = Math.min(4, Math.floor(niveau(s, (j) => trait(j, 'vitesse')) * 3.4 + Math.random() * 1.2));
      for (const j of s.joueurs) {
        const feintes = Array.from({ length: n }, (_, i) => 900 + i * 1100 + Math.random() * 500);
        prive[j.id] = { feintes, vert: 1800 + n * 1000 + Math.random() * 2500 };
      }
      return { public: {}, prive };
    },
    lire(r) { if (r.faux) return { faux: true }; const ms = nombre(r.ms, 0, 9000); return ms === null ? null : ms < 90 ? { faux: true } : { ms }; },
    bot: (j) => (Math.random() < 0.1 ? { faux: true } : { ms: Math.max(170, 620 - trait(j, 'vitesse') * 370 + bruit(140)) }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id] && reps[j.id].ms).sort((a, b) => reps[a.id].ms - reps[b.id].ms).map((j) => j.id);
      const lignes = payer(s, 'reflexe', reps, (j, r) => {
        apprendre(j.profil, 'vitesse', r.faux ? 0.4 : (650 - r.ms) / 450);
        if (r.faux) return { ok: false, texte: 'trop tôt !', bref: 'trop tôt' };
        const cible = Math.round(record(j.profil, 'reflexe', 430) * 1.06); noterRecord(j.profil, 'reflexe', Math.min(900, r.ms), 430);
        return { ok: r.ms <= cible, texte: `${Math.round(r.ms)} ms (objectif ${cible})`, bref: `${Math.round(r.ms)} ms` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} dégaine en premier` : 'Tout le monde s’est fait avoir' };
    },
  },

  culture: {
    nom: 'Culture', icone: '🧠', duree: 20, consigne: 'Une question, quatre réponses. La difficulté suit le niveau de la table.',
    manches: 3, formats: TOUS, perf: (r, d) => (r.c === d.secret.bonne ? 1 + 1 / (1 + r.t / 5000) : 0),
    creer(s) {
      const q = piocher(s, 'culture', niveauVise(s)), choix = melanger([q.bonne, ...q.faux]);
      return { public: { question: q.texte, categorie: q.cat, choix, diff: q.diff, ia: !!q.ia }, prive: {}, secret: { bonne: choix.indexOf(q.bonne) } };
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
        noterChoix(j.profil, r.c);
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
        apprendre(j.profil, 'loyaute', traitre ? 0 : 1);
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
        const ok = !!r && elus.includes(r.v);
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
        const ok = r.cru === vrai; if (!ok) dupes++;
        lignes[j.id] = { ok, gain: ok ? 4 : 0, texte: r.cru ? 'y a cru' : 'a crié au mensonge' };
      }
      apprendre(m.profil, 'sincerite', vrai ? 0.85 : 0.1);
      lignes[m.id] = { ok: dupes > 0, gain: Math.round(4 * dupes / Math.max(1, s.joueurs.length - 1)), texte: `${vrai ? 'disait vrai' : 'mentait'}, ${dupes} dupé${dupes > 1 ? 's' : ''}` };
      return { lignes, titre: `La carte était ${d.secret.carte}, donc ${sorte} : ${m.nom} avait dit ${dit}, ${vrai ? 'c’était vrai' : 'c’était un mensonge'}`, revele };
    },
  },

  // Séisme, avec un objectif : remplir sa jauge le plus vite possible. La jauge est commune, taillée sur les habitudes de la table.
  secoue: {
    nom: 'Séisme : l’objectif', icone: '📳', duree: 13, consigne: 'Secoue ton téléphone, ou martèle l’écran, pour remplir ta jauge avant la fin des 8 secondes. La jauge est la même pour tous, réglée sur le niveau de la table. Le premier à 100 % l’emporte.',
    manches: 1, formats: TOUS, synchro: true, perf: (r, d, id) => { const c = d.prive[id].cible[r.mode]; return r.n >= c ? 1 + 1 / (1 + r.ms / 4000) : (r.n / c) * 0.99; },
    creer(s) {
      const prive = {}; // le record est un rythme sur 6 secondes ; tenir ce rythme remplit la jauge en 7,2 secondes
      const jauge = (cle, defaut) => Math.max(10, Math.round(niveau(s, (j) => record(j.profil, cle, defaut)) * 1.2)), cible = { capteur: jauge('secoue_capteur', 26), doigt: jauge('secoue_doigt', 34) };
      for (const j of s.joueurs) prive[j.id] = { cible };
      return { public: { secondes: 8 }, prive };
    },
    lire(r) { const n = nombre(r.n, 0, 150), ms = nombre(r.ms, 0, 9000); return n === null || ms === null ? null : { n: Math.round(n), ms: Math.round(ms), mode: r.mode === 'capteur' ? 'capteur' : 'doigt' }; },
    botDelai: 6000, bot(j, d) { const c = d.prive[j.id].cible.doigt, ms = Math.max(2500, 9400 - trait(j, 'adresse') * 3600 + bruit(2200)); return ms <= 8000 ? { n: c, ms, mode: 'doigt' } : { n: Math.floor(c * 8000 / ms), ms: 8000, mode: 'doigt' }; },
    juger(s, d, reps) {
      const note = (j) => DEFIS.secoue.perf(reps[j.id], d, j.id), ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => note(b) - note(a)).map((j) => j.id);
      const lignes = payer(s, 'secoue', reps, (j, r) => {
        const cible = d.prive[j.id].cible[r.mode], ok = r.n >= cible;
        if (r.ms > 1500) noterRecord(j.profil, 'secoue_' + r.mode, Math.min(90, r.n / r.ms * 6000), cible / 1.2);
        apprendre(j.profil, 'adresse', ok ? 0.7 : 0.35);
        return { ok, texte: ok ? `jauge pleine en ${secondes(r.ms)}` : `${Math.floor(r.n / cible * 100)} % de la jauge`, bref: ok ? secondes(r.ms) : `${Math.floor(r.n / cible * 100)} %` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length && lignes[ordre[0]].ok ? `${s.nom(ordre[0])} remplit sa jauge en premier` : 'Aucune jauge pleine' };
    },
  },
  // Séisme, sans objectif : tout donner. Le nombre affiché est celui qui classe.
  seisme: {
    nom: 'Séisme : le maximum', icone: '🌋', duree: 13, consigne: 'Secoue ton téléphone, ou martèle l’écran, le plus de fois possible en 8 secondes. Le plus grand nombre l’emporte. Une secousse compte 4 points, une frappe au doigt 3, car le doigt va plus vite.',
    manches: 1, formats: TOUS, synchro: true, perf: (r) => force(r),
    creer(s) { const prive = {}; for (const j of s.joueurs) prive[j.id] = { cible: Math.round(record(j.profil, 'seisme', 135)) }; return { public: { secondes: 8 }, prive }; },
    lire(r) { const n = nombre(r.n, 0, 160); return n === null ? null : { n: Math.round(n), mode: r.mode === 'capteur' ? 'capteur' : 'doigt' }; },
    botDelai: 7500, bot: (j, d) => ({ n: Math.max(1, Math.round(d.prive[j.id].cible / 3 * (0.75 + trait(j, 'adresse') * 0.5) + bruit(14))), mode: 'doigt' }),
    juger: (s, d, reps) => compteur(s, d, reps, 'seisme', force, (v) => `${v} points`, (n) => `${n} fait trembler la pièce`, 'Calme plat'),
  },
  clic: {
    nom: 'Clic frénétique', icone: '👆', duree: 13, consigne: 'Touche le bouton le plus de fois possible en 8 secondes. Tous les doigts sont permis. Le plus grand nombre l’emporte.',
    manches: 1, formats: TOUS, synchro: true, perf: (r) => r.n,
    creer(s) { const prive = {}; for (const j of s.joueurs) prive[j.id] = { cible: Math.round(record(j.profil, 'clic', 55)) }; return { public: { secondes: 8 }, prive }; },
    lire(r) { const n = nombre(r.n, 0, 240); return n === null ? null : { n: Math.round(n) }; }, // trente par seconde : au-delà, ce n'est plus une main
    botDelai: 7500, bot: (j, d) => ({ n: Math.max(1, Math.round(d.prive[j.id].cible * (0.75 + trait(j, 'adresse') * 0.5) + bruit(16))) }),
    juger: (s, d, reps) => compteur(s, d, reps, 'clic', (r) => r.n, (v) => `${v} clics`, (n, v) => `${n} mitraille : ${v} clics`, 'Personne n’a cliqué'),
  },

  equilibre: {
    nom: 'Funambule', icone: '⚖️', duree: 18, consigne: 'Garde la bille dans le cercle pendant 10 secondes, en inclinant ton téléphone ou avec le doigt.',
    manches: 1, formats: TOUS, synchro: true, perf: (r) => r.p / 100,
    creer(s) {
      const prive = {}, force = 0.6 + niveau(s, (j) => trait(j, 'adresse')) * 0.9; // le même vent pour tous
      for (const j of s.joueurs) prive[j.id] = { cible: Math.round(Math.min(92, record(j.profil, 'equilibre', 50))), force };
      return { public: { secondes: 10 }, prive };
    },
    lire(r) { const p = nombre(r.p, 0, 100); return p === null ? null : { p: Math.round(p) }; },
    bot: (j, d) => ({ p: Math.round(Math.min(100, Math.max(0, d.prive[j.id].cible * (0.75 + trait(j, 'adresse') * 0.5) + bruit(25)))) }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => reps[b.id].p - reps[a.id].p).map((j) => j.id);
      const lignes = payer(s, 'equilibre', reps, (j, r) => {
        const cible = d.prive[j.id].cible, ok = r.p >= cible;
        noterRecord(j.profil, 'equilibre', r.p, cible);
        apprendre(j.profil, 'adresse', r.p / 100);
        return { ok, texte: `${r.p} % du temps (objectif ${cible} %)`, bref: `${r.p} %` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} marche sur un fil` : 'Tout le monde est tombé' };
    },
  },

  chrono: {
    nom: 'Horloge interne', icone: '⏱️', duree: 28, consigne: 'Compte dans ta tête et arrête le chrono pile au bon moment. L’affichage disparaît vite.',
    manches: 2, formats: TOUS, perf: (r, d) => 1 / (1 + Math.abs(r.ms - d.public.cible * 1000) / 500),
    creer(s) {
      const cible = 5 + Math.floor(Math.random() * 6), prive = {};
      for (const j of s.joueurs) prive[j.id] = { tolerance: Math.round(Math.min(1800, Math.max(150, record(j.profil, 'chrono', 700)))) };
      return { public: { cible }, prive };
    },
    lire(r) { const ms = nombre(r.ms, 0, 30000); return ms === null ? null : { ms: Math.round(ms) }; },
    bot: (j, d) => ({ ms: Math.round(d.public.cible * 1000 + bruit(1900)) }),
    juger(s, d, reps) {
      const ecart = (id) => Math.abs(reps[id].ms - d.public.cible * 1000);
      const ordre = s.joueurs.filter((j) => reps[j.id]).map((j) => j.id).sort((a, b) => ecart(a) - ecart(b));
      const lignes = payer(s, 'chrono', reps, (j, r) => {
        const e = ecart(j.id), tol = d.prive[j.id].tolerance;
        noterRecord(j.profil, 'chrono', Math.min(2500, e), tol);
        return { ok: e <= tol, texte: `${centiemes(r.ms)}, à ${centiemes(e)} près (objectif ${centiemes(tol)})`, bref: `${centiemes(r.ms)} (écart ${centiemes(e)})` };
      });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} est réglé comme une horloge` : 'Le temps s’est arrêté', rappel: { q: 'Arrêter le chrono à', r: `${d.public.cible} s` } };
    },
  },

  memoire: {
    nom: 'Écho', icone: '🎹', duree: 32, consigne: 'Retiens la suite de couleurs, puis refais-la. Plus tu réussis, plus elle s’allonge. Le plus de couleurs justes l’emporte, et le plus rapide à égalité.',
    manches: 2, formats: TOUS, synchro: true, perf: (r, d, id) => { const k = justes(r.suite, d.prive[id].suite); return k && k + 0.9 / (1 + r.t / 8000); },
    creer(s) {
      // La même suite pour tous : avec une suite plus courte, on ne pouvait pas dépasser quelqu'un qui en avait une longue.
      const prive = {}, suite = Array.from({ length: Math.round(Math.min(10, Math.max(3, niveau(s, (j) => record(j.profil, 'memoire', 5))))) }, () => Math.floor(Math.random() * 4));
      for (const j of s.joueurs) prive[j.id] = { suite };
      return { public: {}, prive };
    },
    lire: (r) => (Array.isArray(r.suite) && r.suite.length <= 12 && r.suite.every((x) => [0, 1, 2, 3].includes(x)) ? { suite: r.suite } : null),
    bot: (j, d) => ({ suite: Math.random() < 0.3 + trait(j, 'memoire') * 0.5 ? d.prive[j.id].suite : d.prive[j.id].suite.map((c, i, t) => (i === t.length >> 1 ? (c + 1) % 4 : c)) }),
    juger(s, d, reps) {
      const lignes = payer(s, 'memoire', reps, (j, r) => {
        const su = d.prive[j.id].suite, ok = r.suite.join() === su.join(), k = justes(r.suite, su), r0 = record(j.profil, 'memoire', 5);
        j.profil.records.memoire = { v: Math.min(10, Math.max(3, r0 + (ok ? (su.length >= r0 - 0.5 ? 1 : 0) : k < r0 ? -0.7 : 0))), n: 1 };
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
    auto: { apres: 25, agir(s, d) { if (d.public.accepte === null) s.repondre(d.public.victime, { accepte: false }); } },
    attend: (d, id) => (id === d.public.victime ? d.public.accepte === null : d.public.accepte === true),
    lire(r, d, id) {
      if (id === d.public.victime) return d.public.accepte === null && typeof r.accepte === 'boolean' ? { accepte: r.accepte } : null;
      return d.public.accepte && typeof r.bravo === 'boolean' ? { bravo: r.bravo } : null;
    },
    recu(s, d, id, rep) { if (typeof rep.accepte === 'boolean') d.public.accepte = rep.accepte; },
    botDelai: 12000,
    bot: (j, d) => (j.id === d.public.victime ? { accepte: Math.random() < trait(j, 'audace') } : { bravo: Math.random() < 0.75 }),
    juger(s, d, reps) {
      const v = s.joueur(d.public.victime), lignes = {};
      const votes = Object.entries(reps).filter(([id]) => +id !== v.id && id !== v.id).map(([, r]) => r.bravo);
      const oui = votes.filter(Boolean).length, bravo = d.public.accepte && oui * 2 >= votes.length;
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
    manches: 3, formats: TOUS, synchro: true, perf: (r, d) => (r.i === d.secret.i ? 1 + 1 / (1 + r.t / 4000) : 0),
    creer(s) {
      const [a, b] = hasard(INTRUS), inv = Math.random() < 0.5, n = 5 + Math.round(s.joueurs.reduce((t, j) => t + chance(j.profil, 'intrus'), 0) / s.joueurs.length * 2), i = Math.floor(Math.random() * n * n);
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
    nom: 'Dompteur', icone: '🎙️', duree: 26, consigne: 'Fais « aaah » dans le micro pour garder ton niveau dans la zone, qui monte et qui descend. Sans micro, fais-le au doigt.',
    manches: 1, formats: ['solo', 'duel', 'tous'], perf: (r) => r.p / 100,
    creer(s) {
      const prive = {};
      for (const j of s.joueurs) prive[j.id] = { cible: Math.round(Math.min(85, record(j.profil, 'voix', 40))) };
      return { public: { secondes: 9, phase: Math.random() * 6 }, prive };
    },
    lire(r) { const p = nombre(r.p, 0, 100); return p === null ? null : { p: Math.round(p) }; },
    botDelai: 9000, bot: (j, d) => ({ p: Math.round(Math.min(100, Math.max(0, d.prive[j.id].cible * (0.8 + trait(j, 'adresse') * 0.4) + bruit(25)))) }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => reps[b.id].p - reps[a.id].p).map((j) => j.id);
      const lignes = payer(s, 'voix', reps, (j, r) => { const c = d.prive[j.id].cible; noterRecord(j.profil, 'voix', r.p, c); return { ok: r.p >= c, texte: `${r.p} % du temps dans la zone (objectif ${c} %)`, bref: `${r.p} %` }; });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} a charmé la Bête` : 'Silence gênant' };
    },
  },

  couleur: {
    nom: 'Chasse à la couleur', icone: '🎨', duree: 32, consigne: 'Trouve un objet de la bonne couleur autour de toi et vise-le avec la caméra. Sans caméra, recompose la couleur de mémoire.',
    manches: 2, formats: TOUS, perf: (r) => (r.ok ? 1 + 1 / (1 + r.ms / 8000) : 0),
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
    nom: 'Boussole humaine', icone: '🧭', duree: 32, consigne: 'Tiens ton téléphone devant toi et tourne sur toi-même du bon nombre de degrés, sans repère. Dégage un peu la place. Sinon, tourne le cadran au doigt.',
    manches: 2, formats: TOUS, perf: (r, d) => 1 / (1 + Math.abs(r.deg - d.public.cible) / 30),
    creer(s) {
      const prive = {};
      for (const j of s.joueurs) prive[j.id] = { tolerance: Math.round(Math.min(80, Math.max(12, record(j.profil, 'boussole', 35)))) };
      return { public: { cible: hasard([90, 135, 180, 225, 270, 360]) }, prive };
    },
    lire(r) { const g = nombre(r.deg, 0, 2000); return g === null ? null : { deg: Math.round(g) }; },
    botDelai: 5000, bot: (j, d) => ({ deg: Math.max(0, Math.round(d.public.cible + bruit(90))) }),
    juger(s, d, reps) {
      const e = (id) => Math.abs(reps[id].deg - d.public.cible), ordre = s.joueurs.filter((j) => reps[j.id]).map((j) => j.id).sort((a, b) => e(a) - e(b));
      const lignes = payer(s, 'boussole', reps, (j, r) => { const t = d.prive[j.id].tolerance; noterRecord(j.profil, 'boussole', Math.min(120, e(j.id)), t); return { ok: e(j.id) <= t, texte: `${r.deg}°, à ${e(j.id)}° près (objectif ${t}°)`, bref: `${r.deg}° (écart ${e(j.id)}°)` }; });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length ? `${s.nom(ordre[0])} ne perd jamais le nord` : 'Tout le monde est perdu', rappel: { q: 'Tourner de', r: `${d.public.cible}°` }, revele: { degres: Object.fromEntries(ordre.map((i) => [i, reps[i].deg])) } };
    },
  },

  coffre: {
    nom: 'Coffre-fort', icone: '🔐', duree: 42, consigne: 'Tourne la molette, au doigt ou en penchant ton téléphone comme un volant. Plus c’est chaud, plus tu approches. Tiens la position pour ouvrir chacun des trois verrous.',
    manches: 1, formats: TOUS, synchro: true, perf: (r) => r.n / 3 + (r.n === 3 ? 1 / (1 + r.ms / 10000) : 0),
    creer(s) {
      const prive = {}, angles = combinaison(); // la même combinaison pour tous
      for (const j of s.joueurs) prive[j.id] = { angles, cible: Math.round(Math.min(34, Math.max(8, record(j.profil, 'coffre', 24)))) };
      return { public: { secondes: 34 }, prive };
    },
    lire(r) { const ms = nombre(r.ms, 0, 60000); return ms === null || ![0, 1, 2, 3].includes(r.n) ? null : { n: r.n, ms: Math.round(ms) }; },
    botDelai: 9000, bot: (j) => ({ n: Math.random() < 0.75 ? 3 : 2, ms: 14000 + Math.random() * 14000 }),
    juger(s, d, reps) {
      const ordre = s.joueurs.filter((j) => reps[j.id]).sort((a, b) => reps[b.id].n - reps[a.id].n || reps[a.id].ms - reps[b.id].ms).map((j) => j.id);
      const lignes = payer(s, 'coffre', reps, (j, r) => { const c = d.prive[j.id].cible, sec = r.n === 3 ? r.ms / 1000 : 36; noterRecord(j.profil, 'coffre', sec, c); return { ok: r.n === 3 && sec <= c * 1.1, texte: r.n === 3 ? `ouvert en ${secondes(r.ms)} (objectif ${Math.round(c * 1.1)} s)` : `${r.n} verrou${r.n > 1 ? 's' : ''} sur 3`, bref: r.n === 3 ? secondes(r.ms) : `${r.n} sur 3` }; });
      sacrer(lignes, ordre);
      return { lignes, titre: ordre.length && reps[ordre[0]].n === 3 ? `${s.nom(ordre[0])} a des doigts de cambrioleur` : 'Le coffre a tenu bon' };
    },
  },

  boss: {
    nom: 'La Bête attaque', icone: '👹', duree: 20, consigne: 'Tous ensemble contre la Bête ! Touche les yeux qui s’ouvrent sur ton téléphone avant qu’ils se ferment. Si vous videz sa barre de vie, tout le monde avance de 3 cases, 4 pour la meilleure frappe. Sinon, tout le monde recule d’une case.',
    collectif: true, synchro: true,
    creer(s) { const pv = Math.round(s.joueurs.reduce((t, j) => t + (j.bot ? 13 : record(j.profil, 'boss', 14)), 0) * 0.96); return { public: { secondes: 13, pv, max: pv }, prive: {}, coups: {} }; },
    lire(r) { const n = nombre(r.n, 0, 60); return n === null ? null : { n: Math.round(n) }; },
    geste(s, d, id, v) { const n = nombre(v.n, 0, 60); if (n === null) return; d.coups[id] = Math.max(d.coups[id] || 0, Math.round(n)); d.public.pv = Math.max(0, d.public.max - Object.values(d.coups).reduce((a, b) => a + b, 0)); return true; },
    recu(s, d, id, rep) { DEFIS.boss.geste(s, d, id, rep); },
    botGeste(s, d, j) { DEFIS.boss.geste(s, d, j.id, { n: (d.coups[j.id] || 0) + (Math.random() < 0.8 ? 1 : 2) }); },
    botDelai: 10500, bot: (j, d) => ({ n: d.coups[j.id] || 8 }),
    juger(s, d) {
      const ok = d.public.pv <= 0, lignes = {}, max = Math.max(1, ...Object.values(d.coups));
      for (const j of s.joueurs) { const n = d.coups[j.id] || 0; if (!j.bot && n) noterRecord(j.profil, 'boss', n, 14); lignes[j.id] = { neutre: true, ok, gain: ok ? (n === max ? 4 : 3) : -1, dernier: !ok, texte: `${n} coup${n > 1 ? 's' : ''} porté${n > 1 ? 's' : ''}${ok && n === max ? ', la meilleure frappe' : ''}` }; }
      return { lignes, titre: ok ? 'La Bête recule, vous avancez tous' : `Il lui restait ${d.public.pv} points de vie` };
    },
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
    creer(s) { const r = s.reserve('dessins'); return { public: { mot: r ? r.texte : s.inedit(DESSINS, () => 1, (x) => 'dessin ' + x), etape: 'dessin', ia: !!r }, prive: {} }; },
    lire(r, d, id, s) {
      if (d.public.etape === 'vote') return r.v !== id && d.public.dessins.some((x) => x.id === r.v) ? { v: r.v } : null;
      if (!Array.isArray(r.traits) || r.traits.length > 80) return null;
      let n = 0; const traits = [];
      for (const t of r.traits) { if (!t || !Array.isArray(t.p) || ![0, 1, 2, 3, 4].includes(t.c)) return null; n += t.p.length; if (n > 2400 || !t.p.every((x) => Number.isInteger(x) && x >= 0 && x <= 300)) return null; traits.push({ c: t.c, p: t.p }); }
      return { traits };
    },
    etape2(s, d, reps) {
      d.public.etape = 'vote';
      d.public.dessins = melanger(s.joueurs.filter((j) => reps[j.id] && reps[j.id].traits.length).map((j) => ({ id: j.id, traits: reps[j.id].traits })));
      return d.public.dessins.length > 1;
    },
    bot(j, d) {
      if (d.public.etape === 'vote') { const c = d.public.dessins.filter((x) => x.id !== j.id); return { v: hasard(c).id }; }
      // Un joueur IA dessine comme il peut : un bonhomme patate, jamais deux fois le même.
      const cercle = (x, y, r, k) => Array.from({ length: 26 }, (_, i) => { const a = i / 25 * 6.3, e = r * (1 + Math.sin(a * k) * 0.13); return [Math.round(x + Math.cos(a) * e), Math.round(y + Math.sin(a) * e)]; }).flat();
      const r = 45 + Math.random() * 30, k = 2 + Math.floor(Math.random() * 4), t = [{ c: 1 + Math.floor(Math.random() * 4), p: cercle(150, 130, r, k) }, { c: 0, p: cercle(130, 115, 7, 1) }, { c: 0, p: cercle(170, 115, 7, 1) }, { c: 0, p: [125, 150, 140, 160, 160, 160, 175, 150] }];
      for (let i = 0; i < 4; i++) { const x = 100 + i * 33; t.push({ c: 0, p: [x, Math.round(130 + r), x + Math.floor(Math.random() * 20) - 10, 260] }); }
      return { traits: t };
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
        const r = reps[j.id], juste = !!r && r.v === imp;
        lignes[j.id] = j.id === imp ? { neutre: true, ok: !pris, gain: pris ? 0 : 4, texte: pris ? 'démasqué' : 'a berné tout le monde' } : { neutre: true, ok: juste, gain: (pris ? 3 : 0) + (juste ? 1 : 0), texte: r && r.v ? 'a accusé ' + s.nom(r.v) : 'n’a pas voté' };
      }
      const i = s.joueur(imp); if (i) apprendre(i.profil, 'sincerite', pris ? 0.7 : 0.1);
      return { lignes, titre: `L’imposteur était ${s.nom(imp)}. Le mot : ${d.secret.mot}`, revele: { voix, imp } };
    },
  },
};
export { hasard, melanger, chance };
