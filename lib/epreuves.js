// Les cinq épreuves de la nuit, côté PC : ce qu'on envoie, ce qu'on accepte, le classement et les joueurs IA.
// Leurs règles et leur hasard sont dans public/epreuves.js, le même fichier que sur les écrans. Mode d'emploi d'un défi : lib/defis.js.
import { cote, record } from './memoire.js';
import { E, pecher, place, planifier, servir, voler } from './epreuves-robots.js';

const TEMPO = +process.env.PARTY_TEMPO || 1;
export const TOUS = ['tous', 'collectif', 'equipes', 'duel', 'solo'];
export const nombre = (x, a, b) => (typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, x)) : null), entier = (x, a, b) => { const n = nombre(x, a, b); return n === null ? null : Math.round(n); };
export const graine = () => 1 + Math.floor(Math.random() * 1e9), mots = (n, un) => `${n} ${un}${n > 1 ? 's' : ''}`, secondes = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
export const adresse = (j) => j.profil.traits.adresse.v, instant = (s, d) => { const t = (Date.now() - s.debutDefi) / 1000 / TEMPO; return s.debutDefi > 0 && t >= 0 && t < 200 ? t : d.horloge || 0; };
const scene = (film, t) => film[Math.min(film.length - 1, Math.max(0, Math.floor(t / 100)))];
// À points égaux, le premier arrivé à ce score passe devant.
export const auScore = (r) => (r.n > 0 ? r.n + 0.9 / (1 + r.ms / 1000) : 0);

// outils : ce que lib/defis.js partage avec toutes ses familles.
export const preparateur = ({ palier }) =>
  // `perte` : la part des points qu'une main moyenne perd à chaque palier (outils/epreuves-mesures.js) ; l'objectif de chacun baisse d'autant.
  (s, cle, defaut, perte, secondes, plus, facteur = 1) => { const p = palier(s), prive = {}, c = s.defi && s.defi.social ? cle + 'Tele' : cle; for (const j of s.joueurs) prive[j.id] = { cible: Math.max(5, Math.round(record(j.profil, c, defaut) * facteur * (1 - perte * p))) }; return { public: { secondes, graine: graine(), palier: p, ...plus }, prive }; };
