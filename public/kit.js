// La boîte à outils des jeux créés dans l'atelier. Elle tourne dans un cadre isolé, sans accès à LAIP ni au réseau :
// elle reçoit la vue du jeu, appelle ecran(vue, kit) et renvoie les actions du joueur. Le DOM est mis à jour sans être recréé.
var KIT = (function () {
  'use strict';
  var parent0 = window.parent, racine = document.getElementById('jeu'), fixes = {}, vus = {}, doux = {}, essai = false, vue = null, rendu = null, presse = 0, enAttente = null, actions = [], erreurs = {}, sonde = [], muet = false;
  function dire(m) { parent0.postMessage(m, '*'); }
  function plainte(ou, e) { var t = ou + ' : ' + (e && e.message || e) + (e && e.stack ? ' ' + String(e.stack).split('\n').slice(1, 3).join(' ').replace(/about:srcdoc/g, '').slice(0, 160) : ''); if (erreurs[t]) return; erreurs[t] = 1; dire({ type: 'erreur', texte: t.slice(0, 500) }); }
  window.addEventListener('error', function (e) { plainte('écran', e.error || e.message); });

  // ---------- éléments ----------
  function relais(e) { var f = this._on && this._on[e.type]; if (f) try { f.call(this, e); } catch (x) { plainte('geste', x); } }
  function ecouter(e, type, f) { if (!e._on) e._on = {}; if (!(type in e._on)) e.addEventListener(type, relais); e._on[type] = f; }
  function h(sel, attrs) {
    var m = String(sel).split('.'), e, i, k, svg = /^(svg|path|circle|rect|line|g|text|polygon|polyline|ellipse|defs|linearGradient|radialGradient|stop|tspan)$/.test(m[0]);
    e = svg ? document.createElementNS('http://www.w3.org/2000/svg', m[0]) : document.createElement(/^(script|iframe|object|embed|link|meta|base|form|a)$/i.test(m[0]) ? 'div' : m[0] || 'div');
    if (m.length > 1) e.setAttribute('class', m.slice(1).filter(Boolean).join(' '));
    if (attrs && (attrs.nodeType || typeof attrs !== 'object' || Array.isArray(attrs))) { ajouter(e, attrs); attrs = null; }
    for (k in attrs || {}) {
      var v = attrs[k]; if (v === null || v === undefined || v === false) continue;
      if (k.slice(0, 2) === 'on') { if (typeof v === 'function') ecouter(e, k.slice(2).toLowerCase(), v); }
      else if (k === 'style') { if (typeof v === 'object') for (var s in v) { if (s.indexOf('-') >= 0) e.style.setProperty(s, v[s]); else e.style[s] = v[s]; } else e.style.cssText = v; }
      else if (k === 'class' || k === 'className') e.setAttribute('class', ((e.getAttribute('class') || '') + ' ' + v).trim());
      else if (k === 'cle' || k === 'key') e._cle = String(v);
      else if (!/^(src|href|srcdoc|action|innerHTML)$/i.test(k)) e.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) ajouter(e, arguments[i]);
    return e;
  }
  function ajouter(e, c) {
    if (c === null || c === undefined || c === false || c === true) return;
    if (Array.isArray(c)) c.forEach(function (x) { ajouter(e, x); }); else e.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  // Un élément fixe (toile, champ, manche) garde sa place et son état d'un rendu à l'autre.
  function fixe(cle, creer) { var f = fixes[cle] || (fixes[cle] = creer()); f._estFixe = true; var p = document.createElement('i'); p._fixe = f; return p; }

  // ---------- mise à jour sans tout recréer ----------
  function resoudre(n) { if (n._fixe) return n._fixe; [].slice.call(n.childNodes).forEach(function (c) { var r = resoudre(c); if (r !== c) n.replaceChild(r, c); }); return n; }
  function semblables(a, b) { return a.nodeType === b.nodeType && a.nodeName === b.nodeName && a._cle === b._cle && !a._estFixe; }
  function fondre(vieux, neuf) {
    if (vieux.nodeType === 3) { if (vieux.data !== neuf.data) vieux.data = neuf.data; return; }
    var i, a = neuf.attributes, b = vieux.attributes;
    for (i = 0; i < a.length; i++) if (vieux.getAttribute(a[i].name) !== a[i].value) vieux.setAttribute(a[i].name, a[i].value);
    for (i = b.length - 1; i >= 0; i--) if (!neuf.hasAttribute(b[i].name)) vieux.removeAttribute(b[i].name);
    if (vieux._on) for (var t in vieux._on) if (!neuf._on || !neuf._on[t]) vieux._on[t] = null;
    for (var u in neuf._on || {}) ecouter(vieux, u, neuf._on[u]);
    vieux._temps = neuf._temps; vieux._compte = neuf._compte; enfants(vieux, [].slice.call(neuf.childNodes));
  }
  function enfants(p, neufs) {
    var libres = [].slice.call(p.childNodes), voulus = neufs.map(function (n) {
      if (n._fixe) return n._fixe;
      for (var i = 0; i < libres.length; i++) if (libres[i] && semblables(libres[i], n)) { var v = libres[i]; libres.splice(0, n._cle ? 0 : 0); libres[i] = null; fondre(v, n); return v; }
      return resoudre(n);
    });
    [].slice.call(p.childNodes).forEach(function (c) { if (voulus.indexOf(c) < 0) p.removeChild(c); });
    voulus.forEach(function (v, i) { if (p.childNodes[i] !== v) p.insertBefore(v, p.childNodes[i] || null); });
  }

  // ---------- ce que le jeu utilise ----------
  function agir(a) { if (!a || typeof a !== 'object') return; if (essai) sonde.push(a); else if (!muet) dire({ type: 'action', a: a }); }
  // Sur iPhone, un appui long ouvre une loupe ou une sélection qui interrompt le geste : on l'empêche sur les commandes qu'on tient.
  function sansLoupe(e) { e.addEventListener('touchstart', function (ev) { if (ev.cancelable) ev.preventDefault(); }, { passive: false }); }
  // Un doigt peut disparaître sans prévenir : notification, changement d'écran, élément retiré pendant le geste. La commande se relâche alors toute seule.
  function perdu(e, tenu, lacher) {
    function verifier() { var d = tenu(); if (d === null) return; if (e.isConnected) try { e.setPointerCapture(d); return; } catch (x) { /* ce doigt n'existe plus */ } lacher(); }
    e.addEventListener('lostpointercapture', verifier); document.addEventListener('lostpointercapture', function (ev) { if (ev.target === document) verifier(); }); // la page le reçoit quand l'élément a été retiré
    window.addEventListener('blur', function () { if (tenu() !== null) lacher(); }); document.addEventListener('visibilitychange', function () { if (document.hidden && tenu() !== null) lacher(); });
    ['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function (ev) { if (ev.pointerId === tenu()) lacher(); }); });
    // Plus aucun doigt sur l'écran : si la commande se croit encore tenue, c'est par un fantôme.
    ['touchend', 'touchcancel'].forEach(function (t) { document.addEventListener(t, function (ev) { var d = tenu(); if (d !== null && !ev.touches.length) setTimeout(function () { if (tenu() === d) lacher(); }, 50); }, true); });
  }
  function valeur(a) { return typeof a === 'function' ? a() : a; }
  function cadence(ms) { var t = 0, m = null, garde = null; return function (a, force) { if (!a) return; garde = a; if (force) { clearTimeout(m); m = null; t = Date.now(); return agir(a); } if (m) return; m = setTimeout(function () { m = null; t = Date.now(); agir(garde); }, Math.max(0, ms - (Date.now() - t))); }; }
  // La pluie de fête. Écrire un emoji à 26 tailles différentes figeait la télé au résultat (jusqu'à 160 ms sur un PC) : chaque emoji est peint une fois, et les autres en sont des copies.
  var JOIE = ['🎉', '✨', '⭐', '🎊'], modeles = Object.create(null);
  function modele(e) {
    if (modeles[e]) return modeles[e]; var c = document.createElement('canvas'), g = c.getContext('2d'), p = '56px Bricolage, system-ui, sans-serif'; g.font = p; c.width = Math.min(480, Math.ceil(g.measureText(e).width) + 8); c.height = 72;
    g.font = p; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(e, 4, 38); return modeles[e] = c;
  }
  function confetti(e) { var m = modele(String(e)), c = document.createElement('canvas'), k = (18 + Math.random() * 30) / 56; c.width = m.width; c.height = m.height; c.getContext('2d').drawImage(m, 0, 0); c.style.cssText = 'width:' + m.width * k + 'px;height:' + m.height * k + 'px;left:' + Math.random() * 100 + '%;animation-delay:' + Math.random() * 0.4 + 's'; return c; }
  function unefois(cle, f) { if (cle === undefined || vus[cle]) return; vus[cle] = 1; f(); }
  var kit = { h: h, moi: null, tele: false, social: false, joueurs: [], teleVisible: false, capteurs: false, penche: 0, micOuvert: false, camOuverte: false, agir: agir,
    joueur: function (id) { return kit.joueurs.filter(function (j) { return j.id === String(id); })[0] || { id: String(id), nom: 'Parti', emoji: '👻', couleur: '#8fa39b' }; },
    nom: function (id) { return kit.joueur(id).nom; },
    pion: function (id, o) { var j = kit.joueur(id); o = o || {}; return h('span.pion-kit' + (o.nom ? '.avec-nom' : '') + (o.grand ? '.grand' : '') + (o.eteint ? '.eteint' : '') + (j.id === kit.moi ? '.moi' : ''), { cle: 'p' + j.id }, h('span.pion', { style: '--c:' + j.couleur }, j.emoji), o.nom ? h('b', {}, j.id === kit.moi ? 'Toi' : j.nom) : null); },
    bouton: function (texte, action, o) { o = o || {}; return h('button.bouton' + (o.classe ? '.' + String(o.classe).trim().replace(/\s+/g, '.') : ''), { type: 'button', cle: o.cle || String(texte), disabled: !!o.desactive, onclick: function () { if (action) agir(valeur(action)); } }, o.icone ? h('span.icone', {}, o.icone) : null, texte); },
    choix: function (liste, o) { return h('div.choix' + (o && o.colonnes ? '.col' + o.colonnes : ''), {}, liste.map(function (c) { return kit.bouton(c.texte, c.action, { classe: (c.classe || '') + (c.choisi ? ' choisi' : ''), icone: c.icone, desactive: c.desactive, cle: 'c' + c.texte }); })); },
    tenir: function (texte, debut, fin, o) {
      var cle = 'tenir' + (o && o.cle || texte), p = fixe(cle, function () {
        var b = h('button.bouton.tenir', { type: 'button' }), bas = false, doigt = null; function lacher(e) { if (!bas) return; bas = false; b.classList.remove('bas'); if (b._fin) agir(valeur(b._fin)); if (e) e.preventDefault(); }
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* souris simulée */ } bas = true; doigt = e.pointerId; b.classList.add('bas'); agir(valeur(b._debut)); }); b.addEventListener('pointerup', lacher); b.addEventListener('pointercancel', lacher); perdu(b, function () { return bas ? doigt : null; }, lacher); sansLoupe(b); b._essai = function () { agir(valeur(b._debut)); if (b._fin) agir(valeur(b._fin)); }; return b;
      }), b = p._fixe; b._debut = debut; b._fin = fin; b.textContent = texte; b.className = 'bouton tenir ' + (o && o.classe || '') + (b.classList.contains('bas') ? ' bas' : ''); return p;
    },
    // Une manche à balai : rappelle(x, y) de -1 à 1 pendant le geste, puis (0, 0) quand on lâche.
    // o.flottant : la manche naît sous le pouce, n'importe où dans sa zone, et le suit s'il s'éloigne.
    manche: function (cle, rappel, o) {
      var flot = !!(o && o.flottant), p = fixe('manche' + cle, function () {
        var e = h('div.manche' + (flot ? '.flottant' : ''), {}, h('i')), envoi = cadence(50), actif = false, doigt = null, cx = 0, cy = 0, ray = 1, boite = null, der = '';
        function bouge(ev) {
          if (!actif || ev.pointerId !== doigt) return; ev.preventDefault(); var x = (ev.clientX - cx) / ray, y = (ev.clientY - cy) / ray, n = Math.hypot(x, y);
          if (n > 1) { if (flot) { cx += (x - x / n) * ray; cy += (y - y / n) * ray; placer(); } x /= n; y /= n; }
          e.firstChild.style.transform = flot ? 'translate(' + x * ray + 'px,' + y * ray + 'px)' : 'translate(' + x * 70 + '%,' + y * 70 + '%)';
          x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; if (der === x + ' ' + y) return; der = x + ' ' + y; envoi(e._r(x, y));
        }
        function placer() { e.style.setProperty('--mx', cx - boite.left + 'px'); e.style.setProperty('--my', cy - boite.top + 'px'); }
        // L'arrêt est dit deux fois : si le premier message se perd ou se fait doubler par un geste, le second remet tout à zéro.
        function lache(ev) { if (!actif || ev && ev.pointerId !== doigt) return; actif = false; der = ''; e.firstChild.style.transform = ''; e.classList.remove('tenu'); envoi(e._r(0, 0), true); if (!essai) setTimeout(function () { if (!actif && e.isConnected) envoi(e._r(0, 0), true); }, 180); }
        // Un nouveau doigt prend toujours la main : l'ancien a pu disparaître sans que l'iPhone le dise.
        e.addEventListener('pointerdown', function (ev) {
          if (actif) lache(); actif = true; doigt = ev.pointerId; boite = e.getBoundingClientRect(); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* souris simulée */ }
          if (flot) { ray = 52; cx = ev.clientX; cy = ev.clientY; placer(); } else { ray = boite.width / 2; cx = boite.left + ray; cy = boite.top + boite.height / 2; } e.classList.add('tenu'); bouge(ev);
        }); e.addEventListener('pointermove', bouge); e.addEventListener('pointerup', lache); e.addEventListener('pointercancel', lache); perdu(e, function () { return actif ? doigt : null; }, lache); sansLoupe(e);
        e._essai = function () { agir(e._r(1, 0)); agir(e._r(-0.5, 0.8)); }; return e;
      }); p._fixe._r = rappel; return p;
    },
    // Un canevas de l × h unités, redessiné à chaque image. toucher(x, y, 'debut' | 'bouge' | 'fin') peut renvoyer une action.
    toile: function (cle, l, ht, dessiner, toucher) {
      var p = fixe('toile' + cle, function () {
        var c = document.createElement('canvas'), envoi = cadence(80), actif = false; c.className = 'toile'; c._g = c.getContext('2d');
        function pt(ev, quoi) { if (!c._toucher || quoi !== 'debut' && !actif) return; actif = quoi !== 'fin'; ev.preventDefault(); var r = c.getBoundingClientRect(); try { envoi(c._toucher((ev.clientX - r.left) / r.width * c._l, (ev.clientY - r.top) / r.height * c._h, quoi), quoi !== 'bouge'); } catch (x) { plainte('toucher', x); } }
        c.addEventListener('pointerdown', function (e) { try { c.setPointerCapture(e.pointerId); } catch (x) { /* souris simulée */ } pt(e, 'debut'); }); c.addEventListener('pointermove', function (e) { pt(e, 'bouge'); }); c.addEventListener('pointerup', function (e) { pt(e, 'fin'); }); c.addEventListener('pointercancel', function (e) { pt(e, 'fin'); });
        c._essai = function () { if (c._toucher) for (var i = 1; i < 6; i++) for (var k = 1; k < 6; k++) { var a = c._toucher(c._l * i / 6, c._h * k / 6, 'debut'); if (a) agir(a); a = c._toucher(c._l * i / 6, c._h * k / 6, 'fin'); if (a) agir(a); } }; return c;
      }), c = p._fixe; c._l = l; c._h = ht; c._d = dessiner; c._toucher = toucher; c.style.touchAction = toucher ? 'none' : ''; c.style.aspectRatio = l + ' / ' + ht; c.style.setProperty('--ratio', l / ht); return p;
    },
    // Glisse vers la valeur visée, pour des mouvements fluides entre deux nouvelles du serveur. À appeler dans une toile.
    // Deux lissages courts à la suite : moitié moins d'à-coups qu'un seul deux fois plus long, sans plus de retard.
    doux: function (cle, but, saut) { var d = doux[cle], t = performance.now(); if (typeof but !== 'number' || !isFinite(but)) return 0; if (essai || !d || t - d.t > 1000 || Math.abs(but - d.v) > (saut || Infinity)) { doux[cle] = { a: but, v: but, t: t }; return but; } var k = 1 - Math.exp(-(t - d.t) / 35); d.a += (but - d.a) * k; d.v += (d.a - d.v) * k; d.t = t; return d.v; },
    saisie: function (cle, o) {
      var p = fixe('saisie' + cle, function () {
        var i = document.createElement('input'), b = h('button.bouton', { type: 'button' }, o.bouton || 'Envoyer'), e = h('div.saisie', {}, i, b); i.autocomplete = 'off'; i.enterKeyHint = 'send';
        function envoyer() { var v = i.value.trim(); if (!v) return; agir(e._o.action(v)); i.value = ''; i.blur(); } b.addEventListener('click', envoyer); i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') envoyer(); }); e._essai = function () { i.value = 'essai'; envoyer(); }; e._i = i; return e;
      }), e = p._fixe; e._o = o; e._i.placeholder = o.indication || ''; e._i.setAttribute('aria-label', o.indication || 'Ta réponse'); e._i.maxLength = o.max || 60; return p;
    },
    temps: function (reste, total) { var e = h('div.temps', { cle: 'temps' }, h('i')); e._temps = { fin: performance.now() + (+reste || 0), total: Math.max(1, +total || 1) }; return e; },
    // Tous les scores sur une seule ligne, quel que soit le nombre de joueurs : pour le haut de la télé.
    scores: function (points, o) {
      var n = kit.joueurs.length, max = Math.max.apply(null, kit.joueurs.map(function (j) { return points[j.id] || 0; })); o = o || {};
      return h('div.scores-kit' + (n > 8 ? '.serres' : ''), {}, kit.joueurs.map(function (j) { var v = points[j.id] || 0; return h('div.puce' + (v === max && v ? '.meneur' : ''), { cle: 's' + j.id }, kit.pion(j.id), h('b', {}, (n > 5 ? '' : j.nom + ' ') + String(Math.round(v * 10) / 10).replace('.', ',') + (o.unite ? ' ' + o.unite : ''))); }));
    },
    classement: function (points, gains) {
      var l = kit.joueurs.slice().sort(function (a, b) { return (points[b.id] || 0) - (points[a.id] || 0); });
      return h('ol.classement', {}, l.map(function (j) { var g = gains && gains[j.id], place = 1 + l.filter(function (x) { return (points[x.id] || 0) > (points[j.id] || 0); }).length; return h('li.or' + place + (j.id === kit.moi ? '.toi' : ''), { cle: 'l' + j.id }, h('span.place', {}, place), kit.pion(j.id, { nom: true }), g ? h('span.gain' + (g < 0 ? '.moins' : ''), {}, (g > 0 ? '+' : '') + g) : null, h('b.points', {}, points[j.id] || 0)); }));
    },
    // Le résultat d'une manche : { manche, titre, rappel: { q, r }, lignes: [{ id, place, valeur, gain }] }. En mode social, le téléphone ne montre que sa propre ligne.
    bilan: function (b) {
      if (!b) return null; var l = (b.lignes || []).slice().sort(function (x, y) { return x.place - y.place; }), court = kit.social && !kit.tele;
      if (court) l = l.filter(function (x) { return String(x.id) === kit.moi; });
      return h('div.bilan-kit' + (l.length > 6 ? '.serre' : ''), { cle: 'bilan' + b.manche }, h('h1', {}, b.titre || 'Résultat'), b.rappel && !court ? h('p.rappel', {}, h('span', {}, b.rappel.q), h('b', {}, b.rappel.r)) : null,
        h('ol', {}, l.map(function (x) { var g = typeof x.gain === 'number' ? x.gain : null; return h('li.or' + x.place + (String(x.id) === kit.moi ? '.toi' : ''), { cle: 'b' + x.id }, h('span.place', {}, x.place), kit.pion(x.id), h('div.qui', {}, h('b', {}, String(x.id) === kit.moi ? 'Toi' : kit.nom(x.id)), h('span', {}, (x.role ? x.role + ' · ' : '') + x.valeur)), g === null ? null : h('span.gain' + (g < 0 ? '.moins' : g ? '' : '.nul'), {}, (g > 0 ? '+' : g < 0 ? '−' : '') + String(Math.abs(g)).replace('.', ','))); })));
    },
    // Le grand 3, 2, 1 d'une phase de départ, calé sur le temps restant.
    depart: function (reste) { var e = h('div.depart-kit', { cle: 'depart', 'aria-hidden': 'true' }); e._compte = { fin: performance.now() + (+reste || 0) }; compter(e); return e; },
    // Une image peinte une fois (décor, halo, dégradé), à recopier dans une toile avec drawImage.
    calque: function (cle, l, ht, peindre) {
      var a = calques[cle]; if (a) { a._t = ++calqueN; return a; } var k = Object.keys(calques); if (k.length >= 24) delete calques[k.sort(function (x, y) { return calques[x]._t - calques[y]._t; })[0]];
      a = calques[cle] = document.createElement('canvas'); a._t = ++calqueN; var z = Math.min(1.5, 2400 / l); a.width = Math.max(1, Math.round(l * z)); a.height = Math.max(1, Math.round(ht * z)); var g = a.getContext('2d'); g.scale(z, z); peindre(g); return a;
    },
    // Un petit personnage à la couleur du joueur, debout en (x, y). o : { marche, regard, etourdi, eteint }
    perso: function (c, id, x, y, taille, o) {
      o = o || {}; var j = kit.joueur(id), t = performance.now() / 1000, s = taille / 100, pas = o.marche ? Math.sin(t * 16) : 0, r = o.etourdi ? Math.sin(t * 12) * 0.16 : pas * 0.05, cote = typeof o.regard === 'number' ? Math.cos(o.regard) : 0, moi = j.id === kit.moi;
      var corps = kit.calque('perso' + j.couleur, 120, 130, function (g) {
        var d = g.createLinearGradient(20, 0, 100, 130); d.addColorStop(0, '#ffffff'); d.addColorStop(0.35, j.couleur); d.addColorStop(1, j.couleur); function forme() { g.beginPath(); g.moveTo(60, 8); g.bezierCurveTo(108, 8, 112, 60, 106, 104); g.quadraticCurveTo(102, 124, 60, 124); g.quadraticCurveTo(18, 124, 14, 104); g.bezierCurveTo(8, 60, 12, 8, 60, 8); g.closePath(); }
        forme(); g.fillStyle = d; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(10,8,30,.28)'; g.beginPath(); g.ellipse(84, 118, 64, 40, 0, 0, 7); g.fill(); g.restore(); forme(); g.lineWidth = 6; g.strokeStyle = 'rgba(14,10,30,.85)'; g.stroke();
      });
      c.save(); c.translate(x, y); c.scale(s, s); if (o.eteint) c.globalAlpha = 0.45;
      c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(0, 50, 46, 14, 0, 0, 7); c.fill(); if (moi) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 50, 58, 20, 0, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(14,10,30,.9)'; c.beginPath(); c.ellipse(-19, 48 - Math.max(0, pas) * 12, 15, 10, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(19, 48 - Math.max(0, -pas) * 12, 15, 10, 0, 0, 7); c.fill();
      c.translate(0, -Math.abs(pas) * 6 + Math.sin(t * 2.4 + (+id || 0)) * 1.5); c.rotate(r); c.drawImage(corps, -48, -58, 96, 104);
      c.font = '56px sans-serif, Bricolage'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(j.emoji, cote * 9, -6);
      if (o.etourdi) { c.font = '26px sans-serif, Bricolage'; for (var i = 0; i < 3; i++) c.fillText('💫', Math.cos(t * 5 + i * 2.1) * 40, -66 + Math.sin(t * 5 + i * 2.1) * 9); }
      c.restore();
    },
    // Une gerbe d'étincelles et un texte qui monte, une fois par clé ; kit.effets(c) les peint à la fin du dessin.
    eclat: function (cle, x, y, o) { unefois('e' + cle, function () { o = o || {}; var p = [], n = Math.min(40, o.n === undefined ? 12 : o.n), i, a, f; for (i = 0; i < n; i++) { a = Math.random() * 6.283; f = 60 + Math.random() * 150; p.push([Math.cos(a) * f, Math.sin(a) * f, 4 + Math.random() * 7]); } eclats.push({ x: x, y: y, p: p, c: o.couleur || '#ffd84d', texte: o.texte, t: performance.now() }); if (eclats.length > 24) eclats.shift(); }); },
    effets: function (c) {
      var t = performance.now(); eclats = eclats.filter(function (e) { return t - e.t < 900; });
      eclats.forEach(function (e) {
        var q = (t - e.t) / 900, d = 1 - (1 - q) * (1 - q); c.save(); c.translate(e.x, e.y); c.globalAlpha = 1 - q; c.fillStyle = e.c; e.p.forEach(function (p) { c.beginPath(); c.arc(p[0] * d, p[1] * d + 90 * q * q, p[2] * (1 - q * 0.6), 0, 7); c.fill(); });
        if (e.texte) { c.font = '800 46px ' + (kit.couleur('police') || 'sans-serif'); c.textAlign = 'center'; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,8,24,.85)'; c.strokeText(e.texte, 0, -50 - 60 * d); c.fillText(e.texte, 0, -50 - 60 * d); } c.restore();
      });
    },
    // Une grille de cases : { colonnes, cases: [{ texte, classe, action, couleur }] }
    plateau: function (o) { return h('div.plateau-kit', { style: '--n:' + o.colonnes }, o.cases.map(function (c, i) { c = c || {}; return h((c.action ? 'button' : 'div') + '.case' + (c.classe ? '.' + String(c.classe).trim().replace(/\s+/g, '.') : ''), { cle: 'k' + i + (c.action ? 'b' : ''), type: c.action ? 'button' : null, style: c.couleur ? '--k:' + c.couleur : null, onclick: c.action ? function () { agir(valeur(c.action)); } : null }, c.texte === undefined ? null : h('span', {}, c.texte)); })); },
    // Une carte à jouer : { valeur, signe, cachee, action, choisie }
    carte: function (o) { var rouge = o.signe === '♥' || o.signe === '♦'; return h((o.action ? 'button' : 'div') + '.carte-jeu' + (o.cachee ? '.cachee' : '') + (rouge ? '.rouge' : '') + (o.choisie ? '.choisie' : '') + (o.classe ? '.' + o.classe : ''), { cle: o.cle, type: o.action ? 'button' : null, onclick: o.action ? function () { agir(valeur(o.action)); } : null }, o.cachee ? null : [h('b', {}, o.valeur), h('span', {}, o.signe || '')]); },
    de: function (n, o) { var P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n] || []; o = o || {}; return h((o.action ? 'button' : 'div') + '.de' + (o.garde ? '.garde' : ''), { cle: o.cle, type: o.action ? 'button' : null, onclick: o.action ? function () { agir(valeur(o.action)); } : null, 'aria-label': 'Dé ' + n }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return h('i' + (P.indexOf(i) >= 0 ? '.point' : '')); })); },
    // La voix du joueur : une jauge qui monte quand il crie. rappel(force, note) renvoie une action, force de 0 (silence) à 1 (très fort), dix fois par seconde au plus.
    // note : la hauteur de la voix en hertz (environ 100 pour une voix grave, 400 pour un cri aigu), 0 sans micro ou sans note claire.
    // Sans micro (refusé, page non sécurisée), la même zone devient un bouton à tenir : la force monte pendant l'appui.
    micro: function (cle, rappel, o) {
      o = o || {}; var p = fixe('micro' + cle, function () {
        var n = h('i'), t = h('b'), e = h('div.micro-kit', {}, n, t), envoi = cadence(100), der = 0, tenu = false, doigt = null, v = 0, notes = [], hz = 0, derHz = 0;
        function dit(x) { x = Math.round(x * 50) / 50; n.style.transform = 'scaleY(' + x + ')'; e.classList.toggle('fort', x > 0.7); if (x !== der || x && (!hz !== !derHz || hz && Math.abs(Math.log(hz / derHz)) > 0.03)) { der = x; derHz = hz; if (e._r) envoi(e._r(x, hz), x === 0); } }
        function lache() { tenu = false; doigt = null; e.classList.remove('tenu'); }
        e._entendre = function (x, note) { notes.push(note > 0 ? note : 0); if (notes.length > 5) notes.shift(); var l = notes.filter(Boolean).sort(function (a, b) { return a - b; }); hz = x >= 0.12 && l.length > 1 ? l[l.length >> 1] : 0; v = x < 0.12 ? 0 : x > v ? v + (x - v) * 0.7 : v + (x - v) * 0.35; if (x < 0.12 && v < 0.06) v = 0; dit(v); };
        e._pas = function () { if (kit.micOuvert) return; v = tenu ? Math.min(0.85, v + 0.035) : v < 0.05 ? 0 : v * 0.8; dit(v); };
        e.addEventListener('pointerdown', function (ev) { if (kit.micOuvert) return; ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* souris simulée */ } tenu = true; doigt = ev.pointerId; e.classList.add('tenu'); });
        e.addEventListener('pointerup', lache); e.addEventListener('pointercancel', lache); perdu(e, function () { return tenu ? doigt : null; }, lache); sansLoupe(e);
        e._essai = function () { agir(e._r(0.9, 330)); agir(e._r(0.4, 150)); agir(e._r(0, 0)); }; e._t = t; return e;
      }), e = p._fixe; e._r = rappel; e._t.textContent = kit.micOuvert ? o.texte || 'Crie !' : o.secours || 'Tiens appuyé pour crier'; return p;
    },
    // La caméra du téléphone. rappel(m) renvoie une action, cinq fois par seconde : m.teinte (0 à 360), m.saturation, m.clarte et m.mouvement, de 0 à 1, au centre de l'image.
    // o.photo : rien n'est envoyé en continu, un bouton prend une petite photo et rappel reçoit aussi m.photo, à montrer avec kit.photo. o.avant : la caméra de devant.
    camera: function (cle, rappel, o) {
      o = o || {}; var p = fixe('camera' + cle, function () {
        var c = document.createElement('canvas'), b = h('button.bouton.principal', { type: 'button' }), nu = h('div.nuancier'), e = h('div.camera-kit', {}, c, nu, b), envoi = cadence(200), avant = null, m = { teinte: 0, saturation: 0, clarte: 0.5, mouvement: 0 }; c.width = 160; c.height = 120;
        function donner(photo) { var a = { teinte: Math.round(m.teinte), saturation: Math.round(m.saturation * 100) / 100, clarte: Math.round(m.clarte * 100) / 100, mouvement: Math.round(m.mouvement * 100) / 100 }; if (photo !== undefined) a.photo = photo; return a; }
        e._image = function (l, ht, px) {
          var d = new Uint8ClampedArray(px), i, x, y, r = 0, v = 0, bl = 0, n = 0, diff = 0, lum = []; if (d.length !== l * ht * 4) return; if (c.width !== l || c.height !== ht) { c.width = l; c.height = ht; } c.getContext('2d').putImageData(new ImageData(d, l, ht), 0, 0);
          for (y = Math.floor(ht * 0.4); y < ht * 0.6; y++) for (x = Math.floor(l * 0.4); x < l * 0.6; x++) { i = (y * l + x) * 4; r += d[i]; v += d[i + 1]; bl += d[i + 2]; n++; } r /= n; v /= n; bl /= n;
          for (i = 0; i < d.length; i += 64) lum.push(d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1); if (avant) for (i = 0; i < lum.length; i++) diff += Math.abs(lum[i] - avant[i]) / lum.length; m.mouvement += (Math.min(1, diff / 40) - m.mouvement) * 0.5; avant = lum;
          var M = Math.max(r, v, bl), w = Math.min(r, v, bl), k = M - w; m.teinte = !k ? 0 : (M === r ? ((v - bl) / k + 6) % 6 : M === v ? (bl - r) / k + 2 : (r - v) / k + 4) * 60; m.saturation = M ? k / M : 0; m.clarte = M / 255; if (!e._photo && e._r) envoi(e._r(donner()));
        };
        b.addEventListener('click', function () { var a = document.createElement('canvas'), s = Math.min(c.width, c.height), q = 0.6, u; a.width = a.height = 112; a.getContext('2d').drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, 0, 0, 112, 112); do { u = a.toDataURL('image/jpeg', q); q -= 0.1; } while (u.length > 3600 && q > 0.05); if (e._r) agir(e._r(donner(kit.camOuverte && u.length <= 3600 ? u : null))); });
        [0, 30, 55, 120, 190, 230, 285, 330].forEach(function (t) { var k = h('button', { type: 'button', style: 'background:hsl(' + t + ',85%,55%)', 'aria-label': 'Couleur' }); k.addEventListener('click', function () { m = { teinte: t, saturation: 0.85, clarte: 0.9, mouvement: 0.6 }; if (e._r) agir(e._r(donner(e._photo ? null : undefined))); }); nu.appendChild(k); }); // sans caméra : des couleurs à toucher
        e._b = b; e._essai = function () { [0, 120, 230].forEach(function (t) { m.teinte = t; m.saturation = 0.8; m.mouvement = 0.5; agir(e._r(donner(e._photo ? null : undefined))); }); }; return e;
      }), e = p._fixe; e._r = rappel; e._photo = !!o.photo; e._b.textContent = o.texte || '📸 Prendre la photo'; e.className = 'camera-kit' + (o.photo ? ' photo' : '') + (kit.camOuverte ? ' ouverte' : '') + (o.avant ? ' miroir' : ''); return p;
    },
    photo: function (image, o) { if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(image))) return null; var e = document.createElement('img'); e.setAttribute('src', image); e.setAttribute('alt', o && o.nom || 'Photo'); e.className = 'photo-kit' + (o && o.classe ? ' ' + o.classe : ''); e._cle = String(image).slice(-40); return e; },
    // Un monde en 3D. monter(s) le construit une fois et rend ce qu'on veut garder ; animer(o, s, dt) le met à jour à chaque image, avec la dernière vue.
    scene3d: function (cle, l, ht, monter, animer, toucher) {
      var p = fixe('trois' + cle, function () { var c = document.createElement('canvas'); c.className = 'toile trois'; try { c._s = monde(c); c._o = monter(c._s) || {}; } catch (e) { plainte('monde 3D', e); c._s = null; }
        c.addEventListener('pointerdown', function (ev) { if (!c._toucher) return; ev.preventDefault(); var r = c.getBoundingClientRect(); agir(c._toucher((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height)); });
        c._essai = function () { if (c._toucher) [[0.5, 0.5], [0.2, 0.7], [0.8, 0.7]].forEach(function (q) { agir(c._toucher(q[0], q[1])); }); }; return c; }), c = p._fixe;
      c._l = l; c._h = ht; c._d3 = animer; c._toucher = toucher; c.style.aspectRatio = l + ' / ' + ht; c.style.setProperty('--ratio', l / ht); return p;
    },
    // Une seule fois par clé : l'écran est redessiné sans cesse, un son sans clé tournerait en boucle.
    son: function (nom, cle) { unefois('s' + nom + cle, function () { if (!essai) dire({ type: 'son', nom: String(nom) }); }); },
    // Un effet qui fait sursauter : cri, rugissement, grognement, strident, impact, explosion, rire, murmure, coeur, porte.
    cri: function (nom, cle) { unefois('c' + nom + cle, function () { if (!essai) dire({ type: 'cri', nom: String(nom) }); }); },
    vibrer: function (ms, cle) { unefois('v' + cle, function () { if (!essai && !kit.tele) dire({ type: 'vibrer', ms: Math.min(400, +ms || 60) }); }); },
    fete: function (cle, emoji) {
      if (essai) return; unefois('f' + cle, function () {
        var f = h('div.fete'), n = 0; function lot() { for (var k = 0; k < 5 && n < 26; k++) { f.appendChild(confetti(emoji || JOIE[n % 4])); n++; } if (n < 26) setTimeout(lot, 50); }
        setTimeout(function () { if (document.querySelector('.bilan-kit')) f.className += ' derriere'; document.body.appendChild(f); lot(); }, 0); setTimeout(function () { f.remove(); }, 3400);
      });
    },
    // Inclinaison du téléphone, si le joueur l'a activée (kit.capteurs) : rappelle(x, y) de -1 à 1, et secoue() à chaque secousse.
    incliner: function (rappel, secoue) { kit._incline = rappel; kit._secoue = secoue; },
    // Pencher à gauche ou à droite, pour l'équilibre ou la barre : la main validée sur le funambule de Porcelaine. rappel(p) reçoit de -1 à 1, vingt fois par seconde ; kit.penche garde la valeur du moment, pour kit.devancer.
    // Le zéro suit la façon de tenir le téléphone tant que o.regler est vrai (pendant la consigne ou le départ) ; 1,5 degré ne fait rien, o.plein degrés donnent le maximum.
    pencher: function (rappel, o) { kit._penche = rappel; kit._penchant = o || {}; },
    // La position de mon personnage, calculée ici sans attendre le Wi-Fi, avec la même loi que la logique : loi(x, dt) rend la nouvelle valeur, dt en secondes. À appeler une fois par image.
    // Une nouvelle du serveur décrit le passé : on la compare à ce que l'on affichait 110 millisecondes plus tôt, et on corrige doucement. o.saut : au-delà de cet écart, on corrige de moitié. o.borne : [min, max].
    devancer: function (cle, recu, loi, o) {
      o = o || {}; var d = avance[cle], t = performance.now(), dt, u, e; if (essai || muet || !d || t - d.t > 500) { avance[cle] = { x: recu, t: t, vue: vue, h: [[t, recu]] }; return recu; }
      function garde(x) { return o.borne ? Math.max(o.borne[0], Math.min(o.borne[1], x)) : x; }
      for (dt = (t - d.t) / 1000; dt > 0; dt -= u) { u = Math.min(0.02, dt); d.x = garde(loi(d.x, u)); } d.t = t; d.h.push([t, d.x]); while (d.h.length > 2 && d.h[1][0] < t - 110) d.h.shift();
      if (d.vue !== vue) { d.vue = vue; e = recu - d.h[0][1]; e *= Math.abs(e) > (o.saut || Infinity) ? 0.5 : 0.15; d.x = garde(d.x + e); d.h.forEach(function (q) { q[1] += e; }); } return d.x;
    },
    // Le téléphone tenu comme un volant : rappel(angle), de -90 (à gauche) à 90 (à droite). Et le joueur qui tourne sur lui-même : rappel(degrés parcourus depuis le début, positifs vers la droite).
    volant: function (rappel) { kit._volant = rappel; }, tourner: function (rappel) { kit._tourne = rappel; },
    couleur: function (nom) { return getComputedStyle(document.documentElement).getPropertyValue('--' + nom).trim() || '#fff'; } };
  var avance = {}, zeroPenche = 0, dernierPenche = null, envoiPenche = cadence(50), envoiIncline = cadence(90), envoiVolant = cadence(70), envoiTour = cadence(110), tour0 = null, calques = {}, calqueN = 0, eclats = [], dessins = {};
  // ---------- la 3D ----------
  function monde(c) {
    var T = window.THREE; if (!T) throw new Error('la 3D n’est pas chargée : appelle kit.scene3d en toutes lettres dans le code de l’écran');
    var rendu3 = new T.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' }), s = { THREE: T, scene: new T.Scene(), camera: new T.PerspectiveCamera(55, 1, 0.1, 400), rendu: rendu3, t: 0, _persos: [], _murs: [] }, mats = {}, gerbes = [], oeil = null, rayon = new T.Raycaster();
    rendu3.shadowMap.enabled = true; rendu3.shadowMap.type = T.PCFSoftShadowMap; rendu3.toneMapping = T.NoToneMapping; s.camera.position.set(0, 8, 12); s.camera.lookAt(0, 0, 0);
    var disque = null; function rond() { if (disque) return disque; var a = document.createElement('canvas'); a.width = a.height = 32; var g = a.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill(); return disque = new T.CanvasTexture(a); }
    function ombre(m) { m.castShadow = true; m.receiveShadow = true; return m; }
    s.mat = function (couleur, o) { o = o || {}; var k = couleur + JSON.stringify(o); return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color: couleur, roughness: o.brille ? 0.25 : 0.8, metalness: o.metal ? 0.7 : 0, emissive: o.lueur ? couleur : '#000000', emissiveIntensity: o.lueur || 0, transparent: o.opacite !== undefined, opacity: o.opacite === undefined ? 1 : o.opacite, flatShading: !!o.facettes })); };
    s.forme = function (geometrie, couleur, o) { return ombre(new T.Mesh(geometrie, couleur && couleur.isMaterial ? couleur : s.mat(couleur, o))); };
    s.bloc = function (l, h1, p, couleur, o) { return s.forme(new T.BoxGeometry(l, h1, p), couleur, o); };
    s.boule = function (r, couleur, o) { return s.forme(new T.SphereGeometry(r, 20, 14), couleur, o); };
    s.cylindre = function (haut, bas, h1, couleur, o) { return s.forme(new T.CylinderGeometry(haut, bas, h1, 18), couleur, o); };
    s.poser = function (objet, x, y, z, parent) { objet.position.set(x, y, z); (parent || s.scene).add(objet); return objet; };
    // Le même objet en centaines d'exemplaires, pour le prix d'un : places = [[x, y, z, échelle, angle], …]
    s.semer = function (geometrie, couleur, places, o) { var m = new T.InstancedMesh(geometrie, couleur && couleur.isMaterial ? couleur : s.mat(couleur, o), places.length), d = new T.Object3D(); places.forEach(function (q, i) { d.position.set(q[0], q[1], q[2]); d.scale.setScalar(q[3] || 1); d.rotation.y = q[4] || 0; d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); s.scene.add(ombre(m)); return m; };
    // Ciel, brume et soleil d'un coup. o : { ciel, sol, soleil, force, brume, zone }
    s.lumiere = function (o) {
      o = o || {}; var ciel = o.ciel || '#8fd0ff', z = o.zone || 30, soleil = new T.DirectionalLight(o.soleil || '#fff1d0', o.force === undefined ? 2.6 : o.force); s.scene.background = new T.Color(ciel); s.scene.fog = new T.Fog(ciel, (o.brume || 90) * 0.4, o.brume || 90);
      s.scene.add(new T.HemisphereLight(ciel, o.sol || '#8a7658', 2.4)); soleil.position.set(z * 0.6, z * 1.2, z * 0.5); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); var k = soleil.shadow.camera; k.left = k.bottom = -z; k.right = k.top = z; k.near = 1; k.far = z * 4; soleil.shadow.bias = -0.0008; soleil.shadow.normalBias = 0.04;
      s.scene.add(soleil, soleil.target); s.soleil = soleil; s._zone = z; return soleil;
    };
    s.texte = function (t, o) { o = o || {}; var a = document.createElement('canvas'), g = a.getContext('2d'), f = '800 64px ' + (kit.couleur('police') || 'sans-serif'); g.font = f; a.width = Math.min(1024, Math.ceil(g.measureText(t).width) + 40); a.height = 96; g = a.getContext('2d'); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = 'rgba(10,8,24,.85)'; g.strokeText(t, a.width / 2, 50); g.fillStyle = o.couleur || '#ffffff'; g.fillText(t, a.width / 2, 50);
      var x = new T.CanvasTexture(a); x.colorSpace = T.SRGBColorSpace; var m = new T.Sprite(new T.SpriteMaterial({ map: x, transparent: true, depthTest: !o.devant, fog: false })), k = o.taille || 0.8; m.scale.set(k * a.width / a.height, k, 1); return m; };
    // Le personnage d'un joueur : corps à sa couleur, son emoji pour tête, son nom au-dessus. Il avance vers +z. perso.bouger(t, { marche, etourdi })
    s.perso = function (id, o) {
      o = o || {}; var j = kit.joueur(id), g = new T.Group(), corps = s.forme(new T.CapsuleGeometry(0.4, 0.3, 6, 18), j.couleur, { brille: true }), pg = s.boule(0.18, '#1a1426'), pd = s.boule(0.18, '#1a1426'), tete = s.texte(j.emoji, { taille: 1.25 });
      corps.position.y = 0.7; pg.scale.set(1, 0.7, 1.4); pd.scale.copy(pg.scale); pg.position.x = -0.22; pd.position.x = 0.22; g.add(corps, pg, pd, tete); // l'emoji fait toujours face à la caméra : on reconnaît le joueur de partout
      if (o.nom !== false) { var n = s.texte(id === kit.moi ? 'Toi' : j.nom, { couleur: j.couleur, taille: 0.55, devant: true }); n.position.y = 2.25; g.add(n); }
      g.bouger = function (t, q) { q = q || {}; var p = q.marche ? Math.sin(t * 14) : 0; pg.position.z = 0.04 + p * 0.24; pd.position.z = 0.04 - p * 0.24; pg.position.y = 0.15 + Math.max(0, p) * 0.14; pd.position.y = 0.15 + Math.max(0, -p) * 0.14; corps.position.y = 0.7 + Math.abs(p) * 0.06; corps.rotation.z = q.etourdi ? Math.sin(t * 11) * 0.25 : p * 0.06; tete.position.set(q.etourdi ? Math.sin(t * 11) * -0.2 : 0, 1.45 + Math.abs(p) * 0.08 + Math.sin(t * 2.4 + (+id || 0)) * 0.02, 0); tete.material.rotation = q.etourdi ? Math.sin(t * 11) * 0.4 : p * 0.08; }; g.bouger(0);
      if (o.taille) g.scale.setScalar(o.taille); g._id = String(id); s._persos.push(g); return g;
    };
    // Un décor qui peut cacher le joueur (mur, pont, immeuble) : la caméra de s.suivre passe devant au lieu d'y entrer.
    s.obstacle = function (objet) { s._murs.push(objet); return objet; };
    // La caméra glisse derrière une cible. o : { recul, hauteur, angle, avance, vite } ; angle en radians, 0 regarde vers +z.
    // Elle tourne autour de la cible, par le chemin le plus court : un demi-tour ne la fait jamais passer à travers le joueur, ni se retourner.
    s.suivre = function (x, y, z, o, dt) {
      o = o || {}; var a = o.angle || 0, d = o.recul === undefined ? 7 : o.recul, ht = o.hauteur === undefined ? 4 : o.hauteur, av = o.avance === undefined ? 3 : o.avance, k = oeil && dt ? 1 - Math.exp(-dt * (o.vite || 6)) : 1, cam = s.camera.position;
      if (!oeil || !dt || Math.hypot(oeil.x - x, oeil.y - y, oeil.z - z) > 25) oeil = { x: x, y: y, z: z, a: a, d: d, h: ht, v: av, pres: 1 };
      else { var ecart = Math.atan2(Math.sin(a - oeil.a), Math.cos(a - oeil.a)), pas = 3 * dt; oeil.a += Math.max(-pas, Math.min(pas, ecart * k)); oeil.x += (x - oeil.x) * k; oeil.y += (y - oeil.y) * k; oeil.z += (z - oeil.z) * k; oeil.d += (d - oeil.d) * k; oeil.h += (ht - oeil.h) * k; oeil.v += (av - oeil.v) * k; }
      var sx = Math.sin(oeil.a), sz = Math.cos(oeil.a), tete = new T.Vector3(oeil.x, oeil.y + 0.8, oeil.z), but = new T.Vector3(oeil.x - sx * oeil.d, oeil.y + oeil.h, oeil.z - sz * oeil.d), libre = 1;
      if (s._murs.length) { var vers = but.clone().sub(tete), loin = vers.length(); rayon.set(tete, vers.normalize()); rayon.far = loin; s._murs.forEach(function (m) { m.updateMatrixWorld(); }); var mur = rayon.intersectObjects(s._murs, true)[0]; if (mur) libre = Math.max(0.15, (mur.distance - 0.4) / loin); }
      oeil.pres = !dt || libre < oeil.pres ? libre : oeil.pres + (libre - oeil.pres) * k; cam.copy(tete).lerp(but, oeil.pres); // devant un mur, elle s'approche tout de suite, puis recule doucement
      s._secousse = (s._secousse || 0) * Math.exp(-(dt || 0) * 7); if (s._secousse > 0.01) { cam.x += Math.sin(s.t * 71) * s._secousse; cam.y += Math.sin(s.t * 83) * s._secousse; } s.camera.up.set(0, 1, 0); s.camera.lookAt(oeil.x + sx * oeil.v, oeil.y + 0.8, oeil.z + sz * oeil.v);
      if (s.soleil) { s.soleil.target.position.set(oeil.x, 0, oeil.z); s.soleil.position.set(oeil.x + s._zone * 0.6, s._zone * 1.2, oeil.z + s._zone * 0.5); }
    };
    // Pour les essais : une fois la caméra posée, quels personnages voit-on vraiment ? Un décor opaque devant, un personnage hors du cadre ou une image à l'envers se comptent ici.
    s._regard = function () {
      var c = s.camera, r = { persos: 0, vus: 0, moi: null, envers: false }; s.scene.updateMatrixWorld(true); c.updateMatrixWorld(true); r.envers = new T.Vector3(0, 1, 0).applyQuaternion(c.getWorldQuaternion(new T.Quaternion())).y < -0.05;
      function dehors(g) { for (var p = g; p; p = p.parent) { if (!p.visible) return true; if (p === s.scene) return false; } return true; }
      s._persos.forEach(function (g) {
        if (dehors(g)) return; var tige = g; while (tige.parent !== s.scene) tige = tige.parent; // son véhicule ne le cache pas
        var p = g.localToWorld(new T.Vector3(0, 1.1, 0)), e = p.clone().project(c), o = c.getWorldPosition(new T.Vector3()), l = o.distanceTo(p), vu = Math.abs(e.x) < 1 && Math.abs(e.y) < 1 && Math.abs(e.z) < 1; r.persos++;
        if (vu) { rayon.set(o, p.clone().sub(o).normalize()); rayon.far = l * 0.96; rayon.camera = c; vu = !rayon.intersectObjects(s.scene.children.filter(function (x) { return x !== tige && x.visible; }), true).some(function (x) { var m = x.object, u; if (!m.isMesh && !m.isInstancedMesh || !m.material) return false; for (u = m; u; u = u.parent) if (u._id !== undefined || !u.visible) return false; return ![].concat(m.material).some(function (q) { return q.transparent || q.visible === false; }); }); }
        if (vu) r.vus++; if (g._id === kit.moi) r.moi = r.moi || vu;
      }); return r;
    };
    s.secouer = function (cle, force) { unefois('3s' + cle, function () { s._secousse = force || 0.35; }); };
    s.gerbe = function (cle, x, y, z, o) { unefois('3g' + cle, function () { o = o || {}; var n = Math.min(60, o.n || 18), g = new T.BufferGeometry(), a = new Float32Array(n * 3), v = [], i; for (i = 0; i < n; i++) { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; v.push([(Math.random() - 0.5) * 7, 2 + Math.random() * 6, (Math.random() - 0.5) * 7]); } g.setAttribute('position', new T.BufferAttribute(a, 3)); var m = new T.Points(g, new T.PointsMaterial({ color: o.couleur || '#ffd84d', size: o.taille || 0.4, transparent: true, map: rond(), depthWrite: false })); m.frustumCulled = false; s.scene.add(m); gerbes.push({ m: m, v: v, t: 0 }); }); };
    s._peindre = function (dt) { s.t += dt; gerbes = gerbes.filter(function (e) { var a = e.m.geometry.attributes.position, i; e.t += dt; for (i = 0; i < e.v.length; i++) { e.v[i][1] -= 14 * dt; a.setXYZ(i, a.getX(i) + e.v[i][0] * dt, Math.max(0.05, a.getY(i) + e.v[i][1] * dt), a.getZ(i) + e.v[i][2] * dt); } a.needsUpdate = true; e.m.material.opacity = Math.max(0, 1 - e.t / 0.9); if (e.t < 0.9) return true; s.scene.remove(e.m); e.m.geometry.dispose(); e.m.material.dispose(); return false; }); rendu3.render(s.scene, s.camera); };
    return s;
  }
  // Un appareil qui peine dessine moins fin, puis sans ombres, puis encore moins fin. Un palier toutes les trois secondes au plus ; un jeu qui règle lui-même sa taille garde la main.
  // Une télé réglée à 30 Hz ne dépasse jamais 30 images par seconde sans peiner pour autant : tant qu'aucune suite d'images rapides n'a été vue, on juge à 24.
  var vite3 = 0, rapide3 = false;
  function alleger(c, s, dt) {
    vite3 = dt > 0 && dt < 0.025 ? vite3 + 1 : 0; if (vite3 >= 5) rapide3 = true;
    if (dt <= 0 || c._palier >= 4 || s.rendu.domElement.width !== c._w) return;
    c._lent = (c._lent || 0) + ((dt > (rapide3 ? 1 / 36 : 1 / 24) ? 1 : 0) - (c._lent || 0)) * (1 - Math.exp(-dt)); c._depuis = (c._depuis || 0) + dt; if (c._depuis < 3 || c._lent < 0.6) return;
    c._depuis = c._lent = 0; c._palier = (c._palier || 0) + 1; if (c._palier !== 2) c._fin = (c._fin || 1) * 0.8; else s.scene.traverse(function (x) { if (x.isLight) x.castShadow = false; });
  }
  function image3d(c) {
    var s = c._s, t = performance.now(), l = c.clientWidth; if (!s || !l || !c._d3 || essai && c._t0 && t - c._t0 < 350) return; // pendant les essais, le navigateur dessine sans carte graphique : trois images par seconde suffisent
    var q = Math.min(window.devicePixelRatio || 1, 1.75), w = Math.round(Math.min(l * q, 1920) * (c._fin || 1)), ht = Math.round(w * c._h / c._l), dt = Math.min(essai ? 0.5 : 0.1, (t - (c._t0 || t)) / 1000); c._t0 = t;
    if (c._w !== w || c._ht !== ht) { c._w = w; c._ht = ht; s.rendu.setPixelRatio(1); s.rendu.setSize(w, ht, false); s.camera.aspect = w / ht; s.camera.updateProjectionMatrix(); }
    if (!essai) alleger(c, s, dt);
    try { c._d3(c._o, s, dt); s._peindre(dt); c._info = [s.rendu.info.render.calls, s.rendu.info.render.triangles]; } catch (e) { plainte('monde 3D', e); c._d3 = null; }
  }
  function penche(a) {
    if (!kit._penche) return; var o = kit._penchant; if (o.regler) zeroPenche += (Math.max(-14, Math.min(14, a)) - zeroPenche) * 0.25;
    a -= zeroPenche; var u = Math.max(0, Math.min(1, (Math.abs(a) - 1.5) / (o.plein || 24))), p = Math.round((a < 0 ? -1 : 1) * u * (0.7 + 0.3 * u) * 100) / 100; kit.penche = p; if (p !== dernierPenche) { dernierPenche = p; envoiPenche(kit._penche(p)); }
  }
  function compter(e) { var r = e._compte.fin - performance.now(), n = r > 0 ? String(Math.min(9, Math.ceil(r / 1000))) : 'GO'; if (e.textContent !== n) { e.textContent = n; return true; } }
  // Deux joueurs ne portent jamais la même couleur : les joueurs IA reçoivent une teinte libre.
  var TEINTES = ['#4fe3ff', '#ffd23f', '#7dff8a', '#ff7fd1', '#b69bff', '#ff9d4d', '#5b8cff', '#ff5c7a', '#c9f24d', '#3fd6b0', '#f4ead2', '#d06bff'];
  function teinter(js) { var pris = {}; return js.map(function (j) { var c = String(j.couleur).toLowerCase(), o = {}, k; if (pris[c] || !/^#[0-9a-f]{6}$/.test(c) || c === '#8fa39b') c = TEINTES.filter(function (x) { return !pris[x] && !js.some(function (y) { return String(y.couleur).toLowerCase() === x; }); })[0] || c; pris[c] = 1; for (k in j) o[k] = j[k]; o.couleur = c; return o; }); }

  // ---------- rendu ----------
  function rendre() {
    if (!vue || !rendu) return;
    if (presse && Date.now() - presse < 700) { enAttente = true; return; } // un doigt est posé sur un bouton à clic : on ne le déplace pas sous lui. Un bouton qu'on tient ne gèle rien : on joue pendant ce temps
    enAttente = false; kit._incline = kit._penche = kit._secoue = kit._volant = kit._tourne = null; Object.keys(fixes).forEach(function (k) { fixes[k]._ici = false; });
    var n; try { n = rendu(vue, kit); } catch (e) { return plainte(kit.tele ? 'écran de la télé' : 'écran du téléphone', e); }
    enfants(racine, (Array.isArray(n) ? n : [n]).filter(Boolean).map(function (x) { return x.nodeType ? x : document.createTextNode(String(x)); })); barres(); // tout de suite : un iPhone peut afficher ce rendu avant la prochaine image, et la barre clignoterait
  }
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('button') && !e.target.closest('.tenir')) presse = Date.now(); }, true);
  ['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function () { if (presse) setTimeout(function () { presse = 0; if (enAttente) rendre(); }, 30); }, true); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function barres() {
    var t = document.querySelectorAll('.temps'), i; for (i = 0; i < t.length; i++) if (t[i]._temps) { var r = Math.max(0, t[i]._temps.fin - performance.now()); t[i].firstChild.style.transform = 'scaleX(' + Math.min(1, r / t[i]._temps.total) + ')'; t[i].classList.toggle('presse', r < 5000 && r > 0); }
  }
  function image() {
    barres(); var t = document.querySelectorAll('.depart-kit'), i; for (i = 0; i < t.length; i++) if (t[i]._compte && compter(t[i]) && !essai) dire({ type: 'son', nom: t[i].textContent === 'GO' ? 'top' : 'tic' });
    for (var k in fixes) { var c = fixes[k]; if (c._pas && c.isConnected) c._pas(); if (c._d3 && c.isConnected) image3d(c); if (!c._d || !c.isConnected) continue; var l = c.clientWidth, q = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.min(c._l * 1.5, l * q)); if (!l) continue; var ht = Math.round(w * c._h / c._l); if (c.width !== w || c.height !== ht) { c.width = w; c.height = ht; } c._g.setTransform(w / c._l, 0, 0, w / c._l, 0, 0); c._g.globalAlpha = 1; try { var t0 = performance.now(), m; c._d(c._g); m = dessins[k] || (dessins[k] = [0, 0]); if (essai) { m[0]++; if (m[0] > 5) m[1] += performance.now() - t0; } } catch (e) { plainte('dessin', e); c._d = null; } }
    requestAnimationFrame(image);
  }

  // Un texte sorti de sa pastille, ou avalé par une boîte qui cache ce qui dépasse. r : la place du texte lui-même.
  function echappe(e, r) {
    var libre = false, hors = '';
    for (var p = e; p && p !== racine && p !== document.body; p = p.parentElement) {
      var c = getComputedStyle(p), b = p.getBoundingClientRect(), peint = !/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor) || c.backgroundImage !== 'none' || parseFloat(c.borderRightWidth) > 0;
      if (c.textOverflow === 'ellipsis') return '';
      if (c.overflowY === 'hidden' && ((r.top + r.bottom) / 2 > b.bottom || (r.top + r.bottom) / 2 < b.top) || c.overflowX === 'hidden' && (r.right > b.right + 8 || r.left < b.left - 8)) return 'cache';
      if (!hors && !libre && peint) { if (r.right > b.right - parseFloat(c.borderRightWidth) + 2 || r.left < b.left + parseFloat(c.borderLeftWidth) - 2) hors = 'sorti'; libre = true; }
      if (/absolute|fixed/.test(c.position)) libre = true;
      if (/auto|scroll/.test(c.overflowY)) return hors;
    }
    return hors;
  }
  // Laisse à la caméra le temps d'arriver, sans dessiner, puis regarde ce qu'elle montre.
  function regards() { return [].slice.call(racine.querySelectorAll('canvas.trois')).filter(function (c) { return c._s && c._d3 && c.clientWidth; }).map(function (c) { try { for (var i = 0; i < 12; i++) c._d3(c._o, c._s, i < 11 ? 0.1 : 0); return c._s._regard(); } catch (e) { plainte('monde 3D', e); return null; } }).filter(Boolean); }
  // Contrôle automatique : l'écran est-il lisible, tient-il dans le cadre, et que font ses boutons ?
  function inspecter() {
    var L = window.innerWidth, H = window.innerHeight, trop = [], petit = [], coupe = [], bas = [], serre = [], sortis = [], caches = [], decor = 0, tranche = 0, scene = 0, fond = 0, H0 = 0, B0 = H, bande = racine.querySelector('.plein > .haut'), pied = racine.querySelector('.plein > .bas'), gauche = L, droite = 0, tout = racine.querySelectorAll('*'), i;
    for (i = 0; i < tout.length; i++) {
      var e = tout[i], r = e.getBoundingClientRect(), t = [].some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.data.trim(); }); if (!r.width || !r.height) continue;
      if (t || e._essai || /^(BUTTON|CANVAS|INPUT|TEXTAREA|IMG|svg)$/.test(e.nodeName)) fond = Math.max(fond, Math.min(H, r.bottom));
      if ((r.right > L + 4 || r.left < -4) && (t || /^(BUTTON|CANVAS)$/.test(e.nodeName))) trop.push((e.textContent || e.nodeName).trim().slice(0, 40));
      if (t && parseFloat(getComputedStyle(e).fontSize) < (kit.tele ? 17 : 12)) petit.push(e.textContent.trim().slice(0, 40));
      if (t && e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis') coupe.push(e.textContent.trim().slice(0, 40));
      // Ce que la télé occupe vraiment en largeur, et un dessin tranché par le bas du téléphone.
      if (e.nodeName === 'CANVAS' || t) { var z = r; if (t) { z = document.createRange(); z.selectNodeContents(e); z = z.getBoundingClientRect(); var ou = z.width && echappe(e, z); if (ou) (ou === 'cache' ? caches : sortis).push(e.textContent.trim().slice(0, 40)); if ((z.right > L + 4 || z.left < -4) && r.right <= L + 4 && r.left >= -4) trop.push(e.textContent.trim().slice(0, 40)); } gauche = Math.min(gauche, Math.max(0, z.left)); droite = Math.max(droite, Math.min(L, z.right)); }
      if (e.nodeName === 'CANVAS') { scene = Math.max(scene, r.width * r.height / L / H); if (r.width > 140 && r.top < H - 40) tranche = Math.max(tranche, Math.round(r.bottom - H)); }
      // Une commande sous le bas de l'écran, ou trop petite pour un pouce.
      var tenue = !!e._essai && (e.nodeName !== 'CANVAS' || !!e._toucher), clic = e.nodeName === 'BUTTON' && !e.disabled; if (e.nodeName === 'CANVAS' && !e._toucher && r.width > 140 && !e.closest('.perso')) decor++; // .perso : le personnage du joueur en grand, pas le terrain
      if ((tenue || clic) && r.bottom > H + 6) bas.push({ nom: (e.textContent || e.className || e.nodeName).trim().slice(0, 40), tenue: tenue && e.nodeName !== 'DIV' || e.className.indexOf('manche') >= 0 });
      if (clic && Math.min(r.width, r.height) < (e.classList.contains('case') ? 30 : 40)) serre.push(e.textContent.trim().slice(0, 40) || 'sans texte');
    }
    if (bande) H0 = bande.getBoundingClientRect().bottom; if (pied) B0 = pied.getBoundingClientRect().top;
    sonde = []; var cl = [].slice.call(racine.querySelectorAll('*')), nb = 0; cl.forEach(function (e) { if (e._essai) { nb++; try { e._essai(); } catch (x) { plainte('geste', x); } } else if (e._on && !e.disabled && !e.classList.contains('tenir')) { var geste = ['click', 'pointerdown', 'pointerup'].filter(function (t) { return e._on[t]; })[0]; if (geste === 'click' || geste && e.nodeName === 'BUTTON') { nb++; try { var q = e.getBoundingClientRect(); e._on[geste].call(e, { type: geste, target: e, currentTarget: e, pointerId: 1, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2, preventDefault: function () {}, stopPropagation: function () {} }); } catch (x) { plainte('geste', x); } } } }); // un bouton qui répond dès l'appui compte autant qu'un clic
    return { texte: racine.textContent.trim().length, elements: tout.length, boutons: nb, actions: sonde.slice(0, 60), deborde: trop.slice(0, 5), petit: petit.slice(0, 5), coupe: coupe.slice(0, 5), bas: bas.slice(0, 8), serre: serre.slice(0, 5), sortis: sortis.slice(0, 5), caches: caches.slice(0, 5), decor: decor, tranche: tranche, vide: Math.round((1 - fond / H) * 100), bandes: [Math.round(H0 / H * 100), Math.round((H - B0) / H * 100)], large: scene > 0.25 ? Math.round(Math.max(0, droite - gauche) / L * 100) : 100, lent: Object.keys(dessins).reduce(function (m, k) { var d = dessins[k]; return d[0] > 12 ? Math.max(m, Math.round(d[1] / (d[0] - 5) * 10) / 10) : m; }, 0), hauteur: Math.round(document.documentElement.scrollHeight), cadre: H, regard: regards(), lourd: [].slice.call(racine.querySelectorAll('canvas.trois')).reduce(function (m, c) { var i = c._info || [0, 0]; return [Math.max(m[0], i[0]), Math.max(m[1], i[1])]; }, [0, 0]), toiles: racine.querySelectorAll('canvas').length, extrait: racine.innerText.replace(/\s+/g, ' ').slice(0, 300) };
  }
  window.addEventListener('message', function (e) {
    if (e.source !== parent0) return; var m = e.data || {};
    if (m.type === 'vue') { kit.moi = m.moi; kit.tele = !m.moi; kit.joueurs = teinter(m.joueurs); kit.teleVisible = !!m.teleVisible; kit.social = !!m.social; kit.capteurs = !!m.capteurs; kit.micOuvert = !!m.micro; kit.camOuverte = !!m.camera; essai = !!m.essai; muet = !!m.muet; document.body.className = kit.tele ? 'tele' : 'tel'; vue = m.vue; rendre(); }
    if (m.type === 'capteurs') { if (m.secousse) { if (kit._secoue) agir(kit._secoue()); } else { if (kit._incline) envoiIncline(kit._incline(m.x, m.y)); if (typeof m.cote === 'number') penche(m.cote); if (kit._volant && typeof m.roulis === 'number') envoiVolant(kit._volant(Math.round(Math.max(-90, Math.min(90, m.roulis))))); if (kit._tourne && typeof m.tourne === 'number') { if (tour0 === null) tour0 = m.tourne; envoiTour(kit._tourne(Math.round(tour0 - m.tourne))); } } }
    if (m.type === 'camera') for (var z in fixes) if (fixes[z]._image && fixes[z].isConnected) fixes[z]._image(m.l, m.h, m.px);
    if (m.type === 'micro') for (var k in fixes) if (fixes[k]._entendre && fixes[k].isConnected && kit.micOuvert) fixes[k]._entendre(Math.max(0, Math.min(1, +m.v || 0)), +m.h || 0);
    if (m.type === 'inspecter') dire({ type: 'inspection', n: m.n, r: inspecter() });
  });
  requestAnimationFrame(image);
  JOIE.forEach(function (e, i) { setTimeout(function () { try { modele(e); } catch (x) { /* peint à la première fête */ } }, 1500 + i * 120); });
  return { brancher: function (f) { if (typeof f !== 'function') return plainte('écran', 'la fonction ecran(vue, kit) est absente'); rendu = f; dire({ type: 'pret' }); }, plainte: plainte };
})();
