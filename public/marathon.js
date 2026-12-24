// Le Marathon, côté écrans. Les épreuves elles-mêmes sont affichées par l'écran de partie de La Bête (téléphone) et par Tele.scene (télé) :
// ici, on ajoute seulement ce qui est propre au marathon. Le programme, le joker, les étapes et le classement général.
var Modules = window.Modules || {};
Modules.marathon = (function () {
  var LONGUEURS = [['e5', '5 épreuves'], ['e10', '10'], ['e20', '20'], ['e40', '40'], ['t30', '30 min'], ['t60', '1 heure'], ['t120', '2 heures']];
  var CHOIX = [['surprise', '🎲 Surprise'], ['nerveux', '⚡ Nerveux'], ['masques', '🎭 Bluff et culture'], ['perso', '✋ Je choisis']];
  var DITS = { surprise: 'Tous les combats, tirés au sort. Aucun ne revient avant que les autres soient passés.', nerveux: 'Réflexe, adresse, mémoire, capteurs du téléphone et bombe.', masques: 'Mensonge, imposteur, dessins et questions.', perso: '' };
  function pts(n) { return n + ' point' + (Math.abs(n) > 1 ? 's' : ''); }
  function moiDans(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function signer(n) { return n > 0 ? '+' + n : String(n).replace('-', '−'); }
  function tri(s) { return s.joueurs.slice().sort(function (a, b) { return b.pos - a.pos; }).map(function (j, i, t) { return { j: j, r: 1 + t.filter(function (x) { return x.pos > j.pos; }).length }; }); }
  function numero(s) { var m = s.marathon; return m.but ? 'Épreuve ' + Math.min(m.numero, m.but) + ' sur ' + m.but : 'Épreuve ' + m.numero + (m.reste ? ', encore ' + m.reste + ' min' : ', la dernière'); }
  function tableau(s, moi) {
    return h('ol.ma-tableau', {}, tri(s).map(function (x) { return h('li' + (x.j.id === moi ? '.toi' : ''), {}, h('span.badge' + (x.r < 4 ? '.or' + x.r : ''), {}, x.r), jetonJoueur(x.j), h('b', {}, x.j.nom), h('span', {}, pts(x.j.pos).replace('-', '−'))); }));
  }
  function regles(s) {
    var m = s.marathon;
    return h('ul.ma-regles', {}, h('li', {}, h('span', {}, '🏁'), h('span', {}, h('b', {}, (m.but ? m.but + ' épreuves. ' : (m.minutes < 60 ? m.minutes + ' minutes. ' : m.minutes / 60 + ' h. '))), 'Le premier de chaque épreuve gagne 4 points, le dernier aucun.')),
      h('li', {}, h('span', {}, '🃏'), h('span', {}, h('b', {}, 'Un joker toutes les ' + m.bloc + ' épreuves. '), 'Pose-le quand tu te sens fort : ton résultat est doublé, contre 2 points.')),
      h('li', {}, h('span', {}, '🔥'), h('span', {}, h('b', {}, m.finales === 1 ? 'Finale. ' : 'Finale. '), (m.finales === 1 ? 'La dernière épreuve compte' : m.finales ? 'Les ' + m.finales + ' dernières épreuves comptent' : 'Le dernier cinquième compte') + ' double.')));
  }
  function podium(s) {
    return h('div.podium', {}, h('h1', {}, s.classement.filter(function (c) { return c.place === 1; }).map(function (c) { return c.nom; }).join(' et ') + (s.classement.filter(function (c) { return c.place === 1; }).length > 1 ? ' gagnent' : ' gagne') + ' le marathon'),
      h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon || (c.bot ? 'joueur IA' : ''))), h('span.gain', {}, pts(c.pos).replace('-', '−'))); })),
      s.marathon.prix && s.marathon.prix.length ? h('ul.ma-prix', {}, s.marathon.prix.map(function (p) { return h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, p.ids.map(function (i) { return Tele.nom(s, i); }).join(' et ')), ', ' + p.texte)); })) : null);
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var m = s.marathon, hote = s.hote === moi.id, serie = regler('serie');
    function seg(cle, liste) { return rang(liste.map(function (x) { return { v: x[0], t: x[1] }; }), m[cle], function (v) { var o = {}; o[cle] = v; serie(o); }); }
    var finale = m.but ? (m.finales > 1 ? 'Les ' + m.finales + ' dernières comptent double.' : 'La dernière compte double.') : 'Le dernier cinquième compte double.';
    var duree = m.but ? m.but + ' épreuves, environ ' + m.estime + ' min. ' : (m.minutes < 60 ? m.minutes + ' minutes' : m.minutes / 60 + (m.minutes > 60 ? ' heures' : ' heure')) + ' de jeu, sans compter les pauses. ';
    if (!hote) return h('p', {}, CHOIX.filter(function (x) { return x[0] === m.choix; })[0][1] + '. ' + duree + finale);
    var pris = m.jeux.filter(function (k) { return m.catalogue.some(function (c) { return c.k === k; }); });
    function tuiles(grand) {
      return h('div.ma-jeux', {}, m.catalogue.filter(function (c) { return !!c.grand === grand; }).map(function (c) {
        var n = pris.indexOf(c.k); return h('button.ma-jeu' + (c.ok ? '' : '.trop-peu'), { type: 'button', 'aria-pressed': String(n >= 0), onclick: function () { serie({ jeu: c.k }); } }, h('span.gros', {}, c.icone), h('b', {}, c.nom), c.ok ? null : h('small', {}, c.mouvement ? 'mouvement à activer' : 'pas à ' + s.joueurs.length), n >= 0 ? h('i', {}, m.ordre === 'fixe' ? n + 1 : '✓') : null);
      }));
    }
    return h('div', {}, h('label', {}, 'Quels jeux ?'), seg('choix', CHOIX), DITS[m.choix] ? h('p.note', {}, DITS[m.choix]) : null,
      m.choix !== 'perso' ? null : [h('div.barre.ma-tout', {}, h('small', {}, pris.length ? pluriel(pris.length, 'jeu').replace('jeus', 'jeux') + (pris.length > 1 ? ' choisis' : ' choisi') : 'Touche les jeux que tu veux'), h('button.lien', { type: 'button', onclick: function () { serie({ tout: !pris.length }); } }, pris.length ? 'Tout enlever' : 'Tout prendre')), tuiles(false), h('label', {}, 'Grands jeux, une manche chacun'), tuiles(true), h('label', {}, 'Ordre'), seg('ordre', [['hasard', '🎲 Au hasard'], ['fixe', '1, 2, 3, comme choisi']])],
      h('label', {}, 'Longueur'), seg('longueur', LONGUEURS), h('p.note', {}, duree + finale),
      h('label', {}, 'Manches par épreuve'), seg('manches', [['une', 'Une seule'], ['jeu', 'Selon le jeu'], ['longues', 'Le double']]),
      m.choix === 'perso' ? null : [h('label', {}, 'Un grand jeu toutes les ' + m.bloc + ' épreuves'), seg('grands', [[false, 'Non'], [true, 'Oui : ' + m.catalogue.filter(function (c) { return c.grand; }).map(function (c) { return c.nom; }).join(', ')]])]);
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, base = outils.partie(), titre = h('b'), joker = h('span.ma-joker'), passer = h('button.lien', { type: 'button', onclick: demander }, 'Passer'), bande = h('div.ma-bande', {}, titre, joker, passer), corps = h('div.corps.ma-corps'), cle = null, bloc = null;
    var barre = base.el.querySelector('header.barre'); barre.parentNode.insertBefore(bande, barre.nextSibling);
    var leur = base.el.querySelector('.corps'); leur.parentNode.insertBefore(corps, leur); base.el.classList.add('ma-tel');
    function demander() { // deux touches, pour ne pas sauter une épreuve par erreur
      if (!passer.dataset.sur) { passer.dataset.sur = 1; passer.textContent = 'Sûr ?'; setTimeout(function () { delete passer.dataset.sur; passer.textContent = 'Passer'; }, 2500); return; }
      agir({ type: 'jeu', v: { passer: true } });
    }
    function suite(texte) { return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; agir({ type: 'pret' }); } }, texte); }
    function mien(s) {
      if (s.phase === 'programme') return [h('h1', {}, 'Marathon'), regles(s), suite('Je suis prêt')];
      if (s.phase === 'etape') return [h('p.categorie', {}, s.marathon.but ? s.marathon.faites + ' épreuves sur ' + s.marathon.but : s.marathon.faites + ' épreuves jouées'), h('h1', {}, s.marathon.etapeFinale ? '🔥 La finale' : 'On souffle'), h('p.centre', {}, s.parole + (s.marathon.etapeFinale ? ' Tout compte double.' : '')), tableau(s, moi.id), s.marathon.jokerLibre ? h('p.centre', {}, '🃏 Ton joker est prêt.') : null, suite('On continue')];
      if (s.phase === 'bilan') return [h('p.categorie', {}, s.marathon.grand.icone + ' ' + s.marathon.grand.nom + ', compte double'), h('h2.question', {}, s.resultat.titre), Tele.lignes(s), suite('Continuer')];
      if (s.phase === 'fin') return [podium(s), s.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer un marathon.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')];
      return null;
    }
    function poserJoker() { // dans l'annonce de l'épreuve, juste au-dessus du bouton « Prêt »
      var a = leur.querySelector('.annonce-defi'); bloc = null; if (!a) return;
      bloc = h('button.ma-poser', { type: 'button', onclick: function () { Effets.vibrer('touche'); agir({ type: 'jeu', v: { joker: true } }); } }); a.insertBefore(bloc, a.querySelector('.suite'));
    }
    return { el: base.el, fin: function () { base.fin(); }, direct: base.direct, maj: function (s) {
      var m = s.marathon, propre = ['programme', 'etape', 'bilan', 'fin'].indexOf(s.phase) >= 0, k = s.cle + s.phase + (s.phase === 'fin' ? JSON.stringify(s.classement) : ''), j = moiDans(s, moi.id), pose = m.mises.indexOf(moi.id) >= 0;
      base.maj(s, live);
      if (k !== cle) { cle = k; remplir(corps, propre ? mien(s) : null); if (s.phase === 'intro' && m.misable) poserJoker(); else bloc = null; }
      leur.style.display = propre ? 'none' : ''; corps.style.display = propre ? '' : 'none';
      bande.style.display = ['intro', 'depart', 'defi', 'manche', 'resultat'].indexOf(s.phase) >= 0 ? '' : 'none';
      titre.textContent = numero(s); joker.textContent = pose ? '🃏 posé' : m.finale ? '🔥 ×2' : ''; passer.style.display = s.hote === moi.id && s.phase !== 'resultat' ? '' : 'none';
      bande.classList.toggle('finale', m.finale);
      if (bloc) { bloc.disabled = !m.jokerLibre; bloc.setAttribute('aria-pressed', String(pose)); remplir(bloc, h('b', {}, pose ? '🃏 Joker posé' : m.jokerLibre ? '🃏 Poser mon joker' : '🃏 Joker déjà joué'), h('small', {}, m.jokerLibre ? (pose ? 'Touche pour le reprendre.' : 'Résultat doublé, contre 2 points.') : (m.autreJoker ? 'Le prochain arrive dans quelques épreuves.' : 'C’était le dernier.'))); }
      // L'écran de partie compte en cases, le marathon en points.
      var e = base.el.querySelector('.etat-jeu'), l = s.resultat && s.resultat.lignes[moi.id];
      if (e && l && (s.phase === 'resultat' || s.phase === 'bilan')) { e.style.display = ''; e.textContent = l.spectateur ? 'Tu regardes' : (l.place === 1 ? 'Premier ! ' : '') + (l.gain ? signer(pts(l.gain)).replace('-', '−') : 'Aucun point'); if (l.gain > 0) e.textContent = (l.place === 1 ? 'Premier ! +' : '+') + pts(l.gain); document.body.setAttribute('data-etat', l.gain > 0 ? 'gagne' : l.gain < 0 ? 'perd' : 'attend'); }
      if (j && !j.connecte) titre.textContent = 'Connexion…';
    } };
  }

  // ---------- télé ----------
  function tele(s0, live0) {
    var titre = h('b'), fait = h('small'), trait = h('i'), pied = h('div.ma-pied'), zone = h('div.zone.ma-zone'), cle = null, sc = null, cartes = {};
    function scene(s, live) {
      var m = s.marathon;
      if (s.phase === 'programme') return { el: h('div.scene.ma-programme', {}, h('div.affiche-jeu', { svg: affiche() }), h('div', {}, h('h1', {}, 'Marathon'), regles(s))) };
      if (s.phase === 'etape') return { el: h('div.scene.ma-etape', { style: '--f:' + (m.etapeFinale ? '#ff6a4d' : '#7fd8b4') }, h('h1', {}, m.etapeFinale ? '🔥 La finale' : 'On souffle'), h('p.consigne', {}, s.parole + (m.etapeFinale ? ' Tout compte double.' : '')), h('div.ma-deux', {}, tableau(s), h('ul.ma-palmares', {}, h('li', {}, h('b', {}, 'Dernières épreuves')), m.palmares.map(function (p) { return h('li', {}, h('span', {}, p.icone), h('b', {}, p.nom), h('span', {}, p.tous ? 'tout le monde' : p.gagnants.slice(0, 3).map(function (i) { return Tele.nom(s, i); }).join(', ') + (p.gagnants.length > 3 ? ' et ' + (p.gagnants.length - 3) + ' de plus' : '') || 'personne')); })))) };
      if (s.phase === 'bilan') return { el: h('div.scene.bilan', { style: '--f:#ffc94a' }, h('div.entete', {}, h('span.icone', {}, m.grand.icone), h('b', {}, m.grand.nom), h('span.manche', {}, 'Compte double')), h('h1', {}, s.resultat.titre), Tele.verres(s), Tele.lignes(s)) };
      if (s.phase === 'fin') return { el: h('div.scene.grande.ma-fin', {}, podium(s)) };
      return Tele.scene(s, live);
    }
    function maj(s, live) {
      var m = s.marathon, max = Math.max.apply(null, s.joueurs.map(function (j) { return j.pos; }).concat(1)), t = tri(s);
      titre.textContent = s.pause ? 'Pause' : s.phase === 'programme' ? 'Marathon' : s.phase === 'fin' ? 'Terminé' : s.phase === 'etape' ? 'Étape' : numero(s); fait.textContent = m.finale && s.phase !== 'fin' ? '🔥 compte double' : ''; trait.style.transform = 'scaleX(' + m.part + ')';
      // En bas, toujours visible : une piste par joueur, dans l'ordre du classement.
      t.forEach(function (x, i) {
        var c = cartes[x.j.id]; if (!c) { c = cartes[x.j.id] = { r: h('span.badge'), p: h('b.ma-points'), v: h('span.ma-vu'), b: h('i') }; c.el = h('div.ma-coureur', { style: '--c:' + x.j.couleur }, c.b, c.r, jetonJoueur(x.j), h('b', {}, x.j.nom), c.v, c.p); pied.appendChild(c.el); }
        c.r.textContent = x.r; c.r.className = 'badge' + (x.r < 4 ? ' or' + x.r : ''); c.b.style.transform = 'scaleX(' + Math.max(0, x.j.pos) / max + ')'; c.el.style.order = i; c.el.style.opacity = x.j.connecte ? 1 : 0.45; c.v.textContent = (m.mises.indexOf(x.j.id) >= 0 ? '🃏' : '') + (x.j.trinque && x.j.gorgees ? ' 🍺' + x.j.gorgees : '') + (x.j.fois > 1 ? ' ×' + x.j.fois : '');
        if (c.vu !== undefined && c.vu !== x.j.pos) { c.el.classList.remove('bouge'); void c.el.offsetWidth; c.el.classList.add('bouge'); } c.vu = x.j.pos; c.p.textContent = String(x.j.pos).replace('-', '−');
      });
      Object.keys(cartes).forEach(function (id) { if (!s.joueurs.some(function (j) { return String(j.id) === id; })) { cartes[id].el.remove(); delete cartes[id]; } });
      pied.style.gridTemplateColumns = 'repeat(' + (s.joueurs.length > 6 ? Math.ceil(s.joueurs.length / 2) : s.joueurs.length) + ',1fr)'; el.classList.toggle('deux-rangs', s.joueurs.length > 6); el.classList.toggle('en-finale', m.finale); pied.style.display = s.phase === 'fin' ? 'none' : '';
      var k = s.cle + s.phase + (s.defi ? JSON.stringify([s.defi.public.annonce, s.defi.public.accepte]) : '') + (s.phase === 'fin' ? JSON.stringify(s.classement) : '');
      if (k !== cle) { cle = k; sc = scene(s, live); remplir(zone, sc.el); }
      if (sc.maj) sc.maj(s);
      ajuster();
    }
    // Le classement prend le bas de l'écran : une scène trop haute est réduite, en gardant sa largeur, pour que rien ne soit coupé.
    function ajuster() {
      var e = zone.firstElementChild, z = +(e && e.dataset.z || 1); if (!e || !zone.clientHeight || e.classList.contains('ep-pleine')) return;
      while (z > 0.5 && e.scrollHeight > e.clientHeight + 3) { z = Math.round((z - 0.06) * 100) / 100; e.dataset.z = z; e.style.zoom = z; e.style.width = 84 / z + 'vw'; e.style.maxHeight = zone.clientHeight / z + 'px'; }
    }
    var el = h('div.tv.partie.ma-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), h('div.ma-titre', {}, titre, fait, h('div.ma-avance', {}, trait)), sablier()), zone, pied);
    return { el: el, maj: maj, direct: function (id, v) { if (sc && sc.direct) sc.direct(id, v); } };
  }

  // ---------- image d'entrée : une piste de nuit, des épreuves en guise de haies, la flamme au bout ----------
  function affiche() {
    var s = '<defs><linearGradient id="ma-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1147"/><stop offset=".55" stop-color="#7a2a6b"/><stop offset="1" stop-color="#ff8a4d"/></linearGradient><linearGradient id="ma-piste" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c93a3f"/><stop offset="1" stop-color="#ff6a4d"/></linearGradient><radialGradient id="ma-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3b8" stop-opacity=".95"/><stop offset=".4" stop-color="#ffb84a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient></defs><rect width="320" height="150" fill="url(#ma-ciel)"/>', i, x, F = 160, H = 62;
    for (i = 0; i < 26; i++) s += '<circle cx="' + (i * 83 % 320) + '" cy="' + (i * 37 % 40) + '" r="' + (0.6 + i % 3 * 0.4) + '" fill="#fff" opacity="' + (0.35 + i % 4 * 0.15) + '"/>';
    // gradins et foule
    s += '<path d="M0 40 L118 60 V72 H0ZM320 40 L202 60 V72 H320Z" fill="#2a1450"/>';
    for (i = 0; i < 66; i++) { x = i % 33 * 3.5 + 2; var y = 44 + x * 0.17 + (i > 32 ? 7 : 0), c = ['#ffc94a', '#7fd8b4', '#8ec5ff', '#ff7fb0', '#f6efdc'][i * 7 % 5], r = 2.5 - x * 0.009; s += '<circle cx="' + x + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + c + '"/><circle cx="' + (320 - x) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + c + '"/>'; }
    // la piste
    s += '<rect y="66" width="320" height="84" fill="#1f5a4a"/><path d="M' + (F - 22) + ' ' + H + ' H' + (F + 22) + ' L330 150 H-10Z" fill="url(#ma-piste)"/>';
    [-1, -0.5, 0, 0.5, 1].forEach(function (k) { s += '<path d="M' + (F + k * 22) + ' ' + H + ' L' + (F + k * 170) + ' 150" stroke="#fff3e0" stroke-width="' + (Math.abs(k) === 1 ? 3 : 1.6) + '" opacity=".85"/>'; });
    // la vasque et sa flamme
    s += '<circle cx="160" cy="34" r="52" fill="url(#ma-halo)"/><path d="M146 46 H174 L168 56 H152ZM156 56 H164 L166 66 H154Z" fill="#ffe9a8" stroke="#5a1e3a" stroke-width="2" stroke-linejoin="round"/><path d="M160 6 Q178 24 172 38 Q168 47 160 47 Q152 47 148 38 Q145 28 152 22 Q153 28 157 29 Q154 16 160 6Z" fill="#ff5a3d"/><path d="M161 22 Q170 32 166 40 Q164 45 160 45 Q155 45 154 39 Q154 34 158 32 Q160 28 161 22Z" fill="#ffd95a"/>';
    // les haies : trois épreuves
    function haie(x, y, k, coul, dedans) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-22 0 V18M22 0 V18" stroke="#2a1450" stroke-width="4" stroke-linecap="round"/><rect x="-27" y="-24" width="54" height="27" rx="6" fill="' + coul + '" stroke="#2a1450" stroke-width="3"/>' + dedans + '</g>'; }
    s += haie(133, 78, 0.5, '#8ec5ff', '<path d="M-8 -16 Q0 -24 8 -16 Q8 -11 0 -9 V-6" fill="none" stroke="#2a1450" stroke-width="4.5" stroke-linecap="round"/><circle cx="0" cy="-1" r="2.6" fill="#2a1450"/>');
    s += haie(199, 88, 0.72, '#7fd8b4', '<circle cx="0" cy="-9" r="8" fill="#2a1450"/><path d="M5 -16 Q10 -22 14 -18" stroke="#2a1450" stroke-width="3" fill="none"/><circle cx="15" cy="-18" r="3" fill="#ff5a3d"/>');
    s += haie(72, 106, 1, '#ffc94a', '<path d="M3 -22 L-9 -9 H-1 L-4 1 L10 -13 H2Z" fill="#2a1450"/>');
    // les coureurs
    function coureur(x, y, k, coul, saut) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><ellipse cx="0" cy="' + (saut ? 40 : 30) + '" rx="17" ry="4" fill="#2a1450" opacity=".35"/><g stroke="' + coul + '" stroke-width="7" stroke-linecap="round" fill="none"><path d="' + (saut ? 'M-3 14 L-17 20 L-24 12M3 14 L17 14 L25 20' : 'M-3 14 L-10 22 L-20 20M3 14 L10 21 L8 30') + '"/><path d="M-9 0 L-19 6 L-22 -3M9 0 L18 -7 L24 -1"/></g><path d="M-10 -5 Q0 -12 10 -5 L8 16 Q0 20 -8 16Z" fill="' + coul + '" stroke="#2a1450" stroke-width="2.5"/><rect x="-6" y="0" width="12" height="9" rx="2" fill="#fff"/><circle cx="0" cy="-17" r="12" fill="' + coul + '" stroke="#2a1450" stroke-width="2.5"/><circle cx="-3" cy="-18" r="2.2" fill="#2a1450"/><circle cx="5" cy="-18" r="2.2" fill="#2a1450"/><path d="M-2 -12 Q2 -8 6 -12" stroke="#2a1450" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M-12 -21 Q0 -27 12 -21" stroke="#fff" stroke-width="3.5" fill="none"/></g>';
    }
    return '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Marathon">' + s + coureur(160, 88, 0.62, '#ff9ad0') + coureur(110, 92, 0.95, '#b48cff', true) + coureur(252, 108, 1.15, '#ffe14d') + '</svg>';
  }

  function note(o) {
    return o.corse ? 'Le dernier de chaque épreuve est puni, le premier distribue.' : o.alcool ? 'Le dernier de chaque épreuve classée trinque, le premier distribue une fois sur deux.' : 'Les règles de chaque mini-jeu disent qui fait un gage.';
  }
  return { icone: '🏁', affiche: affiche, depart: 'Lancer le marathon', sansDuree: true, note: note, signature: function (s) { var m = s.marathon; return [m.longueur, m.choix, m.ordre, m.manches, m.grands, m.jeux, m.estime, m.catalogue]; },
    etiquette: function (j, s) { return j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : j.portrait; }, attente: attente, telephone: telephone, tele: tele };
})();
