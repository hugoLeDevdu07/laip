// L'ascenseur, côté écrans : la descente sur chaque téléphone, l'immeuble et la caméra sur la télé.
// Le téléphone joue tout de suite, sans attendre le Wi-Fi ; il annonce au PC l'instant où il a fermé la porte, et le PC juge.
var Modules = window.Modules || {};
Modules.ascenseur = (function () {
  var A = window.AscenseurMonde, D = AscenseurDessin, MENTHE = '#7fd8b4', CORAIL = '#ff6a4d', BEURRE = '#ffc94a';
  function moiDans(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function gens(n) { return n + ' personne' + (n > 1 ? 's' : ''); }
  function planche(types, cote, noms) { return h('ul.as-planche', {}, types.map(function (t) { return h('li', {}, D.vignette(t, cote), noms ? h('b', {}, A.MONSTRES[t].nom) : null, noms === 2 ? h('small', {}, A.MONSTRES[t].texte) : null); })); }
  var chasseurs = Object.keys(A.MONSTRES).filter(function (k) { return k !== 'mannequin'; });
  // La nouveauté à savoir avant de jouer : un vrai humain, et un faux.
  function indice(cote, calme) { return h('div.as-indice', {}, D.vignette('livreur', cote, true), h('p', {}, h('b', {}, 'Méfie-toi de ceux-là.'), ' À chaque descente, ' + (calme ? 4 : 3) + ' humains se changent en monstres juste devant la porte. Avant ça, ' + (calme ? 'leur ombre a des griffes et leurs yeux rougissent.' : 'une ombre à griffes et des yeux rouges passent, par moments.'))); }
  // Les pièges, un par ligne : ce qu'on voit, puis ce qu'il faut faire.
  function pieges(cote) {
    function l(c, titre, texte) { return h('li', {}, c, h('p', {}, h('b', {}, titre), ' ' + texte)); }
    return h('ul.as-pieges', {}, l(D.vignette('livreur', cote, true), 'Le faux humain.', 'Son ombre a des griffes, par moments. Il se change juste devant la porte.'), l(D.vignette('cadre', cote, false, { masque: 'sourire' }), 'Le fêtard.', 'Un humain sous un masque en carton. Ses yeux ne brillent pas : laisse-le monter.'),
      l(D.vignette('infirmier', cote, false, { mordu: true }), 'Le mordu.', 'S’il monte, il croque ' + A.MORSURE + ' personnes. Compte ceux qui le suivent.'), l(D.vignette('mannequin', cote), 'Le Mannequin.', 'Il n’avance que dans le noir. Tout près de toi, ferme avant la prochaine coupure.'),
      l(D.duo(cote), 'Le passager de trop.', 'Un monstre plié derrière le dernier humain. Il se déplie sur le seuil.'), l(D.entree(cote), 'La porte de côté.', 'Des monstres y entrent sans te toucher. D’autres en sortent.'));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = moiDans(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit' : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) {
    var g = s.classement.filter(function (c) { return c.place === 1; });
    return h('div.podium', {}, h('h1', {}, s.seul ? gens(s.classement[0].pos) + (s.classement[0].pos > 1 ? ' sauvées' : ' sauvée') : s.parole),
      h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, c.pos + ' 👥')); })),
      s.prix && s.prix.length && !s.seul ? h('ul.as-prix', {}, s.prix.map(function (p) { var j = moiDans(s, p.id); return j ? h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, j.nom), ', ' + p.texte)) : null; })) : null);
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, cle = null, file = [], occupe = false, refaire = false, carte = null, minuterie = null, vues = {}, plein = null, dernierBord = null;
    var bord = h('b.as-bord', { 'aria-label': 'Personnes à bord' }), total = h('span.as-total'), voile = h('div.as-voile'), rail = h('div.as-rail', { 'aria-hidden': 'true' });
    var bouton = h('button.as-fermer', { type: 'button' }, h('span.as-signe', { 'aria-hidden': 'true' }), h('b', {}, 'Fermer la porte'));
    var temps = sablier(), sc = D.Vue({ quand: quand }), el = h('main.as-tel', {}, h('header.barre', {}, bord, total, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), temps, h('div.as-zone', {}, sc.el, rail, voile), bouton);

    // Les messages partent dans l'ordre et sont renvoyés si le Wi-Fi flanche. Un message reçu deux fois ne compte qu'une fois.
    function envoyer(v) { file.push(v); vider(); }
    function vider() {
      if (occupe || !file.length) return; occupe = true;
      api('/api/action', { type: 'jeu', v: file[0] }).then(function () { file.shift(); occupe = false; vider(); }, function (e) { occupe = false; if (e.code) { file = []; refaire = true; dire(e.message); if (S) reprendre(S); } else setTimeout(vider, 700); });
    }
    function quand(quoi, P) {
      if (quoi === 'ouvre' || quoi === 'entre') { bord.textContent = '👥 ' + (P.bord + P.vus); if (quoi === 'entre') { bord.classList.remove('as-saute'); void bord.offsetWidth; bord.classList.add('as-saute'); } }
      if (quoi === 'ouvre') activer(true);
      if (quoi === 'mort') { activer(false); envoyer({ x: P.etage, a: P.a }); perdus = P.bord + P.vus; montrer('mort', 1100); }
      if (quoi === 'rdc') { bord.textContent = '👥 ' + P.bord; montrer('rdc', 1500); }
      situer();
    }
    var perdus = 0;
    function activer(oui) { bouton.disabled = !oui; bouton.classList.toggle('actif', !!oui); }
    function appuyer() {
      var P = sc.etat(); if (S.phase !== 'jeu' || S.pause || !P || !P.E || P.ferme !== null || P.mort !== null || P.condamne) return;
      var t = Math.round(sc.maintenant() - P.base); if (t < 0) return; var b = sc.fermer(t); if (!b) return; activer(false);
      if (!b.mort) { Effets.vibrer(30); envoyer({ f: P.etage, a: P.a, t: t }); } // un monstre déjà sur le seuil : la vue le fait entrer, et prévient
    }
    function repartir() { var P = sc.etat(), a = P ? P.a + 1 : 1; voile.style.display = 'none'; carte = null; envoyer({ go: a }); sc.jouer(S.tirage, a, A.HAUT, performance.now() + 700); bord.textContent = '👥 0'; activer(false); situer(); }
    // On prend l'état du PC : au départ, après un rechargement de la page, ou si le PC a refusé un message.
    function reprendre(s) {
      var j = moiDans(s, moi.id), e = j && j.asc; if (!e || file.length) return; refaire = false; carte = null; clearTimeout(minuterie); voile.style.display = 'none';
      if (e.etat === 'porte') { sc.jouer(s.tirage, e.a, e.etage, performance.now() + Math.max(500, -e.depuis), e.bord); bord.textContent = '👥 ' + e.bord; activer(false); }
      else { sc.jouer(s.tirage, e.a, e.etat === 'rdc' ? 0 : e.etage, performance.now() + 1e7, e.bord); activer(false); perdus = e.dernier ? e.dernier.perdus : 0; montrer(e.etat, 0); }
      if (s.pause) sc.geler(true);
    }
    function montrer(quoi, delai) { clearTimeout(minuterie); minuterie = setTimeout(function () { if (S.phase !== 'jeu') return; carte = quoi; couvrir(); situer(); }, delai); }
    function finSolo() { return S.seul && S.hote === moi.id ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'terminer' }); } }, 'Arrêter là') : null; }
    function calme() { return S.ascenseur.niveau === 'doux'; }
    function contenu() {
      if (S.pause) return h('div.as-carte', {}, h('h1', {}, 'Pause'));
      if (S.phase === 'annonce') return h('div.as-carte.regles', {}, h('h1', {}, 'Dixième étage. Tu tiens la porte.'), calme() ? [h('p', {}, 'Ces gens-là, laisse-les monter.'), planche(['joggeuse', 'cadre', 'mamie', 'livreur'], 58), indice(76, true)] : [h('p', {}, 'Laisse monter les humains, et méfie-toi de tout le reste.'), pieges(64)],
        h('p', {}, 'Ferme avant ceux-là. Un seul à bord, et tu repars du 10e sans personne.'), planche(chasseurs, 62, 1),
        h('p', {}, h('b', {}, S.seul ? 'Il y a un monstre à chaque étage. Prends ton temps, mais pas trop.' : 'Tu as ' + minutes(S.duree) + ' pour enchaîner les descentes. Seuls les gens arrivés au rez-de-chaussée comptent.')), pret());
      if (S.phase === 'arret') return h('div.as-carte', {}, h('h1', {}, 'Terminus !'));
      if (S.phase === 'fin') return h('div.as-carte', {}, podium(S), record(), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall'));
      var P = sc.etat(), j = moiDans(S, moi.id), e = j && j.asc;
      if (carte === 'mort' && P) { var t = P.tueur || e && e.dernier && e.dernier.mort || 'sourire', M = A.MONSTRES[t]; return h('div.as-carte.perdu', {}, D.vignette(t, 104), h('h1', {}, M.nom + ' est entré' + (/^La /.test(M.nom) ? 'e' : '')), P.E ? h('p', {}, h('b', {}, pourquoi(P.E))) : null, h('p', {}, 'Étage ' + P.etage + '. ' + (perdus ? gens(perdus) + (perdus > 1 ? ' étaient à bord. Elles ne le sont plus.' : ' était à bord. Elle ne l’est plus.') : 'Au moins, tu étais seul à bord.')), h('button.principal', { type: 'button', onclick: repartir }, 'Repartir du 10e'), finSolo()); }
      if (carte === 'rdc' && P) { var neuf = e && e.etat === 'rdc' && e.nouveau; return h('div.as-carte.gagne', {}, h('p.as-geant', {}, P.bord), h('h1', {}, P.bord > 1 ? 'personnes sauvées' : P.bord ? 'personne sauvée' : 'personne. Mais tu es vivant.'), neuf ? h('p.as-record', {}, 'Ton nouveau record') : e && j.record ? h('p', {}, 'Ton record : ' + j.record) : null, h('button.principal', { type: 'button', onclick: repartir }, S.seul ? 'Remonter et recommencer' : 'Remonter en chercher d’autres'), finSolo()); }
      return null;
    }
    function pourquoi(E) { // la leçon à retenir : ce qui l'a trahi
      var m = E.tueur; if (m.faux) return 'Tu l’avais pris pour un humain : ' + A.HUMAINS[m.faux].nom + '.'; if (m.colle) return 'Il était plié derrière : ' + A.HUMAINS[m.devant].nom + '.'; if (m.statue) return 'Il avance quand la lumière saute. Ferme avant la coupure.';
      if (m.porte) return 'Il attendait derrière la porte de côté.'; if (E.passe > A.PASSE) return 'La porte était grippée : il fallait fermer plus tôt.'; return E.noir ? 'Tu ne l’as pas vu venir dans le noir.' : 'Il arrivait à découvert.';
    }
    function record() { var c = S.classement.filter(function (x) { return x.id === moi.id; })[0]; return c && c.record ? h('p', {}, 'Ta meilleure descente ce soir : ' + c.meilleur + '. Ton record : ' + c.record + '.') : null; }
    function minutes(s) { return Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + s % 60 : ''); }
    function couvrir() { var c = contenu(); voile.style.display = c ? '' : 'none'; remplir(voile, c); voile.scrollTop = 0; }
    function pret() { var deja = moiDans(S, moi.id); return deja && deja.pret ? h('p.attente', {}, 'Prêt. On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (S.hote === moi.id && !live.teles && !Son.actif) Son.ouvrir(true); agir({ type: 'pret' }); } }, 'Prêt'); }
    function menu() {
      var hote = S.hote === moi.id;
      outils.feuille('La partie', h('div', {}, h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); if (Son.actif) { Son.couper(true); dire('Son coupé sur ce téléphone.'); } else { Son.couper(false); Son.ouvrir(); dire('Les bruits de l’ascenseur sortent de ce téléphone.'); } } }, Son.actif ? '🔇 Couper le son ici' : '🔊 Mettre le son sur ce téléphone'),
        h('b', {}, 'Ceux qu’il ne faut pas laisser entrer'), planche(chasseurs, 70, 2), calme() ? indice(76, true) : pieges(64), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'fin' && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return;
      function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)),
        v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    function situer() { document.body.setAttribute('data-etat', S.pause || S.phase === 'annonce' ? 'attend' : S.phase !== 'jeu' ? 'regarde' : carte === 'mort' ? 'perd' : carte === 'rdc' ? 'gagne' : 'joue'); }
    function suivreLesAutres() { // les autres cabines, le long du bord gauche
      var l = S.phase === 'jeu' && !S.seul ? S.joueurs.filter(function (j) { return j.id !== moi.id && j.asc; }).slice(0, 8) : []; remplir(rail, l.map(function (j, i) { return h('span' + (j.asc.etat === 'mort' ? '.mort' : ''), { style: 'top:' + (4 + (10 - j.asc.etage) * 8.6) + '%;margin-left:' + (i % 2) * 9 + 'px;--c:' + j.couleur }, j.emoji); }));
    }
    function touche(e) { if ((e.key === ' ' || e.key === 'Enter') && S.phase === 'jeu' && !carte && !e.repeat && !(e.target && e.target.closest && e.target.closest('.feuille, .croix'))) { e.preventDefault(); appuyer(); } }
    if (window.PointerEvent) bouton.addEventListener('pointerdown', function (e) { e.preventDefault(); appuyer(); }); else bouton.addEventListener('click', appuyer); window.addEventListener('keydown', touche);
    return { el: el, scene: sc,
      fin: function () { sc.fin(); clearTimeout(minuterie); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('keydown', touche); },
      maj: function (s, l) {
        S = s; if (l) live = l; var j = moiDans(s, moi.id), e = j && j.asc, debut = s.phase === 'jeu' && dernierBord !== s.cle;
        if (debut) { dernierBord = s.cle; file = []; reprendre(s); } else if (refaire && s.phase === 'jeu') reprendre(s); else if (s.phase === 'jeu') sc.geler(!!s.pause);
        if (s.phase !== 'jeu') { activer(false); if (s.phase !== 'arret') { sc.vider(); carte = null; } bord.textContent = ''; clearTimeout(minuterie); }
        temps.style.visibility = s.reste === null ? 'hidden' : ''; total.textContent = e && s.phase === 'jeu' ? s.seul ? (j.record ? 'record ' + j.record : '') : '🏁 ' + e.sauves + ' sauvé' + (e.sauves > 1 ? 's' : '') : '';
        var k = s.phase + s.cle + s.pause + carte + (e && carte ? e.nouveau + e.etat : '') + (j && j.pret) + (s.phase === 'fin' ? JSON.stringify([s.classement, s.verres]) : ''); if (k !== cle) { cle = k; couvrir(); }
        el.classList.toggle('repos', ['annonce', 'fin'].indexOf(s.phase) >= 0); suivreLesAutres(); trinquer(); situer();
      } };
  }

  // ---------- télé ----------
  function tele(s0, live) {
    var S = s0, vedette = null, depuisQuand = 0, finVedette = 0, cle = null, crie = null, morts = {}, dit = h('p.dit'), legende = h('p.as-legende'), immeuble = h('div.as-immeuble'), voile = h('div.zone'), colonnes = {}, temps = sablier();
    var sc = D.Vue({ tele: true, quand: function (quoi) { if (quoi === 'mort' || quoi === 'rdc') finVedette = performance.now() + 2600; legender(); } }), RETARD = 260;
    function crier(t, voix) { dit.textContent = t; dit.classList.remove('as-saute'); void dit.offsetWidth; dit.classList.add('as-saute'); clearTimeout(crie); crie = setTimeout(function () { dit.textContent = ''; }, 4000); if (voix && S.options.voix) Voix.dire(t); }
    function base(e) { return performance.now() - e.depuis + RETARD; }
    function legender() { var j = moiDans(S, vedette), P = sc.etat(); remplir(legende, j && P ? [jetonJoueur(j), h('b', {}, j.nom), h('span', {}, P.etage ? 'étage ' + P.etage : 'au rez-de-chaussée'), h('span', {}, '👥 ' + (P.bord + P.vus))] : null); }
    // La caméra suit la cabine où il y a le plus à perdre, et en change quand la porte est fermée.
    function choisir() {
      if (S.phase !== 'jeu' || S.pause) return; var t = performance.now(), j = moiDans(S, vedette), P = sc.etat(), actifs = S.joueurs.filter(function (x) { return x.asc && x.asc.etat === 'porte'; });
      var libre = !j || !P || (finVedette && t > finVedette) || (!finVedette && P.ferme !== null && t - depuisQuand > 16000 && actifs.length > 1); if (!libre || !actifs.length) return;
      var autres = actifs.filter(function (x) { return x.id !== vedette && x.asc.depuis < 1200; }).sort(function (a, b) { return b.asc.bord - a.asc.bord; }), n = autres[0] || (finVedette || !j || !P ? actifs[0] : null); if (!n) return;
      if (P && n.id === vedette && P.a === n.asc.a) return; vedette = n.id; depuisQuand = t; finVedette = 0; sc.jouer(S.tirage, n.asc.a, n.asc.etage, base(n.asc), n.asc.bord); legender();
    }
    function suivre() {
      var j = moiDans(S, vedette), e = j && j.asc, P = sc.etat(), d = e && e.dernier; if (!e || !P) { if (!j) finVedette = finVedette || 1; return; }
      if (d && d.a === P.a && d.etage === P.etage && P.ferme === null && P.mort === null) { if (d.mort) { var attend = P.E.fin - (sc.maintenant() - P.base); setTimeout(function () { if (sc.etat() === P) sc.mourir(); }, Math.max(0, Math.min(1500, attend))); } else sc.fermer(d.t, base(e)); }
      // L'image a perdu le fil (réseau, onglet endormi) : on reprend là où en est le joueur.
      else if (e.etat === 'porte' && !finVedette && (e.a !== P.a || e.etage < P.etage - 1 || (P.ferme === null && P.mort === null && e.etage < P.etage))) sc.jouer(S.tirage, e.a, e.etage, base(e), e.bord);
    }
    function batir() { // une colonne par joueur, onze niveaux, la cabine glisse
      var ids = S.joueurs.map(function (j) { return j.id; }).join(); if (immeuble.ids !== ids) {
        immeuble.ids = ids; colonnes = {}; remplir(immeuble, h('div.as-etages', {}, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(function (n) { return h('span', {}, n || 'RDC'); })), S.joueurs.map(function (j) {
          var c = colonnes[j.id] = { cabine: h('div.as-cabine', { style: '--c:' + j.couleur }, h('span', {}, j.emoji), h('b')), score: h('b.as-score'), col: null }; return (c.col = h('div.as-colonne', {}, h('div.as-puits', {}, c.cabine), c.score, h('small', {}, j.nom))); }));
      }
      S.joueurs.forEach(function (j) { var c = colonnes[j.id], e = j.asc; c.score.textContent = j.pos; if (!e) return; c.cabine.style.top = (10 - e.etage) * 100 / 11 + '%'; c.cabine.className = 'as-cabine c-' + (e.etat === 'porte' && e.depuis >= 0 ? 'ouverte' : e.etat); c.cabine.lastChild.textContent = e.etat === 'mort' ? '💀' : e.bord; c.col.classList.toggle('vedette', j.id === vedette);
        var m = e.a + '/' + e.morts + '/' + e.finies; if (morts[j.id] && morts[j.id] !== m && S.phase === 'jeu' && e.dernier) { if (e.etat === 'mort') crier(A.MONSTRES[e.dernier.mort].nom + ' est monté chez ' + j.nom + '.' + (e.dernier.perdus ? ' ' + gens(e.dernier.perdus) + ' en moins.' : ''), e.dernier.perdus > 7); if (e.etat === 'rdc') crier(j.nom + ' sauve ' + gens(e.bord) + ' !', true); } morts[j.id] = m; });
    }
    function carte() {
      if (S.phase === 'annonce') return h('div.scene.as-annonce', { style: '--f:' + BEURRE }, h('h1', {}, 'Laissez monter les humains, fermez aux monstres'), h('p.consigne', {}, S.seul ? 'Un monstre à bord, et on repart du 10e.' : 'Un monstre à bord, et on repart du 10e. ' + Math.floor(S.duree / 60) + (S.duree % 60 ? ' minutes et demie' : ' minutes') + ' pour ramener le plus de monde au rez-de-chaussée.'), S.ascenseur.niveau === 'doux' ? [planche(chasseurs, 130, 1), indice(130, true)] : [h('p.consigne', {}, 'Et méfiez-vous de tout le reste.'), pieges(120)], h('p', {}, S.joueurs.map(function (j) { return h('span.as-pret' + (j.pret || j.bot ? '.oui' : ''), {}, jetonJoueur(j)); })));
      if (S.phase === 'fin') return h('div.scene', { style: '--f:' + BEURRE }, verres(S), podium(S)); return null;
    }
    var garde = setInterval(function () { choisir(); legender(); }, 250);
    var el = h('div.tv.as-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, temps), h('div.as-camera', {}, sc.el, legende), immeuble, voile);
    return { el: el, scene: sc, fin: function () { sc.fin(); clearInterval(garde); clearTimeout(crie); },
      maj: function (s) {
        S = s; sc.geler(!!s.pause && s.phase === 'jeu'); if (s.phase === 'annonce' || s.phase === 'fin') { vedette = null; finVedette = 0; sc.vider(); morts = {}; } if (s.phase === 'jeu' && !s.pause) { suivre(); choisir(); } batir(); temps.style.visibility = s.reste === null ? 'hidden' : '';
        if (s.pause) dit.textContent = 'Pause'; else if (dit.textContent === 'Pause') dit.textContent = ''; if (s.phase === 'arret') dit.textContent = 'Terminus !';
        el.classList.toggle('as-plein', s.phase === 'annonce' || s.phase === 'fin'); var k = s.phase + s.cle + (s.phase === 'annonce' ? s.joueurs.map(function (j) { return j.pret; }).join() : s.phase === 'fin' ? JSON.stringify([s.classement, s.verres]) : ''); if (k !== cle) { cle = k; remplir(voile, carte()); }
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, j = moiDans(s, moi.id);
    return h('div', {}, h('p', {}, s.seul ? 'Seul, tu descends sans limite de temps, pour battre ton record. À plusieurs, c’est une course.' : 'Chacun sa cabine, les mêmes étages pour tous. À la sonnerie, celui qui a ramené le plus de gens au rez-de-chaussée gagne.'), j && j.record ? h('p.note', {}, 'Ton record : ' + gens(j.record) + ' en une descente.') : null,
      hote ? [h('label', {}, 'Les monstres'), rang([{ v: 'doux', t: 'Doux, sans pièges' }, { v: 'normal', t: 'Rusés' }, { v: 'feroce', t: 'Féroces' }, { v: 'adapte', t: 'S’adaptent à vous' }], s.ascenseur.niveau, regler('niveau'))] : null);
  }
  return { icone: '🛗', affiche: D.affiche, depart: 'Appeler l’ascenseur', duree: 'Temps de la course', trinque: 'À la fin, le dernier trinque.', signature: function (s) { return [s.ascenseur, s.seul, s.joueurs.map(function (j) { return j.record; })]; }, etiquette: function (j, s) { return j.bot ? 'joueur IA' : (j.record ? 'record ' + j.record : 'première descente') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
