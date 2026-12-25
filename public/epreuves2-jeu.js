// La deuxième série d'épreuves, côté écrans : la manette de chacune, sa scène sur la télé et sa petite démonstration.
// Règles et hasard : epreuves2.js. Dessins : epreuves2-dessin.js. Équilibre et joueurs IA : lib/epreuves2.js. Les outils communs viennent d'epreuves-jeu.js.
(function () {
  var E = Epreuves, D = EpreuvesDessin, J = EpreuvesJeu, O = J.outils, M = {}, V = J.vivants, DEMOS = J.demos, borne = E.borne, PI = Math.PI;
  var maintenant = O.maintenant, depuis = O.depuis, vers = O.vers, notes = O.notes, SONS = O.SONS, setTimeout = Pause.setTimeout;
  function mouvement() { return Capteurs.actif && Capteurs.incline; }
  function aide(g, x, L, H, y) { if (x) D.texte(g, x, L / 2, H * (y || 0.93), Math.min(L * 0.062, H * 0.05), '#f6efdc', '#10231f', L * 0.92); }
  function finir(S) { S.fin(); Capteurs.secousse = Capteurs.leve = null; Effets.vibrer([60, 40, 160]); }

  // ---------- Le stand de tir ----------
  // Où pointe le téléphone, en degrés : à droite de son départ, et vers le haut. Le gyroscope donne la rotation autour de la verticale ; iPhone et Android comptent la pesanteur à l'envers l'un de l'autre.
  function pointage() {
    var p = Capteurs.pesanteur || [0, 0, 1], r = PI / 180, b = Capteurs.beta * r, c = (Capteurs.gamma || 0) * r, haut = -Math.cos(b) * Math.sin(c) * p[0] + Math.sin(b) * p[1] + Math.cos(b) * Math.cos(c) * p[2];
    return { x: -Capteurs.tourne * (haut < 0 && Capteurs.gyro ? -1 : 1), y: O.pente().avant };
  }
  // Un viseur doux : 160 pas de large pour 58 degrés, lissé d'autant plus que la main est lente. Pousser contre un bord recale le milieu : la dérive se corrige toute seule.
  function lunette() {
    var F = { x: 80, y: 46, passe: [] }, zero = null, DX = 2.75, DY = 2.6;
    F.capteur = function (dt, t) {
      var p = pointage(); if (!zero) zero = { x: p.x, y: p.y }; var x = 80 + O.tour(p.x - zero.x) * DX, y = 46 - O.tour(p.y - zero.y) * DY; if (x < 0) zero.x += x / DX; if (x > 160) zero.x += (x - 160) / DX; if (y < 4) zero.y -= (y - 4) / DY; if (y > 84) zero.y -= (y - 84) / DY;
      x = borne(x, 0, 160); y = borne(y, 4, 84); var k = 7 + Math.min(16, Math.hypot(x - F.x, y - F.y) * 0.9); F.x = vers(F.x, x, dt, k); F.y = vers(F.y, y, dt, k); F.passe.push([t, F.x, F.y]); while (F.passe.length > 2 && t - F.passe[1][0] > 0.08) F.passe.shift();
    };
    F.avant = function () { return F.passe.length ? F.passe[0] : [0, F.x, F.y]; }; // là où l'on visait juste avant que le doigt ne fasse bouger le téléphone
    F.recentrer = function () { zero = null; }; return F;
  }
  M.tir = function (d, envoyer, s) {
    var pub = d.public, G = E.galerie(pub.graine, Object.keys(pub.rangs).length, pub.palier), T = pub.secondes, moi = O.moiDe(s), id = s.moi.id, h1 = depuis(d.ecoule), F = lunette(), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, dernier = -9, tirs = 0, tombes = Object.assign({}, pub.tombes), impacts = [], demande = {}, pue = -9, cam = { x: 80, y: 46 }, pose = null, or = {}, vue = null;
    var centre = O.bouton('Recentrer', function () { F.recentrer(); }, '.ep-petit'); S.el.appendChild(centre);
    S.doigt(function (p) { if (mouvement()) { var a = F.avant(); tirer(a[1], a[2]); } else pose = { x: p[0], y: p[1], fx: cam.x, fy: cam.y, x0: p[0], y0: p[1], a: maintenant(), long: 0 }; }, function (p) {
      if (!pose || !vue) return; pose.long = Math.max(pose.long, Math.hypot(p[0] - pose.x0, p[1] - pose.y0)); cam.x = borne(pose.fx - (p[0] - pose.x0) / vue.u, 0, 160); cam.y = borne(pose.fy - (p[1] - pose.y0) / vue.u, 4, 84); pose.x = p[0]; pose.y = p[1];
    }, function () { if (pose && vue && pose.long < S.L * 0.03) { F.x = borne(vue.x0 + pose.x / vue.u, 0, 160); F.y = borne(vue.y0 + pose.y / vue.u, 0, 90); tirer(F.x, F.y); } pose = null; });
    function tirer(x, y) {
      var t = maintenant(), sec = h1(); if (fini || t - dernier < E.TIR.recharge || t - pue < E.TIR.pue || sec < 0.3) return; dernier = t; tirs++; notes([[620, 0, 0.04], [150, 0.02, 0.08]], 'square'); Effets.vibrer(35);
      var l = E.cibles(G, sec), c = E.sousViseur(l, tombes, sec, x, y); impacts.push({ x: x, y: y, a: t, quoi: c && c.quoi }); if (impacts.length > 6) impacts.shift(); if (!c || demande[c.i] > t - 1.2) return;
      demande[c.i] = t; tombes[c.i] = [id, sec]; agir({ type: 'geste', v: { i: c.i } }); setTimeout(function () { if (tombes[c.i] && tombes[c.i][1] === sec && demande[c.i] === t) delete tombes[c.i]; }, 1300); // le PC n'a rien confirmé : elle se relève
    }
    function maj(d2) {
      pub = d2.public; Object.keys(pub.tombes).forEach(function (i) {
        var x = pub.tombes[i], vu = tombes[i]; if (vu && vu.sur === x[1]) return; var y = x.slice(); y.sur = x[1]; tombes[i] = y; var mien = x[0] === id, n = +i, quoi = n >= 6000 ? 'or' : n >= 5000 ? 'assiette' : (E.cibles(G, x[1]).filter(function (c) { return c.i === n; })[0] || {}).quoi || 'canard', p = E.CIBLES[quoi];
        if (mien) { delete demande[i]; if (quoi === 'mouffette') { pue = maintenant(); B.dire('Pouah ! −15', '#a8f04a', true); notes([[110, 0, 0.5], [98, 0.1, 0.5]], 'sawtooth'); Effets.vibrer([150, 50, 200]); } else { B.dire('+' + p + (quoi === 'or' ? ' Le canard d’or !' : ''), '#ffe36b', p > 10); notes(p >= 40 ? SONS.bravo : p > 10 ? SONS.mieux : SONS.bien); Effets.vibrer(p >= 40 ? [60, 40, 60, 40, 200] : 50); } }
        else if (demande[i] > maintenant() - 1.3) { delete demande[i]; var q = s.joueurs.filter(function (z) { return z.id === x[0]; })[0]; B.dire('Trop tard ! ' + (q ? q.nom : 'Un autre') + ' l’a eu', '#ffb9a0'); }
      });
    }
    function peindre(g, L, H, t, dt) {
      var sec = h1(), au = mouvement(); if (sec >= T) return terminer(); if (au) { F.capteur(dt, t); cam.x = vers(cam.x, F.x, dt, 12); cam.y = vers(cam.y, F.y, dt, 12); } centre.style.display = au ? '' : 'none'; Direct.envoyer([F.x, F.y, tirs]);
      E.TIR.or.forEach(function (a, i) { if (sec > a && sec < a + 1 && !or[i]) { or[i] = 1; B.dire('Le canard d’or !', '#ffc94a', true); notes(SONS.bravo, 'triangle'); Effets.vibrer([80, 60, 80]); } });
      var l = Math.max(E.TIR.VUE, 74 * L / H), recul = Math.max(0, 1 - (t - dernier) * 5); vue = D.stand(g, L, H, t, { cibles: E.cibles(G, sec), tombes: tombes, s: sec, camera: { x: cam.x, y: cam.y + 10, l: l }, mires: au || tirs ? [{ x: F.x, y: F.y, j: moi, tir: t - dernier, moi: true }] : [], impacts: impacts.map(function (i) { return { x: i.x, y: i.y, age: t - i.a, quoi: i.quoi }; }), brume: borne((E.TIR.pue - (t - pue)) * 1.5, 0, 1) });
      var mx = (F.x - vue.x0) * vue.u, my = (F.y - vue.y0) * vue.u, q = borne((t - dernier) / E.TIR.recharge, 0, 1); if (q < 1) { g.strokeStyle = '#ffe36b'; g.lineWidth = L * 0.012; g.beginPath(); g.arc(mx, my, 6.6 * vue.u, -PI / 2, -PI / 2 + q * PI * 2); g.stroke(); }
      carabine(g, L, H, mx, my, recul, moi); O.pastille(g, O.points(pub.points[id] || 0), L, H); B.peindre(g, L / 2, H * 0.29, Math.min(L * 0.1, H * 0.07), t);
      if (sec < 5 && !tirs) aide(g, au ? 'Vise avec le téléphone, touche pour tirer' : 'Touche une cible. Glisse pour regarder ailleurs', L, H, 0.7); else if (t - pue < E.TIR.pue) aide(g, 'Ça pue ! Attends que ça se dissipe', L, H, 0.7);
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ fini: true }); }
    return { el: S.el, maj: maj, fin: function () { fini = true; S.fin(); } };
  };
  function carabine(g, L, H, mx, my, recul, j) { // vue de derrière, elle suit le viseur
    var x = L * 0.5 + (mx - L / 2) * 0.25, y = H * 1.02 + recul * H * 0.03, a = borne(Math.atan2(mx - x, y - my), -0.7, 0.7), k = Math.min(L, H * 0.62) * 0.27; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#5b3113'; g.beginPath(); g.moveTo(-k * 0.62, k); g.lineTo(-k * 0.34, -k * 0.5); g.lineTo(k * 0.34, -k * 0.5); g.lineTo(k * 0.62, k); g.fill(); D.boite(g, -k * 0.2, -k * 1.75, k * 0.4, k * 1.5, k * 0.1, '#3a4652'); D.boite(g, -k * 0.15, -k * 1.75, k * 0.13, k * 1.5, k * 0.05, '#8fa3b5'); D.ovale(g, 0, -k * 1.75, k * 0.24, k * 0.1, '#c9d4e2'); D.ovale(g, 0, -k * 1.75, k * 0.14, k * 0.055, '#10231f'); if (!recul) D.ovale(g, 0, -k * 1.79, k * 0.13, k * 0.08, '#d9a566'); D.jeton(g, 0, -k * 0.12, k * 0.3, j); g.restore();
  }
  V.tir = function (s) {
    var pub = s.defi.public, G = E.galerie(pub.graine, Object.keys(pub.rangs).length, pub.palier), tombes = Object.assign({}, pub.tombes), impacts = [], B = O.bulles(), qui = {}, or = {}; s.joueurs.forEach(function (j) { qui[j.id] = j; });
    var X = O.tele(s, { maj: noter }, function (g, L, H, t, dt, sec, JJ, R) {
      E.TIR.or.forEach(function (a, i) { if (sec > a && sec < a + 1 && !or[i]) { or[i] = 1; B.dire('Le canard d’or ! 40 points', '#ffc94a', true); notes(SONS.bravo, 'triangle'); } }); sec = Math.min(sec, pub.secondes);
      D.stand(g, L, H, t, { cibles: E.cibles(G, sec), tombes: tombes, s: sec, impacts: impacts.map(function (i) { return { x: i.x, y: i.y, age: t - i.a, quoi: i.quoi }; }), mires: JJ.map(function (j) { var r = R[j.id], v = r.v || [80, 46, 0]; if (r.x === undefined) { r.x = v[0]; r.y = v[1]; r.n = v[2]; r.t = -9; } r.x = vers(r.x, v[0], dt, 15); r.y = vers(r.y, v[1], dt, 15); if (v[2] !== r.n) { r.n = v[2]; r.t = t; impacts.push({ x: v[0], y: v[1], a: t }); if (impacts.length > 24) impacts.shift(); } return { x: r.x, y: r.y, j: j, tir: t - r.t }; }) });
      B.peindre(g, L / 2, H * 0.24, H * 0.075, t);
    });
    function noter(x) {
      if (!x.defi || x.defi.fam !== 'tir') return; var p = x.defi.public; X.J.forEach(function (j) { X.score(j.id, p.points[j.id] || 0); });
      Object.keys(p.tombes).forEach(function (i) { var o = p.tombes[i]; if (tombes[i] && tombes[i][1] === o[1]) return; tombes[i] = o; var c = E.cibles(G, o[1]).filter(function (c) { return c.i === +i; })[0]; if (!c) return; impacts.push({ x: c.x, y: c.y, a: maintenant(), quoi: c.quoi }); notes(c.quoi === 'or' ? SONS.bravo : c.quoi === 'mouffette' ? [[110, 0, 0.3]] : [[740 + Math.random() * 200, 0, 0.06]], c.quoi === 'mouffette' ? 'sawtooth' : 'triangle'); if (c.quoi === 'or') B.dire((qui[o[0]] || {}).nom + ' touche le canard d’or !', '#ffe36b', true); });
    }
    return X;
  };

  // ---------- La crêpe volante ----------
  var ETATS = ['cuit', 'vole', 'sol', 'sert'];
  M.crepe = function (d, envoyer, s) {
    var C = E.poele(d.public.graine, d.public.palier), T = d.public.secondes, moi = O.moiDe(s), h1 = depuis(d.ecoule), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, x = 0, neutre = null, elan = 0, doigt = null, but = 0, gres = 0, coup = 0, choc = -9, issue = null, noter = O.garder(d, C, ['points', 'crepes', 'perdues', 'tours', 'lances', 'ms']);
    function lancer(p) { if (fini || C.lancer(h1(), p) === null) { if (!fini && C.etat === 'cuit' && !mouvement()) B.dire('Laisse-la cuire un peu', '#ffb9a0'); return; } coup = maintenant(); notes([[260 + C.saut.k * 80, 0, 0.08], [520 + C.saut.k * 160, 0.05, 0.16]], 'triangle'); Effets.vibrer(40 + C.saut.k * 25); B.dire(['Hop', 'Et hop !', 'OUH LÀ !'][C.saut.k], ['#f6efdc', '#ffe36b', '#ff9d6e'][C.saut.k], C.saut.k === 2); }
    Capteurs.secousse = function () { if (!elan && C.etat === 'cuit' && C.c[C.face] >= 0.2) elan = coup = maintenant(); }; // on attend un dixième de seconde pour mesurer la force du geste
    S.doigt(function (p) { doigt = { x: p[0], y: p[1], but: but, l: [[maintenant(), p[1]]] }; }, function (p) {
      if (!doigt) return; var t = maintenant(); if (!mouvement()) but = borne(doigt.but + (p[0] - doigt.x) / (S.L * 0.3), -1, 1); doigt.l.push([t, p[1]]); while (doigt.l.length > 2 && t - doigt.l[0][0] > 0.16) doigt.l.shift(); var haut = (doigt.l[0][1] - p[1]) / S.H; if (haut > 0.09 && C.etat === 'cuit' && !doigt.fait) { doigt.fait = true; doigt.a = t; } if (doigt.fait && doigt.a) doigt.haut = Math.max(doigt.haut || 0, haut);
    }, function () { if (doigt && doigt.a) lancer(borne((doigt.haut - 0.09) / 0.22, 0, 1)); doigt = null; });
    function peindre(g, L, H, t, dt) {
      var sec = h1(), au = mouvement(), q; if (sec >= T) return terminer(); if (elan && t - elan > 0.1) { elan = 0; lancer(borne((Capteurs.force - 10) / 24, 0, 1)); } if (doigt && doigt.a && t - doigt.a > 0.12) { doigt.a = 0; lancer(borne((doigt.haut - 0.09) / 0.22, 0, 1)); }
      if (au && t - coup < 0.2) { /* le coup de poignet secoue l'inclinaison : on ne l'écoute pas tout de suite */ } else if (au) { var c = O.pente().cote; if (neutre === null) neutre = c; if (C.etat === 'cuit' && Math.abs(c - neutre) < 12) neutre = vers(neutre, c, dt, 0.35); but = borne((c - neutre) / 22, -1, 1); if (Math.abs(but) < 0.05) but = 0; } else if (!doigt && C.etat === 'cuit') but = vers(but, 0, dt, 3); x = vers(x, but, dt, 13);
      q = C.avancer(sec, dt, x); if (q) arrive(q);
      noter(); Direct.envoyer([C.z, C.x, x, C.points, ETATS.indexOf(C.etat) + 4 * (Math.min(14, Math.round(C.c[0] * 8)) + 15 * Math.min(14, Math.round(C.c[1] * 8)))]);
      D.port(g, L, H); var r = Math.min(L * 0.2, H * 0.135), y = H * 0.73, vol = C.saut ? borne((sec - C.saut.a) / C.saut.T, 0, 1) : 0; D.place(g, t, { x: L * 0.5, y: y, r: r, large: L * 0.3, coup: t - coup, choc: t - choc, sous: C.etat === 'vole' && C.dessous(x), px: x, cx: C.x, z: C.z, vers: C.saut && C.saut.vers, face: C.face, c: C.c, etat: C.etat, age: sec - C.a, tourne: C.saut ? vol * E.SAUTS[C.saut.k].demi : 0, crepes: C.crepes, haut: H * 0.54 }); if (C.lances && C.etat !== 'vole') D.jeton(g, L * 0.88, H * 0.93, Math.min(L * 0.06, H * 0.04), moi);
      var f = C.c[C.face]; if (C.etat === 'cuit') { D.cuisson(g, L * 0.16, H * 0.155, L * 0.68, H * 0.026, f); D.texte(g, f < 0.82 ? (C.face ? 'Deuxième face, puis l’assiette' : 'Laisse dorer jusqu’au vert') : f <= 1.18 ? 'LANCE !' : 'Vite, ça brûle !', L / 2, H * 0.225, Math.min(L * (f >= 0.82 ? 0.08 : 0.055), H * 0.055) * (f >= 0.82 ? 1 + 0.05 * Math.sin(t * 16) : 1), f < 0.82 ? '#f6efdc' : f <= 1.18 ? '#7fffc0' : '#ff8a5a', '#10231f', L * 0.9); if (f > 0.4 && t - gres > 0.16) { gres = t; notes([[1800 + Math.random() * 900, 0, 0.02]], 'sawtooth'); } }
      else if (C.etat === 'vole') D.texte(g, C.dessous(x) ? 'C’est bon, reste là !' : 'Mets la poêle sous la crêpe !', L / 2, H * 0.93, Math.min(L * 0.062, H * 0.05), C.dessous(x) ? '#7fffc0' : '#ffb9a0', '#10231f', L * 0.86);
      if (issue && t - issue.a < 1.1) D.issue(g, L, H, t - issue.a, issue.bien, issue.x, issue.n);
      O.pastille(g, O.points(C.points), L, H); B.peindre(g, L / 2, H * 0.4, Math.min(L * 0.1, H * 0.07), t); if (sec < 6 && C.etat === 'cuit' && !C.lances) aide(g, au ? 'Un coup sec vers le haut pour lancer' : 'Glisse vite vers le haut pour lancer', L, H, 0.93);
    }
    function arrive(q) {
      if (q === 'doree') { notes([[1047, 0, 0.08], [1319, 0.07, 0.14]]); Effets.vibrer(60); } else if (q === 'fume') notes([[200, 0, 0.2]], 'sawtooth'); else if (q === 'brule') { B.dire('Carbonisée…', '#ff8a5a'); Effets.vibrer([60, 40, 60]); }
      else if (q === 'rattrapee' || q === 'servie') { choc = maintenant(); if (q === 'servie') issue = { a: choc, bien: C.vaut > 0, x: C.vaut ? 'Dans l’assiette' : 'Immangeable', n: '+' + C.vaut }; else B.dire('Rattrapée ! Elle vaut ' + C.vaut, '#ffe36b', C.saut.k === 2); notes(q === 'servie' ? SONS.bravo : SONS.mieux); Effets.vibrer(q === 'servie' ? [50, 40, 120] : 60); }
      else if (q === 'perdue') { issue = { a: maintenant(), bien: false, x: 'Par terre', n: C.perdu ? C.perdu + ' points perdus' : 'Perdue' }; notes(SONS.mal); Effets.vibrer([140, 40, 160]); }
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ n: C.points, k: C.crepes, r: C.perdues, ms: Math.min(T * 1000, C.ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };
  V.crepe = function (s) {
    return O.tele(s, { score: function (v) { return v[3]; } }, function (g, L, H, t, dt, sec, JJ, R) {
      D.port(g, L, H); var n = JJ.length, rangs = n > 6 ? 2 : 1, par = Math.ceil(n / rangs), r = Math.min(L / par * 0.185, H * (rangs > 1 ? 0.08 : 0.135)); JJ.forEach(function (j, i) {
        var o = R[j.id], v = o.v || [0, 0, 0, 0, 0], e = ETATS[v[4] % 4] || 'cuit', c = Math.floor(v[4] / 4), ligne = Math.floor(i / par), nl = ligne === rangs - 1 ? n - par * ligne : par, X = L * (i % par + 0.5 + (par - nl) / 2) / par, Y = H * (rangs > 1 ? 0.42 + ligne * 0.4 : 0.7); if (ligne === 0 && i === 0 && rangs > 1) D.planche(g, L, Y + r * 0.35, r * 1.7); if (o.e !== e) { if (e === 'sert' && o.e) { o.n = (o.n || 0) + 1; o.gain = v[3] - (o.p || 0); o.gainA = t; o.p = v[3]; notes(SONS.bien); } if (e === 'sol' && o.e) { o.rateA = t; notes(SONS.rate); } o.e = e; o.a = t; } o.z = vers(o.z || 0, v[0], dt, 14); o.x = vers(o.x || 0, v[1], dt, 12); o.px = vers(o.px || 0, v[2], dt, 12);
        var face = c >= 15 ? 1 : 0, C = [c % 15 / 8, Math.floor(c / 15) / 8]; D.place(g, t, { x: X + r * 0.5, y: Y, r: r, large: r * 1.35, px: o.px, cx: o.x, z: o.z, face: face, c: C, etat: e, age: t - o.a, tourne: (t - o.a) * 2.6, crepes: o.n || 0, sous: e === 'vole' ? Math.abs(o.px - o.x) < E.CREPE.prise : undefined, haut: H * (rangs > 1 ? 0.2 : 0.42) }); D.jeton(g, X - r * 1.35, Y + r * 1.35, r * 0.42, j); D.nom(g, j.nom, X + r * 0.6, Y + r * 1.4, Math.min(r * 0.42, H * 0.032));
        if (t - (o.rateA || -9) < 1.2) D.texte(g, 'Par terre !', X + r * 0.4, Y - r * 1.5, r * 0.62, '#ff8a6b', '#10231f');
        if (o.gain && t - o.gainA < 1.3) { var q = t - o.gainA; g.globalAlpha = Math.min(1, (1.3 - q) * 3); D.texte(g, '+' + o.gain, X - r * 1.25, Y - r * (0.7 + q), r * 0.95, '#ffe36b', '#10231f'); g.globalAlpha = 1; }
      });
    });
  };

  // ---------- La liane ----------
  var ALLURE = { vite: ['Elle accélère !', [[392, 0, 0.07], [523, 0.07, 0.07], [698, 0.14, 0.12]]], lent: ['Elle ralentit…', [[698, 0, 0.09], [523, 0.09, 0.09], [392, 0.18, 0.16]]], normal: ['Rythme normal', [[523, 0, 0.09]]] };
  function changer(al) { if (al) notes(ALLURE[al.genre][1], 'triangle'); }
  M.liane = function (d, envoyer, s) {
    var T = d.public.secondes, P = E.sauteur(d.public.graine, T, d.public.palier), h1 = depuis(d.ecoule), sec0 = h1(), moi = O.moiDe(s), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, final = false, bat = 0, allure = null, sauts = P.sauts, noter = O.garder(d, P, ['points', 'bons', 'mieux', 'chutes', 'sauts', 'ms']); while (P.k < P.T.length && P.T[P.k].t < sec0) { P.k++; P.abri = true; } // une page rechargée reprend au prochain passage, sans risque
    function sauter() { if (!fini) P.sauter(h1()); }
    Capteurs.leve = sauter; S.doigt(function () { if (!fini) B.dire(mouvement() ? 'Lève le téléphone !' : 'Mouvement non activé', '#bfe6ff'); }); // le doigt ne fait pas sauter
    function peindre(g, L, H, t) {
      var sec = h1(), q; if (sec >= T) return terminer(); while ((q = P.avancer(sec))) { if (q === 'mieux' || q === 'bien') { B.dire(q === 'mieux' ? 'Pile ! +' + P.gain : '+' + P.gain, q === 'mieux' ? '#7fffc0' : '#ffe36b', q === 'mieux'); notes(q === 'mieux' ? [[784, 0, 0.07], [1175, 0.05, 0.14]] : [[659, 0, 0.1]]); if (P.serie && P.serie % 10 === 0) B.dire(P.serie + ' de suite !', '#ffc94a', true); } else if (q === 'fauche') { B.dire('Fauché ! −10', '#ff8a6b', true); notes(SONS.mal); Effets.vibrer([150, 40, 200]); } }
      if (P.sauts !== sauts) { sauts = P.sauts; notes([[330, 0, 0.06], [560, 0.04, 0.09]], 'triangle'); Effets.vibrer(30); }
      if (sec > T - E.LIANE.final && !final) { final = true; B.dire('Final : tout compte double !', '#ffc94a', true); notes(SONS.bravo, 'triangle'); Effets.vibrer([80, 60, 80]); }
      var A = E.angleLiane(P.T, sec), n = Math.floor(A + 0.5), w = (A - E.angleLiane(P.T, sec - 0.03)) / 0.03, al = E.allureLiane(P.T, sec); if (al !== allure) { allure = al; changer(al); } if (n !== bat && n > 0) { bat = n; notes([[180, 0, 0.08], [120, 0.04, 0.06]], 'triangle'); }
      noter(); Direct.envoyer([P.sauts, P.auSol(sec) ? 1 : P.abri ? 2 : 0, P.points, P.serie]); D.jungle(g, L, H, t, { seul: true, angle: A, vite: w, colere: final || (al && al.genre === 'vite'), k: Math.min(0.2, L / H * 0.34), joueurs: [{ j: moi, x: 0.5, h: P.hauteur(sec), tombe: P.auSol(sec), abri: P.abri, moi: true }] });
      O.pastille(g, O.points(P.points), L, H); B.peindre(g, L / 2, H * 0.29, Math.min(L * 0.1, H * 0.07), t); aide(g, sec - sec0 < 5 && !P.sauts ? 'Lève le téléphone d’un coup sec pour sauter' : P.auSol(sec) ? 'Relève-toi…' : P.abri ? 'Reprends ton souffle : ce passage ne coûte rien' : al && sec - al.t < 2 ? ALLURE[al.genre][0] : '', L, H, 0.95);
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ n: P.points, b: P.bons, p: P.mieux, c: P.chutes, ms: Math.min(T * 1000, P.ms) }); }
    return { el: S.el, fin: function () { fini = true; Capteurs.leve = null; S.fin(); } };
  };
  V.liane = function (s) {
    var P = s.defi.public, T = E.passages(P.graine, P.secondes, P.palier), B = O.bulles(), final = false, bat = 0, allure = null;
    return O.tele(s, { score: function (v) { return v[2]; } }, function (g, L, H, t, dt, sec, JJ, R) {
      if (sec > P.secondes - E.LIANE.final && !final) { final = true; B.dire('Final : tout compte double !', '#ffc94a', true); notes(SONS.bravo, 'triangle'); } var A = E.angleLiane(T, sec), n = Math.floor(A + 0.5), N = JJ.length, al = E.allureLiane(T, sec); if (al !== allure) { allure = al; changer(al); if (al && !final) B.dire(ALLURE[al.genre][0], al.genre === 'vite' ? '#ff9d6e' : '#bfe6ff'); } if (n !== bat && n > 0) { bat = n; notes([[180, 0, 0.08], [120, 0.04, 0.06]], 'triangle'); }
      D.jungle(g, L, H, t, { angle: A, vite: (A - E.angleLiane(T, sec - 0.03)) / 0.03, colere: final || (al && al.genre === 'vite'), k: Math.min(0.155, 0.62 * L / H / N * 0.85), noms: true, joueurs: JJ.map(function (j, i) { var o = R[j.id], v = o.v || [0, 0, 0, 0]; if (v[0] !== o.n) { if (o.n !== undefined) o.a = t; o.n = v[0]; } var q = (t - (o.a || -9)) / E.LIANE.air; return { j: j, x: 0.19 + 0.62 * (i + 0.5) / N, bas: N > 6 && i % 2 ? 0.03 : 0, h: q > 0 && q < 1 ? 4 * q * (1 - q) : 0, tombe: v[1] === 1, abri: v[1] === 2 }; }) });
      JJ.forEach(function (j, i) { var v = R[j.id].v; if (v && v[3] >= 8) D.texte(g, v[3] + ' de suite', L * (0.19 + 0.62 * (i + 0.5) / N), H * 0.6 - (i % 2) * H * 0.04, Math.min(H * 0.032, L * 0.55 / N * 0.3), '#ffe36b', '#10231f'); }); B.peindre(g, L / 2, H * 0.26, H * 0.075, t);
    });
  };

  // ---------- Les moutons ----------
  M.moutons = function (d, envoyer) {
    var T = E.troupeau(d.public.graine, d.public.palier), h1 = depuis(d.ecoule), S = O.scene({ tel: true }, peindre), C = { n: 0 }, fait = false, touche = -9, pret = false, noter = O.garder(d, C, ['n']);
    var moins = O.bouton('−1', function () { if (fait || !C.n) return; C.n--; noter(); notes([[330, 0, 0.06]]); }, '.ep-moins'), valider = O.bouton('Valider', function () { if (!pret) return; repondre(); }, '.ep-valider'); ajouter(S.el, [moins, valider]);
    S.doigt(function () { if (fait || C.n > 98) return; C.n++; noter(); touche = maintenant(); notes([[520, 0, 0.05], [470, 0.05, 0.09], [500, 0.12, 0.08]], 'sawtooth'); Effets.vibrer(25); });
    function repondre() { if (fait) return; fait = true; valider.disabled = moins.disabled = true; Effets.vibrer('touche'); notes(SONS.bien); envoyer({ n: C.n }); }
    var veille = Pause.setInterval(function () { var s = h1(); if (!pret && s >= T.fin) { pret = true; valider.classList.add('ep-vif'); Effets.vibrer(60); notes(SONS.bien); } if (s >= T.fin + 7) repondre(); }, 60);
    function peindre(g, L, H, t) {
      var sec = h1(), tele = !!d.social && Social.ici, q = Math.max(0, 1 - (t - touche) * 4); valider.textContent = pret ? 'Valider ' + C.n : 'Compte…'; valider.disabled = !pret || fait;
      if (tele) { D.pre(g, L, H, t, { T: { betes: [] }, s: 0 }); var k = Math.min(L * 0.3, H * 0.2); D.ovale(g, L / 2, H * 0.5 + k * 0.85, k * 1.1, k * 0.2, 'rgba(5,20,30,.4)'); g.save(); g.translate(L / 2, H * 0.5 + k * 0.7); g.scale(1 + q * 0.12, 1 - q * 0.14); D.mouton(g, 0, -k * 0.7, k, 'blanc', t * 0.25, 1, -1); g.restore(); D.texte(g, 'Touche à chaque mouton blanc', L / 2, H * 0.08, Math.min(L * 0.06, H * 0.05), '#f6efdc', '#10231f', L * 0.92); }
      else { var bas = 92 * H / S.el.clientHeight; D.pre(g, L, H - bas, t, { T: T, s: sec }); g.fillStyle = '#173f36'; g.fillRect(0, H - bas - 1, L, bas + 1); }
      var y = H * (tele ? 0.23 : 0.2), z = Math.min(L * 0.26, H * 0.17) * (1 + q * 0.18); D.texte(g, String(C.n), L / 2, y, z, '#fff7d6', '#10231f'); if (!tele && !pret) aide(g, 'Touche à chaque mouton blanc', L, H, 0.07); if (pret && !fait) aide(g, 'Combien de moutons blancs ?', L, H, tele ? 0.36 : 0.07);
    }
    return { el: S.el, fin: function () { fait = true; Pause.clearInterval(veille); S.fin(); } };
  };
  V.moutons = function (s) {
    var T = E.troupeau(s.defi.public.graine, s.defi.public.palier), h1 = depuis(s.defi.ecoule), n = 0, S = O.scene({}, function (g, L, H, t) {
      var sec = h1(), k = T.betes.filter(function (m) { return sec > m.t + m.d * 0.42; }).length; if (k !== n) { n = k; notes([[300 + Math.random() * 60, 0, 0.05]], 'triangle'); } D.pre(g, L, H, t, { T: T, s: sec });
      if (sec < 1.8 || sec >= T.fin) D.texte(g, sec < 1.8 ? 'Comptez les moutons blancs' : 'Combien de moutons blancs ?', L / 2, H * 0.27, H * 0.08, '#fff7d6', '#10231f');
    }); return { el: h('div.ep-tele', {}, S.el) };
  };
  // La réponse, une fois jugée : les moutons blancs repassent un par un, et on les compte.
  J.troupeau = function (d, bon) {
    var t0 = maintenant(), S = O.scene({}, function (g, L, H, t) { var n = Math.min(bon, Math.floor(borne((t - t0) / 1.6, 0, 1) * bon)); D.pre(g, L, H, t, { T: { betes: [] }, s: 0 }); var par = Math.ceil(bon / 3), k = Math.min(L / (par + 1) * 0.42, H * 0.13); for (var i = 0; i < n; i++) D.mouton(g, L * 0.5 + (i % par - (par - 1) / 2) * k * 2.3, H * (0.42 + Math.floor(i / par) * 0.21) - Math.abs(Math.sin(t * 4 + i)) * k * 0.2, k, 'blanc', t + i, 1, -1); D.texte(g, String(n), L * 0.5, H * 0.17, H * 0.24, '#fff7d6', '#10231f'); }); S.el.classList.add('ep-perle'); return S.el;
  };

  // ---------- Le grand barbouillage ----------
  // Douze peintures bien distinctes : dans cette épreuve, la couleur vient de la place tirée au sort, pour que deux joueurs n'aient jamais la même.
  var TEINTES = [null, '#ff4d5e', '#2f8fff', '#ffc21f', '#22b573', '#a45cff', '#ff8a1f', '#17c3cf', '#ff5fc0', '#8a5a3c', '#a4d619', '#3a4bd0', '#5b6b75'];
  function atelier(d) { // la cour telle que le PC la peint : chaque pas arrive dans le même ordre sur tous les écrans
    var p = d.public, A = { G: E.grille(p.grille), peinture: D.peinture(TEINTES), pris: Object.assign({}, p.pris), eclats: [], ou: {}, n: {}, vu: E.grille(p.grille), vuA: {} }, P = E.pots(p.graine, Object.keys(p.rangs).length), nes = {};
    function poser(i, k) { if (A.vu[i] !== k) { A.vu[i] = k; A.peinture.poser(i, k); } }
    // Le téléphone peint tout de suite sous son propre rouleau, sans attendre le PC ; ce que le PC ne confirme pas s'efface dans maj.
    A.prevoir = function (a, b, x, y, k, fin) { var t = maintenant(); E.trainee(A.vu, a, b, x, y, k, function (i) { A.vuA[i] = t; A.peinture.poser(i, k); }, fin); };
    A.k = function (id) { return p.rangs[id] + 1; }; A.G.forEach(function (n, i) { if (n) A.peinture.poser(i, n); }); A.n = E.compter(A.G);
    // Rend ce qui vient d'arriver : le nombre de carreaux d'une boucle, et si un pot a éclaté.
    A.pas = function (id, v) { var k = A.k(id), o = A.ou[id] || v, l; A.ou[id] = v; if (!k) return { boucle: 0, pot: false }; if (v[3] > 0) { A.pris[v[3] - 1] = id; A.eclats.push({ x: v[0], y: v[1], a: maintenant(), c: TEINTES[k] }); } l = E.barbouiller(A.G, o[0], o[1], v[0], v[1], k, v[3] > 0, function (i) { poser(i, k); }, v[4] > 0); l.forEach(function (i) { poser(i, k); }); if (A.eclats.length > 6) A.eclats.shift(); return { boucle: l.length, pot: v[3] > 0 }; };
    A.pots = function (s, t) { return E.potsA(P, A.pris, s).map(function (q) { if (!nes[q.i]) nes[q.i] = t; return { i: q.i, x: q.x, y: q.y, age: t - nes[q.i] }; }); }; A.eclatsA = function (t) { return A.eclats.map(function (o) { return { x: o.x, y: o.y, c: o.c, age: t - o.a }; }); };
    // Un écran endormi a manqué des pas : la grille du PC, vieille d'une seconde au plus, le remet d'accord.
    A.maj = function (q) { Object.keys(q.pris).forEach(function (i) { A.pris[i] = q.pris[i]; }); var G = E.grille(q.grille), ecart = 0; G.forEach(function (n, i) { if (n !== A.G[i]) ecart++; }); if (ecart > 330) { G.forEach(function (n, i) { A.G[i] = n; }); } var t = maintenant(); A.G.forEach(function (n, i) { if (n && n !== A.vu[i] && !(t - A.vuA[i] < 0.8)) poser(i, n); }); };
    return A;
  }
  function teint(j, k) { return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: TEINTES[k] || j.couleur }; }
  function part(n) { return Math.round((n || 0) / (E.COUR.l * E.COUR.h) * 100) + '\u00a0%'; }
  // Dix messages par seconde seulement : entre deux, le rouleau continue sur sa lancée au lieu de freiner.
  function suivre(o, v, dt) {
    var t = maintenant(), q; if (o.x === undefined) { o.x = v[0]; o.y = v[1]; o.a = v[2]; } if (o.v !== v) { if (o.v && t > o.t) { q = Math.max(0.08, t - o.t); o.dx = borne((v[0] - o.v[0]) / q, -30, 30); o.dy = borne((v[1] - o.v[1]) / q, -30, 30); } o.v = v; o.t = t; }
    q = Math.min(0.16, t - o.t); o.x = vers(o.x, v[0] + (o.dx || 0) * q, dt, 14); o.y = vers(o.y, v[1] + (o.dy || 0) * q, dt, 14); var e = v[2] - o.a; o.a += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-dt * 10)); return o; }
  M.peinture = function (d, envoyer, s) {
    var A = atelier(d), T = d.public.secondes, id = s.moi.id, k = A.k(id), n = Object.keys(d.public.rangs).length, z = E.departRouleau(k - 1, n), W = { x: z[0], y: z[1], a: z[2] }, moi = teint(O.moiDe(s), k), h1 = depuis(d.ecoule), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, baton = null, manche = [0, 0], compteA = 0, veut = false, anneau = -1, cam = { x: W.x, y: W.y }, autres = s.joueurs.filter(function (j) { return j.id !== id && d.public.rangs[j.id] !== undefined; }), repris = h1() > 1.5, dirige = false, zone = { x: 0, y: 0, r: 1 };
    // Le joystick naît sous le pouce, où qu'il se pose, et le suit s'il s'éloigne. Lâché, le rouleau continue tout droit.
    Direct.partage = true; S.doigt(function (p) { baton = { x: p[0], y: p[1], dx: 0, dy: 0 }; if (Math.hypot(p[0] - zone.x, p[1] - zone.y) < zone.r * 1.25) { baton.x = zone.x; baton.y = zone.y; } tirer(p); }, tirer, function () { baton = null; });
    function tirer(p) { if (!baton) return; var r = zone.r, a = p[0] - baton.x, b = p[1] - baton.y, m = Math.hypot(a, b); if (m > r) { baton.x += a * (1 - r / m); baton.y += b * (1 - r / m); a *= r / m; b *= r / m; baton.x = borne(baton.x, r * 1.3, S.L * 0.6); baton.y = borne(baton.y, zone.y - r * 0.4, S.H - r * 1.3); } baton.dx = a / r; baton.dy = b / r; }
    var boost = h('button.ep-boost', { type: 'button', 'aria-label': 'Boost' }, h('b', {}, 'Boost'), h('small', {}, 'trait fin')); boost.style.setProperty('--c', TEINTES[k]);
    boost.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); veut = true; try { boost.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (x) { boost.addEventListener(x, function () { veut = false; }); }); ['touchstart', 'touchmove'].forEach(function (x) { boost.addEventListener(x, function (e) { e.preventDefault(); }, { passive: false }); }); S.el.appendChild(boost);
    function direct(qui, v) {
      var e = A.pas(qui, v); if (qui !== id) return; if (e.pot) { B.dire('Splash !', '#ffe36b', true); notes([[140, 0, 0.18], [420, 0.04, 0.12], [780, 0.1, 0.12]], 'triangle'); Effets.vibrer([60, 30, 120]); } else if (e.boucle > 12) { B.dire('Boucle ! +' + e.boucle, '#7fffc0', e.boucle > 30); notes(e.boucle > 30 ? SONS.bravo : SONS.mieux); Effets.vibrer(e.boucle > 30 ? [60, 40, 160] : 70); }
    }
    function peindre(g, L, H, t, dt) {
      var sec = h1(), cap = null, avant = W.boost, x0, y0, m; if (sec >= T) return terminer(); if (repris) { repris = false; W.x = cam.x = 48; W.y = cam.y = 27; } // une page rechargée repart du milieu
      if (baton && Math.hypot(baton.dx, baton.dy) > 0.22) { cap = Math.atan2(baton.dy, baton.dx); dirige = true; }
      x0 = W.x; y0 = W.y; E.rouler(W, A.G, k, cap, dt, d.public.palier, veut); A.prevoir(x0, y0, W.x, W.y, k, W.boost); if (W.boost && !avant) { notes([[220, 0, 0.08], [330, 0.05, 0.08], [495, 0.1, 0.14]], 'sawtooth'); Effets.vibrer(40); } if (!W.boost && veut && W.jauge < 0.02) veut = false; // vide : il faut relâcher
      Direct.envoyer([W.x, W.y, Math.atan2(Math.sin(W.a), Math.cos(W.a)), 0, W.boost ? 1 : 0]); if (t - compteA > 0.25) { compteA = t; A.n = E.compter(A.G); } m = Math.round(W.jauge * 50) / 50; if (m !== anneau) { anneau = m; boost.style.setProperty('--j', m * 360 + 'deg'); boost.classList.toggle('ep-vide', m < 0.2 && !W.boost); }
      cam.x = vers(cam.x, W.x + Math.cos(W.a) * 5, dt, 5); cam.y = vers(cam.y, W.y + Math.sin(W.a) * 5, dt, 5); // la vue glisse un peu en avant du rouleau
      var pots = A.pots(sec, t), tous = autres.filter(function (j) { return A.ou[j.id]; }).map(function (j) { var o = suivre(A[j.id] = A[j.id] || {}, A.ou[j.id], dt); return { j: teint(j, A.k(j.id)), x: o.x, y: o.y, a: o.a, fin: A.ou[j.id][4] > 0 }; }).concat([{ j: moi, x: W.x, y: W.y, a: W.a, moi: true, fin: W.boost }]);
      var bas = Math.min(H * 0.36, L * 0.46), haut = H - bas; g.save(); g.beginPath(); g.rect(0, 0, L, haut); g.clip(); D.cour(g, L, haut, t, { peinture: A.peinture, joueurs: tous, pots: pots, eclats: A.eclatsA(t), camera: { x: cam.x, y: cam.y, l: 46 } }); g.restore(); g.fillStyle = '#10231f'; g.fillRect(0, haut, L, bas);
      pots.forEach(function (p) { var q = Math.atan2(p.y - W.y, p.x - W.x), e = Math.hypot(p.x - W.x, p.y - W.y); if (e < 20) return; var X = L / 2 + Math.cos(q) * L * 0.42, Y = haut / 2 + Math.sin(q) * Math.min(haut * 0.42, L * 0.55); g.save(); g.translate(X, Y); g.rotate(q); g.fillStyle = '#ff3d6e'; g.strokeStyle = '#fff'; g.lineWidth = L * 0.01; g.beginPath(); g.moveTo(L * 0.045, 0); g.lineTo(-L * 0.025, L * 0.032); g.lineTo(-L * 0.025, -L * 0.032); g.closePath(); g.stroke(); g.fill(); g.restore(); });
      var lp = L * 0.25, cx = L * 0.505, py = haut + bas * 0.12; D.plan(g, cx - lp / 2, py, lp, { peinture: A.peinture, joueurs: tous, pots: pots }); D.texte(g, part(A.n[k]), cx, py + lp * 0.5625 + bas * 0.2, Math.min(L * 0.1, bas * 0.24), TEINTES[k], '#fff8e8', lp * 1.1); D.texte(g, 'de la cour', cx, py + lp * 0.5625 + bas * 0.37, Math.min(L * 0.04, bas * 0.1), '#a9c8bd');
      zone.r = Math.min(L * 0.135, bas * 0.36); zone.x = L * 0.19; zone.y = haut + bas * 0.5; var bx = baton ? baton.x : zone.x, by = baton ? baton.y : zone.y; manche[0] = vers(manche[0], baton ? baton.dx : 0, dt, 30); manche[1] = vers(manche[1], baton ? baton.dy : 0, dt, 30);
      D.manche(g, bx, by, zone.r, manche[0], manche[1], TEINTES[k], !!baton); B.peindre(g, L / 2, haut * 0.3, Math.min(L * 0.1, H * 0.07), t);
      if (sec < 6 && !dirige) aide(g, 'Dirige ton rouleau avec le joystick', L, H, 0.06); else if (sec > 6 && sec < 9.5) aide(g, 'Ferme une boucle : l’intérieur est à toi', L, H, 0.06); else if (sec > T - 5) D.texte(g, String(Math.ceil(T - sec)), L / 2, haut * 0.14, L * 0.18, '#fff', '#10231f');
    }
    function terminer() { if (fini) return; fini = true; Direct.partage = false; boost.disabled = true; finir(S); envoyer({ fini: true }); }
    return { el: S.el, direct: direct, maj: function (d2) { A.maj(d2.public); }, fin: function () { fini = true; Direct.partage = false; S.fin(); } };
  };
  V.peinture = function (s) {
    var d = s.defi, A = atelier(d), B = O.bulles(), qui = {}, compteA = 0; s.joueurs.forEach(function (j) { qui[j.id] = j; });
    var X = O.tele(s, { maj: function (x) { if (x.defi && x.defi.fam === 'peinture') A.maj(x.defi.public); } }, function (g, L, H, t, dt, sec, JJ) {
      if (t - compteA > 0.3) { compteA = t; A.n = E.compter(A.G); JJ.forEach(function (j) { var x = part(A.n[A.k(j.id)]); X.score(j.id, JJ.length > 6 ? x.replace('\u00a0', '') : x); }); }
      D.cour(g, L, H, t, { noms: true, peinture: A.peinture, pots: A.pots(sec, t), eclats: A.eclatsA(t), joueurs: JJ.map(function (j, i) { var z = E.departRouleau(A.k(j.id) - 1, JJ.length), o = suivre(A[j.id] = A[j.id] || {}, A.ou[j.id] || z, dt); return { j: teint(j, A.k(j.id)), x: o.x, y: o.y, a: o.a, fin: A.ou[j.id] && A.ou[j.id][4] > 0 }; }) });
      var reste = d.public.secondes - sec; if (reste < 5 && reste > 0) D.texte(g, String(Math.ceil(reste)), L / 2, H * 0.42, H * 0.3 * (1 + 0.12 * (reste % 1)), 'rgba(255,255,255,.9)', 'rgba(16,35,31,.6)'); B.peindre(g, L / 2, H * 0.26, H * 0.07, t);
    }), avant = X.direct;
    X.direct = function (id, v) { avant(id, v); if (!qui[id]) return; var e = A.pas(id, v); if (e.pot) { B.dire('Splash ! ' + qui[id].nom, TEINTES[A.k(id)]); notes([[140, 0, 0.18], [420, 0.04, 0.12]], 'triangle'); } else if (e.boucle > 30) { B.dire('Belle boucle ! ' + qui[id].nom + ' +' + e.boucle, TEINTES[A.k(id)], true); notes(SONS.mieux); } };
    X.J.forEach(function (j) { var p = X.el.querySelector('.sc-scores').children[X.J.indexOf(j)]; [p].concat([].slice.call(p.querySelectorAll('[style]'))).forEach(function (x) { x.style.setProperty('--c', TEINTES[A.k(j.id)]); }); }); return X;
  };

  // ---------- les démonstrations ----------
  function mini(g, r) { return function () { D.jeton(g, 0, 0, r, O.MOI); }; }
  DEMOS.tir = function () {
    return function (g, L, H, t) { // viser le canard, tirer, puis laisser passer la mouffette
      var q = t % 5, x = 34 + q * 15, k = q < 1.6 ? q / 1.6 : 1, tir = q > 1.8, G = [{ i: 1, quoi: 'canard', x: x, y: 53, r: 6.2, sens: 1, rang: 1 }, { i: 2, quoi: 'canard', x: x - 24, y: 53, r: 6.2, sens: 1, rang: 1 }, { i: 3, quoi: 'mouffette', x: x + 24, y: 53, r: 6.2, sens: 1, rang: 1 }, { i: 4, quoi: 'canard', x: 120 - q * 12, y: 37, r: 5.4, sens: -1, rang: 0 }, { i: 5, quoi: 'canard', x: 70 - q * 12, y: 37, r: 5.4, sens: -1, rang: 0 }], mx = 92 + (x - 92) * k, my = 38 + 15 * k; if (tir && q > 2.6) { mx = 61 + 6; my = 50; }
      D.stand(g, L, H, t, { cibles: G, s: q, tombes: tir ? { 1: [0, 1.8] } : {}, camera: { x: 72, y: 50, l: Math.max(92, 50 * L / H) }, mires: [{ x: mx, y: my, j: O.MOI, moi: true, tir: tir ? q - 1.8 : 9 }], impacts: tir ? [{ x: 34 + 1.8 * 15, y: 53, age: q - 1.8, quoi: 'canard' }] : [] });
      O.telephone(g, L * 0.86, H * 0.5, H * 0.46, (mx - 80) * 0.5, tir && q < 2.2 ? { doigt: [0, 0.1], onde: (q - 1.8) * 2 } : { dessin: mini(g, H * 0.07) }); O.legende(g, q < 1.7 ? 'Vise avec le téléphone' : q < 3 ? 'Touche pour tirer' : 'Jamais la mouffette !', L, H);
    };
  };
  DEMOS.crepe = function () {
    return function (g, L, H, t) {
      var q = t % 5.2, vole = q > 1.9 && q < 3.3, v = borne((q - 1.9) / 1.4, 0, 1), px = vole ? borne((v - 0.3) / 0.5, 0, 1) * 0.8 : q >= 3.3 ? 0.8 * borne(1 - (q - 3.3), 0, 1) : 0; D.port(g, L, H); D.place(g, t, { x: L * 0.42, y: H * 0.68, r: H * 0.17, large: H * 0.36, px: px, cx: vole ? v * 0.8 : px, vers: 0.8, sous: vole ? px > 0.55 : undefined, z: vole ? 4 * v * (1 - v) : 0, face: q >= 3.3 ? 1 : 0, c: [q < 1.9 ? 0.4 + q * 0.3 : 1, q >= 3.3 ? (q - 3.3) * 0.4 : 0], etat: vole ? 'vole' : 'cuit', age: 0, tourne: v * 3, crepes: 2, haut: H * 0.42 });
      O.telephone(g, L * 0.86, H * 0.46 - (q > 1.8 && q < 2 ? H * 0.1 : 0), H * 0.46, vole ? px * 26 : 0, { dessin: mini(g, H * 0.07) }); O.legende(g, q < 1.8 ? 'Laisse dorer' : q < 2.3 ? 'Un coup sec vers le haut !' : vole ? 'Penche : la poêle sous la crêpe' : 'L’autre face, puis l’assiette', L, H);
    };
  };
  DEMOS.liane = function () {
    return function (g, L, H, t) { var a = t * 0.72 + 0.5 * Math.sin(t * 0.8), w = 0.72 + 0.4 * Math.cos(t * 0.8), q = ((a - Math.round(a)) / w + 0.22) / 0.44, saut = q > 0 && q < 1; D.jungle(g, L, H, t, { angle: a, vite: w, colere: w > 0.95, k: 0.24, joueurs: [{ j: O.LUI, x: 0.36, h: saut ? 4 * q * (1 - q) : 0 }, { j: O.MOI, x: 0.52, h: saut ? 4 * q * (1 - q) : 0, moi: true }] }); O.telephone(g, L * 0.86, H * 0.46 - (saut ? H * 0.09 * Math.sin(q * PI) : 0), H * 0.42, 0, { dessin: mini(g, H * 0.07) }); O.legende(g, w > 0.95 ? 'Elle accélère…' : w < 0.5 ? '… et elle ralentit' : 'Lève le téléphone quand elle passe', L, H); };
  };
  DEMOS.moutons = function () {
    var T = { betes: [['blanc', 0.2], ['blanc', 1], ['noir', 1.9], ['loup', 2.8], ['blanc', 3.7]].map(function (b, i) { return { t: b[1], quoi: b[0], d: 2.4, voie: i % 3, sens: 1, taille: 1 }; }) };
    return function (g, L, H, t) { var q = t % 6.6, n = T.betes.filter(function (b) { return b.quoi === 'blanc' && q > b.t + 1.2; }).length, vient = T.betes.some(function (b) { return b.quoi === 'blanc' && q > b.t + 1.2 && q < b.t + 1.45; }), faux = T.betes.filter(function (b) { return b.quoi !== 'blanc' && q > b.t + 0.9 && q < b.t + 1.6; })[0]; D.pre(g, L, H, t, { T: T, s: q }); O.telephone(g, L * 0.87, H * 0.42, H * 0.44, 0, { doigt: vient ? [0, 0.15] : null, onde: 0.4, dessin: function () { D.texte(g, String(n), 0, 0, H * 0.18, '#fff7d6'); } }); O.legende(g, faux ? faux.quoi === 'noir' ? 'Un noir : ne compte pas' : 'Un loup déguisé : ne compte pas' : 'Touche à chaque mouton blanc', L, H); };
  };
  DEMOS.peinture = function () {
    var A = null, q0 = 9, W, coins = [[66, 14], [66, 40], [32, 40], [32, 14], [48, 14]], k;
    return function (g, L, H, t, dt) { // un tour de cour, et la boucle se remplit
      var q = t % 9; if (!A || q < q0) { A = { G: E.grille(), peinture: D.peinture([null, O.MOI.couleur, O.LUI.couleur]) }; W = { x: 40, y: 14, a: 0 }; k = 0; } q0 = q; if (k < coins.length) { var x = W.x, y = W.y; if (Math.hypot(coins[k][0] - x, coins[k][1] - y) < 3) k++; if (k < coins.length) { E.rouler(W, A.G, 1, Math.atan2(coins[k][1] - y, coins[k][0] - x), dt * 1.5); E.barbouiller(A.G, x, y, W.x, W.y, 1, false, function (i) { A.peinture.poser(i, 1); }).forEach(function (i) { A.peinture.poser(i, 1); }); } }
      D.cour(g, L, H, t, { peinture: A.peinture, pots: [], camera: { x: 52, y: 27, l: Math.max(80, 48 * L / H) }, joueurs: [{ j: O.MOI, x: W.x, y: W.y, a: W.a, moi: true }] }); O.telephone(g, L * 0.88, H * 0.44, H * 0.44, 0, { dessin: function () { D.manche(g, 0, 0, H * 0.085, Math.cos(W.a) * 0.8, Math.sin(W.a) * 0.8, O.MOI.couleur, true); } }); O.legende(g, k < 2 ? 'Dirige ton rouleau au joystick' : k < coins.length ? 'Ferme la boucle…' : '… tout l’intérieur est à toi', L, H);
    };
  };

  Object.keys(M).forEach(function (k) { J.manettes[k] = M[k]; Manettes[k] = M[k]; });
})();
