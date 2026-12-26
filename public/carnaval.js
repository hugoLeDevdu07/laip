// Le Roi Carnaval, côté écrans : la manette au téléphone, la poursuite sur la télé. La 3D est dans carnaval-dessin.js.
var Modules = window.Modules || {};
Modules.carnaval = (function () {
  var D = CarnavalDessin, P = CarnavalRoute, FONCE = 1, CHOC = 2, LIE = 4, SEME = 16;
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function vif(s) { return ['decompte', 'jeu', 'arret', 'brasier'].indexOf(s.phase) >= 0; }
  // En pleine course, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- les bruits ----------
  var dernier = {};
  function bruiter(v, tele, moi) {
    var q = v[0], t = performance.now(), mien = tele || v[1] === moi, son = Son.actif; function rare(ms) { if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
    if (son || !tele) { if (q === 'choc' && mien && rare(300)) Effets.cri('impact', 0.45); if (q === 'brise' && rare(400)) Effets.cri('explosion', 0.7); if (q === 'fuite' && rare(900)) Effets.cri('ricanement', 0.7); if (q === 'vaincu' && rare(900)) Effets.cri('hurlement', 0.8); if (q === 'coeur' && rare(700)) Effets.cri('craquement', 0.7); }
    if (!son) return;
    if (q === 'coup') { if (rare(40)) { Son.jouer([[92, 0, 0.16], [138, 0, 0.1], [180 + v[4] * 90, 0.02, 0.12]], 'triangle'); Son.souffle(0.1, 700, 0.6); if (v[4] > 1) Son.jouer([[523, 0.04, 0.08], [659 + v[4] * 60, 0.1, 0.16]], 'triangle'); } } if (q === 'cage' && rare(40)) Son.jouer([[220 + v[2] * 110, 0, 0.1], [440 + v[2] * 220, 0.03, 0.14]], 'square'); if (q === 'cuirasse' && mien) Son.jouer([[900, 0, 0.05], [620, 0.03, 0.12]], 'square');
    if (q === 'fonce' && mien) { Son.souffle(0.3, 1500, 0.5); Son.jouer([[196, 0, 0.12], [392, 0.08, 0.2]], 'sawtooth'); } if (q === 'turbo' && mien) Son.souffle(0.35, 2400, 0.45); if (q === 'court' && mien && rare(250)) Son.jouer([[240, 0, 0.06], [190, 0.06, 0.1]], 'triangle'); if (q === 'lampion' && mien && rare(40)) Son.jouer([[880, 0, 0.05], [1175, 0.04, 0.1]], 'triangle'); if (q === 'roue' && mien && rare(1200)) Son.jouer([[523, 0, 0.06], [659, 0.06, 0.06], [784, 0.12, 0.1]], 'triangle');
    if (q === 'boum' && rare(60)) { Son.souffle(0.22, 420, 0.55); Son.jouer([[110, 0, 0.18]], 'triangle'); } if (q === 'attaque' && v[1] === 'canons') Son.jouer([[80, 0, 0.25], [120, 0.02, 0.12]], 'triangle'); if (q === 'leve') Son.jouer([[330, 0, 0.12], [392, 0.14, 0.12], [466, 0.28, 0.2]], 'square'); if (q === 'ecrase') { Son.souffle(0.4, 240, 0.9); Son.jouer([[62, 0, 0.35]], 'triangle'); } if (q === 'fracasse' && rare(60)) Son.souffle(0.16, 1900, 0.6);
    if (q === 'baffe' && rare(60)) Son.jouer([[700, 0, 0.05], [1100, 0.05, 0.05], [1500, 0.1, 0.14]], 'triangle'); if (q === 'vise' && mien) Son.jouer([[988, 0, 0.08], [988, 0.14, 0.08]], 'square'); if (q === 'lie' && mien) Son.jouer([[500, 0, 0.1], [330, 0.09, 0.18]], 'sawtooth'); if (q === 'libre') Son.jouer([[523, 0, 0.07], [784, 0.07, 0.07], [1047, 0.14, 0.2]], 'triangle'); if (q === 'rattrape') Son.jouer([[392, 0, 0.1], [523, 0.1, 0.1], [659, 0.2, 0.1], [784, 0.3, 0.3]]); if (q === 'referme') Son.jouer([[330, 0, 0.12], [247, 0.1, 0.25]], 'square');
    if (q === 'attise' && rare(70)) Son.souffle(0.12, 900 + Math.random() * 900, 0.35); if (q === 'artifice' && tele && rare(500)) Son.souffle(0.35, 900, 0.16); if (q === 'mer') Son.jouer([[392, 0, 0.25], [330, 0.25, 0.25], [262, 0.5, 0.6]], 'sawtooth');
  }

  // ---------- morceaux communs ----------
  function liste(l) { return h('ul.cv-regles', {}, l.map(function (x) { return h('li', {}, typeof x[0] === 'string' ? h('span', {}, x[0]) : x[0], h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); })); }
  function pas(n) { return h('span.cv-pas', {}, n); }
  var BUT = 'Tous ensemble : brûlez le Roi avant qu’il n’atteigne la mer.';
  function regles() { return liste([[pas(1), 'Roule derrière un copain', 'Ton élan se remplit deux à trois fois plus vite.'], [pas(2), 'Vise ce qui brille, et FONCE', 'Plus l’élan est plein, plus ça cogne.'], [pas(3), 'Frappez en même temps', 'Chacun qui s’ajoute donne 20 % de force en plus à son coup.']]); }
  var LECONS = [
    [['💣', 'Le disque se remplit ? Sors du disque', 'L’obus tombe quand il est plein.'], ['🛢️', 'Les tonneaux', 'Il y a toujours un passage. Glisse-toi dedans.'], ['🏃', 'Il s’enfuit ? En file !', 'Dans une file, on le rattrape deux fois plus vite.']],
    [['🥾', 'La bande rouge, c’est son pied', 'Écarte-toi, puis fonce dessus : il reste planté.'], ['🤹', 'Les Arlequins', 'Bouscule-les de côté, d’un grand coup de manche.'], ['🎀', 'Un copain est pris ?', 'Touche-le : il est libre, et vous gagnez de l’élan.']],
    [['❤️', 'La cage', 'Elle cède si vous frappez presque en même temps.'], ['🔥', 'Le mur de feu', 'Passe par le couloir vert.'], ['💥', 'Le cœur est nu ?', 'Six secondes pour cogner, une fois et demie plus fort.']],
  ];
  function flambeaux(n, total) { var l = []; for (var i = 0; i < total; i++) l.push(h('i' + (i < n ? '.la' : ''), {}, '🔥')); return h('span.cv-flambeaux', { role: 'img', 'aria-label': n + (n > 1 ? ' flambeaux' : ' flambeau') }, l); }
  function resultats(s) {
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return (L[b.id].degats || 0) - (L[a.id].degats || 0); }).map(function (j) { var l = L[j.id]; return h('li' + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.cv-med', {}, (l.medailles || []).join(' '))); }));
  }
  function medailles(s) { return h('div.cv-medailles', {}, s.resultat.medailles.map(function (m) { var j = joueurDe(s, m.id); return j ? h('div', {}, h('span', {}, m.icone), h('div', {}, h('small', {}, m.nom), h('b', {}, j.nom), h('small', {}, m.dit))) : null; })); }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  // Le bilan de la télé ne dépasse jamais son cadre : s'il est trop haut, chaque médaille passe sur une ligne, puis le récit s'efface.
  function tenir(e) { requestAnimationFrame(function () { ['cv-court', 'cv-bref'].forEach(function (c) { var bas = e.lastElementChild; if (bas && (bas.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom - 4 || e.firstElementChild.getBoundingClientRect().top < e.getBoundingClientRect().top + 4)) e.classList.add(c); }); }); return e; }
  function final(s) { return h('div.cv-final', {}, h('p.categorie', {}, s.vaincu ? 'Victoire de toute la table' : 'Le Roi vous échappe'), h('h1', {}, s.vaincu ? '🔥 Le Roi est brûlé !' : '⛵ Il a pris la mer'), h('ul', {}, s.classement.map(function (c) { return h('li', {}, h('span.pion', { style: '--c:' + c.couleur }, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon))); }))); }
  function ou(s) { return (s.total > 1 ? 'Quartier ' + (s.manche + (s.resultat && s.resultat.gagne ? 0 : 1)) + ' sur ' + s.total : 'Un seul quartier') + (s.monde ? ' · ' + s.monde.nom : ''); }
  function reste(T, q) { var s = 0; P.QUARTIERS[q].points.forEach(function (p, i) { s += T.p[i * 2] / 1000 * p.part; }); return s; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, sc = null, cle = null, vues = {}, plein = null, compte = null, annoncer = null, n = Date.now() % 1e9, doigt = null, X = 0, Y = 0, dit = '', ditA = 0, conseilA = '', coups = 0, envoi = null, mode = '';
    var bandeau = h('div.cv-bandeau', { role: 'status' }), zone = h('div.cv-zone'), roiN = h('b'), roiB = h('i'), roi = h('div.cv-roi', {}, h('span', { 'aria-hidden': 'true' }, '🤴'), h('div', {}, roiB, roiN)), feux = h('div.cv-vies'), alerte = h('div.cv-alerte'), consigne = h('p.cv-consigne');
    var jauge = h('i'), icone = h('span', { 'aria-hidden': 'true' }), nom = h('b'), petit = h('small'), foncer = h('button.cv-foncer', { type: 'button', 'aria-label': 'Foncer' }, jauge, h('u'), icone, nom, petit), pommeau = h('i.cv-pommeau', {}, h('span.pion', { style: '--c:' + moi.couleur }, moi.emoji)), socle = h('div.cv-socle', { 'aria-hidden': 'true' }, h('em.cv-h', {}, '▲'), h('em.cv-b', {}, '▼'), h('em.cv-g', {}, '◀'), h('em.cv-d', {}, '▶'), pommeau), manche = h('div.cv-manche', {}, socle);
    var pad = h('div.cv-pad', {}, manche, foncer), voile = h('div.cv-voile'), terrain = h('div.cv-terrain', {}, zone, alerte, bandeau, consigne), el = h('main.cv-tel', {}, h('div.cv-tete', {}, feux, roi, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), terrain, pad, voile);
    function rang() { return S.monde ? S.monde.caisses.indexOf(moi.id) : -1; }
    function mien() { var i = rang(); return T && T.j && i >= 0 ? T.j[i] : null; }
    function joue() { return S.phase === 'jeu' && !S.pause && !!mien(); }
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(); }); else e.addEventListener('click', f); e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); x.stopPropagation(); f(); } }); }
    function marquer() { foncer.classList.remove('cv-part'); void foncer.offsetWidth; foncer.classList.add('cv-part'); }
    function frapper() {
      if (S.pause) return; if (S.phase === 'brasier' && rang() >= 0) { tapoter(); return; } if (!joue()) return; var m = mien(); if (m[5] & LIE) { tapoter(); return; }
      dire(true); if (m[4] >= 25 && !(m[5] & (FONCE | CHOC | SEME))) { Effets.vibrer('touche'); marquer(); if (sc) sc.bondir(); } else Effets.vibrer('rate'); geste({ b: 1 });
    }
    function tapoter() { coups++; Effets.vibrer(12); marquer(); if (!envoi) envoi = setTimeout(function () { envoi = null; var k = coups; coups = 0; geste({ k: Math.min(6, k) }); }, 90); }
    toucher(foncer, frapper);

    // ----- le manche : le pouce se pose où il veut à gauche, le manche vient sous lui -----
    function centre(x, y) { var r = manche.getBoundingClientRect(), k = socle.offsetWidth / 2 || 60; x = borne(x - r.left, k * 0.72, Math.max(k * 0.72, r.width - k * 0.6)); y = borne(y - r.top, k * 0.8, Math.max(k * 0.8, r.height - k * 0.7)); socle.style.left = x + 'px'; socle.style.top = y + 'px'; return [x + r.left, y + r.top]; }
    function montrer() { var k = (socle.offsetWidth || 120) * 0.3; pommeau.style.transform = 'translate(' + (X * k).toFixed(1) + 'px,' + (-Y * k).toFixed(1) + 'px)'; }
    function repos() { doigt = null; X = Y = 0; socle.style.left = socle.style.top = ''; socle.classList.remove('cv-pris'); montrer(); }
    function viser(e) { var k = (socle.offsetWidth || 120) * 0.36, dx = (e.clientX - doigt.x) / k, dy = -(e.clientY - doigt.y) / k, l = Math.sqrt(dx * dx + dy * dy); if (l > 1) { if (l > 1.45) { doigt.x += dx / l * (l - 1.45) * k; doigt.y -= dy / l * (l - 1.45) * k; } dx /= l; dy /= l; } X = Math.abs(dx) < 0.16 ? 0 : borne(dx * 1.25, -1, 1); Y = Math.abs(dy) < 0.28 ? 0 : borne(dy * 1.15, -1, 1); montrer(); dire(); }
    Doigt.suivre(manche, { tenu: function () { return doigt ? doigt.id : null; }, bouge: viser, leve: function () { repos(); dire(true); }, pose: function (e) { var c = centre(e.clientX, e.clientY); doigt = { id: e.pointerId, x: c[0], y: c[1] }; socle.classList.add('cv-pris'); viser(e); } });
    // Une direction part tout de suite si elle change vraiment, sinon vingt fois par seconde au plus.
    function dire(force) { if (!joue()) return; var t = performance.now(), q = Math.round(X * 10) / 10 + ',' + Math.round(Y * 10) / 10, net = Math.sign(X) + ',' + Math.sign(Y); if (q === dit && t - ditA < 700) return; if (!force && net === dire.net && t - ditA < 50) return; dit = q; dire.net = net; ditA = t; geste({ n: ++n, x: Math.round(X * 100) / 100, y: Math.round(Y * 100) / 100 }); }
    var touches = {}; function clavier(e) { if (document.querySelector('.feuille')) return; var bas = e.type === 'keydown', k = e.key; if (k === ' ' && (joue() || S.phase === 'brasier')) { e.preventDefault(); if (bas && !e.repeat) frapper(); } if (!joue() || !/^Arrow/.test(k)) return; e.preventDefault(); touches[k] = bas; X = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0); Y = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); montrer(); dire(true); }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier); var tic = setInterval(function () { dire(); }, 50);

    // ----- ce qu'il faut savoir, là, maintenant -----
    function fuite(x, c, r) { var g = c - r, d = c + r, b = P.LARGE - P.BORD; if (g < -b) return 1; if (d > b) return -1; return x < c ? -1 : 1; }
    function fleche(d) { return d < 0 ? '◀ À GAUCHE !' : 'À DROITE ! ▶'; }
    function conseil(m) {
      if (S.phase === 'brasier') return ['Attise le feu, plus fort !', 'or']; if (!joue()) return ['', '']; var x = m[0] / 100, z = m[1] / 100, e = m[5], q = S.monde.quartier, i, B, d; if (e & SEME) return ['Semé ! Tu reviens tout de suite…', '']; if (e & LIE) return [Social.actif(S) && Capteurs.actif ? 'SECOUE ton téléphone !' : 'TAPOTE pour te libérer !', 'rouge']; if (e & CHOC) return ['Aïe !', 'mal']; if (e & (FONCE | 32)) return ['', ''];
      B = T.e; for (i = 0; i < B.length; i += 2) { var c = P.QUARTIERS[q].points[B[i]].x; if (Math.abs(x - c) < 2.2) return [fleche(fuite(x, c, 2.3)), 'rouge']; } B = T.b; for (i = 0; i < B.length; i += 5) { d = B[i + 1] / 10; if (B[i + 3] < 115 && Math.sqrt(Math.pow(x - d, 2) + Math.pow((z - B[i + 2] / 10) * 0.85, 2)) < 2.2) return [fleche(fuite(x, d, 2.3)), 'rouge']; } B = T.l; for (i = 0; i < B.length; i += 5) { d = B[i + 2] / 10; if (B[i + 4] < 66 && Math.abs(x - d) < 1.9 && Math.abs(z - B[i + 3] / 10) < 2.2) return [fleche(fuite(x, d, 2)), 'rouge']; }
      B = T.f; for (i = 0; i < B.length; i += 4) if (B[i + 2] / 10 < z + 0.5) { d = B[i + 1] / 10; return Math.abs(x - d) > 1.8 ? [(d < x ? '◀ Au couloir vert' : 'Au couloir vert ▶'), 'rouge'] : ['Parfait, ne bouge plus', 'or']; } B = T.u; for (i = 0; i < B.length; i += 5) { var v = B[i + 1] ? 21 : 12, eta = (z - B[i + 3] / 10) / v + B[i + 4] / 100, w = (B[i + 1] ? 1.35 : 1.05) + 0.8; if (eta > -0.05 && eta < 1.15 && Math.abs(x - B[i + 2] / 10) < w) return [fleche(fuite(x, B[i + 2] / 10, w)), 'rouge']; }
      var pris = null; T.j.forEach(function (j, k) { if (j[5] & LIE && k !== rang() && (!pris || Math.abs(j[0] / 100 - x) < Math.abs(pris[0] - x))) pris = [j[0] / 100, S.monde.caisses[k]]; }); if (pris) return ['🎀 Va libérer ' + (joueurDe(S, pris[1]) || { nom: 'ton copain' }).nom + (pris[0] < x ? ' ◀' : ' ▶'), 'or'];
      if (T.o) return m[4] >= 25 ? ['Il s’enfuit ! TURBO', 'or'] : m[6] >= 0 || m[7] > 1 ? ['En file, c’est parfait !', ''] : ['Colle-toi derrière un copain', '']; if (m[4] < 25) return [m[6] >= 0 ? 'Bien ! Ton élan se remplit' : m[7] > 1 ? 'Tu mènes la file, garde le cap' : 'Prends de l’élan derrière un copain', ''];
      if (q === 2 && !(T.p[1] > 0)) return [T.k && T.k[0] ? 'MAINTENANT ! ' + T.k[0] + ' sur ' + T.k[1] : 'La cage : frappez à ' + (T.k ? T.k[1] : 2) + ' en même temps', T.k && T.k[0] ? 'rouge' : 'or'];
      var but = null; P.QUARTIERS[q].points.forEach(function (p, k) { if (T.p[k * 2] > 0 && T.p[k * 2 + 1] > 0) { var px = q === 2 ? T.r / 100 : p.x; if (!but || Math.abs(px - x) < Math.abs(but[0] - x)) but = [px, p]; } }); if (!but) return ['Garde ton élan pour son pied', '']; if (Math.abs(but[0] - x) < but[1].w + 0.6) return [m[4] >= 99 ? 'Élan plein : FONCE !' : 'Tu es en face : fonce !', 'or']; return [(but[0] < x ? '◀ ' : '') + 'Vise : ' + but[1].nom + (but[0] > x ? ' ▶' : ''), 'or'];
    }
    function bouton(m) {
      var k = !m ? '' : S.phase === 'brasier' ? 'feu' : m[5] & LIE ? 'lie' : T.o ? 'turbo' : 'foncer', bouge = Social.actif(S) && Capteurs.actif; if (k !== mode) { mode = k; foncer.className = 'cv-foncer' + (k ? ' cv-m-' + k : ''); icone.textContent = { feu: '🔥', lie: '🎀', turbo: '💨', foncer: '🥁' }[k] || ''; nom.textContent = { feu: 'ATTISE !', lie: bouge ? 'SECOUE !' : 'TAPOTE !', turbo: 'TURBO', foncer: 'FONCER' }[k] || ''; foncer.setAttribute('aria-label', nom.textContent); if (k === 'lie') Effets.vibrer('alerte'); } Capteurs.secousse = (k === 'feu' || k === 'lie') && bouge ? function () { if (S.phase === 'brasier' || joue()) tapoter(); } : null; if (!m) return;
      var e = k === 'feu' ? 100 : k === 'lie' ? 100 - m[8] / S.monde.noeuds * 100 : m[4]; jauge.style.transform = 'scaleY(' + borne(e / 100, 0, 1) + ')'; foncer.classList.toggle('cv-vide', (k === 'foncer' || k === 'turbo') && m[4] < 25); foncer.classList.toggle('cv-comble', k === 'foncer' && m[4] >= 99); var p = k === 'feu' ? bouge ? 'secoue ou tapote' : 'tapote très vite' : k === 'lie' ? 'encore ' + m[8] : m[4] < 25 ? 'pas assez d’élan' : 'élan ' + m[4] + ' %'; if (petit.textContent !== p) petit.textContent = p;
    }
    function peindre() {
      var m = mien() || (S.phase === 'brasier' && rang() >= 0 ? [0, 0, 0, 0, 100, 0, -1, 1, 0] : null), c = m ? conseil(m) : ['', ''], k = c.join(); bouton(m && (S.phase === 'jeu' || S.phase === 'brasier' || S.phase === 'decompte') ? m : null); if (k !== conseilA) { if (c[1] === 'rouge' && conseilA.indexOf('rouge') < 0) Effets.vibrer('alerte'); conseilA = k; consigne.textContent = c[0]; consigne.className = 'cv-consigne' + (c[1] ? ' cv-' + c[1] : ''); alerte.className = 'cv-alerte' + (c[1] === 'rouge' ? ' cv-rouge' : ''); }
      pad.style.visibility = m && vif(S) && S.phase !== 'arret' ? '' : 'hidden'; if (!m && S.phase === 'jeu') { consigne.className = 'cv-consigne'; consigne.textContent = conseilA = S.moi ? 'Ta caisse t’attend au prochain départ' : 'Tu regardes la poursuite'; } var fk = S.flambeaux + '/' + S.total; if (feux.vu !== fk) { feux.vu = fk; remplir(feux, flambeaux(S.flambeaux, S.total === 1 ? 1 : 3)); }
      roi.style.visibility = S.monde && S.phase !== 'bilan' && T && T.p ? '' : 'hidden'; if (S.monde && T && T.p) { var r = Math.ceil(reste(T, S.monde.quartier) * 100), tx = T.o ? 'à ' + Math.ceil(T.a / 10) + ' m' : r + ' %'; roiB.style.transform = 'scaleX(' + r / 100 + ')'; if (roiN.textContent !== tx) roiN.textContent = tx; }
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.cv-' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1400); }
    function quand(v) {
      bruiter(v, false, moi.id); var q = v[0], a = v[1] === moi.id, b = v[2] === moi.id, qui = function (id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; };
      if (q === 'coup' && a) { Effets.vibrer(v[3] > 4 ? 'choc' : 'bien'); proclamer(v[3] >= 1 ? 'Vlan ! ' + Math.round(v[3]) + ' de dégâts' + (v[4] > 1 ? ' · à ' + v[4] : '') : 'À peine une égratignure', v[4] > 1 || v[3] > 5 ? 'or' : '', 1200); } if (q === 'cuirasse' && a) proclamer('Blindé ! Vise ce qui brille', '', 1300); if (q === 'cage' && a && v[2] < v[3]) proclamer('Vite, il en manque ' + (v[3] - v[2]) + ' !', 'or', 1300);
      if (q === 'coeur') { Effets.vibrer('fin'); proclamer('La cage est ouverte : FONCEZ !', 'or', 1700); } if (q === 'brise') { Effets.vibrer('bien'); proclamer({ 0: ['Canon gauche éteint !', 'Canon droit éteint !', 'Grosse caisse crevée !'][v[1]], 1: 'Une échasse de moins !', 2: 'Il s’effondre !' }[S.monde.quartier], 'or', 1500); } if (q === 'fuite') { Effets.vibrer('alerte'); proclamer('Il s’enfuit ! Tous en file !', 'rouge', 1800); } if (q === 'rattrape') proclamer('Rattrapé !', 'or', 1200);
      if (q === 'choc' && a) { Effets.vibrer('choc'); if (v[2] === 'domino') proclamer('Carambolage derrière ' + qui(v[3]), 'rouge', 1300); } if (q === 'lie' && a) Effets.vibrer('peine'); if (q === 'libre' && a) { Effets.vibrer('bien'); proclamer(v[2] ? qui(v[2]) + ' t’a libéré !' : 'Libre !', 'bien', 1200); } if (q === 'libre' && b) { Effets.vibrer('bien'); proclamer('Tu as libéré ' + qui(v[1]) + ' : +20 d’élan', 'bien', 1400); } if (q === 'baffe' && a) { Effets.vibrer('bien'); proclamer('Arlequin au tapis : +15 d’élan', 'bien', 1200); } if (q === 'lampion' && a) Effets.vibrer(16); if (q === 'fracasse' && a) Effets.vibrer('touche'); if (q === 'turbo' && a) Effets.vibrer('touche'); if (q === 'vaincu') Effets.vibrer('fin'); if (q === 'mer') Effets.vibrer('peine');
    }

    // ----- les cartes, entre deux quartiers -----
    function pret(t) {
      var j = joueurDe(S, moi.id); if (!S.moi) return null; if (j && j.pret) return h('p.attente', {}, 'Prêt. On attend les autres.');
      return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); var p = Promise.resolve(); if (Social.actif(S) && !Capteurs.actif && Capteurs.possible()) p = Capteurs.demander().catch(function () { /* refusé : tapoter marche aussi */ }); agir({ type: 'pret' }); return p; } }, t);
    }
    function couvrir() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.essai === 1; return h('div.cv-carte', {}, h('p.categorie', {}, ou(S)), h('h1', {}, premier ? 'Le Roi Carnaval' : M.roi), h('p.cv-regle', {}, premier ? BUT : M.regle), M.reprise ? h('p.note', {}, 'On recommence ce quartier. Il garde un tiers de ses blessures.') : null, premier ? regles() : liste(LECONS[M.quartier]), pret(premier ? 'En selle !' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var r = S.resultat; return h('div.cv-carte', {}, h('p.categorie', {}, ou(S), ' ', flambeaux(r.flambeaux, r.total)), h('h1', {}, r.titre), h('p', {}, r.sousTitre), offrir(), resultats(S), pret(r.dernier && r.gagne || !r.flambeaux ? 'Voir la fin' : r.gagne ? 'Quartier suivant' : 'On y retourne')); }
      if (S.phase === 'fin') return h('div.cv-carte', {}, final(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, S.vaincu ? 'Rejouer' : 'Revanche') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, '🎁 Meilleur cogneur : tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; repos(); outils.feuille('La partie', h('div', {}, regles(), liste(LECONS[S.monde ? S.monde.quartier : 0]), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    // En social, la télé montre la poursuite : le téléphone est une manette. Si la télé s'éteint, la scène revient toute seule.
    function monter() { var veut = !Social.actif(S); if (veut && !sc) { sc = D.Scene({ moi: moi.id, quand: quand, pousse: function () { return [X, Y]; } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('cv-social', !sc); }
    function etat() { document.body.setAttribute('data-etat', S.phase === 'jeu' ? rang() >= 0 ? 'joue' : 'regarde' : S.resultat ? S.resultat.gagne ? 'gagne' : 'perd' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (vif(S) && e.cancelable && !(e.target.closest && e.target.closest('.cv-voile, .voile'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; },
      // La scène joue elle-même les événements de sa trame ; sans elle, le téléphone les lit ici.
      trame: function (t) { garde.vu(); if (t.raz) { if (sc) sc.recevoir(t); T = null; return; } if (!S.monde || t.m !== S.essai) return; if (t.j) T = t; if (sc && sc.pret()) sc.recevoir(t); else (t.ev || []).forEach(quand); peindre(); },
      fin: function () { if (sc) sc.fin(); garde.fin(); clearInterval(tic); clearTimeout(annoncer); clearTimeout(envoi); Capteurs.secousse = null; if (compte) compte(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        S = s; if (l) live = l; monter(); if (sc) sc.charger(s); if (s.monde) T = s.monde.trame; var j = joueurDe(s, moi.id), q = s.phase + s.cle + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify(s.offre) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0, avant = cle; cle = q; var carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') { if (s.phase !== 'decompte') repos(); remplir(bandeau); } if (s.phase === 'arret' && s.monde && avant && T) proclamer(reste(T, s.monde.quartier) > 0 ? 'Il a atteint la mer…' : 'Son costume explose !', reste(T, s.monde.quartier) > 0 ? 'rouge' : 'or', 2800); dit = ''; }
        if (s.pause) repos(); if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Foncez !', dans: terrain }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre(); trinquer(); etat();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, T = null, cle = null, crie = null, compte = null, braise = 0, gros = h('div.cv-gros', { 'aria-live': 'polite' }), voile = h('div.cv-voile-tv'), nomRoi = h('b'), vies = h('span'), barres = h('div.cv-points'), haut = h('div.cv-haut', {}, h('div', {}, nomRoi, vies), barres), but = h('div.cv-but'), pion = h('i', {}, '🤴'), route = h('div.cv-route', {}, h('span', {}, '🏘️'), h('div', {}, h('u'), pion), h('span', {}, '⛵')), feu = h('div.cv-feu', {}, h('b', {}, 'Brûlez-le ! Secouez vos téléphones !'), h('div', {}, h('i'))), zone = h('div.cv-scene-tv'), sc = D.Scene({ tele: true, quand: quand }), qui = '', E = []; zone.appendChild(sc.el);
    function nom(id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }
    function hurler(t, ton, ms) { clearTimeout(crie); remplir(gros, h('b' + (ton ? '.cv-' + ton : ''), {}, t)); crie = setTimeout(function () { remplir(gros); }, ms || 1500); }
    function dire(t) { if (S.options.voix && !S.pause) Voix.dire(t); }
    function quand(v) {
      bruiter(v, true); var q = v[0]; if (q === 'fuite') { hurler('Il s’enfuit ! Tous en file pour le rattraper', 'rouge', 2600); dire('Il s’enfuit ! Tous en file !'); } if (q === 'rattrape') hurler('Rattrapé ! À l’attaque', 'or', 1700); if (q === 'coeur') { hurler('Le cœur est à nu : FONCEZ TOUS !', 'or', 2200); dire('Le cœur est ouvert, foncez !'); } if (q === 'brise') hurler({ 0: ['Le canon gauche se tait !', 'Le canon droit se tait !', 'La grosse caisse est crevée !'][v[1]], 1: nom(v[2]) + ' casse une échasse !', 2: '' }[S.monde.quartier], 'or', 2000);
      if (q === 'libre' && v[2]) hurler(nom(v[2]) + ' libère ' + nom(v[1]), 'bien', 1300); if (q === 'lie') hurler(nom(v[1]) + ' est pris ! Un copain peut le libérer', '', 1900); if (q === 'coup' && v[4] >= 3) hurler('À ' + v[4] + ' en même temps, quel coup !', 'or', 1500); if (q === 'seme') hurler(nom(v[1]) + ' est semé…', '', 1300);
    }
    function peindre() {
      if (!S.monde || !T || !T.p) return; var q = S.monde.quartier, P0 = P.QUARTIERS[q].points; if (qui !== S.monde.quartier + '/' + S.essai) { qui = S.monde.quartier + '/' + S.essai; E = P0.map(function () { return h('i'); }); remplir(barres, P0.map(function (p, i) { return h('div', { style: 'flex:' + p.part }, E[i]); })); nomRoi.textContent = S.monde.roi; } var fk = S.flambeaux + '/' + S.total; if (vies.vu !== fk) { vies.vu = fk; remplir(vies, flambeaux(S.flambeaux, S.total === 1 ? 1 : 3)); }
      E.forEach(function (e, i) { var v = T.p[i * 2]; if (e.v === v) return; e.v = v; e.style.transform = 'scaleX(' + v / 1000 + ')'; }); E.forEach(function (e, i) { e.parentNode.classList.toggle('cv-ouvert', !T.o && T.p[i * 2] > 0 && T.p[i * 2 + 1] > 0); }); pion.style.left = borne(T.t / 10 / S.monde.duree, 0, 100) + '%'; var r = S.monde.duree - T.t / 1000; route.classList.toggle('cv-presse', r < 15 && S.phase === 'jeu');
      var t = T.o ? '🏃 Rattrapez-le : ' + Math.ceil(T.a / 10) + ' m' : r < 15 ? '⛵ La mer dans ' + Math.ceil(r) + ' s' : q === 0 ? (T.p[0] > 0 || T.p[2] > 0 ? '🎯 Éteignez les canons' : '🎯 Crevez la grosse caisse') : q === 1 ? '🎯 Frappez le pied planté' : T.p[1] > 0 ? '❤️ Le cœur ! Encore ' + Math.ceil(T.p[1] / 10) + ' s' : '🤝 La cage : ' + (T.k ? T.k[0] + ' sur ' + T.k[1] : '') + ' ensemble'; if (but.textContent !== t) { but.textContent = t; but.className = 'cv-but' + (T.o || r < 15 ? ' cv-rouge' : ''); }
    }
    function carte() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.essai === 1; return h('div.cv-titre', {}, h('p', {}, ou(S)), h('h1', {}, premier ? 'Le Roi Carnaval' : M.roi), h('p.cv-regle', {}, premier ? BUT : M.regle), M.reprise ? h('p', {}, 'Il garde un tiers de ses blessures.') : null, premier ? regles() : liste(LECONS[M.quartier])); }
      var serre = S.joueurs.length > 5 ? '.cv-serre' : ''; if (S.phase === 'bilan') return tenir(h('div.cv-panneau' + serre, {}, h('p', {}, ou(S), ' ', flambeaux(S.resultat.flambeaux, S.resultat.total)), h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), medailles(S))); if (S.phase === 'fin') return tenir(h('div.cv-panneau' + serre, {}, final(S))); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: h('div.tv.cv-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), haut, but, gros, route, feu, voile), scene: sc, trame: function (t) { garde.vu(); if (t.raz) { sc.recevoir(t); T = null; return; } if (S.monde && t.m === S.essai) { if (t.j) T = t; else braise = t.feu; if (sc.pret()) sc.recevoir(t); else (t.ev || []).forEach(quand); if (S.phase === 'brasier') feu.lastChild.firstChild.style.transform = 'scaleX(' + borne(braise / (S.monde.caisses.length * 22), 0, 1) + ')'; peindre(); } }, fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); if (compte) compte(); },
      maj: function (s) {
        S = s; sc.charger(s); if (s.monde) T = s.monde.trame; var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]), avant = cle; if (q !== cle) { cle = q; remplir(voile, carte()); if (s.phase !== 'jeu') remplir(gros); if (s.phase === 'brasier') { braise = 0; feu.lastChild.firstChild.style.transform = 'scaleX(0)'; dire('Brûlez-le !'); } if (s.phase === 'arret' && avant && T) { if (reste(T, s.monde.quartier) > 0) hurler('Il a atteint la mer…', 'rouge', 2900); else hurler('Son costume explose !', 'or', 2900); } } var v = ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0; haut.style.display = v ? '' : 'none'; but.style.display = s.phase === 'jeu' ? '' : 'none'; route.style.display = v ? '' : 'none'; feu.style.display = s.phase === 'brasier' ? '' : 'none';
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Foncez !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.carnaval, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, s.joueurs.length < 2 ? 'Il faut être deux. Ajoute un joueur IA si tu es seul.' : 'Toute la table contre un géant de papier mâché. Vous gagnez ou vous perdez ensemble.'), j && j.victoires ? h('p.note', {}, 'Tu as déjà brûlé ' + j.victoires + (j.victoires > 1 ? ' Rois.' : ' Roi.')) : null,
      hote ? [h('label', {}, 'Combien de quartiers ?'), rang([{ v: 1, t: 'Un, au hasard' }, { v: 3, t: 'Les trois' }], r.tours, regler('tours')), h('label', {}, 'La force du Roi'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau'))] : null);
  }
  return { icone: '🤴', affiche: D.affiche, depart: 'Lancer la poursuite', duree: 'Temps par quartier', trinque: 'À chaque quartier, la caisse la plus cabossée trinque. Quand le Roi brûle, à trois et plus, le meilleur cogneur offre une pénalité.', signature: function (s) { return [s.carnaval, s.joueurs.map(function (j) { return j.victoires; })]; }, etiquette: function (j, s) { return (j.bot ? 'pilote IA' : j.victoires ? j.victoires + (j.victoires > 1 ? ' Rois brûlés' : ' Roi brûlé') : 'premier carnaval') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
