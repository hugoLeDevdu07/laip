// Exemple en temps réel : chacun pilote un vaisseau et ramasse des étoiles en évitant les autres.
const L = 1600, H = 900, DUREE = 60000, RAYON = 40, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const jeu = {
  cadence: 12,
  creer(ctx) {
    const e = { fin: DUREE, v: {}, etoiles: [], points: {} }, js = ctx.joueurs;
    js.forEach((j, i) => { const a = i / js.length * 6.28; e.v[j.id] = { x: L / 2 + Math.cos(a) * 500, y: H / 2 + Math.sin(a) * 280, vx: 0, vy: 0, dx: 0, dy: 0, sonne: 0 }; e.points[j.id] = 0; });
    for (let i = 0; i < 5; i++) e.etoiles.push({ x: ctx.entier(80, L - 80), y: ctx.entier(80, H - 80), or: i === 0 });
    return e;
  },
  action(e, id, a) {
    if (!a || a.type !== 'cap' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return;
    e.v[id].dx = borne(a.x, -1, 1); e.v[id].dy = borne(a.y, -1, 1);
  },
  tic(e, dt, ctx) {
    e.fin = Math.max(0, DUREE - ctx.maintenant); const s = dt / 1000, js = ctx.joueurs;
    for (const j of js) {
      const v = e.v[j.id]; v.sonne = Math.max(0, v.sonne - dt); const f = v.sonne ? 0 : 1100;
      v.vx = (v.vx + v.dx * f * s) * 0.93; v.vy = (v.vy + v.dy * f * s) * 0.93; v.x += v.vx * s; v.y += v.vy * s;
      if (v.x < RAYON || v.x > L - RAYON) { v.vx *= -0.8; v.x = borne(v.x, RAYON, L - RAYON); } if (v.y < RAYON || v.y > H - RAYON) { v.vy *= -0.8; v.y = borne(v.y, RAYON, H - RAYON); }
      for (const o of e.etoiles) if (Math.hypot(o.x - v.x, o.y - v.y) < RAYON + 26) { e.points[j.id] += o.or ? 3 : 1; o.x = ctx.entier(80, L - 80); o.y = ctx.entier(80, H - 80); }
    }
    for (let i = 0; i < js.length; i++) for (let k = i + 1; k < js.length; k++) {
      const a = e.v[js[i].id], b = e.v[js[k].id], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      if (d < RAYON * 2) { const nx = (a.x - b.x) / d, ny = (a.y - b.y) / d; a.vx = nx * 420; a.vy = ny * 420; b.vx = -nx * 420; b.vy = -ny * 420; a.sonne = b.sonne = 350; }
    }
  },
  vue(e, id, ctx) { return { phase: 'jeu', reste: e.fin, total: DUREE, v: Object.fromEntries(ctx.joueurs.map((j) => [j.id, [Math.round(e.v[j.id].x), Math.round(e.v[j.id].y), e.v[j.id].sonne > 0]])), etoiles: e.etoiles, points: e.points, annonce: 'Ramassez les étoiles !' }; },
  robot(v, id) {
    const m = v.v[id]; let best = null, d = 1e9; for (const o of v.etoiles) { const x = Math.hypot(o.x - m[0], o.y - m[1]) / (o.or ? 2 : 1); if (x < d) { d = x; best = o; } }
    const n = Math.hypot(best.x - m[0], best.y - m[1]) || 1; return { type: 'cap', x: (best.x - m[0]) / n * 0.6, y: (best.y - m[1]) / n * 0.6 };
  },
  fini: (e) => e.fin <= 0,
  scores: (e) => e.points,
};
