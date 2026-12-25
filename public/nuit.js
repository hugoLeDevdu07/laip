// La Nuit des Minuscules, côté écrans web : la télé, et les téléphones sans l'application, qui dirigent un Minuscule sur la maquette du salon.
// Les règles sont sur le PC : lib/ar-minuscules.js et lib/ar-nuit.js. L'application iPhone joue le géant : ios/LaipAR/SceneNuit.swift.
var Modules = window.Modules || {};
Modules.minuscules = (function () {
  var D = NuitDessin, A = ArDessin, C = ArCommun, OS = '#f6efdc', BEURRE = '#ffc94a', NOIR = '#10132e', PEUPLES = ['Braises', 'Rosées'];
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function qui(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function chez(s, id) { var j = qui(s, id); return j && j.clan !== null ? j.clan : 0; }
  function rangDe(l, id) { for (var i = 0; i < l.length; i++) if (l[i][0] === id) return i; return -1; }

  // ---------- la maquette, de nuit ----------
  function Scene(vueDe) { // vueDe : la personne qui tient ce téléphone, ou null pour la télé
    var S = null, T = null, G = A.Glisseur(), avant = 0, bulles = [], eclats = [], marque = null, sens = {}, sc = A.Maquette({ sol: null, peindre: peindre }), o = { moi: vueDe };
    function bulle(t, x, z, c) { bulles.push({ t: t, x: x, z: z, c: c || BEURRE, a: performance.now() }); if (bulles.length > 10) bulles.shift(); }
    function eclater(x, z, y, c, n) { for (var i = 0; i < n; i++) eclats.push({ x: x, z: z, y: y, vx: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.6, c: c, a: performance.now() }); if (eclats.length > 90) eclats.splice(0, eclats.length - 90); }
    function etiquette(m, t, X, Y, c) { m.bulle(t.length > 12 ? t.slice(0, 11) + '…' : t, X, Y, Math.max(11 * (m.d || 1), vueDe === null ? m.k * 0.15 : 0), NOIR, c || OS); }
    function peindre(g, m) {
      var dt = Math.min(0.1, (m.t - (avant || m.t)) / 1000), d = m.d || 1, k = m.k; avant = m.t; g.fillStyle = 'rgba(14,16,58,.42)'; g.fillRect(0, 0, m.L, m.H); if (!S || !S.plan || !S.plan.l) return;
      if (T && S.monde && (S.phase === 'jeu' || S.phase === 'annonce')) monde(g, m, dt, k, d); m.bulle('📺 Télé', m.X(0), m.Y(0) - 4 * d, Math.max(12 * d, k * 0.13), NOIR, OS);
      if (marque && m.t - marque.a < 700) { var u = (m.t - marque.a) / 700; g.globalAlpha = 1 - u; g.strokeStyle = OS; g.lineWidth = 3 * d; g.beginPath(); g.arc(m.X(marque.x), m.Y(marque.z), k * 0.3 * u + 4, 0, 7); g.stroke(); g.globalAlpha = 1; }
      eclats = eclats.filter(function (e) { return m.t - e.a < 900; }); eclats.forEach(function (e) { var s = (m.t - e.a) / 1000; g.globalAlpha = Math.max(0, 1 - s / 0.9); g.fillStyle = e.c; D.etoile5(g, m.X(e.x + e.vx * s), m.Y(e.z + e.vz * s, Math.max(0, e.y + e.vy * s - 3 * s * s)), k * 0.05, s * 8); g.fill(); }); g.globalAlpha = 1;
      bulles = bulles.filter(function (b) { return m.t - b.a < 1600; }); bulles.forEach(function (b) { var u = (m.t - b.a) / 1600; g.globalAlpha = Math.min(1, 2 - 2 * u); m.bulle(b.t, m.X(b.x), m.Y(b.z) - k * (0.7 + u * 0.5), 15 * d, NOIR, b.c); g.globalAlpha = 1; });
    }
    function monde(g, m, dt, k, d) {
      var M = S.monde, l = [], X = m.X, Y = m.Y, mien = vueDe === null ? -1 : chez(S, vueDe);
      M.nids.forEach(function (n, c) { l.push([n[1] / 100 - 0.2, function () { D.village(g, X(n[0] / 100), Y(n[1] / 100), k * 0.42, m.t, c, Math.min(1, T.s[c] / M.but)); }]); l.push([98, function () { m.bulle(String(T.s[c]), X(n[0] / 100), Y(n[1] / 100) + k * 0.5, k * 0.24, NOIR, D.CLANS[c]); }]); });
      T.b.forEach(function (b) { D.balise(g, X(b[0] / 100), Y(b[1] / 100), k * 0.2, m.t, b[2]); });
      if (T.l) { var L = T.l; l.push([L[1] / 100, function () { D.lune(g, X(L[0] / 100), Y(L[1] / 100), k * 0.26, m.t, [L[2], L[3]], [L[5], L[6]], M.crans); }]); }
      T.q.forEach(function (q) { var p = G.vers('q' + q[0], q[1], q[2], dt), h = G.vers('h' + q[0], q[4], 0, dt)[0]; l.push([p[1], function () { D.goutte(g, X(p[0]), Y(p[1]), k * 0.11, m.t, q[3], h > 0.04 ? h * k * 0.62 : 0, q[5]); }]); });
      T.p.forEach(function (p, i) {
        var a = sens['p' + i], q = G.vers('p' + i, p[0], p[1], dt), id = M.petits[i][0], c = M.petits[i][1], j = qui(S, id), v = a ? Math.hypot(q[0] - a[0], q[1] - a[1]) / Math.max(dt, 0.001) : 0; if (!a) a = sens['p' + i] = [q[0], q[1], 1, 0]; if (Math.abs(q[0] - a[0]) > 0.002) a[2] = q[0] > a[0] ? 1 : -1; a[3] += (v - a[3]) * Math.min(1, dt * 10); a[0] = q[0]; a[1] = q[1];
        l.push([q[1], function () { D.minuscule(g, X(q[0]), Y(q[1]), k * 0.2, m.t + i * 97, c, { sens: a[2], marche: a[3] > 0.08, charge: p[2], dos: p[3], ombre: p[4], secoue: p[8] > 0, plume: p[5], couleur: j && !j.bot ? j.couleur : null, moi: id === vueDe }); if (p[8]) { g.strokeStyle = '#ff6a4d'; g.lineWidth = k * 0.05; g.beginPath(); g.arc(X(q[0]), Y(q[1]) - k * 0.15, k * 0.36, -1.571, -1.571 + p[8] / 100 * 6.2832); g.stroke(); } if (j) etiquette(m, id === vueDe ? 'Toi' : j.nom, X(q[0]), Y(q[1]) + 10 * d, D.CLANS[c]); }]);
      });
      if (T.c) { var b = sens.chat, z = G.vers('chat', T.c[0], T.c[1], dt); if (!b) b = sens.chat = [z[0], 1]; if (Math.abs(z[0] - b[0]) > 0.002) b[1] = z[0] > b[0] ? 1 : -1; b[0] = z[0]; l.push([z[1], function () { D.chat(g, X(z[0]), Y(z[1]), k * 0.3, m.t, T.c[2], b[1], T.c[3]); }]); }
      T.g.forEach(function (e, i) {
        if (!e[4]) return; var id = M.geants[i][0], c = M.geants[i][1], robot = M.geants[i][2], q = G.vers('g' + i, e[0], e[2], dt), j = qui(S, id); l.push([q[1], function () {
          if (robot) D.chouette(g, X(q[0]), Y(q[1]), Y(q[1], 1.25), k * 0.2, m.t, c, e[5]); else { g.save(); m.marcheur({ couleur: D.CLANS[c], emoji: j ? j.emoji : '🙂' }, q[0], q[1], e[3], e[5] || e[6] ? null : c ? 'rgba(95,217,166,.2)' : 'rgba(255,122,82,.2)'); g.restore(); if (j) etiquette(m, id === vueDe ? 'Toi' : j.nom, X(q[0]), Y(q[1]) + 10 * d, D.CLANS[c]); }
          if (e[5]) m.bulle('Hi hi hi !', X(q[0]), Y(q[1], robot ? 1.75 : 1.15), Math.max(12 * d, k * 0.15), OS, '#ff6a4d'); }]);
      });
      l.sort(function (a, c) { return a[0] - c[0]; }).forEach(function (x) { x[1](); });
      T.e.forEach(function (e) { var q = G.vers('e' + e[0], e[1], e[3], dt); D.etoile(g, X(q[0]), Y(q[1]), Y(q[1], e[2] / 100), k * 0.11, m.t + e[0] * 311, e[4], e[5]); }); // les étoiles flottent au-dessus de tout
      if (T.a) { g.fillStyle = 'rgba(255,150,90,' + (0.09 + 0.04 * Math.sin(m.t / 260)) + ')'; g.fillRect(0, 0, m.L, m.H); }
      if (mien >= 0) { var n = M.nids[mien], i = rangDe(M.petits, vueDe); if (i >= 0 && T.p[i][2] && !T.p[i][3]) { g.strokeStyle = D.CLANS[mien]; g.globalAlpha = 0.8; g.setLineDash([k * 0.12, k * 0.12]); g.lineDashOffset = -m.t / 30; g.lineWidth = k * 0.035; g.beginPath(); g.moveTo(X(T.p[i][0] / 100), Y(T.p[i][1] / 100)); g.lineTo(X(n[0] / 100), Y(n[1] / 100)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; } }
    }
    o.el = sc.el; o.fin = sc.fin; o.trameDe = function () { return T; }; o.point = function (e) { var p = sc.m.point(e); marque = { x: p[0], z: p[1], a: performance.now() }; return p; };
    o.charger = function (s) { if (S && S.manche !== s.manche) sens = {}; S = s; sc.plan(s.plan); if (!s.monde) { T = null; G.vider(); } else T = s.monde.trame; }; o.regarde = function (id) { vueDe = id; };
    o.recevoir = function (t) {
      if (t.raz) { T = null; G.vider(); sens = {}; return false; } if (!S || t.m !== S.manche || !S.monde) return false; T = t; var M = S.monde;
      t.ev.forEach(function (v) { var i, n, k = v[0]; if (k === 'livre') { i = rangDe(M.petits, v[1]); n = i >= 0 && M.nids[M.petits[i][1]]; if (n) { bulle('+' + v[2], n[0] / 100, n[1] / 100, D.CLANS[M.petits[i][1]]); eclater(n[0] / 100, n[1] / 100, 0.4, D.CLANS[M.petits[i][1]], 12); } } if (k === 'renverse' || k === 'patte') { i = rangDe(M.petits, v[1]); if (i >= 0) { eclater(t.p[i][0] / 100, t.p[i][1] / 100, 0.2, '#ff6a4d', 9); bulle(k === 'patte' ? 'Miaou !' : 'Renversé !', t.p[i][0] / 100, t.p[i][1] / 100, '#ff6a4d'); } } if (k === 'tombe') { var q = t.q.filter(function (x) { return x[0] === v[1]; })[0]; if (q) eclater(q[1] / 100, q[2] / 100, 1.2, q[3] > 1 ? BEURRE : D.LUNE, 8); } if (k === 'ouverte' && t.q.length) { n = t.q[t.q.length - 1]; eclater(n[1] / 100, n[2] / 100, 0.5, '#fff6d8', 26); bulle('La Lune s’ouvre !', n[1] / 100, n[2] / 100); } }); return true;
    }; return o;
  }

  // ---------- ce qui arrive : une phrase, un bruit ----------
  function raconter(S, v) {
    var n = function (id) { var j = qui(S, id); return j ? j.nom : null; }, k = v[0], a = n(v[1]), b = n(v[2]);
    if (k === 'tombe') return [null, 'tombe']; if (k === 'prend') return [null, 'prend']; if (k === 'livre') return [a && v[2] > 2 ? a + ' rapporte ' + v[2] + ' lumières !' : null, 'livre']; if (k === 'tinte') return [null, 'tinte'];
    if (k === 'renverse') return [a ? (b || 'La chouette') + ' renverse ' + a + ' !' : null, 'choc']; if (k === 'chatouille') return [a ? (b || 'Un Minuscule') + ' chatouille ' + a + ' !' : b ? b + ' chatouille la chouette !' : null, 'rire']; if (k === 'appel') return [a ? a + ' appelle son géant' : null, 'appel'];
    if (k === 'lune') return ['La Lune est tombée ! Un Minuscule la tient, son géant tourne le téléphone.', 'gong', 1]; if (k === 'cran') return [null, 'cran']; if (k === 'ouverte') return [a ? a + ' ouvre la Lune !' : 'La Lune s’ouvre !', 'bravo', 1]; if (k === 'partie') return ['La Lune est remontée.', 'bois'];
    if (k === 'miaou') return [a ? 'Le chat court après ' + a + ' !' : null, 'chat']; if (k === 'patte') return [a ? 'Le chat a renversé ' + a : null, 'choc']; if (k === 'dodo') return [a ? a + ' endort le chat' : 'Le chat s’endort', 'bien']; if (k === 'reveil') return [null, null];
    if (k === 'aube') return ['L’aube approche : tout compte double !', 'gong', 1]; if (k === 'attention') return [a + ' et ' + b + ', attention, vous allez vous toucher', 'gong', 1]; return [null, null];
  }
  function bruiter(q) {
    if (!q || !Son.actif) return; if (q === 'choc') { Son.souffle(0.2, 500, 0.4); Son.jouer([[150, 0, 0.12], [90, 0.06, 0.18]], 'triangle'); return; } if (q === 'chat') { Son.jouer([[620, 0, 0.12], [840, 0.1, 0.16], [560, 0.24, 0.3]], 'sawtooth'); return; }
    var N = { tinte: [[1320, 0, 0.05]], tombe: [[1568, 0, 0.1], [1175, 0.08, 0.1], [784, 0.16, 0.24]], prend: [[880, 0, 0.05], [1175, 0.05, 0.09]], livre: [[523, 0, 0.09], [659, 0.08, 0.09], [988, 0.16, 0.26]], rire: [[988, 0, 0.06], [1175, 0.09, 0.06], [988, 0.18, 0.06], [1175, 0.27, 0.06]], appel: [[740, 0, 0.1], [740, 0.16, 0.18]], gong: [[392, 0, 0.7], [588, 0, 0.5]], cran: [[240, 0, 0.05], [480, 0.03, 0.08]], bravo: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3, 0.5]], bois: [[180, 0, 0.09]], bien: [[523, 0], [659, 0.1], [784, 0.2, 0.3]] }[q]; if (N) Son.jouer(N);
  }

  function marque(s, k) { return h('span.nu-clan.nu-' + k, {}, PEUPLES[k]); }
  function lignes(s) {
    var R = s.resultat; return h('div.nu-bilan', {}, [0, 1].map(function (k) { return h('div.nu-camp.nu-' + k + (R.vainqueur === k ? '.gagne' : ''), {}, h('h2', {}, s.clans[k], h('b', {}, R.lumieres[k])), h('ul', {}, s.joueurs.filter(function (j) { return j.clan === k && R.lignes[j.id]; }).map(function (j) { var l = R.lignes[j.id]; return h('li', {}, jetonJoueur(j), h('div', {}, h('b', {}, j.nom), h('small', {}, (l.role === 'geant' ? 'Géant : ' : '') + l.texte)), h('b', {}, '+' + l.points)); }))); }));
  }
  function echanges(s) { // sur la télé : qui donne quoi à qui
    var l = s.joueurs.filter(function (j) { return j.ar; }); return h('div.nu-echange', {}, l.map(function (j) { return h('p', {}, '📱 L’iPhone va à ', jetonJoueur(j), h('b', {}, j.nom), marque(s, j.clan)); }));
  }

  // ---------- télé ----------
  function tele(s0, live) {
    var S = s0, sc = Scene(null), dit = h('p.dit'), temps = h('b.ar-temps'), voile = h('div.ar-voile'), aide = h('p'), cle = null, crie = null, scores = [0, 1].map(function (k) { return { el: h('section.nu-score.nu-' + k), n: h('b'), gens: h('div') }; });
    scores.forEach(function (x, k) { remplir(x.el, h('h2', {}, PEUPLES[k], x.n), x.gens); }); function crier(t) { dit.textContent = t; clearTimeout(crie); crie = setTimeout(function () { dit.textContent = ''; }, 4200); }
    function carte() {
      if (S.phase === 'attente') return h('div.scene.ar-accueil', { style: '--f:' + BEURRE }, h('h1', {}, S.nomJeu), h('div.ar-duo', {}, h('div', {}, h('p.consigne', {}, 'Avec un iPhone, tu es le géant : touche « Ouvrir LAIP AR » sur la page, puis vise l’image à gauche. Sans, tu es un Minuscule.'), C.etatCalage(S), h('p', {}, S.joueurs.filter(function (j) { return !j.appli; }).map(function (j) { return h('span.ar-qui.oui', {}, jetonJoueur(j), h('small', {}, j.nom)); }))), Tele.qr(live)));
      if (S.phase === 'calage' && !C.branches(S)) return h('div.scene', { style: '--f:' + BEURRE }, h('h1', {}, 'On attend un iPhone'), h('p.consigne', {}, 'Sur l’iPhone, touche « Ouvrir LAIP AR » sur la page, puis vise l’image à gauche.'));
      if (S.phase === 'calage') return S.plan && S.plan.l ? h('div.ar-bandeau', {}, h('h2', {}, 'La pièce apparaît'), C.surface(S), C.etatCalage(S)) : h('div.scene', { style: '--f:' + BEURRE }, h('h1', {}, 'Visez l’image avec vos iPhone'), h('p.consigne', {}, 'Placez-vous à un ou deux mètres, jusqu’à la vibration. Puis montrez-nous le sol.'), C.etatCalage(S));
      if (S.phase === 'echange') return h('div.scene', { style: '--f:' + BEURRE }, h('p.categorie', {}, 'Avant la nuit ' + (S.manche + 1)), h('h1', {}, 'On échange les téléphones !'), echanges(S), h('p', {}, S.joueurs.filter(function (j) { return !j.bot; }).map(function (j) { return h('span.ar-qui' + (j.pret ? '.oui' : ''), {}, jetonJoueur(j), h('small', {}, j.nom)); })));
      if (S.phase === 'annonce') return h('div.scene', { style: '--f:' + BEURRE }, h('p.categorie', {}, 'Nuit ' + S.manche + ' sur ' + S.total), h('h1', {}, S.parole), S.manche === 1 ? h('p.consigne', {}, S.regle) : h('p.consigne', {}, REGLES[S.nuit]), h('p.ar-prudence', {}, S.prudence), h('div.nu-deux', {}, [0, 1].map(function (k) { return h('div', {}, marque(S, k), S.joueurs.filter(function (j) { return j.clan === k; }).map(function (j) { return h('span.ar-qui' + (j.pret || j.bot ? '.oui' : ''), {}, jetonJoueur(j), h('small', {}, j.ar ? 'géant' : 'Minuscule')); })); })));
      if (S.phase === 'bilan') return h('div.scene.bilan', { style: '--f:' + (S.resultat.vainqueur === null ? BEURRE : D.CLANS[S.resultat.vainqueur]) }, h('p.categorie', {}, 'Nuit ' + S.manche + ' sur ' + S.total), h('h1', {}, S.resultat.titre), C.verres(S), lignes(S), S.resultat.sousTitre ? h('p.consigne', {}, S.resultat.sousTitre) : null);
      if (S.phase === 'fin') return h('div.scene', { style: '--f:' + BEURRE }, C.podium(S)); return null;
    }
    function direct(t) { temps.textContent = S.phase === 'jeu' && t ? Math.ceil(t.t) : ''; if (t) scores.forEach(function (x, k) { x.n.textContent = t.s[k]; }); }
    var el = h('div.tv.ar-tv.nu-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, temps, sablier()), h('aside', {}, h('img.ar-repere', { src: '/repere.png', alt: 'Image repère pour les iPhone' }), aide, h('div.nu-scores', {}, scores[0].el, scores[1].el)), h('div.ar-scene', {}, sc.el, voile));
    return { el: el, scene: sc, fin: function () { sc.fin(); clearTimeout(crie); },
      trame: function (t) { if (!sc.recevoir(t)) return; direct(t); t.ev.forEach(function (v) { var r = raconter(S, v); if (r[0]) { crier(r[0]); if (S.options.voix && r[2]) Voix.dire(r[0]); } bruiter(r[1]); }); },
      maj: function (s) {
        S = s; sc.charger(s); aide.textContent = s.phase === 'attente' ? 'Les iPhone visent cette image pour se repérer.' : s.demo ? 'Salon imaginaire : aucun iPhone avec LAIP AR n’est branché.' : 'Perdu ? Vise cette image une seconde.'; aide.className = s.demo && s.phase !== 'attente' ? 'ar-demo' : '';
        var sig = JSON.stringify(s.joueurs.map(function (j) { return [j.id, j.nom, j.emoji, j.clan, j.ar]; })); if (scores.sig !== sig) { scores.sig = sig; scores.forEach(function (x, k) { remplir(x.gens, s.joueurs.filter(function (j) { return j.clan === k; }).map(function (j) { return h('span', {}, jetonJoueur(j), j.ar ? '📱' : ''); })); }); }
        if (s.phase === 'jeu') direct(sc.trameDe()); else { temps.textContent = ''; scores.forEach(function (x, k) { var l = s.joueurs.filter(function (j) { return j.clan === k; }); x.n.textContent = ['attente', 'calage'].indexOf(s.phase) >= 0 || !l.length ? '' : Math.max.apply(null, l.map(function (j) { return j.pos; })) + ' pts'; }); }
        if (s.pause) dit.textContent = 'Pause'; else if (dit.textContent === 'Pause') dit.textContent = '';
        var k = s.phase + s.cle + (['attente', 'calage'].indexOf(s.phase) >= 0 ? JSON.stringify([s.plan && s.plan.m2, s.joueurs]) : ['annonce', 'echange'].indexOf(s.phase) >= 0 ? s.joueurs.map(function (j) { return j.pret; }).join() : JSON.stringify([s.classement || s.verres, s.parole])); if (k !== cle) { cle = k; var c = carte(); remplir(voile, c); voile.style.display = c ? '' : 'none'; voile.classList.toggle('bas', s.phase === 'calage' && !!(s.plan && s.plan.l)); }
      } };
  }
  var REGLES = { calme: 'Le géant tape les étoiles, les Minuscules rapportent la lumière au village.', lune: 'Quand la Lune tombe : un Minuscule va la tenir, son géant la vise et tourne le téléphone comme une clé. Trois crans, quatre lumières.', averse: 'Une lumière tombée s’éteint en 7 secondes. Appelez-vous !', chat: 'Le chat court après les Minuscules chargés. Un géant l’endort en trois tapes.', lunechat: 'La Lune à ouvrir à deux, et le chat à endormir en trois tapes.' };

  // ---------- téléphone sans l'application ----------
  function telephone(s0, live, outils) {
    var S = s0, sc = Scene(s0.moi ? s0.moi.id : outils.moi.id), cle = null, plein = null, vues = {}, titre = h('b.ar-titre'), temps = h('b.ar-temps'), mot = h('p.ar-mot', { 'aria-live': 'polite' }), voile = h('div.ar-voile'), envoi = 0, but = null, tient = false;
    var sac = h('div.nu-sac', { 'aria-label': 'Lumières portées' }, [0, 1, 2].map(function () { return h('i'); })), appel = h('button.nu-appel', { type: 'button', onclick: function () { Effets.vibrer('touche'); geste({ appel: 1 }); } }, h('b', {}, 'Par ici !'), h('small', {}, 'appelle ton géant')), pied = h('div.nu-pied', {}, sac, appel);
    var el = h('main.ar-tel.nu-tel', {}, h('header.barre', {}, titre, temps, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), mot, h('div.ar-scene', {}, sc.el, voile), pied);
    function moi() { return S.moi ? S.moi.id : outils.moi.id; } function lui() { return qui(S, moi()); } function parler(t, c) { mot.textContent = t; mot.style.display = t ? '' : 'none'; mot.style.color = c || ''; }
    // On touche où aller, ou on garde le doigt posé : le Minuscule suit. Huit ordres par seconde au plus.
    function viser(e) { if (S.phase !== 'jeu' || S.pause || (lui() || {}).ar) return; e.preventDefault(); but = sc.point(e); envoyer(); } function envoyer() { var t = Date.now(); if (!but || t - envoi < 125) return; envoi = t; geste({ va: but }); but = null; }
    sc.el.addEventListener('pointerdown', function (e) { tient = true; try { sc.el.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } envoi = 0; viser(e); }); sc.el.addEventListener('pointermove', function (e) { if (tient) viser(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { sc.el.addEventListener(n, function () { tient = false; envoi = 0; envoyer(); }); });
    function consigne(T) {
      if (S.phase !== 'jeu' || !T) return; var M = S.monde, i = rangDe(M.petits, moi()), k = chez(S, moi()), p = T.p[i], v = 1 - k; temps.textContent = Math.ceil(T.t); titre.textContent = T.s[k] + ' à ' + T.s[v]; titre.style.color = D.CLANS[k]; if ((lui() || {}).ar) return parler('Tu es le géant : ça se passe dans LAIP AR.'); if (!p) return parler('Tu joues à la nuit suivante.');
      [].forEach.call(sac.childNodes, function (e, n) { e.className = n < p[2] ? 'prise' : ''; }); appel.disabled = p[7] > 0;
      if (p[3]) return parler('Renversé ! Tu te relèves…', '#ff6a4d'); if (p[8]) return parler('Le géant d’en face te vise. File sous un meuble !', '#ff6a4d'); if (T.c && T.c[2] === 1 && p[2] && Math.hypot(T.c[0] - p[0], T.c[1] - p[1]) < 180) return parler('Le chat ! Lâche tout ou rentre au village !', '#ff6a4d');
      if (T.l && Math.hypot(T.l[0] - p[0], T.l[1] - p[1]) < 50) return parler('Tu tiens la Lune. Ton géant doit la viser et tourner !', BEURRE); if (p[2] >= M.sac) return parler('Sac plein : porte la lumière au village !', D.CLANS[k]); if (T.l) return parler('La Lune est tombée. Va la tenir, avec ton géant.', BEURRE);
      if (p[2]) return parler('Rapporte ta lumière, ou remplis encore ton sac.', D.CLANS[k]); if (T.q.length) return parler('Touche la lumière au sol pour courir la ramasser.'); return parler(p[5] ? 'Montre une étoile à ton géant, ou va chatouiller celui d’en face.' : 'Mets-toi sous une étoile et appelle ton géant.');
    }
    function carte() {
      var j = lui(); if (S.pause) return h('div.ar-carte', {}, h('h1', {}, 'Pause')); function pret(t) { return j && j.pret ? h('p.attente', {}, 'Prêt. On attend les autres.') : h('button.principal.nu-pret', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; agir({ type: 'pret' }); } }, t || 'Prêt'); }
      if (S.phase === 'calage' && !C.branches(S)) return h('div.ar-carte', {}, h('h1', {}, 'On attend un iPhone'), h('p', {}, 'Sur un iPhone qui a LAIP AR, ouvre la page LAIP, touche « Ouvrir LAIP AR », puis vise l’image de la télé.'), C.sansTele(S), C.boutonAR(), S.hote !== moi() ? null : [h('button.secondaire', { type: 'button', onclick: function () { geste({ imaginaire: true }); } }, 'Essayer sans iPhone, dans un salon imaginaire'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'terminer' }); } }, 'Revenir aux réglages')]);
      if (S.phase === 'calage') return h('div.ar-carte', {}, h('h1', {}, 'Les géants découvrent la pièce'), C.sansTele(S), C.surface(S), C.etatCalage(S), j && j.appli ? null : C.boutonAR('J’ai l’application : ouvrir LAIP AR'), S.pretAJouer ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'pret' }); } }, 'Le plan est bon, on joue') : null);
      if (S.phase === 'echange') { var d = S.moi && S.moi.donne; if (!d) return h('div.ar-carte', {}, h('h1', {}, 'Garde ton téléphone'), h('p', {}, S.parole)); return j && j.pret ? h('div.ar-carte', {}, h('h1', {}, 'Bienvenue, ' + j.nom), h('p.attente', {}, 'On attend les autres échanges.')) : h('div.ar-carte.nu-don', {}, h('h1', {}, 'Donne ce téléphone à'), h('div.nu-grand', {}, jetonJoueur(j)), h('p.nu-nom', {}, j.nom), h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; agir({ type: 'pret' }); } }, 'C’est moi, ' + j.nom)); }
      if (S.phase === 'annonce') return h('div.ar-carte', {}, h('h1', {}, S.parole), h('p', {}, j && j.clan !== null ? [marque(S, j.clan), ' '] : null, j && j.ar ? 'Tu es le géant, dans LAIP AR.' : S.manche === 1 || S.moi.tenu ? 'Tu es un Minuscule.' : REGLES[S.nuit]), j && !j.ar && (S.manche === 1 || S.moi.tenu) ? h('ul.nu-regles', {}, [['👆', 'Garde le doigt sur le plan : tu cours.'], ['✨', 'Ramasse la lumière tombée, trois au plus, et porte-la au village.'], ['🪶', 'Aux pieds du géant d’en face, tu le chatouilles.']].map(function (l) { return h('li', {}, h('span', {}, l[0]), l[1]); })) : null, S.manche === 1 || S.moi.tenu ? h('p', {}, S.nuit === 'calme' ? null : REGLES[S.nuit]) : null, h('p.ar-prudence', {}, S.prudence), j && j.ar ? C.boutonAR() : null, pret());
      if (S.phase === 'jeu' && j && j.ar) return h('div.ar-carte', {}, h('h1', {}, 'Ça se passe dans LAIP AR'), C.boutonAR());
      if (S.phase === 'bilan') return h('div.ar-carte', {}, h('h1', {}, S.resultat.titre), lignes(S), S.resultat.sousTitre ? h('p', {}, S.resultat.sousTitre) : null, pret());
      if (S.phase === 'fin') return h('div.ar-carte', {}, S.moi && S.moi.tenu ? h('p.ar-manque', {}, 'Ce téléphone est à ' + S.moi.tenu + '. Rends-le !') : null, C.podium(S), S.hote === moi() ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function menu() { var hote = S.hote === moi(); outils.feuille('La partie', h('div', {}, h('p', {}, S.regle), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null, h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie')))); }
    function trinquer() {
      var v = S.phase === 'bilan' && S.verres.filter(function (x) { return x.id === moi() && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null); plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    return { el: el, scene: sc, fin: function () { sc.fin(); outils.fermer(); if (plein) plein.remove(); },
      trame: function (t) { if (!sc.recevoir(t)) return; consigne(t); envoyer(); t.ev.forEach(function (v) { var k = v[0], a = v[1] === moi(), b = v[2] === moi(); if (a || b || ['tombe', 'lune', 'ouverte', 'aube', 'miaou'].indexOf(k) >= 0) bruiter(raconter(S, v)[1]); if (a && (k === 'renverse' || k === 'patte')) Effets.vibrer('choc'); if (a && k === 'livre') Effets.vibrer('bien'); if (a && k === 'prend' || b && k === 'chatouille') Effets.vibrer('touche'); }); },
      maj: function (s) {
        S = s; sc.regarde(moi()); sc.charger(s); var j = lui(); el.style.setProperty('--clan', D.CLANS[chez(s, moi())]); pied.style.display = s.phase === 'jeu' && j && !j.ar ? '' : 'none'; if (s.phase === 'jeu') consigne(sc.trameDe()); else { titre.textContent = s.nomJeu; titre.style.color = ''; temps.textContent = ''; parler(''); }
        var k = JSON.stringify([s.phase, s.cle, s.pause, moi(), j && j.pret, j && j.ar, s.parole, s.phase === 'calage' ? [s.plan && s.plan.m2, s.joueurs, s.pretAJouer, s.teles] : 0]); if (k !== cle) { cle = k; var c = carte(); remplir(voile, c); voile.style.display = c ? '' : 'none'; } trinquer();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, n = s.joueurs.filter(function (j) { return j.appli; }).length, j = qui(s, moi.id), ens = s.camp === 'ensemble';
    return h('div', {}, h('label', {}, 'Les camps'), hote ? rang([{ v: 'contre', t: '⚔️ Deux clans' }, { v: 'ensemble', t: '🤝 Tous ensemble' }], s.camp, regler('camp')) : null,
      ens ? h('p.note', {}, 'Vous êtes tous des Braises, contre l’ordinateur. Il s’adapte à votre niveau d’une nuit à l’autre.') : h('div.nu-choix', {}, [0, 1].map(function (k) { return h('button.nu-' + k, { type: 'button', 'aria-pressed': String(!!j && j.clan === k), onclick: function () { geste({ clan: k }); } }, h('b', {}, s.clans[k]), h('small', {}, k ? 'à dos de grenouille' : 'à dos de scarabée'), h('span', {}, s.joueurs.filter(function (x) { return x.clan === k; }).map(function (x) { return jetonJoueur(x); }))); })), ens ? null : h('p.note', {}, 'Touche ton clan. Sans choix, le jeu équilibre.'),
      hote ? [h('label', {}, 'Entre deux nuits'), rang([{ v: true, t: '🔄 On échange les téléphones' }, { v: false, t: 'Chacun garde le sien' }], s.echange, regler('echange'))] : null, h('p.note', {}, s.echange ? 'L’iPhone passe de main en main, d’un clan à l’autre : chacun est géant à son tour. Le jeu dit à qui le donner.' : 'Le géant reste le même toute la partie.'),
      h('p', {}, n ? pluriel(n, 'iPhone') + ' avec LAIP AR : ' + (n > 1 ? 'les géants sont là.' : 'le géant est là.') + ' Une chouette remplace un géant qui manque.' : 'Aucun iPhone avec LAIP AR pour l’instant. Tu peux lancer quand même et l’ouvrir ensuite. Pour essayer sans, ajoute un joueur IA : deux chouettes feront les géants.'), C.boutonAR(), C.sansTele(s) || h('p.note', {}, 'La télé montre l’image à viser : les iPhone s’en servent pour se repérer tous pareil.'), h('p.ar-prudence', {}, s.prudence), hote && s.plan ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'regler', replan: true }); } }, 'On a changé de pièce : refaire le plan') : null);
  }
  return { icone: '🌙', affiche: D.affiche, depart: 'Éteindre la lumière', duree: 'Nombre de nuits', trinque: 'À chaque nuit, une seule pénalité, pour la plus petite part de lumière du clan battu.', signature: function (s) { return [!!s.plan, !!s.teles, s.camp, s.echange, s.joueurs.map(function (j) { return [j.appli, j.clan]; })]; }, etiquette: function (j, s) { return (j.appli ? '📱 géant' : j.bot ? 'joueur IA' : 'Minuscule') + (j.clan === null || s.camp === 'ensemble' ? '' : ', ' + PEUPLES[j.clan]) + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
