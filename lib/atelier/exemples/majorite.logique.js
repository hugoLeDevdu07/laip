// Exemple au tour par tour : tout le monde répond en secret, on marque en pensant comme les autres, sans être unanimes.
const QUESTIONS = [['Le meilleur petit-déjeuner ?', ['Croissant', 'Œufs', 'Rien du tout', 'Pizza froide']], ['Le pire bruit du monde ?', ['Le réveil', 'La craie', 'Un moustique', 'Un ronflement']], ['La saison idéale ?', ['Printemps', 'Été', 'Automne', 'Hiver']],
  ['Le super-pouvoir ?', ['Voler', 'Invisible', 'Arrêter le temps', 'Lire les pensées']], ['On regarde quoi ce soir ?', ['Un film culte', 'Une série', 'Le plafond', 'Des vidéos de chats']], ['L’excuse parfaite ?', ['Le métro', 'La migraine', 'Le chat', 'Le téléphone']]]; // un vrai jeu en a 40 au moins
const MANCHES = 6, REPONDRE = 15000, SUSPENSE = 2500, VOIR = 6000;
const passer = (e, phase, duree, ctx) => { e.phase = phase; e.total = duree; e.finA = ctx.maintenant + duree; };
function question(e, ctx) { e.manche++; e.q = e.reste.pop(); e.reponses = {}; e.bilan = null; passer(e, 'question', REPONDRE, ctx); }
function juger(e, ctx) {
  const js = ctx.joueurs, n = [0, 0, 0, 0]; for (const j of js) if (e.reponses[j.id] !== undefined) n[e.reponses[j.id]]++;
  const max = Math.max(...n), double = e.manche === MANCHES ? 2 : 1; e.voix = n;
  // Équilibre : au hasard, chaque réponse a la même chance d'être suivie, donc la même espérance. Être dans la majorité paie 3, ailleurs 0 :
  // le gain récompense celui qui lit la table. Unanimité : 0 pour tous, donc la réponse trop évidente ne paie pas. La dernière manche compte double : trois manches de retard se rattrapent en deux.
  const brut = (j) => { const r = e.reponses[j.id]; return r === undefined || max < 2 || max === js.length ? 0 : n[r] === max ? 3 : 0; };
  const gains = js.map((j) => brut(j) * double), haut = Math.max(...gains), bas = Math.min(...gains);
  const l = js.map((j, i) => { const r = e.reponses[j.id], a = r === undefined ? 0 : n[r] - 1, g = haut === bas ? 0 : gains[i]; e.points[j.id] += g; return { id: j.id, place: 1 + gains.filter((x) => x > gains[i]).length, valeur: r === undefined ? 'pas répondu' : QUESTIONS[e.q][1][r] + (a ? ', avec ' + a + (a > 1 ? ' autres' : ' autre') : ', tout seul'), gain: g }; });
  if (haut > bas) for (const x of l) if (x.gain === 0) ctx.penaliser(x.id, 'à côté de la plaque');
  e.bilan = { manche: e.manche, titre: max === js.length ? 'Unanimes : zéro pour tout le monde' : max < 2 ? 'Chacun dans son coin' : '« ' + QUESTIONS[e.q][1][n.indexOf(max)] + ' » l’emporte', rappel: { q: QUESTIONS[e.q][0], r: max < 2 ? 'aucune majorité' : QUESTIONS[e.q][1].filter((_, i) => n[i] === max).join(' et ') }, lignes: l };
  passer(e, 'suspense', SUSPENSE, ctx);
}
const jeu = {
  cadence: 4,
  creer(ctx) {
    const e = { manche: 0, points: {}, reste: ctx.melanger(QUESTIONS.map((_, i) => i)), voix: [0, 0, 0, 0] };
    for (const j of ctx.joueurs) e.points[j.id] = 0;
    question(e, ctx); return e;
  },
  action(e, id, a, ctx) {
    if (!a || e.phase !== 'question' || a.type !== 'reponse' || ![0, 1, 2, 3].includes(a.v) || e.reponses[id] !== undefined) return;
    e.reponses[id] = a.v;
    if (ctx.joueurs.every((j) => e.reponses[j.id] !== undefined)) e.finA = Math.min(e.finA, ctx.maintenant + 500);
  },
  tic(e, dt, ctx) {
    if (e.phase === 'fin' || ctx.maintenant < e.finA) return;
    if (e.phase === 'question') return juger(e, ctx);
    if (e.phase === 'suspense') return passer(e, 'bilan', VOIR, ctx);
    if (e.manche >= MANCHES) { e.phase = 'fin'; return; }
    question(e, ctx);
  },
  vue(e, id, ctx) {
    const v = { phase: e.phase, manche: e.manche, manches: MANCHES, question: QUESTIONS[e.q][0], choix: QUESTIONS[e.q][1], points: e.points, reste: Math.max(0, e.finA - ctx.maintenant), total: e.total, prets: Object.keys(e.reponses), bilan: null };
    // Les réponses des autres ne partent qu'à la révélation : avant, chacun ne reçoit que la sienne.
    if (e.phase === 'question') v.annonce = (e.manche === MANCHES ? 'Dernière question, points doublés. ' : '') + v.question;
    else { v.voix = e.voix; v.reponses = e.reponses; if (e.phase !== 'suspense') { v.bilan = e.bilan; v.annonce = e.bilan.titre; } else v.annonce = 'Voyons les réponses.'; }
    if (id !== null) v.mienne = e.reponses[id] === undefined ? null : e.reponses[id];
    return v;
  },
  // Le bon joueur va vers la réponse la plus consensuelle (la première, ici) ; le pressé répond au hasard.
  robot: (v, id, ctx) => (v.phase === 'question' && v.mienne === null ? { type: 'reponse', v: ctx.alea() < ctx.niveau * 0.8 ? 0 : ctx.entier(0, 3) } : null),
  fini: (e) => e.phase === 'fin',
  scores: (e) => e.points,
};
