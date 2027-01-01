// Chef d'orchestre de l'interface : accueil, hall, partie sur téléphone, télé et réglages du PC.
(function () {
  var racine = document.getElementById('app'), page = location.pathname, live = null, accueil = null, moi = null, local = null, ecran = null, flux = null;
  // La télé vit dans un cadre : quand LAIP redémarre ou se met à jour, seul le cadre se recharge, et la page reste en plein écran.
  if (page === '/tv' && window.top === window) {
    var cadre = h('iframe.cadre-tele', { src: '/tv' + location.search, title: 'LAIP', allow: 'autoplay; fullscreen; screen-wake-lock' }), absent = 0; remplir(racine, cadre); cadre.addEventListener('load', function () { cadre.contentWindow.focus(); });
    setInterval(function () { var la = false; try { la = !!cadre.contentWindow.LAIP_version; } catch (e) { /* page d'erreur du navigateur */ } absent = la ? 0 : absent + 1; if (absent > 1) { absent = 0; cadre.src = '/tv'; } }, 5000);
    return;
  }
  if (location.hash.slice(0, 3) === '#t=') { Jeton.ecrire(decodeURIComponent(location.hash.slice(3))); history.replaceState(null, '', page); }

  function monter(cle, fabriquer) {
    if (!ecran || ecran.cle !== cle) { if (ecran && ecran.fin) ecran.fin(); ecran = fabriquer(); ecran.cle = cle; remplir(racine, ecran.el); window.scrollTo(0, 0); var neuf = true; }
    if (ecran.maj) ecran.maj(live && live.salon, live);
    if (neuf && ecran.monte) ecran.monte(); if (neuf && live && live.salon) Accueil.arriver(racine);
    if (page === '/' && moi) Etoiles.fin(racine, live && live.salon);
  }
  // Le geste « retour » du téléphone ramène à l'écran précédent de LAIP, au lieu de quitter l'application.
  var dansSalon = false, ignorer = 0;
  function aller(ou) { if (page !== '/') { local = ou; return rafraichir(); } if (ou) { history.pushState({ ou: ou }, ''); local = ou; rafraichir(); } else revenir(); }
  function revenir() { if (history.state && history.state.ou) history.back(); else { local = null; rafraichir(); } }
  function suivreSalon(s) { // entrer dans une partie ajoute un cran à l'historique, en sortir l'enlève
    if (page !== '/' || !!s === dansSalon) return; dansSalon = !!s; fermerFeuille();
    if (s) { local = null; history.pushState({ salon: 1 }, ''); } else if (history.state && history.state.salon) { ignorer++; history.back(); }
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('popstate', function (e) {
    if (ignorer) { ignorer--; return; } var s = live && live.salon;
    if (s && moi) {
      if (e.state && e.state.ou) { local = null; } history.pushState({ salon: 1 }, '');
      if (ouverte) return fermerFeuille(); if (local) { local = null; return rafraichir(); }
      if (s.phase === 'attente' || s.phase === 'fin') return void agir({ type: 'quitter' });
      return dire('La partie continue. Pour en sortir, ouvre le menu en haut à droite.');
    }
    fermerFeuille(); local = e.state && e.state.ou || null; rafraichir();
  });
  function charger() { return api('/api/accueil').then(function (a) { accueil = a; if (live) live.urls = a.urls; }); }

  window.LAIP_reconnecter = connecter; // un écran qui ne reçoit plus rien peut relancer la connexion lui-même
  function connecter() {
    if (flux) flux.close();
    var t = Jeton.lire(); flux = new EventSource('/api/flux?' + 'version=' + encodeURIComponent(window.LAIP_version || '') + (page === '/tv' ? '&vue=tv' + location.search.replace('?', '&') : t ? '&t=' + encodeURIComponent(t) : ''));
    flux.onopen = function () { document.body.classList.remove('coupe'); };
    flux.onerror = function () {
      document.body.classList.add('coupe');
      // Certains navigateurs abandonnent après une longue coupure : on relance nous-mêmes.
      if (flux.readyState === 2) setTimeout(connecter, 1500);
    };
    flux.onmessage = function (e) {
      nouvelles = Date.now(); var m = JSON.parse(e.data); if (m.type === 'pouls') return;
      if (m.type === 'dehors') { Jeton.ecrire(null); moi = null; return rafraichir(); }
      if (m.type === 'direct') { if (ecran && ecran.direct) ecran.direct(m.id, m.v); return; }
      if (m.type === 'trame') { Reactions.montrer(page === '/' && m.reagir); if (ecran && ecran.trame) ecran.trame(m); return; }
      if (m.type === 'reaction') return flotter(m.emoji);
      if (m.type === 'annonce') return dire(m.texte);
      if (m.type === 'agents') return Agents.recevoir(m);
      if (m.type === 'effet') return Effets.recevoir(m, moi && moi.id, sonore());
      if (m.type === 'carte') { Son.jouer([[880, 0], [1175, 0.08]]); return dire(m.icone + ' ' + m.nom + ' joue ' + m.carte + (m.cible ? ' sur ' + m.cible : '') + (m.detail ? ' : ' + m.detail : ''), 4200); }
      if (m.type !== 'etat') return; Reactions.regler(m.reactions); Etoiles.suivre(m.notes, m.miennes, m.jouees, m.mesJouees);
      if (m.version !== window.LAIP_version && Fraicheur.recharger(m.version)) return; // LAIP a été mis à jour
      var avant = live; live = m; Voix.pc = !!m.voix; suivreSalon(m.salon); if (moi) Atelier.prevenir(m.atelier, local && local.type === 'atelier' && local.id); live.urls = accueil && accueil.urls; if (live.salon) { reglerTemps(live.salon); direMouvement(live.salon); } Essai.suivre(live.salon); Direct.tele = m.teles > 0; Social.suivre(m.ici);
      // Le son sort de la télé. Sans télé, c'est le téléphone de l'hôte qui joue la musique et lit les textes.
      if (live.salon) Effets.niveau = live.salon.options.cris === undefined ? 1 : live.salon.options.cris;
      if (page !== '/hote') Effets.ressentir(live.salon, moi && moi.id);
      if (sonore()) Ambiance.suivre(live.salon); else if (page !== '/hote') { Musique.jouer(null); }
      // Quelqu'un arrive, ou une partie se termine : la liste des joueurs et l'historique ont changé.
      if (avant && (avant.profils !== m.profils || avant.connectes.length !== m.connectes.length || avant.salons.length !== m.salons.length || avant.bete.parties !== m.bete.parties || (avant.atelier || {}).n !== (m.atelier || {}).n)) charger().then(rafraichir);
      // Un écran qui plante est reconstruit ; s'il plante encore, la page se recharge. Une télé ne reste jamais figée.
      try { if (live.salon && live.salon.pause) Pause.geler(); rafraichir(); if (page !== '/hote') Pause.suivre(live.salon, page === '/tv' ? null : moi && moi.id); } catch (x) { LAIP_erreur((x && x.message) + ' ' + String(x && x.stack).slice(0, 200)); ecran = null; try { rafraichir(); } catch (y) { Fraicheur.recharger('panne'); } }
    };
  }
  // Le PC donne signe de vie toutes les 8 secondes. Sans nouvelles, on se rebranche.
  var nouvelles = Date.now(); setInterval(function () { if (flux && !document.hidden && Date.now() - nouvelles > 22000) { nouvelles = Date.now(); connecter(); } }, 4000);
  function sonore() { return page === '/tv' || !!(moi && live && live.salon && live.salon.hote === moi.id && !live.teles); }
  function flotter(emoji) { var e = h('div.flottant', { style: 'left:' + (10 + Math.random() * 80) + '%' }, emoji); document.body.appendChild(e); setTimeout(function () { e.remove(); }, 2400); }

  Etoiles.brancher({ feuille: feuille, fermer: fermerFeuille, change: function () { rafraichir(); }, entree: entree });
  Reactions.brancher({ envoyer: function (e) { agir({ type: 'reaction', emoji: e }); }, feuille: feuille, fermer: fermerFeuille, enregistrer: function (l) { return api('/api/reactions', { liste: l }); } });

  // La télé vient de s'éteindre : chaque téléphone redevient complet, sans rien perdre de la partie.
  Social.change = function () { var s = live && live.salon; if (s && page === '/' && s.options.ecran === 'social' && ['attente', 'fin'].indexOf(s.phase) < 0 && Social.permis(s)) dire('La télé ne répond plus : tout est maintenant sur ton téléphone.', 5000); rafraichir(); };
  // Les parties ouvertes restent sous le pouce sur tous les écrans hors partie, et la barre du bas dans le hall.
  function rafraichir() { if (!live || !accueil) return; dessiner(); if (page === '/') Accueil.suivre(live, moi, !!moi && !live.salon, !local); if (page !== '/hote') Agents.suivre(live, moi, page === '/tv'); }
  Agents.brancher({ feuille: feuille, fermer: fermerFeuille });
  Accueil.brancher({ aller: aller, agir: tenter, affiche: function (s) { return Affiches.de(accueil.jeux.concat(accueil.crees).filter(function (j) { return j.id === s.jeu; })[0] || { id: s.jeu, nom: s.nomJeu, icone: s.icone, ambiance: s.ambianceJeu }, live.bete); } });
  function tenter(a) { return agir(a).then(function (r) { if (r === undefined) Accueil.refuser(); return r; }); }
  function dessiner() {
    document.body.classList.toggle('mode-social', page === '/' && !!live.salon && live.salon.phase !== 'attente' && Social.actif(live.salon));
    Reactions.montrer(page === '/' && !!moi && !!live.salon && live.salon.reagir);
    var s = live.salon; document.body.className = document.body.className.replace(/\bvue-\w+/g, '') + ' vue-' + (page === '/tv' ? 'tv' : 'tel');
    if (page === '/hote') return monter('hote', ecranHote);
    if (page === '/tv') {
      coinDuPC(!s || s.phase === 'attente');
      if (!s || s.phase === 'attente' && !s.ar) return monter('tv-attente' + (s ? s.id : ''), function () { return Tele.attente(live); });
      if (moduleDe(s)) return monter('tv-' + s.jeu + s.id, function () { return moduleDe(s).tele(s, live); });
      if (s.phase === 'fin') return monter('tv-fin' + s.id + s.cle, function () { return Tele.fin(s, live); });
      return monter('tv-partie' + s.id + s.nbCases, function () { return Tele.partie(s, live.bete); });
    }
    if (!moi) {
      if (local && local.type === 'nouveau') return monter('nouveau', ecranNouveau);
      if (local && local.type === 'pin') return monter('pin' + local.j.id, function () { return ecranPin(local.j); });
      return monter('porte', ecranPorte);
    }
    if (local && local.type === 'profil') return monter('profil' + local.id, function () { return ecranProfil(local.id); });
    if (local && local.type === 'capteurs') return monter('capteurs', ecranCapteurs);
    if (local && local.type === 'atelier' && !s) return monter('atelier' + (local.id || ''), function () { return Atelier.ecran(local.id, { aller: function (id) { aller({ type: 'atelier', id: id }); }, retour: function () { revenir(); }, quitter: function () { revenir(); }, feuille: feuille, fermer: fermerFeuille }); });
    if (!s) return monter('hall', ecranHall);
    if (s.phase === 'attente') return monter('attente' + s.id, ecranAttente);
    if (moduleDe(s)) return monter(s.jeu + s.id, function () { return moduleDe(s).telephone(s, live, { moi: moi, feuille: feuille, fermer: fermerFeuille, rang: rang, ambiance: ambianceForm, partie: ecranPartie }); });
    monter('partie' + s.id + s.nbCases, ecranPartie);
  }

  // Sur le PC qui héberge LAIP, l'écran télé est la première page : deux boutons mènent au reste, dans un autre onglet pour que la télé continue.
  // En partie, ils n'apparaissent que si la souris bouge.
  var coin = null;
  function coinDuPC(attente) {
    if (!live.pc) { if (coin) { coin.remove(); coin = null; } return; }
    if (!coin) {
      var sur = accueil.urls.http.replace(/^http:\/\/[^:/]+/, 'http://localhost'); // les réglages ne s'ouvrent que par localhost
      coin = h('nav.coin-pc', { onclick: function (e) { e.stopPropagation(); } }, h('a', { href: sur + '/', target: 'laip-accueil' }, 'Accueil'), h('a', { href: sur + '/hote', target: 'laip-reglages' }, 'Réglages'));
      document.body.appendChild(coin);
    }
    coin.lastChild.textContent = 'Réglages' + (live.proposes ? ' · ' + live.proposes + (live.proposes > 1 ? ' jeux proposés' : ' jeu proposé') : ''); coin.classList.toggle('discret', !attente);
  }

  // ---------- avant connexion ----------
  function entrer(r) { Jeton.ecrire(r.jeton); moi = r.moi; if (local) aller(null); veiller(); charger().then(connecter); }
  function ecranPorte() {
    var compte = h('p.compte'), liste = h('div.profils'), hist = h('div'), b = h('div.monstre', { svg: dessinerBete(live.bete) });
    return { el: h('main.porte', {},
      h('section.affiche', {}, h('b.logo.geant', {}, 'LAIP'), h('p.sous', {}, 'Local AI Platform. Une Bête vit dans ce PC. Elle regarde comment vous jouez, et le jeu change.'), b, h('div.bureau', {}, Tele.qr(live), h('p', {}, 'Scanne avec ton téléphone, sur le même Wi-Fi. ', h('a', { href: '/tv', target: '_blank' }, 'Ouvrir l’écran télé'), /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? [' · ', h('a', { href: '/hote' }, 'Réglages et IA')] : null))),
      h('section.entree', {}, compte, h('button.principal', { type: 'button', onclick: function () { aller({ type: 'nouveau' }); } }, 'Nouveau joueur'), liste, hist)),
      maj: function () {
        compte.textContent = live.connectes.length ? pluriel(live.connectes.length, 'joueur') + ' en ligne' : 'Personne en ligne pour l’instant';
        remplir(liste, accueil.joueurs.length ? h('h2', {}, 'Déjà venu ? C’est toi…') : null, h('div.grille', {}, accueil.joueurs.map(function (j) {
          return h('button.profil', { type: 'button', onclick: function () { if (j.pin) aller({ type: 'pin', j: j }); else api('/api/connexion', { id: j.id }).then(entrer).catch(function (e) { dire(e.message); }); } }, jetonJoueur(j), h('b', {}, j.pseudo, j.pin ? ' 🔒' : ''), h('small', {}, j.portrait));
        })));
        remplir(hist, historique(accueil.historique));
      } };
  }
  function ecranPin(j) {
    var champ = h('input.code', { inputmode: 'numeric', maxlength: 4, autocomplete: 'off', 'aria-label': 'Code à 4 chiffres', oninput: function () {
      if (champ.value.length === 4) api('/api/connexion', { id: j.id, pin: champ.value }).then(entrer).catch(function (e) { dire(e.message); champ.value = ''; });
    } });
    return { el: h('main.simple', {}, h('div.centre', {}, jetonJoueur(j, '.grand')), h('h1', {}, 'Ton code, ' + j.pseudo + ' ?'), champ, retour()) };
  }
  function retour() { return h('button.lien', { type: 'button', onclick: function () { aller(null); } }, 'Retour'); }

  var ANIMAUX = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐵', '🐷', '🦉', '🐺', '🦖', '🐝', '🐧', '🦈', '🐨', '🐲', '🦩', '🐌', '👽', '🤖', '👻', '🧙', '🧜', '🥷'];
  var COULEURS = ['#ff6a4d', '#ffc94a', '#7fd8b4', '#8ec5ff', '#d9a6ff', '#ff7fb0', '#a5dc7a', '#f6efdc'];
  function rang(options, valeur, choisir, classe) {
    var el = h('div.segments' + (classe || ''), { role: 'group' });
    options.forEach(function (o) { var b = h('button', { type: 'button', style: o.style, 'aria-pressed': String(o.v === valeur), onclick: function () { [].forEach.call(el.children, function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true'); choisir(o.v); } }, o.t); el.appendChild(b); });
    return el;
  }
  function limitesForm(v) {
    var adulte = h('div', {}, h('label', {}, 'Tu joues avec alcool ?'), rang([{ v: true, t: 'Oui' }, { v: false, t: 'Non, des gages' }], v.boit, function (x) { v.boit = x; }));
    var suggestif = h('div', {}, h('label', {}, 'Tes gages, au maximum'), rang([{ v: 0, t: 'Tranquilles' }, { v: 1, t: 'Taquins' }, { v: 2, t: '+18' }], v.limite, function (x) { v.limite = x; }));
    function voir() { adulte.style.display = v.majeur ? '' : 'none'; suggestif.style.display = v.majeur ? '' : 'none'; } voir();
    return h('div', {}, h('label.case-a-cocher', {}, h('input', { type: 'checkbox', checked: v.majeur, onchange: function (e) { v.majeur = e.target.checked; if (!v.majeur) { v.boit = false; v.limite = 0; } voir(); } }), ' J’ai 18 ans ou plus'), adulte, suggestif);
  }
  function ecranNouveau() {
    var v = { emoji: ANIMAUX[Math.floor(Math.random() * ANIMAUX.length)], couleur: COULEURS[Math.floor(Math.random() * 7)], majeur: false, boit: false, limite: 0 };
    var apercu = h('span.pion.grand', { style: '--c:' + v.couleur }, v.emoji), nom = h('input', { maxlength: 16, placeholder: 'Ton prénom ou pseudo', autocomplete: 'off', 'aria-label': 'Pseudo' }), pin = h('input.code', { maxlength: 4, inputmode: 'numeric', placeholder: '0000', autocomplete: 'off', 'aria-label': 'Code facultatif' });
    return { el: h('main.simple', {}, h('h1', {}, 'Qui es-tu ce soir ?'), h('form', { onsubmit: function (e) {
      e.preventDefault(); api('/api/joueurs', { pseudo: nom.value, pin: pin.value || null, emoji: v.emoji, couleur: v.couleur, majeur: v.majeur, boit: v.boit, limite: v.limite }).then(entrer).catch(function (x) { dire(x.message); });
    } }, h('div.identite', {}, apercu, nom), rang(ANIMAUX.map(function (a) { return { v: a, t: a }; }), v.emoji, function (x) { v.emoji = x; apercu.textContent = x; }, '.emojis'),
      rang(COULEURS.map(function (c) { return { v: c, t: '', style: 'background:' + c }; }), v.couleur, function (x) { v.couleur = x; apercu.style.setProperty('--c', x); }, '.couleurs'),
      limitesForm(v), h('label', {}, 'Un code à 4 chiffres, si tu veux protéger ton profil', pin), h('button.principal', {}, 'C’est parti')), retour()) };
  }

  // ---------- hall ----------
  function historique(liste) {
    if (!liste.length) return h('p.vide', {}, 'Aucune partie jouée ici. La première restera dans l’histoire.');
    return h('section', {}, h('h2', {}, 'Dernières parties'), h('ul.historique', {}, liste.map(function (p) {
      var g = p.joueurs.filter(function (j) { return j.place === 1; });
      return h('li', {}, h('div', {}, h('b', {}, g.map(function (x) { return x.emoji + ' ' + x.nom; }).join(' et ')), g.length > 1 ? ' gagnent à ' : ' gagne à ', nomJeu(p.jeu)), h('small', {}, quand(p.fin) + ', ' + (/^cree:/.test(p.jeu) ? '' : pluriel(p.manches, p.jeu === 'agents' ? 'mission' : 'tour') + ', ') + 'avec ' + (p.joueurs.filter(function (j) { return j.place !== 1; }).map(function (j) { return j.nom; }).join(', ') || 'personne d’autre')));
    })));
  }
  // Le jeu dont celui-ci est un mode, ou lui-même.
  function entree(id) { var j = accueil.jeux.filter(function (x) { return x.id === id; })[0]; return j && j.mode && j.mode.de !== id ? entree(j.mode.de) : j; }
  function nomJeu(id) { var j = accueil.jeux.filter(function (x) { return x.id === id; })[0]; return j ? j.nom : accueil.noms[id] || 'un jeu disparu'; }
  function redemarrer() { api('/api/redemarrer', {}).then(function () { dire('LAIP redémarre, la page revient toute seule dans quelques secondes.', 6000); }).catch(function (e) { dire(e.message, 5000); }); }
  function carteJeu(j, plus) { return h('div.carte-notee', {}, h('button.carte-jeu', { type: 'button', onclick: function (e) { Accueil.partir(e.currentTarget.firstChild); tenter({ type: 'creer', jeu: j.id }); } }, h('div.affiche-jeu', { svg: Affiches.de(j, live.bete) }), h('div', {}, h('b', {}, j.nom), h('span', {}, j.accroche), h('small', {}, plus), Etoiles.parties(j.id))), Etoiles.ligne(j)); }
  // Trois étages, atteints par la barre du bas : les jeux, l'atelier, les joueurs. En revenant d'un profil ou de l'atelier, on retrouve sa place.
  var hauteur = 0, section = '';
  function ecranHall() {
    var enligne = h('div'), hist = h('div'), ici = h('div'), maj = h('div'), signe = null, chantiers = Accueil.coinAtelier(),
      atelier = h('button.creer-jeu', { type: 'button', onclick: function () { aller({ type: 'atelier' }); } }, h('span.gros', {}, '✨'), h('span', {}, h('b', {}, 'Créer un nouveau jeu'), h('small', {}, 'Décris-le, Claude le programme')));
    function carte(j) { return carteJeu(j, j.createur ? (j.standard ? '' : 'Par ' + j.createur.pseudo + ', ') + j.duree + (j.adultes ? ', +18' : '') : j.duree + (j.min > 1 ? '' : ', seul ou à plusieurs')); }
    // Les jeux créés ici ont aussi leur place dans les sections, d'après leur style.
    var rayons = Rayons.creer({ jeux: function () { return Rayons.entrees(accueil); }, sections: function () { return accueil.sections; }, carte: carte, rang: rang, choisie: section, change: function (s) { section = s; }, apres: function () { if (vue) vue.cartes(); } });
    function vitrines() {
      var k = JSON.stringify([accueil.jeux, accueil.crees]) + Etoiles.signature(); if (k === signe) return; signe = k;
      var crees = accueil.crees.filter(function (j) { return !j.standard; }); remplir(ici, crees.length ? [h('h3', {}, 'Créés ici'), h('div.vitrine', {}, Etoiles.trier(crees).map(carte))] : null);
      rayons.voir();
    }
    var taniere = Accueil.taniere(h('header.barre', {}, h('b.logo', {}, 'LAIP'), Son.bouton(), h('button.moi', { type: 'button', onclick: function () { aller({ type: 'profil', id: moi.id }); } }, jetonJoueur(moi), h('span', {}, moi.pseudo))), live), avis = avisCapteurs(), el = h('main.hall', {}, taniere.el, maj, avis.el,
      h('section', { 'data-coin': 'jeux' }, h('h2', {}, 'Choisis un jeu'), rayons.el),
      h('section.ac-atelier', { 'data-coin': 'atelier' }, h('h2', {}, 'L’atelier'), chantiers.el, atelier, ici),
      h('section', { 'data-coin': 'joueurs' }, enligne, h('div.qr-invite', {}, h('p', {}, 'Fais scanner ce code pour inviter quelqu’un.'), Tele.qr(live)), Reactions.entree(), hist),
      h('p.note.centre', {}, 'LAIP ' + String(window.LAIP_version).split('-')[0] + ' · ', h('button.lien', { type: 'button', onclick: function () { Fraicheur.essai = ''; Fraicheur.recharger('main' + Date.now()); } }, 'Recharger l’application'), ' · ', h('button.lien', { type: 'button', onclick: function () { feuille('Crédits', Credits.contenu()); } }, 'Crédits et contact'))), vue = Accueil.observer(el);
    return { el: el, monte: function () { avis.monte(); if (hauteur) window.scrollTo(0, hauteur); else Accueil.situer('jeux', true); hauteur = 0; }, fin: function () { hauteur = live && live.salon || !moi ? 0 : window.scrollY; vue.fin(); taniere.fin(); avis.fin(); },
      maj: function () {
        taniere.maj(live, moi); chantiers.maj(live.atelier);
        remplir(maj, live.maj ? h('div.bandeau-maj', {}, 'LAIP ' + live.maj + ' est prête.', h('button', { type: 'button', onclick: redemarrer }, 'Redémarrer')) : null);
        vitrines();
        remplir(enligne, h('h2', {}, pluriel(live.connectes.length, 'joueur') + ' en ligne'), h('div.grille', {}, accueil.joueurs.map(function (j) {
          var la = live.connectes.some(function (c) { return c.id === j.id; });
          return h('button.profil' + (la ? '' : '.absent'), { type: 'button', onclick: function () { aller({ type: 'profil', id: j.id }); } }, jetonJoueur(j), h('b', {}, j.pseudo), h('small', {}, j.portrait));
        })));
        remplir(hist, historique(accueil.historique));
      } };
  }
  // En haut du hall et de la salle d'attente, tant qu'il manque quelque chose à ce téléphone. Rend { el, voir } ; voir suit ce qui change.
  function avisCapteurs() {
    var el = h('div'), dit = null, garde = 0;
    function voir() {
      var k = !('ontouchstart' in window) ? '' : !window.isSecureContext ? 'page' : Capteurs.sansGestes() && (Capteurs.demande || Capteurs.bloque) ? 'muet' : Capteurs.possible() && (!Capteurs.branche || Capteurs.muet()) ? 'bouton' : ''; if (k === dit) return; dit = k;
      remplir(el, k === 'page' ? h('div.sans-capteurs', {}, h('b', {}, '📳 Ce téléphone joue sans ses capteurs'), h('p', {}, 'Ni gyroscope, ni accéléromètre, ni micro : cette page n’est pas sécurisée. Touche ici pour les débloquer.'), boutonCapteurs()) : k === 'muet' ? h('div.sans-capteurs', {}, h('b', {}, Capteurs.bloque ? '📳 Mouvement bloqué' : '📳 Aucun mouvement reçu'), h('p', {}, Capteurs.pourquoi()), h('button.secondaire', { type: 'button', onclick: function () { location.reload(); } }, 'C’est réglé, recharger')) : k ? boutonCapteurs() : null);
    }
    voir(); return { el: el, voir: voir, monte: function () { garde = setInterval(voir, 1000); }, fin: function () { clearInterval(garde); } };
  }
  function boutonCapteurs() {
    return h('button.secondaire', { type: 'button', onclick: function () { if (Capteurs.possible()) Capteurs.demander().then(function () { dire('Capteurs activés : secoue pour lancer le dé. Le micro et la caméra te demanderont ton accord au bon moment.', 6000); rafraichirEcran(); }).catch(function (e) { dire(e.message, 6000); }); else aller({ type: 'capteurs' }); } }, '📳 Activer micro, caméra et mouvement');
  }
  // Le PC doit savoir quels téléphones savent sentir le mouvement : le Séisme n'est tiré que si tous le peuvent.
  function direMouvement(s) {
    var t = Date.now(); if (!s.moi || s.moi.mouvement === undefined || s.moi.mouvement === Capteurs.actif || t - (direMouvement.a || 0) < 2000) return;
    direMouvement.a = t; agir({ type: 'mouvement', v: Capteurs.actif });
  }
  // On garde l'adresse par laquelle ce téléphone est arrivé (Wi-Fi ou VPN) : seul le port change. Le joueur connecté le reste.
  Essai.securisee = function () { var u = accueil.urls.https, t = Jeton.lire(); return u ? 'https://' + location.hostname + ':' + u.split(':')[2] + '/' + (t ? '#t=' + encodeURIComponent(t) : '') : ''; };
  // Le QR code mène à la page simple, sans capteurs. Un téléphone qui a déjà accepté le certificat du PC peut lire la page sécurisée : on l'y ramène tout seul. Sinon la lecture échoue en silence, et l'avis reste.
  function versSecurisee() {
    if (page !== '/' || window.isSecureContext || !('ontouchstart' in window) || !accueil.urls.https) return; var debut = Date.now(), ou = Essai.securisee();
    fetch(ou.split('#')[0] + 'droit.js', { mode: 'no-cors', cache: 'no-store' }).then(function () { if (Date.now() - debut < 4000 && !local) location.replace(Essai.securisee()); }).catch(function () { /* pas encore accepté */ });
  }
  Capteurs.suivi = function () { direMouvement.a = 0; if (live && live.salon) direMouvement(live.salon); };
  function rafraichirEcran() { if (ecran) ecran.cle = null; rafraichir(); }
  function ecranCapteurs() {
    var u = Essai.securisee();
    return { el: h('main.simple', {}, h('h1', {}, 'Débloquer micro, caméra et mouvement'), u ? [h('p', {}, 'Les téléphones ne donnent leur micro, leur caméra et leurs capteurs qu’aux pages sécurisées. Ce PC a fabriqué son propre certificat, que ton téléphone ne connaît pas : il va donc afficher un avertissement.'),
      h('ol', {}, h('li', {}, 'iPhone : touche « Afficher les détails », puis « visiter ce site web ».'), h('li', {}, 'Android : touche « Paramètres avancés », puis « Continuer vers le site ». C’est tout : les capteurs s’activent seuls.'), h('li', {}, 'Sur iPhone, de retour ici, touche à nouveau « Activer micro, caméra et mouvement ».')),
      h('p', {}, 'Le son et l’image sont analysés dans ton téléphone et n’en sortent jamais.'), h('p', {}, 'Ne le fais que sur le Wi-Fi de la maison où vous jouez.'), h('a.principal', { href: u }, 'Continuer')] : h('p', {}, 'Le mode sécurisé n’a pas pu démarrer sur ce PC. Tous les défis restent jouables avec les doigts.'), retour()) };
  }

  // Les paris secrets de la Bête : son taux de réussite face au hasard et à ton choix habituel, jamais les habitudes qu'elle a repérées.
  function parisDe(b) {
    if (!b) return null;
    var dit = { peu: 'Encore trop peu de choix pour savoir si elle te devine : ' + b.n + ' sur ' + b.assez + '.', hasard: 'Pour l’instant, elle ne fait pas mieux que le hasard.', habitude: 'Elle connaît tes habitudes, mais elle ne t’anticipe pas encore : répéter ton choix habituel ferait aussi bien.', anticipe: 'Elle t’anticipe : elle fait mieux que de répéter ton choix habituel.' };
    return [h('h2', {}, 'Les paris secrets de la Bête'), h('p', {}, b.n ? dit[b.verdict] : 'Elle parie en secret sur chaque vrai choix, dans les jeux. Rien encore ici.'),
      b.verdict === 'peu' ? null : h('div.paris', {}, [{ nom: 'Tous les choix', n: b.n, taux: b.taux, hasard: b.hasard, habitude: b.habitude }].concat(b.detail).map(function (x) {
        var reperes = 'habitude ' + x.habitude + ' %, hasard ' + x.hasard + ' %';
        return h('div.pari', {}, h('div', {}, h('b', {}, x.nom), h('small', {}, pluriel(x.n, 'pari'))), h('div.reussite', { role: 'img', 'aria-label': x.taux + ' % de paris justes, ' + reperes }, h('i', { style: 'width:' + x.taux + '%' }), h('s.hasard', { style: 'left:' + x.hasard + '%' }), h('s', { style: 'left:' + x.habitude + '%' })), h('small', {}, x.taux + ' % justes, ' + reperes));
      }))];
  }
  function ecranProfil(id) {
    var corps = h('div', {}, h('p', {}, 'Chargement…')), v = { majeur: moi.majeur, boit: moi.boit, limite: moi.limite };
    api('/api/joueurs/' + id).then(function (p) {
      var connus = p.traits.filter(function (t) { return t.n > 0; });
      remplir(corps, h('div.identite', {}, jetonJoueur(p, '.grand'), h('div', {}, h('h1', {}, p.pseudo), h('p', {}, p.portrait), h('small', {}, pluriel(p.parties, 'partie') + ', ' + pluriel(p.victoires, 'victoire')))),
        id === moi.id ? h('button.secondaire', { type: 'button', onclick: renommer }, '✏️ Changer de nom, d’animal ou de couleur') : null,
        h('h2', {}, 'Ce que la Bête a compris'), connus.length ? h('div.traits', {}, connus.map(function (t) { return h('div.trait', {}, h('span', {}, t.bas), h('div.jauge', { role: 'img', 'aria-label': Math.round(t.v * 100) + ' sur 100 vers ' + t.haut }, h('i', { style: 'left:' + (t.v * 100) + '%' })), h('span', {}, t.haut)); })) : h('p.vide', {}, 'Rien encore. Joue une partie, elle prendra des notes.'),
        parisDe(p.paris),
        p.journal.length ? [h('h2', {}, 'Son carnet'), h('ul.historique', {}, p.journal.slice(0, 8).map(function (j) { return h('li', {}, h('div', {}, j.texte), h('small', {}, quand(j.quand) + ', ' + nomJeu(j.jeu))); }))] : null, historique(p.historique),
        id === moi.id ? [h('h2', {}, 'Ce téléphone'), formTelephone(), h('h2', {}, 'Mes limites'), limitesForm(v), h('button.secondaire', { type: 'button', onclick: function () { api('/api/moi', v).then(function (m) { moi = m; dire('C’est noté.'); }).catch(function (e) { dire(e.message); }); } }, 'Enregistrer'),
          h('div.rang', {}, h('button.lien', { type: 'button', onclick: function (e) { var b = e.currentTarget; if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Touche encore pour tout effacer'; return; } api('/api/oublier', {}).then(function () { dire('La Bête a tout oublié de toi.'); charger().then(rafraichirEcran); }).catch(function (x) { dire(x.message); }); } }, 'Effacer ma mémoire'),
            h('button.lien', { type: 'button', onclick: function () { api('/api/deconnexion', {}).catch(function () {}).then(function () { Jeton.ecrire(null); moi = null; local = null; connecter(); }); } }, 'Changer de joueur'))] : null);
    }).catch(function (e) { remplir(corps, h('p', {}, e.message)); });
    return { el: h('main.simple', {}, retour(), corps) };
  }

  function renommer() {
    var v = { emoji: moi.emoji, couleur: moi.couleur }, apercu = h('span.pion.grand', { style: '--c:' + v.couleur }, v.emoji), nom = h('input', { maxlength: 16, value: moi.pseudo, autocomplete: 'off', 'aria-label': 'Ton nom' }), animaux = ANIMAUX.indexOf(moi.emoji) < 0 ? [moi.emoji].concat(ANIMAUX) : ANIMAUX;
    feuille('Changer de nom', h('form', { onsubmit: function (e) {
      e.preventDefault(); api('/api/moi', { pseudo: nom.value, emoji: v.emoji, couleur: v.couleur }).then(function (m) { moi = m; fermerFeuille(); dire('Tu t’appelles maintenant ' + m.pseudo + '.'); return charger(); }).then(rafraichirEcran).catch(function (x) { dire(x.message); });
    } }, h('div.identite', {}, apercu, nom), rang(animaux.map(function (a) { return { v: a, t: a }; }), v.emoji, function (x) { v.emoji = x; apercu.textContent = x; }, '.emojis'), rang(COULEURS.map(function (c) { return { v: c, t: '', style: 'background:' + c }; }), v.couleur, function (x) { v.couleur = x; apercu.style.setProperty('--c', x); }, '.couleurs'),
      h('p.note', {}, 'Tes parties, ta mémoire et ton historique restent les tiens.'), h('button.principal', {}, 'Enregistrer')));
  }
  // Réglages propres à cet appareil : ils ne changent rien pour les autres.
  function formTelephone() {
    return h('div', {}, h('label', {}, 'Vibrations'), rang([{ v: true, t: 'Oui' }, { v: false, t: 'Non' }], Effets.prefs.vibre, function (v) { Effets.garder('vibre', v); if (v) { Son.debloquer(); Effets.vibrer('peine'); } }),
      Effets.peutVibrer ? null : h('p.note', {}, 'Les iPhone récents ne laissent pas une page web les faire vibrer. À la place, l’écran tremble et le haut-parleur bourdonne.'),
      h('label', {}, 'Cris sur ce téléphone'), rang([{ v: true, t: 'Oui' }, { v: false, t: 'Non' }], Effets.prefs.cris, function (v) { Effets.garder('cris', v); if (v) { Effets.niveau = Effets.niveau || 1; Effets.essayer('cri'); } }),
      h('p.note', {}, 'Chaque téléphone crie en même temps que la télé. Avec « Non », le tien se tait, sauf s’il joue la musique de la partie.'),
      h('label', {}, 'Apparitions surprises sur mon écran'), rang([{ v: true, t: 'Oui' }, { v: false, t: 'Jamais' }], Effets.prefs.surprise, function (v) { Effets.garder('surprise', v); }));
  }

  // ---------- salle d'attente ----------
  // De haut en bas : le jeu, qui joue, ce qui se règle pour ce jeu-là, puis les pénalités et le son.
  function ecranAttente() {
    var retouche = h('div'), joueurs = h('div.grille'), sansMouvement = h('p.note'), combien = h('h2'), haut = h('div'), secret = h('div'), chef = h('div'), pied = h('div'), dernier = '', dernierJeu = '', avis = avisCapteurs();
    function regler(k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a).then(function () { dernier = ''; }); }; }
    function changer() {
      var actuel = (entree(live.salon.jeu) || { id: live.salon.jeu }).id, r = Rayons.creer({ jeux: function () { return Rayons.entrees(accueil); }, sections: function () { return accueil.sections; }, rang: rang, classe: '.petite', carte: function (j) {
        return h('div.carte-notee', {}, h('button.carte-jeu' + (j.id === actuel ? '.choisi' : ''), { type: 'button', onclick: function () { fermerFeuille(); if (j.id !== actuel) regler('jeu')(j.id); } }, h('div.affiche-jeu', { svg: Affiches.de(j, live.bete) }), h('div', {}, h('b', {}, j.nom), h('small', {}, j.duree), Etoiles.parties(j.id))), Etoiles.ligne(j, changer));
      } }); r.voir();
      feuille('Changer de jeu', r.el);
    }
    function doubles(absents) {
      feuille('Inviter le double d’un absent', h('div', {}, h('p', {}, 'La Bête imite sa façon de jouer, d’après sa mémoire.'), h('div.grille', {}, absents.map(function (j) { return h('button.profil', { type: 'button', onclick: function () { fermerFeuille(); agir({ type: 'bot', fantome: j.id }); } }, jetonJoueur(j), h('b', {}, j.pseudo), h('small', {}, j.portrait)); }))));
    }
    function tuile(icone, texte, faire) { return h('button.profil.ajout', { type: 'button', onclick: faire }, h('span.pion', {}, icone), h('b', {}, texte)); }
    function ligne(titre, valeur, faire) { return h('button.ligne-reglage', { type: 'button', onclick: faire }, h('b', {}, titre), h('span', {}, valeur), h('i', {}, '›')); }
    return { el: h('main.simple.attente-jeu', {}, h('header.barre', {}, h('b.logo', {}, 'LAIP'), Son.bouton(), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Quitter')), avis.el, haut, secret, combien, joueurs, sansMouvement, chef, retouche, pied), monte: avis.monte, fin: avis.fin,
      maj: function (s) {
        var hote = s.hote === moi.id, M = moduleDe(s), O = s.options, J = accueil.jeux.concat(accueil.crees).filter(function (j) { return j.id === s.jeu; })[0] || s.cree || { id: s.jeu, nom: s.nomJeu, accroche: '' }, min = (s.cree || J).min || 2, max = (s.cree || J).max || 12, graduees = !s.cree && s.jeu !== 'ascenseur'; // une seule pénalité par partie : rien à multiplier
        if (dernierJeu !== s.jeu + hote) { dernierJeu = s.jeu + hote; remplir(retouche, s.cree ? Atelier.bouton(s.cree, moi, { feuille: feuille, fermer: fermerFeuille }) : null); remplir(haut, h('div.affiche-jeu.grande', { svg: Affiches.de(J, live.bete) }), h('div.barre.titre-jeu', {}, h('h1', {}, s.nomJeu), hote ? h('button.secondaire', { type: 'button', onclick: changer }, 'Changer de jeu') : null), h('p', {}, J.accroche), Etoiles.ligne(entree(J.id) || J)); }
        var agent = live.agents && !live.agents.revelation ? live.agents.moi ? 2 : 1 : 0; if (secret.la !== agent) { secret.la = agent; remplir(secret, Agents.ligne()); }
        var absents = accueil.joueurs.filter(function (j) { return j.parties > 0 && !s.joueurs.some(function (x) { return x.id === j.id || x.nom === 'Double de ' + j.pseudo; }); }), place = s.joueurs.length < max;
        combien.textContent = pluriel(s.joueurs.length, 'joueur');
        var fixes = ['bete', 'blitz', 'marathon'].indexOf(s.jeu) >= 0 ? s.joueurs.filter(function (j) { return j.mouvement === false && j.connecte; }) : [];
        sansMouvement.textContent = fixes.length ? '📳 Le Séisme, La liane, Le bal des momies et Midi pile se jouent seulement si tous les téléphones ont activé le mouvement. Il manque : ' + fixes.map(function (j) { return j.nom; }).join(', ') + '.' : ''; sansMouvement.style.display = fixes.length ? '' : 'none';
        remplir(joueurs, s.joueurs.map(function (j) { return h('div.profil', {}, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, M ? M.etiquette(j, s) : j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : j.portrait), hote && j.id !== moi.id ? h('button.croix', { type: 'button', 'aria-label': 'Retirer ' + j.nom, onclick: function () { agir({ type: 'virer', id: j.id }); } }, '×') : null); }),
          hote && place && !(M && M.sansIA) ? tuile('🤖', 'Ajouter un joueur IA', function () { agir({ type: 'bot' }); }) : null, hote && place && absents.length && !(M && M.sansIA) ? tuile('👻', 'Double d’un absent', function () { doubles(absents); }) : null, tuile('📱', 'Inviter quelqu’un', function () { feuille('Inviter quelqu’un', h('div.invitation', {}, h('p', {}, 'Sur le même Wi-Fi, scanne ce code puis touche « Rejoindre ».'), Tele.qr(live))); }));
        var sig = JSON.stringify([O, s.jeu, hote, M && M.signature(s), s.joueurs.length, live.timbres, accueil.crees.length, Social.ici]); if (sig === dernier) return; dernier = sig;
        if (!hote) { remplir(chef, M ? M.attente(s, moi, rang, regler) : null, h('p.vide', {}, Social.resume(s) + resume(s, M) + ' L’hôte lance la partie.')); remplir(pied); return; }
        var modes = J.mode ? accueil.jeux.filter(function (j) { return j.mode && j.mode.de === J.mode.de; }) : [];
        remplir(chef,
          modes.length > 1 ? h('section.reglages.ra-modes', {}, h('h2', {}, 'Mode de jeu'), rang(modes.map(function (j) { return { v: j.id, t: j.mode.icone + ' ' + j.mode.nom }; }), s.jeu, regler('jeu')), h('p.note', {}, J.mode.texte)) : null,
          h('section.reglages', {}, Social.reglage(s, rang, regler('ecran'), adresseTele())),
          M ? h('section.reglages', {}, M.attente(s, moi, rang, regler)) : null,
          M && M.sansDuree ? null : h('section.reglages', {}, h('label', {}, M && M.duree || 'Durée'), rang([{ v: 'court', t: 'Courte' }, { v: 'normal', t: 'Normale' }, { v: 'long', t: 'Longue' }], O.duree, regler('duree')), s.jeu === 'bete' ? h('small', {}, { court: '24', normal: '40', long: '60' }[O.duree] + ' cases à parcourir') : null),
          M && M.sobre ? null : h('section.reglages', {}, h('h2', {}, 'Pénalités'), rang([{ v: false, t: '🎭 Mini-gages' }, { v: true, t: '🍺 Gorgées' }], O.alcool, regler('alcool')), !graduees ? null : rang([{ v: false, t: 'Une à la fois' }, { v: true, t: '🔥 Corsées' }], O.corse, regler('corse'), '.suite-rang'),
            h('p.note', {}, (M && M.note ? M.note(O) : M ? O.alcool ? M.trinque || '' : 'Qui perd fait un mini-gage.' : O.corse ? 'Le dernier de chaque mini-jeu est puni, le premier distribue.' : O.alcool ? 'Le dernier de chaque mini-jeu trinque, le premier distribue une fois sur deux.' : 'Les règles de chaque mini-jeu disent qui fait un gage.') + (O.corse && graduees ? ' Chaque pénalité de suite monte d’un cran : ×1, ×2, ×3. ' + (M ? 'Gagner une manche' : 'Gagner un mini-jeu') + ' ramène à ×1. ' + (O.alcool ? 'Quatre gorgées au plus d’un coup.' : 'Deux gages au plus d’un coup.') : '') +
              (O.alcool ? ' ' + (O.corse && graduees ? 'Vingt' : 'Dix') + ' gorgées au plus par personne et par partie, seulement pour les adultes qui ont dit oui, et chacune peut devenir un gage. L’abus d’alcool est dangereux pour la santé.' : '')),
            h('label', {}, 'Ton des gages et des questions'), rang([{ v: 0, t: 'Tranquille' }, { v: 1, t: 'Soirée' }, { v: 2, t: '+18' }], O.ambiance, regler('ambiance'))),
          h('section.reglages.lignes', {}, ligne('Voix', O.voix ? nomVoix(O) : 'Coupée', function () { feuille('La voix', formVoix(regler)); }), ligne('Cris et frissons', ['Coupés', 'Normaux', 'À fond'][O.cris], function () { feuille('Cris et frissons', formCris(O, regler)); }), ligne('Musique, rythme et plateau', (O.musique ? (Musique.STYLES[O.style] || { nom: 'Surprise' }).nom : 'Sans musique') + ', ' + { pose: 'posé', normal: 'normal', vif: 'vif' }[O.rythme], function () { feuille('Musique, rythme et plateau', formRythme(O, regler)); })));
        var assez = s.joueurs.length >= min; remplir(pied, h('button.principal.colle', { type: 'button', disabled: !assez, onclick: function () { agir({ type: 'demarrer' }); } }, !assez ? 'Il faut être au moins ' + min : M ? M.depart : 'Réveiller la Bête'));
      } };
  }
  function nomVoix(o) { return (live.timbres && o.timbre >= 0 ? accueil.timbres[o.timbre].nom : live.voix ? 'Voix de Windows' : 'Voix du navigateur') + { 0.85: ', lente', 1: '', 1.15: ', rapide' }[o.debit]; }
  // Choisir la voix en l'écoutant : toucher un prénom la fait parler tout de suite.
  function formVoix(regler) {
    var o = Object.assign({}, live.salon.options), el = h('div');
    // Trois extraits : une annonce, une question, et la Bête. ▶ écoute sans choisir ; toucher le prénom choisit.
    var EXTRAITS = [['Annonce', function (n) { return 'Bonsoir ' + moi.pseudo + ', moi c’est ' + n + '. Ce soir, la Bête a faim. À toi de lancer le dé !'; }], ['Question', function () { return 'Tu préfères… parler en rimes pendant une heure, ou ne plus jamais manger de fromage ?'; }], ['La Bête', function () { return 'Je vous observe depuis le début. Et l’un de vous ment très mal.'; }]], extrait = 0, parle = null, tour = 0;
    function jouer(t, suite) {
      if (Son.refuse()) return; Son.ouvrir(true); parle = t ? t.v : -1; voir(); var moment = ++tour;
      Voix.dire(EXTRAITS[extrait][1](t ? t.nom : live.voix ? 'la voix de Windows' : 'la voix du navigateur'), extrait === 2, { timbre: t ? t.v : -1, debit: o.debit }, function (ok) { if (moment !== tour) return; parle = null; if (!sonore()) Son.actif = false; if (el.isConnected) voir(); if (!ok) dire('La voix n’a pas pu être jouée. Vérifie le volume de ce téléphone.'); else if (suite) suite(); });
    }
    function arreter() { tour++; parle = null; Voix.taire(); if (!sonore()) Son.actif = false; voir(); }
    function toutes(i) { var t = accueil.timbres[i]; if (t && el.isConnected) jouer(t, function () { setTimeout(function () { toutes(i + 1); }, 350); }); }
    function actuelle() { return live.timbres && o.timbre >= 0 ? accueil.timbres[o.timbre] : null; }
    function mettre(k, v, muet) { o[k] = v; regler(k)(v); if (!muet) jouer(actuelle()); }
    function liste(g) { return h('div', { role: 'group' }, accueil.timbres.filter(function (t) { return t.genre === g; }).map(function (t) { var la = parle === t.v, pris = t.v === o.timbre; return h('div.voix-ligne' + (la ? '.parle' : ''), {}, h('button.ecoute', { type: 'button', 'aria-label': (la ? 'Arrêter ' : 'Écouter ') + t.nom, onclick: function () { if (la) arreter(); else jouer(t); } }, la ? '■' : '▶'), h('button.prend', { type: 'button', 'aria-pressed': String(pris), onclick: function () { mettre('timbre', t.v, true); voir(); } }, h('span', {}, t.nom), h('small', {}, pris ? 'choisie' : 'choisir'))); })); }
    function voir() {
      remplir(el, rang([{ v: true, t: 'Lit les textes' }, { v: false, t: 'Silence' }], o.voix, function (v) { mettre('voix', v, true); voir(); }),
        !o.voix ? null : [live.timbres ? [h('label', {}, 'Extrait à écouter'), rang(EXTRAITS.map(function (x, i) { return { v: i, t: x[0] }; }), extrait, function (v) { extrait = v; jouer(actuelle()); }), h('div.rang.essais', {}, parle === null ? h('button.secondaire', { type: 'button', onclick: function () { toutes(0); } }, '▶ Écouter les dix voix à la suite') : h('button.secondaire', { type: 'button', onclick: arreter }, '■ Arrêter')), h('label', {}, 'Voix de femme'), liste('f'), h('label', {}, 'Voix d’homme'), liste('h')] : [h('p', {}, 'En ce moment, c’est la voix ' + (live.voix ? 'de Windows' : 'du navigateur') + ' qui parle.'), h('button.secondaire', { type: 'button', onclick: function () { jouer(null); } }, '▶ Écouter'), poseVoix(live.poseVoix)],
          h('label', {}, 'Vitesse'), rang([{ v: 0.85, t: 'Lente' }, { v: 1, t: 'Naturelle' }, { v: 1.15, t: 'Rapide' }], o.debit, function (v) { mettre('debit', v); }), h('p.note', {}, 'La Bête parle avec la même voix, en plus grave. Ton choix est gardé pour les prochaines parties.')]);
    } voir();
    // L'installation avance, puis les dix voix arrivent : le panneau ouvert le montre tout seul.
    var su = '', vu = false, veille = setInterval(function () { if (el.isConnected) vu = true; else if (vu) return clearInterval(veille); var k = JSON.stringify([live.timbres, live.voix, live.poseVoix]); if (k !== su) { if (su) voir(); su = k; } }, 500); return el;
  }
  // Les dix voix ne sont pas dans l'application : leur éditeur les donne, sous sa propre licence. x : { etat, part, erreur, mo }.
  function poseVoix(x) {
    if (!x || x.etat === 'prete' || x.etat === 'impossible') return null;
    if (x.etat === 'demarre') return h('p.note', {}, 'Les dix voix se préparent…');
    if (x.etat === 'cours') return h('div.pose-voix', {}, h('p', {}, x.part < 100 ? 'Téléchargement des voix : ' + x.part + ' %' : 'Encore quelques secondes…'), h('div.reussite', { role: 'progressbar', 'aria-label': 'Téléchargement des voix', 'aria-valuenow': x.part }, h('i', { style: 'width:' + x.part + '%' })));
    return h('div.pose-voix', {}, h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; api('/api/voix/installer', {}).catch(function (er) { dire(er.message); }); } }, x.erreur ? 'Réessayer' : 'Installer les dix voix naturelles'), x.erreur ? h('p.uc-refus', { role: 'alert' }, x.erreur) : null,
      h('p.note', {}, 'Un seul téléchargement de ' + x.mo + ' Mo sur l’ordinateur qui héberge LAIP ; ensuite, tout marche sans Internet. Voix Supertonic 3 de Supertone, ', h('a', { href: 'https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE', target: '_blank', rel: 'noopener' }, 'licence OpenRAIL-M'), ' : pas d’usage illégal, trompeur ou nuisible.'));
  }
  function formRythme(o, regler) { return h('div', {}, h('label', {}, 'Temps de lecture et de réponse'), rang([{ v: 'pose', t: 'Posé' }, { v: 'normal', t: 'Normal' }, { v: 'vif', t: 'Vif' }], o.rythme, regler('rythme')), live.salon && ['bete', 'blitz', 'masques'].indexOf(live.salon.jeu) >= 0 ? [h('label', {}, 'Plateau sur la télé'), rang([{ v: true, t: 'En relief' }, { v: false, t: 'À plat' }], o.relief !== false, regler('relief'))] : null, Musique.reglage(o, rang, regler)); }
  function formCris(o, regler) {
    return h('div', {}, h('p', {}, 'Des cris, des grognements et des apparitions soudaines, en plus de la musique et de la voix.'), rang([{ v: 0, t: 'Coupés' }, { v: 1, t: 'Normaux' }, { v: 2, t: 'À fond' }], o.cris, function (v) { regler('cris')(v); Effets.niveau = v; if (v) Effets.essayer('cri'); }),
      h('div.rang.essais', {}, [['cri', 'Cri'], ['sursaut', 'Sursaut'], ['rire', 'Rire'], ['ricanement', 'Ricanement'], ['rugissement', 'Rugissement'], ['grognement', 'Grognement'], ['hurlement', 'Loup'], ['rale', 'Zombie'], ['murmure', 'Murmure'], ['sifflement', 'Serpent'], ['craquement', 'Os'], ['porte', 'Porte'], ['strident', 'Violons'], ['explosion', 'Explosion']].map(function (x) { return h('button.secondaire', { type: 'button', onclick: function () { if (!Effets.niveau) return dire('Les cris sont coupés.'); Effets.essayer(x[0]); } }, '▶ ' + x[1]); })),
      h('p.note', {}, 'Chacun peut refuser les apparitions sur son propre écran, dans son profil.'));
  }
  function adresseTele() { return (accueil.urls.http || location.origin).replace(/^https?:\/\//, '') + '/tv'; }
  function ambianceForm(o, regler) { return h('div', {}, live.salon ? h('section', {}, Social.reglage(live.salon, rang, regler('ecran'), adresseTele())) : null, formRythme(o, regler), h('label', {}, 'Cris et frissons'), formCris(o, regler), h('label', {}, 'Voix'), formVoix(regler)); }
  function resume(s, M) { return M && M.sobre ? 'Sans pénalité, pour tout le monde.' : (M && M.sansDuree ? 'Ton ' : 'Partie ' + { court: 'courte', normal: 'normale', long: 'longue' }[s.options.duree] + ', ton ') + ['tranquille', 'soirée', '+18'][s.options.ambiance] + (s.options.alcool ? ', avec gorgées' : ', sans alcool') + (s.options.corse ? ', pénalités corsées.' : '.'); }

  var ouverte = null;
  // Le dossier secret d'Agents dormants se trouve en tête du menu de chaque jeu, sans que les jeux aient à le savoir.
  function dossierDuMenu(titre) { var s = live && live.salon; return s && moi && ['La partie', 'Le combat', s.nomJeu].indexOf(titre) >= 0 ? Agents.ligne() : null; }
  function feuille(titre, contenu) { fermerFeuille(); ouverte = h('div.voile', { onclick: function (e) { if (e.target === ouverte) fermerFeuille(); } }, h('div.feuille', { role: 'dialog', 'aria-label': titre }, h('div.barre', {}, h('h2', {}, titre), h('button.croix', { type: 'button', 'aria-label': 'Fermer', onclick: fermerFeuille }, '×')), dossierDuMenu(titre), contenu)); document.body.appendChild(ouverte); }
  function fermerFeuille() { if (ouverte) { ouverte.remove(); ouverte = null; } }

  // ---------- partie, côté téléphone ----------
  function ecranPartie() {
    var piste = h('div.piste'), dit = h('p.dit'), corps = h('div.corps'), main = h('div.main'), cle = null, manette = null, deChoisi = 'normal';
    // La pénalité prend tout l'écran : impossible de la rater. Une gorgée peut toujours devenir un gage.
    var vues = {}, plein = null, attente = null, etat = h('p.etat-jeu');
    function trinquer(s) {
      var v = s.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0], libre = ['defi', 'mutation'].indexOf(s.phase) < 0;
      if (attente && (!v || !libre || attente.n !== v.n)) { clearTimeout(attente.m); attente = null; }
      if (!v || !libre) { if (plein) { plein.remove(); plein = null; } return; }
      if (attente || plein && plein.n === v.n) return;
      if (plein) { plein.remove(); plein = null; }
      function fini() { vues[v.n] = 1; if (plein) { plein.remove(); plein = null; } if (live.salon) trinquer(live.salon); }
      var points = []; for (var i = 0; i < s.plafond; i++) points.push(h('i' + (i < v.compte ? i >= v.compte - v.nombre ? '.pris.neuf' : '.pris' : '')));
      function montrer() {
        attente = null; plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), v.motif ? h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)) : null,
          v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne un mini-jeu pour revenir à ×1.') : null, v.boit ? h('div.doses', { role: 'img', 'aria-label': v.compte + ' sur ' + s.plafond }, points) : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); vues[v.n] = 1; plein.remove(); plein = null; } }, 'Plutôt un gage') : null);
        plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
      }
      attente = { n: v.n, m: setTimeout(montrer, s.phase === 'resultat' ? 2600 : 900) };
    }
    // Une phrase et une couleur disent en permanence où on en est.
    function situer(s) {
      var d = s.defi, l = s.resultat && s.resultat.lignes[moi.id], actif = Tele.nom(s, s.actif), r = ['attend', ''];
      if (s.pause) r = ['attend', 'Pause'];
      else if (s.phase === 'tour') r = s.actif === moi.id ? ['joue', 'À toi de jouer'] : ['attend', 'Au tour de ' + actif];
      else if (s.phase === 'de') r = s.actif !== moi.id ? ['attend', 'Au tour de ' + actif] : s.lance.deplacement < 0 ? ['perd', 'Tu recules'] : !s.lance.deplacement ? ['perd', 'Zéro !'] : ['gagne', 'Tu avances'];
      else if (['intro', 'depart', 'defi'].indexOf(s.phase) >= 0) r = !d.joue ? ['regarde', 'Tu regardes'] : d.rep && s.phase === 'defi' ? ['attend', d.geste ? 'Terminé' : 'Réponse envoyée'] : ['joue', s.phase !== 'defi' ? 'Tu vas jouer' : 'À toi de jouer'];
      else if (l && s.phase === 'manche') r = l.place === 1 ? ['gagne', 'Tu gagnes la manche'] : l.place ? ['attend', 'Tu es ' + l.place + 'e'] : l.ok ? ['gagne', 'Manche réussie'] : ['perd', 'Manche ratée'];
      else if (s.phase === 'retour') r = ['attend', 'Retour au plateau'];
      else if (l && s.phase === 'resultat') r = l.gain > 0 ? ['gagne', (l.place === 1 ? 'Premier ! ' : '') + '+' + pluriel(l.gain, 'case')] : l.gain < 0 ? ['perd', '−' + pluriel(-l.gain, 'case')] : ['attend', 'Aucune case gagnée'];
      else if (['mutation', 'evenement', 'regle'].indexOf(s.phase) >= 0) r = ['bete', 'La Bête s’en mêle'];
      etat.textContent = r[1]; etat.style.display = r[1] ? '' : 'none'; document.body.setAttribute('data-etat', s.moi ? r[0] : 'regarde');
    }
    function offrir(s) {
      if (!s.offre || s.offre.id !== moi.id) return null;
      var el = h('div.don', {}, h('b', {}, '👑 Tu distribues une pénalité. À qui ?'), h('div.grille', {}, s.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); remplir(el, h('b', {}, j.nom + ' te remercie.')); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
      return el;
    }
    function menu() {
      var s = live.salon, hote = s.hote === moi.id;
      feuille('La partie', h('div', {}, s.regles.length ? [h('b', {}, 'Règles vivantes'), s.regles.map(function (r) { return h('p', {}, h('b', {}, r.nom + '. '), r.texte); })] : h('p', {}, 'Aucune règle inventée pour l’instant.'),
        hote ? ambianceForm(s.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote ? h('button.secondaire', { type: 'button', onclick: function () { fermerFeuille(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { fermerFeuille(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    function lancer(de) { agir({ type: 'de', de: de }); Effets.vibrer(60); }
    function jouerCarte(s, i, c) {
      var C = accueil.cartes[c]; if (['tour', 'intro', 'manche', 'resultat', 'retour', 'evenement'].indexOf(s.phase) < 0) return dire('Attends la fin du défi pour jouer une carte.');
      feuille(C.icone + ' ' + C.nom, h('div', {}, h('p', {}, C.texte), C.cible ? h('div.grille', {}, s.joueurs.filter(function (j) { return j.id !== moi.id; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { fermerFeuille(); agir({ type: 'carte', i: i, cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, 'case ' + j.pos)); })) : h('button.principal', { type: 'button', onclick: function () { fermerFeuille(); agir({ type: 'carte', i: i }); } }, 'Jouer cette carte')));
    }
    function paris(s, d) {
      return h('div', {}, h('p.cote', {}, 'Ton pari ? Deux cases si tu vois juste.'), rang(d.format === 'solo' ? [{ v: 'oui', t: 'Réussite' }, { v: 'non', t: 'Échec' }] : d.participants.map(function (i) { return { v: i, t: Tele.nom(s, i) }; }), d.pari, function (v) { agir({ type: 'pari', v: v }); }, '.paris'));
    }
    function ecouter(texte) { return Voix.possible() ? h('button.lien', { type: 'button', onclick: function () { if (Son.refuse()) return; if (!Son.actif) Son.ouvrir(true); Voix.dire(texte); } }, '🔊 Écouter la consigne') : null; }
    function pret(texte, essai) { return h('button.secondaire.suite', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (essai && Reprise.dit[essai]) Reprise.demander([essai]); agir({ type: 'pret' }); } }, texte || 'Continuer'); } // essai : ce que le mini-jeu demande au téléphone, rendu sans question s'il a déjà été accordé

    // Mode social : la télé porte le texte, les règles et les résultats. Ici, il ne reste que ce qu'on touche et ce qui ne regarde que moi.
    function manetteSeule(s) {
      var d = s.defi, mien = s.actif === moi.id, l = s.resultat && s.resultat.lignes[moi.id];
      if (s.phase === 'tour') return mien ? undefined : Social.leve('Au tour de ' + Tele.nom(s, s.actif));
      if (s.phase === 'de' || s.phase === 'retour') return Social.leve();
      if (s.phase === 'depart') return Social.leve('Les yeux sur la télé');
      if (s.phase === 'evenement' || s.phase === 'regle') return [Social.leve(s.phase === 'regle' ? 'Une nouvelle règle est née' : 'La Bête s’en mêle'), pret()];
      if (s.phase === 'intro') {
        var equipe = d.equipes ? d.equipes[0].indexOf(moi.id) >= 0 ? 0 : 1 : -1, c = joueurDe(s).cote;
        return h('div.annonce-defi.sc-annonce', { style: '--f:' + FAM[d.fam][1] }, h('span.icone', {}, d.icone), h('h1', {}, d.nom), h('p', {}, '📺 La règle est sur la télé.'), equipe >= 0 ? h('p.cote', {}, 'Tu joues pour l’équipe ' + EQUIPES[equipe][0] + '.') : null,
          d.joue && c === 3 && COTES.indexOf(d.fam) >= 0 && d.format === 'tous' ? h('p.cote', {}, 'La Bête ne croit pas en toi : bats ton objectif et tu gagnes une carte.') : null, d.joue ? d.essai ? Essai.monter(d.essai) : null : paris(s, d), pret(d.joue ? 'Prêt' : 'Je regarde', d.joue && d.essai));
      }
      if (s.phase === 'defi' && !d.joue) return Social.leve(d.participants.map(function (i) { return Tele.nom(s, i); }).join(' et ') + (d.participants.length > 1 ? ' jouent' : ' joue'), 'Regarde et déconcentre.');
      if (s.phase === 'manche' || s.phase === 'resultat') return [l ? h('div.sc-moi', {}, l.place ? h('b.badge' + (l.place < 4 ? '.or' + l.place : ''), {}, l.place === 1 ? '1er' : l.place + 'e') : null, h('p', {}, l.texte)) : null, offrir(s), s.phase === 'manche' ? pret('Manche suivante') : pret()];
      if (s.phase === 'mutation') return [h('h2.question', {}, 'Quelle règle voulez-vous ?'), h('div.regles.sc-votes', {}, s.mutation.choix.map(function (r, i) { return h('button.regle', { type: 'button', onclick: function (e) { [].forEach.call(e.currentTarget.parentNode.children, function (x) { x.classList.remove('pris'); }); e.currentTarget.classList.add('pris'); agir({ type: 'vote', c: i }); } }, h('b', {}, (i ? 'B' : 'A') + '. ' + r.nom)); }))];
      return undefined;
    }
    function joueurDe(s) { return s.joueurs.filter(function (j) { return j.id === moi.id; })[0] || {}; }

    function contenu(s) {
      var d = s.defi, mien = s.actif === moi.id, actif = s.joueurs.filter(function (j) { return j.id === s.actif; })[0] || { nom: '?', emoji: '?' };
      if (!s.moi) return h('p.vide', {}, 'Tu regardes la partie.');
      if (Social.actif(s)) { var seule = manetteSeule(s); if (seule !== undefined) return seule; }
      if (s.phase === 'tour') {
        if (!mien) return [h('h2.question', {}, 'Au tour de ' + actif.nom), h('div.centre', {}, h('span.pion.grand', { style: '--c:' + actif.couleur }, actif.emoji))];
        var des = [['sage', 'Sage', '3 ou 4, sans surprise', '🐢'], ['normal', 'Normal', '1 à 6', '🎲'], ['fou', 'Fou', '3, 6, 9 ou 12, mais une fois sur deux : 0, −1, −3 ou −6', '🔥']], boutons = h('div.des');
        var loin = (s.attaques || []).map(function (c) { return c - s.moi.pos; }).filter(function (d) { return d > -7 && d < 13; }).sort(function (a, b) { return a - b; });
        des.forEach(function (x) { boutons.appendChild(h('button.de-choix', { type: 'button', onclick: function () { lancer(x[0]); } }, h('span.gros', {}, x[3]), h('b', {}, x[1]), h('small', {}, x[2]))); });
        if (Capteurs.actif) Capteurs.secousse = function () { Capteurs.secousse = null; lancer(deChoisi); };
        return [h('h2.question', {}, 'À toi ! Quel dé ?'), loin.length && !Social.actif(s) ? h('p.griffes', {}, h('span', {}, '🐾'), h('span', {}, h('b', {}, 'La Bête a griffé ' + (loin.length > 1 ? 'des cases' : 'une case') + ' : '), loin.map(function (d) { return d > 0 ? '+' + d : '−' + -d; }).join(', ') + '. Tombe dessus et tu l’affrontes seul.')) : null, boutons, Capteurs.actif ? h('p.attente', {}, 'Ou secoue le téléphone pour lancer le dé normal.') : null];
      }
      if (s.phase === 'de') return [h('div.gros-de', {}, (s.lance.deplacement < 0 ? '−' : '') + s.lance.valeur), h('h2.question', {}, !s.lance.valeur ? 'Zéro. La Bête ricane.' : (mien ? 'Tu ' + (s.lance.deplacement < 0 ? 'recules' : 'avances') : actif.nom + (s.lance.deplacement < 0 ? ' recule' : ' avance')) + ' de ' + Math.abs(s.lance.deplacement)), s.piege ? h('p.griffes', {}, h('span', {}, '🐾'), h('b', {}, (s.piege === moi.id ? 'Tu es' : actif.nom + ' est') + ' dans les griffes de la Bête !')) : null, Tele.evenements(s)];
      if (s.phase === 'intro') {
        var c = s.joueurs.filter(function (j) { return j.id === moi.id; })[0].cote, equipe = d.equipes ? d.equipes[0].indexOf(moi.id) >= 0 ? 0 : 1 : -1;
        return h('div.annonce-defi' + (d.piege ? '.piege' : ''), { style: '--f:' + FAM[d.fam][1] }, Tele.etiquetteType(d), h('span.icone', {}, d.icone), h('h1', {}, d.nom), d.participants.length < s.joueurs.length || d.equipes || d.fam === 'bluff' ? Tele.affiche(s) : null, EpreuvesJeu.demo(d.fam), h('p', {}, d.consigne), d.enjeu ? h('p.enjeu', {}, d.enjeu) : null, equipe >= 0 ? h('p.cote', {}, 'Tu joues pour l’équipe ' + EQUIPES[equipe][0] + '.') : null,
          d.joue && COTES.indexOf(d.fam) >= 0 && d.format === 'tous' ? h('p.cote', {}, c === 3 ? 'La Bête ne croit pas en toi : bats ton objectif et tu gagnes une carte.' : c === 1 ? 'La Bête te voit gagner.' : 'La Bête hésite sur ton cas.') : null, d.total > 1 ? h('p', {}, 'En ' + d.total + ' manches') : null, d.joue ? d.essai ? Essai.monter(d.essai) : null : paris(s, d), pret(d.joue ? 'Prêt' : 'Je regarde', d.joue && d.essai), ecouter(d.nom + '. ' + d.consigne + ' ' + (d.enjeu || '')));
      }
      if (s.phase === 'depart') return Tele.decompte(s);
      if (s.phase === 'retour') return [h('h2.question', {}, 'Retour au plateau'), h('ul.trajets', {}, s.joueurs.slice().sort(function (a, b) { return b.pos - a.pos; }).map(function (j) { var t = (s.resultat.lignes[j.id] || {}).total || 0; return h('li' + (j.id === moi.id ? '.toi' : ''), {}, jetonJoueur(j), h('b', {}, j.nom), h('span', {}, 'case ' + j.pos), h('span.puce' + (t > 0 ? '.plus' : t < 0 ? '.moins' : ''), {}, t > 0 ? '+' + t : t < 0 ? '−' + -t : '=')); }))];
      if (s.phase === 'defi') {
        var acteurs = d.participants.map(function (i) { return Tele.nom(s, i); }).join(' et ');
        if (!d.joue) return [h('div.centre.gros', {}, d.icone), h('h2.question', {}, acteurs + (d.participants.length > 1 ? ' jouent' : ' joue')), h('p.attente', {}, d.pari ? 'Tu as parié ' + (d.pari === 'oui' ? 'sur la réussite.' : d.pari === 'non' ? 'sur l’échec.' : 'sur ' + Tele.nom(s, d.pari) + '.') : 'Regarde et déconcentre.')];
        if (d.rep && !(d.fam === 'gage' || d.fam === 'bluff')) return Social.manette(s) ? Social.leve(d.geste ? 'Terminé' : 'Réponse envoyée') : h('p.attente', {}, (d.geste ? 'Terminé.' : 'Réponse envoyée.') + ' On attend les autres.');
        // Page rechargée en plein mini-jeu : on reprend là où en est la table, sans temps en plus.
        var ecoule = d.chrono && s.reste !== null ? d.public.secondes - s.reste / 1000 : 0; d.deja = ecoule > 0.7 ? ecoule : 0;
        manette = Manettes[d.fam](d, function (rep) { agir({ type: 'reponse', rep: rep }); }, s);
        return h('div.manette' + (Social.manette(s) ? '.commande' : '') + (s.moi.brouillard ? '.brouillard' : ''), {}, d.total > 1 ? h('p.manche', {}, 'Manche ' + d.manche + ' sur ' + d.total + (d.monte ? ' 🔥' : '')) : null, d.direct ? h('div.regle-directe', { style: '--f:' + FAM[d.fam][1] }, h('b', {}, d.icone + ' ' + d.nom), h('span', {}, d.consigne)) : null, manette.el);
      }
      if (s.phase === 'manche') return [h('p.categorie', {}, 'Manche ' + d.manche + ' sur ' + d.total), h('h2.question', {}, s.resultat.titre), d.monte ? h('p.monte', {}, '🔥 Manche ' + (d.manche + 1) + ', plus dure. ' + d.monte) : null, Tele.rappels(s), Tele.corrige(s), Tele.lignes(s), pret('Manche suivante')];
      if (s.phase === 'evenement') return [h('div.centre.icone-geante', {}, s.evt.icone), h('h1', {}, s.evt.nom), h('p.centre', {}, s.evt.texte), Tele.evenements(s), pret()];
      if (s.phase === 'resultat') return [h('h2.question', {}, s.resultat.titre), offrir(s), Tele.rappels(s), Tele.corrige(s) || (d.fam === 'bluff' || d.fam === 'gobelets' || d.fam === 'moutons' ? Tele.revele(s) : null), Tele.lignes(s), Tele.evenements(s), pret()];
      if (s.phase === 'mutation') return [h('p.categorie', {}, s.mutation.ia ? 'Mutation inventée par l’IA' : 'La Bête mute'), h('h2.question', {}, s.mutation.observation), h('div.regles', {}, s.mutation.choix.map(function (r, i) { return h('button.regle', { type: 'button', onclick: function (e) { [].forEach.call(e.currentTarget.parentNode.children, function (x) { x.classList.remove('pris'); }); e.currentTarget.classList.add('pris'); agir({ type: 'vote', c: i }); } }, h('b', {}, r.nom), h('span', {}, r.texte)); }))];
      if (s.phase === 'regle') return [h('div.monstre', { svg: dessinerBete(Tele.corps(s, live.bete)) }), h('p.categorie', {}, 'Nouvelle règle'), h('h1', {}, s.nouvelle.regle.nom), h('p.centre', {}, s.nouvelle.regle.texte), Tele.poussee(s), pret()];
      if (s.phase === 'fin') return [Tele.podium(s), s.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')];
      return null;
    }
    function nettoyer() { if (manette && manette.fin) manette.fin(); manette = null; Capteurs.secousse = null; }
    return { el: h('main.jeu-tel', {}, h('header.barre', {}, piste, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), etat, dit, corps, main), fin: function () { nettoyer(); fermerFeuille(); if (attente) clearTimeout(attente.m); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      direct: function (id, v) { if (manette && manette.direct) manette.direct(id, v); },
      maj: function (s) {
        remplir(piste, s.joueurs.slice().sort(function (a, b) { return b.pos - a.pos; }).map(function (j) { return h('span.coureur' + (j.id === moi.id ? '.moi' : '') + (j.connecte ? '' : '.absent') + (j.repondu && s.phase === 'defi' ? '.ok' : ''), {}, jetonJoueur(j), h('b', {}, j.pos), j.bouclier ? '🛡️' : null, s.options.alcool && j.gorgees ? h('small.compte-verres', {}, '🍺' + j.gorgees) : null, j.fois > 1 ? h('small.fois', {}, '×' + j.fois) : null); }), h('small', {}, 'sur ' + s.nbCases));
        dit.textContent = s.pause ? 'Pause' : ['tour', 'de', 'resultat'].indexOf(s.phase) >= 0 ? s.parole : ''; dit.style.display = dit.textContent ? '' : 'none';
        // Pendant un mini-jeu, passer d'un mode à l'autre ne recommence rien : la manette montre ou cache seulement ce qui est sur la télé.
        var k = s.cle + s.phase + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase !== 'defi' && Social.actif(s) ? 'S' : ''), m = corps.querySelector('.manette');
        if (m && k === cle) m.classList.toggle('commande', Social.manette(s));
        if (k !== cle) { nettoyer(); cle = k; remplir(corps, contenu(s)); window.scrollTo(0, 0); if (s.phase === 'tour' && s.actif === moi.id) Effets.vibrer([80, 60, 80]); }
        else if (manette && manette.maj && s.defi) manette.maj(s.defi);
        situer(s); if (s.moi) trinquer(s);
        document.body.classList.toggle('en-defi', s.phase === 'defi');
        remplir(main, s.moi && s.phase !== 'fin' ? s.moi.cartes.map(function (c, i) { var C = accueil.cartes[c]; return h('button.carte', { type: 'button', onclick: function () { jouerCarte(s, i, c); } }, h('span.gros', {}, C.icone), h('small', {}, C.nom)); }) : null);
      } };
  }

  // ---------- réglages du PC ----------
  function ecranHote() {
    var el = h('main.simple.hote', {}, h('p', {}, 'Chargement…'));
    function poster(b) { return api('/api/hote', b).then(voir).catch(function (e) { dire(e.message); }); }
    function voir(x) {
      var r = x.ia.reglages, u = accueil.urls, cl = h('input', { type: 'checkbox', checked: r.claude }), lo = h('input', { type: 'checkbox', checked: r.local }), url = h('input', { value: r.url, placeholder: 'Détection automatique (Ollama, LM Studio, llama.cpp)', 'aria-label': 'Adresse du modèle local' }), mod = h('input', { value: r.modeleLocal, placeholder: x.ia.local ? x.ia.local.modele : 'Premier modèle Qwen trouvé', 'aria-label': 'Nom du modèle local' }), modele = r.modele, ra = x.atelier.reglages, at = h('input', { type: 'checkbox', checked: ra.actif }), nb = h('input', { value: ra.parJour, inputmode: 'numeric', 'aria-label': 'Fabrications par jour' }), ens = h('input', { value: ra.ensemble, inputmode: 'numeric', 'aria-label': 'Fabrications en même temps' });
      // La liste se met à jour seule : redessiner toute la page effacerait les réglages pas encore enregistrés.
      var joueurs = h('div'); listerJoueurs(x.joueurs);
      var voixPC = h('div'); (function voirVoix(v, pareil) {
        if (!pareil) remplir(voixPC, h('p', {}, v.pose.etat === 'prete' ? 'Les dix voix naturelles sont installées. L’hôte choisit la sienne dans chaque partie.' : v.prete ? 'C’est la voix de Windows qui parle.' : 'C’est la voix du navigateur qui parle.'), poseVoix(v.pose));
        if (['prete', 'impossible'].indexOf(v.pose.etat) < 0) setTimeout(function () { if (voixPC.isConnected) api('/api/hote').then(function (y) { voirVoix(y.voix, JSON.stringify(y.voix) === JSON.stringify(v)); }).catch(function () { voirVoix(v, true); }); }, 1500);
      })(x.voix);
      function listerJoueurs(l) {
        remplir(joueurs, l.length ? l.map(function (j) {
          return h('div.ligne-joueur', {}, jetonJoueur(j), h('div', {}, h('b', {}, j.pseudo), h('small', {}, pluriel(j.parties, 'partie') + ', vu ' + quand(j.vu))), h('button.lien', { type: 'button', 'aria-label': 'Supprimer ' + j.pseudo, onclick: function () { confirmer(j); } }, 'Supprimer'));
        }) : h('p.vide', {}, 'Aucun joueur enregistré.'));
      }
      function confirmer(j) {
        feuille('Supprimer ' + j.pseudo + ' ?', h('div', {}, h('p', {}, 'Son profil, son code et tout ce que la Bête a appris de ' + j.pseudo + ' seront effacés pour toujours.'), h('p', {}, 'Les parties déjà jouées restent dans l’historique, avec son nom.'),
          h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: fermerFeuille }, 'Annuler'), h('button.principal', { type: 'button', onclick: function (e) {
            e.currentTarget.disabled = true; api('/api/hote', { supprimer: j.id }).then(function (y) { fermerFeuille(); listerJoueurs(y.joueurs); dire(j.pseudo + ' est supprimé de LAIP.'); }).catch(function (er) { fermerFeuille(); dire(er.message); });
          } }, 'Supprimer définitivement'))));
      }
      function propose(j) { return j.publie && j.promotion && j.promotion.etat === 'demande' ? 1 : 0; }
      // Un jeu de l'atelier, et ce que l'hôte en décide : avec les jeux de LAIP, ou avec les créations.
      function ligneCree(j) {
        function decider(oui, texte, sorte) { return h('button.' + sorte, { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; api('/api/hote', { promouvoir: j.id, oui: oui }).then(function (y) { voir(y); dire(oui ? j.nom + ' est maintenant avec les jeux de LAIP.' : j.standard ? j.nom + ' est de retour avec les créations.' : 'Proposition refusée.'); }).catch(function (er) { dire(er.message); }); } }, texte); }
        return h('div.ligne-joueur.ligne-cree' + (propose(j) ? '.a-decider' : ''), {}, h('span.gros', {}, j.icone || '✨'), h('div', {}, h('b', {}, j.nom || 'Nouveau jeu'), h('small', {}, 'par ' + j.createur.pseudo + (propose(j) ? ', proposé par ' + j.promotion.par : j.standard ? ', avec les jeux de LAIP' : j.publie ? ', publié' : ', pas encore publié'))),
          propose(j) ? h('div.rang', {}, decider(false, 'Refuser', 'secondaire'), decider(true, 'Accepter', 'principal')) : j.standard ? decider(false, 'Remettre avec les créations', 'lien') : j.publie ? decider(true, 'Mettre avec les jeux de LAIP', 'lien') : h('span'));
      }
      function ia() { return { claude: cl.checked, local: lo.checked, modele: modele, url: url.value, modeleLocal: mod.value }; }
      function etat(m) { var e = x.ia.etat[m]; return h('p.etat' + (e.ok === true ? '.oui' : e.ok === false ? '.non' : ''), {}, e.detail); }
      function test(m, nom) { return h('button.secondaire', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; e.currentTarget.textContent = 'La Bête réfléchit…'; poster({ ia: ia(), tester: m }); } }, 'Tester ' + nom); }
      remplir(el, h('h1', {}, 'Réglages du PC'), h('h2', {}, 'Réseau'), h('p', {}, 'Les téléphones ouvrent ', h('b', {}, 'http://' + x.ip + ':' + x.ports.http), '. Si le QR code ne mène nulle part, essaie une autre adresse.'),
        rang(x.reseau.map(function (n) { return { v: n.ip, t: n.nom + ' · ' + n.ip }; }), x.ip, function (v) { poster({ ip: v }).then(charger); }),
        h('h2', {}, 'Joueurs'), joueurs,
        h('h2', {}, 'La Bête'), h('p', {}, x.bete.nomStade + ', stade ' + (x.bete.stade + 1) + ' sur ' + x.bete.stades + '. Elle grandit vite au début, puis de moins en moins vite.' + (x.bete.suivant ? ' Prochain stade : ' + x.bete.suivant + ', ' + Math.floor(x.bete.avance * 100) + ' % du chemin fait.' : '')),
        h('div.rang', {}, h('button.secondaire', { type: 'button', disabled: x.bete.generation < 2, onclick: rajeunir }, 'La remettre bébé'), x.bete.avant ? h('button.secondaire', { type: 'button', onclick: function () { poster({ ancienCorps: true }); } }, 'Lui rendre son ancien corps') : null),
        h('h2', {}, 'Voix'), voixPC,
        h('h2', {}, 'Claude, avec ton abonnement'), h('label.case-a-cocher', {}, cl, ' Invente les règles et les questions de culture'), h('p', {}, x.ia.claudeTrouve ? 'Claude Code est installé sur ce PC. LAIP utilise le compte déjà connecté et les limites de ton abonnement.' : 'La commande « claude » est introuvable. Installe Claude Code, lance « claude » une fois dans un terminal pour te connecter, puis reviens ici.'),
        rang([{ v: 'haiku', t: 'Haiku, léger' }, { v: 'sonnet', t: 'Sonnet, équilibré' }, { v: 'opus', t: 'Opus, inventif' }], modele, function (v) { modele = v; }), etat('claude'), test('claude', 'Claude'),
        h('h2', {}, 'Modèle local, sur ta carte graphique'), h('label.case-a-cocher', {}, lo, ' Invente les votes, les gages et le mot de la fin'), h('label', {}, 'Adresse', url), h('label', {}, 'Nom du modèle', mod), x.ia.local ? h('p', {}, 'Modèles trouvés : ' + x.ia.local.noms.join(', ')) : null, etat('local'), test('local', 'le modèle local'),
        h('h2', {}, 'Atelier de création'), h('label.case-a-cocher', {}, at, ' Les joueurs peuvent créer des jeux avec Claude'), h('label', {}, 'Modèle de Claude pour programmer'), rang([{ v: 'sonnet', t: 'Sonnet, plus léger' }, { v: 'opus', t: 'Opus, conseillé' }, { v: 'fable', t: 'Fable, le plus fort' }], ra.modele, function (v) { ra.modele = v; }), h('label', {}, 'Fabrications par jour, au plus', nb), h('label', {}, 'Jeux fabriqués en même temps, de 1 à 5', ens),
        h('p', {}, x.atelier.aujourdhui + ' aujourd’hui. Chacune demande plusieurs longues réponses à Claude et compte dans les limites de ton abonnement. ' + (x.atelier.navigateur ? 'Edge ou Chrome contrôle les écrans de chaque jeu.' : 'Aucun navigateur trouvé pour contrôler les écrans.')),
        h('h3', {}, 'Jeux créés ici'), h('p', {}, 'Un jeu accepté rejoint les jeux de LAIP dans le hall, pour tout le monde. Tu peux le remettre avec les créations quand tu veux.'), x.atelier.jeux.slice().sort(function (a, b) { return propose(b) - propose(a) || !!b.standard - !!a.standard || !!b.publie - !!a.publie; }).map(ligneCree),
        x.maj ? h('div.bandeau-maj', {}, 'LAIP ' + x.maj + ' est prête.', h('button', { type: 'button', onclick: redemarrer }, 'Redémarrer')) : null,
        h('p.note', {}, 'Si l’un des deux ne répond pas, l’autre prend le relais, sauf pour les questions de culture. Sans aucun des deux, le jeu reste complet, avec sa réserve de questions et ses règles inventées par le moteur.'),
        h('button.principal', { type: 'button', onclick: function () { poster({ ia: ia(), atelier: { actif: at.checked, modele: ra.modele, parJour: nb.value, ensemble: ens.value } }).then(function () { dire('Enregistré.'); }); } }, 'Enregistrer'), h('p', {}, h('a', { href: '/' }, 'Retour à l’accueil')),
        h('h2', {}, 'Fin de soirée'), h('p', {}, 'Arrêter LAIP coupe la page de tout le monde. Une partie en cours est enregistrée. Pour rejouer, relance LAIP sur ce PC.'), h('button.secondaire', { type: 'button', onclick: eteindre }, 'Arrêter LAIP'));
    }
    function rajeunir() {
      feuille('Remettre la Bête bébé ?', h('div', {}, h('p', {}, 'Son corps repart de zéro. Les joueurs, l’historique, les scores et tout ce qu’elle a appris de vous restent. Son ancien corps est gardé : tu pourras le lui rendre.'),
        h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: fermerFeuille }, 'Annuler'), h('button.principal', { type: 'button', onclick: function () { fermerFeuille(); poster({ renaitre: true }); } }, 'La remettre bébé'))));
    }
    function eteindre() {
      feuille('Arrêter LAIP ?', h('div', {}, h('p', {}, live && live.salons.some(function (s) { return s.phase !== 'attente' && s.phase !== 'fin'; }) ? 'Une partie est en cours, elle s’arrêtera là.' : 'Plus personne ne pourra jouer avant le prochain lancement.'),
        h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: fermerFeuille }, 'Annuler'), h('button.principal', { type: 'button', onclick: function () {
          api('/api/arreter', {}).then(function () { fermerFeuille(); window.LAIP_reconnecter = function () {}; flux.close(); remplir(el, h('h1', {}, 'LAIP est arrêté'), h('p', {}, 'Tu peux fermer cette page. Pour rejouer, relance LAIP.')); }).catch(function (e) { fermerFeuille(); dire(e.message); });
        } }, 'Arrêter'))));
    }
    api('/api/hote').then(voir).catch(function (e) { remplir(el, h('h1', {}, 'Réglages du PC'), h('p', {}, e.message)); });
    return { el: el };
  }

  // ---------- démarrage ----------
  function veiller() { if (moi || page === '/tv') Eveil.garder(); }
  ['touchend', 'click'].forEach(function (t) { document.addEventListener(t, veiller, true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { veiller(); if (!flux || flux.readyState === 2 || Date.now() - nouvelles > 9000) { nouvelles = Date.now(); connecter(); } } });
  // Les navigateurs n'autorisent le son qu'après un geste : le premier toucher de l'hôte suffit.
  // Chaque téléphone peut crier, même s'il ne joue pas la musique : le premier toucher ouvre le son, dès le hall si une partie attend, donc aussi quand on touche « Rejoindre ».
  function ouvrirCris() { if (moi && live && (live.salon || live.salons.length) && (Effets.prefs.cris || sonore())) Son.debloquer(); }
  if (page === '/') ['touchend', 'click'].forEach(function (t) { document.addEventListener(t, ouvrirCris, true); });
  // Une page rechargée en pleine soirée retrouve, dans tous les jeux, les gestes que le joueur avait accordés. Si l'iPhone veut un doigt, le jeu les redemandera.
  // Sur Android, rien à demander : les capteurs s'ouvrent dès l'arrivée, sauf pour qui a dit préférer le doigt.
  if (page === '/' && Capteurs.libre()) { if (Reprise.dit.mouvement !== false) Capteurs.brancher(); } else if (page === '/' && Reprise.dit.mouvement) Capteurs.demander().catch(function () { /* il veut un doigt */ });
  if (page !== '/tv') document.addEventListener('click', function () {
    if (Son.actif || Son.coupe || !live || !live.salon || !moi || live.salon.hote !== moi.id || live.teles) return;
    Son.ouvrir(true); if (Voix.possible()) speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); Ambiance.suivre(live.salon);
  });
  // En plein écran, la souris immobile disparaît après 2,5 secondes, et revient dès qu'elle bouge.
  var cachee = null, ici = '';
  function souris(e) {
    if (e && e.type === 'mousemove') { var o = e.screenX + ' ' + e.screenY; if (o === ici) return; ici = o; } // un changement d'écran sous la souris n'est pas un mouvement
    document.body.classList.remove('sans-souris'); clearTimeout(cachee); cachee = setTimeout(function () { if (page === '/tv' || window.innerHeight >= screen.height - 1) document.body.classList.add('sans-souris'); }, 2500);
  }
  ['mousemove', 'mousedown'].forEach(function (t) { document.addEventListener(t, souris); }); souris();
  if (page === '/tv') { var reveiller = function () { if (!Son.actif) { Son.ouvrir(); document.body.classList.remove('muet'); if (live) { Ambiance.cle = null; Ambiance.suivre(live.salon); } } var d = document; try { d = window.top.document; } catch (e) { /* ailleurs */ } if (d.documentElement.requestFullscreen && !d.fullscreenElement) d.documentElement.requestFullscreen().catch(function () {}); }; document.addEventListener('click', reveiller); document.addEventListener('keydown', reveiller); document.body.classList.add('muet');
    // Certains navigateurs autorisent le son d'emblée sur un site déjà utilisé : autant en profiter.
    Son.ouvrir(true); setTimeout(function () { if (Son.ctx && Son.ctx.state === 'running') { Son.actif = true; document.body.classList.remove('muet'); Ambiance.cle = null; if (live) Ambiance.suivre(live.salon); } }, 700); Son.actif = false; if (Son.ctx) Son.ctx.onstatechange = function () { Son.actif = Son.ctx.state === 'running'; document.body.classList.toggle('muet', !Son.actif); }; }
  charger().then(function () { versSecurisee(); return Jeton.lire() && page !== '/tv' ? api('/api/moi').then(function (m) { moi = m; veiller(); }).catch(function (e) { if (e.code === 401) Jeton.ecrire(null); }) : null; }).then(connecter).catch(function () { remplir(racine, h('main.simple', {}, h('h1', {}, 'Le PC ne répond pas'), h('p', {}, 'Vérifie que LAIP est lancé et que tu es sur le même Wi-Fi, puis recharge la page.'))); });
})();
