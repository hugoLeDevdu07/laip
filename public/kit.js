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
  }
  function valeur(a) { return typeof a === 'function' ? a() : a; }
  function cadence(ms) { var t = 0, m = null, garde = null; return function (a, force) { if (!a) return; garde = a; if (force) { clearTimeout(m); m = null; t = Date.now(); return agir(a); } if (m) return; m = setTimeout(function () { m = null; t = Date.now(); agir(garde); }, Math.max(0, ms - (Date.now() - t))); }; }
  function unefois(cle, f) { if (cle === undefined || vus[cle]) return; vus[cle] = 1; f(); }
  var kit = { h: h, moi: null, tele: false, social: false, joueurs: [], teleVisible: false, capteurs: false, agir: agir,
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
        e.addEventListener('pointerdown', function (ev) {
          if (actif) return; actif = true; doigt = ev.pointerId; boite = e.getBoundingClientRect(); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* souris simulée */ }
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
    doux: function (cle, but, saut) { var d = doux[cle], t = performance.now(); if (typeof but !== 'number' || !isFinite(but)) return 0; if (!d || t - d.t > 1000 || Math.abs(but - d.v) > (saut || Infinity)) { doux[cle] = { v: but, t: t }; return but; } d.v += (but - d.v) * (1 - Math.exp(-(t - d.t) / 70)); d.t = t; return d.v; },
    saisie: function (cle, o) {
      var p = fixe('saisie' + cle, function () {
        var i = document.createElement('input'), b = h('button.bouton', { type: 'button' }, o.bouton || 'Envoyer'), e = h('div.saisie', {}, i, b); i.autocomplete = 'off'; i.enterKeyHint = 'send';
        function envoyer() { var v = i.value.trim(); if (!v) return; agir(e._o.action(v)); i.value = ''; i.blur(); } b.addEventListener('click', envoyer); i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') envoyer(); }); e._essai = function () { i.value = 'essai'; envoyer(); }; e._i = i; return e;
      }), e = p._fixe; e._o = o; e._i.placeholder = o.indication || ''; e._i.setAttribute('aria-label', o.indication || 'Ta réponse'); e._i.maxLength = o.max || 60; return p;
    },
    temps: function (reste, total) { var e = h('div.temps', { cle: 'temps' }, h('i')); e._temps = { fin: performance.now() + (+reste || 0), total: Math.max(1, +total || 1) }; return e; },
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
      c.font = '56px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(j.emoji, cote * 9, -6);
      if (o.etourdi) { c.font = '26px sans-serif'; for (var i = 0; i < 3; i++) c.fillText('💫', Math.cos(t * 5 + i * 2.1) * 40, -66 + Math.sin(t * 5 + i * 2.1) * 9); }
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
    // Une seule fois par clé : l'écran est redessiné sans cesse, un son sans clé tournerait en boucle.
    son: function (nom, cle) { unefois('s' + nom + cle, function () { if (!essai) dire({ type: 'son', nom: String(nom) }); }); },
    // Un effet qui fait sursauter : cri, rugissement, grognement, strident, impact, explosion, rire, murmure, coeur, porte.
    cri: function (nom, cle) { unefois('c' + nom + cle, function () { if (!essai) dire({ type: 'cri', nom: String(nom) }); }); },
    vibrer: function (ms, cle) { unefois('v' + cle, function () { if (!essai && !kit.tele) dire({ type: 'vibrer', ms: Math.min(400, +ms || 60) }); }); },
    fete: function (cle, emoji) { if (essai) return; unefois('f' + cle, function () { var f = h('div.fete'), i; for (i = 0; i < 26; i++) f.appendChild(h('span', { style: 'left:' + Math.random() * 100 + '%;animation-delay:' + Math.random() * 0.5 + 's;font-size:' + (18 + Math.random() * 30) + 'px' }, emoji || ['🎉', '✨', '⭐', '🎊'][i % 4])); setTimeout(function () { if (document.querySelector('.bilan-kit')) f.className += ' derriere'; document.body.appendChild(f); }, 0); setTimeout(function () { f.remove(); }, 3200); }); },
    // Inclinaison du téléphone, si le joueur l'a activée (kit.capteurs) : rappelle(x, y) de -1 à 1, et secoue() à chaque secousse.
    incliner: function (rappel, secoue) { kit._incline = rappel; kit._secoue = secoue; },
    couleur: function (nom) { return getComputedStyle(document.documentElement).getPropertyValue('--' + nom).trim() || '#fff'; } };
  var envoiIncline = cadence(90), calques = {}, calqueN = 0, eclats = [], dessins = {};
  function compter(e) { var r = e._compte.fin - performance.now(), n = r > 0 ? String(Math.min(9, Math.ceil(r / 1000))) : 'GO'; if (e.textContent !== n) { e.textContent = n; return true; } }
  // Deux joueurs ne portent jamais la même couleur : les joueurs IA reçoivent une teinte libre.
  var TEINTES = ['#4fe3ff', '#ffd23f', '#7dff8a', '#ff7fd1', '#b69bff', '#ff9d4d', '#5b8cff', '#ff5c7a', '#c9f24d', '#3fd6b0', '#f4ead2', '#d06bff'];
  function teinter(js) { var pris = {}; return js.map(function (j) { var c = String(j.couleur).toLowerCase(), o = {}, k; if (pris[c] || !/^#[0-9a-f]{6}$/.test(c) || c === '#8fa39b') c = TEINTES.filter(function (x) { return !pris[x] && !js.some(function (y) { return String(y.couleur).toLowerCase() === x; }); })[0] || c; pris[c] = 1; for (k in j) o[k] = j[k]; o.couleur = c; return o; }); }

  // ---------- rendu ----------
  function rendre() {
    if (!vue || !rendu) return;
    if (presse && Date.now() - presse < 700) { enAttente = true; return; } // un doigt est posé sur un bouton à clic : on ne le déplace pas sous lui. Un bouton qu'on tient ne gèle rien : on joue pendant ce temps
    enAttente = false; kit._incline = kit._secoue = null; Object.keys(fixes).forEach(function (k) { fixes[k]._ici = false; });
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
    for (var k in fixes) { var c = fixes[k]; if (!c._d || !c.isConnected) continue; var l = c.clientWidth, q = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(Math.min(c._l * 1.5, l * q)); if (!l) continue; var ht = Math.round(w * c._h / c._l); if (c.width !== w || c.height !== ht) { c.width = w; c.height = ht; } c._g.setTransform(w / c._l, 0, 0, w / c._l, 0, 0); c._g.globalAlpha = 1; try { var t0 = performance.now(), m; c._d(c._g); m = dessins[k] || (dessins[k] = [0, 0]); if (essai) { m[0]++; if (m[0] > 5) m[1] += performance.now() - t0; } } catch (e) { plainte('dessin', e); c._d = null; } }
    requestAnimationFrame(image);
  }

  // Contrôle automatique : l'écran est-il lisible, tient-il dans le cadre, et que font ses boutons ?
  function inspecter() {
    var L = window.innerWidth, H = window.innerHeight, trop = [], petit = [], coupe = [], bas = [], serre = [], decor = 0, tranche = 0, scene = 0, gauche = L, droite = 0, tout = racine.querySelectorAll('*'), i;
    for (i = 0; i < tout.length; i++) {
      var e = tout[i], r = e.getBoundingClientRect(), t = [].some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.data.trim(); }); if (!r.width || !r.height) continue;
      if ((r.right > L + 4 || r.left < -4) && (t || /^(BUTTON|CANVAS)$/.test(e.nodeName))) trop.push((e.textContent || e.nodeName).trim().slice(0, 40));
      if (t && parseFloat(getComputedStyle(e).fontSize) < (kit.tele ? 17 : 12)) petit.push(e.textContent.trim().slice(0, 40));
      if (t && e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis') coupe.push(e.textContent.trim().slice(0, 40));
      // Ce que la télé occupe vraiment en largeur, et un dessin tranché par le bas du téléphone.
      if (e.nodeName === 'CANVAS' || t) { var z = r; if (t) { z = document.createRange(); z.selectNodeContents(e); z = z.getBoundingClientRect(); } gauche = Math.min(gauche, Math.max(0, z.left)); droite = Math.max(droite, Math.min(L, z.right)); }
      if (e.nodeName === 'CANVAS') { scene = Math.max(scene, r.width * r.height / L / H); if (r.width > 140 && r.top < H - 40) tranche = Math.max(tranche, Math.round(r.bottom - H)); }
      // Une commande sous le bas de l'écran, ou trop petite pour un pouce.
      var tenue = !!e._essai && (e.nodeName !== 'CANVAS' || !!e._toucher), clic = e.nodeName === 'BUTTON' && !e.disabled; if (e.nodeName === 'CANVAS' && !e._toucher && r.width > 140) decor++;
      if ((tenue || clic) && r.bottom > H + 6) bas.push({ nom: (e.textContent || e.className || e.nodeName).trim().slice(0, 40), tenue: tenue && e.nodeName !== 'DIV' || e.className.indexOf('manche') >= 0 });
      if (clic && Math.min(r.width, r.height) < (e.classList.contains('case') ? 30 : 40)) serre.push(e.textContent.trim().slice(0, 40) || 'sans texte');
    }
    sonde = []; var cl = [].slice.call(racine.querySelectorAll('*')), nb = 0; cl.forEach(function (e) { if (e._essai) { nb++; try { e._essai(); } catch (x) { plainte('geste', x); } } else if (e._on && e._on.click && !e.disabled && !e.classList.contains('tenir')) { nb++; e._on.click.call(e, { type: 'click', target: e, currentTarget: e, preventDefault: function () {}, stopPropagation: function () {} }); } });
    return { texte: racine.textContent.trim().length, elements: tout.length, boutons: nb, actions: sonde.slice(0, 60), deborde: trop.slice(0, 5), petit: petit.slice(0, 5), coupe: coupe.slice(0, 5), bas: bas.slice(0, 8), serre: serre.slice(0, 5), decor: decor, tranche: tranche, large: scene > 0.25 ? Math.round(Math.max(0, droite - gauche) / L * 100) : 100, lent: Object.keys(dessins).reduce(function (m, k) { var d = dessins[k]; return d[0] > 12 ? Math.max(m, Math.round(d[1] / (d[0] - 5) * 10) / 10) : m; }, 0), hauteur: Math.round(document.documentElement.scrollHeight), cadre: H, toiles: racine.querySelectorAll('canvas').length, extrait: racine.innerText.replace(/\s+/g, ' ').slice(0, 300) };
  }
  window.addEventListener('message', function (e) {
    if (e.source !== parent0) return; var m = e.data || {};
    if (m.type === 'vue') { kit.moi = m.moi; kit.tele = !m.moi; kit.joueurs = teinter(m.joueurs); kit.teleVisible = !!m.teleVisible; kit.social = !!m.social; kit.capteurs = !!m.capteurs; essai = !!m.essai; muet = !!m.muet; document.body.className = kit.tele ? 'tele' : 'tel'; vue = m.vue; rendre(); }
    if (m.type === 'capteurs') { if (m.secousse) { if (kit._secoue) agir(kit._secoue()); } else if (kit._incline) envoiIncline(kit._incline(m.x, m.y)); }
    if (m.type === 'inspecter') dire({ type: 'inspection', n: m.n, r: inspecter() });
  });
  requestAnimationFrame(image);
  return { brancher: function (f) { if (typeof f !== 'function') return plainte('écran', 'la fonction ecran(vue, kit) est absente'); rendu = f; dire({ type: 'pret' }); }, plainte: plainte };
})();
