// L'accueil : la tanière de la Bête et ses visiteurs, la barre du bas (Jeux, Atelier, Joueurs), les parties ouvertes toujours sous le pouce,
// et le passage d'une affiche à la salle d'attente. Rien ici ne touche à la télé ni à une partie en cours.
var Accueil = (function () {
  var o = {}, doux = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, bas = null, parties = null, quai = null, fond = null, vues = null;
  function classe(nom, oui) { document.body.classList.toggle(nom, !!oui); }
  function teintes(svg) { // la couleur la plus vive d'une affiche donne son ambiance à la page
    var meilleure = '#2b5549', score = 0; (svg.match(/#[0-9a-f]{6}\b/gi) || []).slice(0, 60).forEach(function (c) {
      var r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5), 16), M = Math.max(r, g, b), k = (M - Math.min(r, g, b)) * (M > 90 ? 1 : 0.4); if (k > score) { score = k; meilleure = c; }
    }); return meilleure;
  }

  // ---------- l'ambiance de la page : elle prend la couleur du jeu qu'on regarde ----------
  function eclairer(c) {
    if (!fond) { fond = h('div.ac-fond', { 'aria-hidden': 'true' }, h('i'), h('i')); document.body.insertBefore(fond, document.body.firstChild); }
    if (fond.c === c) return; fond.c = c; fond.n = fond.n ? 0 : 1; var a = fond.children[fond.n]; a.style.setProperty('--ac', c); a.classList.add('la'); fond.children[1 - fond.n].classList.remove('la');
  }
  // Une carte se lève quand elle entre à l'écran, une seule fois. L'animation part de l'image visible : sans elle, rien ne manque.
  function lever(e) { if (doux || !e.animate || e.leve) return; e.leve = 1; e.animate([{ transform: 'perspective(900px) translateY(46px) rotateX(-14deg) scale(.94)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2, .9, .3, 1)' }); }
  function observer(main) {
    if (!('IntersectionObserver' in window)) return { cartes: function () {}, fin: function () {} };
    var entree = new IntersectionObserver(function (l) { l.forEach(function (x) { if (x.isIntersecting) { entree.unobserve(x.target); lever(x.target); } }); });
    // Dans un rayon, seule la carte du milieu de l'écran compte, pas ses voisines.
    var milieu = new IntersectionObserver(function (l) {
      l.forEach(function (x) { x.target.classList.toggle('ac-centre', x.isIntersecting); if (!x.isIntersecting) return; if (x.target.dataset.coin) situer(x.target.dataset.coin); else if (x.target.teinte) eclairer(x.target.teinte); });
    }, { rootMargin: '-42% -49% -57% -49%' });
    return { cartes: function () {
      entree.disconnect(); milieu.disconnect(); [].forEach.call(main.querySelectorAll('[data-coin]'), function (s) { milieu.observe(s); });
      [].forEach.call(main.querySelectorAll('.carte-notee'), function (c) { if (!c.teinte) { c.teinte = teintes(c.querySelector('.affiche-jeu').innerHTML); c.style.setProperty('--ac', c.teinte); } entree.observe(c); milieu.observe(c); });
    }, fin: function () { entree.disconnect(); milieu.disconnect(); } };
  }

  // ---------- la tanière ----------
  var PLACES = [[27, 0], [73, 0], [11, 0], [89, 0], [19, 1], [81, 1], [35, 1], [65, 1], [4, 1], [96, 1]], TOURS = ['t-toupie', 't-eternue', 'rit', 'rugit'];
  function parole(live, moi) {
    var p = ouvertes(live)[0], a = live.atelier || {}, q = (a.miens || []).filter(function (j) { return j.etat === 'questions'; })[0], n = live.connectes.length;
    if (p && p.phase === 'attente') return p.hote + ' ouvre ' + p.nomJeu + '. Tu viens ?';
    if (p) return 'Ça joue à ' + p.nomJeu + ' en ce moment.';
    if (q) return 'Claude a des questions sur ' + (q.nom || 'ton jeu') + '.';
    return n < 2 ? 'Seul avec moi, ' + moi.pseudo + ' ? Invite du monde.' : 'Vous êtes ' + n + ' dans ma tanière. On joue ?';
  }
  function taniere(entete, live) {
    var bulle = h('p.ac-bulle', { 'aria-live': 'polite' }), gens = h('div.ac-gens'), genes = null, connus = {}, premier = true;
    var bete = h('button.ac-bete', { type: 'button', 'aria-label': 'Chatouiller la Bête', onclick: function () { if (doux) return; bete.className = 'ac-bete'; void bete.offsetWidth; bete.classList.add(TOURS[Math.floor(Math.random() * TOURS.length)]); Effets.vibrer('touche'); } });
    bete.addEventListener('animationend', function (e) { if (e.target === bete) bete.className = 'ac-bete'; });
    var el = h('section.ac-taniere', {}, h('div.ac-decor', { 'aria-hidden': 'true', svg: DECOR }), entete, h('div.ac-scene', {}, bulle, bete, gens));
    // Ses yeux suivent le doigt.
    var pret = false; function regarder(e) {
      if (pret || !el.isConnected || doux) return; pret = true; var t = e.touches ? e.touches[0] : e, x = t.clientX, y = t.clientY;
      requestAnimationFrame(function () { pret = false; var r = bete.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, d = Math.sqrt(dx * dx + dy * dy) || 1, k = Math.min(1, d / 90) * 6; bete.style.setProperty('--rx', (dx / d * k).toFixed(1) + 'px'); bete.style.setProperty('--ry', (dy / d * k).toFixed(1) + 'px'); });
    }
    ['touchstart', 'touchmove', 'mousemove'].forEach(function (n) { window.addEventListener(n, regarder, { passive: true }); });
    return { el: el, fin: function () { ['touchstart', 'touchmove', 'mousemove'].forEach(function (n) { window.removeEventListener(n, regarder); }); }, maj: function (live, moi) {
      var g = JSON.stringify(live.bete); if (g !== genes) { genes = g; bete.innerHTML = dessinerBete(live.bete); }
      var t = parole(live, moi); if (t !== bulle.textContent) { bulle.textContent = t; if (!premier && !doux && bulle.animate) bulle.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 380); }
      var l = live.connectes.filter(function (j) { return j.id === moi.id; }).concat(live.connectes.filter(function (j) { return j.id !== moi.id; })), la = {};
      l.slice(0, PLACES.length).forEach(function (j, i) {
        la[j.id] = 1; var s = j.emoji + j.couleur + j.pseudo, e = connus[j.id];
        if (!e) { e = connus[j.id] = h('button.ac-visiteur', { type: 'button', onclick: function () { o.aller({ type: 'profil', id: j.id }); } }); gens.appendChild(e); if (!doux && e.animate) e.animate([{ transform: 'translateY(-150px) scale(.8, 1.2)', opacity: 0 }, { transform: 'translateY(0) scale(1.2, .8)', opacity: 1, offset: 0.6 }, { transform: 'translateY(-16px)', offset: 0.8 }, { transform: 'none' }], { duration: 620, delay: premier ? 90 * i : 0, fill: 'backwards', easing: 'ease-in' }); }
        if (e.s !== s) { e.s = s; e.setAttribute('aria-label', 'Profil de ' + j.pseudo); remplir(e, jetonJoueur(j), h('small', {}, j.pseudo)); }
        e.style.left = PLACES[i][0] + '%'; e.classList.toggle('derriere', !!PLACES[i][1]);
      });
      Object.keys(connus).forEach(function (id) { if (!la[id]) { connus[id].remove(); delete connus[id]; } });
      gens.classList.toggle('nombreux', l.length > 4); gens.setAttribute('data-plus', l.length > PLACES.length ? '+' + (l.length - PLACES.length) : ''); premier = false;
    } };
  }
  var DECOR = (function () {
    var s = '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="ac-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1a2b"/><stop offset=".6" stop-color="#123f42"/><stop offset="1" stop-color="#1c5a4b"/></linearGradient><radialGradient id="ac-lueur"><stop offset="0" stop-color="#ffb25c" stop-opacity=".75"/><stop offset=".45" stop-color="#ff6a4d" stop-opacity=".28"/><stop offset="1" stop-color="#ff6a4d" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="url(#ac-ciel)"/>', a = 11, R = function () { a = (a * 16807) % 2147483647; return a / 2147483647; }, i;
    for (i = 0; i < 40; i++) s += '<circle cx="' + (R() * 400).toFixed(0) + '" cy="' + (R() * 120).toFixed(0) + '" r="' + (0.5 + R() * 0.9).toFixed(1) + '" fill="#f6efdc" opacity="' + (0.25 + R() * 0.6).toFixed(2) + '"/>';
    s += '<circle class="ac-feu" cx="200" cy="150" r="130" fill="url(#ac-lueur)"/><path d="M0 172 L34 128 L66 160 L104 112 L142 158 L176 148 H226 L262 158 L300 106 L338 156 L368 130 L400 166 V240 H0Z" fill="#0d2b2a"/><path d="M0 200 Q100 176 200 186 T400 196 V240 H0Z" fill="#10231f"/>';
    for (i = 0; i < 9; i++) s += '<circle class="ac-luciole" cx="' + (20 + R() * 360).toFixed(0) + '" cy="' + (110 + R() * 80).toFixed(0) + '" r="1.8" fill="#ffe08a" style="animation-delay:-' + (R() * 7).toFixed(1) + 's"/>';
    return s + '</svg>';
  })();

  // ---------- le coin atelier ----------
  var ETATS = { travail: ['🛠️', 'En fabrication'], file: ['⏳', 'En file d’attente'], questions: ['❓', 'Claude a des questions pour toi'], essai: ['🎮', 'Prêt à essayer'], echec: ['⚠️', 'À reprendre'] };
  function chantiers(a) { var R = { questions: 0, essai: 1, echec: 2, travail: 3, file: 4 }; return (a && a.miens || []).filter(function (j) { return ETATS[j.etat] && !j.publie; }).sort(function (x, y) { return R[x.etat] - R[y.etat]; }); }
  function coinAtelier() {
    var el = h('div.ac-chantiers'), sig = null, tout = false;
    function voir(a) {
      var l = chantiers(a), autres = a && a.autres || [], court = tout ? l : l.slice(0, 4);
      remplir(el, l.length || autres.length ? h('h3', {}, 'En cours') : null, court.map(function (j) {
        return h('button.ac-chantier' + (j.etat === 'travail' ? '.actif' : j.etat === 'questions' || j.etat === 'essai' ? '.appelle' : ''), { type: 'button', onclick: function () { o.aller({ type: 'atelier', id: j.id }); } }, h('span.gros', {}, j.icone || ETATS[j.etat][0]), h('span', {}, h('b', {}, j.nom || 'Nouveau jeu'), h('small', {}, j.etat === 'travail' && j.etape || ETATS[j.etat][1])), h('i', { 'aria-hidden': 'true' }, '›'));
      }), l.length > court.length ? h('button.lien', { type: 'button', onclick: function () { tout = true; voir(a); } }, 'Voir les ' + (l.length - court.length) + ' autres') : null,
        autres.map(function (n) { return h('div.ac-chantier.actif', {}, h('span.gros', {}, '🛠️'), h('span', {}, h('b', {}, n), h('small', {}, 'En fabrication, par un autre joueur'))); }));
    }
    return { el: el, maj: function (a) { var s = JSON.stringify([a && a.miens, a && a.autres]); if (s !== sig) { sig = s; voir(a); } } };
  }

  // ---------- la barre du bas ----------
  var ICONES = {
    jeux: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><g fill="currentColor" stroke="none"><circle cx="8.7" cy="8.7" r="1.5"/><circle cx="15.3" cy="15.3" r="1.5"/><circle cx="12" cy="12" r="1.5"/></g>',
    atelier: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M19 16v5M16.5 18.5h5"/>',
    joueurs: '<circle cx="9" cy="8" r="3.6"/><path d="M2.8 20c0-3.6 2.7-6 6.2-6s6.2 2.4 6.2 6M16 4.8a3.5 3.5 0 0 1 0 6.5M18 14.6c2 .8 3.3 2.7 3.3 5.4"/>',
  }, COINS = [['jeux', 'Jeux'], ['atelier', 'Atelier'], ['joueurs', 'Joueurs']], fige = 0;
  function situer(coin, force) {
    if (!quai || !force && Date.now() < fige) return; var i = COINS.map(function (c) { return c[0]; }).indexOf(coin); quai.style.setProperty('--i', i);
    [].forEach.call(quai.querySelectorAll('button'), function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }
  function descendre(coin) {
    var s = document.querySelector('[data-coin=' + coin + ']'); if (!s) return; fige = Date.now() + 900; situer(coin, true); Effets.vibrer('touche');
    var y = coin === 'jeux' ? 0 : s.getBoundingClientRect().top + window.scrollY - 14; window.scrollTo({ top: y, behavior: doux ? 'auto' : 'smooth' });
    if (!doux && s.animate && coin !== 'jeux') s.animate([{ opacity: 0.35, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 180, easing: 'ease-out', fill: 'backwards' });
  }
  function batir() {
    if (bas) return; parties = h('div.ac-parties', { role: 'region', 'aria-label': 'Parties ouvertes', onpointerdown: function () { parties.classList.add('aimante'); } });
    quai = h('nav.ac-quai', { 'aria-label': 'Accueil' }, h('i.ac-curseur'), COINS.map(function (c) { return h('button', { type: 'button', onclick: function () { descendre(c[0]); } }, h('span', { svg: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONES[c[0]] + '</svg>' }), h('b', {}, c[1]), h('em')); }));
    bas = h('div.ac-bas', {}, parties, quai); document.body.appendChild(bas); situer('jeux', true);
    function ecrit(e) { return e.target.matches && e.target.matches('textarea, input:not([type=checkbox]):not([type=range])'); } // le clavier est ouvert : la place est pour lui
    document.addEventListener('focusin', function (e) { classe('ac-ecrit', ecrit(e)); }); document.addEventListener('focusout', function () { classe('ac-ecrit', false); });
  }

  // ---------- les parties ouvertes ----------
  function ouvertes(live) { return live.salons.filter(function (s) { return s.phase !== 'fin'; }).sort(function (a, b) { return (b.phase === 'attente') - (a.phase === 'attente') || (b.creeA || 0) - (a.creeA || 0); }); }
  function carte(s) {
    var titre = h('b'), qui = h('small'), gens = h('span.ac-table'), va = h('span.ac-va'), image = h('div.affiche-jeu'), e = h('button.ac-partie', { type: 'button', onclick: function () { if (e.disabled) return; partir(image); o.agir({ type: 'rejoindre', salon: s.id }); } }, image, h('span.ac-texte', {}, qui, titre, gens), va), jeu = null, sig = null, vus = 0;
    e.maj = function (x) {
      if (jeu !== x.jeu + x.nomJeu) { jeu = x.jeu + x.nomJeu; image.innerHTML = o.affiche(x); e.style.setProperty('--ac', teintes(image.innerHTML)); titre.textContent = x.nomJeu; }
      var k = JSON.stringify([x.phase === 'attente', x.hote, x.joueurs, x.ouverte, x.ambiance]); if (k === sig) return; sig = k; var attend = x.phase === 'attente', libre = x.ouverte !== false;
      e.classList.toggle('attend', attend && libre); e.disabled = !libre; qui.textContent = (attend ? x.hote + ' t’attend' : 'En pleine partie') + (x.ambiance === 2 ? ' · +18' : ''); va.textContent = !libre ? attend ? 'Complet' : 'Déjà lancée' : attend ? 'Rejoindre' : 'Entrer en route';
      remplir(gens, x.joueurs.slice(0, 7).map(function (j, i) { return h('i' + (vus && i >= vus ? '.arrive' : ''), {}, j.emoji); }), x.joueurs.length > 7 ? '+' + (x.joueurs.length - 7) : null); vus = x.joueurs.length;
    }; e.maj(s); return e;
  }
  function suivreParties(live, moi) {
    var l = live && moi && !live.salon ? ouvertes(live) : [], la = {}, premier = !vues, arrivee = false; if (live && moi) vues = vues || {};
    l.forEach(function (s, i) {
      la[s.id] = 1; var e = [].filter.call(parties.children, function (x) { return x.salon === s.id; })[0]; if (e) e.maj(s); else { e = carte(s); e.salon = s.id; }
      if (parties.children[i] !== e) parties.insertBefore(e, parties.children[i] || null);
      // Une partie vient de s'ouvrir : sa carte se déploie quelques secondes, puis se range en restant là.
      if (!vues[s.id]) { vues[s.id] = 1; if (!premier && s.phase === 'attente') { arrivee = true; e.classList.add('neuve'); Effets.vibrer([60, 50, 60]); Son.jouer([[659, 0], [988, 0.11]]); setTimeout(function () { e.classList.remove('neuve'); }, 6000); } }
    });
    [].slice.call(parties.children).forEach(function (e) { if (!la[e.salon]) e.remove(); });
    parties.classList.toggle('plusieurs', l.length > 1); if (arrivee) { parties.classList.remove('aimante'); parties.scrollLeft = 0; } // aimantée, la rangée garderait l'ancienne sous les yeux
    classe('ac-avec-partie', l.length); return l.length;
  }
  // Appelé à chaque nouvelle du PC, quel que soit l'écran. visible : on est identifié et hors partie. dansHall : la barre du bas a un sens.
  function suivre(live, moi, visible, dansHall) {
    if (!visible && !bas) return; batir(); suivreParties(visible ? live : null, visible ? moi : null); classe('ac-avec-quai', visible && dansHall);
    bas.style.display = visible ? '' : 'none'; quai.style.display = dansHall ? '' : 'none'; if (fond) fond.style.display = visible && dansHall ? '' : 'none'; if (!visible || !dansHall) return;
    var l = chantiers(live.atelier), appels = l.filter(function (j) { return j.etat === 'questions' || j.etat === 'essai'; }).length, travaille = !!(live.atelier && live.atelier.travail), m = quai.querySelectorAll('em');
    m[1].textContent = appels || ''; m[1].className = appels ? 'nombre' : travaille ? 'tourne' : ''; m[2].textContent = live.connectes.length; m[2].className = live.connectes.length > 1 ? 'nombre calme' : '';
  }

  // ---------- de l'affiche à la salle d'attente ----------
  // L'affiche touchée grandit, la page s'éteint derrière, puis elle se pose à sa place dans l'écran suivant. En cas de refus du PC, tout revient.
  var vol = null;
  function poser(e, r) { e.style.left = r.left + 'px'; e.style.top = r.top + 'px'; e.style.width = r.width + 'px'; e.style.height = r.height + 'px'; }
  function vers(r, c) { return 'translate(' + (c.left - r.left) + 'px, ' + (c.top - r.top) + 'px) scale(' + c.width / r.width + ', ' + c.height / r.height + ')'; }
  function partir(affiche) {
    if (doux || !affiche || !affiche.animate || typeof Droit !== 'undefined' && Droit.sens) return; if (vol) finir();
    // Une affiche garde ses proportions : celle d'une carte de partie, rognée, reprend sa forme entière autour de son milieu.
    var b = affiche.getBoundingClientRect(), k = b.width * 150 / 320, r = { left: b.left, top: b.top + (b.height - k) / 2, width: b.width, height: k }, l = Math.min(window.innerWidth - 24, 560), t = l * 150 / 320, c = { left: (window.innerWidth - l) / 2, top: (window.innerHeight - t) / 2 - 30, width: l, height: t };
    var e = h('div.ac-vol', { 'aria-hidden': 'true', svg: affiche.innerHTML }), v = h('div.ac-nuit', { 'aria-hidden': 'true' }); v.style.setProperty('--ac', teintes(affiche.innerHTML)); poser(e, r); document.body.appendChild(v); document.body.appendChild(e);
    v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); vol = { e: e, v: v, r: r, c: c, m: setTimeout(finir, 2500), pret: false };
    var moment = vol, a = e.animate([{ transform: 'none' }, { transform: vers(r, c) }], { duration: 340, easing: 'cubic-bezier(.3, 1.25, .5, 1)', fill: 'forwards' }); a.onfinish = function () { moment.pret = true; if (moment.suite) moment.suite(); };
  }
  function finir() { if (!vol) return; var w = vol; vol = null; clearTimeout(w.m); var a = w.v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }); w.e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); a.onfinish = function () { w.v.remove(); w.e.remove(); }; }
  // Le nouvel écran est monté. S'il a une grande affiche, la nôtre s'y pose ; sinon, elle s'efface.
  function arriver(racine) {
    if (!vol) return; var w = vol; function suite() {
      if (vol !== w) return; var g = racine.querySelector('.affiche-jeu.grande'), d = g && g.getBoundingClientRect(); if (!d || !d.width) return finir();
      vol = null; clearTimeout(w.m); w.v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
      w.e.animate([{ transform: vers(w.r, w.c) }, { transform: vers(w.r, d) }], { duration: 440, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).onfinish = function () { w.v.remove(); w.e.remove(); };
    } if (w.pret) suite(); else w.suite = suite;
  }
  function refuser() { if (vol) finir(); }

  return { brancher: function (x) { o = x; }, taniere: taniere, coinAtelier: coinAtelier, observer: observer, suivre: suivre, situer: situer, partir: partir, arriver: arriver, refuser: refuser };
})();
