// Exemple au tour par tour : tout le monde répond en secret, on marque en pensant comme les autres.
const QUESTIONS = [['Le meilleur petit-déjeuner ?', ['Croissant', 'Œufs', 'Rien du tout', 'Pizza froide']], ['Le pire bruit du monde ?', ['Le réveil', 'La craie', 'Un moustique', 'Un ronflement']], ['La saison idéale ?', ['Printemps', 'Été', 'Automne', 'Hiver']],
  ['Le super-pouvoir ?', ['Voler', 'Invisible', 'Arrêter le temps', 'Lire les pensées']], ['On regarde quoi ce soir ?', ['Un film culte', 'Une série', 'Le plafond', 'Des vidéos de chats']], ['L’excuse parfaite ?', ['Le métro', 'La migraine', 'Le chat', 'Le téléphone']]];
const MANCHES = 4, REPONDRE = 15000, VOIR = 7000;
function question(e, ctx) { e.q = e.reste.pop(); e.reponses = {}; e.phase = 'question'; e.finA = ctx.maintenant + REPONDRE; }
function juger(e, ctx) {
  const n = [0, 0, 0, 0]; for (const id in e.reponses) n[e.reponses[id]]++;
  const max = Math.max(...n); e.voix = n; e.gains = {};
  for (const j of ctx.joueurs) { const r = e.reponses[j.id], g = r === undefined || max < 2 ? 0 : n[r] === max ? 3 : n[r] > 1 ? 1 : 0; e.gains[j.id] = g; e.points[j.id] += g; }
  if (max >= 2) for (const j of ctx.joueurs) if (e.reponses[j.id] !== undefined && n[e.reponses[j.id]] === 1) ctx.penaliser(j.id, 'seul dans son coin');
  e.phase = 'bilan'; e.finA = ctx.maintenant + VOIR;
}
const jeu = {
  cadence: 4,
  creer(ctx) {
    const e = { phase: 'question', manche: 1, points: {}, reste: ctx.melanger(QUESTIONS.map((_, i) => i)) };
    for (const j of ctx.joueurs) e.points[j.id] = 0;
    question(e, ctx); return e;
  },
  action(e, id, a, ctx) {
    if (!a || e.phase !== 'question' || a.type !== 'reponse' || ![0, 1, 2, 3].includes(a.v) || e.reponses[id] !== undefined) return;
    e.reponses[id] = a.v;
    if (ctx.joueurs.every((j) => e.reponses[j.id] !== undefined)) e.finA = Math.min(e.finA, ctx.maintenant + 600);
  },
  tic(e, dt, ctx) {
    if (e.phase === 'fin' || ctx.maintenant < e.finA) return;
    if (e.phase === 'question') return juger(e, ctx);
    if (e.manche >= MANCHES) { e.phase = 'fin'; return; }
    e.manche++; question(e, ctx);
  },
  vue(e, id, ctx) {
    const v = { phase: e.phase, manche: e.manche, manches: MANCHES, question: QUESTIONS[e.q][0], choix: QUESTIONS[e.q][1], points: e.points, reste: Math.max(0, e.finA - ctx.maintenant), total: e.phase === 'question' ? REPONDRE : VOIR, prets: Object.keys(e.reponses) };
    if (e.phase === 'question') v.annonce = v.question; else { v.voix = e.voix; v.gains = e.gains; v.reponses = e.reponses; v.annonce = 'Voyons les réponses.'; }
    if (id !== null) v.mienne = e.reponses[id] === undefined ? null : e.reponses[id];
    return v;
  },
  robot: (v, id, ctx) => (v.phase === 'question' && v.mienne === null ? { type: 'reponse', v: ctx.entier(0, 3) } : null),
  fini: (e) => e.phase === 'fin',
  scores: (e) => e.points,
};
