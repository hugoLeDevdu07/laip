// Minuit moins cinq, côté écrans : la conduite et les épreuves au téléphone, la tournée sur la télé. La 3D est dans noel-dessin.js.
var Modules = window.Modules || {};
Modules.noel = (function () {
  var D = NoelDessin, P = NoelPiste, OBJETS = [['⛄', 'Boule de neige', 'Vise un rival. Il a presque une seconde pour s’écarter'], ['🌶️', 'Piment', 'Le renne fonce devant et traverse tout, mais il tourne mal'], ['🧲', 'Aimant', 'Les paquets viennent à toi, mais tu passes derrière les autres'], ['🍷', 'Vin chaud', 'Tes livraisons valent une fois et demie, mais le renne zigzague'], ['🔔', 'Grosse cloche', 'Repousse tous ceux qui t’entourent, et chacun perd un paquet']];
  // Sans alcool dans la partie, le vin chaud devient du chocolat : mêmes effets.
  function boisson(s) { var v = s.options && s.options.alcool; OBJETS[3][0] = v ? '🍷' : '☕'; OBJETS[3][1] = v ? 'Vin chaud' : 'Chocolat chaud'; }
  // Chaque épreuve : un signe, un nom, ce qu'il faut faire avec les capteurs, et sans.
  var JEU = {
    givre: ['🧊', 'Traîneaux givrés', 'Secoue ton téléphone pour briser la glace', 'Tapote vite pour briser la glace', 'Secouez pour briser la glace'], cheminee: ['🧱', 'Cheminée bouchée', 'Tape à gauche ou à droite, dans l’ordre', '', 'Tapez du bon côté, dans l’ordre'],
    nez: ['👃', 'Allume le nez', 'Souffle : garde le nez allumé, sans éternuer', 'Appuie et relâche : garde le nez allumé, sans éternuer', 'Soufflez, mais pas trop fort'], pile: ['📦', 'La pile de cadeaux', 'Penche ton téléphone pour garder la pile droite', 'Glisse le doigt pour garder la pile droite', 'Penchez pour garder la pile droite'],
    chat: ['🐈‍⬛', 'Le chat du salon', 'Tape pour grignoter. Stop quand il ouvre l’œil', '', 'Tapez pour grignoter, stop quand il ouvre l’œil'], sapin: ['🎄', 'Le grand sapin', 'Fais vite ce que dit le sapin', 'Fais vite ce que dit le sapin', 'Faites vite ce que dit le sapin'],
  };
  var ORDRES = { secoue: ['🫨', 'SECOUE'], tape: ['👇', 'TAPE'], gauche: ['⬅️', 'PENCHE À GAUCHE'], droite: ['➡️', 'PENCHE À DROITE'], stop: ['✋', 'NE BOUGE PLUS'] }, SANS = { secoue: 'FROTTE', gauche: 'GLISSE À GAUCHE', droite: 'GLISSE À DROITE' };
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function virgule(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function vif(s) { return ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0; }
  function ieme(p) { return p === 1 ? '1er' : p + 'e'; }
  function placeDe(T, i) { return 1 + T.j.filter(function (x) { return x[3] > T.j[i][3]; }).length; }
  // En pleine tournée, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- les bruits ----------
  var dernier = {};
  function bruiter(v, tele, moi) {
    var q = v[0], t = performance.now(), son = Son.actif, crie = son || !tele, mien = tele || v[1] === moi; function rare(ms) { if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
    if ((q === 'choc' || (q === 'epaule' || q === 'pousse') && (tele || v[2] === moi || v[1] === moi)) && (mien || v[2] === moi) && crie && rare(250)) Effets.cri('impact', 0.5); if (q === 'fusee' && crie && rare(700)) Effets.cri('explosion', 0.35); if (q === 'ecroule' && mien && crie && rare(400)) Effets.cri('impact', 0.7);
    if (!son) return;
    if (q === 'livre' && mien) Son.jouer(v[3] >= 2 ? [[784, 0, 0.09], [1047, 0.08, 0.09], [1319, 0.16, 0.09], [1568, 0.24, 0.3]] : [[1047, 0, 0.08], [1568, 0.07, 0.2]]); if (q === 'prend' && mien && rare(60)) Son.jouer([[660, 0, 0.05], [880, 0.04, 0.08]], 'triangle'); if (q === 'objet' && mien) Son.jouer([[784, 0, 0.07], [988, 0.06, 0.07], [1175, 0.12, 0.16]]);
    if (q === 'cloche') Son.jouer([[392, 0, 0.5], [784, 0, 0.35], [1175, 0.02, 0.6]]); if (q === 'elan' && (mien || v[2] === moi)) Son.souffle(0.35, 1800, 0.5); if (q === 'contre') Son.jouer([[1200, 0, 0.05], [1600, 0.04, 0.12]], 'square');
    if (q === 'brule' && mien) Son.souffle(0.5, 1500, 0.5); if (q === 'rate' && mien && rare(150)) Son.jouer([[330, 0, 0.1], [220, 0.09, 0.18]], 'triangle'); if (q === 'vent') Son.souffle(2.6, 700, 0.5); if (q === 'piment' && mien) Son.souffle(1, 1200, 0.6); if (q === 'lance') Son.jouer([[400, 0, 0.06], [900, 0.05, 0.1]], 'triangle');
    if (q === 'epreuve' || q === 'envol') { Son.souffle(0.9, 2400, 0.4); Son.jouer([[523, 0.15, 0.1], [659, 0.25, 0.1], [784, 0.35, 0.25]]); } if (q === 'go') Son.jouer([[988, 0, 0.12], [1319, 0.1, 0.3]]); if (q === 'classe') Son.jouer([[784, 0, 0.12], [784, 0.13, 0.12], [1047, 0.26, 0.45]]);
    if (q === 'craque') { Son.souffle(0.35, 5000, 0.5); Son.jouer([[1800, 0, 0.05], [2400, 0.04, 0.09]], 'triangle'); } if (q === 'tombe' && mien) Son.jouer([[600, 0, 0.08], [300, 0.08, 0.1], [1047, 0.2, 0.2]]); if ((q === 'monte' || q === 'croque') && mien && rare(70)) Son.jouer([[880, 0, 0.06], [1319, 0.05, 0.12]]);
    if (q === 'atchoum') Son.souffle(0.4, 3000, 0.8); if (q === 'vu') Son.jouer([[900, 0, 0.12], [600, 0.1, 0.12], [900, 0.2, 0.25]], 'sawtooth'); if (q === 'faux' && mien && rare(120)) Son.jouer([[196, 0, 0.12]], 'square');
  }

  // ---------- morceaux communs ----------
  function signe(t, sens) { return h('span.no-geste.' + sens, { 'aria-hidden': 'true' }, t); }
  function regles(capteur) {
    var l = [[signe('📱', 'penche'), capteur === false ? 'Glisse le doigt pour diriger' : 'Penche ton téléphone pour diriger', 'Le doigt marche aussi : pose-le et glisse.'], [h('span', {}, '🎁'), 'Attrape les paquets', 'Cinq au plus dans le traîneau.'], [h('span.no-toit'), 'Lâche au-dessus du vert', 'Une livraison. La cheminée dorée en vaut deux, la rouge brûle le paquet.'], [signe('🛷', 'pousse'), 'Pousse tes rivaux', 'Le bouton te jette sur le plus proche. S’il a plus de paquets que toi, tu lui en voles un. S’il te fonce dessus, pousse aussi pour contrer.'], [signe('🎄', 'secoue'), 'En route, deux épreuves', 'Le premier y gagne 5 livraisons, le dernier rien.']];
    return h('ul.no-regles', {}, l.map(function (x) { return h('li', {}, x[0], h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); }));
  }
  function resultats(s) {
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[a.id].place - L[b.id].place; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : l.points ? '' : '.perd') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.neutre ? '·' : l.ok ? '🎅' : l.place), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + virgule(l.points), h('small', {}, 'total ' + virgule(j.pos)))); }));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, virgule(c.pos) + (c.pos > 1 ? ' pts' : ' pt'))); }))); }
  function titre(s) { return (s.total > 1 ? 'Tournée ' + s.manche + ' sur ' + s.total : 'La tournée') + (s.monde ? ' · ' + s.monde.heure : ''); }
  function double(f) { return f > 1 ? h('span.no-double', {}, 'compte double') : null; }

  // L'angle du téléphone, de -1 (à gauche) à 1 (à droite), qu'il soit tenu droit ou presque à plat. Rien sans capteur.
  // Le zéro suit la main : chacun tient son téléphone un peu de travers. On le règle avant de partir et avant chaque épreuve, de 12 degrés au plus.
  var zero = 0, doux = 0; function regler() { var a = angle(); if (a !== null) zero += (borne(a, -12, 12) - zero) * 0.25; }
  function penchant(plein) {
    var a = angle(); if (a === null) return null; a -= zero; var s = a < 0 ? -1 : 1, u = borne((Math.abs(a) - 2) / plein, 0, 1); return s * u * (0.65 + 0.35 * u);
  }
  // En vol : la main tremble, on lisse ; et tout ce qui se prend ou se livre est sur sept voies, alors le traîneau se cale doucement dessus.
  function voler(plein) { var p = penchant(plein); if (p === null) return null; doux += (p - doux) * 0.4; return doux; }
  function caler(x) { var v = Math.round(x * P.DEMI / 3), d = (x * P.DEMI - v * 3) / 1.5; if (Math.abs(v) > 3) return x; return borne((v * 3 + 1.5 * d * Math.abs(d)) / P.DEMI, -1, 1); }
  function angle() {
    if (!Capteurs.actif || !Capteurs.incline) return null; var r = Math.PI / 180, b = Capteurs.beta * r, c = (Capteurs.gamma || 0) * r, x = Math.cos(b) * Math.sin(c), droit = Math.sqrt(x * x + Math.sin(b) * Math.sin(b)), a;
    if (droit < 0.4 || Capteurs.roulis === null) a = Math.asin(borne(x, -1, 1)) / r; else { a = ((Capteurs.roulis + 180) % 360 + 360) % 360 - 180; if (Math.abs(a) > 90) a -= a > 0 ? 180 : -180; }
    return a;
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, Ta = 0, sc = null, cle = null, vues = {}, plein = null, compte = null, annoncer = null, n = Date.now() % 1e9, doigt = null, cible = 0, envoye = 9, envoyeA = 0, ep = null, conseilA = '', fond = 0.2, chaud = '';
    var bandeau = h('div.no-bandeau', { role: 'status' }), zone = h('div.no-zone'), score = h('b.no-score'), rang = h('small'), sac = h('div.no-sac', { role: 'img' }), SAC = [0, 1, 2, 3, 4].map(function () { var e = h('i', {}, '🎁'); sac.appendChild(e); return e; }), alerte = h('div.no-alerte'), consigne = h('p.no-consigne');
    var objet = h('button.no-objet', { type: 'button', 'aria-label': 'Objet' }), lacher = h('button.no-lacher', { type: 'button' }, h('span', { 'aria-hidden': 'true' }, '🎁'), h('b', {}, 'LÂCHER')), jaugeP = h('i'), motP = h('b', {}, 'POUSSER'), pousser = h('button.no-pousser', { type: 'button', 'aria-label': 'Pousser le rival le plus proche' }, jaugeP, h('span', { 'aria-hidden': 'true' }, '💥'), motP), pion = h('span.pion', { style: '--c:' + moi.couleur }, moi.emoji), pointe = h('i.no-pointe'), rail = h('div.no-rail', { 'aria-hidden': 'true' }, h('div.no-piste', {}, pointe, pion), h('p', {}, ''));
    var vol = h('div.no-vol', {}, rail, consigne, h('div.no-boutons', {}, objet, lacher, pousser)), pupitre = h('div.no-ep'), voile = h('div.no-voile');
    var terrain = h('div.no-terrain', {}, zone, alerte, bandeau, vol), el = h('main.no-tel', {}, h('div.no-tete', {}, h('div.no-moi', {}, score, rang), sac, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), terrain, pupitre, voile);
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(x); }); else e.addEventListener('click', f); e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); x.stopPropagation(); f(x); } }); return e; }
    function rangMoi() { return S.monde ? S.monde.lutins.indexOf(moi.id) : -1; }
    function mien() { var i = rangMoi(); return T && i >= 0 ? T.j[i] : null; }
    function joue() { return S.phase === 'jeu' && !S.pause && !!mien(); }
    function enVol() { return joue() && !T.e; }
    toucher(lacher, larguer); toucher(objet, servir); toucher(pousser, foncer);
    function foncer() { if (enVol() && !(mien()[7] > 0)) { Effets.vibrer('touche'); geste({ a: 1 }); } }
    function larguer() { if (!enVol()) return; geste({ l: 1 }); lacher.classList.remove('part'); void lacher.offsetWidth; lacher.classList.add('part'); Effets.vibrer('touche'); }
    function servir() { if (enVol() && mien()[4]) { Effets.vibrer('touche'); geste({ o: 1 }); } }

    // ----- la conduite : pencher, ou glisser le doigt n'importe où. Le doigt posé passe avant. -----
    terrain.addEventListener('pointerdown', function (e) { if (!enVol() || doigt) return; e.preventDefault(); doigt = { id: e.pointerId, x: e.clientX, d: cible }; try { terrain.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } });
    terrain.addEventListener('pointermove', function (e) { if (!doigt || e.pointerId !== doigt.id) return; var l = terrain.clientWidth * 0.42, v = doigt.d + (e.clientX - doigt.x) / l; cible = borne(v, -1, 1); if (cible !== v) { doigt.d = cible; doigt.x = e.clientX; } });
    function lever(e) { if (doigt && e.pointerId === doigt.id) doigt = null; } terrain.addEventListener('pointerup', lever); terrain.addEventListener('pointercancel', lever);
    var touches = {}; function clavier(e) {
      if (!joue() || document.querySelector('.feuille')) return; var bas = e.type === 'keydown', k = e.key; if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); touches[k] = bas; if (ep && ep.cote && bas && !e.repeat) ep.cote(k === 'ArrowLeft' ? 0 : 1); return; }
      if ((k === 'e' || k === 'E' || k === 'p' || k === 'P') && bas && !e.repeat) { foncer(); return; } if (k === ' ' || k === 'ArrowDown') { e.preventDefault(); if (ep && ep.appuyer) return ep.appuyer(bas); if (bas && !e.repeat) { if (ep && ep.taper) ep.taper(); else larguer(); } } if ((k === 'ArrowUp' || k === 'Enter') && bas && !e.repeat) { if (ep && ep.secouer) ep.secouer(); else servir(); }
    }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier);
    // Quinze fois par seconde : où l'on va, et ce que l'épreuve demande en continu.
    var tic = setInterval(function () {
      if (S.phase === 'decompte' || T && T.e && T.e.p !== 1) regler(); if (!joue()) return; var t = performance.now(), cl = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0);
      if (T.e) { if (ep && ep.tic) ep.tic(cl); return; } if (cl) cible = borne(cible + cl * 0.1, -1, 1); else if (!doigt) { var p = voler(28); if (p !== null) cible = p; }
      var va = caler(cible); if (Math.abs(va - envoye) > 0.015 || t - envoyeA > 900) { envoye = va; envoyeA = t; geste({ n: ++n, x: Math.round(va * 100) / 100 }); } situer(); armer();
    }, 66);
    function situer() { var m = mien(); if (sc || !m) return; pion.style.left = 50 + m[0] / 100 / P.DEMI * 43 + '%'; pointe.style.left = 50 + caler(cible) * 43 + '%'; }
    // Le bouton s'allume quand un paquet lâché maintenant tomberait dans une cheminée.
    var toits = null; function armer() {
      var m = mien(), k = ''; if (m && enVol() && m[2]) { var c = S.monde.graine + '.' + T.s; if (!toits || toits.c !== c) toits = { c: c, l: P.vol(S.monde.graine, S.monde.lieu, T.s, S.monde.long[T.s], S.monde.lutins.length).filter(function (q) { return q.type === 'cheminee' || q.type === 'dore'; }) }; var V = T.V / 100, s = T.D / 100 + m[1] / 100 + V * Math.min(0.25, (performance.now() - Ta) / 1000), x = m[0] / 100;
        toits.l.forEach(function (q) { if (T.p.indexOf(q.i) < 0 && Math.abs(q.x - x) < P.VISE.toit - 0.15 && q.s > s - V * P.VISE.apres * 0.6 && q.s < s + V * P.VISE.avant * 0.95) k = k === 'dore' ? k : q.type; }); }
      if (lacher.vise !== k) { lacher.vise = k; lacher.classList.toggle('vise', !!k); lacher.classList.toggle('dore', k === 'dore'); }
      var r = m ? m[7] || 0 : 0, pres = null, dp = 650; if (m && enVol()) T.j.forEach(function (q) { var e = Math.abs(q[0] - m[0]); if (q !== m && e < dp && !(q[5] & 65)) { dp = e; pres = q; } }); var mp = pres && pres[2] > m[2] ? 'VOLER' : 'POUSSER'; if (motP.textContent !== mp) motP.textContent = mp; pousser.classList.toggle('rien', r > 0 || !pres); jaugeP.style.transform = 'scaleY(' + borne(r / 50, 0, 1) + ')';
    }

    // ----- les épreuves -----
    function envoyeur(q) { var k = 0, m = null; return function () { k++; if (!m) m = setTimeout(function () { m = null; var x = k; k = 0; geste({ k: Math.min(6, x), q: q }); }, 90); }; }
    function graine() { return S.monde.graine + T.s; }
    function depuis() { return T.e ? T.e.t / 100 + (S.pause ? 0 : Math.min(0.25, (performance.now() - Ta) / 1000)) : 0; } // l'heure de l'épreuve, à l'image près
    function secouable() { return Capteurs.actif; }
    var EP = {
      givre: function () {
        var g = envoyeur('s'), bloc = h('span.no-bloc', { 'aria-hidden': 'true' }, '🧊'), pad = h('button.no-pad', { type: 'button' }, bloc, h('b', {}, secouable() ? 'SECOUE !' : 'TAPOTE !'), h('small', {}, secouable() ? 'ou tapote ici' : 'le plus vite possible')), a = 0;
        function coup() { if (!enJeu()) return; g(); a = -a || 7; bloc.style.transform = 'rotate(' + a + 'deg) scale(' + (1.12 + Math.random() * 0.12) + ')'; Effets.vibrer(12); if (Son.actif) Son.souffle(0.05, 4000, 0.25); }
        toucher(pad, coup); return { el: pad, secouer: coup, taper: coup, maj: function (m) { bloc.style.fontSize = Math.max(56, 104 - m[0] / 10 % 22 * 2) + 'px'; } };
      },
      cheminee: function () {
        var L = P.cotes(graine()), i = 0, vu = 0, file = h('div.no-file', { 'aria-hidden': 'true' }), B = [['◀', 'GAUCHE'], ['▶', 'DROITE']].map(function (x, c) { return toucher(h('button.no-cote', { type: 'button', 'aria-label': x[1] }, h('span', {}, x[0]), h('b', {}, x[1])), function () { cote(c); }); });
        function montrer() { remplir(file, [0, 1, 2, 3, 4].map(function (k) { return h('i' + (L[i + k] ? '.d' : '.g'), {}, L[i + k] ? '▶' : '◀'); })); B.forEach(function (b, c) { b.classList.toggle('vif', c === L[i]); }); }
        // Le téléphone avance tout de suite ; le PC a le dernier mot si un coup s'est perdu.
        function cote(c) { if (!enJeu()) return; geste({ c: c }); vu = performance.now(); if (c === L[i]) { i++; Effets.vibrer(14); if (Son.actif) Son.jouer([[300 + i % 12 * 40, 0, 0.05]], 'triangle'); } else { Effets.vibrer('rate'); B[c].classList.remove('mal'); void B[c].offsetWidth; B[c].classList.add('mal'); } montrer(); }
        montrer(); return { el: h('div.no-cotes', {}, file, B[0], B[1]), cote: cote, maj: function () { var k = T.e.j[rangMoi()][4]; if (k !== i && performance.now() - vu > 350) { i = k; montrer(); } } };
      },
      nez: function () {
        var appui = false, f = 0, envoi = 0, dit = -1, entendu = performance.now(), jauge = h('i'), nez = h('span.no-nez', { 'aria-hidden': 'true' }), mot = h('b', {}, ''), petit = h('small', {}, ''), pad = h('button.no-pad.no-souffle', { type: 'button' }, nez, mot, petit), el2 = h('div.no-nezbox', {}, h('div.no-jauge', { 'aria-hidden': 'true' }, h('s'), jauge), pad);
        function appuyer(v) { appui = v; } pad.addEventListener('pointerdown', function (e) { e.preventDefault(); if (Micro.possible() && !Micro.analyse && !Micro.attend && !enJeu()) Micro.demander().catch(function () { /* refusé : appuyer marche aussi */ }); appuyer(true); try { pad.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } }); ['pointerup', 'pointercancel'].forEach(function (x) { pad.addEventListener(x, function () { appuyer(false); }); });
        return { el: el2, appuyer: appuyer, tic: function () {
          var x = 0, t = performance.now(); if (Micro.analyse) { var v = Micro.niveau(); fond = Math.min(0.5, fond + (v - fond) * (v < fond ? 0.2 : 0.004)); x = borne((v - Math.max(0.2, fond + 0.1)) / 0.3, 0, 1); if (x > 0.2) entendu = t; } f = appui ? 1 : x; if (enJeu() && (Math.abs(f - dit) > 0.05 || t - envoi > 600)) { dit = f; envoi = t; geste({ n: ++n, b: Math.round(f * 100) / 100 }); }
        }, maj: function (m) {
          var g = m[1] / 100, k = m[3] ? 'atchoum' : g > 0.86 ? 'trop' : g > 0.55 ? 'bien' : 'peu'; jauge.style.transform = 'scaleY(' + g + ')'; jauge.className = k; nez.style.transform = 'scale(' + (0.7 + g * 0.5) + ')'; nez.style.background = 'rgb(' + Math.round(110 + g * 145) + ',' + Math.round(20 + g * g * 60) + ',30)'; nez.style.boxShadow = '0 0 ' + Math.round(g * 60) + 'px rgba(255,70,40,' + g + ')';
          mot.textContent = { atchoum: 'ATCHOUM !', trop: 'MOINS FORT !', bien: 'PARFAIT, TIENS', peu: Micro.analyse ? 'SOUFFLE' : 'APPUIE' }[k]; petit.textContent = Micro.analyse ? performance.now() - entendu > 3000 ? 'Je n’entends rien : pose le doigt' : 'dans le micro, ou pose le doigt' : 'garde le doigt posé, puis relâche'; if (k === 'trop' && chaud !== 'trop') Effets.vibrer('alerte'); chaud = k;
        } };
      },
      pile: function () {
        var g = null, val = 0, dit = 9, envoi = 0, l = [], tour = h('div.no-tour', { 'aria-hidden': 'true' }), k, nb = h('b.no-nb'), fl = h('b.no-fl', {}, ''); for (k = 0; k < 10; k++) { var c = h('i', { style: '--c:' + ['#e2352b', '#1f8a5a', '#2f62d0', '#ffd23f', '#b04fd0'][k % 5] }); l.push(c); tour.appendChild(c); }
        var boite = h('div.no-pad.no-pile', {}, tour, h('p', {}, nb, ' paquets'), fl); boite.addEventListener('pointerdown', function (e) { e.preventDefault(); g = { id: e.pointerId, x: e.clientX }; val = 0; try { boite.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } }); boite.addEventListener('pointermove', function (e) { if (g && e.pointerId === g.id) val = borne((e.clientX - g.x) / (boite.clientWidth * 0.4), -1, 1); }); ['pointerup', 'pointercancel'].forEach(function (x) { boite.addEventListener(x, function () { g = null; val = 0; }); });
        return { el: boite, tic: function (cl) { var p = g ? val : cl ? cl * 0.55 : (penchant(26) || 0), t = performance.now(); if (enJeu() && (Math.abs(p - dit) > 0.03 || t - envoi > 600)) { dit = p; envoi = t; geste({ n: ++n, p: Math.round(p * 100) / 100 }); } },
          maj: function (m) { var a = m[1] / 100, q = Math.min(10, Math.floor(m[2] / 10)), y = 0, x = 0; nb.textContent = Math.floor(m[2] / 10); l.forEach(function (e, i) { var b = a * (0.4 + i * 0.11); e.style.opacity = i < q ? 1 : 0; e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (-y).toFixed(1) + 'px) rotate(' + b.toFixed(3) + 'rad)'; x += Math.sin(b) * 17; y += Math.cos(b) * 17; }); fl.textContent = m[3] ? 'Patatras !' : a > 0.22 ? '◀ À GAUCHE' : a < -0.22 ? 'À DROITE ▶' : 'TIENS BON'; boite.classList.toggle('mal', !!m[3]); boite.classList.toggle('chaud', Math.abs(a) > 0.45); } };
      },
      chat: function () {
        var g = envoyeur('t'), W = P.chat(graine(), P.EPREUVES.chat.jeu), bis = h('span.no-biscuit', { 'aria-hidden': 'true' }, '🍪'), mot = h('b', {}, 'TAPE !'), petit = h('small', {}, ''), pad = h('button.no-pad.no-chat', { type: 'button' }, bis, mot, petit), a = 0, etat = '';
        function coup() { if (!enJeu()) return; g(); if (etat) return; a = -a || 9; bis.style.transform = 'rotate(' + a + 'deg) scale(.9)'; Effets.vibrer(10); if (Son.actif) Son.souffle(0.04, 2500, 0.3); }
        toucher(pad, coup); return { el: pad, taper: coup, maj: function (m) { var t = depuis(), w = W.filter(function (x) { return t < x[2]; })[0], k = m[3] ? 'puni' : w && t >= w[1] ? 'oeil' : w && t >= w[0] ? 'oreille' : ''; if (!enJeu()) k = ''; if (k !== etat) { if (k === 'oeil' || k === 'puni') Effets.vibrer('alerte'); etat = k; pad.setAttribute('data-oeil', k); mot.textContent = { puni: 'REPÉRÉ !', oeil: 'NE BOUGE PLUS !', oreille: 'ATTENTION…', '': 'TAPE !' }[k]; bis.textContent = k === 'oeil' || k === 'puni' ? '👁️' : '🍪'; bis.style.transform = ''; } petit.textContent = Math.floor(m[0] / 50) + (m[0] >= 100 ? ' biscuits' : ' biscuit'); } };
      },
      sapin: function () {
        var t1 = envoyeur('t'), s1 = envoyeur('s'), L = P.ordres(graine()), ic = h('span.no-ordre', { 'aria-hidden': 'true' }), mot = h('b', {}, ''), barre = h('i'), pad = h('div.no-pad.no-sapin', { role: 'button', tabindex: 0 }, ic, mot, h('div.no-barre', {}, barre)), vu = '', tape = 0, g = null, val = 0, sens = 0, dit = 9, envoi = 0;
        function ordre() { var i = Math.floor(depuis() / P.ORDRE); return enJeu() ? L[i] : null; }
        function taper() { if (!enJeu()) return; tape = performance.now(); t1(); Effets.vibrer(12); }
        // Frotter remplace secouer. Un doigt qui glisse n'est donc pas une tape : on attend de savoir.
        pad.addEventListener('pointerdown', function (e) { e.preventDefault(); if (g) { taper(); return; } g = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, m: 0 }; val = 0; sens = 0; if (ordre() === 'tape') { taper(); g.t = 1; } try { pad.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } });
        pad.addEventListener('pointermove', function (e) { if (!g || e.pointerId !== g.id) return; var d = e.clientX - g.x; g.m = Math.max(g.m, Math.abs(e.clientX - g.x0), Math.abs(e.clientY - g.y0)); val = borne((e.clientX - g.x0) / (pad.clientWidth * 0.22), -1, 1); if (Math.abs(d) > 22) { var k = d > 0 ? 1 : -1; g.x = e.clientX; if (sens && k !== sens && ordre() === 'secoue') { s1(); Effets.vibrer(12); } sens = k; } });
        ['pointerup', 'pointercancel'].forEach(function (x) { pad.addEventListener(x, function (e) { if (g && e.pointerId === g.id) { if (!g.t && g.m < 14 && x === 'pointerup') taper(); g = null; val = 0; } }); });
        return { el: pad, taper: taper, secouer: function () { if (enJeu() && performance.now() - tape > 300) { s1(); Effets.vibrer(12); } }, tic: function (cl) { var p = g ? val : cl ? cl * 0.9 : penchant(26) || 0, t = performance.now(); if (enJeu() && (Math.abs(p - dit) > 0.06 || t - envoi > 600)) { dit = p; envoi = t; geste({ n: ++n, p: Math.round(p * 100) / 100 }); } },
          maj: function (m) { var o = ordre(), i = Math.floor(depuis() / P.ORDRE), fait = m[4] === i, k = o + i + fait; barre.style.transform = 'scaleX(' + (o ? 1 - depuis() / P.ORDRE % 1 : 0) + ')'; if (k === vu) return; if (fait && o && vu) Effets.vibrer('bien'); vu = k; var capteur = secouable(); ic.textContent = fait ? '✅' : o ? !capteur && o === 'secoue' ? '↔️' : ORDRES[o][0] : '🎄'; mot.textContent = fait ? 'BRAVO' : o ? !capteur && SANS[o] || ORDRES[o][1] : 'Prépare-toi'; pad.setAttribute('data-ordre', fait ? 'fait' : o || ''); } };
      },
    };
    function enJeu() { return joue() && !!T.e && T.e.p === 1; }
    var epCle = ''; function epreuve() {
      var E = T && S.phase !== 'bilan' && S.phase !== 'fin' ? T.e : null, i = rangMoi(), k = E && i >= 0 && vif(S) ? E.y + T.s + S.manche + E.p : ''; el.classList.toggle('no-epreuve', !!k); if (k === epCle) { if (k && ep && E.p === 1) ep.maj(E.j[i]); if (k && E.p === 0) { var c = pupitre.querySelector('.no-compte'); if (c) c.textContent = Math.max(1, Math.ceil(P.EPREUVES[E.y].avant - E.t / 100)); } return; }
      epCle = k; ep = null; chaud = ''; Capteurs.secousse = null; if (!k) { remplir(pupitre); envoye = 9; return; } var J = JEU[E.y];
      if (E.p === 0) { doigt = null; if (E.y === 'nez') fond = 0.2; var sans = !Capteurs.actif && E.y !== 'nez' || E.y === 'nez' && !Micro.analyse; remplir(pupitre, h('div.no-avant', {}, h('span', { 'aria-hidden': 'true' }, J[0]), h('h2', {}, J[1]), h('p', {}, sans && J[3] || J[2]), h('b.no-compte', {}, Math.ceil(P.EPREUVES[E.y].avant - E.t / 100)))); Effets.vibrer('alerte'); }
      else if (E.p === 1) { ep = EP[E.y](); remplir(pupitre, ep.el); if (ep.secouer) Capteurs.secousse = ep.secouer; ep.maj(E.j[i]); Effets.vibrer('choc'); }
      else { var g = E.g && E.g[i]; remplir(pupitre, g ? h('div.no-avant.no-gain', {}, h('span', { 'aria-hidden': 'true' }, g[0] === 1 ? '🏆' : g[1] ? '🎁' : '🥶'), h('h2', {}, ieme(g[0]) + ' de l’épreuve'), h('p', {}, g[1] ? '+' + virgule(g[1]) + (g[1] >= 2 ? ' livraisons' : ' livraison') : 'Rien cette fois')) : null); if (g) Effets.vibrer(g[0] === 1 ? 'fin' : g[1] ? 'bien' : 'rate'); }
    }

    // ----- ce qu'il faut savoir, là, maintenant -----
    function conseil(m) {
      if (!enVol()) return ['', '']; if (m[5] & 8) return ['Aïe !', 'rouge']; var x = m[0] / 100, i = rangMoi(); if (T.f.some(function (f) { return Math.abs(f[0] - x) < 3 && f[1] > T.D / 100 - 6; })) return ['Fusée ! Écarte-toi', 'rouge']; if (T.b.some(function (b) { return b[2] === i && Math.abs(b[3] / 100 - x) < 2.8; })) return ['Boule de neige ! Écarte-toi', 'rouge'];
      if (T.w) return [T.w[0] < 0 ? '◀◀ Le vent pousse à gauche' : 'Le vent pousse à droite ▶▶', 'eau']; if (!m[2]) return ['Attrape des paquets', '']; if (T.D < 6000 && !T.s) return [penchant(24) === null ? 'Glisse le doigt pour diriger' : 'Penche pour diriger', '']; if (T.D < 12000 && !T.s) return ['Lâche quand le bouton est vert', 'bien']; return ['', ''];
    }
    function peindre() {
      var m = mien(), i = rangMoi(), c = m ? conseil(m) : ['', ''], k = c.join(), k2; if (k !== conseilA) { conseilA = k; consigne.textContent = c[0]; consigne.className = 'no-consigne ' + c[1]; alerte.className = 'no-alerte ' + c[1]; if (c[1] === 'rouge') Effets.vibrer('alerte'); }
      epreuve(); vol.style.visibility = m && vif(S) && !T.e ? '' : 'hidden'; sac.style.visibility = m ? '' : 'hidden'; if (!m) { score.textContent = ''; rang.textContent = S.phase === 'fin' ? '' : S.moi ? 'Tu pars à la prochaine tournée' : 'Tu regardes'; return; }
      k2 = '🎁 ' + virgule(m[3] / 10); if (score.textContent !== k2) score.textContent = k2; k2 = ieme(placeDe(T, i)) + ' sur ' + T.j.length; if (rang.textContent !== k2) rang.textContent = k2;
      if (sac.vu !== m[2]) { sac.vu = m[2]; sac.setAttribute('aria-label', m[2] + ' paquets dans le traîneau'); SAC.forEach(function (e, j) { e.className = j < m[2] ? 'la' : ''; }); lacher.classList.toggle('vide', !m[2]); }
      if (objet.vu !== m[4]) { objet.vu = m[4]; objet.classList.toggle('rien', !m[4]); remplir(objet, m[4] ? [h('span', {}, OBJETS[m[4] - 1][0]), h('b', {}, OBJETS[m[4] - 1][1])] : [h('span', {}, '❓'), h('b', {}, 'Objet')]); objet.setAttribute('aria-label', m[4] ? OBJETS[m[4] - 1][1] + '. ' + OBJETS[m[4] - 1][2] : 'Pas d’objet'); } situer();
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1500); }
    function quand(v) {
      bruiter(v, false, moi.id); var q = v[0], a = v[1] === moi.id, nom = function (id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; };
      if (q === 'livre' && a) { Effets.vibrer('bien'); if (v[3] >= 2 || !sc) proclamer('+' + virgule(v[3]) + (v[3] >= 2 ? ' ! Cheminée dorée' : ''), v[3] >= 2 ? 'or' : 'bien', 1000); } if (q === 'prend' && a) Effets.vibrer(18); if (q === 'rate' && a && !sc) proclamer('Dans la neige…', '', 900); if (q === 'brule' && a) { Effets.vibrer('rate'); proclamer('Brûlé ! Rouge, on ne lâche pas', 'rouge'); } if (q === 'vide' && a) proclamer('Traîneau vide', '', 900);
      if (q === 'choc' && a) { Effets.vibrer('choc'); if (v[2] === 'neige') proclamer('Boule de neige de ' + nom(v[3]), 'rouge'); } if (q === 'objet' && a) { var o = OBJETS[['neige', 'piment', 'aimant', 'vin', 'cloche'].indexOf(v[3])]; if (o) proclamer(o[0] + ' ' + o[2], 'bien', 2600); Effets.vibrer('touche'); }
      if (q === 'elan' && v[2] === moi.id) { Effets.vibrer('alerte'); proclamer(nom(v[1]) + ' fonce sur toi !', 'rouge', 700); } if (q === 'pousse' && a) { Effets.vibrer('choc'); proclamer(v[3] ? 'Paquet volé à ' + nom(v[2]) : nom(v[2]) + ' valse !', 'or', 1200); } if (q === 'pousse' && v[2] === moi.id) { Effets.vibrer('choc'); proclamer(nom(v[1]) + (v[3] ? ' te vole un paquet' : ' te pousse'), 'rouge', 1200); }
      if (q === 'contre' && (a || v[2] === moi.id)) { Effets.vibrer('choc'); proclamer('Contre !', 'bien', 900); } if (q === 'loupe' && a) { Effets.vibrer('rate'); proclamer('Loupé', '', 700); } if (q === 'seul' && a) proclamer('Personne à côté', '', 700); if (q === 'souffle' && a) { Effets.vibrer('choc'); proclamer('La cloche de ' + nom(v[2]) + ' !', 'rouge', 1200); }
      if (q === 'epaule') { if (a) { Effets.vibrer('bien'); if (v[3]) proclamer('Paquet volé à ' + nom(v[2]), 'or'); } if (v[2] === moi.id) { Effets.vibrer('choc'); if (v[3]) proclamer(nom(v[1]) + ' te vole un paquet', 'rouge'); } } if (q === 'lance' && v[2] === moi.id) proclamer(nom(v[1]) + ' te vise !', 'rouge', 1000); if (q === 'esquive' && a) proclamer('Esquivé !', 'bien', 900);
      if (['craque', 'tombe', 'monte'].indexOf(q) >= 0 && a) Effets.vibrer('bien'); if (['atchoum', 'vu', 'ecroule'].indexOf(q) >= 0 && a) Effets.vibrer('choc'); if (q === 'envol') proclamer('On repart !', 'or');
    }

    // ----- les cartes, entre deux tournées -----
    function pret(t) {
      var j = joueurDe(S, moi.id); if (!S.moi) return null; if (j && j.pret) return h('p.attente', {}, 'Prêt. On attend les autres.');
      return h('button.principal', { type: 'button', onclick: function (e) {
        e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); var p = Promise.resolve(); if (!Capteurs.actif && Capteurs.possible()) p = Capteurs.demander().catch(function () { /* refusé : le doigt marche aussi */ });
        if (S.phase === 'annonce' && S.monde && S.monde.lieu === 1 && Micro.possible() && !Micro.analyse) p = p.then(function () { return Micro.demander(); }).catch(function () { /* refusé : appuyer marche aussi */ }); agir({ type: 'pret' }); return p;
      } }, t);
    }
    function couvrir() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.no-carte', {}, h('p.categorie', {}, titre(S), double(M.fois)), h('h1', {}, M.sel + ' ' + M.nom), premier ? h('p.no-regle', {}, 'Le Père Noël ronfle. À nous de livrer !') : h('p.no-regle', {}, M.regle), premier ? regles(Capteurs.possible()) : h('ul.no-regles', {}, P.LIEUX[M.lieu].epreuves.map(function (e) { return h('li', {}, h('span', {}, JEU[e][0]), h('div', {}, h('b', {}, JEU[e][1]), h('small', {}, JEU[e][2] + '.'))); })), M.lieu === 1 && Micro.possible() && !Micro.analyse ? h('p.note', {}, 'Une épreuve se joue en soufflant. Rien n’est enregistré ni envoyé.') : null, pret(premier ? 'En traîneau !' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var l = S.resultat.lignes[moi.id]; return h('div.no-carte', {}, h('p.categorie', {}, titre(S), double(S.resultat.fois)), h('h1', {}, l && l.ok ? 'La tournée est à toi !' : S.resultat.titre), l && !l.neutre ? h('p.no-mien', {}, l.texte.charAt(0).toUpperCase() + l.texte.slice(1), h('b', {}, '+' + virgule(l.points))) : null, h('p', {}, S.resultat.sousTitre), offrir(), resultats(S), pret(S.manche < S.total ? 'Tournée suivante' : 'Voir le podium')); }
      if (S.phase === 'fin') return h('div.no-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, '🎁 Tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, regles(Capteurs.possible()), h('ul.no-regles', {}, OBJETS.map(function (o) { return h('li', {}, h('span', {}, o[0]), h('div', {}, h('b', {}, o[1]), h('small', {}, o[2] + '.'))); })), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne une tournée pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    // En social, la télé montre la nuit : le téléphone est une manette. Si la télé s'éteint, la scène revient toute seule.
    function monter() { var veut = !Social.actif(S); if (veut && !sc) { sc = D.Scene({ moi: moi.id, quand: quand, vise: function () { return enVol() ? cible : null; } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('social', !sc); }
    function etat() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'jeu' ? rangMoi() >= 0 ? 'joue' : 'regarde' : l ? l.ok ? 'gagne' : l.points ? 'attend' : 'perd' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (vif(S) && e.cancelable && !(e.target.closest && e.target.closest('.no-voile, .voile'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; },
      trame: function (t) { garde.vu(); if (sc) sc.recevoir(t); if (t.raz) { T = null; return; } if (!S.monde || t.m !== S.manche) return; T = t; Ta = performance.now(); (t.ev || []).forEach(quand); peindre(); },
      fin: function () { if (sc) sc.fin(); garde.fin(); clearInterval(tic); clearTimeout(annoncer); Capteurs.secousse = null; if (Micro.lacher && (Micro.flux || Micro.attend)) Micro.fermer ? Micro.fermer() : Micro.lacher(); if (compte) compte(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        S = s; boisson(s); if (l) live = l; monter(); if (sc) sc.charger(s); if (s.monde) { T = s.monde.trame; Ta = performance.now(); } var j = joueurDe(s, moi.id), q = s.phase + s.cle + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify([s.offre, s.joueurs.map(function (x) { return x.pos; })]) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; var carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') { doigt = null; remplir(bandeau); } if (s.phase === 'decompte') { cible = 0; envoye = 9; } }
        if (s.pause) doigt = null;
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Ho ho ho !', dans: terrain }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; }
        peindre(); trinquer(); etat();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, T = null, cle = null, crie = null, compte = null, gros = h('div.no-gros', { 'aria-live': 'polite' }), voile = h('div.no-voile-tv'), heure = h('b'), route = h('div.no-route'), qui = h('div.no-qui', {}, heure, route), rangs = h('ol.no-rangs'), E = {}, liste = '', epA = '', jalon = null, ordreA = '', carton = h('div.no-carton');
    var zone = h('div.no-scene-tv'), sc = D.Scene({ tele: true, quand: quand }); zone.appendChild(sc.el);
    function nom(id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }
    function hurler(t, ton, ms) { clearTimeout(crie); remplir(gros, h('b' + (ton ? '.' + ton : ''), {}, t)); crie = setTimeout(function () { remplir(gros); }, ms || 1500); }
    function quand(v) {
      bruiter(v, true); var q = v[0]; if (q === 'vent') hurler(v[1] < 0 ? '◀◀ Le vent pousse à gauche !' : 'Le vent pousse à droite ! ▶▶', 'eau', 1900); if ((q === 'epaule' || q === 'pousse') && v[3]) hurler(nom(v[1]) + ' vole un paquet à ' + nom(v[2]), '', 1400); if (q === 'livre' && v[3] >= 2) hurler('🌟 ' + nom(v[1]) + ' livre la cheminée dorée', 'or', 1400); if (q === 'lance') hurler('⛄ ' + nom(v[1]) + ' vise ' + nom(v[2]), '', 1200);
      if (q === 'epreuve' && S.options.voix) Voix.dire(JEU[v[1]][1] + '. ' + JEU[v[1]][4] + '.');
    }
    function peindre() {
      if (!T || !S.monde) return; var g = S.monde.lutins, k = g.join(); if (k !== liste) { liste = k; E = {}; remplir(rangs, g.map(function (id) { var j = joueurDe(S, id); if (!j) return null; var b = h('b', {}, '0'), o = h('i'), p = h('s'), li = h('li', { style: '--c:' + j.couleur }, jetonJoueur(j), b, h('div', {}, p, o)); E[id] = { li: li, b: b, o: o, p: p }; return li; })); jalon = null; }
      var ordre = g.map(function (id, i) { return i; }).sort(function (a, b) { return T.j[b][3] - T.j[a][3] || a - b; }), max = T.j[ordre[0]][3]; ordre.forEach(function (i, p) { var e = E[g[i]], x = T.j[i], G = T.e && T.e.g && T.e.g[i]; if (!e) return; e.li.style.transform = 'translateY(' + p * 100 + '%)'; e.b.textContent = virgule(x[3] / 10); e.o.textContent = G ? '+' + virgule(G[1]) : x[4] ? OBJETS[x[4] - 1][0] : ''; e.o.className = G ? 'gain' : ''; if (e.sac !== x[2]) { e.sac = x[2]; e.p.setAttribute('data-n', x[2]); } e.li.classList.toggle('tete', x[3] === max && max > 0); });
      if (!jalon) { jalon = h('i'); remplir(route, [h('span', { style: 'left:50%' }, JEU[P.LIEUX[S.monde.lieu].epreuves[0]][0]), h('span', { style: 'left:100%' }, JEU[P.LIEUX[S.monde.lieu].epreuves[1]][0]), jalon, h('em', {}, '🛷')]); } var u = (T.s + Math.min(1, T.D / 100 / S.monde.long[T.s])) / 2; jalon.style.transform = 'scaleX(' + u + ')'; route.lastChild.style.left = u * 100 + '%'; if (heure.textContent !== S.monde.heure) heure.textContent = S.monde.heure;
      var e = T.e, q = e && vif(S) ? e.y + T.s + e.p : ''; if (q !== epA) { epA = q; ordreA = ''; var J = e && JEU[e.y]; remplir(carton, !q ? null : e.p === 0 ? h('div.no-avant-tv', {}, h('span', {}, J[0]), h('div', {}, h('h2', {}, J[1]), h('p', {}, J[4]))) : e.p === 1 && e.y !== 'sapin' ? h('div.no-pendant', {}, J[4]) : null); if (e && e.p === 2 && e.g) { var pr = g.filter(function (id, i) { return e.g[i] && e.g[i][0] === 1; }); hurler(pr.length === 1 ? nom(pr[0]) + ' gagne l’épreuve' : 'Égalité en tête de l’épreuve', 'or', 2300); } }
      if (e && e.y === 'sapin' && e.p === 1 && vif(S)) { var i = Math.floor(e.t / 100 / P.ORDRE), L = tele.L && tele.L.g === S.monde.graine + T.s ? tele.L : (tele.L = { g: S.monde.graine + T.s, l: P.ordres(S.monde.graine + T.s) }), o = L.l[i], k2 = i + o; if (o && k2 !== ordreA) { ordreA = k2; remplir(carton, h('div.no-ordre-tv', { 'data-ordre': o }, h('span', {}, ORDRES[o][0]), h('b', {}, { secoue: 'SECOUEZ', tape: 'TAPEZ', gauche: 'PENCHEZ À GAUCHE', droite: 'PENCHEZ À DROITE', stop: 'NE BOUGEZ PLUS' }[o]))); if (Son.actif) Son.jouer([[o === 'stop' ? 330 : 784, 0, 0.12]], 'square'); } }
    }
    function carte() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.no-titre' + (premier ? '.premier' : ''), {}, h('p', {}, premier ? 'Il est ' + M.heure + ', et rien n’est livré' : titre(S), double(M.fois)), h('h1', {}, premier ? 'Minuit moins cinq' : M.nom), h('p.no-regle', {}, premier ? 'Première tournée : ' + M.nom.charAt(0).toLowerCase() + M.nom.slice(1) + '.' : M.sel + ' ' + M.regle), premier ? regles() : h('ul.no-regles', {}, P.LIEUX[M.lieu].epreuves.map(function (e) { return h('li', {}, h('span', {}, JEU[e][0]), h('div', {}, h('b', {}, JEU[e][1]), h('small', {}, JEU[e][4]))); }))); }
      if (S.phase === 'bilan') return h('div.no-panneau' + (S.joueurs.length > 5 ? '.serre' : ''), {}, h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), resultats(S)); if (S.phase === 'fin') return h('div.no-panneau' + (S.joueurs.length > 5 ? '.serre' : ''), {}, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: h('div.tv.no-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), qui, sablier()), rangs, carton, gros, voile), scene: sc, trame: function (t) { garde.vu(); sc.recevoir(t); if (t.raz) { T = null; return; } if (S.monde && t.m === S.manche) { T = t; (t.ev || []).forEach(quand); peindre(); } }, fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); if (compte) compte(); },
      maj: function (s) {
        S = s; boisson(s); sc.charger(s); if (s.monde) T = s.monde.trame; var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]); if (q !== cle) { cle = q; remplir(voile, carte()); if (s.phase !== 'jeu') remplir(gros); if (!vif(s)) { remplir(carton); epA = ''; } if (s.phase === 'decompte') jalon = null; } var v = vif(s); qui.style.visibility = v ? '' : 'hidden'; rangs.style.display = v ? '' : 'none';
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Ho ho ho !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.noel, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, s.joueurs.length < 2 ? 'Il faut être deux. Ajoute un joueur IA si tu es seul.' : 'Tous en traîneau en même temps : attrape des paquets, livre les cheminées, et remporte les épreuves.'), j && j.record ? h('p.note', {}, 'Ton record sur une tournée : ' + virgule(j.record) + ' livraisons.') : null,
      hote ? [h('label', {}, 'Combien de tournées ?'), rang([{ v: 1, t: 'Une, au hasard' }, { v: 3, t: 'Les trois' }], r.tours, regler('tours')), h('label', {}, 'Niveau des joueurs IA'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau'))] : null);
  }
  return { icone: '🎅', affiche: D.affiche, depart: 'Voler les traîneaux', duree: 'Temps par tournée', trinque: 'Le dernier de chaque tournée trinque. À trois et plus, le vainqueur offre parfois une pénalité.', signature: function (s) { return [s.noel, s.joueurs.map(function (j) { return j.record; })]; }, etiquette: function (j, s) { return (j.bot ? 'lutin IA' : j.record ? 'record : ' + virgule(j.record) + ' livraisons' : 'premier réveillon') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
