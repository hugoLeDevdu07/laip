// Le Dernier Wagon, côté écrans : la manette au téléphone, la nuit sur la télé. La 3D est dans wagon-dessin.js.
var Modules = window.Modules || {};
Modules.wagon = (function () {
  var D = WagonDessin, P = WagonTrain, LG = P.LONG;
  var OBJETS = [['🍾', 'Bouchon', 'Il file droit devant et renverse tout le monde'], ['🧲', 'Aimant', 'Le butin autour de toi vole dans ton sac'], ['🥸', 'Moustache', 'Ni vu ni reconnu : intouchable trois secondes'], ['🧨', 'Dynamite', 'Elle tombe quatre mètres devant toi. Recule !'], ['☕', 'Café', 'Tu cours bien plus vite pendant six secondes']], CLES = ['bouchon', 'aimant', 'moustache', 'dynamite', 'cafe'], DANGER = { tunnel: '🚇', frein: '🛑', vague: '🌊' };
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function virgule(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function vif(s) { return ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0; }
  function ieme(p) { return p === 1 ? '1er' : p + 'e'; }
  function placeDe(T, i) { return 1 + T.j.filter(function (x) { return x[5] > T.j[i][5]; }).length; }
  // En pleine nuit, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- les bruits ----------
  var dernier = {};
  function bruiter(v, tele, moi) {
    var q = v[0], t = performance.now(), mien = tele || v[1] === moi, subi = q === 'choc' && v[2] === moi || mien, son = Son.actif; function rare(ms) { if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
    if (son || !tele) { if (q === 'choc' && (mien || subi) && rare(250)) Effets.cri('impact', 0.5); if (q === 'boum' && rare(400)) Effets.cri('explosion', 0.6); if (q === 'coupe' && rare(400)) Effets.cri('porte', 0.8); if (q === 'tombe' && mien && rare(700)) Effets.cri('cri', 0.4); }
    if (!son) return;
    if (q === 'prend' && mien && rare(50)) Son.jouer([[620 + v[2] * 45, 0, 0.05], [930 + v[2] * 60, 0.04, 0.09]], 'triangle'); if (q === 'verse' && mien) Son.jouer(v[2] > 1 ? [[784, 0, 0.09], [1047, 0.08, 0.09], [1319, 0.16, 0.09], [1568, 0.24, 0.35]] : [[1319 + (t / 90 % 6 | 0) * 70, 0, 0.09]], 'triangle'); if (q === 'elan' && mien) Son.souffle(0.22, 1900, 0.4); if (q === 'loupe' && mien) Son.jouer([[330, 0, 0.08], [220, 0.07, 0.14]], 'triangle');
    if (q === 'contre') Son.jouer([[1200, 0, 0.05], [1600, 0.04, 0.12]], 'square'); if (q === 'pare' && (mien || v[2] === moi)) Son.jouer([[420, 0, 0.05], [300, 0.05, 0.1]], 'square'); if (q === 'tape' && mien && rare(60)) Son.jouer([[180 + Math.random() * 50, 0, 0.05], [1900, 0, 0.03]], 'square'); if (q === 'coffre') { Son.souffle(0.3, 900, 0.5); Son.jouer([[523, 0.05, 0.1], [784, 0.13, 0.1], [1047, 0.21, 0.3]]); }
    if (q === 'objet' && mien) Son.jouer([[784, 0, 0.07], [988, 0.06, 0.07], [1175, 0.12, 0.16]]); if (q === 'sert') { if (v[2] === 'bouchon') { Son.souffle(0.12, 1500, 0.9); Son.jouer([[300, 0, 0.03], [900, 0.02, 0.09]], 'triangle'); } else if (mien) Son.jouer([[523, 0, 0.07], [880, 0.06, 0.15]]); }
    if (q === 'saute' && mien) Son.jouer([[300, 0, 0.05], [520, 0.04, 0.09]], 'triangle'); if (q === 'grimpe' && mien) Son.jouer([[240, 0, 0.04], [300, 0.09, 0.04], [360, 0.18, 0.04]], 'square'); if (q === 'valse' && mien) Son.jouer([[500, 0, 0.1], [300, 0.09, 0.12], [170, 0.2, 0.2]], 'sawtooth');
    if (q === 'danger') Son.jouer(v[1] === 'vague' ? [[196, 0, 0.35], [165, 0.3, 0.5]] : v[1] === 'frein' ? [[1100, 0, 0.1], [1100, 0.16, 0.1], [1100, 0.32, 0.18]] : [[587, 0, 0.3], [740, 0, 0.3], [587, 0.38, 0.5], [740, 0.38, 0.5]], v[1] === 'frein' ? 'square' : 'triangle'); if (q === 'tunnel') Son.souffle(2, 500, 0.7); if (q === 'vague') Son.souffle(2.4, 1300, 0.6); if (q === 'frein') { Son.souffle(1.1, 5200, 0.6); Son.jouer([[2400, 0, 0.7], [1900, 0.3, 0.6]], 'sawtooth'); }
    if (q === 'alerte') Son.jouer([[660, 0, 0.12], [660, 0.2, 0.12], [660, 0.4, 0.2]], 'square'); if (q === 'ballon') Son.jouer([[392, 0, 0.2], [523, 0.18, 0.2], [659, 0.36, 0.4]], 'triangle'); if (q === 'laba') Son.jouer([[784, 0, 0.2], [1047, 0.12, 0.4]]); if (q === 'chasse' && mien) Son.jouer([[2100, 0, 0.09], [2300, 0.1, 0.3]], 'square'); if (q === 'arrete' && mien) Son.jouer([[330, 0, 0.12], [262, 0.12, 0.12], [196, 0.24, 0.35]], 'sawtooth'); if (q === 'flic') Son.jouer([[880, 0, 0.5], [1320, 0, 0.3]], 'triangle'); if (q === 'cru') Son.jouer([[659, 0, 0.1], [784, 0.1, 0.1], [988, 0.2, 0.1], [1319, 0.3, 0.35]]); if (q === 'revient' && mien) Son.jouer([[392, 0, 0.08], [523, 0.08, 0.15]], 'triangle');
  }

  // ---------- morceaux communs ----------
  function signe(t, sens) { return h('span.wa-geste.' + sens, { 'aria-hidden': 'true' }, t); }
  function pas(n) { return h('span.wa-pas', {}, n); }
  var BUT = 'Le but : hisser le plus d’or possible dans le dirigeable.', ETAPES = [['🪙', 'Rafle'], ['⬆️', 'Monte'], ['🎈', 'Hisse']];
  function liste(l) { return h('ul.wa-regles', {}, l.map(function (x) { return h('li', {}, x[0], h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); })); }
  function regles() {
    return liste([[pas(1), 'Rafle l’or dans les wagons', 'Passe dessus, il va dans ton sac. Dix pièces au plus.'], [pas(2), 'Monte sur le toit', 'Manche vers le haut : ton raton prend l’échelle tout seul.'], [pas(3), 'Reste sous la lumière du dirigeable', 'Ton sac se vide, et cet or est à toi pour de bon.'], [signe('💥', 'pousse'), 'Bouscule les autres', 'Ta cible lâche la moitié de son sac.'], [h('span', {}, '🚃'), 'Fuis le dernier wagon', 'Il se décroche, et ton sac part avec. Le levier, juste devant, le lâche plus tôt.']]);
  }
  var LECONS = { tunnel: ['🚇', 'Tunnel', 'Sur le toit, manche vers le bas : tu te plaques. Ou redescends.'], frein: ['🛑', 'Coup de frein', 'Partout, manche vers le bas : tu t’accroches. Sinon, tu t’envoles.'], vague: ['🌊', 'Vague', 'Sur le toit, manche vers le haut : saute par-dessus.'] };
  function lecons(lieu) { return liste(P.LIEUX[lieu].dangers.map(function (d) { var l = LECONS[d]; return [h('span', {}, l[0]), l[1], l[2]]; }).concat(lieu === 1 ? [[h('span', {}, '🔒'), 'Pense aux coffres', 'Mets-toi devant, puis secoue ton téléphone ou tapote le bouton vert. Six pièces.']] : lieu === 2 ? [[h('span', {}, '🍾'), 'Et à la Cuvée du siècle', 'Elle vaut six pièces, toujours dans le wagon qui va partir.']] : [])); }
  function resultats(s) {
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[a.id].place - L[b.id].place; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : l.points ? '' : '.perd') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.neutre ? '·' : l.ok ? '👑' : l.place), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + virgule(l.points), h('small', {}, 'total ' + virgule(j.pos)))); }));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, virgule(c.pos) + (c.pos > 1 ? ' pts' : ' pt'))); }))); }
  function titre(s) { return (s.total > 1 ? 'Nuit ' + s.manche + ' sur ' + s.total : 'La nuit') + (s.monde ? ' · ' + s.monde.heure : ''); }
  function double(f) { return f > 1 ? h('span.wa-double', {}, 'compte double') : null; }
  function nuitDe(s) { return P.nuit(s.monde.graine, s.monde.lieu, s.monde.ratons.length, s.monde.echelle); }

  // Combien de secondes avant que le prochain dirigeable soit en place. -1 : il n'y en aura plus.
  function attenteBallon(T, nuit) { var t = T.t / 1000, l = nuit ? nuit.dirigeables.filter(function (d) { return d[0] > t; }) : []; return l.length ? Math.ceil(l[0][0] - t) : -1; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, sc = null, cle = null, vues = {}, plein = null, compte = null, annoncer = null, n = Date.now() % 1e9, doigt = null, X = 0, Y = 0, dit = '', ditA = 0, nuit = null, graine = '', conseilA = '', tenu = false, coups = 0, envoi = null, quoi = '', vuG = -1;
    var bandeau = h('div.wa-bandeau', { role: 'status' }), zone = h('div.wa-zone'), score = h('b.wa-score'), rang = h('small'), sac = h('div.wa-sac', { role: 'img' }), PIECES = [], nb = h('b'), alerte = h('div.wa-alerte'), consigne = h('p.wa-consigne'), i; for (i = 0; i < P.SAC; i++) { PIECES.push(h('i')); sac.appendChild(PIECES[i]); }
    var objet = h('button.wa-objet', { type: 'button' }), action = h('button.wa-action', { type: 'button' }), jauge = h('i'), bousculer = h('button.wa-pousser', { type: 'button', 'aria-label': 'Bousculer' }, jauge, h('span', { 'aria-hidden': 'true' }, '💥'), h('b', {}, 'BOUSCULER')), pommeau = h('i.wa-pommeau', {}, h('span.pion', { style: '--c:' + moi.couleur }, moi.emoji)), H = h('em.h', {}, '⬆', h('b', {}, 'Toit')), B = h('em.b', {}, h('b', {}, 'Caché'), '⬇'), socle = h('div.wa-socle', { 'aria-hidden': 'true' }, H, B, h('em.g', {}, '◀'), h('em.d', {}, '▶'), pommeau), manche = h('div.wa-manche', {}, socle);
    var pad = h('div.wa-pad', {}, manche, h('div.wa-boutons', {}, h('div.wa-haut', {}, objet, action), bousculer)), voile = h('div.wa-voile'), PAS = ETAPES.map(function (e, i) { return h('li', {}, h('b', {}, i + 1), e[1]); }), passer = h('button.wa-passer', { type: 'button', onclick: function () { passer.disabled = true; agir({ type: 'pret' }); } }, 'Passer'), annonce = h('b.wa-depart', { role: 'status' }), etapes = h('div.wa-etapes', {}, h('ol', {}, PAS), passer, annonce), terrain = h('div.wa-terrain', {}, zone, alerte, bandeau, consigne);
    var el = h('main.wa-tel', {}, h('div.wa-tete', {}, h('div.wa-moi', {}, score, rang), sac, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), etapes, terrain, pad, voile);
    function rangMoi() { return S.monde ? S.monde.ratons.indexOf(moi.id) : -1; }
    function mien() { var i = rangMoi(); return T && i >= 0 ? T.j[i] : null; }
    function joue() { return S.phase === 'jeu' && !S.pause && !!mien(); }
    function toucher(e, f, g) {
      var id = null; if (window.PointerEvent && g) Doigt.suivre(e, { tenu: function () { return id; }, pose: function (x) { id = x.pointerId; f(); }, leve: function () { id = null; g(); } }); else if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(); }); else e.addEventListener('click', f);
      e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); x.stopPropagation(); f(); } }); if (g) e.addEventListener('keyup', g);
    }
    function frapper() { if (!joue()) return; dire(); if (!(mien()[8] > 0)) { Effets.vibrer('touche'); bousculer.classList.remove('part'); void bousculer.offsetWidth; bousculer.classList.add('part'); if (sc) sc.bondir(); } geste({ b: 1 }); }
    function servir() { if (joue() && mien()[7]) { Effets.vibrer('touche'); dire(); geste({ o: 1 }); } }
    toucher(bousculer, frapper); toucher(objet, servir); toucher(action, agirIci, lacher);

    // ----- le manche : le pouce se pose où il veut à gauche, le manche vient sous lui -----
    function centre(x, y) { var r = manche.getBoundingClientRect(), k = socle.offsetWidth / 2 || 60; x = borne(x - r.left, k * 0.72, Math.max(k * 0.72, r.width - k * 0.6)); y = borne(y - r.top, k * 0.8, Math.max(k * 0.8, r.height - k * 0.7)); socle.style.left = x + 'px'; socle.style.top = y + 'px'; return [x + r.left, y + r.top]; }
    function repos() { doigt = null; X = Y = 0; socle.style.left = socle.style.top = ''; socle.classList.remove('pris'); montrer(); }
    function montrer() { var k = (socle.offsetWidth || 120) * 0.3; pommeau.style.transform = 'translate(' + (X * k).toFixed(1) + 'px,' + (-Y * k).toFixed(1) + 'px)'; }
    function viser(e) { var k = (socle.offsetWidth || 120) * 0.36, dx = (e.clientX - doigt.x) / k, dy = -(e.clientY - doigt.y) / k, l = Math.sqrt(dx * dx + dy * dy); if (l > 1) { if (l > 1.45) { doigt.x += dx / l * (l - 1.45) * k; doigt.y -= dy / l * (l - 1.45) * k; } dx /= l; dy /= l; } X = Math.abs(dx) < 0.2 ? 0 : borne(dx * 1.25, -1, 1); Y = Math.abs(dy) < 0.3 ? 0 : borne(dy * 1.15, -1, 1); if (Math.abs(dy) < 0.5 && Math.abs(dx) > 0.6) Y = 0; montrer(); dire(); }
    Doigt.suivre(manche, { tenu: function () { return doigt ? doigt.id : null; }, bouge: viser, leve: function () { repos(); dire(true); }, pose: function (e) { var c = centre(e.clientX, e.clientY); doigt = { id: e.pointerId, x: c[0], y: c[1] }; socle.classList.add('pris'); viser(e); } });
    // Une direction part tout de suite si elle change vraiment, sinon quinze fois par seconde au plus.
    function dire(force) {
      if (!joue() || tenu) return; var haut = Y > 0.55; if (haut && !dire.haut && sc) sc.sauter(); dire.haut = haut; var t = performance.now(), q = Math.round(X * 10) / 10 + ',' + Math.round(Y * 10) / 10, net = Math.sign(X) + ',' + (Y > 0.55 ? 1 : Y < -0.5 ? -1 : 0); if (q === dit && t - ditA < 900) return; if (!force && net === dire.net && t - ditA < 66) return; dit = q; dire.net = net; ditA = t; geste({ n: ++n, x: Math.round(X * 100) / 100, y: Math.round(Y * 100) / 100 });
    }
    var touches = {}; function clavier(e) {
      if (!joue() || document.querySelector('.feuille')) return; var bas = e.type === 'keydown', k = e.key; if (/^Arrow/.test(k)) { e.preventDefault(); touches[k] = bas; X = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0); Y = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); montrer(); dire(true); return; }
      if (k === ' ') { e.preventDefault(); if (bas && !e.repeat) frapper(); } if ((k === 'e' || k === 'E') && bas && !e.repeat) servir(); if (k === 'Enter' || k === 'f' || k === 'F') { if (bas && !e.repeat) agirIci(); if (!bas) lacher(); }
    }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier); var tic = setInterval(function () { dire(); }, 66);

    // ----- ce qu'on peut faire ici : forcer un coffre, ou tirer le levier -----
    function coffrePres(m) { if (!nuit || m[2] !== 0 || S.monde.essai) return null; var i = 0, la = null; nuit.wagons.forEach(function (w, k) { if (!w.coffre) return; var c = T.k[i++]; if (c && k >= T.q && Math.abs(k * LG + w.coffre - m[0] / 100) < 1.1) la = c; }); return la; }
    function coffreIci(m) { var c = coffrePres(m); return c && !c[1] ? c : null; } // [les coups qui restent, 0]
    function tireur() { return T.j.some(function (x) { return x[10] > 0; }); }
    function levierIci(m) { var x = (T.q + 1) * LG, d = m[0] / 100 - x; return !!T.l && m[2] === 0 && d >= 0 && d < 1.3; }
    function secouer() { if (joue() && quoi === 'coffre') forcer(); }
    function forcer() { coups++; Effets.vibrer(12); if (!envoi) envoi = setTimeout(function () { envoi = null; var k = coups; coups = 0; geste({ k: Math.min(6, k) }); }, 90); }
    function agirIci() { if (!joue()) return; if (quoi === 'coffre') { forcer(); action.classList.remove('part'); void action.offsetWidth; action.classList.add('part'); } else if (quoi === 'levier' && !tenu) { tenu = true; Effets.vibrer('touche'); geste({ n: ++n, x: 0, y: 0, h: 1 }); } }
    function lacher() { if (!tenu) return; tenu = false; dit = ''; geste({ n: ++n, x: X, y: Y, h: 0 }); }
    function proposer(m) {
      var q = !m || m[6] & 20 ? '' : levierIci(m) ? 'levier' : coffreIci(m) ? 'coffre' : ''; if (tenu && q !== 'levier') lacher(); if (q !== quoi) { quoi = q; action.className = 'wa-action' + (q ? ' ' + q : ''); action.jauge = null; if (q) { Effets.vibrer('touche'); action.jauge = h('i'); remplir(action, action.jauge, h('span', { 'aria-hidden': 'true' }, q === 'coffre' ? '🔒' : '🪝'), h('b', {}, q === 'coffre' ? Capteurs.actif ? 'SECOUE !' : 'TAPOTE !' : 'DÉCROCHER'), h('small', {}, q === 'coffre' ? 'ouvre le coffre' : 'maintiens')); } Capteurs.secousse = q === 'coffre' ? secouer : null; }
      if (action.jauge) { var u; if (q === 'levier') u = m[10] / 100; else u = 1 - coffreIci(m)[0] / P.COUPS; action.jauge.style.transform = 'scaleX(' + borne(u, 0, 1) + ')'; }
    }

    // ----- ce qu'il faut savoir, là, maintenant -----
    function conseil(m) {
      if (!joue()) return ['', '']; var x = m[0] / 100, toit = m[2] === 1, r = T.r, b = T.d; if (m[6] & 16) return ['Parapluie ouvert, tu reviens…', '']; if (m[6] & 4) return ['Aïe !', 'mal'];
      if (r) { if (r[0] === 1 && r[1] < 5 && !(m[6] & 2)) return ['⬇ FREINS ! Baisse-toi', 'rouge']; if (toit && r[0] === 0 && !(m[6] & 2) && (r[1] < 0 || x < r[2] / 10 && r[2] / 10 - x < 42 || x > r[2] / 10)) return ['⬇ TUNNEL ! Plaque-toi', 'rouge']; if (toit && r[0] === 2) { var d = r[1] < 0 ? 99 : r[2] / 10 - x; if (d > -1 && d < 5.5) return ['⬆ SAUTE !', 'rouge']; if (d > 0) return ['🌊 Vague ! Prépare-toi à sauter', 'eau']; } }
      if (x < (T.q + 1) * LG) { if (tireur()) return ['▶▶ SORS ! Levier tiré', 'rouge']; if (T.c >= 0 && T.c <= 50) return ['▶▶ SORS ! Il part : ' + Math.ceil(T.c / 10), 'rouge']; } if (T.f && T.f[3] === rangMoi()) return ['👮 Il te court après ! Cache-toi ⬇', 'rouge'];
      var ecole = S.monde.essai, plein = m[4] || m[6] & 32; if (ecole && m[5] && !plein) return ['Bravo ! Le plus d’or hissé gagne', 'or'];
      if (ecole && !toit && m[4] < 3) return ['🪙 Cours sur ce qui brille : ' + m[4] + ' sur 3', ''];
      if (b && plein) { var e = b[1] / 10 - x, vers = (e < 0 ? '◀ ' : '') + '🎈 à ' + Math.round(Math.abs(e)) + ' m' + (e > 0 ? ' ▶' : ''); if (!toit) return ['⬆ Monte sur le toit' + (Math.abs(e) < 2.3 ? ' : 🎈 au-dessus' : ' · ' + vers), 'or']; return Math.abs(e) < 2.3 ? b[2] ? ['Ça monte ! Reste là', 'or'] : ['Il arrive. Tiens la place', 'or'] : ['Va sous la lumière · ' + vers, 'or']; }
      if (quoi === 'coffre' && m[4] < P.SAC) return ['🔒 ' + (Capteurs.actif ? 'Secoue' : 'Tapote') + ' pour ouvrir : encore ' + coffreIci(m)[0], 'or']; var ferme = coffrePres(m); if (ferme && ferme[1] && Math.abs(m[3]) < 6) return ['Coffre vide, plein dans ' + Math.ceil(ferme[1] / 10) + ' s', ''];
      if (quoi === 'levier' && !tenu) return ['Le levier ! Décroche-les', '']; if (b) return [toit ? '⬇ Sac vide : redescends rafler' : '🪙 Rafle vite, puis remonte', ''];
      var s = attenteBallon(T, nuit), q = s >= 0 ? ' · 🎈 dans ' + s + ' s' : ''; if (m[4] >= P.SAC) return [(toit ? 'Sac plein, reste là' : '⬆ Sac plein : monte') + q, 'or']; if (toit) return [(plein && s < 7 ? 'Reste sur le toit' : '⬇ Redescends rafler') + q, '']; return ['🪙 Remplis ton sac' + q, ''];
    }
    // Où en est mon raton : 1 il rafle, 2 il doit monter, 3 il est sur le toit avec du butin.
    function etape(m) { var plein = m[4] || m[6] & 32; if (!plein) return 1; if (m[2] === 1) return 3; if (S.monde.essai) return m[4] >= 3 ? 2 : 1; return T.d || m[4] >= P.SAC ? 2 : 1; }
    function guider(m) {
      var ecole = !!(S.monde && S.monde.essai), n = m && vif(S) ? etape(m) : 0, k = n + ',' + ecole + (m && m[5] > 0) + S.phase; if (k === etapes.vu) return; etapes.vu = k; etapes.style.display = n ? '' : 'none'; etapes.classList.toggle('ecole', ecole); passer.style.display = ecole && S.phase === 'jeu' ? '' : 'none'; if (!ecole) passer.disabled = false;
      PAS.forEach(function (e, i) { e.className = i + 1 === n ? 'la' : ecole && (i + 1 < n || m && m[5] > 0) ? 'fait' : ''; });
    }
    // Dix secondes avant un décrochage, chacun lit s'il est dans le bon wagon, où qu'il soit et même sans la scène.
    function prevenir(m) {
      var lev = m && joue() && tireur(), c = m && joue() && !(m[6] & 16) && (lev || T.c >= 0 && T.c <= 100), dedans = c && m[0] / 100 < (T.q + 1) * LG, s = c && Math.ceil(T.c / 10) + ' s', q = !c ? '' : lev ? '🪝 Levier tiré ! ' + (dedans ? 'Sors ▶▶' : 'Tu es à l’abri') : dedans ? '🚃 Ton wagon part dans ' + s + ' : file ▶▶' : '🚃 Dernier wagon : ' + s + '. Tu es à l’abri'; if (annonce.vu === q) return;
      if (dedans && !annonce.dedans) Effets.vibrer('alerte'); annonce.dedans = dedans; annonce.vu = q; annonce.textContent = q; annonce.className = 'wa-depart' + (c ? dedans ? ' dedans' : ' abri' : '');
    }
    function peindre() {
      if (S.monde && graine !== S.monde.graine) { graine = S.monde.graine; nuit = nuitDe(S); } var m = mien(), i = rangMoi(), k2; proposer(joue() ? m : null); guider(m); prevenir(m); var c = m ? conseil(m) : ['', ''], k = c.join(); if (k !== conseilA) { if (c[1] === 'rouge' && conseilA.indexOf('rouge') < 0) Effets.vibrer('alerte'); conseilA = k; consigne.textContent = c[0]; consigne.className = 'wa-consigne ' + c[1]; alerte.className = 'wa-alerte ' + c[1]; }
      pad.style.visibility = m && vif(S) ? '' : 'hidden'; sac.style.visibility = m ? '' : 'hidden'; if (!m) { score.textContent = ''; rang.textContent = S.phase === 'fin' ? '' : S.moi ? 'Tu montes au prochain départ' : 'Tu regardes'; return; }
      k2 = '🎈 ' + m[5]; if (score.textContent !== k2) { score.textContent = k2; score.classList.remove('plus'); void score.offsetWidth; score.classList.add('plus'); } k2 = ieme(placeDe(T, i)) + ' sur ' + T.j.length; if (rang.textContent !== k2) rang.textContent = k2;
      if (sac.vu !== m[4]) { sac.vu = m[4]; sac.setAttribute('aria-label', m[4] + ' pièces dans le sac'); PIECES.forEach(function (e, j) { e.className = j < m[4] ? 'la' : ''; }); sac.classList.toggle('wa-comble', m[4] >= P.SAC); }
      if (objet.vu !== m[7]) { objet.vu = m[7]; var o = OBJETS[m[7] - 1]; objet.className = 'wa-objet' + (o ? '' : ' rien'); remplir(objet, h('span', {}, o ? o[0] : '🎁'), h('b', {}, o ? o[1] : 'Objet')); objet.setAttribute('aria-label', o ? o[1] + '. ' + o[2] : 'Pas d’objet'); }
      var a = borne(m[8] / 20, 0, 1); jauge.style.transform = 'scaleY(' + a + ')'; bousculer.classList.toggle('rien', a > 0); if (vuG !== m[2]) { vuG = m[2]; H.lastChild.textContent = m[2] ? 'Saute' : 'Toit'; B.firstChild.textContent = m[2] ? 'Plaqué' : 'Caché'; }
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1400); }
    function quand(v) {
      bruiter(v, false, moi.id); var q = v[0], a = v[1] === moi.id, b = v[2] === moi.id, nom = function (id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; };
      if (q === 'prend' && a) Effets.vibrer(16); if (q === 'verse' && a) Effets.vibrer(v[2] > 1 ? 'bien' : 20); if (q === 'choc') { if (a) { Effets.vibrer('bien'); proclamer(nom(v[2]) + (v[3] ? ' lâche ' + v[3] + (v[3] > 1 ? ' pièces !' : ' pièce !') : ' mord le plancher'), 'or', 1200); } if (b) { Effets.vibrer('choc'); proclamer(nom(v[1]) + ' te renverse' + (v[3] ? ' : -' + v[3] : ''), 'rouge', 1200); } }
      if (q === 'contre' && (a || b)) { Effets.vibrer('choc'); proclamer('Contre !', 'bien', 800); } if (q === 'loupe' && a) Effets.vibrer('rate'); if (q === 'pare' && a) proclamer('Intouchable !', '', 800); if (q === 'pare' && b) proclamer('Bien esquivé !', 'bien', 800); if (q === 'valse' && a) { Effets.vibrer('choc'); proclamer(v[2] ? 'Tu perds ' + v[2] + (v[2] > 1 ? ' pièces' : ' pièce') : 'Ouille !', 'rouge', 1100); }
      if (q === 'objet' && a) { var o = OBJETS[CLES.indexOf(v[2])]; Effets.vibrer('touche'); if (o) proclamer(o[0] + ' ' + o[2], 'bien', 2400); } if (q === 'cru' && a) { Effets.vibrer('bien'); proclamer('🍾 La Cuvée du siècle ! Elle vaut six pièces', 'or', 2200); } if (q === 'coffre' && a) { Effets.vibrer('fin'); proclamer('Coffre ouvert, sers-toi vite !', 'or', 1300); }
      if (q === 'arrete' && a) { Effets.vibrer('peine'); proclamer('👮 Confisqué ! -' + v[2], 'rouge', 1600); } if (q === 'flic' && a) proclamer('Tu as assommé l’inspecteur', 'bien', 1200); if (q === 'emporte' && a) { Effets.vibrer('peine'); proclamer('Emporté avec le wagon ! -' + v[2], 'rouge', 2200); } if (q === 'tombe' && a) { Effets.vibrer('peine'); proclamer('Par-dessus bord ! -' + v[2], 'rouge', 2000); } if (q === 'revient' && a) Effets.vibrer('touche');
      if (q === 'coupe') { Effets.vibrer('choc'); if (v[2] === moi.id) proclamer(v[3].length ? 'Bon voyage ! +' + v[3].length + ' 🎈' : 'Décroché !', 'or', 2000); else if (v[3].indexOf(moi.id) < 0) proclamer(v[2] ? nom(v[2]) + ' décroche le dernier wagon' : 'Dernier wagon décroché', '', 1500); } if (q === 'boum') v[3].forEach(function (x) { if (x[0] === moi.id) { Effets.vibrer('peine'); proclamer('BOUM !' + (x[1] ? ' -' + x[1] : ''), 'rouge'); } }); if (q === 'frein') Effets.vibrer('choc');
      if (q === 'ballon' && v[2]) { Effets.vibrer('alerte'); proclamer('Dernier voyage ! Verse tout', 'or', 2600); } if (q === 'grandcru' && !sc) proclamer('🍾 La Cuvée du siècle est dans le dernier wagon', 'or', 2000);
    }

    // ----- les cartes, entre deux nuits -----
    function pret(t) {
      var j = joueurDe(S, moi.id); if (!S.moi) return null; if (j && j.pret) return h('p.attente', {}, 'Prêt. On attend les autres.');
      return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); var p = Promise.resolve(); if (!Capteurs.actif && Capteurs.possible()) p = Capteurs.demander().catch(function () { /* refusé : tapoter marche aussi */ }); agir({ type: 'pret' }); return p; } }, t);
    }
    function couvrir() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.wa-carte', {}, h('p.categorie', {}, titre(S), double(M.fois)), h('h1', {}, M.sel + ' ' + M.nom), h('p.wa-regle', {}, premier ? BUT : M.regle), premier ? regles() : lecons(M.lieu), M.repetition ? h('p.note', {}, 'On commence par une petite répétition, qui ne compte pas.') : null, pret(premier ? 'À l’abordage !' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var l = S.resultat.lignes[moi.id]; return h('div.wa-carte', {}, h('p.categorie', {}, titre(S), double(S.resultat.fois)), h('h1', {}, l && l.ok ? 'Le magot est à toi !' : S.resultat.titre), l && !l.neutre ? h('p.wa-mien', {}, l.texte, h('b', {}, '+' + virgule(l.points))) : null, h('p', {}, S.resultat.sousTitre), offrir(), resultats(S), pret(S.manche < S.total ? 'Nuit suivante' : 'Voir le podium')); }
      if (S.phase === 'fin') return h('div.wa-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, '🎁 Tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; repos(); outils.feuille('La partie', h('div', {}, regles(), S.monde ? lecons(S.monde.lieu) : null, liste([[h('span', {}, '🔒'), 'Ouvre les coffres', 'Mets-toi devant, puis secoue ton téléphone ou tapote le bouton vert. Six pièces en sortent.']].concat(OBJETS.map(function (o) { return [h('span', {}, o[0]), o[1], o[2] + '.']; }))), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne une nuit pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    // En social, la télé montre la nuit : le téléphone est une manette. Si la télé s'éteint, la scène revient toute seule.
    function monter() { var veut = !Social.actif(S); if (veut && !sc) { sc = D.Scene({ moi: moi.id, quand: quand, pousse: function () { return tenu ? [0, 0] : [X, Y]; } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('social', !sc); }
    function etat() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'jeu' ? rangMoi() >= 0 ? 'joue' : 'regarde' : l ? l.ok ? 'gagne' : l.points ? 'attend' : 'perd' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (vif(S) && e.cancelable && !(e.target.closest && e.target.closest('.wa-voile, .voile'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; },
      // La scène joue elle-même les événements de sa trame ; sans elle, le téléphone les lit ici.
      trame: function (t) { garde.vu(); if (t.raz) { if (sc) sc.recevoir(t); T = null; return; } if (!S.monde || t.m !== S.manche) return; T = t; if (sc && sc.pret()) sc.recevoir(t); else (t.ev || []).forEach(quand); peindre(); },
      fin: function () { if (sc) sc.fin(); garde.fin(); clearInterval(tic); clearTimeout(annoncer); clearTimeout(envoi); Capteurs.secousse = null; if (compte) compte(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        S = s; if (l) live = l; monter(); if (sc) sc.charger(s); if (s.monde) T = s.monde.trame; var j = joueurDe(s, moi.id), q = s.phase + s.cle + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify([s.offre, s.joueurs.map(function (x) { return x.pos; })]) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; var carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') { if (s.phase !== 'decompte') repos(); tenu = false; remplir(bandeau); } if (s.phase === 'arret' && s.monde && s.monde.essai) proclamer('Répétition terminée. Maintenant, ça compte !', 'or', 2900); dit = ''; }
        if (s.pause) { repos(); tenu = false; }
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'En voiture !', dans: terrain }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; }
        peindre(); trinquer(); etat();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, T = null, cle = null, crie = null, compte = null, gros = h('div.wa-gros', { 'aria-live': 'polite' }), voile = h('div.wa-voile-tv'), rangs = h('ol.wa-rangs'), E = {}, qui = '', heure = h('b'), voie = h('div.wa-voie'), curseur = null, graine = '', nuit = null, bas = h('div.wa-horaire', {}, heure, voie), fin = h('b.wa-reste'), ecole = h('div.wa-ecole', {}, h('b', {}, 'RÉPÉTITION', h('small', {}, 'rien ne compte')), h('ol', {}, [['Rafle 3 pièces', 'cours sur ce qui brille'], ['Monte sur le toit', 'manche vers le haut'], ['Va sous la lumière', 'et restes-y : l’or est hissé']].map(function (x, i) { return h('li', {}, pas(i + 1), h('div', {}, h('b', {}, x[0]), h('small', {}, x[1]))); })));
    bas.appendChild(fin); var zone = h('div.wa-scene-tv'), sc = D.Scene({ tele: true, quand: quand }); zone.appendChild(sc.el);
    function nom(id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }
    function hurler(t, ton, ms) { clearTimeout(crie); remplir(gros, h('b' + (ton ? '.' + ton : ''), {}, t)); crie = setTimeout(function () { remplir(gros); }, ms || 1500); }
    function quand(v) {
      bruiter(v, true); var q = v[0]; if (q === 'danger') hurler({ tunnel: '🚇 Tunnel ! À plat ventre sur les toits', frein: '🛑 Freins ! Tout le monde se baisse', vague: '🌊 Vague ! Sautez par-dessus' }[v[1]], 'rouge', 2600); if (q === 'alerte') hurler('🚃 Le dernier wagon se décroche : tous vers la locomotive ▶▶', 'rouge', 3200); if (q === 'ballon') hurler(v[2] ? '🎈 Dernier voyage ! Tout ce qui reste au sac est perdu' : '🎈 Mémé arrive : filez sous la lumière', v[2] ? 'rouge' : 'or', v[2] ? 3400 : 2200);
      if (q === 'grandcru') hurler('🍾 La Cuvée du siècle est dans le dernier wagon', 'or', 2400); if (q === 'cru') hurler('🍾 ' + nom(v[1]) + ' tient la Cuvée du siècle', 'or', 1700); if (q === 'choc' && v[3] >= 3) hurler(nom(v[1]) + ' fait lâcher ' + v[3] + ' pièces à ' + nom(v[2]), '', 1500); if (q === 'arrete') hurler('👮 ' + nom(v[1]) + ' se fait confisquer ' + v[2] + (v[2] > 1 ? ' pièces' : ' pièce'), '', 1700);
      if (q === 'coupe') { var l = v[3].map(nom); if (v[2]) hurler(l.length ? nom(v[2]) + ' décroche ' + (l.length > 2 ? l.length + ' rivaux' : l.join(' et ')) : nom(v[2]) + ' décroche le wagon', 'or', 2300); else if (l.length) hurler(l.join(', ') + (l.length > 1 ? ' partent' : ' part') + ' avec le wagon', '', 2000); else hurler('🚃 Wagon décroché. Personne dedans !', '', 1700); }
      if (q === 'coffre' && v[1]) hurler('🔓 ' + nom(v[1]) + ' ouvre un coffre : 6 pièces à prendre !', 'or', 1700);
      if (S.options.voix && q === 'ballon' && v[2]) Voix.dire('Dernier voyage du dirigeable !'); if (S.options.voix && q === 'alerte' && !S.pause) Voix.dire('Le dernier wagon se décroche !'); if (S.options.voix && q === 'danger' && !S.pause) Voix.dire({ tunnel: 'Tunnel !', frein: 'Freins !', vague: 'Vague !' }[v[1]]);
    }
    function peindre() {
      if (!T || !S.monde) return; var g = S.monde.ratons, k = g.join(); if (k !== qui) { qui = k; E = {}; rangs.setAttribute('data-n', g.length); remplir(rangs, g.map(function (id) { var j = joueurDe(S, id); if (!j) return null; var b = h('b', {}, '0'), o = h('i'), s = h('s', {}, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function () { return h('u'); })), li = h('li', { style: '--c:' + j.couleur }, jetonJoueur(j), h('div', {}, h('small', {}, j.nom), s), b, o); E[id] = { li: li, b: b, o: o, s: s }; return li; })); }
      var ordre = g.map(function (id, i) { return i; }).sort(function (a, b) { return T.j[b][5] - T.j[a][5] || a - b; }), max = T.j[ordre[0]][5]; ordre.forEach(function (i, p) { var e = E[g[i]], x = T.j[i]; if (!e) return; e.li.style.transform = 'translateX(' + p * 100 + '%)'; if (e.v !== x[5]) { e.v = x[5]; e.b.textContent = x[5]; e.b.classList.remove('plus'); void e.b.offsetWidth; e.b.classList.add('plus'); } var o = S.monde.essai ? x[5] ? '✅' : '' : x[6] & 32 ? '🍾' : x[7] ? OBJETS[x[7] - 1][0] : ''; if (e.o.textContent !== o) e.o.textContent = o; if (e.sac !== x[4]) { e.sac = x[4]; for (var n = 0; n < 10; n++) e.s.children[n].classList.toggle('la', n < x[4]); } e.li.classList.toggle('tete', x[5] === max && max > 0); e.li.classList.toggle('hors', !!(x[6] & 16)); });
      if (graine !== S.monde.graine) { graine = S.monde.graine; nuit = nuitDe(S); var L = [], u = function (t) { return 'left:' + t / nuit.duree * 100 + '%'; }; nuit.dirigeables.forEach(function (d) { L.push(h('u', { style: u(d[0]) + ';width:' + (d[1] - d[0]) / nuit.duree * 100 + '%' }, '🎈')); }); nuit.dangers.forEach(function (d) { L.push(h('span', { style: u(d.t) }, DANGER[d.q])); }); coupes = nuit.coupes.map(function (t) { var e = h('span.wa-coupe', { style: u(t) }, '🚃'); L.push(e); return e; }); curseur = h('i'); L.push(curseur); remplir(voie, L); }
      var a = attenteBallon(T, nuit), dit = T.c >= 0 && T.c <= 100 ? '🚃 Décrochage dans ' + Math.ceil(T.c / 10) + ' s' : T.d ? T.d[2] ? '🎈 Hissez ! Encore ' + Math.ceil(T.d[3] / 10) + ' s' : '🎈 Tous sur le toit !' : a >= 0 ? '🪙 Raflez · 🎈 dans ' + a + ' s' : '🪙 Raflez'; if (heure.textContent !== dit) { heure.textContent = dit; heure.className = /^🚃/.test(dit) ? 'rouge' : T.d ? 'or' : ''; }
      curseur.style.left = Math.min(100, T.t / 10 / nuit.duree) + '%'; coupes.forEach(function (e, i) { e.classList.toggle('part', i < T.q); }); var r = Math.max(0, Math.ceil(nuit.duree - T.t / 1000)) + ' s'; if (fin.textContent !== r) fin.textContent = r;
    }
    var coupes = [];
    function carte() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.wa-titre' + (premier ? '.premier' : ''), {}, h('p', {}, premier ? 'Express de ' + M.heure : titre(S), double(M.fois)), h('h1', {}, premier ? 'Le Dernier Wagon' : M.nom), h('p.wa-regle', {}, premier ? BUT : M.regle), premier ? regles() : lecons(M.lieu)); }
      var serre = S.joueurs.length > 5 ? '.serre' : ''; if (S.phase === 'bilan') return h('div.wa-panneau' + serre, {}, h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), resultats(S)); if (S.phase === 'fin') return h('div.wa-panneau' + serre, {}, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: h('div.tv.wa-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), rangs, gros, bas, ecole, voile), scene: sc, trame: function (t) { garde.vu(); if (t.raz) { sc.recevoir(t); T = null; return; } if (S.monde && t.m === S.manche) { T = t; if (sc.pret()) sc.recevoir(t); else (t.ev || []).forEach(quand); peindre(); } }, fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); if (compte) compte(); },
      maj: function (s) {
        S = s; sc.charger(s); if (s.monde) T = s.monde.trame; var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]); if (q !== cle) { cle = q; remplir(voile, carte()); if (s.phase !== 'jeu') remplir(gros); if (s.phase === 'arret' && s.monde && s.monde.essai) hurler('Répétition terminée. Maintenant, ça compte !', 'or', 2900); } var v = vif(s); essai = !!(s.monde && s.monde.essai); rangs.style.display = v ? '' : 'none'; bas.style.display = v && !essai ? '' : 'none'; ecole.style.display = essai && s.phase === 'jeu' ? '' : 'none';
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'En voiture !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.wagon, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, s.joueurs.length < 2 ? 'Il faut être deux. Ajoute un joueur IA si tu es seul.' : 'Rafle l’or du train, monte sur le toit, hisse-le dans le dirigeable. Le plus riche gagne.'), j && j.record ? h('p.note', {}, 'Ton record sur une nuit : ' + j.record + ' pièces.') : null,
      hote ? [h('label', {}, 'Combien de nuits ?'), rang([{ v: 1, t: 'Une, au hasard' }, { v: 3, t: 'Les trois' }], r.tours, regler('tours')), h('label', {}, 'Niveau des joueurs IA'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau'))] : null);
  }
  return { icone: '🦝', affiche: D.affiche, depart: 'Monter à bord', duree: 'Temps par nuit', trinque: 'Le dernier de chaque nuit trinque. À trois et plus, le vainqueur offre parfois une pénalité.', signature: function (s) { return [s.wagon, s.joueurs.map(function (j) { return j.record; })]; }, etiquette: function (j, s) { return (j.bot ? 'raton IA' : j.record ? 'record : ' + j.record + ' pièces' : 'premier cambriolage') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
