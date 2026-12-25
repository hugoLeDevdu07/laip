// La deuxième série d'épreuves, côté PC : Le stand de tir, La crêpe volante, La liane, Les moutons, Le grand barbouillage.
// Ce qu'on envoie, ce qu'on accepte, le classement et les joueurs IA. Règles et hasard : public/epreuves2.js. Mode d'emploi d'un défi : lib/defis.js.
import { cote, noterRecord, record } from './memoire.js';
import { E, compterMoutons, crepes, mire, roulerRobot, sauter, toucher, viser } from './epreuves2-robots.js';
import { TOUS, adresse, auScore, entier, film, graine, instant, mots, secondes } from './epreuves.js';

const melanger = (t) => { for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; }, rondi = (x) => Math.round(x * 100) / 100;
const rangs = (s) => Object.fromEntries(melanger(s.joueurs.map((j) => j.id)).map((id, i) => [id, i])); // tirés au sort : aucune place n'est meilleure
const NOMS = [['canard', 'canard'], ['assiette', 'assiette'], ['mouffette', 'mouffette']];

export function epreuves2({ palier, compteur, preparer }) {
  const D = {
    tir: {
      nom: 'Le stand de tir', icone: '🦆', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', surTelephone: true, calme: 140,
      consigne: 'Ton téléphone est la carabine : vise en le pointant, touche l’écran pour tirer. Un canard vaut 10 points, une assiette en l’air 20, le canard d’or 40, et c’est au premier qui le touche. Laisse les mouffettes tranquilles : 15 points de moins, et ça pue dans ta lunette.',
      monte: 'Tout défile plus vite, et il y a plus de mouffettes.', perf: auScore,
      creer: (s) => ({ ...preparer(s, 'tir', 165, 0.03, 40, { rangs: rangs(s), tombes: {}, points: {} }, 0.62 + 1.4 / s.joueurs.length), quand: {}, vu: {}, eu: {}, bots: {}, horloge: 0 }), // plus on est, plus on se dispute les cibles : l'objectif suit
      stand: (d) => (d.G ||= E.galerie(d.public.graine, Object.keys(d.public.rangs).length, d.public.palier)),
      // Le PC tranche : une cible est au premier qui la touche. Il accepte un petit décalage d'horloge.
      abattre(d, id, i, t) {
        const p = d.public, c = [0, 0.35, -0.35, 0.7, -0.7].map((e) => E.cibles(D.tir.stand(d), Math.max(0, t + e)).find((x) => x.i === i)).find(Boolean); if (!c || !E.debout(p.tombes, c, t)) return false;
        for (const k in p.tombes) if (+k < 5000 && t - p.tombes[k][1] > E.TIR.releve + 1) delete p.tombes[k]; // relevés depuis longtemps
        const x = E.CIBLES[c.quoi]; p.tombes[i] = [id, rondi(t)]; p.points[id] = Math.max(0, (p.points[id] || 0) + x); const eu = (d.eu[id] ||= {}); eu[c.quoi] = (eu[c.quoi] || 0) + 1; if (x > 0) d.quand[id] = Math.round(t * 1000); return true;
      },
      geste(s, d, id, v) { const t = instant(s, d); if (!Number.isInteger(v.i) || t - (d.vu[id] ?? -9) < E.TIR.recharge * 0.7) return; d.vu[id] = t; return D.tir.abattre(d, id, v.i, t); },
      botGeste(s, d, j) {
        const t = instant(s, d), G = D.tir.stand(d); let b = d.bots[j.id]; if (!b) { b = d.bots[j.id] = { a: adresse(j), x: 80, y: 45, tirs: 0 }; viser(b, G, d.public.tombes, t); return; }
        if (t < b.tir) return; const c = b.cible; if (c) { b.x = c.x; b.y = c.y; b.tirs++; if (toucher(b) && D.tir.abattre(d, j.id, c.i, t) && c.quoi === 'mouffette') { b.cible = null; b.tir = t + E.TIR.pue; return; } } viser(b, G, d.public.tombes, t);
      },
      lire: (r, d, id) => ({ n: d.public.points[id] || 0, ms: d.quand[id] || 0 }), bot: () => ({ fini: true }),
      juger(s, d, reps) {
        const or = Object.keys(d.eu).filter((id) => d.eu[id].or).sort((a, b) => d.eu[b].or - d.eu[a].or), roi = s.joueurs.find((j) => String(j.id) === or[0]); for (const j of s.joueurs) if (reps[j.id]) reps[j.id].id = j.id;
        const res = compteur(s, d, reps, 'tir', (r) => r.n, (v, r) => { const e = d.eu[r.id] || {}; return [mots(v, 'point'), ...NOMS.filter(([k]) => e[k]).map(([k, m]) => mots(e[k], m)), ...(e.or ? [e.or > 1 ? `${e.or} canards d’or` : 'le canard d’or'] : [])].join(', '); }, (n, v) => `${n} vide la baraque : ${v} points`, 'Les canards rigolent', auScore, (r) => mots(r.n, 'point'));
        return { ...res, rappel: { q: 'Canards d’or', r: roi ? `${roi.nom} en a eu ${d.eu[roi.id].or}` : 'aucun n’est tombé' } };
      },
    },

    crepe: {
      nom: 'La crêpe volante', icone: '🥞', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', surTelephone: true, // le téléphone est la poêle
      consigne: 'Ton téléphone est la poêle. Quand la crêpe est dorée, lance-la d’un coup sec vers le haut, puis penche pour la rattraper sur son ombre. Les deux faces dorées, elle file dans l’assiette et tu marques ses points. Si elle tombe par terre, elle ne vaut plus rien. Plus tu lances fort, plus ça rapporte, mais plus elle retombe loin.',
      monte: 'Les crêpes partent plus de travers, et la poêle est plus petite.', perf: auScore,
      creer: (s) => preparer(s, 'crepe', 130, 0.05, 40),
      lire(r) { const n = entier(r.n, 0, 500), k = entier(r.k, 0, 16), p = entier(r.r, 0, 40), ms = entier(r.ms, 0, 40000); return n === null || k === null || p === null || ms === null || n > k * 44 ? null : { n, k, r: p, ms }; },
      bot: (j, d) => crepes(d.public.graine, d.public.palier, d.public.secondes, adresse(j), { audace: j.profil.traits.audace.v }),
      juger: (s, d, reps) => compteur(s, d, reps, 'crepe', (r) => r.n, (v, r) => [mots(v, 'point'), mots(r.k, 'crêpe'), r.r ? `${r.r} par terre` : 'aucune par terre'].join(', '), (n, v) => `${n} fait sauter la crêpe : ${v} points`, 'Le chien a tout mangé', auScore, (r) => mots(r.n, 'point')),
    },

    liane: {
      nom: 'La liane', icone: '🐒', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, essai: 'mouvement', mouvement: true, // jamais au doigt : proposée seulement si tous les téléphones sentent le mouvement
      surTelephone: true,
      consigne: 'Deux singes font tourner une liane. Lève ton téléphone d’un coup sec pour sauter quand elle passe sous tes pieds. Attention, elle accélère et elle ralentit. Un saut réussi vaut 5 points, 8 si tu sautes pile au bon moment. Fauché, tu perds 10 points, puis tu as le temps de te relever : le passage suivant ne te coûte rien. À la fin, tout compte double.',
      monte: 'Les singes tournent encore plus vite.', perf: auScore,
      creer: (s) => preparer(s, 'liane', 170, 0.02, 40),
      lire(r) { const n = entier(r.n, 0, 900), b = entier(r.b, 0, 90), p = entier(r.p, 0, 90), c = entier(r.c, 0, 60), ms = entier(r.ms, 0, 40000); return n === null || b === null || p === null || c === null || ms === null || p > b || n > b * 16 ? null : { n, b, p, c, ms }; },
      bot: (j, d) => sauter(d.public.graine, d.public.palier, d.public.secondes, adresse(j)),
      juger: (s, d, reps) => compteur(s, d, reps, 'liane', (r) => r.n, (v, r) => [mots(v, 'point'), mots(r.b, 'saut'), r.p ? `dont ${r.p} pile` : '', r.c ? mots(r.c, 'gamelle') : 'aucune gamelle'].filter(Boolean).join(', '), (n, v) => `${n} saute mieux qu’un singe : ${v} points`, 'Tout le monde est par terre', auScore, (r) => mots(r.n, 'point')),
    },

    moutons: {
      nom: 'Combien de moutons ?', icone: '🐑', duree: (d) => d.secret.fin + 8, manches: 3, formats: TOUS, synchro: true,
      consigne: 'Compte les moutons blancs qui sautent la barrière. Ni les noirs, ni les loups déguisés ne comptent. Touche l’écran à chaque mouton, corrige si tu t’es trompé, puis valide. Le plus près du compte gagne, puis le plus rapide.',
      consigneTele: 'Compte les moutons blancs qui sautent la barrière sur la télé. Ni les noirs, ni les loups déguisés ne comptent. Touche ton téléphone à chaque mouton, corrige si tu t’es trompé, puis valide. Le plus près du compte gagne, puis le plus rapide.',
      monte: (p) => (p >= 1.5 ? 'Encore plus vite, avec plus de loups et plus de peureux.' : 'Bien plus vite. Certains moutons ont peur : ils font demi-tour devant la barrière. Ceux-là ne comptent pas.'),
      perf: (r, d) => { const e = Math.abs(r.n - d.secret.bon); return e > 12 ? 0 : 13 - e + 0.9 / (1 + Math.max(0, r.t - d.secret.fin * 1000) / 3000); },
      creer(s) { const g = graine(), p = palier(s), T = E.troupeau(g, p); return { public: { graine: g, palier: p }, prive: {}, secret: { bon: T.bon, fin: T.fin } }; },
      lire(r) { const n = entier(r.n, 0, 99); return n === null ? null : { n }; },
      bot: (j, d) => ({ n: compterMoutons({ bon: d.secret.bon }, 0.5 * adresse(j) + 0.5 * j.profil.traits.memoire.v, d.public.palier) }),
      juger(s, d, reps) {
        const { bon, fin } = d.secret, lignes = {}, marge = Math.round(d.public.palier + 0.5), delai = (r) => Math.max(0, r.t - fin * 1000), e = (r) => Math.abs(r.n - bon); let mieux = null;
        for (const j of s.joueurs) {
          const r = reps[j.id]; if (!r) { lignes[j.id] = { ok: false, gain: 0, texte: 'pas de réponse' }; continue; } const x = e(r), ok = x <= marge, t = j.profil.traits.memoire; t.v += ((ok ? 0.8 : 0.3) - t.v) * 0.05; if (!mieux || D.moutons.perf(r, d) > D.moutons.perf(reps[mieux.id], d)) mieux = j;
          lignes[j.id] = { ok, gain: ok ? cote(j.profil, 'moutons') : 0, texte: x ? `${r.n}, soit ${mots(x, 'mouton')} ${r.n > bon ? 'de trop' : 'oublié' + (x > 1 ? 's' : '')}` : `${r.n}, pile, en ${secondes(delai(r))}`, bref: x ? `${r.n}` : `✓ ${r.n}` };
        }
        return { lignes, titre: mieux && e(reps[mieux.id]) <= 12 ? `${bon} moutons blancs, ${mieux.nom} ${e(reps[mieux.id]) ? 'est au plus près' : 'a tout compté'}` : `Il y en avait ${bon} : tout le monde s’est endormi`, revele: { n: bon }, rappel: { q: 'Moutons blancs', r: String(bon) } };
      },
    },

    peinture: {
      nom: 'Le grand barbouillage', icone: '🎨', duree: 42, manches: 1, formats: TOUS, synchro: true, chrono: true, surTelephone: true, partage: true,
      consigne: 'Ton rouleau avance tout seul : dirige-le avec le joystick. Peins le plus de carreaux, repasse sur ceux des autres. Fais le tour d’une zone et ferme la boucle : tout l’intérieur est à toi. Le bouton Boost fonce, mais ton trait devient tout fin.',
      monte: 'Les rouleaux avancent plus vite.', perf: (r) => r.n,
      creer(s) {
        const p = palier(s), n = s.joueurs.length, prive = {}; for (const j of s.joueurs) prive[j.id] = { cible: Math.max(10, Math.round(record(j.profil, 'peinture', 1) * 950 / n)) }; // l'objectif est une part de la cour : 1 est une part égale
        const d = { public: { secondes: 40, graine: graine(), palier: p, rangs: rangs(s), pris: {}, grille: '' }, prive, bots: {}, ou: {}, horloge: 0, G: E.grille(), n, sale: 0 }; d.P = E.pots(d.public.graine, n); d.public.grille = E.ecrireGrille(d.G); return d;
      },
      // Chaque pas passe par le PC, qui peint sa grille et le renvoie à tous, avec le numéro du pot s'il vient d'en donner un : tous les écrans peignent la même chose, dans le même ordre.
      recoit(s, d, id, v) {
        const t = instant(s, d), k = d.public.rangs[id] + 1, x = E.borne(v[0], 0, E.COUR.L), y = E.borne(v[1], 0, E.COUR.H), a = d.ou[id] || [x, y]; if (!(k > 0) || t > d.public.secondes + 0.3) return null;
        const p = E.potsA(d.P, d.public.pris, t).find((q) => Math.hypot(q.x - x, q.y - y) < E.COUR.prend); if (p) d.public.pris[p.i] = id;
        E.barbouiller(d.G, a[0], a[1], x, y, k, !!p, null, v[4] > 0); d.ou[id] = [x, y]; if (t - d.sale > 0.8) { d.sale = t; d.public.grille = E.ecrireGrille(d.G); } return [rondi(x), rondi(y), rondi(v[2] || 0), p ? p.i + 1 : 0, v[4] > 0 ? 1 : 0];
      },
      lire: (r, d, id) => ({ n: E.compter(d.G)[d.public.rangs[id] + 1] || 0, ms: 0 }), bot: () => ({ fini: true }),
      juger(s, d, reps) {
        const c = E.compter(d.G), total = E.COUR.l * E.COUR.h; for (const j of s.joueurs) if (reps[j.id]) { reps[j.id].n = c[d.public.rangs[j.id] + 1] || 0; if (!d.public.palier) noterRecord(j.profil, 'peinture', reps[j.id].n * d.n / 950, 1); } // le compte final, le même pour tous, une fois la cour sèche
        const v = Object.create(d, { public: { value: { ...d.public, palier: d.public.palier || 1 } } }); return compteur(s, v, reps, 'peinture', (r) => r.n, (n) => `${mots(n, 'carreau').replace('carreaus', 'carreaux')}, ${Math.round(n / total * 100)} % de la cour`, (n, x) => `${n} a repeint ${Math.round(x / total * 100)} % de la cour`, 'La cour est restée blanche', (r) => r.n, (r) => `${Math.round(r.n / total * 100)} %`);
      },
    },
  };
  return D;
}