export function epreuves({ palier, compteur }) {
  const preparer = preparateur({ palier });
  const D = {
    ile: {
      nom: 'L’île au trésor', icone: '🏝️', duree: 44, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement',
      consigne: 'Penche ton téléphone pour marcher, secoue pour creuser là où ton radar brille. Une pièce vaut 10 points, un coffre 20. Un point rouge qui tremble, c’est un baril : il coûte 10 points et t’assomme. À mi-temps, un grand coffre à 40 points apparaît pour tout le monde.',
      monte: 'Il y a plus de barils de poudre sous le sable.', perf: auScore,
      creer(s) { const seul = [1, 1.6, 1.4, 1.2, 1.1][s.joueurs.length] || 1; /* moins on est, plus il reste à trouver : l’objectif suit */ return { ...preparer(s, 'ile', 65, 0.08, 42, { rangs: Object.fromEntries(s.joueurs.map((j, i) => [j.id, i])), pris: {}, points: {} }, seul), quand: {}, vu: {}, bots: {}, horloge: 0 }; },
      carte: (d) => (d.I ||= E.ile(d.public.graine, Object.keys(d.public.rangs).length, d.public.palier)),
      // Le PC tranche : une cachette est au premier dont le trou est fini.
      deterrer(d, id, i, t) {
        const o = E.enterres(D.ile.carte(d), d.public.pris, t + 0.4).find((x) => x.i === i); if (!o) return false;
        const p = d.public.points; d.public.pris[i] = id; p[id] = Math.max(0, (p[id] || 0) + E.ENFOUIS[o.quoi].points); if (E.ENFOUIS[o.quoi].points > 0) d.quand[id] = Math.round(t * 1000); return true;
      },
      geste(s, d, id, v) { const t = instant(s, d); if (!Number.isInteger(v.i) || t - (d.vu[id] ?? -9) < 0.35) return; if (D.ile.deterrer(d, id, v.i, t)) { d.vu[id] = t; return true; } },
      botGeste(s, d, j) {
        const t = instant(s, d), n = Object.keys(d.public.rangs).length, I = D.ile.carte(d); let b = d.bots[j.id];
        if (!b) { const [x, y] = E.depart(d.public.rangs[j.id], n); b = d.bots[j.id] = { a: adresse(j), x, y }; planifier(b, I, d.public.pris, t); return; }
        if (t < (b.sonne || 0)) return;
        if (b.cible && b.cible.i in d.public.pris) return planifier(b, I, d.public.pris, t); // quelqu'un l'a eu avant
        if (!b.cible || t >= b.t2) { const o = b.cible; if (o && D.ile.deterrer(d, j.id, o.i, t) && o.quoi === 'baril') { b.x = o.x; b.y = o.y; b.cible = null; b.sonne = t + E.ILE.sonne; return; } planifier(b, I, d.public.pris, t); }
        else if (t >= E.ILE.grandA && b.grand === undefined && !(-1 in d.public.pris)) planifier(b, I, d.public.pris, t);
      },
      lire: (r, d, id) => ({ n: d.public.points[id] || 0, ms: d.quand[id] || 0 }), bot: () => ({ fini: true }),
      juger(s, d, reps) {
        const de = (id, q) => Object.keys(d.public.pris).filter((i) => d.public.pris[i] === id && (i === '-1' ? 'grand' : D.ile.carte(d).caches[i].quoi) === q).length;
        const as = s.joueurs.find((j) => d.public.pris['-1'] === j.id), bilan = (id) => [[de(id, 'piece'), 'pièce'], [de(id, 'coffre'), 'coffre'], [de(id, 'baril'), 'baril']].filter(([n]) => n).map(([n, m]) => mots(n, m)).concat(de(id, 'grand') ? ['le grand coffre'] : []);
        for (const j of s.joueurs) if (reps[j.id]) Object.assign(reps[j.id], { id: j.id });
        const res = compteur(s, d, reps, 'ile', (r) => r.n, (v, r) => [mots(v, 'point'), ...bilan(r.id)].join(', '), (n, v) => `${n} vide l’île : ${v} points`, 'L’île garde ses trésors', auScore, (r) => mots(r.n, 'point'));
        return { ...res, rappel: { q: 'Le grand coffre', r: as ? `pour ${as.nom}` : 'resté sous le sable' } };
      },
    },

    peche: {
      nom: 'Nuit de pêche', icone: '🎣', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', surTelephone: true, // le bouchon se surveille de près ; la télé montre toute la jetée
      consigne: 'Quand ton bouchon plonge, relève le téléphone d’un coup sec, puis tourne le doigt sur le moulinet. Petit poisson 10 points, moyen 20, gros 40. Lâche tout quand le gros se débat. Et laisse passer la méduse électrique : elle coûte 20 points.',
      monte: (p) => (p >= 1.5 ? 'Les poissons lâchent plus vite l’hameçon, et les méduses sont plus nombreuses.' : 'Les poissons lâchent plus vite l’hameçon.'), perf: auScore,
      creer: (s) => preparer(s, 'peche', 80, 0.12, 40),
      lire(r) { const n = entier(r.n, 0, 900), k = entier(r.k, 0, 40), ms = entier(r.ms, 0, 40000); return n === null || k === null || ms === null ? null : { n, k, ms }; },
      bot: (j, d) => pecher(d.public.graine, d.public.palier, d.public.secondes, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'peche', (r) => r.n, (v, r) => `${mots(v, 'point')}, ${mots(r.k, 'poisson')}` + (r.k ? `, le dernier à ${secondes(r.ms)}` : ''), (n, v) => `${n} remplit son seau : ${v} points`, 'Les poissons rient encore', auScore, (r) => mots(r.n, 'point')),
    },

    biere: {
      nom: 'La pression parfaite', icone: '🍺', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', surTelephone: true, // le téléphone est le verre
      consigne: 'Ton téléphone est le verre. Garde le doigt posé pour verser, penche pour éviter la mousse, redresse avant que ça déborde, et sers pile au trait. Un verre parfait vaut 30 points, renverser en coûte 10.',
      monte: 'La tireuse coule plus fort.', perf: auScore,
      creer: (s) => preparer(s, 'biere', 180, 0, 40),
      lire(r) { const n = entier(r.n, 0, 720), v = entier(r.v, 0, 24), ms = entier(r.ms, 0, 40000); return n === null || v === null || ms === null || n > v * 30 ? null : { n, v, ms }; },
      bot: (j, d) => servir(d.public.graine, d.public.palier, d.public.secondes, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'biere', (r) => r.n, (v, r) => `${mots(v, 'point')} en ${mots(r.v, 'verre')}` + (r.v ? `, ${Math.round(v / r.v)} par verre` : ''), (n, v) => `${n} a la main du patron : ${v} points`, 'Que de la mousse', auScore, (r) => mots(r.n, 'point')),
    },

    ballon: {
      nom: 'Les montgolfières', icone: '🎈', duree: 32, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'micro',
      consigne: 'Souffle ou fais « ouuuh » pour monter, tais-toi pour descendre. Une pièce vaut 5 points, un rubis 15 mais il se cache entre deux orages, et un éclair en coûte 10. Sans micro, garde le doigt posé.',
      monte: 'Le vent pousse plus fort, et les nuages se resserrent.', perf: auScore,
      creer: (s) => preparer(s, 'ballon', 95, 0.08, 30),
      lire(r) { const n = entier(r.n, 0, 600), c = entier(r.c, 0, 40), k = entier(r.r, 0, 40), ms = entier(r.ms, 0, 30000); return n === null || c === null || k === null || ms === null ? null : { n, c, r: k, ms }; },
      bot: (j, d) => voler(d.public.graine, d.public.palier, d.public.secondes, adresse(j), { prudent: 1 - j.profil.traits.audace.v }),
      juger: (s, d, reps) => compteur(s, d, reps, 'ballon', (r) => r.n, (v, r) => [mots(v, 'point'), r.r ? `${r.r} rubis` : '', r.c ? mots(r.c, 'éclair') : 'aucun éclair'].filter(Boolean).join(', '), (n, v) => `${n} plane au-dessus de tous : ${v} points`, 'Tout le monde est resté au sol', auScore, (r) => mots(r.n, 'point')),
    },

    gobelets: {
      nom: 'Le bonneteau', icone: '🎩', duree: (d) => d.secret.fin + 8, manches: 3, formats: TOUS, synchro: true,
      consigne: 'Une perle se cache sous un gobelet. Suis-la des yeux pendant qu’on les mélange, puis touche le bon. À égalité, le plus rapide passe devant.',
      consigneTele: 'Une perle se cache sous un gobelet. Suis-la des yeux sur la télé pendant qu’on les mélange, puis touche la bonne lettre sur ton téléphone. À égalité, le plus rapide passe devant.',
      monte: (p) => (p >= 1.5 ? 'Des mains deux fois plus rapides qu’au début, et bien plus d’échanges.' : 'Un gobelet de plus, et ça va nettement plus vite.'), perf: (r, d) => (r.c === d.secret.bonne ? 1 + 1 / (1 + Math.max(0, r.t - d.secret.fin * 1000) / 3000) : 0),
      creer(s) { const g = graine(), p = palier(s), G = E.gobelets(g, p); return { public: { graine: g, palier: p }, prive: {}, secret: { bonne: G.bonne, n: G.n, fin: G.fin } }; },
      lire: (r, d) => (Number.isInteger(r.c) && r.c >= 0 && r.c < d.secret.n ? { c: r.c } : null),
      bot(j, d) { const { bonne, n } = d.secret; return { c: Math.random() < 0.5 + 0.45 * j.profil.traits.memoire.v - 0.11 * d.public.palier ? bonne : (bonne + 1 + Math.floor(Math.random() * (n - 1))) % n }; },
      juger(s, d, reps) {
        const { bonne, fin } = d.secret, L = 'ABCDE', lignes = {}, delai = (r) => Math.max(0, r.t - fin * 1000), bons = s.joueurs.filter((j) => reps[j.id] && reps[j.id].c === bonne).sort((a, b) => reps[a.id].t - reps[b.id].t);
        for (const j of s.joueurs) {
          const r = reps[j.id], ok = !!r && r.c === bonne; lignes[j.id] = !r ? { ok: false, gain: 0, texte: 'pas de réponse' } : { ok, gain: ok ? cote(j.profil, 'gobelets') : 0, texte: ok ? `la perle, en ${secondes(delai(r))}` : `raté, gobelet ${L[r.c]} vide`, bref: ok ? `✓ ${secondes(delai(r))}` : `✗ ${L[r.c]}` };
          if (r) { const t = j.profil.traits.memoire; t.v += ((ok ? 0.8 : 0.3) - t.v) * 0.05; }
        }
        return { lignes, titre: bons.length ? `La perle était sous le ${L[bonne]}` : `Personne n’a suivi : c’était le ${L[bonne]}`, revele: { c: bonne }, rappel: { q: 'La perle était sous le gobelet', r: L[bonne] } };
      },
    },
  };
  return D;
}

// Ce que la télé voit faire aux joueurs IA (lib/gestes.js). Leur partie est jouée d'avance, sauf sur l'île, où elle se dispute en direct.
export const film = { geste: (r, d, id, t) => scene(r.film, t) };
export const GESTES_EPREUVES = {
  peche: film, biere: film, ballon: film,
  ile: { geste(r, d, id, t) { const b = d.bots[id]; return b ? place(b, t / 1000).map((x) => Math.round(x * 100) / 100) : null; } },
  gobelets: { duree: (r, d, id) => d.secret.fin * 1000 + 500 + ((typeof id === 'number' ? id : String(id).length * 7 + String(id).charCodeAt(String(id).length - 1)) * 379) % 1900 },
};
