// L'écran de la télé : le plateau en spirale autour de la Bête, et une grande scène où les mini-jeux se jouent en direct.
var Tele = (function () {
  function spirale(n) {
    // Points régulièrement espacés sur une spirale elliptique, de l'extérieur vers le cœur.
    var tours = n < 30 ? 1.35 : n < 50 ? 1.9 : 2.5, pts = [], long = [0], i, N = 1500;
    for (i = 0; i <= N; i++) {
      var u = i / N, a = Math.PI * 0.75 + u * tours * 2 * Math.PI, k = 1 - u;
      pts.push([800 + Math.cos(a) * (270 + 430 * k), 430 + Math.sin(a) * (185 + 180 * k)]);
      if (i) long.push(long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    var out = [], j = 0;
    for (i = 0; i <= n; i++) { var but = long[N] * i / n; while (j < N && long[j] < but) j++; out.push(pts[j]); }
    out.pas = long[N] / n; out.coeur = [800, 430]; return out;
  }
  var DE = { sage: 'dé sage', normal: 'dé', fou: 'dé fou' }, NS = 'http://www.w3.org/2000/svg';
  function nom(s, id) { var j = joueur(s, id); return j ? j.nom : '?'; }
  function joueur(s, id) { return s.joueurs.filter(function (x) { return x.id === id; })[0]; }
  function participants(s) { return s.joueurs.filter(function (j) { return s.defi.participants.indexOf(j.id) >= 0; }); }

  // Le corps du moment : celui qui grandit de partie en partie, déguisé par la folie de la dernière règle.
  function corps(s, bete) { return Object.assign({}, bete, { folie: s && s.folie }); }
  function poussee(s) { var n = s.nouvelle, p = n.pousse; return h('div.poussee', {}, p && p.stade ? h('p.mue', {}, '✨ La Bête grandit : la voilà ' + p.stade + ' !') : null, n.folie ? h('p', {}, n.folie[0] + ' ' + n.folie[1]) : null, p ? h('p.monte', {}, 'Et pour toujours : ' + p.organe + '.') : null, n.jauge ? jauge(n.jauge) : null); }
  // Son chemin vers le stade suivant : de l'ancienne valeur à la nouvelle.
  function jauge(q) { return h('div.jauge-bete', { style: '--de:' + q.de + ';--a:' + q.a }, h('span', {}, h('i')), h('small', {}, q.suivant ? 'Prochain stade : ' + q.suivant : 'Stade maximum')); }
  function age(bete) { return h('div', {}, h('p.age-bete', {}, bete.nomStade + ', stade ' + (bete.stade + 1) + ' sur ' + bete.stades), jauge({ de: bete.avance, a: bete.avance, suivant: bete.suivant })); }

  // ---------- plateau ----------
  // `relief` : la même chose vue de trois quarts (relief.js). Tout ce qui suit ne connaît que des points à l'écran et leur échelle.
  function plateau(s, bete, relief) {
    var pts = relief ? Relief.geometrie(s.nbCases) : spirale(s.nbCases), X = pts.coeur[0], Y = pts.coeur[1], veille = relief ? Relief.surveiller(function () { cadre.classList.add('leger'); }) : null, r = Math.min(40, pts.pas * 0.42), generation = null, minuteries = [], etat = s, cle = null;
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1600 880'); svg.setAttribute('class', 'monde');
    // La caméra déplace l'image entière, que la carte graphique garde en mémoire : rien n'est redessiné pendant le mouvement.
    var cadre = h('div.plateau' + (relief ? '.relief' + (Relief.leger() ? '.leger' : '') : ''), {}, svg), monde = el('g', {}, svg);
    function el(n, a, p, t) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; (p || monde).appendChild(e); return e; }
    function plus(ms, f) { minuteries.push(setTimeout(f, ms)); }
    if (!relief) el('path', { d: pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ') + ' L800 430', fill: 'none', stroke: '#1b3a33', 'stroke-width': r * 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    function k(i) { return pts[Math.min(i, s.nbCases)][2] || 1; }
    var cases = [], ordre = [], i, coeur = null;
    function poserCoeur() { if (relief) el('ellipse', { cx: X, cy: Y + 26, rx: 120, ry: 62, fill: '#0a1915', opacity: 0.55 }); coeur = el('foreignObject', { x: X - 170, y: Y - (relief ? 235 : 160), width: 340, height: 320, 'class': 'coeur' }); }
    if (relief) { Relief.colline(el, el('g', {})); r = Math.min(43, pts.pas * 0.4); }
    for (i = 0; i < s.nbCases; i++) ordre.push(i);
    if (relief) { // du plus loin au plus proche : ce qui est devant cache ce qui est derrière
      ordre.sort(function (a, b) { return pts[a][1] - pts[b][1]; });
      for (i = 0; i < s.nbCases; i++) { var q1 = pts[i], q2 = pts[i + 1], l = { x1: q1[0], y1: q1[1] + 10, x2: q2[0], y2: q2[1] + 10, 'stroke-linecap': 'round', stroke: '#0a1915', 'stroke-width': r * 1.1 * k(i) }; el('line', l); }
      for (i = 0; i < s.nbCases; i++) el('line', { x1: pts[i][0], y1: pts[i][1] + 3, x2: pts[i + 1][0], y2: pts[i + 1][1] + 3, 'stroke-linecap': 'round', stroke: '#6b5a3c', 'stroke-width': r * 0.8 * k(i) });
    }
    ordre.forEach(function (i) {
      if (relief && !coeur && pts[i][1] > Y) poserCoeur();
      var g = el('g', { transform: 'translate(' + pts[i][0] + ',' + pts[i][1] + ')' }), c = relief ? Relief.pave(el, g, r, k(i)) : el('circle', { r: r, 'class': 'case' }, g), t = el('text', { 'text-anchor': 'middle', dy: '.36em', 'font-size': r * 0.85 * k(i), 'class': 'case-signe' }, g); cases[i] = [c, t];
      if (relief) t.setAttribute('transform', 'scale(1 .86)');
    });
    if (!coeur) poserCoeur();
    var bete1 = h('div.bete-plateau', { svg: dessinerBete(corps(s, bete)) }); coeur.appendChild(bete1);
    var marques = el('g', {}), nid = el('g', {}), couche = el('g', {}), pions = {}, oeufs = {}, griffes = {}, vise = 0, effets = el('g', {}), rangs = '', zoomAvant = 1;

    function place(id, pos) { // où poser ce pion, en se serrant à plusieurs sur une case
      var ici = etat.joueurs.filter(function (j) { return pions[j.id] && pions[j.id].vu === pos; }).map(function (j) { return j.id; }), k = Math.max(0, ici.indexOf(id)), n = ici.length, a = k / n * 6.28 - 1.57, e = n > 1 ? 40 + n * 5 : 0, q = pts[Math.min(pos, etat.nbCases)];
      return [q[0] + Math.cos(a) * e, q[1] + Math.sin(a) * e * (relief ? 0.62 : 1) - 10 - (pos >= etat.nbCases && relief ? 120 : 0)];
    }
    function poser() { etat.joueurs.forEach(function (j) { var p = pions[j.id]; if (!p) return; var q = place(j.id, p.vu); p.g.style.transform = 'translate(' + q[0] + 'px,' + q[1] + 'px)' + (relief ? ' scale(' + k(p.vu).toFixed(3) + ')' : ''); p.y = q[1]; });
      if (relief) etager();
    }
    // Le pion le plus proche passe devant. On ne retouche l'ordre que s'il a changé : cela relancerait les animations.
    function etager() {
      var l = etat.joueurs.filter(function (j) { return pions[j.id]; }).sort(function (a, b) { return pions[a.id].y - pions[b.id].y || (String(a.id) < String(b.id) ? -1 : 1); }), sig = l.map(function (j) { return j.id; }).join();
      if (sig !== rangs) { rangs = sig; l.forEach(function (j) { couche.appendChild(pions[j.id].g); }); }
    }
    function arrives() { return etat.joueurs.every(function (j) { return !pions[j.id] || pions[j.id].vu === j.pos; }); }
    function camera() {
      var p = pions[etat.actif], zoom = (etat.phase === 'de' || (etat.phase === 'tour' && arrives())) && p && Date.now() > vise ? 1.5 : 1, x = 800, y = 440;
      if (zoom > 1) { var q = pts[Math.min(p.vu, etat.nbCases)]; x = Math.max(800 / zoom, Math.min(1600 - 800 / zoom, q[0])); y = Math.max(440 / zoom, Math.min(880 - 440 / zoom, q[1] + 40)); }
      if (veille && zoom !== zoomAvant) veille.mesurer(); zoomAvant = zoom;
      var f = Math.min((cadre.clientWidth || innerWidth) / 1600, (cadre.clientHeight || innerHeight * 0.94) / 880) * zoom; // le milieu du dessin est au milieu du cadre
      svg.style.transform = zoom > 1 ? 'translate(' + ((800 - x) * f).toFixed(1) + 'px,' + ((440 - y) * f).toFixed(1) + 'px) scale(' + zoom + ')' : 'none';
      var c = p ? pts[Math.min(p.vu, etat.nbCases)] : [X, Y], dx = c[0] - X, dy = c[1] - Y, n = Math.hypot(dx, dy) || 1; bete1.style.setProperty('--rx', dx / n * 6 + 'px'); bete1.style.setProperty('--ry', dy / n * 6 + 'px');
    }
    addEventListener('resize', camera);
    // Les pions avancent case par case, quand le plateau est visible.
    var bouge = 0;
    var horloge = setInterval(function () {
      if (['tour', 'de', 'retour', 'evenement'].indexOf(etat.phase) < 0 || Date.now() < bouge) return;
      var change = false;
      etat.joueurs.forEach(function (j) { var p = pions[j.id]; if (!p || p.vu === j.pos) return; change = true; p.vu += j.pos > p.vu ? 1 : -1; p.corps.classList.remove('saute'); void p.corps.getBoundingClientRect(); p.corps.classList.add('saute'); });
      if (change) { poser(); camera(); if (Son.actif) Son.jouer([[420 + Math.random() * 120, 0, 0.07]]); } else if (etat.phase === 'tour') camera();
    }, 240);
    function humeur(classe, ms) { bete1.classList.add(classe); plus(ms || 1500, function () { bete1.classList.remove(classe); }); }
    function voler(signe, de, vers, taille) { // un objet part de la Bête et atterrit sur le plateau
      var e = el('text', { 'text-anchor': 'middle', dy: '.36em', 'font-size': taille || 60, 'class': 'vole' }, effets, signe); e.style.transform = 'translate(' + de[0] + 'px,' + de[1] + 'px) scale(.3)';
      plus(60, function () { e.style.transform = 'translate(' + vers[0] + 'px,' + vers[1] + 'px) scale(1)'; }); plus(1900, function () { e.remove(); });
    }
    // Quand on réfléchit trop longtemps, la Bête s'occupe toute seule.
    var TICS = {
      toupie: function () { humeur('t-toupie', 1300); },
      plonge: function () { humeur('t-plonge', 3000); },
      dort: function () { humeur('t-dort', 4200); [0, 1100, 2200].forEach(function (t, i) { plus(t, function () { voler('💤', [X + 60, Y - 130], [X + 120 + i * 30, Y - 260], 44 + i * 10); }); }); },
      eternue: function () { humeur('t-eternue', 1500); plus(950, function () { for (var i = 0; i < 9; i++) voler(['🎉', '🫧', '⭐', '🧦'][i % 4], [X, Y - 40], [X + Math.cos(i * 0.7) * 330, Y - 30 + Math.sin(i * 0.7) * 190], 40); }); },
      jongle: function () { humeur('t-jongle', 3600); for (var i = 0; i < 6; i++) (function (i) { plus(i * 480, function () { var d = i % 2 ? 1 : -1; voler(['🍋', '🧨', '👑'][i % 3], [X - d * 120, Y - 60], [X + d * 120, Y - 250], 46); }); })(i); },
      saute: function () { humeur('saute-bete', 1300); },
    }, dernier = null;
    (function tic() {
      plus(7000 + Math.random() * 9000, function () {
        if (etat.phase === 'tour' && !etat.pause && !cadre.classList.contains('leger') && Date.now() > vise && !matchMedia('(prefers-reduced-motion: reduce)').matches) { var l = Object.keys(TICS).filter(function (k) { return k !== dernier; }); dernier = l[Math.floor(Math.random() * l.length)]; TICS[dernier](); }
        tic();
      });
    })();
    function caprice(v) {
      humeur('rugit', 2200); var gueule = [X, Y + (relief ? -35 : 40)], cible = pions[v.ids[0]], ou = cible ? place(v.ids[0], cible.vu) : gueule;
      if (v.type === 'seisme') { bouge = Date.now() + 1900; cadre.classList.add('tremble'); plus(2000, function () { cadre.classList.remove('tremble'); }); }
      if (v.type === 'faim') {
        bouge = Date.now() + 1500; var l = el('path', { d: 'M' + gueule + ' Q' + [(gueule[0] + ou[0]) / 2, Math.min(gueule[1], ou[1]) - 120] + ' ' + ou, 'class': 'langue', pathLength: 100 }, effets);
        plus(60, function () { l.classList.add('sortie'); }); plus(2300, function () { l.classList.remove('sortie'); }); plus(3300, function () { l.remove(); });
      }
      if (v.type === 'cadeau') { bouge = Date.now() + 1500; voler('🎁', gueule, ou, 80); }
      if (v.type === 'tempete') {
        var b = pions[v.ids[1]], ou2 = place(v.ids[1], b.vu); bouge = Date.now() + 2600; voler('🌪️', ou, ou2, 120); voler('🌪️', ou2, ou, 120);
        plus(700, function () { [0, 1].forEach(function (i) { var p = pions[v.ids[i]], j = joueur(etat, v.ids[i]); if (p && j) { p.g.classList.add('emporte'); p.vu = j.pos; } }); poser(); }); plus(2600, function () { v.ids.forEach(function (i) { if (pions[i]) pions[i].g.classList.remove('emporte'); }); });
      }
      if (v.type === 'oeufs') etat.oeufs.forEach(function (o) { voler('🥚', gueule, pts[o], 54); });
    }
    // La Bête lance une patte jusqu'à la case ; il en reste trois griffures.
    function griffer(c) {
      var q = pts[c], g = griffes[c] = el('g', { 'class': 'griffe', transform: 'translate(' + q[0] + ',' + q[1] + ')' + (relief ? ' scale(' + q[2] + ' ' + q[2] * Relief.aplati + ')' : '') }, marques), k = r / 40; el('circle', { r: r * 1.12, 'class': 'griffe-fond' }, g);
      [-15, 0, 15].forEach(function (x) { el('path', { d: 'M' + (x + 9) * k + ' ' + -30 * k + ' Q' + (x + 5) * k + ' 0 ' + (x - 9) * k + ' ' + 30 * k + ' Q' + (x - 5) * k + ' 0 ' + (x + 9) * k + ' ' + -30 * k, 'class': 'griffure' }, g); });
      return g;
    }
    function frapper(c) {
      var q = pts[c], g = griffer(c), l = el('path', { d: 'M' + X + ' ' + (Y + (relief ? 40 : 115)) + ' Q' + [(X + q[0]) / 2, Math.min(Y + 40, q[1]) - 110] + ' ' + q[0] + ' ' + q[1], 'class': 'langue patte', pathLength: 100 }, effets); g.style.opacity = 0; vise = Date.now() + 2100; humeur('rugit', 1500);
      plus(250, function () { l.classList.add('sortie'); }); plus(950, function () { g.style.opacity = ''; g.classList.add('neuve'); cadre.classList.add('tremble'); if (Son.actif) Son.jouer([[90, 0, 0.25]], 'sawtooth'); }); plus(1250, function () { cadre.classList.remove('tremble'); l.classList.remove('sortie'); }); plus(2150, function () { l.remove(); camera(); });
    }
    return { el: cadre, fin: function () { if (veille) veille.fin(); removeEventListener('resize', camera); clearInterval(horloge); minuteries.forEach(clearTimeout); }, maj: function (s, b) {
      etat = s;
      cases.forEach(function (c, i) { var f = FAM[s.plateau[i]]; if (relief) c[0].teindre(f[1]); else c[0].setAttribute('fill', f[1]); c[1].textContent = i ? f[0] : '🏁'; });
      var g = b.generation + ':' + (s.folie || ''); if (generation !== null && generation !== g) { bete1.innerHTML = dessinerBete(corps(s, b)); humeur('rugit'); } generation = g;
      s.joueurs.forEach(function (j) {
        var p = pions[j.id];
        if (!p) {
          p = pions[j.id] = { vu: j.pos, g: el('g', { 'class': 'p-pion' }, couche) }; p.corps = el('g', { 'class': 'p-corps' }, p.g);
          if (relief) { // un vrai pion : une ombre, un socle, un cou, et le visage bien droit face à nous
            var ombre = el('ellipse', { cx: 0, cy: 12, rx: 34, ry: 17, fill: '#040b09', opacity: 0.5 }, p.g); p.g.insertBefore(ombre, p.corps);
            el('path', { d: 'M-26 8 A26 12 0 0 0 26 8 L11 -34 L-11 -34 Z', fill: Relief.ombrer(j.couleur, -0.35), stroke: '#10231f', 'stroke-width': 4 }, p.corps); el('path', { d: 'M-14 10 L-6 -34 L2 -34 L-2 15 Z', fill: '#fff', opacity: 0.25 }, p.corps); p.tete = el('g', { transform: 'translate(0 -58)' }, p.corps);
          }
          var T = p.tete || p.corps;
          el('circle', { r: 62, 'class': 'halo', fill: j.couleur }, T); el('circle', { r: 37, fill: j.couleur, stroke: '#10231f', 'stroke-width': 9 }, T); el('circle', { r: 39, fill: 'none', stroke: '#f6efdc', 'stroke-width': 4 }, T);
          el('text', { 'text-anchor': 'middle', dy: '.36em', 'font-size': 44 }, T, j.emoji);
          var court = j.nom.length > 11 ? j.nom.slice(0, 10) + '…' : j.nom, l = 24 + court.length * 12.5; el('rect', { x: -l / 2, y: 36, width: l, height: 28, rx: 14, fill: '#f6efdc' }, T); el('text', { 'text-anchor': 'middle', y: 57, 'font-size': 21, 'class': 'nom-pion' }, T, court);
        }
        p.g.classList.toggle('actif', j.id === s.actif); p.g.style.opacity = j.connecte ? 1 : 0.45; if (!relief && j.id === s.actif && couche.lastChild !== p.g) couche.appendChild(p.g);
      });
      Object.keys(pions).forEach(function (id) { if (!s.joueurs.some(function (j) { return String(j.id) === id; })) { pions[id].g.remove(); delete pions[id]; } });
      s.oeufs.forEach(function (o) { if (!oeufs[o]) { var q = pts[o], z = k(o), n = oeufs[o] = el('g', {}, nid); if (relief) el('ellipse', { cx: q[0], cy: q[1] + 2 * z, rx: 21 * z, ry: 9 * z, fill: '#040b09', opacity: 0.5 }, n); el('text', { x: q[0], y: q[1] + (relief ? 4 * z : -r * 0.7), 'text-anchor': 'middle', 'font-size': 52 * z, 'class': 'oeuf' }, n, '🥚'); } });
      Object.keys(oeufs).forEach(function (o) { if (s.oeufs.indexOf(+o) < 0) { oeufs[o].remove(); delete oeufs[o]; } });
      var A = s.attaques || []; Object.keys(griffes).forEach(function (c) { if (A.indexOf(+c) < 0) { var g = griffes[c]; delete griffes[c]; g.classList.add('partie'); plus(700, function () { g.remove(); }); } });
      A.forEach(function (c) { if (!griffes[c]) { if (cle !== null && s.phase === 'tour') frapper(c); else griffer(c); } });
      if (cle !== s.cle) {
        var avant = cle; cle = s.cle; bouge = Date.now() + 500;
        if (s.phase === 'de') { bouge = Date.now() + 1300; if (s.lance.deplacement < 0) humeur('rit', 2000); else if (s.lance.max) humeur('saute-bete', 1400); }
        if (s.phase === 'evenement' && avant !== null) caprice(s.evt);
        if (s.phase === 'tour') humeur('saute-bete', 1200);
        if (s.phase === 'retour' && s.resultat) { bouge = Date.now() + 900; s.joueurs.forEach(function (j) { var l = s.resultat.lignes[j.id], p = pions[j.id]; if (!l || !l.total || !p || p.vu === j.pos) return; var e = el('g', { 'class': 'gain-pion ' + (l.total > 0 ? 'plus' : 'moins') }, p.g); el('circle', { cx: 44, cy: relief ? -104 : -44, r: 27 }, e); el('text', { x: 44, y: relief ? -104 : -44, dy: '.36em', 'text-anchor': 'middle', 'font-size': 28 }, e, signer(l.total)); plus(4200, function () { e.remove(); }); }); }
      }
      poser(); camera();
    } };
  }

  // ---------- résultats ----------
  // Une ligne par joueur, dans l'ordre du mini-jeu. À droite, ce que le mini-jeu rapporte ; dessous, ce que les règles vivantes ont ajouté.
  function signer(n) { return n > 0 ? '+' + n : String(n).replace('-', '−'); }
  function lignes(s) {
    var L = s.resultat.lignes, final = s.phase !== 'manche', cle = function (l) { return l.place || (l.gain > 0 ? 50 - l.gain : 60 - l.gain); };
    return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { a = L[a.id]; b = L[b.id]; return (a.spectateur ? 1 : 0) - (b.spectateur ? 1 : 0) || (final ? b.gain - a.gain : 0) || cle(a) - cle(b); }).map(function (j) {
      var l = L[j.id], g = l.gain, teinte = l.place && l.place < 4 ? '.or' + l.place : !final ? '.fade' : g > 0 ? '.gagne' : g < 0 || l.dernier ? '.perd' : '.fade';
      return h('li' + teinte + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.place ? l.place : l.spectateur ? '👀' : l.ok ? '✓' : l.neutre ? '·' : '✗'), jetonJoueur(j), h('b', {}, j.nom, l.manches ? h('span.pips', {}, l.manches.map(function (p) { return p === true || p === false ? h('i' + (p ? '.or1' : ''), {}, p ? '✓' : '✗') : h('i' + (p && p < 4 ? '.or' + p : ''), {}, p || '·'); })) : null, l.double ? h('span.pips', {}, '✌️ ×2') : null),
        h('span.detail', {}, l.texte), !final ? h('span.gain', {}, l.place ? l.place === 1 ? '1er' : l.place + 'e' : l.ok ? '✓' : '✗') : h('span.gain' + (g > 0 ? '.plus' : g < 0 ? '.moins' : ''), {}, signer(g), l.regles ? h('small', {}, 'règles ' + signer(l.regles)) : null));
    }));
  }
  // Qui trinque, qui fait un gage : en très grand, avant tout le reste.
  function verres(s) {
    var o = s.offre, l = s.verres.map(function (v) { var j = joueur(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom, v.serie > 1 ? h('em.fois', {}, '×' + v.serie) : null), h('span', {}, v.boit ? v.motif : v.texte))) : null; });
    if (o && !o.cible) l.push(h('div.verre.offre', {}, h('span.icone', {}, '👑'), h('div', {}, h('b', {}, nom(s, o.id) + ' distribue'), h('span', {}, 'Qui va trinquer ?'))));
    return l.length ? h('div.verres', {}, l) : null;
  }
  // La bonne réponse en vert, la mienne en rouge si elle était fausse.
  function corrige(s) {
    var d = s.defi, r = s.resultat.revele; if (d.fam !== 'culture' || !r || (d.total > 1 && s.phase !== 'manche')) return null; // au bout de plusieurs manches, les rappels disent tout
    return h('div.corrige', {}, d.public.choix.map(function (c, i) { return h('span' + (i === r.bonne ? '.juste' : d.rep && d.rep.c === i ? '.faux' : ''), {}, (i === r.bonne ? '✓ ' : d.rep && d.rep.c === i ? '✗ ' : '') + c); }));
  }
  // Les questions ou les cibles du mini-jeu, une par manche, avec la bonne réponse.
  function rappels(s) {
    var l = s.resultat.rappels || []; if (!l.length) return null;
    return h('ul.rappels', {}, l.map(function (x, i) { return h('li', {}, l.length > 1 ? h('span.pastille-manche', {}, i + 1) : null, h('span', {}, x.q.replace(/ ([?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')), h('b', {}, x.r)); }));
  }
  function evenements(s) { // sur la télé, les pénalités ont déjà leur grande étiquette
    var l = s.evenements.filter(function (e) { return s.moi || !e.verre; }); if (!l.length) return null;
    return h('ul.evenements', {}, l.slice(0, 6).map(function (e) { return h('li', {}, h('b', {}, e.nom), ' : ', e.texte); }));
  }
  function format(s) { // « Duel : Léa contre Max »
    var d = s.defi, n = d.participants.map(function (i) { return nom(s, i); });
    return { solo: 'Solo : ' + n[0] + ' joue, les autres parient', duel: 'Duel : ' + n.join(' contre '), equipes: 'En équipes', collectif: 'Collectif : on gagne ou on perd ensemble', tous: 'Chacun pour soi' }[d.format] || null;
  }
  function equipes(s) {
    var d = s.defi; if (!d.equipes) return null;
    return h('div.equipes', {}, d.equipes.map(function (e, i) { return h('div', { style: '--c:' + EQUIPES[i][1] }, h('b', {}, EQUIPES[i][0]), e.map(function (id) { var j = joueur(s, id); return j ? h('span', {}, j.emoji + ' ' + j.nom) : null; })); }));
  }

  // ---------- mini-jeux en direct ----------
  // Un couloir par joueur : son visage, son nom, et ce que fait sa main en ce moment.
  function couloirs(s, fabriquer) {
    var C = {}, el = h('div.couloirs' + (participants(s).length < 6 ? '.larges' : ''), {}, participants(s).map(function (j) {
      var x = fabriquer(j), k = s.defi.equipes ? EQUIPES[s.defi.equipes[0].indexOf(j.id) >= 0 ? 0 : 1][1] : 'transparent';
      C[j.id] = { el: h('div.couloir', { style: '--c:' + j.couleur + ';--e:' + k }, x.el, h('span.pion', { style: '--c:' + j.couleur }, j.emoji), h('b', {}, j.nom)), x: x }; return C[j.id].el;
    }));
    return { el: el, direct: function (id, v) { var c = C[id]; if (c) { c.el.classList.add('vivant'); c.x.direct(v); } }, maj: function (s) { s.joueurs.forEach(function (j) { if (C[j.id]) C[j.id].el.classList.toggle('fini', j.repondu); }); } };
  }
  function barre(ecrire) { var i = h('i'), t = typeof ecrire === 'function' && ecrire.length ? h('strong', {}, ecrire([0, 0])) : null; return { el: h('div.barre-v', {}, i, t), direct: function (v) { if (t) t.textContent = ecrire(v); i.style.transform = 'scaleY(' + Math.min(1, v[0]) + ')'; } }; }
  function signe(texte, classe) { return function () { var e = h('div.signe' + classe, {}, texte); return { el: e, direct: function () { e.classList.add('en-cours'); } }; }; }
  function portraits(s) { return h('div.portraits', {}, s.joueurs.map(function (j) { return h('div', {}, jetonJoueur(j, '.grand'), h('b', {}, j.nom)); })); }

  var Vivants = {
    culture: function (s) { var p = s.defi.public; return { el: h('div', {}, h('p.categorie', {}, p.categorie, p.ia ? ' · question inédite' : ''), h('h1.question', {}, p.question), h('div.choix.liste.deux', {}, p.choix.map(function (x, i) { return h('div.option.q' + i, {}, h('span', {}, x)); }))) }; },
    estimation: function (s) { var p = s.defi.public; return { el: h('div', {}, h('h1.question', {}, p.question), h('div.regle-graduee', {}, h('span', {}, p.min + ' ' + p.unite), h('i'), h('span', {}, p.max + ' ' + p.unite))) }; },
    vote: function (s) { return { el: h('div', {}, h('h1.question', {}, s.defi.public.question), portraits(s)) }; },
    jamais: function (s) { return { el: h('div', {}, h('div.icone-geante', {}, '🙊'), h('h1.question', {}, s.defi.public.question)) }; },
    prefere: function (s) { var p = s.defi.public; return { el: h('div', {}, h('h1.question', {}, 'Tu préfères…'), h('div.choix.deux', {}, h('div.option.q1', {}, p.a), h('div.option.q2', {}, p.b))) }; },
    lecture: function (s) { return { el: h('div.symboles', {}, s.defi.public.symboles.map(function (x) { return h('span', {}, x); })) }; },
    dilemme: function () { return { el: h('div.symboles', {}, h('span', {}, '🤝'), h('small', {}, 'ou'), h('span', {}, '🗡️')) }; },
    destin: function () { return { el: h('div.symboles.cartes-dos', {}, [0, 1, 2].map(function () { return h('span', {}, '?'); })) }; },
    gage: function (s) { var p = s.defi.public, j = joueur(s, p.victime); return { el: h('div', {}, j ? jetonJoueur(j, '.grand') : null, h('p.categorie', {}, 'Gage pour ' + nom(s, p.victime)), h('h1.question', {}, p.gage), h('p', {}, p.accepte === null ? 'Accepte ou refuse ?' : p.accepte ? 'Le groupe juge sur les téléphones.' : 'Refusé.')) }; },
    bluff: function (s) { var p = s.defi.public; return { el: h('div', {}, h('div.carteajouer.dos', {}, '?'), h('div.echelle' + (p.annonce ? '.' + p.annonce : ''), {}, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (x) { return h('i.' + (x > 5 ? 'haut' : 'bas'), {}, x); }), h('span', {}, 'basse'), h('span', {}, 'haute')), h('h1.question', {}, p.muet ? nom(s, p.menteur) + ' n’a rien annoncé' : p.annonce ? nom(s, p.menteur) + ' annonce une carte ' + p.annonce + '. Vrai ou faux ?' : nom(s, p.menteur) + ' regarde sa carte…')) }; },
    reflexe: function (s) { return couloirs(s, signe('⚡', '')); },
    secoue: function (s) { return couloirs(s, function () { return barre(function (v) { return v[1]; }); }); },
    martele: function (s) { return Vivants.secoue(s); },
    seisme: function (s) { return couloirs(s, function () { return barre(function (v) { return v[1]; }); }); },
    clic: function (s) { return couloirs(s, function () { return barre(function (v) { return v[1]; }); }); },
    cible: function (s) { return couloirs(s, function () { return barre(function (v) { return v[1]; }); }); },
    yeux: function (s) { return couloirs(s, function () { return barre(function (v) { return v[2] ? '💀 ' + v[1] : v[1]; }); }); },
    ordres: function (s) { return couloirs(s, function () { return barre(function (v) { return v[1]; }); }); },
    // La Bête dort au-dessus des coureurs. Son sommeil vient de la même graine que sur les téléphones, et son horloge du temps restant.
    sommeil: function (s) {
      var c = couloirs(s, function () { return barre(function (v) { return v[1] + ' m'; }); }), oeil = OeilBete(), T = s.defi.public.secondes, phases = Attention.sommeil(s.defi.public.graine, T, s.defi.public.palier);
      c.el = h('div.sommeil-tv', {}, oeil.el, c.el); oeil.poser('dort');
      var m = setInterval(function () { if (!document.documentElement.contains(oeil.el)) return clearInterval(m); var r = Temps.pause ? Temps.reste : Math.max(0, Temps.fin - Date.now()); oeil.poser(Attention.etatA(phases, T - r / 1000).etat); }, 60);
      return c;
    },
    memoire: function (s) { return couloirs(s, barre); },
    equilibre: function (s) { return couloirs(s, function () { var b = h('i.bille'), t = h('span', {}, '0 %'); return { el: h('div.arene', {}, h('i.cible'), b, t), direct: function (v) { b.style.left = 50 + v[0] * 50 + '%'; b.style.top = 50 + v[1] * 50 + '%'; b.classList.toggle('ok', Math.hypot(v[0], v[1]) < 0.49); t.textContent = Math.round(v[2] * 100) + ' %'; } }; }); },
    voix: function (s) { return couloirs(s, function () { var b = h('i.niveau'), z = h('i.zone-voix'); return { el: h('div.tube', {}, z, b), direct: function (v) { b.style.bottom = v[0] * 100 + '%'; z.style.bottom = (v[1] - 0.15) * 100 + '%'; b.parentNode.classList.toggle('ok', Math.abs(v[0] - v[1]) < 0.15); } }; }); },
    coffre: function (s) { return couloirs(s, function () { var v3 = [0, 1, 2].map(function () { return h('span', {}, '🔒'); }), c = h('i'); return { el: h('div.coffre', {}, h('div', {}, v3), h('div.chaleur', {}, c)), direct: function (v) { v3.forEach(function (e, i) { e.textContent = i < Math.round(v[0] * 3) ? '🔓' : '🔒'; }); c.style.transform = 'scaleX(' + v[1] * v[1] + ')'; } }; }); },
    chrono: function (s) { var c = couloirs(s, signe('⏱️', '.tournant')); c.el = h('div', {}, h('h1.question', {}, 'Arrête le chrono à ' + s.defi.public.cible + ' secondes'), c.el); return c; },
    boussole: function (s) { var c = couloirs(s, signe('🧭', '.tournant')); c.el = h('div', {}, h('h1.question', {}, 'Tourne de ' + s.defi.public.cible + '°, sans repère'), c.el); return c; },
    couleur: function (s) { var c = couloirs(s, barre), p = s.defi.public; c.el = h('div', {}, h('div.pastille', { style: 'background:hsl(' + p.teinte + ',85%,55%)' }), h('h1.question', {}, 'Trouve du ' + p.nom), c.el); return c; },
    intrus: function (s) { var p = s.defi.public; return { el: h('div.grille-intrus', { style: 'grid-template-columns:repeat(' + p.n + ',1fr)' }, p.grille.map(function (x) { return h('span', { svg: Intrus.svg(x) }); })) }; },
    boss: function (s, live) {
      var vie = h('i'), t = h('b', {}), m = h('div.monstre', { svg: dessinerBete(corps(s, live.bete)) }), pv = null;
      return { el: h('div.combat', {}, m, h('div.vie', {}, vie, t)), maj: function (s) { var p = s.defi.public; vie.style.transform = 'scaleX(' + p.pv / p.max + ')'; t.textContent = p.pv + ' / ' + p.max + (p.morts && p.morts.length ? ' · 💀 ' + p.morts.map(function (i) { return nom(s, i); }).join(', ') : ''); if (pv !== null && p.pv < pv) { m.classList.remove('touchee'); void m.offsetWidth; m.classList.add('touchee'); if (Son.actif) Son.jouer([[160 + Math.random() * 80, 0, 0.1]], 'square'); } m.classList.toggle('vaincue', !p.pv); pv = p.pv; } };
    },
    bombe: function (s) {
      var calcul = h('b', {}), info = h('small', {}), ronde = h('div.ronde'), P = participants(s), bombe = h('div.bombe', {}, '💣'), E = {}, passes = 0;
      P.forEach(function (j, i) { var a = i / P.length * 6.283 - 1.571; E[j.id] = h('div', { style: 'left:' + (50 + Math.cos(a) * 41) + '%;top:' + (50 + Math.sin(a) * 38) + '%' }, jetonJoueur(j, '.grand'), h('b', {}, j.nom)); ronde.appendChild(E[j.id]); });
      ronde.appendChild(h('div.centre-ronde', {}, bombe, calcul, info));
      return { el: ronde, maj: function (s) { var p = s.defi.public; calcul.textContent = p.calcul; info.textContent = pluriel(p.passes, 'passe'); for (var i in E) E[i].className = String(p.porteur) === i ? 'porteur' : ''; if (p.passes !== passes) { passes = p.passes; if (Son.actif) Son.jouer([[520 + Math.min(12, passes) * 40, 0, 0.08]], 'square'); } } };
    },
    dessin: function (s) {
      var p = s.defi.public; if (p.etape !== 'vote') { var c = couloirs(s, signe('✏️', '')); c.el = h('div', {}, h('h1.question', {}, 'Dessinez : ' + p.mot), c.el); return c; }
      return { el: h('div', {}, h('h1.question', {}, p.mot), h('div.galerie', {}, p.dessins.map(function (x) { var t = toile(x.traits, 420), k = 0, m = setInterval(function () { k += 0.05; tracer(t, x.traits, Math.min(1, k)); if (k >= 1) clearInterval(m); }, 70); return h('div.tableau', {}, t); }))) };
    },
    imposteur: function (s) {
      var p = s.defi.public; if (p.etape === 'vote') return { el: h('div', {}, h('h1.question', {}, 'Qui est l’imposteur ?'), portraits(s)) };
      return { el: h('div', {}, h('h1.question', {}, 'Un seul mot chacun, sur le thème : ' + p.categorie), h('ol.ordre', {}, p.ordre.map(function (i) { var j = joueur(s, i); return j ? h('li', {}, jetonJoueur(j), h('b', {}, j.nom), p.dits[i] ? h('span', {}, '« ' + p.dits[i] + ' »') : null) : null; }))) };
    },
  };

  function entete(s) {
    var d = s.defi, pips = d.total > 1 ? h('span.manche', {}, 'Manche ' + d.manche + ' sur ' + d.total) : null;
    return h('div.entete', {}, h('span.icone', {}, d.icone), h('b', {}, d.nom), etiquetteType(d), d.format === 'duel' || d.format === 'solo' ? h('span.format', {}, participants(s).map(function (j) { return j.nom; }).join(' contre ')) : null, pips);
  }
  function revele(s) { // ce que le mini-jeu dévoile une fois jugé
    var d = s.defi, r = s.resultat.revele, p = d.public; if (!r) return null;
    if (d.fam === 'dessin' && p.dessins) return h('div.galerie.petite', {}, p.dessins.slice().sort(function (a, b) { return r.voix[b.id] - r.voix[a.id]; }).slice(0, 4).map(function (x) { return h('div.tableau', {}, toile(x.traits, 300), h('small', {}, nom(s, x.id) + ' · ' + pluriel(r.voix[x.id], 'vote'))); }));
    if (d.fam === 'bluff') return h('div.carteajouer.' + r.sorte, {}, h('b', {}, r.carte), h('small', {}, 'carte ' + r.sorte));
    if (d.fam === 'gobelets') return EpreuvesJeu.perle(d);
    if (d.fam === 'moutons') return EpreuvesJeu.troupeau(d, r.n);
    if (d.fam === 'intrus') return h('div.pastille.emoji', { svg: Intrus.svg(p.grille[r.i]) });
    return null;
  }

  // ---------- l'écran d'un mini-jeu ----------
  // Cinq types, chacun sa couleur et sa mise en scène : on voit d'un coup d'œil qui joue contre qui.
  var TYPES = { tous: ['Chacun pour soi', '👑', '#ffc94a'], duel: ['Duel', '⚔️', '#ff7f6b'], equipes: ['En équipes', '🤜🤛', '#8ec5ff'], collectif: ['Tous ensemble', '🙌', '#7fd8b4'], solo: ['Seul en scène', '🎯', '#d9a6ff'], piege: ['Seul contre la Bête', '🐾', '#ff5a5a'], contre: ['Un contre tous', '🎭', '#b8a4ff'] };
  function typeDe(d) { return TYPES[d.piege ? 'piege' : d.fam === 'bluff' || d.fam === 'imposteur' ? 'contre' : d.fam === 'gage' ? 'solo' : d.format || 'tous']; }
  function etiquetteType(d) { var t = typeDe(d); return h('p.type-jeu', { style: '--t:' + t[2] }, h('span', {}, t[1]), ' ' + t[0]); }
  function affiche(s) { // qui joue, disposé selon le type
    var d = s.defi, P = participants(s), grand = function (j) { return h('div.acteur', {}, jetonJoueur(j, '.grand'), h('b', {}, j.nom)); };
    if (d.equipes) return h('div.distribution', {}, d.equipes.map(function (e, i) { return [i ? h('b.contre', {}, 'VS') : null, h('div.camp', { style: '--c:' + EQUIPES[i][1] }, h('strong', {}, EQUIPES[i][0]), h('div', {}, e.map(function (id) { var j = joueur(s, id); return j ? grand(j) : null; })))]; }));
    if (d.format === 'duel' && P.length > 1) return h('div.distribution.face', {}, grand(P[0]), h('b.contre', {}, 'VS'), grand(P[1]));
    if (d.piege) return h('div.distribution.face', {}, grand(P[0]), h('b.contre', {}, 'VS'), h('div.acteur', {}, h('span.pion.grand', { style: '--c:#ff5a5a' }, '👹'), h('b', {}, 'La Bête')));
    if (d.fam === 'bluff' && joueur(s, s.actif)) return h('div.distribution', {}, h('div.camp', { style: '--c:#b8a4ff' }, h('strong', {}, 'Le menteur'), h('div', {}, grand(joueur(s, s.actif)))), h('b.contre', {}, 'VS'), h('div.camp', { style: '--c:#ffc94a' }, h('strong', {}, 'La table'), h('div', {}, P.filter(function (j) { return j.id !== s.actif; }).map(grand))));
    return h('div.distribution' + (P.length === 1 ? '.face' : ''), {}, P.map(grand));
  }
  function presentation(s) {
    var d = s.defi, dehors = s.joueurs.length - d.participants.length;
    return h('div.scene.presentation' + (d.piege ? '.piege' : ''), { style: '--f:' + FAM[d.fam][1] }, etiquetteType(d), h('div.titre-mini', {}, h('span.icone', {}, d.icone), h('h1', {}, d.nom)), d.equipes || d.format === 'duel' ? affiche(s) : EpreuvesJeu.demo(d.fam) || affiche(s), h('p.consigne', {}, d.consigne),
      h('div.faits', {}, d.enjeu ? h('span', {}, '🏁 ' + d.enjeu) : null, d.total > 1 ? h('span', {}, '🔁 ' + d.total + ' manches') : null, dehors ? h('span', {}, '🎟️ ' + (dehors > 1 ? 'Les autres parient' : 'Le dernier parie')) : null, COTES.indexOf(d.fam) >= 0 && d.format === 'tous' ? cotes(s) : null));
  }
  function cotes(s) { var l = s.joueurs.filter(function (j) { return j.cote === 3; }); return l.length ? h('span', {}, '🃏 La Bête ne croit pas en ' + l.map(function (j) { return j.nom; }).join(', ') + ' : une carte à qui la fait mentir') : null; }
  // Trois, deux, un : le chiffre suit le temps du PC, le même pour tous les écrans.
  function decompte(s) {
    var d = s.defi, n = h('b.compte', {}, '3'), e = h('div.scene.depart', { style: '--f:' + FAM[d.fam][1] }, h('div.titre-mini', {}, h('span.icone', {}, d.icone), h('h1', {}, d.nom)), n, h('p', {}, d.total > 1 ? 'Manche ' + d.manche + ' sur ' + d.total + (d.monte ? '. 🔥 ' + d.monte : '') : 'Prépare-toi'));
    Decompte.suivre(n); return e;
  }

  // Une scène = { el, maj?, direct? }. Le bandeau laisse voir le plateau, la grande scène le recouvre.
  function scene(s, live) {
    var d = s.defi, actif = joueur(s, s.actif) || { nom: '?', emoji: '?' }, f = d ? FAM[d.fam][1] : null;
    if (s.phase === 'tour') return { el: h('div.bandeau', { style: '--c:' + actif.couleur }, jetonJoueur(actif, '.grand'), h('div', {}, h('h2', {}, 'À ' + actif.nom + ' de jouer'), h('p', {}, s.parole))) };
    if (s.phase === 'de') return { el: h('div.bandeau' + (s.lance.deplacement > 0 ? '.avance' : '.recule'), { style: '--c:' + actif.couleur }, h('div.gros-de', {}, (s.lance.deplacement < 0 ? '−' : '') + s.lance.valeur), h('div', {}, h('h2', {}, !s.lance.valeur ? actif.nom + ' fait zéro' : actif.nom + (s.lance.deplacement < 0 ? ' recule de ' : ' avance de ') + Math.abs(s.lance.deplacement)), s.piege ? h('p.griffes', {}, '🐾 Dans les griffes de la Bête : défi seul contre elle !') : h('p', {}, DE[s.lance.de] + ' à ' + s.lance.faces + ' faces'), verres(s) || evenements(s))) };
    if (s.phase === 'evenement') return { el: h('div.bandeau.caprice', {}, h('span.icone', {}, s.evt.icone), h('div', {}, h('h2', {}, s.evt.nom), h('p.consigne', {}, s.evt.texte), verres(s) || evenements(s))) };
    if (s.phase === 'intro') return { el: presentation(s) };
    if (s.phase === 'depart') return { el: decompte(s) };
    if (s.phase === 'retour') return { el: h('div.bandeau.retour', {}, h('span.icone', {}, d.icone), h('div', {}, h('h2', {}, 'Retour au plateau'), h('p', {}, s.joueurs.filter(function (j) { return s.resultat.lignes[j.id] && s.resultat.lignes[j.id].total; }).map(function (j) { var t = s.resultat.lignes[j.id].total; return h('span.puce' + (t > 0 ? '.plus' : '.moins'), {}, j.emoji + ' ' + signer(t)); })))) };
    if (s.phase === 'defi') {
      var v = d.social && Social.vivants[d.fam] ? Social.vivants[d.fam](s, live, Vivants[d.fam]) : (Vivants[d.fam] || EpreuvesJeu.vivants[d.fam])(s, live), rep = h('div.reponses', {}, participants(s).map(function (j) { return h('span.pion' + (j.repondu ? '.ok' : ''), { style: '--c:' + j.couleur, 'data-id': j.id }, j.emoji); }));
      return { el: h('div.scene.grande' + (EpreuvesJeu.vivants[d.fam] ? '.ep-pleine' : ''), { style: '--f:' + f }, entete(s), d.direct ? h('p.consigne.petite', {}, d.consigne) : null, v.el, v.direct || d.fam === 'boss' || d.fam === 'bombe' ? null : rep), direct: v.direct, maj: function (s) { if (v.maj) v.maj(s); s.joueurs.forEach(function (j) { var e = rep.querySelector('[data-id="' + j.id + '"]'); if (e) e.classList.toggle('ok', j.repondu); }); } };
    }
    if (s.phase === 'manche') return { el: h('div.scene', { style: '--f:' + f }, entete(s), h('h1', {}, s.resultat.titre), rappels(s), corrige(s) || revele(s), lignes(s), d.monte ? h('p.monte', {}, '🔥 Manche ' + (d.manche + 1) + ', plus dure. ' + d.monte) : null) };
    if (s.phase === 'resultat') {
      var haut = h('div'), vu = null;
      return { el: h('div.scene.bilan', { style: '--f:' + f }, entete(s), h('h1', {}, s.resultat.titre), haut, rappels(s), corrige(s) || revele(s), lignes(s), s.verres.length > 2 ? null : evenements(s)), maj: function (s) { var k = JSON.stringify([s.verres, s.offre]); if (k !== vu) { vu = k; remplir(haut, verres(s)); } } };
    }
    if (s.phase === 'mutation') return { el: h('div.scene.mutation', {}, h('p.categorie', {}, s.mutation.ia ? 'Mutation inventée par l’IA' : 'La Bête mute'), h('h1.question', {}, s.mutation.observation), h('div.regles', {}, s.mutation.choix.map(function (r, i) { return h('div.regle', {}, h('b', {}, (i ? 'B' : 'A') + '. ' + r.nom), h('span', {}, r.texte)); })), h('p', {}, 'Votez sur vos téléphones.')) };
    if (s.phase === 'regle') return { el: h('div.scene.mutation', {}, h('div.monstre.naissance', { svg: dessinerBete(corps(s, live.bete)) }), h('p.categorie', {}, 'Nouvelle règle'), h('h1', {}, s.nouvelle.regle.nom), h('p.consigne', {}, s.nouvelle.regle.texte), poussee(s), s.nouvelle.morte ? h('p', {}, 'La règle « ' + s.nouvelle.morte.nom + ' » disparaît.') : null) };
    return { el: h('div') };
  }

  function podium(s) {
    return h('div.podium', {}, h('h1', {}, s.classement.filter(function (c) { return c.place === 1; }).map(function (c) { return c.nom; }).join(' et ') + (s.arrivee ? ' au cœur de la Bête' : ' en tête à l’arrêt du jeu')),
      h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon || (c.bot ? 'joueur IA' : ''))), h('span.gain', {}, 'case ' + c.pos)); })));
  }

  // Un écran = { el, maj }
  function partie(s, bete) {
    var p = monterPlateau(s, bete), rideau = h('div.rideau'), dedans = null, nb = s.nbCases, relief = s.options.relief !== false, dit = h('p.dit', {}), haut = h('header', {}, h('b.logo', {}, 'LAIP'), dit, sablier()), zone = h('div.zone'), regles = h('aside.regles-actives'), classement = h('aside.classement'), cle = null, sc = null;
    function rate(e) { if (window.LAIP_erreur) LAIP_erreur('Plateau en relief redessiné : ' + e.message + ' ' + String(e.stack || '').slice(0, 300)); }
    function monterPlateau(s, bete) {
      var x; if (Relief.possible(s)) try { x = plateau(s, bete, true); x.relief = true; return x; } catch (e) { rate(e); }
      return plateau(s, bete, false);
    }
    function refaire(s, bete) { var vieux = p; p = monterPlateau(s, bete); vieux.el.parentNode.replaceChild(p.el, vieux.el); vieux.fin(); }
    return { el: h('div.tv.partie', {}, haut, p.el, regles, classement, zone, rideau), fin: function () { p.fin(); }, direct: function (id, v) { if (sc && sc.direct) sc.direct(id, v); }, maj: function (s, live) {
      if (s.nbCases !== nb || (s.options.relief !== false) !== relief) { nb = s.nbCases; relief = s.options.relief !== false; refaire(s, live.bete); }
      try { p.maj(s, live.bete); } catch (x) { if (!p.relief) throw x; rate(x); refaire(s, live.bete); try { p.maj(s, live.bete); } catch (y) { rate(y); } } // un dessin cassé se refait, toujours en relief, et n'arrête jamais une partie
      // On quitte le plateau pour le mini-jeu, puis on y revient : un rideau rond s'ouvre et se ferme.
      var jeu = ['intro', 'depart', 'defi', 'manche', 'resultat'].indexOf(s.phase) >= 0;
      if (jeu !== dedans) { if (dedans !== null) { rideau.style.setProperty('--t', (s.defi ? typeDe(s.defi) : TYPES.tous)[2]); rideau.className = 'rideau'; void rideau.offsetWidth; rideau.className = 'rideau ' + (jeu ? 'entre' : 'sort'); } dedans = jeu; this.el.classList.toggle('dans-jeu', jeu); }
      dit.textContent = s.pause ? 'Pause' : s.phase === 'tour' ? '' : s.parole;
      remplir(regles, s.regles.length ? h('b', {}, 'Règles vivantes') : null, s.regles.map(function (r) { return h('p', {}, h('b', {}, r.nom), ' ', r.texte); }));
      remplir(classement, s.joueurs.slice().sort(function (a, b) { return b.pos - a.pos; }).map(function (j, i, t) { var r = 1 + t.filter(function (x) { return x.pos > j.pos; }).length; return h('p' + (j.id === s.actif ? '.actif' : ''), {}, h('span.badge' + (r < 4 && j.pos ? '.or' + r : ''), {}, r), jetonJoueur(j), h('b', {}, j.nom), h('span', {}, j.pos), s.options.alcool && j.gorgees ? h('small.compte-verres', {}, '🍺' + j.gorgees) : null, j.fois > 1 ? h('small.fois', {}, '×' + j.fois) : null, j.cartes ? h('small', {}, '🂠'.repeat(j.cartes)) : null, j.bouclier ? '🛡️' : null); }), h('p', {}, h('small', {}, 'Arrivée : case ' + s.nbCases)));
      var k = s.cle + ':' + (s.defi ? JSON.stringify([s.defi.public.annonce, s.defi.public.accepte, s.defi.public.muet]) : '');
      if (k !== cle) { cle = k; sc = scene(s, live); remplir(zone, sc.el); }
      if (sc.maj) sc.maj(s);
    } };
  }
  function attente(live) {
    var titre = h('h1', {}), liste = h('div.invites'), affiche = h('div.affiche-jeu.geante'), quoi = null, b = h('div.monstre', { svg: dessinerBete(live.bete) });
    return { el: h('div.tv.accueil-tv', {}, h('div', {}, h('b.logo.geant', {}, 'LAIP'), affiche, titre, liste), h('div.colonne-qr', {}, b, age(live.bete), qr(live))), maj: function (s, live) {
      var k = s ? s.jeu : ''; if (k !== quoi) { quoi = k; affiche.style.display = s ? '' : 'none'; this.el.classList.toggle('avec-jeu', !!s); if (s) affiche.innerHTML = Affiches.de(s.cree || { id: s.jeu, nom: s.nomJeu }, live.bete); }
      titre.textContent = s ? s.nomJeu + ' : ' + pluriel(s.joueurs.length, 'joueur') + ' autour de la table' : live.connectes.length ? pluriel(live.connectes.length, 'joueur') + ' en ligne' : 'Scanne, choisis ton animal, joue.';
      remplir(liste, (s ? s.joueurs : live.connectes).map(function (j) { return h('div.invite', {}, jetonJoueur(j), h('b', {}, j.nom || j.pseudo), j.portrait ? h('small', {}, j.portrait) : null); }));
    } };
  }
  function qr(live) { return h('div.qr', {}, h('img', { src: '/qr.svg?' + Date.now(), alt: 'QR code pour rejoindre' }), h('span', {}, live.urls ? live.urls.http.replace('http://', '') : '')); }
  function fin(s, live) { return { el: h('div.tv.fin-tv', {}, h('div.fin-bete', {}, h('div.monstre.danse', { svg: dessinerBete(corps(s, live.bete)) }), age(live.bete)), podium(s)), maj: function (s) { this.el.replaceChild(podium(s), this.el.lastChild); } }; }

  return { corps: corps, poussee: poussee, scene: scene, verres: verres, presentation: presentation, decompte: decompte, etiquetteType: etiquetteType, typeDe: typeDe, affiche: affiche, revele: revele, partie: partie, attente: attente, fin: fin, qr: qr, podium: podium, lignes: lignes, corrige: corrige, rappels: rappels, evenements: evenements, nom: nom, format: format, equipes: equipes };
})();