// Ce que la télé voit faire aux joueurs IA (lib/gestes.js).
export const GESTES_EPREUVES2 = {
  crepe: film, liane: film,
  tir: { geste(r, d, id, t) { const b = d.bots[id]; return b ? [...mire(b, t / 1000).map(rondi), b.tirs] : null; } },
  moutons: { duree: (r, d, id) => d.secret.fin * 1000 + 700 + (String(id).charCodeAt(String(id).length - 1) * 379) % 2600 },
  // Sur la cour, le robot roule ici, et son pas passe par recoit comme celui d'un téléphone.
  peinture: { geste(r, d, id, t, fin, D, arene) {
    const s = t / 1000, k = d.public.rangs[id] + 1; let b = d.bots[id]; if (!b) { const [x, y, cap] = E.departRouleau(k - 1, d.n), j = arene.joueurs.find((q) => q.id === id); b = d.bots[id] = { a: j ? adresse(j) : 0.5, x, y, cap, t: s }; }
    const dt = Math.min(0.4, s - b.t); b.t = s; if (dt > 0) roulerRobot(b, d.G, k, E.potsA(d.P, d.public.pris, s), s, dt, { palier: d.public.palier }); return D.recoit(arene, d, id, [b.x, b.y, b.cap, 0, b.boost ? 1 : 0]);
  } },
};
