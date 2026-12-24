// Colosse, côté écrans : le géant en 3D (colosse-dessin.js), le doigt qui grimpe, les commandes du roi, et la télé.
var Modules = window.Modules || {};
Modules.colosse = (function () {
  var D = ColosseDessin, K = ColosseCorps, OR = '#ffd23f', ROUGE = '#ff3d2e', VOIES = ['Bras gauche', 'Ventre et tête', 'Bras droit'], OBJETS = [['🪝', 'Grappin', 'Échange ta place avec celui juste au-dessus'], ['🛢️', 'Tonneau', 'Il dévale la colonne sous toi'], ['🥃', 'Gnôle', 'Poigne au maximum, mais tu vises de travers']];
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function voieDe(x) { return x < -5 ? 0 : x > 5 ? 2 : 1; }
  function vif(s) { return ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0; }
  function secondes(d) { return (d / 10).toFixed(1).replace('.', ','); }
  // En pleine manche, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- les bruits, les mêmes sur la télé et sur un téléphone sonore ----------
  var dernier = {};
  function bruiter(v, tele, moi) {
    var q = v[0], t = performance.now(), son = Son.actif, crie = son || !tele; function rare(ms) { if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
    if (q === 'reveil' && crie) Effets.cri('rugissement', 0.8);
    if (q === 'gifle' && crie) Effets.cri('grognement', 0.55); if (q === 'claque' && crie) { if (!Effets.cri('impact', 0.8) && son) Son.souffle(0.7, 400, 0.8); }
    if (q === 'secousse' && crie) Effets.cri('rugissement', 0.7); if (q === 'lasse' && crie) Effets.cri('rugissement', 0.9);
    if (q === 'maree' && son) Son.souffle(2.4, 500, 0.5); if (q === 'vague' && son) Son.souffle(1.4, 900, 0.9); if (q === 'brule' && son && rare(300)) Son.souffle(0.6, 1500, 0.4);
    if (!son) return; // le reste est de la musique : seulement là où le son est ouvert
    if (q === 'couronne') Son.jouer([[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.32, 0.6]]); if (q === 'bond' && (tele || v[1] === moi) && rare(90)) Son.jouer([[300 + Math.random() * 120, 0, 0.06], [520, 0.05, 0.06]], 'triangle');
    if (q === 'tombe' && rare(120)) Son.jouer([[620, 0, 0.1], [440, 0.09, 0.1], [290, 0.18, 0.2]], 'triangle'); if (q === 'pousse' && rare(80)) Son.jouer([[180, 0, 0.08], [760, 0.04, 0.1]], 'square'); if (q === 'rattrape' && (tele || v[1] === moi)) Son.jouer([[440, 0, 0.07], [880, 0.07, 0.14]]); if (q === 'objet' && (tele || v[1] === moi)) Son.jouer([[784, 0, 0.07], [1175, 0.07, 0.16]]); if (q === 'boum') Son.souffle(0.4, 700, 0.6);
  }

  // ---------- morceaux communs ----------
  function main(texte, sens) { return h('span.cl-geste.' + sens, { 'aria-hidden': 'true' }, texte); }
  function regles(s) {
    var l = [[main('👆', 'glisse'), 'Glisse vers une prise, puis lâche', 'Tu bondis. Plus tu glisses loin, plus tu sautes loin.'], [main('👇', 'tiens'), 'Garde le doigt posé pour te cramponner', 'Quand le géant tremble, qui n’a pas le doigt posé tombe.'], [h('span.cl-voie'), 'Quitte la partie qui rougit', 'La gifle arrive une seconde et demie après.'], [h('span', {}, '👑'), 'Vole la couronne, tout en haut', 'Tu conduis le géant. Le plus long règne gagne.']]; void s;
    return h('ul.cl-regles', {}, l.map(function (x) { return h('li', {}, x[0], h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); }));
  }
  function resultats(s) {
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[a.id].place - L[b.id].place; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : l.points ? '' : '.perd') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.neutre ? '·' : l.ok ? '👑' : l.place), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + String(l.points).replace('.', ','), h('small', {}, 'total ' + String(j.pos).replace('.', ',')))); }));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, String(c.pos).replace('.', ',') + (c.pos > 1 ? ' pts' : ' pt'))); }))); }
  function titre(s) { return s.total > 1 ? 'Géant ' + s.manche + ' sur ' + s.total : 'Le géant'; }
  function double(s) { return s.monde && s.monde.fois > 1 ? h('span.cl-double', {}, 'compte double') : null; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, sc = null, cle = null, vues = {}, plein = null, compte = null, annoncer = null, n = Date.now() % 1e9, doigt = null, envoi = 0, visee = null, etat = '', signe = '', coups = 0, envoiCoups = null, rafale = [], secoueA = 0;
    var bandeau = h('div.cl-bandeau', { role: 'status' }), zone = h('div.cl-zone'), consigne = h('p.cl-consigne'), jauge = h('i'), force = h('div.cl-force', { role: 'meter', 'aria-label': 'Poigne' }, h('span', {}, '✊'), h('div', {}, jauge)), temps = h('b.cl-regne'), rang = h('small'), pion = h('span.pion', { style: '--c:' + moi.couleur }, moi.emoji), fleche = h('i.cl-fleche'), pave = h('div.cl-pave', { 'aria-hidden': 'true' }, h('div.cl-rond', {}, fleche, pion)), alerte = h('div.cl-alerte'), cote = h('div.cl-cote', { 'aria-hidden': 'true' }), CT = {}, listeCote = '';
    var objet = h('button.cl-objet', { type: 'button', 'aria-label': 'Objet' }), trone = h('div.cl-trone'), voile = h('div.cl-voile'), G = [];
    var gifles = h('div.cl-gifles', {}, VOIES.map(function (v, i) { var b = G[i] = h('button', { type: 'button' }, h('s'), h('b', {}, ['◀ ', '', ''][i] + ['Gauche', 'Milieu', 'Droite'][i] + ['', '', ' ▶'][i]), h('small', {}, '')); return toucher(b, function () { gifler(i); }); })), secouer = toucher(h('button.cl-secouer', { type: 'button' }, h('s'), h('b', {}, 'Secouer le géant'), h('small', {}, '')), tapoter);
    ajouter(trone, [h('p', {}, h('b', {}, 'Tu conduis le géant'), h('em')), gifles, secouer]);
    var el = h('main.cl-tel', {}, h('div.cl-tete', {}, h('div.cl-moi', {}, temps, rang), force, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), h('div.cl-scene', {}, zone, pave, cote, alerte, bandeau, consigne, objet), trone, voile);
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(); }); else e.addEventListener('click', f); e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); f(); } }); return e; }
    toucher(objet, function () { if (mien() && mien()[7] && S.phase === 'jeu') { Effets.vibrer('touche'); geste({ u: 1 }); } });
    function rangMoi() { return S.monde ? S.monde.grimpeurs.indexOf(moi.id) : -1; }
    function mien() { var i = rangMoi(); return T && i >= 0 ? T.j[i] : null; }
    function roi() { return !!T && T.r >= 0 && T.r === rangMoi(); }

    // ----- le doigt -----
    var terrain = el.querySelector('.cl-scene'); function rayon() { return Math.min(130, Math.max(76, terrain.clientWidth * 0.27)); }
    function lire(e) { var r = rayon(), x = (e.clientX - doigt.x) / r, y = -(e.clientY - doigt.y) / r, l = Math.sqrt(x * x + y * y); if (l > 1) { x /= l; y /= l; // au-delà du rayon, le point de départ suit le doigt : on peut revenir en arrière tout de suite
      doigt.x = e.clientX - x * r; doigt.y = e.clientY + y * r; } doigt.v = [Math.round(x * 100) / 100, Math.round(y * 100) / 100]; return doigt.v; }
    function montrerVisee() {
      var v = doigt && doigt.v, l = v ? Math.sqrt(v[0] * v[0] + v[1] * v[1]) : 0, m = mien(); visee = null; pave.classList.toggle('pose', !!doigt); fleche.style.opacity = l > 0.12 ? 1 : 0; if (l > 0.12) fleche.style.transform = 'rotate(' + Math.atan2(v[0], v[1]) + 'rad) scaleY(' + (0.45 + l * 0.75) + ')'; pave.classList.remove('rien');
      if (l > 0.12 && m && S.monde && m[0] < 2 && !(m[6] & 4)) { visee = K.viser(S.monde.geant, m[1] / 100, m[0] ? m[2] / 100 : 0.6, v[0], v[1], function (i) { return i !== K.COURONNE || T.r < 0 || T.k >= S.monde.regles.REGNE.abri * 10; }, m[0] === 1 ? m[3] : -1); if (visee < 0 && !(m[0] === 0 && v[1] > 0.25)) pave.classList.add('rien'); }
    }
    function joue() { return S.phase === 'jeu' && !S.pause && rangMoi() >= 0; }
    terrain.addEventListener('pointerdown', function (e) { if (!joue() || roi() || doigt) return; e.preventDefault(); doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, v: null }; try { terrain.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } geste({ n: ++n, d: 1 }); montrerVisee(); if (mien() && mien()[0] === 3 && mien()[6] & 8) Effets.vibrer('touche'); });
    terrain.addEventListener('pointermove', function (e) { if (!doigt || e.pointerId !== doigt.id) return; lire(e); montrerVisee(); var t = performance.now(); if (t - envoi > 70) { envoi = t; geste({ n: ++n, a: doigt.v }); } });
    function lever(e) { if (!doigt || e.pointerId !== doigt.id) return; var v = e.type === 'pointercancel' ? [0, 0] : lire(e); doigt = null; geste({ n: ++n, l: v }); if (visee !== null && visee >= 0) Effets.vibrer('touche'); montrerVisee(); }
    terrain.addEventListener('pointerup', lever); terrain.addEventListener('pointercancel', lever);

    // ----- le trône -----
    function gifler(i) { if (!roi() || !joue()) return; if (T.w[0] || T.g) return; Effets.vibrer('touche'); geste({ g: i }); }
    function tapoter() { if (!roi() || !joue()) return; if (T.g && T.g[0] === 2) return un(); if (!T.w[1] && !T.g) { Effets.vibrer('choc'); geste({ s: 1 }); coups = 0; } }
    function un() { coups++; if (coups % 3 === 0) Effets.vibrer(20); if (!envoiCoups) envoiCoups = setTimeout(function () { envoiCoups = null; var k = coups; coups = 0; if (k && roi()) { geste({ k: Math.min(4, k) }); } }, 160); }
    // Secouer le téléphone suffit : trois coups rapprochés lancent la secousse, les suivants la renforcent.
    function branle() { if (!roi() || !joue()) return; if (T.g && T.g[0] === 2) return un(); var t = performance.now(); rafale = rafale.filter(function (x) { return t - x < 700; }); rafale.push(t); if (rafale.length >= 3 && t - secoueA > 900) { secoueA = t; rafale = []; tapoter(); } }

    // ----- ce qu'il faut faire, là, maintenant -----
    function conseil(m) { // [texte, ton] ; un seul à la fois, le plus urgent d'abord
      if (!m || S.phase !== 'jeu') return ['', '']; var R = S.monde.regles, g = T.g, e = m[0], pose = !!doigt; if (e === 4) return ['', ''];
      if (e === 3) return m[6] & 8 ? ['Repose le doigt, vite !', 'chaud'] : ['Tu tombes…', '']; if (m[6] & 2) return ['Sonné…', '']; if (e === 0) return T.v >= 0 && T.v < R.MAREE.prevenir * 100 ? ['Reste là, la vague va te porter', 'bien'] : [pose ? 'Vise une prise, et lâche' : 'Glisse vers une prise, et lâche', ''];
      if (g && g[0] === 1 && g[3] < R.GIFLE.prevenir * 100 && voieDe((e === 2 ? K.PRISES[S.monde.geant][m[4]].x : m[1] / 100)) === g[1]) return ['Quitte le rouge !', 'rouge']; if (T.h && T.h[1].indexOf(m[3]) >= 0) return ['Ta prise brûle, saute !', 'rouge'];
      if (g && g[0] === 2) return pose ? ['Tiens bon !', 'bien'] : ['Pose le doigt !', 'rouge']; if (T.v >= 0 && T.v < R.MAREE.prevenir * 100 && m[2] < R.MAREE.haut * 100) return pose ? ['Tiens bon, la vague arrive', 'bien'] : ['La vague ! Pose le doigt', 'rouge'];
      if (m[5] < 28) return ['Souffle : garde le doigt posé', 'chaud']; return ['', ''];
    }
    function objetDe(m) { var o = m && m[0] !== 4 && S.phase === 'jeu' ? m[7] : 0, q = 'o' + o; if (objet.vu === q) return; objet.vu = q; objet.style.display = o ? '' : 'none'; if (o) { remplir(objet, [h('span', {}, OBJETS[o - 1][0]), h('b', {}, OBJETS[o - 1][1])]); objet.setAttribute('aria-label', OBJETS[o - 1][1] + '. ' + OBJETS[o - 1][2]); } }
    function situerTous() { // sur la manette : qui est à quelle hauteur, et où est la couronne
      var g = S.monde.grimpeurs, k = g.join(); cote.style.display = vif(S) ? '' : 'none'; if (k !== listeCote) { listeCote = k; CT = {}; remplir(cote, [h('b', {}, '👑')].concat(g.map(function (id) { var j = joueurDe(S, id); return j ? CT[id] = h('span.pion' + (id === moi.id ? '.moi' : ''), { style: '--c:' + j.couleur }, j.emoji) : null; }))); }
      g.forEach(function (id, i) { if (CT[id]) { CT[id].style.bottom = Math.min(100, T.j[i][2] / 18) + '%'; CT[id].style.left = [17, 50, 83][voieDe(T.j[i][1] / 100)] + '%'; } }); var s = T.g && T.g[0] === 1 ? 'v' + T.g[1] : ''; if (cote.vu !== s) { cote.vu = s; cote.setAttribute('data-voie', s); }
    }
    function peindre() {
      var m = mien(), i = rangMoi(), r = roi() && S.phase === 'jeu', c = conseil(m), k = c.join(); el.classList.toggle('roi', r); if (k !== etat) { etat = k; consigne.textContent = c[0]; consigne.className = 'cl-consigne ' + c[1]; alerte.className = 'cl-alerte ' + c[1]; if (c[1] === 'rouge') Effets.vibrer('alerte'); }
      objetDe(m); if (!m) { force.style.visibility = 'hidden'; temps.textContent = ''; cote.style.display = 'none'; rang.textContent = S.phase === 'fin' ? '' : S.moi ? 'Tu entres au prochain géant' : 'Tu regardes'; return; } force.style.visibility = r ? 'hidden' : ''; jauge.style.transform = 'scaleX(' + m[5] / 100 + ')'; jauge.className = m[5] < 28 ? 'bas' : m[5] < 55 ? 'moyen' : '';
      temps.textContent = '👑 ' + secondes(m[8]) + ' s'; var place = 1 + T.j.filter(function (x) { return x[8] > m[8] || x[8] === m[8] && x[12] > m[12]; }).length; k = place + 'e'; rang.textContent = (place === 1 ? '1er' : k) + ' sur ' + T.j.length; void i; pave.classList.toggle('haut', m[0] === 1); if (doigt) montrerVisee();
      if (!sc) situerTous();
      if (r) { var R = S.monde.regles, s = T.g, w = T.w, reste = Math.max(0, R.REGNE.max * 10 - T.k) / 10; trone.querySelector('em').textContent = 'encore ' + Math.ceil(reste) + ' s'; G.forEach(function (b, j) { var nb = T.j.filter(function (x, y) { return y !== i && (x[0] === 1 || x[0] === 2) && voieDe(x[1] / 100) === j; }).length; b.lastChild.textContent = nb ? pluriel(nb, 'grimpeur') : 'personne'; b.classList.toggle('non', !!w[0] || !!s); b.classList.toggle('feu', !!s && s[0] === 1 && s[1] === j); b.firstChild.style.transform = 'scaleX(' + (1 - Math.min(1, w[0] / 100 / R.GIFLE.repos)) + ')'; });
        var tr = s && s[0] === 2; secouer.classList.toggle('feu', !!tr); secouer.classList.toggle('non', !tr && (!!w[1] || !!s)); secouer.children[1].textContent = tr ? Capteurs.actif ? 'Plus fort ! Secoue !' : 'Plus fort ! Tapote !' : 'Secouer le géant'; secouer.lastChild.textContent = tr ? '' : w[1] ? 'dans ' + Math.ceil(w[1] / 100) + ' s' : Capteurs.actif ? 'Secoue ton téléphone, ou touche ici' : 'Touche ici, puis tapote vite'; secouer.firstChild.style.transform = 'scaleX(' + (tr ? s[4] / R.SECOUSSE.coups : 1 - Math.min(1, w[1] / 100 / R.SECOUSSE.repos)) + ')'; }
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1900); }
    function quand(v) { // ce qui m'arrive, dit une fois ; la télé raconte le reste
      var q = v[0], a = v[1] === moi.id, nom = function (id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }; if (!sc || q !== 'reveil') bruiter(v, false, moi.id); else bruiter(v, false, moi.id);
      if (q === 'couronne') { if (a) { doigt = null; montrerVisee(); proclamer('La couronne est à toi !', 'or', 2400); Effets.vibrer('fin'); } else proclamer(v[2] === moi.id ? nom(v[1]) + ' te vole la couronne !' : nom(v[1]) + ' prend la couronne', v[2] === moi.id ? 'rouge' : '', 1800); }
      if (q === 'lasse' && a) proclamer('Le géant en a assez de toi', 'rouge'); if (q === 'tombe' && a) { Effets.vibrer(v[2] === 'gifle' ? 'choc' : 'rate'); if (v[2] !== 'roi') proclamer({ pousse: nom(v[3]) + ' t’a pris la prise', secousse: 'Doigt levé pendant la secousse', gifle: 'Giflé !', force: 'Plus de poigne', braise: 'Brûlé !', vague: 'Emporté par la vague', tonneau: 'Un tonneau !', abri: 'La couronne vient d’être prise' }[v[2]] || 'Tu tombes', 'rouge'); }
      if (q === 'rattrape' && a) { proclamer('Rattrapé !', 'bien', 1100); Effets.vibrer('bien'); } if (q === 'pousse' && a) Effets.vibrer('bien'); if (q === 'objet' && a) { var o = ['grappin', 'tonneau', 'gnole'].indexOf(v[2]); proclamer(OBJETS[o][1] + ' : ' + OBJETS[o][2].charAt(0).toLowerCase() + OBJETS[o][2].slice(1), 'bien', 2600); Effets.vibrer('touche'); }
      if (q === 'echange' && v[2] === moi.id) { proclamer(nom(v[1]) + ' échange sa place avec la tienne', 'rouge'); Effets.vibrer('rate'); } if (q === 'claque' || q === 'tremble') Effets.vibrer('choc'); if (q === 'porte' && a) proclamer('La vague te porte !', 'bien', 1300);
    }

    // ----- les cartes, entre deux manches -----
    function pret(t) { var j = joueurDe(S, moi.id); return !S.moi ? null : j && j.pret ? h('p.attente', {}, 'Prêt. On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); if (Capteurs.demander && !Capteurs.actif && Capteurs.possible && Capteurs.possible()) Capteurs.demander().catch(function () { /* refusé : tapoter marche aussi */ }); agir({ type: 'pret' }); } }, t); }
    function couvrir() {
      if (S.phase === 'annonce') { var M = S.monde, j = joueurDe(S, moi.id); return h('div.cl-carte', {}, h('p.categorie', {}, titre(S), double(S)), h('h1', {}, (M.sel ? M.sel + ' ' : '') + M.nom), S.manche === 1 ? h('p', {}, S.parole) : h('p.cl-regle', {}, M.regle), S.manche === 1 || j && !j.record ? regles(S) : S.parole !== M.regle ? h('p.note', {}, S.parole) : null, pret(S.manche === 1 ? 'Je suis prêt à grimper' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var l = S.resultat.lignes[moi.id]; return h('div.cl-carte', {}, h('p.categorie', {}, titre(S), S.resultat.fois > 1 ? h('span.cl-double', {}, 'compte double') : null), h('h1', {}, l && l.ok ? 'Le géant est à toi !' : S.resultat.titre), l && !l.neutre ? h('p.cl-mien', {}, l.texte.charAt(0).toUpperCase() + l.texte.slice(1), h('b', {}, '+' + String(l.points).replace('.', ','))) : null, h('p', {}, S.resultat.sousTitre), offrir(), resultats(S), pret(S.manche < S.total ? 'Géant suivant' : 'Voir le podium')); }
      if (S.phase === 'fin') return h('div.cl-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, '👑 Tu distribues une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, regles(S), h('ul.cl-regles', {}, OBJETS.map(function (o) { return h('li', {}, h('span', {}, o[0]), h('div', {}, h('b', {}, o[1]), h('small', {}, o[2] + '.'))); })), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne un géant pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    // En social, la télé montre le géant : le téléphone n'a pas à le dessiner. Si la télé s'éteint, la scène revient toute seule.
    function monter() { var veut = !Social.actif(S); if (veut && !sc) { sc = D.Scene({ moi: moi.id, quand: quand, vise: function () { return doigt ? visee : null; } }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('social', !sc); }
    function situer() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'jeu' ? rangMoi() >= 0 ? 'joue' : 'regarde' : l ? l.ok ? 'gagne' : l.points ? 'attend' : 'perd' : 'attend'); }
    // Au clavier : les flèches visent, on relâche pour bondir ; espace pour se cramponner.
    var touches = {}; function clavier(e) {
      var f = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ' ': [0, 0] }[e.key]; if (!joue() || document.querySelector('.feuille')) return; if (roi()) { if (e.type === 'keydown' && !e.repeat) { var g = ['1', '2', '3'].indexOf(e.key); if (g >= 0) gifler(g); if (e.key === ' ') { e.preventDefault(); tapoter(); } } return; }
      if (e.key === 'Enter' && e.type === 'keydown' && !e.repeat) return void geste({ u: 1 }); if (!f) return; e.preventDefault(); if (e.repeat) return; function vecteur() { var x = 0, y = 0, k; for (k in touches) { x += touches[k][0]; y += touches[k][1]; } var l = Math.sqrt(x * x + y * y) || 1; return [x / l * 0.85, y / l * 0.85]; }
      if (e.type === 'keydown') { touches[e.key] = f; if (!doigt) { doigt = { id: 'clavier', v: null }; geste({ n: ++n, d: 1 }); } doigt.v = vecteur(); doigt.l = doigt.v; geste({ n: ++n, a: doigt.v }); } else { delete touches[e.key]; if (!Object.keys(touches).length && doigt && doigt.id === 'clavier') { var v = doigt.l; doigt = null; geste({ n: ++n, l: v }); } else if (doigt && touches[' ']) doigt.v = vecteur(); } montrerVisee();
    }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier); function fige(e) { if (vif(S) && e.cancelable && !(e.target.closest && e.target.closest('.cl-voile, .voile'))) e.preventDefault(); } el.addEventListener('touchmove', fige, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; },
      trame: function (t) { garde.vu(); if (sc) sc.recevoir(t); if (t.raz) { T = null; return; } if (!S.monde || t.m !== S.manche) return; T = t; if (!sc) (t.ev || []).forEach(quand); peindre(); },
      fin: function () { if (sc) sc.fin(); garde.fin(); clearTimeout(annoncer); clearTimeout(envoiCoups); if (Capteurs.secousse === branle) Capteurs.secousse = null; if (compte) compte(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        S = s; if (l) live = l; monter(); if (sc) sc.charger(s); if (s.monde) T = s.monde.trame; var j = joueurDe(s, moi.id), q = s.phase + s.cle + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify([s.offre, s.joueurs.map(function (x) { return x.pos; })]) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; var carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') { doigt = null; montrerVisee(); remplir(bandeau); } }
        if (s.phase === 'jeu') Capteurs.secousse = branle; else if (Capteurs.secousse === branle) Capteurs.secousse = null; if (s.pause && doigt) { doigt = null; montrerVisee(); }
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Grimpez !', dans: terrain }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; }
        peindre(); trinquer(); situer();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, T = null, cle = null, crie = null, compte = null, gros = h('div.cl-gros', { 'aria-live': 'polite' }), voile = h('div.cl-voile-tv'), qui = h('div.cl-qui'), rangs = h('ol.cl-rangs'), E = {}, signe = '', liste = '';
    var zone = h('div.cl-scene-tv'), sc = D.Scene({ tele: true, quand: quand }); zone.appendChild(sc.el);
    function nom(id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }
    function hurler(t, ton, ms) { clearTimeout(crie); remplir(gros, h('b' + (ton ? '.' + ton : ''), {}, t)); crie = setTimeout(function () { remplir(gros); }, ms || 1500); }
    function quand(v) {
      bruiter(v, true); var q = v[0]; if (q === 'couronne') { var t = v[2] ? nom(v[1]) + ' vole la couronne à ' + nom(v[2]) : nom(v[1]) + ' prend la couronne'; hurler('👑 ' + t, 'or', 2200); if (S.options.voix && Date.now() - (quand.a || 0) > 7000) { quand.a = Date.now(); Voix.dire(t); } }
      if (q === 'gifle') hurler(['◀ Quittez la gauche !', 'Quittez le milieu !', 'Quittez la droite ! ▶'][v[1]], 'rouge', 1400); if (q === 'secousse') hurler('Doigt posé, tenez bon !', 'rouge', 2500); if (q === 'maree') hurler('🌊 La vague !', 'eau', 2300); if (q === 'lasse') hurler(S.monde ? S.monde.nom + ' se débarrasse de ' + nom(v[1]) : '', '', 2200); if (q === 'echange') hurler('🪝 ' + nom(v[1]) + ' prend la place de ' + nom(v[2]), '', 1500);
    }
    function peindre() {
      if (!T || !S.monde) return; var g = S.monde.grimpeurs, k = g.join(); if (k !== liste) { liste = k; E = {}; remplir(rangs, g.map(function (id) { var j = joueurDe(S, id); if (!j) return null; var b = h('b', {}, '0,0'), o = h('i'), li = h('li', { style: '--c:' + j.couleur }, jetonJoueur(j), b, o); E[id] = { li: li, b: b, o: o }; return li; })); }
      var ordre = g.map(function (id, i) { return i; }).sort(function (a, b) { return T.j[b][8] - T.j[a][8] || T.j[b][12] - T.j[a][12]; }); ordre.forEach(function (i, p) { var e = E[g[i]], x = T.j[i]; if (!e) return; e.li.style.transform = 'translateY(' + p * 100 + '%)'; e.b.textContent = secondes(x[8]); e.o.textContent = x[7] ? OBJETS[x[7] - 1][0] : ''; e.li.classList.toggle('roi', T.r === i); });
      var r = T.r, j = r >= 0 ? joueurDe(S, g[r]) : null, q = j ? 'r' + j.id : 'n'; if (q !== signe) { signe = q; remplir(qui, j ? [h('span', {}, '👑'), jetonJoueur(j), h('b', {}, j.nom + ' conduit ' + S.monde.nom), h('i', {}, h('s'))] : [h('span', {}, '👑'), h('b', {}, 'La couronne est libre')]); } var s = qui.querySelector('s'); if (s) s.style.transform = 'scaleX(' + Math.max(0, 1 - T.k / 10 / S.monde.regles.REGNE.max) + ')';
    }
    function carte() {
      if (S.phase === 'annonce') { var M = S.monde; return h('div.cl-titre' + (S.manche === 1 ? '.premier' : ''), {}, h('p', {}, titre(S) + ' · ' + M.lieu, double(S)), h('h1', {}, M.nom), h('p.cl-regle', {}, S.parole), S.parole !== M.regle && M.sel ? h('p.cl-regle', {}, M.sel + ' ' + M.regle) : null, S.manche === 1 ? regles(S) : null); }
      if (S.phase === 'bilan') return h('div.cl-panneau', {}, h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), resultats(S)); if (S.phase === 'fin') return h('div.cl-panneau', {}, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: h('div.tv.cl-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), qui, sablier()), rangs, gros, voile), scene: sc, trame: function (t) { garde.vu(); sc.recevoir(t); if (t.raz) { T = null; return; } if (S.monde && t.m === S.manche) { T = t; peindre(); } }, fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); if (compte) compte(); },
      maj: function (s) {
        S = s; sc.charger(s); if (s.monde) T = s.monde.trame; var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]); if (q !== cle) { cle = q; remplir(voile, carte()); if (s.phase !== 'jeu') remplir(gros); } var v = vif(s); qui.style.visibility = v ? '' : 'hidden'; rangs.style.display = v ? '' : 'none';
        if (s.phase === 'decompte' && compte === null && s.reste > 600) compte = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'Grimpez !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compte) compte(); compte = null; } peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.colosse, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, s.joueurs.length < 2 ? 'Il faut être deux. Ajoute un joueur IA si tu es seul.' : 'Grimpez tous en même temps. Le premier en haut conduit le géant et fait tomber les autres.'), j && j.record ? h('p.note', {}, 'Ton plus long règne sur une manche : ' + String(j.record).replace('.', ',') + ' s.') : null,
      hote ? [h('label', {}, 'Combien de géants ?'), rang([{ v: 1, t: 'Un, au hasard' }, { v: 3, t: 'Les trois' }], r.tours, regler('tours')), h('label', {}, 'Niveau des joueurs IA'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau'))] : null);
  }
  return { icone: '👑', affiche: D.affiche, depart: 'Réveiller le géant', duree: 'Temps par géant', trinque: 'Le dernier de chaque géant trinque. À trois et plus, le vainqueur offre parfois une pénalité.', signature: function (s) { return [s.colosse, s.joueurs.map(function (j) { return j.record; })]; }, etiquette: function (j, s) { return (j.bot ? 'grimpeur IA' : j.record ? 'record : ' + String(j.record).replace('.', ',') + ' s de règne' : 'première ascension') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
