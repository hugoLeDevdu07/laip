// Jeux en réalité augmentée, côté écrans web : la télé (l'image repère et la maquette) et les téléphones sans l'application, qui jouent sur la maquette.
// L'application iPhone est dans ios/. Les règles sont sur le PC : lib/ar.js.
var Modules = window.Modules || {};
(function () {
  var D = ArDessin, OS = '#f6efdc', NUIT = '#10231f', CORAIL = '#ff6a4d', BEURRE = '#ffc94a', MENTHE = '#7fd8b4', PIERRES = [2, 3, 6], TEINTES = ['#8fa39b', '#8ec5ff', '#ffc94a'];
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function qui(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function pts(n) { return n + ' point' + (n > 1 ? 's' : ''); }
  function virgule(x) { return String(x).replace('.', ','); }
  function iPhone() { return /iPhone|iPod/.test(navigator.userAgent); }

  // L'adresse qui a ouvert cette page marche forcément depuis ce téléphone ; celle que le PC se donne, pas toujours (VPN, deux réseaux).
  // Ouvrir l'application : la page demande un code à usage unique, l'application l'échange contre sa propre session.
  function ouvrir() {
    api('/api/ar/code', {}).then(function (r) { var ip = /^[\d.]+$/.test(location.hostname); location.href = 'laip-ar://entrer?s=' + encodeURIComponent(ip ? 'http://' + location.hostname + ':' + r.serveur.split(':').pop() : location.origin) + '&c=' + r.code; setTimeout(function () { if (!document.hidden) dire('Rien ne s’ouvre ? LAIP AR n’est pas encore installée sur cet iPhone, ou son installation a plus de 7 jours.', 7000); }, 2500); }).catch(function (e) { dire(e.message); });
  }
  function boutonAR(texte) { return iPhone() ? h('button.principal', { type: 'button', onclick: ouvrir }, '📱 ' + (texte || 'Ouvrir LAIP AR')) : null; }

  // ---------- ce qu'on dessine sur la maquette ----------
  function Scene(vueDe) { // vueDe : l'identifiant du joueur, ou null pour la télé
    var S = null, T = null, G = D.Glisseur(), avant = 0, flammes = [], marque = null, bulles = [], sc = D.Maquette({ sol: sol, peindre: peindre });
    function joueur(id) { return qui(S, id) || { id: id, nom: '?', emoji: '🐾', couleur: OS }; }
    function bulle(t, x, z, c) { bulles.push({ t: t, x: x, z: z, c: c || BEURRE, a: performance.now() }); if (bulles.length > 12) bulles.shift(); }
    function peindre(g, m) {
      var dt = Math.min(0.1, (m.t - (avant || m.t)) / 1000), d = m.d || 1; avant = m.t; if (!S || !S.plan || !S.plan.l) return;
      if (T && S.phase === 'jeu' && S.monde) ({ traque: traque, tresor: tresor, lave: lave })[S.jeu](g, m, dt);
      m.bulle('📺 Télé', m.X(0), m.Y(0) - 4 * d, 12 * d, NUIT, OS);
      if (marque && m.t - marque.a < 900) { var u = (m.t - marque.a) / 900; g.globalAlpha = 1 - u; g.strokeStyle = OS; g.lineWidth = 3 * d; D.rond(g, m.X(marque.x), m.Y(marque.z), m.k * 0.35 * u + 4); g.stroke(); g.globalAlpha = 1; }
      bulles = bulles.filter(function (b) { return m.t - b.a < 1700; }); bulles.forEach(function (b) { var u = (m.t - b.a) / 1700; g.globalAlpha = Math.min(1, 2 - 2 * u); m.bulle(b.t, m.X(b.x), m.Y(b.z) - m.k * (0.9 + u * 0.5), 15 * d, NUIT, b.c); g.globalAlpha = 1; });
    }
    function nom(m, j, X, Y) { m.bulle(j.nom.length > 12 ? j.nom.slice(0, 11) + '…' : j.nom, X, Y, 11 * (m.d || 1), NUIT, OS); }
    function traque(g, m, dt) {
      var M = S.monde, l = []; T.q.forEach(function (q) { var X = m.X(q[1] / 100), Y = m.Y(q[2] / 100), r = m.k * (q[3] ? 0.14 : 0.075) * (1 + 0.15 * Math.sin(m.t / 200 + q[0])); g.fillStyle = 'rgba(255,201,74,.25)'; D.rond(g, X, Y, r * 2); g.fill(); g.fillStyle = '#e8a53a'; D.rond(g, X, Y, r); g.fill(); g.fillStyle = '#fff3c4'; D.rond(g, X - r * 0.3, Y - r * 0.3, r * 0.3); g.fill(); });
      T.c.forEach(function (c, i) { if (!c[8]) return; var p = G.vers('c' + i, c[0], c[1], dt), j = joueur(M.chasseurs[i]); l.push([p[1], function () { m.marcheur(j, p[0], p[1], c[3], c[6] ? 'rgba(143,163,155,.12)' : c[4] !== -1 ? 'rgba(255,106,77,.34)' : 'rgba(255,240,180,.2)'); nom(m, j, m.X(p[0]), m.Y(p[1]) + 10 * m.d); if (c[6]) m.emoji('🕸️', m.X(p[0]) + m.k * 0.3, m.Y(p[1]) - m.k * 0.7, m.k * 0.24); }]); });
      T.p.forEach(function (p, i) { var q = G.vers('p' + i, p[0], p[1], dt), info = M.petits[i], moi = info[0] === vueDe; if (!q) return; l.push([q[1], function () { m.petit(q[0], q[1], D.PETITS[info[1] % 8], { moi: moi, ombre: p[5] && !p[3] }); var j = qui(S, info[0]); if (p[3]) m.bulle('Ça gratte !', m.X(q[0]), m.Y(q[1]) - m.k * 0.55, 11 * m.d, OS, CORAIL); if (j) nom(m, j, m.X(q[0]), m.Y(q[1]) + 10 * m.d); }]); });
      if (T.o) { var or = G.vers('or', T.o[0], T.o[1], dt); l.push([or[1], function () { m.petit(or[0], or[1], BEURRE, {}); m.bulle('+2', m.X(or[0]), m.Y(or[1]) - m.k * 0.6, 13 * m.d, NUIT, BEURRE); }]); } else G.vers('or', -9999, 0, dt);
      T.c.forEach(function (c, i) { if (c[4] === -1) return; var p = c[4] === -2 ? T.o : T.p[c[4]]; if (!p || p[0] < -5000) return; var X = m.X(p[0] / 100), Y = m.Y(p[1] / 100) - m.k * 0.12; l.push([99, function () { g.strokeStyle = CORAIL; g.lineWidth = m.k * 0.05; g.beginPath(); g.arc(X, Y, m.k * 0.34, -1.571, -1.571 + 6.2832 * c[5] / 100); g.stroke(); }]); });
      var b = G.vers('b', T.b[0], T.b[1], dt); l.push([b[1], function () { m.petit(b[0], b[1], CORAIL, { taille: T.b[2] === 2 ? 0.4 + 0.03 * Math.sin(m.t / 40) : 0.36 }); if (T.b[2] === 2) m.bulle('GRRR', m.X(b[0]), m.Y(b[1]) - m.k * 0.95, 16 * m.d, OS, CORAIL); if (T.b[2] === 3) m.emoji('💫', m.X(b[0]), m.Y(b[1]) - m.k * 0.95, m.k * 0.4); }]);
      l.sort(function (a, c) { return a[0] - c[0]; }).forEach(function (x) { x[1](); });
    }
    function coffre(g, m, x, faux) { m.emoji(faux === 2 ? '👹' : '🎁', m.X(x[0] / 100), m.Y(x[2] / 100, x[1] / 100) - m.k * 0.12, m.k * 0.34); }
    function tresor(g, m, dt) {
      var M = S.monde; (T.r || []).forEach(function (r) { g.globalAlpha = 0.75; g.fillStyle = D.CHAUD[r[2]]; D.rond(g, m.X(r[0] / 100), m.Y(r[1] / 100), m.k * 0.075); g.fill(); g.globalAlpha = 1; });
      (T.o || []).forEach(function (o) { var X = m.X(o[0] / 100), Y = m.Y(o[1] / 100), r = m.k * M.pelle * 0.6; g.fillStyle = 'rgba(8,16,14,.6)'; g.beginPath(); g.ellipse(X, Y, r, r * m.pente, 0, 0, 7); g.fill(); g.strokeStyle = D.CHAUD[o[2]]; g.lineWidth = m.k * 0.05; g.stroke(); });
      T.k.forEach(function (k, i) { var p = G.vers('k' + i, k[0], k[1], dt), j = joueur(M.chercheurs[i][0]); if (!p) return; m.marcheur(j, p[0], p[1], k[2], null); if (k[5] >= 0 && k[3] === null) m.bulle(D.CHALEUR[k[5]], m.X(p[0]), m.Y(p[1]) + 10 * m.d, 11 * m.d, NUIT, D.CHAUD[k[5]]); if (k[3] !== null) m.emoji('⭐', m.X(p[0]), m.Y(p[1]) - m.k * 0.95, m.k * 0.28); });
      (T.i || []).forEach(function (p) { m.emoji('📜', m.X(p[0] / 100), m.Y(p[1] / 100) - m.k * 0.1, m.k * 0.3); });
      // Ce que dit un parchemin : un éventail doré, large de l'erreur possible.
      (T.d || []).forEach(function (d) { var a = d[2] / 57.3, X = m.X(d[0] / 100), Y = m.Y(d[1] / 100), i, b; g.beginPath(); g.moveTo(X, Y); for (i = -4; i <= 4; i++) { b = a + i * 0.08; g.lineTo(X + Math.sin(b) * 6 * m.k, Y + Math.cos(b) * 6 * m.k * m.pente); } g.closePath(); g.fillStyle = 'rgba(255,201,74,.22)'; g.fill(); });
      if (T.g) { var f = G.vers('g', T.g[0], T.g[1], dt); if (f) { g.fillStyle = 'rgba(158,242,230,.2)'; g.beginPath(); g.ellipse(m.X(f[0]), m.Y(f[1]), m.k * M.brouille, m.k * M.brouille * m.pente, 0, 0, 7); g.fill(); m.emoji('👻', m.X(f[0]) + Math.sin(m.t / 180) * T.g[2] * m.k * 0.001, m.Y(f[1]) - m.k * (0.5 + 0.06 * Math.sin(m.t / 400)), m.k * 0.5); } } else G.vers('g', -9999, 0, dt);
      (T.x || []).forEach(function (x) { coffre(g, m, x, x[3]); });
    }
    // Le sol fond sous les meubles : une lueur qui ondule sur chaque case de sol.
    function sol(g, m) {
      if (!S || S.jeu !== 'lave' || S.phase !== 'jeu' || !T || !S.plan) return; var P = S.plan, a = P.pas * m.k, b = a * m.pente, i, j;
      for (j = 0; j < P.h; j++) for (i = 0; i < P.l; i++) if (P.c.charAt(j * P.l + i) === '_') { var w = Math.sin(i * 0.8 + m.t / 500) + Math.sin(j * 0.9 - m.t / 430); g.fillStyle = w > 0.9 ? '#ffb23a' : w > 0 ? '#ff7a2e' : '#e8481f'; g.globalAlpha = T.e === 2 ? 0.95 : T.e ? 0.7 : 0.4; g.fillRect(m.X(P.x + i * P.pas), m.Y(P.z + j * P.pas), a + 1, b + 1); } g.globalAlpha = 1;
    }
    function lave(g, m, dt) {
      var M = S.monde, v = M.volcans.indexOf(vueDe), contre = v >= 0 ? T.v[v][1] : -1;
      T.w.forEach(function (x, n) {
        var j = joueur(M.marcheurs[n]), vise = n === contre; x[6].forEach(function (p) { var X = m.X(p[0] / 100), Y = m.Y(p[1] / 100), r = m.k * M.rayon * 0.82, saute = x[7] && x[7][2] === p[2]; g.globalAlpha = v < 0 || vise || T.e === 2 ? 1 : 0.4; if (saute) { m.emoji('💥', X, Y - m.k * 0.15, m.k * (0.6 + 0.1 * Math.sin(m.t / 60))); g.globalAlpha = 1; return; } g.fillStyle = '#4c5563'; g.beginPath(); g.ellipse(X, Y + m.k * 0.05, r, r * m.pente, 0, 0, 7); g.fill(); g.fillStyle = TEINTES[p[2]]; g.beginPath(); g.ellipse(X, Y, r, r * m.pente, 0, 0, 7); g.fill(); g.lineWidth = m.k * 0.05; g.strokeStyle = vise && T.s === p[2] ? CORAIL : j.couleur; g.stroke(); if (vise && T.s === p[2]) m.emoji('🎯', X + r * 0.8, Y - r * 0.8, m.k * 0.26); m.bulle(T.k === 'brume' && T.e < 2 ? '?' : String(PIERRES[p[2]]), X, Y, m.k * 0.22, NUIT, TEINTES[p[2]]); g.globalAlpha = 1; });
      });
      T.w.forEach(function (x, n) { if (!x[3]) return; var j = joueur(M.marcheurs[n]), p = G.vers('w' + n, x[0], x[1], dt); m.marcheur(j, p[0], p[1], x[2], null); nom(m, j, m.X(p[0]), m.Y(p[1]) + 10 * m.d); if (x[5]) m.bulle('Pas si vite !', m.X(p[0]), m.Y(p[1]) - m.k, 13 * m.d, OS, CORAIL); });
    }
    return { el: sc.el, m: sc.m, point: function (e) { var p = sc.m.point(e); marque = { x: p[0], z: p[1], a: performance.now() }; return p; }, bulle: bulle, fin: sc.fin, trameDe: function () { return T; },
      charger: function (s) { S = s; sc.plan(s.plan); if (s.monde && (!T || T.m !== s.manche)) T = s.monde.trame; if (!s.monde) { T = null; G.vider(); } else if (T) { T = s.monde.trame; } },
      recevoir: function (t) { if (t.raz) { T = null; G.vider(); return false; } if (!S || t.m !== S.manche) return false; T = t; return true; } };
  }

  // Un événement du PC en une phrase, avec son bruit. Rend [texte, important].
  function raconter(S, v, T) {
    var n = function (id) { var j = qui(S, id); return j ? j.nom : 'un petit'; }, k = v[0];
    if (k === 'pris') return [n(v[2]) + ' attrape ' + n(v[1]) + ' !', 'filet']; if (k === 'miam') return [null, 'miam']; if (k === 'gratte') return [null, 'gratte'];
    if (k === 'gronde') return ['La Bête gronde derrière ' + n(v[1]) + '. Tourne-toi !', 'gronde']; if (k === 'repousse') return [n(v[1]) + ' fait reculer la Bête', 'bien']; if (k === 'griffe') return ['La Bête a griffé ' + n(v[1]), 'griffe'];
    if (k === 'or') return ['Un petit doré ! Il vaut 2 points. Une croquette dorée aussi.', 'bien']; if (k === 'prisor') return [n(v[1]) + ' attrape le doré !', 'filet']; if (k === 'coup') return [null, 'bois']; if (k === 'assomme') return ['La Bête s’enfuit !', 'bien'];
    if (k === 'fantome') return ['Un fantôme rôde. Il brouille les détecteurs.', 'griffe']; if (k === 'bouh') return [null, 'bois']; if (k === 'fuit') return [n(v[1]) + ' chasse le fantôme !', 'bien']; if (k === 'lu') return [n(v[1]) + ' lit un parchemin', 'bien'];
    if (k === 'pose') return [v[1] === 1 ? 'Le trésor est caché. Reste le coffre qui mord.' : 'Les deux coffres sont posés.', 'bois']; if (k === 'chasse') return ['Cherchez !', 'gong']; if (k === 'mordu') return [n(v[1]) + ' a ouvert celui qui mord', 'griffe']; if (k === 'trouve') return [n(v[1]) + ' a trouvé le trésor !', 'bien']; if (k === 'trou') return [null, 'bois'];
    if (k === 'visee') return ['Vague ' + (T.g + 1) + ' sur ' + S.monde.vagues + '. Les volcans choisissent en secret.', 'bois']; if (k === 'marche') return ['Vague ' + T.g + ' sur ' + S.monde.vagues + '. ' + ({ brume: 'La brume : approchez pour lire les pierres.', derive: 'Les pierres dérivent !', double: 'Tout compte double !', titan: 'Le Titan se lève : tout compte triple !' }[T.k] || 'Marchez sur la pierre de votre choix !'), 'gong']; if (k === 'lave') return [null, 'lave']; if (k === 'court') return [n(v[1]) + ' court : cette vague ne compte pas', 'griffe'];
    if (k === 'attention') return [n(v[1]) + ' et ' + n(v[2]) + ', attention, vous allez vous toucher', 'gong']; return [null, null];
  }
  function bruiter(q, tele) {
    if (Son.actif) { if (q === 'filet') Son.jouer([[523, 0, 0.1], [784, 0.08, 0.2]], 'square'); if (q === 'miam') Son.jouer([[660, 0, 0.05], [880, 0.05, 0.06]]); if (q === 'gratte') Son.souffle(0.3, 2600, 0.3); if (q === 'bien') Son.jouer([[523, 0], [659, 0.1], [784, 0.2, 0.4]]); if (q === 'bois') Son.jouer([[180, 0, 0.09], [130, 0.05, 0.14]], 'triangle'); if (q === 'gong') Son.jouer([[392, 0, 0.7], [588, 0, 0.5]], 'triangle'); if (q === 'lave') { Son.souffle(1.4, 220, 0.8); Son.jouer([[70, 0, 0.9]], 'sawtooth'); } }
    if (Son.actif || !tele) { if (q === 'gronde') Effets.cri('grognement', 0.9); if (q === 'griffe') Effets.cri('impact', 0.7); }
  }

  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = qui(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function lignes(s) { return h('ol.ar-lignes', {}, s.joueurs.slice().sort(function (a, b) { return s.resultat.lignes[b.id].points - s.resultat.lignes[a.id].points; }).map(function (j) { var l = s.resultat.lignes[j.id]; return h('li' + (l.ok ? '.ok' : ''), {}, jetonJoueur(j), h('div', {}, h('b', {}, j.nom), h('small', {}, l.texte)), h('b', {}, '+' + l.points)); })); }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, pts(c.pos))); }))); }
  function etatCalage(s) { return h('ul.ar-calage', {}, s.joueurs.filter(function (j) { return j.appli; }).map(function (j) { return h('li' + (j.cale ? '.ok' : ''), {}, jetonJoueur(j), h('b', {}, j.nom), h('span', {}, j.cale ? (j.lidar ? 'calé, avec lidar' : 'calé, sans lidar') : 'doit viser l’image')); })); }
  function surface(s) { var m = s.plan ? s.plan.m2 : 0; return h('p.ar-surface', {}, h('b', {}, virgule(m) + ' m²'), m >= s.assez ? ' de sol dégagé. Plus vous en montrez, plus le terrain est grand.' : ' de sol dégagé, il en faut ' + s.assez + '. Passez les iPhone au-dessus du sol, puis des meubles.'); }

  function sansTele(s) { return s.teles ? null : h('p.ar-manque', {}, '📺 Aucune télé ouverte. Sur la télé ou un ordinateur, ouvre ', h('b', {}, location.host + '/tv'), ' : les iPhone y visent une image.'); }
  function branches(s) { return s.joueurs.some(function (j) { return j.appli; }); }

  // ---------- télé ----------
  // L'image repère garde toujours la même place et la même taille : les iPhone s'y recalent pendant toute la partie.
  function tele(s0, live) {
    var S = s0, sc = Scene(null), dit = h('p.dit'), temps = h('b.ar-temps'), voile = h('div.ar-voile'), scores = h('div.ar-scores'), aide = h('p'), cle = null, crie = null;
    function crier(t) { dit.textContent = t; clearTimeout(crie); crie = setTimeout(function () { dit.textContent = ''; }, 4200); }
    function carte() {
      if (S.phase === 'attente') return h('div.scene.ar-accueil', { style: '--f:' + BEURRE }, h('h1', {}, S.nomJeu), h('div.ar-duo', {}, h('div', {}, h('p.consigne', {}, 'Avec un iPhone : touche « Ouvrir LAIP AR » sur la page, puis vise l’image à gauche.'), etatCalage(S), h('p', {}, S.joueurs.filter(function (j) { return !j.appli; }).map(function (j) { return h('span.ar-qui.oui', {}, jetonJoueur(j), h('small', {}, j.nom)); }))), Tele.qr(live)));
      if (S.phase === 'calage' && !branches(S)) return h('div.scene', { style: '--f:' + BEURRE }, h('h1', {}, 'On attend un iPhone'), h('p.consigne', {}, 'Sur l’iPhone, touche « Ouvrir LAIP AR » sur la page, puis vise l’image à gauche.'));
      if (S.phase === 'calage') return S.plan && S.plan.l ? h('div.ar-bandeau', {}, h('h2', {}, 'La pièce apparaît'), surface(S), etatCalage(S)) : h('div.scene', { style: '--f:' + BEURRE }, h('h1', {}, 'Visez l’image avec vos iPhone'), h('p.consigne', {}, 'Placez-vous à un ou deux mètres, jusqu’à la vibration. Puis montrez-nous le sol.'), etatCalage(S));
      if (S.phase === 'annonce') return h('div.scene', { style: '--f:' + CORAIL }, h('p.categorie', {}, S.total > 1 ? 'Manche ' + S.manche + ' sur ' + S.total : S.nomJeu), h('h1', {}, S.parole), S.manche === 1 ? h('p.consigne', {}, S.regle) : null, h('p.ar-prudence', {}, S.prudence), h('p', {}, S.joueurs.map(function (j) { return h('span.ar-qui' + (j.pret || j.bot ? '.oui' : ''), {}, jetonJoueur(j), h('small', {}, j.ar ? 'dans la pièce' : 'sur le plan')); })));
      if (S.phase === 'bilan') return h('div.scene.bilan', { style: '--f:' + MENTHE }, h('p.categorie', {}, S.total > 1 ? 'Manche ' + S.manche + ' sur ' + S.total : S.nomJeu), h('h1', {}, S.resultat.titre), verres(S), lignes(S), S.resultat.sousTitre ? h('p.consigne', {}, S.resultat.sousTitre) : null);
      if (S.phase === 'fin') return h('div.scene', { style: '--f:' + BEURRE }, podium(S)); return null;
    }
    function direct(t) {
      temps.textContent = S.phase === 'jeu' && t ? Math.ceil(t.t) : ''; var M = S.monde, v = {}; if (!M || !t) return;
      if (S.jeu === 'traque') { t.c.forEach(function (c, i) { v[M.chasseurs[i]] = c[7]; }); t.p.forEach(function (p, i) { v[M.petits[i][0]] = p[4]; }); }
      if (S.jeu === 'tresor') t.k.forEach(function (k, i) { v[M.chercheurs[i][0]] = k[3] !== null ? virgule(k[3]) + ' s' : k[4] ? '⏳' : '…'; });
      if (S.jeu === 'lave') { t.w.forEach(function (w, i) { v[M.marcheurs[i]] = w[4]; }); t.v.forEach(function (w, i) { v[M.volcans[i]] = w[0]; }); }
      S.joueurs.forEach(function (j) { var e = scores['j' + j.id]; if (e) e.textContent = v[j.id] === undefined ? S.monde.cacheur === j.id ? 'cache' : '' : v[j.id]; });
    }
    var el = h('div.tv.ar-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, temps, sablier()), h('aside', {}, h('img.ar-repere', { src: '/repere.png', alt: 'Image repère pour les iPhone' }), aide, scores), h('div.ar-scene', {}, sc.el, voile));
    return { el: el, scene: sc, fin: function () { sc.fin(); clearTimeout(crie); },
      trame: function (t) { if (!sc.recevoir(t)) return; direct(t); t.ev.forEach(function (v) { var r = raconter(S, v, t); if (r[0]) { crier(r[0]); if (S.options.voix && ['gronde', 'trouve', 'marche', 'attention'].indexOf(v[0]) >= 0) Voix.dire(r[0]); } bruiter(r[1], true); }); },
      maj: function (s) {
        S = s; sc.charger(s); aide.textContent = s.phase === 'attente' ? 'Les iPhone visent cette image pour se repérer.' : s.demo ? 'Salon imaginaire : aucun iPhone avec LAIP AR n’est branché.' : 'Perdu ? Vise cette image une seconde.'; aide.className = s.demo && s.phase !== 'attente' ? 'ar-demo' : '';
        var sig = s.joueurs.map(function (j) { return j.id + j.nom + j.emoji; }).join(); if (scores.sig !== sig) { scores.sig = sig; remplir(scores, s.joueurs.map(function (j) { var b = scores['j' + j.id] = h('b', {}, ''); return h('p', {}, jetonJoueur(j), h('span', {}, j.nom), b); })); }
        if (s.phase === 'jeu') direct(sc.trameDe()); else { temps.textContent = ''; s.joueurs.forEach(function (j) { scores['j' + j.id].textContent = ['attente', 'calage'].indexOf(s.phase) >= 0 ? '' : j.pos; }); }
        if (s.pause) dit.textContent = 'Pause'; else if (dit.textContent === 'Pause') dit.textContent = '';
        var k = s.phase + s.cle + (['attente', 'calage'].indexOf(s.phase) >= 0 ? JSON.stringify([s.plan && s.plan.m2, s.joueurs]) : s.phase === 'annonce' ? s.joueurs.map(function (j) { return j.pret; }).join() : JSON.stringify(s.classement || s.verres)); if (k !== cle) { cle = k; var c = carte(); remplir(voile, c); voile.style.display = c ? '' : 'none'; voile.classList.toggle('bas', s.phase === 'calage' && !!(s.plan && s.plan.l)); }
      } };
  }

  // ---------- téléphone sans l'application ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, sc = Scene(moi.id), cle = null, plein = null, vues = {}, titre = h('b.ar-titre'), temps = h('b.ar-temps'), mot = h('p.ar-mot', { 'aria-live': 'polite' }), voile = h('div.ar-voile'), pied = h('div.ar-pied'), oublie = null;
    var el = h('main.ar-tel', {}, h('header.barre', {}, titre, temps, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), mot, h('div.ar-scene', {}, sc.el, voile), pied);
    function dansLaPiece() { var j = qui(S, moi.id); return !!j && j.ar; }
    function parler(t, c) { mot.textContent = t; mot.style.color = c || ''; }
    sc.el.addEventListener('pointerdown', function (e) {
      if (S.phase !== 'jeu' || S.pause || dansLaPiece()) return; e.preventDefault(); var p = sc.point(e); if (S.jeu === 'traque') geste({ va: p }); if (S.jeu === 'tresor') geste(S.monde.moi === 'cache' ? (S.monde.etape === 'cache' ? { cache: p } : { hante: p }) : { creuse: p });
    });
    function choisir(i) { Effets.vibrer('touche'); geste({ pierre: i }); }
    function consigne(T) {
      if (S.phase !== 'jeu' || !T) return; var M = S.monde, i, x; temps.textContent = Math.ceil(T.t);
      if (dansLaPiece()) return parler('Tu joues dans LAIP AR.');
      if (S.jeu === 'traque') { M.petits.forEach(function (p, n) { if (p[0] === moi.id) i = n; }); if (i === undefined) return parler('Tu joues à la prochaine manche.'); x = T.p[i]; titre.textContent = pts(x[4]); if (x[2]) return parler('Attrapé ! Tu ressors dans ' + x[7] + ' s.', CORAIL); if (T.c.some(function (c) { return c[4] === i; })) return parler('On te vise ! File sous un meuble.', CORAIL); if (x[3]) return parler('Ça gratte, on te voit. Sors de là !', CORAIL); if (x[5]) return parler('À l’abri, encore ' + Math.max(0, Math.ceil(4.5 * (1 - x[6] / 100))) + ' s.', MENTHE); return parler('Touche le plan pour courir. Mange les croquettes.'); }
      if (S.jeu === 'tresor') {
        if (M.moi === 'cache') { titre.textContent = 'Tu caches'; if (T.e) return parler(T.g ? 'Touche où envoyer ton fantôme. Il brouille leurs recherches.' : 'Ton fantôme arrive. Garde ton sérieux.', MENTHE); return parler(T.n ? 'Maintenant, touche où poser le coffre qui mord.' : 'Touche le plan pour cacher le trésor.', BEURRE); }
        M.chercheurs.forEach(function (k, n) { if (k[0] === moi.id) i = n; }); if (i === undefined) return; x = T.k[i]; titre.textContent = 'Tu creuses'; if (!T.e) return parler('Le trésor se cache. Pas de triche.'); if (x[3] !== null) return parler('Trouvé en ' + virgule(x[3]) + ' s !', MENTHE); if (x[4]) return parler('Tu reprends ton souffle : ' + x[4] + ' s.', CORAIL); return parler((T.i || []).length ? 'Touche où creuser. Rouge, c’est tout près. Un parchemin donne la direction.' : 'Touche où creuser. Rouge, c’est tout près. Bleu, c’est loin.');
      }
      i = M.volcans.indexOf(moi.id); if (i < 0) return parler('Tu joues à la prochaine partie.'); x = T.v[i]; titre.textContent = pts(x[0]); var j = x[1] >= 0 ? qui(S, M.marcheurs[x[1]]) : null; boutons(T, i, j);
      if (!j) return parler('Personne à brûler cette fois : 2 points.'); if (T.e === 0) return parler(x[2] ? 'Choisi. Chut !' : 'Où ira ' + j.nom + ' ? Fais sauter sa pierre.', BEURRE); if (T.e === 1) return parler(j.nom + ' marche…'); var r = x[3]; if (r) parler({ juste: 'Deviné ! +' + r[1] + ' points.', rate: 'Raté, il fallait en viser une autre.', chute: j.nom + ' n’était sur aucune pierre : ' + r[1] + ' points.', repos: r[1] + ' points.' }[r[0]], r[0] === 'rate' ? CORAIL : MENTHE);
    }
    function boutons(T, i, j) { var k = T.e + '/' + T.s + '/' + T.g + !!j; if (pied.k === k) return; pied.k = k; remplir(pied, T.e === 0 && j ? h('div.ar-pierres', {}, PIERRES.map(function (v, n) { return h('button' + (T.s === n ? '.choisi' : ''), { type: 'button', style: '--c:' + TEINTES[n], onclick: function () { choisir(n); } }, h('small', {}, 'Pierre à'), h('b', {}, v)); })) : null); }
    function carte() {
      var j = qui(S, moi.id); if (S.pause) return h('div.ar-carte', {}, h('h1', {}, 'Pause'));
      function pret() { return j && j.pret ? h('p.attente', {}, 'Prêt. On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; agir({ type: 'pret' }); } }, 'Prêt'); }
      if (S.phase === 'calage' && !branches(S)) return h('div.ar-carte', {}, h('h1', {}, 'On attend un iPhone'), h('p', {}, iPhone() ? 'Ouvre LAIP AR, puis vise l’image affichée sur la télé.' : 'Sur un iPhone qui a LAIP AR, ouvre la page LAIP, touche « Ouvrir LAIP AR », puis vise l’image de la télé.'), sansTele(S), boutonAR(), S.hote !== moi.id ? null : [h('button.secondaire', { type: 'button', onclick: function () { geste({ imaginaire: true }); } }, 'Essayer sans iPhone, dans un salon imaginaire'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'terminer' }); } }, 'Revenir aux réglages')]);
      if (S.phase === 'calage') return h('div.ar-carte', {}, h('h1', {}, 'Les iPhone découvrent la pièce'), sansTele(S), surface(S), etatCalage(S), j && j.appli ? null : boutonAR('J’ai l’application : ouvrir LAIP AR'), S.pretAJouer ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'pret' }); } }, 'Le plan est bon, on joue') : null);
      if (S.phase === 'annonce') return h('div.ar-carte', {}, h('h1', {}, S.parole), h('p', {}, role(j)), h('p.ar-prudence', {}, S.prudence), j && j.ar ? boutonAR() : null, pret());
      if (S.phase === 'jeu' && j && j.ar) return h('div.ar-carte', {}, h('h1', {}, 'Ça se passe dans LAIP AR'), boutonAR());
      if (S.phase === 'bilan') return h('div.ar-carte', {}, h('h1', {}, S.resultat.titre), lignes(S), S.resultat.sousTitre ? h('p', {}, S.resultat.sousTitre) : null, pret());
      if (S.phase === 'fin') return h('div.ar-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall'));
      return null;
    }
    function role(j) {
      if (j && j.ar) return 'Tu joues dans la pièce, avec LAIP AR.';
      return { traque: 'Tu es un petit de la Bête. Touche le plan pour courir : +1 par croquette. Sous un meuble, on ne te voit pas, pendant 4 secondes. Chaque prise te coûte 1 point.', tresor: S.monde && S.monde.moi === 'cache' ? 'C’est toi qui caches. Touche le plan : le trésor d’abord, puis le coffre qui mord. Ensuite, dirige ton fantôme pour brouiller leurs recherches.' : 'Tu creuses sur le plan. Les traces des chercheurs disent s’ils brûlent. Creuse sur un parchemin pour connaître la direction. Un trou vide te fait attendre 3 secondes.', lave: 'Tu es un volcan. À chaque vague, avant que les pierres sortent, devine laquelle choisira ton marcheur : 2, 3 ou 6. Elle saute, et tu gagnes 6 points si c’est juste. Il ne sait pas laquelle.' }[S.jeu];
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, h('p', {}, S.regle), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null, h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return;
      function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    return { el: el, scene: sc, fin: function () { sc.fin(); clearTimeout(oublie); outils.fermer(); if (plein) plein.remove(); },
      trame: function (t) {
        if (!sc.recevoir(t)) return; consigne(t);
        t.ev.forEach(function (v) { bruiter(raconter(S, v, t)[1], false); if (v[1] !== moi.id) return; if (v[0] === 'pris') Effets.vibrer([200, 80, 200]); if (v[0] === 'miam') { Effets.vibrer('touche'); } if (v[0] === 'trouve') { Effets.vibrer('bien'); } if (v[0] === 'mordu') { Effets.vibrer('choc'); } if (v[0] === 'trou') { Effets.vibrer('touche'); var o = t.o && t.o[t.o.length - 1]; if (o) sc.bulle(D.CHALEUR[v[2]], o[0] / 100, o[1] / 100, D.CHAUD[v[2]]); } });
      },
      maj: function (s) {
        S = s; sc.charger(s); if (s.phase === 'jeu') consigne(sc.trameDe()); else { titre.textContent = s.nomJeu; temps.textContent = ''; parler(''); remplir(pied); pied.k = null; }
        var j = qui(s, moi.id), k = s.phase + s.cle + s.pause + (j && j.pret) + (j && j.ar) + (s.phase === 'calage' ? JSON.stringify([s.plan && s.plan.m2, s.joueurs, s.pretAJouer, s.teles]) : '') + (s.monde && s.phase === 'annonce' ? s.monde.moi : ''); if (k !== cle) { cle = k; var c = carte(); remplir(voile, c); voile.style.display = c ? '' : 'none'; } trinquer();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi) {
    var n = s.joueurs.filter(function (j) { return j.appli; }).length, bots = s.joueurs.some(function (j) { return j.bot; }), hote = s.hote === moi.id;
    return h('div', {}, h('h2', {}, 'Qui est dans la pièce ?'), h('p', {}, n ? pluriel(n, 'iPhone') + ' avec LAIP AR. Les autres jouent sur le plan de la pièce, depuis cette page.' : bots ? 'Aucun iPhone avec LAIP AR pour l’instant. Les joueurs IA marcheront dans un salon imaginaire, et tu joueras sur le plan.' : 'Aucun iPhone avec LAIP AR pour l’instant. Tu peux lancer quand même et l’ouvrir ensuite. Pour essayer sans, ajoute un joueur IA : il marchera dans un salon imaginaire.'),
      boutonAR(), sansTele(s) || h('p.note', {}, 'La télé montre l’image à viser : les iPhone s’en servent pour se repérer tous pareil.'), h('p.ar-prudence', {}, s.prudence), hote && s.plan ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'regler', replan: true }); } }, 'On a changé de pièce : refaire le plan') : null);
  }
  // Ce que La Nuit des Minuscules (nuit.js) reprend tel quel.
  window.ArCommun = { boutonAR: boutonAR, etatCalage: etatCalage, surface: surface, sansTele: sansTele, branches: branches, verres: verres, podium: podium };
  var ICONES = { traque: '🐾', tresor: '🗝️', lave: '🌋' }, DEPARTS = { traque: 'Lâcher la Bête dans le salon', tresor: 'Cacher le trésor', lave: 'Faire fondre le sol' }, DUREES = { traque: 'Temps par manche', tresor: 'Temps pour chercher', lave: 'Nombre de vagues' };
  Object.keys(ICONES).forEach(function (jeu) {
    Modules[jeu] = { icone: ICONES[jeu], affiche: D.AFFICHES[jeu], depart: DEPARTS[jeu], duree: DUREES[jeu], trinque: jeu === 'lave' ? 'À la fin, le dernier trinque.' : 'À chaque manche, le dernier trinque.', signature: function (s) { return [!!s.plan, !!s.teles, s.joueurs.map(function (j) { return j.appli; })]; }, etiquette: function (j, s) { return (j.appli ? '📱 dans la pièce' : j.bot ? 'joueur IA' : 'sur le plan') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
  });
})();
