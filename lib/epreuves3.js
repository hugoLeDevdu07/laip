// La troisième série d'épreuves, côté PC : La photo de classe, Le bal des momies, La pièce montée, Le vol de poules, Midi pile.
// Ce qu'on envoie, ce qu'on accepte, le classement et les joueurs IA. Règles et hasard : public/epreuves3.js. Mode d'emploi d'un défi : lib/defis.js.
import { noterRecord, record } from './memoire.js';
import { E, courirRobot, danser, degainer, monter, photographier } from './epreuves3-robots.js';
import { TOUS, adresse, auScore, entier, film, instant, mots } from './epreuves.js';

const rondi = (x) => Math.round(x * 100) / 100, centiemes = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';
const rangs = (s) => { const t = s.joueurs.map((j) => j.id); for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return Object.fromEntries(t.map((id, i) => [id, i])); }; // tirés au sort : aucune place n'est meilleure
// Des nombres entiers dans leurs bornes, ou rien du tout. bornes : { nom: maximum }.
const lireTout = (r, bornes) => { const x = {}; for (const k in bornes) { x[k] = entier(r[k], 0, bornes[k]); if (x[k] === null) return null; } return x; };

export function epreuves3({ compteur, preparer }) {
  const D = {
    photo: {
      nom: 'La photo de classe', icone: '📸', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true,
      consigne: 'Touche l’écran pour prendre la photo quand toute la classe regarde l’objectif. Chaque élève qui regarde vaut 1 point, et une photo parfaite 10 de plus. Tu n’as que huit photos : attends le bon moment.',
      consigneTele: 'La classe est sur la télé, ton téléphone est l’appareil photo. Touche-le quand tout le monde regarde l’objectif. Chaque élève qui regarde vaut 1 point, et une photo parfaite 10 de plus. Tu n’as que huit photos : attends le bon moment.',
      monte: 'Il y a un élève de plus, et ils tiennent encore moins en place.', perf: auScore,
      creer: (s) => preparer(s, 'photo', 88, 0.03, 40),
      lire(r) { const x = lireTout(r, { n: E.PHOTO.film * 19, k: E.PHOTO.film, p: E.PHOTO.film, ms: 40000 }); return !x || x.p > x.k || x.n > x.k * 9 + x.p * E.PHOTO.parfait ? null : x; },
      bot: (j, d) => photographier(d.public.graine, d.public.palier, d.public.secondes, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'photo', (r) => r.n, (v, r) => `${mots(v, 'point')}, ${r.p ? mots(r.p, 'photo') + ' parfaite' + (r.p > 1 ? 's' : '') : 'aucune photo parfaite'} sur ${r.k}`, (n, v) => `${n} a l’œil du photographe : ${v} points`, 'Toutes les photos sont floues', auScore, (r) => mots(r.n, 'point')),
    },

    bal: {
      nom: 'Le bal des momies', icone: '🕺', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', mouvement: true, surTelephone: true, // danser avec le doigt n'aurait pas de sens
      consigne: 'Le téléphone en main, danse tant que la musique joue : chaque seconde rapporte. Quand elle s’arrête, ne bouge plus d’un poil. Plus tu te figes vite, plus tu gagnes. Le gardien t’attrape si tu bouges : 20 points de moins. Et méfie-toi quand le disque ralentit : il peut repartir.',
      monte: 'La musique s’arrête plus souvent, et le disque te joue plus de tours.', perf: auScore,
      creer: (s) => preparer(s, 'bal', 125, 0.05, 40),
      lire(r) { const x = lireTout(r, { n: 600, b: 14, c: 14, ms: 41000 }); return !x || x.n > 41 * E.BAL.danse + x.b * E.BAL.prime[1] ? null : x; },
      bot: (j, d) => danser(d.public.graine, d.public.palier, d.public.secondes, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'bal', (r) => r.n, (v, r) => `${mots(v, 'point')}, ${mots(r.b, 'statue')}, ${r.c ? `attrapé ${r.c} fois` : 'jamais attrapé'}`, (n, v) => `${n} enflamme le musée : ${v} points`, 'Les momies sont restées couchées', auScore, (r) => mots(r.n, 'point')),
    },

    gateau: {
      nom: 'La pièce montée', icone: '🎂', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, surTelephone: true,
      consigne: 'Touche l’écran pour lâcher l’étage quand il passe au-dessus du gâteau. Ce qui dépasse tombe, et la suite devient plus étroite. Posé pile au milieu, il vaut 10 points au lieu de 5. À côté, il s’écrase et emporte les deux étages du dessus.',
      monte: 'Les étages se balancent plus vite.', perf: auScore,
      creer: (s) => preparer(s, 'gateau', 105, 0.02, 40),
      lire(r) { const x = lireTout(r, { n: 800, e: 80, p: 80, r: 60, ms: 41000 }); return !x || x.n > x.e * 10 ? null : x; },
      bot: (j, d) => monter(d.public.graine, d.public.palier, d.public.secondes, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'gateau', (r) => r.n, (v, r) => [mots(v, 'point'), mots(r.e, 'étage'), r.p ? `${r.p} fois pile` : '', r.r ? `${mots(r.r, 'étage')} par terre` : ''].filter(Boolean).join(', '), (n, v) => `${n} touche le plafond : ${v} points`, 'Les invités n’auront pas de dessert', auScore, (r) => `${mots(r.e, 'étage')}, ${mots(r.n, 'point')}`),
    },

    poules: {
      nom: 'Le vol de poules', icone: '🐔', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, surTelephone: true, partage: true,
      consigne: 'Dirige-toi avec le joystick. Touche une poule pour l’attraper, trois au plus, et ramène-la dans ton enclos. Tu peux aussi voler celles des autres. Fonce dans un voleur : il lâche tout ! À la fin, chaque poule dans ton enclos vaut 1 point, et la poule d’or 3.',
      monte: 'Les poules courent plus vite.', perf: auScore,
      creer(s) {
        const n = s.joueurs.length, prive = {}, g = 1 + Math.floor(Math.random() * 1e9), R = rangs(s), p = preparer(s, 'poules', 1, 0, 40).public, F = E.cour(g, n, p.palier); for (const j of s.joueurs) prive[j.id] = { cible: Math.max(2, Math.round(record(j.profil, 'poules', 1) * D.poules.total(F) / n)) }; // l'objectif est une part des poules : 1 est une part égale
        return { public: { ...p, graine: g, rangs: R, poules: F.poules }, prive, F, bots: {}, horloge: 0 };
      },
      total: (F) => F.poules.length - 1 + E.COURSE.valeur,
      // Chaque pas passe par le PC, qui tient la cour : à qui est chaque poule, qui percute qui. Il renvoie le pas et ce qui vient de changer, sept nombres par changement.
      recoit(s, d, id, v) {
        const t = instant(s, d), g = d.public.rangs[id], a = d.F.ou[g], z = E.COURSE; let x = E.borne(v[0], 0, z.L), y = E.borne(v[1], 0, z.H); if (g === undefined || t > d.public.secondes + 0.25) return null;
        if (a) { const e = Math.hypot(x - a[0], y - a[1]), max = z.vitesse * 1.3 * (t - a[2]) + 4; if (e > max) { x = a[0] + (x - a[0]) * max / e; y = a[1] + (y - a[1]) * max / e; } } // personne ne traverse la cour d'un bond
        return [rondi(x), rondi(y), v[2] < 0 ? -1 : 1, ...d.F.bouger(g, x, y, t).flat().map(rondi)];
      },
      lire: (r, d, id) => ({ n: d.F.score(d.public.rangs[id]), ms: d.F.ms[d.public.rangs[id]] || 0 }), bot: () => ({ fini: true }),
      juger(s, d, reps) {
        const or = d.F.poules[0], roi = or[0] === 2 ? s.joueurs.find((j) => d.public.rangs[j.id] === or[1]) : null, part = D.poules.total(d.F) / s.joueurs.length;
        for (const j of s.joueurs) if (reps[j.id]) { reps[j.id].n = d.F.score(d.public.rangs[j.id]); reps[j.id].or = roi === j; if (!d.public.palier) noterRecord(j.profil, 'poules', reps[j.id].n / part, 1); } // le compte final, une fois la cour fermée
        const v = Object.create(d, { public: { value: { ...d.public, palier: d.public.palier || 1 } } }), res = compteur(s, v, reps, 'poules', (r) => r.n, (n, r) => mots(n, 'point') + (r.or ? ', avec la poule d’or' : ''), (n, x) => `${n} vide les poulaillers : ${mots(x, 'point')}`, 'Les poules ont gagné', auScore, (r) => mots(r.n, 'point'));
        return { ...res, rappel: { q: 'La poule d’or', r: roi ? `chez ${roi.nom}` : 'court encore' } };
      },
    },

    degaine: {
      nom: 'Midi pile', icone: '🤠', duree: 46, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', mouvement: true, surTelephone: true,
      consigne: 'Garde ton téléphone pointé vers le sol, comme un pistolet à eau dans son étui. Dès que tu lis « FEU », et seulement « FEU », relève-le à l’horizontale. Plus tu es rapide, plus tu marques, jusqu’à 20 points. Dégainer sur un autre mot en coûte 10. Le dernier duel compte double.',
      monte: 'Les faux mots s’enchaînent plus vite.', perf: (r) => (r.n > 0 ? r.n + 0.9 / (1 + r.ms / Math.max(1, r.b) / 1000) : 0), // à points égaux, le plus rapide en moyenne
      creer(s) { const d = preparer(s, 'degaine', 62, 0.03, 40), l = E.duels(d.public.graine, d.public.palier); d.public.secondes = Math.ceil(l[l.length - 1].fin * 10) / 10; return d; },
      lire(r) { const x = lireTout(r, { n: (E.MIDI.duels + 1) * E.MIDI.max, b: E.MIDI.duels, f: E.MIDI.duels, m: 2000, ms: 9000 }); return !x || x.b + x.f > E.MIDI.duels || x.n > (x.b + 1) * E.MIDI.max ? null : x; },
      bot: (j, d) => degainer(d.public.graine, d.public.palier, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'degaine', (r) => r.n, (v, r) => [mots(v, 'point'), r.b ? `meilleur tir en ${centiemes(r.m)}` : 'aucun tir', r.f ? mots(r.f, 'faux départ') : ''].filter(Boolean).join(', '), (n, v) => `${n} dégaine plus vite que son ombre : ${v} points`, 'Tout le monde est trempé', D.degaine.perf, (r) => mots(r.n, 'point')),
    },
  };
  return D;
}

// Ce que la télé voit faire aux joueurs IA (lib/gestes.js).
export const GESTES_EPREUVES3 = {
  photo: film, bal: film, gateau: film, degaine: film,
  // Dans la cour, le robot court ici, et son pas passe par recoit comme celui d'un téléphone.
  poules: { geste(r, d, id, t, fin, D, arene) {
    const s = t / 1000, g = d.public.rangs[id]; let b = d.bots[id]; if (!b) { const j = arene.joueurs.find((q) => q.id === id); b = d.bots[id] = { a: j ? adresse(j) : 0.5, ...E.nid(g, d.F.n), t: s }; }
    const dt = Math.min(0.4, s - b.t); b.t = s; b.sonne = d.F.sonne[g] || 0; if (dt > 0) courirRobot(b, d.F, g, s, dt, d.public.graine, d.public.palier); return D.recoit(arene, d, id, [b.x, b.y, b.sens || 1]);
  } },
};
