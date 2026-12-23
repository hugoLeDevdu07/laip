// Exemple en temps réel : chacun court dans une grange pour ramasser des étoiles. Les citrouilles qui clignotent vont exploser.
const L = 1600, H = 900, BORD = 70, SOL = 250, RAYON = 44, DEPART = 3000, DUREE = 70000, VOIR = 6000, FOLIE = 25000;
const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const lieu = (ctx) => ({ x: ctx.entier(BORD, L - BORD), y: ctx.entier(SOL, H - BORD) });
// Équilibre : une étoile vaut 1 et apparaît au hasard, donc à distance moyenne égale pour tous. L'étoile d'or vaut 3 mais une citrouille
// naît toujours à côté : prise vite, elle rapporte 3 ; prise au hasard, l'explosion touche une fois sur deux et coûte 4. Espérance : 3 - 4/2 = 1, comme une étoile simple.
const jeu = {
  cadence: 20,
  creer(ctx) {
    const e = { phase: 'depart', finA: DEPART, v: {}, etoiles: [], bombes: [], points: {}, n: 0, folie: false, bilan: null }, js = ctx.joueurs;
    js.forEach((j, i) => { const a = i / js.length * 6.283; e.v[j.id] = { x: L / 2 + Math.cos(a) * 480, y: 570 + Math.sin(a) * 220, dx: 0, dy: 0, sonne: 0, prises: 0, chocs: 0 }; e.points[j.id] = 0; });
    for (let i = 0; i < 4 + js.length; i++) jeu.semer(e, ctx, i === 0);
    return e;
  },
  semer(e, ctx, or) {
    const p = lieu(ctx); e.etoiles.push({ n: ++e.n, x: p.x, y: p.y, or: or });
    if (or) e.bombes.push({ n: ++e.n, x: borne(p.x + 90, BORD, L - BORD), y: p.y, t: 3200 });
  },
  action(e, id, a) {
    if (!a || a.type !== 'cap' || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !e.v[id]) return;
    e.v[id].dx = borne(a.x, -1, 1); e.v[id].dy = borne(a.y, -1, 1);
  },
  tic(e, dt, ctx) {
    const t = ctx.maintenant, js = ctx.joueurs;
    if (e.phase === 'depart') { if (t >= e.finA) { e.phase = 'jeu'; e.finA = t + DUREE; } return; }
    if (e.phase === 'bilan') { if (t >= e.finA) e.phase = 'fin'; return; }
    if (e.phase !== 'jeu') return;
    if (t >= e.finA) return jeu.conclure(e, ctx);
    if (!e.folie && e.finA - t < FOLIE) { e.folie = true; for (let i = 0; i < 2; i++) jeu.semer(e, ctx, true); }
    const s = dt / 1000;
    for (const j of js) {
      const v = e.v[j.id]; v.sonne = Math.max(0, v.sonne - dt); if (v.sonne) continue;
      v.x = borne(v.x + v.dx * 520 * s, BORD, L - BORD); v.y = borne(v.y + v.dy * 520 * s, SOL, H - BORD);
      e.etoiles = e.etoiles.filter((o) => { if (Math.hypot(o.x - v.x, o.y - v.y) > RAYON + 30) return true; const g = o.or ? 3 : 1; e.points[j.id] += g; v.prises++; o.pris = true; o.par = j.id; return false; });
    }
    while (e.etoiles.length < 4 + js.length) jeu.semer(e, ctx, !e.etoiles.some((o) => o.or));
    for (const b of e.bombes) {
      b.t -= dt; if (b.t > 0) continue;
      for (const j of js) { const v = e.v[j.id]; if (Math.hypot(b.x - v.x, b.y - v.y) < 170) { v.sonne = 900; v.chocs++; e.points[j.id] = Math.max(0, e.points[j.id] - 4); } }
    }
    e.bombes = e.bombes.filter((b) => b.t > 0);
    // En fin de partie, des citrouilles tombent aussi toutes seules : il faut regarder où l'on court.
    if (e.folie && e.bombes.length < 3) { const p = lieu(ctx); e.bombes.push({ n: ++e.n, x: p.x, y: p.y, t: 2600 }); }
  },
  conclure(e, ctx) {
    const js = ctx.joueurs, pts = (j) => e.points[j.id], place = (j) => 1 + js.filter((k) => pts(k) > pts(j)).length;
    const l = js.map((j) => { const v = e.v[j.id]; return { id: j.id, place: place(j), valeur: v.prises ? v.prises + (v.prises > 1 ? ' étoiles, ' : ' étoile, ') + v.chocs + (v.chocs > 1 ? ' explosions' : ' explosion') + ', total ' + pts(j) : 'pas une étoile' }; });
    const der = Math.max(...l.map((x) => x.place)), tete = l.filter((x) => x.place === 1);
    if (der > 1) for (const x of l) if (x.place === der) ctx.penaliser(x.id, 'le moins d’étoiles');
    e.bilan = { manche: 1, titre: tete.length === 1 ? ctx.nom(tete[0].id) + ' décroche la lune' : 'Égalité en tête', rappel: null, lignes: l }; // une seule manche : le score est la performance, donc pas de gain
    e.phase = 'bilan'; e.finA = ctx.maintenant + VOIR;
  },
  vue(e, id, ctx) {
    const v = {}; for (const j of ctx.joueurs) { const o = e.v[j.id]; v[j.id] = [Math.round(o.x), Math.round(o.y), o.sonne > 0 ? 1 : 0, Math.round(o.dx * 10) / 10, Math.round(o.dy * 10) / 10, o.chocs]; }
    return { phase: e.phase, manche: 1, manches: 1, reste: Math.max(0, e.finA - ctx.maintenant), total: e.phase === 'depart' ? DEPART : e.phase === 'jeu' ? DUREE : VOIR, folie: e.folie, v, etoiles: e.etoiles.map((o) => [o.n, o.x, o.y, o.or ? 1 : 0]), bombes: e.bombes.map((b) => [b.n, b.x, b.y, Math.round(b.t)]), points: e.points, bilan: e.phase === 'bilan' || e.phase === 'fin' ? e.bilan : null,
      annonce: e.phase === 'depart' ? 'Ramassez les étoiles, fuyez les citrouilles.' : e.bilan ? e.bilan.titre : e.folie ? 'Pluie de citrouilles !' : 'C’est parti !' };
  },
  // Le bon joueur évite les citrouilles et vise l'étoile la plus rentable ; le pressé fonce au hasard, sans regarder le danger.
  robot(v, id, ctx) {
    if (v.phase !== 'jeu') return null; const m = v.v[id], q = ctx.niveau; let bx = 0, by = 0, d = 1e9;
    const bombe = v.bombes.filter((b) => b[3] < 1900 && Math.hypot(b[1] - m[0], b[2] - m[1]) < 260)[0];
    if (bombe && ctx.alea() < q) { bx = m[0] - bombe[1] || 1; by = m[1] - bombe[2]; } else if (ctx.alea() > 0.3 + q * 0.7) { bx = ctx.alea() - 0.5; by = ctx.alea() - 0.5; } else for (const o of v.etoiles) { const x = Math.hypot(o[1] - m[0], o[2] - m[1]) / (o[3] ? 2 : 1); if (x < d) { d = x; bx = o[1] - m[0]; by = o[2] - m[1]; } }
    const n = Math.hypot(bx, by) || 1, f = Math.min(1, n / 420) * (0.5 + q * 0.5); return { type: 'cap', x: bx / n * f, y: by / n * f };
  },
  fini: (e) => e.phase === 'fin',
  scores: (e) => e.points,
};
